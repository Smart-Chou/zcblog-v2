#!/usr/bin/env python3
"""Start the worker for one role's ready Task.

Usage: .claude/roles/bin/start.sh <role> [--card <slug>] [--team team.json]

Reads the Task id written by setup.py (.claude/state/team-run/tasks/<role>) and the
role's agent/model/effort/worktree from team.json, then runs `worker-start`.
Roles with worktree "builder-worktree" (reviewer / gate-runner) run read-only on
the builder's `card/<slug>` worktree, resolved to `branch:card/<slug>` via --card.
"""
import argparse
import json
import os
import shlex
import subprocess
import sys
from pathlib import Path

ENV = os.environ.get("ORCA_ENV", "local")
ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT.parent / "state" / "team-run"
ALLOWED_WORKTREES = ("current", "new-child", "new-top-level", "builder-worktree")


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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("role")
    ap.add_argument("--card", default=None, help="builder card slug for worktree=builder-worktree roles")
    ap.add_argument("--team", default="team.json")
    args = ap.parse_args()

    roles = json.loads((ROOT / args.team).read_text(encoding="utf-8"))["roles"]
    role = roles.get(args.role)
    if not role:
        die(f"Role {args.role} is not defined in team.json; available: {', '.join(roles)}")

    tid_file = STATE / "tasks" / args.role
    if not tid_file.exists():
        die('Run .claude/roles/bin/setup.sh --goal "..." first to build the DAG; for content tasks use '
            'orchestration send --to bot:content-ops --type handoff --chat new')

    tid = tid_file.read_text(encoding="utf-8").strip()
    run_id_file = STATE / "run_id"
    if not run_id_file.exists():
        die('Cannot find .claude/state/team-run/run_id; run .claude/roles/bin/setup.sh --goal "..." first')
    run_id = run_id_file.read_text(encoding="utf-8").strip()
    if not run_id:
        die(".claude/state/team-run/run_id is empty; re-run .claude/roles/bin/setup.sh first")

    worktree = role.get("worktree", "current")
    if worktree not in ALLOWED_WORKTREES:
        die(
            f"Invalid worktree value for role {args.role}: {worktree}; "
            f"allowed values: {', '.join(ALLOWED_WORKTREES)}"
        )
    if worktree == "builder-worktree":
        if not args.card:
            die(f'Role {args.role} runs on the builder worktree; pass --card <slug> (resolved to branch:card/<slug>)')
        worktree = f"branch:card/{args.card}"
    elif args.card:
        die(f"Role {args.role} has worktree={worktree}; only builder-worktree roles accept --card")

    orca_cmd = orca_command()
    cmd = [*orca_cmd, "orchestration", "worker-start",
           "--task", tid,
           "--run", run_id,
           "--worktree", worktree,
           "--agent", role.get("agent", "claude"),
           "--environment", ENV]

    model = role.get("model")
    effort = role.get("effort")
    if effort and not model:
        die(f"Role {args.role} sets effort without model; --effort requires --model")
    if model:
        cmd += ["--model", model]
    if effort:
        cmd += ["--effort", effort]

    print("==>", shlex.join(cmd))
    try:
        sys.exit(subprocess.run(cmd).returncode)
    except OSError as exc:
        die(f"Failed to execute Orca CLI {orca_cmd}: {exc}")


if __name__ == "__main__":
    main()
