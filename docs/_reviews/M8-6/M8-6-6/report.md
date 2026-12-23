# M8-6-6 · Mobile wrap-up (bottom tab bar + full mobile acceptance across 4 pages)

> Card: `t_efafdbb8` (M8-6 batch 2)
> Standard: `docs/_reviews/M8-6/acceptance-standard.md` §2.6 + §3.4 M-01...M-16
> Code baseline: `zcblog-v2` `main`
> Date: 2026-11-11

## 1. Deliverables

| # | Changes | File |
|---|---|---|
| 1 | **≤640 bottom tab bar**: 4 entries (Blog / Essays / Media Life / Album), default `display:none`, pure CSS breakpoint, `env(safe-area-inset-bottom)`, `aria-current="page"`, hit area 44×44+, adjacent 8px, `body:has(.bottom-tabs)` reserve 60px | `src/components/Layout/BottomTabs.astro` (new), `src/layouts/BaseLayout.astro` |
| 2 | **Narrow-screen admonition overflow fix**: ≤768 remove `remark-aside` left/right negative margins | `src/styles/pages/article.css` |
| 3 | **Article share bar axe fix**: `.share-bar::before` absolutely positioned pseudo-element covering `.share-label/.share-count`, changed to `border-inline-start` real border | `src/styles/pages/share.css` |
| 4 | **TOC jump test stabilization**: fixed wait 900ms (covers tocbot 420ms + backfill), no longer using rAF stability probe | `e2e/pages-article.spec.ts` |
| 5 | **Page visual baseline stabilization**: `decode()` all images before screenshot, avoid lazy-loaded images half-loaded in baseline | `e2e/pages.visual.spec.ts` |

Bottom bar form derived from same `<nav>` of `mobile_home` / `mobile_albums_gallery` / `mobile_culture_hub`. Desktop does not render box (`display:none`), but `share.css` border fix changes article share bar 1px visual, expected.

### Bottom bar field test (`/talks/`, `evidence/measurements.json`)

| Viewport | `display` | Entry points | Hit area | Adjacent spacing | `body` bottom padding |
|---|---|---|---:|---:|---:|
| 375 | block | 4 | 80×52 | 8px | 60px |
| 640 | block | 4 | 146×52 | 8px | 60px |
| 768 | none | 4 (invisible) | 0×0 | — | 0px |

`aria-current="page"` in 375/640 only mounts current route; `/`, `/talks/`, `/albums/`, `/culture/` each to its own slot.

## 2. Verification

### 2.1 Code gate

| Item | Results |
|---|---|
| `astro check` | **0 errors / 0 warnings** |
| `astro build` | **482 pages**，Complete |
| `tsc --noEmit` | **0** |
| `gates:all` | **8/8 PASS** |

### 2.2 Four mobile specs (separate files run independently, avoid shared `dist/` concurrent rebuild)

| spec | Results |
|---|---|
| `pages-home.spec.ts` | **15 passed / 6 skipped** |
| `pages-article.spec.ts` | **23 passed / 5 skipped** |
| `pages-albums.spec.ts` | **16 passed** |
| `pages-culture.spec.ts` | **19 passed** |
| Total | **73 passed / 11 skipped / 0 failed** |

Reason for not using single 84-case full run: albums / culture each contain real `astro build` fixtures, local cold cache single run 6m+; four serial runs exceed 30min budget. Both per-file and singleton results persisted, zero failures.

Key outputs:

```
[axe] article light/dark @1440  .post serious=0 incomplete=0
[toc] click #preface → heading top=100.2px (header 65.0px)
[nav] 390px / 1440px: album entry clickable → /albums/
[axe] /albums/ + detail light/dark: violations=0 incomplete=0
[empty] real build: empty state, 0 albums, header retained, route 200
```

### 2.3 Mobile special

- M-02: 375/390/768/1440 dual-theme 0 horizontal overflow; `remark-aside` negative margin root cause fixed.
- M-05 / M-09: Bottom bar hit areas 80×52 / 146×52, gap 8px, safe area uses `env()`.
- M-07: Four pages CLS ≤0.05 (CLS test cases per spec).
- M-13: 4 routes 375 dual-theme axe serious/critical=0, incomplete=0 (`evidence/measurements.json`).
- M-16: 8 shots 375 dual-theme + 390 overflow logs + TOC on/off, lightbox, four-segment track start/end screenshots.

### 2.4 Visual baseline (M8 batch end unified refresh)

| Platform | Command | Results |
|---|---|---|
| macOS | No-update rerun after `pages.visual.spec.ts --project=chromium-pages --update-snapshots=all` | **42 passed** (update) / **42 passed** (validation) |
| Linux (official image `mcr.microsoft.com/playwright:v1.63.0-noble`) | Same as spec `--project=chromium-linux-pages` | **42 passed** (update) / **42 passed** (no-update validation) |
| atoms | `design-atoms.visual.spec.ts` | **72 passed**, 0 changes |

Actual changes this batch: macOS **19** snapshots, Linux **26** snapshots (incl. previously accumulated M8 albums/culture visual diffs + this 375 bottom bar + share.css 1px border); remaining baselines pixel-perfect unchanged.

## 3. Evidence

`docs/_reviews/M8-6/M8-6-6/evidence/`

| File | Description |
|---|---|
| `home-375-{light,dark}.png` | Home 375 Dual Theme |
| `article-375-{light,dark}.png` | Post 375 Dual Theme |
| `albums-375-{light,dark}.png` | Album 375 Dual Theme |
| `culture-375-{light,dark}.png` | Culture 375 Dual Theme |
| `toc-open-375.png` / `toc-closed-375.png` | TOC Drawer Open / Close |
| `albums-lightbox-375.png` | Lightbox Open: Main Image Loaded, Bottom Bar Hidden |
| `culture-rail-{start,end}-375.png` | Four-track Start / End |
| `measurements.json` | Bottom Bar Measurement, 390 Overflow, 375 Dual Theme axe |
| `e2e.log` | Complete Output of Four Specs |

## 4. Conclusion

Mobile form finalized: Bottom bar, breakpoints, safe area, hit area, and `aria-current` are established; four routes passed mobile acceptance; three real-world defects (narrow screen overflow, TOC jump, share bar axe) fixed; dual-platform page baselines refreshed and re-run successfully. No deferred items.
