# M6-6a · Core pages macOS visual baseline (home / article / archives / 404)

- Card: `t_c6001ca0` (blog2 board), parent card `t_b6795919` (M6-5b, for serial ordering)
- Authorization: PO 2026-11-09 minimal vertical slice (D-0149) — only touch 1 test file + macOS baseline image
- Changed source files (2, exactly card limit):
  - `e2e/pages.visual.spec.ts`: `PAGES` add one `{ name: "404", path: "/404/" }` (original file missing this entry), sync header comment page count note
  - `e2e/__screenshots__/pages/`: added 6 `404-*.png`
- Untouched: any `src/**`, `scripts/**`, `package.json`, `base.css` / `components.css` / tokens, `playwright.config.ts`, `.github/workflows/ci.yml`, `e2e/__screenshots__/pages-linux/`

## 1. Page list and screenshot count

The matrix for `pages.visual` is 3 viewports (375 / 768 / 1280) × 2 themes (light / dark). The 4 pages in scope for this card:

| Page | Path | Existing before this card | Added in this card | Total for this card |
| --- | --- | --- | --- | --- |
| home | `/` | 6 | 0 | 6 |
| article | `/article/beszel-server-monitoring-guide/` | 6 | 0 | 6 |
| archives | `/archives/` | 6 | 0 | 6 |
| **404** | **`/404/`** | 0 | **6** | **6** |
| Total | | **18** | **6** | **24** |

24 = 4 pages × 2 themes × 3 viewports, matching the card; 18 are existing baselines, and this card only **adds** 6 for 404.
`e2e/__screenshots__/pages/` directory: 36 → 42 images (18 for the other 3 pages `albums / culture / projects` untouched).

404 baseline sizes (`sips -g pixelWidth -g pixelHeight`):

```
404-light-375.png   375 × 1896    404-dark-375.png   375 × 1896
404-light-768.png   768 × 1858    404-dark-768.png   768 × 1858
404-light-1280.png 1280 × 1673    404-dark-1280.png 1280 × 1673
```

## 2. Results of the three commands

> Environment note: this worker shell's PATH has no bare `pnpm` (corepack is the only entry point, with `packageManager: pnpm@12.10.1` in `package.json`). All three commands were executed equivalently as `corepack pnpm …`, with the same semantics as the card commands.

### 2.1 Build fixed-content preview (`pnpm run visual:build:pages`)

```
▶ Visual baseline build: N fixed posts -> dist/
[build] 128 page(s) built in 11.18s
[build] Complete!
real 14.7s
```

Artifact contains `dist/404.html` (Astro statically outputs `src/pages/404.astro` as `404.html`, not `404/index.html`).

### 2.2 `/404/` actually opens the route, not the file path (200 assertion)

`astro preview` (same command as `webServer` in this card) tested on a free port:

```
GET /404/ -> 200 <- spec uses this one
GET /404 -> 404 <- no match without trailing slash (trailingSlash: "always")
GET /404.html -> 200 <- direct file fetch, spec does not use it
GET /nope/      -> 404
```

The `expect(response?.status(), "GET /404/").toBe(200)` in `openPage()` re-validates this on every run, not as a one-time probe.

### 2.3 First pass: generation with `--update-snapshots=all`

```
corepack pnpm exec playwright test e2e/pages.visual.spec.ts \
  -g 'home|article|archives|404' --update-snapshots=all --reporter=line
→ 24 passed (59.0s)
```

Only 6 entries printed `A snapshot doesn't exist … writing actual.` (`404-*` six images), meaning the existing 18 were not "overwritten with new content" — they were rewritten byte-for-byte and ended up identical to the original files.

### 2.4 Second pass: recheck without update

```
corepack pnpm exec playwright test e2e/pages.visual.spec.ts \
  -g 'home|article|archives|404' --reporter=line
→ 24 passed (49.9s)
```

Both the first and second passes passed 24/24.

## 3. Baseline diff attribution (investigate before refreshing; no forced refresh)

Card requirement: if any page other than 404 shows a baseline change, block and report first — do not force-refresh. Execution order follows this requirement:

1. **First**, run `-g 'home|article|archives'` once without update (only the existing 3 pages / 18 images):
   `18 passed (38.2s)` — current `dist` is pixel-for-pixel identical to the existing macOS baseline.
2. **Then** run the 4 pages / 24 images with `--update-snapshots=all`.
3. After the run, `git status` shows only 6 `??` (untracked) PNGs; the 18 existing PNGs have no `M` records → the existing ones were not rewritten.

That is: on the macOS side there was **no unexpected drift** this time; all baseline changes on this card equal "the 6 new 404 images".

## 4. Visual spot check

Performed visual inspection of `404-light-1280.png` and `404-dark-375.png`:

- 1280 light: header (avatar / site name / search / menu / language / theme), `HTTP 404 · 信号丢失` badge, oversized `404` digits, the "Page Not Found" heading, two CTAs, terminal diagnostics block, `迷途寻路 · 最近航标` three-card row, broken-link report block, and footer all present — no blank areas, no clipping.
- 375 dark: background is deep charcoal black (dark theme is indeed active), the desktop 3-column nav stacks into a single column on mobile, CTAs are full-width and stacked; the terminal block is light by design (a "terminal window" skeuomorph), not a missed dark repaint.
- Structural invariants also have assertion fallbacks: every image passes `--color-bg-canvas` parsing, dark background is non-transparent, `h1` visible, `scrollWidth - clientWidth ≤ 1px`.

## 5. Deferred items (for operator / follow-up cards; untouched here per card boundary)

1. **Linux baseline is missing the 6 404 images**: `e2e/__screenshots__/pages-linux/` still has 36. The card explicitly forbids "modifying the Linux baseline or running the Linux container", so the Linux-side 404 baseline must be added in `mcr.microsoft.com/playwright:v1.63.0-noble` (run by M6-6c or the operator).
2. **The CI visual job will go red on the hard count assertion** (this must be fixed before push, otherwise main's gate fails outright):
   - `.github/workflows/ci.yml`: the two steps at lines 178 / 190 use `grep -qE "^ +36 passed"` to hard-pin the count, the job name at line 125 reads `pages 36`, and the comment at line 177 says "6 pages × 3 viewports × 2 themes = 36".
   - After `PAGES` grows from 6 to 7 entries this time, the full suite becomes **42** entries, and both assertions will fail. Change 36 to 42 (3 text spots + 2 greps) and add the Linux baseline in the same batch.
   - That file is not among the 2 source files authorized by this card, so report only, no change.
3. `albums / culture / projects`'s macOS baseline still uses the old version from M5-11 (not regenerated this round, no changes either), left for M6-6c per the card.
4. This card is **not pushed**: the commit is local, verified before push to contain only this card's files, waiting for operator review before the operator pushes.

## 6. Reproduce

```bash
corepack pnpm run visual:build:pages
corepack pnpm exec playwright test e2e/pages.visual.spec.ts -g '404' --update-snapshots=all --reporter=line
corepack pnpm exec playwright test e2e/pages.visual.spec.ts -g 'home|article|archives|404' --reporter=line
```
