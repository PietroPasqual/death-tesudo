"""Exercise the dashboard playground without Discord, credentials or network."""

import unittest
from datetime import datetime, timezone

from discord_panel.common import PanelError
from discord_panel.demo import DemoBackend


class DemoBackendTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.events = []
        self.backend = DemoBackend(self.events.append)
        self.guild_id = self.backend.state()["guilds"][0]["id"]
        self.detail = await self.backend.guild_detail(self.guild_id)
        self.channel = next(c for c in self.detail["channels"] if c["name"] == "geral")
        self.channel_id = self.channel["id"]
        members = await self.backend.members(self.guild_id)
        self.member = next(m for m in members["members"] if m["manageable"])

    async def test_seeded_statistics_and_string_ids_match_records(self):
        state = self.backend.state()
        self.assertEqual((state["mode"], state["status"]), ("demo", "ready"))
        self.assertIsNone(state["latency_ms"])
        for guild in state["guilds"]:
            detail = await self.backend.guild_detail(guild["id"])
            members = await self.backend.members(guild["id"])
            self.assertGreater(int(guild["id"]), 2**53)
            self.assertEqual(guild["member_count"], len(members["members"]))
            self.assertEqual(guild["channel_count"], len(detail["channels"]))
            self.assertEqual(guild["role_count"], len(detail["roles"]))
            self.assertTrue(all(isinstance(c["id"], str) for c in detail["channels"]))

    async def test_returned_state_detail_members_and_events_are_independent(self):
        state = self.backend.state()
        state["guilds"][0]["name"] = "mutated"
        self.detail["channels"][0]["name"] = "mutated"
        self.member["role_ids"].clear()
        self.assertNotEqual(self.backend.state()["guilds"][0]["name"], "mutated")
        current = await self.backend.guild_detail(self.guild_id)
        self.assertNotEqual(current["channels"][0]["name"], "mutated")
        sent = await self.backend.send_message(self.channel_id, "Mensagem de teste")
        sent["content"] = "mutated"
        self.events[-1]["data"]["content"] = "event mutated"
        records = await self.backend.messages(self.channel_id)
        self.assertEqual(records["messages"][-1]["content"], "Mensagem de teste")

    async def test_history_paginates_older_messages_chronologically_without_overlap(self):
        first = await self.backend.messages(self.channel_id, limit=5)
        second = await self.backend.messages(self.channel_id, before=first["messages"][0]["id"], limit=5)
        third = await self.backend.messages(self.channel_id, before=second["messages"][0]["id"], limit=5)
        records = third["messages"] + second["messages"] + first["messages"]
        self.assertTrue(first["has_more"])
        self.assertTrue(second["has_more"])
        self.assertFalse(third["has_more"])
        self.assertEqual(len(records), 13)
        self.assertEqual(len({m["id"] for m in records}), 13)
        self.assertEqual([int(m["id"]) for m in records], sorted(int(m["id"]) for m in records))

    async def test_send_reply_and_delete_publish_exact_identifiers(self):
        previous = (await self.backend.messages(self.channel_id))["messages"][-1]
        sent = await self.backend.send_message(self.channel_id, "  Texto\ncom espaços  ", previous["id"])
        self.assertEqual(sent["content"], "  Texto\ncom espaços  ")
        self.assertEqual(sent["reply_to"], previous["id"])
        self.assertTrue(sent["author"]["bot"])
        self.assertEqual(self.events[-1], {"type": "message", "data": sent})
        await self.backend.delete_message(self.channel_id, sent["id"])
        self.assertEqual(self.events[-1], {"type": "message_delete", "data": {"channel_id": self.channel_id, "id": sent["id"]}})
        records = await self.backend.messages(self.channel_id)
        self.assertNotIn(sent["id"], [m["id"] for m in records["messages"]])

    async def test_reply_and_delete_cannot_target_another_channel(self):
        other = next(c for c in self.detail["channels"] if c["name"] == "avisos")
        foreign = (await self.backend.messages(other["id"]))["messages"][0]
        with self.assertRaises(PanelError) as caught:
            await self.backend.send_message(self.channel_id, "resposta", foreign["id"])
        self.assertEqual(caught.exception.status, 404)
        with self.assertRaises(PanelError):
            await self.backend.delete_message(self.channel_id, foreign["id"])
        self.assertEqual(len((await self.backend.messages(other["id"]))["messages"]), 1)

    async def test_purge_returns_actual_deleted_count_and_publishes_each(self):
        count = await self.backend.purge(self.channel_id, 100)
        self.assertEqual(count, 13)
        self.assertEqual(len([e for e in self.events if e["type"] == "message_delete"]), count)
        self.assertEqual(await self.backend.purge(self.channel_id, 5), 0)
        self.assertEqual((await self.backend.messages(self.channel_id))["messages"], [])

    async def test_invalid_limits_and_message_content_are_rejected(self):
        for invalid in (0, 101, True, "10", None):
            with self.subTest(limit=invalid):
                with self.assertRaises(PanelError):
                    await self.backend.messages(self.channel_id, limit=invalid)
                with self.assertRaises(PanelError):
                    await self.backend.purge(self.channel_id, invalid)
        for invalid in (None, 1, "", " \n ", "a" * 2001):
            with self.subTest(content=invalid):
                with self.assertRaises(PanelError):
                    await self.backend.send_message(self.channel_id, invalid)

    async def test_ids_must_be_exact_strings_and_unknown_ids_return_404(self):
        for invalid in (int(self.channel_id), "#geral", "0", "-1", "1e18", "1" * 21):
            with self.subTest(channel=invalid):
                with self.assertRaises(PanelError):
                    await self.backend.messages(invalid)
        with self.assertRaises(PanelError) as caught:
            await self.backend.messages("999999999999999999")
        self.assertEqual(caught.exception.status, 404)

    async def test_voice_channels_do_not_accept_chat_operations(self):
        voice = next(c for c in self.detail["channels"] if c["type"] == "voice")
        for operation in (
            self.backend.messages(voice["id"]),
            self.backend.send_message(voice["id"], "oi"),
            self.backend.purge(voice["id"], 1),
        ):
            with self.assertRaises(PanelError):
                await operation

    async def test_create_edit_delete_channel_updates_derived_counts_and_events(self):
        initial_count = self.detail["guild"]["channel_count"]
        category_id = self.detail["categories"][0]["id"]
        new = await self.backend.create_channel(self.guild_id, "Novo Projeto", "text", category_id)
        self.assertEqual(new["name"], "novo-projeto")
        self.assertEqual(new["category_id"], category_id)
        edited = await self.backend.update_channel(new["id"], {"topic": "Novo assunto", "slowmode_delay": 30})
        self.assertEqual((edited["topic"], edited["slowmode_delay"]), ("Novo assunto", 30))
        detail = await self.backend.guild_detail(self.guild_id)
        self.assertEqual(detail["guild"]["channel_count"], initial_count + 1)
        await self.backend.delete_channel(new["id"])
        detail = await self.backend.guild_detail(self.guild_id)
        self.assertEqual(detail["guild"]["channel_count"], initial_count)
        self.assertEqual([e["type"] for e in self.events], ["invalidate", "state"] * 3)

    async def test_channel_update_validates_all_fields_before_mutating(self):
        with self.assertRaises(PanelError):
            await self.backend.update_channel(self.channel_id, {"name": "alterado", "slowmode_delay": -1})
        detail = await self.backend.guild_detail(self.guild_id)
        self.assertEqual(next(c for c in detail["channels"] if c["id"] == self.channel_id)["name"], "geral")
        for invalid in ({}, {"guild_id": self.guild_id}, {"topic": "a" * 1025}):
            with self.assertRaises(PanelError):
                await self.backend.update_channel(self.channel_id, invalid)

    async def test_category_deletion_retains_and_uncategorizes_children(self):
        category_id = self.channel["category_id"]
        await self.backend.delete_channel(category_id)
        detail = await self.backend.guild_detail(self.guild_id)
        general = next(c for c in detail["channels"] if c["id"] == self.channel_id)
        self.assertIsNone(general["category_id"])
        self.assertEqual(len((await self.backend.messages(self.channel_id))["messages"]), 13)

    async def test_categories_must_belong_to_the_server_and_cannot_be_nested(self):
        other_id = self.backend.state()["guilds"][1]["id"]
        other_category = (await self.backend.guild_detail(other_id))["categories"][0]["id"]
        for category_id, kind in ((other_category, "text"), (self.channel_id, "text"), (self.detail["categories"][0]["id"], "category")):
            with self.assertRaises(PanelError):
                await self.backend.create_channel(self.guild_id, "Canal", kind, category_id)

    async def test_member_search_matches_names_and_ids_and_is_limited(self):
        by_name = await self.backend.members(self.guild_id, "CAIO", limit=1)
        self.assertEqual(by_name["total"], 1)
        self.assertEqual(by_name["members"][0]["display_name"], "Caio Oliveira")
        by_id = await self.backend.members(self.guild_id, self.member["id"])
        self.assertEqual([m["id"] for m in by_id["members"]], [self.member["id"]])
        limited = await self.backend.members(self.guild_id, limit=2)
        self.assertEqual(len(limited["members"]), 2)
        self.assertEqual(limited["total"], self.detail["guild"]["member_count"])

    async def test_timeout_can_be_applied_and_removed(self):
        await self.backend.member_action(self.guild_id, self.member["id"], "timeout", {"minutes": 10})
        member = (await self.backend.members(self.guild_id, self.member["id"]))["members"][0]
        self.assertGreater(datetime.fromisoformat(member["timeout_until"]), datetime.now(timezone.utc))
        await self.backend.member_action(self.guild_id, self.member["id"], "timeout", {"minutes": 0})
        member = (await self.backend.members(self.guild_id, self.member["id"]))["members"][0]
        self.assertIsNone(member["timeout_until"])

    async def test_nickname_and_roles_persist_and_role_addition_is_idempotent(self):
        await self.backend.member_action(self.guild_id, self.member["id"], "nickname", {"nickname": "Caio | dev"})
        role = next(r for r in self.detail["roles"] if r["name"] == "Moderação")
        for _ in range(2):
            await self.backend.member_action(self.guild_id, self.member["id"], "add_role", {"role_id": role["id"]})
        member = (await self.backend.members(self.guild_id, self.member["id"]))["members"][0]
        self.assertEqual(member["display_name"], "Caio | dev")
        self.assertEqual(member["role_ids"].count(role["id"]), 1)
        await self.backend.member_action(self.guild_id, self.member["id"], "remove_role", {"role_id": role["id"]})
        await self.backend.member_action(self.guild_id, self.member["id"], "nickname", {"nickname": ""})
        member = (await self.backend.members(self.guild_id, self.member["id"]))["members"][0]
        self.assertEqual(member["display_name"], member["name"])
        self.assertNotIn(role["id"], member["role_ids"])

    async def test_owner_bot_and_unassignable_roles_are_protected(self):
        members = (await self.backend.members(self.guild_id))["members"]
        for member in (m for m in members if not m["manageable"]):
            with self.assertRaises(PanelError) as caught:
                await self.backend.member_action(self.guild_id, member["id"], "kick", {})
            self.assertEqual(caught.exception.status, 403)
        for role in (r for r in self.detail["roles"] if not r["assignable"]):
            with self.assertRaises(PanelError):
                await self.backend.member_action(self.guild_id, self.member["id"], "add_role", {"role_id": role["id"]})

    async def test_roles_cannot_be_taken_from_another_server(self):
        other_id = self.backend.state()["guilds"][1]["id"]
        role = next(r for r in (await self.backend.guild_detail(other_id))["roles"] if r["assignable"])
        with self.assertRaises(PanelError) as caught:
            await self.backend.member_action(self.guild_id, self.member["id"], "add_role", {"role_id": role["id"]})
        self.assertEqual(caught.exception.status, 404)

    async def test_ban_preserves_messages_and_unban_does_not_rejoin(self):
        initial = await self.backend.messages(self.channel_id)
        await self.backend.member_action(self.guild_id, self.member["id"], "ban", {"reason": "Teste local"})
        self.assertEqual(await self.backend.messages(self.channel_id), initial)
        self.assertEqual((await self.backend.members(self.guild_id, self.member["id"]))["total"], 0)
        await self.backend.member_action(self.guild_id, self.member["id"], "unban", {})
        self.assertEqual((await self.backend.members(self.guild_id, self.member["id"]))["total"], 0)
        with self.assertRaises(PanelError):
            await self.backend.member_action(self.guild_id, self.member["id"], "unban", {})

    async def test_absent_user_can_be_banned_by_id_but_not_kicked(self):
        absent_id = "1299999999999999999"
        with self.assertRaises(PanelError):
            await self.backend.member_action(self.guild_id, absent_id, "kick", {})
        await self.backend.member_action(self.guild_id, absent_id, "ban", {})
        await self.backend.member_action(self.guild_id, absent_id, "unban", {})

    async def test_invalid_moderation_is_rejected_without_changes(self):
        before = await self.backend.members(self.guild_id)
        invalid = [
            ("unknown", {}), ("timeout", {"minutes": True}),
            ("timeout", {"minutes": 40321}), ("nickname", {"nickname": "a" * 33}),
            ("ban", {"reason": "a" * 513}), ("add_role", {"role_id": 123}),
        ]
        for action, params in invalid:
            with self.subTest(action=action, params=params):
                with self.assertRaises(PanelError):
                    await self.backend.member_action(self.guild_id, self.member["id"], action, params)
        self.assertEqual(await self.backend.members(self.guild_id), before)

    async def test_disconnect_blocks_operations_and_connect_restores_playground(self):
        await self.backend.disconnect()
        self.assertEqual(self.backend.state()["status"], "disconnected")
        self.assertEqual(self.backend.state()["guilds"], [])
        with self.assertRaises(PanelError) as caught:
            await self.backend.messages(self.channel_id)
        self.assertEqual(caught.exception.status, 409)
        await self.backend.connect()
        self.assertEqual(self.backend.state()["status"], "ready")
        self.assertEqual(len((await self.backend.messages(self.channel_id))["messages"]), 13)


if __name__ == "__main__":
    unittest.main()
