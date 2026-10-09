"""Offline dashboard coverage using real discord.py models and mocked HTTP calls."""

import asyncio
from datetime import timedelta
import json
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, patch

import discord

from discord_panel.common import PanelError
from discord_panel import service


def user(user_id, name="Pessoa", bot=False):
    return {"id": str(user_id), "username": name, "discriminator": "0", "avatar": None, "bot": bot}


def guild_data(guild_id=100):
    return {
        "id": str(guild_id), "name": "Servidor", "owner_id": "99", "member_count": 3,
        "roles": [
            {"id": str(guild_id), "name": "@everyone", "position": 0, "permissions": "0"},
            {"id": "20", "name": "Bot", "position": 10, "permissions": str(discord.Permissions.all().value)},
            {"id": "21", "name": "Membro", "position": 1, "permissions": "0"},
            {"id": "22", "name": "Superior", "position": 11, "permissions": "0"},
            {"id": "23", "name": "Integração", "position": 2, "permissions": "0", "managed": True},
        ],
        "channels": [
            {"id": str(guild_id + 1), "name": "geral", "type": 0, "position": 0, "permission_overwrites": []},
            {"id": str(guild_id + 2), "name": "Categoria", "type": 4, "position": 1, "permission_overwrites": []},
            {"id": str(guild_id + 3), "name": "Voz", "type": 2, "position": 2,
             "permission_overwrites": [], "bitrate": 64000, "user_limit": 0},
        ],
        "members": [
            {"user": user(1, "Painel", True), "roles": ["20"], "flags": 0, "joined_at": "2026-01-01T00:00:00+00:00"},
            {"user": user(2, "Pessoa"), "roles": ["21"], "flags": 0, "joined_at": "2026-01-01T00:00:00+00:00"},
            {"user": user(3, "Superior"), "roles": ["22"], "flags": 0, "joined_at": "2026-01-01T00:00:00+00:00"},
        ],
    }


class BackendChecks(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        token_patch = patch.object(service, "load_token", return_value=None)
        token_patch.start()
        self.addCleanup(token_patch.stop)
        self.events = []
        self.backend = service.DiscordBackend(self.events.append)
        self.client = service._PanelClient(self.backend)
        await self.client.__aenter__()
        self.client._connection.user = discord.ClientUser(state=self.client._connection, data=user(1, "Painel", True))
        self.guild = self.client._connection._add_guild_from_data(guild_data())
        self.other = self.client._connection._add_guild_from_data(guild_data(200))
        self.backend.client = self.client
        self.backend._status = "ready"
        self.channel = self.guild.get_channel(101)

    async def asyncTearDown(self):
        await self.backend.disconnect()

    def message(self, message_id=300, author=2):
        return discord.Message(state=self.client._connection, channel=self.channel, data={
            "id": str(message_id), "channel_id": "101", "author": user(author), "content": "Olá",
            "timestamp": "2026-01-01T00:00:00+00:00", "edited_timestamp": None, "tts": False,
            "mention_everyone": False, "mentions": [], "mention_roles": [], "attachments": [],
            "embeds": [], "pinned": False, "type": 0,
        })

    async def test_serialization_and_real_permissions(self):
        state = self.backend.state()
        self.assertEqual(state["bot"]["id"], "1")
        self.assertEqual(state["guilds"][0]["id"], "100")
        detail = await self.backend.guild_detail("100")
        self.assertTrue(detail["guild"]["permissions"]["ban_members"])
        self.assertTrue(detail["channels"][0]["can_send"])
        self.assertTrue(detail["channels"][0]["can_manage_messages"])
        self.assertFalse(detail["channels"][2]["messageable"])
        self.assertFalse(detail["channels"][2]["can_manage_messages"])
        self.assertEqual(detail["categories"], [{"id": "102", "name": "Categoria"}])
        self.assertTrue(next(r for r in detail["roles"] if r["id"] == "21")["assignable"])
        self.assertFalse(next(r for r in detail["roles"] if r["id"] == "23")["assignable"])
        json.dumps(state)

    async def test_ids_are_exact_and_scoped(self):
        with self.assertRaises(PanelError):
            await self.backend.guild_detail(100)
        with self.assertRaises(PanelError):
            await self.backend.guild_detail("Servidor")
        with self.assertRaises(PanelError):
            await self.backend.guild_detail("1")
        with self.assertRaises(PanelError):
            await self.backend.create_channel("100", "novo", "text", "202")

    async def test_history_orders_and_paginates(self):
        async def history(**kwargs):
            self.assertEqual(kwargs["limit"], 3)
            self.assertEqual(kwargs["before"].id, 900)
            for ident in (303, 302, 301):
                yield self.message(ident)
        with patch.object(discord.TextChannel, "history", side_effect=history):
            result = await self.backend.messages("101", before="900", limit=2)
        self.assertEqual([m["id"] for m in result["messages"]], ["302", "303"])
        self.assertTrue(result["has_more"])

    async def test_history_exact_page_does_not_claim_more(self):
        async def history(**kwargs):
            yield self.message()
        with patch.object(discord.TextChannel, "history", side_effect=history):
            result = await self.backend.messages("101", limit=1)
        self.assertFalse(result["has_more"])

    async def test_send_disables_all_mentions_and_scopes_reply(self):
        with patch.object(discord.TextChannel, "send", AsyncMock(return_value=self.message(author=1))) as send, \
                patch.object(discord.TextChannel, "fetch_message", AsyncMock(return_value=self.message())) as fetch:
            result = await self.backend.send_message("101", "@everyone Oi", reply_to="300")
        fetch.assert_awaited_once_with(300)
        self.assertEqual(result["channel_id"], "101")
        options = send.call_args.kwargs
        self.assertEqual(options["allowed_mentions"].to_dict(), {"parse": []})
        self.assertEqual(options["reference"].id, 300)

    async def test_message_limits_reject_before_send(self):
        with patch.object(discord.TextChannel, "send", AsyncMock()) as send:
            for invalid in ("", "   ", "x" * 2001, 123):
                with self.subTest(invalid=str(invalid)[:20]), self.assertRaises(PanelError):
                    await self.backend.send_message("101", invalid)
            with self.assertRaises(PanelError):
                await self.backend.send_message("103", "texto")
        send.assert_not_awaited()

    async def test_message_permission_is_enforced(self):
        permissions = discord.Permissions.none()
        permissions.view_channel = True
        with patch.object(discord.TextChannel, "permissions_for", return_value=permissions):
            with self.assertRaises(PanelError) as caught:
                await self.backend.send_message("101", "texto")
            self.assertEqual(caught.exception.status, 403)
            with self.assertRaises(PanelError):
                await self.backend.messages("101")

    async def test_delete_and_purge_permission_and_bounds(self):
        message = self.message()
        with patch.object(discord.TextChannel, "fetch_message", AsyncMock(return_value=message)), \
                patch.object(discord.Message, "delete", AsyncMock()) as delete, \
                patch.object(discord.TextChannel, "purge", AsyncMock(return_value=[message])) as purge:
            await self.backend.delete_message("101", "300")
            delete.assert_awaited_once()
            self.assertEqual(await self.backend.purge("101", 10), 1)
            purge.assert_awaited_once_with(limit=10, reason="Limpeza confirmada no painel local")
            for count in (0, 101, True, "2"):
                with self.assertRaises(PanelError):
                    await self.backend.purge("101", count)

    async def test_own_message_can_be_deleted_without_manage_messages(self):
        permissions = discord.Permissions.none()
        permissions.view_channel = permissions.read_message_history = True
        with patch.object(discord.TextChannel, "permissions_for", return_value=permissions), \
                patch.object(discord.TextChannel, "fetch_message", AsyncMock(return_value=self.message(author=1))), \
                patch.object(discord.Message, "delete", AsyncMock()) as delete:
            await self.backend.delete_message("101", "300")
        delete.assert_awaited_once()

    async def test_other_message_cannot_be_deleted_without_manage_messages(self):
        permissions = discord.Permissions.none()
        permissions.view_channel = permissions.read_message_history = True
        with patch.object(discord.TextChannel, "permissions_for", return_value=permissions), \
                patch.object(discord.TextChannel, "fetch_message", AsyncMock(return_value=self.message())), \
                patch.object(discord.Message, "delete", AsyncMock()) as delete:
            with self.assertRaises(PanelError):
                await self.backend.delete_message("101", "300")
        delete.assert_not_awaited()

    async def test_channel_create_updates_and_delete(self):
        with patch.object(discord.Guild, "create_text_channel", AsyncMock(return_value=self.channel)) as create:
            result = await self.backend.create_channel("100", " novo ", "text", "102")
        self.assertEqual(create.call_args.args, ("novo",))
        self.assertEqual(create.call_args.kwargs["category"].id, 102)
        self.assertEqual(result["id"], "101")
        with patch.object(discord.TextChannel, "edit", AsyncMock(return_value=self.channel)) as edit:
            await self.backend.update_channel("101", {"topic": "", "slowmode_delay": 60})
        self.assertEqual(edit.call_args.kwargs["slowmode_delay"], 60)
        with patch.object(discord.TextChannel, "delete", AsyncMock()) as delete:
            await self.backend.delete_channel("101")
        delete.assert_awaited_once()
        self.assertEqual(self.events[-1], {"type": "invalidate", "data": {"guild_id": "100"}})

    async def test_channel_validation(self):
        cases = [("101", {}), ("101", {"id": "200"}), ("101", {"slowmode_delay": 21601}),
                 ("101", {"name": ""}), ("103", {"topic": "Não existe"}), ("103", {"slowmode_delay": 10})]
        for channel_id, changes in cases:
            with self.subTest(changes=changes), self.assertRaises(PanelError):
                await self.backend.update_channel(channel_id, changes)

    async def test_threads_handle_archival_and_parent_deleted_from_cache(self):
        thread = discord.Thread(guild=self.guild, state=self.client._connection, data={
            "id": "104", "parent_id": "101", "owner_id": "2", "name": "Conversa", "type": 11,
            "message_count": 0, "member_count": 1,
            "thread_metadata": {"archived": False, "auto_archive_duration": 1440,
                                "archive_timestamp": "2026-01-01T00:00:00+00:00"},
        })
        self.guild._threads[thread.id] = thread
        detail = await self.backend.guild_detail("100")
        serialized = next(c for c in detail["channels"] if c["id"] == "104")
        self.assertEqual(serialized["type"], "thread")
        self.assertTrue(serialized["can_send"])
        thread.archived = True
        with self.assertRaises(PanelError):
            await self.backend.send_message("104", "Mensagem")
        self.guild._remove_channel(self.channel)
        self.assertNotIn("104", [c["id"] for c in (await self.backend.guild_detail("100"))["channels"]])
        with self.assertRaises(PanelError) as caught:
            await self.backend.messages("104")
        self.assertEqual(caught.exception.status, 404)

    async def test_members_search_and_manageability(self):
        result = await self.backend.members("100", "pessoa")
        self.assertEqual([m["id"] for m in result["members"]], ["2"])
        self.assertTrue(result["members"][0]["manageable"])
        self.assertFalse((await self.backend.members("100", "3"))["members"][0]["manageable"])

    async def test_ban_preserves_messages(self):
        with patch.object(discord.Guild, "ban", AsyncMock()) as ban:
            await self.backend.member_action("100", "2", "ban", {"reason": "Motivo"})
        self.assertEqual(ban.call_args.args[0].id, 2)
        self.assertEqual(ban.call_args.kwargs["delete_message_seconds"], 0)

    async def test_ban_external_member_requires_actual_missing_member(self):
        response = SimpleNamespace(status=404, reason="Missing")
        with patch.object(discord.Guild, "fetch_member", AsyncMock(side_effect=discord.NotFound(response, "gone"))), \
                patch.object(discord.Guild, "ban", AsyncMock()) as ban:
            await self.backend.member_action("100", "456", "ban", {})
        self.assertEqual(ban.call_args.args[0].id, 456)
        with patch.object(discord.Guild, "fetch_member", AsyncMock(side_effect=discord.Forbidden(SimpleNamespace(status=403, reason="Denied"), "no"))), \
                patch.object(discord.Guild, "ban", AsyncMock()) as ban:
            with self.assertRaises(PanelError):
                await self.backend.member_action("100", "456", "ban", {})
        ban.assert_not_awaited()

    async def test_member_hierarchy_and_bot_owner_protection(self):
        with patch.object(discord.Guild, "ban", AsyncMock()) as ban:
            for member_id in ("1", "3", "99"):
                with self.subTest(member_id=member_id), self.assertRaises(PanelError):
                    await self.backend.member_action("100", member_id, "ban", {})
        ban.assert_not_awaited()

    async def test_timeout_and_clear(self):
        with patch.object(discord.Member, "timeout", AsyncMock()) as timeout:
            await self.backend.member_action("100", "2", "timeout", {"minutes": 60})
            self.assertEqual(timeout.call_args.args, (timedelta(minutes=60),))
            await self.backend.member_action("100", "2", "timeout", {"minutes": 0})
            self.assertEqual(timeout.call_args.args, (None,))
            with self.assertRaises(PanelError):
                await self.backend.member_action("100", "2", "timeout", {"minutes": 40321})

    async def test_roles_reject_foreign_managed_default_and_superior(self):
        with patch.object(discord.Member, "add_roles", AsyncMock()) as add:
            for role_id in ("200", "23", "100", "22"):
                with self.subTest(role_id=role_id), self.assertRaises(PanelError):
                    await self.backend.member_action("100", "2", "add_role", {"role_id": role_id})
            add.assert_not_awaited()
            await self.backend.member_action("100", "2", "add_role", {"role_id": "21"})
        self.assertEqual(add.call_args.args[0].id, 21)

    async def test_kick_nickname_remove_role_and_unban(self):
        with patch.object(discord.Member, "kick", AsyncMock()) as kick, \
                patch.object(discord.Member, "edit", AsyncMock()) as edit, \
                patch.object(discord.Member, "remove_roles", AsyncMock()) as remove, \
                patch.object(discord.Guild, "unban", AsyncMock()) as unban:
            await self.backend.member_action("100", "2", "kick", {})
            await self.backend.member_action("100", "2", "nickname", {"nickname": ""})
            await self.backend.member_action("100", "2", "remove_role", {"role_id": "21"})
            await self.backend.member_action("100", "777", "unban", {})
        kick.assert_awaited_once()
        self.assertIsNone(edit.call_args.kwargs["nick"])
        self.assertEqual(remove.call_args.args[0].id, 21)
        self.assertEqual(unban.call_args.args[0].id, 777)

    async def test_discord_errors_do_not_leak_server_text(self):
        response = SimpleNamespace(status=403, reason="Forbidden")
        with patch.object(discord.TextChannel, "send", AsyncMock(side_effect=discord.Forbidden(response, "secret-credential"))):
            with self.assertRaises(PanelError) as caught:
                await self.backend.send_message("101", "Mensagem")
        self.assertEqual(caught.exception.status, 403)
        self.assertNotIn("secret-credential", str(caught.exception))

    async def test_events_publish_string_ids_and_edited_message(self):
        await self.client.on_message(self.message())
        self.assertEqual(self.events[-1]["data"]["id"], "300")
        payload = SimpleNamespace(guild_id=100, channel_id=101, message_id=300)
        with patch.object(discord.TextChannel, "fetch_message", AsyncMock(return_value=self.message())):
            await self.client.on_raw_message_edit(payload)
        self.assertEqual(self.events[-1]["type"], "message")
        await self.client.on_raw_message_delete(payload)
        self.assertEqual(self.events[-1], {"type": "message_delete", "data": {"channel_id": "101", "id": "300"}})

    async def test_message_delete_supersedes_pending_edit_fetch(self):
        started = asyncio.Event()
        pending = asyncio.get_running_loop().create_future()

        async def fetch(message_id):
            started.set()
            return await pending

        payload = SimpleNamespace(guild_id=100, channel_id=101, message_id=300)
        with patch.object(discord.TextChannel, "fetch_message", side_effect=fetch):
            edit = asyncio.create_task(self.client.on_raw_message_edit(payload))
            await started.wait()
            await self.client.on_raw_message_delete(payload)
            pending.set_result(self.message())
            await edit
        self.assertEqual([event["type"] for event in self.events], ["message_delete"])
        self.assertFalse(self.client._message_edits)

    async def test_bulk_message_delete_supersedes_pending_edit_fetch(self):
        started = asyncio.Event()
        pending = asyncio.get_running_loop().create_future()

        async def fetch(message_id):
            started.set()
            return await pending

        payload = SimpleNamespace(guild_id=100, channel_id=101, message_id=300, message_ids={300, 301})
        with patch.object(discord.TextChannel, "fetch_message", side_effect=fetch):
            edit = asyncio.create_task(self.client.on_raw_message_edit(payload))
            await started.wait()
            await self.client.on_raw_bulk_message_delete(payload)
            pending.set_result(self.message())
            await edit
        self.assertEqual([event["type"] for event in self.events], ["message_delete", "message_delete"])
        self.assertFalse(self.client._message_edits)

    async def test_newer_message_edit_supersedes_slow_older_fetch(self):
        loop = asyncio.get_running_loop()
        pending = [loop.create_future(), loop.create_future()]
        started = [asyncio.Event(), asyncio.Event()]
        calls = 0

        async def fetch(message_id):
            nonlocal calls
            current = calls
            calls += 1
            started[current].set()
            return await pending[current]

        payload = SimpleNamespace(guild_id=100, channel_id=101, message_id=300)
        older, newer = self.message(), self.message()
        older.content, newer.content = "Antes", "Depois"
        with patch.object(discord.TextChannel, "fetch_message", side_effect=fetch):
            first = asyncio.create_task(self.client.on_raw_message_edit(payload))
            await started[0].wait()
            second = asyncio.create_task(self.client.on_raw_message_edit(payload))
            await started[1].wait()
            pending[1].set_result(newer)
            await second
            pending[0].set_result(older)
            await first
        self.assertEqual(len(self.events), 1)
        self.assertEqual(self.events[0]["data"]["content"], "Depois")
        self.assertFalse(self.client._message_edits)

    async def test_pending_edit_from_replaced_client_is_not_published(self):
        started = asyncio.Event()
        pending = asyncio.get_running_loop().create_future()

        async def fetch(message_id):
            started.set()
            return await pending

        payload = SimpleNamespace(guild_id=100, channel_id=101, message_id=300)
        replacement = service._PanelClient(self.backend)
        await replacement.__aenter__()
        try:
            with patch.object(discord.TextChannel, "fetch_message", side_effect=fetch), \
                    patch.object(self.backend, "_publish_message") as publish:
                edit = asyncio.create_task(self.client.on_raw_message_edit(payload))
                await started.wait()
                self.backend.client = replacement
                pending.set_result(self.message())
                await edit
            publish.assert_not_called()
            self.assertFalse(self.client._message_edits)
        finally:
            self.backend.client = self.client
            await replacement.close()

    async def test_disconnected_actions_are_rejected(self):
        self.backend._status = "reconnecting"
        with self.assertRaises(PanelError) as caught:
            await self.backend.send_message("101", "Mensagem")
        self.assertEqual(caught.exception.status, 409)


class FakeClient:
    def __init__(self, backend, failure=None):
        self.backend = backend
        self.failure = failure
        self.guilds = []
        self.user = None
        self.latency = float("nan")
        self.started = asyncio.Event()
        self.closed = False

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        await self.close()

    async def start(self, token, reconnect=True):
        self.started.set()
        if self.failure:
            raise self.failure
        await asyncio.Event().wait()

    def is_closed(self):
        return self.closed

    async def close(self):
        self.closed = True


class LifecycleChecks(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.events = []
        self.backend = service.DiscordBackend(self.events.append)
        self.load = patch.object(service, "load_token", return_value=None)
        self.load.start()
        self.addCleanup(self.load.stop)

    async def asyncTearDown(self):
        await self.backend.disconnect()

    async def test_connect_is_background_and_saves_only_ready(self):
        client = FakeClient(self.backend)
        with patch.object(service, "_PanelClient", return_value=client), patch.object(service, "save_token") as save:
            await self.backend.connect("token", save=True)
            self.assertEqual(self.backend.state()["status"], "connecting")
            save.assert_not_called()
            await client.started.wait()
            self.backend._ready(client)
            save.assert_called_once_with("token")
            self.assertEqual(self.backend.state()["status"], "ready")
            runner = self.backend._runner
            await self.backend.disconnect()
        self.assertTrue(runner.done())
        self.assertTrue(client.closed)
        self.assertEqual(self.backend.state()["status"], "disconnected")

    async def test_login_failure_is_safe_and_not_saved(self):
        client = FakeClient(self.backend, discord.LoginFailure("secret-token"))
        with patch.object(service, "_PanelClient", return_value=client), patch.object(service, "save_token") as save:
            await self.backend.connect("secret-token", save=True)
            await self.backend._runner
        self.assertEqual(self.backend.state()["status"], "error")
        self.assertNotIn("secret-token", json.dumps(self.backend.state()))
        self.assertTrue(client.closed)
        self.assertIsNone(self.backend._pending_save)
        save.assert_not_called()

    async def test_intents_error_explains_configuration(self):
        client = FakeClient(self.backend, discord.PrivilegedIntentsRequired(None))
        with patch.object(service, "_PanelClient", return_value=client):
            await self.backend.connect("token")
            await self.backend._runner
        self.assertIn("Message Content Intent", self.backend.state()["error"])

    async def test_network_failure_is_supervised_and_sanitized(self):
        client = FakeClient(self.backend, RuntimeError("secret-token"))
        with patch.object(service, "_PanelClient", return_value=client):
            await self.backend.connect("secret-token")
            await self.backend._runner
        self.assertEqual(self.backend.state()["status"], "error")
        self.assertNotIn("secret-token", json.dumps(self.backend.state()))

    async def test_explicit_token_wins_over_unreadable_saved_token(self):
        client = FakeClient(self.backend)
        with patch.object(service, "_PanelClient", return_value=client), \
                patch.object(service, "load_token", side_effect=OSError("cannot read")):
            await self.backend.connect("explicit", use_saved=True)
        self.assertEqual(self.backend._status, "connecting")

    async def test_saved_token_missing_is_not_silently_replaced_by_env(self):
        with patch.dict(service.os.environ, {"DISCORD_TOKEN": "environment"}):
            with self.assertRaises(PanelError):
                await self.backend.connect(use_saved=True)

    async def test_forget_during_connect_cancels_pending_save(self):
        client = FakeClient(self.backend)
        with patch.object(service, "_PanelClient", return_value=client), patch.object(service, "save_token") as save:
            await self.backend.connect("token", save=True)
            self.backend.cancel_token_save()
            self.backend._ready(client)
        save.assert_not_called()

    async def test_save_failure_keeps_connection_and_warns(self):
        client = FakeClient(self.backend)
        with patch.object(service, "_PanelClient", return_value=client), \
                patch.object(service, "save_token", side_effect=OSError("secret-token")):
            await self.backend.connect("secret-token", save=True)
            self.backend._ready(client)
        state = self.backend.state()
        self.assertEqual(state["status"], "ready")
        self.assertIn("salvar", state["error"])
        self.assertNotIn("secret-token", json.dumps(state))

    async def test_replace_connection_closes_old_runner_and_ignores_old_ready(self):
        first, second = FakeClient(self.backend), FakeClient(self.backend)
        with patch.object(service, "_PanelClient", side_effect=[first, second]):
            await self.backend.connect("first")
            await first.started.wait()
            runner = self.backend._runner
            await self.backend.connect("second")
            self.backend._ready(first)
        self.assertTrue(first.closed)
        self.assertTrue(runner.done())
        self.assertIs(self.backend.client, second)
        self.assertEqual(self.backend._status, "connecting")


if __name__ == "__main__":
    unittest.main()
