# Comment and explanation cleanup guidelines

> Applies to the `注释清理` bot (runtime identifier), Planner card splits, Builder execution, and Reviewer review. Patrol is read-only; actual modifications go through the Builder card.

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
- Expired `TODO` / `FIXME`: no associated issue, decision number, or valid owner, or referenced tasks are completed.
- Commented-out dead code: no decision number, no adjacent temporary flag explanation, and not required by the current call chain.
- Informationless separator headings, duplicate file descriptions.

### P2 Compress

- Verbose JSDoc that only repeats prop names, types, or parameter descriptions without adding behavioral constraints; keep one invariant or Why statement, delete the rest.
- README / internal docs repeating code, types, or facts already stated in another authoritative document; keep only one instance, change others to point to the authoritative source.
- Multiple repetitions of the same constraint within a single file; keep the one closest to the implementation and most complete.

### P3 To Confirm

- Outdated descriptions contradicting current code, filenames, call chains, or counts; state current facts first, then suggest updates or deletion.
- Comments with unclear purpose, paragraphs that appear deprecated but may carry historical constraints.
- Descriptions involving behavioral boundaries, compatibility, security, or user-visible copy.

## Must Retain

- Comments explaining design rationale, trade-offs, invariants, known pitfalls, or historical decisions (e.g., `D-xxxx`).
- Third-party library overrides, browser differences, inline styles, CSS `!important` basis, CSP/security boundaries.
- a11y, keyboard order, focus ring, contrast-related descriptions.
- Tool directives and machine markers: `@ts-expect-error`, `@ts-check`, `eslint-disable`, `prettier-ignore`, coverage/istanbul ignore, `@vitest-environment`, source map / pure markers, generated file headers, shebangs, license headers.
- Comments matched verbatim by tests or gates; first use `rg` to check original text in `e2e/`, `scripts/gates/`; if matched, retain.
- Still-valid `TODO` / `FIXME` (with issues, decision numbers, or clear owners).
- User-visible descriptions, i18n copy, and article bodies.

## Judgment Requirements

- Process only real comments; do not treat strings, template literals, JSON fields, or Markdown example code as comments.
- Read the implementation and call relationships surrounding the comment context; if deleting it prevents readers from safely modifying the code, retain or P2 compress instead.
- When source comments duplicate `rules/`, `docs/DESIGN.md`, etc., contracts, keep the shortest pointer on the source side and do not modify contract documents.
- Do not delete outdated descriptions based on memory; write current code facts and evidence locations in the findings.
- Only delete or compress; do not rewrite technical terms or adjust unrelated copy style.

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
- Reviewer verifies diff involves only comments or internal docs, behavior unchanged, and Why, decision numbers, tool directives, contract references, and test anchors remain intact.
- Gate-runner re-runs at least `pnpm lint`, `pnpm type-check`, `pnpm gates:all`; when build or runtime code is involved, add corresponding `pnpm build:ci` or targeted unit tests / e2e.
- If deleting CSS comments changes frozen counts like `verify-surface-tokens`, stop and report; do not change baselines in the same card.

## Execution Rhythm

- The initial full-repo baseline is executed by manual tasks, split into five slices: scripts and configs, components and styles, `src` logic, `e2e`/`packages`/`theme-template`/`apps`, and internal documentation.
- Weekly automation scans only qualified files committed within the last 7 days; if no changes, report current commit and `0 findings`.

## Before commit

- Before each commit, clean up modified files according to this standard: delete code restatements, debug leftovers, and commented-out dead code; retain Why, contract references, tool directives, test anchors, and user-visible descriptions.
