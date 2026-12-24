# M2-5 · O-01 Overlay group acceptance record

commit `83d6e86` · 2026-11-04 · card `t_3548e4a5`

## 1. Closed state (0 nodes / 0 requests / 0 initializations)

| Page | `[data-overlay]` count | Closed-state overlay resource requests |
| --- | --- | --- |
| `/` (home page) | 0 | 0 |
| `/article/blog-as-a-product/` | 0 | 0 |
| `/redirect/?url=bbb` (invalid target) | 0 | 0 |

Criterion: `e2e/overlays.spec.ts` 'Closed state: home / post / guard page types each have 0 [data-overlay] and do not download the overlay base'.
The base itself is `import()` on demand; pages with no overlay clicks do not even request `overlay.*.js`.

## 2. Open-state resource list (before/after comparison of open vs. close)

| overlay | Overlay-related resources added on open |
| --- | --- |
| search（Pagefind） | `overlay.js` + `pagefind.js` + `pagefind-worker.js` + `pagefind-component-ui.js/.css` (content modules, D-0053 fixed cost) |
| share | `overlay.js` |
| lightbox | `overlay.js` (original image fetched on demand by Fancybox itself) |
| shortcuts | `overlay.js` + `overlay-sheets.js` |
| gestures | `overlay.js` + `overlay-sheets.js` |
| redirect | 0 (page-level rectangle, static at build time) |

Within the 600ms quiet window after closing, overlay resource delta = 0 (measured once per overlay × both themes).

## 3. axe (6 overlays × 2 themes, scope = overlay subtree)

```
search    @light serious=0 incomplete=0     search    @dark serious=0 incomplete=0
share     @light serious=0 incomplete=0     share     @dark serious=0 incomplete=0
lightbox  @light serious=0 incomplete=0     lightbox  @dark serious=0 incomplete=0
shortcuts @light serious=0 incomplete=0     shortcuts @dark serious=0 incomplete=0
gestures  @light serious=0 incomplete=0     gestures  @dark serious=0 incomplete=0
redirect  @light serious=0 incomplete=0     redirect  @dark serious=0 incomplete=0
```

tags: wcag2a/aa · wcag21a/aa · wcag22aa. document-level existing debt (shared Header/Footer) is outside this card; belongs to M2-12.

## 4. Size

| Artifacts | gz |
| --- | --- |
| `overlay.[hash].js` (base, on demand) | 1487 B (<2KB budget ✅) |
| `overlay-sheets.[hash].js` (quick-ref panel, secondary on-demand) | 1153 B |
| `src/styles/pages/overlays.css` | 2676 B (0 color literals) |

Post page JS p95: M1 baseline 34.5KB → **37.9KB (+3.4KB)**. Reason: `Search.astro` / `PostShare.astro`'s
Module script contains `import()`, so Astro can no longer inline it; must emit as separate file (1.64KB + 1.69KB gz ≈ +3.3KB)—
This is the direct cost of "overlay base on-demand load"; bytes didn't increase (same code moved from HTML inline to separate chunk),
In exchange, none of the 420 pages loads overlay base on first screen. List page JS 27.0KB (gate 28), page 29.1KB (gate 30),
404 page and /design/atoms not counted in first-screen overlay cost. perf-budget: 420 pages 0 over budget.

## 5. Interaction

- `mod+k` opens search (warm-up hook, works even if module not loaded), Esc closes, focus returns to `pagefind-modal-trigger button`.
- `?` opens shortcut cheatsheet; Esc closes and focus returns to `#nav-menu-btn`; pressing Tab 6 times does not escape overlay (hand-written trap, 13 lines).
- Gesture entry: hidden at 1440, visible at 390 (`.nav-dropdown-extra--gesture`).
- reduced-motion: `getAnimations().filter(running) = 0` (cheat sheet / search each test once).
- Layering: mask z-index 1100, covers TOC 90 / back-to-top 100 / reading progress 1000 (fixed after measured penetration, e2e uses
  `elementFromPoint` fallback regression). `tokens.json` not within this card boundary, z-axis closure left to M2-12.

## 6. Gate

```
check-tokens       10/10 PASS
verify-atoms       18/18 PASS
verify-surface     PASS  pages_hits=7(legacy frozen, new=0) baseline=74/84
astro check        0 errors / 0 warnings / 6 hints
astro build        420 page(s)
perf-budget 0 pages over budget
e2e                29 passed（overlays + search）
design-atoms.visual 72 passed
package.json dependencies 0 changes (no diff)
```
