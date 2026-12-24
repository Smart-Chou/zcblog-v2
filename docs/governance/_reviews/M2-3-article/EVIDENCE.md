# M2-3 · P-02 Post Detail — Acceptance Evidence

Card: `t_1f5246c1` · Owner `blog-fe` · 2026-11-04 · Plan `19-m2-plan.md` §3 M2-3

## 1. Gate (all exit 0)

| Command | Results |
|---|---|
| `node scripts/gates/check-tokens.mjs` | **10/10 PASS** |
| `node scripts/gates/verify-atoms.mjs` | **18/18 PASS** |
| `node scripts/gates/verify-surface-tokens.mjs` | **PASS** `pages_hits=7(legacy frozen, new=0)` `new_hits=0` `baseline=84/84` |
| `node scripts/gates/verify-component-inventory.mjs` | **PASS** `atoms=12 ui=23 page-organisms=11 layout=1 dup=0 total=47` |
| `npx astro check` | **0 errors / 0 warnings / 6 hints** (241 files) |
| `npx astro build` | **420 page(s) built**，exit 0 |
| `python3 scripts/gates/perf-budget.py dist` | Scanned 420 pages · **0 pages over budget** |
| `npx playwright test e2e/design-atoms.visual.spec.ts` | **72 passed** |

`src/components/Article/**` measured color literals **0** (`grep -c` no hits, baseline also lacks these files), this card adds no new hard-coded design values.

## 2. Performance (P6 criteria in parallel)

`perf-budget.py` output lines:

```
Type Pages HTML p95 JS p95 JS max Gate Target Gap
article    85     176.8    34.5     35.0     40    100   -65.5
list      286      64.7    25.3     26.0     28    100   -74.7
page       49      81.2    27.5     27.5     30    100   -72.5
```

**Article page JS p95 = 34.5 KB, criterion ≤ 40 KB, margin 5.5 KB** (flat vs M1 baseline 34.5 KB, 0 growth this card).
HTML p95 176.8 KB < gate 215 KB.

## 3. e2e（`e2e/pages-article.spec.ts` + `e2e/article.spec.ts`）

- With evidence screenshots: `ARTICLE_SHOTS=1` → **33 passed, 1 skipped** (skipped = EN route, see §6)
- Without screenshots (regular CI scope): **29 passed, 5 skipped** (4 screenshot cases + EN route)
- Require ≥12 passed ✅; `e2e/article.spec.ts` **original 5 cases unchanged**, only appended 4 assertions at file end.

Key measured values (verbatim from run logs):

```
[h1] 1 h1, 32 outline headings, 0 skipped levels (plus 4 aria-hidden aside headings)
[cls] article @1440 = 0.0031 (criterion ≤0.05)
[motion] Probe 8, running animations 0, displacement 0 (criterion 0 / <0.5px)
[kbd] visited=101/101 unreachable=[] (Tab order = DOM order)
[kbd] In-page focus ring samples=8 color deviation=0
[toc] Build artifact: 29 TOC anchors, 6 collapsible top-level items, 0 missing id (D-0082)
[toc] No-JS: 29 TOC links, click #getting-started hits heading (works without JS)
[toc] Click #preface → heading top=117.0px (header 72.0px)
[progress] scaleX: top=0 mid=0.538103 (D-0089 throttle strategy not triggered)
[share] Closed-state requests 39, QR-related 0
```

Horizontal overflow: `light/dark × 390/768/1440` all six combos pass (`scrollWidth <= clientWidth + 1`).

## 4. axe（wcag2a/aa + wcag21a/aa + wcag22aa）

```
[axe] light@1440 article body.post: serious/critical=0 moderate=0 minor=0 incomplete=0
[axe] light@1440 TOC.toc: serious/critical=0 moderate=0 minor=0 incomplete=0
[axe] dark@1440 Post body.post: serious/critical=0 moderate=0 minor=0 incomplete=0
[axe] dark@1440 TOC.toc: serious/critical=0 moderate=0 minor=0 incomplete=0
[axe] light@1440 Full page document: serious/critical=0 moderate=0 minor=0 incomplete=2
[axe] dark@1440 Full page document: serious/critical=1 moderate=0 minor=0 incomplete=2
```

All 3 full-page document items fall in **shared chrome** (header/footer), same origin as M2-2 home: `color-contrast ×1` (dark), `aria-prohibited-attr ×1`, `incomplete ×2`; outside file boundary, defer to M2-12 for unified handling.

TOC text contrast measured (elements have opaque backgrounds, thus calculable): level-2 items light **4.87:1** / dark **6.32:1**, active items 6.04:1 / 4.72:1, all ≥ 4.5:1 (AA).

## 5. Screenshots (`docs/_reviews/M2-3-article/`, 22 images)

| Group | File |
|---|---|
| Full article page | `article-{light,dark}-{390,1440}.png` |
| Share | `share-{light,dark}-{390,1440}.png` |
| Copyright | `license-{light,dark}-{390,1440}.png` |
| Related | `related-{light,dark}-{390,1440}.png` |
| Directory | `toc-{light,dark}-1440.png` |
| Header | `masthead-{light,dark}-{390,1440}.png` |

## 6. Issues fixed this round (closure after run 24 timeout)

1. **Real issue**: TOC is a scroll container, edge entries clipped → axe cannot determine background color → `color-contrast incomplete ×5`. Fix: `.toc-link` add explicit opaque background (visual unchanged, axe can read background from element itself).
2. **Real issue**: Copyright link focus ring used global legacy `--color-accent` (`rgb(194,65,59)`), not `--color-ring-focus`. Fix: `.post` inner `a/button/summary/[tabindex]:focus-visible` scoped to `--color-ring-focus`.
3. Test side: `location.hash` percent-encodes Chinese anchors → normalize before compare `decodeURIComponent`.
4. Test side: focusable element enumeration missed native `<summary>` (`<details>` toggle), causing Tab index misalignment.
5. Test side: TOC jump criterion changed from "absolute 160px" to "below fixed header and ≤ header +160px" — tocbot's `scrollSmoothOffset` is -100px, original threshold mismatched actual behavior.

## 7. Known deviations / boundary notes

- **EN route has no content to verify**: content repo 89 articles all Chinese (no `lang: en`), `/en/article/*` route set empty. EN cases skipped as "no content" with reason noted; Chinese pages and EN routes share same layout file (`MarkdownLayout` + `en/article` routes differ by only 2 lines). Adding English articles will auto-convert case to real assertion.
- **Heading level skip check** excludes `aria-hidden="true"`'s `:::tip` `<h5>`: they are markdown extension artifacts, not in the document outline, not part of this page layout (outside the file boundary).
- **No-JS TOC** verified with Chromium `javaScriptEnabled: false`: 29 anchors + headings in the build artifact, clicks hit the target heading.
- **chrome focus ring** is still the old `--color-accent` (`rgb(194,65,59)`, all 6 samples in shared Header/Footer); 0 deviation within `.post` / `.toc`. Route to M2-12.
- `docs/component-inventory.json` usage snapshot shows drift warnings (`tag 3/13→4/14`, `card 6/15→7/16`); gate: exit 0; file is outside this card's boundary, left for M2-10 docs site, one-time `--update`.
