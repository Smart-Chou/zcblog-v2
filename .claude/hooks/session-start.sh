#!/usr/bin/env bash
# SessionStart hook: re-inject the current card state after startup/resume/compact.
# Always exits 0 so a missing or unreadable state file never blocks the session.

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
state="$root/.claude/state/CURRENT.md"

if [ -f "$state" ]; then
  echo "## Session state (auto-loaded from .claude/state/CURRENT.md)"
  echo
  cat "$state"
  echo
  echo "Before acting: verify git status and git log --oneline -5; then update this file at every phase change."
else
  echo "No .claude/state/CURRENT.md yet. If this session starts multi-step work, create it from .claude/skills/zcblog-orchestration/references/state.md."
fi

exit 0
