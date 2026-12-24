#!/usr/bin/env python3
"""Sweep Orca-managed worktrees whose branch is already in the base branch.

Dry-run by default. A worktree is removable only when all of these hold:

  - it belongs to this repository and is not the main worktree
  - `git status --porcelain` is empty
  - `git cherry <base> <branch>` has no `+` lines (patch-equivalent)

The patch-equivalence check is the point: worktrees merged by cherry-pick do
not show up in `git branch --merged`, and Orca's own `merged` cleanup rule may
keep them for the same reason.

Branch deletion is narrower than worktree removal: `--delete-branches` only
deletes local `card/*` branches. Non-`card/*` branches are always preserved
and reported as keep candidates.

Usage:
  .claude/roles/bin/sweep-worktrees.sh
  .claude/roles/bin/sweep-worktrees.sh --apply
  .claude/roles/bin/sweep-worktrees.sh --apply --delete-branches

Options:
  --apply             remove the worktrees marked `would-remove`
  --delete-branches   also delete the local card/* branch after removal
  --base <name>       base branch (default: main)
  --repo <path>       repository root (default: this checkout)
  --only <text>       only worktrees whose display or path contains this text
  --json              machine-readable output
"""

import argparse
import json
import os
import shlex
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]


def run(cmd, *, cwd=None):
    result = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    return result


def must_run(cmd, *, cwd=None):
    result = run(cmd, cwd=cwd)
    if result.returncode != 0:
        detail = (result.stderr or result.stdout).strip()
        raise RuntimeError(f"{' '.join(cmd)} -> {result.returncode}\n{detail}")
    return result


def git(*args, cwd=ROOT):
    return must_run(["git", "-C", str(cwd), *args]).stdout


def orca(orca_cmd, *args):
    return must_run([*orca_cmd, *args]).stdout


def orca_command():
    raw = os.environ.get("ORCA_CLI_COMMAND", "orca-ide")
    try:
        parts = shlex.split(raw)
    except ValueError as exc:
        raise ValueError(f"Failed to parse ORCA_CLI_COMMAND: {raw!r} ({exc})") from exc
    if not parts:
        raise ValueError("ORCA_CLI_COMMAND is empty; point it to the orca-ide executable")
    return parts


def parse_json(text):
    start = text.find("{")
    if start < 0:
        raise ValueError("no JSON object in output")
    return json.loads(text[start:])


def repo_root():
    return Path(git("rev-parse", "--show-toplevel").strip()).resolve()


def orca_worktrees(orca_cmd, env):
    out = orca(orca_cmd, "worktree", "list", "--environment", env, "--json")
    return parse_json(out)["result"]["worktrees"]


def branch_checkouts(root):
    """Map refs/heads/<branch> -> worktree paths that currently check it out."""
    mapping = {}
    current = None
    for line in git("worktree", "list", "--porcelain", cwd=root).splitlines():
        if line.startswith("worktree "):
            current = line[len("worktree ") :]
        elif line.startswith("branch ") and current:
            mapping.setdefault(line[len("branch ") :], []).append(current)
    return mapping


def inspect(entry, root, base, *, delete_branches=False):
    path = Path(entry["path"])
    branch_ref = entry.get("branch") or ""
    branch = branch_ref.removeprefix("refs/heads/")
    row = {
        "path": str(path),
        "display": entry.get("displayName") or path.name,
        "branch": branch,
        "state": "",
        "action": "keep",
        "branch_action": "keep",
        "branch_keep_reason": "",
        "branch_deleted": None,
        "branch_delete_outcome": None,
        "error": "",
    }

    if entry.get("hostId") not in (None, "local"):
        row["state"] = "remote"
        return row
    if not path.exists():
        row["state"] = "missing"
        return row
    if not branch:
        row["state"] = "detached"
        return row
    if branch == base:
        row["state"] = "base"
        return row
    if run(["git", "-C", str(root), "rev-parse", "--verify", branch_ref]).returncode != 0:
        row["state"] = "no-branch"
        return row

    status = run(["git", "status", "--porcelain"], cwd=path)
    if status.returncode != 0:
        row["state"] = "status-failed"
        row["error"] = (status.stderr or status.stdout).strip()
        return row
    if status.stdout.strip():
        row["state"] = "dirty"
        return row

    cherry = run(["git", "cherry", base, branch], cwd=root)
    if cherry.returncode != 0:
        row["state"] = "cherry-failed"
        row["error"] = (cherry.stderr or cherry.stdout).strip()
        return row
    if any(line.startswith("+") for line in cherry.stdout.splitlines()):
        row["state"] = "unmerged"
        return row

    row["state"] = "merged"
    row["action"] = "would-remove"
    if branch.startswith("card/"):
        if delete_branches:
            row["branch_action"] = "delete"
            row["branch_keep_reason"] = ""
        else:
            row["branch_keep_reason"] = "not-requested"
    else:
        row["branch_action"] = "keep"
        row["branch_keep_reason"] = "non-card"
    return row


def remove_worktree(row, root, args, orca_cmd, env):
    delete_branch = args.delete_branches and row["branch"].startswith("card/")
    cmd = [
        *orca_cmd,
        "worktree",
        "rm",
        "--worktree",
        f"path:{row['path']}",
        "--environment",
        env,
        "--json",
    ]
    if delete_branch:
        cmd.append("--delete-branch")
    result = run(cmd)
    if result.returncode != 0:
        row["action"] = "failed"
        row["error"] = (result.stderr or result.stdout).strip()
        return

    row["action"] = "removed"
    if not args.delete_branches:
        return
    if not delete_branch:
        verify = run(
            ["git", "-C", str(root), "rev-parse", "--verify", f"refs/heads/{row['branch']}"]
        )
        if verify.returncode == 0:
            row["branch_deleted"] = False
            row["branch_delete_outcome"] = "preserved-non-card"
            return
        row["branch_deleted"] = True
        row["branch_delete_outcome"] = "unexpectedly-deleted-non-card"
        row["action"] = "failed"
        row["error"] = f"branch {row['branch']} missing after non-card worktree cleanup"
        return

    try:
        payload = parse_json(result.stdout).get("result", {})
    except Exception:
        payload = {}
    if not isinstance(payload, dict):
        payload = {}

    if "branchDeleted" in payload:
        if payload["branchDeleted"] is True:
            row["branch_deleted"] = True
            return
        outcome = payload.get("branchDeleteOutcome") or "unknown"
        row["branch_deleted"] = False
        row["branch_delete_outcome"] = outcome
        row["action"] = "failed"
        row["error"] = f"branch {row['branch']} not deleted: outcome={outcome}"
        return

    deleted = run(["git", "-C", str(root), "branch", "-D", row["branch"]])
    row["branch_deleted"] = deleted.returncode == 0
    if not row["branch_deleted"]:
        row["action"] = "failed"
        row["error"] = (deleted.stderr or deleted.stdout).strip()


def print_table(rows):
    headers = ("WORKTREE", "BRANCH", "STATE", "ACTION", "BRANCH_ACTION")
    values = [
        (
            r["display"],
            r["branch"] or "-",
            r["state"],
            r["action"],
            branch_action_label(r),
        )
        for r in rows
    ]
    widths = [len(h) for h in headers]
    for value in values:
        for index, cell in enumerate(value):
            widths[index] = max(widths[index], len(cell))
    line = "  ".join(h.ljust(widths[index]) for index, h in enumerate(headers))
    print(line)
    print("  ".join("-" * width for width in widths))
    for value in values:
        print("  ".join(cell.ljust(widths[index]) for index, cell in enumerate(value)))


def branch_action_label(row):
    action = row["branch_action"]
    reason = row.get("branch_keep_reason") or ""
    if action == "keep" and reason:
        return f"keep ({reason})"
    return action


def main():
    parser = argparse.ArgumentParser(description="Remove Orca worktrees already merged into a base branch.")
    parser.add_argument("--apply", action="store_true", help="remove worktrees marked would-remove")
    parser.add_argument(
        "--delete-branches",
        action="store_true",
        help="delete local card/* branches after removal (non-card branches are always kept)",
    )
    parser.add_argument("--base", default="main", help="base branch (default: main)")
    parser.add_argument("--repo", default=None, help="repository root (default: this checkout)")
    parser.add_argument("--only", default=None, help="only worktrees whose display or path contains this text")
    parser.add_argument("--json", action="store_true", help="machine-readable output")
    args = parser.parse_args()

    env = os.environ.get("ORCA_ENV", "local")
    if env != "local":
        print(
            f"!! ORCA_ENV={env}: this script only cleans local worktrees (ORCA_ENV=local); refusing to run",
            file=sys.stderr,
        )
        return 2
    try:
        orca_cmd = orca_command()
    except ValueError as exc:
        print(f"!! {exc}", file=sys.stderr)
        return 2

    root = Path(args.repo).resolve() if args.repo else repo_root()
    if run(["git", "-C", str(root), "rev-parse", "--verify", f"refs/heads/{args.base}"]).returncode != 0:
        print(f"!! Base branch does not exist: {args.base}", file=sys.stderr)
        return 2

    entries = orca_worktrees(orca_cmd, env)
    main_entry = next(
        (entry for entry in entries if entry.get("isMainWorktree") and Path(entry["path"]).resolve() == root),
        None,
    )
    if main_entry is None:
        print(f"!! Cannot find the main worktree in Orca's worktree list: {root}", file=sys.stderr)
        return 2

    repo_id = main_entry.get("repoId")
    checkouts = branch_checkouts(root)
    rows = []
    for entry in entries:
        if entry.get("repoId") != repo_id:
            continue
        if entry.get("isMainWorktree") or Path(entry["path"]).resolve() == root:
            continue
        row = inspect(entry, root, args.base, delete_branches=args.delete_branches)
        if args.only and args.only not in row["display"] and args.only not in row["path"]:
            continue
        branch_ref = f"refs/heads/{row['branch']}" if row["branch"] else ""
        if row["action"] == "would-remove" and len(checkouts.get(branch_ref, [])) > 1:
            row["state"] = "shared"
            row["action"] = "keep"
            row["branch_action"] = "keep"
            if row.get("branch_keep_reason") != "non-card":
                row["branch_keep_reason"] = "shared"
        rows.append(row)

    if args.apply:
        for row in rows:
            if row["action"] == "would-remove":
                remove_worktree(row, root, args, orca_cmd, env)

    removable = sum(1 for row in rows if row["action"] == "would-remove")
    removed = sum(1 for row in rows if row["action"] == "removed")
    failed = sum(1 for row in rows if row["action"] == "failed")
    kept = sum(1 for row in rows if row["action"] == "keep")
    non_card_branches_kept = sum(1 for row in rows if row.get("branch_keep_reason") == "non-card")

    if args.json:
        print(
            json.dumps(
                {
                    "repo": str(root),
                    "base": args.base,
                    "worktrees": rows,
                    "summary": {
                        "removable": removable,
                        "removed": removed,
                        "kept": kept,
                        "failed": failed,
                        "non_card_branches_kept": non_card_branches_kept,
                    },
                },
                ensure_ascii=False,
                indent=2,
            )
        )
    else:
        print_table(rows)
        for row in rows:
            if row["action"] == "failed":
                print(f"failed: {row['display']} ({row['branch'] or '-'}): {row['error']}")
        print(
            f"\nremovable={removable} removed={removed} kept={kept} failed={failed} "
            f"non_card_branches_kept={non_card_branches_kept}"
        )
        if not args.apply and removable:
            print(
                "dry-run; pass --apply after confirmation (--delete-branches deletes only card/* branches; non-card/* branches are always kept)"
            )

    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
