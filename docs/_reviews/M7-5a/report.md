# M7-5a · Site-wide shortcut cheatsheet dialog (finalized)

- Card: `t_970315b0` (blog2 board)
- Conclusion: **Done**; `shortcuts.spec.ts` **11 passed / 0 failed**; type-check PASS, `gates:all` **8/8 PASS**, Perf **over=0**.

## Implementation

- `src/components/Layout/ShortcutHelp.astro`
  - Site-wide persistent `?` / `Ctrl-Cmd + /` trigger; normal inputs/editable areas do not steal keys.
  - Native `<dialog>`: desktop centered panel, ≤640 bottom full-width sheet; Esc / close key / click overlay to close.
  - Focus restoration on close; `?` and `Ctrl+/` never open two panels simultaneously.
- `src/scripts/shortcuts.ts`
  - Only on first hit `import()`; reuse overlay base's passive mode, `ovl:close`, focus restoration.
  - `openShortcutHelp(event)` performs editable area detection in dynamic chunk, bootstrap retains only key filtering.
- `src/layouts/BaseLayout.astro` mounts component; closed state `display:none`, zero layout zero requests.

## Performance wrap-up

Shortcut bootstrap enters JS budget on site first screen. Besides compressing to single listener, also
`BackToTop` changed from first screen to lazy-load on first scroll/pointer interaction (`src/scripts/back-to-top.ts`).
Final:

```text
Scan 751 pages | over budget 0 pages
article  JS p95 39.6  CSS p95 41.9
page JS p95 24.9 JS max 29.3
```

## Acceptance

- 1440 / 390 open state: dialog semantics, focus inside, bottom/centered, Esc/close key/overlay close, focus restoration.
- Closed state: 0 requests, no layout shift.
- axe light/dark serious 0, incomplete 0; 0 running animations under reduced-motion.
- Regression: `annotations-article` / `annotations-hud` existing specs pass.

## Evidence

- Screenshots: `docs/_reviews/M7-5a/screens/{shortcuts-1440-light,shortcuts-1440-dark,shortcuts-390-light,shortcuts-closed-1440}.png`
- Note: worker timed out during card closeout; operator restored the temporarily removed BaseLayout mount point and completed performance closeout.

## Boundaries

M8 parallel changes still isolated in `m8-wip-20261110`; M8-2 skills page commit reverted from main.
