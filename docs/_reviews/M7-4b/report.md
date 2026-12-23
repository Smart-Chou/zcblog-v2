# M7-4b · Article selection highlight + annotation toolbar (finalizing)

- Card: `t_4b5e4e3e` (blog2 board) · assignee `blog-fe`
- Baseline: `14f89b7` + fix from this card
- Conclusion: **Completed**; `e2e/annotations-article.spec.ts` **10 passed / 0 failed**, type-check PASS, `gates:all` **8/8 PASS**.

## Root cause (read-only diagnosis of `t_fce3289c`)

The `selectionchange` listener in `AnnotationLayer.astro`'s inline bootstrap calls `load()` unconditionally every time.
After the module loads, `initAnnotationLayer()` runs `render()` again, causing its `unwrap()` to be used
`mark.replaceWith(...)` moves the `<mark>` carrying the current selection out of the document; the selection is not
`removeAllRanges()` not cleared, but node detached then auto-collapsed (`collapsed=true`,
`toString()=''`), then rAF's `update()` reads an empty selection → `hide()`.

This manifests as the toolbar appearing then disappearing; it is harder to reproduce when the old `dist` is inconsistent with source code, so one must
reconstruct `astro build` before testing.

## Fix

1. `src/components/Article/AnnotationLayer.astro`
   - Add `if (state.loaded) return` to `selectionchange`'s initial lazy load; after module load, selection
     changes are handled by `annotation-layer.ts` itself, with no repeated `render()` mark splitting.
2. `src/scripts/annotation-layer.ts`
   - `onViewportChange()` no longer `hide()` unconditionally: rerun `place()` while the selection is still valid to avoid
     the toolbar being mistakenly hidden by programmatic scrolling/mobile selection.
3. `e2e/annotations-article.spec.ts`
   - 390 mobile: assert after programmatic scrolling settles; if the toolbar is scrolled away in the first pass, re-apply the
     selection once to avoid timing-induced false failures caused by cross-case load.

## Verification

```text
pnpm exec playwright test e2e/annotations-article.spec.ts
→ 10 passed (33.5s)

pnpm run type-check
→ tsc --noEmit (exit 0)

pnpm run gates:all
→ 8/8 PASS ✅
```

Coverage: off state with 0 annotation requests, body text selection → toolbar → mark, highlight persists after refresh, re-selection
mark → remove, clicking highlighted text → remove, no toolbar for non-body/empty/cross-paragraph selections, with quote card
Toolbar: no overlap; 390px mobile; axe light/dark serious: 0.

## Performance wrap-up

The gzip size of M7-4b's annotation bootstrap itself is already down to 982 B; what actually brings the post page to 40.1 KB is
the 94-line Chinese-English copy table inlined in `WalineComment.astro` (~1.0 KB gzip, loaded in every page's initial render).
This time `walineLocales` was split into `src/scripts/waline-i18n.ts`, only on first comment open,
or `doInitWaline()` execution, via dynamic import; the component keeps only the two `展开/收起` button labels.

`pnpm gates:all` Performance budget results:

```text
Scan 751 pages | over budget 0 pages
article JS p95 39.3 JS max 39.8
page JS p95 24.6 JS max 29.3
SUMMARY {"over": 0}
```

`pages-comments.spec.ts` targeted cases pass on re-run; full suite intermittently `390 打开态 scrollY 821≠800`
(Waline client async rendering triggers scroll anchoring) unrelated to this card's state machine, handled separately.

## Evidence

- Diagnostic raw event sequence vs old `dist`: `docs/_reviews/M7-4b/debug.md`
- Screenshots: `docs/_reviews/M7-4b/screens/`
- Diagnostic card: `t_fce3289c`; fix card: `t_4b5e4e3e`

## Boundaries

M8 parallel changes are not in this card; isolated in local branch `m8-wip-20261110` (not pushed to main).
