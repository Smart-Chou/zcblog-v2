# M8-6-1 · Game `/games/` visual redo + real data closure — delivery report

- Card: `t_44fe86ce` (M8-6 batch 2, assignee `blog-fe`)
- Criteria: `docs/_reviews/M8-6/acceptance-standard.md` §1 **G-01...G-24** + §2.1 **P1-01...P1-07**
- Design: desktop `gaming_hub_2`; mobile `gaming_hub_1`
- Baseline scope: §4 **V-06** (this page **not in** `pages.visual` PAGES → no new gated baseline, only evidence screenshots)
- Branch: `main` (workspace `~/Documents/WebSiteCode/zcblog-v2`)

## 1. Implementation details

### 1.1 Data consolidation (precondition for P1 / G-07 / G-08)

| Item | Before | After |
|---|---|---|
| `src/data/entities/games.ts` | 4 `id=sample-*`, title contains "(Example)", `meta.source="seed（待替换为真实记录）"` | `games: Game[] = []`, `meta.source="manual"`; file header clarifies: when supplementing real records, if `hours`/`rating`/`year` not counted, delete field, don't fill 0 |
| Page rendering | Fake records filling page → G-08 fails immediately | **Real empty state** (design-internal state): `data-games-status=empty`, `total=0`, `groups=0`, `[data-games-empty]` visible |

Chose **second path** from acceptance standard §2.1 (delete examples → empty state launch), reason in data file header comment: only site owner knows what they've played, fabricating "real records" worse than empty state.

### 1.2 Structure (P1-01...P1-05)

| Item | Implementation |
|---|---|
| Page container | `article.entities.entities--games`, `aria-labelledby="games-title"`, retain `data-games-status / total / groups / stale / updated` |
| Hero | `.games-hero` handwritten block → `PageHero` (`id="games-title"`, h1 clamp handled by PageHero, page 0 font-size clamp) |
| Hero stats row | Total chip **always present**; `已通关` only `finishedCount>0`; `小时` only `totalHours>0`; update time only `feed.updated` non-empty (current data = `0 款游戏` + `数据更新于 2026-11-11`, no "0 games cleared / 0 hours") |
| Grouping | Fixed order `playing → finished → backlog → shelved` (`GAME_STATUS_ORDER`, empty groups not rendered) → `SectionHead`, `id="game-state-<status>"`, `section[aria-labelledby]` point to it |
| Cards | `<ol class="game-grid">` + `GameCard` (`.game-card` = `<li>`, `Card` internally as paper), numbering by **post-grouping** visual order 1..N |
| Empty/Error states | `DataState kind="empty"` / `kind="error"` (error includes mono reason code `data-games-error`, mutually exclusive) |

### 1.3 Card (P1-05 / P1-06 / G-09 / G-17)

- Reuses `UI/atom/Card.astro` (`variant="interactive" padding="md" as="div"`) — **no props added to Card**; semantic hooks `.game-card` and `data-game-*` land on `<li>`.
- banner = 16:9 **color block** (`aspect-ratio: 16/9`, `--color-bg-sunken`), laying out only "index (`fg-muted`, mono) + platform · year";
  `Game` type has no `cover` field → **0 third-party covers, 0 empty `<img>`** (e2e per-card assertion `img = 0`).
- Rating: only when `rating` has a value, render a 5-segment scale (`aria-hidden`) + visible text `n/5`; without `rating` → 0 segments, no rating text (**does not show "0/5"**).
- Duration: text only when `hours` (`n 小时` / `n h`); **no denominator → `role="progressbar"` not rendered** (e2e per-card assertion `progressbar = 0`). This is also how card rule 5 "no fake progress bar" lands: there is no progress component on the page to reuse.
- Status: text `stateText` + color dot (dot `::before` is purely decorative; status semantics are carried by text, not color alone).
- Card top edge 2px → **1px `--color-border-subtle`** (Card atom's built-in border; the page no longer stacks a second edge).

### 1.4 Streaming topology (P1-07)

- Roles → real entries from the device list (`devices.ts`: `windows-laptop` / `openwrt-router` / `imac` / `macbook`); model and spec lines all come from that data source, **missing device → whole node not rendered** (no empty shell cards).
- Desktop only: `@media (max-width: 767px) { .game-topology { display: none } }`, 375/390 verified invisible (`isVisible()` assertion).
- 0 client JS: grouping order, grid, and topology hiding are all pure CSS; this card **adds no script** (filter not implemented, so `tab-nav.ts` is not needed).
- "View all devices" link hit area `min-block-size: var(--space-11)` = **44px** (G-22).

### 1.5 CSS boundaries

| File | Changes |
|---|---|
| `src/styles/pages/games.css` | **Added** 349 lines: `.game-sections` / `.game-card*` / `.game-topology*` all `.game-*` in this one place |
| `src/styles/pages/entities-b.css` | Only **deleted** `.game-*` and the shared `.game-sections` selector (-167 lines); `.device-*` untouched |
| `src/styles/pages/entities.css` | **Unchanged** (generic section shell kept as-is) |

## 2. Verification results (actually executed)

```
$ ./node_modules/.bin/astro check                                  → 0 errors, 0 warnings (353 files)
$ ./node_modules/.bin/astro build                                  → 482 page(s) built (1m 7s), 0 error
$ ./node_modules/.bin/playwright test e2e/pages-c1-devices-games.spec.ts
                                                                   → 19 passed (3.6m)
$ for g in verify-atoms verify-atom-docs verify-component-inventory verify-doc-drift \
           check-tokens verify-surface-tokens verify-entities verify-package-boundary \
           verify-overlay verify-icon-sprite; do node scripts/gates/$g.mjs; done
                                                                   → 10/10 PASS
```

### e2e key output

```
[i18n] games: game / Games · total 0 · groups 0
[h1] /games/: 1 h1, 3 headings, 0 skips / en/games/: 1 h1, 3 headings, 0 skips
[axe]     games light: violations=0 incomplete=0     games dark: violations=0 incomplete=0
[games] real empty state: 0 games · 0 groups · 0 cards · empty block visible
[empty] real build: both pages empty, 0 cards, routes 200
[m8-6-1] Hero chips conditional render OK · topology 1440 visible / 375·390 hidden
[evidence] 4 screenshots → docs/_reviews/M8-6/M8-6-1
```

overflow cases cover **375/390/768/1440 × light/dark** (this round added 375 to `VIEWPORTS`; the card spec requires 375 to be judged too), 0 overflowing elements on both pages, `scrollWidth ≤ clientWidth+1`.

### Empty state re-check command (acceptance verbatim)

```bash
PUBLIC_GAMES_STATE=empty ./node_modules/.bin/astro build
# dist/games/index.html: data-games-status=empty · data-games-total=0 · data-games-groups=0
#                        data-games-empty=source-empty ·.game-card = 0 · route 200
```

That build was **actually executed** within spec section 9 (including `finally` restoring the regular build); this round's 19 all-green cases include it; a regular `astro build` was then re-run to re-verify the artifact.

### G-08 (no placeholder fake data)

Within the `<article class="entities entities--games">` scope of `dist/games/index.html` and `dist/en/games/index.html`, `示例 / 样例 / sample- / 待替换 / seed（ / TODO / FIXME / 张三 / 李四 / 测试用户` hits = **0 / 0**. (The page's only `placeholder` hit is the Pagefind search box `placeholder="搜索文章..."` in the site header, located in shell chrome outside `article`, not this page's data.)

## 3. Evidence (4 images, §4 V-06)

`docs/_reviews/M8-6/M8-6-1/`

| File | Views |
|---|---|
| `games-light-1440.png` | Desktop light (Hero + empty state + 4-node stream topology) |
| `games-dark-1440.png` | Desktop dark |
| `games-light-390.png` | Mobile 390 light (single column, topology hidden) |
| `games-light-375.png` | Mobile 375 light (single column, 0 overflow) |

Manual review (vision): 1440 no overflow/no empty shells, topology 4 cards equal width/height; 375/390 single column, topology block disappears, empty-state copy not clipped.

## 4. Boundaries and omissions

1. **Visual baseline**: this page ∉ `pages.visual` PAGES → per V-06 **no new gated baseline**, only 4 evidence shots; therefore no macOS/Linux snapshot refresh.
2. **Linux e2e**: run locally on macOS; CI Linux image runs same command (no platform branching in tests).
3. **Filter**: not implemented (card says "if kept"). No filterable objects in empty state; adding filter would introduce second interaction; reuse per `tab-nav.ts` when needed, no new script.
4. **Real records**: `games.ts` stays empty. Adding records is content work, not fabricated in this card.
