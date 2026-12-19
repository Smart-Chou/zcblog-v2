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
[ops stop-loss] 先找仓内既有入口（.claude/roles/bin/、references/、Orca CLI/RuntimeClient），最多两条候选路线；连续 2 轮无状态变更就停止并汇报候选方案。清理 open 建议固定模板：reconcile-tasks.py --json → 只关 stale_evidence 非空项（dismiss-stale-suggestions.mjs 默认 dry-run，--apply 才执行）→ 其余列给 owner。运维/管理请求关闭 ultracode，effort 用 medium/low。不改 /opt/stably-orca，不做 GUI 坐标点击。
EOF
fi
exit 0
