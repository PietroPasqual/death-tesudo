"""Real local HTTP checks: authentication, CSRF, validation and demo workflows."""
import asyncio
import json
import unittest
from unittest.mock import AsyncMock, patch

from aiohttp.test_utils import TestClient, TestServer

import dashboard


class PanelHTTPTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.app = dashboard.create_app(demo=True)
        self.controller = self.app[dashboard.CONTROLLER]
        self.client = TestClient(TestServer(self.app, host="127.0.0.1"))
        await self.client.start_server()
        response = await self.client.post("/api/session", json={"key": self.controller.access_key})
        self.assertEqual(response.status, 200)
        self.csrf = (await response.json())["csrf"]
        self.headers = {"X-CSRF-Token": self.csrf}
        self.guild = self.controller.backend.state()["guilds"][0]["id"]
        detail = await self.controller.backend.guild_detail(self.guild)
        self.channel = next(c["id"] for c in detail["channels"] if c["type"] == "text" and c["can_send"])

    async def asyncTearDown(self):
        await self.client.close()

    async def mutate(self, method, path, data):
        return await getattr(self.client, method)(path, json=data, headers=self.headers)

    async def test_session_cookie_is_private_and_state_has_no_credential(self):
        response = await self.client.get("/api/session")
        self.assertEqual(response.status, 200)
        cookie = response.cookies[dashboard.COOKIE]
        self.assertTrue(cookie["httponly"])
        self.assertEqual(cookie["samesite"], "Strict")
        state = await self.client.get("/api/state")
        raw = await state.text()
        self.assertNotIn(self.controller.access_key, raw)
        self.assertNotIn(self.controller.session_key, raw)
        self.assertIn("frame-ancestors 'none'", state.headers["Content-Security-Policy"])
        self.assertEqual(state.headers["Cache-Control"], "no-store")

    async def test_authentication_required(self):
        self.client.session.cookie_jar.clear()
        for endpoint in ("/api/state", "/api/events", "/api/activity", "/api/session"):
            response = await self.client.get(endpoint)
            self.assertEqual(response.status, 401, endpoint)
        response = await self.client.post("/api/session", json={"key": "wrong"})
        self.assertEqual(response.status, 401)

    async def test_local_brand_assets_are_served_without_exposing_other_files(self):
        for name, signature in (("app-icon.png", b"\x89PNG"), ("app-icon.ico", b"\x00\x00\x01\x00"),
                                ("SpaceGrotesk.ttf", b"\x00\x01\x00\x00"), ("IBMPlexMono.ttf", b"\x00\x01\x00\x00")):
            response = await self.client.get("/" + name)
            self.assertEqual(response.status, 200, name)
            self.assertTrue((await response.read()).startswith(signature), name)
        for name in ("desktop.py", "README.md", "requirements.txt"):
            self.assertEqual((await self.client.get("/" + name)).status, 404, name)

    async def test_csrf_and_cross_origin_block_mutations(self):
        initial = self.controller.backend.state()["status"]
        response = await self.client.post("/api/disconnect", json={})
        self.assertEqual(response.status, 403)
        response = await self.client.post("/api/disconnect", json={}, headers={**self.headers, "Origin": "https://attacker.example"})
        self.assertEqual(response.status, 403)
        self.assertEqual(self.controller.backend.state()["status"], initial)

    async def test_dns_rebinding_host_and_bootstrap_origin_rejected(self):
        response = await self.client.get("/api/state", headers={"Host": "attacker.example:8765"})
        self.assertEqual(response.status, 403)
        response = await self.client.post("/api/session", json={"key": self.controller.access_key}, headers={"Origin": "null"})
        self.assertEqual(response.status, 403)

    async def test_invalid_json_and_size_are_handled(self):
        response = await self.client.post("/api/demo", data="{", headers={**self.headers, "Content-Type": "application/json"})
        self.assertEqual(response.status, 400)
        response = await self.mutate("post", "/api/demo", [])
        self.assertEqual(response.status, 400)
        response = await self.client.post("/api/demo", data="{}", headers=self.headers)
        self.assertEqual(response.status, 415)
        response = await self.mutate("post", "/api/demo", {"padding": "x" * 20000})
        self.assertEqual(response.status, 413)

    async def test_chat_reply_delete_confirmation_and_activity(self):
        endpoint = f"/api/channels/{self.channel}/messages"
        content = '<img src=x onerror="alert(1)"> conteúdo preservado'
        response = await self.mutate("post", endpoint, {"content": content})
        self.assertEqual(response.status, 201)
        message = await response.json()
        self.assertEqual(message["content"], content)
        self.assertIsInstance(message["id"], str)
        reply = await self.mutate("post", endpoint, {"content": "Resposta", "reply_to": message["id"]})
        self.assertEqual((await reply.json())["reply_to"], message["id"])
        denied = await self.mutate("delete", endpoint + "/" + message["id"], {"confirmed": "true"})
        self.assertEqual(denied.status, 400)
        deleted = await self.mutate("delete", endpoint + "/" + message["id"], {"confirmed": True})
        self.assertEqual(deleted.status, 200)
        history = await self.client.get(endpoint)
        self.assertNotIn(message["id"], [m["id"] for m in (await history.json())["messages"]])
        activity = await self.client.get("/api/activity")
        entries = (await activity.json())["items"]
        self.assertEqual(len(entries), 3)
        self.assertEqual(entries[0]["title"], "Mensagem excluída")

    async def test_channel_create_edit_delete_and_invalid_options(self):
        response = await self.mutate("post", f"/api/guilds/{self.guild}/channels", {"name": "painel-teste", "type": "text"})
        self.assertEqual(response.status, 201)
        channel = await response.json()
        endpoint = f"/api/channels/{channel['id']}"
        response = await self.mutate("patch", endpoint, {"topic": "Novo tópico", "slowmode_delay": 30})
        self.assertEqual(response.status, 200)
        self.assertEqual((await response.json())["topic"], "Novo tópico")
        response = await self.mutate("patch", endpoint, {"permissions": "admin"})
        self.assertEqual(response.status, 400)
        response = await self.mutate("delete", endpoint, {})
        self.assertEqual(response.status, 400)
        response = await self.mutate("delete", endpoint, {"confirmed": True})
        self.assertEqual(response.status, 200)
        response = await self.client.get(endpoint + "/messages")
        self.assertEqual(response.status, 404)

    async def test_query_bounds_and_bad_snowflakes(self):
        for value in ("0", "101", "-1", "nan", "1.1"):
            response = await self.client.get(f"/api/channels/{self.channel}/messages?limit={value}")
            self.assertEqual(response.status, 400)
        response = await self.client.get("/api/guilds/not-an-id")
        self.assertEqual(response.status, 400)
        response = await self.mutate("post", f"/api/channels/{self.channel}/messages", {"content": ""})
        self.assertEqual(response.status, 400)
        response = await self.mutate("post", f"/api/channels/{self.channel}/purge", {"count": True, "confirmed": True})
        self.assertEqual(response.status, 400)

    async def test_member_action_requires_explicit_confirmation(self):
        members = await self.controller.backend.members(self.guild)
        member = next(m for m in members["members"] if m["manageable"])
        endpoint = f"/api/guilds/{self.guild}/members/{member['id']}/action"
        response = await self.mutate("post", endpoint, {"action": "nickname", "nickname": "Novo nome"})
        self.assertEqual(response.status, 400)
        response = await self.mutate("post", endpoint, {"action": "nickname", "nickname": "Novo nome", "confirmed": True})
        self.assertEqual(response.status, 200)
        response = await self.mutate("post", endpoint, {"action": ["kick"], "confirmed": True})
        self.assertEqual(response.status, 400)

    async def test_connection_flags_are_boolean(self):
        response = await self.mutate("post", "/api/connect", {"use_saved": "yes"})
        self.assertEqual(response.status, 400)
        self.assertEqual(self.controller.backend.state()["mode"], "demo")

    async def test_forget_failure_never_announces_success(self):
        with patch("dashboard.forget_token", side_effect=PermissionError("SECRET")):
            response = await self.mutate("post", "/api/token/forget", {})
        self.assertEqual(response.status, 500)
        self.assertNotIn("SECRET", await response.text())
        self.assertEqual(len(self.controller.activity), 0)

    async def test_saved_credential_available_from_demo_without_exposing_token(self):
        with patch("dashboard.load_token", return_value="PRIVATE-TOKEN"):
            response = await self.client.get("/api/state")
            data = await response.json()
            self.assertTrue(data["has_saved_token"])
            self.assertNotIn("PRIVATE-TOKEN", str(data))
            queue = asyncio.Queue(maxsize=128)
            self.controller.queues.add(queue)
            self.controller.publish({"type": "state", "data": self.controller.backend.state()})
            self.assertTrue(queue.get_nowait()["data"]["has_saved_token"])
            self.controller.queues.discard(queue)

    async def test_forget_cancels_pending_login_save_before_removing_file(self):
        calls = []
        with patch.object(self.controller.backend, "cancel_token_save", create=True, side_effect=lambda: calls.append("cancel")), patch("dashboard.forget_token", side_effect=lambda: calls.append("forget")):
            response = await self.mutate("post", "/api/token/forget", {})
        self.assertEqual(response.status, 200)
        self.assertEqual(calls, ["cancel", "forget"])

    async def test_unexpected_errors_do_not_expose_details(self):
        with patch.object(self.controller.backend, "send_message", new=AsyncMock(side_effect=RuntimeError("PRIVATE-TOKEN"))):
            response = await self.mutate("post", f"/api/channels/{self.channel}/messages", {"content": "teste"})
        self.assertEqual(response.status, 500)
        self.assertNotIn("PRIVATE-TOKEN", await response.text())
        self.assertEqual(len(self.controller.activity), 0)

    async def test_sse_stream_delivers_real_mutation_and_closes(self):
        response = await self.client.get("/api/events")
        self.assertEqual(response.status, 200)
        first = await asyncio.wait_for(response.content.readline(), timeout=2)
        event = json.loads(first.decode().removeprefix("data: "))
        self.assertEqual(event["type"], "state")
        await response.content.readline()
        await self.mutate("post", f"/api/channels/{self.channel}/messages", {"content": "evento ao vivo"})
        line = await asyncio.wait_for(response.content.readline(), timeout=2)
        event = json.loads(line.decode().removeprefix("data: "))
        self.assertEqual(event["type"], "message")
        self.assertEqual(event["data"]["content"], "evento ao vivo")
        response.close()

    async def test_activity_and_event_buffers_are_bounded(self):
        queue = asyncio.Queue(maxsize=128)
        self.controller.queues.add(queue)
        for i in range(140):
            self.controller.record("Ação", str(i))
        self.assertEqual(len(self.controller.activity), 100)
        self.assertLessEqual(queue.qsize(), 128)
        self.assertEqual(queue.get_nowait()["type"], "resync")
        self.controller.queues.discard(queue)


if __name__ == "__main__":
    unittest.main()
