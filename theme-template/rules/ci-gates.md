# CI Gates (ci-gates)

> This doc covers: under `scripts/gates/`, **20 gate scripts + 1 inventory tool** — each's criteria, what red means, how to fix, where each runs in CI, and which block merge and deploy.
> **Must-read when**: a gate turns red, adding a new gate, deciding "can this run only locally", or explaining "why CI is green but production is still broken".
> Division with `rules/project-rules.md` §7 (pre-commit minimal set): that doc says "when to run which", this says "what each actually checks". Per-gate criteria implementation follows the script source — this doc states **conclusions from reading the source**.
> **A gate conclusion depends only on the exit code and the final summary line** (`RESULT PASS …` / `N/N PASS`), not whether logs contain FAIL. Using `| tail` swallows the exit code; run `node …; echo exit=$?`.

---

## 1. List

| # | Script | Layer | Item count |
|---|---|---|---|
| 1 | `check-tokens.mjs` | Source | 10 |
| 2 | `verify-atoms.mjs` | Source | 18 (P1–P10 + A1–A8) |
| 3 | `verify-atom-docs.mjs` | Source (`--dist` adds D8) | 8 |
| 4 | `verify-component-docs.mjs` | Source (`--dist` adds D8) | 10 |
| 5 | `verify-component-inventory.mjs` | Source + git | 8 (I1–I8) |
| 6 | `verify-doc-drift.mjs` | Source | 4 (D1–D4) |
| 7 | `verify-surface-tokens.mjs` | Source | 9 (P1–P3 + C1–C3 + X1–X3) |
| 8 | `verify-entities.mjs` | Source | 14 (E1–E11) |
| 9 | `verify-i18n.mjs` | Source (`VERIFY_I18N_DIST=1` adds I9/I10) | 8+2 |
| 10 | `verify-icon-sprite.mjs` | Generated artifacts | 9 (S1–S8) |
| 11 | `verify-package-boundary.mjs` | Source + packages | 5 (W0 + B1–B4) |
| 12 | `verify-overlay.mjs` | git + manifest | 8 (O0–O7) |
| 13 | `verify-og.mjs` | dist + behavior probe | 7 (O1–O7) |
| 14 | `verify-deploy-artifacts.mjs` | dist | 8 groups (A0–A7) |
| 15 | `verify-theme-readiness.mjs` | Assembly + real install | 5 (P1/P2/P3/P7/P10) |
| 16 | `check-content-contract.py` | Content (A2b) | 25 allowed keys |
| 17 | `check-legacy-keys.py` | Content (A2) | 14 legacy keys |
| 18 | `check-relative-assets.py` | Content (A3) | 1 criterion type |
| 19 | `perf-budget.py` | dist | 3 page types |
| 20 | `verify-waline-entry.mjs` | Source | 3 criteria |
| — | `content_inventory.py` | **Tool, not a gate** | — |

`content_inventory.py` is a content inventory tool (`python3 scripts/gates/content_inventory.py <content-dir> [--json out.json]`); its exit code does not express a contract. A2/A3 reuse it via `import parse_frontmatter`.

## 2. `pnpm gates:all` contains exactly 12

`verify-atoms` → `verify-atom-docs` → `verify-component-inventory` → `verify-doc-drift` → `check-tokens` → `verify-surface-tokens` → `verify-entities` → `verify-package-boundary` → `icons:check` → `verify-icon-sprite` → `verify-overlay` → `verify-waline-entry`. All are serial `&&`; any red stops the chain.

Order matches `gates:all` in `package.json`: icon gates come before the manifest layer, and `verify-waline-entry` is appended after `verify-overlay`.

**Not in these 12**: `verify-component-docs`, `verify-i18n`, `verify-og`, `verify-deploy-artifacts`, `verify-theme-readiness`, the three content gates, and `perf-budget`. A green `gates:all` only covers those 12; the content and dist layers must be run separately.

## 3. Per-gate criteria

### 3.1 `check-tokens.mjs` — token contract (10 checks)

| Item | What is checked | Red = | Fix |
|---|---|---|---|
| G-T1 | `build-tokens.mjs --check` regeneration is byte-identical to `tokens.css` | Manually edited generated artifacts, or changed JSON without rebuilding | Run `node packages/tokens/scripts/build-tokens.mjs`; do not manually edit `tokens.css` |
| G-T2 | `semantic.light` / `dark` key sets are equal | Semantic color added to only one side | Add to both sides; dark values must have measured contrast |
| G-T3 | `DESIGN §3.4` `--color-*` rows = `tokens.json` semantic key set | Two sources of truth, doc and JSON | Change doc or JSON, single-source both |
| G-T4 | `src/components`, `src/pages`, `src/styles/*.css` contain 0 occurrences of `--palette-` | Bypassing semantic layer and using raw colors | Replace with `--color-*`; palette only in `tokens.css` |
| G-S1 | palette values are all 6-digit hex | alpha / shorthand / named colors used | alpha allowed only in the three semantic overlay literals |
| G-S2 | primitive key names all start with `--` | key written without prefix | key name = CSS variable name |
| G-S3 | semantic values reference only palette entries that exist | non-existent palette step / another `--color-*` referenced | semantic values may only reference palette or color-mix |
| G-S4 | responsive keys allow only `base` / `max-<bp>`, and only `--layout-header-height` | new responsive token | use `--bp-*` media queries for breakpoints, not responsive tokens |
| G-S5 | occurrence count of each `--x:` in artifacts exactly equals JSON expectation | duplicate / missing declaration | check JSON for the same key in two places |
| G-S6 | `designDoc` pointer resolves (`docs/DESIGN.md` is the sole source of truth) | `docs/DESIGN.md` missing or unresolvable | restore `docs/DESIGN.md` or fix `tokens.json.designDoc` |

**Red meaning**: token is the sole source of truth for color and size; this red gate means code and contract have diverged, not a formatting issue.

This gate only checks `--palette-` leakage, artifact consistency, and doc pointers; literal hex / rgb() / named colors / sizes / unitless `line-height` are checked by `verify-surface-tokens.mjs` in §3.5; the two failure types are not mixed.

### 3.2 `verify-atoms.mjs` — DESIGN §5.6 self-check (18 items)

Doc side P1–P10: all 12 subsections present / five fields 12 times each / no literal colors in this section / no palette / all token names come from `tokens.json` / sizes only `1px`·`2px` / state words within the §5.4 eight-word closed set / no Tailwind / no utility class names / whitelist self-consistent.

Component side A1–A8: all 12 component files present / 0 literal colors / 0 Tailwind / all tokens exist / **0 JS (`<script>`, `client:*` each 0)** / **interactive components share one focus ring (`outline: 2px solid var(--color-ring-focus)`)** / size-literal whitelist / no hard-coded natural language.

**Fix**: fix component source for render-side issues; fix `DESIGN §5.6` or that component whitelist for P-series issues — both must change together. Do not expand the whitelist to make P10 green — the whitelist is the contract.
**Known coverage boundary**: `SPECS` enumerates only the 12 core atoms; `§5.6.13–15` (PageHero/SectionHead/DataState) are outside this scan.

### 3.3 Doc triad

- `verify-atom-docs.mjs` (8 items): all 15 data files present / seven fields non-empty / all 15 pages present and use `<AtomDoc>`+`<DemoFrame>` / tokens resolvable / 0 literal colors in doc layer / 0 Tailwind / px only `0·1px·2px` / (`--dist`) 7 sections have no empty tables. **Red = docs and components delivered in different batches**.
- `verify-component-docs.mjs` (10 items, D0–D9): each of the 22 legacy UI has a seven-section doc, plus registry resolvable (D0), example area framed (D8), and reconciliation with `docs/component-inventory.json` (D9). **D5 special rule**: literal values and sizes in data JSON must be found verbatim in component source — legacy components already have hard-coded values; docs may only reference them, not invent.
- `verify-doc-drift.mjs` (4 items, D1–D4): changing props/states/contrast in `DESIGN §5.6` without syncing `_docs/data/*.json` is red; only machine-checkable parts are validated (contrast numbers, token names), copy semantics rely on review. Known gaps are frozen in `FROZEN_TOKEN_GAPS`; **a new gap is red**.

### 3.4 `verify-component-inventory.mjs` — P9 denominator (I1–I8)

I1 registry ↔ 15 data files one-to-one; I2 atom records match `data.source`; I3 all 26 `src/components/UI/*.astro` files are in the manifest (25 `ui` + 1 `layout` shell `PostCardShell`); I4 every `src/components/Pages/*.astro` file must be registered (`status=debt`, no doc); I5 slug globally unique, same name as an atom must use the `ui-` prefix; I6 **three-way consistency** (`FROZEN_COUNTS` = manifest self-report = source measurement); I7 `usage_count` is a snapshot; 0 references and not `dead` is red (stale only warns); I8 every record must have `design_layer` / `design_layer_basis` (DESIGN §4.2 four questions); new `UI/*.astro` / `Pages/*.astro` not in `DESIGN_LAYERS` is red.

**Fix**: when adding a component, update the manifest and `FROZEN_COUNTS` in the same batch; to retire a dead component, explicitly mark `status: dead`, do not delete the record; `usage` drift → run `--update` to rewrite; for a new file, first add its layer and criteria in `DESIGN_LAYERS`.

### 3.5 `verify-surface-tokens.mjs` — P5 ratchet (five scopes)

- **Five scopes**: `pages` (`src/pages/**`), `components` (`src/components/**`, excluding atom/molecule), `config` (`src/config/**`), `remark-plugin` (`src/remark-plugin/**`), `theme-template` (`theme-template/src/**`). Each scope's `literals` has eight keys: `px` / `rem` / `em` / `vh` / `vw` / `line-height` / `colors` / `named-colors`; no hit writes `[]`, counts derive from array length.
- **Criteria**: all entries are written under `docs/surface-token-baseline.json`'s `scopes.<scope>.literals`, **decrease only, never increase**; `--update` compares per scope and per key and rejects any key that grows. `frozen_total=84` is the historical v1 component color ceiling (`FROZEN_COMPONENT_TOTAL`, not part of the length sum). Tailwind / `@apply` / `@theme` are always 0 in pages and components.
- **Exclusion rules**: `@media` lines and full-line comments (starting with `//` / `/*` / `*` / `<!--`) are skipped as whole lines, but **only for length keys** — `colors` / `named-colors` are collected before the `isCommentLine` return, so hex / `rgb()` / named colors inside comment lines are still counted. Positions inside `var()` / `calc()` are excluded by bracket balancing (not by skipping the whole line); `src/components/Icons/{index,sprite,icon-markup}.ts` excludes length only, colors are still scanned. The px whitelist uses absolute values `0/1/2` (`-1px` / `-2px` pass, `-4px` counts); rem/em/vh/vw only allow zero.
- **`line-height` has two buckets**: `line-height: 14px` goes into the `px` bucket; unitless `line-height: 1.4` goes into the `line-height` bucket. The latter's `= 1` is not counted, `= 0` is counted, `var(...)` is not counted.
- **Scope registry**: color literals in the `config` / `remark-plugin` / `theme-template` scopes are recognized only inside `style:` / `style=` quoted declarations; object fields in `src/config/feature.ts` and SVG `fill` / `stroke` in `src/remark-plugin/remark-code-blocks.ts` are outside the scan surface. Length regexes are text matches; non-CSS-context hits and block-comment continuation lines are already included in the baseline.
- **Freeze process**: a one-off `--update` freezes the existing inventory, then "decrease only" applies; no diff-only new-violation reporting. Violations directly named in a review finding must be fixed on the spot, not added to the baseline. `src/styles/**` is excluded per existing rules. Manually confirm every item is intentional before freezing.

### 3.6 `verify-entities.mjs` — presentation-layer entity contract (E1–E11)

Data file exists and exports an array + `meta` / schema passes / optional fields present-only / `ENTITY_CONTRACT_VERSION` equals the expected value / ids unique / zh+en routes both present / navigation entry present / empty array builds / 180-day freshness WARN (**does not fail**) / negative self-check (data-driven + value-level bad samples) / referential integrity / **real-data `dropped = 0` hard assertion**.

Design trade-off: **lenient at runtime, strict in CI**, sharing one validator — do not swallow exceptions in pages to make the gate green, and do not loosen the validator to make pages run. `--json` prints `SUMMARY {...}` on the last line for CI archival.

### 3.7 `verify-i18n.mjs` — registry / fallback chain / routing (I1–I10)

I1 registry ↔ dictionaries bidirectional consistency / I2 `astro.config.mjs` i18n section matches registry / I3 dictionary shape (keys ⊆ zh baseline, leaves are strings, empty strings only when zh is also empty) / **I4 route critical keys 100% literal translations** / I5 any key resolves to a value in any language / I6 coverage ≥45% ratchet / I7 the five `[locale]` template routes exist and do not collide with static language directories / I8 `I18N_LOCALES` switch semantics / I9·I10 (`VERIFY_I18N_DIST=1`) each language's routes exist in dist and artifacts contain no raw keys.
**Why real code runs**: it copies `src/utils/i18n.ts` to a temporary module and imports it for real; pure regex scanning would falsely pass when "logic changed but text is the same".
**Current state**: 10 dictionaries live under `src/data/i18n/` (default build locale is `en`); the registry and gate accept additional dictionaries without code changes, and I4 route keys must be literal translations.

### 3.8 `verify-icon-sprite.mjs` — sprite and manifest drift (S1–S8)

`sprite` file exists and is `<svg>`+`<g id>` / `SPRITE_VERSION` = first 8 chars of sprite sha256 / every icon in the manifest has a same-named `<g>` in sprite / every `<g>` in sprite is found in the manifest / id unique and contains no `:` / `ICON_INLINE_ONLY` not in sprite / `_headers` has `/icons.svg` immutable / **S8 icons referenced in source code are all in the manifest**.
**Red = forgot to run `node scripts/generate-icons.js`**, with symptoms of missing images online or stale cache while the build still succeeds. S8 covers three-way reference consistency across "manifest ↔ sprite ↔ source".

### 3.8b `icons:check` — whether artifacts keep up with `@iconify-json`

`node scripts/generate-icons.js --check`: **re-renders** from the current iconify data in `node_modules`; the three artifacts (`public/icons.svg` / `Icons/index.ts` / `Icons/sprite.ts`) must be byte-identical to those on disk. Any mismatch = stale artifacts.

**Why S1–S8 are not enough**: S1–S8 check **internal** consistency across "manifest ↔ sprite ↔ source"; all three can expire together and still be internally consistent. `icons:check` introduces consistency with the **external data source** (the actual version of `@iconify-json/*`).

**Why this hole is particularly subtle**: The visual job of `ci.yml` runs `scripts/visual/build-pages-baseline.mjs`, spawns `astro build` directly, and **bypasses `pnpm build`'s `fetch:all`**. Thus, if iconify is upgraded without re-running the generator, CI compares old icons against an old baseline → green; but deployment re-runs `fetch:all` to produce new ones → new graphics online. **Gate and production silently diverge**.

**Red = run `pnpm run icons` and commit those three files**.

### 3.9 `verify-package-boundary.mjs` — package boundaries (W0 + B1–B4)

W0 workspace declaration + three-package manifest/version lockstep + release-status compliance; B1 zero `~/` aliases inside packages; B2 zero site identity strings inside packages (only exemption: the package's own npm name); B3 dependencies ⊆ whitelist and intra-site references must be `workspace:*`; B4 site-private data does not enter packages.
**Red = the theme has secretly started depending on the site**, which is the criterion for "can this be handed to a second customer".

### 3.9b `verify-waline-entry.mjs` — @waline/client entry points disabled (3 criteria)

- **Scan surface**: `src/**`, `e2e/**`, `scripts/**` (excluding this script itself), `packages/**`, `theme-template/**`, `apps/**`, and root `astro.config.mjs`; extensions `.astro` / `.ts` / `.tsx` / `.js` / `.mjs` / `.cjs` / `.html`; skips `node_modules` / `dist` / cache directories.
- **Entry whitelist**: module specifiers (strip `?query` / `#hash` first) allow only `@waline/client`, `@waline/client/pageview`, `@waline/client/waline.css`, `@waline/client/waline-meta.css`, `@waline/client/style`, `@waline/client/meta`; every other `@waline/client/...` subpath fails.
- **Disabled identifiers**: `UserList`, `RecentComments`, `userList`, `recentComments` fail anywhere in scanned files, covering property access and subscript access.
- **CDN scripts**: `<script ... src="...waline...js">` in `.astro` / `.html` files fails.
- **Negative test**: `--root <dir>` runs against a temporary copy; exit codes `0` / `1`, summary line `RESULT PASS  files=N violations=0`.

### 3.10 `verify-overlay.mjs` — T/O/X contract (O0–O7)

O0 manifest self-consistency (`manifestVersion`/`theme`/`classes`/`anchors` present, `theme.version` in lockstep with root `package.json`, each `changeLog` entry is a neutral change ID + valid date + non-empty description); **O1 `git ls-files` every file matches exactly one class, `unclassified=0`**; O2 no file matches two classes; O3 every T/O rule matches at least 1 tracked file (a dead rule is red, `reserved` may match 0); O4 anchors exist and their classification matches the declaration; O5 `theme-sync --list` uses the same criteria as the gate; O6 seven synthetic probes land in the right classes; O7 `apps/<site>/` overlay fields are complete.
**Most common red**: a new top-level file or directory without a rule in `site.manifest.json` (only scanned after `git add`). **Fix**: add a rule for the new directory in the manifest, then run `--report` to inspect the classification distribution. **T vs X has hard criteria**: T (theme) is overwritten by `theme-sync --apply` and distributed with the theme package, so only "theme code and theme toolchain" belongs there; X (exclude) covers "build artifacts, caches, review archives, and agent context". A wrong T causes downstream sites to be overwritten during theme-sync. `AGENTS.md` and `rules/**` are human-readable governance docs → T; agent context directories → X.

### 3.11 dist-layer three gates

- `verify-og.mjs [dist]`: an article's share card is either its own cover (absolute URL pointing at the original asset Astro emits under `/_astro/`, 1920×1080 webp) or, for cover-less articles, the generated `/og/<slug>.png` (real 1200×630 PNG read from IHDR). O1 every article page has an absolute `og:image` that resolves to a file in `dist`; O2 `og:image:width|height|type` equal the real file's dimensions and MIME (checked with sharp); O3 cover-less pages point to their own `/og` card; O4 `dist/og` PNG set equals the cover-less page set (no missing, no orphan); O5 in-package `~/` = 0; O6 font-contract probe (local font can render; wrong file must throw, not silently degrade); O7 unknown slug → 404. O6/O7 copy in-package TS to `.astro/og-probe` then import (relative `.js` specifiers rewritten to `.ts`); an empty directory reports "probe module load failed" — that is a probe failure, not a broken image.
- `verify-deploy-artifacts.mjs <dist> [--target gh-pages|cloudflare|vercel] [--expect-site URL]`: canonical domain injection, `/tag/:tag → /tags/:tag/` capabilities per target, two platform redirect configs and build-time stubs mirror each other (single hop, no chaining), cache headers, **root-only deployment (artifacts must not contain `<base href>`)**. Summary `stubs=N/N`. It is a blocking item in the `demo` job.
- `perf-budget.py <dist>`: per article/list/page, count raw HTML and gzip JS/CSS and compare with `BUDGET`; `TARGET` only reports, does not block; `--scale`/`PERF_BUDGET_SCALE` exist only for negative verification. Exit codes `0` all within budget / `1` over budget / `2` usage or missing dist. **Budget is a ratchet, decrease only**.

### 3.12 Content three gates (see `rules/content-contract.md` for details)

- `check-content-contract.py` (**A2b unknown keys**): allowed keys = the 18 schema keys in `content.config.ts` ∪ 7 consumed by `normalize-frontmatter.mjs` = 25; both lists are parsed from source files, not hand-copied. Exit codes `0` all recognized / `1` unknown keys present (the PR's `build` job must abort; must be fixed before merge) / `2` gate self-failure (including an **empty content directory**); public `deploy.yml` does not repeat this check. **Must run before normalize**, otherwise v1 legacy keys are already removed and invisible.
- `check-legacy-keys.py` (A2 known legacy keys): hand-copied `LEGACY` list (`mermaid mathjax katex plantuml chart markmap tabs fancybox reveal paid type palette rendering references`); only checks real articles with `pubDate`. Exit codes `0`/`1`. It is the predecessor of A2b and **inherently blind to unseen new fields** — do not treat it as a contract gate.
- `check-relative-assets.py` (A3 relative images): all three forms (Markdown `![]()`, HTML `<img src>`, frontmatter `image.url`) are checked; hits are non-`http(s)://`, non-`/`, non-`#`/`data:`; `--verify <code-repo>` checks whether the file resolves; `--expect <n>` locks the count. Exit codes `0`/`1`.

### 3.13 `verify-theme-readiness.mjs` — theme exit five items (heavy)

`--all` or specify `P1 P7`; P1 installable (assembly + real `pnpm install --frozen-lockfile` + `astro build`), P2 configurable (change overlay title/domain, theme 0 file changes), P3 upgradable (dry-run count + real apply + rollback), P7 quality (clean clone 0-article build + four gates), P10 customer-zero (each T file in assembly artifacts is byte-identical to the release tag blob). Exit codes `0`/`1`/`2` (bad arguments), summary line `RESULT PASS  p1=PASS …`.
**Run only before release/milestone**: it needs network to install dependencies, `git`, and drill refs (`docs/upgrade.md §6`), so it is not suitable for every commit.

## 4. Gate positions in CI

`.github/workflows/ci.yml` has three jobs:

| job | Gates in steps |
|---|---|
| `check` | `pnpm lint` → `pnpm type-check` → `pnpm test:unit` → `pnpm gates:all` |
| `build` | `check-content-contract.py src/content/article` → `pnpm build:ci` → `node scripts/verify-build.mjs` → `node scripts/gates/verify-atom-docs.mjs --dist` → `python3 scripts/gates/perf-budget.py dist` |
| `demo` | `node scripts/create-site.mjs --overlay apps/demo --out … --build` → `node scripts/gates/verify-deploy-artifacts.mjs … --target cloudflare --expect-site …` |

The content contract check is first in the `build` job (before normalize); the `demo` job validates Cloudflare Pages deploy artifacts.

Other public workflows:

- `deploy.yml`: push to `main` or manual trigger → `pnpm build` → GitHub Pages; optional IndexNow submission failures do not affect deployment.
- `release.yml`: tag `v*` pushes are treated as real releases; `workflow_dispatch` defaults to `dry_run=true`, a real release requires `dry_run=false` and `confirm_publish=PUBLISH`; preflight includes `pnpm gates:all`.
- `friend-link.yml`: issue automation — `opened` validates and comments back; `approved` updates `src/data/friends.json` then opens a PR for manual merge.

**Gates not attached to any workflow**: `verify-i18n`, `verify-og`, `verify-component-docs`, `verify-theme-readiness` (not wired into any workflow; run `node scripts/gates/<name>.mjs` locally; `verify-theme-readiness` also has `pnpm gates:readiness`), plus content-layer `check-legacy-keys.py` and `check-relative-assets.py` (run `python3 scripts/gates/check-legacy-keys.py <content-dir>` and `python3 scripts/gates/check-relative-assets.py <content-dir>` locally). They are currently "local/milestone manual gates"; do not claim they block CI.

## 5. Which gates are blocking

- **Block merge** (red on PR): every step of all three `ci.yml` jobs `check` / `build` / `demo`.
- **Block deploy**: any red in `deploy.yml`'s `build-and-deploy` aborts; no comments, no `|| true`; optional IndexNow step failures do not affect deployment.
- **Report only, non-blocking**: `report-data-freshness.mjs` (data freshness), 180-day WARN in entity E7, stale snapshot warnings in inventory, `TARGET` column of `perf-budget`.
- **Milestone gates**: the five `verify-theme-readiness` items.

### 5.1 Before adding a gate, confirm "it actually runs"

`pnpm gates:all` is an `&&` chain — **one long-term FAIL silently swallows everything after it**.

Also, `ci.yml` is a **hand-written step list**, independent of `package.json` scripts — the same script may run locally but not be written into CI.

So when adding a gate:

1. Do not blindly append it to the end of `gates:all`; first confirm the chain has no known failure point. If one exists, fix the root cause; only move it to the last step temporarily if it cannot be fixed.
2. After adding locally, confirm the **criterion line for this check appears in the output**; do not rely only on the exit code (exit 0 may be caused by short-circuiting and never running).
3. Add a separate step on the CI side; `ci.yml` will not change automatically with `package.json`.
4. For known long-term red checks, use `continue-on-error: true` to make them **visible but non-blocking**; do not rely on short-circuiting. Remove the marker immediately after fixing the root cause.

### 5.2 Required checks for branch protection must not come from a workflow with `paths` filters

If a workflow is set as a required check, its `pull_request` trigger must not have a `paths` filter: any PR that does not match the glob receives no corresponding check-run and gets stuck at `BLOCKED`. The criterion is "if a workflow provides a required check, its `paths` must cover all possible change surfaces", which is the same as not using `paths`. The `pull_request` trigger in `ci.yml` has no `paths` filter.

## 6. Five things to do first when red

1. **Check the exit code, not the end of the log**: pipes swallow status; a `RESULT FAIL` immediately followed by `exit=0` is fake.
2. **Confirm you are running the same command**: CI runs `node scripts/gates/<script-name>.mjs`; do not add wrappers locally, and do not assume `pnpm gates:all` covers the content layer.
3. **Distinguish "the gate caught the right thing" from "the gate itself is broken"**: A2b exit code `2`, `verify-og` probe load failures, and `verify-overlay` `unclassified` all belong to "fix the gate/manifest first, then the business".
4. **Do not relax criteria to make a gate green**: `FROZEN_COUNTS`, `FROZEN_COMPONENT_TOTAL`, `scopes.pages.literals.px`, and `FROZEN_TOKEN_GAPS` are all ratchets; changing them equals changing the contract and must go through review.
5. **When `webServer` fails to start, check the Node version first**: e2e / visual cases report `Error: Process from config.webServer was not able to start. Exit code: 1`, and the real cause is in lines prefixed with `[WebServer]`, usually a Node version below Astro's requirement (`>=22.23.4`). Check `node -v` against CI's `node-version` first.
