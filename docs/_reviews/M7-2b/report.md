# M7-2b · Desktop Waline skin a11y close-out (9 serious)

- Card: `t_7391eef5` (blog2 board) · assignee `blog-fe` · 2026-11-09
- Workspace: `/Users/chowcong/Documents/WebSiteCode/zcblog-v2`
- Conclusion: **Done** — promote M7-2a Waline skin token overrides and dead upload hiding from ≤640 only to all breakpoints; 1440 open axe (scope `#comment-wrapper`, wcag2a/aa + 21a/aa + 22aa) light/dark **violations 0 (incl. serious/critical)**, 390 open still 0, M7-2a 12 behaviors 0 regression.
- Source files: **2** (`src/styles/comments.css`, `e2e/pages-comments.spec.ts`); `WalineComment.astro` / `article.css` / `MarkdownLayout` / `overlays.css` / `package.json` / Waline server/config untouched.

## 1. What was done

The carryover from M7-2a was "the same DOM segment reskinned at ≤640 but still on the Waline default skin at ≥641". This card moved that override block **up verbatim** out of the media query, changing not a single value:

| Changes | Before | After |
| --- | --- | --- |
| `#comment-wrapper #waline [data-waline]` token block (15 color variables) | Inside `@media (max-width: 640px)` | Global (same set for mobile/desktop) |
| `#comment-wrapper #waline label[for="wl-image-upload"] { display: none }` | Same as above | Global |
| Drawer shell / sheet / scrolling / overlay / open-close logic | — | Not a line changed (still in `≤640`) |

Only **color variables** are overridden: `--waline-theme-color`, `--waline-active-color`, `--waline-color`, `--waline-bg-color{,-light,-hover}`, `--waline-border-color`, `--waline-disable-{bg-color,color}`, `--waline-info-{color,bg-color}`, `--waline-{light,dark}-grey`, `--waline-bq-color`, `--waline-badge-color`. All values reference site tokens; `[data-theme="dark"]` flips automatically. Font size, line height, spacing, radius, structure, interactions, and lazy loading were **not** touched.

### Why this closes all 9 nodes at once

| axe rule | Hit source | Close-out mechanism |
| --- | --- | --- |
| `color-contrast` ×8 | Waline default `#999` gray (word count / Powered by / unselected sort) and `#27ae60` green (submit button background / "oldest first") | `--waline-info-color` / `--waline-light-grey` / `--waline-dark-grey` → `--color-muted`；`--waline-theme-color` / `--waline-badge-color` → `--color-accent` |
| `aria-prohibited-attr` ×1 | `label[for="wl-image-upload"][aria-label]` (no role; the upload itself is a dead entry, `imageUploader` rejects directly) | All-breakpoint `display: none` — the hidden subtree stays out of the accessibility tree, so the rule disappears along with the dead entry |

## 2. Acceptance commands and testing

```bash
corepack pnpm run build:ci        # ✓ 477 pages · 26,003,638 B (after collapse), 1m34s
M72B_SHOTS=1 corepack pnpm exec playwright test e2e/pages-comments.spec.ts --reporter=line
# → 12 passed / 1 skipped (M72A dark closed-state screenshot gating) + new 1440 axe ×2; re-run 13 passed / 1 skipped
```

| Item | Results |
| --- | --- |
| **1440 open axe (light)** | **violations 0** (`serious/critical = 0`, actual all levels 0) |
| **1440 open axe (dark)** | **violations 0** |
| 390 open axe (light / dark) | Still **0** (M7-2a conclusion no regression) |
| M7-2a 12 behaviors | Pass: 0 requests when closed, load only on open, 0 new requests after closing, drawer geometry 390×742.72, scroll lock, restore scroll position on close, Esc/overlay/close button, focus restoration. |
| 1440 inline form | `#comment-wrapper` inner `position: fixed` element **0**; `html.comment-drawer-open` **false**; `#waline-drawer` no `role`; `#waline` width **706.66** = `#comment-wrapper` width (ratio 1.00) |
| Dead upload label | `display: none` (element remains in DOM, but excluded from render and accessibility tree) |
| Waline font size/spacing | Element-by-element measurement: **unchanged** — editor 14px / submit 12px / body 16px / Powered by 10px (all from Waline skin; this card does not cover font variables) |
| Horizontal overflow | 390 open/close ≤ 1px (0) |

Evidence screenshots (production build + real Waline API, `docs/_reviews/M7-2b/screens/`):

- `m72b-1440-open-light.png`
- `m72b-1440-open-dark.png`

### Visual changes (within allowed range)

Desktop comment area changed from Waline default green/gray to site semantic colors: submit button and selected sorting use terracotta accent (white text on accent **5.11:1**); word count/copyright/unselected items use muted (muted on surface **6.34:1** light / **6.18:1** dark); upload icon removed. Layout, line height, width, and spacing remain unchanged. Visually verified light/dark open state screenshots: no misalignment, no missing blocks, no compression.

## 3. Iteration and build logs (D-0150)

1. Modified `comments.css` (moved overlay block); ran axe probe on `astro dev`: 1440 light/dark shows **0 violations**, `fixed=0` and `#waline` width 706.66, font size unchanged — correct on first attempt, no second adjustment needed.
2. Added 1440 axe test cases (light/dark) + `M72B_SHOTS` screenshot gate.
3. `build:ci` **once** (477 pages), followed by two rounds of spec verification.

## 4. Known issues / Legacy

1. **One occasional 21px deviation in "390 close: scroll position restoration" during first round** (tolerance 2px); passed on re-runs and single-item re-runs. This is due to timing sensitivity in existing test cases (long-form lazy-loaded images changing document height at the moment of closing, causing `scrollTo` to be clamped) and is unrelated to this change (this change did not modify drawer scroll recording/restoration logic or 390 branch styles). Suggest operator changes this step to "`waitForLoadState('networkidle')` then `scrollY`" in the next round to debounce; this card did not relax the tolerance.
2. Desktop visuals did change (user-perceivable): this is allowed under "color/contrast only" changes.
3. 390 response row is still cramped (6-item list wraps to two lines at 350px content width) — recorded as Waline internal layout debt in M7-2a, requires a separate card.
4. Full `pages.visual` / Linux container / `gates:all` were not run in this card (card scope limited to this spec; visual baseline is supplemented by operator batches; desktop Waline open state is not in the page visual baseline — baseline only captures closed state).

## 5. Reproduce

```bash
corepack pnpm run build:ci
M72B_SHOTS=1 corepack pnpm exec playwright test e2e/pages-comments.spec.ts --reporter=line
```
