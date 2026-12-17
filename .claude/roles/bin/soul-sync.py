#!/usr/bin/env python3
"""Sync .claude/roles/souls/<bot>.md to ~/.orca/bots/<bot>/SOUL.md.

Usage:
  python3 .claude/roles/bin/soul-sync.py           # dry-run: list drifted bots
  python3 .claude/roles/bin/soul-sync.py --apply   # write drifted SOUL.md files
  python3 .claude/roles/bin/soul-sync.py --check   # exit 1 if any drift (CI-friendly)

The repo copy under .claude/roles/ is the tracked source of truth; the bot
homes under ~/.orca/bots/ are machine-local copies Orca reads at run time.
"""
import argparse
import sys
from pathlib import Path

ROLES = Path(__file__).resolve().parent.parent
SOULS = ROLES / "souls"
BOTS_DIR = Path.home() / ".orca" / "bots"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true", help="write drifted SOUL.md files")
    ap.add_argument("--check", action="store_true", help="exit 1 if any drift")
    args = ap.parse_args()

    if not SOULS.is_dir():
        print(f"!! 找不到 {SOULS}", file=sys.stderr)
        return 2

    drifted = []
    for src in sorted(SOULS.glob("*.md")):
        bot = src.stem
        dst = BOTS_DIR / bot / "SOUL.md"
        want = src.read_text(encoding="utf-8")
        have = dst.read_text(encoding="utf-8") if dst.exists() else None
        if have != want:
            drifted.append((bot, dst, have is None))
            if args.apply and dst.parent.is_dir():
                dst.write_text(want, encoding="utf-8")

    for bot, dst, missing in drifted:
        state = "missing-bot" if missing else "drifted"
        print(f"{bot}: {state} -> {dst}")
    if args.apply:
        print(f"applied={sum(1 for _, d, m in drifted if not m)} skipped-missing={sum(1 for _, _, m in drifted if m)}")
    else:
        print(f"drifted={len(drifted)} (dry-run; --apply to write)")
    if args.check and any(not m for _, _, m in drifted):
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
