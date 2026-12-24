# M8-6 Acceptance Criteria · Six Pages and Mobile

> **Status**: v1.0 (2026-11-09, `blog-qa`)
> **Applies to**: 6 leaf cards extracted from M8-6 (Games / Culture / Essays / Sponsorship / Series / Mobile Pages).
> **Upstream Contracts**: `blog2.0/docs/25-stitch-v2-plan.md` §3"M8-6", `_design/stitch-v2/selection.md` §3/§4.6/§4.10/§4.13/§4.14/§4.15, `D-0147`, `D-0149`, `D-0151`, `D-0152`.
> **Code Baseline**: `zcblog-v2` workspace; `e2e/pages-*.spec.ts`, `e2e/series.spec.ts`, `e2e/pages.visual.spec.ts` already exist.
>
> This file is the **sole acceptance entry point** for the M8-6 six leaf cards. Card faces only state "Reference this file §1 + §2.x + §6", no restating standards; in case of conflict between card face and this file, this file prevails unless decision-log has an updated explicit decision.

---

## 0. Reference Method and Card Mapping

| Card Code | Page | Routing | Main Scheme (Desktop) | Mobile Scheme | Document Section |
|---|---|---|---|---|---|
| **M8-6-1** | Games | `/games/`、`/en/games/` | `marx_s_blog_gaming_hub_2` | `marx_s_blog_gaming_hub_1` | §2.1 |
| **M8-6-2** | Culture | `/culture/`、`/en/culture/` | `marx_s_blog_3` | `marx_s_blog_mobile_culture_hub` | §2.2 |
| **M8-6-3** | Essays | `/talks/`、`/en/talks/` | `marx_s_blog_talks_blinko_1` | `marx_s_blog_talks_blinko_2` | §2.3 |
| **M8-6-4** | Sponsorship | `/donate/`、`/en/donate/` | `marx_s_blog_donate_supporters_2` | `marx_s_blog_donate_supporters_1` | §2.4 |
| **M8-6-5** | Series | `/series/`、`/series/<slug>/`、`/en/series/…` | `marx_s_blog_series_collections_1` | `marx_s_blog_series_collections_2` | §2.5 |
| **M8-6-6** | Mobile Pages | `/`、`/article/<slug>/`、`/albums/`、`/culture/` | Corresponding desktop page | 4 `mobile_*` drafts | §2.6 + §3 |

**Leaf cards must pass every item**: §1 all common items (G-01...G-24) + §2.x page-specific items + §6 decision rules. Passing only specific items but not common items does not count as PASS.

---

## 1. Common acceptance checklist (required on all 6 pages)

> Each item provides a **verification method**. `✅` means must hold; if not, item FAILs, per §6 decide REQUEST_CHANGES or ABORT.
> All DOM assertions are judged by **attribute/selector**, no "looks like" visual inspection.

### 1.1 Structure complete

| ID | Acceptance item | Verification method (executable) |
|---|---|---|
| **G-01** | Route accessible | Both zh and en routes `GET` return **200**; no meta-refresh redirect, no 301 chains; series zh-only en detail allowed 404 (see §2.5). |
| **G-02** | Unique h1 | In page main `h1` exactly **1**; page container has `aria-labelledby` pointing to that h1's `id`. |
| **G-03** | Heading levels continuous | `h1→h2→h3` No skipping levels; each `<section>` must have an accessible name (`aria-labelledby` or `aria-label`); empty headings are ignored. |
| **G-04** | Design blocks complete | §2.x "Required Blocks Table" must exist item-by-item and not be empty shells; missing one item is a FAIL; a second set of pages/cards not in the contract is a FAIL (D-0147 one page, one primary scheme). |
| **G-05** | Component reuse | Reuse shared components provided by the **Foundation Card** for cards/filters/tags/KPIs, etc.; this page must not duplicate a new set of button/card/badge styles. Page-level layout CSS is allowed, but a second visual language is not. |

### 1.2 Real data rendering

| ID | Acceptance item | Judgment criteria |
|---|---|---|
| **G-06** | Consistent counts | Page `data-*-total` = valid entries in data source; card count, group count, and detail count must align with total per the §2.x formula. A difference of 1 is a FAIL. |
| **G-07** | Fields complete, no falsification | Required fields for each record must be non-empty (§2.x field table); unknown fields **must not render empty tags or fill with 0 to impersonate known fields** (`games.ts` header comment specifies: if not counted, delete the field). |
| **G-08** | No placeholder fake data | The following patterns must have **0** hits in the main page HTML (case-insensitive): `示例`, `样例`, `sample-`, `placeholder`, `Lorem`, `待替换`, `seed（`, `TODO`, `FIXME`, `张三`, `李四`, `王五`, `赵六`, `测试用户`. Additionally, `data-*` source tags must not declare `seed`. |
| **G-09** | External links and images | External links must be `http(s)`; if opening in a new window with `target="_blank"`, must have `rel="noopener noreferrer"`; `<img>` must have readable `alt` (decorative `alt=""` + `aria-hidden`), and have `width/height` or `aspect-ratio`; **0 empty `src`, 0 broken images**. |
| **G-10** | CN/EN parity | zh/en total, entry id, and status must be consistent; en page h1 must be English; no Chinese body text leaked into en. zh-only series do not generate en details; language switcher returns to `/en/series/` (existing e2e covers this). |

### 1.3 Real empty state presentation

| ID | Acceptance item | Judgment criteria |
|---|---|---|
| **G-11** | Empty states are buildable | Trigger empty state via real §5 build; `astro build` exit code **0**; target route HTML must be produced (series exception: zero series = zero routes, see §2.5). |
| **G-12** | Empty states are verifiable | `data-<page>-status=empty` and `data-<page>-empty` exist and are visible, entry count is **0**, h1/nav/footer remain, and route is **200**. |
| **G-13** | No fake padding in empty states | In empty state: **0 entry cards**, no skeletons, no "0 items" empty cards, no placeholder images, no empty `<img>`; page must not impersonate empty state using hidden data. |
| **G-14** | Empty state/error state separation | empty and error are mutually exclusive; error includes a reason code and warning message; empty does not show error text, and error does not show the empty state block. |

### 1.4 a11y basics

| ID | Acceptance item | Judgment criteria |
|---|---|---|
| **G-15** | Zero axe blockers | Within the page main content scope, run `wcag2a/aa + wcag21a/aa + wcag22aa`: `serious + critical = 0` and `incomplete = 0`, light/dark on both themes. Reuse the axe config and scope from `e2e/pages-*.spec.ts`. |
| **G-16** | Keyboard and focus | Tab order = DOM order; every focusable element has a **≥2px** focus ring with color = `--color-ring-focus`; no `aria-hidden="true"` may wrap focusable elements. |
| **G-17** | Semantic | Use `ul/ol` for lists; use `aria-hidden="true"` for decorative numbering/status dots/rating ticks; use `role="progressbar"` for progress with readable `aria-valuenow/valuetext`; status must not rely on color alone. |
| **G-18** | Reduced motion | Under `prefers-reduced-motion: reduce`, **running animations = 0**; block displacement `<0.5px` (using the same criteria as `pages-talks-donate.spec.ts`). |

### 1.5 No layout overflow

| ID | Acceptance item | Judgment criteria |
|---|---|---|
| **G-19** | Horizontal overflow | 375/390/768/1024/1440 × light/dark: `document.documentElement.scrollWidth ≤ clientWidth + 1`; **0** out-of-bounds elements (excluding its own `overflow-x: auto/scroll/hidden/clip` container). |
| **G-20** | No text clipping | Each visible text block `scrollWidth ≤ clientWidth + 1`, or uses `text-overflow: ellipsis` and has `title`/`aria-label`; prohibit silent truncation of `overflow:hidden`. |
| **G-21** | Breakpoint contract | Per-page §2.x breakpoint tables hold; column counts and hidden blocks match `selection.md` (example: home ≤767 hides Popular/Blogroll; posts ≤768 sticky sidebar degrades; gallery <640/640–1023/≥1024 = 1/2/3 columns). |
| **G-22** | Mobile touch | Clickable elements **added or changed** in this card have hit areas **≥44×44 CSS px** (text links padded as needed), and adjacent clickable targets have spacing **≥8px**. Existing unchanged elements <44px: record S3 and list the owning page in the report; do not block this card's PASS. |

### 1.6 Performance and Evidence

| ID | Acceptance item | Judgment criteria |
|---|---|---|
| **G-23** | No performance regression | `pnpm run build:ci` + `python3 scripts/gates/perf-budget.py dist`: List page JS **≤28KB**, article page **≤40KB**, HTML p95 **≤150KB**; CLS **≤0.05** @390/1440; no new third-party requests in the empty state of this page. |
| **G-24** | Complete evidence | `docs/_reviews/M8-6/<card>/report.md` includes an "acceptance item → command → output → conclusion" table; screenshots must include at least 1440 light/dark + 390 light + 375 light (mobile full acceptance requires an additional 375 dark and interaction screenshots); screenshot filenames must include page/width/theme. |

---

## 2. Page-by-page acceptance items

> For each page, provide the "data table" first, followed by "required blocks / data / empty state / mobile / baseline".
> Use numbering **P1-01...P5-06** for page-specific items; use §3.4's **M-01...M-16** for the 4 mobile pages. Card faces may reference these IDs directly.
> Reuse existing spec items directly without duplicating assertions; new cards only supplement new visual and mobile items for this page.

### 2.1 M8-6-1 · Game `/games/`

**Data**

| Item | Value |
|---|---|
| Routing | `/games/`、`/en/games/` |
| Design files | Desktop `gaming_hub_2`; mobile `gaming_hub_1` |
| Data sources | `src/data/entities/games.ts`（typed，`normalizeCollection` + `gameSpec`） |
| Existing spec | `e2e/pages-c1-devices-games.spec.ts` |
| Empty state toggle | `PUBLIC_GAMES_STATE=empty`; error state `=error` |
| visual baseline | **Not in** `pages.visual` PAGES → this milestone only produces evidence screenshots (§4 V-06) |

**Required sections (missing any = FAIL)**

| ID | Sections | Selector / assertion |
|---|---|---|
| **P1-01** | Page container | `article.entities.entities--games` exactly 1; `data-games-status="ok"`, `data-games-total`, `data-games-groups`, `data-games-stale`, `data-games-updated` present |
| **P1-02** | h1 | `#games-title` exactly 1, `aria-labelledby="games-title"` |
| **P1-03** | Hero meta | Total chip always present; `已通关` chip only when `finishedCount>0`; `小时` chip only when `totalHours>0`; updated time chip only when `feed.updated` non-empty |
| **P1-04** | Grouping | Under `.game-sections`, `.entities-section` count = `data-games-groups`; fixed order `playing → finished → backlog → shelved`; each group h2 `id="game-state-<status>"` |
| **P1-05** | Cards | `.game-card` count = `data-games-total`; sequence numbers 1..N match visual order; each card has non-empty title/platforms/statusText/note |
| **P1-06** | Rating | When `rating` is present: 5-step scale, lit count = rating, visible text `x/5`; when `rating` is absent: 0 steps, no empty rating text |
| **P1-07** | Streaming topology | Per `selection.md` §4.10 **render on desktop only**; hidden at ≤767 (not content; a showcase slot). |

**Data Authenticity Check**

- All 4 current `games.ts` items are `id=sample-*`, titles contain "(example)", and `meta.source="seed（待替换为真实记录）"` → **G-08 immediate FAIL**. Card must choose one of two:
  1. Replace with real gameplay records (real title/platform/status/one-sentence review; if `hours`/`rating` are missing, delete the field; do not fill with 0);
  2. Remove example entries so the page goes live in a **real empty state** (empty state is a designed state, not a defect).
- Total `hours` = sum of all `hours`; entries without `hours` are excluded from the total and not counted as 0 in derived metrics like "average".

**Empty State (§5 method)**

- `PUBLIC_GAMES_STATE=empty` build → `data-games-status=empty`, `data-games-total=0`, `data-games-groups=0`, `[data-games-empty]` are visible, `.game-card` = 0, h1 and footer remain.
- Error state `=error` → `[data-games-error]` is visible with a reason code; **no** empty state block should appear.

**Mobile (minimum, not full 4 pages)**

- 375/390: single column; status filter (if implemented) scrolls horizontally and is keyboard/touch accessible; stream topology hidden; 16:9 banner does not crop faces; no horizontal overflow; clickable elements ≥44×44.

**Visual baseline**

- Not in PAGES → no new gated baseline. Evidence: four screenshots (1440 light/dark + 390 light + 375 light).
- If this card is moved to shared components/shells → run **full** 42×2 + atoms 72×2 per §4 V-01...V-04 (executed by operator/CI at the end of the batch, not within this card).

---

### 2.2 M8-6-2 · Culture `/culture/`

**Data**

| Item | Value |
|---|---|
| Routing | `/culture/`、`/en/culture/` |
| Design files | Desktop `marx_s_blog_3`; mobile `mobile_culture_hub` |
| Data sources | `src/data/bangumi.json` (current 31), `src/data/douban.json` (current 10), `src/data/entities/music.ts` (same entity contract) |
| Existing spec | `e2e/pages-culture.spec.ts` |
| Empty state toggle | `PUBLIC_CULTURE_STATE=empty`; missing entity `PUBLIC_CULTURE_OMIT=music,douban` |
| visual baseline | **In** PAGES (`culture`) → update 6 visual changes × 2 platforms (§4 V-05) |

**Required blocks**

| ID | Sections | Selector / assertion |
|---|---|---|
| **P2-01** | Page container | `article.entities.entities--culture` exactly 1; `data-culture-status/entries/raw/unique/overlap/hidden` all present |
| **P2-02** | h1 | `#culture-title` exactly 1 |
| **P2-03** | Entry card | When all three sources are present, `.culture-grid__item` = 3; each card has 1 internal link, 3 stat items, and a non-empty category |
| **P2-04** | Count identity | `raw − overlap = unique`; `data-culture-entries` = actual rendered card count; each card `count > 0` (a source with 0 entries renders no card) |
| **P2-05** | Route probe | Each card's link target must exist in `src/pages/<href>/index.astro`; no entry may lead to a 404 |
| **P2-06** | Mobile 4 sections | Per `mobile_culture_hub`: anime/bookshelf/movie/music four sections with snap horizontal swipe; each section has an accessible heading; sections without content render no empty track |

**Data authenticity**

- All three sources come from real JSON/typed data; do not generate empty cards or fake entries just to fill 4 sections.
- Keep the Douban/playlist same-source 4-entry dedup rule: the page reports both "raw / deduped" counts; reporting only one flattering number is prohibited.
- When a cover/entry is missing, use `EmptyState` or hide the whole card; do not introduce third-party cover proxies.

**Empty state**

- `PUBLIC_CULTURE_STATE=empty` → `data-culture-status=empty`, `entries=0`, `raw=unique=overlap=0`, `data-culture-hidden="bangumi,douban,music"`, `[data-culture-empty="no-entries"]` visible, 0 cards.
- `PUBLIC_CULTURE_OMIT=music` → 2 cards, music card disappears, other counts unchanged, `data-culture-hidden` includes `music`.

**Mobile (one of the full 4 pages)**

- Beyond all M items in §3.4, this page's specifics: four-section horizontal swipe `scroll-snap-type` works; keyboard Tab reaches every section's cards; horizontal swipe container height doesn't jump; no "half-cropped card"; touch swipe doesn't conflict with page vertical scrolling.

**Visual baseline**

- `pages.visual` already has `culture`: visual changes update `culture-{light,dark}-{375,768,1280}.png` 6 shots × 2 platforms; the other 36 shots must show 0 diff.
- If a data refresh (bangumi/douban update) changes counts/cards, per §4 V-08 update that page's 6 baselines in the same PR and verify the diff contains only content changes.

---

### 2.3 M8-6-3 · Essays `/talks/`

**Data**

| Item | Value |
|---|---|
| Routing | `/talks/`、`/en/talks/` |
| Design files | Desktop `talks_blinko_1` (left 3.5-column sticky filter + right timeline); mobile `talks_blinko_2` |
| Data sources | `src/data/talks.json` (currently 8 real memos) → `loadSiteTalks` adapter |
| Existing spec | `e2e/pages-talks-donate.spec.ts` |
| Empty state toggle | `PUBLIC_TALKS_STATE=empty`; error state `=error` |
| visual baseline | Not in PAGES → evidence screenshot (§4 V-06) |

**Required blocks**

| ID | Sections | Selector / assertion |
|---|---|---|
| **P3-01** | Page container | Exactly 1 `article.talks`; `data-talks-status` and `data-talks-total` exist |
| **P3-02** | h1 | `h1.talks-title#talks-title` exactly 1 |
| **P3-03** | Hero meta | Count chip is always present; tag count chip only when `tags.length>0`; recent time chip only when newest exists |
| **P3-04** | Timeline | Use `<ol>`; `.essay-card` count = `data-talks-total`; `id` is unique (anchor/deduplication) |
| **P3-05** | Card fields | Body is non-empty and **has excluded `#话题`**; external links `http(s)` + `target="_blank"` + `rel` include `noopener`; images have `alt` and dimensions |
| **P3-06** | Desktop filter | Sticky left sidebar remains at ≥1024; degrades to top horizontal scroll at 768–1023 (must not compress body content) |
| **P3-07** | Tag cloud | Render `.talks-topics` if in ok state; do not render in empty state |

**Data authenticity**

- The `datetime/display/content/url/images` of the 8 memos come from real captured snapshots; do not insert example cards for visual filler.
- `#话题` only used for filtering/tag cloud, not left in body; same id not duplicated; time display does not conflict with `datetime`.

**Empty state**

- `PUBLIC_TALKS_STATE=empty` → `data-talks-status=empty`, `total=0`, `[data-talks-empty]` visible, `.essay-card`=0, `.talks-topics` not rendered, h1 still present.
- `=error` → `[data-talks-error]` + `Alert warning` + reason code, and no empty state block appears.

**Mobile (minimum)**

- 375/390 single column; sticky left column switches to a top horizontal scroller at ≤768; timeline has no horizontal overflow; card body text and images are not clipped; external link tap targets ≥44×44.

**Visual baseline**

- Not in PAGES → no new gated baseline; evidence: 1440 light/dark + 390 light + 375 light, 4 screenshots.

---

### 2.4 M8-6-4 · Sponsor `/donate/`

**Data**

| Item | Value |
|---|---|
| Routing | `/donate/`、`/en/donate/` |
| Design files | Desktop `donate_supporters_2` (3-column payment cards + annual ledger + honor roll + FAQ); Mobile `donate_supporters_1` |
| Data sources | `src/data/donators.json` (ledger) + `src/config/ui.ts`'s `donatePage.accounts` (wechat/alipay/paypal tiers) + `src/assets/qr/*` |
| Existing spec | `e2e/pages-talks-donate.spec.ts` |
| Empty state toggle | `PUBLIC_DONATE_STATE=empty`、`=error`、`=no-accounts` |
| visual baseline | Not in PAGES → evidence screenshot (§4 V-06) |

**Required blocks**

| ID | Sections | Selector / assertion |
|---|---|---|
| **P4-01** | Page container | `article.donations` exactly 1; `data-donate-status/total/accounts/enabled` all present |
| **P4-02** | h1 | `h1.donations-title#donate-title` exactly 1 |
| **P4-03** | Payment methods | 3 `.qr-card`s (wechat/alipay/paypal); each QR code has readable `alt`; `src=""` count is **0** |
| **P4-04** | Honor roll | `.donator` count = `data-donate-total`; each name/amount/date is non-empty; `amount` value > 0 |
| **P4-05** | Acknowledgments/FAQ | `.donations-thanks` is persistent; FAQ items are non-empty |
| **P4-06** | Annual ledger | New component: table has `caption`, header `th[scope]`; at 375px, switch to card list or container horizontal scroll, **must not** break page layout |

**Data Authenticity Special Task (Current Blocker)**

- The current 4 items in `src/data/donators.json` are `张三 / 李四 / 吴十 / 郑十一`, verified to appear in `dist/donate/index.html` → **G-08 direct FAIL**. Cards must choose one:
  1. Replace with real donation records (real nickname, amount, date; can be anonymized, but cannot use obvious placeholder names);
  2. Clear the ledger to let the honor roll show a real empty state (page already has `data-donate-empty` branch).
- Payment QR codes are real assets (wechat-pay.png / alipay.jpg / paypal.png), do not use example images; PayPal external links must be real `http(s)`.

**Empty state**

- `PUBLIC_DONATE_STATE=empty` → `data-donate-status=empty`, `total=0`, `[data-donate-empty]` visible, `.donator`=0, `data-donate-accounts=0`, no `.donations-methods`, no empty `src`, `.donations-thanks` remains.
- `=no-accounts` → The actual output of the current build fixture is `status=empty`, `accounts=0`, `donators=0`, `[data-donate-no-methods]` visible, with no QR code/empty images. It is only used to verify "do not render empty `<img>` when no payment method exists", **not** to verify "ledger exists but no payment method" (current toggle does not provide this state; requires configuration injection point, out of scope for this card).
- `=error` → `[data-donate-error]` + reason code, and no empty state blocks appear.

**Mobile (minimum)**

- 375/390: Payment cards in single column; ledger draft becomes card list at 375px (no horizontal scroll); QR codes do not overflow; clickable area ≥44×44; amount and date do not wrap or misalign.

**Visual baseline**

- Not in PAGES → Evidence: 1440 light/dark + 390 light + 375 light (four images).

---

### 2.5 M8-6-5 · Series `/series/` + `/series/<slug>/`

**Data**

| Item | Value |
|---|---|
| Routing | `/series/`, `/series/<slug>/`; `/en/series/…` only if the series has English articles |
| Design files | Desktop `series_collections_1`; mobile `series_collections_2` |
| Data sources | Article frontmatter `series` + `seriesOrder` (content contract v5, D-0145) |
| Existing spec | `e2e/series.spec.ts` + `scripts/series/build-e2e-fixture.mjs` |
| Empty state | **Zero series = Zero routes** (`getStaticPaths` returns `[]`) |
| visual baseline | Not in PAGES; and current baseline build **cannot** produce `/series/` (fixture 0 series) → exempt from this milestone, see below |

**Required blocks**

| ID | Sections | Selector / assertion |
|---|---|---|
| **P5-01** | Index | Exactly 1 `.series-hub`; `ul.series-list[data-count=N]`, N = number of series with published articles |
| **P5-02** | Index sorting | Sorted by display name; each `.series-item` includes name, link, `共 N 篇文章`, last updated |
| **P5-03** | Details | `.series-detail`: exactly 1; `h1`: exactly 1; `ol.series-posts[data-count]` |
| **P5-04** | Post order | Sort ascending by `seriesOrder` first; default: ascending by `pubDate`; sequence number `01..`; link all `/article/<slug>/` |
| **P5-05** | Exclusions | Articles without `series` must not appear in indexes or series listings |
| **P5-06** | Series navigation on article pages | `.series-nav` shows "01 / 02", marks current item; first item has "Next" only, last has "Previous" only |

**Data authenticity**

- Series name derived from slug, no extra `seriesTitle`; `series` must be lowercase ASCII kebab; duplicate `seriesOrder` does not fail build, falls back to `pubDate`
- Single-article series can generate pages (missing `seriesOrder` does not block), must not hide single-article series for "minimum two" rule

**Empty state (special: no route)**

- Build with `CONTENT_ARTICLE_BASE=e2e/fixtures/pages-visual/content/article` (fixture with **0 articles in series**):
  - Build exits 0
  - Output directory **does not contain** `series/`
  - `/series/` request returns **404**
  - No empty `/series/` page or "No series" placeholder
- Verified: build generates 129 pages / 2m19s, `test-results/m86-empty-a/series` does not exist (see §5 evidence)

**Mobile (minimum)**

- 375/390: single-column index; single-column details; `.series-step` grid does not overflow horizontally; items collapse for >12 in series (per design); numbers and titles do not overlap

**Visual baseline**

- **No new gated baselines in this milestone**. Reasons (facts, not preferences):
  1. `pages.visual` fixture has 6 articles, **0 with `series`**, baseline build does not generate `/series/`
  2. Adding article with `series` to fixture changes `/`, `/archives/` article lists, shifts existing 42 baselines
  3. Series pages in PAGES require separate platform card (dedicated fixture/visual suite), not in M8-6 leaf card
- Evidence: 1440 light/dark, 390 light, 375 light, + `series.spec.ts` all green

---

### 2.6 M8-6-6 · Mobile pages (full acceptance for 4 pages)

> This card is not a new route, but **full visual acceptance** of 4 existing routes and fixes discovered issues. Selection scope and rationale see §3; full checklist see §3.4.

**Scope**

| # | Routing | Design files | Verified mobile implementation details |
|---|---|---|---|
| 1 | `/` | `marx_s_blog_mobile_home` | ≤767 hides `.popular-section` / `.friends-section`; footer retains access |
| 2 | `/article/<slug>/` | `marx_s_blog_mobile_article_detail` | ≤1023 `.post-toc-drawer[popover]` in right drawer; `.post-toolbar` sticky; desktop `.toc.post-toc` |
| 3 | `/albums/` | `marx_s_blog_mobile_albums_gallery` | `.albums-wall` <640=1 column, 640–1023=2 columns, ≥1024=3 columns; `.album-grid` syncs column-count |
| 4 | `/culture/` | `marx_s_blog_mobile_culture_hub` | Single entry card; four horizontal swipe sections delivered by M8-6-2 |

**Per-page additional structural assertions**

- `/`: `.home` and `.home-shell` exist; h1/author card/recent posts/essays/photos appear on first screen or within one screen after; popular/friends links at ≤767 `display:none` and do not occupy layout height.
- `/article/…`: `.post` exists; content readable without JS (h1 + first paragraph visible under `javaScriptEnabled:false`); TOC trigger clickable; drawer closed state does not occupy viewport (`display:none`), open state `::backdrop` uses `--color-bg-scrim`.
- `/albums/`: `.albums-wall` column count matches breakpoints; after lightbox opens `Esc` closes, focus returns to trigger element; adjacent images preload ≤1.
- `/culture/`: Four horizontal swipe sections operable by touch/keyboard; each section title screen-readable; empty sections render no empty tracks.

**Evidence**

- 4 routes × 2 themes = **8 screenshots 375×812**; 
- 390×844 overflow logs (0 out-of-bounds);
- Interaction screenshots: TOC drawer open/close, lightbox open, four-section swipe start/end, 1 each.

---

## 3. Mobile 4-page selection scope

### 3.1 Selection result

**Full mobile acceptance = 4 pages**:

1. `/`（`mobile_home`）
2. `/article/<slug>/`（`mobile_article_detail`）
3. `/albums/`（`mobile_albums_gallery`）
4. `/culture/`（`mobile_culture_hub`）

**Remaining pages (games / essays / sponsors / series) = minimum checks only**, general items not reduced, only mobile-specific interaction items reduced (see §3.5).

### 3.2 Why these 4 pages (verifiable reasons, not arbitrary)

1. **Design input only provides these 4 `mobile_`-prefixed "primary mobile page" mockups**: `mobile_home`, `mobile_article_detail`, `mobile_albums_gallery`, `mobile_culture_hub`. Other mobile canvases are either page-paired mobile breakpoints (e.g., `gaming_hub_1`, `talks_blinko_2`, `donate_supporters_1`, `series_collections_2`) or overlays/sub-states (`slide_over_toc_sheet`, `waline_comments_drawer`, `quote_card_drawer`, `redirect_guard`, etc.). Acceptance should prioritize targets with complete mobile pages explicitly provided by design, rather than splitting all 27 mobile canvases into pages.
2. **Cover 4 distinct mobile interaction risk categories**:
   - Home: long list + first screen + mobile-hidden blocks;
   - Post: long-form reading + sticky toolbar + drawer/focus/scroll lock;
   - Gallery: image grid + lightbox + touch gestures + column breakpoints;
   - Culture: data aggregation + horizontal snap tracks + card touch.
   These 4 categories cover all interaction patterns in M8-6 six pages that could cause mobile incidents; remaining 4 pages are static lists/details, risk patterns already covered.
3. **These 4 pages are already in the PAGES matrix of `pages.visual`** (home / article / albums / culture), 375-width baseline exists. Full mobile acceptance can reuse existing baselines and spec, no new viewport matrix, no added CI fixed cost.
4. **The remaining 4 pages (games/essays/sponsor/series) mobile drafts are responsive results of the same page, not independent interactions**; their mobile risks (single column, filter horizontal scroll, ledger cardification, entry collapse) can be covered with minimal checks; marginal benefit of full acceptance is lower than maintenance cost.

### 3.3 Why not other pages / not all 27 screens

- Games/essays/sponsor/series mobile drafts exist, but they are **page-level redesigned mobile breakpoints**; their visual acceptance is already included in each leaf card's §2.x; doing another 'full mobile acceptance' would duplicate the same set of common items.
- The 27 mobile canvas overlays (TOC, comments, search, share, quote cards, encryption, navigation guards) belong to M7 overlay cards, which have been accepted by `overlays.spec.ts` / individual overlay specs, not M8-6 page acceptance.
- Expanding 4 pages to 27 would cause M8-6 mobile acceptance budget (4 person-days) to spiral out of control without increasing risk coverage.

### 3.4 Complete Mobile Acceptance Items (M-01...M-16)

| ID | Acceptance item | Judgment criteria |
|---|---|---|
| **M-01** | Routing and Theme | At 375×812, light/dark are all 200; `html[data-theme]` is correct. |
| **M-02** | No horizontal overflow | At 375 and 390 breakpoints: `scrollWidth ≤ clientWidth + 1`; 0 out-of-bounds elements. |
| **M-03** | Above the fold effective | h1 is within the fold (`top < 812` and `bottom > 0`); the fold is not just navigation/blank. |
| **M-04** | Mobile Navigation | `#nav-menu-btn` is visible; after clicking, `aria-expanded=true` and menu are visible; `Esc`/click outside to close; focus is not trapped in the menu. |
| **M-05** | Touch Targets | New/modified clickable elements in this card ≥44×44 CSS px; spacing between adjacent targets ≥8px (existing unmodified elements follow G-22 S3). |
| **M-06** | Body Readability | Body text ≥16px, line height ≥1.7; no fixed-height clipping; does not require pinch-to-zoom to read. |
| **M-07** | Image Stability | Has `width/height` or `aspect-ratio`; CLS ≤0.05; no horizontal image overflow; `alt` exists. |
| **M-08** | Occlusion Check | Sticky header/toolbar does not cover anchor title (`scroll-margin-top ≥ 头部高度`); no bottom overlay covers footer/last content. |
| **M-09** | Safe area | Fixed bottom elements have `env(safe-area-inset-bottom)`; top elements do not intrude on notch. |
| **M-10** | Drawer/Lightbox | Open/close, `Esc`, click overlay, focus trap, focus restoration, scroll lock/restore all work; closed state does not occupy viewport, causes no layout shift. |
| **M-11** | Reduced motion | Under `prefers-reduced-motion: reduce`, 0 running animations, displacement <0.5px. |
| **M-12** | No hover dependency | All actions usable on touch devices (no buttons/copy that appear only on `:hover`). |
| **M-13** | a11y | At 375, axe serious/critical=0, incomplete=0, light/dark dual themes. |
| **M-14** | Clean runtime | 4 routes with no uncaught exceptions; internal document/script/stylesheet requests have no 4xx/5xx (excluding third-party and image stubs). |
| **M-15** | Content alignment | Mobile item count matches desktop; only contract-permitted omissions allowed (home popular/links, game streaming topology), and omissions have footer/entry alternatives. |
| **M-16** | Evidence | Per page 375 light/dark = 8 shots + 390 overflow log + interaction screenshots (§2.6). |

### 3.5 What does "minimum check" include

Remaining 4 pages (Games/Essays/Sponsors/Series) must pass at 375×812:

- G-01 route 200, G-02 unique h1, G-04 required sections, G-11...G-14 empty states, G-15 axe, G-19 no overflow, G-20 text not clipped, G-22 touch targets;
- **Not required** mobile nav details beyond M-04 (M-04 still required), M-09 safe area, M-10 drawer interactions (these pages have no drawers), M-16 375 dual-theme eight evidences;
- Still require 375 light evidence 1 shot + 390 overflow log 1 (1440 dual-theme evidence see G-24).

---

## 4. Dual-platform visual baseline adjudication table

### 4.1 Factual baseline (align first, then adjudicate)

| Item | Current facts |
|---|---|
| Page matrix | `e2e/pages.visual.spec.ts`'s `PAGES` = 7 routes (`/`, `/article/beszel-server-monitoring-guide/`, `/archives/`, `/albums/`, `/culture/`, `/projects/`, `/404/`) |
| Viewport / Theme | 375 / 768 / 1280 × light / dark = **42 per platform** |
| Atom Baseline | `design-atoms.visual.spec.ts` = **72 per platform** |
| Platform Directory | macOS `e2e/__screenshots__/pages/`；Linux `e2e/__screenshots__/pages-linux/` |
| Threshold | macOS `maxDiffPixelRatio: 0.001`；Linux `maxDiffPixels: 0` |
| Baseline Build | `node scripts/visual/build-pages-baseline.mjs`: 6 fixed fixture articles (`e2e/fixtures/pages-visual/content/article`), `ARTICLE_REPO_PATH` pointing to non-existent paths, third-party request stubbing |
| Build Content Facts | fixture **0 posts with `series`** → `/series/` not in baseline dist; `/games/`, `/talks/`, `/donate/` read live repo data; `/culture/` reads live bangumi/douban/music |
| CI hard assertion | job `visual (atoms 72 + pages 42 · linux baselines)`; two passes `grep -qE "^ +42 passed"`; count hardcoded in 5 places (job name / comment / 2 grep locations / error copy) |

### 4.2 Decision table (apply directly by `git diff` path)

> **Rule**: execute the action of whichever row matches; when multiple rows match simultaneously, take the row with the **larger action** (full > single-page > none).
> The 'no baseline' row must also submit alternative evidence; cannot submit nothing.

| ID | Trigger conditions (determined by changed files/type) | Dual-platform baseline action | Exemptable? |
|---|---|---|---|
| **V-01** | `packages/tokens/**`、`src/styles/tokens/**`、`src/styles/fonts.css` | atoms 72 + pages 42, **full regeneration**, one set each for macOS and Linux | No |
| **V-02** | `src/styles/base.css`、`src/styles/components.css` | atoms 72 + pages 42, full | No |
| **V-03** | `src/layouts/**`、`src/components/Layout/**`（Header/Nav/Footer/shell） | atoms 72 + pages 42, full | No |
| **V-04** | `src/components/UI/**` or other shared components used by ≥2 PAGES routes | atoms 72 + pages 42, full | No |
| **V-05** | Page partial: `src/styles/pages/<page>.css`, `src/components/<Page>/**`, `src/pages/<page>/**`, and that page ∈ PAGES | **Only that page's 6 screens** (2 themes × 3 viewports) × 2 platforms | No |
| **V-06** | Page partial change, and that page ∉ PAGES (currently: `games` / `talks` / `donate` / `series`) | **No new gated baselines**; submit 1440 light/dark + 390 light + 375 light evidence; entering PAGES requires separate platform card | Yes (substitute with evidence) |
| **V-07** | Only copy/text change, and that page ∈ PAGES | That page 6 screens × 2 platforms (text is also pixels) | No |
| **V-08** | Only data change: `src/data/**`, `content/**`, RSS snapshot | If data is consumed by PAGES routes (currently: `bangumi.json`/`douban.json`/`music.ts` → `/culture/`; `pages-visual`'s 6 articles → home/article/archives), **update consuming page's 6 screens × 2 platforms in same PR**. Only alternative: that data is frozen by `scripts/visual/build-pages-baseline.mjs`'s fixture (currently only article fixture belongs to this category), then use fixture build to run 0 diff. | No (consumer pages must handle) |
| **V-09** | Only JS behavior changes, no first-screen rendering changes (lazy load, keyboard, drawer toggle) | No baseline; deliver before/after screenshots + corresponding e2e pass output | Yes |
| **V-10** | Only a11y attributes (`aria-*`/`role`/`tabindex`), no visual diff | No baseline; deliver axe report (serious/critical=0) | Yes |
| **V-11** | Only external images/third-party embeds | No baseline (baseline build already stubs external requests) | Yes |
| **V-12** | Only docs/tests/tools: `docs/**` (except `__screenshots__`), `e2e/**` (except `__screenshots__`), `scripts/**` (non-build) | No baseline | Yes |
| **V-13** | Add/remove PAGES routes | Add/remove 6 images × 2 platforms per page; sync `ci.yml` 5 counts; run twice | No |
| **V-14** | Change baseline fixture content or `scripts/visual/build-pages-baseline.mjs` | pages 42 full × 2 platforms (fixture changes shift all list pages) | No |

**One-liner**: **Touch shared surface → full 42+72 dual-platform; touch single page inside PAGES → that page 6 images dual-platform; touch single page outside PAGES → evidence screenshot; touch only data/JS/a11y/docs → exempt per V-08...V-12 but must provide evidence.**

**Decision needs only two facts** (both directly checkable in files, no subjective items):
1. Whether changed files hit left-side glob (`git diff --name-only`);
2. Whether target page is in `e2e/pages.visual.spec.ts`'s `PAGES` array (`grep` gives answer).
The two facts combine into only three actions: "full / single-page / no-baseline+evidence"; there is no fourth interpretation.

### 4.3 Operational commands (copy-paste ready)

**macOS (generate only on darwin; must not impersonate Linux)**

```bash
node scripts/visual/build-pages-baseline.mjs
PLAYWRIGHT_BASELINE_PLATFORM=macos pnpm exec playwright test e2e/pages.visual.spec.ts --update-snapshots
PLAYWRIGHT_BASELINE_PLATFORM=macos pnpm exec playwright test e2e/pages.visual.spec.ts --reporter=list --retries=0
PLAYWRIGHT_BASELINE_PLATFORM=macos pnpm exec playwright test e2e/pages.visual.spec.ts --reporter=list --retries=0
```

**Linux (official image; same 1.63.0 as CI `container.image`)**

```bash
rsync -a --delete --exclude .git/ --exclude node_modules/ --exclude .astro/ \
  --exclude dist/ --exclude test-results/ --exclude playwright-report/ ./ /tmp/m86-linux/
cd /tmp/m86-linux
docker run --rm --shm-size=2g -v "$PWD":/work -w /work \
  mcr.microsoft.com/playwright:v1.63.0-noble bash -lc \
  'corepack pnpm exec astro build && corepack pnpm run visual:build:pages && \
   corepack pnpm exec playwright test e2e/pages.visual.spec.ts -g "<page>" \
     --update-snapshots=all --reporter=line'
# Full review (no update, run twice)
docker run --rm --shm-size=2g -v "$PWD":/work -w /work \
  mcr.microsoft.com/playwright:v1.63.0-noble bash -lc \
  'corepack pnpm exec playwright test e2e/pages.visual.spec.ts --reporter=list --retries=0' \
  | tee /tmp/m86-linux-pages.log
grep -qE "^ +42 passed" /tmp/m86-linux-pages.log && echo MATCH
```

### 4.4 Baseline discipline (violate any → REQUEST_CHANGES)

1. **Dual-platform paired**: macOS and Linux each generate; must not use macOS screenshots to impersonate Linux, nor submit only one platform.
2. **Only target page changes**: V-05/V-07 allows only the target page's 6 PNGs to change; the other 36's mtime/sha256 must remain unchanged (run `shasum` comparison before and after update).
3. **Two runs, no retry**: `--retries=0` runs twice consecutively all green to be stable; retry pass counts as unstable.
4. **Inspect diff before commit**: Baseline changes must be manually/vision inspected for diff regions, confirming expected visual changes, not cropping/blank/wrong page; report must include diff summary.
5. **CI job sync**: Update `ci.yml` in 5 places for any page changes; `grep -RIn "pages 42\|42 passed\|7 页" .github/workflows/ci.yml` must match current matrix.
6. **Baseline separate commit**: Keep `test(visual): ...` separate from feature code for easier rollback.

### 4.5 M8-6 specific mapping

| Cards | Page in PAGES? | Card baseline action |
|---|---|---|
| Foundation card (shared components) | Site-wide | **Full** atoms 72 + pages 42 × 2 platforms (V-01...V-04) |
| M8-6-1 Game | No | No gated baseline; evidence (V-06) |
| M8-6-2 Culture | **Yes** | 6 images × 2 platforms (V-05); data refresh per V-08 |
| M8-6-3 Essay | No | No gated baseline; evidence (V-06) |
| M8-6-4 Sponsor | No | No gated baseline; evidence (V-06) |
| M8-6-5 Series | No, and baseline fixture doesn't generate `/series/` | **Exempt**; evidence (V-06). Requires separate platform card to enter PAGES |
| M8-6-6 Mobile page | home/article/albums/culture **Yes** | If visual changes occur, update the corresponding 375px column (within 6 images) × 2 platforms (V-05) |

---

## 5. Empty state acceptance method (real build, not mock)

### 5.1 Principles

Empty states must use the **same production build chain**, **same adapter**, and **same rendering branch**. Prohibitions:

- Playwright `route.fulfill` / `page.evaluate` removing DOM / injecting HTML;
- Hard-coding `if (import.meta.env.PUBLIC_X_STATE === "empty") <FakeEmpty/>` in the page;
- Maintaining a separate "empty state demo page" or using Photoshop on screenshots;
- Directly modifying real data files in the repository and forgetting to revert.

### 5.2 Two valid trigger methods

**A. Build-time adapter switch (applicable to games / culture / talks / donate)**

```bash
PUBLIC_<PAGE>_STATE=empty ./node_modules/.bin/astro build --outDir test-results/m86-<page>-empty
```

- `normalizeCollection({ force: "empty" })`, `staticFeed("empty")`, or the page's own `PUBLIC_CULTURE_STATE=empty` returns `status: "empty"`, and the page follows the `status === "empty"` branch as usual.
- This is a **real code path**, not a mock; however, equivalent checks in §5.5 are required to prove it is not a special case.

**B. Real empty data source (applicable to series; prefer B for other pages with data file injection points)**

```bash
CONTENT_ARTICLE_BASE=e2e/fixtures/pages-visual/content/article \
  ./node_modules/.bin/astro build --outDir test-results/m86-series-empty
```

- This fixture has 6 articles, **0 with `series`** → `getStaticPaths` returns `[]` → no `/series/` is produced.
- This is a "real empty set of data," not a mock: no fake records, just an empty set.

### 5.3 Page-by-page command table

| Page | Command (run from repo root) | Expected |
|---|---|---|
| Games | `PUBLIC_GAMES_STATE=empty ./node_modules/.bin/astro build --outDir test-results/m86-games-empty` | `data-games-status=empty`, `[data-games-empty]`, 0 cards |
| Culture | `PUBLIC_CULTURE_STATE=empty ./node_modules/.bin/astro build --outDir test-results/m86-culture-empty` | `data-culture-status=empty`, `[data-culture-empty="no-entries"]`, 0 cards |
| Culture (missing entities) | `PUBLIC_CULTURE_OMIT=music,douban ./node_modules/.bin/astro build --outDir test-results/m86-culture-omit` | Entry cards reduced, `data-culture-hidden` lists excluded sources |
| Essays | `PUBLIC_TALKS_STATE=empty ./node_modules/.bin/astro build --outDir test-results/m86-talks-empty` | `data-talks-status=empty`, `[data-talks-empty]`, 0 cards, no `.talks-topics` |
| Sponsorship | `PUBLIC_DONATE_STATE=empty ./node_modules/.bin/astro build --outDir test-results/m86-donate-empty` | `data-donate-status=empty`, `[data-donate-empty]`, 0 `.donator`, no `.donations-methods` |
| Sponsorship (no payment methods) | `PUBLIC_DONATE_STATE=no-accounts ./node_modules/.bin/astro build --outDir test-results/m86-donate-no-accounts` | `data-donate-accounts=0`, `[data-donate-no-methods]`, no code images / empty `src` (current fixture also clears the ledger, see §2.4) |
| Series | `CONTENT_ARTICLE_BASE=e2e/fixtures/pages-visual/content/article ./node_modules/.bin/astro build --outDir test-results/m86-series-empty` | No `series/` directory; `/series/` 404 |

**Batch build (tested on this card)**:

```bash
CONTENT_ARTICLE_BASE=e2e/fixtures/pages-visual/content/article \
PUBLIC_GAMES_STATE=empty PUBLIC_TALKS_STATE=empty \
PUBLIC_DONATE_STATE=empty PUBLIC_CULTURE_STATE=empty \
./node_modules/.bin/astro build --outDir test-results/m86-empty-a
```

Test output: `129 page(s) built in 2m 19s` (hot cache rerun ~20s), `Complete!`; `test-results/m86-empty-a/series` **nonexistent**; empty states correct on 4 pages (see §5.6 evidence).

### 5.4 Empty state assertion checklist (FAIL if any missing)

| # | Assertion | Description |
|---|---|---|
| E-01 | Build exit code 0 | Empty data must not break build |
| E-02 | Target route HTML exists | Series exception: `dist/series` must not exist |
| E-03 | `data-*-status=empty` | Attribute assertion uses quote-agnostic regex (see §5.5) |
| E-04 | `data-*-total=0` / `entries=0` / `accounts` expected values | Count must not persist |
| E-05 | `[data-*-empty]` in DOM and visible | Cannot be just `display:none` |
| E-06 | Entry card count 0 | 0 cards, 0 skeletons, 0 '0 items' empty cards |
| E-07 | h1 + nav + footer still present | Empty state is not full-page blank |
| E-08 | Error block does not appear | empty / error mutually exclusive |
| E-09 | Empty `src` count 0 | No empty images |
| E-10 | Series: `/series/` 404 and no empty shell page | Zero series = zero routes |

### 5.5 Anti-cheat and pitfalls

1. **Component layer 0 env branch**: `grep -rn "PUBLIC_.*_STATE" src/components` must be 0; switch can only appear in page frontmatter's `force:` param or adapter.
2. **Empty state must be driven by data state**: Condition for empty state block in page must be `status === "empty"` / `entries.length === 0`; `if (import.meta.env...)` direct rendering not allowed.
3. **Equivalence spot-check (once per batch)**: Pick a page, build once with 'forced empty' and once with 'real empty array', compare empty state block DOM/text (ignore hash/id) → must match. Mismatch means forced path is special-cased, judge FAIL.
4. **HTML collapsing removes quotes**: This repo's `html-collapse` compresses `data-games-status="empty"` into `data-games-status=empty` (observed). Therefore assertions must be written as:
   ```js
   /data-games-status=(?:"empty"|empty)/.test(html)
   ```
   Do not copy old spec's quoted style for `toContain('data-talks-status="empty"')`, otherwise false red.
5. **Post-build restore**: Empty state build artifacts only for assertions/screenshots; must rebuild normal `dist` before perf/visual/full e2e, cannot treat `test-results/*` as production artifact.
6. **Do not modify repo data**: Forbidden to change `src/data/*.json` to `[]` for empty state and commit; use switch or out-of-tree fixture.

### 5.6 Empirical evidence from this card (reproducible)

- Build: `129 page(s) built in 2m 19s` (hot cache rerun ~20s), exit 0; all four pages hit `h1=1`, `footer=1`, empty-state attribute once each.
- Artifact attributes (HTML collapsed, original):
  - Games: `data-games-status=empty`, `data-games-total=0`, `data-games-groups=0`, `data-games-empty=forced-empty`
  - Culture: `data-culture-status=empty`, `data-culture-entries=0`, `data-culture-hidden="bangumi,douban,music"`, `data-culture-empty=no-entries`
  - Essays: `data-talks-status=empty`, `data-talks-total=0`, `data-talks-empty=source-empty`
  - Sponsors: `data-donate-status=empty`, `data-donate-total=0`, `data-donate-accounts=0`, `data-donate-empty=source-empty`, `data-donate-no-methods`
  - Series: `test-results/m86-empty-a/series` does not exist.
- Card counts: four pages `game-card` / `culture-grid__item` / `essay-card` / `donator` all **0**.

---

## 6. PASS / REQUEST_CHANGES / ABORT criteria

### 6.1 Severity

| Level | Definition | Example |
|---|---|---|
| **S1 (Blocking)** | User-visible errors, data fabrication, accessibility blocking, cross-page contamination | Route 500, empty-state build failure, sample/dummy names in production, axe critical, any-width horizontal overflow >1px, PAGES page missing baseline for one platform |
| **S2 (Must fix)** | Does not affect usability but violates contract | Spacing/alignment, alt copy, focus order, **this card's changes** touch targets 40–43px, mobile hover-only, copy inconsistent with design |
| **S3 (Advisory)** | Record only, non-blocking | Comments, naming, non-user-visible cleanup |

### 6.2 Determination

| Conclusion | Condition | Action |
|---|---|---|
| **PASS** | G-01...G-24 all pass + §2.x special items all pass + evidence complete + **0 S1 / 0 S2 unclosed** | Allow merge; check off each item in report |
| **REQUEST_CHANGES** | There are 1 or more S1/S2, but fixable within this card scope (modify CSS/component/data/copy/supplement evidence) | List failed item IDs + repro commands; re-run corresponding items after fix; **must not** 'merge first, patch later' |
| **ABORT** | Cannot determine or cannot complete within card (see below) | Stop, do not merge; `kanban_block(kind=...)` or return to PM for re-split |

**Four explicit ABORT triggers** (only these four):

1. **Dependency not ready**: foundation card not merged, page cannot reuse shared component (`kind=dependency`).
2. **Data source unavailable and no valid empty state**: e.g., series has no real articles, sponsorship cannot provide real ledger and PO does not accept empty state launch (`kind=needs_input`).
3. **Cannot produce dual-platform evidence**: V-01...V-04 require full baseline, but Docker/CI unavailable and cannot recover within card (`kind=capability` or `transient`).
4. **Scope must exceed boundary**: fix requires modifying shared token/shell or second page, exceeding this card's ≤4 source files/≤300 lines boundary (D-0149) → return to PM to split foundation card/new leaf card, do not force in this card.

**Not ABORT cases**: visual dissatisfaction, design spec ambiguous but can use selection.md to decide, an S2 needs a few more lines changed — these are REQUEST_CHANGES, not ABORT.

### 6.3 Per-page 'Known Blockers Before Start'

> This is not a prediction of redesign outcome, but **current fact**: cannot PASS unless resolved within card.

| Page | Current | Conclusion |
|---|---|---|
| Games | `games.ts` 4 items all are `sample-*` + "(example)"; `dist/games/index.html` visible | **G-08 S1** → must replace with real record or delete example and use empty state |
| Culture | bangumi 31 / douban 10 / music entities all real data | No known S1; accept per §2.2 |
| Essays | `talks.json` 8 real memos | No known S1; accept per §2.3 |
| Sponsorship | `donators.json` 4 items are `张三/李四/吴十/郑十一`; `dist/donate/index.html` visible | **G-08 S1** → must replace with real record or clear ledger and use empty state |
| Series | Real articles have 2 series (`hermes-agent`, `sing-box`); baseline fixture has no series | No data S1; baseline exemption per §4.5, evidence must be complete. |
| Mobile Pages | Homepage hide, article drawer, gallery columns implemented; culture horizontal swipe pending M8-6-2. | Based on §3.4 actual measurement; any M item failure means S1/S2. |

### 6.4 Review Rules

- After fix, **only rerun failed items + affected baselines**, full card from scratch not required; but report must update failed item status and new evidence.
- Same failed item unfixed for two consecutive rounds → escalate to ABORT/return to PM, no more infinite REQUEST_CHANGES.
- No "PASS with follow-up"; open S2 equals REQUEST_CHANGES.

---

## 7. Leaf card reference template (PM copy directly)

```markdown
## Acceptance criteria

Ref `docs/_reviews/M8-6/acceptance-standard.md`:
- General: §1 G-01...G-24 all apply.
- Page-specific: §2.<n> (incl. required sections, data authenticity, empty state, mobile, baseline).
- Empty state: execute per §5 real build method, deliver build log + HTML assertions + screenshots.
- Visual baseline: execute per §4 V-0x; this page belongs to "PAGES in/out": <填写>.
- Verdict: §6; PASS requires 0 open S1/S2.

Known blockers before start: <从 §6.3 抄本页一行；无则写「无」>.
```

---

## 8. Facts and risks verified in this card (for PM/subsequent card reference)

1. **Game data is seed**: `src/data/entities/games.ts` header comment reads "Current entry is structure sample", 4 ids all `sample-*`, title contains "(Example)", `meta.source="seed（待替换为真实记录）"`. This is G-08 hard block.
2. **Sponsor roll is placeholder names**: `src/data/donators.json` are Zhang San/Li Si/Wu Shi/Zheng Shiyi; already in `dist/donate/index.html`. Also G-08 hard block.
3. **Series page cannot enter existing visual baseline**: `pages.visual` fixture has only 6 articles, 0 with `series`, build does not produce `/series/`; adding series fixture changes homepage/archive list, causing all 42 baselines to drift. Conclusion: M8-6 does not expand PAGES, series only for evidence; gated baseline requires separate platform card.
4. **Baseline build not frozen for data pages**: `/games/`, `/talks/`, `/donate/` read live repo data in baseline build; `/culture/` reads live bangumi/douban/music. If added to PAGES, any data refresh turns visual gate red. This is direct reason V-06 chose "no capacity expansion this milestone".
5. **HTML minification strips data attribute quotes**: measured `data-games-empty=forced-empty`; empty state assertions must be quote-agnostic (§5.5 item 4).
6. **Two mobile widths**: baseline uses 375, existing page spec uses 390 (`390×844`). This doc requires full mobile acceptance at both; minimum only 375.
7. **CI count hardcoded in 5 places**: `ci.yml` job name / comment / two `grep` / error copy; any PAGES change must sync, else CI fails with "count mismatch" (M6-6b precedent).
8. **Homepage mobile already hides popular/links** (`home.css` ≤767 `display:none`), article TOC drawer, gallery 1/2/3 columns also implemented; M8-6-6 should accept existing implementation, no rework.

---

## Appendix A · Per-page selectors and data attribute index

| Page | Root selector | Key data attributes | Card selector | Empty state selector |
|---|---|---|---|---|
| Games | `article.entities--games` | `data-games-status/total/groups/stale/updated` | `.game-card` | `[data-games-empty]`、`[data-games-error]` |
| Culture | `article.entities--culture` | `data-culture-status/entries/raw/unique/overlap/hidden` | `.culture-grid__item` | `[data-culture-empty]` |
| Essays | `article.talks` | `data-talks-status/total` | `.essay-card` | `[data-talks-empty]`、`[data-talks-error]` |
| Sponsorship | `article.donations` | `data-donate-status/total/accounts/enabled` | `.donator`、`.qr-card` | `[data-donate-empty]`、`[data-donate-error]`、`[data-donate-no-methods]` |
| Series | `.series-hub` / `.series-detail` | `ul.series-list[data-count]`、`ol.series-posts[data-count]` | `.series-item` / `.series-step` | None (zero series = no route) |
| Homepage | `.home` | — | `.post-featured`、`.post-item`、`.talk-card` | — |
| Articles | `.post` | — | — | — |
| Album | `.entities--albums` | `data-albums-status/total/photos/places/updated` | `.album-card` | `[data-albums-empty]` |

## Appendix B · Command index

```bash
# General gate
pnpm run gates:all
pnpm run type-check
pnpm run build:ci
python3 scripts/gates/perf-budget.py dist

# This page e2e
pnpm exec playwright test e2e/pages-c1-devices-games.spec.ts      # Games
pnpm exec playwright test e2e/pages-culture.spec.ts               # Culture
pnpm exec playwright test e2e/pages-talks-donate.spec.ts          # Essays / Sponsorship
pnpm run series:e2e                                               # Series
pnpm exec playwright test e2e/pages-home.spec.ts e2e/pages-article.spec.ts \
  e2e/pages-albums.spec.ts e2e/pages-culture.spec.ts              # Mobile 4 pages

# Visual baseline (per §4.3)
node scripts/visual/build-pages-baseline.mjs
PLAYWRIGHT_BASELINE_PLATFORM=macos pnpm exec playwright test e2e/pages.visual.spec.ts --update-snapshots
```

---

*This document is the acceptance contract for M8-6. Any deviations must be updated here before updating the card face.*
