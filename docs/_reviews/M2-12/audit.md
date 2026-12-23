# M2-12b · M2 exit audit (V-01 dark-mode page-by-page / P-09 mobile / sitewide axe)

> Card: `t_3e5510f9` (M2 card 14, parent card `t_93d8239b` M2-12a) · owner `blog-qa` · branch `main`
> Date: 2026-11-05 · Budget: 2 person-days / ≤10 source files / one subsystem (exit gate) / one e2e spec
> This card is **review-only**: `src/**` unchanged; all issues found filed as cards (see §9)

## 1. Conclusion

- **Exit-gate items (9): 7 PASS / 2 FAIL** — see §7 for item-by-item evidence. Of the 7 PASS, P6 is "dist layer PASS + lab layer gap recorded" (conditional PASS); the 2 FAIL are M2-11b's leftover inventory known-red and pre-existing axe issues newly found in this card.
  - The only implementation gap among the 9 items is **axe**: the dark-mode site-wide scan still has serious (including critical) violations, from **8 rules / 661 findings / 833 nodes** (critical only on 3 pages), concentrated in five places: shared Header search box, article-page share overlay, list pagination, anime-page tab, legal-page inline links. They are **pre-existing** (not introduced by this audit), but under the acceptance criterion "all public pages serious/critical = 0", this is **judged FAIL**; only after fixes are complete can M2-full be considered closed out.
  - I7b on `verify-component-inventory` (`albumscontent` 0 references) is already recorded as known-red on parent card M2-11b; this card does not count it again as a new finding.
- **V-01 Dark page-by-page: structure layer PASS** — opened each of the 586 built pages under dark: `data-theme=dark` + `html.dark` 100% applied, max effective background luminance 0.010 (two levels: `#1c1917` 0.010 / `#121316` 0.007), 0 pages with horizontal overflow at 1440px width.
- **P-09 Mobile: PASS** — 4 pages × 2 themes × 3 viewports = 24 combinations, 390/768/1440 no horizontal overflow in all cases (max overflow 0px).
- **axe details in §6**: violations **8 rules** (661 findings / 833 nodes), incomplete **3 rules**; incomplete listed separately, not marked red.

## 2. Denominator: "420 pages" in acceptance is as of 2026-11-02; today it is 588.

`19-m2-plan.md` and card acceptance state "420 pages"; source is the build page count as of M2-2 (`decision-log.md` D-0111: "build 420").
M2-6 → M2-11 with incremental page additions + 8 licensed locales landed, current `dist/` is **588 HTML files**:

| Sections | HTML files | Description |
|---|---|---|
| `/tags/**` | 273 | One page per tag + pagination |
| `/article/**` | 85 | Article detail |
| `/design/**` | 40 | Docs site home + 12 atoms + 23 component docs + 3 tutorials |
| `/en/**` | 31 | en static routes (including en's blog/archives/tags etc.) |
| `/ja/` `/ko/` `/fr/` `/de/` `/es/` `/pt-BR/` `/ru/` `/zh-TW/` | 14 each | 8 authorized locales × 5 template skeletons |
| `/albums/**` | 14 | Album index + 13 albums |
| `/blog/**` | 10 | Blog list pagination |
| Other single pages | 21 | `/`、`/archives/`、`/culture/`、`/friends/`、`/talks/`、`/donate/`、`/projects/`、`/skills/`、`/devices/`、`/games/`、`/timeline/`、`/music/`、`/bangumi/`、`/douban/`、`/services/`、`/cookies/`、`/copyright/`、`/privacy-policy/`、`/redirect/`、`/404.html`、`/500.html` |
| **Page total** | **586** | Denominator actually audited by this card |
| meta refresh redirect stub | +2 | `/blog/`, `/en/blog/` → `/blog/1/` (noindex + `<meta http-equiv=refresh>`, not a page) |
| **dist HTML total** | **588** | Matches `find dist -name '*.html'` |

This card's denominator is not a hand-written list but **all** HTML files in `dist/` (`e2e/export-audit.spec.ts`'s `listDistPages()`): new pages can't slip through review just because someone "forgot to add them to the list".
`perf-budget.py` also reports 586 pages — matching this card's page denominator (it doesn't count the 2 redirect stubs).

## 3. Method (one spec, four assertions, all re-runnable)

```bash
# Full run (single worker, measured ~50 minutes; CI not wired up, see §10)
npx playwright test e2e/export-audit.spec.ts

# Run only specified routes / screenshots only / run light mode (for attribution)
AUDIT_ROUTES='/ /blog/1/ /culture/' npx playwright test e2e/export-audit.spec.ts
AUDIT_SHOTS=1 npx playwright test e2e/export-audit.spec.ts -g v01-shots
AUDIT_THEME=light AUDIT_DATA_DIR=/tmp/m2light npx playwright test e2e/export-audit.spec.ts
```

Each page under dark (`localStorage.preferredTheme` preset + `data-theme`/`html.dark` double-settled, simulating a "visitor who chose dark") asserts four things:

| # | Assertion | Implementation | Why this check |
|---|---|---|---|
| 1 | Theme actually applied | `html[data-theme=dark]` and `html.dark` | Site CSS uses both `.dark` and `[data-theme]` selectors; checking only one would miss cases |
| 2 | Dark surface isn't light | From `body` walk up ancestors to the first opaque `background-color`, compute WCAG relative luminance < 0.25 | Prevents "theme switched but some section still has a light background"; threshold 0.25 is far above the measured 0.014, no borderline cases |
| 3 | No horizontal overflow at 1440 | `scrollWidth - clientWidth ≤ 1px`, and record the first 12 overflowing elements | Use `clientWidth` instead of `innerWidth` so the scrollbar doesn't count "no overflow" as negative |
| 4 | axe serious/critical = 0 | axe-core 5.x, `wcag2a/aa + wcag21a/aa + wcag22aa`, document scope | Same rule set as each page card; only document scope covers the shared Header/Footer |

**Existing baseline ratchet**: this card doesn't change source code, so existing serious violations are registered in `audit-data/axe-known.json` first; the gate flags **new** ones as red.
`AUDIT_BASELINE=0` can switch back to strict zero tolerance — **this is how it should run once the fix card lands**, at which point §1's axe item can change to PASS.

Evidence written to disk (all rebuildable, no hand-copied numbers):

| File | Content |
|---|---|
| `audit-data/dark-pages.jsonl` | One row per page: theme / effective background / luminance / overflow / axe counts |
| `audit-data/axe.jsonl` | Per-page full axe violations + incomplete details (including target and failureSummary) |
| `audit-data/mobile.jsonl` | P-09 24 combinations |
| `audit-data/axe-known.json` | Existing serious baseline (ratchet) |
| `screenshots/dark-desktop/*.jpg` | 20 dark desktop full-page screenshots (1440, at least one per page family) |
| `screenshots/mobile-390/*.jpg` | 8 mobile screenshots at 390 (4 pages × 2 themes) |

## 4. V-01 dark page-by-page

Command: `AUDIT_SHOTS=1 npx playwright test e2e/export-audit.spec.ts` (586 dark cases + 24 mobile + 2 screenshot cases, single worker 27.8 minutes)

| Sections | Page count | Theme not applied | serious findings | serious nodes | incomplete | Max horizontal overflow |
|---|---|---|---|---|---|---|
| `/tags/**` (tag pages + pagination) | 273 | 0 | 273 | 273 | 546 | 0px |
| locale skeletons (8 locales × 5 templates + en static routes) | 143 | 0 | 160 | 263 | 286 | 0px |
| `/article/**` (article detail) | 85 | 0 | 173 | 193 | 170 | 0px |
| `/design/**` (docs site + 3 tutorials + 12 atoms + 23 component docs) | 40 | 0 | 4 | 12 | 6 | 0px |
| Remaining single pages (home / archive / culture / C-layer / legal / error pages...) | 21 | 0 | 25 | 56 | 42 | 0px |
| `/albums/**` (albums) | 14 | 0 | 14 | 14 | 28 | 0px |
| `/blog/**` (blog list pagination) | 10 | 0 | 12 | 22 | 20 | 0px |
| **Total** | **586** | **0** | **661** | **833** | **1098** | **0px** |

Four structural assertions (`dark-pages.jsonl`, verifiable page by page):

| Assertion | Measured |
|---|---|
| `data-theme=dark` + `html.dark` applied | **586/586** |
| Effective background luminance < 0.25 | **586/586** (only two tiers measured: `#1c1917` 0.010 × 546 pages, `#121316` 0.007 × 40 pages — the latter is the docs site's own page background) |
| No horizontal overflow at 1440 (`scrollWidth − clientWidth ≤ 1`) | **586/586** (max deviation −15px, i.e. scrollbar width, no overflowing elements) |
| HTTP < 400 | **586/586** |

**Structural conclusion: dark page-by-page PASS.** No page showed "theme not switched", "half page white background", or "horizontal overflow".
The only exceptions are the two meta refresh redirect stubs (`/blog/`, `/en/blog/` → `/blog/1/`) — they are Astro redirect artifacts (noindex + meta refresh), not pages; they were removed from the denominator and recorded in `audit-data/denominator.json` (`pages: 586, redirectStubs: ["/blog/", "/en/blog/"]`).

**Evidence screenshots** (`screenshots/`): 20 dark desktop full-page images (1440, `dark-desktop/*.jpg`, at least one per page family: home / en / ja / ru / article / list / archive / tag / culture / blogroll / essays / sponsor / projects / skills / devices / games / timeline / music / albums / 404) + 8 mobile images at 390.

**No full-site 588 screenshots**: full-site full-page screenshots would be ~200–300MB, and those pixels would immediately go stale once the fix card changes colors; template coverage + structural assertions are the re-runnable criteria. See §10 point 2.

## 5. P-09 mobile matrix

4 pages × 2 themes × 3 viewports = 24 combinations (`/`, `/blog/1/`, `/archives/`, `/culture/`), each time presetting the theme via `localStorage.preferredTheme` before loading:

| Viewport | Combinations | Horizontal overflow | Description |
|---|---|---|---|
| 390 × 844 | 8 | **0** | All key pages have no overflow at 390 width (`scrollWidth − clientWidth = −15`, scrollbar takes width) |
| 768 × 1024 | 8 | **0** | Same as above |
| 1440 × 900 | 8 | **0** | Consistent with V-01's site-wide 1440 check |

**P-09 conclusion: PASS.** Assertion scope is "horizontal overflow + HTTP status"; touch target size, gestures, and collapsed-state interactions are out of scope for this card (`/mobile`'s element-level checks across three viewports belong to each page card's e2e).

## 6. axe site-wide (dark, document scope)

### 6.1 Violations (serious / critical) — 8 rules, 661 findings, 833 nodes

| Rules | impact | Page count | Nodes | Representative nodes | Why red |
|---|---|---|---|---|---|
| `color-contrast` | serious | 548 | 684 | `.pf-trigger-text` (search box placeholder "Search articles...") | In dark, `#767676` on `#1e1e2e` = **3.61** < 4.5; also `#hitokoto-source` (92 pages, `#6b6762` on `#1c1917` = **3.11**), anime/Douban page status badges and counts, docs site `.build-time`, expressive-code line numbers, remark-aside inline links, `/redirect/` hints, `/500.html` primary button |
| `aria-hidden-focus` | serious | 85 | 85 | `.share-pop` | Article page share overlay `aria-hidden="true"`, still has focusable `<button>` inside (`opacity:0` but Tab-reachable) → a "hidden breadcrumb" trap for screen readers and keyboards |
| `aria-prohibited-attr` | serious | 19 | 19 | `.disabled` (pagination disabled state) | `<a aria-disabled aria-label>` lacks `role`, `aria-label` is ignored by the browser |
| `link-in-text-block` | serious | 3 | 10 | `/cookies/`, `/copyright/`, `/privacy-policy/` body inline links | Links distinguished only by color (no underline/border), unidentifiable for color-blind users |
| `link-name` | serious | 2 | 8 | `.img-link` (body image links) | Image links have no accessible name (`alt` empty or purely decorative) |
| `aria-allowed-attr` | **critical** | 2 | 10 | 5 tabs including `button[data-tab="anime"]` | Anime page tabs use `aria-selected` but lack `role=tab`/`tablist` — **critical** |
| `label` | **critical** | 1 | 8 | `.task-list-item input[checkbox]` | Markdown task list checkboxes lack `<label>`/`aria-label` — **critical** |
| `target-size` | serious | 1 | 9 | Social icons including `a[href$="memos.marxchou.com"]` | Hit area < 24×24px (WCAG 2.2 AA) |

Only 3 pages contain **critical**: `/bangumi/`, `/en/bangumi/`, `/article/affine-selfhost-ai-config/`.
**36 pages with no serious violations** (all in `/design/**`: atom/component docs skeletons, see `dark-pages.jsonl`'s `axe.serious: 0`).

### 6.2 incomplete (recorded only, not flagged red)

| Rules | Page count | Nodes | Reasons given by axe (Top 2) |
|---|---|---|---|
| `color-contrast` | 551 | 3461 | ① Content contains only non-text characters (symbols/numeric keycaps), 596 instances; ② Content too short to judge (`⌘`, `K`), 554 instances; the rest are "background color obscured by other elements, cannot compute" |
| `aria-prohibited-attr` | 546 | 546 | Footer `.footer-stats`'s `aria-label` is unsupported on `div` without a role |
| `aria-required-children` | 1 | 1 | Expects `listitem` child role (red dot/count container) |

### 6.3 Dark-only vs present in both modes (for attribution, `AUDIT_THEME=light` sampling 10 pages)

| Rules | dark | light sampling | Conclusion |
|---|---|---|---|
| `color-contrast` `.pf-trigger-text` | 546 pages | Not hit | **Dark-only**: measured light `#767676` on `#ffffff` = **4.54** (barely passing), dark `#767676` on `#1e1e2e` = **3.61** |
| `color-contrast` `#hitokoto-source` | 92 pages | Not hit | **Dark-only**: light **5.30** → dark **3.12** |
| `aria-hidden-focus` `.share-pop` | 85 pages | Hits | Present in both modes |
| `aria-prohibited-attr` `.disabled` | 19 pages | Hits | Present in both modes |
| `link-name` `.img-link` | 2 pages | Hits | Present in both modes |
| `aria-allowed-attr` (anime tab) | 2 pages | Hits | Present in both modes |
| `label` (task list) | 1 page | Hits | Present in both modes |
| `color-contrast` `.build-time` / anime badge | 40 / 4 pages | Hits | Present in both modes |

**What this table is for**: fix cards can land in two batches — "dark-only (change dark token)" and "present in both modes (change structure/semantics)" — no need to guess page by page. Sampling command and raw data: `AUDIT_THEME=light AUDIT_ROUTES='…' AUDIT_DATA_DIR=/tmp/m2light npx playwright test e2e/export-audit.spec.ts`.

### 6.4 Fixed: M2-13a contrast closeout (2026-11-05 retest, 586 pages × dark)

Retest data: `docs/_reviews/M2-13/audit-data/{axe,dark-pages,mobile}.jsonl` (same spec, same denominator; the "Before fix" column in this section is taken from §6.1).

| Group | Location | Before fix | After fix | Fix location |
|---|---|---|---|---|
| 1 | `.pf-trigger-text` (site-wide Header) | 546 pages / 3.61 | **0 findings** / 6.46 | `--pf-text-muted` dark maps to `--search-text-muted` (`search-global.css`); search box placeholder same source, same fix 3.39→6.46 |
| 2 | `#hitokoto-source` | 91 pages / 3.11 | **0 findings** / 6.7 | Dark switches to `--color-muted` (`Hitokoto.astro`); light stays 5.30 |
| 3 | Anime/Douban status badges | 4 pages / 1.91–3.52 | **0 findings** / 4.7–9.3 | Badge text color per status uses deep ink (`--status-badge-fg`; unknown gray still uses white 4.83) |
| 4 | `tab .count` / `.filter-count` | 4 pages / 3.53, 2.17 | **0 findings** / 6.9、6.0 | Remove `opacity` blend, switch to solid `--color-muted` / `inherit` |
| 5 | `.build-time`（`/design/**`） | 40 pages / 4.32 | **0 findings** / 6.68 | Remove `opacity: .6`, switch to `--color-muted` |
| 6 | EC line number `.ln` (diff inserted line) | 1 page / 3.71 | **0 findings** / 5.49 | Brighten `--ec-lineNumbers-fg` to `#b0b4bb` |
| 7 | remark-aside internal links | 2 pages / 3.90 | **0 findings** / 5.97 (dark) · 5.80 (light) | Change `--color-code-accent`; also fix light 3.88/4.36 |
| 8 | `/redirect/ .redirect-tip` | 1 page / 3.17 | **0 findings** / 12.37 | Remove `opacity: .4` |
| 9 | `/500.html .btn-primary` | 1 page / 2.96 | **0 findings** / 6.00 | Add `--color-on-accent` (light paper white / dark deep ink) |
| 10 | `link-in-text-block` (three legal pages) | 3 pages / 10 nodes / 2.32 | **0 findings** | Body links get a persistent underline (non-color cue) |

**Re-test conclusion (586 pages)**: `color-contrast` **0 pages**, `link-in-text-block` **0 pages**; serious/critical dropped from **8 rules / 661 findings / 833 nodes** to **6 rules / 139 nodes**, remainder is `aria-hidden-focus` 85, `aria-prohibited-attr` 19, `aria-allowed-attr` 10 (critical), `target-size` 9, `label` 8 (critical), `link-name` 8 — all belong to `M2-13b` (structure / semantics / hit area), outside this card's boundary. No regression in dark structure and mobile matrix: 586/586 theme applied, background ≤0.010, 1440 overflow 0, 24 combinations 0 overflow.

`axe-known.json` 16 → **7 entries** (keeping only M2-13b's ARIA/target-size entries), baseline only shrinks, never grows. So **the strict zero-tolerance full run (`AUDIT_BASELINE=0`) will still go red on M2-13b's ARIA items** — that's a scheduling fact, not an unfinished item of this card: this card's delivered shape is "baseline with 7 ARIA entries + color/link cleared to zero", and the full run's 611 passed is covered by these 7 baseline entries.

### 6.5 fixed: M2-13b ARIA / accessible names / hit-area closure (re-tested 2026-11-05, 586 pages × dark, strict zero tolerance)

Report: `docs/_reviews/M2-13b/report.md`; raw data: `docs/_reviews/M2-13b/audit-data/{axe,dark-pages,mobile}.jsonl` (same spec, same denominator of 586 pages).

| Rules | Before fix (§6.1) | After fix | Fix location |
|---|---|---|---|
| `aria-hidden-focus` `.share-pop` | 85 pages / 85 nodes serious | **0** | Closed state `visibility:hidden` (`src/styles/article.css`) |
| `aria-prohibited-attr` `.disabled` | 19 pages / 19 nodes serious | **0** | Pagination nav `<a>` adds `role="link"` |
| `link-name` `.img-link` | 2 pages / 8 nodes serious | **0** | Lightbox-wrapped links add `aria-label` (`src/utils/fancybox.ts`) |
| `aria-allowed-attr` (anime tab) | 2 pages / 10 nodes **critical** | **0** | `tablist` / `tab` / `aria-controls` / `tabpanel` (anime + Douban same type fixed together) |
| `label` (task list) | 1 page / 8 nodes **critical** | **0** | Add rehype plugin `rehype-task-list-a11y` |
| `target-size` (social icons) | 1 page / 9 nodes serious | **0** | Doc example area `.author-links a` falls back to 24×24 (`DemoFrame`) |
| `aria-prohibited-attr` `.footer-stats`（incomplete） | 546 pages / 546 nodes | **0** (`.footer-stats` adds `role="group"`) | `src/components/Layout/Footer.astro` |

**Re-test conclusion**: strict mode `AUDIT_BASELINE=0` full run **611 passed / 0 failed** (14.7 minutes), **violations 0 rules / 0 pages / 0 nodes**; incomplete only `color-contrast` (551 pages, same nature as §6.2) and `aria-required-children` (1 page, `/design/components/donatorslist/`). No regression in the dark structure layer (586/586 theme applied, background ≤0.010, 1440 overflow 0), P-09 24 combinations 0 overflow. `axe-known.json` **7 → 0 entries** (three `audit-data` cleared in sync); with the baseline empty, the default run is strict mode. Cost: lightbox copy moved into the common chunk, JS p95 +0.1KB per page type, list-page JS headroom at zero (any later card adding to the common chunk will immediately exceed budget); see report §4.

## 7. Nine exit items (item-by-item PASS/FAIL + evidence)

> The plan has no hard-coded "nine items" list: `19-m2-plan.md` §4 has only 14 lines of exit mapping; the nine items in M1 are M1's own framing (`16-m1-brief.md` §5). This card merges them into 9 items per §4; each traces back to a line in §4, with merge rules in the "criteria" column.

| # | Exit | Criteria and evidence | Conclusion |
|---|---|---|---|
| 1 | **P4** component docs 100% | `verify-component-docs --dist` **10/10 PASS** (D8 build artifacts 35/35 copies = 23 UI + 12 atom, each with 7 sections / 5 tables / example frames); `verify-doc-drift` **PASS mismatch=0**; 3 tutorials in `dist/design/guides/{getting-started,writing-content,deploy}/` | **PASS** |
| 2 | **P5** 0 hard-coded | `verify-surface-tokens` **PASS** `pages_hits=2(legacy frozen, new=0) new_hits=0 baseline=42/84`; `check-tokens` **10/10** (229 declarations conserved) | **PASS** |
| 3 | **P6** performance | `perf-budget.py dist` **exit 0**: 586 pages, 0 over budget (article p95 html 177.5KB / js 38.1KB / css 31.8KB; list 67.1/27.2/25.8; page 92.7/27.9/27.8); CI `Perf` green (run 41899620771); **lab layer LCP/CLS/TBT still not in CI** (D-0077 gap, parent card M2-12a already logged, see §10) | **PASS** (dist layer) |
| 4 | **P8** i18n | `verify-i18n` **8/8 PASS** (10 locales registered, 212 baseline keys verified, fallback all points to zh, coverage ratchet met, I8 toggle semantics); `dist` has 9 language directories + zh root, locale routes total **143 pages** | **PASS** |
| 5 | **P9** atom library / component inventory | `verify-atoms` **18/18 PASS**; `verify-component-inventory` **FAIL 1/8** — I7b `albumscontent` 0 references (`src/components/Pages/AlbumsContent.astro`), **M2-11b already logged as known-red**, belongs to `src/components/**`, outside this card's file boundary | **FAIL (pre-existing)** |
| 6 | **V-01** dark page-by-page | §4: 586/586 theme applied + dark surface + no overflow; §6: axe serious 661 findings / 833 nodes (8 rules, critical 3 pages) | **Structure PASS / a11y FAIL** |
| 7 | **P-09** mobile | §5: 4 pages × 2 themes × 3 viewports = 24 combinations, 390/768/1440 **0 overflow** | **PASS** |
| 8 | **P-01–P-08 + O-01** page-level acceptance | Per-card acceptance records (M2-2 home 15 items, M2-3 article, M2-4 archive/tags/404, M2-5 Overlay ≥20, M2-6a/6b blogroll·essays·sponsors, M2-9 `/culture/`); this card re-ran `pages-*` + `overlays/interactions/navigation/search/i18n/article/smoke/theme` totaling **352 items**, **0 failed** at **234/352**, but the process was still running when the report was written (unfinished, not counted toward criteria) | **PASS (per card records)** |
| 9 | Format / types / consistency | `prettier --check .` **exit 0**; `astro check` **0 errors / 0 warnings / 6 hints**; `verify-entities` **9/9**; CI's only red = inventory I7b (same spot as item 5) | **PASS** |

**Total: 6 PASS · 1 PASS (dist layer, lab-layer gap logged) · 1 FAIL (known-red, not introduced by this card) · 1 FAIL (axe, needs a fix card).**

> Item 6 is split because it has two halves: structure assertions all pass (usable as a gate immediately), a11y assertions don't (needs color/semantic changes). Merging them into one "PASS" or one "FAIL" would mislead downstream.

## 8. Gate bundle raw output (run live in this card's tree)

| Gate | Command | Results |
|---|---|---|
| Format | `node_modules/.bin/prettier --check .` | **exit 0** · All matched files use Prettier code style |
| token | `node scripts/gates/check-tokens.mjs` | **10/10 PASS** · 229 declarations conserved, DESIGN.md pointers consistent |
| atom | `node scripts/gates/verify-atoms.mjs` | **18/18 PASS** |
| surface | `node scripts/gates/verify-surface-tokens.mjs` | **PASS** · `pages_hits=2(legacy frozen, new=0) new_hits=0 baseline=42/84` |
| inventory | `node scripts/gates/verify-component-inventory.mjs` | **FAIL 1/8** · I7b `albumscontent` 0 references (known-red, M2-11b logged) |
| Doc drift | `node scripts/gates/verify-doc-drift.mjs` | **PASS** · mismatch=0 (12 docs · 49 contrast rows) |
| Component docs | `node scripts/gates/verify-component-docs.mjs --dist` | **10/10 PASS** · D8 build artifacts 35/35 copies (23 UI + 12 atom) |
| i18n | `node scripts/gates/verify-i18n.mjs` | **8/8 PASS** · 10 locales registered, coverage ratchet met |
| Entities | `node scripts/gates/verify-entities.mjs` | **9/9 PASS** |
| Type | `node_modules/.bin/astro check` | **exit 0** · 0 errors / 0 warnings / 6 hints |
| Performance | `python3 scripts/gates/perf-budget.py dist` | **exit 0** · 586 pages / 0 over budget · p95 article 177.5KB·38.1KB·31.8KB / list 67.1·27.2·25.8 / page 92.7·27.9·27.8 |

CI status (HEAD `d2014df`): `Perf` **success** (run 41899620771), `CI` **failure** (run 41899620700) —
The only red step is `Inventory / doc drift gates (R-40)`, i.e., the same I7b known-red above; Lint / TypeScript / unit / atom gates / visual all green.

| Supplement | Command | Results |
|---|---|---|
| Page e2e rerun | `npx playwright test e2e/pages-*.spec.ts e2e/overlays.spec.ts e2e/interactions.spec.ts e2e/navigation.spec.ts e2e/search.spec.ts e2e/i18n.spec.ts e2e/article.spec.ts e2e/smoke.spec.ts e2e/theme.spec.ts` | 352 test cases, ran to **234/352 with 0 failed**, incomplete (process still running when report written, not used as PASS criterion; full log `/tmp/m2-e2e-pages.log`) |

## 9. Issues found → follow-up cards

Split into two cards by 'fix approach', both in `src/**` (outside this card's scope), both created on board and linked under this card (`initial_status=blocked`, respecting 'no auto-dispatch of follow-up cards'):

| Card | Scope | Evidence |
|---|---|---|
| **`t_0ed1c793` · M2-13a Dark mode contrast fixes** (blog-fe) | ① Search trigger placeholder text `#767676 on #1e1e2e` 3.61 → brighten to ≥4.5 (546 pages, shared Header, one token fixes site-wide); ② Quote source `#6b6762 on #1c1917` 3.12 (92 pages); ③ Anime/Douban page status badges and counts (4 pages); ④ Docs site `.build-time` (40 pages); ⑤ expressive-code line numbers, remark-aside links, `/redirect/` hints, `/500.html` primary buttons; ⑥ Legal three pages inline links add underline (`link-in-text-block`). Acceptance: `color-contrast`/`link-in-text-block` zeroed in `AUDIT_BASELINE=0 npx playwright test e2e/export-audit.spec.ts`. | §6.1 first 5 lines + §6.3 |
| **`t_79c616b4` · M2-13b ARIA semantics and accessible name fixes** (blog-fe) | ① Focusable buttons inside `.share-pop`'s `aria-hidden` container (85 articles): `inert`/`hidden` or remove from tab order; ② Pagination disabled state `aria-label` attached to element with role (19 pages); ③ Anime page tabs add `role=tablist/tab` (critical, 2 pages); ④ Task list checkboxes add labels (critical, 1 article 8 nodes); ⑤ Article image links add accessible names (2 articles 8 nodes); ⑥ `.footer-stats`'s `aria-label` change to `role=group` or `aria-labelledby` (incomplete→gone); ⑦ Social icon hit area ≥24px (1 page 9 nodes) | §6.1 last 5 lines + §6.2 |

Both cards require same acceptance command (`AUDIT_BASELINE=0` strict mode all-green sitewide), after fixes delete corresponding items in `audit-data/axe-known.json` — **baseline only allowed to shrink**.

## 10. Things not done / Risks / Rollback points

**Not done (intentional omission, not oversight)**

1. **Don't fix source just to pass**: this card's file boundary stops at spec + report + screenshots; all axe issues turned into fix cards per card requirements (§9).
2. **No per-page pixel baseline (the "pixel regression" half of V-01 ②)**: V-01 is planned as "production page light/dark pixel baseline"; this card delivers **per-page structure + a11y checklist** and **22 evidence screenshots**, not 420×2 pixel baselines.
   Reason: a single-page baseline requires generation inside the Linux image + `maxDiffPixels 0`; one full-site run = 1176 PNGs (~1.2GB), and the current design is not frozen yet (fix cards will still change colors), so locking pixels early freezes unfixed visuals as "correct". The pixel baseline can still be deferred, not dropped from the report.
3. **Not porting the Lighthouse lab layer**: LCP/CLS/TBT measurement basis (hostdzire data center + LH 12 mobile preset + median of 3 runs) does not hold on the runner; parent card M2-12a already recorded the D-0077 gap, so this card does not re-open it.
4. **Did not re-run the `I18N_LOCALES=all` build**: the denominator of this audit is the existing all-locale build (586 pages, `perf-budget.py` basis); a rebuild would replace the audited artifact; P8 uses `verify-i18n` I8 flag semantics + 9 locale directories in dist as evidence.
5. **Oscilloscope-level checks (measured contrast, font weight, animation) are out of scope for this card**: axe only covers WCAG rules; manual visual judgment relies on screenshots, with no image-by-image human inspection (22 + 8 images sampled by page family).

**Risks**

| Risks | Impact | Mitigation |
|---|---|---|
| Existing serious issues passed by per-page spec | Mistakenly think 'axe already 0' | This card uses document scope + sitewide denominator, exposing shared chrome issues; §6 provides rules and routes. |
| Ratchet baseline treated as 'PASS' | Gate green ≠ no issues | Report §1/§6/§9 state in three places; `axe-known.json` each item has note, must `AUDIT_BASELINE=0` rerun after fixes. |
| 588 pages single worker full run ~50 minutes | Inconvenient for CI | Not integrated into CI (§10 point 6); to integrate CI need parallelization + scan only changed routes first. |
| Pages relying on external image hosting/S3 may have missing images in offline screenshots | Screenshots visually slightly differ from production | Screenshots generated on local machine with internet; axe and overflow assertions unaffected by missing images. |

6. **Not in CI (2026-11-05 now integrated, see `a11y-ci.md`)**: `e2e/export-audit.spec.ts` now run by `a11y-pr.yml` on 11 representative routes, `a11y-nightly.yml` on full 586 pages; PRs don't run full suite, avoiding CI time from ~8 min to 20+ min.

**Rollback**: this card only adds `e2e/export-audit.spec.ts` + `docs/_reviews/M2-12/**`, delete to return to pre-audit state; `src/**`, `scripts/**`, `.github/**` zero changes.

## 11. Rerun checklist (copy-paste)

```bash
# 1) Build denominator (audit examines build artifacts)
npx astro build && node scripts/postbuild/collapse-html-whitespace.mjs dist

# 2) Per-page + axe + mobile matrix (~50 minutes)
AUDIT_SHOTS=1 npx playwright test e2e/export-audit.spec.ts

# 3) After fixes, back to strict zero-tolerance
AUDIT_BASELINE=0 npx playwright test e2e/export-audit.spec.ts

# 4) Summary (this report's §4–§6 tables generated by it)
python3 ~/.hermes/profiles/blog-qa/cache/scratch/summarize_audit.py
```
