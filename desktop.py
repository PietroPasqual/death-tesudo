"""Standalone desktop window for the Discord panel (Windows: WebView2)."""
import argparse
import asyncio
from concurrent.futures import Future, TimeoutError as FutureTimeout
from functools import lru_cache
import json
import os
from pathlib import Path
import re
import sys
import threading
import time
import traceback

from aiohttp import web

import attack_panel_cyber as terminal
from dashboard import CONTROLLER, create_app


@lru_cache(maxsize=1)
def intro_frames():
    """Reuse the original eye and title animation without terminal escape codes."""
    frames = []
    for tick in range(terminal.FRAME_COUNT):
        progress = tick / (terminal.FRAME_COUNT - 1)
        frames.append({
            "eye": terminal.ANSI_RE.sub("", "\n".join(terminal._cyber_art(tick, progress=progress))),
            "title": terminal.ANSI_RE.sub("", "\n".join(terminal._title(progress, 46, tick))),
            "progress": round(progress * 100),
        })
    return {"frames": frames, "frame_ms": round(terminal.FRAME_TIME * 1000)}


async def intro(request):
    return web.json_response(await asyncio.to_thread(intro_frames))


class DesktopServer:
    """Own the asyncio server in a worker; the native UI keeps the main thread."""
    def __init__(self, *, demo=False, animate=True, port=0):
        self.demo = demo
        self.animate = animate
        self.port = port
        self._ready = Future()
        self._stop_requested = threading.Event()
        self.finished = threading.Event()
        self._loop = None
        self._stop_event = None
        self._thread = None
        self.error = None

    def start(self, timeout=15):
        if self._thread is not None:
            raise RuntimeError("O serviço desktop já foi iniciado.")
        self._thread = threading.Thread(target=self._run, name="discord-desktop-server", daemon=True)
        self._thread.start()
        try:
            return self._ready.result(timeout=timeout)
        except FutureTimeout:
            self.stop()
            raise RuntimeError("O painel demorou demais para iniciar.") from None

    def _run(self):
        try:
            asyncio.run(self._serve())
        except Exception as exc:
            self.error = exc
            if not self._ready.done():
                self._ready.set_exception(exc)
        finally:
            self.finished.set()

    async def _serve(self):
        self._loop = asyncio.get_running_loop()
        self._stop_event = asyncio.Event()
        app = create_app(demo=self.demo)
        app.router.add_get("/api/desktop-intro", intro)
        runner = web.AppRunner(app, access_log=None, shutdown_timeout=3)
        try:
            await runner.setup()
            await web.TCPSite(runner, "127.0.0.1", self.port).start()
            port = runner.addresses[0][1]
            url = (f"http://127.0.0.1:{port}/#session={app[CONTROLLER].access_key}"
                   f"&desktop=1&intro={int(self.animate)}")
            self._ready.set_result(url)
            if self._stop_requested.is_set():
                self._stop_event.set()
            await self._stop_event.wait()
        finally:
            await runner.cleanup()

    def stop(self, timeout=10):
        self._stop_requested.set()
        if self._loop and self._stop_event:
            try:
                self._loop.call_soon_threadsafe(self._stop_event.set)
            except RuntimeError:  # The loop has already finished cleanup.
                pass
        if self._thread and self._thread is not threading.current_thread():
            self._thread.join(timeout)
            if self._thread.is_alive():
                raise RuntimeError("A conexão do bot não encerrou no tempo esperado.")


def show_error(message):
    if sys.platform == "win32":
        import ctypes
        ctypes.windll.user32.MessageBoxW(0, message, "1984.net · Central do Discord", 0x10)
    elif sys.stderr is not None:
        print(message, file=sys.stderr)


def diagnostic_text(exc):
    """Keep loader exception chains, without session links or bot credentials."""
    detail = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))
    token = os.environ.get("DISCORD_TOKEN")
    if token:
        detail = detail.replace(token, "[token removido]")
    detail = re.sub(r"([#?&]session=)[^\s&]+", r"\1[removido]", detail)
    detail = re.sub(r"\b(?:mfa\.[\w-]{20,}|[\w-]{20,}\.[\w-]{6}\.[\w-]{20,})\b", "[token removido]", detail)
    return detail


def save_diagnostic(detail):
    local = Path(os.environ.get("LOCALAPPDATA") or Path.home() / "AppData" / "Local") if sys.platform == "win32" else Path.home() / ".local" / "state"
    path = local / "1984.net" / "desktop-error.log"
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(detail, encoding="utf-8")
        return path
    except OSError:
        return None


def run_client(args, webview):
    demo = args.demo or (args.smoke_test and args.smoke_mode in {"demo", "intro"})
    server = DesktopServer(demo=demo,
                           animate=not args.no_animation and (not args.smoke_test or args.smoke_mode == "intro") and not os.environ.get("NO_ANIMATION"),
                           port=args.port)
    report = {"ok": False}
    window = None
    closed = threading.Event()
    try:
        url = server.start()
        webview.settings["ALLOW_DOWNLOADS"] = False
        webview.settings["ALLOW_FILE_URLS"] = False
        webview.settings["OPEN_EXTERNAL_LINKS_IN_BROWSER"] = True
        window = webview.create_window("1984.net · Central do Discord", url, width=960, height=680,
                                       min_size=(640, 480), background_color="#0b0f13", text_select=True)
        window.events.closed += closed.set

        def supervise():
            # start() runs this callback in a worker once the native loop starts.
            if args.smoke_test:
                try:
                    deadline = time.monotonic() + 35
                    animation_seen = False
                    if not window.events.loaded.wait(20):
                        raise RuntimeError("A janela não carregou.")
                    if args.smoke_mode == "intro":
                        report["reduced_motion"] = bool(window.evaluate_js("matchMedia('(prefers-reduced-motion: reduce)').matches"))
                    while time.monotonic() < deadline:
                        if args.smoke_mode == "intro":
                            animation_seen = animation_seen or bool(window.evaluate_js("!document.querySelector('#desktopIntro').hidden && document.querySelector('#desktopIntroProgress').value > 0"))
                        ready = "app.state?.status === 'ready' && document.querySelectorAll('.message-row').length > 0" if demo else "app.state?.status === 'disconnected' && !document.querySelector('#setupView').hidden"
                        if args.smoke_mode == "intro":
                            ready += " && document.querySelector('#desktopIntro').hidden && !document.querySelector('#appShell').inert"
                        rendered = window.evaluate_js(f"Boolean(typeof app !== 'undefined' && app.authenticated && {ready})")
                        if rendered:
                            report.update(ok=args.smoke_mode != "intro" or animation_seen,
                                          mode=args.smoke_mode, renderer=str(webview.renderer))
                            if args.smoke_mode == "intro":
                                report["animation_seen"] = animation_seen
                            break
                        if closed.wait(0.1):
                            break
                    if not report["ok"]:
                        report["error"] = "A interface não ficou pronta no tempo esperado."
                except Exception as exc:
                    report["error"] = type(exc).__name__
                    report["detail"] = diagnostic_text(exc)
                finally:
                    window.destroy()
            else:
                while not closed.wait(0.2):
                    if server.finished.is_set():
                        window.destroy()
                        break

        icon_path = Path(__file__).resolve().parent / "panel_ui" / ("app-icon.ico" if sys.platform == "win32" else "app-icon.png")
        webview.start(supervise, gui="edgechromium" if sys.platform == "win32" else None,
                      debug=False, private_mode=True, icon=str(icon_path))
        if server.error:
            raise RuntimeError("O serviço local do painel foi interrompido.") from server.error
        return 0 if not args.smoke_test or report["ok"] else 1
    finally:
        closed.set()
        server.stop()
        if args.smoke_report:
            Path(args.smoke_report).write_text(json.dumps(report, ensure_ascii=False), encoding="utf-8")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Cliente desktop do Discord · 1984.net")
    parser.add_argument("--demo", action="store_true", help="Experimentar com dados fictícios")
    parser.add_argument("--no-animation", action="store_true", help="Abrir sem animação")
    parser.add_argument("--port", type=int, default=0, help="Porta local; 0 escolhe uma porta livre")
    parser.add_argument("--smoke-test", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--smoke-mode", choices=("demo", "setup", "intro"), default="demo", help=argparse.SUPPRESS)
    parser.add_argument("--smoke-report", help=argparse.SUPPRESS)
    args = parser.parse_args(argv)
    if not 0 <= args.port <= 65535:
        parser.error("a porta deve estar entre 0 e 65535")
    try:
        import webview
    except ImportError:
        if not args.smoke_test:
            show_error("Instale o cliente desktop com:\npython -m pip install -r requirements-desktop.txt")
        return 1
    try:
        return run_client(args, webview)
    except KeyboardInterrupt:
        return 0
    except Exception as exc:
        detail = diagnostic_text(exc)
        log = save_diagnostic(detail)
        if args.smoke_report:
            Path(args.smoke_report).write_text(json.dumps({"ok": False, "error": type(exc).__name__, "detail": detail}), encoding="utf-8")
        if not args.smoke_test:
            summary = detail.strip().splitlines()[-1][:700]
            show_error(f"Não foi possível abrir o cliente desktop.\n\n{summary}\n\n"
                       + (f"Diagnóstico salvo em:\n{log}" if log else "Não foi possível salvar o diagnóstico. Copie esta mensagem."))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
