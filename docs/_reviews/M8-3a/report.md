# M8-3a · album index grid 3 columns / mobile 1 column (acceptance report)

Card: `t_4ff99c95` (blog-fe) · upstream M8-0 `t_8b1853ff` (`28-m8-card-split.md` §5.3)
Scope: **only index page** (`/albums/`). Detail page grid, `AlbumGrid`, fancybox untouched (M8-3b / M8-3c to take over).

## 1. What changed (3 source files)

| File | Changes |
|---|---|
| `src/styles/pages/albums.css` | Album wall column contract changed to `<768 → 1 / 768 → 2 / ≥1280 → 3` (original 640 → 2, 1024 → 3); `grid-auto-rows: 1fr` + `align-items: stretch` lock card equal height; gap tiers 16 / 20 / 24 (24 = DESIGN baseline "3-column gallery 24px gap") |
| `src/components/Gallery/AlbumCard.astro` | Card `block-size: 100%` + caption area `flex: 1` (meta pushed to card bottom); cover `aspect-ratio: 4/3` add comment lock; title `line-clamp: 2`, description `line-clamp: 2`; meta `nowrap` lock single line, date no wrap, location ellipsis (added `.album-card__place-text` wrapper because `text-overflow` must land on its own block); count badge `nowrap` + `max-inline-size` |
| `src/components/Gallery/GalleryFilter.astro` | Filter bar `min-inline-size: 0` / `max-inline-size: 100%`; buttons `flex: 0 1 auto` + `max-inline-size: 100%` + `overflow-wrap: anywhere` (one super-long place name no longer becomes a horizontal overflow) |

0 lines JS layout calc; `AlbumGrid` / fancybox / detail page untouched. 3 files total +66 / -9 lines.

## 2. Breakpoint measured (actually measured this time, not copied from CSS)

`/albums/` 13 albums, content box 1092px:

| Viewport | Column count (before/after) | Tracks | gap | Card height | Cover aspect ratio | scrollWidth/clientWidth |
|---|---|---|---|---|---|---|
| 375 | 1 → 1 | 340px | 16 (was 20) | 315 | 1.33 | 360 / 375 |
| 768 | 2 → 2 | 354.5 ×2 | 20 | 326 | 1.33 | 753 / 768 |
| **1023** | **3 → 2** | 470 ×2 | 20 | 413 | 1.33 | — |
| **1100** | **3 → 2** | 508.5 ×2 | 20 | 441 | 1.33 | — |
| **1279** | **3 → 2** | 536 ×2 | 20 | 462 | 1.33 | — |
| 1280 | 3 → 3 | 348 ×3 | 24 | 321 | 1.33 | 1265 / 1280 |

**Only behavior change**: the 1024–1279 range goes from 3 columns (348px each) back to 2 columns. Previously, the 3-column layout started at 1024; on 1024px-wide screens the cover was only 240×180, and the card degraded into a postage stamp; from 1280, 3 columns (348px each) give the readable image size this card needs.

## 3. Card geometry lock

- **Cover 4:3**: measured at three viewport sizes `w/h = 1.33` (asserted 1.28 < x < 1.38).
- **Equal height**: after `grid-auto-rows: 1fr`, 13 cards on the same wall differ by ≤ 1px in height (315/326/321 each congruent).
- **Long-text stress test** (live DOM edit in spec, data unchanged): album name set to 40 Chinese characters, place name set to 30-character address, description tripled →
  Title box height 45px = exactly 2 lines, meta height 22px = exactly 1 line, `scrollWidth == clientWidth` (no horizontal overflow);
  Card height 315 → 338 (grew by only 1 line) and all 13 are **still equal**. Truncation is actually working, not the data just happening to be short.

## 4. Filtering does not revert

On each location button click, visible card count = `data-tags` match count across all cards (expected value computed live from DOM, not hard-coded):

| Location | Hits / 13 | 375 | 768 | 1280 |
|---|---|---|---|---|
| Shenzhen | 9 | ✓ | ✓ | ✓ |
| Guangzhou / Huizhou / Wuhan / Qingyuan | 1 each | ✓ | ✓ | ✓ |

Column count unchanged after filtering (column count determined only by CSS breakpoints), 0 out-of-bounds elements; click 'All' (sole reset entry on this page, no new controls) returns all 13 cards, `aria-pressed` correct.

## 5. Empty state

Real empty-data build `PUBLIC_ALBUMS_STATE=empty astro build --outDir dist-m8-3a-empty` → `data-albums-status=empty`:
`[data-albums-empty]` visible, 0 cards, no `.albums-wall`, no filter bar, `h1` retained, 0 out-of-bounds.
Regular build also has guard cases: empty state does not appear, `status=ok`, first card visible.

## 6. Verification commands and results

```bash
# 1) targeted build (regular)
env -u PUBLIC_ALBUMS_STATE ./node_modules/.bin/astro build --outDir dist-m8-3a   # 479 pages · 1m35s · ok
# 2) This card spec (8 passed / 1 skipped, including 6 evidence screenshots)
ALBUMS_BUILD=full ./node_modules/.bin/playwright test \
  --config=playwright.m8-3a.config.ts e2e/pages-albums-grid.spec.ts
# 3) Empty-state build + empty-state cases (1 passed / 1 skipped)
PUBLIC_ALBUMS_STATE=empty ./node_modules/.bin/astro build --outDir dist-m8-3a-empty    # 479 pages · 54s · empty
M83A_DIR=dist-m8-3a-empty M83A_PORT=47324 ALBUMS_BUILD=empty ./node_modules/.bin/playwright test \
  --config=playwright.m8-3a.config.ts e2e/pages-albums-grid.spec.ts -g "empty state"
```

Added `e2e/pages-albums-grid.spec.ts` (375/768/1280 × light/dark column counts + aspect ratio + equal height + 0 overflow + filter count + truncation stress test + empty state + screenshots);
`playwright.m8-3a.config.ts` is a temporary runner (static artifacts + `python3 -m http.server`, port 47323/47324), same approach as M7-4b/5a/5b, **not committed** (following repo status quo: `playwright.m7-*.config.ts` all untracked files).

Evidence screenshots: `docs/_reviews/M8-3a/screens/albums-{light,dark}-{375,768,1280}.png` + `albums-empty-light-1280.png` (7 images).

## 7. Handoff to operator (intentionally not done in this card)

1. **`/albums/` 6 visual baselines must be regenerated** (`pages.visual` albums × 3 viewports 375/768/1280 × 2 themes; 6 per platform, 12 files across two platforms). Reason: 1280 breakpoint cards narrow by 2px → gap 20→24, 375 breakpoint gap 20→16, pixels will change. **This card did not run full Linux baselines** (D-0149 split: worker only does targeted).
2. `e2e/pages-albums.spec.ts` (M2-8c full: lightbox / axe / image-host URL shape / 390·768·1440 column counts) not run in this card; the mapping '390 → 1, 768 → 2, 1440 → 3' still holds under new breakpoints, but **the entire spec includes one real build, left for batch run**.
3. `gates:all`, `type-check`, perf budget not run (batch closure).
4. Actions beyond unmerged/unpushed: this commit in `main` (same as M8-1a/b/c), not pushed.
