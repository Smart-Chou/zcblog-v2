# Worker Delivery Format

> After builder / Orca worker / external agent completes tasks, return results in this format; Manager reads only this summary, not full logs.

```markdown
# Handoff: <card-slug>

- backend: Claude subagent / Orca(codex) / Orca(claude) / Other
- Branch: card/<slug>
- commit：<sha>
- Change Stats: `git diff --stat main...HEAD` output (verbatim)
- Changed Files: List each; files outside spec whitelist must be marked red separately

## acceptance evidence

| Command | exit | Key Output (≤10 lines) |
|---|---|---|
| `pnpm build` | 0 | ... |
| `pnpm gates:all` | 0 | RESULT PASS ... |
| ... | ... | ... |

- Also list commands that failed then were fixed, attaching first failure original text.
- Commands not run write "not run" and explain reason; do not write "should pass".

## Red-Check Evidence

Required when e2e / unit tests added or modified; pure doc cards or cards without e2e / unit test changes write "N/A: No e2e / unit tests added or modified", must not omit this subsection.

- Command (Verbatim):
- Restored Implementation Files:
- Confirmation Restored Old Implementation Effective (Command and Output):
- Target Test Exit Code / First Real FAIL Original Text After Restore (≤10 lines, do not truncate key assertion lines):
- Re-run Exit Code After Restoring Implementation:
- Does Not Count as Red-Check Pass: Compile / Type Errors, Import Failures, Skip, 0 Tests, Timeout, Environment Errors.

## Risks / Open

- Visual Differences Requiring Lead Confirmation:
- Spec Ambiguity or Implementation Trade-offs:
- Known Uncovered Edge Cases:

## Next steps

- (Optional) Next card / tests to add / docs to update.
```

## Upon receiving from Manager

1. First run `git diff --stat` and `git diff` to verify the whitelist, then trust the handoff.
2. Hand off to reviewer (`.claude/roles/bin/start.py reviewer --card <slug>`) for independent review.
3. Hand off to gate-runner (`.claude/roles/bin/start.py gate-runner --card <slug>`) to re-run in the same builder worktree; do not merge until Gate replies (D-0261). When Manager runs on behalf, re-run fully on the integration tree according to `.claude/roles/gates.md` and write results to `.claude/state/CURRENT.md`.
4. **Merge / push requires Manager to send needs-you card for owner approval** (see playbook §0.5; workers must not set needs-you themselves); after approval, merge and update `.claude/state/CURRENT.md`.
