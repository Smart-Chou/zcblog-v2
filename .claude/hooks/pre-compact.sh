#!/usr/bin/env bash
# PreCompact hook: stdout becomes instructions for the compaction summary.
# Keep it short; the full protocol lives in AGENTS.md and the orchestration skill.

cat <<'EOF'
When summarizing this conversation, preserve:
- the current card's goal, allowed file scope, and exact acceptance commands;
- files changed and files still to change;
- every command run with its pass/fail result, and the original text of any failure;
- open questions, blockers, and the single next concrete step.

Discard repeated exploration output, full logs of passing gates, and superseded plans.
Keep the summary in Chinese; keep code paths, command names, and error text verbatim.
EOF

exit 0
