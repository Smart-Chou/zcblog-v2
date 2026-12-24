# 26 · M8-6 shared components and token inventory (foundation card input)

> Card: `t_df1498a2` · Role: blog-design · Date: 2026-11-09
> Input baseline: `zcblog-v2/docs/DESIGN.md` **v1.1.0** (2624 lines) + `packages/tokens/tokens.json` **1.1.0** (340 lines, accent-500 already landed as `#A6331B` per D-0148) + `blog2.0/_design/stitch-v2/selection.md` (M6-0, 677 lines)
> This post only delivers **inventory + scope + spec highlights**; no page code written, no changes to `DESIGN.md` / `tokens.json` / any `.astro`.
> Repo status (verified): `main` = `b8baa9f`; no M8 plan file under `docs/`, the only plan source for M8-6 is `25-stitch-v2-plan.md` §3 (M8-6 lines).

---

## 0. One-page summary

1. **The color layer of the 6 pages is already compliant**: `entities(.css/-b)`, `culture`, `talks`, `donate`, `tags` — six page stylesheets with **0 hex / 0 rgb() / 0 hsl()** (the only hit is the "this file has 0 hex / rgb() / hsl()" comment in the file header); all colors go through v1.1 semantic keys (deduped count: **23 keys**, see §10.C1). The foundation card **does not need to touch palette/semantic**.
2. **The real duplication isn't in cards, it's in page headers and states**: page headers have **4 sets of class names reused across 5 pages**; subheadings 3 sets across 4 pages; meta info chips 4 sets across 4 pages; empty states 4 copies, error states 3. These four categories are the foundation card's targets.
3. **No new card shell**: `UI/atom/Card.astro` already implements §5.6.5 (border + radius-lg + hover shadow-3 + focus-within + reduced-motion); the site has **7 actual consumers** (`Index/Popular`, `Index/Friends`, `Article/RelatedPosts`, `Pages/FriendsContent`, `pages/index`, `pages/en/index`, `pages/[locale]/index`) + 3 docs/registration references. Cards on 5 pages only need to **switch to Card**; no new component needed.
4. **Minimum required foundation cards = 3 components**: `PageHero` (molecule), `SectionHead` (atom), `DataState` (molecule, with empty/error in two states). The remaining 8 items were marked "won't do"; reasons listed item by item in §6.2 (0 reuse, or 6 lines of in-page CSS cheaper than 1 component + 4 docs).
5. **Adding components changes the P9 denominator**: `verify-component-inventory.mjs` freezes `atom=10 / molecule=2 / total=47`; adding 3 components → `atom=11 / molecule=4 / total=50`, **must go through decision-log** (gate script comment verbatim: "Changing this = changing P9's definition, must go through decision-log"). This is the first nail for foundation cards; drive it first.
6. **Existing `PageHeader` / `EmptyState` cannot be reused**: they are v0.9 legacy, consuming `--color-title` / `--color-text` / `--color-muted` (these names are only in `packages/tokens/variables.css`, not tokens.json) and using font size `2rem`/`1.25rem`, `padding: 4rem`, and empty-state emoji `📭` — none are on the v1.1 scale. `DataState` **replaces** it rather than refactoring it.

---

## 1. Baseline and assumptions

| Baseline item | Adopted value | Source |
|---|---|---|
| Design system source of truth | DESIGN.md v1.1.0 | `zcblog-v2/docs/DESIGN.md:1` |
| Token source of truth | tokens.json 1.1.0 (palette: 43 keys / semantic: 52 keys, light=dark key set / primitive: full coverage) | `packages/tokens/tokens.json:1-4` |
| Generated artifacts | `packages/tokens/tokens.css` (line 274, **unlayered**), pages imported via `src/styles/tokens/tokens.css` soft links by route | `packages/tokens/tokens.css:1-9` |
| Accent color | `accent-500 #A6331B` / dark `accent-400 #E05D43`（D-0148） | `tokens.json:114-119` |
| Content width | `--layout-content 1200` / `--layout-content-wide 1140` / `--layout-article 780` | `tokens.json:325-327` |
| Breakpoints (closed set of 6) | 450 / 640 / 768 / 1024 / 1280 / 1440 (§3.10, N7 prohibits a 7th value) | `DESIGN.md:599-620` |
| Card granularity rules | Leaf card ≤4 source files / ≤300 lines / 25 min / 60 iter (D-0149, D-0152) | `decision-log.md:2043-2052, 2073-2078` |
| Component denominator | atom 10 + molecule 2 + ui 23 + layout 1 + page-organism 11 = 47 | `docs/component-inventory.json:5-12`、`scripts/gates/verify-component-inventory.mjs:61` |
| M6-0 page-by-page master plan | games=`gaming_hub_2`+`gaming_hub_1`；culture=`blog_3`+`mobile_culture_hub`；talks=`talks_blinko_1`+`talks_blinko_2`；donate=`donate_supporters_2`+`_1`；series=`series_collections_1`+`_2` | `selection.md:79-84` |

**Assumptions (handling for unproduced or unapproved items; all subject to revision)**

| # | Assumption | Basis / Impact |
|---|---|---|
| A1 | The "M3E token system" in the task = current `DESIGN.md §3` + `tokens.json`. M3E is only a skeletal tag; actual values follow the Stitch baseline; full-repo `M3E` appears only once (`DESIGN.md:2360`, discussing accent color evolution) | No second token system; every token name in this document can be resolved in `tokens.json` (§10 provides the command) |
| A2 | 6 pages of **schema v2 independent of M8-1**. v2 only adds optional fields to projects/devices/skills; the entity contracts for these 6 pages (game / culture three sources / talk / donator / series) remain unchanged | Page cards can run parallel to M8-1; if PM decides to apply `category?` to these 6 pages, a new document is required. |
| A3 | M8-0 (`t_9079ba85`) BLOCKED due to no valid audio source (D-0153), only affects M8-4; this document does not cover audio/CSP | Foundation card depends on "M8-1 complete," not M8-0 |
| A4 | "Mobile Page" = 390px layout for 5 content pages + Stitch's single mobile design `mobile_culture_hub`. `mobile_home` / `mobile_article_detail` / `mobile_albums_gallery` belong to M6-2 / M6-3 / M8-3 respectively; this card is for cross-checking only, not refactoring. | Measured `ls screens \| grep mobile` only has 4 mobile designs (§10.C3); selection.md's "mobile version" for games/talks/donate/series is actually another desktop variant, not a mobile design. |
| A5 | Visual baseline expansion is decided by QA (this document only reports impact). | Current `pages.visual` includes `/culture/` among its 7 pages, but lacks games/talks/donate/series (§10.C4). |

---

## 2. Measured status of 6 pages

| Page | Routing | Page entry (lines) | Style file (lines) | Narrow-screen breakpoint | Three data states | visual baseline |
|---|---|---|---|---|---|---|
| Games | `/games/`、`/en/games/` | `src/pages/games/index.astro`（219） | `entities.css`(707) + `entities-b.css`(432) | 768 / 450 | ok / empty / error（`PUBLIC_GAMES_STATE`） | none |
| Culture | `/culture/`、`/en/culture/` | `src/pages/culture/index.astro`（336） | `entities.css` + `culture.css`(272) + `entities-b.css` | **Only `min-width:1024`, no max-width breakpoint** | ok / empty (`PUBLIC_CULTURE_STATE`); missing source means entire card not rendered (no error state) | **Yes** (culture, 6 cards/platform) |
| Essays | `/talks/`、`/en/talks/` | `talks/index.astro`(21) → `Pages/TalksContent.astro`(228) | `talks.css`(354) | 768 / 450 | ok / empty / error（`PUBLIC_TALKS_STATE`） | none |
| Sponsorship | `/donate/`、`/en/donate/` | `donate/index.astro`(40) → `Pages/DonateContent.astro`(254) | `donate.css`(283) | 768 / 450, **no `prefers-reduced-motion`** | ok / empty / error / not-open / no-payment-method (5 states) | none |
| Series | `/series/`、`/series/<slug>/`、`/en/series/...` | `series/[...slug].astro`(95) → `Series/SeriesHub`(62) + `SeriesPosts`(69) | **`tags.css` (558, shared with `/tags/`)** | 1024 / 768 / 450, but **does not cover `.series-*`** | **No empty state**: zero series = zero routes (D-0145) | none |
| Mobile Pages | Above 5 pages @390 | — | Same as above | Same as above | Same as above | culture already has 375 baseline |

**Common fact**: 6 pages fully static build, **0 client data requests**, therefore **no loading state** (no Skeleton, no spinner, no loading branch); page JS only BaseLayout common scripts.

---

## 3. Per-page component breakdown

Legend: ★=cross-page repeated structure (candidate for extraction) ◆=existing reusable component ○=page-private

### 3.1 Game `/games/`

```
BaseLayout
└ <article.entities.entities--games data-games-*>
  ├ <header.entities-hero> ★page header: kicker (h1::before 48px accent short) + h1 + lede + chip×1..4
  ├ <p.entities-notice> ○fallback notice (appears on entry-dropped)
  ├ <div.game-sections>
  │ └ <section.entities-section> ×N (playing/completed/backlog/on-hold, fixed order)
  │   ├ <div.entities-section__head>             ★section heading + meta
  │ └ <ol.game-grid><li><GameCard/></li> ◆card shell ○card content (index/platform/year/five-star/rating/duration)
  └ Error state <div.entities-state> Alert + hint ★error state (Alert ◆ + mono reason code)
    Empty state <div.entities-state--empty> icon+title+text ★empty state
```
Components: `BaseLayout`, `Icon`◆, `Alert`◆, `GameCard`○ (86 lines, 0 data, 0 style blocks).

### 3.2 Culture `/culture/`

```
<article.entities--culture>
├ <header.entities-hero> ★page header (same class names as games)
├ <section.entities-section>
│ ├ <div.entities-section__head> ★subtitle + meta
│ ├ <CultureGrid> → <CultureCard/> ×2..3 ◆container ○card (01 index / source kicker / title+arrow / description / dl stats / category composition ul)
│ └ <p.culture-note> ○scope note
└ Empty state <div.entities-state--empty> ★empty state
```
Components: `Icon`◆, `CultureGrid`○, `CultureCard`○ (99 lines). **No error state** (missing entity = not rendered, is this page's product criterion).
Reuses `entities.css` header and section header → **changing header also changes game page**.

### 3.3 Essay `/talks/`

```
<TalksContent>
├ <article.talks data-talks-*>
│ ├ <header.talks-hero> ★page header (kicker/title/lede/chip×3 / source external link)
│ ├ <section.talks-section> timeline
│ │ ├ <div.talks-section__head> ★subtitle + meta ("newest on top")
│ │ └ <div.talks-track><span.talks-rail> ○1px vertical rail (real element, not::before)
│ │ └ <ol.talks-timeline><li.talks-entry> ○date column 8rem + card
│ │ └ <EssayItem/> ◆card (component-scoped style)
│ └ <section.talks-section> topics
│   └ <ul.talks-topics><Tag tone=neutral size=sm>◆
└ Error state <div.talks-state> Alert+hint ★error state
  Empty state <div.talks-state--empty> ★empty state
+ <WalineComment/> ◆comments (shared by talks + donate)
```

### 3.4 Sponsor `/donate/`

```
<DonateContent>
├ <article.donations data-donate-*>
│ ├ <header.donations-hero> ★page header (chip×3: supporters/total amount/method count)
│ ├ <section.donations-section> payment methods
│ │ ├ <div.donations-section__head> ★subtitle + meta
│ │ ├ Alert(not open / no methods) ◆
│ │ └ <ul.donations-methods><QrCard/> ◆(1/6 pages, not implemented)
│ ├ <section.donations-section> list
│ │ ├ <div.donations-section__head>            ★
│ │ ├ <DonatorsList/>                          ◆
│ │ └ Error state Alert+hint ★error state
│ ├ Empty state <div.donations-state--empty> ★empty state
│ └ <section.donations-thanks> ○closing block (radius-xl = modal tier, see §5.1)
+ <WalineComment/>                              ◆
```

### 3.5 Series `/series/`

```
SeriesHub (index)
├ <header.tags-hero> ★page header (borrows tags.css, no bottom divider)
└ <ul.series-list><li.series-item> ○list item (link + count + latest date)
SeriesPosts (single series)
├ <header.tag-detail__hero> ★Header variant (with "← Back" Link◆)
├ <ol.series-posts><li.series-step> ★Index 01 (accent color) + TagsPostCard◆
└ <Author/>                                    ◆
```
**This page has no own stylesheet**: `.series-*` all written in `tags.css` (file header self-note "M5-12, not in this card scope") → changing series visual = changing `/tags/`. This is the shared boundary the foundation card must respect (§9 R3).

### 3.6 Mobile Page (390px)

| Page | Current | Stitch design | Result |
|---|---|---|---|
| culture | No narrow screen breakpoint; relies on `auto-fill` natural collapse to 1 column | `mobile_culture_hub`: Four-section snap carousel for Anime/Bookshelf/Movies/Music | **The only page in M8-6 with a true mobile design**; the four-section carousel belongs to page cards, not foundation cards. |
| games | Two breakpoints at 768 / 450; at 450, inner padding changes from space-5 to space-4 | No mobile design; using `gaming_hub_1` | Page card |
| talks | 768 (timeline 8rem columns collapse to single column) / 450 | No mobile design; using `talks_blinko_2` | Page card |
| donate | 768 (methods single column) / 450 | No mobile design; using `donate_supporters_1` | Page card |
| series | No `.series-*` dedicated breakpoint (flex column naturally single-column) | No mobile design; using `series_collections_2` | Page card |

---

## 4. Component inventory and classification conclusions (main table)

> "Reused page count" only counts M8-6's 6 pages; `/tags/`, `/projects/` etc. as supporting evidence in notes.

| # | Structural components | Reused pages | Page count | Existing implementation (evidence) | Category | Destination |
|---|---|---|---|---|---|---|
| 1 | **Page Hero** (kicker + h1 + lede + meta chips + optional bottom divider) | Games / Culture / Essays / Sponsors / Series | **5** | 4 sets of class names: `.entities-hero`(entities.css:39), `.talks-hero`(talks.css:38), `.donations-hero`(donate.css:34), `.tags-hero`(tags.css:45) | **New** `PageHero` | Foundation Card |
| 2 | **SectionHead** (h2 + right-side meta + optional action) | Games / Culture / Essays / Sponsors | **4** | `.entities-section`/`__head`(entities.css:116/123)、`.talks-section`/`__head`(talks.css:140/147)、`.donations-section`/`__head`(donate.css:110/117) | **New** `SectionHead` | Foundation Card |
| 3 | **Empty state DataState(empty)** | Games / Culture / Essays / Sponsors | **4** | 4 hand-drawn: `entities-state--empty`(entities.css:616), `talks-state--empty`(talks.css:275), `donations-state--empty`(donate.css:220) + Culture reuses entities | **New** `DataState` | Foundation Card |
| 4 | **Error state DataState(error)** (Alert + mono reason code) | Games / Essays / Sponsors | **3** | `Alert`◆ + per-page hints: entities.css:650, talks.css:309, donate.css:254 | **Same as the previous component** | Foundation Card |
| 5 | **Meta chip** (Icon + text, pill) | Games / Culture / Essays / Sponsors | **4** | `.entities-chip`(entities.css:92), `.talks-chip`(talks.css:91), `.donations-chip`(donate.css:87); Series uses `.tags-meta` | **New but not a component**: used as an internal marker in `PageHero`'s `meta[]` | Base card (included) |
| 6 | **List card shell** (paper edge + hover/focus elevation) | Games / Culture / Essays / Sponsors / Series | **5** | `UI/atom/Card.astro` (§5.6.5, in use in 10 places: Index/Popular, Friends, RelatedPosts, three index pages...) | **Reuse** (no atom changes; see the counterexample in §5.2 D5) | Page card |
| 7 | **Ordinal 01** (mono + tabular-nums) | Games / Culture / Series | **3** | `.game-card__index`(entities-b.css:266，fg-muted)、`.culture-card__index`(culture.css:70，fg-muted)、`.series-step__marker`(tags.css:454，fg-**link**) | **Not doing** (see O3: 6 lines of CSS per page < one component + 4 docs) | Page card |
| 8 | Page shell (`width:100%` + `max-width: layout-content` + vertical rhythm + `min-inline-size:0`) | Games / Culture / Essays / Sponsors / Series | 5 | 5 copies, selected via `:has(> .content > .entities/.talks/.donations/.series-hub)` | **Won't do** (O1) | Page card |
| 9 | Pagination | — | **0** | All 6 pages unpaginated (small data volume, series zero routes means zero pages) | **Not doing** (O4) | — |
| 10 | Skeleton/loading state | — | **0** | Fully static build, zero client-side data fetching | **Not doing** (O5) | — |
| 11 | Topic/tag cloud | Essays | 1 | `Tag`◆ (DESIGN specifies "count badge → static neutral Tag" §5.6.3) | **Reuse** | Page card |
| 12 | Timeline track + date column | Essays | 1 | `.talks-track/.talks-rail/.talks-entry__day` (8rem column width) | **Not doing** (O7) | Page card |
| 13 | Sponsor slot (payment QR code/list) | Sponsorship | 1 | `QrCard`◆/`DonatorsList`◆ (component-inventory status=pending) | **Not doing** (O6) | Page card |
| 14 | Article list card | Series (+`/tags/<tag>/`) | 1 | `Article/TagsPostCard.astro`◆ | **Reuse** | Page card |
| 15 | Comments | Essays / Sponsorship | 2 | `WalineComment`◆ (lazy loading) | **Reuse, no changes** | — |
| 16 | Alert / Icon / Link | 3 / 4 / 1 | — | `UI/atom/*`◆ | **Reuse** | — |

**Category summary**: 3 new (PageHero, SectionHead, DataState) · 5 reused (Card, Tag, Alert, Icon, WalineComment/TagsPostCard) · 8 not done (page shell, numbering, pagination, skeleton, topic cloud, timeline, sponsor slot, and "extend atom prop for single page").

---

## 5. Deviation from DESIGN.md token

### 5.1 Per-page deviation table (spacing / font size / color / radius / shadow / grid)

| Page | Spacing | Font size scale | Color | Radius | Shadow | Grid | Conclusion |
|---|---|---|---|---|---|---|---|
| Games | All `--space-*`, page container gap space-10 / padding-block space-6→16 | **h1 = `clamp(text-3xl, 4.5vw, text-4xl)`** (entities.css:70) → §3.5.4 requires h1 = `text-4xl` fixed value | All v1.1 semantic keys (0 hex) ✓ | Card `radius-lg` (§3.7 and §5.6.5 contradict each other, see D9) | Card has no shadow, hover only changes border; inconsistent with Card atom hover=shadow-3 | `auto-fill minmax(min(100%,28rem),1fr)` (entities-b.css:35) → column count lacks breakpoint contract | Reuse PageHero adjust font size; card changed to Card |
| Culture | Same as above | **`font-size: var(--space-6)` / `var(--space-8)`** (culture.css:144, 243) → using spacing token as font size, hard violation | ✓ | Card `radius-lg`; stat block `radius-lg` | hover `--shadow-2` (culture.css:58) → §3.8 card hover should be `shadow-3` | `auto-fill 30rem` (entities.css:154); **0 narrow-screen breakpoints** | Font size 2 places must fix; hover shadow must change |
| Essays | All tokens ✓ | h1 clamp 4.5vw（talks.css:69） | ✓ | Card `radius-lg` | none | Timeline `grid-template-columns: 8rem minmax(0,1fr)` (talks.css:217) → 8rem not in token set | clamp handled by PageHero; 8rem reserved for page cards |
| Sponsorship | All tokens ✓ | h1 clamp 4.5vw（donate.css:65） | ✓ | Closing block `radius-xl` (donate.css:175) → §3.7's xl is modal/drawer tier, using in static content block is over-tier | none | `auto-fit minmax(15rem,1fr)` (donate.css:159) → third min value | Add reduced-motion; closing block lower `lg` |
| Series | All tokens ✓ (page container gap space-8, one tier smaller than other pages) | h1 clamp **4.4vw** (tags.css:69) → different slope from the 4.5vw used in the other 4 pages | ✓ | Depends on TagsPostCard | none | Detail page `flex column` (naturally single column) | clamp is finalized by PageHero; whether page container gap is unified to space-10 is determined by page cards |
| Mobile Pages | Varies by page | Varies by page | Varies by page | Varies by page | Varies by page | Only culture has no breakpoint | See §3.6 |

### 5.2 Cross-page common deviations (each includes verifiable locations)

| # | Deviation | Evidence | Conflict with DESIGN.md | Disposition |
|---|---|---|---|---|
| D1 | **Three h1 slopes**: 4.5vw (4 pages) / 4.4vw (Series + Archive) / 4.6vw (Home) | `entities.css:70`、`talks.css:69`、`donate.css:65`、`tags.css:69`、`archives.css:58`、`home.css:66` | §3.5.4 h1 = `--text-4xl` 700/tight/tight; §3.5.2 only explicitly states "no clamp" in display, while §3.6 explicitly rejects fluid typography | **Foundation card finalization**: Inside PageHero, use `text-4xl` for ≥768 and `text-3xl` for <768; follow `@media` instead of `vw` |
| D2 | Using spacing tokens as font size | `culture.css:144` `font-size: var(--space-6)`；`:243` `var(--space-8)` | §3.6 specifies space only for padding/margin/gap; §3.5.2 font size must use text tokens | Modify `--text-2xl` / `--text-3xl` (values are identical; pure semantic correction, pixels unchanged) |
| D3 | Culture page lacks any `max-width` breakpoints | `grep '@media (max-width' culture.css` = 0 (other 5 pages have 2–3 each) | §3.10 md(768) follows the 'single-column breakpoint' contract | Complete 768/450 for Culture page cards; Foundation cards are not responsible |
| D4 | Sponsorship page missing `prefers-reduced-motion` | `donate.css` at 0; entities/entities-b/culture/talks/tags at 1 each | §3.9 hard rule 3 | Complete Sponsorship page cards; if DataState/Card is already zeroed out internally, page cards only need to overlay their own transitions |
| D5 | Card hover states in two languages | culture `shadow-2`（culture.css:58）vs Card atom `shadow-3`（Card.astro:interactive） | §3.8 "`shadow-3` = card hover" | Unify to Card atom (will be fixed naturally during page card migration) |
| D6 | 2px top border | `entities-b.css:60`（device）、`culture.css:45`（culture card）`border-block-start: 2px solid border-strong` | §3.8 Border Ground Rule: elevated surface = **1px** `border-subtle` + primary shadow | Change page cards to 1px; if 2px is insisted upon, must register in §6.2 exception list |
| D7 | Three sets of grid min values + one non-token column width | `30rem`（entities.css:154）、`28rem`（entities-b.css:35）、`15rem`（donate.css:159）、`8rem`（talks.css:217） | §3.10 only has breakpoints, no column count contract; §3.6 sizes must follow the scale | **Foundation cards only define contracts, not code**: 1 col ≤768 / 2 cols 769–1279 / 3 cols ≥1280 (cards ≥1280 use 3 cols implemented by individual page cards); `8rem` to modify `--space-*` combinations or retain and register |
| D8 | 4 copies of empty/error states; old components are deprecated | See §4 lines 3 and 4; use `--color-title`(variables.css:73), `--color-text`, `--color-muted`, `--content-width-max` for `PageHeader.astro`/`EmptyState.astro`, font size `2rem`/`1.25rem`, `padding: 4rem`, and emoji `📭` | tokens.json lacks these names → provided only by legacy alias layer; v1.1 ladder has no 2rem/4rem | **Foundation cards: create new DataState**; retain old components for `/albums/ /bangumi/ /douban/ /services/ /tags/<tag>/` still in use; no deletion or modification this round |
| D9 | Card radius is contradictory within the documentation | §3.7 `radius-md`=button/card, `radius-lg`=large card/image; §5.6.5 Card spec written in `radius-lg` | Two conflicting statements in the same document | **Foundation cards: pin one rule first**: unify list cards to `radius-lg` (consistent with §5.6.5 and current status of 5 pages), and add "card = lg" to §3.7 to eliminate implementation guesswork |
| D10 | "01" has two colors | Game/Culture `fg-muted`; Series `fg-link` (accent) | §5.4 status vocabulary lacks "index" role | Do not build components; page cards follow `fg-muted` (index is decorative, does not compete with link color), update series page cards accordingly |

**Color layer conclusion**: 6 page stylesheets use **hex=0 / rgb()=0 / hsl()=0** (§10.C1), all consume v1.1 semantic tokens; N1/N2 have no violations. **No new tokens added in this file**; if page card implementation finds missing values, follow the DESIGN.md §8.2 five-step process to update `tokens.json` + §3 table; hard-coding in pages is prohibited.

---

## 6. Minimum necessary scope for foundation cards

### 6.1 In-scope — 3 components

| Component | Z-index | File | Reused pages | Why extraction is mandatory |
|---|---|---|---|---|
| `PageHero` | molecule (Icon composition) | `src/components/UI/molecule/PageHero.astro` | 5 | 4 sets of class names + 40–60 lines of CSS per set; sole implementation point for h1 font size contract (D1) |
| `SectionHead` | atom (h2 + p + optional slot, does not import components) | `src/components/UI/atom/SectionHead.astro` | 4 | 3 implementations; carries `aria-labelledby` and "h1→h2 no skipping" contract (e2e asserted) |
| `DataState` | molecule (Icon + Alert composition) | `src/components/UI/molecule/DataState.astro` | 4（empty）/ 3（error） | 4 copies; empty/error states are **page states**; copy and reason code must be defined in one place |

**Fixed deliverables per component (gate requirements; failure if any are missing)**

1. Component body (`.astro`, scoped style, 0 hex, dimensions use tokens only)
2. Documentation page `src/pages/design/atoms/<slug>.astro` (molecules also follow `/design/atoms/`, see inventory slug rule `docs/component-inventory.json:13-20`)
3. Documentation data `src/pages/design/_docs/data/<slug>.json` (seven items: usage/when not to use, Props, Slots, States, a11y, token whitelist, example — `verify-atom-docs.mjs` D2)
4. Registry entry `src/pages/design/_docs/index.ts`
5. `docs/DESIGN.md` added `§5.6.13–5.6.15` three spec sections + `§5.3` state matrix + 3 rows to `§4.5` layer table
6. `docs/component-inventory.json`: `atom 10→11`, `molecule 2→4`, `total 47→50`, and sync `FROZEN_COUNTS` of `scripts/gates/verify-component-inventory.mjs`
7. One `blog2.0/docs/decision-log.md` item: expand P9 denominator (naming + hierarchy + ownership layer)

> **Item 7 must exist first**. `verify-component-inventory.mjs:61` comment original text: 'Frozen denominator: changing this = changing the P9 scope, must follow decision-log'. Without this decision, the Foundation card PR will fail.

### 6.2 Skip (OUT) — 8 items with individual justifications

| # | Excluded | Justification (rebuttable, but please read first) |
|---|---|---|
| O1 | Page shell (`PageShell` / `.page-stack`) | 5 pages at 12–16 lines each; extracting them only saves 5×(4 lines), but implementation requires modifying root elements in 5 route files + 6 `:has()` selectors. **The existing culture 6-page/platform baseline will fail completely** (the other 4 pages have no baseline yet, but will introduce new drift). Wait for shell refactor (M9 two-column) to unify. |
| O2 | Meta-info chip as independent component | All 4 pages use it in the header, and all follow `Icon + 文本`; moving it to `PageHero`'s `meta[]` has no second consumer. Creating a separate atom incurs the cost of 4 additional documents. |
| O3 | Index `Ordinal` | 3 pages total 18 lines of CSS. The real issue is **color inconsistency (D10)**; unifying colors is a single line in page cards, not requiring a component + 4 documents. |
| O4 | Pagination `Pagination` | **6 pages, 0 in use**. Series zero-route equals zero pages; essays/sponsors/culture/games do not paginate. Existing molecule Pagination also has no consumer changes. |
| O5 | Skeleton screen `Skeleton` | 6 pages fully static build, 0 client data fetching → **no loading state**. Creating components for non-existent states violates "no fake states". |
| O6 | Sponsor slots (`QrCard` / `DonatorsList` refactor) | Only sponsor page 1 uses them. They already exist and are registered in inventory (status=pending); this round only adjusts layout, does not touch component contract. |
| O7 | Timeline track / Topic cloud / Quad carousel | 1 page each. The four-segment carousel (culture mobile version) is a new interaction for page cards and is a page-specific style; **it is strictly prohibited from entering the foundation card**. |
| O8 | Modify `Card` atom props | Adding props to 10 consuming atoms just for a 4px gap on a single page (culture card gap 16px vs atom 12px) constitutes "expanding public interfaces for a single page." **Use Card default `space-3`**; if culture requires 16px, express it via internal grouping. |

### 6.3 File List (actual items affecting the foundation card)

**New 9**: 3 × (component + doc page + doc JSON)

```
src/components/UI/molecule/PageHero.astro
src/pages/design/atoms/pagehero.astro
src/pages/design/_docs/data/pagehero.json
src/components/UI/atom/SectionHead.astro
src/pages/design/atoms/sectionhead.astro
src/pages/design/_docs/data/sectionhead.json
src/components/UI/molecule/DataState.astro
src/pages/design/atoms/datastate.astro
src/pages/design/_docs/data/datastate.json
```

**Modify 4**: `src/pages/design/_docs/index.ts` (registry), `docs/DESIGN.md` (§4.5/§5.3/§5.6.13–15), `docs/component-inventory.json` + `scripts/gates/verify-component-inventory.mjs` (denominator), `blog2.0/docs/decision-log.md` (decision log)

**Total 13 touchpoints** (9 new + 4 modified), net increase of approx. 380–450 lines (including doc JSON). **Exceeds the D-0149 limit of "≤4 source files"**; as a shared file card, an exception must be requested following the M6-1 precedent (M6-1 = 10 source files, already approved).

### 6.4 Budget and Split

| Solution | Content | Estimate | Notes |
|---|---|---|---|
| **Recommended: 1 card + exception** | 3 components + docs + denominator decision, budget **1.5 person-days / 3 worker sessions** (25 min / 60 iter each, D-0149/D-0152) | 1.5 person-days | 6 page cards require only one parent, minimizing PM dependency graph |
| Alternative: Split into 2 cards | Foundation-A = PageHero + SectionHead (8 new files); Foundation-B = DataState (4 new files); **serial** (sharing `_docs/index.ts` and inventory) | 1.5 person-days | PM must maintain two parents; no time saved |
| Alternative: Reduce to 2 | Only implement PageHero + DataState (SectionHead would require 8 lines per page across 4 pages) | 1 person-day | This would leave 3 copies of SectionHead, violating the original intent of this card; not recommended |

**Acceptance (machine verifiable)**

1. `node scripts/gates/verify-atom-docs.mjs` exit code 0 (D1–D7 all PASS, including 7-field and token parsing for the 3 new JSON files)
2. `node scripts/gates/verify-component-inventory.mjs` exit code 0 (counts match actual files)
3. `node scripts/gates/verify-component-docs.mjs` exit code 0 (must not fail due to new UI files)
4. `node scripts/gates/check-tokens.mjs` exit code 0 (new components must only consume existing tokens; 0 changes to token files)
5. 3 doc pages openable in `/design/atoms/<slug>/`, one screenshot per light/dark, example areas non-empty
6. 3 component source `grep -cE '#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\('` = 0 (N1)
7. 3 component sources `grep -c 'px'` only allow 1px/2px/breakpoint numbers (N3/N7)
8. **No new tokens**: `git diff packages/tokens/` is empty

### 6.5 paste-ready card body

```md
## Goal
Provide 3 shared structural pieces for M8-6 6 page cards, all other visuals stay in page cards.

## Scope (do)
1. `UI/molecule/PageHero.astro`: Page header (kicker + h1 + lede + meta chips + optional divider), reused by games/culture/talks/donate/series 5 pages.
2. `UI/atom/SectionHead.astro`: Section subtitle (h2 + meta + optional action), reused by 4 pages.
3. `UI/molecule/DataState.astro`: `kind="empty" | "error"`, 4 pages empty state / 3 pages error state; error state = Alert(warning) + mono reason code.
Each component includes: `src/pages/design/atoms/<slug>.astro` doc page, `_docs/data/<slug>.json` seven data items, `_docs/index.ts` registry, `DESIGN.md §5.6.13–15`, `component-inventory.json` and `FROZEN_COUNTS` (atom 10→11 / molecule 2→4 / total 47→50), decision-log entry (P9 denominator expansion).

## Scope (don't, explicit list)
Page shell, meta chip standalone component, Ordinal, Pagination, Skeleton, Sponsor slot, Timeline/Topic cloud/Four-section carousel, and **add prop to Card atom for single page**. Reasons see `blog2.0/docs/26-m8-6-component-inventory.md` §6.2.

## Dependency
Start after M8-1 complete (schema v2); does not depend on M8-0 (audio BLOCKED, only affects M8-4).

## Acceptance
See Document 26 §6.4 8 items; Gate 1–4 must all be green, `git diff packages/tokens/` must be empty.

## Budget
1.5 person-days; worker 25 min / 60 iter, 60% WIP commit; this card touches 13 files, belongs to shared file card, apply M6-1 precedent for D-0149 exception.
```

---

## 7. Spec highlights for three components inside foundation card

> General constraints: JS **0 bytes**; colors must use `--color-*` semantic tokens only; sizes must be selected from `--space-*` / `--text-*` / `--radius-*` / `--shadow-*`; `@media` only allows 450/768/1024; transitions under `prefers-reduced-motion` must be zero (§3.9 hard rule 3).

### 7.1 `PageHero` (molecule, 5 pages)

| Item | Spec |
|---|---|
| **Props** | `kicker: string` (uppercase mono, preceded by 48px accent short bar for decoration) · `title: string` (h1) · `lede?: string` · `meta?: Array<{ icon?: string; label: string; quiet?: boolean }>` (`icon` taken from `Icons/index.ts` closed set; `quiet` = fg-muted weak variant) · `divider?: boolean` (default `true`; **series pages pass `false`**, current tags-hero lacks bottom divider) · `id?: string` (h1 id, default `${slug}-title`, for `aria-labelledby`) |
| **Slots** | `default`: Action area below/right of header (e.g., "View Source" in essays, "← Back" in series details). **Only Link/Button is allowed**, no cards |
| **States** | One default, no hover / focus / disabled. If `lede` is empty, do not render the row (no empty div); if `meta` is empty, do not render the chip row; if `kicker` is empty, do not render the short bar (avoid isolated lines) |
| **Breakpoints** | ≥1024: h1 `--text-4xl`(44) · 768–1023: maintain `--text-4xl` · **≤768: h1 reduced to `--text-3xl`(32)**, lede maintains `--text-base` (16px font size remains for readability) · ≤450: hero bottom padding `space-6`→`space-4`, chip row gap `space-3`→`space-2`, chips allowed to wrap (`flex-wrap`) |
| **Empty/Loading States** | N/A: Header is static content built at build time. **No** skeleton variants provided |
| **Mobile Differences** | Stitch empty page header mobile draft. Mobile form = same structure with one font size tier reduction + chip wrapping; no centering, no subtitle stacking |
| **Token Whitelist** | `--color-fg-heading` `--color-fg-muted` `--color-fg-default` `--color-accent-solid` `--color-border-subtle` `--color-bg-surface` `--color-border-subtle`；`--space-1/2/3/4/6/8`；`--text-xs/base/3xl/4xl`；`--font-serif/mono`；`--leading-tight/relaxed`；`--tracking-tight/wide`；`--radius-pill`；`--measure-prose` |
| **Prohibitions** | h1 uses `clamp()` or `vw` (D1) · Background images/gradients/glows · Centered variants · Fetching data within component (D4) · Passing hex values |
| **Page Card Integration** | Remove inline `.entities-hero/.talks-hero/.donations-hero/.tags-hero` and its subclasses, replace with `<PageHero …>`; all header chips passed via `meta[]` |

### 7.2 `SectionHead` (atom, 4 pages)

| Item | Spec |
|---|---|
| **Props** | `title: string` · `meta?: string` (right-side description, e.g., "Fixed order", "Newest first") · `id: string` (h2 id, **required**: page `<section aria-labelledby>` depends on it) · `level?: 2 \| 3` (default 2; series details using 3 must not skip levels) · `action?: slot` (right-end link, `Link variant="standalone"`) |
| **States** | One default. When `meta` and `action` coexist: `meta` is left-aligned with title, `action` is right-aligned |
| **Breakpoints** | ≥768: single row, space-between (`title` left / `meta`+`action` right), bottom 1px `border-subtle`, padding-block-end `space-3` · **≤768: switch to two rows** (column, gap `space-2`) to prevent long meta from squeezing title at 375px (current three implementations fail to wrap; this is a bug to fix) |
| **Empty/Loading States** | N/A |
| **Mobile Differences** | Keep wrapping + bottom border |
| **Token Whitelist** | `--color-fg-heading` `--color-fg-muted` `--color-border-subtle` `--color-fg-link`；`--space-2/3/4`；`--text-2xl/xs/sm`；`--font-serif`；`--leading-tight` `--tracking-tight` |
| **Prohibitions** | Includes `<section>` (renders title row only, section belongs to page) · Convert `meta` to Tag capsule (currently plain text; capsules reserved for filters) · Do not construct count text within component (i18n injected by page) |

### 7.3 `DataState` (molecule, 4 empty / 3 error pages)

| Item | Spec |
|---|---|
| **Props** | `kind: "empty" \| "error"` (required) · `title: string` · `message: string` · `icon?: string` (required when `kind="empty"`, drawn from the Icons closed set; ignored when `error`, fixed to Alert's warning icon) · `code?: string` (renders a mono reason-code line when `kind="error"`; pages pass the adapter's `issue.code`) · `action?: slot` (e.g. "Go to source" or "Retry"; recommended for the error state) |
| **Rendering** | `empty`: circular icon base (`space-12` diameter, `bg-muted`, `radius-pill`) + `<h2>` (`--text-xl` serif) + `<p>` (`--text-sm` / `relaxed` / `--measure-prose`)<br>`error`: `<Alert tone="warning" title>` wraps message + one line of `<p class="…__code">原因代码：{code}</p>` (mono / `--text-xs` / `fg-muted`) |
| **States** | Only empty / error states; **no loading variant** (6 pages, 0 client-side data fetching, O5). If `code` is absent, that line is not rendered (no "unknown" placeholder) |
| **Breakpoints** | ≥768: vertical padding `space-12`, icon `space-12` · ≤450: padding `space-8`, icon `space-10`, secondary text still `--text-sm` (not dropped to xs) |
| **Mobile Differences** | Centered composition unchanged; no full-screen empty state, no forcing 100vh (currently block-level, keep as is) |
| **a11y** | Static empty state **does not add** `role="status"` (present on page load, so it should not be a live region, matching Alert's `live="none"` default); heading level h2 (follows the page h1, e2e already asserts no skipped levels); icon always `aria-hidden`; error reason code is text, not color (N5) |
| **Token Whitelist** | `--color-bg-muted` `--color-fg-heading` `--color-fg-default` `--color-fg-muted` `--color-border-subtle` `--color-status-warning-{bg,fg,border}` (via Alert); `--space-2/4/8/10/12`; `--text-xs/sm/xl`; `--font-serif/mono`; `--leading-tight/relaxed`; `--radius-pill`; `--measure-prose` |
| **Prohibitions** | emoji (the old EmptyState's `📭` no longer appears) · state determination inside the component (`kind` passed by the page per the adapter's `status`) · two sets of empty-state copy per page (copy as props, i18n at the page) |

---

## 8. Division-of-labor boundaries for the 6 page cards (what the foundation card doesn't do, the page cards do)

| Page card | Shared pieces used | Must be done within the page | Explicitly not doing |
|---|---|---|---|
| Games | PageHero / SectionHead / DataState / Card | Card content (index, platform, year, five-star rating, duration), status grouping order, `entities-chip→meta[]` migration, hover switched to Card | Don't change `GameCard`'s data contract; don't apply `entities.css`'s generic section rules to other pages |
| Culture | PageHero / SectionHead / DataState / Card | `CultureCard` layout, `dl` stats row, `culture-note`, **add 768/450 breakpoint**, fix `space→font-size` in two places, hover switched to `shadow-3` | Don't change the "missing entity → no render" criterion; don't touch the `entities.css` generic class |
| Essays | PageHero / SectionHead / DataState / Card | Timeline track and date column (8rem column width switched to token), `EssayItem` typography, topic cloud uses Tag | Don't extract the track into a component; don't change the adapter's three states |
| Sponsorship | PageHero / SectionHead / DataState / Card | Payment method grid, `QrCard`/`DonatorsList` typography, five-state copy, **add reduced-motion**, closing block `radius-xl→lg` | Don't change the two gates: QR code parsing and "don't render empty `<img>`" |
| Series | PageHero(divider=false) / DataState (not used this round) / Card | `SeriesHub` list items, `SeriesPosts` step numbers (switch to `fg-muted`), **split `.series-*` out of `tags.css` into `series.css`** (or explicitly mark the section within `tags.css`) | Don't change "zero series = zero routes"; before changing `tags.css`, confirm the `/tags/` baseline doesn't drift |
| Mobile Pages | Breakpoint behavior of all shared pieces | Culture four-segment snap carousel, 5-page 390px collapse, touch target ≥44 (G6) | Do not redo home/article/albums three mobile mocks (belong to M6-2/M6-3/M8-3) |

---

## 9. Risks and Pending Items

| # | Risks | Impact | Mitigation |
|---|---|---|---|
| R1 | **P9 denominator expansion has no decision-log** | `verify-component-inventory` direct red, foundation card PR not mergeable | Foundation card step 1: write decision (§6.3 item 7), then change code |
| R2 | **Visual baseline**: `/culture/` has 6 per platform in `pages.visual` | Any visual change on culture page requires refreshing 12 files (macOS+Linux), and Linux baseline must be generated in official image (M6-6b scope) | The culture page card refreshes the baseline as a separate ticket; the foundation card itself changes no pages and triggers no baseline |
| R3 | **`tags.css` is shared by `/tags/` and `/series/`** | Series page card style changes also affect `/tags/` visuals and baseline | The series page card must first split the file (or add section comments + change only `.series-*`), and declare this in the card |
| R4 | **Legacy alias layer**: `src/styles/tokens.css` (`--color-text`→`--color-body`, `--content-width-max`→`--layout-wide`) and `packages/tokens/variables.css` still take effect at the global layer | Old and new color sets coexist (`--color-title #1a1714` vs `--color-fg-heading #1c1c18`); old names are easy to misuse when editing pages | The foundation card and new components **only allow** v1.1 keys; `verify-surface-tokens` is already a gate, page cards run as usual |
| R5 | Behaviors already asserted by the 6-page e2e (`pages-c1-devices-games` / `pages-culture` / `pages-talks-donate` / `series`) | If the Hero migration changes heading levels or `aria-labelledby`, e2e goes red | Component specs already hard-code "h1→h2 no level skipping" and "`id` required" |
| U1 | Undecided: whether `radius` semantics (D9) means a doc change or an implementation change | Affects the radius values on 5 page cards | This doc recommends changing the docs (§3.7 add "card = lg"); needs PO or design owner confirmation before writing into decision-log |
| U2 | Undecided: whether the series page container gap (`space-8`) should unify to `space-10` with the other 4 pages | Purely visual rhythm; affects the series page baseline | Delegated to series page card decision, foundation card does not preset |
| U3 | Undecided: whether to add 4×6=24 new visual baselines for games/talks/donate/series | QA scope and CI duration | The QA card (`t_18d10646`) sets the criteria; this doc only provides the impact scope |

---

## 10. Appendix: verification commands and evidence

```bash
cd /Users/chowcong/Documents/WebSiteCode/zcblog-v2

# C1 color literals in the 6 page stylesheets (expected hex=0; the 1 per rgb/hsl is the line in the file header comment
#    "This file has 0 hex / rgb() / hsl()"; after stripping comments with grep -v '^\s*[*/]' it should be 0)
for f in entities entities-b culture talks donate tags; do
  printf '%-12s hex=%s rgb=%s hsl=%s (uncomment: %s/%s)\n' "$f" \
    "$(grep -oE '#[0-9a-fA-F]{3,8}\b' src/styles/pages/$f.css | wc -l | tr -d ' ')" \
    "$(grep -oE 'rgba?\(' src/styles/pages/$f.css | wc -l | tr -d ' ')" \
    "$(grep -oE 'hsla?\(' src/styles/pages/$f.css | wc -l | tr -d ' ')" \
    "$(grep -v '^\s*[*/]' src/styles/pages/$f.css | grep -oE 'rgba?\(' | wc -l | tr -d ' ')" \
    "$(grep -v '^\s*[*/]' src/styles/pages/$f.css | grep -oE 'hsla?\(' | wc -l | tr -d ' ')"
done

# C2 deviation localization
grep -n 'font-size: var(--space' src/styles/pages/culture.css
grep -rn  'clamp(var(--text' src/styles/pages/*.css
grep -c  'prefers-reduced-motion' src/styles/pages/donate.css
grep -n  'box-shadow: var(--shadow' src/styles/pages/culture.css src/styles/pages/tags.css
grep -n  'border-block-start: 2px' src/styles/pages/culture.css src/styles/pages/entities-b.css
grep -n  'grid-template-columns' src/styles/pages/{entities,entities-b,culture,talks,donate,tags}.css

# C3 Stitch mobile mockup measurements (only 4)
ls /Users/chowcong/Documents/hermes-desktop-files/blog2.0/_design/stitch-v2/screens | grep mobile

# C4 visual baseline coverage (7 pages, including culture, excluding games/talks/donate/series)
sed -n '/^const PAGES/,/] as const/p' e2e/pages.visual.spec.ts

# C5 component denominator (frozen value)
grep -n 'FROZEN_COUNTS' scripts/gates/verify-component-inventory.mjs
grep -n '"counts"' -A 8 docs/component-inventory.json | head -12

# C6 old EmptyState / PageHeader consumed v0.9 names (not in tokens.json)
grep -o 'var(--color-[a-z-]*)' src/components/UI/PageHeader.astro src/components/UI/EmptyState.astro | sort -u
grep -c -- '--color-title' packages/tokens/tokens.css   # Expected 0

# C7 which components are imported by the 6 pages
grep -n '^import' src/pages/games/index.astro src/pages/culture/index.astro \
  src/components/Pages/TalksContent.astro src/components/Pages/DonateContent.astro \
  src/components/Series/*.astro

# C8 how many distinct v1.1 color keys consumed by 6 pages (expected 23)
cat src/styles/pages/{entities,entities-b,culture,talks,donate,tags}.css \
  | grep -o 'var(--color-[a-z-]*)' | sort -u | wc -l
```

### Appendix: all tokens appearing in this file are resolvable

`PageHero` / `SectionHead` / `DataState` token whitelists share **34 keys** (color semantic 11 · space 8 · text 7 · font 2 · leading 2 · tracking 2 · radius 1 · measure 1), all exist in `packages/tokens/tokens.json` (verified one by one with the command below, `missing=0 of 34`). Verification: grep each `--*` name from §7 whitelist against `tokens.json`'s `semantic.light|dark` and `primitive`; missing one invalidates this doc.

```bash
cd /Users/chowcong/Documents/WebSiteCode/zcblog-v2
miss=0
for t in color-fg-heading color-fg-muted color-fg-default color-accent-solid color-border-subtle \
         color-bg-surface color-fg-link color-bg-muted color-status-warning-bg color-status-warning-fg \
         color-status-warning-border space-1 space-2 space-3 space-4 space-6 space-8 space-10 space-12 \
         text-xs text-sm text-base text-xl text-2xl text-3xl text-4xl font-serif font-mono \
         leading-tight leading-relaxed tracking-tight tracking-wide radius-pill measure-prose; do
  grep -q -- "\"--$t\"" packages/tokens/tokens.json || { echo "MISSING: --$t"; miss=$((miss+1)); }
done
echo "missing=$miss of 34"
```

---

**Changelog**

| Version | Date | Content |
|---|---|---|
| v1.0 | 2026-11-09 | v1: 6 pages measured + component master table (16 rows) + 10 deviations + foundation card scope (3 IN / 8 OUT) + 3 component specs + 8 acceptance criteria |
