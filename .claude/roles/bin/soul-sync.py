#!/usr/bin/env python3
"""Sync .claude/roles/souls/<bot>.md to ~/.orca/bots/<bot>/SOUL.md.

Usage:
  python3 .claude/roles/bin/soul-sync.py           # dry-run: list bots needing sync
  python3 .claude/roles/bin/soul-sync.py --apply   # write missing / drifted SOUL.md files
  python3 .claude/roles/bin/soul-sync.py --check   # exit 1 if an existing bot home is missing or drifted

The repo copy under .claude/roles/ is the tracked source of truth; the bot
homes under ~/.orca/bots/ are machine-local copies Orca reads at run time.
"""
import argparse
import sys
from pathlib import Path

ROLES = Path(__file__).resolve().parent.parent
SOULS = ROLES / "souls"
BOTS_DIR = Path.home() / ".orca" / "bots"


def classify(bot, want):
    dst = BOTS_DIR / bot / "SOUL.md"
    if not dst.parent.is_dir():
        return "missing-bot", dst
    if not dst.exists():
        return "missing", dst
    if dst.read_text(encoding="utf-8") != want:
        return "drifted", dst
    return "synced", dst


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true", help="write missing or drifted SOUL.md files")
    ap.add_argument(
        "--check",
        action="store_true",
        help="exit 1 if an existing bot home is missing or drifted SOUL.md",
    )
    args = ap.parse_args()

    if not SOULS.is_dir():
        print(f"!! Cannot find {SOULS}", file=sys.stderr)
        return 2

    counts = {"missing-bot": 0, "missing": 0, "drifted": 0}
    applied = 0
    failed = 0
    pending_failure = 0
    for src in sorted(SOULS.glob("*.md")):
        bot = src.stem
        want = src.read_text(encoding="utf-8")
        state, dst = classify(bot, want)
        if state == "synced":
            continue
        counts[state] += 1
        if state == "missing-bot":
            print(f"{bot}: missing-bot -> {dst}")
            continue
        if args.apply:
            try:
                dst.write_text(want, encoding="utf-8")
            except OSError as exc:
                failed += 1
                pending_failure += 1
                print(f"{bot}: {state} -> {dst} (write failed: {exc})", file=sys.stderr)
                continue
            applied += 1
            print(f"{bot}: {state} -> {dst} (applied)")
            continue
        pending_failure += 1
        print(f"{bot}: {state} -> {dst}")

    if args.apply:
        summary = f"applied={applied} skipped-missing-bot={counts['missing-bot']}"
        if failed:
            summary += f" failed={failed}"
        print(summary)
    else:
        print(
            f"missing-bot={counts['missing-bot']} missing={counts['missing']} "
            f"drifted={counts['drifted']} (dry-run; --apply to write)"
        )
    if args.check and pending_failure:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
