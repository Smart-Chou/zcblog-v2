# Gate Quick-Check (Single Reference)

> The whole team only uses this single reference to check "What changed → What must run". Criteria and failure meanings are based on `rules/ci-gates.md` and `rules/project-rules.md` §7; this page is only for selecting gates during dispatch / acceptance.

| What changed | At least run |
|---|---|
| Source code / page / component | `pnpm build`; for page components, add targeted `pnpm exec playwright test e2e/<spec>.spec.ts` |
| TS / utility functions | `pnpm test:unit` |
| token / styles | `pnpm gates:tokens`、`pnpm gates:surfaces` |
| Articles / frontmatter | `python3 scripts/gates/check-content-contract.py src/content/article` (must be **before `normalize:content`**, D-0179) |
| Before commit | `pnpm gates:all` + `pnpm lint` + `pnpm type-check` |
| Visual | `pnpm test:visual:pages` / `pnpm test:visual:states` (baseline only re-runs on Linux) |
| Before deploy (extra) | `node scripts/verify-build.mjs`、`python3 scripts/gates/perf-budget.py dist` |

## Hard constraints

- For new theme files, run `git add` before `gates:all`, otherwise `verify-overlay`'s O1 will not see untracked files (D-0144).
- No `|| true`, no step comments, no skipping, no modifying tests to make them pass; do not write PASS without exit 0; preserve summary rows (e.g., `RESULT PASS classified=…`) verbatim.
- For e2e / visual tests requiring `dist/`, first confirm `pnpm build` is running on the current tree, not old artifacts.
- `pnpm gates:all` contains only 12 permanent gates; `verify-component-docs`, `verify-i18n`, `verify-og`, `verify-deploy-artifacts`, `verify-theme-readiness`, the three content gates, and `perf-budget` must be run individually based on change type. See `rules/ci-gates.md` for details.
- The "acceptance command" in the card spec must be copied verbatim (executable) after being trimmed according to this table; gate-runner only runs these commands plus the minimal commands required to reproduce failures.
