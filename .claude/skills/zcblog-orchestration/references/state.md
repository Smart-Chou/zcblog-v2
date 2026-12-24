# CURRENT.md Template and Update Timing

> Copy to `.claude/state/CURRENT.md` (gitignored; stores only local session state).
> Solves the issue of forgetting everything after session compression: read this page first after compression, then decide the next step.

```markdown
# CURRENT

- Updated: YYYY-MM-DD HH:MM
- phase：planning / dispatched / reviewing / integrating / done
- Current card: <slug>
- Goal: <one sentence>
- Spec: .claude/state/cards/<slug>.md
- Branch / commit: card/<slug> @ <sha>
- Changed files:
  - `path/a`
- Pending files:
  - `path/b`
- Commands run:
  - `pnpm gates:all` → PASS（classified=… unclassified=0）
  - `pnpm exec playwright test e2e/x.spec.ts` → FAIL, raw: `…`
- Open issues:
  - …
- Next step (single concrete action):
  - …
- Conclusion for decision-log:
  - …
```

## Update Timing

| Timing | Must Update |
|---|---|
| Before spec finalization and task dispatch | phase=dispatched: write card slug, spec path, and whitelist |
| Before worker delivery and review | Write commit, changed files, and handoff path |
| Review / Gate failure | Write failure command, exit code, and original error message |
| Merge completion | phase=integrating / done: write re-run results |
| Session about to compress or end | Write 'next steps' and pending issues to ensure the next session can pick up directly |
| Before switching cards | Clear previous card's session state, keeping only still-valid conclusions |

## Writing Style

- Only write session states that expire; long-term rules go to `rules/`, key decisions go to `decision-log.md`.
- ≤40 lines; do not paste full logs or entire diffs.
- Command results keep only exit code + first error / summary line.
- Paths use repo-relative paths; external archive paths marked as 'local only'.
- After reading in the next session, the first thing is to verify `git status` and `git log --oneline -5`, confirming files and commits are present.
