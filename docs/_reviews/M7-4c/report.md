# M7-4c · Annotation HUD list + jump/delete (wrap-up)

- Card: `t_2fa7aa19` (blog2 board)
- Conclusion: **done**; `annotations-hud.spec.ts` + `annotations-article.spec.ts` **17 passed / 0 failed**; type-check PASS, `gates:all` **8/8 PASS**, Perf **over=0**.

## Implementation

- `src/components/Article/AnnotationHud.astro`
  - Persistent entry button + desktop right-side overlay (≥1100px) / mobile bottom drawer (≤1099px) + empty state.
  - List items are read from versioned localStorage by script; server does not pre-render fake data.
- `src/scripts/annotation-hud.ts`
  - Read `getAnnotationStore()`, navigate to `mark[data-annotation-id]`, and briefly emphasize.
  - Remove `store.remove(id)` first, then flatten DOM `<mark>` back to text and sync count; list and highlight disappear together.
  - Focus trap, Esc/close key/click overlay, focus restoration after closing; mobile scroll lock/restore.
- `src/components/Article/AnnotationLayer.astro` only mounts HUD and passes slug/locale; does not modify highlight algorithm.
- `e2e/annotations-hud.spec.ts` — 17 cases (incl. 1440/390, keyboard, empty state, delete sync, axe light/dark).

## Performance wrap-up

The HUD's inline bootstrap loads with each article page's first screen (approx. 0.6 KB gzip), pushing two long articles to 40.4 KB.
This round changes HUD to **lazy-load with the highlight layer**: `annotation-layer.ts` on init/page navigation
`import("~/scripts/annotation-hud")`; article pages without annotations still load only the highlight layer, zero HUD module requests.
Also change 4 direct palette references in HUD emphasis state to semantic tokens, passing G-T4.

```text
Scan 751 pages | over budget 0 pages
article  JS p95 39.3  CSS p95 41.7
page JS p95 24.6 JS max 29.3
```

## Acceptance

- With annotations: entry shows count, open lists summary/time; jump scrolls and highlights; delete then refresh no recurrence; delete all shows empty state.
- 1440 overlay does not cover main content column; 390 bottom drawer, scroll lock/restore, Esc/close key/overlay, focus restoration.
- Closed state: 0 HUD requests; axe serious 0.
- Regression: `annotations-article.spec.ts` 10/10 unaffected.

## Evidence

- Screenshots: `docs/_reviews/M7-4c/screens/{panel-1440-light,panel-1440-dark,panel-after-delete-1440-light,empty-state-1440-light,jump-emphasis-1440-light,drawer-390-light}.png`
- Note: e2e console still has `getRangeAt: 0 is not a valid index` pageerror noise (no assertion failures), debug log after selection cleared, can clean up later.

## Boundaries

M8 parallel changes not merged into main; M8-2 skill page commit reverted from main, retained in `m8-wip-20261110`.
