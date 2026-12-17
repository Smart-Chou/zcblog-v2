#!/bin/sh
exec python3 "$(dirname "$0")/sweep-worktrees.py" "$@"
