# M7-1a · Search spotlight visuals (Pagefind behavior unchanged)

- Card: `t_97475fd9` (blog2 board) · assignee `blog-fe` · 2026-11-09
- Workspace: `/Users/chowcong/Documents/WebSiteCode/zcblog-v2`
- Conclusion: **Done** (this card's spec 13 passed; axe serious/critical = 0; existing 8 search behavior test cases pass unchanged)
- Selection rationale: `selection.md` §4.22 — desktop `pagefind_k_spotlight_1` (680px command palette), mobile `spotlight_2` (narrow version of the same overlay)

## 1. What changed (shell only, behavior untouched)

One DOM, two breakpoints, still Pagefind Component UI (`pagefind-modal-trigger` / `pagefind-modal`):

| Breakpoints | Form | Structure |
| --- | --- | --- |
| ≥641 (including 1440) | Command palette | 680px wide, radius 12, top 12vh; header = icon block + bare input (20px / semibold) + index status chip + close button; results = summary row + first 'Best match' warm-background card (left 3px terracotta inset bar) + result tree; footer = four groups of keycap hints + `Search by Pagefind` |
| ≤640（390） | Narrow variant of the same overlay | Full-screen sheet (390×844), radius 0, no border or shadow; header collapses to 'icon + input + close' (status chip hidden); result card padding reduced, main summary clamped to two lines, sub-results keep only matched titles (directory-style) |

All colors now use **semantic tokens** (`packages/tokens/variables.css` + `src/styles/tokens.css`; both are globally available in `global.css`):
`--color-surface` / `--color-surface-secondary` / `--color-selection` / `--color-accent` / `--color-code-accent` / `--color-body` / `--color-heading` / `--color-muted` / `--color-text-dimmed` / `--color-border` / `--color-hover`。

**Color literals: 31 occurrences → 0** (the remaining 2 hex occurrences are in comments only, documenting historical values; 4 `rgba()` occurrences are shadows and masks, following this file's existing notation and kept out of palette).

### Why override rules need four `:is(*, #\#)` layers

Pagefind's bundled CSS uses `:is(*, #\#):is(*, #\#):is(*, #\#)` (specificity 3,0,0), outspecifying plain class selectors; its `pagefind-component-ui.css` is **on first interaction** appended by `Search.astro`'s `ensurePagefindCss()` to the end of `<head>`, **loading after ours too**. Order alone doesn't work; three layers aren't enough either (3,1,0 vs 3,1,0 ties; later load wins), so this file consistently uses a four-layer prefix for overrides of pagefind internal class names (4,0,0 + class).

## 2. Source file list (3 source files + 1 test, within scope)

```
src/styles/search-global.css 720 lines (rewrite)
src/components/UI/Search.astro 345 lines (header three sections + footer keycap copy)
e2e/search.spec.ts 250 lines (added 5: 1440 form / 390 form / axe ×2 / evidence screenshots)
```

`src/utils/search-template.js` **Unchanged** (template DOM suffices; group headings don't require changing it)—
So no 4th source file either. Untouched: `src/pages/**`, `src/layouts/**`, `base.css`, `components.css`,
`overlays.css`, `src/scripts/overlay.ts`, `package.json`, content schema, palette, `/redirect/`, 404.

Parts **not copied verbatim** from the design, and why:

- **Scope filter "[All] [Articles] [Essays]"**: would need to add filtering to Pagefind's keyboard selection model (`↑↓` would land on hidden entries),
  an interaction/behavior change, not covered by the "reskin only + behavior unchanged" authorization; needs a new card. This card does not add fake controls.
- **"PAGEFIND 1.3 · 85 indexed" "4ms elapsed"**: Fabricated numbers. Status chips only show real values — `Pagefind · 本地索引` + green dot.
  Result count is still announced by Pagefind's own `.pf-summary`.
- **Recent searches / popular tags / 2×2 touch shortcuts**: requires a new data source and localStorage behavior; not in this card.
- **`⌘J 新标签页` keycap**: Pagefind does not bind that shortcut; omit it from the hint (footer lists only actually usable ↑↓ / ↵ / Tab / Esc).

## 3. Acceptance commands and testing

```bash
corepack pnpm run build:ci                       # ✓ 477 pages · 25911838 B (after collapse)
M71A_SHOTS=1 corepack pnpm exec playwright test e2e/search.spec.ts --reporter=line
# → 13 passed (25.2s)
```

| Item | Results |
| --- | --- |
| 8 existing behavior test cases (entry / open / Esc / input yields results / closed state: 0 requests / after open→close: 0 new requests / ⌘K warm-up) | **8 passed**, no changes made |
| 1440 Command Palette width | `dialog.pf-modal` = **680px**，`top = 108px`（12vh × 900），`border-radius = 12px` |
| First result (best match) | `backgroundColor` non-transparent (`--color-surface-secondary`) + `box-shadow` contains `inset` (left terracotta bar) |
| Desktop close button / status chip | Both visible (Pagefind defaults to hiding close button at ≤640; this card explicitly enables it) |
| 390 narrow view | Overlay **390×844**, `border-radius = 0px`, horizontal overflow **0px**, status chip hidden, close button visible |
| Narrow view summary | `-webkit-line-clamp = 2`; sub-result summary hidden (directory-style heading hits) |
| No preloading on initial load / request only on first interaction / 0 new requests after closing | Existing use cases verified (consistent before/after `performance.getEntriesByType('resource')`) |
| axe (overlay open state, scope `.pf-modal`, wcag2a/aa + 21a/aa + 22aa) | **light 0 violations / dark 0 violations**（serious/critical = 0） |

Evidence screenshots (`docs/_reviews/M7-1a/screens/`, production build + real Pagefind index, query "server" = 54 results):

- `search-desktop-light.png` / `search-desktop-dark.png`（1440×900）
- `search-mobile-light.png` / `search-mobile-dark.png`（390×844）

## 4. Contrast verification (not visual estimation)

axe's `color-contrast` returns `incomplete` for nodes under **pseudo-element overlay** ("background color could not be determined
due to a pseudo element"): the matches are exactly `.custom-excerpt mark` (covered by `.custom-tree-body::before`'s vertical line) and
`.pf-input-clear` (covered by `.pf-input-wrapper::after` focus ring). These two were verified via script using actual calculated colors:

| Element | light | dark |
| --- | --- | --- |
| `.custom-excerpt mark` / `.custom-sub-excerpt mark` | **6.48:1**（`#8b3a36` on `#fde8e5`） | **8.08:1**（`#f0a8a2` on `#3d1815`） |
| `.pf-input-clear` (clear) | 6.34:1 | 6.18:1 |
| `.pf-summary` (result count) | 6.34:1 | 6.18:1 |
| Footer keycap / brand | 8.14:1 / 6.34:1 | 7.96:1 / 6.18:1 |
| Index status chip | 5.61:1 | 5.48:1 |

> Highlighted text originally used `--color-accent` (`#c2413b` on `#fde8e5`), which measured only **4.34:1** (fails 14px body text spec),
> now changed to existing token `--color-code-accent` (deep terracotta); table shows updated values.

## 5. Legacy (outside the 4-file boundary, no out-of-bounds changes)

1. **Header trigger and adjacent "Menu" pill have a 5px baseline difference** (`trigger.y=10` vs `menu.y=15`; both are 34px tall).
   The trigger's radius/size is actually determined by `Header.astro`'s scoped rule
   `[data-astro-cid-…] pagefind-modal-trigger{--pf-border-radius:var(--shell-radius-md)}`;
   this change only swaps colors; geometry stays as-is; the 5px is a legacy issue in the shared shell (M6-1); recommend opening a separate card.
2. **Range filter (desktop)**: see §2; needs a behavior card.
3. **2 types of `incomplete` for `color-contrast`**: pseudo-element overlay prevents axe from issuing an automatic verdict; backed by manual testing (§4);
   If the gate requires `incomplete = 0`, the implementation for `.custom-tree-body::before` / the input focus outline must change (affects templates).
4. **Multi-segment highlighting with CJK word segmentation**: `服务器` is split into two mark segments, "service / unit" (existing behavior covered by `Intl.Segmenter`),
   Per the card requirements, this card **left segmentation logic untouched**; purely visually, the same background color makes the two segments read as one.

## 6. Reproduce

```bash
corepack pnpm run build:ci
M71A_SHOTS=1 corepack pnpm exec playwright test e2e/search.spec.ts --reporter=line
```

Not running `pages.visual` / full `gates:all` / Linux container (per card: not in this card).


## 7. Operator review addendum (2026-11-09)

- Global styles for the search trigger/popover change the closed header state; CI visual reports 20px-scale diffs (ratio 0.01) across 16 cases in `archives / albums / projects`; ruled an expected visual change, not a layout regression.
- Regenerated baselines for affected pages: macOS 18 (`pages/`), Linux 18 (`pages-linux/`), all `archives / albums / projects × 3 视口 × 2 主题`; home / article / culture / 404 unchanged.
- Full `pages.visual` re-check on both platforms locally: **42 passed** each; baseline updates committed with this card as `test(m7-1a)`.
