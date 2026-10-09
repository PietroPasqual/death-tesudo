"""Offline regressions for token persistence; all credentials are fake."""

import os
from pathlib import Path
import stat
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import attack_panel_cyber as app


class TokenStorageTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.directory = self.root / ".discord_cli"
        self.token = self.directory / "token"
        self.gitignore = self.directory / ".gitignore"
        override = patch.object(app, "data_dir", return_value=self.directory)
        override.start()
        self.addCleanup(override.stop)

    def make_symlink(self, link, target, *, directory=False):
        try:
            link.symlink_to(target, target_is_directory=directory)
        except (NotImplementedError, OSError) as exc:
            self.skipTest(f"symlinks unavailable: {exc}")

    def test_missing_token_is_optional(self):
        self.assertIsNone(app.load_token())
        self.assertFalse(app.forget_token())

    def test_save_load_and_forget_round_trip(self):
        app.save_token("fake-token")
        self.assertEqual(app.load_token(), "fake-token")
        self.assertEqual(self.gitignore.read_text(), "*\n")
        if os.name == "posix":
            self.assertEqual(stat.S_IMODE(self.directory.stat().st_mode), 0o700)
            self.assertEqual(stat.S_IMODE(self.token.stat().st_mode), 0o600)
        self.assertTrue(app.forget_token())
        self.assertFalse(self.directory.exists())

    def test_empty_and_invalid_utf8_are_not_tokens(self):
        app.save_token(" \n\t ")
        self.assertIsNone(app.load_token())
        self.token.write_bytes(b"\xff\xfe")
        self.assertIsNone(app.load_token())

    def test_symlink_file_is_not_loaded_or_overwritten(self):
        self.directory.mkdir()
        outside = self.root / "outside"
        outside.write_text("outside-token")
        self.make_symlink(self.token, outside)
        self.assertIsNone(app.load_token())
        with self.assertRaises(OSError):
            app.save_token("replacement")
        self.assertEqual(outside.read_text(), "outside-token")
        self.assertTrue(self.token.is_symlink())

    def test_symlink_directory_is_not_read_written_or_deleted(self):
        outside = self.root / "outside"
        outside.mkdir()
        outside_token = outside / "token"
        outside_token.write_text("outside-token")
        self.make_symlink(self.directory, outside, directory=True)
        self.assertIsNone(app.load_token())
        with self.assertRaises(OSError):
            app.save_token("replacement")
        with self.assertRaises(OSError):
            app.forget_token()
        self.assertEqual(outside_token.read_text(), "outside-token")

    def test_forget_unlinks_symlink_without_deleting_its_target(self):
        self.directory.mkdir()
        outside = self.root / "outside"
        outside.write_text("outside-token")
        self.make_symlink(self.token, outside)
        self.assertTrue(app.forget_token())
        self.assertEqual(outside.read_text(), "outside-token")
        self.assertFalse(os.path.lexists(self.token))

    def test_forget_removes_broken_symlink(self):
        self.directory.mkdir()
        self.make_symlink(self.token, self.root / "missing")
        self.assertTrue(app.forget_token())
        self.assertFalse(os.path.lexists(self.token))

    def test_symlink_gitignore_is_not_overwritten(self):
        self.directory.mkdir()
        outside = self.root / "outside"
        outside.write_text("preserve me")
        self.make_symlink(self.gitignore, outside)
        with self.assertRaises(OSError):
            app.save_token("fake-token")
        self.assertEqual(outside.read_text(), "preserve me")
        self.assertFalse(self.token.exists())

    @unittest.skipUnless(hasattr(os, "link"), "hardlinks unavailable")
    def test_hardlink_is_rejected_on_load_and_replaced_safely_on_save(self):
        app.save_token("old-token")
        outside = self.root / "outside"
        os.link(self.token, outside)
        with self.assertRaises(OSError):
            app.load_token()
        app.save_token("new-token")
        self.assertEqual(app.load_token(), "new-token")
        self.assertEqual(outside.read_text(), "old-token")
        self.assertNotEqual(self.token.stat().st_ino, outside.stat().st_ino)

    @unittest.skipUnless(hasattr(os, "link"), "hardlinks unavailable")
    def test_gitignore_hardlink_target_is_preserved(self):
        app.save_token("old-token")
        self.gitignore.write_text("preserve me")
        outside = self.root / "outside"
        os.link(self.gitignore, outside)
        app.save_token("new-token")
        self.assertEqual(outside.read_text(), "preserve me")
        self.assertEqual(self.gitignore.read_text(), "*\n")

    def test_failed_atomic_replace_preserves_previous_token(self):
        app.save_token("old-token")
        replace = os.replace

        def fail_token(source, destination):
            if Path(destination) == self.token:
                raise PermissionError("replacement denied")
            return replace(source, destination)

        with patch.object(app.os, "replace", side_effect=fail_token):
            with self.assertRaises(PermissionError):
                app.save_token("new-token")
        self.assertEqual(app.load_token(), "old-token")
        self.assertEqual(set(self.directory.iterdir()), {self.token, self.gitignore})

    def test_failed_flush_preserves_previous_token(self):
        app.save_token("old-token")
        with patch.object(app.os, "fsync", side_effect=[None, OSError("disk full")]):
            with self.assertRaises(OSError):
                app.save_token("new-token")
        self.assertEqual(app.load_token(), "old-token")
        self.assertEqual(set(self.directory.iterdir()), {self.token, self.gitignore})

    def test_failed_token_deletion_propagates_and_preserves_credential(self):
        app.save_token("fake-token")
        unlink = Path.unlink

        def deny_token(path, *args, **kwargs):
            if path == self.token:
                raise PermissionError("deletion denied")
            return unlink(path, *args, **kwargs)

        with patch.object(Path, "unlink", autospec=True, side_effect=deny_token):
            with self.assertRaises(PermissionError):
                app.forget_token()
        self.assertEqual(app.load_token(), "fake-token")
        self.assertTrue(self.gitignore.exists())

    def test_auxiliary_cleanup_failure_does_not_undo_successful_deletion(self):
        app.save_token("fake-token")
        unlink = Path.unlink

        def deny_gitignore(path, *args, **kwargs):
            if path == self.gitignore:
                raise PermissionError("cleanup denied")
            return unlink(path, *args, **kwargs)

        with patch.object(Path, "unlink", autospec=True, side_effect=deny_gitignore):
            self.assertTrue(app.forget_token())
        self.assertFalse(self.token.exists())
        self.assertTrue(self.gitignore.exists())

    def test_other_files_survive_forget(self):
        app.save_token("fake-token")
        other = self.directory / "keep"
        other.write_text("keep me")
        self.assertTrue(app.forget_token())
        self.assertEqual(other.read_text(), "keep me")

    @unittest.skipUnless(os.name == "posix", "POSIX permissions")
    def test_load_repairs_directory_and_token_permissions(self):
        app.save_token("fake-token")
        self.directory.chmod(0o755)
        self.token.chmod(0o644)
        self.assertEqual(app.load_token(), "fake-token")
        self.assertEqual(stat.S_IMODE(self.directory.stat().st_mode), 0o700)
        self.assertEqual(stat.S_IMODE(self.token.stat().st_mode), 0o600)

    @unittest.skipUnless(os.name == "posix", "POSIX permissions")
    def test_load_fails_if_directory_cannot_be_made_private(self):
        app.save_token("fake-token")
        self.directory.chmod(0o755)
        with patch.object(app.os, "chmod", side_effect=PermissionError("chmod denied")):
            with self.assertRaises(PermissionError):
                app.load_token()

    @unittest.skipUnless(os.name == "posix", "POSIX permissions")
    def test_load_fails_if_token_cannot_be_made_private(self):
        app.save_token("fake-token")
        self.token.chmod(0o644)
        with patch.object(app.os, "fchmod", side_effect=PermissionError("fchmod denied")):
            with self.assertRaises(PermissionError):
                app.load_token()

    @unittest.skipUnless(os.name == "posix", "POSIX permissions")
    def test_save_preserves_token_if_directory_chmod_fails(self):
        app.save_token("old-token")
        with patch.object(app.os, "chmod", side_effect=PermissionError("chmod denied")):
            with self.assertRaises(PermissionError):
                app.save_token("new-token")
        self.assertEqual(app.load_token(), "old-token")

    @unittest.skipUnless(os.name == "posix", "POSIX permissions")
    def test_save_preserves_token_if_file_chmod_fails(self):
        app.save_token("old-token")
        with patch.object(app.os, "fchmod", side_effect=[None, PermissionError("fchmod denied")]):
            with self.assertRaises(PermissionError):
                app.save_token("new-token")
        self.assertEqual(app.load_token(), "old-token")
        self.assertEqual(set(self.directory.iterdir()), {self.token, self.gitignore})

    @unittest.skipUnless(hasattr(os, "getuid"), "POSIX ownership")
    def test_foreign_owned_directory_is_rejected(self):
        app.save_token("fake-token")
        with patch.object(app.os, "getuid", return_value=os.getuid() + 1):
            with self.assertRaises(OSError):
                app.load_token()
            with self.assertRaises(OSError):
                app.save_token("replacement")
        self.assertEqual(app.load_token(), "fake-token")

    @unittest.skipUnless(hasattr(os, "getuid"), "POSIX ownership")
    def test_foreign_owned_token_is_rejected(self):
        app.save_token("fake-token")
        fake_stat = SimpleNamespace(st_mode=self.token.stat().st_mode,
                                    st_nlink=1, st_uid=os.getuid() + 1)
        with patch.object(app.os, "fstat", return_value=fake_stat):
            with self.assertRaises(OSError):
                app.load_token()

    @unittest.skipUnless(hasattr(os, "mkfifo"), "POSIX FIFO")
    def test_fifo_is_rejected_without_blocking(self):
        self.directory.mkdir(mode=0o700)
        os.mkfifo(self.token)
        with self.assertRaises(OSError):
            app.load_token()

    def test_directory_cannot_be_used_as_token_file(self):
        self.directory.mkdir(mode=0o700)
        self.token.mkdir()
        with self.assertRaises(OSError):
            app.load_token()
        with self.assertRaises(OSError):
            app.forget_token()

    def test_reparse_attribute_detects_junction_on_older_python(self):
        # Simula o fallback de versões sem Path.is_junction sem depender de NTFS.
        reparse = getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400)
        path = SimpleNamespace(is_symlink=lambda: False,
                               lstat=lambda: SimpleNamespace(st_file_attributes=reparse))
        with patch.object(app.os, "name", "nt"):
            self.assertTrue(app._is_link(path))


if __name__ == "__main__":
    unittest.main()
