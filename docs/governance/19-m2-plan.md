# 19 · M2 Breakdown and Kickoff Plan (Scope Frozen)

> **Status**: v1.0 · Frozen 2026-11-04 · Author: `blog-pm` (Card `t_b46a12ed`)
> **⚠️ Partially superseded by `20-m2-resplit.md` (D-0112, 2026-11-04)**: M2-6–M2-12 have been reorganized by subsystem into 14 cards; this file is retained for M2-0–M2-5 and as the original scope record; card granularity/id follows `20`.
> **Upstream**: `12-product-charter.md` §6 M2 / §5 P4–P6·P8·P9 / §9 risk; `18-stitch-coverage.md` §5; `13-package-boundaries.md`; `14-feature-parity.md`; `decision-log.md` D-0101 / D-0107; `_reviews/M1-5-gate.md`, `_reviews/M1-6-atom-docs.md`
> **Downstream**: 12 M2 cards on board `blog2` (§10 has the id mapping). During execution, only changes per §9 are allowed.
> **Summary**: M2 = **11 implementation cards + 1 exit gate card**, WIP=1, serial execution; close the reading path first (P-01–P-04 + O-01), then move to module pages and the C layer, and finally wrap up docs site / i18n / performance gate.

---

## 0. Conclusion first

1. **12 cards, not 20+.** 33 Stitch screens collapse to 11 page targets (`18` §1); this plan splits by "page pattern + data shape", not by screen file; the three pages P-05–P-07 share one "built-in product page + data adapter" pattern and merge into one card; the C layer splits into two cards by data shape (static entity / time series + media).
2. **Two adjustments to sequencing and charter recommendations**; rationale is in the "Dependency" column of each card in §3:
   - O-01 is not listed alongside P-01–P-04; it comes after the P0 batch: share sheet mounts on the article page, search mounts on the page shell; finalize the host page first.
   - Layer C comes before P-08: `/culture/` is the aggregation entry point; building an aggregation page when the music/timeline routes do not exist only creates dead links.
3. **Three definitions must be frozen first** (already recorded in D-0108):
   - "64 atoms" has no on-disk list in M1 (D8 not delivered). M2 changed to **reconstruct the list from existing source code**, P9 criterion = 100% of list entries have docs + 0 dependency-prohibition violations, **64 is not a KPI** (consistent with `14` §3-3).
   - P8 "10 locale build" = **build passes for 5 skeleton routes × 10 locales + fallback**, not 10 full-site page sets (full manual translation is not in M2, see §6).
   - P6's LCP 2.0s is an **absolute target**, not a CI red gate; CI uses D-0077's per-page threshold (3.2/3.8/3.8/3.2/2.8s), with 2.0s recorded as a gap.
4. **The biggest scope risk is not "too many cards"** but that 9 of the 12 cards touch the same set of shared files (`src/styles/`, `src/config/ui.ts`, `BaseLayout`, `package.json`, `ci.yml`). §7 provides the file ownership matrix and out-of-bounds criteria.

---

## 1. Frozen boundaries

### 1.1 In scope

- 12 cards covering: P-01–P-08, O-01, 7 C-layer pages, 23 UI component docs, 3 tutorials, 10 locale skeletons, performance CI, M2 exit audit.
- Each card ≤5 person-days; serial dependency (§2), only one `running` at a time.
- All cards share §3.0's page-level acceptance definition and §6's standard gate bundle.

### 1.2 Out of scope (explicitly excluded in this phase)

| # | Excluded | Reason / Where it goes |
|---|---|---|
| 1 | npm publish, Changesets, package splitting | M4; `13` §1 failed the four-question decision check |
| 2 | Paywall / encrypted-unlock modal | Wait until paid feature project approval (D-0101-2); `feature/paid-reading` branch remains unmerged |
| 3 | Svelte 5 / Any new UI framework | Charter §7-3; 40KB JS budget |
| 4 | Treating 64 atoms as a KPI or writing empty components just to pad numbers | `14` §3-3; P9 changed to "100% documented actual test checklist" |
| 5 | Full manual translation for 10 locales | Skeleton + zh/en manual translation only; remaining best-effort + fallback |
| 6 | Redoing 12 atom docs / `/design/atoms/` of M1-6 | Reuse directly; only incremental fixes allowed, no re-creation |
| 7 | New page types (layout experiments outside Stitch) | R-39; P-01 only select 1 from the existing 3 sets |
| 8 | Old route 301 / delete `/bangumi`, `/douban` | D-0101-3: Keep for now, M3 determines redirects |
| 9 | Full resolution of `Pages/*Content` | Resolve only the 5 P0 pages touched by this plan (§3.2); register remaining as M3 debt |

### 1.3 File Ownership Matrix (Second Layer Against R-39)

| Shared surface | Sole owner | Rules |
|---|---|---|
| `src/styles/` shared files (`reset/base/typography/layout/*`) | M2-1 | Other cards **only add** `src/styles/pages/<slug>.css` and do not modify shared files. |
| `src/layouts/BaseLayout.astro` | M2-11（i18n） | No changes to other cards; page meta via props |
| `src/config/ui.ts` Navigation | Append by card | Each card appends its own entries only; do not reorder others' entries |
| `src/pages/design/_docs/**` | M2-1 / M2-10 | Do not change structure of M1-6's 12 JSON files |
| `astro.config.mjs` | M2-10（sitemap）/ M2-11（i18n） | Serial execution; cross-card modifications prohibited |
| `package.json` / `.github/workflows/ci.yml` | M2-1 / M2-12 | Serial |
| `tokens.json` / `DESIGN.md` | **None** | No modifications within M2; use independent decisions after D-0108 |

> Out-of-bounds criterion: Upon card completion, all `git diff --name-only` must fall within the card's "file boundary"; any overflow triggers `REQUEST_CHANGES`; no "quick fixes" allowed.

---

## 2. Summary table and dependency graph for 12 cards

### 2.1 Summary Table

| # | Card | One-sentence goal | owner | Man-days | Semantic dependency | High risk | Exit |
|---|---|---|---|---|---:|---|---|---|
| M2-1 | Component list and gatekeeping baseline | Turn "completion" into a measurable checklist; close R-40/R-41; P5 ratchet (Page 0 + components: subtract only, no additions) | `blog-platform` | 3 | M1 PASS | No | P4/P5/P9 |
| M2-2 | P-01 Homepage finalization | Select 1 of 3 layouts (PO sign-off), mobile breakpoint, 0 hard-coded | `blog-fe` | 3 | M2-1 + PO layout selection | **Yes** | P-01 |
| M2-3 | P-02 Article Detail | Converge TOC/Share/Copyright/Related; no regression in behavior | `blog-fe` | 2 | M2-2 | Medium | P-02 |
| M2-4 | P-03 Archive/Tag/404 | Unify Archive+Graph+404 pages; no CLS regression | `blog-fe` | 3 | M2-2 | Medium | P-03/P-04 |
| M2-5 | O-01 Overlay group | Search/Share/Jump guard/Shortcuts/Gestures/Lightbox; Close = 0 DOM/0 requests | `blog-fe` | 4 | M2-3 | **Yes** | O-01 |
| M2-6 | P-05–P-07 Friend links/Essays/Sponsorship | Product-internalize three pages, data via adapter, complete empty state / error state | `blog-fe` | 4 | M2-2 | Medium | P-05/06/07 |
| M2-7 | C-1 Projects/Skills/Devices/Games | 4 New Display Pages + Typed Data Contract | `blog-fe` (Schema Co-sign `blog-platform`) | 5 | M2-2 | Medium | M2 Scope |
| M2-8 | C-2 Timeline/Music/Album | Time series + media pages, player loaded on demand | `blog-fe` | 4 | M2-7 | **Yes** | M2 Scope |
| M2-9 | P-08 `/culture/` Aggregation | Unified entry for Bangumi/Douban/Music, legacy routes preserved | `blog-fe` | 3 | M2-8 | Low-Medium | P-08 |
| M2-10 | P4 Documentation site | 23 UI component docs + 3 tutorials + index; reuse 12 atom docs | `blog-pm` | 5 | All component cards | Medium | P4 |
| M2-11 | i18n 10 locale skeleton | 10 locale registration + fallback + 5 template route builds | `blog-platform` | 3 | M2-10 | **Yes** | P8 |
| M2-12 | M2 Export gate | Performance CI + V-01 dark mode page-by-page + P-09 mobile + export audit | `blog-qa` | 4 | M2-11 | Medium | P6/V-01/P-09 |

Total **43 person-days (human equivalent)**. Serial agent execution (light card 0.5–1 day, heavy card 1.5–2 days wall-clock) takes approx. **15–19 working days**, within the 4-week box; see §8 for timeout signals and scope reduction order.

### 2.2 Dependency Graph

**Execution Chain (= Kanban `parents`, turning WIP=1 into a machine constraint)**

```
M2-0 t_b46a12ed
  └─ M2-1 → M2-2 → M2-3 → M2-4 → M2-5 → M2-6 → M2-7 → M2-8 → M2-9 → M2-10 → M2-11 → M2-12
```

**Semantic Dependency (actual content dependency, explaining the scheduling)**

```
M1 PASS (D-0107)
  │
M2-1 foundation ────────────────────────────────────────────────┐ (common gate for all cards)
  │                                                       │
M2-2 P-01 home (PO picks layout) │
  ├─ M2-3 P-02 post ── M2-5 O-01 Overlay │
  ├─ M2-4 P-03 archive/tags/404 │
  ├─ M2-6 P-05–P-07 three pages │
  └─ M2-7 C-1 ── M2-8 C-2 ── M2-9 P-08 /culture/          │
                                                          │
M2-2...M2-9 all finalized ── M2-10 docs site ───────────────────────┘
                                └─ M2-11 i18n
                                      └─ M2-12 exit gate
```

**Why serial, not parallel**: Both charter §7-1 and R-39 require WIP=1; more practically, due to §1.3's shared surface—`src/styles/pages/*` can be parallel, but `BaseLayout`, navigation, docs registry, and CI cannot. The serial chain removes the "who modifies shared files first" problem from the workflow.

**Why not one card per page**: P-05/P-06/P-07 follow the same pattern (built-in page + data adapter + empty state); splitting them into three cards triples the review effort. Layer C is split into two cards by data type (static entity vs. time series/media), which is more efficient than splitting by 7 pages.

---

## 3. Per-card spec

### 3.0 Page-level acceptance definition (P-01–P-08 / O-01 General)

Each page card's e2e (Playwright) must cover the following 8 items; missing one is a FAIL:

1. Route 200 (sync with en version); `404.astro` asserts 404 route.
2. Page has exactly 1 `<h1>`; no heading level skips.
3. `light` / `dark` × `390 / 768 / 1440` six-combination: no horizontal overflow (`scrollWidth <= clientWidth + 1`).
4. axe (wcag2a/aa + wcag21a/aa + wcag22aa): `serious=0 critical=0 incomplete=0`, Run Once Each for Light and Dark.
5. Keyboard: Tab Order Matches DOM; Every Focusable Element Has Focus Ring `outline-width ≥ 2px` And Color = `--color-ring-focus`.
6. `prefers-reduced-motion: reduce` Running Animations 0, Displacement < 0.5px.
7. Page-Level CLS: `PerformanceObserver` Collects `layout-shift`, Cumulative ≤ 0.05 Within 2s After Load (Article/Archive/Home).
8. New/Modified Interactions On This Page, Closed State 0 DOM Nodes, 0 Extra Network Requests (Overlay / Player / Lightbox).

Page Card Command Template (Replace `<spec>` With Card Internal Filename):

```bash
node scripts/gates/check-tokens.mjs            # 10/10
node scripts/gates/verify-atoms.mjs            # 18/18
node scripts/gates/verify-surface-tokens.mjs   # Pages 0 Hits; Components 0 New (Available From M2-1)
npx astro check                                 # 0 errors
npx astro build                                 # exit 0
npx playwright test e2e/<spec>.ts               # New/Extended Test Cases For This Card
python3 scripts/gates/perf-budget.py dist       # 0 Pages Over Budget
npx playwright test e2e/design-atoms.visual.spec.ts  # 72 Passed (Atoms Untouched)
```

---

### M2-1 · Component Inventory & Gate Foundation

| Item | Value |
|---|---|
| Goal | ① Reverse-Engineer Component Inventory From Source (12 Atoms + 23 Legacy UI + Page-Organism Debt), Freeze P9 Denominator; ② Add DESIGN.md↔Doc Drift Gate (R-40); ③ Docs a11y Into CI (R-41); ④ Turn P5 "0 Hard-coded" Into **Ratchet**: `src/pages/**` Strict 0, `src/components/**` (Non-Atom) Only Decrease, Never Increase |
| Owner | `blog-platform` (Hierarchy Classification Co-signed By `blog-design`) |
| Dependency | M1 Overall PASS (D-0107) |
| Man-days | 3 |
| High risk | No (Pure Tooling/CI; No Page Or Component Changes) |

**File Boundaries**

- Added `scripts/gates/verify-component-inventory.mjs`
- Added `scripts/gates/verify-doc-drift.mjs`
- New `scripts/gates/verify-surface-tokens.mjs` (Two-Level Criteria, See Below)
- Add `docs/surface-token-baseline.json` (existing literal baseline, reduce only, no additions)
- Add `docs/component-inventory.json` (generated artifact, checked in)
- Modify `src/pages/design/_docs/index.ts`, `src/pages/design/_docs/types.ts` (registry supports `kind: atom|molecule|ui` and slug conflict rules; **12 atom records unchanged**) 
- Modify `package.json` (`gates:inventory` / `gates:drift` / `gates:surfaces`)
- Modify `.github/workflows/ci.yml` (`test` job adds 2 node gates; `visual` job adds docs a11y two steps)
- **Do not touch**: `src/components/**`, `src/pages/**` (except `design/_docs`), `DESIGN.md`, `tokens.json`, `src/styles/**`

**Acceptance commands**

```bash
node scripts/gates/verify-component-inventory.mjs   # exit 0: 12 atoms, 23 UI, page-organism=12, duplicate slug=0
node scripts/gates/verify-doc-drift.mjs             # exit 0: 0 contrast numbers inconsistent with DESIGN.md §5.6.13-B
node scripts/gates/verify-surface-tokens.mjs        # exit 0: pages hex/rgb()/hsl()/Tailwind/whitelisted px=0; components non-atom no new additions (baseline reduce only)
node scripts/gates/verify-atom-docs.mjs             # 8/8
node scripts/gates/verify-atoms.mjs                 # 18/18
node scripts/gates/check-tokens.mjs                 # 10/10
npx astro build                                     # exit 0
npx playwright test e2e/design-atom-docs.a11y.spec.ts e2e/design-atoms.a11y.spec.ts  # 48 passed
```

**Two-level criteria for `verify-surface-tokens` (measure first, then decide; no writing 0 out of thin air)**

| Scope | Criterion | Current value (tested on 2026-11-04) |
|---|---|---|
| `src/pages/**` | hex / `rgb()` / `hsl()` = 0; Tailwind syntax = 0; px whitelist (1px/2px/media breakpoint) = 0 overflow | 0 / 0 / 0 (met, locked) |
| `src/components/**` (outside atom) | Hits must be in `docs/surface-token-baseline.json`; **adding one fails**; files touched in card must reset baseline for that file | 13 files, 80 color literals (30 6-digit hex + 40 `rgb()/hsl()` + 10 3-digit hex; legacy debt, reduce only) |
| `src/components/UI/{atom,molecule}` | Existing `verify-atoms` A2/A7 criteria, no duplicates | 0（M1-5） |

> 344 px in non-atom components, M2 not fully migrated (separate epic); gate counts component px warnings, not fails. P5 M2 scope = "page 0 hard-coded + no new components + reset on touch", full reset logged in M3.

**Evidence requirements**

1. Full stdout of above commands (not just "ran")
2. `docs/component-inventory.json` diff: 23 legacy components each with `{slug, file, layer, usage_count, doc_url, status}`; 3 name conflicts (`button/card/pagination`) slug rules: legacy uses `ui-button` / `ui-card` / `ui-pagination`, atom keeps `button` / `card` / `pagination`.
3. `docs/surface-token-baseline.json` diff: 13 files, 80 legacy items logged (file + value + type); baseline can only shorten, lengthening fails
4. Three new gate **negative tests** (temp probe branches/copies, delete after): write `#123456` in page → surface red; alter contrast in doc JSON → drift red; delete registry entry → inventory red
5. CI run URL: `visual` job shows `Docs a11y · atom docs 36 passed + atoms 12 passed`

**Do not do**

- No component docs written (23 in M2-10)
- No changes to `verify-atoms.mjs` 18 criteria (new scripts only; avoid M1 gate scope changes)
- No page-organism decomposition (count only; scope in §1.2 item 9: only P0 pages touched in plan)

---

### M2-2 · P-01 homepage final

| Item | Value |
|---|---|
| Goal | Pick 1 of the 3 Stitch homepage sets as the official version (PO sign-off), composed of M1 atoms; 3 desktop viewports + mobile breakpoint; 0 hard-coded design values |
| Owner | `blog-fe` (`blog-design` serves as visual reviewer) |
| Dependency | M2-1; **PO layout selection = manual gate; no work starts without sign-off** |
| Man-days | 3 |
| High risk | **Yes** — visual identity decision + homepage is the LCP battleground (D-0095 homepage gate 3.2s) |

**File Boundaries**

- `src/pages/index.astro`、`src/pages/en/index.astro`
- `src/components/Pages/HomeContent.astro` (if degraded into a pure template shell → dissolve into routes and delete the file in this card; `§4.4` page-organism debt -1)
- `src/components/Index/{HeroMasthead,Posts,Popular,Photos,Talk,Friends,Media}.astro`
- Added `src/styles/pages/home.css`
- Added `e2e/pages-home.spec.ts`
- **No changes**: `src/components/UI/atom/**`, `src/components/UI/molecule/**`, `tokens.json`, `DESIGN.md`, `BaseLayout`

**Acceptance commands**

```bash
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-atoms.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx astro build
npx playwright test e2e/pages-home.spec.ts            # ≥12 passed (§3.0's 8 items × theme/viewport)
python3 scripts/gates/perf-budget.py dist
npx playwright test e2e/design-atoms.visual.spec.ts   # 72 passed
```

**Evidence requirements**

- PO layout selection record (pick one of three screenshots + one-line conclusion) written into `decision-log.md` (new number), and posted in this card's comments.
- 6 screenshots (light/dark × 390/768/1440) stored in `docs/_reviews/M2-2-home/`.
- Paste the `axe serious=0 / incomplete=0`, `overflow=0`, `focus ring ok` sections from e2e output verbatim.
- Compare `perf-budget.py`'s homepage JS/CSS numbers against the M1 baseline (article page p95 34.5KB).

**Do not do**

- No new section types beyond Stitch (choose from the 3 sets; no assembling a 4th).
- No changes to the homepage SEO/meta structure (`BaseHead` untouched).
- Leave swup page-transition config untouched (fallback boundary for D-0084 / D-0092).

---

### M2-3 · P-02 article detail

| Item | Value |
|---|---|
| Goal | Unify article pages to the design system; keep TOC / share / copyright / related / reading-progress behavior; no regressions in D-0082 (TOC build-time rendering), D-0089 (progress bar), D-0090 (view count) |
| Owner | `blog-fe` |
| Dependency | M2-2 (page shell and section rhythm) |
| Man-days | 2 |
| High risk | Medium — largest behavioral surface, most historical incidents (9 of D-0070–D-0092 are on article pages) |

**File Boundaries**

- `src/pages/article/[...article].astro`、`src/pages/en/article/[...article].astro`
- `src/layouts/MarkdownLayout.astro` (layout only; no changes to `BaseLayout`)
- `src/components/Article/*.astro` (12 items)
- `src/components/Content/TableOfContents.astro`
- Added `src/styles/pages/article.css`
- Extend `e2e/article.spec.ts` + add `e2e/pages-article.spec.ts`
- **No changes**: `src/utils/**` (except pure style functions noted in the card), `tokens.json`, `DESIGN.md`

**Acceptance commands**

```bash
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-atoms.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx astro build
npx playwright test e2e/pages-article.spec.ts e2e/article.spec.ts   # ≥12 passed
python3 scripts/gates/perf-budget.py dist                            # Article page p95 ≤40KB
npx playwright test e2e/design-atoms.visual.spec.ts
```

**Evidence requirements**

- Article page JS p95 number (`perf-budget.py` output line) listed alongside the 40KB criterion.
- TOC still renders without JS (grep `toc` node in build artifacts) + e2e assertion that TOC links navigate.
- Share/copyright/related sections in 390/1440, light/dark screenshots
- Regression check: `e2e/article.spec.ts` original tests unaltered (add only, no delete/assertion changes)

**Do not do**

- No encryption unlock (D-0101-2)
- No new Markdown syntax (`14` B15 is M3)
- No reading progress throttle changes (D-0089 finalized)

---

### M2-4 · P-03 archive / tags / 404

| Item | Value |
|---|---|
| Goal | Archive (timeline + heatmap), tag index (graph), tag detail, 404 pages unified; `/archives/` CLS stays near D-0093 0 |
| Owner | `blog-fe` |
| Dependency | M2-2 |
| Man-days | 3 |
| High risk | Medium — heatmap 21KB DOM, CLS historical incident (D-0093) |

**File Boundaries**

- `src/pages/archives/index.astro`、`src/pages/tags/index.astro`、`src/pages/tags/[tag].astro`、`src/pages/404.astro`
- en corresponds to four routes
- `src/components/Pages/{ArchivesContent,TagsIndexContent,TagPostsContent}.astro`
- `src/components/UI/{Archive,Heatmap}.astro`
- Added `src/styles/pages/{archives,tags,404}.css`
- Added `e2e/pages-archives.spec.ts`
- **Do not change**: `src/utils/**` pagination/heatmap data source (render layer only)

**Acceptance commands**

```bash
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-atoms.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx astro build
npx playwright test e2e/pages-archives.spec.ts      # ≥12 passed, including CLS ≤0.05
python3 scripts/gates/perf-budget.py dist           # List page ≤28KB
npx playwright test e2e/design-atoms.visual.spec.ts
```

**Evidence requirements**

- `/archives/` CLS number (e2e `PerformanceObserver` output) vs D-0093 historical 0.168→0 comparison.
- Heatmap DOM node count (M1 baseline 3 child nodes, 21KB DOM) must not worsen.
- Tag map overflow assertion + screenshot at 390 width.
- 404 two layouts (terminal/editor) pick one record (card decision, not escalated to PO).

**Do not do**

- Do not change `/tags/[tag]` pagination URL rules (G2 contract).
- Do not merge tag map and archive into same route (`18` explicitly states P-03 are two pages).

---

### M2-5 · O-01 Overlay group

| Item | Value |
|---|---|
| Goal | Search spotlight (Pagefind) / share sheet / navigation guard / shortcut cheatsheet / gesture cheatsheet / lightbox six-piece unified into one overlay base; **closed state = 0 nodes / 0 requests / 0 initialization** |
| Owner | `blog-fe` |
| Dependency | M2-3 (share and article page) |
| Man-days | 4 |
| High risk | **Yes** — swup lifecycle is a historical minefield (D-0070/D-0071/D-0079/D-0080/D-0084/D-0092); and this is the only batch that will add client-side behavior |

**File Boundaries**

- `src/components/UI/Search.astro`
- `src/components/Article/PostShare.astro`
- `src/pages/redirect.astro`
- `src/components/Layout/{Header,Nav}.astro` (keyboard/gesture entry only)
- `src/components/Gallery/*` (lightbox reuses Fancybox)
- `src/scripts/**` (overlay behavior; if new must be <2KB gz and recorded)
- Added `src/styles/pages/overlays.css`
- Add `e2e/overlays.spec.ts`; extend `e2e/search.spec.ts`
- **Do not change**: `package.json` `dependencies` (devDependencies only), `astro.config.mjs` swup segment

**Acceptance commands**

```bash
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-atoms.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx astro build
npx playwright test e2e/overlays.spec.ts e2e/search.spec.ts   # ≥20 passed
python3 scripts/gates/perf-budget.py dist                      # Site-wide 0 pages over budget
npx playwright test e2e/design-atoms.visual.spec.ts
git diff --name-only package.json | xargs -r git diff -- package.json   # dependencies segment 0 changes
```

**Evidence requirements**

- Each overlay "closed state" evidence: `document.querySelectorAll('[data-overlay]').length === 0` + `performance.getEntriesByType('resource')` diff 0 before/after close.
- 6 overlays × 2 themes × axe: `serious=0 incomplete=0` (12 runs).
- Keyboard: `mod+k` open search, Esc close, focus returns to trigger; Tab loops in overlay; gesture cheatsheet only appears at mobile breakpoint.
- Article page JS p95 vs M1 baseline (34.5KB), increase must be ≤2KB, otherwise justify.

**Do not do**

- No encryption unlock (D-0101-2)
- Do not introduce focus-trap library (hand-write ≤40 lines, or reuse existing implementation).
- Do not change Pagefind index scope (only change modal appearance/interaction).

---

### M2-6 · P-05–P-07 links / notes / sponsors

| Item | Value |
|---|---|
| Goal | Three pages productized: layout / empty state / error state / a11y into theme; links data, Blinko data, sponsor QR codes injected via adapters, not hard-coded |
| Owner | `blog-fe` |
| Dependency | M2-2 |
| Man-days | 4 |
| High risk | Medium-high — three pages one card, largest scope; card internally batched P-05→P-06→P-07, timeout deliver P-05/P-06 first |

**File Boundaries**

- `src/pages/{friends,talks,donate}/index.astro` + en three
- `src/components/Pages/{FriendsContent,TalksContent,DonateContent}.astro`
- `src/components/UI/{FriendCard,FriendPill,EssayItem,Donate,DonatorsList,QrCard}.astro`
- Add `src/data/adapters/{friends,talks,donate}.ts` (typed + default empty data + error fallback)
- `src/config/{ui,site}.ts` (only add injection points, no marxchou private data)
- Add `src/data/adapters/__tests__/*.test.ts` (empty/error/normal state three fixtures)
- Added `src/styles/pages/modules.css`
- Added `e2e/pages-modules.spec.ts`
- **Do not change**: `src/components/UI/atom/**`

**Acceptance commands**

```bash
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-atoms.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx vitest run src/data/adapters                 # 9 passed (3 pages × 3 states)
npx astro build
npx playwright test e2e/pages-modules.spec.ts    # ≥15 passed (3 routes × 2 themes × 390/1440 + empty state)
python3 scripts/gates/perf-budget.py dist
npx playwright test e2e/design-atoms.visual.spec.ts
```

**Evidence requirements**

- Three adapter type definitions + default empty data (`[]`) screenshots/code snippets; prove **build succeeds without site config** (empty state pages still 200).
- Empty / error / normal state one screenshot each (3 pages × 3 states = 9 screenshots).
- `grep -rn "marxchou" src/data/adapters src/components/Pages` = 0 (private data not in bundle).
- Sponsor page QR code/account only renders when injected via config (e2e assertion ensures no empty `<img>` by default).

**Do not do**

- Do not migrate Blinko/friend link scraping scripts (`scripts/fetch-*` unchanged, M3 connector).
- No real data for sponsor ledger (only rendering and empty state).
- Do not change the URLs of the three pages (G2 contract).

---

### M2-7 · C-1 Projects / Skills / Equipment / Games

| Item | Value |
|---|---|
| Goal | 4 new display pages + typed data contract (`14` §7); buildable with empty data; data freshness warning |
| Owner | `blog-fe`; `src/data/entities/**` schema requires `blog-platform` co-sign |
| Dependency | M2-2 (page shell + atom reuse) |
| Man-days | 5 |
| High risk | Medium — 4 pages + 1 schema set compressed into one card |

**File Boundaries**

- Added `src/data/entities/{projects,skills,devices,games}.ts`
- Added `src/types/entities.ts`
- Added `src/components/C/{ProjectCard,SkillGroup,DeviceCard,GameCard}.astro`
- Add `src/pages/{projects,skills,devices,games}/index.astro` + en
- Added `scripts/gates/verify-entities.mjs`
- `src/config/ui.ts` (only append 4 nav items)
- Added `src/styles/pages/entities.css`
- Added `e2e/pages-c1.spec.ts`
- **No change**: `src/content.config.ts` (C layer does not use content collection)

**Acceptance commands**

```bash
node scripts/gates/verify-entities.mjs            # exit 0: 4 entity schemas + required fields + date freshness warning
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx astro build
for r in projects skills devices games; do test -f "dist/$r/index.html" || { echo "missing /$r/"; exit 1; }; done
npx playwright test e2e/pages-c1.spec.ts          # ≥16 passed (4 routes × 2 themes × 2 viewports)
python3 scripts/gates/perf-budget.py dist
npx playwright test e2e/design-atoms.visual.spec.ts
```

**Evidence requirements**

- `verify-entities.mjs` output: entry count per entity, 0 missing required fields, list of "last updated" > 180 days warnings (warnings do not fail).
- `dist/` existence output for 4 new routes.
- Empty data build evidence: temporarily empty 4 data files (`[]`) still `astro build` + 4 pages 200 (empty state).
- Nav screenshots (4 new entries no wrap/overflow at desktop/mobile breakpoints).

**Do not do**

- No Steam / GitHub API import (M3).
- No detail pages (`/projects/<slug>` belongs to M3; M2 only index page + cards).
- No changes to existing 404 / archive logic.

---

### M2-8 · C-2 timeline / music / gallery

| Item | Value |
|---|---|
| Goal | Timeline (year grouping + sort), music (static playlist, player lazy-loaded, zero requests when closed), gallery (masonry + lightbox reuse) |
| Owner | `blog-fe` |
| Dependency | M2-7 (entity schema conventions) |
| Man-days | 4 |
| High risk | **Yes** — media assets & image pipeline; third-party player request budget |

**File Boundaries**

- Added `src/data/entities/{timeline,music,albums}.ts`
- Add `src/pages/{timeline,music}/index.astro` + en; refactor `src/pages/albums/index.astro`, `src/pages/albums/[album].astro` + en
- `src/components/Gallery/*` (masonry/lightbox)
- Added `src/components/C/{TimelineItem,MusicTrack,AlbumGrid}.astro`
- `src/config/ui.ts` (append 2 nav items only)
- Added `src/styles/pages/media.css`
- Added `e2e/pages-c2.spec.ts`
- **No changes**: image config for `tokens.json`, `BaseLayout`, `astro.config.mjs`

**Acceptance commands**

```bash
node scripts/gates/verify-entities.mjs
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx astro build
for r in timeline music albums; do test -f "dist/$r/index.html" || { echo "missing /$r/"; exit 1; }; done
npx playwright test e2e/pages-c2.spec.ts          # ≥14 passed, including "player closed = 0 requests"
python3 scripts/gates/perf-budget.py dist
npx playwright test e2e/design-atoms.visual.spec.ts
```

**Evidence requirements**

- Network evidence for player closed state: `performance.getEntriesByType('resource')` contains no audio domain; appears only after clicking play (before/after comparison list).
- Timeline sorting evidence: e2e assertions for year descending, then date descending within the same year.
- Album waterfall column count assertion in 390/768/1440 + lightbox open/close focus return.
- Images: comparison of thumbnail count vs. original image count during build (do not inject original images directly into list pages).

**Do not do**

- No Meting / NetEase Cloud API integration (M3 connector); playlists are local static + optional external links.
- No audio transcoding or self-hosted streaming.
- No Fancybox version changes (leave `@fancyapps/ui` untouched).

---

### M2-9 · P-08 `/culture/` aggregation page

| Item | Value |
|---|---|
| Goal | Add `/culture/` aggregation entry to unify Bangumi / Douban / Music; **link to existing routes only**; retain old `/bangumi/`, `/douban/` (no 301). |
| Owner | `blog-fe` |
| Dependency | M2-8 (linkable only if music route exists) |
| Man-days | 3 |
| High risk | Low-Medium — New route but thin logic; risk lies in broken links |

**File Boundaries**

- Added `src/pages/culture/index.astro` + `src/pages/en/culture/index.astro`
- Added `src/components/Culture/{CultureCard,CultureGrid}.astro`
- `src/config/ui.ts` (append 1 nav item only)
- Added `src/styles/pages/culture.css`
- Added `e2e/pages-culture.spec.ts`
- **No changes**: `src/pages/{bangumi,douban}/**`, `redirects.csv` (only M3 subject to 301)

**Acceptance commands**

```bash
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx astro build
test -f dist/culture/index.html && test -f dist/en/culture/index.html
npx playwright test e2e/pages-culture.spec.ts     # ≥8 passed, including old routes still returning 200
python3 scripts/gates/perf-budget.py dist
```

**Evidence requirements**

- Conditional entry rendering evidence: temporarily remove `src/data/entities/music.ts` → music entry does not render, page still 200, no `href="/music/"` (e2e assertion + grep dist).
- Old route 200 assertions (`/bangumi/`, `/douban/`, `/en/bangumi/`).
- 390/1440 × light/dark screenshot.

**Do not do**

- No 301 redirects (D-0101-3).
- Do not merge content from the three sub-pages into the aggregation page (aggregation page serves as entry + summary only).
- No new data sources.

---

### M2-10 · P4 documentation site (23 component docs + 3 tutorials)

| Item | Value |
|---|---|
| Goal | 23 legacy UI component docs (props/slots/states/a11y/example) + 3 tutorials + doc index; **reuse M1-6's 12 atom docs and layout, do not recreate** |
| Owner | `blog-pm` (same owner as M1-6, keep terminology consistent); `blog-fe` only layout support |
| Dependency | M2-2–M2-9 (docs must describe shipped implementation) |
| Man-days | 5 |
| High risk | Medium — scope (23 pages) & R-40 drift surface |

**File Boundaries**

- Add `src/pages/design/components/<slug>.astro` ×23
- Add `src/pages/design/_docs/data/*.json` ×23 (following the 7+2 structure of M1-6)
- Add `src/pages/design/_docs/ComponentDoc.astro` (reuse `AtomDoc.astro` layout, do not duplicate)
- Add `src/pages/design/index.astro` (documentation homepage: index and filter for 35 components + 3 tutorials)
- Added `src/pages/design/guides/{getting-started,writing-content,deploy}.astro`
- Add `scripts/gates/verify-component-docs.mjs` (D1–D8 23+12 version)
- Added `e2e/design-component-docs.a11y.spec.ts`
- Modify `astro.config.mjs` (sitemap filter continues to exclude `/design/`; no change if already excluded)
- **No change**: `src/pages/design/atoms/*` 12 pages, `_docs/data/*.json` 12 items, `DESIGN.md`, `tokens.json`

**Acceptance commands**

```bash
node scripts/gates/verify-component-docs.mjs --dist   # exit 0: 35 documents, 7 sections, 5 tables, all tokens parsed
node scripts/gates/verify-doc-drift.mjs               # 0 mismatch（R-40）
node scripts/gates/verify-atom-docs.mjs               # 8/8 (12 M1 docs not regressed)
npx astro check
npx astro build
npx playwright test e2e/design-component-docs.a11y.spec.ts e2e/design-atom-docs.a11y.spec.ts  # ≥105 passed
```

**Evidence requirements**

- `verify-component-docs --dist` per-component count table (props/slots/states/contrast rows/token counts), all 23 rows listed.
- Each component's 'current reference count' provided by `verify-component-inventory.mjs`, written into doc page header (proves not documenting deprecated components).
- Ran through all TOC/commands of 3 tutorials (commands in `getting-started` executable in clean env; `deploy` matches actual deploy.yml).
- docs a11y integrated into CI (M2-1 wired), 105 passed in CI run.
- R-40 negative: change one contrast number in `DESIGN.md` → drift red (verified with temp copy).

**Do not do**

- Do not redo 12 atom docs (only allow REQUEST_CHANGES for single-point fixes).
- No search backend for docs site (index page uses static filtering, 0 new deps).
- Do not write npm installation tutorial (M4-only package.

---

### M2-11 · i18n 10 locale skeleton

| Item | Value |
|---|---|
| Goal | 10 locale registration + fallback zh-CN + 5 template routes build pass; zh/en manually maintained; rest best-effort; missing keys don't break build. |
| Owner | `blog-platform` |
| Dependency | M2-10 (copy finalized, avoid double translation) |
| Man-days | 3 |
| High risk | **Yes** — route conflict (`[locale]` vs `en/`), build page bloat, fallback correctness |

**File Boundaries**

- `src/utils/i18n.ts` (registry + fallback chain + `I18N_LOCALES` toggle)
- Added `src/data/i18n/{zh-TW,ja,ko,fr,de,es,pt-BR,ru}.json`
- Add `src/pages/[locale]/{index,archives,tags,culture}.astro` + `src/pages/[locale]/blog/[page].astro` (5 templates)
- `astro.config.mjs` (i18n segment)
- `src/components/Layout/LanguageSwitcher.astro`
- Added `scripts/gates/verify-i18n.mjs`
- Extend `e2e/i18n.spec.ts`
- **No change**: `src/pages/en/**` (en remains static route, takes precedence)

**Acceptance commands**

```bash
node scripts/gates/verify-i18n.mjs                 # exit 0: 10 locale registered, zh/en keys 100% aligned, fallback resolvable, dist 0 raw keys
I18N_LOCALES=all npx astro build                   # exit 0, plus 40 new pages (8 locales × 5 templates)
for l in zh-TW ja ko fr de es pt-BR ru; do test -f "dist/$l/index.html" || { echo "missing $l"; exit 1; }; done
npx playwright test e2e/i18n.spec.ts               # ≥24 passed (8 locales × lang/fallback/390 overflow)
python3 scripts/gates/perf-budget.py dist
```

**Evidence requirements**

- `verify-i18n.mjs` output: key count per locale, missing key count (non-zh/en allowed >0, but must all fallback to zh and be counted), `data-i18n-missing` 0 within `dist`.
- Evidence that `en/` does not conflict with `[locale]/en`: `/en/` in build artifacts comes from static routes (including en-specific content); `[locale]`'s `getStaticPaths` excludes zh/en (verified by both code and artifacts).
- Overflow assertion for long-word languages (de/ru) at 390 width + screenshot (language switcher does not wrap).
- Build page count: difference between `I18N_LOCALES=all` and default build = 40.

**Do not do**

- Do not build 10 full site page sets (5 skeleton templates only).
- Do not build a translation management platform/CI translation sync.
- Do not change existing copy in zh/en (only extract keys).

---

### M2-12 · M2 exit gate (performance CI + V-01 + P-09)

| Item | Value |
|---|---|
| Goal | ① P6 performance enters CI (hard gate); ② V-01 dark mode pixel-by-pixel visual baseline (**can be deferred**); ③ P-09 mobile 4-page matrix (**can be deferred**); ④ M2 exit audit report |
| Owner | `blog-qa` |
| Dependency | M2-11 (all pages and copy finalized) |
| Man-days | 4 (comprising ① 2 days, ② 1 day, ③ 1 day) |
| High risk | Medium — Lighthouse fluctuates on CI runners; initial runs may not meet thresholds |

**Delivery order (hard constraint in card)**: ① → ② → ③ → ④. If time is insufficient, cut ③ then ② according to §8; **① cannot be cut**.

**File Boundaries**

- `.github/workflows/ci.yml` (add `lhci` job)
- Added `lighthouserc.json`
- `package.json` (move `@lhci/cli` to devDependencies)
- Add `e2e/pages-visual.spec.ts` + `e2e/__screenshots__/pages-linux/` (generated within Linux image)
- Added `e2e/mobile.spec.ts`
- Added `docs/_reviews/M2-exit.md`
- `decision-log.md` (M2 exit decision)

**Acceptance commands**

```bash
# ① Performance gate
npx lhci autorun --config=lighthouserc.json        # 5 URLs, LCP/CLS/TBT/Perf all green, run twice consecutively
# ② Dark mode per page (can be deferred)
npx playwright test e2e/pages-visual.spec.ts       # Baseline count = pages × 2 themes × 3 viewports, run 2 times consecutively
# ③ Mobile matrix (can be deferred)
npx playwright test e2e/mobile.spec.ts             # 24 passed (4 pages × 2 themes × 3 viewports)
# ④ Full regression
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-atoms.mjs
node scripts/gates/verify-surface-tokens.mjs
node scripts/gates/verify-component-inventory.mjs
node scripts/gates/verify-doc-drift.mjs
node scripts/gates/verify-component-docs.mjs --dist
node scripts/gates/verify-i18n.mjs
npx astro check
npx astro build
python3 scripts/gates/perf-budget.py dist
```

**Evidence requirements**

- `lighthouserc.json` threshold source: run 5 times, take median, write per D-0077 'measured ×1.15'; **must not be lower than** D-0077 pagination ceiling (3.2/3.8/3.8/3.2/2.8s); CLS ≤0.05, TBT ≤250ms, Perf ≥90.
- Negative verification: probe branch injects 200KB blocking script into homepage → `lhci` job must fail; revert and it passes.
- 2.0s absolute target gap report: current homepage lab measured 2.83s (D-0095), per-page gaps and 'only untouched cut' (inline above-the-fold critical CSS) written to `M2-exit.md`, no silent relaxation.
- If V-01/P-09 is cut: document in `M2-exit.md` 'deferred + retained alternative assertions (per-page dark axe / 390 overflow)', no undocumented removal.

**Do not do**

- Do not change `perf-budget.py` JS budget (ratchet only allows decrease).
- Do not raise Lighthouse thresholds to pass (exceeding ×1.15 requires PO sign-off and decision-log entry).
- No production PSI/CrUX field data gate (only lab baseline).

---

## 4. Export mapping

| Charter export | Criterion | Carrier card | Evidence |
|---|---|---|---|
| **P4** docs 100% | Each exported component in component inventory has props/slots/states/a11y/example; 3 tutorials | M2-1 (denominator) + M2-10 (23 items) + M1-6 (12 reused) | `verify-component-docs --dist` 35/35；`verify-doc-drift` 0 |
| **P5** 0 hard-coded | `src/pages` strictly 0; `src/components` (non-atom) no new additions, reset to zero on touch | Each card runs M2-1's `verify-surface-tokens` | Each card outputs 0 new; baseline shortens per card; M2-12 re-run |
| **P6** performance | Article page JS p95 ≤40KB (hard); LCP per D-0077 pagination threshold; CLS ≤0.05 | Each card `perf-budget` + M2-12 `lhci` | CI `lhci` job green + 2.0s gap report |
| **P8** i18n | 10 locale registration; 5 templates × 10 locale builds; fallback doesn't break layout | M2-11 | `verify-i18n` 0 raw keys; `I18N_LOCALES=all` build +40 pages |
| **P9** atom library | Verified inventory 100% documented; dependency prohibitions 0 violations | M2-1 (inventory) + M2-10 (UI docs) + `verify-atoms` 18/18 | inventory JSON + 18/18 |
| **P-01** homepage | §3.0 eight items + PO sign-off | M2-2 | e2e ≥12 + 6 screenshots + PO record |
| **P-02** post | §3.0 + no behavior regression | M2-3 | e2e ≥12 + JS p95 |
| **P-03** archive/tags | §3.0 + CLS | M2-4 | e2e ≥12 + CLS output |
| **P-04** 404 | §3.0 | M2-4 | e2e 404 assertion |
| **P-05/06/07** | §3.0 + empty state/error state | M2-6 | vitest 9 + e2e ≥15 |
| **P-08** `/culture/` | §3.0 + old routes 200 + no dead links | M2-9 | e2e ≥8 + conditional rendering evidence |
| **O-01** Overlay | §3.0 + closed state 0/0 | M2-5 | e2e ≥20 + network inventory |
| **V-01** dark page-by-page | production pages light/dark pixel baseline | M2-12② | **Deferrable**; keep dark axe when deferred |
| **P-09** mobile | 4 pages × 2 themes × 3 viewports | M2-12③ | **Deferrable**; keep per-page 390 assertions when deferred |

> "Deferrable" = allowed to skip delivery within the 4-week box, but must be recorded in `M2-exit.md`, and substitute assertions must not be missing. D-0101's "on timeout cut P2, not the gate" means exactly this.

---

## 5. Reuse M1-6 (don't redo)

| M1-6 artifact | How to use M2 | Who uses it |
|---|---|---|
| `src/pages/design/atoms/<slug>.astro` ×12 | Keep as-is; M2-10 `ComponentDoc.astro` reuses its layout | M2-10 |
| `src/pages/design/_docs/data/*.json` ×12 | Do not change structure; M2-1 drift gate read-only no write | M2-1 |
| `src/pages/design/_docs/{AtomDoc,DocTable,DemoFrame,rich,types}.astro/ts` | 23 UI docs reused; only add `kind`/`ComponentDoc` wrapper | M2-10 |
| `scripts/gates/verify-atom-docs.mjs`（D1–D8） | M2-10 expanded to `verify-component-docs.mjs` (35 pieces), original script retained | M2-10 |
| `e2e/design-atom-docs.a11y.spec.ts` (36 cases) | M2-1 integrated into CI; M2-10 expanded to 105 | M2-1 / M2-10 |
| `data-docs-index` of `/design/atoms` index page | `/design/` absorption of M2-10 homepage, original index preserved | M2-10 |

**Three Prohibitions**: Do not rewrite 12 JSON files; do not modify the 12 specimen structures (72 baselines will fail); do not deliver `/design/atoms` as a documentation site.

---

## 6. Standard gate bundle per card

Must run before all cards are complete (missing one = incomplete):

```bash
node_modules/.bin/prettier --check .            # 0 unformatted files (first item, see below)
node scripts/gates/check-tokens.mjs            # 10/10
node scripts/gates/verify-atoms.mjs            # 18/18
node scripts/gates/verify-surface-tokens.mjs   # pages 0 hits; components 0 additions (starting from M2-1)
npx astro check                                 # 0 errors
npx astro build                                 # exit 0
python3 scripts/gates/perf-budget.py dist       # 0 Pages Over Budget
```

**format must be the first item and must actually run** (D-0113): The CI `test` job is
sequential execution of `Lint → type-check → unit → Atom 门禁 → Inventory 门禁`; if Lint fails once,
the following four steps are all `skipped`—gate failure equals stoppage, and "skipped" looks like "passed" in the PR list.
38 unformatted files accumulated between M2-5 and M2-7b (manual write_file/patch wrote `.astro`/`.ts`/`.tsx`
without editor save hooks), causing 5 consecutive commit failures.

If `pnpm` is not in PATH on the local machine, use `node_modules/.bin/prettier -w <自己的文件路径>`;
`pnpm run lint` will nest `pnpm run format:check`, easily causing 127. **Only format your own files**,
do not `prettier -w .` (this modifies others' in-flight files and pollutes diff boundaries; see R-39).

Note: `src/styles/tokens/tokens.css` is in `.prettierignore` (artifact, byte-by-byte comparison with G-T1),
`prettier -w .` will not touch it and does not need to format it.

Additionally:

- Page card: §3.0 e2e + `design-atoms.visual` 72 passed.
- Doc card: `verify-component-docs --dist` + `verify-doc-drift`.
- i18n card: `verify-i18n` + `I18N_LOCALES=all` build.
- Gate card: `lhci` + full rerun.

---

## 7. Risks and gate

### 7.1 R-39 · Scope Creep

| Item | Content |
|---|---|
| Trigger Conditions | ① >1 M2 card `running` on same day; ② any card `git diff` exceeds file boundary; ③ concurrently open P-01–P-08 + O-01 exceeds 3 implementation cards (`risks.md` original definition); ④ week 4 still has P-01–P-08 not in QA; ⑤ any card adds 4th layout beyond Stitch |
| Check Items | Each card must attach `git diff --name-only` upon completion of review; out-of-bounds `REQUEST_CHANGES`, does not enter review |
| Mitigation | Stop card immediately; cut scope per §8; reordered remaining cards maintain `todo`, do not advance `ready` |
| Owner | `blog-pm` (checked during card acceptance) |

### 7.2 R-40 · Document Drift

| Item | Content |
|---|---|
| Trigger Conditions | Modify `DESIGN.md` §5.6 (props/states/contrast) without syncing `_docs/data/*.json`; or numbers in M2-10 inconsistent with §5.6.13-B |
| Check Items | Run `node scripts/gates/verify-doc-drift.mjs` for each card; run 23 documents of M2-10 page by page |
| Mitigation | Drift gate red = card cannot be completed; fix DESIGN.md or modify JSON, choose one and record in card |
| Residual | Drift gate only validates contrast numbers and token names, not semantic copy; semantic drift relies on M2-10's "implementation-based" approach + review |

### 7.3 R-41 · Docs e2e not in CI

| Item | Content |
|---|---|
| Trigger Conditions | Only modify `e2e/design-*.spec.ts` or document page layout, CI does not run |
| Check Items | After M2-1 completion, CI `visual` job must show `Docs a11y` step with 48 passed; after M2-10, 105 passed |
| Mitigation | Unwired cards not considered complete; "ran locally" does not substitute for CI green |
| Responsibility | `blog-platform` (wiring) / `blog-qa` (acceptance) |

### 7.4 Other Registrations

- Build page count grows with i18n, `verify-build.mjs`'s `EXPECT_ARTICLES` does not apply to M2 cards (only compares route existence).
- Visual baseline platform: Linux baseline generated only in CI image; page cards do not generate pixel baselines (V-01 unified in M2-12②).
- `docs/` and `blog2.0/docs` are two copies: code repo `docs/DESIGN.md` is drift gate input, source of truth in `blog2.0/docs/DESIGN.md`; 2026-11-04 actual test both md5 are `d681e87164ff6cdc9b9905167b1b8448` (`check-tokens` G-S6 also pins this value). M2 does not introduce sync mechanism, but modifying DESIGN.md cards must first perform `md5` comparison, inconsistency directly blocks.

---

## 8. Schedule and scope cutting order

### 8.1 Schedule

| Item | Count |
|---|---|
| 12 card-person days total | **43 person-days** (human equivalent) |
| Agent serial wall clock | Light card 0.5–1 day, heavy card 1.5–2 days → **15–19 working days** |
| Charter Timebox | 4 weeks ≈ 20 working days |
| Conclusion | Completable within timebox, but **no rework buffer**: any heavy card reworked 2 rounds exceeds timebox |

**Over-timebox signal** (trigger §8.2 on any): ① P-01 or O-01 rework >2 rounds; ② M2-7/M2-8/M2-10 any wall-clock >2 days; ③ day 12 M2-9 still not started; ④ CI new job red 3 times consecutively

### 8.2 Scope Cut Order (from first to last cut)

| Order | What to Cut | Impact | Who Signs |
|---|---|---|---|
| 1 | M2-12③ P-09 Mobile Matrix | Mobile retains only 390 assertions per page | `blog-qa` Record |
| 2 | M2-12② V-01 Dark Pixel Baseline | Dark retains only axe, no pixel regression | `blog-qa` Record |
| 3 | M2-8 Entire Card (Timeline/Music/Album) | C layer minus 3 pages; P-08 music entry condition hidden | PO Sign-off (Charter lists C layer) |
| 4 | M2-7 Cut to Project/Skill Two Pages | Device/Game deferred M3 | PO sign-off |
| 5 | M2-10's 3 tutorials → keep only "Getting Started" | P4 tutorial items reduced; component docs not cut | `blog-pm` Record |
| 6 | M2-7 full card | C layer fully deferred | PO sign-off |

**Never cut**: P-01–P-08 + O-01 page-level acceptance; 23 UI component docs; 10 locale skeletons; perf CI (①); `check-tokens` / `verify-atoms` / `verify-surface-tokens` / `verify-doc-drift` / `verify-i18n` / `perf-budget` / axe 0 serious.

---

## 9. Change control

- After this plan freezes, any **scope increase** (new pages, new components, new locales, new gate thresholds) must first add a `decision-log.md` entry, specify "which exit it serves", then update §2 master table and board.
- Any **scope decrease** follows §8.2 order; no skipping cuts (e.g., cut tutorials before V-01).
- On each card completion, `blog-pm` checks: evidence quartet (diff + command output + screenshot/artifact + rollback point) complete; missing one returns.
- Decision record: **D-0108 · M2 scope freeze** (see §9.1).

### 9.1 D-0108 summary (full entry written to `decision-log.md`)

1. "64 atoms" changed to **measured checklist**: `docs/component-inventory.json` is sole denominator; P9 = checklist 100% documented + dependency prohibitions 0 violations; no longer chase the 64 number.
2. P8 = **10 locale registrations + 5 template route builds + fallback**, not 10 full sites; full manual translation not in M2.
3. 23 legacy UI component doc URL rules: `/design/components/<slug>/`; 3 sharing names with M1 atoms use `ui-button` / `ui-card` / `ui-pagination`; M3 merged then add 301.
4. C-layer entity data placed in M2 as `src/data/entities/*.ts` (typed); M3 migrates to content repo overlay; M2 no detail page.
5. P6 LCP 2.0s is target not gate; CI uses D-0077 per-page thresholds; 2.0s gap recorded in `M2-exit.md`.
6. P5 in M2 definition is **ratchet**: `src/pages` strict 0; `src/components` (non-atom) no new, files touched by this plan zeroed; full zeroing (incl. 344 px) logged in M3. Reason: M1's P5 verdict covers only 12 atoms (verify-atoms A2/A7); site-wide legacy debt not in M2's 4-week box.
7. M2 two-tier exits: **M2-core** (P4/P6/P8/P9 + P-01–P-08 + O-01) and **M2-full** (+ C layer 7 pages + V-01 + P-09 + 3 tutorials); default cards scheduled per full, overflow per §8.2 falls back to core.

---

## 10. Board card mapping table

| # | Card title | Card id | Dependencies (parents) |
|---|---|---|---|
| M2-1 | Component list and gatekeeping baseline | `t_1d4d4d4d` | M2-0 (this card `t_b46a12ed`) |
| M2-2 | P-01 Homepage finalization | `t_d8abb8a1` | `t_1d4d4d4d` |
| M2-3 | P-02 Article Detail | `t_1f5246c1` | `t_d8abb8a1` |
| M2-4 | P-03 Archive/Tag/404 | `t_af3077e2` | `t_1f5246c1` |
| M2-5 | O-01 Overlay group | `t_3548e4a5` | `t_af3077e2` |
| M2-6 | P-05–P-07 Three Pages | `t_b2ed7ec0` | `t_3548e4a5` |
| M2-7 | C-1 Projects/Skills/Devices/Games | `t_44ab039f` | `t_b2ed7ec0` |
| M2-8 | C-2 Timeline/Music/Album | `t_1577776e` | `t_44ab039f` |
| M2-9 | P-08 `/culture/` | `t_f3ea8874` | `t_1577776e` |
| M2-10 | P4 Documentation site | `t_7c791297` | `t_f3ea8874` |
| M2-11 | i18n 10 locale skeleton | `t_f430dc56` | `t_7c791297` |
| M2-12 | M2 Export gate | `t_25f81fe8` | `t_f430dc56` |

> Serial chain = execution order; semantic dependencies see §2.1 and each card's 'Depends' row. Purpose of serial chain is not to express all dependencies, but to turn WIP=1 into machine constraint (next card won't `ready` before previous `done`)

---

## 11. References

`12-product-charter.md` · `13-package-boundaries.md` · `14-feature-parity.md` · `18-stitch-coverage.md` · `decision-log.md`（D-0101/D-0107/D-0108）· `risks.md`（R-39/R-40/R-41）· `_reviews/M1-5-gate.md` · `_reviews/M1-6-atom-docs.md`
