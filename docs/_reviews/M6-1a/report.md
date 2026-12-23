# M6-1a · Color tokens landed per new spec

- Card: M6-1a (color sub-card; M6-0 selection delivered)
- Date: 2026-11-08
- Scope: **Modify only the three values in palette accent**; page structure / layout / paper, ink palette / production site remain unchanged.

## 1. Basis for values

PO selected "colors based on new draft". Verify the tailwind config (implementation layer) for 51 `code.html` items:

| token | Current | New draft |
|---|---|---|
| `paper-50` / surface | `#FDF9F2` | `#FDF9F2` (unchanged) |
| `accent-500` | `#C84B31` | **`#A6331B`** |
| `accent-600` | `#B03A22` | **`#8E2A17`** |
| `accent-700` | `#9E290F` | **`#77230F`** |

The `#FBF7F0` described in `craft_editorial_indie/DESIGN.md` is inconsistent with the `surface/background` of 50/51 `code.html`; follow the `#FDF9F2` of `code.html` to avoid propagating narrative typos into production values. `--layout-article` also remains 780: the new draft article page is an 8/12 column layout of the 1140 shell; measured body text is 740–760, no 880 draft exists.

## 2. Contrast (WCAG relative luminance calculation)

| Combination | Current | New draft |
|---|---:|---:|
| accent-solid against paper background | 4.44 | **6.43** |
| link text against paper background | 5.76 | **8.02** |
| white text against accent | 4.66 | **6.75** |

Comparison chart and screenshots: `blog2.0/_design/stitch-v2/token-compare/` (`compare-final.png`).

## 3. Changed files

- `packages/tokens/tokens.json`: `accent.500/600/700`; derivation record for `$comment`'s accent-700.
- `packages/tokens/tokens.css`: generated from `build-tokens.mjs`.
- `docs/DESIGN.md`: §3.3.3 accent value table synced with §1.4 / example JSON; `paper-50` remains `#fdf9f2`.
- `docs/DESIGN.vendor.json`: md5 `2e7801576cd…`, key set unchanged.
- `e2e/__screenshots__/`: regenerated baseline for affected light mode (macOS 21 atoms + 27 pages; Linux 21 + 27), totaling 96 images.

## 4. Verification

```text
node scripts/gates/check-tokens.mjs      10/10 PASS · 0 FAIL
pnpm run gates:all                       PASS · unclassified=0
pnpm run type-check                      0 errors
pnpm exec playwright test e2e/design-atoms.visual.spec.ts
                                         72 passed
pnpm exec playwright test e2e/pages.visual.spec.ts
                                         36 passed x 2 (consecutive runs)
Linux（mcr.microsoft.com/playwright:v1.63.0-noble）
  atoms 72 passed / pages 36 passed（--update-snapshots=all）
changelog target commit 478b8bf
  CI run 42466693844: test / visual / gates / contract all success
  A11y PR smoke 42466693866, Perf 42466693822, Deploy matrix 42466693831, Demo site 42466693796 all success
```

## 5. Boundaries

- **No** changes to layout, page components, content schema, demo, or production site; `marxchou.com` still does not switch.
- **No** changes to other `ink` / `paper` levels; dark theme retains current values as the new draft A/B only verified light accent.
- New contrast is more stable, but accent is darker; PO's visual judgment of actual pages remains the final authority before release.
