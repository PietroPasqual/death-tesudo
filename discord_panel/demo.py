"""A complete, offline playground for the Discord control panel.

All people, servers and conversations below are fictitious.  Operations stay in
memory and use the same contract and limits as the Discord-backed service.
"""

from copy import deepcopy
from datetime import datetime, timedelta, timezone
import re

from .common import PanelError, exact_id, integer_value, text_value


def _timestamp(value=None):
    return (value or datetime.now(timezone.utc)).isoformat()


class DemoBackend:
    def __init__(self, publish):
        self._publish = publish
        self._status = "ready"
        self._next_id = 1300000000000000000
        self._bot = {
            "id": "1200000000000000001", "name": "1984 Central", "avatar": None,
        }
        self._guilds = {}
        self._channels = {}
        self._roles = {}
        self._members = {}
        self._messages = {}
        self._bans = {}
        self._seed()

    def _new_id(self):
        self._next_id += 1
        return str(self._next_id)

    def _emit(self, kind, data):
        self._publish({"type": kind, "data": deepcopy(data)})

    def _changed(self, guild_id):
        self._emit("invalidate", {"guild_id": guild_id})
        self._emit("state", self.state())

    def _ready(self):
        if self._status != "ready":
            raise PanelError("A demonstração está desconectada. Abra a demonstração novamente.", 409)

    def _guild(self, guild_id):
        self._ready()
        exact_id(guild_id, "ID do servidor")
        if guild_id not in self._guilds:
            raise PanelError("Servidor não encontrado.", 404)
        return self._guilds[guild_id]

    def _channel(self, channel_id, *, messageable=False):
        self._ready()
        exact_id(channel_id, "ID do canal")
        channel = self._channels.get(channel_id)
        if channel is None:
            raise PanelError("Canal não encontrado.", 404)
        if messageable and not channel["messageable"]:
            raise PanelError("Este canal não possui uma conversa de texto.")
        return channel

    def _guild_summary(self, guild_id):
        guild = deepcopy(self._guilds[guild_id])
        guild.update(
            member_count=len(self._members[guild_id]),
            channel_count=sum(c["guild_id"] == guild_id for c in self._channels.values()),
            role_count=len(self._roles[guild_id]),
        )
        return guild

    def state(self):
        ready = self._status == "ready"
        return {
            "mode": "demo", "status": self._status,
            "bot": deepcopy(self._bot) if ready else None,
            "latency_ms": None, "error": None,
            "guilds": [self._guild_summary(gid) for gid in self._guilds] if ready else [],
            "has_saved_token": False,
        }

    async def connect(self, token="", save=False, use_saved=False):
        self._status = "ready"
        self._emit("state", self.state())

    async def disconnect(self):
        self._status = "disconnected"
        self._emit("state", self.state())

    async def guild_detail(self, guild_id):
        self._guild(guild_id)
        channels = sorted(
            (c for c in self._channels.values() if c["guild_id"] == guild_id),
            key=lambda channel: channel["position"],
        )
        return deepcopy({
            "guild": self._guild_summary(guild_id), "channels": channels,
            "categories": [{"id": c["id"], "name": c["name"]} for c in channels if c["type"] == "category"],
            "roles": self._roles[guild_id],
        })

    async def messages(self, channel_id, before=None, limit=50):
        self._channel(channel_id, messageable=True)
        integer_value(limit, "Limite", 1, 100)
        records = self._messages[channel_id]
        if before is not None:
            exact_id(before, "ID da mensagem")
            records = [message for message in records if int(message["id"]) < int(before)]
        return {"messages": deepcopy(records[-limit:]), "has_more": len(records) > limit}

    async def members(self, guild_id, query="", limit=100):
        self._guild(guild_id)
        text_value(query, "Busca", 100, allow_empty=True)
        integer_value(limit, "Limite", 1, 100)
        query = query.strip().casefold()
        records = [
            member for member in self._members[guild_id].values()
            if not query or any(query in member[key].casefold() for key in ("id", "name", "display_name"))
        ]
        return {"members": deepcopy(records[:limit]), "total": len(records)}

    async def send_message(self, channel_id, content, reply_to=None):
        channel = self._channel(channel_id, messageable=True)
        if not channel["can_send"]:
            raise PanelError("O bot não pode enviar mensagens neste canal.", 403)
        text_value(content, "Mensagem", 2000)
        if reply_to is not None:
            exact_id(reply_to, "ID da resposta")
            if not any(message["id"] == reply_to for message in self._messages[channel_id]):
                raise PanelError("A mensagem respondida não está neste canal.", 404)
        message = self._make_message(channel_id, self._bot, content, reply_to=reply_to)
        self._messages[channel_id].append(message)
        self._emit("message", message)
        return deepcopy(message)

    async def delete_message(self, channel_id, message_id):
        self._channel(channel_id, messageable=True)
        exact_id(message_id, "ID da mensagem")
        records = self._messages[channel_id]
        for index, message in enumerate(records):
            if message["id"] == message_id:
                del records[index]
                self._emit("message_delete", {"channel_id": channel_id, "id": message_id})
                return
        raise PanelError("Mensagem não encontrada neste canal.", 404)

    async def purge(self, channel_id, count):
        self._channel(channel_id, messageable=True)
        integer_value(count, "Quantidade", 1, 100)
        removed = self._messages[channel_id][-count:]
        del self._messages[channel_id][-count:]
        for message in removed:
            self._emit("message_delete", {"channel_id": channel_id, "id": message["id"]})
        return len(removed)

    def _name(self, name, kind):
        text_value(name, "Nome do canal", 100)
        name = name.strip()
        if kind == "text":
            name = re.sub(r"\s+", "-", name.lower())
        return name

    async def create_channel(self, guild_id, name, kind, category_id=None):
        self._guild(guild_id)
        if kind not in ("text", "voice", "category"):
            raise PanelError("Escolha um canal de texto, voz ou uma categoria.")
        name = self._name(name, kind)
        if category_id is not None:
            category = self._channel(category_id)
            if category["guild_id"] != guild_id or category["type"] != "category":
                raise PanelError("A categoria deve pertencer a este servidor.")
            if kind == "category":
                raise PanelError("Uma categoria não pode ficar dentro de outra categoria.")
        channel = self._make_channel(guild_id, name, kind, category_id)
        self._changed(guild_id)
        return deepcopy(channel)

    async def update_channel(self, channel_id, changes):
        channel = self._channel(channel_id)
        if not isinstance(changes, dict) or not changes:
            raise PanelError("Informe os campos do canal que deseja alterar.")
        if set(changes) - {"name", "topic", "slowmode_delay"}:
            raise PanelError("Campo de canal não permitido.")
        validated = {}
        if "name" in changes:
            validated["name"] = self._name(changes["name"], channel["type"])
        if "topic" in changes:
            if channel["type"] != "text":
                raise PanelError("Somente canais de texto possuem descrição nesta demonstração.")
            validated["topic"] = text_value(changes["topic"], "Descrição", 1024, allow_empty=True)
        if "slowmode_delay" in changes:
            if channel["type"] != "text":
                raise PanelError("O modo lento está disponível nos canais de texto.")
            validated["slowmode_delay"] = integer_value(changes["slowmode_delay"], "Modo lento", 0, 21600)
        channel.update(validated)
        self._changed(channel["guild_id"])
        return deepcopy(channel)

    async def delete_channel(self, channel_id):
        channel = self._channel(channel_id)
        # Discord retains a category's children as uncategorized channels.
        for child in self._channels.values():
            if child["category_id"] == channel_id:
                child["category_id"] = None
        del self._channels[channel_id]
        self._messages.pop(channel_id, None)
        self._changed(channel["guild_id"])

    async def member_action(self, guild_id, member_id, action, params):
        self._guild(guild_id)
        exact_id(member_id, "ID do membro")
        if not isinstance(params, dict):
            raise PanelError("Parâmetros de moderação inválidos.")
        if "reason" in params:
            text_value(params["reason"], "Motivo", 512, allow_empty=True)
        if action not in ("kick", "ban", "unban", "timeout", "nickname", "add_role", "remove_role"):
            raise PanelError("Ação de moderação inválida.")
        member = self._members[guild_id].get(member_id)
        if action == "unban":
            if member_id not in self._bans[guild_id]:
                raise PanelError("Este usuário não está banido do servidor.", 404)
            del self._bans[guild_id][member_id]
        else:
            if member is None and action != "ban":
                raise PanelError("Membro não encontrado neste servidor.", 404)
            if member is not None and not member["manageable"]:
                raise PanelError("O bot não pode moderar este membro por sua posição no servidor.", 403)
            if action in ("kick", "ban"):
                if action == "ban":
                    self._bans[guild_id][member_id] = deepcopy(member)
                self._members[guild_id].pop(member_id, None)
            elif action == "timeout":
                minutes = integer_value(params.get("minutes"), "Duração em minutos", 0, 40320)
                member["timeout_until"] = _timestamp(datetime.now(timezone.utc) + timedelta(minutes=minutes)) if minutes else None
            elif action == "nickname":
                nickname = text_value(params.get("nickname"), "Apelido", 32, allow_empty=True)
                member["display_name"] = nickname.strip() or member["name"]
            else:
                role_id = exact_id(params.get("role_id"), "ID do cargo")
                role = next((role for role in self._roles[guild_id] if role["id"] == role_id), None)
                if role is None:
                    raise PanelError("Cargo não encontrado neste servidor.", 404)
                if not role["assignable"]:
                    raise PanelError("O bot não pode atribuir ou remover este cargo.", 403)
                if action == "add_role" and role_id not in member["role_ids"]:
                    member["role_ids"].append(role_id)
                elif action == "remove_role" and role_id in member["role_ids"]:
                    member["role_ids"].remove(role_id)
        self._changed(guild_id)

    def _make_channel(self, guild_id, name, kind="text", category_id=None, topic=None):
        positions = [c["position"] for c in self._channels.values() if c["guild_id"] == guild_id]
        channel = {
            "id": self._new_id(), "guild_id": guild_id, "name": name, "type": kind,
            "category_id": category_id, "position": max(positions, default=-1) + 1,
            "topic": topic, "slowmode_delay": 0, "messageable": kind == "text",
            "can_send": kind == "text", "can_manage": True,
            "can_manage_messages": kind == "text",
        }
        self._channels[channel["id"]] = channel
        if channel["messageable"]:
            self._messages[channel["id"]] = []
        return channel

    def _make_message(self, channel_id, author, content, *, created_at=None, reply_to=None):
        return {
            "id": self._new_id(), "channel_id": channel_id,
            "author": {
                "id": author["id"], "name": author.get("display_name", author["name"]),
                "avatar": author.get("avatar"), "bot": author.get("bot", author["id"] == self._bot["id"]),
            },
            "content": content, "created_at": _timestamp(created_at), "edited_at": None,
            "attachments": [], "reply_to": reply_to, "can_delete": True,
        }

    def _seed(self):
        now = datetime.now(timezone.utc)
        people = [
            ("lara.m", "Lara Martins"), ("caio.dev", "Caio Oliveira"),
            ("bia.costa", "Bia Costa"), ("rafa.s", "Rafael Santos"),
            ("julia.alves", "Júlia Alves"), ("lucas.rocha", "Lucas Rocha"),
            ("nina.lima", "Nina Lima"), ("pedro.m", "Pedro Melo"),
            ("ana.design", "Ana Freitas"), ("davi.c", "Davi Carvalho"),
            ("leo.p", "Leonardo Pires"), ("sofia.r", "Sofia Ribeiro"),
        ]
        guild_specs = [
            ("1200000000000000101", "Estúdio Criativo", "Lara Martins"),
            ("1200000000000000102", "Comunidade Dev", "Caio Oliveira"),
            ("1200000000000000103", "Laboratório", "Júlia Alves"),
        ]
        for offset, (guild_id, name, owner) in enumerate(guild_specs):
            self._guilds[guild_id] = {
                "id": guild_id, "name": name, "icon": None, "owner_name": owner,
                "created_at": _timestamp(now - timedelta(days=430 - offset * 80)),
                "permissions": dict.fromkeys((
                    "manage_channels", "manage_messages", "kick_members", "ban_members",
                    "moderate_members", "manage_roles", "manage_nicknames", "administrator",
                ), True),
            }
            roles = [{
                "id": guild_id, "name": "@everyone", "color": "#94a3b8", "position": 0,
                "managed": False, "is_default": True, "assignable": False, "admin": False,
            }]
            for position, (role_name, color, assignable, admin) in enumerate((
                ("Comunidade", "#94a3b8", True, False),
                ("Criadores", "#38e5c0", True, False),
                ("Moderação", "#a78bfa", True, False),
                ("Administração", "#fbbf24", False, True),
                ("1984 Central", "#38e5c0", False, False),
            ), start=1):
                roles.append({
                    "id": self._new_id(), "name": role_name, "color": color,
                    "position": position, "managed": role_name == "1984 Central",
                    "is_default": False, "assignable": assignable, "admin": admin,
                })
            self._roles[guild_id] = roles
            members = {}
            for index, (username, display_name) in enumerate(people[:12 - offset * 3]):
                member_id = str(1200000000000001000 + index)
                owner_member = display_name == owner
                members[member_id] = {
                    "id": member_id, "name": username, "display_name": display_name,
                    "avatar": None, "bot": False,
                    "role_ids": [roles[1]["id"], roles[4 if owner_member else 2 if index % 3 == 0 else 1]["id"]],
                    "joined_at": _timestamp(now - timedelta(days=240 - index * 12)),
                    "timeout_until": None, "manageable": not owner_member,
                }
                members[member_id]["role_ids"] = list(dict.fromkeys(members[member_id]["role_ids"]))
            members[self._bot["id"]] = {
                **self._bot, "display_name": self._bot["name"], "bot": True,
                "role_ids": [roles[-1]["id"]], "joined_at": _timestamp(now - timedelta(days=92)),
                "timeout_until": None, "manageable": False,
            }
            self._members[guild_id] = members
            self._bans[guild_id] = {}
            community = self._make_channel(guild_id, "Comunidade", "category")
            general = self._make_channel(
                guild_id, "geral", category_id=community["id"],
                topic="Um espaço para compartilhar ideias, tirar dúvidas e construir juntos. ✨",
            )
            announcements = self._make_channel(guild_id, "avisos", category_id=community["id"], topic="Novidades e próximos encontros da comunidade.")
            introductions = self._make_channel(guild_id, "apresentações", category_id=community["id"], topic="Chegou agora? Conte um pouco sobre você.")
            projects = self._make_channel(guild_id, "Projetos", "category")
            feedback = self._make_channel(guild_id, "feedback", category_id=projects["id"], topic="Compartilhe trabalhos em andamento e receba sugestões.")
            resources = self._make_channel(guild_id, "referências", category_id=projects["id"], topic="Ferramentas, leituras e ideias que merecem ser guardadas.")
            self._make_channel(guild_id, "Sala de criação", "voice", projects["id"])
            self._make_channel(guild_id, "Café & conversa", "voice", community["id"])
            conversation = [
                (0, "Bom dia, pessoal! ☀️ Como estão os projetos desta semana?"),
                (1, "Bom dia! Terminei a primeira versão do site do coletivo. Hoje vou revisar a navegação no celular."),
                (2, "Que massa, Caio! Se quiser outro olhar, posso testar no intervalo."),
                (1, "Vou compartilhar em #feedback daqui a pouco. Obrigado, Bia!"),
                (3, "Separei algumas referências de tipografia para o encontro de quinta. Estão em #referências 📚"),
                (4, "Já salvei aqui. Aquela combinação com a fonte serifada ficou muito boa."),
                (5, "Pessoal, o encontro continua às 19h? Quero reservar a agenda."),
                (0, "Sim! Quinta, às 19h, na Sala de criação. Vamos conversar sobre os projetos em andamento."),
                (2, "Vou levar o protótipo do aplicativo. Estou precisando de uma opinião sobre o primeiro acesso."),
                (3, "Pode contar comigo. Tenho algumas ideias para deixar esse fluxo mais leve."),
                (1, "Acabei de subir a atualização! O menu já funciona com teclado e os contrastes estão revisados."),
                (4, "Acabei de testar. A navegação ficou muito mais clara, principalmente no celular 🙌"),
                (0, "Adoro ver essa troca acontecendo. Compartilhem as novidades por aqui!"),
            ]
            members_list = list(members.values())
            for index, (author_index, content) in enumerate(conversation):
                message = self._make_message(
                    general["id"], members_list[author_index % (len(members_list) - 1)], content,
                    created_at=now - timedelta(minutes=43 - index * 3),
                )
                self._messages[general["id"]].append(message)
            for channel, content in (
                (announcements, "📌 Nosso próximo encontro acontece quinta, às 19h, na Sala de criação. Traga um projeto, uma dúvida ou apenas sua curiosidade!"),
                (introductions, "Boas-vindas! Diga seu nome, no que você está trabalhando e algo que gostaria de aprender."),
                (feedback, "Este é o espaço para trocar feedback. Ao compartilhar um projeto, conte qual problema ele resolve e em que parte você precisa de ajuda."),
                (resources, "Uma boa referência vem acompanhada de contexto: o que chamou sua atenção e onde aquela ideia poderia ser útil?"),
            ):
                self._messages[channel["id"]].append(self._make_message(
                    channel["id"], members_list[0], content, created_at=now - timedelta(hours=2),
                ))
