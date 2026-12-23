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


def flag(name):
    return args[args.index(name) + 1] if name in args else None


if args[:2] == ["orchestration", "run-create"]:
    print(os.environ.get("FAKE_ORCA_RUN_RESPONSE", '{"result": {"runId": "run-123"}}'))
elif args[:2] == ["orchestration", "task-create"]:
    spec = flag("--spec-file") or "task"
    name = os.path.splitext(os.path.basename(spec))[0]
    response = os.environ.get("FAKE_ORCA_TASK_RESPONSE")
    if response:
        print(response.replace("__NAME__", name))
    else:
        print(json.dumps({"result": {"taskId": "task-" + name}}))
else:
    print(json.dumps({"result": {}}))
'''


class SetupTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="setup-test-"))
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.roles = self.tmp / ".claude" / "roles"
        (self.roles / "bin").mkdir(parents=True)
        self.script = self.roles / "bin" / "setup.py"
        shutil.copy2(BIN_DIR / "setup.py", self.script)
        self.specs = self.roles / "specs"
        self.specs.mkdir()
        self.state = self.tmp / ".claude" / "state" / "team-run"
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

    def write_spec(self, name, text="role={{ROLE}} goal={{GOAL}} again={{GOAL}}"):
        (self.specs / f"{name}.md").write_text(text, encoding="utf-8")

    def run_setup(self, *args, env_extra=None, orca_command=None):
        env = {**os.environ}
        env.pop("ORCA_ENV", None)
        if orca_command is None:
            orca_command = f"{shlex.quote(sys.executable)} {shlex.quote(str(self.fake))}"
        env["ORCA_CLI_COMMAND"] = orca_command
        env["FAKE_ORCA_LOG"] = str(self.log)
        env["FAKE_ORCA_RUN_RESPONSE"] = '{"result": {"runId": "run-123"}}'
        env["FAKE_ORCA_TASK_RESPONSE"] = '{"result": {"taskId": "task-__NAME__"}}'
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

    def test_extract_id_shapes(self):
        shapes = [
            ({"result": {"runId": "r1"}}, "r1"),
            ({"result": {"run": {"id": "r2"}}}, "r2"),
            ({"result": {"runs": [{"id": "r3"}]}}, "r3"),
            ({"result": {"id": "r4"}}, "r4"),
        ]
        self.write_team({"planner": {"deps": [], "spec": "specs/planner.md"}})
        self.write_spec("planner")
        for index, (payload, expected) in enumerate(shapes):
            with self.subTest(shape=expected):
                if self.state.exists():
                    shutil.rmtree(self.state)
                self.log.unlink(missing_ok=True)
                result = self.run_setup(
                    "--goal",
                    f"goal-{index}",
                    env_extra={"FAKE_ORCA_RUN_RESPONSE": json.dumps(payload)},
                )
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                self.assertEqual(
                    (self.state / "run_id").read_text(encoding="utf-8"), expected
                )

    def test_extract_task_id_shapes(self):
        shapes = [
            ({"result": {"taskId": "task-__NAME__"}}, "task-planner"),
            ({"result": {"task": {"id": "task-__NAME__"}}}, "task-planner"),
            ({"result": {"tasks": [{"id": "task-__NAME__"}]}}, "task-planner"),
            ({"result": {"id": "task-__NAME__"}}, "task-planner"),
        ]
        self.write_team({"planner": {"deps": [], "spec": "specs/planner.md"}})
        self.write_spec("planner")
        for index, (payload, expected) in enumerate(shapes):
            with self.subTest(shape=index):
                if self.state.exists():
                    shutil.rmtree(self.state)
                self.log.unlink(missing_ok=True)
                result = self.run_setup(
                    "--goal",
                    f"goal-{index}",
                    env_extra={
                        "FAKE_ORCA_TASK_RESPONSE": json.dumps(payload),
                    },
                )
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                self.assertEqual(
                    (self.state / "tasks" / "planner").read_text(encoding="utf-8"),
                    expected,
                )

    def test_render_topology_deps_and_run_arg(self):
        roles = {
            "planner": {
                "deps": [],
                "spec": "specs/planner.md",
                "title": "规划",
            },
            "builder": {
                "deps": ["planner"],
                "spec": "specs/builder.md",
                "title": "实现",
            },
            "content-ops": {
                "deps": [],
                "spec": "specs/content-ops.md",
                "title": "内容",
            },
            "reviewer": {
                "deps": ["builder"],
                "spec": "specs/reviewer.md",
                "title": "评审",
            },
        }
        self.write_team(roles)
        for name in roles:
            self.write_spec(name, f"name={name} goal={{{{GOAL}}}}")

        result = self.run_setup("--goal", "修复 X")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

        calls = self.calls()
        self.assertEqual(len(calls), 5)
        run_call = calls[0]
        self.assertEqual(run_call[:2], ["orchestration", "run-create"])
        self.assertEqual(self.flag(run_call, "--objective"), "修复 X")
        self.assertEqual(self.flag(run_call, "--environment"), "local")

        task_calls = calls[1:]
        order = [
            Path(self.flag(call, "--spec-file")).stem for call in task_calls
        ]
        self.assertEqual(order, ["planner", "builder", "content-ops", "reviewer"])
        for call in task_calls:
            self.assertEqual(self.flag(call, "--run"), "run-123")
            self.assertEqual(self.flag(call, "--environment"), "local")

        deps_by_role = {
            Path(self.flag(call, "--spec-file")).stem: json.loads(
                self.flag(call, "--deps")
            )
            for call in task_calls
        }
        self.assertEqual(deps_by_role["planner"], [])
        self.assertEqual(deps_by_role["content-ops"], [])
        self.assertEqual(deps_by_role["builder"], ["task-planner"])
        self.assertEqual(deps_by_role["reviewer"], ["task-builder"])

        for name in roles:
            rendered = (self.state / "specs" / f"{name}.md").read_text(encoding="utf-8")
            self.assertEqual(rendered, f"name={name} goal=修复 X")
            self.assertEqual(
                (self.state / "tasks" / name).read_text(encoding="utf-8"),
                f"task-{name}",
            )
        self.assertEqual(
            (self.state / "run_id").read_text(encoding="utf-8"), "run-123"
        )
        self.assertEqual((self.state / "goal").read_text(encoding="utf-8"), "修复 X")

    def test_cycle_dependency_fails(self):
        self.write_team(
            {
                "a": {"deps": ["b"], "spec": "specs/a.md"},
                "b": {"deps": ["a"], "spec": "specs/b.md"},
            }
        )
        self.write_spec("a")
        self.write_spec("b")
        result = self.run_setup("--goal", "cycle")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("deps", result.stderr)
        self.assertIn("cycle", result.stderr)
        self.assertEqual(list((self.state / "tasks").iterdir()), [])

    def test_unknown_dependency_fails(self):
        self.write_team(
            {"a": {"deps": ["ghost"], "spec": "specs/a.md"}}
        )
        self.write_spec("a")
        result = self.run_setup("--goal", "unknown-dep")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("ghost", result.stderr)
        self.assertIn("missing role", result.stderr)
        self.assertEqual(self.calls(), [])

    def test_missing_spec_fails(self):
        self.write_team(
            {"a": {"deps": [], "spec": "specs/missing.md"}}
        )
        result = self.run_setup("--goal", "missing-spec")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("spec does not exist", result.stderr)
        self.assertIn("missing.md", result.stderr)
        self.assertEqual(self.calls(), [])

    def test_existing_state_refused_without_new(self):
        self.write_team({"planner": {"deps": [], "spec": "specs/planner.md"}})
        self.write_spec("planner")

        for state_label in ("run_id", "tasks"):
            with self.subTest(state=state_label):
                if self.state.exists():
                    shutil.rmtree(self.state)
                (self.state / "tasks").mkdir(parents=True)
                if state_label == "run_id":
                    (self.state / "run_id").write_text("old-run", encoding="utf-8")
                else:
                    (self.state / "tasks" / "old").write_text(
                        "old-task", encoding="utf-8"
                    )
                self.log.unlink(missing_ok=True)
                result = self.run_setup("--goal", "refuse")
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("--new", result.stderr)
                self.assertIn("Existing run state", result.stderr)
                self.assertEqual(self.calls(), [])
                if state_label == "run_id":
                    self.assertEqual(
                        (self.state / "run_id").read_text(encoding="utf-8"),
                        "old-run",
                    )

    def test_new_rebuilds_existing_state(self):
        self.write_team({"planner": {"deps": [], "spec": "specs/planner.md"}})
        self.write_spec("planner")
        (self.state / "tasks").mkdir(parents=True)
        (self.state / "run_id").write_text("old-run", encoding="utf-8")
        (self.state / "tasks" / "old").write_text("old-task", encoding="utf-8")

        result = self.run_setup("--goal", "fresh", "--new")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(
            (self.state / "run_id").read_text(encoding="utf-8"), "run-123"
        )
        self.assertFalse((self.state / "tasks" / "old").exists())
        self.assertEqual(
            (self.state / "tasks" / "planner").read_text(encoding="utf-8"),
            "task-planner",
        )

    def test_orca_cli_command_parse_errors_are_clear(self):
        self.write_team({"planner": {"deps": [], "spec": "specs/planner.md"}})
        self.write_spec("planner")
        for raw in ("", "'unterminated"):
            with self.subTest(raw=raw):
                result = self.run_setup(
                    "--goal", "bad-cli", orca_command=raw
                )
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("ORCA_CLI_COMMAND", result.stderr)
                self.assertNotIn("Traceback", result.stderr)
        self.assertEqual(self.calls(), [])


if __name__ == "__main__":
    unittest.main()
