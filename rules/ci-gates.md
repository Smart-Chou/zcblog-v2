# CI Gates (ci-gates)

> This doc covers: under `scripts/gates/`, **20 gate scripts + 1 inventory tool** — each's criteria, what red means, how to fix, which CI step they run in, and which block deploy.
> **Must-read when**: gate turns red, adding a new gate, deciding "can this run only locally", or explaining "why CI green but prod broken".
> Division with `rules/project-rules.md` §7 (pre-commit minimal set): they say "when to run which", this says "what each actually checks". Per-gate criteria implementation per script source — this doc states **conclusions from reading source**.
> **Gate conclusion looks only at exit code and final summary line** (`RESULT PASS ...` / `result: N/N PASS`), not whether logs contain FAIL. Using `| tail` swallows exit code, please `node …; echo exit=$?`.

---

## 1. List (2026-12-17 measured)

| # | Scripts | Layer | Item count | Current |
|---|---|---|---|---|
| 1 | `check-tokens.mjs` | Source | 10 | **10/10 PASS** |
| 2 | `verify-atoms.mjs` | Source | 18(P1-P10 + A1-A8) | **18/18 PASS** |
| 3 | `verify-atom-docs.mjs` | Source (`--dist` plus D8) | 8 | **8/8 PASS** |
| 4 | `verify-component-docs.mjs` | Source (`--dist` plus D8) | 10 | **10/10 PASS** (37 docs = 22 UI + 15 atom) |
| 5 | `verify-component-inventory.mjs` | Source + git | 8(I1-I8) | PASS `page-organism=10 total=51` |
| 6 | `verify-doc-drift.mjs` | Source | 4(D1-D4) | PASS `mismatch=0` |
| 7 | `verify-surface-tokens.mjs` | Source | 9(P1-P3 + C1-C3 + X1-X3) | PASS `components_colors=34/84` |
| 8 | `verify-entities.mjs` | Source | 14(E1-E11) | **14/14 PASS** |
| 9 | `verify-i18n.mjs` | Source (`VERIFY_I18N_DIST=1` plus I9/I10) | 8+2 | **8/8 PASS** (10 locales / 300 keys) |
| 10 | `verify-icon-sprite.mjs` | Generated artifacts | 9(S1-S8) | **9/9 PASS** (58 referenced) |
| 11 | `verify-package-boundary.mjs` | Source + package | 5 (W0 + B1-B4) | PASS `packages=3 violations=0` |
| 12 | `verify-overlay.mjs` | git + checklist | 8 (O0-O7) | **PASS** `unclassified=0` |
| 13 | `verify-og.mjs` | dist + behavior probe | 7 (O1-O7) | **7/7 PASS** (cover / fallback contract) |
| 14 | `verify-deploy-artifacts.mjs` | dist | 8 groups (A0–A7) | PASS `stubs=276/276` |
| 15 | `verify-theme-readiness.mjs` | Assembly + real install | 5(P1/P2/P3/P7/P10) | Not run locally (requires `pnpm`/`git`, per-item wall-clock ≤30:00) |
| 16 | `check-content-contract.py` | Content (A2b) | 25 allowed keys | PASS (87 pages 0 unknown keys) |
| 17 | `check-legacy-keys.py` | Content (A2) | 14 legacy keys | PASS (87 pages 0 legacy keys) |
| 18 | `check-relative-assets.py` | Content (A3) | 1 criterion type | PASS (22/22 resolvable) |
| 19 | `perf-budget.py` | dist | 3 page types | PASS (766 pages 0 over budget) |
| 20 | `verify-waline-entry.mjs` | Source | 3 types (entry / identifier / CDN) | **PASS** `files=513 violations=0` |
| — | `content_inventory.py` | **Tool, not a gate** | — | Frontmatter parser for A2/A3 reuse |

`content_inventory.py` is a content inventory tool for G1 (`python3 scripts/gates/content_inventory.py <content-dir> [--json out.json]`); its exit code does not express a contract. A2/A3 reuses it via `import parse_frontmatter`. Do not treat it as the sixth content gate.

## 2. `pnpm gates:all` contains exactly 12

`verify-atoms` → `verify-atom-docs` → `verify-component-inventory` → `verify-doc-drift` → `check-tokens` → `verify-surface-tokens` → `verify-entities` → `verify-package-boundary` → `icons:check` → `verify-icon-sprite` → `verify-overlay` → `verify-waline-entry`. All are serial `&&`; any red stops the chain.

**Order matches the `gates:all` of `package.json`**: `verify-overlay` is later due to D-0191 sorting (icon gate moved forward, checklist layer at the end); `verify-waline-entry` is appended at the tail. `verify-overlay` had a long-term FAIL due to 2 unclassified licenses (see §5.1); the root cause was fixed by D-0193, currently `RESULT PASS unclassified=0`. <!-- D-0191 · D-0193 -->

**Not in these 12**: `verify-component-docs`, `verify-i18n`, `verify-og`, `verify-deploy-artifacts`, `verify-theme-readiness`, the three content gates, and `perf-budget`. So '`gates:all` green' ≠ 'all gates green'—content and dist layers must be run separately.

## 3. Per-gate criteria

### 3.1 `check-tokens.mjs` — token contract (10 checks)

| Item | What to check | Red = | Fix |
|---|---|---|---|
| G-T1 | `build-tokens.mjs --check` regeneration is byte-identical to `tokens.css` | Manually edited generated artifacts, or modified JSON without recompiling | Run `node packages/tokens/scripts/build-tokens.mjs`; do not manually edit `tokens.css` |
| G-T2 | Key sets of `semantic.light` / `dark` are equal | Added semantic color to only one side | Add to both sides; dark values must be measured for contrast |
| G-T3 | `DESIGN §3.4`'s `--color-*` row = `tokens.json` semantic key set | Doc and JSON two sources of truth | Edit doc or JSON, both single-sourced |
| G-T4 | `src/components`, `src/pages`, `src/styles/*.css` contain 0 occurrences of `--palette-` | Bypass semantic layer, use raw color directly | Replace with `--color-*`; palette only in `tokens.css` |
| G-S1 | Palette value domain all 6-digit hex | Wrote alpha / shorthand / named color | Alpha only allowed in semantic's three overlay literals |
| G-S2 | primitive key names all start with `--` | wrote a key without prefix | key name = CSS variable name |
| G-S3 | semantic values only reference palette and reference real existence | referenced a non-existent palette version / referenced another `--color-*` | Semantic values may only reference palette or color-mix |
| G-S4 | The responsive key only allows `base` / `max-<bp>`, and only `--layout-header-height` | New responsive token | Breakpoints use `--bp-*` media queries; do not use responsive token |
| G-S5 | Each `--x:` occurrence count in the artifact exactly matches the JSON expectation | Duplicate declarations / missing declarations | Check if JSON has the same key in two places |
| G-S6 | `designDoc` pointer is resolvable (`docs/DESIGN.md` is the sole source of truth) | `docs/DESIGN.md` does not exist or is not resolvable | Restore `docs/DESIGN.md`, or fix `tokens.json.designDoc` |

**Red meaning**: token is the sole source of truth for color/size; this red gate means "code and contract have diverged", not a format issue.

This gate only judges `--palette-` leakage, artifact consistency, and doc pointers; literal hex / rgb() / named colors / sizes / unitless `line-height` are judged by §3.5's `verify-surface-tokens.mjs`; the two failure types are not mixed.

### 3.2 `verify-atoms.mjs` — DESIGN §5.6 Self-Check (18 items)

Doc side P1–P10: all 12 subsections present / five fields each 12 times / no literal colors in this section / no palette / token names all from `tokens.json` / sizes only `1px`·`2px` / state words within §5.4 eight-word closed set / no Tailwind / no utility class names / whitelist self-consistent. <!-- DESIGN §5.6.13-C -->

Component side A1–A8: all 12 component files present / 0 literal colors / 0 Tailwind / tokens all exist / **0 JS (`<script>`, `client:*` each 0)** / **interactive components unified focus ring (`outline: 2px solid var(--color-ring-focus)`)** / size literal whitelist / no hard-coded Chinese.

**Fix**: render-side issues fix component source; P-series issues fix `DESIGN §5.6` or that component whitelist, both must change together. Do not expand whitelist just to make P10 green — whitelist is the contract.
**Known coverage boundary**: `SPECS` only enumerates 12 of M1; `§5.6.13–15` (PageHero/SectionHead/DataState) not covered by this scan. <!-- DESIGN §5.6.13 final paragraph · D-0168 item 5 -->

### 3.3 Doc Triad

- `verify-atom-docs.mjs` (8 items): all 15 data present / seven fields non-empty / all 15 pages present and use `<AtomDoc>`+`<DemoFrame>` / tokens resolvable / doc layer 0 literal colors / 0 Tailwind / px only `0·1px·2px` / (`--dist`) 7 sections no empty tables. **Red = docs and components delivered in different batches**.
- `verify-component-docs.mjs` (10 items, D0–D9): 22 legacy UI each with a seven-section doc, plus registry resolvable (D0), example area has frame (D8), reconciliation with `docs/component-inventory.json` (D9). **D5 special scope**: literal values and sizes in data JSON must be found verbatim in component source — legacy components already have hard-coded values; docs may only reference, not invent.
- `verify-doc-drift.mjs` (4 items, D1–D4): changed `DESIGN §5.6`'s props/states/contrast but didn't sync `_docs/data/*.json` → red; only machine-verifiable parts checked (contrast numbers, token names), copy semantics rely on review. Known gaps frozen in `FROZEN_TOKEN_GAPS`; **new gap = red**.

### 3.4 `verify-component-inventory.mjs` — P9 Denominator (I1–I8)

I1 registry ↔ 15 data one-to-one; I2 atoms record matches `data.source`; I3 all 26 `src/components/UI/*.astro` files in manifest (25 `ui` + 1 `layout` shell `PostCardShell`); I4 every `src/components/Pages/*.astro` file must be registered (`status=debt`, no doc); I5 slug globally unique, same name as atom must have `ui-` prefix; I6 **three-way consistency** (`FROZEN_COUNTS` = manifest self-report = source measurement, currently `page-organism=10 / total=51`); I7 `usage_count` is snapshot, 0 refs and not `dead` → red (stale only warns); I8 every record must have `design_layer` / `design_layer_basis` (DESIGN §4.2 four questions), new `UI/*.astro` / `Pages/*.astro` not categorized in `DESIGN_LAYERS` → red.

**Fix**: add component → same batch update manifest and `FROZEN_COUNTS`; retire dead component → explicitly mark `status: dead`, cannot rely on deleting record; `usage` drift → run `--update` rewrite; new file first add categorization and criteria in `DESIGN_LAYERS`. <!-- D-0168 item 3 -->

### 3.5 `verify-surface-tokens.mjs` — P5 Ratchet (five scope accounting)

- **Five scopes**: `pages` (`src/pages/**`), `components` (`src/components/**`, excluding atom/molecule), `config` (`src/config/**`), `remark-plugin` (`src/remark-plugin/**`), `theme-template` (`theme-template/src/**`). Each scope's `literals` has eight keys: `px` / `rem` / `em` / `vh` / `vw` / `line-height` / `colors` / `named-colors`; no hit write `[]`, counts derived from array length.
- **Criteria**: all entries written in `docs/surface-token-baseline.json`'s `scopes.<scope>.literals`, **only decrease never increase**; `--update` compares per scope per key, any key length increase rejects. `frozen_total=84` is v1 component color historical ceiling (`FROZEN_COMPONENT_TOTAL`, not in length sum); pages no longer have total constant. Tailwind / `@apply` / `@theme` always 0 in pages and components.
- **Current measurement (2026-12-12)**: `pages` px=2 rem=40 em=7 vh=1 vw=0 line-height=3 colors=0 named-colors=0; `components` px=156 rem=95 em=22 vh=0 vw=2 line-height=15 colors=34 named-colors=4; `config` colors=4 named-colors=1; `remark-plugin` px=3 rem=1 colors=2; `theme-template` colors=4. `components` px 2 less than expanded baseline 158, result of F-09a replacing `44px` with `var(--space-11)`.
- **Exclusion scope**: `@media` lines and full-line comments (starting with `//` / `/*` / `*` / `<!--`) skip whole line, but **only applies to length keys** — `colors` / `named-colors` collected before `isCommentLine` return (`verify-surface-tokens.mjs:212-220` earlier than `:223`), hex / `rgb()` / named colors in comment lines still counted. Current baseline 34 colors and 4 named-colors have 0 in comment lines, values unaffected; if "strip comments" later, color ratchet will also be relaxed. `var()` / `calc()` exclude by bracket-balanced position (not whole line); `src/components/Icons/{index,sprite,icon-markup}.ts` only excludes length, colors still scanned. px whitelist by absolute value `0/1/2` (`-1px` / `-2px` allowed, `-4px` counted), rem/em/vh/vw only allows value zero.
- **`line-height` two buckets**: `line-height: 14px` goes to `px` bucket; unitless `line-height: 1.4` goes to `line-height` bucket. Latter `= 1` not counted, `= 0` counted (`PostCard.astro:102`), `var(...)` not counted.
- **Scope registry**: `config` / `remark-plugin` / `theme-template` three scopes' color literals only recognize declaration positions inside `style:` / `style=` quotes; `src/config/feature.ts` object fields `color: "#000000"` and `src/remark-plugin/remark-code-blocks.ts` SVG `fill` / `stroke` **not in scan surface**, registered as known gaps. px/length regex is text match; components have 9 items / 6 lines non-CSS-context false positives (`PostCardImage.astro:42`'s `768px` / `860px` / `100vw`, `Toc.astro:202`, `Talk.astro:146`, `TwikooComment.astro:274`, `WalineComment.astro:184`, `BackToTop.astro:15`'s `2rem` ×2); block comment continuation lines not starting with `*` still counted, plus 8 px (`AnnotationHud.astro:121`, `CultureHeatmap.astro:94`, `Header.astro:290` ×2, `Header.astro:428`, `SectionPage.astro:79`, `Hitokoto.astro:37` ×2), per whole-line comment literal rule are expected. Two categories total 17 items / 12 lines, already in baseline; to fix need separate card parsing by CSS declaration position.
- **Freeze process (D-0247, effective 2026-12-12)**: One-off `--update` freeze of existing findings, then keep "decrease-only"; do not adopt diff-only new-violation reporting. Violations directly named by findings in the card must be fixed immediately, not added to baseline. `src/styles/**` remains excluded per D-0200. Manually confirm each intentional item before freezing (D-0173).

### 3.6 `verify-entities.mjs` — Presentation-layer entity contract (E1–E11)

Data file exists and exports array + `meta` / schema passes / optional fields present-only / `ENTITY_CONTRACT_VERSION` equals expected value / id unique / zh+en routes both present / navigation entry present / empty array builds / 180-day freshness WARN (**does not fail**) / negative self-check (data-driven + value-level bad samples) / referential integrity / **real-data `dropped = 0` hard assertion**.

Design trade-off: **lenient at runtime, strict in CI**, sharing one validator — do not swallow exceptions in pages to make the gate green, and do not loosen the validator to make pages run. `--json` prints `SUMMARY {...}` on the last line for CI to archive.

### 3.7 `verify-i18n.mjs` — Registry / Fallback Chain / Routing (I1–I10)

I1 registry ↔ dictionary bidirectional consistency / I2 `astro.config.mjs` i18n segments match registry / I3 dictionary shape (keys ⊆ zh baseline, leaves are strings, empty strings only allowed if zh is also empty) / **I4 route critical keys must be 100% literal translations** / I5 any key must resolve to a value in any language / I6 coverage ≥45% ratchet / I7 five `[locale]` template routes exist and do not collide with static language directories / I8 `I18N_LOCALES` switch semantics / I9·I10 (`VERIFY_I18N_DIST=1`) 8 language routes persisted in dist, and artifacts contain no original keys.
**Why run real code**: It copies `src/utils/i18n.ts` as a temporary module and performs a real import; pure regex scanning would yield false positives when "logic changes but text remains identical".
**Status**: 10 locales / 300 baseline keys; zh and en are 100%, others are 59.3% (178/300). Adding copy only to zh+en won't trigger failures, but the 164 route keys in I4 must be literal translations.

### 3.8 `verify-icon-sprite.mjs` — sprite and manifest drift (S1–S8)

`sprite` file exists and is `<svg>`+`<g id>` / `SPRITE_VERSION` = first 8 chars of sprite sha256 / each icon in manifest has a matching `<g>` in sprite / each `<g>` in sprite is found in manifest / id is unique and contains no `:` / `ICON_INLINE_ONLY` is not in sprite / `_headers` has `/icons.svg` immutable / **S8 all icons referenced in source code are in the manifest**.
**Red = forgot to run `node scripts/generate-icons.js`**; symptoms include missing images online or stale cache, even if build succeeds. S8 was added to close the gap where "manifest ↔ sprite" and "sprite ↔ source code" were checked, but "manifest ↔ source code" was not. <!-- D-0173 -->

### 3.8b `icons:check` — whether artifacts keep up with `@iconify-json`

`node scripts/generate-icons.js --check`: **re-render** based on current iconify data in `node_modules`; the three artifacts (`public/icons.svg` / `Icons/index.ts` / `Icons/sprite.ts`) must be byte-for-byte identical to those on disk. Any mismatch = stale artifact.

**Why S1–S8 are insufficient**: S1–S8 check **internal** consistency between "manifest ↔ sprite ↔ source code"; all three can expire together while remaining internally consistent. `icons:check` introduces consistency with the **external data source** (the actual version of `@iconify-json/*`).

**Why this hole is particularly subtle**: The visual job of `ci.yml` runs `scripts/visual/build-pages-baseline.mjs`, spawns `astro build` directly, and **bypasses `pnpm build`'s `fetch:all`**. Thus, if iconify is upgraded without re-running the generator, CI compares old icons against an old baseline → green; but deployment re-runs `fetch:all` to produce new ones → new graphics online. **Gate and production silently diverge**; Batch 1 (`755b4b63`) leaked through once this way.

**Red = run `pnpm run icons` and commit those three files**. See D-0191 for criteria and four tested failure scenarios. <!-- package.json scripts.icons:check · PR #16 -->

### 3.9 `verify-package-boundary.mjs` — package boundaries (W0 + B1–B4)

W0 workspace declaration + three-package manifest/version lockstep + compliant release status (`tokens`/`og-image` releasable, `ui` remains private); B1 zero internal `~/` aliases; B2 zero site identity strings in package (exception: package's own npm name); B3 dependencies ⊆ whitelist and intra-site references must be `workspace:*`; B4 site-private data (sampling `src/data`, `src/config`, `src/assets/qr`, `public/assets/note`) does not enter the package.
**Red = theme has secretly become dependent on the site**, which is the criterion for "can this be handed to a second customer".

### 3.9b `verify-waline-entry.mjs` — @waline/client entry point disabled (3 criteria)

- **Scan scope**: `src/**`, `e2e/**`, `scripts/**` (excluding this script itself), `packages/**`, `theme-template/**`, `apps/**`, and root `astro.config.mjs`; extensions `.astro` / `.ts` / `.tsx` / `.js` / `.mjs` / `.cjs` / `.html`; skip `node_modules` / `dist` / cache directories; do not scan dist artifacts (`waline.*.js` includes component code from `slim.js`, outside this gate's criteria).
- **Entry whitelist**: module specifier (strip `?query` / `#hash`) only allows `@waline/client`, `@waline/client/pageview`, `@waline/client/waline.css`, `@waline/client/waline-meta.css`, `@waline/client/style`, `@waline/client/meta`; all other `@waline/client/...` subpaths (including `/full`, `/component`, `/comment`, `/dist/*`) FAIL. `@waline/client@3.17.0` default entry `.` points to `dist/slim.js` and exports list / latest comments component; only block `/full` will miss default entry.
- **Disabled identifiers**: `UserList`, `RecentComments`, `userList`, `recentComments` appear in scanned files FAIL, overriding `Waline.X` attribute access and `waline["X"]` subscript access.
- **CDN script**: `.astro` / `.html` contains `<script ... src="...waline...js">` FAIL.
- **Negative test**: `--root <dir>` runs on temporary copy; exit code `0` / `1`, summary line `RESULT PASS  files=N violations=0`.

### 3.10 `verify-overlay.mjs` — T/O/X contract (O0–O7)

O0 manifest self-consistency (`manifestVersion`/`theme`/`classes`/`anchors` all present, `theme.version` in lockstep with root `package.json`, each `changeLog` entry = `D-NNNN` + valid date + non-empty description); **O1 `git ls-files`: every file matches exactly one class, `unclassified=0`**; O2 no file may match two classes; O3 T/O: each rule matches at least 1 tracked file (dead rule = red; `reserved` allows 0 matches); O4 anchors exist and classifications match declarations; O5 `theme-sync --list` uses the same criteria as the gate; O6 seven synthetic probes land in the correct classes; O7 `apps/<site>/` overlay fields complete.
**Most common red**: Added a top-level file/directory without adding a rule in `site.manifest.json` (only scanned after `git add`). **Fix**: Add a rule for the new directory in the manifest, then run `--report` to check the category distribution. **Hard criteria for T vs X; don't guess**: T (theme) is overwritten by `theme-sync --apply` and distributed with the theme package, only for "theme code and theme toolchain"; X (exclude) is "build artifacts, cache, review archives, **Agent context**"; AI tool directories (`.claude/**`, `.agents/**`) are always X. Anything in T gets overwritten when downstream sites run theme-sync. `AGENTS.md`, `rules/**` are human-readable governance docs → T; `.agents/skills/**` is Agent context → X. <!-- D-0144 · D-0183 -->

### 3.11 Three gates for the dist layer

- `verify-og.mjs [dist]`: an article's share card is either its own cover (absolute URL pointing at the original asset Astro emits under `/_astro/`, 1920×1080 webp) or, for cover-less articles, the generated `/og/<slug>.png` (real 1200×630 PNG read from IHDR). O1 every article page has an absolute `og:image` that resolves to a file in `dist`; O2 `og:image:width|height|type` equal the real file's dimensions and MIME (checked with sharp); O3 cover-less pages point to their own `/og` card; O4 `dist/og` PNG set equals the cover-less page set (no missing, no orphan); O5 in-package `~/` = 0; O6 font contract probe (local font produces the image / wrong file reference must throw, no silent fallback); O7 unknown slug → 404. **O6/O7 requires copying in-package TS into `.astro/og-probe` before import** (relative `.js` specifiers are rewritten to `.ts`); if that directory is empty, it reports "probe module load failed" — that is a probe failure, not a broken image. <!-- verify-og.mjs prepareProbeModule -->
- `verify-deploy-artifacts.mjs <dist> [--target gh-pages|cloudflare|vercel] [--expect-site URL]`: Spec domain injection, `/tag/:tag → /tags/:tag/` three targets' respective capabilities, two sets of platform redirect configs and build-time stubs mirror each other (single hop, no chaining), cache headers, **root-only deployment (artifacts must not contain `<base href>`)**. Summary `stubs=N/N`. It is a blocking item in `demo.yml` and `deploy-matrix.sh`.
- `perf-budget.py <dist>`: Per article/list/page count HTML raw and JS/CSS gzip, compare with `BUDGET`; `TARGET` only reports, does not block; `--scale`/`PERF_BUDGET_SCALE` only for negative verification of existence. Exit codes: `0` all within budget / `1` over budget / `2` usage or dist missing. **Budget is a ratchet, only allowed to decrease**. <!-- D-0051 · D-0052 -->

### 3.12 Content three gates (see `rules/content-contract.md` for details)

- `check-content-contract.py` (**A2b unknown keys**): Allowed keys = `content.config.ts`'s 18 schema keys ∪ `normalize-frontmatter.mjs`'s 7 consumed = 25; both lists parsed from source files, not hand-copied. Exit codes: `0` all recognized / `1` unknown keys present (deployment must abort) / `2` gate itself failed (including **empty content directory**). **Must run before normalize**, otherwise v1 legacy keys already deleted, invisible. <!-- D-0166 · D-0167 · D-0179 -->
- `check-legacy-keys.py` (A2 known legacy keys): `LEGACY` hand-copied list (`mermaid mathjax katex plantuml chart markmap tabs fancybox reveal paid type palette rendering references`), only checks real articles with `pubDate`. Exit codes `0`/`1`. It is A2b's predecessor, **inherently blind to unseen new fields** — do not treat it as a contract gate.
- `check-relative-assets.py` (A3 relative links): All three forms (Markdown `![]()`, HTML `<img src>`, frontmatter `image.url`) checked; non-`http(s)://`, non-`/`-prefixed, non-`#`/`data:` count as hits; `--verify <code-repo>` whether resolution finds file; `--expect 22` lock count. Exit codes `0`/`1`.

### 3.13 `verify-theme-readiness.mjs` — Theme exit five items (heavy lifting)

`--all` or specify `P1 P7`; P1 installable (assemble + real `pnpm install --frozen-lockfile` + `astro build`, wall-clock ≤30:00), P2 configurable (change overlay title/domain then theme 0 file changes), P3 upgradable (dry-run count + real apply + rollback), P7 quality (clean clone 0 articles build + four gates), P10 customer-zero (assembled artifacts each T file byte-identical to release tag blob). Exit codes `0`/`1`/`2` (arg error), summary line `RESULT PASS  p1=PASS …`.
**Run only before release/milestone**: It requires network to install deps, requires `git`, requires drill refs (`docs/upgrade.md §6`), not suitable for every commit.

## 4. Gate positions in CI

`.github/workflows/ci.yml` four jobs:

| job | Gates in steps |
|---|---|
| `test` | `pnpm lint` → `type-check` → `test:unit` → `test:roles` → `verify-atoms` + `verify-atom-docs` → `verify-component-inventory` + `verify-doc-drift` |
| `contract` | `check-tokens` → `verify-surface-tokens` → `verify-package-boundary` → `verify-waline-entry` → `verify-entities --json` → `verify-overlay` → `verify-icon-sprite` + `generate-icons.js --check` |
| `visual` | 4 visual baseline sets (atoms 72 / pages 42 / states 36 / player 12, two consecutive runs each) + docs a11y + component docs a11y 82 + pages-radio e2e 19 + SPA/UI e2e 7 spec (failed 0, passed non-zero, skipped 16) + demo page e2e `annotations` + `quote-card` 29 (21 passed / 8 skipped, annotations 14/4, quote-card 7/4) + albums e2e 4 spec 37 (36 passed / 1 skipped: lightbox-album 8, pages-albums-detail-grid 7, pages-albums-grid 9, pages-albums-lightbox 13) + friend links visual/apply + shortcuts 3 spec 37 (37 passed: pages-friends-visual 14, pages-friends-apply 12, shortcuts 11) + friends + talks-donate 2 spec 59 (59 passed: pages-friends 20, pages-talks-donate 39) |
| `gates` | Local-article build → `verify-build.mjs` → `verify-atom-docs --dist` → `check-legacy-keys` + `check-relative-assets --expect 0` → `perf-budget` |

Other workflows: `deploy.yml` **`check-content-contract.py` runs first (before normalize)**, then `check-tokens` → `verify-surface-tokens` → `verify-entities` → build → `verify-build.mjs` → A2/A3 → `perf-budget` → lint → **content-level e2e (explicit 26 specs / 439 cases, depends on real articles and full `dist/`, `--retries=0`; plus `spa-singletons` separate step (2 cases))** → `wrangler pages deploy`, `build-and-deploy` all green to release; `perf.yml` runs `perf-budget` separately (threshold same `BUDGET`); `demo.yml` and `deploy-matrix.yml`/`deploy-matrix.sh` run `verify-deploy-artifacts`; `release.yml` runs `pnpm gates:all`; `a11y-pr.yml`/`a11y-nightly.yml` run `export-audit.spec.ts` (axe strict). <!-- measured across workflows -->

**Why content-level e2e only on deploy**: `ci.yml`'s `visual` job runs on fixtures (6 posts), `dist/article/` only has 6 posts, while `pages-article` / `overlays` / `quote-selection` etc. specs depend on real article slugs; `gates` job builds the local articles but does not run these 26 specs. Deploy is therefore the **only place running this e2e batch on a full content build**. It must run **before** deployment: a bad artifact pushed to pages.dev is already "published".

**Gates not attached to any workflow**: `verify-i18n`, `verify-og`, `verify-component-docs`, `verify-theme-readiness` (only npm script). They are currently "local/milestone manual gates"; do not claim they block CI. <!-- grep .github/workflows + package.json -->

## 5. Which are blocking

- **Block deploy** (any red in `deploy.yml`'s `build-and-deploy` job aborts, no comments, no `|| true`; parallel `e2e-series` is independent job, no `needs`, red does not block deploy): A2b content contract, token contract, P5 ratchet, entity contract, build, `verify-build.mjs`, A2, A3, perf budget, lint, content-level e2e (26 specs + spa-singletons 2). Only two `fetch:*` steps are explicitly tolerated. <!-- D-0175 -->
- **Block merge** (red on PR): `test` / `contract` / `visual` / `gates` **all steps of all four jobs** (`gates` job builds the local articles in `src/content/article/`).
- **Report only, non-blocking**: `report-data-freshness.mjs` (data freshness), entity E7 180-day WARN, inventory stale snapshot warnings, `perf-budget`'s `TARGET` column.
- **Milestone gates**: `verify-theme-readiness` five items.

### 5.1 Must verify "it actually runs" before adding a gate

`pnpm gates:all` is the `&&` chain — **a long-term FAIL silently swallows everything after it**.
2026-11-15 observed: `verify-overlay.mjs` FAIL due to 2 uncategorized license files, placed before it
the following `verify-icon-sprite.mjs` (S1–S8) **never executed**, while standalone run is 9/9 PASS.

Meanwhile, `ci.yml` is a **hand-written step list**, separate from `package.json`'s scripts — two independent
sources of truth — the same script may run locally but be absent in CI. At that time `verify-overlay.mjs` and
`verify-icon-sprite.mjs` were empty on both paths.

Therefore when adding gates:

1. Do not blindly append to the end of `gates:all`; first confirm there are no known failure points in the chain. If any exist, **fix the root cause** (`verify-overlay` was fixed this way, D-0193); only move it to the last step as a temporary measure if it cannot be fixed.
2. After adding locally, you must check for the **criterion line of this check in the output**; do not rely solely on the exit code (exit 0 may occur because it was short-circuited and never ran).
3. Add a separate step on the CI side; `ci.yml` will not automatically change with `package.json`.
4. For known long-term red checks, use `continue-on-error: true` to make them **visible but non-blocking**; do not rely on short-circuiting. Remove this marker immediately after fixing the root cause (D-0193 did exactly this).

### Required checks for 5.2 branch protection must not come from a workflow with `paths` filters

`gh-pages` / `cloudflare` / `vercel` (`deploy-matrix.yml`) and
`assemble + build + verify` (`demo.yml`) are all required checks for main.

Historically, the `pull_request` of these two workflows both had `paths` filters, so **any PR not touching those
globs would not receive these four check-runs**, getting stuck at `BLOCKED`. This happened three times: pure documentation PRs
(D-0192 adding `rules/**` `docs/**` `AGENTS.md` `.agents/**`), pure e2e PRs
(D-0194 adding `e2e/**`), and every time a new top-level directory was added.

**The criterion is not 'add a few more globs', but rather**: if a workflow is to provide required checks, its
`paths` must cover **all** possible change surfaces — which is equivalent to not using `paths`. Conversely,
`paths` filters and 'required checks' should not coexist in the same workflow.

**Refactored according to this criterion (D-0196)**: the `pull_request` triggers of the two workflows **completely removed
`paths`**, keeping `push(main)` (at that time `deploy.yml` was running the full suite, so duplicate builds offered no benefit).
Measured cost: `deploy-matrix` three jobs in parallel ≈ 3 minutes, `demo` ≈ 1 minute, with
`concurrency.cancel-in-progress` handling concurrency (`ci.yml` does not cancel concurrency on `main`, while PR refs maintain cancellation).

**Draft PR gate (D-0297)**: the five PR workflows (`ci`, `a11y-pr`, `perf`, `demo`, `deploy-matrix`) restrict
`pull_request` to `branches: [main]` with `types: [opened, synchronize, reopened, ready_for_review]`, and every job
carries `if: github.event_name != 'pull_request' || github.event.pull_request.draft == false`. Pushing to a draft PR
reports skipped checks without running jobs (GitHub treats a job skipped by `if` as success), while marking the PR
ready reruns the full suite on the current head SHA. Every trigger list must keep `ready_for_review`; without it the
ready transition creates no check runs. `theme` was removed from all triggers — the remote has only `main` and `dev`.

Why not extract a 'lightweight workflow that only reports status': that would create an **empty check that reports green without running a real build**,
which is exactly what §5.1 'check command reports green ≠ thing was checked' prohibits. Either run it for real,
or remove it from the required list — there is no middle ground.

When adding a new top-level directory, **no longer need** to sync the paths of the two workflows.

<!-- D-0191 · verified in CI job log 132521551699 · refactored in D-0196 -->

## 6. Do these five things first when red

1. **Check the exit code, not the end of the log**: pipes swallow status; the scene of `RESULT FAIL` immediately followed by `exit=0` is fake.
2. **Confirm you are running the same command**: CI uses `node scripts/gates/<script-name>.mjs`; do not add wrappers locally, and do not assume running only `pnpm gates:all` covers the content layer.
3. **Distinguish "gate caught the right thing" from "gate itself is broken"**: A2b exit code `2`, `verify-og` probe load failure, `verify-overlay`'s `unclassified` all belong to "fix gate/checklist first, not business logic first".
4. **Don't relax criteria to make gate green**: `FROZEN_COUNTS`, `FROZEN_COMPONENT_TOTAL`, `scopes.pages.literals.px`, `FROZEN_TOKEN_GAPS` are all ratchets; changing them equals changing the contract, must go through review and record in `decision-log.md`.
5. **When `webServer` won't start, check node version** first: any e2e / visual case reports
   `Error: Process from config.webServer was not able to start. Exit code: 1`,
   real cause is written in lines prefixed with `[WebServer]`, usually:

       [WebServer] Node.js v22.23.1 is not supported by Astro!
       [WebServer] Please upgrade Node.js to a supported version: ">=22.23.4"

   **Root cause fixed (2026-11-15)**: `~/.hermes/node` was originally v22.23.1 (one patch short),
   In the gateway's `EnvironmentVariables.PATH`, it appears **before** `node-26.12.1`
   so all gateway-derived child processes hit 22.23.1 → not a single test case ran, causing a false red for the entire round.
   changed `~/.hermes/node` to **v26.12.1** (official x64 package, SHA256 verified,
   and restored `corepack` and `etc/npmrc` that old package extra brought). `~/.local/bin/node` is its
   symlink, follows along.

   **Don't rely on `export PATH="/usr/local/bin:$PATH"` to bypass** — that only hides from interactive shell,
   gateway / cron / child agents still hit it. Criterion is `node -v` must be ≥22.23.4,
   and both `~/.hermes/node` and gateway PATH order must be verified.

   <!-- D-0195 · three background regressions failed for this reason on 2026-11-15; upgraded to v26.12.1 -->

## 7. Local runbook

Cloud runner time is the scarce resource. Everything reproducible on the developer machine runs there first; cloud CI keeps only the jobs that need deployment credentials, a platform matrix, or hours of wall-clock time. Measured on 2026-12-24, Node 26.13.1, main workspace:

| Step | Command | Time | Result |
| ---- | ---- | ---- | ---- |
| Unit | `./node_modules/.bin/vitest run` | 1.4s | 250 passed / 4 skipped |
| Types | `pnpm run type-check` | 3.9s | exit 0 |
| Roles | `pnpm run test:roles` | 15.4s | `Ran 102 tests` OK |
| Lint | `./node_modules/.bin/prettier --check .` | 12.3s | 11 files red (parallel card's uncommitted i18n edits) |
| Gates | `pnpm run gates:all` | 1.6s | `classified=1961 unclassified=0` |
| Build | `pnpm run build` | 22.6s | 733 `index.html` |
| Verify build | `node scripts/verify-build.mjs` | <1s | PASS |
| Perf | `python3 scripts/gates/perf-budget.py dist` | ~3s | `{"pages":733,"over":0}` |
| E2E single spec | `PW_PREVIEW_PORT=4399 playwright test e2e/pages-404.spec.ts --project=chromium-linux` | 6.1s | 7 passed / 6 skipped |
| Atoms visual (container) | see §7.4 | 18.4s | 72 passed |
| A11y smoke, 12 routes | see §7.5 | 44.2s | 36 passed / 2 skipped / 1 red (`dark /en/`, route absent from that worktree) |

### 7.1 pnpm version pin

`package.json` pins `pnpm@12.10.1`. A newer global pnpm tries to fetch the pinned version into the home store, which fails or stalls when the store or network is locked. Two environment variables keep the local binary and skip the pre-run dependency verification:

```bash
export PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS=false
export PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false
```

Calling `./node_modules/.bin/<tool>` directly avoids the pnpm wrapper entirely and is the reliable form for single commands.

### 7.2 Sandboxed subprocesses fail with EPERM

Inside a network-restricted sandbox, node child processes (`spawnSync` on `git` / `node` / `prettier`) fail with `EPERM`. The failures look like real gate findings:

- `node scripts/generate-icons.js --check` prints a diff-free `regenerate 0 character` result.
- `node scripts/gates/verify-overlay.mjs` prints `git ls-files failed: spawnSync git EPERM` and `classified=0 unclassified=? violations=4`.

Both are false red. Run these commands outside the sandbox. Any gate, `pnpm build`, Playwright, or `docker run` that shells out belongs in this group.

### 7.3 Ports

`playwright.config.ts` starts its own `astro preview`. Concurrent cards in one worktree must not share 4321 or 4401–4402:

```bash
PW_PREVIEW_PORT=4399 ./node_modules/.bin/playwright test e2e/pages-404.spec.ts
PW_STATES_PORT_BASE=4411 PW_SKIP_PREVIEW=1 ./node_modules/.bin/playwright test e2e/pages-states.visual.spec.ts
```

`PW_SKIP_PREVIEW=1` skips the preview server for the state suite, which serves `.visual-states/` statically.

### 7.4 Visual baselines must run in the CI image

Running the Linux visual specs on the host fails all 72 atoms cases (measured 2026-12-24: 72/72 red, 68.6s) because fonts and browser build differ from the image. Use the image, and keep `--user` so files land owned by the calling user instead of `nobody`:

```bash
docker run --rm --user "$(id -u):$(id -g)" --network host \
  -v "$PWD":/work -v "$HOME/.cache/ms-playwright":/ms-playwright -w /work \
  -e CI=1 -e LANG=C.UTF-8 -e LC_ALL=C.UTF-8 \
  -e PW_PREVIEW_PORT=4398 -e PLAYWRIGHT_BASELINE_PLATFORM=linux \
  mcr.microsoft.com/playwright:v1.66.1-noble \
  ./node_modules/.bin/playwright test e2e/design-atoms.visual.spec.ts --project=chromium-linux --reporter=dot
```

- `--user` is mandatory. Without it the container runs as `nobody`, writes into the bind-mounted `node_modules/.astro`, and the next host run dies with `EACCES: unlink node_modules/.astro/vite-sync/deps/@waline_client.js`.
- `--network host` lets the container's `astro preview` listen without port mapping.
- Run `pnpm install` on the host first and let the container reuse `node_modules`. A non-root container user cannot write `/usr/local/lib/node_modules`, so `npm i -g pnpm` inside the container fails with `Permission denied`; install with `--prefix /tmp/...` only if a fresh install is genuinely needed.
- The image tag matches the CI visual job. `@playwright/test 1.66.1` installs browser revision 1260 on first run; the cached `~/.cache/ms-playwright` mount keeps that from repeating.
- `node scripts/visual/build-pages-baseline.mjs` (and the states equivalent) overwrite `dist/` with fixture content. Run `pnpm build` afterwards before any non-visual test or preview.
- Page baselines use the `chromium-linux-pages` project (the atoms suite is `chromium-linux`); `playwright test e2e/pages.visual.spec.ts` picks it automatically on Linux. Measured 2026-12-24: 41/42 passed, `projects-dark-1280` red at 2116px expected vs 2277px actual, caused by the parallel card's in-progress project-label change rather than the container.

### 7.5 A11y smoke

Twelve routes cover the main templates without the full-site crawl:

```bash
AUDIT_DATA_DIR=/tmp/a11y-audit/data AUDIT_SHOT_DIR=/tmp/a11y-audit/shots \
AUDIT_BASELINE=0 AUDIT_ROUTES='/ /en/ /blog/1/ /archives/ /tags/ /culture/ /bangumi/ /douban/ /cookies/ /radio/ /design/components/author/ /404.html' \
PW_PREVIEW_PORT=4397 ./node_modules/.bin/playwright test e2e/export-audit.spec.ts
```

Point `AUDIT_DATA_DIR` and `AUDIT_SHOT_DIR` at `/tmp`. The defaults under `docs/_reviews/a11y-audit/` are not gitignored and will appear as new untracked files. `AUDIT_BASELINE=0` enforces zero serious/critical violations instead of comparing against `axe-known.json`.

The full-site `export-audit` run (1562 pages, one worker, roughly 15 minutes) depends on external endpoints and stays in the nightly workflow.

### 7.6 Local vs cloud split

| Area | Local | Cloud | Reason |
| ---- | ----- | ----- | ------ |
| `test:unit`, `test:roles`, `type-check`, `lint` | required | redundant | seconds; no environment dependency |
| `gates:all` and the individual gates | required | redundant | 1.6s locally; same scripts as CI |
| `build` + `verify-build.mjs` + `perf-budget.py` | required | redundant | 25s; catches the same pre-deploy failures |
| Single or batched `test:e2e` specs | required | full suite only | fixture and real-content specs both run locally |
| Visual: atoms / pages / states | required, in the container | re-check on PR | needs the image, not the cloud runner |
| A11y smoke (12 routes) | required | re-check on PR | catches template-level regressions |
| `build-and-deploy` | - | required | needs Cloudflare credentials |
| `e2e-series` | individual specs only | full run | parallel job, no local value beyond a spec run |
| Full export-audit (1562 pages) | - | nightly | 15 minutes, external endpoints |
| `verify-theme-readiness` | - | milestone | full theme contract sweep |
| `deploy-matrix` / `demo` | - | required | three-platform artifact matrix |

<!-- D-0298 · measured 2026-12-24; host-direct Linux visual run is 72/72 red, container run 72/72 green -->
