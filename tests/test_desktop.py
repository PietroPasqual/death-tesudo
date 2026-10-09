"""Desktop server ownership, session handoff and windowless executable imports."""
import asyncio
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

import aiohttp

import attack_panel_cyber as terminal
from dashboard import CONTROLLER, create_app
import desktop


class DesktopRuntimeTests(unittest.IsolatedAsyncioTestCase):
    async def test_default_startup_shows_disconnected_bot_without_network_login(self):
        server = desktop.DesktopServer()
        url = await asyncio.to_thread(server.start)
        self.addAsyncCleanup(asyncio.to_thread, server.stop)
        parsed = urlsplit(url)
        async with aiohttp.ClientSession(cookie_jar=aiohttp.CookieJar(unsafe=True)) as client:
            await client.post(f'http://{parsed.netloc}/api/session', json={'key': parse_qs(parsed.fragment)['session'][0]})
            async with client.get(f'http://{parsed.netloc}/api/state') as response:
                state = await response.json()
                self.assertEqual(state['mode'], 'live')
                self.assertEqual(state['status'], 'disconnected')

    async def test_window_session_and_authenticated_intro_use_the_existing_api(self):
        server = desktop.DesktopServer(demo=True)
        url = await asyncio.to_thread(server.start)
        self.addAsyncCleanup(asyncio.to_thread, server.stop)
        parsed = urlsplit(url)
        session = parse_qs(parsed.fragment)
        self.assertEqual(session['desktop'], ['1'])
        self.assertEqual(session['intro'], ['1'])
        base = f'http://{parsed.netloc}'
        async with aiohttp.ClientSession(cookie_jar=aiohttp.CookieJar(unsafe=True)) as client:
            async with client.get(base + '/api/desktop-intro') as response:
                self.assertEqual(response.status, 401)
            async with client.post(base + '/api/session', json={'key': session['session'][0]}) as response:
                self.assertEqual(response.status, 200)
            async with client.get(base + '/api/state') as response:
                state = await response.json()
                self.assertEqual(state['mode'], 'demo')
                self.assertEqual(state['status'], 'ready')
            async with client.get(base + '/api/desktop-intro') as response:
                frames = await response.json()
                self.assertEqual(len(frames['frames']), terminal.FRAME_COUNT)
                self.assertEqual(frames['frames'][0]['progress'], 0)
                self.assertEqual(frames['frames'][-1]['progress'], 100)
                self.assertEqual(frames['frames'][-1]['pose'], terminal._eye_motion(terminal.FRAME_COUNT - 1, 1)._asdict())
                self.assertTrue(all(0 <= frame['pose']['openness'] <= 1 for frame in frames['frames']))
                self.assertEqual(frames['duration_ms'], 4800)
                self.assertNotIn('\x1b', json.dumps(frames, ensure_ascii=False))
            async with client.get(base + '/desktop.js') as response:
                self.assertEqual(response.status, 200)

    async def test_closing_window_stops_listener_and_disconnects_backend(self):
        apps = []

        def build(**kwargs):
            app = create_app(**kwargs)
            apps.append(app)
            return app

        with patch.object(desktop, 'create_app', side_effect=build):
            server = desktop.DesktopServer(demo=True, animate=False)
            url = await asyncio.to_thread(server.start)
            self.assertIn('intro=0', url)
            await asyncio.to_thread(server.stop)
            await asyncio.to_thread(server.stop)
        self.assertTrue(server.finished.is_set())
        self.assertEqual(apps[0][CONTROLLER].backend.state()['status'], 'disconnected')
        async with aiohttp.ClientSession() as session:
            with self.assertRaises(aiohttp.ClientConnectorError):
                await session.get(url)

    async def test_occupied_port_fails_without_a_background_thread_left_running(self):
        first = desktop.DesktopServer(demo=True)
        url = await asyncio.to_thread(first.start)
        self.addAsyncCleanup(asyncio.to_thread, first.stop)
        second = desktop.DesktopServer(demo=True, port=urlsplit(url).port)
        with self.assertRaises(OSError):
            await asyncio.to_thread(second.start)
        await asyncio.to_thread(second.stop)
        self.assertTrue(second.finished.is_set())


class DesktopExecutableTests(unittest.TestCase):
    def test_diagnostics_preserve_loader_cause_and_remove_credentials(self):
        token = 'A' * 24 + '.' + 'B' * 6 + '.' + 'C' * 27
        with patch.dict(os.environ, {'DISCORD_TOKEN': 'another-secret'}):
            try:
                try:
                    raise OSError('Assembly blocked: 0x80131515')
                except OSError as cause:
                    raise RuntimeError(f'Loader failed {token} another-secret http://127.0.0.1/#session=secret-key&desktop=1') from cause
            except RuntimeError as exc:
                detail = desktop.diagnostic_text(exc)
        self.assertIn('Assembly blocked: 0x80131515', detail)
        self.assertIn('Loader failed', detail)
        for secret in (token, 'another-secret', 'secret-key'):
            self.assertNotIn(secret, detail)

    def test_diagnostics_write_to_user_data_and_tolerate_unwritable_storage(self):
        with tempfile.TemporaryDirectory() as temporary, patch.object(sys, 'platform', 'win32'), patch.dict(os.environ, {'LOCALAPPDATA': temporary}):
            path = desktop.save_diagnostic('Falha no carregamento da janela')
            self.assertEqual(path, Path(temporary) / '1984.net' / 'desktop-error.log')
            self.assertEqual(path.read_text(encoding='utf-8'), 'Falha no carregamento da janela')
            with patch.object(Path, 'write_text', side_effect=PermissionError):
                self.assertIsNone(desktop.save_diagnostic('Falha'))

    def test_import_works_without_console_streams(self):
        result = subprocess.run([sys.executable, '-c', 'import sys; sys.stdout=None; sys.stderr=None; import desktop'],
                                cwd=Path(__file__).resolve().parents[1], capture_output=True, timeout=15)
        self.assertEqual(result.returncode, 0, result.stderr.decode(errors='replace'))

    def test_packaged_windows_token_uses_local_app_data_and_creates_directories(self):
        with tempfile.TemporaryDirectory() as temporary, patch.object(sys, 'frozen', True, create=True), patch.object(sys, 'platform', 'win32'), patch.dict(os.environ, {'LOCALAPPDATA': temporary}):
            terminal.save_token('fake-desktop-token')
            self.assertEqual(terminal.token_file(), Path(temporary) / '1984.net' / '.discord_cli' / 'token')
            self.assertEqual(terminal.load_token(), 'fake-desktop-token')
            self.assertTrue(terminal.forget_token())


if __name__ == '__main__':
    unittest.main()
