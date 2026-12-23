# H-11 · Page-level visual baseline changed to CI-only gate

**Date**: 2026-11-20
**Conclusion**: Adopt Option A. `maxDiffPixelRatio` **was not relaxed (still 0.001)**; what changed is "who runs it."

---

## 1. Why A instead of B

Of the three original options, B (relaxing the threshold) seemed easiest: adjusting the `pages` macOS threshold
from 0.001 to 0.002–0.003 would make local builds pass. **Testing proved this path is wrong.**

Reproduction command:

```bash
node scripts/visual/build-pages-baseline.mjs
playwright test e2e/pages.visual.spec.ts --project=chromium-pages --retries=0
# → 18 failed / 24 passed (2.3m), all home / archives / 404 × 3 viewports × 2 themes
```

### Actual diff ratio (key data)

Actual difference ratio output by Playwright on failure:

| Ratio | Occurrence count |
|---|---|
| 0.01 | 3 |
| 0.02 | 1 |
| 0.03 | 2 |
| 0.04 | 3 |
| 0.05 | 4 |
| 0.06 | 5 |
| 0.13 | 1 |
| 0.15 | 1 |
| 0.17 | 1 |

**Range 1% – 17%, threshold is 0.1%.** Differs by 10–170x.
Relaxing to 0.003 only saves 3 of them; to get all green you'd need to relax to 0.17 — that's no longer a gate,
it's "allow any change".

## 2. Root cause isn't font AA, it's font substitution

Logged as "macOS vs CI Linux container font rasterization difference". **This description is inaccurate.**

**Evidence 1: Page heights differ.**

```
home-dark-375-expected.png (375, 3270) <- CI Linux container generated
home-dark-375-actual.png (375, 3296) ← macOS local
```

Diff **26 px**. Subpixel AA differences don't change full page height; line box height increase does.

**Evidence 2: Diff image shows elements with "upper and lower outlines".**
Using `vision_analyze` to view `home-dark-375-diff.png`: site header, article cards,
every section title, footer all show staggered double highlights — typical of overall content flow shift,
not edge noise.

**Evidence 3: The fonts used on both sides are completely different.**
Look at CI-generated `expected.png` (`vision_analyze`): Chinese is **Songti** (Noto Serif CJK),
Latin is **DejaVu Serif** — all serif.
But site font stack `--font-body` specifies `PingFang SC` / `Microsoft YaHei` style **sans-serif** Chinese fonts.

**CI container `mcr.microsoft.com/playwright:v1.65.0-noble` has none of these fonts installed**, 
so all fallback to system serif. macOS locally has PingFang, both sides render different fonts,
line height and glyph width both differ → full page height diff 26px → every element shifts → 1%–17% diff.

**So these 18 reds are unrelated to code, and tweaking thresholds can't "fix" them — only widening to meaninglessness.**

## 3. Implementation details

### 3.1 Clarify it's a CI-only gate

`e2e/pages.visual.spec.ts` cannot "skip local run" — Playwright's project config
decides who runs it. So implementation is **writing this rule in two places**:

1. `playwright.config.ts`'s `pages` / `pages-states` project comments (editing comments,
   Not the threshold — threshold unchanged
2. `README` / Local dev notes: page-level visuals only run in CI

### 3.2 criteria not relaxed

```diff
  expect: {
      toHaveScreenshot: { maxDiffPixelRatio: 0.001, animations: "disabled" as const },
  },
```

**This line unchanged.** Changed: "don't expect local to predict it".

## 4. Legacy and alternatives

- **Option C (Linux container local run)**: same stack as CI, truly solves "local prediction" need.
  Cost: install Docker + pull 2GB image. Not doing now, logged as alternative.
  If local page-level visual debugging needed later, this is the **only correct** path — not threshold tuning.
- **`design-atoms`'s 72 shots are green locally**: because they're element screenshots (small size,
  font substitution impact limited), unaffected by this issue. So "local visuals all green"!= "page-level also green".
- **Article pages don't fail under either build**: indicates issue concentrated in `home`/`archives`/`404`-type
  High information-density pages (many text nodes, cumulative font substitution displacement most obvious).

## 5. One methodological lesson

My initial preference for A was based on "preference", not evidence. What actually supports the conclusion are three things:
① Extract actual ratios per item (1%–17%); ② Compare PNG dimensions (3270 vs 3296);
③ Check fonts in `expected.png` (all serif fallback).

**"Just a little off, relax threshold" is the most tempting wrong conclusion. Quantify the difference first, then discuss relaxation.**
