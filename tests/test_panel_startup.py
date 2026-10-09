"""Browser launch failures must leave the local dashboard available."""
import asyncio
from contextlib import redirect_stdout
import io
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, patch
import webbrowser

import aiohttp

import dashboard


class BrowserLaunchTests(unittest.TestCase):
    URL = "http://127.0.0.1:8765/#session=fake-session-key"

    def test_windows_opens_the_full_session_url_in_default_browser(self):
        with patch.object(dashboard.sys, "platform", "win32"), patch.object(dashboard.os, "startfile", create=True) as startfile, patch.object(dashboard.webbrowser, "open") as browser:
            self.assertTrue(dashboard.open_browser(self.URL))
        startfile.assert_called_once_with(self.URL)
        browser.assert_not_called()

    def test_windows_falls_back_when_native_open_fails(self):
        with patch.object(dashboard.sys, "platform", "win32"), patch.object(dashboard.os, "startfile", create=True, side_effect=OSError("no association")), patch.object(dashboard.webbrowser, "open", return_value=True) as browser:
            self.assertTrue(dashboard.open_browser(self.URL))
        browser.assert_called_once_with(self.URL, new=2, autoraise=True)

    def test_missing_browser_and_os_errors_are_reported_as_failure(self):
        for failure in (False, OSError("cannot launch"), webbrowser.Error("no browser")):
            with self.subTest(failure=type(failure).__name__), patch.object(dashboard.sys, "platform", "linux"), patch.object(dashboard.webbrowser, "open", side_effect=failure if isinstance(failure, Exception) else None, return_value=False):
                self.assertFalse(dashboard.open_browser(self.URL))

    @unittest.skipUnless(sys.platform == "win32", "Windows batch launcher")
    def test_windows_launcher_works_from_another_directory_with_spaces(self):
        root = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory(prefix="painel com espacos ") as temporary:
            project = Path(temporary) / "projeto"
            project.mkdir()
            for filename in ("abrir_painel.bat", "dashboard.py", "attack_panel_cyber.py"):
                shutil.copy2(root / filename, project / filename)
            shutil.copytree(root / "discord_panel", project / "discord_panel", ignore=shutil.ignore_patterns("__pycache__"))
            command = f'cmd.exe /d /s /c ""{project / "abrir_painel.bat"}" --help"'
            result = subprocess.run(command, cwd=temporary, stdin=subprocess.DEVNULL, capture_output=True, encoding="utf-8", timeout=20)
            self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
            self.assertIn("--no-browser", result.stdout)
            self.assertIn("--demo", result.stdout)


class StartupIntegrationTests(unittest.IsolatedAsyncioTestCase):
    async def test_failed_browser_launch_keeps_server_available_until_cancelled(self):
        output = io.StringIO()
        ready = asyncio.Event()
        original_print = print

        def printed(*args, **kwargs):
            original_print(*args, **kwargs)
            if args and "O painel continua funcionando" in str(args[0]):
                ready.set()

        args = SimpleNamespace(demo=True, port=0, no_browser=False)
        with redirect_stdout(output), patch.object(dashboard, "show_banner", new_callable=AsyncMock), patch.object(dashboard, "open_browser", return_value=False), patch("builtins.print", side_effect=printed):
            task = asyncio.create_task(dashboard.serve(args))
            try:
                await asyncio.wait_for(ready.wait(), timeout=5)
                url = re.search(r"http://127\.0\.0\.1:\d+/#session=[\w-]+", output.getvalue()).group()
                self.assertFalse(task.done())
                async with aiohttp.ClientSession() as session:
                    async with session.get(url) as response:
                        self.assertEqual(response.status, 200)
                        self.assertIn("Central do Discord", await response.text())
            finally:
                task.cancel()
                with self.assertRaises(asyncio.CancelledError):
                    await task
        async with aiohttp.ClientSession() as session:
            with self.assertRaises(aiohttp.ClientConnectorError):
                await session.get(url)

    async def test_no_browser_mode_does_not_launch_an_application(self):
        ready = asyncio.Event()
        output = io.StringIO()
        original_print = print

        def printed(*args, **kwargs):
            original_print(*args, **kwargs)
            if args and "Use Ctrl+C" in str(args[0]):
                ready.set()

        args = SimpleNamespace(demo=True, port=0, no_browser=True)
        with redirect_stdout(output), patch.object(dashboard, "show_banner", new_callable=AsyncMock), patch.object(dashboard, "open_browser") as browser, patch("builtins.print", side_effect=printed):
            task = asyncio.create_task(dashboard.serve(args))
            try:
                await asyncio.wait_for(ready.wait(), timeout=5)
                browser.assert_not_called()
                self.assertFalse(task.done())
            finally:
                task.cancel()
                with self.assertRaises(asyncio.CancelledError):
                    await task


if __name__ == "__main__":
    unittest.main()
