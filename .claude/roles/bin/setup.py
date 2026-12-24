#!/usr/bin/env python3
"""Build the Orca Run + Task DAG from .claude/roles/team.json + .claude/roles/specs/*.md.

Usage: .claude/roles/bin/setup.sh --goal "<goal description>" [--team team.json]

Creates a lightweight orchestration Run, then one Task per role in topological
order (respecting `deps`), writing each role's spec (with {{GOAL}} filled in)
into .claude/state/team-run/specs/ and the resulting ids into .claude/state/team-run/.
"""
import argparse
import json
import os
import shlex
import shutil
import subprocess
import sys
from pathlib import Path

ENV = os.environ.get("ORCA_ENV", "local")
ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT.parent / "state" / "team-run"


def die(msg):
    print(f"!! {msg}", file=sys.stderr)
    sys.exit(1)


def orca_command():
    raw = os.environ.get("ORCA_CLI_COMMAND", "orca-ide")
    try:
        parts = shlex.split(raw)
    except ValueError as exc:
        die(f"Failed to parse ORCA_CLI_COMMAND: {raw!r} ({exc})")
    if not parts:
        die("ORCA_CLI_COMMAND is empty; point it to the orca-ide executable")
    return parts


def run_orca(orca_cmd, *args):
    print("==>", shlex.join(orca_cmd + list(args)))
    try:
        r = subprocess.run([*orca_cmd, *args], capture_output=True, text=True)
    except OSError as exc:
        die(f"Failed to execute Orca CLI {orca_cmd}: {exc}")
    out = (r.stdout or "").strip()
    if not out:
        out = (r.stderr or "").strip()
    print(out)
    return out


def extract_id(out):
    """Best-effort id extraction from an `orca ... --json` response."""
    try:
        data = json.loads(out)
    except Exception:
        return None
    res = data.get("result")
    if not isinstance(res, dict):
        return None
    for key in ("runId", "taskId"):
        if res.get(key):
            return str(res[key])
    for key in ("run", "task"):
        obj = res.get(key)
        if isinstance(obj, dict) and obj.get("id"):
            return str(obj["id"])
    for key in ("runs", "tasks"):
        lst = res.get(key)
        if isinstance(lst, list) and lst and isinstance(lst[0], dict) and lst[0].get("id"):
            return str(lst[0]["id"])
    if res.get("id"):
        return str(res["id"])
    return None


def render(template: Path, goal: str) -> str:
    return template.read_text(encoding="utf-8").replace("{{GOAL}}", goal)


def has_existing_state(state: Path) -> bool:
    if (state / "run_id").exists():
        return True
    tasks = state / "tasks"
    return tasks.is_dir() and any(tasks.iterdir())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--goal", required=True)
    ap.add_argument("--team", default="team.json")
    ap.add_argument("--new", action="store_true", help="Clear existing run state and create a new Run")
    args = ap.parse_args()

    team_path = ROOT / args.team
    if not team_path.exists():
        die(f"Cannot find {team_path}")
    roles = json.loads(team_path.read_text(encoding="utf-8"))["roles"]

    for name, role in roles.items():
        for dep in role.get("deps", []):
            if dep not in roles:
                die(f"Role {name} depends on a missing role: {dep}")
        spec = role.get("spec")
        if not spec:
            die(f"Role {name} is missing the spec field")
        spec_src = ROOT / spec
        if not spec_src.exists():
            die(f"Role {name} spec does not exist: {spec_src}")

    state = STATE
    if has_existing_state(state) and not args.new:
        die(
            f"Existing run state found at {state} (run_id or tasks/); "
            "pass --new to clear and rebuild it"
        )
    if args.new and state.exists():
        shutil.rmtree(state)
    (state / "tasks").mkdir(parents=True, exist_ok=True)
    (state / "specs").mkdir(parents=True, exist_ok=True)
    (state / "goal").write_text(args.goal, encoding="utf-8")

    orca_cmd = orca_command()

    # 1. create the Run
    out = run_orca(orca_cmd, "orchestration", "run-create", "--objective", args.goal,
                   "--environment", ENV, "--json")
    run_id = extract_id(out)
    if not run_id:
        die("Could not parse run id from run-create output; use the raw output above and continue manually per the playbook")
    (state / "run_id").write_text(run_id, encoding="utf-8")
    print(f"run_id = {run_id}\n")

    # 2. create Tasks in topological order
    done = {}
    while len(done) < len(roles):
        progressed = False
        for name, role in roles.items():
            if name in done:
                continue
            deps = role.get("deps", [])
            if not all(d in done for d in deps):
                continue
            spec_src = ROOT / role["spec"]
            rendered = state / "specs" / f"{name}.md"
            rendered.write_text(render(spec_src, args.goal), encoding="utf-8")
            out = run_orca(orca_cmd, "orchestration", "task-create",
                           "--run", run_id,
                           "--spec-file", str(rendered),
                           "--task-title", role.get("title", name),
                           "--deps", json.dumps([done[d] for d in deps]),
                           "--environment", ENV, "--json")
            tid = extract_id(out)
            if not tid:
                die(f"Failed to parse task id for role {name}; see raw output above")
            done[name] = tid
            (state / "tasks" / name).write_text(tid, encoding="utf-8")
            print(f"task {name} = {tid}")
            progressed = True
        if not progressed:
            die("team.json contains a cycle in deps")

    print("\nDone. Role task ids are in .claude/state/team-run/tasks/.")
    print("Next: follow the playbook and start ready tasks with .claude/roles/bin/start.sh <role>.")


if __name__ == "__main__":
    main()
