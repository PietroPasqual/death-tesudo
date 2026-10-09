"""Discord gateway and REST operations for the local browser panel.

This module never owns an HTTP session or exposes credentials in its state.
Discord IDs remain strings at the browser boundary, including in gateway events.
"""

import asyncio
from datetime import timedelta
from functools import wraps
import math
import os

import discord

from attack_panel_cyber import load_token, save_token
from .common import PanelError, exact_id, integer_value, text_value


PERMISSIONS = (
    "manage_channels", "manage_messages", "kick_members", "ban_members",
    "moderate_members", "manage_roles", "manage_nicknames", "administrator",
)


def _date(value):
    return value.isoformat() if value is not None else None


def _avatar(user):
    asset = getattr(user, "display_avatar", None)
    return str(asset) if asset else None


def _translate_errors(method):
    @wraps(method)
    async def translated(*args, **kwargs):
        try:
            return await method(*args, **kwargs)
        except discord.Forbidden as exc:
            raise PanelError("O Discord recusou a ação. Confira as permissões e a hierarquia do bot.", 403) from exc
        except discord.NotFound as exc:
            raise PanelError("O item não está mais disponível no Discord.", 404) from exc
        except discord.HTTPException as exc:
            status = 429 if exc.status == 429 else 502
            raise PanelError("O Discord não concluiu a ação. Aguarde e tente novamente.", status) from exc
        except (OSError, asyncio.TimeoutError) as exc:
            raise PanelError("Não foi possível alcançar o Discord. Tente novamente.", 503) from exc
    return translated


class _PanelClient(discord.Client):
    def __init__(self, backend):
        intents = discord.Intents.default()
        intents.members = True
        intents.message_content = True
        super().__init__(intents=intents, allowed_mentions=discord.AllowedMentions.none())
        self.backend = backend
        self._message_edits = {}

    async def on_ready(self):
        self.backend._ready(self)

    async def on_resumed(self):
        self.backend._ready(self)

    async def on_disconnect(self):
        if self.backend.client is self and not self.backend._closing and self.backend._status != "error":
            self.backend._status = "reconnecting"
            self.backend._publish_state()

    async def on_message(self, message):
        if self.backend.client is self and message.guild is not None:
            self.backend._publish_message(message)

    async def on_raw_message_edit(self, payload):
        if self.backend.client is not self:
            return
        channel = self.get_channel(payload.channel_id)
        if isinstance(channel, (discord.TextChannel, discord.Thread)):
            revision = object()
            self._message_edits[payload.message_id] = revision
            try:
                message = await channel.fetch_message(payload.message_id)
                if self.backend.client is self and self._message_edits.get(payload.message_id) is revision:
                    self.backend._publish_message(message)
            except (discord.HTTPException, OSError):
                return
            finally:
                if self._message_edits.get(payload.message_id) is revision:
                    del self._message_edits[payload.message_id]

    async def on_raw_message_delete(self, payload):
        self._message_edits.pop(payload.message_id, None)
        if self.backend.client is self and payload.guild_id is not None:
            self.backend.publish({"type": "message_delete", "data": {
                "channel_id": str(payload.channel_id), "id": str(payload.message_id),
            }})

    async def on_raw_bulk_message_delete(self, payload):
        for message_id in payload.message_ids:
            self._message_edits.pop(message_id, None)
        if self.backend.client is self and payload.guild_id is not None:
            for message_id in payload.message_ids:
                self.backend.publish({"type": "message_delete", "data": {
                    "channel_id": str(payload.channel_id), "id": str(message_id),
                }})

    def _changed(self, guild):
        if self.backend.client is self:
            self.backend._invalidate(guild.id)

    async def on_guild_join(self, guild):
        self._changed(guild)
        self.backend._publish_state()

    async def on_guild_remove(self, guild):
        self._changed(guild)
        self.backend._publish_state()

    async def on_guild_update(self, before, after):
        self._changed(after)
        self.backend._publish_state()

    async def on_guild_available(self, guild):
        self.backend._publish_state()

    async def on_guild_unavailable(self, guild):
        self._changed(guild)
        self.backend._publish_state()

    async def on_guild_channel_create(self, channel):
        self._changed(channel.guild)

    async def on_guild_channel_delete(self, channel):
        self._changed(channel.guild)

    async def on_guild_channel_update(self, before, after):
        self._changed(after.guild)

    async def on_thread_join(self, thread):
        self._changed(thread.guild)

    async def on_thread_remove(self, thread):
        self._changed(thread.guild)

    async def on_thread_delete(self, thread):
        self._changed(thread.guild)

    async def on_thread_update(self, before, after):
        self._changed(after.guild)

    async def on_member_join(self, member):
        self._changed(member.guild)

    async def on_member_remove(self, member):
        self._changed(member.guild)

    async def on_member_update(self, before, after):
        self._changed(after.guild)

    async def on_guild_role_create(self, role):
        self._changed(role.guild)

    async def on_guild_role_delete(self, role):
        self._changed(role.guild)

    async def on_guild_role_update(self, before, after):
        self._changed(after.guild)


class DiscordBackend:
    def __init__(self, publish):
        self.publish = publish
        self.client = None
        self._runner = None
        self._status = "disconnected"
        self._error = None
        self._closing = False
        self._pending_save = None
        self._lock = asyncio.Lock()

    def _publish_state(self):
        self.publish({"type": "state", "data": self.state()})

    def cancel_token_save(self):
        """Forget must also cancel a save requested by an in-flight connection."""
        self._pending_save = None

    def _invalidate(self, guild_id):
        self.publish({"type": "invalidate", "data": {"guild_id": str(guild_id)}})

    def _publish_message(self, message):
        if (self.client is not None and message.guild is not None
                and message._state is self.client._connection
                and not (isinstance(message.channel, discord.Thread) and message.channel.parent is None)):
            self.publish({"type": "message", "data": self._message(message)})

    def state(self):
        client = self.client
        user = client.user if client else None
        latency = client.latency if client else None
        try:
            has_saved = bool(load_token())
        except OSError:
            has_saved = False
        return {
            "mode": "live", "status": self._status,
            "bot": {"id": str(user.id), "name": user.name, "avatar": _avatar(user)} if user else None,
            "latency_ms": round(latency * 1000) if latency is not None and math.isfinite(latency) else None,
            "error": self._error,
            "guilds": [self._guild(g) for g in client.guilds if not g.unavailable] if client else [],
            "has_saved_token": has_saved,
        }

    async def connect(self, token="", save=False, use_saved=False):
        if not isinstance(save, bool) or not isinstance(use_saved, bool):
            raise PanelError("As opções de conexão devem ser verdadeiras ou falsas.")
        text_value(token, "Token", 512, allow_empty=True)
        candidate = token.strip()
        if not candidate and use_saved:
            try:
                candidate = load_token()
            except OSError as exc:
                raise PanelError("Não foi possível ler o token salvo. Informe o token novamente.") from exc
            if not candidate:
                raise PanelError("Não existe um token salvo disponível.")
        if not candidate and not use_saved:
            candidate = os.environ.get("DISCORD_TOKEN", "").strip()
        if not candidate:
            raise PanelError("Informe o token do bot para conectar.")
        text_value(candidate, "Token", 512)
        if any(character.isspace() for character in candidate):
            raise PanelError("O token não pode conter espaços ou quebras de linha.")
        async with self._lock:
            await self._disconnect()
            self.client = _PanelClient(self)
            self._status = "connecting"
            self._error = None
            self._closing = False
            self._pending_save = candidate if save else None
            self._runner = asyncio.create_task(self._run(self.client, candidate), name="discord-panel-gateway")
            self._publish_state()

    async def _run(self, client, token):
        try:
            async with client:
                await client.start(token, reconnect=True)
            if self.client is client and not self._closing:
                self._status = "error"
                self._error = "A conexão do bot foi encerrada. Conecte novamente."
        except asyncio.CancelledError:
            raise
        except discord.LoginFailure:
            self._status = "error"
            self._error = "Token inválido. Confira o token do bot no Discord Developer Portal."
        except discord.PrivilegedIntentsRequired:
            self._status = "error"
            self._error = "Ative Server Members Intent e Message Content Intent na página Bot do Discord Developer Portal."
        except Exception:
            # Do not include exception text: upstream errors may contain credentials.
            self._status = "error"
            self._error = "Não foi possível manter a conexão com o Discord. Confira a rede e tente novamente."
        finally:
            self._pending_save = None
            if self.client is client and not self._closing:
                self._publish_state()

    def _ready(self, client):
        if client is not self.client or self._closing:
            return
        self._status = "ready"
        self._error = None
        if self._pending_save:
            try:
                save_token(self._pending_save)
            except OSError:
                self._error = "Bot conectado, mas não foi possível salvar o token neste computador."
            finally:
                self._pending_save = None
        self._publish_state()

    async def _disconnect(self):
        self._closing = True
        runner, client = self._runner, self.client
        self._runner = None
        self._pending_save = None
        if runner and not runner.done():
            runner.cancel()
        if runner:
            await asyncio.gather(runner, return_exceptions=True)
        if client and not client.is_closed():
            await client.close()
        self.client = None
        self._status = "disconnected"
        self._error = None
        self._closing = False

    async def disconnect(self):
        async with self._lock:
            await self._disconnect()
            self._publish_state()

    def _ready_client(self):
        if self._status != "ready" or self.client is None:
            raise PanelError("Conecte o bot e aguarde a conexão com o Discord.", 409)
        return self.client

    def _get_guild(self, guild_id):
        exact_id(guild_id, "ID do servidor")
        guild = self._ready_client().get_guild(int(guild_id))
        if guild is None:
            raise PanelError("Servidor não encontrado para este bot.", 404)
        if guild.unavailable:
            raise PanelError("Este servidor está temporariamente indisponível no Discord.", 503)
        return guild

    def _get_channel(self, channel_id, *, messages=False):
        exact_id(channel_id, "ID do canal")
        channel = self._ready_client().get_channel(int(channel_id))
        if channel is None or not getattr(channel, "guild", None):
            raise PanelError("Canal não encontrado para este bot.", 404)
        if channel.guild.unavailable:
            raise PanelError("Este servidor está temporariamente indisponível no Discord.", 503)
        if isinstance(channel, discord.Thread) and channel.parent is None:
            raise PanelError("O canal desta conversa não está mais disponível.", 404)
        me = channel.guild.me
        if me is None or not channel.permissions_for(me).view_channel:
            raise PanelError("O bot não tem acesso a este canal.", 403)
        if messages and not isinstance(channel, (discord.TextChannel, discord.Thread)):
            raise PanelError("Selecione um canal de texto ou uma conversa para esta ação.")
        return channel

    def _guild_permission(self, guild, permission):
        if guild.me is None or not getattr(guild.me.guild_permissions, permission):
            raise PanelError("O bot não tem a permissão necessária neste servidor.", 403)

    def _channel_permission(self, channel, permission):
        me = channel.guild.me
        if me is None or not getattr(channel.permissions_for(me), permission):
            raise PanelError("O bot não tem a permissão necessária neste canal.", 403)

    def _manageable(self, member):
        guild = member.guild
        me = guild.me
        return bool(me and member.id not in (me.id, guild.owner_id) and me.top_role > member.top_role)

    def _guild(self, guild):
        permissions = guild.me.guild_permissions if guild.me else discord.Permissions.none()
        return {
            "id": str(guild.id), "name": guild.name, "icon": str(guild.icon) if guild.icon else None,
            "member_count": guild.member_count or len(guild.members), "channel_count": len(guild.channels),
            "role_count": len(guild.roles), "owner_name": guild.owner.display_name if guild.owner else "Não disponível",
            "created_at": _date(guild.created_at),
            "permissions": {name: bool(getattr(permissions, name)) for name in PERMISSIONS},
        }

    def _channel(self, channel):
        kind = "thread" if isinstance(channel, discord.Thread) else {
            discord.ChannelType.text: "text", discord.ChannelType.news: "text",
            discord.ChannelType.voice: "voice", discord.ChannelType.category: "category",
            discord.ChannelType.forum: "forum", discord.ChannelType.stage_voice: "stage",
        }.get(channel.type, "forum")
        me = channel.guild.me
        permissions = channel.permissions_for(me) if me else discord.Permissions.none()
        messageable = isinstance(channel, (discord.TextChannel, discord.Thread))
        send_permission = permissions.send_messages_in_threads if kind == "thread" else permissions.send_messages
        can_send = bool(messageable and permissions.view_channel and send_permission)
        if kind == "thread" and (channel.archived or channel.locked):
            can_send = False
        return {
            "id": str(channel.id), "guild_id": str(channel.guild.id), "name": channel.name, "type": kind,
            "category_id": str(channel.category_id) if channel.category_id else None,
            "position": getattr(channel, "position", 0), "topic": getattr(channel, "topic", None),
            "slowmode_delay": getattr(channel, "slowmode_delay", 0), "messageable": messageable,
            "can_send": can_send,
            "can_manage": bool(permissions.manage_threads if kind == "thread" else permissions.manage_channels),
            "can_manage_messages": bool(messageable and permissions.view_channel and permissions.manage_messages),
        }

    def _role(self, role):
        me = role.guild.me
        return {
            "id": str(role.id), "name": role.name, "color": f"#{role.colour.value:06x}",
            "position": role.position, "managed": role.managed, "is_default": role.is_default(),
            "assignable": bool(me and me.guild_permissions.manage_roles and not role.managed and not role.is_default() and me.top_role > role),
            "admin": role.permissions.administrator,
        }

    def _member(self, member):
        return {
            "id": str(member.id), "name": member.name, "display_name": member.display_name,
            "avatar": _avatar(member), "bot": member.bot, "role_ids": [str(role.id) for role in member.roles],
            "joined_at": _date(member.joined_at), "timeout_until": _date(member.timed_out_until),
            "manageable": self._manageable(member),
        }

    def _message(self, message):
        me = message.guild.me if message.guild else None
        permissions = message.channel.permissions_for(me) if me else discord.Permissions.none()
        return {
            "id": str(message.id), "channel_id": str(message.channel.id),
            "author": {"id": str(message.author.id), "name": message.author.display_name,
                       "avatar": _avatar(message.author), "bot": message.author.bot},
            "content": message.content, "created_at": _date(message.created_at), "edited_at": _date(message.edited_at),
            "attachments": [{"id": str(a.id), "name": a.filename, "url": a.url, "size": a.size,
                             "content_type": a.content_type} for a in message.attachments],
            "reply_to": str(message.reference.message_id) if message.reference and message.reference.message_id else None,
            "can_delete": bool(me and (message.author.id == me.id or permissions.manage_messages)),
        }

    async def guild_detail(self, guild_id):
        guild = self._get_guild(guild_id)
        channels = [c for c in [*guild.channels, *guild.threads]
                    if not (isinstance(c, discord.Thread) and c.parent is None)
                    if guild.me and c.permissions_for(guild.me).view_channel]
        return {
            "guild": self._guild(guild), "channels": [self._channel(c) for c in channels],
            "categories": [{"id": str(c.id), "name": c.name} for c in channels if isinstance(c, discord.CategoryChannel)],
            "roles": [self._role(r) for r in reversed(guild.roles)],
        }

    @_translate_errors
    async def messages(self, channel_id, before=None, limit=50):
        integer_value(limit, "Limite", 1, 100)
        channel = self._get_channel(channel_id, messages=True)
        self._channel_permission(channel, "read_message_history")
        marker = discord.Object(int(exact_id(before, "ID da mensagem"))) if before is not None else None
        found = [m async for m in channel.history(limit=limit + 1, before=marker, oldest_first=False)]
        return {"messages": [self._message(m) for m in reversed(found[:limit])], "has_more": len(found) > limit}

    @_translate_errors
    async def members(self, guild_id, query="", limit=100):
        text_value(query, "Busca", 100, allow_empty=True)
        integer_value(limit, "Limite", 1, 100)
        guild = self._get_guild(guild_id)
        query = query.strip().casefold()
        known = {m.id: m for m in guild.members}
        if query and not guild.chunked:
            if query.isascii() and query.isdigit() and 0 < len(query) <= 20 and int(query):
                try:
                    member = await guild.fetch_member(int(query))
                except discord.NotFound:
                    pass
                else:
                    known[member.id] = member
            else:
                for member in await guild.query_members(query=query, limit=limit, cache=True):
                    known[member.id] = member
        found = sorted((m for m in known.values() if not query or query in m.name.casefold()
                        or query in m.display_name.casefold() or query == str(m.id)),
                       key=lambda m: (m.display_name.casefold(), m.id))
        return {"members": [self._member(m) for m in found[:limit]], "total": guild.member_count or len(known)}

    @_translate_errors
    async def send_message(self, channel_id, content, reply_to=None):
        text_value(content, "Mensagem", 2000)
        channel = self._get_channel(channel_id, messages=True)
        if not self._channel(channel)["can_send"]:
            raise PanelError("O bot não pode enviar mensagens neste canal. Confira permissões e arquivamento.", 403)
        reference = None
        if reply_to is not None:
            self._channel_permission(channel, "read_message_history")
            reference = await channel.fetch_message(int(exact_id(reply_to, "ID da mensagem")))
        message = await channel.send(content, reference=reference, allowed_mentions=discord.AllowedMentions.none())
        return self._message(message)

    @_translate_errors
    async def delete_message(self, channel_id, message_id):
        channel = self._get_channel(channel_id, messages=True)
        exact_id(message_id, "ID da mensagem")
        self._channel_permission(channel, "read_message_history")
        message = await channel.fetch_message(int(message_id))
        if not self._message(message)["can_delete"]:
            raise PanelError("O bot não pode apagar esta mensagem.", 403)
        await message.delete()

    @_translate_errors
    async def purge(self, channel_id, count):
        integer_value(count, "Quantidade", 1, 100)
        channel = self._get_channel(channel_id, messages=True)
        self._channel_permission(channel, "manage_messages")
        self._channel_permission(channel, "read_message_history")
        deleted = await channel.purge(limit=count, reason="Limpeza confirmada no painel local")
        return len(deleted)

    @_translate_errors
    async def create_channel(self, guild_id, name, kind, category_id=None):
        text_value(name, "Nome do canal", 100)
        if kind not in ("text", "voice", "category"):
            raise PanelError("Tipo de canal inválido.")
        guild = self._get_guild(guild_id)
        self._guild_permission(guild, "manage_channels")
        category = None
        if category_id is not None:
            if kind == "category":
                raise PanelError("Uma categoria não pode ficar dentro de outra categoria.")
            category = guild.get_channel(int(exact_id(category_id, "ID da categoria")))
            if not isinstance(category, discord.CategoryChannel):
                raise PanelError("Categoria não encontrada neste servidor.", 404)
            self._channel_permission(category, "manage_channels")
        reason = "Canal criado pelo painel local"
        if kind == "category":
            channel = await guild.create_category(name.strip(), reason=reason)
        elif kind == "voice":
            channel = await guild.create_voice_channel(name.strip(), category=category, reason=reason)
        else:
            channel = await guild.create_text_channel(name.strip(), category=category, reason=reason)
        self._invalidate(guild.id)
        return self._channel(channel)

    @_translate_errors
    async def update_channel(self, channel_id, changes):
        if not isinstance(changes, dict) or not changes or set(changes) - {"name", "topic", "slowmode_delay"}:
            raise PanelError("Informe nome, tópico ou modo lento para editar o canal.")
        channel = self._get_channel(channel_id)
        self._channel_permission(channel, "manage_threads" if isinstance(channel, discord.Thread) else "manage_channels")
        options = dict(changes)
        if "name" in options:
            options["name"] = text_value(options["name"], "Nome do canal", 100).strip()
        if "topic" in options:
            if not isinstance(channel, (discord.TextChannel, discord.ForumChannel)):
                raise PanelError("Este tipo de canal não tem um tópico editável.")
            text_value(options["topic"], "Tópico", 1024 if isinstance(channel, discord.TextChannel) else 4096, allow_empty=True)
        if "slowmode_delay" in options:
            if not isinstance(channel, (discord.TextChannel, discord.Thread, discord.ForumChannel)):
                raise PanelError("Este tipo de canal não oferece modo lento.")
            integer_value(options["slowmode_delay"], "Modo lento", 0, 21600)
        updated = await channel.edit(**options, reason="Canal editado pelo painel local")
        self._invalidate(channel.guild.id)
        return self._channel(updated or channel)

    @_translate_errors
    async def delete_channel(self, channel_id):
        channel = self._get_channel(channel_id)
        self._channel_permission(channel, "manage_threads" if isinstance(channel, discord.Thread) else "manage_channels")
        await channel.delete(reason="Exclusão confirmada no painel local")
        self._invalidate(channel.guild.id)

    @_translate_errors
    async def member_action(self, guild_id, member_id, action, params):
        permissions = {"kick": "kick_members", "ban": "ban_members", "unban": "ban_members",
                       "timeout": "moderate_members", "nickname": "manage_nicknames",
                       "add_role": "manage_roles", "remove_role": "manage_roles"}
        if not isinstance(action, str) or action not in permissions or not isinstance(params, dict):
            raise PanelError("Ação de moderação inválida.")
        guild = self._get_guild(guild_id)
        exact_id(member_id, "ID do membro")
        self._guild_permission(guild, permissions[action])
        reason = text_value(params.get("reason", ""), "Motivo", 512, allow_empty=True) or "Ação confirmada no painel local"
        target_id = int(member_id)
        if target_id in (guild.owner_id, guild.me.id):
            raise PanelError("Esta ação não está disponível para o dono do servidor ou para o próprio bot.", 403)
        if action == "unban":
            await guild.unban(discord.Object(target_id), reason=reason)
            self._invalidate(guild.id)
            return
        member = guild.get_member(target_id)
        if member is None:
            try:
                member = await guild.fetch_member(target_id)
            except discord.NotFound:
                if action != "ban":
                    raise
        if member is not None and not self._manageable(member):
            raise PanelError("O cargo mais alto do bot deve ficar acima do cargo deste membro.", 403)
        if action == "ban":
            await guild.ban(member or discord.Object(target_id), delete_message_seconds=0, reason=reason)
        elif action == "kick":
            await member.kick(reason=reason)
        elif action == "timeout":
            minutes = integer_value(params.get("minutes"), "Duração em minutos", 0, 40320)
            if member.guild_permissions.administrator:
                raise PanelError("O Discord não permite aplicar restrição a administradores.", 403)
            await member.timeout(timedelta(minutes=minutes) if minutes else None, reason=reason)
        elif action == "nickname":
            nickname = text_value(params.get("nickname", ""), "Apelido", 32, allow_empty=True)
            await member.edit(nick=nickname or None, reason=reason)
        else:
            role_id = exact_id(params.get("role_id"), "ID do cargo")
            role = guild.get_role(int(role_id))
            if role is None:
                raise PanelError("Cargo não encontrado neste servidor.", 404)
            if not self._role(role)["assignable"]:
                raise PanelError("Este cargo não pode ser gerenciado pelo bot.", 403)
            operation = member.add_roles if action == "add_role" else member.remove_roles
            await operation(role, reason=reason)
        self._invalidate(guild.id)
