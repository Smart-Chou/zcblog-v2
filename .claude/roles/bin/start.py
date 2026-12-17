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
        die(f"ORCA_CLI_COMMAND 解析失败: {raw!r}（{exc}）")
    if not parts:
        die("ORCA_CLI_COMMAND 为空；请指向 orca-ide 可执行文件")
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
        die(f"team.json 里没有角色 {args.role}；可选: {', '.join(roles)}")

    tid_file = STATE / "tasks" / args.role
    if not tid_file.exists():
        die('先运行 .claude/roles/bin/setup.sh --goal "..." 建 DAG；内容任务短路用 '
            'orchestration send --to bot:content-ops --type handoff --chat new')

    tid = tid_file.read_text(encoding="utf-8").strip()
    run_id_file = STATE / "run_id"
    if not run_id_file.exists():
        die('找不到 .claude/state/team-run/run_id；先运行 .claude/roles/bin/setup.sh --goal "..."')
    run_id = run_id_file.read_text(encoding="utf-8").strip()
    if not run_id:
        die(".claude/state/team-run/run_id 为空；先重新运行 .claude/roles/bin/setup.sh")

    worktree = role.get("worktree", "current")
    if worktree not in ALLOWED_WORKTREES:
        die(
            f"角色 {args.role} 的 worktree 值非法: {worktree}；"
            f"允许值: {', '.join(ALLOWED_WORKTREES)}"
        )
    if worktree == "builder-worktree":
        if not args.card:
            die(f'角色 {args.role} 在 builder worktree 上运行；需要 --card <slug>（解析为 branch:card/<slug>）')
        worktree = f"branch:card/{args.card}"
    elif args.card:
        die(f"角色 {args.role} 的 worktree={worktree}，只有 builder-worktree 角色接受 --card")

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
        die(f"角色 {args.role} 设了 effort 但没设 model；--effort 需要 --model")
    if model:
        cmd += ["--model", model]
    if effort:
        cmd += ["--effort", effort]

    print("==>", shlex.join(cmd))
    try:
        sys.exit(subprocess.run(cmd).returncode)
    except OSError as exc:
        die(f"无法执行 Orca CLI {orca_cmd}: {exc}")


if __name__ == "__main__":
    main()
