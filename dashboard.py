"""Local browser dashboard for the Discord bot. Run: python dashboard.py --demo."""
import argparse
import asyncio
from collections import deque
from datetime import datetime, timezone
import hmac
import json
import os
from pathlib import Path
import secrets
import sys
import webbrowser
from urllib.parse import urlsplit

from aiohttp import web

from attack_panel_cyber import forget_token, load_token, show_banner
from discord_panel.common import PanelError, integer_value
from discord_panel.demo import DemoBackend
from discord_panel.service import DiscordBackend

UI_DIR = Path(__file__).resolve().parent / "panel_ui"
COOKIE = "discord_panel_session"
SECURITY_HEADERS = {
    "Cache-Control": "no-store",
    "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'; "
    "img-src 'self' https: data:; connect-src 'self'; object-src 'none'; "
    "base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": "DENY",
}


class PanelController:
    def __init__(self, demo=False):
        self.access_key = secrets.token_urlsafe(32)
        self.session_key = secrets.token_urlsafe(32)
        self.csrf = secrets.token_urlsafe(32)
        self.queues = set()
        self.activity = deque(maxlen=100)
        self.lock = asyncio.Lock()
        self.backend = DemoBackend(self.publish) if demo else DiscordBackend(self.publish)

    def publish(self, event):
        if event.get("type") == "state":
            event = {**event, "data": self._credential_status(event["data"])}
        for queue in tuple(self.queues):
            if queue.full():
                # A slow browser must reload history, rather than silently lose messages.
                while not queue.empty():
                    queue.get_nowait()
                queue.put_nowait({"type": "resync", "data": {}})
            queue.put_nowait(event)

    def _credential_status(self, state):
        # Credential availability belongs to this computer, even in demo mode.
        if state["mode"] == "demo":
            try:
                state = {**state, "has_saved_token": bool(load_token())}
            except OSError:
                state = {**state, "has_saved_token": False}
        return state

    def state(self):
        return self._credential_status(self.backend.state())

    def record(self, title, detail="", kind="action"):
        entry = {"id": secrets.token_hex(8), "title": title, "detail": detail,
                 "created_at": datetime.now(timezone.utc).isoformat(), "kind": kind}
        self.activity.appendleft(entry)
        self.publish({"type": "activity", "data": entry})

    async def switch(self, demo):
        await self.backend.disconnect()
        self.activity.clear()
        self.backend = DemoBackend(self.publish) if demo else DiscordBackend(self.publish)
        self.publish({"type": "state", "data": self.backend.state()})

    async def close(self):
        await self.backend.disconnect()
        for queue in tuple(self.queues):
            while not queue.empty():
                queue.get_nowait()
            queue.put_nowait(None)


CONTROLLER = web.AppKey("controller", PanelController)


def _same_secret(actual, expected):
    return isinstance(actual, str) and hmac.compare_digest(actual.encode(), expected.encode())


@web.middleware
async def boundary(request, handler):
    try:
        try:
            host = urlsplit("//" + request.host)
            valid_host = host.hostname in {"127.0.0.1", "localhost", "::1"} and not host.username and not host.password
            _ = host.port  # Reject malformed authorities as well.
        except ValueError:
            valid_host = False
        if not valid_host:
            raise PanelError("Acesso permitido apenas pelo endereço local do painel.", 403)
        origin = request.headers.get("Origin")
        if origin and origin != f"{request.scheme}://{request.host}":
            raise PanelError("Origem da solicitação não autorizada.", 403)
        controller = request.app[CONTROLLER]
        bootstrap = request.path == "/api/session" and request.method == "POST"
        if request.path.startswith("/api/") and not bootstrap:
            if not _same_secret(request.cookies.get(COOKIE), controller.session_key):
                raise PanelError("Sessão ausente. Abra o link exibido ao iniciar o painel.", 401)
            if request.method not in {"GET", "HEAD"} and not _same_secret(request.headers.get("X-CSRF-Token"), controller.csrf):
                raise PanelError("Solicitação inválida. Reabra o painel e tente novamente.", 403)
        response = await handler(request)
    except PanelError as exc:
        response = web.json_response({"error": str(exc)}, status=exc.status)
    except web.HTTPException as exc:
        response = web.json_response({"error": "Recurso não encontrado." if exc.status == 404 else "Solicitação HTTP inválida."}, status=exc.status)
    except (json.JSONDecodeError, UnicodeDecodeError):
        response = web.json_response({"error": "O corpo da solicitação deve ser JSON válido."}, status=400)
    except Exception as exc:
        # Exception messages can include user data or credentials from upstream APIs.
        print(f"Falha no painel ({type(exc).__name__}).", flush=True)
        response = web.json_response({"error": "Não foi possível concluir a ação. Atualize os dados e tente novamente."}, status=500)
    if not response.prepared:
        response.headers.update(SECURITY_HEADERS)
    return response


async def body(request):
    if not request.can_read_body:
        return {}
    if request.content_type != "application/json":
        raise PanelError("Envie os dados como application/json.", 415)
    result = await request.json()
    if not isinstance(result, dict):
        raise PanelError("O corpo da solicitação deve ser um objeto JSON.")
    return result


def confirmed(data):
    if data.get("confirmed") is not True:
        raise PanelError("Confirme a ação antes de continuar.")


def query_limit(request, default=50):
    raw = request.query.get("limit", str(default))
    if not raw.isascii() or not raw.isdecimal():
        raise PanelError("Limite inválido.")
    return integer_value(int(raw), "Limite", 1, 100)


async def session(request):
    controller = request.app[CONTROLLER]
    if request.method == "POST":
        data = await body(request)
        if not _same_secret(data.get("key"), controller.access_key):
            raise PanelError("Link de acesso inválido. Use o link exibido no terminal.", 401)
    response = web.json_response({"csrf": controller.csrf})
    response.set_cookie(COOKIE, controller.session_key, httponly=True, samesite="Strict", path="/")
    return response


async def state(request):
    return web.json_response(request.app[CONTROLLER].state())


async def connection(request):
    controller = request.app[CONTROLLER]
    data = await body(request)
    action = request.match_info["action"]
    for key in ("save_token", "use_saved"):
        if key in data and not isinstance(data[key], bool):
            raise PanelError("As opções de conexão devem ser booleanas.")
    async with controller.lock:
        if action == "demo":
            await controller.switch(True)
        elif action == "connect":
            if controller.backend.state()["mode"] == "demo":
                await controller.switch(False)
            await controller.backend.connect(token=data.get("token", ""), save=data.get("save_token", False), use_saved=data.get("use_saved", False))
        else:
            await controller.backend.disconnect()
        current = controller.state()
        controller.publish({"type": "state", "data": current})
        return web.json_response(current)


async def forget(request):
    controller = request.app[CONTROLLER]
    async with controller.lock:
        cancel_save = getattr(controller.backend, "cancel_token_save", None)
        if cancel_save:
            cancel_save()
        try:
            forget_token()
        except OSError:
            raise PanelError("Não foi possível apagar o token salvo. Verifique as permissões do arquivo.", 500) from None
        controller.record("Credencial local removida", "O token salvo foi apagado deste computador.", "connection")
        controller.publish({"type": "state", "data": controller.backend.state()})
    return web.json_response({"ok": True})


async def guild_detail(request):
    return web.json_response(await request.app[CONTROLLER].backend.guild_detail(request.match_info["guild_id"]))


async def members(request):
    query = request.query.get("q", "")
    if len(query) > 100:
        raise PanelError("A busca deve ter no máximo 100 caracteres.")
    return web.json_response(await request.app[CONTROLLER].backend.members(request.match_info["guild_id"], query=query, limit=query_limit(request, 100)))


async def messages(request):
    controller = request.app[CONTROLLER]
    channel_id = request.match_info["channel_id"]
    if request.method == "GET":
        return web.json_response(await controller.backend.messages(channel_id, before=request.query.get("before"), limit=query_limit(request)))
    data = await body(request)
    async with controller.lock:
        message = await controller.backend.send_message(channel_id, data.get("content"), reply_to=data.get("reply_to"))
        controller.record("Mensagem enviada", f"Canal {channel_id}", "message")
    return web.json_response(message, status=201)


async def delete_message(request):
    controller = request.app[CONTROLLER]
    data = await body(request)
    confirmed(data)
    async with controller.lock:
        await controller.backend.delete_message(request.match_info["channel_id"], request.match_info["message_id"])
        controller.record("Mensagem excluída", f"Mensagem {request.match_info['message_id']}", "moderation")
    return web.json_response({"ok": True})


async def purge(request):
    controller = request.app[CONTROLLER]
    data = await body(request)
    confirmed(data)
    async with controller.lock:
        count = await controller.backend.purge(request.match_info["channel_id"], data.get("count"))
        controller.record("Mensagens removidas", f"{count} mensagem(ns) · canal {request.match_info['channel_id']}", "moderation")
    return web.json_response({"deleted": count})


async def create_channel(request):
    controller = request.app[CONTROLLER]
    data = await body(request)
    async with controller.lock:
        channel = await controller.backend.create_channel(request.match_info["guild_id"], data.get("name"), data.get("type"), category_id=data.get("category_id"))
        controller.record("Canal criado", channel["name"], "channel")
    return web.json_response(channel, status=201)


async def change_channel(request):
    controller = request.app[CONTROLLER]
    data = await body(request)
    channel_id = request.match_info["channel_id"]
    async with controller.lock:
        if request.method == "DELETE":
            confirmed(data)
            await controller.backend.delete_channel(channel_id)
            controller.record("Canal excluído", f"Canal {channel_id}", "channel")
            return web.json_response({"ok": True})
        changes = {key: value for key, value in data.items() if key in {"name", "topic", "slowmode_delay"}}
        if not changes or len(changes) != len(data):
            raise PanelError("Informe nome, tópico ou intervalo de mensagens para atualizar o canal.")
        channel = await controller.backend.update_channel(channel_id, changes)
        controller.record("Canal atualizado", channel["name"], "channel")
        return web.json_response(channel)


async def member_action(request):
    controller = request.app[CONTROLLER]
    data = await body(request)
    action = data.get("action")
    if not isinstance(action, str) or action not in {"kick", "ban", "unban", "timeout", "nickname", "add_role", "remove_role"}:
        raise PanelError("Ação de membro inválida.")
    confirmed(data)
    async with controller.lock:
        await controller.backend.member_action(request.match_info["guild_id"], request.match_info["member_id"], action, data)
        labels = {"kick": "Membro expulso", "ban": "Usuário banido", "unban": "Banimento removido", "timeout": "Tempo limite atualizado", "nickname": "Apelido atualizado", "add_role": "Cargo atribuído", "remove_role": "Cargo removido"}
        controller.record(labels[action], f"Usuário {request.match_info['member_id']}", "moderation")
    return web.json_response({"ok": True})


async def activity(request):
    return web.json_response({"items": list(request.app[CONTROLLER].activity)})


async def events(request):
    controller = request.app[CONTROLLER]
    if len(controller.queues) >= 16:
        raise PanelError("Há muitas abas conectadas. Feche uma aba e tente novamente.", 429)
    response = web.StreamResponse(headers={**SECURITY_HEADERS, "Content-Type": "text/event-stream", "X-Accel-Buffering": "no"})
    await response.prepare(request)
    queue = asyncio.Queue(maxsize=128)
    controller.queues.add(queue)
    queue.put_nowait({"type": "state", "data": controller.state()})
    try:
        while True:
            try:
                event = await asyncio.wait_for(queue.get(), timeout=15)
            except asyncio.TimeoutError:
                await response.write(b": keepalive\n\n")
                continue
            if event is None:
                break
            encoded = json.dumps(event, ensure_ascii=True, allow_nan=False).encode("utf-8")
            await response.write(b"data: " + encoded + b"\n\n")
    except (ConnectionResetError, ConnectionError):
        pass
    finally:
        controller.queues.discard(queue)
    return response


async def asset(request):
    name = request.match_info.get("name", "index.html")
    if name not in {"index.html", "app.js", "desktop.js", "styles.css", "favicon.svg",
                    "app-icon.png", "app-icon.ico", "SpaceGrotesk.ttf", "IBMPlexMono.ttf"}:
        raise web.HTTPNotFound()
    return web.FileResponse(UI_DIR / name)


async def cleanup(app):
    await app[CONTROLLER].close()


def create_app(*, demo=False, controller=None):
    app = web.Application(middlewares=[boundary], client_max_size=16 * 1024)
    app[CONTROLLER] = controller or PanelController(demo=demo)
    app.on_shutdown.append(cleanup)
    app.router.add_get("/api/session", session)
    app.router.add_post("/api/session", session)
    app.router.add_get("/api/state", state)
    app.router.add_post("/api/{action:connect|demo|disconnect}", connection)
    app.router.add_post("/api/token/forget", forget)
    app.router.add_get("/api/guilds/{guild_id}", guild_detail)
    app.router.add_get("/api/guilds/{guild_id}/members", members)
    app.router.add_post("/api/guilds/{guild_id}/channels", create_channel)
    app.router.add_post("/api/guilds/{guild_id}/members/{member_id}/action", member_action)
    app.router.add_get("/api/channels/{channel_id}/messages", messages)
    app.router.add_post("/api/channels/{channel_id}/messages", messages)
    app.router.add_delete("/api/channels/{channel_id}/messages/{message_id}", delete_message)
    app.router.add_post("/api/channels/{channel_id}/purge", purge)
    app.router.add_patch("/api/channels/{channel_id}", change_channel)
    app.router.add_delete("/api/channels/{channel_id}", change_channel)
    app.router.add_get("/api/activity", activity)
    app.router.add_get("/api/events", events)
    app.router.add_get("/", asset)
    app.router.add_get("/{name}", asset)
    return app


def open_browser(url):
    """Ask the desktop to open the authenticated URL without stopping the server."""
    if sys.platform == "win32":
        try:
            os.startfile(url)
            return True
        except OSError:
            pass
    try:
        return bool(webbrowser.open(url, new=2, autoraise=True))
    except (OSError, webbrowser.Error):
        return False


async def serve(args):
    app = create_app(demo=args.demo)
    runner = web.AppRunner(app, access_log=None, shutdown_timeout=5)
    await runner.setup()
    try:
        site = web.TCPSite(runner, "127.0.0.1", args.port)
        await site.start()
        await show_banner(preview=args.demo)
        port = runner.addresses[0][1]
        url = f"http://127.0.0.1:{port}/#session={app[CONTROLLER].access_key}"
        print("Painel local do Discord · 1984.net", flush=True)
        print(f"Abra este link privado no navegador: {url}", flush=True)
        print("Use Ctrl+C para encerrar o painel e desconectar o bot.", flush=True)
        if not args.no_browser:
            if not await asyncio.to_thread(open_browser, url):
                print("Não foi possível abrir o navegador automaticamente. "
                      "O painel continua funcionando: copie o link acima para o navegador.", flush=True)
        await asyncio.Event().wait()
    finally:
        await runner.cleanup()


def main():
    parser = argparse.ArgumentParser(description="Painel local para gerenciar servidores pelo bot do Discord.")
    parser.add_argument("--demo", action="store_true", help="Abrir com dados fictícios, sem acessar o Discord")
    parser.add_argument("--no-browser", action="store_true", help="Exibir o link sem abrir o navegador automaticamente")
    parser.add_argument("--no-animation", action="store_true", help="Mostrar a abertura estática, sem animação")
    parser.add_argument("--port", type=int, default=8765, help="Porta local (padrão: 8765)")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("a porta deve estar entre 0 e 65535")
    try:
        asyncio.run(serve(args))
    except KeyboardInterrupt:
        pass
    except OSError as exc:
        parser.exit(1, f"Não foi possível abrir o painel local ({type(exc).__name__}). Tente outra --port.\n")


if __name__ == "__main__":
    main()
