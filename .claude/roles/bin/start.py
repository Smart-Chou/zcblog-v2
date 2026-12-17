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
import subprocess
import sys
from pathlib import Path

ORCA = os.environ.get("ORCA_CLI_COMMAND", "orca-ide")
ENV = os.environ.get("ORCA_ENV", "local")
ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT.parent / "state" / "team-run"


def die(msg):
    print(f"!! {msg}", file=sys.stderr)
    sys.exit(1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("role")
    ap.add_argument("--card", default=None, help="builder card slug for worktree=builder-worktree roles")
    ap.add_argument("--team", default="team.json")
    args = ap.parse_args()

    roles = json.loads((ROOT / args.team).read_text(encoding="utf-8"))["roles"]
    role = roles.get(args.role)
    if not role:
        die(f"team.json 里没有角色 {args.role}；可选: {', '.join(roles)}")

    tid_file = STATE / "tasks" / args.role
    if not tid_file.exists():
        die('先运行 .claude/roles/bin/setup.sh --goal "..." 建 DAG；内容任务短路用 '
            'orchestration send --to bot:content-ops --type handoff --chat new')

    tid = tid_file.read_text(encoding="utf-8").strip()
    worktree = role.get("worktree", "current")
    if worktree == "builder-worktree":
        if not args.card:
            die(f'角色 {args.role} 在 builder worktree 上运行；需要 --card <slug>（解析为 branch:card/<slug>）')
        worktree = f"branch:card/{args.card}"
    cmd = [ORCA, "orchestration", "worker-start",
           "--task", tid,
           "--worktree", worktree,
           "--agent", role.get("agent", "claude"),
           "--environment", ENV]

    model = role.get("model")
    effort = role.get("effort")
    if effort and not model:
        die(f"角色 {args.role} 设了 effort 但没设 model；--effort 需要 --model")
    if model:
        cmd += ["--model", model]
    if effort:
        cmd += ["--effort", effort]

    print("==>", " ".join(cmd))
    sys.exit(subprocess.run(cmd).returncode)


if __name__ == "__main__":
    main()
