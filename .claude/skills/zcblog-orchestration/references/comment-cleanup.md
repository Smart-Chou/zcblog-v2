# Comment and explanation cleanup guidelines

> Applies to the `注释清理` bot (runtime identifier), Planner card splits, Builder execution, and Reviewer review. Patrol is read-only; actual modifications go through the Builder card.

## Principle

Default is no comment. Keep a comment only when a competent maintainer reading the repository at HEAD months later, without the decision log, pull request, conversation, or card history, would lose non-obvious code-adjacent information.

Necessity test: remove the comment mentally. Would the reader lose a constraint, trap, or reason that cannot be recovered from the code, names, types, tests, or configuration? If no, delete it. If uncertain, report it as P3 instead of deleting.

Governance and process metadata is not code-adjacent information: decision numbers (`D-xxxx`), milestone/card IDs (`M5-12`, `F1`, `P-02`, `N-2b`, `O-01`), card or round names (`this card`, `本卡`, `round-A-01`), plan file and `§` pointers (`19-m2-plan.md §3`, `§4.1`), acceptance criteria, PR/issue numbers, commit SHAs, reviewer names, and change-history narration (`now`, `previously`, `used to`, `no longer`, `as of`, `fixed per review`). The decision log, plans, and archives remain the durable record; repeating their identifiers in source comments goes stale and pollutes context. Do not retain a comment because it carries one of these identifiers.

When a comment mixes a real code constraint with governance metadata, keep the constraint in one line and drop the metadata (P2 compress). When the only content is the reference or a summary of a card/decision, delete it (P1).

## Scan scope

### Included

- Source comments: files under `src/**`, `scripts/**`, `e2e/**`, `packages/**`, `theme-template/**`, `apps/**` containing `.ts`, `.js`, `.mjs`, `.cjs`, `.astro`, `.css`.
- Internal docs: `README.md`, `CONTRIBUTING.md`, `apps/demo/README.md`, `packages/*/README.md`, `theme-template/README.md`, `theme-template/docs/design-guide.md`, `docs/release.md`, `docs/upgrade.md`, `docs/npm-consumer.md`.

### Excluded

- Governance contracts: `AGENTS.md`, `rules/**`, `docs/DESIGN.md`, `docs/governance/**`, `docs/component-inventory.json`, `docs/surface-token-baseline.json`, `docs/overlay-contract.md`, `docs/package-boundary.md`, `docs/06-performance-budget.md`, `docs/deploy-matrix.md`, `site.manifest.json`, `.github/**`.
- User content: `src/content/**`, `src/data/**`, `src/pages/design/**`, `public/**`, `src/assets/**`.
- Generated artifacts and dependency artifacts: `dist/**`, `node_modules/**`, `public/pagefind/**`, `src/styles/tokens.css`, `src/components/Icons/{index,sprite,icon-markup}.ts`, lock files, and vendored files; files with generation headers are skipped entirely.
- Others: `.claude/**`, `.agents/**`, `docs/_reviews/**`, `docs/licenses/**`, `CHANGELOG.md`, and article bodies in various fixtures.

## Tiers and Actions

### P1 Delete

- Restate code, identifiers, type signatures, or control flow immediately following, e.g., "set x to y", "iterate items", "return result".
- Debug leftovers: temporary log statements, debug flags, temporary location comments.
- Governance and process metadata as the whole comment: `D-xxxx`, `M<n>-<n>` / `F<n>` / `P-xx` / `N-x` / `O-xx`, card or round names, plan file or `§` pointers, acceptance criteria wording, PR/issue numbers, commit SHAs, dates of past changes.
- Change-history narration: `now`, `previously`, `used to`, `no longer`, `changed to`, `as of`, `fixed per review`, `this card`.
- Expired `TODO` / `FIXME`: stale, completed, meaningless, or no valid owner; a decision number alone does not make it valid.
- Commented-out dead code: no current purpose; version control keeps the history.
- Informationless separator headings, duplicate file descriptions, file headers that only list exports.

### P2 Compress

- Verbose JSDoc that only repeats prop names, types, or parameter descriptions without adding behavioral constraints; keep one invariant or Why statement, delete the rest.
- Comments that wrap a real code constraint in governance metadata: keep the constraint, drop the identifiers, history, and card names.
- README / internal docs repeating code, types, or facts already stated in another authoritative document; keep only one instance, change others to point to the authoritative source.
- Multiple repetitions of the same constraint within a single file; keep the one closest to the implementation and most complete.
- Long comments (more than about ten lines) that explain a small rule: keep the reason, move the walkthrough to a document or delete it.

### P3 To Confirm

- Outdated descriptions contradicting current code, filenames, call chains, or counts; state current facts first, then suggest updates or deletion.
- Comments with unclear purpose, paragraphs that appear deprecated but may carry historical constraints.
- Descriptions involving behavioral boundaries, compatibility, security, or user-visible copy.
- Any comment whose removal is uncertain after the necessity test.

## Must Retain

- Code-adjacent Why: design rationale, trade-offs, invariants, subtle edge cases, non-obvious coupling, ordering/timing/lifecycle/concurrency constraints, workarounds, and reasons a simpler implementation would be wrong. State the constraint itself, not a pointer to a governance document.
- Third-party library overrides, browser differences, inline styles, CSS `!important` basis, CSP/security boundaries.
- a11y, keyboard order, focus ring, contrast-related descriptions.
- Tool directives and machine markers: `@ts-expect-error`, `@ts-check`, `eslint-disable`, `prettier-ignore`, coverage/istanbul ignore, `@vitest-environment`, source map / pure markers, generated file headers, shebangs, license headers.
- Comments matched verbatim by tests or gates; first use `rg` to check original text in `e2e/`, `scripts/gates/`; if matched, retain.
- Still-valid `TODO` / `FIXME` with an actionable owner or issue; a decision number alone is not a reason.
- User-visible descriptions, i18n copy, and article bodies.
- Declaration documentation only when it carries contract or semantics that types cannot express (return semantics, preconditions, side effects); plain data shapes and prop restatements are not retained.

## Judgment Requirements

- Is it true? If the comment contradicts the current code, fix the wording or delete it; a wrong comment is worse than none.
- Process only real comments; do not treat strings, template literals, JSON fields, or Markdown example code as comments.
- Read the implementation and call relationships surrounding the comment context; if deleting it prevents readers from safely modifying the code, retain or P2 compress instead.
- When a constraint comes from `rules/`, `docs/DESIGN.md`, etc., state the constraint inline in one line; do not keep a bare contract pointer and do not modify contract documents.
- Do not delete outdated descriptions based on memory; write current code facts and evidence locations in the findings.
- Only delete or compress; do not rewrite technical terms or adjust unrelated copy style. Dropping governance metadata from a retained comment counts as compression.
- Do not invent rationale, history, or constraints to justify a comment.

## Scan focus

Use `rg` (macOS BSD `grep` lacks `-P`) on the included paths to locate governance metadata candidates:

```bash
rg -n -P '(D-\d{4}|\bM\d+-\d+[a-z]?\b|\bF\d+\b|\bP-\d+\b|\bN-\d+[a-z]?\b|\bO-\d+\b|round-[A-Z]|this card|本卡|plan\.md|§\d|acceptance|验收|PR #\d+|issue #\d+)' src scripts e2e packages theme-template apps
```

Pattern hits are candidates, not automatic deletions; apply the necessity test and check test/gate anchors first.

## Output Format

Maximum 30 items per round (max 20 per weekly patrol), grouped by subsystem:

```markdown
## Scan scope
- commit:
- Path:
- Exclude:

## Summary
- P1: N / P2: N / P3: N

## Findings
| file:line | Classification | Action | Comment Summary | Reason | Risks |
```

If nothing is found, state the scanned commit, path, and `0 findings`. Do not output patches, modify files, commit, push, or change automation.

## Convert to Cleanup Cards

- Planner splits approved P1 / P2 entries into cards by subsystem; each card covers no more than D-0149's 4 source files, adds net 300 lines, and touches only one subsystem.
- Builder processes only listed items in the card, does not expand scope casually; hand off P3 separately to Manager for deciding whether to send owner needs-you.
- Reviewer verifies diff involves only comments or internal docs, behavior unchanged, and code-adjacent Why, tool directives, and test anchors remain intact; no governance identifiers (`D-xxxx`, milestone/card IDs, plan `§`) remain in code comments.
- Gate-runner re-runs at least `pnpm lint`, `pnpm type-check`, `pnpm gates:all`; when build or runtime code is involved, add corresponding `pnpm build:ci` or targeted unit tests / e2e.
- If deleting CSS comments changes frozen counts like `verify-surface-tokens`, stop and report; do not change baselines in the same card.

## Execution Rhythm

- The initial full-repo baseline is executed by manual tasks, split into five slices: scripts and configs, components and styles, `src` logic, `e2e`/`packages`/`theme-template`/`apps`, and internal documentation.
- Weekly automation scans only qualified files committed within the last 7 days; if no changes, report current commit and `0 findings`.

## Before commit

- Before each commit, clean up modified files according to this standard: delete code restatements, debug leftovers, commented-out dead code, and governance/process metadata; retain code-adjacent Why, tool directives, test anchors, and user-visible descriptions.
