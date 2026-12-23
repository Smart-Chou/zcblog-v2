# M5-9 · New feature and visual redesign topics (no code)

> Card: `blog2.0/docs/24-m5-plan.md` §M5-9 · Dependency M5-7b (`de4a795`) · decision: D-0139
> Date: 2026-11-07 · Executed by: blog-pm · Status: **Combination A fully implemented (M5-10 ~ M5-13); remaining candidates pending PO selection**

> **⚠️ 2026-11-18 Review: The §1 baseline and §3/§4 candidate statuses in this document are largely outdated. The following numbers are re-test values; refer to this section for the final conclusion.**

> | Item | Original Value (11-07) | Re-test Value (11-18) | Impact |
> |---|---|---|---|
> | article HTML p95 | 176.1KB | **165.3KB** | N-3 sprite effective (−10.8KB) |
> | article JS p95 | 38.5KB | **36.4KB** | headroom 1.6KB (original 1.5KB) |
> | list JS p95 | 24.5KB | **25.1KB** | headroom 2.9KB |
> | page JS p95 | 24.5KB (worst 29.7) | **25.1KB** (worst 33.3) | headroom 4.7KB |
> | page count | 746 | **766** | +20 articles |
> | pixel baseline | 144 images (design-atoms only) | **324 images**, including **pages 42 + pages-states 36 + design-organism 12** | **V-0 done** |
> | `public/icons.svg` | absent | **present**, `DynamicIcon` via `<use href>` | **N-3 done** |
> | schema `series` | none | **added** (contract v6, D-0145) | **N-1a done** |
> | `/series/` route | none | **exists** `src/pages/series/[...slug].astro` | **N-1a done** |
>
> **§5 combo A (N-3 + V-0 + N-1, 6.5 person-days) fully implemented**:
> M5-10 (N-3 sprite), M5-11 (V-0 page baseline), M5-12 (N-1a schema+index), M5-13 (N-1b article navigation).
>
> **Still not done (2026-11-18 measured)**: N-2 (comments multi-provider, `feature.ts` still only waline),
> N-4 (docs site, no `docs.marxchou.com` reference), N-5 (`create-site.mjs` lacks sync/eject/clean subcommand),
> N-6 (bookmark), N-7 (Toc/PostShare/WalineComment **still static import**, no `import()` lazy load),
> V-1/V-2/V-3/V-4 (visual redesign candidates, none touched).
> This card delivers **decision material**: candidates, costs, risks, acceptance criteria. **Zero product code changes** (`src/**`, `packages/*/src/**`, budget, workflow unchanged).

---

## 0. In one sentence

After PO greenlights 'new features / visual redesign', the real bottleneck isn't ideas but **two headrooms**: article JS only **1.5KB** left, worst-case page JS only **0.3KB** left; and the 'visual must pass screenshot baseline' constraint currently **only protects `/design/atoms`, zero real pages**. So the top two items in the candidate list aren't features but **free headroom** and **add baselines**.

| Conclusion | Evidence |
|---|---|
| Any new feature with site-wide client JS cannot land now | article JS p95 38.5 / gate 40 (headroom 1.5KB); page max 29.7 / gate 30 (headroom 0.3KB) |
| 'Visual changes must pass baseline' currently almost undefended | pixel baseline only `/design/atoms` 12 specimens × 3 viewports × 2 themes = 72 PNG/platform; real pages 0 |
| 4 'assumed' candidates were already done long ago | Responsive images, PWA precache, Chinese fonts, Markdown extended syntax (see §2 exclusions, each measured) |

---

## 1. Measured baseline (this card evidence, 2026-11-07)

### 1.1 Budget and headroom

`cd zcblog-v2 && python3 scripts/gates/perf-budget.py dist` (746 pages, `SUMMARY over=0`)

| Type | Page count | HTML p95 | HTML gate | Tightest page margin | JS p95 | JS gate | JS max | CSS p95 | CSS gate |
|---|---:|---:|---:|---|---:|---:|---:|---:|---:|
| article | 85 | 176.1 | 215 | **+2.2KB**（`article/expressive-code` 212.8） | 38.5 | 40 | 38.9 | 31.8 | 45 |
| list | 286 | 65.8 | 105 | **+1.5KB**（`archives`） | 24.5 | 28 | 25.2 | 25.9 | 40 |
| page | 375 | 62.8 | 105 | — | 24.5 | 30 | **29.7** (`donate`, margin **+0.3KB**) | 26.7 | 40 |

> The gate is a ratchet of "current p95 + 25% margin" (`06-performance-budget.md` §2.1); **only downward adjustments allowed**. This card does not propose budget changes—any candidate seeking to raise the budget must be justified separately in the decision log.

### 1.2 Where page JS is spent (sampling `article/beszel-server-monitoring-guide`, 16 files 38.9KB gz)

| chunk | gz | Description |
|---|---:|---|
| `page.DgdtAvVB.js` | **16.5** | swup navigation suite (85 swup symbols; accessibility plugin no longer in package) |
| `Toc.astro…js` | 4.6 | Table of Contents (tocbot) |
| `config.*.js` | 3.1 | Site config bucket |
| `BaseLayout…js` | 3.0 | Resident modules |
| `WalineComment…js` | 2.2 | Comments entry |
| `PostShare…js` | 1.7 | Share |

List/Home pages are both 24.5KB, composition = `page.js` 16.5 + BaseLayout 3.0 + Search 1.6 + feature 1.1 + 1.0 + preload-helper 0.8.

### 1.3 Where page HTML is spent (same page)

`raw 198.5KB` = inline `<svg>` **44 / 49.0KB** + inline `<script>` 11 segments / 23.5KB + inline `<style>` 2 blocks / 7.8KB + body. Icons use `DynamicIcon.astro` → `getIconSvg()`, **inlining the entire SVG segment into HTML per instance**.

### 1.4 Visual gate status

| Item | Measured |
|---|---|
| pixel baseline coverage only | `/design/atoms` 12 specimens × 3 viewports × 2 themes = **72 PNG/platform** (mac 2.2MB / linux 2.1MB, 144 files total 4.3MB) |
| Threshold | macOS `maxDiffPixelRatio 0.01`; Linux `maxDiffPixels 0` (must be generated within `mcr.microsoft.com/playwright:v1.63.0-noble`) |
| Real pages | **0 pixel baselines**; protected by 24 specs / **260 `test()`** (DOM, a11y, interaction, i18n, `grep -c "test("` count) |
| Corpus | 746 pages (article 85 / list 286 / page 375) |

### 1.5 Product-side status (impacts candidate feasibility)

- `packages/tokens@2.1.2`, `-og-image@2.1.2` published to npm; `-ui` **registry 404 (unpublished)**, workspace has 4 uncommitted changes (suspected M5-8 running), this card untouched.
- Article schema (`src/content.config.ts`): **no `series` / `collection` fields**.
- Comments: `src/config/feature.ts` only has `waline` section, component directly connects to Waline → no provider abstraction.
- i18n: 10 locales configured, `/en` routing present; content only zh / en.
- PWA: `dist/sw.js` **76** precache entries (budget ≤80).

---

## 2. First exclude 4 items (so PO doesn't waste time picking already-done work)

| Previously considered candidates | Measured conclusions | Evidence |
|---|---|---|
| Responsive images / AVIF | **Meets standard, not a candidate** | HTML actually references 50 deduped images totaling **7.40MB**, distribution: AVIF 404 times / 5.1MB, WebP 906 times / 2.1MB, PNG 1 time; `srcset` present (Astro image + CF `cdn-cgi/image` remote image scaling); max single image 313KB |
| PWA first-visit precache 25.2MB | **Docs outdated, not a candidate** | `dist/sw.js` now **76 entries** (within ≤80 budget); 25.2MB/478 entries as of 2026-10-30 |
| Chinese font subset | **No object, not a candidate** | `public/fonts/` only has DM Sans / DM Serif Display latin + latin-ext 4 woff2 (88.6KB); CJK uses system stack, no self-hosted Chinese font to subset |
| Custom Markdown syntax (15+) | **Most already present** | `astro.config.mjs` has 7 remark plugins mounted: code-blocks / inline-syntax / asides / image-grid / github-card / tabs / align |

> Clarification: 43.65MB images in `dist/` not referenced by any HTML (og-image and historical leftovers). This is a **repo hygiene** issue, not a user-visible performance issue, not a candidate.

---

## 3. New feature candidates

Each item format: target user / scope / dependencies / budget impact / new decision / person-days / risk / acceptance criteria / suggested priority.

### N-1 · Series / Columns (series)

| Item | Content |
|---|---|
| Target Audience | Secondary users (Chinese site owners with 50–500 posts, naturally organized into series); Tier 0 customers (tutorial series already established in 86 posts) |
| Scope | `content.config.ts` + `series?: string` + `seriesOrder?: number`; `/series/` index page + `/series/<slug>/` list page; article series navigation (prev/next + series TOC) |
| Dependency | schema change = product contract → **requires new decision**; batch update content repository frontmatter (`normalize-frontmatter.mjs` fallback); reuse existing `SectionPage` for list templates |
| Budget Impact | JS **+0** (pure SSR, reuse existing components); HTML article page **+1.5–3KB** (series navigation) → worst-case article page leaves only 2.2KB, **must implement N-3 first** |
| Man-days | **3** |
| Risks | Medium: HTML margin for worst-case page; idempotency of batch content repository writes; must render nothing if no series exists |
| Acceptance | `perf-budget` 0 budget overrun (article JS ≤40, worst-case HTML ≤215); `gates:all` PASS; ≥4 new e2e tests (index/list/article navigation/no series rendering); `create-site --overlay apps/demo --build` 118 pages regression-free |
| Priority | **P1** |

### N-2 · Multi-provider comments (Twikoo / Giscus)

| Item | Content |
|---|---|
| Target Audience | Site owners who do not want to self-host Waline or want "zero-backend comments" |
| Scope | `config.comments.provider: 'waline' | 'twikoo' | 'giscus' | 'none'`; three adapter components (all `await import()`); CSP `script-src` / `connect-src` whitelist generated per provider; empty state/error state/no-JS fallback |
| Dependency | Waline component props contract; `ContentSecurityPolicy.astro`; third-party provider domains and privacy notices |
| Budget Impact | All three are dynamically `import()` → static chain **+0**; must verify "zero requests, zero chunks" when provider=none |
| Man-days | **4** |
| Risks | Medium-High: Third-party scripts + CSP relaxation (no `unsafe-inline` allowed); Giscus depends on GitHub OAuth; privacy/compliance notices |
| Acceptance | When provider=none, article page network logs show **zero** comment requests; article JS p95 **increase <= 0.2KB**; 1 e2e test for each of the three providers (local stub); no CSP header relaxation; zero DOM when closed |
| Priority | **P2** |

### N-3 · Convert icons to sprite (reduce HTML weight, serves as prerequisite for N-1/N-4)

| Item | Content |
|---|---|
| Target Audience | All readers (mobile first-screen HTML); **foundation for all subsequent HTML changes** |
| Scope | Generate `public/icons.svg` sprite during build; `DynamicIcon` outputs `<use href="/icons.svg#id">`; preserve `class`/`width`/`height`/`currentColor` semantics; add `Cache-Control: immutable` to sprite |
| Dependency | `getIconSvg()` icon set; `_headers`; regression test all 44 instances (including `fill` inheritance and `aria-hidden`) |
| Budget Impact | article HTML **−30~45KB/page** (est. based on UI icon ratio in 49KB); JS **+0**; CSS unchanged; first-screen **+1 request** (sprite can be `preload`, cross-page cacheable) |
| Man-days | **2** |
| Risks | Medium: `currentColor` inheritance for external sprites, `<use>` + `width/height` overrides, icon visual regression |
| Acceptance | article HTML p95 176.1 → **≤150KB**, worst-case page ≤190KB; **visual baseline 72/72 PASS on both platforms** (pixel accuracy is the strictest gate); all e2e icon cases green; add sprite rules to `_headers` |
| Priority | **P0** (if not selected, N-1 / N-4 / any article page visual changes will walk a tightrope with the 2.2KB margin) |

### N-4 · Consumer docs site (D6: `docs.marxchou.com` or `marxchou.com/docs`)

| Item | Content |
|---|---|
| Target Audience | Second user (install / configure / upgrade / three-target deploy) |
| Scope | Standalone static docs site, reusing 9 `docs/*.md` from repo (`npm-consumer` / `upgrade` / `overlay-contract` / `deploy-matrix`...) + component docs pages; on-site search; version switching (2.1.x) |
| Dependency | **D6 undecided** (domain/path) → needs new decision; `link-check.mjs`; docs drift R-42 |
| Budget Impact | New page type page; **page worst-page JS already 29.7/30** → docs site must have **0 client JS** (or not grouped in same perf type, requires separate justification) |
| Man-days | **4** |
| Risks | Medium: docs-code drift (R-42); search selection (Pagefind reuse vs new); overlap with `/design` component docs page responsibilities |
| Acceptance | 9 md fully rendered + on-site search works; `link-check` 0 dead links; page JS p95 **no increase** (worst page ≤30KB); `gates:all` PASS; version matches `docs.npm-consumer.md` (registry as source of truth) |
| Priority | **P2** (most "valuable" item in productization gaps, but hits page JS wall) |

### N-5 · Content CLI (`sync` / `eject` / `clean`)

| Item | Content |
|---|---|
| Target Audience | Second user (connect content repo, exit theme, clear cache) |
| Scope | Add three commands alongside existing `create-site.mjs`: `sync` (content repo → `src/content`, idempotent), `eject` (overlay solidified into theme), `clean` (build artifacts/cache) |
| Dependency | `overlay-contract.md` (R-47 criteria surface); `normalize-frontmatter.mjs` |
| Budget Impact | Build-time tool, **runtime 0** |
| Man-days | **3** |
| Risks | Medium-low: `eject` irreversible (needs dry-run + backup); must not bypass R-47's `changeLog` and classifier |
| Acceptance | Each of three commands has `--dry-run`; repeat execution idempotent (run twice diff empty); negative probe (illegal overlay → exit≠0); `gates:all` PASS; `unclassified=0` |
| Priority | **P3** |

### N-6 · Reading mode enhancements (bookmark / reading list, localStorage)

| Item | Content |
|---|---|
| Target Audience | Returning readers |
| Scope | Article page "bookmark" button + `/bookmarks/` page (reads localStorage, SSR shell + client hydration) |
| Budget Impact | **JS +1.2~1.8KB** → directly consumes article's remaining 1.5KB, **must have N-7 free JS headroom first** |
| Man-days | 1.5 |
| Risks | Medium: page empty without JS; `localStorage` throws in private mode; interacts with Service Worker cache |
| Acceptance | article JS p95 ≤40 (after headroom freed); `/bookmarks/` shows empty state not blank without JS; e2e 2 cases; no user data uploaded |
| Priority | **P3** (wait until JS headroom reclaimed before discussing) |

### N-7 · JS headroom reclamation (on-demand trigger, prerequisite card)

| Item | Content |
|---|---|
| Goal | Reduce article JS p95 from 38.5 to ≤34KB, freeing space for any new client-JS feature |
| Scope | `Toc`(4.6KB) → TOC enters viewport/click triggers `import()`; `PostShare`(1.7KB) → click share triggers `import()`; Waline entry(2.2KB) → comment section enters viewport triggers `import()` |
| Note | D-0137 Clarify "no dynamic import just to hit metrics." This card's goal is different: **free up budget for new features**, and every instance must provide evidence that "the critical path for the first screen actually shortens," rather than just moving chunks out of the static graph. |
| Man-days | **1.5** |
| Risks | Issues: TOC flicker; no placeholder before comments enter viewport; event binding after swup page transitions. |
| Acceptance | article JS p95 ≤34KB (or explain why not); TOC/Share/Comments interaction e2e all green; `perf-budget` zero budget overrun; first screen LCP unchanged or improved (local Lighthouse 12 comparison via proxy). |
| Priority | **Condition P0**: Must be completed first if any candidate with client-side JS (N-2/N-6) is selected. |

---

## 4. Visual redesign candidates

### V-0 · Page-level screenshot baseline (prerequisite, mandatory)

| Item | Content |
|---|---|
| Why | Existing pixel baseline only covers `/design/atoms`; **zero real pages covered**. The constraint "visual changes must pass baseline" is currently non-existent. |
| Baseline pages (first batch of 6) | `/`, `/article/beszel-server-monitoring-guide/` (representing long-form articles), `/archives/`, `/albums/`, `/culture/`, `/projects/` |
| Scope | 6 pages × 2 themes × 3 viewports (375 / 768 / 1280) = **36 shots/platform**; generated locally on macOS, generated within `mcr.microsoft.com/playwright:v1.63.0-noble` on Linux CI; dynamic areas (trending/stats/time) use fixed data or masks. |
| Cost | Local macOS ~10 min; Linux CI ~25–40 min (initial image pull extra); **Maintenance: regenerate both sets for every visual change**. |
| Man-days | **1.5** |
| Risks | Issues: Font AA drift (macOS already has 1% threshold); dynamic content causing flakiness; Linux CI must generate within containers to avoid false reds from wrong platforms. |
| Acceptance | 36 shots per platform, CI `visual` job passes same spec; zero pixel drift over 2 runs; `--update-snapshots` process documented in README. |
| Priority | **P0** (prerequisite for V-1/V-2/V-3/V-4) |

### V-1 · Homepage information hierarchy redesign (single page)

| Item | Content |
|---|---|
| Baseline pages | `/` (the 6 shots from V-0) |
| Scope | `src/styles/home.css` (20.5KB) + `Index` components; **do not touch tokens**. |
| Scope of changes | Only typography/hierarchy/density; no data structure changes, no new JS. |
| Cost | 2 person-days (including 2 rounds of PO feedback) |
| Risks | Aesthetic risk **High** (PO has final say); CLS regression; `page` type HTML changes. |
| Acceptance | V-0 baseline diff signed off by PO via screenshots; CLS < 0.1; a11y contrast ≥4.5 (`check-tokens`); `pages-home` 10 e2e tests green; JS unchanged. |
| Priority | **P2** |

### V-2 · Article page typography upgrade

| Item | Content |
|---|---|
| Baseline pages | 3 representative posts (long-form / with code / with images and text) × 2 themes × 3 viewports = 18 shots/platform |
| Scope | `article.css` (18.7KB, 105 instances of `var()`): line height, font size scale, punctuation compression/kinsoku, code block density, comment blocks |
| Cost | 2.5 person-days |
| Risks | All 85 site-wide posts affected at once; HTML/JS **zero change** (CSS-only); CSS p95 31.8/45 has headroom, but monitor CSS growth |
| Acceptance | Visual baseline diff reviewed item by item (18 × 2); CSS p95 ≤45KB; contrast report; `pages-article` 18 e2e tests green; no horizontal overflow (375px viewport) |
| Priority | **P2** (high value, manageable risk, but requires V-0 in place first) |

### V-3 · third theme / configurable primary color (generated at build time)

| Item | Content |
|---|---|
| Scope | `packages/tokens` add a theme dimension + `build-tokens.mjs` generate multiple `semantic` sets; `ToggleTheme` three states; **0 JS at runtime** (runtime HCT color extraction +10~15KB would break the budget; explicitly out of scope) |
| Dependency | `tokens@2.1.2` **Released** → minor change in the theme dimension; requires CHANGELOG + upgrade notes + `changelog` gate; `surface-token-baseline.json` rebuild |
| Baseline cost | design-atoms baseline 72 → **108/platform** (+36), page-level baseline ×1.5 (54 shots/platform) |
| Man-days | **3–4** |
| Risks | High: contrast must be validated per token (`check-tokens`); semantics of the two warm-paper/cool-ink ramps must not be broken by a third set; maintenance for all pixel baselines doubles |
| Acceptance | `gates:tokens` / `gates:surfaces` PASS; three-theme contrast report ≥4.5/3.0; 108 × 2 platform baselines all green; zero FOUC; tokens package minor + upgrade notes; old themes unchanged after consumers `npm i` |
| Priority | **P3** |

### V-4 · Books/Movies/Music / gallery page visuals

| Item | Content |
|---|---|
| Baseline pages | `/culture/`、`/albums/`（+ `/music/`） |
| Scope | `Culture`, `Gallery` components + `src/styles/pages/*` |
| Cost | 2 person-days |
| Risks | Medium-low (standalone page, small blast radius); but data comes from a scraping script, so screenshots require a pinned snapshot |
| Acceptance | V-0 baseline diff review; `pages-culture`(12) / `pages-albums`(16) e2e green; JS unchanged; no new requests |
| Priority | **P2** |

---

## 5. Recommended order (PO only needs to pick one combination)

| Combination | Content | Man-days | What stage is it for |
|---|---|---:|---|
| **A (recommended)** | **N-3 icon sprite + V-0 page baseline + N-1 series** | **6.5** | Add headroom and the gate first, then ship the first real feature. |
| B | A + N-2 multi-provider comments | 10.5 | Want to sell the theme to people who don't want to run Waline |
| C (productization first) | N-3 + **N-7 JS headroom** + N-4 docs site + N-5 content CLI | 10.5 | Goal: "strangers can install and upgrade," not write posts yourself. |
| D (visual-first) | V-0 + V-1 homepage + V-2 post typography | 6 | Lock in "visual quality" first; defer features. |
| Single point | V-3 Third theme / V-4 Books, Films, Music / N-6 Favorites | 3–4 / 2 / 1.5 | Only want to fill one gap |

**Not recommended**: full content translation for 10 locales (operational cost, not engineering cost); runtime HCT color extraction (+10~15KB, exceeds budget); right-click menu / FAB (P3 and conflicts with the "restrained" visual narrative); paid reading (out of scope for this gate, `feature/paid-reading` branch stays unmerged).

---

## 6. PO decision checklist (a check means work starts; PM splits cards separately)

- [] Combo **A** / **B** / **C** / **D** (or customize by checking individual items below)
- [] Individual items: N-1 / N-2 / N-3 / N-4 / N-5 / N-6 / N-7
- [] Individual items: V-0 / V-1 / V-2 / V-3 / V-4
- [] Is the **baseline page list** for the visual redesign exactly the 6 V-0 pages? (Call out additions/removals here; post-landing page additions = rerun both platforms)
- [] N-4 docs site domain: `docs.marxchou.com` or `marxchou.com/docs`? (D6 still open)
- [] Authorize the **first** budget tightening? (candidate: list 28→26KB; D-0137 already computed the ratchet-consistent value). This card unchanged; any change: separate card + separate decision

> Once selected: one implementation card per item (including the acceptance criteria in the table above); do not fold into the M5 mainline; the first acceptance criterion on every implementation card is always "Do not change the budget, do not use `--force`, do not touch the production site".

---

## 7. Card scope

| Item | Conclusion |
|---|---|
| Product code | **0 changes** (`src/**`, `packages/*/src/**`, `apps/**` unchanged) |
| Budget / gate | No budget values or gate scripts were changed; `gates:all` rerun: see §8 |
| Production Site | `deploy.yml` not triggered (only `workflow_dispatch`) |
| No package published | No publish executed; `@marxchou/dogeared-ui` still returns registry 404 |
| Others' workspace | `packages/ui/` 4 files + `scripts/release/{lib,verify-guards}.mjs` + `scripts/gates/verify-package-boundary.mjs` = **7 uncommitted files** total (M5-8 appears to be in progress concurrently); this card did not touch, stage, or commit them. **The gate result for §8 was run on this dirty tree** (9/9 PASS), and does not represent a clean tree — before commit, M5-8 must close it out and rerun |

---

## 8. Evidence and reproduction

```bash
cd zcblog-v2

# 1) Budget and headroom (all §1.1 numbers in this file come from this command)
python3 scripts/gates/perf-budget.py dist

# 2) Gate (must still PASS and have unclassified=0 after adding the review document)
node scripts/gates/verify-overlay.mjs          # → RESULT PASS classified=… unclassified=0

# 3) Visual baseline size
find e2e/__screenshots__ -name '*.png' | wc -l   # → 144（72 mac + 72 linux）

# 4) e2e test count
grep -c "test(" e2e/*.spec.ts | awk -F: '{s+=$2} END {print s}'   # → 260

# 5) PWA precache entries
grep -o 'url:"[^"]*"' dist/sw.js | wc -l         # → 76

# 6) This card's forensic probes (JS chain / HTML composition / referenced image sizes)
python3 <workspace>/probe.py dist
python3 <workspace>/probe2.py dist
```
