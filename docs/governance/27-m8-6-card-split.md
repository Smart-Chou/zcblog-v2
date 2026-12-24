# 27 · M8-6 Card Splitting Plan (1 Foundation card + 6 Page leaf cards)

> Card: `t_201f140b` (blog-pm) | Date: 2026-11-09 | Status: **v1.0 Freeze Candidate**
> Upstream inputs (Read all three before starting):
> - Design: `blog2.0/docs/26-m8-6-component-inventory.md` (462 lines, t_df1498a2)
> - QA: `zcblog-v2/docs/_reviews/M8-6/acceptance-standard.md` (730 lines, sha256 `62f821ab…`, t_18d10646)
> - FE: `zcblog-v2/docs/_reviews/M8-6/estimate-fe.md` (164 lines, commit `e8ecea7`, t_e5fe4abf)
> This document only covers **card splitting, budget, dependencies, and placeholder card wrap-up**; it does not include implementation code or visual judgment.

---

## 0. One-page summary

1. **Card count frozen at 7**: `M8-6-0 地基` + `M8-6-1 游戏` / `-2 文化` / `-3 随笔` / `-4 赞助` / `-5 系列` / `-6 移动页`. Each of the 6 pages appears once, with no omissions or duplicates (see §2 mapping table).
2. **Budget split into two batches** (adopting FE's Plan C batch structure, but **Foundation card remains in M8-6 budget**):
   - **Batch 1 = 4.0 person-days, exactly exhausting M8-6 original budget**: Foundation 1.5 + Sponsorship 0.75 + Series 0.75 + Essays 1.0;
   - **Batch 2 = 3.75 person-days, requires PO approval**: Games 1.25 + Culture 1.5 + Mobile pages 1.0;
   - Total demand **7.75 person-days** (FE 62 h), leaving a gap of **3.75 (+94%)** against the 4 person-day budget. Unapproved Batch 2 cards will be created but not assigned.
3. **Foundation card scope narrowed to 3 components per Design spec**: `PageHero` / `SectionHead` / `DataState`. FE comments regarding `FilterBar` / `ProgressBar` / `pages/entities-c.css` **will not enter the Foundation card** (see §5.1 for individual rulings).
4. **Card granularity**: The task description freezes the count at 7 cards, while FE estimates ≥6 h per page and D-0149 is 25 min/60 iter — these conflict. Ruling: "**One card per page + two mandatory stages per card (a: structure/component, b: mobile + evidence)**". Each card has 2 dispatches; stage a must close with a WIP commit (D-0156). If PO relaxes the card count, §5.3 provides a mapping table to mechanically expand to 12 cards with zero content rewrite.
5. **Placeholder card `t_3e96f36a` will be closed upon completion of this card**; replacement relationships and M8-0/M8-1 status will be written to D-0154 and card comments (§7). M8-0 is **BLOCKED but does not block M8-6** (only blocks M8-4, D-0153); M8-1 remains a placeholder (`t_c166bd51`, todo), with the Foundation card set as its parent per Design spec.
6. **Three off-budget costs are not included in the 4 person-day budget**: Dual-platform visual baseline (Foundation total 42+72, Culture 6 pages, Mobile 375 columns), operator wrap-up, and Design/PO selection — to be executed by QA/operator at the end of the batch (D-0149 "verification separation"). Including them in the 4 person-day budget would create false consistency.

---

## 1. Input fact alignment (use only this table for card splitting)

| Fact | Value | Source |
|---|---|---|
| 6-page main plan (Desktop / Mobile) | Games `gaming_hub_2`/`gaming_hub_1`; Culture `blog_3`/`mobile_culture_hub`; Essays `talks_blinko_1`/`talks_blinko_2`; Sponsorship `donate_supporters_2`/`donate_supporters_1`; Series `series_collections_1`/`series_collections_2` | selection.md §79-84、QA §0 |
| Foundation card components | `PageHero`(molecule, 5 pages) / `SectionHead`(atom, 4 pages) / `DataState`(molecule, empty 4 / error 3) | 26 §6.1 |
| Foundation card touchpoints | Create 9 (component + doc page + doc JSON ×3) + modify 4 (registry / DESIGN.md / inventory+FROZEN_COUNTS / decision-log) | 26 §6.3 |
| Card shell | Reuse the existing `UI/atom/Card.astro` (7 consumers); do not create new or add props | 26 §4-6、§6.2 O8 |
| Old `PageHeader` / `EmptyState` | v0.9 legacy (`--color-title` etc. not in tokens.json), **not reusable**; do not delete or modify | 26 §0-6、D8 |
| P9 denominator | Current: atom 10 / molecule 2 / total 47 → 11 / 4 / 50 after adding 3 components; must go through decision-log | 26 §0-5、§6.3 |
| Visual baseline matrix | 7 routes × 3 viewports × 2 themes = 42 images/platform + atoms 72; `/culture/` included, games/talks/donate/series **excluded** | QA §4.1 |
| Series baseline | fixture: 6 posts, 0 with series → baseline build produces no `/series/`; this milestone is **exempt** from the gated baseline | QA §2.5、§4.5 |
| Data blocker 1 | `games.ts`: all 4 entries are `sample-*` + "(example)" → G-08 S1 | QA §6.3 |
| Data blocker 2 | `donators.json`: 4 entries are Zhang San/Li Si/Wu Shi/Zheng Shiyi → G-08 S1 | QA §6.3 |
| Empty state criteria | Only accept an adapter switch within the same build chain (A) or a real empty data source (B); route mock/DOM injection / in-component env special-casing prohibited | QA §5.1–§5.5 |
| Mobile full acceptance | 4 pages: `/`, `/article/<slug>/`, `/albums/`, `/culture/`; the other 4 pages get minimal checks | QA §3.1–§3.5 |
| Empty state build verification | `PUBLIC_*_STATE=empty` four pages + zero-series fixture → 129 pages, exit 0 | QA §5.6 |
| FE total | 62 h = 7.75 person-days (range 6.5–9.5); itemized 1.5/1.25/1.5/1.0/0.75/0.75/1.0 | estimate-fe §2 |
| M8-0 status | `t_8b1853ff` blocked; gate card `t_9079ba85` blocked (no legitimate audio source, D-0153) | This card: verified via sqlite query |
| M8-1 status | `t_c166bd51` "placeholder tracking card, do not execute" todo; schema v2 not started | This card: verified via sqlite query |

---

## 2. 7 cards ↔ 6 pages (decision table: no missing/no duplicates)

| # | Card | Page | Routing | Batch | QA section | In PAGES | Mobile acceptance records |
|---|---|---|---|---|---|---|---|
| 0 | **M8-6-0** | Shared structural pieces (non-page) | — | Batch 1 | This article §4.1 + QA §4 V-01...V-04 | Site-wide shared | — |
| 1 | **M8-6-1** | Games | `/games/`、`/en/games/` | Batch 2 | §1 + §2.1 | No | Minimum |
| 2 | **M8-6-2** | Culture | `/culture/`、`/en/culture/` | Batch 2 | §1 + §2.2 + §3.4 | **Yes** | One of the full 4 pages |
| 3 | **M8-6-3** | Essays | `/talks/`、`/en/talks/` | Batch 1 | §1 + §2.3 | No | Minimum |
| 4 | **M8-6-4** | Sponsorship | `/donate/`、`/en/donate/` | Batch 1 | §1 + §2.4 | No | Minimum |
| 5 | **M8-6-5** | Series | `/series/`、`/series/<slug>/`、`/en/series/…` | Batch 1 | §1 + §2.5 | No | Minimum |
| 6 | **M8-6-6** | Mobile Pages | `/`、`/article/<slug>/`、`/albums/`、`/culture/` | Batch 2 | §1 + §2.6 + §3.4 | **Yes** (4 routes) | Full 4 pages |

**Decision**: 6 pages = 6 page cards, one row per page; base card carries no page visuals. `grep` Page column in this table verifies "1..6 each once".

---

## 3. Dependencies

```
M8-1（t_c166bd51，schema v2，todo）
  └─ M8-6-0 foundation (PageHero / SectionHead / DataState + P9 denominator)
       ├─ M8-6-1 games └
       ├─ M8-6-2 Culture ├ Default: 6 page cards independent, parallelizable (disjoint file sets)
       ├─ M8-6-3 Essays │
       ├─ M8-6-4 Sponsor │
       ├─ M8-6-5 Series ┘
       └─ M8-6-6 Mobile Page ← Extra parent: M8-6-2 Culture (sole exception, see below)
```

- **Default**: 6 page cards have only base card as parent dependency, no inter-dependencies, can run in parallel.
- **Only exception**: `M8-6-6 移动页` has an extra parent edge ← `M8-6-2 文化`. Reason (fact, not preference):
  1. QA §2.6 and §2.2 specify `/culture/`'s four-segment snap horizontal scroll implemented by M8-6-2; mobile pages must undergo acceptance (P2-06 / §3.4 interaction screenshots);
  2. Both cards modify `/culture/`'s 375 visual columns → parallel execution will collide on the same 6 baselines × 2 platforms (QA §4.4 item 2: "remaining 36 must have 0 difference");
  3. Both cards are in Batch 2; serial execution does not sacrifice Batch 1 throughput.
- **Edges not to be established**: M8-0 (blocked, D-0153 only blocks M8-4); edges between the other 5 pages and M8-1 (Design A2: schema v2 only adds projects/devices/skills optional fields, 6-page entity contracts remain unchanged). The Foundation card retains its M8-1 parent edge following **Design side §6.5's definition**; page cards do not inherit this edge to avoid being blocked by M8-1.
- **Recommended execution order (no edges, task scheduling only)**: Batch 1 `地基 → 系列 → 赞助 → 随笔` (series affects `tags.css`, complete first to reduce subsequent page regression surface); Batch 2 `文化 → 移动页`, game is independent and can be slotted in.

---

## 4. Creation list for 7 cards

> Fixed fields per card: title / assignee / parents / batch / budget / **full body** (can be pasted directly into `kanban_create(body=...)`).
> Acceptance criteria in card bodies must **reference** `docs/_reviews/M8-6/acceptance-standard.md` item IDs rather than re-copying standards.

### 4.1 Card 0/7 · Foundation Card

| Field | Value |
|---|---|
| Title | `M8-6-0 · 共享结构件地基：PageHero / SectionHead / DataState + P9 分母` |
| assignee | `blog-fe` (Sign-off: `blog-design` DESIGN.md three-section spec, `blog-platform` inventory/FROZEN_COUNTS, `blog-qa` full baseline) |
| parents | `t_c166bd51`（M8-1） |
| Batch / Budget | Batch 1 / **1.5 person-days (12 h)**, 3 worker sessions |
| Delivery format | 3 components + 3 doc pages + 3 doc JSONs + registry + DESIGN.md + inventory/FROZEN_COUNTS; see 26 §6 for causality |

````markdown
## Goal
Provide 3 shared structural pieces (page header / group subheading / empty-error states) for M8-6 6 page cards, and land P9 component denominator expansion into decision-log. Page-exclusive visuals stay in page cards.

## Scope (to do)
1. `src/components/UI/molecule/PageHero.astro`: kicker (mono uppercase + 48px accent short rule) + h1 + lede + `meta[]` (Icon+text, `quiet` muted tier) + optional divider (`divider` default true, series page passes false) + optional default slot (only Link/Button). 5 pages reuse (games/culture/talks/donate/series). h1 breakpoint: >=768 `--text-4xl`, <768 `--text-3xl`, **no clamp()/vw** (D1). Spec see 26 §7.1.
2. `src/components/UI/atom/SectionHead.astro`: `title` / `meta?` / `id` (required, for `aria-labelledby`) / `level?` (2|3) / `action?` slot; >=768 one row space-between + bottom 1px `border-subtle`, <=768 wrap two lines. 4 pages reuse. Spec see 26 §7.2.
3. `src/components/UI/molecule/DataState.astro`: `kind="empty"|"error"`; empty = circle icon base + h2 + description + action slot; error = `Alert tone="warning"` + mono reason code line (`code` default does not render that line). 4 pages empty / 3 pages error. No loading variant. Spec see 26 §7.3.
4. Fixed three-piece per component: `src/pages/design/atoms/<slug>.astro` doc page, `src/pages/design/_docs/data/<slug>.json` seven data items (purpose/when not to use, Props, Slots, States, a11y, token allowlist, examples), `src/pages/design/_docs/index.ts` registry entry.
5. `docs/DESIGN.md`: add §5.6.13-§5.6.15 three spec sections; §5.3 state matrix add 3 rows; §4.5 layer table add 3 rows.
6. `docs/component-inventory.json`: atom 10->11, molecule 2->4, total 47->50; sync `scripts/gates/verify-component-inventory.mjs`'s `FROZEN_COUNTS` (script comment notes "change here = change P9 definition, must go through decision-log").
7. Decision pre-written by PM: `blog2.0/docs/decision-log.md` **D-0155** (P9 denominator expansion). First step on start only verify it exists, do not rewrite.

## Scope (not doing, explicit list)
PageShell, meta chip standalone component, Ordinal, Pagination (6 pages 0 use), Skeleton (6 pages 0 client fetch, no loading state), sponsor slot QrCard/DonatorsList refactor, timeline/topic cloud/four-panel carousel, add prop to Card atom, **new `pages/entities-c.css`** (FE comment proposal, design file inventory lacks it, ruling see 27 §5.1). Reasons per item see 26 §6.2.

## Hard constraints
- Colors use only v1.1 semantic keys; sizes only from `--space-*`/`--text-*`/`--radius-*`/`--shadow-*`; `@media` allows only 450/768/1024; transitions zero under `prefers-reduced-motion`; component JS **0 bytes**.
- No new tokens: `git diff packages/tokens/` must be empty (allowlist of 34 keys already all present).
- No changes to any existing rules of `entities.css` / `entities-b.css` / `talks.css` / `donate.css` / `tags.css` (9 shared pages + M8-2 three cards in parallel + `/tags/` 7 shared routes).
- Legacy `UI/PageHeader.astro` / `UI/EmptyState.astro` retained for 5 routes still in use, no delete no change.

## Acceptance (machine-verifiable, all green = done)
1. `node scripts/gates/verify-atom-docs.mjs` exit 0 (3 new JSONs seven fields + tokens parsable)
2. `node scripts/gates/verify-component-inventory.mjs` exit 0 (counts match files)
3. `node scripts/gates/verify-component-docs.mjs` exit 0
4. `node scripts/gates/check-tokens.mjs` exit 0
5. 3 doc pages `/design/atoms/<slug>/` open, light/dark one screenshot each, example section non-empty
6. 3 component sources `grep -cE '#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\('` = 0
7. 3 component sources `grep -c 'px'` only allow 1px/2px/breakpoint numbers
8. `git diff packages/tokens/` empty
9. Visual baseline (QA §4 V-01...V-04, **not run by this card**): `src/components/UI/**` is shared surface → after foundation card merges, QA/operator runs **atoms 72 + pages 42 × 2 platforms** full suite, two passes no retry all green. This card only delivers component doc page screenshots (1440 light/dark).

## Artifacts
- Source and docs (see "Scope"); `docs/_reviews/M8-6/M8-6-0/report.md`: acceptance item → command → output → verdict table + screenshots.
- Phase conclusions written into report (s1/s2/s3 each a paragraph), so operator can take over without re-reading diff.

## Budget and phases (D-0156 exception: 1.5 person-days / 3 sessions)
| session | Content | Budget |
|---|---|---:|
| s1 | PageHero + SectionHead (components + two doc pages/JSON + registry) | 4 h |
| s2 | DataState (empty/error two states + doc page/JSON) | 3 h |
| s3 | DESIGN.md three sections + §5.3/§4.5 + inventory/FROZEN_COUNTS + 4 gates + closure | 5 h |
Each session 25 min / 60 iter cap; 60% WIP commit; s1/s2 end must commit + write phase conclusion in report, must not merge three sessions into one long run.

## Dependency
- Parent: M8-1 (`t_c166bd51`, schema v2). **Fact note**: M8-1 is currently a placeholder card and only adds optional fields to projects/devices/skills; this card does not consume those fields (design A2) → if PO decides parallel, removing this parent edge causes no rework.
- No dependency on M8-0: `t_9079ba85` BLOCKED due to no legal audio source (D-0153), only blocks M8-4.
- Downstream: all 6 page cards have this card as parent.

## Affected directories and sign-offs
`src/components/UI/**` (new), `src/pages/design/**` (new+registry), `docs/DESIGN.md`, `docs/component-inventory.json`, `scripts/gates/verify-component-inventory.mjs`. Sign-offs: blog-design (three-section spec text), blog-platform (denominator scripts), blog-qa (full baseline).

## Known risks
- R1: P9 denominator undecided → PR must fail. **Pre-written by D-0155**, verify on start.
- R2: new `UI/**` triggers full baseline (42+72 × 2 platforms), a QA batch-end action, not in this card's budget; this card does not deliver gated baseline.
- R5: legacy alias layer (`src/styles/tokens.css`'s `--color-text`/`--content-width-max`) still globally effective; new components only allow v1.1 keys (`verify-surface-tokens` will block).
- R7: 13 touchpoints > D-0149's ≤4 source files → exception requested per M6-1 precedent (D-0156); split by session, no single long run.
````

### 4.2 Card 1/7 · Game `/games/`

| Field | Value |
|---|---|
| Title | `M8-6-1 · 游戏页视觉重做 + 真实数据收口（/games/）` |
| assignee | `blog-fe` (Sign-off: `blog-qa` acceptance, `blog-design` card content) |
| parents | Foundation Card |
| Batch / Budget | Batch 2 (**requires PO addition**) / **1.25 person-days (10 h)**, 2 sessions |
| Notes | Shares `entities-b.css` with M8-2 devices → only touches `.game-*` selectors; new rules written in this page's CSS, no changes to shared segments |

````markdown
## Goal
Rebuild `/games/` from "status group + plain text card" into `marx_s_blog_gaming_hub_2` desktop form (mobile uses `gaming_hub_1`), and ship page with **real data** on first load (current 4 items are `sample-*` examples, G-08 S1).

## Current state (measured, do not re-verify)
- `src/pages/games/index.astro` (219 lines) + `src/components/C/GameCard.astro` (86 lines) + `src/styles/pages/entities-b.css` (432 lines, shared with devices) + `e2e/pages-c1-devices-games.spec.ts`.
- Cards have no cover/progress (grep `img|progress` 0 hits); `Game` API (`src/types/entities.ts:170-186`) **lacks `cover` field** (`:237`'s `cover?` is `MusicTrack`), progress bar **has no denominator** (only `hours`).
- Page header / group header / empty-error states are each one of 4 copies from `.entities-hero` / `.entities-section__head` / `.entities-state*`; h1 uses `clamp(...,4.5vw,...)` (D1 violation).
- Data: `src/data/entities/games.ts` 4 items `id=sample-*`, title contains "(Example)", `meta.source="seed（待替换为真实记录）"`.

## Scope (to do)
1. **Data closure (default empty state, no fabrication)**: delete 4 example records; page goes live with **real empty state** (empty state is a designed state, QA verified buildable). If PO provides real play records before start, replace with real title/platform/status/one-line review; `hours`/`rating` missing → drop field, do not fill 0.
2. Hero → `PageHero` (`kicker` uses existing mono short copy; chips migrate to `meta[]`: total constant, `已通关` only when finished>0, `小时` only when totalHours>0, updated time only when feed.updated non-empty).
3. Groups → `SectionHead` (4 fixed groups order `playing → finished → backlog → shelved`, `id="game-state-<status>"`) + card grid.
4. Card → reuse `UI/atom/Card.astro` (no new card shell, no added props); card content = index (`fg-muted`, D10), platform, year, status label, note, five-star scale (render 5 slots only when rating present, 0 slots and no empty rating text when absent), duration.
5. **Banner uses no-image version**: color block + title layout (fixed `aspect-ratio`), no third-party cover proxy, no `cover` field. `Game.cover` wants to add → belongs to M8-1 follow-up, not in this card.
6. **No fake progress bar**: no denominator → do not render `role="progressbar"`; when `hours` present only show duration text. QA G-17 progressbar assertion not applicable on this page (no progress semantics).
7. Filter (if kept): reuse `src/scripts/tab-nav.ts`'s `data-tab` event delegation, **no new** script module in page (list page JS budget 28 KB, only ~3.5 KB left).
8. Stream topology per `selection.md` §4.10 **desktop render only**, not present ≤767.
9. Error state / empty state → `DataState` (error = Alert warning + mono reason code).
10. Visual deviations: h1 clamp owned by PageHero; card hover unified to Card atom's `shadow-3`; 2px top border changed to 1px `border-subtle` (D6).

## Excluded
Do not change `entities.css` common section rules; do not change `entities-b.css`'s `.device-*`; do not add props to Card atom; no cover images/image proxy; no pagination/skeleton; no redo of `/devices/`.

## Data and empty-state definitions
- ok / empty / error three states driven by `PUBLIC_GAMES_STATE` (`normalizeCollection({ force })`), component has 0 env branches.
- Empty state build: `PUBLIC_GAMES_STATE=empty ./node_modules/.bin/astro build --outDir test-results/m86-games-empty` → `data-games-status=empty`, `data-games-total=0`, `data-games-groups=0`, `[data-games-empty]` visible, `.game-card`=0, h1 and footer still present.
- Assertions must be quote-agnostic: `/data-games-status=(?:"empty"|empty)/` (`html-collapse` strips quotes, QA §5.5-4).
- Counting: `data-games-total` = valid entry count; `hours` total only sums filled items, unfilled not counted as 0.

## Mobile requirements (minimum viable tier)
375/390 single column; group titles and cards no horizontal overflow; filter bar (if implemented) keyboard/touch swipeable, hit area ≥44×44; topology hidden; no-image banner fixed ratio no jitter; card text no clipping (G-20).

## Acceptance (reference, no rewrite)
- Common: `docs/_reviews/M8-6/acceptance-standard.md` §1 **G-01...G-24 all apply** (G-08 is this card's main battlefield).
- Page-specific: §2.1 **P1-01...P1-07** (container data attributes / unique h1 / Hero meta conditional / group count and order / card fields / rating scale / topology desktop-only).
- Empty state: §5.2 A + §5.3 game row + §5.4 E-01...E-09.
- Mobile: §3.5 minimum viable (G-19/G-20/G-22 + 375 light screenshot 1 + 390 overflow log).
- Visual baseline: §4 **V-06** (page ∉ PAGES → no new gated baseline; deliver 1440 light/dark + 390 light + 375 light, four pieces of evidence).
- Verdict: §6; PASS requires 0 open S1/S2. Known blockers before start: §6.3 game row (`sample-*` → G-08 S1).

## Artifacts
`docs/_reviews/M8-6/M8-6-1/report.md` (acceptance item → command → output → conclusion) + 4 evidence screenshots; `pnpm exec playwright test e2e/pages-c1-devices-games.spec.ts` all-green output.

## Budget & phases
| Phases | Content | Budget |
|---|---|---:|
| a | Structure (group/Hero/SectionHead migration) + no-image banner card + desktop topology + empty-state wiring | 7 h |
| b | Mobile breakpoint + filter integration tab-nav + e2e/evidence wrap-up | 3 h |
Each phase ≤4 source files, ≤300 lines; phase a ends with commit + phase conclusion report; 30 min unfinished phase b → `kanban_block(kind="transient")`.

## Dependency
Parent: M8-6-0 foundation card (if not merged, stop per QA §6.2 ABORT-1, do not duplicate a separate hero/section).

## Affected directories and sign-offs
`src/pages/games/index.astro`, `src/components/C/GameCard.astro`, `src/styles/pages/entities-b.css` (only `.game-*`), `src/data/entities/games.ts`, `e2e/pages-c1-devices-games.spec.ts`. Co-sign: blog-qa (G-08 data scope), blog-design (banner no-image variant).

## Known risks
- R9: no `cover`, no progress denominator → ruled "no-image banner + no fake progress bar", non-blocking.
- R4: list page JS 28 KB / headroom ~3.5 KB → filter only reuses `tab-nav.ts`, no new module; run `python3 scripts/gates/perf-budget.py dist` after change.
- R1: `entities-b.css` shared with devices/M8-2 → only allowed to change `.game-*`, `git diff --stat src/styles/pages/entities-b.css` review before merge.
- R6: page has no gated baseline → delivery must include 4 evidence images, cannot just write "checked".
````

### 4.3 Card 2/7 · Culture `/culture/`

| Field | Value |
|---|---|
| Title | `M8-6-2 · 文化页视觉重做 + 豆瓣入账热力图 + 四段移动轨（/culture/）` |
| assignee | `blog-fe` (Sign-off: `blog-qa` baseline, `blog-design` heatmap definition) |
| parents | Foundation Card |
| Batch / Budget | Batch 2 (**requires PO addition**) / **1.5 person-days (12 h)**, 3 sessions |
| Notes | The only M8-6 page within `pages.visual` PAGES → updates required for 6 images × 2 platforms after modification; parent of mobile page cards |

````markdown
## Goal
Redo `/culture/` from "3 entry cards" into `marx_s_blog_blog_3` desktop form (three zones + catch-up track + heatmap), mobile does four-segment snap swipe per `marx_s_blog_mobile_culture_hub`. This is the M8-6 only page with real mobile mocks, and the dependency for mobile page cards.

## Current state (measured, do not re-verify)
- `src/pages/culture/index.astro` (336 lines) + `src/components/Culture/CultureCard.astro` (99 lines) + `CultureGrid.astro` + `src/styles/pages/culture.css` (272 lines) + shared `entities.css` / `entities-b.css`.
- Data: `src/data/bangumi.json` (31 items), `src/data/douban.json` (10 items), `src/data/entities/music.ts`.
- Deviations: `culture.css:144` `font-size: var(--space-6)`, `:243` `var(--space-8)` (using spacing token as font size, hard violation); **0 max-width breakpoints**; card hover `--shadow-2` (should be `shadow-3`); `2px` top edge (should be 1px); `auto-fill 30rem` no column-count contract.
- Empty state: `PUBLIC_CULTURE_STATE=empty`; missing entity `PUBLIC_CULTURE_OMIT=music,douban`; **no error state** (missing entity = whole card not rendered, is this page's product criterion, must not add error branch).

## Scope (to do)
1. Three-zone structure (anime / bookshelf / movie three source entries + catch-up track), Hero → `PageHero`, zone header → `SectionHead`, empty state → `DataState`.
2. **Heatmap data scope (hard-coded)**: only use `douban.json`'s `date` (collection timestamp), label "Douban entry date"; **prohibited** to use bangumi's `updated_at` as consumption date (that is a scrape snapshot, entire library concentrated on 2026-05-14). To mix real bangumi collection time, first add optional field in M8-1, not in this card.
3. `CultureCard` layout: index (`fg-muted`), source kicker, title+arrow, description, `dl` stats row, category composition `ul`; hover moved to Card atom's `shadow-3`; card top edge 2px → 1px `border-subtle`.
4. `culture-note` scope note retained (both raw / deduped counts reported).
5. Fix two `space→font-size` (equal-valued `--text-2xl` / `--text-3xl`, pixels unchanged, purely semantic correction).
6. Add 768 / 450 two max-width breakpoints (current 0; single-column contract).
7. Mobile: per `mobile_culture_hub` do anime/bookshelf/movie/music **four-segment snap swipe** (each segment accessible titles; empty segment renders no track; keyboard Tab reaches each segment card; height no jump; no half-card clipping).
8. Visual baseline: page in PAGES → update `culture-{light,dark}-{375,768,1280}.png` 6 images × 2 platforms; remaining 36 must have 0 diff.

## Excluded
No error state; do not change "missing entity not rendered" criterion; no third-party cover proxy; no change to `entities.css` common classes; no redo of `/bangumi/` `/douban/` `/music/` three subpages; do not touch `pages.visual`'s PAGES array.

## Data and empty-state definitions
- `PUBLIC_CULTURE_STATE=empty` → `data-culture-status=empty`, `entries=0`, `raw=unique=overlap=0`, `data-culture-hidden="bangumi,douban,music"`, `[data-culture-empty="no-entries"]` visible, 0 cards.
- `PUBLIC_CULTURE_OMIT=music` → 2 cards, music card disappears, other counts unchanged.
- Count identity `raw − overlap = unique` (QA P2-04); each card `count > 0`, 0-source card not rendered entirely.
- Assertion quote-agnostic (QA §5.5-4).

## Mobile requirements (one of 4 complete pages)
Besides §3.4 **M-01...M-16** full table, page-specific: four-segment swipe `scroll-snap-type` effective; keyboard Tab reaches each segment card; swipe container height no jump; no "half-card clipped"; touch swipe does not fight page vertical scroll.

## Acceptance (reference, no rewrite)
- Common: QA §1 **G-01...G-24**.
- Page-specific: §2.2 **P2-01...P2-06**.
- Mobile: §3.4 **M-01...M-16** (this page is one of 4 complete acceptance routes).
- Empty state: §5.2 A + §5.3 culture two lines + §5.4 E-01...E-09.
- Visual baseline: §4 **V-05** (only this page 6 images × 2 platforms) + **V-08** (data refresh updates in same PR and checks diff contains only content changes); discipline see §4.4.
- Verdict: §6; known blockers before start: §6.3 culture row "no known S1".

## Artifacts
`docs/_reviews/M8-6/M8-6-2/report.md` + 1440 light/dark, 390/375 light, four-section horizontal swipe start/end screenshots; `pnpm exec playwright test e2e/pages-culture.spec.ts` all green; baseline diff summary (which 6 changed, remaining 36 shasum unchanged).

## Budget & phases
| Phases | Content | Budget |
|---|---|---:|
| a | Three-zone + Hero/SectionHead + CultureCard/dl/note + fix space→font-size + 2px/1px | 7 h |
| b | Heatmap (Douban date scope) + empty-state wiring + breakpoint 768/450 | 3 h |
| c | Four-section snap horizontal swipe + e2e/evidence + baseline (6 shots × 2 platforms on this page) | 2 h |

## Dependency
Parent: M8-6-0 foundation card. Downstream: M8-6-6 mobile page (only card with cross-page parent margin).

## Affected directories and sign-offs
`src/pages/culture/index.astro`, `src/components/Culture/*.astro`, `src/styles/pages/culture.css`, `e2e/pages-culture.spec.ts`, `e2e/__screenshots__/pages*/culture-*`. Co-sign: blog-qa (baseline + heatmap scope), blog-design (three-zone and heatmap form).

## Known risks
- R3: Heatmap lacks real Bangumi collection timestamps → only consume Douban `date` and note scope in title, no fake "mixed-source" heatmap.
- R2: This page in PAGES → visual changes require refreshing 6 shots × 2 platforms; Linux baseline must be generated on official image (QA §4.3), not faked with macOS.
- R1: Shares `entities.css` → only modify this page's classes and own CSS, do not change shared section rules.
- Confidence: FE rates medium-low (heatmap data scope is biggest uncertainty on this card); if scope still ambiguous at end of phase b, block instead of guessing.
````

### 4.4 Card 3/7 · Essay `/talks/`

| Field | Value |
|---|---|
| Title | `M8-6-3 · 随笔页视觉重做：3.5 栅 sticky 两栏 + 时间流（/talks/）` |
| assignee | `blog-fe` |
| parents | Foundation Card |
| Batch / Budget | Batch 1 / **1.0 person-day (8 h)**, 2 sessions |

````markdown
## Goal
Refactor `/talks/` from "single-column + in-page topics" to `marx_s_blog_talks_blinko_1` (≥1024: left 3.5-col sticky filter + right timeline), mobile degrades per `talks_blinko_2`.

## Current state (measured, do not re-verify)
- `src/pages/talks/index.astro` (21-line wrapper) → `src/components/Pages/TalksContent.astro` (228 lines) + `src/styles/pages/talks.css` (354 lines, 4 `@media`).
- Currently single-column; in-page topics cloud; timeline `grid-template-columns: 8rem minmax(0,1fr)` (8rem not in token set); Hero `.talks-hero`, section head `.talks-section__head`, empty/error states `.talks-state*` each a duplicated set; h1 `clamp(4.5vw)`.
- Data: `src/data/talks.json` 8 real memos → `loadSiteTalks` adapter; three states `PUBLIC_TALKS_STATE`.

## Scope (to do)
1. Hero → `PageHero` (count chip always present; tag-count chip only when tags>0; latest-time chip only when newest exists).
2. Group header → `SectionHead` (meta uses "newest on top").
3. Desktop two-column: left 3.5-col sticky filter (≥1024 persistent), right timeline; 768–1023 degrades to top horizontal swipe, no content squeeze; ≤768 single-column.
4. Timeline: `<ol>` + track + date column (8rem → `--space-*` token combo or explicit exception logged in report, pick one); `EssayItem` layout unified to Card atom paper/hover language.
5. Topics cloud: `UI/atom/Tag.astro` (neutral/sm), render only on ok state, not on empty.
6. Empty/error states → `DataState`; error state keeps Alert warning + reason code.
7. Visual diff: h1 clamp owned by PageHero; `prefers-reduced-motion` transition zeroed (G-18).

## Excluded
Do not extract timeline track/date column into component (single-page reuse, 26 §6.2 O7); do not change adapter three states; no new JS modules (sticky/swipe are CSS); do not redo `EssayItem` data contract.

## Data and empty-state definitions
- `PUBLIC_TALKS_STATE=empty` → `data-talks-status=empty`, `total=0`, `[data-talks-empty]` visible, `.essay-card`=0, `.talks-topics` not rendered, h1 still present; `=error` → `[data-talks-error]` + Alert + reason code, and no empty-state block appears.
- Body must have removed `#话题`; `id` unique; external links `http(s)` + `target="_blank"` + `rel` containing `noopener`; images have `alt` and dimensions.

## Mobile requirements (minimum viable tier)
375/390 single-column; sticky left column becomes top horizontal swipe at ≤768; timeline no horizontal overflow; card body and images not clipped; external link tap area ≥44×44.

## Acceptance (reference, no rewrite)
- Common: QA §1 **G-01...G-24**.
- Page-specific: §2.3 **P3-01...P3-07**.
- Empty state: §5.2 A + §5.3 memo line + §5.4 E-01...E-09.
- Mobile: §3.5 minimum + 375 light evidence.
- Visual baseline: §4 **V-06** (∉ PAGES → evidence screenshots 1440 light/dark + 390 light + 375 light).
- Verdict: §6; known blockers before start: §6.3 memo line "no known S1".

## Artifacts
`docs/_reviews/M8-6/M8-6-3/report.md` + 4 evidence screenshots; `pnpm exec playwright test e2e/pages-talks-donate.spec.ts` all green.

## Budget & phases
| Phases | Content | Budget |
|---|---|---:|
| a | Two-column skeleton + Hero/SectionHead migration + timeline rebuild + empty/error states | 5 h |
| b | Mobile degrade (≤768 top horizontal swipe) + e2e/evidence + wrap-up | 3 h |

## Dependency
Parent: M8-6-0 foundation card.

## Affected directories and sign-offs
`src/components/Pages/TalksContent.astro`, `src/styles/pages/talks.css`, `src/pages/talks/index.astro`, `e2e/pages-talks-donate.spec.ts`. Co-sign: blog-qa.

## Known risks
- R4: List page JS 28 KB → no script added, sticky/swipe pure CSS.
- 8rem column width not in token set (D7) → use `--space-*` combo, or log exception in report.
````

### 4.5 Card 4/7 · Sponsor `/donate/`

| Field | Value |
|---|---|
| Title | `M8-6-4 · 赞助页视觉重做：3 列支付卡 + 年度账本 + 答疑（/donate/）` |
| assignee | `blog-fe` (co-sign: `blog-pm` ledger values and FAQ copy) |
| parents | Foundation Card |
| Batch / Budget | Batch 1 / **0.75 person-days (6 h)**, 2 sessions (FE confidence: high) |

````markdown
## Goal
Refactor `/donate/` into `marx_s_blog_donate_supporters_2` (3-col payment cards + annual transparent ledger + fellow travelers roll call + sponsorship FAQ), mobile degrades to `donate_supporters_1` single-column. Already have 5 states and real QR assets, missing ledger table and FAQ.

## Current state (measured, do not re-verify)
- `src/pages/donate/index.astro` (40 lines) → `src/components/Pages/DonateContent.astro` (254 lines) + `src/styles/pages/donate.css` (283 lines, 2 `@media`, **0 `prefers-reduced-motion`**).
- Data: `src/data/donators.json` (ledger) + `src/config/ui.ts`'s `donatePage.accounts` (wechat/alipay/paypal) + `src/assets/qr/*` (real assets).
- Five states: ok / empty / error / not-open / no-payment-method (`PUBLIC_DONATE_STATE`).
- **Data blocker**: `donators.json` 4 entries are Zhang San / Li Si / Wu Shi / Zheng Shiyi, already entered `dist/donate/index.html` → G-08 S1.
- Gaps this cycle: annual ledger table, FAQ block; footer block `radius-xl` oversize (should be lg); no reduced-motion.

## Scope (to do)
1. Hero → `PageHero` (chips: supporter count / total amount / method count, rendered conditionally on data); section header → `SectionHead`; empty/error states → `DataState`.
2. Payment methods: 3-col grid (wechat/alipay/paypal), `QrCard` only adjusts layout, does not change component contract; QR codes real assets, `alt` readable, **0 empty `src`**; PayPal external link real `http(s)`.
3. **Annual ledger (new block)**: `<table>` has `caption`, `th[scope]`; at 375 becomes card list (container horizontal scroll not a violation); structure lands first. **Value scope**: amount/progress rendered only from real data provided by PO; if PO provides none, **do not render amount column or coverage progress** (no zeros, no copying design mock ¥1,420 / 68%) — P4-06 asserts caption/th/mobile form, structure can pass independently.
4. **Sponsorship FAQ (new block)**: 3 Q&As, copy source = `_design/stitch-v2/screens/marx_s_blog_donate_supporters_2/code.html` L521+ (use of funds / how to get listed / anonymity allowed); must not leave empty cells, must not write "TBD".
5. **Roll call data closure (default to empty state)**: clear `donators.json`'s 4 placeholder names, roll call uses real empty state (page already has `data-donate-empty` branch); supplement only after PO provides real appreciation records; do not fabricate nicknames/amounts/dates in card. Design mock's "Xingmang Zhishe / Forecho" are also sample data, **must not** copy into repo.
6. Five-state copy and branches kept: not-open / no-payment-method use Alert; empty state does not show error copy, error does not show empty-state block.
7. Visual diff: footer block `radius-xl` → `radius-lg`; add `prefers-reduced-motion` (own transition zeroed, component-built zero not duplicated); `auto-fit 15rem` third min value converges to breakpoint contract (1-col ≤768 / 3-col ≥1024).
8. QrCard's "no empty `<img>` render" and QR decode two gates must not be removed.

## Excluded
Do not change `donatePage.accounts` config structure; do not change Waline comments (lazy-load kept); no new JS; do not touch `/en/donate/` wrapper logic; do not swap QR codes for placeholder images.

## Data and empty-state definitions
- `=empty` → `data-donate-status=empty`, `total=0`, `[data-donate-empty]` visible, `.donator`=0, `data-donate-accounts=0`, no `.donations-methods`, no empty `src`, `.donations-thanks` remains.
- `=no-accounts` → current fixture also empties ledger: `accounts=0`, `donators=0`, `[data-donate-no-methods]` visible, no QR image/empty image. It only verifies "no-payment-method does not render empty image", **does not** verify "has ledger but no payment method".
- `=error` → `[data-donate-error]` + reason code, no empty-state block appears.
- Assertion quote-agnostic (QA §5.5-4).

## Mobile requirements (minimum viable tier)
375/390: single-column payment cards; ledger 375 becomes card list (no horizontal scroll); QR code no overflow; tap target ≥44×44; amount and date no wrap misalignment.

## Acceptance (reference, no rewrite)
- General: QA §1 **G-01...G-24** (G-08 is main battlefield for this card).
- Page-specific: §2.4 **P4-01...P4-06**.
- Empty state: §5.2 A + §5.3 sponsor three lines + §5.4 E-01...E-09.
- Mobile: §3.5 minimum + 375 light evidence.
- Visual baseline: §4 **V-06** (∉ PAGES → 4 evidence screenshots).
- Verdict: §6; known blockers before start: §6.3 sponsor line (placeholder name → G-08 S1).

## Artifacts
`docs/_reviews/M8-6/M8-6-4/report.md` + 4 evidence screenshots + five-state build logs/assertions; `pnpm exec playwright test e2e/pages-talks-donate.spec.ts` all green.

## Budget & phases
| Phases | Content | Budget |
|---|---|---:|
| a | Payment cards 3 columns + annual ledger structure + FAQ + Hero/SectionHead/DataState migration | 4 h |
| b | Mobile single-column / ledger cardified + five-state closure + e2e/evidence | 2 h |

## Dependency
Parent: M8-6-0 foundation card. Ledger values and real appreciation records depend on PO (does not block structural delivery).

## Affected directories and sign-offs
`src/components/Pages/DonateContent.astro`, `src/styles/pages/donate.css`, `src/pages/donate/index.astro`, `src/data/donators.json`, `e2e/pages-talks-donate.spec.ts`. Co-sign: blog-pm (FAQ copy + ledger value caliber), blog-qa.

## Known risks
- G-08: placeholder names must be cleared; default empty ledger goes to empty state, no fabricated records.
- No data source for ledger values → structure first, conditional amount rendering; PO not providing does not block P4-06.
- `donate.css` Missing reduced-motion (other 5 have it) → complete this card and provide evidence.
````

### 4.6 Card 5/7 · Series `/series/`

| Field | Value |
|---|---|
| Title | `M8-6-5 · 系列页视觉重做 + `.series-*` 从 tags.css 拆出（/series/）` |
| assignee | `blog-fe` (co-sign: `blog-qa` `/tags/` regression) |
| parents | Foundation Card |
| Batch / Budget | Batch 1 / **0.75 person-days (6 h)**, 2 sessions (FE confidence: high) |
| Notes | Do **move-only** first, then update visuals; `tags.css` is shared by 7 routes and `/tags/` has no gated baseline → the move phase must run `/tags/` comparison manually |

````markdown
## Goal
Refactor `/series/` index and detail into `marx_s_blog_series_collections_1` (mobile `_2`), and split `.series-*` rules living in `tags.css` into separate file, decoupling "changing series drags `/tags/`".

## Current state (measured, do not re-verify)
- `src/pages/series/[...slug].astro` (95 lines, rest routes: zero series = zero routes, D-0145) → `SeriesHub` (62 lines) + `SeriesPosts` (69 lines) + `SeriesNav` (98 lines).
- Styles: **no own CSS file**, `.series-*` all written in `src/styles/pages/tags.css` (558 lines / 8 `@media` / 7 routes shared), file header self-note "M5-12, not in this card scope".
- Header borrows `.tags-hero` (no bottom divider); detail page `.tag-detail__hero` variant; step numbers `.series-step__marker` use `fg-link` (should be `fg-muted`, D10).
- Empty state: zero series = zero routes, **no empty state verifiable** (QA §2.5 / §5.2 B); baseline fixture 0 posts with series → no `/series/` produced.
- Real data: 2 series (`hermes-agent`, `sing-box`).

## Scope (to do)
1. **Phase a pure move (rule content unchanged verbatim)**: extract `.series-*` and `.series-hub`/`.series-detail` container rules from `tags.css` to new file `src/styles/pages/series.css`; `[...slug].astro` change import. **First** manually run `/tags/`, `/tags/<tag>/` 1440/390 × light/dark screenshot comparison (4 total/sizes), confirm 0 visual diff, then enter phase b.
2. Hero → `PageHero` (`divider={false}`, consistent with tags-hero current); detail page "← Back" uses default slot `Link`.
3. Index: `SeriesHub` list items (name / link / `共 N 篇文章` / latest update time), sorted by display name.
4. Detail: `SeriesPosts` step numbers `01..` change to `fg-muted`; `seriesOrder` ascending priority, default `pubDate`; >12 posts collapsible (design spec); `.series-nav` "Post 01 / 02" kept (P5-06, belongs to article page, this card only verifies no redo).
5. Container rhythm: whether `space-8` unifies to `space-10` decided by this card and noted in report (U2 undecided, pick one and leave trace).
6. `DataState` not used this period (zero series = zero routes, no fake empty state).

## Excluded
Do not change "zero series = zero routes"; do not change article page `.series-nav` algorithm; do not touch `/tags/`'s `.tag-*` rules; no gated visual baseline for series (need baseline → open separate platform card, QA §2.5).

## Data and empty-state definitions
- Empty state = real empty collection: `CONTENT_ARTICLE_BASE=e2e/fixtures/pages-visual/content/article ./node_modules/.bin/astro build --outDir test-results/m86-series-empty` → build exit 0, **no `series/` directory**, `/series/` 404, no "no series" shell page.
- Series name derived from slug; `series` must be ASCII lowercase kebab; duplicate `seriesOrder` fallback `pubDate`, no build crash; single-post series also produces page.

## Mobile requirements (minimum viable tier)
375/390: index single-column; detail entries single-column; `.series-step` grid no horizontal overflow; >12 posts collapsible expandable; numbers and titles no overlap.

## Acceptance (reference, no rewrite)
- Common: QA §1 **G-01...G-24**.
- Page-specific: §2.5 **P5-01...P5-06**.
- Empty state: §5.2 B + §5.3 series line + §5.4 E-10.
- Mobile: §3.5 minimum + 375 light evidence.
- Visual baseline: §4 **V-06** (∉ PAGES and fixture produces no `/series/` → exempt; submit 1440 light/dark + 390 light + 375 light + `series.spec.ts` all green).
- `/tags/` regression: post-move `/tags/`, `/tags/<tag>/` screenshots 0 diff (self-proven, no gated baseline dependency).
- Verdict: §6; known blockers before start: §6.3 series line "no data S1".

## Artifacts
`docs/_reviews/M8-6/M8-6-5/report.md` + 4 evidence + `/tags/` pre/post move comparison 4/screensize + `pnpm run series:e2e` all green output + `git diff` proof `tags.css` only deletes no adds `.series-*`.

## Budget & phases
| Phases | Content | Budget |
|---|---|---:|
| a | Pure move `series.css` + import switch + `/tags/` comparison (rules verbatim unchanged) | 3 h |
| b | Visual redo (index items/number colors/collapse) + mobile + e2e/evidence | 3 h |
Phase a must be separate commit (`refactor(series): 抽离 series.css`) for rollback; phase b then visual changes.

## Dependency
Parent: M8-6-0 foundation card.

## Affected directories and sign-offs
`src/styles/pages/tags.css` (only delete `.series-*`), `src/styles/pages/series.css` (new), `src/pages/series/[...slug].astro`, `src/components/Series/*.astro`, `e2e/series.spec.ts`. Co-sign: blog-qa (`/tags/` regression).

## Known risks
- R2/R3: `tags.css` 7 routes shared, `/tags/` no gated baseline → move must be verbatim unchanged + manual comparison, no "opportunistic optimization".
- R8: Series has no empty state → build 404 verification with zero-series fixture, do not create shell pages.
- File count: 6 touchpoints > D-0149 ≤4 → split by phase a/b, each phase ≤4 source files (D-0156).
````

### 4.7 Card 6/7 · Move page

| Field | Value |
|---|---|
| Title | `M8-6-6 · 移动端收口：底栏 tab bar + 4 页完整移动验收` |
| assignee | `blog-fe` (countersign: `blog-qa` baseline refresh) |
| parents | Foundation card **+ M8-6-2 culture card** (only inter-page parent edge) |
| Batch / Budget | Batch 2 (**PO add-on required**) / **1.0 person-day (8 h)**, 2 sessions (FE confidence: low) |
| Notes | This card changes `BaseLayout` = site-wide surfaces → triggers full baseline for atoms 72 + pages 42 (V-03), run by QA at end of batch |

````markdown
## Goal
Complete site-wide mobile form factor: ≤640 bottom tab bar (new component, site-wide) + 4 routes (`/`, `/article/<slug>/`, `/albums/`, `/culture/`) with **full mobile acceptance** and fix measured issues. Do not redo desktop design for these 4 pages.

## Current state (measured, do not re-verify)
- `src/layouts/BaseLayout.astro` (239 lines), `tabbar|bottom-nav` grep **0 hits** → bottom bar must be created new.
- 4 mobile master designs: `mobile_home`, `mobile_article_detail`, `mobile_albums_gallery`, `mobile_culture_hub` (`_design/stitch-v2/screens`, `ls | grep mobile` measured 4 designs).
- Already implemented (this card only accepts, does not redo): Home ≤767 hide `.popular-section` / `.friends-section`; Post ≤1023 `.post-toc-drawer[popover]` top-right drawer + `.post-toolbar` sticky; Gallery `.albums-wall` <640=1 / 640–1023=2 / ≥1024=3 columns; Culture four-section horizontal swipe delivered by M8-6-2.
- Two mobile width sets: baseline 375, page spec 390 (QA §8-6) → both must pass.

## Scope (to do)
1. **Bottom tab bar (new component)**: renders only at `≤640` and defaults to `display:none` (safe without JS), `env(safe-area-inset-bottom)`, 4 entries (Home/Post?/Gallery/Archive or Culture — per `mobile_home` design), current page `aria-current="page"`, hit area ≥44×44, adjacent ≥8px; accept first at `/design/components/` or existing preview slot, then roll out site-wide.
2. `/`: `.home` / `.home-shell` exist; h1/author card/recent posts/notes/photos within first viewport; ≤767 popular/friends `display:none` and do not occupy layout height.
3. `/article/<slug>/`: `.post` exists; under `javaScriptEnabled:false` h1 + first paragraph readable; TOC trigger clickable; closed state does not occupy viewport, open state `::backdrop` uses `--color-bg-scrim`; `Esc` close, focus return, scroll lock/restore.
4. `/albums/`: Column breakpoints consistent; lightbox `Esc` close, focus returns to trigger element; adjacent image preload ≤1.
5. `/culture/`: Four-section horizontal swipe touch/keyboard accessible; each section title readable on screen; empty-content sections do not render empty tracks (**implementation already in M8-6-2, this card only re-verifies**).
6. Fix measured issues: horizontal overflow, occlusion (`scroll-margin-top`), hover-only actions, <16px 正文、CLS >0.05, internal 4xx.

## Excluded
Do not redo home/article/albums desktop design (belongs to M6-2/M6-3/M8-3); do not create `/m/` standalone route (repo has no such route, this card defines = 5 content pages @390 + bottom bar); do not touch overlay group (TOC/comments/search/share belong to M7, already covered by overlays series spec); do not modify `pages.visual` PAGES array.

## Mobile requirements (complete 4 pages)
QA §3.4 **M-01...M-16** full table, run per route:
- M-01 Route/Theme, M-02 No horizontal overflow (375/390), M-03 First screen meaningful, M-04 Mobile navigation, M-05 Touch targets, M-06 Body readable, M-07 Image stable/CLS, M-08 Occlusion, M-09 Safe area, M-10 Drawer/Lightbox, M-11 Reduced-motion, M-12 No hover dependency, M-13 axe, M-14 Runtime clean, M-15 Content alignment, M-16 Evidence.

## Data and empty-state definitions
This card adds no data, no empty states; existing empty states for 4 routes (`data-albums-empty`, `data-culture-empty`, etc.) verified per QA §5, not re-tested (§6.4 only re-runs failed items).

## Acceptance (reference, no rewrite)
- Common: QA §1 **G-01...G-24**.
- This card special: §2.6 four-route structure assertions + §3.4 **M-01...M-16**.
- Evidence: §2.6 (4 routes × 2 themes = 8 screenshots 375×812 + 390 overflow logs + interaction screenshots: TOC open/close, lightbox, four-section swipe start/end).
- Visual baseline: §4 **V-03** (change `src/layouts/**` → atoms 72 + pages 42 full × 2 platforms, QA/operator execute) + **V-05** (4 pages 375 column changes contained within 6 screenshots).
- Decision: §6; Known blockers before start: §6.3 mobile page row "subject to §3.4 measured results".

## Artifacts
`docs/_reviews/M8-6/M8-6-6/report.md` + 8 screenshots 375 dual-theme + interaction screenshots + 390 overflow logs (0 out-of-bounds); `pnpm exec playwright test e2e/pages-home.spec.ts e2e/pages-article.spec.ts e2e/pages-albums.spec.ts e2e/pages-culture.spec.ts` all green.

## Budget & phases
| Phases | Content | Budget |
|---|---|---:|
| a | Bottom bar component (≤640, display:none default, safe area) + 3 pages closure (home/article/albums) | 4 h |
| b | `/culture/` four-section re-verify + 4 pages evidence/overflow logs + baseline refresh coordination | 4 h |

## Dependency
Parent: M8-6-0 Foundation card + **M8-6-2 Culture card** (`/culture/` four-section horizontal swipe delivered by it, and both cards hit same 375 baseline columns). Culture card incomplete → only phase a allowed, must not touch `/culture/` 375 baseline early.

## Affected directories and sign-offs
`src/layouts/BaseLayout.astro`, new bottom bar component (`src/components/Layout/**`), `src/styles/pages/{home,article,albums,culture}.css` (breakpoint patch only), `e2e/pages-{home,article,albums,culture}.spec.ts`. Co-sign: blog-qa (full baseline, V-03), blog-design (bottom bar form).

## Known risks
- R5: Bottom bar is site-wide component, layout change = 478 pages + 42 baseline screenshots full refresh → bottom bar defaults to `display:none`, only active ≤640, accept at preview slot first; Linux baseline generated by QA on official image.
- Low confidence (FE): 3 of 4 pages have mobile implementation in other milestones → this card must measure first then modify, not redo per design.
- If culture card delayed → this card phase b cannot close, per QA §6.2 ABORT-1 (dependency not ready) `kanban_block(kind="dependency")`, do not force.
````

---

## 5. Input conflicts and rulings (PM's substantive output for this card)

> The three inputs aren't seamlessly composable; the 6 items below are divergences that must be locked down when splitting cards, each with a ruling and its cost.

### 5.1 Foundation card scope: 3 components, not 5

| Item | Design side (No. 26) | FE comment | Decision |
|---|---|---|---|
| PageHero | IN (5 pages) | IN | **IN** |
| SectionHead | IN (4 pages) | IN | **IN** |
| DataState | IN（empty 4 / error 3） | Writing `EmptyState` | **IN, named `DataState`**; old `UI/EmptyState.astro` is left over from v0.9 and must not be reused or deleted |
| FilterBar / Chip | OUT (O2: chip is only an internal `meta[]` marker; filtering uses existing `tab-nav.ts`) | IN（2 h） | **OUT**; filtering uses in-page `data-tab` event delegation; no new atoms, no new JS |
| ProgressBar | Not included in IN (games have no denominator; series use ordinal numbers) | IN（1 h） | **OUT**; no fake progress bars (QA G-17 progressbar assertion does not apply to pages without a denominator) |
| `pages/entities-c.css` | Not in the file list | IN（0.5 h） | **OUT**; component styles use scoped style; page-level rules stay in each page's CSS |

**Impact**: The foundation card itself cuts 3 h from FE's 12 h workload, but the budget remains booked at **1.5 person-days**—the difference serves as a 0.5 person-day buffer, offsetting costs not counted in FE: dual-theme screenshots on doc pages, 4 gate reworks, and 13-touchpoint switching. This is conservative, not inflated.

### 5.2 Foundation card budget accounting: keep in the M8-6 account

FE's Plan C moves foundation 1.5 'out of M8-6, shared with M8-1/M8-2', booking M8-6 at 6.25. This post **does not use this accounting**:
- The foundation card's 13 touchpoints, 380–450 lines, and 3 sessions are all real M8-6 batch 1 work; moving it out of the books makes batch 1 look like '4.0 covers 4 items', when 4.0 actually covers 1 foundation + 3 pages;
- The correct representation of sharing is **reuse benefit** (the three M8-2 pages also use PageHero/SectionHead/DataState, avoiding redevelopment), not moving cost from one card's books to another's;
- Therefore M8-6 total demand = **7.75 person-days** (not 6.25), batch 1 4.0 / batch 2 3.75. The **1.5** difference is the foundation attribution basis; it does not change the actual person-days.

### 5.3 30 min/card vs ≥6 h/page

- The task brief freezes card count at 7 (1+6); FE's R7 proves 'at ≥6 h/page, a single 30 min card inevitably times out' (all M7-2a/3a/3c closed out by operator).
- Decision (D-0156): **one card per page + two mandatory phases within each card**. Phase a = structure/components (≤4 source files, ≤300 lines), Phase b = motion + evidence. 2 dispatches per card, 30 min / 60 iter per session; Phase a closeout requires WIP commit + report of phase conclusion; Phase b incomplete → hand `kanban_block(kind="transient")` to operator, **must not silently run to 150 iter**.
- If PO allows relaxing the card-count cap, mechanically expand to 12 cards per the table below with zero content rewrites:

| 7 card forms | Subcards when expanded to 12 cards |
|---|---|
| M8-6-0 | `-0a` PageHero+SectionHead / `-0b` DataState / `-0c` docs+denominator+gate (3 cards, sequential) |
| M8-6-1 | `-1a` structure+banner+topology / `-1b` mobile+filtering+e2e |
| M8-6-2 | `-2a` three sections + card / `-2b` heatmap + empty state / `-2c` four-segment track + baseline |
| M8-6-3 | `-3a` two columns + timeline / `-3b` mobile + e2e |
| M8-6-4 | `-4a` payment card + ledger + FAQ / `-4b` mobile + five states |
| M8-6-5 | `-5a` move-only series.css / `-5b` visual + e2e |
| M8-6-6 | `-6a` footer + 3 pages / `-6b` culture recheck + evidence |

### 5.4 Budget allocation and trimming decisions

**Adopted: Option C batch structure (Batch 1 uses all 4.0, Batch 2 adds 3.75).**

| Batch | Card | Man-days | hours | Cumulative |
|---|---|---:|---:|---:|
| Batch 1 (4.0, within original budget) | M8-6-0 Foundation | 1.50 | 12 | 1.50 |
| | M8-6-4 Sponsor | 0.75 | 6 | 2.25 |
| | M8-6-5 Series | 0.75 | 6 | 3.00 |
| | M8-6-3 Essay | 1.00 | 8 | **4.00** |
| Batch 2 (3.75, requires additional PO) | M8-6-1 Game | 1.25 | 10 | 5.25 |
| | M8-6-2 Culture | 1.50 | 12 | 6.75 |
| | M8-6-6 Mobile page | 1.00 | 8 | **7.75** |

- **No difference from FE item-by-item estimates** (1.5 / 1.25 / 1.5 / 1.0 / 0.75 / 0.75 / 1.0 accepted as-is); differences are only in accounting basis (§5.2) and phase split (§5.3).
- **Batch 1 0 buffer**: 4.0 is fully consumed; closure risk falls on operator (FE also flags this). Do not cut any page's scope to make it look like there is slack.
- **Options explicitly not adopted**:
  - **A (4.0 covers foundation + 3 pages only, rest deferred)**: same shape as "Batch 2 not approved"; already included in this plan, not listed separately;
  - **B (5.5, all 6 pages downgraded)**: cuts exactly the differentiators between the mockup and the current site (topology/heatmap/two-column/footer), amounting to a fake reskin first then rework, and still exceeds 1.5 person-days → rejected;
  - **D (8.0, done in one pass)**: concentrated risk, requires approving 8 person-days at once, PO has not approved → not adopted for now; if the PO chooses D, the 7 cards and phase split in this doc stay unchanged, only batch two is staffed immediately.
- **Consequences of no additional approval are locked in**: after batch two's three cards are created they stay in todo (not moved to ready), M8-6 exit downgrades to "foundation + 3 pages"; **must not** "finish 6 pages" by cutting acceptance (skipping mobile/evidence/baseline).

### 5.5 Three locked-in rulings for the data gaps

| # | Gap | Ruling within the card |
|---|---|---|
| 1 | Culture heatmap has no bangumi consumption dates | Only consume `douban.json`'s `date`, title reads "Douban entry date"; using `updated_at` as a stand-in is prohibited |
| 2 | Games have no `cover`, progress has no denominator | banner uses the imageless variant; do not render `role="progressbar"`, show duration text only; `cover` field left as M8-1 |
| 3 | Series: zero series, no empty state | Zero series = zero routes; use a fixture build to verify 404; do not create empty shell pages |

### 5.6 Sponsorship ledger: structure lands first, values await the PO

The mockup's ¥1,420 / 68% are placeholder numbers; the repo has no ledger data source, and the PO has not provided real spending. Ruling: the ledger's **structure and assertions land first** (caption / `th[scope]` / 375 card-ified), **the amount column and coverage progress render only when the PO provides real values**; do not write 0, do not copy the placeholder numbers. P4-06 asserts structure, not amounts, so it does not block this card's PASS. FAQ copy uses the mockup's three items (purpose/listing/anonymity), landing after PO sign-off.

---

## 6. Execution and wrap-up protocol (common to all 7 cards)

1. **Verification split** (D-0149): the worker runs only targeted build + this card's spec + this card's screenshots; `gates:all`, dual-platform visual baseline, and full perf are run once by operator/CI at the end of the batch. No acceptance-only cards.
2. **session budget** (D-0149/D-0150/D-0152/D-0156): 25–30 min / 60 iter; 60% WIP commit; build only once (visual iteration uses `astro dev`); hand off if a second full build is needed, and do not count build wait time as implementation time. Set `max_runtime_seconds=1800` at card creation.
3. **Phase gate**: at the end of phase a, every page card must commit (`feat(<page>): 结构/组件阶段`) + note in the report "which IDs passed, which remain"; `kanban_complete` is allowed only after phase b ends.
4. **Evidence Path**: `docs/_reviews/M8-6/M8-6-<n>/report.md`; screenshots must include at least 1440 light/dark + 390 light + 375 light (full mobile 4 pages plus 375 dark and interaction screenshots) — QA G-24.
5. **Baseline Division of Labor**: Foundation card → full 42+72 × 2 platforms; Culture → 6 pages per page × 2 platforms; Mobile pages → 4 pages 375 column + full (modifying BaseLayout triggers V-03); 3 pages outside pages → evidence only, no new gated baselines. Linux baseline must be generated on official images; do not spoof with macOS (QA §4.4).
6. **ABORT Criteria**: Only triggered by the four QA §6.2 conditions (foundation not merged / data source unavailable without valid empty state / dual-platform evidence unavailable / scope must be out of bounds); "visual dissatisfaction" or "ambiguous draft" are REQUEST_CHANGES, not ABORT.
7. **Sign-off**: `docs/DESIGN.md` changes signed off by blog-design; `component-inventory`/`FROZEN_COUNTS` signed off by blog-platform; ledger values and FAQ copy signed off by blog-pm (PO); baselines signed off by blog-qa.
8. **Prohibitions**: Modifying shared files across cards (existing rules for `entities.css`/`entities-b.css`/`tags.css`/tokens/shell); forging example data; using route mock to create empty states; spoofing Linux with macOS baselines.

---

## 7. Placeholder card `t_3e96f36a` wrap-up record

| Item | Value |
|---|---|
| Placeholder card | `t_3e96f36a` · "M8-6 · Games / Culture / Essays / Sponsorship / Series / Mobile Pages (milestone placeholder)", assignee `blog-fe`, status `todo` |
| Mitigation | **Close (done / archived)**: Do not execute. Executor = operator/PO: worker tool layer prohibits cross-card status changes (`kanban_complete` returns `worker is scoped to task …` for non-current card); `kanban_comment` (comment_id 171) left in this card for handover; operator only needs to execute `hermes kanban --board blog2 complete t_3e96f36a --summary "M8-6 已拆解，由 M8-6-0…6 替代（27 号文档 §7）"`. |
| Replacement relationships | Foundation → `M8-6-0`; Games → `M8-6-1`; Culture → `M8-6-2`; Essays → `M8-6-3`; Sponsorship → `M8-6-4`; Series → `M8-6-5`; Mobile Pages → `M8-6-6` |
| Record location | ① This article §7; ② `blog2.0/docs/decision-log.md` **D-0154**; ③ `kanban_comment` of `t_3e96f36a` + completion summary |
| M8-0 status | `t_8b1853ff` blocked, gate `t_9079ba85` blocked (no valid audio source, D-0153). **Does not block M8-6**: only blocks M8-4. |
| M8-1 status | `t_c166bd51` "placeholder tracking card, do not execute" todo; schema v2 not started. Foundation card hangs this as a parent per design spec; page cards do not inherit this edge (A2: 6 entity contracts unchanged). |
| Uncreated cards | This submission only includes the "creatable list"; actual creation of 7 cards will be done by operator/PO by pasting the body per §4. If PO freezes Batch 2 budget, only create 4 cards from Batch 1. |

**Traceability Chain**: Placeholder card → This article (§2 mapping + §4 body) → D-0154/D-0155/D-0156 → 7 cards → QA entry ID. If any link breaks, QA can reverse-lookup using the table above.

---

## 8. Risks and Pending Items

| # | Item | Status / Action |
|---|---|---|
| 1 | Batch 2 3.75 person-days not approved | **Pending PO decision** (approver MarxChou). Before approval, Batch 2 cards 1-3 are created but no work assigned; output degrades to "Foundation + 3 pages" |
| 2 | Foundation card hangs M8-1 parent edge, but M8-1 has not started | Design spec retains this edge; if PO requires parallel execution, delete edge with zero rework (dependency for this article §4.1 is specified in the dependency section) |
| 3 | Mobile Pages ↔ Culture card parent edge | The only cross-page dependency; rationale in §3; if forced into parallel, the 375 baselines will collide (QA §4.4-2) |
| 4 | Sponsorship ledger values have no source | Structure lands first, amounts render conditionally; a follow-up data card once the PO provides them (not among these 7) |
| 5 | Game/sponsor sample data | Default to the empty state; add a content card after the PO provides real records (no fabrication) |
| 6 | DESIGN.md card radius is self-contradictory (§3.7 md vs §5.6.5 lg) | **Unresolved**, belongs to the design owner; the foundation card does not implement cards, page cards uniformly migrate to the Card atom (lg); if the ruling changes to md, only the atom changes in one place |
| 7 | Series container gap (space-8 vs space-10) | Delegate decision to the series card and log it (U2) |
| 8 | games/talks/donate/series whether to add a gated baseline | **No expansion this milestone** (per QA); baseline requires a separate platform card |
| 9 | Is 4 person-days really enough? | **Not enough**: 7.75 vs 4.0, 3.75 shortfall; this post uses batches and phase gates to surface risks instead of masking them with downgrades |

---

## 9. Change Log

| Version | Date | Content |
|---|---|---|
| v1.0 | 2026-11-09 | Initial version: 7 cards frozen (1 foundation + 6 pages), budget split into two batches (4.0 / 3.75), dependency graph (1 cross-page exception), 4 input-conflict rulings, 7 paste-ready card bodies, placeholder card wrap-up, and D-0154–D-0156 |
