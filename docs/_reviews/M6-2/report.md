# M6-2 · Homepage rewrite (marx_s_blog_2)

- Card: `t_04407aa0` (blog2 board) · 2026-11-08
- Baseline: `main` @ `54fd07b` (M6-1 finalized)
- Input: `selection.md` §4.1; desktop `marx_s_blog_2`, mobile `marx_s_blog_mobile_home`
- Commit: `6654229` homepage rewrite · `ae34489` evidence screenshot fixed typewriter · `c4fcc6e` evidence image updated · report corrected
- Note: worker timed out at 150 iteration budget (changes committed to workspace); operator reviewed and finalized. All figures in this report were **re-run** by the finalizer and do not reference worker self-reports.

## 1. Changes

| File | Content |
|---|---|
| `src/styles/pages/home.css` | Homepage 6-block visual language: Hero (terracotta short bar + serif heading + monospace stats) / Author card / 8-4 grid / Block header (vertical bar + sans-serif heading + monospace link) / FEATURED solid pill / Article card / 4-grid photos / Essay note / Popular 01–05 leaderboard / Sidebar card; ≤1023 collapses to single column and hides popular/friends links. |
| `src/components/Index/Talk.astro` | First essay is SSR'd during build (no longer an empty card when JS/scripts are unavailable); ticker still handles rotation. **0 new client-side JS**. |
| `e2e/pages-home.spec.ts` | Evidence screenshots updated to include "stop typewriter and rewrite first sentence" to prevent screenshots from capturing half-sentences (runs only during `HOME_SHOTS=1`). |
| `e2e/__screenshots__/pages/home-*.png` | 6 macOS homepage baselines (1280/768/375 × light/dark). |
| `e2e/__screenshots__/pages-linux/home-*.png` | 6 Linux homepage baselines (generated within `mcr.microsoft.com/playwright:v1.63.0-noble`). |
| `docs/_reviews/M6-2/screens/` | 6 evidence images total (1440 / 1024 / 390 × light/dark). |

No changes to `src/pages/**`, routing, data schema, `packages/tokens/tokens.json` palette, fonts, or JS modules.

> Rollback note: During finalization, two tokens in the old `.home-page .section-link` were changed to semantic colors; review found `.home-page` had **0 hits** in build artifacts (`grep -c home-page dist/index.html` = 0, appearing only in `/design/components/friendcard/` code examples), making it a dead selector. Reverted via `git checkout`; excluded from diff.

## 2. Typography specs (measured: 1440 content width 1092).

- Desktop: Within 1140 shell, 8/4 grid = main column **707** / sidebar **353**, gap 32; block header vertical bar 3px, content box 167→1259.
- 1024: main column **619** / sidebar **310**; ≤1023 collapses to single column (measured 390 has no second column).
- Block heights (light 1440): hero 636 · posts 1161 (featured 251) · photos 263 · talk 125 ｜ popular 589 · culture 497 · friends 363 — all 6 blocks are non-empty.
- Mobile (390): `popular` / `friends` computed style `display:none` (0×0, no placeholder, no grid participation); other four blocks remain standard; footer retains two entry points.
- FEATURED uses `accent-solid` + `on-accent` solid pill (see `packages/tokens` contrast table for light/dark values) instead of `color-mix` light background: light terracotta on dark mode with accent-400 is only 3.5:1, which axe flags as serious.
- Photo EXIF white bar updated to `object-fit: cover` + `object-position: center top`, preserving crop semantics; 768 breakpoint `<img>` no longer overflows.

## 3. Verification (re-run by finalizer on macOS 15.7.7 / node 24.13 / fixed fixtures).

```text
pnpm run gates:all          exit 0
  atoms 12 / ui 23 / page-organisms 11 / layout 1（total 47，dup 0）
  Doc contrast line 49 · component inventory PASS · overlay unclassified=0 (tracked 1272)
  icons 8/8 PASS (sprite 70 <g>, hash match)
pnpm run gates:surfaces     PASS  new_hits=0 · baseline 41/84
pnpm run type-check         exit 0
pnpm run build:ci 749 pages
python3 scripts/gates/perf-budget.py dist
  over=0 · a7_missing=[]
  p95  HTML 149.2/60.3/55.1 · JS 38.6/24.5/24.5 · CSS 35.7/29.0/30.5 KB
pnpm exec playwright test e2e/pages-home.spec.ts     15 passed / 6 skipped
pnpm exec playwright test e2e/pages.visual.spec.ts 36 passed (macOS, consecutive x2)
docker (playwright:v1.63.0-noble) same 36 passed (Linux)
```

- **JS delta 0**: JS p95 for three page types matches `38.6 / 24.5 / 24.5 KB` and M6-1 / M5-13 reports item-by-item; homepage `<script src>` still only contains `page` + `Search` + 2 BaseLayout modules (gzip 16,945 / 1,703 / 1,074 / 3,161 B). No new scripts or inline scripts added.
- **Tab order**: `visited=53/53 unreachable=[]` under real content build; page content focus ring color deviation is 0 (Chrome's Header/Footer is outside this card's scope).
- **CLS**: `[cls] home @1440 = 0.0000` (2s after load, PerformanceObserver).
- **LCP (real image, PerformanceObserver candidates)**: 1440 = featured cover 33,960px² @388ms; 1024 = featured cover 32,639px² @316ms; 390 = featured cover (343×168 ≈ 57.6k px²) @196ms; `h1.hero-title` arrives at 368 / 236 / 172ms, respectively. LCP at all three widths is the first above-the-fold image; no font size changes or image compression were made to force 'LCP = title'.
- **Horizontal overflow 0**: 1440 `scrollWidth 1425 / clientWidth 1440`, 1024 `1009 / 1024`, 390 `375 / 390` (difference = scrollbar), `overflow` violating-element array is empty.
- **Linux baseline is not macOS masquerading as Linux**: in-container `bin/pages-linux` and the 6 home baseline images `diff -rq` in the repo are **exactly identical** (0 pixel diff, matches the CI threshold `maxDiffPixels 0`).

### Known false red (not reproducible as a product defect)

`e2e/pages-home.spec.ts`'s "Tab order + focus ring" intermittently fails under **fixed fixture build** (`pnpm run visual:build:pages`, 6 frozen posts): the 5th focusable element is the header theme button, but Tab lands on a `<a>` without `data-kbd` — pagefind trigger upgraded after snapshot, node replaced. Same code with `pnpm run build:ci` (749 real pages) passes twice `15 passed`, `visited=53/53`. Fixture build is for pixel baseline; functional e2e should run real build, noted in report, test thresholds unchanged.

## 4. Deviations from `selection.md` §4.1

1. **Mobile "not rendered" Popular / Friends is actually `display:none`**: static site build cannot detect viewport, single HTML can only hide via media queries; both blocks fetch data at build time (`Popular`/`Friends` via content collection, 0 client requests), so premise of "saving 2 requests" never held, visual result matches design.
2. **Mobile bottom tab bar not implemented**: present in design but is a new component, exceeds "reskin + reuse Index/*" scope; mobile retains M6-1 header menu + footer entry.
3. **Hero has extra typewriter slogan line**: not in design, but `TypewriterText` is live component and LCP copy arrives with HTML (D-0087); removing would lose content, kept without JS.
4. **Notes block position**: design places "status bar" below author card (inside hero); this PR places it in main column block 3 per existing 6-block structure (`Talk` before `Photos`); Hero AI disclosure bar still handled by `Notice.astro`, no new component.
5. **Photo EXIF implementation**: retains M2-2b crop target, but uses native `object-fit` instead of 133% translate hack, fixes 768 breakpoint `<img>` overflow.
6. **First note SSR**: `Talk` originally initial `<ul>` empty, blank card until JS loads; now renders first at build time (accessibility fallback, no new JS).
7. **Test additions**: evidence screenshot case adds "stop typewriter" two lines logic (only `HOME_SHOTS=1`), not in CI assertions.

## 5. Screenshots

`docs/_reviews/M6-2/screens/`: `home-{light,dark}-{1440,1024,390}.png` (6 images, real content build, `reducedMotion: reduce`, typewriter stops at 1st sentence).

## 6. Remaining

- Mobile bottom tab bar, mobile featured category pills, gallery/lightbox, comment drawer: per plan belong to M6-3 follow-up page cards.
- Page still contains old `variables.css` token names alongside new semantic tokens; this card only reskins homepage, no site-wide cleanup.
