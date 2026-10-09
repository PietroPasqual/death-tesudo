"""Offline lifecycle regressions: Discord cache parsers and supervised tasks."""

import asyncio
import contextlib
import io
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

import attack_panel_cyber as panel


GUILD = {
    "id": "100", "name": "Offline", "channels": [
        {"id": "101", "name": "antigo", "type": 0, "position": 0,
         "permission_overwrites": []}
    ],
}


class InputChecks(unittest.IsolatedAsyncioTestCase):
    async def test_ainput_returns_line(self):
        with patch.object(panel.sys, "stdin", io.StringIO("teste\n")), \
                contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(await panel.ainput("prompt"), "teste")

    async def test_ainput_raises_eof(self):
        with patch.object(panel.sys, "stdin", io.StringIO("")), \
                contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaises(EOFError):
                await panel.ainput()

    async def test_confirm_defaults_no_at_eof(self):
        with patch.object(panel, "ainput", AsyncMock(side_effect=EOFError)), \
                contextlib.redirect_stdout(io.StringIO()):
            self.assertFalse(await panel.CLI(None).confirm("offline"))

    async def test_cli_eof_exits(self):
        with patch.object(panel, "show_banner", AsyncMock()), \
                patch.object(panel, "ainput", AsyncMock(side_effect=EOFError)), \
                contextlib.redirect_stdout(io.StringIO()):
            await panel.CLI(SimpleNamespace(guilds=[])).run()

    async def test_cli_uses_current_cache_after_banner(self):
        client = SimpleNamespace(guilds=[SimpleNamespace(id=1, name="antigo")])
        replacement = SimpleNamespace(id=1, name="novo")

        async def reconnect_during_banner(_client):
            client.guilds = [replacement]

        cli = panel.CLI(client)
        cli.select_guild = Mock()
        with patch.object(panel, "show_banner", reconnect_during_banner), \
                patch.object(panel, "ainput", AsyncMock(side_effect=EOFError)), \
                contextlib.redirect_stdout(io.StringIO()):
            await cli.run()
        cli.select_guild.assert_called_once_with(replacement)


class EventChecks(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.ref = {"cli": None}
        self.client = panel.BotClient(
            lambda: self.ref["cli"], intents=panel.discord.Intents.default()
        )
        await self.client.__aenter__()
        self.state = self.client._connection
        self.guild = self.state._add_guild_from_data(GUILD)
        self.cli = panel.CLI(self.client)
        self.ref["cli"] = self.cli
        self.cli.guild = self.guild
        self.cli.channel = self.guild.get_channel(101)
        self.cli.notify = Mock()

    async def asyncTearDown(self):
        if self.state._ready_task:
            self.state._ready_task.cancel()
            await asyncio.gather(self.state._ready_task, return_exceptions=True)
        await self.client.close()

    async def ready(self, guilds):
        # Run the library's real cache invalidation path; invoke on_ready after
        # the cache is rebuilt, without waiting for the gateway's guild timer.
        self.state.parse_ready({
            "user": {"id": "1", "username": "offline", "discriminator": "0",
                     "avatar": None},
            "guilds": guilds,
        })
        await self.client.on_ready()

    async def test_ready_refreshes_selected_objects_and_new_channels(self):
        await self.ready([GUILD])
        self.assertTrue(self.client.ready_event.is_set())
        self.assertIs(self.cli.guild, self.client.get_guild(100))
        self.assertIsNot(self.cli.guild, self.guild)
        self.assertIs(self.cli.channel, self.cli.guild.get_channel(101))
        self.state.parse_channel_create({
            "guild_id": "100", "id": "102", "name": "novo", "type": 0,
            "position": 1, "permission_overwrites": [],
        })
        await asyncio.sleep(0)
        self.assertEqual(self.cli.find_channel("novo").id, 102)
        self.assertEqual([c.name for c in self.cli.selectable_channels()], ["antigo", "novo"])

    async def test_ready_clears_removed_channel(self):
        await self.ready([{**GUILD, "channels": []}])
        self.assertIs(self.cli.guild, self.client.get_guild(100))
        self.assertIsNone(self.cli.channel)
        self.assertIn("canal ativo não está mais disponível", self.cli.notify.call_args.args[0])

    async def test_ready_clears_removed_guild(self):
        await self.ready([])
        self.assertIsNone(self.cli.guild)
        self.assertIsNone(self.cli.channel)
        self.assertIn("servidor ativo não está mais disponível", self.cli.notify.call_args.args[0])

    async def test_ready_preserves_no_selection(self):
        self.cli.guild = self.cli.channel = None
        await self.ready([GUILD])
        self.assertIsNone(self.cli.guild)
        self.assertIsNone(self.cli.channel)
        self.cli.notify.assert_not_called()

    async def test_channel_delete_clears_selection(self):
        self.state.parse_channel_delete({"guild_id": "100", "id": "101"})
        await asyncio.sleep(0)
        self.assertIsNone(self.cli.channel)
        self.assertEqual(self.cli.selectable_channels(), [])


class StartupChecks(unittest.IsolatedAsyncioTestCase):
    async def exercise(self, *, startup_error=None, later_error=None,
                       disconnect=False, cancel=False, ready=True,
                       from_saved=False, removal=True, save_error=None):
        calls = []
        owned_tasks = []
        cli_started = asyncio.Event()
        runner_started = asyncio.Event()

        class FakeClient:
            def __init__(self, getter, **kwargs):
                self.ready_event = asyncio.Event()

            async def __aenter__(self):
                return self

            async def __aexit__(self, *args):
                calls.append("close")

            async def start(self, _token):
                owned_tasks.append(asyncio.current_task())
                runner_started.set()
                try:
                    if startup_error:
                        raise startup_error
                    if ready:
                        self.ready_event.set()
                        calls.append("ready")
                    if later_error or disconnect:
                        await cli_started.wait()
                        if later_error:
                            raise later_error
                        return
                    await asyncio.Event().wait()
                finally:
                    calls.append("runner_stopped")

        class FakeCLI:
            def __init__(self, _client):
                pass

            async def run(self):
                owned_tasks.append(asyncio.current_task())
                calls.append("cli_run")
                cli_started.set()
                try:
                    if later_error or disconnect or cancel:
                        await asyncio.Event().wait()
                finally:
                    calls.append("cli_stopped")

        async def run_session():
            # Capture SystemExit inside the child task so the test event loop
            # can inspect it without asyncio treating it as a process exit.
            try:
                await panel.main("offline-placeholder", True, from_saved)
            except SystemExit as error:
                calls.append(str(error))

        def save(_token):
            calls.append("save")
            if save_error:
                raise save_error

        remove = Mock(side_effect=removal) if isinstance(removal, Exception) else Mock(return_value=removal)
        output = io.StringIO()
        with patch.object(panel, "BotClient", FakeClient), \
                patch.object(panel, "CLI", FakeCLI), \
                patch.object(panel, "save_token", save), \
                patch.object(panel, "forget_token", remove), \
                contextlib.redirect_stdout(output):
            task = asyncio.create_task(run_session())
            if cancel:
                await asyncio.wait_for(cli_started.wait() if ready else runner_started.wait(), 2)
                task.cancel()
                with self.assertRaises(asyncio.CancelledError):
                    await asyncio.wait_for(task, 2)
            else:
                await asyncio.wait_for(task, 2)
        self.assertTrue(all(task.done() for task in owned_tasks))
        self.assertIn("close", calls)
        self.assertIn("runner_stopped", calls)
        return calls, output.getvalue(), remove

    async def test_ready_save_cli_shutdown(self):
        calls, _, _ = await self.exercise()
        self.assertLess(calls.index("ready"), calls.index("save"))
        self.assertLess(calls.index("save"), calls.index("cli_run"))
        self.assertIn("cli_stopped", calls)

    async def test_invalid_login_prevents_cli_and_save(self):
        calls, _, _ = await self.exercise(startup_error=panel.discord.LoginFailure("offline"))
        self.assertNotIn("cli_run", calls)
        self.assertNotIn("save", calls)
        self.assertIn("Erro: Token inválido.", calls)

    async def test_privileged_intents_reported_before_and_after_ready(self):
        for parameter in ("startup_error", "later_error"):
            with self.subTest(parameter=parameter):
                calls, _, _ = await self.exercise(**{
                    parameter: panel.discord.PrivilegedIntentsRequired(None)
                })
                self.assertTrue(any("Server Members Intent" in call for call in calls))

    async def test_gateway_failure_after_ready_stops_cli_and_reports_error(self):
        calls, _, _ = await self.exercise(later_error=panel.discord.ConnectionClosed(
            SimpleNamespace(close_code=4004), shard_id=None
        ))
        self.assertIn("cli_stopped", calls)
        self.assertTrue(any("4004" in call and "Erro:" in call for call in calls))

    async def test_normal_disconnect_stops_cli_and_reports_error(self):
        calls, _, _ = await self.exercise(disconnect=True)
        self.assertIn("cli_stopped", calls)
        self.assertTrue(any("conexão com o Discord foi encerrada" in call for call in calls))

    async def test_initial_network_failure_is_reported_and_sanitized(self):
        calls, _, _ = await self.exercise(startup_error=OSError("offline\x1b\x07\n"))
        message = next(call for call in calls if call.startswith("Erro:"))
        self.assertIn("offline", message)
        self.assertNotIn("\x1b", message)
        self.assertNotIn("\x07", message)
        self.assertNotIn("\n", message)

    async def test_cancellation_during_login_cleans_up(self):
        await self.exercise(cancel=True, ready=False)

    async def test_cancellation_during_cli_cleans_up(self):
        calls, _, _ = await self.exercise(cancel=True)
        self.assertIn("cli_stopped", calls)

    async def test_invalid_saved_token_successful_removal(self):
        calls, _, remove = await self.exercise(
            startup_error=panel.discord.LoginFailure("offline"), from_saved=True
        )
        remove.assert_called_once_with()
        self.assertTrue(any("inválido e foi removido" in call for call in calls))

    async def test_invalid_saved_token_failed_removal_is_truthful(self):
        calls, _, _ = await self.exercise(
            startup_error=panel.discord.LoginFailure("offline"), from_saved=True,
            removal=PermissionError("acesso negado"),
        )
        self.assertTrue(any("Não foi possível remover" in call for call in calls))
        self.assertFalse(any("foi removido" in call for call in calls))

    async def test_invalid_saved_token_already_missing_is_truthful(self):
        calls, _, _ = await self.exercise(
            startup_error=panel.discord.LoginFailure("offline"), from_saved=True,
            removal=False,
        )
        self.assertTrue(any("não há mais token salvo" in call for call in calls))
        self.assertFalse(any("foi removido" in call for call in calls))

    async def test_save_failure_is_sanitized_and_cli_can_continue(self):
        calls, output, _ = await self.exercise(save_error=OSError("negado\x1b\x07"))
        self.assertIn("cli_run", calls)
        self.assertIn("não foi possível salvar", output)
        self.assertNotIn("\x07", output)


class PrepareSessionChecks(unittest.TestCase):
    def test_load_failure_is_reported_without_traceback(self):
        with patch.object(panel.sys, "argv", ["panel"]), \
                patch.dict(panel.os.environ, {}, clear=True), \
                patch.object(panel, "load_token", side_effect=PermissionError("negado")), \
                self.assertRaisesRegex(SystemExit, "não foi possível ler o token salvo"):
            panel.prepare_session()

    def test_forget_failure_does_not_claim_success(self):
        output = io.StringIO()
        with patch.object(panel.sys, "argv", ["panel", "--esquecer-token"]), \
                patch.object(panel, "forget_token", side_effect=PermissionError("negado")), \
                contextlib.redirect_stdout(output), \
                self.assertRaisesRegex(SystemExit, "não foi possível remover o token salvo"):
            panel.prepare_session()
        self.assertNotIn("removido", output.getvalue())

    def test_environment_token_bypasses_storage(self):
        with patch.object(panel.sys, "argv", ["panel"]), \
                patch.dict(panel.os.environ, {"DISCORD_TOKEN": "offline-placeholder"}, clear=True), \
                patch.object(panel, "load_token", side_effect=AssertionError("unexpected read")):
            self.assertEqual(panel.prepare_session(), ("offline-placeholder", False, False))

    def test_argument_token_takes_precedence_over_unreadable_storage(self):
        for answer, save in (("n", False), ("s", True)):
            with self.subTest(answer=answer), \
                    patch.object(panel.sys, "argv", ["panel", "offline-argument-token"]), \
                    patch.dict(panel.os.environ, {}, clear=True), \
                    patch.object(panel, "load_token", side_effect=PermissionError("negado\x1b\x07")), \
                    patch("builtins.input", return_value=answer) as prompt, \
                    patch.object(panel.getpass, "getpass", side_effect=AssertionError("unexpected prompt")), \
                    contextlib.redirect_stdout(io.StringIO()) as output:
                self.assertEqual(panel.prepare_session(), ("offline-argument-token", save, False))
                prompt.assert_called_once()
            self.assertIn("usando o token informado", output.getvalue())
            self.assertNotIn("offline-argument-token", output.getvalue())
            self.assertNotIn("\x07", output.getvalue())


if __name__ == "__main__":
    unittest.main()
