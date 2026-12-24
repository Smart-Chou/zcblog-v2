# M7-4a · Annotation data layer + highlight rendering foundation (no article integration)

- Card: `t_35bc5f20` (board `blog2`, assignee `blog-fe`)
- Source: `selection.md` annotation/highlight; M6-3 article page layout; D-0149
- Status: **Delivered** (this card only does 'data layer + rendering foundation', does not touch article page selection toolbar)
- Time: 2026-11-10 00:33–00:55 (including one full-site rebuild 4m10s)

## 1. Deliverables (4 source files, strictly within boundaries)

| File | Type | Description |
| --- | --- | --- |
| `src/scripts/annotations.ts` | New | Versioned localStorage schema, add/remove/list/clear, text offset and re-location, deduplication/limits; **no DOM dependency** |
| `src/styles/pages/annotations.css` | New | Only defines `mark.annotation-mark`'s light/dark rendering state, does not change global layout |
| `src/pages/design/components/annotations.astro` | New | Internal demo page `/design/components/annotations/` (noindex, fixed fixture + add/clear buttons) |
| `e2e/annotations.spec.ts` | New | Data layer 6 examples + demo page 12 examples (including axe / breakpoints / network / screenshots) |

Unchanged: `MarkdownLayout.astro`, article page, `article.css`, `quote-selection*`, `quote-card*`, Waline, `package.json`, content schema, `docs/DESIGN*`. No new dependencies.

## 2. Data layer contract (M7-4b consumes directly)

```ts
const store = getAnnotationStore();                 // Singleton, page-level
store.add({ docId, blockIndex, start, end, quote, text });  // → { ok, record?, duplicate?, reason? }
store.list(docId);  // Sorted stably by blockIndex → start
store.remove(id); store.clear(docId);
```

- **key**: `zcblog:annotations:v1` (= `zcblog:annotations:v${ANNOTATIONS_SCHEMA_VERSION}`), value is envelope
  `{ schema: "zcblog.annotations", version: 1, updatedAt, records[] }`。
- **Offset scope**: `docId + blockIndex + [start, end)`, unit UTF-16 code unit, consistent with `Selection` /
  `String.slice` fully consistent — offsets from selection can be stored as-is and restored to original text as-is, no conversion in between.
- **Re-location**: `resolveSpan(text, record)` first recognizes offset (`exact`); when offset invalid, only accepts 'quote within paragraph'
  **Unique hit** (`relocated`); if multiple or zero hits, return `null`, rendering layer skips this one — better to draw fewer than
  nor draw highlights on other sentences.
- **No dirty data** (e2e assertions per item): `blank` (pure whitespace selection), `invalid-span` (zero length/start-end reversed/non-integer),
  `overflow` (past paragraph end), `quote-mismatch` (quote mismatches original), `overlap` (same paragraph intersects existing annotation,
  adjacent endpoints don't count), `limit` (200 limit per article), `invalid-target` (missing docId/paragraph number).
- **Deduplication**: `id = docId#blockIndex:start-end` is deterministic, duplicate write returns `{ ok: true, duplicate: true }`,
  no new record added.
- **Self-heal**: non-JSON / `version` not 1 / not envelope (e.g., bare array written elsewhere) → **clear key** as empty store;
  Envelope mixed with bad records → filter and write back; no-version old keys (`zcblog:annotations`, `zcblog:annotations:v0`)
  Cleared on first disk read. Throughout try/catch: localStorage unavailable (incognito, quota) falls back to in-process memory, API unchanged.

## 3. Rendering basics

`mark.annotation-mark` three hard constraints (all machine-verifiable):

1. **Zero layout shift**: only change `background-color` / `border-radius` / `box-shadow(inset)`,
   `padding`, `margin` assert always `0px`; e2e diff highlights before/after paragraphs `getBoundingClientRect().height` exactly equal.
2. **No cross-line break**: `box-decoration-break: clone`, at 390px the 2nd paragraph sentence happens to wrap, screenshot shows both paragraphs have full rounded background.
3. **light/dark visible**: background from `color-mix` blended from `--palette-accent-500/400`, follows `[data-theme]`;
   Dark mode raised to 30% opacity, plus 1px accent underline as non-color redundancy. e2e asserts both themes' computed
   `background-color` differ and both opaque. Print mode degrades to dashed underline.

## 4. Verification (local run, not inferred)

| Item | Results |
| --- | --- |
| `astro build` (site-wide) | **PASS** · 479 pages · 4m10s · exit code 0 |
| `playwright test e2e/annotations.spec.ts` | **18 passed / 0 failed**（18.8s） |
| axe serious/critical (empty state + highlight state × light/dark) | **0 / 0 / 0 / 0** (total violations also 0) |
| `tsc --noEmit` | **PASS** |
| `gates/check-tokens.mjs` | **11/11 PASS** |
| `gates/verify-component-inventory.mjs` | **PASS**（atoms=12 ui=23 page-organisms=11 layout=1 total=47） |
| Network requests | Demo page load + highlight + refresh total 0 third-party/font/image/api requests (asserted in spec, not manual eyeball) |
| Horizontal overflow | 1440 / 390 avg `scrollWidth ≤ clientWidth + 1` |

Evidence screenshot: `docs/_reviews/M7-4a/screens/` (8 images: demo / page × light·dark × 1440·390).
`ANNOTATIONS_SHOTS=1 playwright test e2e/annotations.spec.ts` is reproducible.

## 5. Two pitfalls worth noting during the process

1. **`astro preview` has a global lock**: `.astro/preview.json` remember the pid; if a preview service is already running in the same repo, not only
   will there be a port conflict, but switching to 4322 will also exit with "Another astro preview server is already running".
   When this card was closed, another worker was running on 4321 (started at 00:33), so a temporary config was used.
   Open `.tmp-pw-t_35bc5f20.config.ts` with `reuseExistingServer` (this file **not committed**,
   deleted after run). When subsequent workers hit the same error, prioritize reuse instead of killing others' preview.
2. **The most expensive part of the fix loop is the full site rebuild**: `astro build` takes 4 minutes; this is the value of "running only this card spec".
   Style class changes only require one rebuild before running the full spec, rather than rebuilding for every line changed.

## 6. Boundaries for M7-4b

- Data layer public APIs are considered **frozen** (M7-4b only consumes, does not modify): `AnnotationRecord` / `AddResult` / `AddRejection` /
  `createAnnotationStore` / `getAnnotationStore` / `resolveSpan` / `findQuoteOffset` / `spansOverlap` / `isValidSpan` / `sliceQuote`。
- When mounting article pages, use `getAnnotationStore()` (singleton) instead of `createAnnotationStore()` yourself — otherwise,
  multiple instances will each hold a snapshot; although they re-hydrate on every read/write, it is semantically unnecessary.
- The `window.__annotations` on the demo site is just a **test hook** (noindex internal page); do not depend on M7-4b.
