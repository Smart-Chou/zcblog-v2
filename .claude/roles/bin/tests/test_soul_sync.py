import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

BIN_DIR = Path(__file__).resolve().parents[1]


class SoulSyncTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="soul-sync-test-"))
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        roles = self.tmp / ".claude" / "roles"
        (roles / "bin").mkdir(parents=True)
        self.script = roles / "bin" / "soul-sync.py"
        shutil.copy2(BIN_DIR / "soul-sync.py", self.script)
        self.souls = roles / "souls"
        self.souls.mkdir()
        self.home = self.tmp / "home"
        self.bots = self.home / ".orca" / "bots"
        self.bots.mkdir(parents=True)

    def write_soul(self, bot, text):
        (self.souls / f"{bot}.md").write_text(text, encoding="utf-8")

    def write_bot(self, bot, text=None):
        bot_dir = self.bots / bot
        bot_dir.mkdir(parents=True, exist_ok=True)
        if text is not None:
            (bot_dir / "SOUL.md").write_text(text, encoding="utf-8")
        return bot_dir

    def run_sync(self, *args):
        env = {**os.environ, "HOME": str(self.home)}
        return subprocess.run(
            [sys.executable, str(self.script), *args],
            capture_output=True,
            text=True,
            env=env,
        )

    def test_dry_run_classifies_three_states(self):
        self.write_soul("synced", "same\n")
        self.write_bot("synced", "same\n")
        self.write_soul("drifted", "new\n")
        self.write_bot("drifted", "old\n")
        self.write_soul("missing-file", "new\n")
        self.write_bot("missing-file")
        self.write_soul("missing-bot", "new\n")

        result = self.run_sync()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("drifted: drifted ->", result.stdout)
        self.assertIn("missing-file: missing ->", result.stdout)
        self.assertIn("missing-bot: missing-bot ->", result.stdout)
        self.assertNotIn("synced:", result.stdout)
        self.assertIn("missing-bot=1 missing=1 drifted=1", result.stdout)

    def test_check_exit_code(self):
        self.write_soul("drifted", "new\n")
        self.write_bot("drifted", "old\n")
        result = self.run_sync("--check")
        self.assertEqual(result.returncode, 1, result.stdout)

        (self.bots / "drifted" / "SOUL.md").write_text("new\n", encoding="utf-8")
        self.write_soul("missing-file", "new\n")
        self.write_bot("missing-file")
        result = self.run_sync("--check")
        self.assertEqual(result.returncode, 1, result.stdout)

        (self.souls / "missing-file.md").unlink()
        self.write_soul("missing-bot", "new\n")
        result = self.run_sync("--check")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn("missing-bot: missing-bot ->", result.stdout)

    def test_apply_writes_missing_and_drifted_only(self):
        self.write_soul("drifted", "new-drifted\n")
        self.write_bot("drifted", "old\n")
        self.write_soul("missing-file", "new-missing\n")
        self.write_bot("missing-file")
        self.write_soul("missing-bot", "new-ghost\n")
        self.write_soul("synced", "same\n")
        self.write_bot("synced", "same\n")

        result = self.run_sync("--apply")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("applied=2 skipped-missing-bot=1", result.stdout)
        self.assertEqual(
            (self.bots / "drifted" / "SOUL.md").read_text(encoding="utf-8"),
            "new-drifted\n",
        )
        self.assertEqual(
            (self.bots / "missing-file" / "SOUL.md").read_text(encoding="utf-8"),
            "new-missing\n",
        )
        self.assertFalse((self.bots / "missing-bot").exists())

        check = self.run_sync("--check")
        self.assertEqual(check.returncode, 0, check.stdout)
        self.assertIn("missing-bot: missing-bot ->", check.stdout)

    def test_apply_check_combined_uses_remaining_drift(self):
        self.write_soul("drifted", "new-drifted\n")
        self.write_bot("drifted", "old\n")
        self.write_soul("missing-file", "new-missing\n")
        self.write_bot("missing-file")
        self.write_soul("missing-bot", "new-ghost\n")

        before = self.run_sync("--check")
        self.assertEqual(before.returncode, 1)

        result = self.run_sync("--apply", "--check")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("applied=2 skipped-missing-bot=1", result.stdout)
        self.assertEqual(
            (self.bots / "missing-file" / "SOUL.md").read_text(encoding="utf-8"),
            "new-missing\n",
        )

    @unittest.skipIf(
        hasattr(os, "geteuid") and os.geteuid() == 0,
        "root ignores directory write permissions",
    )
    def test_apply_check_fails_when_write_fails(self):
        self.write_soul("locked", "new\n")
        bot_dir = self.bots / "locked"
        bot_dir.mkdir()
        bot_dir.chmod(0o555)
        try:
            result = self.run_sync("--apply", "--check")
            self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
            self.assertIn("failed=1", result.stdout)
            self.assertIn("write failed", result.stderr)
        finally:
            bot_dir.chmod(0o755)


if __name__ == "__main__":
    unittest.main()
