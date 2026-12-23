---
name: zcblog-dev-workflow
description: Daily development workflow for the zcblog-v2 Astro blog theme - which gates to run for each kind of change, cache clearing, commit conventions, and false-red triage. Use when building, testing, validating, formatting, committing, or debugging a red gate in zcblog-v2.
---

# zcblog-v2 Development Workflow: From Code Changes to Commit

This repo uses Astro 7 + native CSS + pnpm content site and theme source. All commands are executed from the repository root; package manager lock is pnpm (`only-allow pnpm` in `preinstall`, `packageManager: pnpm@12.10.1`). Hard rules are in `AGENTS.md` and `rules/`; this page converges on "what changed → what to run → how to judge reds".

## Start Site Locally

```bash
pnpm dev            # astro dev，http://localhost:4321
pnpm dev:clean      # Run `rm -rf node_modules/.vite` before starting
pnpm build          # Full build (normalize + fetch + astro build + HTML compression)
pnpm preview        # Preview dist/; e2e and visual comparisons use this.
```

`pnpm dev` does not run normalize or fetch: to view real articles locally, first `cp` content repo articles into `src/content/article/` according to `zcblog-content-ops`, then run `pnpm normalize:content` once.

## What Changed → Which Gates to Run

| What you changed | Mandatory | Description |
|---|---|---|
| `src/pages/**`、`src/layouts/**`、`src/components/**` | `pnpm build` → `pnpm test:e2e` | e2e has its own `astro preview` service `dist/`; not building means testing against old artifacts. |
| `src/utils/**`、`src/scripts/**`、`*.test.ts` | `pnpm test:unit` | vitest, actual test: 21 files (20 run + 1 skip) / 225 cases (221 passed + 4 skip), approx. 1s. |
| `packages/tokens/tokens.json`, `packages/tokens/tokens.css`, color-affecting `src/styles/**` | `pnpm gates:tokens` + `pnpm gates:surfaces` | 10 token contracts (actual test: 10/10 PASS) + P5 ratchet (colors only decrease, never increase). |
| Add/Delete `src/components/**` files | First `git add`, then `pnpm gates:all` | O1 of `verify-overlay` only scans `git ls-files`: untracked files are neither classified nor flagged as violations; they turn red only after commit (`unclassified=N`) (D-0144).|
| `site.manifest.json` | `node scripts/gates/verify-overlay.mjs --report` | T/O/X attribution criteria; modifying the list must leave a D-NNNN entry, otherwise O0 turns red. |
| `src/content.config.ts`, `scripts/normalize-frontmatter.mjs`, article frontmatter | `python3 scripts/gates/check-content-contract.py src/content/article` | Must run **before** normalize; schema is `.strict()` (D-0179).|
| `docs/DESIGN.md` | `pnpm gates:tokens` | Single source of truth for design contracts; G-S6 validates parsability, G-T3 compares §3.4 key sets. |
| Token values affecting appearance, layout, icons | `pnpm test:visual:pages` / `pnpm test:visual:states` | Baselines are generated per platform; images from macOS and Linux do not recognize each other. |
| Any changes ready for submission | `pnpm gates:all` + `pnpm lint` + `pnpm type-check` | `gates:all` chains 12 persistent gates (`scripts/gates/` has 21 scripts total, others run individually by type); `lint` = `prettier --check .` (read-only).|

## Cache Cleanup

All below are in `.gitignore`; deleting them does not lose source code:

- `node_modules/.vite` — Vite pre-bundling cache. Clear when style/component changes don't take effect in dev (`pnpm dev:clean` is `rm -rf node_modules/.vite && astro dev`).
- `.astro` — Astro's content layer and type cache. Must clear after touching `src/content.config.ts` or remark/rehype plugins, otherwise `astro sync` continues using the old schema.
- `dist/` — Build artifacts; e2e and visual comparisons read it. Re-run `pnpm build` if suspecting "testing an old page".
- `.cache/data-fetch-status.jsonl` — Reporting logs for fetch scripts; freshness reports read it; delete to re-test fetching.

## Commit Conventions

- Conventional commits: `type(scope): subject`; `type` takes `feat` / `fix` / `test` / `docs` / `refactor` / `chore`; `subject` uses English; clean up unnecessary comments before committing.
- `git add -u` + explicit `git add <new-file>`, **do not use `git add -A`**: although the `.scratch-*` / `dist-*` forensics directories at the repo root are gitignored, do not rely on them as a fallback.
- Do not submit if gates are red; **do not commit/push without user confirmation**.
- `src/content/article/` is never committed — it is the build cache for the content repo, see `zcblog-content-ops`.

## Common False Reds

- `net::ERR_CONNECTION_REFUSED` or compare to the old page: The local residual `astro preview` is occupying port 4321. `playwright.config.ts` has set `reuseExistingServer: false`, but it is still recommended to `pkill -f "astro preview"` first.
- Visual diff dimensions are identical, with differences only in dynamic areas (nav icons, chips, footer): First determine if this is intentional; do not directly `--update-snapshots`. The lesson from D-0173 is that the old baseline solidified missing icons as 'correct'.
- Platform mismatch: Using macOS images for Linux CI will inevitably fail; Linux baselines are generated only in `mcr.microsoft.com/playwright:v1.66.0-noble`.
- `gates:all` reports `unclassified=1`: New files lack `git add` (see table above).
- Content gate 'suddenly all green': First confirm it ran before normalize — after normalize deletes the v1 boolean key, A2b cannot see those violations.
- `pnpm lint` red but file unchanged: It scans the entire repo for `.` (`.prettierignore` ignores `*.md` / `*.mdx`, so markdown won't be scanned; others follow prettier standards), use `pnpm exec prettier --check <path>` to locate.
- `pnpm format` with `-w` writes to disk — never use it as a read-only check.
- `pnpm type-check` currently has no known exceptions (`tsc --noEmit` exits cleanly); do not copy the habit of other Astro repos to 'filter out N TS9013s'.

## Must Read

- `AGENTS.md` — 12 mandatory rules, required reading list, and verification commands.
- `rules/ci-gates.md` — Criteria and failure meanings for each gate.
- `rules/pitfalls.md` — Complete pitfall records (this page retains only high-frequency items).
- `.agents/skills/zcblog-new-feature/SKILL.md` — Ordered workflow for adding features.
