# M8-6 · Six-page visual redo · FE effort estimate and budget conclusion

> Card: t_e5fe4abf (blog-fe) | Deliverable: split the original 4 person-day budget across 6 pages + 1 foundation card, validate feasibility
> Type: **Estimation and risk assessment**; no page styles changed this round (the workspace also has uncommitted M7-4b code, unrelated to this file)
> Estimation basis: 1 person-day = 8 h; figures are net effort for "implementation + empty state + mobile breakpoint + e2e/screenshot wrap-up", excluding design deliverables and QA baseline generation.

---

## 0. One-page summary

**Budget insufficient.** 7 items sum to **62 h ≈ 7.75 person-days** (range 6.5–9.5), original budget **4 person-days (32 h)**, shortfall **30 h ≈ 3.75 person-days (+94%)**.

- 4 person-days cover at most **foundation card + 3 low-risk pages** (sponsorship / series / essay); game / culture / mobile pages must be deferred or require additional budget.
- The foundation card itself **can** be covered within 4 person-days (1.5 person-days), but that leaves only 2.5 person-days for 6 pages = **0.42 person-days/page**, **1/4–1/7** of this repo's historical rates for comparable pages (1.67–3.0 person-days/page).
- Recommended option C: move the foundation card out of M8-6 and share it with M8-1/M8-2, record M8-6 as **6.25 person-days**, split into two batches (batch 1: 4.0 uses up the full original budget; batch 2: 3.75 additional).

---

## 1. Estimation method: first calibrate against this repo's historical rates, then assign per-page values.

| Reference card | Content volume | Budget | Unit price |
|---|---|---:|---:|
| M6-2 Home page | 1 page (6 sections) + mobile + dual-platform baseline | 2.5 | 2.5 /page |
| M6-3 Article Detail | 1 page + TOC drawer + mobile | 3 | 3.0 /page |
| M6-4 archive / tag | 2 routes share one set | 2 | 1.0 /route |
| M8-2 project/device/skill | 3 pages (new component + KPI + filter + empty state) | 5 | **1.67 /page** |

→ This repo's "content page visual redo" deal range is **1.67–3.0 person-days/page**.
→ M8-6's 4 person-days over 6 pages + 1 foundation card amortized = **0.57 person-days/item**, which is **1/3** of the range lower bound, and 4 of those 6 pages require **structural rearrangement** (not just color change).

Confidence definition: **High** = within ±20%; **Medium** = ±20–40%; **Low** = ±40% or more (undefined scope or data gaps exist).

---

## 2. Estimation summary (pages × effort × confidence)

| # | Card | Current implementation (measured) | Result | Estimate | Man-days | Confidence |
|---|---|---|---:|---:|---|
| 0 | **Foundation layer (shared components)** | 4 duplicate hero/section/empty shells (`entities-*` / `talks-*` / `donations-*` / `tags-hero`) | **New component + new CSS namespace** | 12 h | 1.5 | Medium-high |
| 1 | **Game `/games`** | `pages/games/index.astro` 219 lines + `GameCard` 86 lines + `entities-b.css` 432 lines (shared with devices) + e2e 457 lines; **card has no cover/progress** (grep `img/progress` 0 hits); `Game` schema **lacks `cover` field** (`types/entities.ts:236`'s `cover?` belongs only to `MusicTrack`), seed data only 4 examples | **Requires structural rearrangement** | 10 h | 1.25 | Medium |
| 2 | **Culture `/culture`** | 336-line page + `CultureCard` 99 lines + `culture.css` 272 lines; currently 3 'entry cards' (bangumi / douban / music) | **Restructure + possible data backfill** | 12 h | 1.5 | Medium-low |
| 3 | **Essay `/talks`** | `TalksContent` 228 lines + `talks.css` 354 lines (4 `@media`); currently **single-column** + in-page topics | **Restructure required** (design is 3.5-grid sticky two-column) | 8 h | 1.0 | Medium |
| 4 | **Sponsor `/donate`** | `DonateContent` 254 lines + `donate.css` 283 lines (2 `@media`) + ready 3 states and ledger adapter; missing ledger table, missing FAQ | **Style changes + 2 new blocks** | 6 h | 0.75 | High |
| 5 | **Series `/series`** | zh 95 lines + en 84 lines routing + 3 components 229 lines; **styles parasitic on `tags.css` (558 lines / 8 `@media` / 7 routes shared)** | **Style changes + extract CSS** | 6 h | 0.75 | High |
| 6 | **Mobile page** | `BaseLayout` 239 lines, **no bottom bar implementation** (`tabbar/bottom-nav` grep 0 hits); mobile 4 drafts = home/article/albums/culture (`18-stitch-coverage.md`) | **New component (site-wide) + breakpoint consolidation** | 8 h | 1.0 | Low |
| | **Total** | | | **62 h** | **7.75** | Range 6.5–9.5 |

### Per-page breakdown (hours)

| Card | Structure/Components | Cards & Content | Mobile breakpoint | Empty state / error state | e2e + screenshot acceptance |
|---|---:|---:|---:|---:|---:|
| Foundation | 8 (PageHero 2 / SectionHead 1 / EmptyState 1.5 / Chip+FilterBar 2 / ProgressBar 1 / namespace file 0.5)  | — | 1.5 (breakpoint variables) | 0.5 | 2 (demo page + gates) |
| Games | 2 (filter + grouping) | 4.5 (new banner card 3 + desktop topology 1.5) | 2 | 0.5 | 1 |
| Culture | 3 (three-pane + catch-up track) | 3 (heatmap, incl. data scope) | 2.5 (mobile 4-segment snap) | 1 | 2.5 |
| Essays | 2.5 (two-column sticky) | 2 (timeline redo) | 1.5 (768–1024 fallback horizontal scroll) | 1 | 1 |
| Sponsorship | — | 4.5 (payment card 1.5 / ledger table 2 / FAQ 1) | 1 | 0.5 | 0 (reuse existing 4-state preview) |
| Series | 1.5 (extract `series.css`) | 2.5 (series card + progress + episode number) | 0.5 | 0.5 (0 series = no route, no empty state) | 1 (/tags/ regression check) |
| Mobile Pages | 3 (bottom tab bar component) | — | 3 (4 drafts breakpoint consolidation) | — | 2 (baseline refresh coordination + evidence) |

---

## 3. Foundation card single column: scope, effort, whether covered by 4 person-days

**What to do (only ≥2 page reuse)**

| Component | Reuse coverage | Description |
|---|---|---|
| `PageHero` (kicker / serif title / lede / meta chips) | All 6 pages | Currently 4 implementations (`entities-hero`, `talks-hero`, `donations-hero`, `tags-hero`), inconsistent naming |
| `SectionHead` (title + right meta) | Games / Culture / Essays / Sponsors | Same as above, 4 duplicate sets |
| `EmptyState` (icon + title + description + optional action) | Games / Culture / Essays / Sponsors | Each page has its own `*-state` replica; `UI/EmptyState.astro` exists but is unused on 6 pages |
| `FilterBar`/`Chip` (selectable state) | Games (status filter) + Essays (topic filter) | Reuse `src/scripts/tab-nav.ts`'s `data-tab` event delegation for interaction, **no new JS modules** |
| `ProgressBar` (`role=progressbar` with readable values) | Games (progress) + Series (article progress) | No such atom in current site |
| `pages/entities-c.css` (new namespace) | 6 pages | New class names land only here, **no changes to existing `entities.css` / `entities-b.css` rules** |

**Out of scope**: No changes to palette / font size scale / grid (D-0148 is frozen); no two-column layout, textures, or HCT; no changes to `packages/tokens`; no page-specific styles in foundation cards.

**Effort**: 12 h = **1.5 person-days** (range 1.0–2.0).
**Covered by 4 person-days**: **Yes** (1.5 ≤ 4), but remaining budget is 2.5 person-days ÷ 6 pages = 0.42 person-days/page → **page work is unfeasible**. Foundation cards are not "extra overhead"; they are the prerequisite for 6 pages to work in parallel without conflicts. Allocating 4 person-days this way means using 37% of budget for foundation and 63% for 6 pages.

---

## 4. Budget comparison and conclusion

```
Original budget 32 h ────────────────────────
Estimated Total 62 h ──────────────────────────────────────────────
Gap 30 h (3.75 person-days, +94%)
```

**Conclusion: Insufficient (requires scope reduction or additional budget).** This is not a "tight squeeze"—the gap is nearly equivalent to rebuilding another M8-6.

### Reduction options (4 options, including numbers)

**A. Minimum Deliverable (exactly 4.0 person-days, using original budget)**
Foundation 1.0 (only `PageHero` + `SectionHead` + `EmptyState`, no `FilterBar`/`ProgressBar`) + Sponsorship 0.75 + Series 0.75 + Essays 1.0 + Buffer 0.5 = **4.0**
→ Deferred: Games 1.25 + Culture 1.5 + Mobile pages 1.0 = **3.75 person-days (M8-6b)**
→ Cost: Two P1 content pages (Games, Culture) and mobile acceptance will not be completed; filters will fallback to existing `tab-nav` on pages instead of new atoms.

**B. All 6 pages but cut design variations (5.5 person-days, still over budget)**
Foundation 1.25 + Games 0.75 (no topology, no filter, card swap only) + Culture 0.75 (no heatmap, no follow track) + Essays 0.75 (single-column skinning) + Sponsorship 0.75 + Series 0.75 + Mobile pages 0.5 (no bottom bar, breakpoint check only) = **5.5 person-days**
→ Still exceeds budget by **1.5 person-days**, and the cuts target the exact differentiators from the current site—effectively a "fake skinning" that requires rework in the next round. **Not recommended**.

**C. Foundation card shared + two-batch delivery (6.25 person-days, recommended)**
Foundation 1.5 moved out of M8-6, attached to M8-1/M8-2 shared (M8-2's 3 pages also need this hero/section/empty); M8-6 logs **6.25 person-days**:
- Batch 1 (4.0, uses full original budget): Foundation 1.5 + Sponsors 0.75 + Series 0.75 + Essays 1.0
- Batch 2 (3.75, additional): Games 1.25 + Culture 1.5 + Mobile page 1.0
→ Batch 1 has zero buffer (closure risk falls on operator), Batch 2 can run 3 cards in parallel.

**D. Do it all at once (8.0 person-days)**
7.75 rounded up + 3% buffer = **8 person-days**, foundation card first, 6 pages in parallel. Suitable for "close all 6 pages this round", but PO must explicitly change M8-6 from 4 to 8.

> If PO can only give 4 person-days, **choose A**; if can add budget but want risk control, **choose C**; if goal is single milestone closure, **choose D**.

---

## 5. Risk register (each with evidence + actionable mitigation)

| # | Risks | Evidence (measured) | Impact | Mitigation actions (actionable) | Owner |
|---|---|---|---|---|---|
| R1 | **Shared style conflict**: if foundation card directly modifies `entities.css` / `entities-b.css` | `entities.css` imported by **9 pages** (albums×2 / culture / devices / games / music / projects / skills / timeline); `entities-b.css` shared by games + devices; M8-2's projects/devices/skills three leaf cards already in backlog parallel | Rework 8–16 hrs, and three cards step on each other | Foundation card **only adds** `pages/entities-c.css` + new atoms, zero changes to existing rules; M8-2 three cards agree with M8-6 "only new files allowed"; before merge `grep -c "entities-c"` confirm entry points ≥6 | Foundation card / PM |
| R2 | **Series styles parasitic on tags.css** | `tags.css` 558 lines, 8 `@media`, shared by **7 routes** (`/tags/`, `/tags/<tag>/`, `/series/`, `/series/<slug>/` and en mirror); `.series-*` rules interleaved with `.tag-*` | Changing series breaks tabs; and `pages.visual` **lacks** `/tags/` entries → no regression net | Step 1 is **pure move**: extract `.series-*` and `.series-hub/.series-detail` containers into `series.css`, leave rule content verbatim, `/tags/` run screenshot comparison manually (1440/390 × light/dark); change visuals only after extraction. | Series card / QA |
| R3 | **Culture "check-in heatmap" has no data** | `bangumi.json` each entry has only `subject.date` (work premiere date) and `updated_at` (crawl snapshot, entire library concentrated on 2026-05-14); `douban.json`'s `date` is **bookmark timestamp** (e.g. 2026-05-23T04:52:21Z); current site `Heatmap.astro` only consumes article `postsData` | +6 h (use Douban date only) or +8 h (add bangumi actual collection time → update fetch script + data contract, land in M8-1) | Start with **Douban-only `date`**, state "Douban entry date" in the title; to mix in bangumi, first add an optional field to M8-1; **must not** pass `updated_at` off as the consumption date | Culture card / M8-1 |
| R4 | **List page JS budget has only ~3.5 KB left** | `scripts/gates/perf-budget.py` list page budget `js: 28 KB`; M6-2 measured JS p95 `38.6/24.5/24.5 KB` (list page 24.5) | If a new module is added to the Games/Essays "filter", it will immediately turn red. | Reuse `src/scripts/tab-nav.ts` (already mounted in BaseLayout and persistent, `data-tab` event delegation, douban/bangumi in use); **do not add** in-page script; after changes, must run `perf-budget.py dist` and record the delta. | Games / Essays |
| R5 | **Mobile bottom bar is a site-wide component** | `BaseLayout.astro` 239 lines, `tabbar/bottom-nav` grep 0 hits → create new; layout change = refresh all 478 pages + 42 visual baselines | Baseline refresh + potential CLS/LCP rollback | The bottom bar renders only on `≤640` and defaults to `display:none` (safe without JS); first run acceptance on the `/design/components/` preview page, then QA performs a single-card refresh of the mac/Linux baseline (do not pass macOS results off as Linux) | Mobile pages / QA |
| R6 | **Visual baseline gap: 4 pages without a regression net** | `e2e/pages.visual.spec.ts`'s PAGES = home / article / archives / albums / culture / projects / 404 (7 pages); games / talks / donate / series / tags **all lack a baseline** | Breakages won't turn red; only human eyes catch them. | QA first captures 5 pages × 2 themes × 3 viewports (30 screenshots/platform, ~4–6 h, QA card, **not counted** in this 62 h); FE card includes 1440/390 × light/dark screenshots on delivery | QA |
| R7 | **30 min/card cap vs ≥6 h effort** | D-0149 specifies 30 min per leaf card; historical M7-2a / M7-3a / M7-3c all exceeded the 30 min hard cap and were closed out by operator | worker inevitably times out; progress appears frozen | Split each page into at least 2 cards: `<页>-a 结构/组件` (≤4 source files) + `<页>-b 移动断点 + e2e`; or raise the cap to 120 min for this milestone (requires PO sign-off) | PM |
| R8 | **The "empty state" for series does not exist** | `series/[...slug].astro`'s `getStaticPaths` returns `[]` for series 0 (code comment: zero series = zero routes); the other 5 pages all have `PUBLIC_*_STATE=empty` previews | QA acceptance against the generic empty-state checklist will open false bugs | Acceptance doc states "series empty state = no route generated (404), verified with the fixture site"; the other 5 pages use the existing `PUBLIC_GAMES_STATE` / `PUBLIC_TALKS_STATE` / `PUBLIC_DONATE_STATE` / `PUBLIC_CULTURE_STATE` to trigger real empty states | QA / PM |
| R9 | **Both visual assets in the game mockup lack fields** | `Game` interface (`types/entities.ts:170-186`) only has id/title/platforms/status/year/hours/rating/note/updated, **no `cover`**; `cover?` at line 236 belongs to `MusicTrack`. The progress bar needs "completed/total", but the data only has `hours` (no denominator) | banner has no real image source; progress bar can only be a "duration bar" (not progress semantics). | Pick one and hard-code it in the card: ① banner **image-free version** only (color block + title typography, 0 new fields); ② M8-1 add `cover?` to `Game` (+2–3 h, plus image prep). If progress bar has no denominator, change `aria-valuetext` to duration text; **do not** fake percentages. | game card / M8-1 |

**Definition also requiring one-line PM confirmation**: This estimate defines page 6 "mobile page" as "mobile wrap-up = ≤640 bottom tab bar + breakpoint acceptance for 4 mobile mockups (home / article / albums / culture, see `docs/18-stitch-coverage.md`)", **excluding** article page and albums body (belongs to M6-3 / M8-3). No `/m/` standalone route in repo (`src/pages` zero hits); if PM means something else, estimate must be redone.

---

## 6. Dependencies and items excluded from this estimate

**Dependencies (if unmet, the numbers change)**
- M8-1 entity schema v2: needed only when R3 (bangumi actual collection time) is implemented; otherwise the culture card can use Douban dates only.
- t_df1498a2 (design-side component/token inventory) and t_18d10646 (QA acceptance criteria): this estimate is based on the current state of the existing `entities-*` / `talks-*` / `donations-*` four shells + `DESIGN.md`; if design adds new token keys, foundation card +2 h.
- M8-2 Three leaf cards in parallel: PM must include R1's "add-only, no changes to existing" convention in all three cards.

**Not counted (avoid budget inflation)**
- QA-side visual baseline (R6, 30 snapshots/platform), a11y/performance CI batch runs, Linux baseline generation.
- Design drafts, PO option selection, `/en/` routing (the 5 en pages are 10–27-line `<GamesPage />` wrappers, not reimplemented, already counted at ~5% in the estimate).
- `packages/*` Release pipeline, production site cutover (D-0125), music player (M8-4), photo gallery (M8-3).

---

## 7. Appendix: measured data for this round (verifiable)

```bash
# Page/component line count
wc -l src/pages/games/index.astro src/pages/culture/index.astro \
      src/components/Pages/TalksContent.astro src/components/Pages/DonateContent.astro \
      'src/pages/series/[...slug].astro' src/components/C/GameCard.astro
# Shared surface
grep -rln "styles/pages/entities.css" src/pages   # 9
grep -rln "styles/pages/tags.css" src/pages       # 7 (including series zh/en)
# Budget
sed -n '30,36p' scripts/gates/perf-budget.py      # list: html 105 / js 28 / css 40
# CSS size (raw / gz)
gzip -c src/styles/pages/tags.css | wc -c         # 4104 B (558 lines, shared by 7 routes)
```

Page CSS headroom: 40 KB gz list page budget; the 6 current pages actually load `tokens(2.8) + entities(3.7) + 页面表(1.9–2.6)` ≈ 8.4–9.1 KB → **CSS is not the bottleneck**; the real constraints are JS (28 KB) and shared-file ownership (R1/R2).
