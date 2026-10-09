import asyncio
import io
import os
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from wcwidth import wcswidth

import attack_panel_cyber as app


class UnicodeRenderingTests(unittest.TestCase):
    SAMPLES = (
        ("texto", 5),
        ("ação", 4),
        ("e\u0301", 1),
        ("中文", 4),
        ("👍🏽", 2),
        ("👩\u200d💻", 2),
        ("👩🏽\u200d💻", 2),
        ("👨\u200d👩\u200d👧\u200d👦", 2),
        ("❤️", 2),
        ("☹\ufe0e", 1),
        ("1️⃣", 2),
        ("🇧🇷", 2),
        ("🏴\U000e0067\U000e0062\U000e0065\U000e006e\U000e0067\U000e007f", 2),
    )

    def plain(self, value):
        return app.ANSI_RE.sub("", value)

    def test_width_matches_complete_graphemes(self):
        for sample, width in self.SAMPLES:
            with self.subTest(sample=sample):
                self.assertEqual(app.vlen(sample), width)
                self.assertEqual(app.vlen(f"\x1b[32m{sample}\x1b[0m"), width)

    def test_fit_never_splits_emoji_or_combining_marks(self):
        for sample, width in self.SAMPLES[2:]:
            if sample == "中文":
                continue  # Two independent graphemes may be truncated individually.
            with self.subTest(sample=sample), patch.object(app, "RESET", "\x1b[0m"):
                for columns in range(width):
                    self.assertEqual(self.plain(app._fit(sample + "X", columns)), " " * columns)
                self.assertEqual(self.plain(app._fit(sample + "X", width)), sample)
                self.assertEqual(self.plain(app._fit(sample, width + 2)), sample + "  ")

    def test_fit_preserves_grapheme_with_internal_sgr(self):
        sample = "👩\x1b[32m🏽\u200d💻\x1b[0mX"
        with patch.object(app, "RESET", "\x1b[0m"):
            self.assertEqual(self.plain(app._fit(sample, 1)), " ")
            fitted = app._fit(sample, 2)
            self.assertEqual(self.plain(fitted), "👩🏽\u200d💻")
            self.assertIn("\x1b[32m", fitted)
            self.assertTrue(fitted.endswith("\x1b[0m"))

    def test_fit_handles_cjk_and_negative_width(self):
        self.assertEqual(self.plain(app._fit("A中文Z", 4)), "A中 ")
        self.assertEqual(self.plain(app._fit("x", -1)), "")
        self.assertEqual(self.plain(app._fit("", 3)), "   ")
        self.assertEqual(app._cell_width("\x07"), 0)
        self.assertGreaterEqual(app.vlen("x\x07"), 0)

    def test_clean_label_keeps_emoji_but_removes_terminal_controls(self):
        for sample, width in self.SAMPLES:
            with self.subTest(sample=sample):
                self.assertEqual(app._clean_label(sample, width), sample)
        dirty = "\x1b[2J\x9b\x07\r\n\t\u202e👩🏽\u200d💻"
        cleaned = app._clean_label(dirty)
        self.assertEqual(cleaned, "[2J👩🏽\u200d💻")
        self.assertEqual(app._clean_label("👩🏽\u200d💻X", 1), "")
        self.assertEqual(app._clean_label("👩🏽\u200d💻X", 2), "👩🏽\u200d💻")

    def test_banner_rows_remain_aligned_with_unicode_names(self):
        client = SimpleNamespace(
            user="", guilds=[], latency=0.042, is_ready=lambda: True,
        )
        for sample, _ in self.SAMPLES:
            client.user = sample * 12
            for columns in (4, 18, 28, 29, 46, 47, 78, 79, 96, 104):
                with self.subTest(sample=sample, columns=columns):
                    frame = app.banner_frame(client, app.FRAME_COUNT - 1, 1.0, columns)
                    self.assertTrue(frame)
                    for line in frame:
                        self.assertEqual(wcswidth(self.plain(line)), columns)


class TerminalOutput(io.StringIO):
    def isatty(self):
        return True


class AnimationTests(unittest.IsolatedAsyncioTestCase):
    async def test_resize_renders_complete_frame_at_new_width(self):
        initial = os.terminal_size((100, 60))
        for size in ((60, 60), (130, 60), (100, 12)):
            with self.subTest(size=size):
                output = TerminalOutput()
                changed = os.terminal_size(size)
                with (
                    patch.object(app.sys, "stdout", output),
                    patch.object(app.sys, "argv", ["program"]),
                    patch.object(app, "USE_COLOR", True),
                    patch.dict(app.os.environ, {"TERM": "xterm"}, clear=True),
                    patch.object(app.shutil, "get_terminal_size", side_effect=[initial, initial, changed]),
                    patch.object(app, "banner_frame", wraps=app.banner_frame) as frame,
                    patch.object(app.asyncio, "sleep", new_callable=AsyncMock),
                ):
                    await app.show_banner(preview=True, loop=True)
                self.assertEqual(frame.call_args.args, (None, app.FRAME_COUNT - 1, 1.0, size[0] - 1, True))
                expected = app.banner_frame(None, app.FRAME_COUNT - 1, 1.0, size[0] - 1, True)
                rendered = "\n".join(f"\r{line}\x1b[K" for line in expected) + "\n"
                self.assertIn(app.ANSI_RE.sub("", rendered), app.ANSI_RE.sub("", output.getvalue()))
                self.assertTrue(output.getvalue().endswith(f"{app.RESET}\x1b[?25h\n"))
                self.assertNotRegex(output.getvalue(), r"\x1b\[\d+A")

    async def test_animation_keeps_frame_count_and_timing(self):
        output = TerminalOutput()
        with (
            patch.object(app.sys, "stdout", output),
            patch.object(app.sys, "argv", ["program"]),
            patch.object(app, "USE_COLOR", True),
            patch.dict(app.os.environ, {"TERM": "xterm"}, clear=True),
            patch.object(app.shutil, "get_terminal_size", return_value=os.terminal_size((100, 60))),
            patch.object(app, "banner_frame", return_value=["frame"]) as frame,
            patch.object(app.asyncio, "sleep", new_callable=AsyncMock) as sleep,
        ):
            await app.show_banner(preview=True)
        self.assertEqual(app.FRAME_COUNT, 150)
        self.assertEqual(frame.call_count, 151)  # Initial height measurement + 150 frames.
        self.assertEqual([call.args[1] for call in frame.call_args_list[1:]], list(range(150)))
        self.assertEqual(frame.call_args.args[2], 1.0)
        self.assertEqual(sleep.await_count, 149)
        self.assertTrue(all(call.args == (0.04,) for call in sleep.await_args_list))
        self.assertTrue(output.getvalue().endswith(f"{app.RESET}\x1b[?25h\n"))

    async def test_cursor_is_restored_when_animation_is_cancelled(self):
        output = TerminalOutput()
        with (
            patch.object(app.sys, "stdout", output),
            patch.object(app.sys, "argv", ["program"]),
            patch.object(app, "USE_COLOR", True),
            patch.dict(app.os.environ, {"TERM": "xterm"}, clear=True),
            patch.object(app.shutil, "get_terminal_size", return_value=os.terminal_size((100, 60))),
            patch.object(app.asyncio, "sleep", new_callable=AsyncMock, side_effect=asyncio.CancelledError),
        ):
            with self.assertRaises(asyncio.CancelledError):
                await app.show_banner(preview=True)
        self.assertTrue(output.getvalue().endswith(f"{app.RESET}\x1b[?25h\n"))

    async def test_static_modes_do_not_move_cursor(self):
        cases = (
            (False, {}, ["program"], (100, 60)),
            (True, {"NO_ANIMATION": "1"}, ["program"], (100, 60)),
            (True, {"TERM": "dumb"}, ["program"], (100, 60)),
            (True, {}, ["program", "--no-animation"], (100, 60)),
            (True, {}, ["program"], (100, 10)),
        )
        for color, env, argv, size in cases:
            with self.subTest(color=color, env=env, argv=argv, size=size):
                output = TerminalOutput()
                with (
                    patch.object(app.sys, "stdout", output),
                    patch.object(app.sys, "argv", argv),
                    patch.object(app, "USE_COLOR", color),
                    patch.dict(app.os.environ, env, clear=True),
                    patch.object(app.shutil, "get_terminal_size", return_value=os.terminal_size(size)),
                    patch.object(app.asyncio, "sleep", new_callable=AsyncMock) as sleep,
                ):
                    await app.show_banner(preview=True, loop=True)
                sleep.assert_not_awaited()
                self.assertNotIn("\x1b[?25", output.getvalue())
                self.assertNotRegex(output.getvalue(), r"\x1b\[\d+A")
                self.assertIn("100%", output.getvalue())

    async def test_pipe_disables_animation_with_forced_color(self):
        output = io.StringIO()
        with (
            patch.object(app.sys, "stdout", output),
            patch.object(app.sys, "argv", ["program"]),
            patch.object(app, "USE_COLOR", True),
            patch.dict(app.os.environ, {"TERM": "xterm", "FORCE_COLOR": "1"}, clear=True),
            patch.object(app.shutil, "get_terminal_size", return_value=os.terminal_size((100, 60))),
            patch.object(app.asyncio, "sleep", new_callable=AsyncMock) as sleep,
        ):
            await app.show_banner(preview=True, loop=True)
        sleep.assert_not_awaited()
        self.assertNotIn("\x1b[?25", output.getvalue())
        self.assertNotRegex(output.getvalue(), r"\x1b\[\d+A")
        self.assertIn("100%", output.getvalue())


if __name__ == "__main__":
    unittest.main()
