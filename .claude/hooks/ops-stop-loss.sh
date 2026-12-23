#!/usr/bin/env bash
# UserPromptSubmit hook: inject stop-loss and fixed stale-evidence rule for ops/admin prompts.
# Always exits 0 so malformed stdin or missing tools never block a turn.

payload="$(cat 2>/dev/null || true)"
prompt="$(printf '%s' "$payload" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("prompt", ""))' 2>/dev/null || true)"
if [ -z "$prompt" ]; then
  prompt="$payload"
fi
if printf '%s' "$prompt" | grep -Eiq 'open ?建议|清理.{0,12}建议|dismiss|reconcile-tasks|suggestions\.dismiss|bot suggest|bot look-around|任务对账|无进展|轮次上限|ultracode|建议清单'; then
  cat <<'EOF'
[ops stop-loss] Check existing repository entry points first (.claude/roles/bin/, references/, Orca CLI/RuntimeClient), with at most two candidate routes; stop and report candidates if there is no state change for two consecutive rounds. Fixed template for closing open suggestions: reconcile-tasks.py --json -> close only entries with non-empty stale_evidence (dismiss-stale-suggestions.mjs defaults to dry-run and executes only with --apply) -> leave the rest for the owner. Disable ultracode for ops/admin requests and use medium/low effort. Do not modify /opt/stably-orca and do not use GUI coordinate clicks.
EOF
fi
exit 0
