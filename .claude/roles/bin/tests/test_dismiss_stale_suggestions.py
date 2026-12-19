import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

BIN_DIR = Path(__file__).resolve().parents[1]
SCRIPT = BIN_DIR / "dismiss-stale-suggestions.mjs"


class DismissStaleSuggestionsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="dismiss-test-"))
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.node = shutil.which("node")
        if not self.node:
            self.skipTest("node is not installed")
        self.install_dir = self.tmp / "orca-install"
        self._write_install(self.install_dir, version="9.9.9")
        self.report = self.tmp / "reconcile.json"
        self.write_report(
            [
                {
                    "id": "stale-id",
                    "bot_id": "bot-a",
                    "bot": "Bot A",
                    "title": "清理已合入分支",
                    "stale_evidence": ["对应已关闭 item #1（done）：清理分支"],
                    "active_evidence": [],
                },
                {
                    "id": "active-id",
                    "bot_id": "bot-b",
                    "bot": "Bot B",
                    "title": "继续清理残留",
                    "stale_evidence": [],
                    "active_evidence": ["当前仍有 7 个已合入本地分支待清理"],
                },
                {
                    "id": "plain-id",
                    "bot_id": "bot-c",
                    "bot": "Bot C",
                    "title": "等待 owner 决定",
                    "stale_evidence": [],
                    "active_evidence": [],
                },
            ]
        )

    def _write_install(self, root: Path, version: str):
        out = root / "resources" / "app.asar.unpacked" / "out"
        (out / "cli" / "runtime").mkdir(parents=True)
        (out / "cli" / "runtime" / "client.js").write_text("// probe stub\n", encoding="utf-8")
        (out / "package.json").write_text(json.dumps({"version": version}), encoding="utf-8")

    def write_report(self, entries):
        self.report.write_text(
            json.dumps({"open_suggestions": entries}, ensure_ascii=False),
            encoding="utf-8",
        )

    def run_script(self, *args, install_dir=None):
        env = {**os.environ}
        env["ORCA_INSTALL_DIR"] = str(install_dir or self.install_dir)
        return subprocess.run(
            [self.node, str(SCRIPT), *args],
            capture_output=True,
            text=True,
            env=env,
        )

    def test_dry_run_lists_only_stale_evidence_targets(self):
        result = self.run_script("--report", str(self.report))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("Orca 9.9.9", result.stdout)
        self.assertIn("stale-id", result.stdout)
        self.assertIn("bot-a", result.stdout)
        self.assertIn("清理已合入分支", result.stdout)
        self.assertIn("对应已关闭 item #1", result.stdout)
        self.assertNotIn("active-id", result.stdout)
        self.assertNotIn("plain-id", result.stdout)
        self.assertIn("dry-run: 1 open suggestion(s) selected", result.stdout)
        self.assertIn("no state changed", result.stdout)

    def test_explicit_id_selects_manual_target(self):
        result = self.run_script("--report", str(self.report), "--id", "active-id")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("active-id", result.stdout)
        self.assertIn("selected manually with --id", result.stdout)
        self.assertNotIn("stale-id", result.stdout)

    def test_apply_without_targets_does_not_call_dismiss(self):
        self.write_report(
            [
                {
                    "id": "active-id",
                    "bot_id": "bot-b",
                    "bot": "Bot B",
                    "title": "继续清理残留",
                    "stale_evidence": [],
                    "active_evidence": ["当前仍有 7 个已合入本地分支待清理"],
                }
            ]
        )
        result = self.run_script("--report", str(self.report), "--apply")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("no open suggestions to dismiss", result.stdout)
        self.assertNotIn("dismissed=", result.stdout)

    def test_missing_client_probe_fails(self):
        empty = self.tmp / "empty-install"
        empty.mkdir()
        result = self.run_script("--report", str(self.report), install_dir=empty)
        self.assertEqual(result.returncode, 2)
        self.assertIn("Orca RuntimeClient not found", result.stderr)
        self.assertIn("ORCA_INSTALL_DIR", result.stderr)

    def test_unknown_id_fails_before_apply(self):
        result = self.run_script("--report", str(self.report), "--apply", "--id", "ghost")
        self.assertEqual(result.returncode, 2)
        self.assertIn("not found among open_suggestions", result.stderr)

    def test_dry_run_and_apply_conflict(self):
        result = self.run_script("--report", str(self.report), "--dry-run", "--apply")
        self.assertEqual(result.returncode, 2)
        self.assertIn("not both", result.stderr)


if __name__ == "__main__":
    unittest.main()
