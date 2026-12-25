# Card spec template

> Written by planner then committed to `.claude/state/cards/<slug>.md` (unique author and path, D-0261); fill completely before dispatching work.
> One card serves one independently verifiable goal; do not dispatch if incomplete.

```markdown
# Card: <slug>

- Type: UI / Component / Content / Gate / Release
- Proposed Date: YYYY-MM-DD
- Goal (One Sentence):
- Why Now:
- Basis: D-xxxx / DESIGN §x / rules/x.md

## Scope

Only Allowed to Change:

- `path/a`
- `path/b`

Absolutely Do Not Touch:

- `tokens.json` / `tokens.css`
- Visual Baseline `e2e/**-snapshots/**`
- `site.manifest.json`
- Files Being Changed by Other Cards: <list>

## Hard constraints

- Colors only via semantic tokens; `--palette-*` may only appear in `tokens.css`.
- Sizes only via `--space-*` / `--text-*` / `--radius-*` / `--shadow-*`; `0` / `1px` / `2px` / percentage / `auto` allowed.
- atom / molecule keep 0 JS; do not add new `client:*`.
- User-visible copy goes through `src/data/i18n/*.json`; no hard-coded Chinese in components.
- No new dependencies; do not write `!important` (unless compliant with `rules/css-important.md`).
- Single card ≤4 source files, net new ≤300 lines.

## Acceptance Commands (Execute Verbatim)

> Working directory is repo root. Each command must record exit code and key output (≤20 lines).

```bash
pnpm build
pnpm gates:all
pnpm lint
pnpm type-check
pnpm exec playwright test e2e/<spec>.spec.ts
```

(Add/remove by card type; full gate matrix and applicability see `.claude/roles/gates.md`. Content cards put `check-content-contract.py` before `normalize:content`.)

## Red check (mandatory when adding/modifying test cases)

Scope: mandatory when this card adds or modifies e2e/unit cases; pure doc cards or cards without new/modified e2e/unit cases write "N/A: no new or modified e2e/unit cases".

1. First confirm new cases pass on current implementation.
2. Temporarily revert this card's implementation changes to old code (revert only implementation files, keep test changes; use command below or backup to `/tmp/<slug>-impl.bak` then revert), confirm old implementation is active (new implementation files no longer exist, or old implementation lines visible), run only target new cases. Must do before committing implementation changes: `git stash push` stashes only tracked file uncommitted changes; if implementation already committed command exits 0 but outputs "No local changes to save" and remembers nothing; then first `git reset --mixed <base commit>` (single-commit card is `HEAD~1`; multi-commit use `git reset --mixed origin/dev` or this card's baseline) to unstage this card's commits back to working tree, test changes also kept, then run stash below. New implementation files are untracked, must include `-u` to be stashed.
3. Must see **real assertion FAIL**: exit ≠ 0, and output contains raw assertion failure.
4. Finally restore implementation, confirm `git status --short` only has allowlisted changes; do not commit reverted state. Restore only implementation, not tests.

```bash
# 1) Restore implementation (replace <implementation-file> with implementation files inside card; including new untracked implementation files, must include -u), keep tests
#    When implementation already committed, split back to workspace then stash: git reset --mixed <base commit> (single commit card is HEAD~1)
git stash push -u -- <implementation-file...>
git status --short # Confirm: new implementation files disappeared; modified implementation files not in change list
pnpm exec playwright test e2e/<spec>.spec.ts -g '<case-name>' # Expect exit 1 + real assertion FAIL original text
git stash pop # Restore implementation
pnpm exec playwright test e2e/<spec>.spec.ts -g '<case-name>' # Expect exit 0
git status --short # Only whitelist changes remain
```

For unit cases replace playwright command with corresponding runner (e.g. `pnpm exec vitest run <file> -t '<case-name>'`). Not a red-check pass: compile/type errors, import failures, skipped cases, no tests found (0 tests), timeouts, env/port errors — fix these until real assertion FAIL appears.

Evidence fields (write into handoff's `## Red-check evidence`): command (verbatim), reverted implementation files, confirmation old implementation active after revert (command and output), exit code, first FAIL raw text (≤10 lines, do not truncate key assertion line), re-run exit code after restore.

## Definition of Done

- [] Behavior matches target, no scope creep.
- [] All above commands exit 0; no `|| true`, no skips.
- [] New/modified components conform to `rules/component-api.md`.
- [] Red-check evidence provided when e2e/unit cases added/modified: target cases real assertion FAIL after revert (compile errors/skips/0 tests do not count), see handoff "Red-check Evidence"; if no e2e/unit cases added/modified write "N/A: no new or modified e2e/unit cases".
- [] No visual baseline changes; if appearance changes, report which baselines will change and why intentional.

## Delivery format

- Branch: `card/<slug>`; one commit (or commit count per card instructions).
- Return: `git rev-parse HEAD`, `git diff --stat main...HEAD`.
- Reply per `references/handoff.md` with handoff; must include "Red-check Evidence" section (command, reverted implementation files, confirmation old implementation active after revert, exit code, real FAIL raw text, re-run exit code after restore), if no e2e/unit cases added/modified write "N/A: no new or modified e2e/unit cases".
- Commit only, no push; do not switch main; no force.

## worktree bootstrap (for Claude builder)

```bash
MAIN=$(dirname "$(git rev-parse --git-common-dir)")
[ -e node_modules ] || ln -s "$MAIN/node_modules" node_modules
if [ -d "$MAIN/src/content/article" ] && [ ! -d src/content/article ]; then
  mkdir -p src/content/article
  cp -a "$MAIN/src/content/article/." src/content/article/
fi
```

`src/content/article/` is copied from the main repo at bootstrap; it is the deployed local article source and may be modified only when the card whitelist includes local articles.

## Open Issues

- (Write "None" if none; if any, stop and ask first, do not guess.)
```
