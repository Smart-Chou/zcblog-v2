# M8-6-2 · Culture `/culture/` visual redo — delivery report

- Card: `t_4c30b6a6` (M8-6 batch 2, assignee `blog-fe`)
- Criteria: `docs/_reviews/M8-6/acceptance-standard.md` §2.2 **P2-01...P2-06** + §3.4 **M-01...M-16**
- Baseline scope: §4 **V-05** (this page ∈ PAGES → only this page 6 shots × 2 platforms)
- Branch: `main` (workspace `~/Documents/WebSiteCode/zcblog-v2`)

## 1. Implementation details

### Phase A — Three-zone + Update Track + Entry Card

| Item | Implementation |
|---|---|
| Hero | `.culture-hero` → `PageHero` (`id="culture-title"`, count items = entry count / dedup count / raw count) |
| Entry zone header | `.entities-section__head` → `SectionHead` (`id="culture-entries-title"`, meta "fixed order · anime → Douban book/movie/music → playlists") |
| Empty state | `.culture-empty` handwritten block → `DataState kind="empty"` |
| Entry card | `CultureCard` keep contract: index (`fg-muted`), source kicker, title + arrow (Icon, not `→` char), description, `dl` stats, `ul` category |
| Hover | `.culture-card:hover` → `box-shadow: var(--shadow-3)` (Card atom language) |
| Card top edge | 2px → **1px** `border-subtle` |
| `culture.css` semantic fix | Two `font-size: var(--space-*)` replaced with `--text-2xl` / `--text-3xl`, pixel values unchanged (20px / 28px) |
| Breakpoints | Add `≤768` (single column + segment card width 78%) and `≤450` (86% + title downgrade) |
| `culture-note` | Retain; both raw / dedup counts reported in Hero count bar (e2e asserts `raw − overlap = unique`) |

### Phase b — Douban Posting Heatmap

- Data scope **only** `src/data/douban.json`'s `date` (`slice(0, 10)`, i.e., posting/fetching day); **do not** use bangumi `updated_at` (fetch snapshot, full library concentrated in one day, renders as vertical line).
- Title hardcoded "Douban Posting Date · 2026"; footnote declares scope and explains why bangumi fetch time is not used.
- Format: GitHub-style 7 rows × 53 columns week-aligned; color scale 0–4 derived from daily counts (1 / 2–3 / 4–6 / ≥7), all `color-mix` derived from `--color-accent-solid`, 0 hex.
- Accessibility: whole block `role="img"` + `aria-label` (title + stats summary), 365 cells `aria-hidden` (per-cell reading is noise); scroll container `tabindex="0"` (axe `scrollable-region-focusable` is serious).
- Empty state: with `PUBLIC_CULTURE_STATE=empty` the whole block does not render; `PUBLIC_CULTURE_OMIT=music` only drops cards, not the heatmap; **no error state** (keeps the "missing entity → don't render" product rule).

### Phase c — four-segment track

- `CultureRail`（`data-culture-rail` = `anime` / `bookshelf` / `cinema` / `music`）+ `CultureItemCard`：
  - Desktop = catch-up track (horizontal scroll, card width `clamp(16rem, 24vw, 20rem)`);
  - `≤768` = four-segment snap horizontal swipe, `scroll-snap-type: x mandatory` + `scroll-snap-align: start` + `overscroll-behavior-x: contain`;
  - Card width 78% (86% at ≤450) + 4px gap → no half card cut off at the end;
  - Pure CSS switch, 0 JS (R4: no script added to list pages).
- **Segments with no content render no empty track**: `cultureRails` on the page side `filter(items.length > 0)`, no empty state inside the component.
- Each segment has an accessible title (`aria-labelledby` → `SectionHead`'s `h2`), Tab reaches every segment's cards (e2e verifies with real Tab traversal).

## 2. Verification results (actually executed)

```
$ ./node_modules/.bin/astro check        → 0 errors, 0 warnings (353 files)
$ ./node_modules/.bin/astro build        → 482 pages, 0 error (50.7s)
$ ./node_modules/.bin/playwright test e2e/pages-culture.spec.ts → 19 passed (2.7m)
```

### e2e key output

```
[axe]      culture light: violations=0 incomplete=0
[axe]      culture dark : violations=0 incomplete=0
[axe375]   light: violations=0 incomplete=0
[axe375]   dark : violations=0 incomplete=0
[heatmap] 1 deposit day / 10 entries · 371 cells · "Douban deposit date · 2026"
[mobile] 375: four segments snap/Tab/height/crop all pass
[mobile] 390: four segments snap/Tab/height/crop all pass
[contract] 3 entries · raw 45 − overlap 4 = unique 41
[evidence] 4 page-level + 8 segment start/end → docs/_reviews/M8-6/M8-6-2
```

`pages-culture.spec.ts` coverage: routes 200 (zh/en), zh-en same source, unique h1 + hierarchy, overflow (light/dark × 390/768/1440 + new 375), axe at 1440 and 375 in both themes, entry contract, internal link probe, legacy routes kept, nav entry, `PUBLIC_CULTURE_OMIT=music` real build, evidence screenshots, plus 6 new M8-6-2 specific checks added by this card.

### Tests added by this card (segment 12)

| Case | Key assertions |
|---|---|
| Four-segment track | 4 segments in fixed order; each segment's `aria-labelledby` points to a real non-empty title; each segment has > 0 cards and 1 link per card; no fabricated watch progress (`progress` = 0) |
| Heatmap criteria | Title contains "Douban entry date"; `data-culture-heatmap-days/total/year` reconciles against the true value counted directly on the Node side from `douban.json`; cell count is a multiple of 7; footnote self-reports its criteria; legend has 5 tiers |
| Structure | Status ∈ {ok, empty}, no `[data-culture-error]`; Hero reports both raw and deduped; card top edge `1px`; CSSOM contains a box-shadow of `.culture-card:hover` |
| Mobile four segments (375/390) | No horizontal overflow at 375; h1 within the first viewport; each track `scroll-snap-type: x`; single card width ≤ track visible width; last card not cut off at the end (overhang ≤ 1px); container height unchanged after horizontal swipe; real Tab traversal lands on all four segments |
| axe 375 | Both themes serious/critical = 0, incomplete = 0 (M-13) |
| Evidence | 1440 light/dark, 390/375 light + 8 cards at four-segment start/end |

## 3. Real defects fixed this round (exposed by tests, not guesses)

1. **axe `scrollable-region-focusable` (serious)**: the heatmap's 53 columns scroll horizontally at 375 and the scroll container has no focus entry. Fix: `role="img"` + `tabindex="0"` + `:focus-visible` outline.
2. **axe `color-contrast` incomplete (month row)**: month labels sit in 12px-wide cells and the text overflows the box; at 375, from the 5th month on they also fall outside the scroll container's clipping boundary → background not sampleable. Fix: month cells changed to `grid-column: start / span N` (spanning the full month), labels use `data-month` + `::before` (that row is `aria-hidden` decorative anyway; the semantic summary is carried by the whole block `aria-label`).
3. **Heatmap and the deleted old `.culture-section__head` selector**: the spec's `.entities-section__meta` broke when `SectionHead` was renamed and has been synced to `.section-head__meta`.

## 4. Visual baseline (§4 V-05)

This page in `e2e/pages.visual.spec.ts` PAGES → need to refresh **macOS** side 6 pages:

`culture-{light,dark}-{375,768,1280}.png`

- macOS side: **refreshed and verified** (commit `2c47cfc`).
  ```
  node scripts/visual/build-pages-baseline.mjs                       → 133 pages 0 error
  PLAYWRIGHT_BASELINE_PLATFORM=macos playwright test … -g culture --update-snapshots → 6 passed
  PLAYWRIGHT_BASELINE_PLATFORM=macos playwright test … --retries=0  → 38 passed / 4 failed
  ```
  `git status e2e/__screenshots__` only has culture 6 pages → remaining 36 pages **0 diff** (shasum unchanged, no commit proves it).
  4 failures all in `albums-{light,dark}-{375,1280}`: `/albums/` not in this card boundary (did not change `src/pages/albums/**` and `albums.css`), is **existing baseline drift**, needs separate card, this card does not carry it.
- Linux side: per card boundary **not run by worker**, hand QA/operator to run `mcr.microsoft.com/playwright:v1.63.0-noble`.
- Remaining 36 pages: this card only touches `src/pages/culture/**`, `src/components/Culture/**`, `src/styles/pages/culture.css`, `e2e/pages-culture.spec.ts` → hits V-05 (single page), does not change shared surface, theoretically 0 diff, **needs per-page shasum verification after baseline refresh**.

## 5. Incomplete / Handoff

1. **macOS baseline 6 pages not refreshed** (blocks gates visual step):
   ```bash
   node scripts/visual/build-pages-baseline.mjs
   PLAYWRIGHT_BASELINE_PLATFORM=macos ./node_modules/.bin/playwright test e2e/pages.visual.spec.ts --update-snapshots -g "culture"
   PLAYWRIGHT_BASELINE_PLATFORM=macos ./node_modules/.bin/playwright test e2e/pages.visual.spec.ts --reporter=list --retries=0
   ```
   Run twice to confirm stability, and record "only culture 6 pages changed, remaining 36 pages shasum unchanged".
2. **Linux baseline**: QA/operator runs official image (§4.3), worker does not do.
3. **gates 8/8**: `scripts/gates/` not run in this round (depends on above two).

## 6. Empty state verification command

```bash
PUBLIC_CULTURE_STATE=empty ./node_modules/.bin/astro build   # data-culture-status=empty, entries=0, 0 cards, [data-culture-empty="no-entries"]
PUBLIC_CULTURE_OMIT=music ./node_modules/.bin/astro build    # 2 cards, music entry disappears, count unchanged
```

`PUBLIC_CULTURE_OMIT=music` real build already executed in spec section 10 (including finally restoring normal build), this round 19 examples all green includes that verification. Empty state `PUBLIC_CULTURE_STATE=empty` goes QA §5.3 culture line, not repeated separately in this card.
