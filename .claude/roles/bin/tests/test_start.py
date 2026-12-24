import json
import os
import shlex
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

BIN_DIR = Path(__file__).resolve().parents[1]

FAKE_ORCA = r'''#!/usr/bin/env python3
import json
import os
import sys

args = sys.argv[1:]
log = os.environ.get("FAKE_ORCA_LOG")
if log:
    with open(log, "a", encoding="utf-8") as fh:
        fh.write(json.dumps(args, ensure_ascii=False) + "\n")
'''


class StartTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="start-test-"))
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.roles = self.tmp / ".claude" / "roles"
        (self.roles / "bin").mkdir(parents=True)
        self.script = self.roles / "bin" / "start.py"
        shutil.copy2(BIN_DIR / "start.py", self.script)
        self.state = self.tmp / ".claude" / "state" / "team-run"
        (self.state / "tasks").mkdir(parents=True)
        fake_dir = self.tmp / "fake orca"
        fake_dir.mkdir()
        self.fake = fake_dir / "fake_orca.py"
        self.fake.write_text(FAKE_ORCA, encoding="utf-8")
        self.log = self.tmp / "orca.log"
        self.team_path = self.roles / "team.json"

    def write_team(self, roles):
        self.team_path.write_text(
            json.dumps({"roles": roles}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    def prime(self, role, *, run_id="run-xyz", task_id="task-abc"):
        (self.state / "tasks" / role).write_text(task_id, encoding="utf-8")
        if run_id is not None:
            (self.state / "run_id").write_text(run_id, encoding="utf-8")

    def run_start(self, *args, env_extra=None, orca_command=None):
        env = {**os.environ}
        env.pop("ORCA_ENV", None)
        if orca_command is None:
            orca_command = f"{shlex.quote(sys.executable)} {shlex.quote(str(self.fake))}"
        env["ORCA_CLI_COMMAND"] = orca_command
        env["FAKE_ORCA_LOG"] = str(self.log)
        if env_extra:
            env.update(env_extra)
        return subprocess.run(
            [sys.executable, str(self.script), *args],
            capture_output=True,
            text=True,
            env=env,
        )

    def calls(self):
        if not self.log.exists():
            return []
        return [
            json.loads(line)
            for line in self.log.read_text(encoding="utf-8").splitlines()
            if line.strip()
        ]

    def flag(self, args, name):
        return args[args.index(name) + 1]

    def test_unknown_role(self):
        self.write_team({"builder": {"agent": "codex", "worktree": "new-child"}})
        result = self.run_start("ghost")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("is not defined in team.json", result.stderr)
        self.assertIn("builder", result.stderr)
        self.assertEqual(self.calls(), [])

    def test_missing_task_id(self):
        self.write_team({"builder": {"agent": "codex", "worktree": "new-child"}})
        (self.state / "run_id").write_text("run-xyz", encoding="utf-8")
        result = self.run_start("builder")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("setup.sh", result.stderr)
        self.assertEqual(self.calls(), [])

    def test_missing_run_id(self):
        self.write_team({"builder": {"agent": "codex", "worktree": "new-child"}})
        self.prime("builder", run_id=None)
        result = self.run_start("builder")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("run_id", result.stderr)
        self.assertIn("setup.sh", result.stderr)
        self.assertEqual(self.calls(), [])

    def test_builder_worktree_requires_card(self):
        self.write_team(
            {
                "reviewer": {
                    "agent": "codex",
                    "worktree": "builder-worktree",
                }
            }
        )
        self.prime("reviewer")
        result = self.run_start("reviewer")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("--card", result.stderr)
        self.assertEqual(self.calls(), [])

    def test_card_rejected_for_non_builder_worktree(self):
        self.write_team(
            {
                "builder": {
                    "agent": "codex",
                    "worktree": "new-child",
                }
            }
        )
        self.prime("builder")
        result = self.run_start("builder", "--card", "slug")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("--card", result.stderr)
        self.assertEqual(self.calls(), [])

    def test_invalid_worktree_value(self):
        self.write_team(
            {"builder": {"agent": "codex", "worktree": "weird-value"}}
        )
        self.prime("builder")
        result = self.run_start("builder")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("weird-value", result.stderr)
        for allowed in ("current", "new-child", "new-top-level", "builder-worktree"):
            self.assertIn(allowed, result.stderr)
        self.assertEqual(self.calls(), [])

    def test_effort_without_model(self):
        self.write_team(
            {
                "builder": {
                    "agent": "codex",
                    "worktree": "new-child",
                    "model": None,
                    "effort": "high",
                }
            }
        )
        self.prime("builder")
        result = self.run_start("builder")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("effort", result.stderr)
        self.assertIn("model", result.stderr)
        self.assertEqual(self.calls(), [])

    def test_worker_start_receives_run_id_and_options(self):
        self.write_team(
            {
                "builder": {
                    "agent": "codex",
                    "model": "m1",
                    "effort": "high",
                    "worktree": "new-child",
                }
            }
        )
        self.prime("builder", run_id="run-xyz", task_id="task-abc")
        result = self.run_start("builder")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

        calls = self.calls()
        self.assertEqual(len(calls), 1)
        call = calls[0]
        self.assertEqual(call[:2], ["orchestration", "worker-start"])
        self.assertEqual(self.flag(call, "--task"), "task-abc")
        self.assertEqual(self.flag(call, "--run"), "run-xyz")
        self.assertEqual(self.flag(call, "--worktree"), "new-child")
        self.assertEqual(self.flag(call, "--agent"), "codex")
        self.assertEqual(self.flag(call, "--environment"), "local")
        self.assertEqual(self.flag(call, "--model"), "m1")
        self.assertEqual(self.flag(call, "--effort"), "high")

    def test_builder_worktree_card_resolves_to_branch(self):
        self.write_team(
            {
                "reviewer": {
                    "agent": "codex",
                    "worktree": "builder-worktree",
                }
            }
        )
        self.prime("reviewer", run_id="run-xyz", task_id="task-rev")
        result = self.run_start("reviewer", "--card", "my-slug")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        calls = self.calls()
        self.assertEqual(len(calls), 1)
        self.assertEqual(self.flag(calls[0], "--run"), "run-xyz")
        self.assertEqual(
            self.flag(calls[0], "--worktree"), "branch:card/my-slug"
        )

    def test_orca_cli_command_parse_errors_are_clear(self):
        self.write_team({"builder": {"agent": "codex", "worktree": "new-child"}})
        self.prime("builder")
        for raw in ("", "'unterminated"):
            with self.subTest(raw=raw):
                result = self.run_start("builder", orca_command=raw)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("ORCA_CLI_COMMAND", result.stderr)
                self.assertNotIn("Traceback", result.stderr)
        self.assertEqual(self.calls(), [])


if __name__ == "__main__":
    unittest.main()
