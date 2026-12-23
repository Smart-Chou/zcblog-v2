# M7-4b read-only diagnostics · click `mark` selection / event timeline

- Baseline: `14f89b7` (wip(m7-4b): selection highlight toolbar, unhighlight state machine needs fix), clean working tree (zero changes to `src/**`, `e2e/**`)
- Conclusion first: **Two use cases share the same root cause** — the `selectionchange` listener in `AnnotationLayer.astro`'s inline bootstrap calls `load()` every time, which triggers `initAnnotationLayer()` to run `render()` again, causing `render()`'s `unwrap()` to remove the `<mark>` node carrying the current selection via `replaceWith`; the selection is not cleared by the API, but **automatically collapses after the node is removed from the document**, causing the subsequent rAF `update()` to read an empty selection → `hide()`.
- No product code / spec was modified during diagnosis; only this file was added. `dist/` was rebuilt (see §0).

---

## 0. Prerequisite: `dist/` was originally dirty (must rebuild first)

During the first failed use case run, the chunk in `dist/` and `src/` **were not the same code**:

| | Old `dist/_astro/annotation-layer.0LA4OC4x.js` (built at 12:31) | `src/scripts/annotation-layer.ts`（14f89b7） |
| --- | --- | --- |
| `pointerup` listening | Yes, and directly `preventDefault` + `selectMark(mark)` | Only `holding = false` |
| `mouseup` listening | Has | none |
| `selectMark()` end | Extra sync call `update(ui)` | none |

→ any timing based on old `dist` is false. At 12:54 rebuilt with `npx astro build` (only `astro build`, skip `fetch:*`), **all data below from new build 14f89b7** (`dist/_astro/annotation-layer.N4tSuhGr.js`, 12:54).

After rebuild two test cases still fail (failure points match card):

```
✘ e2e/annotations-article.spec.ts:277 › Select highlighted text again... (failed at:295 TOOLBAR toBeVisible)
✘ e2e/annotations-article.spec.ts:307 › Click already highlighted text (no drag-select)... (failed at:315 TOOLBAR toBeVisible)
```

---

## 1. Raw event sequence

Probe: Playwright Chromium (1280×900), recording `pointerdown / mousedown / pointerup / mouseup / click / selectionchange` in the capture phase on `document` while logging `raf` every frame; also patched `Selection.prototype.*`, `Node.prototype.replaceWith/normalize`, `Range.prototype.insertNode`, and `HTMLElement.prototype.hidden` with stacks (test process only, page source untouched).

Field notes: `collapsed/ranges/text` comes from `document.getSelection()`; `tbHidden` = `[data-annotation-toolbar].hidden`; `qHidden` = `[data-quote-toolbar].hidden` (second toolbar, quote card); `debug` = `[data-annotation-layer].dataset.annotationDebug`; `mode` = `[data-annotation-action="toggle"].dataset.annotationMode`.

### 1.1 `:307` clicks already-highlighted text (no drag selection)

```
t(ms)  event                 target             collapsed ranges text          tbHidden qHidden debug            mode   marks
1581   pointerdown           mark.annotation-mark  True   0     ''            True     True    none             add    1
1582   mousedown             mark.annotation-mark  True   0     ''            True     True    none             add    1
1582   pointerup             mark.annotation-mark  True   1     ''            True     True    none             add    1
1583   mouseup               mark.annotation-mark  True   1     ''            True     True    none             add    1
1583   click                 mark.annotation-mark  True   1     ''            True     True    none             add    1
1583 sel.removeAllRanges — True 1 '' True True none add 1 ← stack: V(selectMark) ← Q(onClick)
1583 sel.addRange — True 0→1 '' True True none add 1 ← stack: V(selectMark) ← Q(onClick)
1583 selectionchange #document False 1 'This article's origin...' True True none add 1 ← selectMark synthetic event re-fired
1612 raf — False 1 'This article's origin...' True True none add 1
1618 raf — False 1 'This article's origin...' False False 0:0-24:remove remove 1 ← toolbar appears now
1618 selectionchange #document False 1 'This article's origin...' False False 0:0-24:remove remove 1
1620 dom:normalize — True 1 '' False False 0:0-24:remove remove 0 ← stack: z(render.unwrap) ← O(render)
1622 dom:insertNode — True 1 '' False False 0:0-24:remove remove 0 ← stack: G(render.wrap) ← O(render)
1623   dom:normalize         —                     True   1     ''            False False 0:0-24:remove   remove 0
1624   dom:insertNode        —                     True   1     ''            False False 0:0-24:remove   remove 0
…      raf (~1240)           —                     True   1     ''            False True  none             remove 1   ← quote-selection hideToolbar
... raf — True 1 '' True True none remove 1 ← annotation hide(): debug from 0:0-24:remove to none
```

Key points:

1. When `pointerdown` arrives, `toolbar.hidden === true`; `annotation-layer`'s `onPointerDown` `return` at **the first guard** (`if (!ui || ui.toolbar.hidden) return;`), so the source branch "on mark click `event.preventDefault()`, don't let the browser collapse the selection" **never runs** (currently dead code). The browser drops the caret into the mark as usual.
2. At `click` the selection is already collapsed; `onClick` hits the `isCollapsed` branch → `preventDefault()` + `selectMark(mark)`, and the selection is rebuilt correctly (`collapsed=false` in `selectionchange`, the text is the whole mark).
3. **40 ms later the mark is rebuilt by `render()`**: `z`/`G` (`unwrap`/`wrap`) first `replaceWith` `<mark>` then `insertNode` a new one — the node the selection points to is removed from the document → the selection collapses without any API call (`collapsed=true` / `text=''`, `rangeCount` still 1).
4. Afterwards `update()` reads an empty selection → `hide()` (`debug` changes from `0:0-24:remove` to `none`). The test asserts `TOOLBAR` is visible → red.

### 1.2 `:277` re-selects the highlighted text (programmatic selectNodeContents)

```
t(ms) event collapsed ranges text tbHidden qHidden debug mode marks Note
1174   sel.removeAllRanges      True   0     ''
1174   sel.addRange             True   0     ''
1174 selectionchange False 1 'This article's origin...' True True none add 1 ← spec dispatched synthetic event
1175 selectionchange False 1 'This article's origin...' True True none add 1 ← browser native event
1175   dom:normalize            True   1     ''            True  True  none  add  0    ← z(render.unwrap) ← O(render)
1176   dom:insertNode           True   1     ''            True  True  none  add  0    ← G(render.wrap) ← O(render)
1176   dom:normalize            True   1     ''            True  True  none  add  0
1177   dom:insertNode           True   1     ''            True  True  none  add  0
1213   raf                      True   1     ''            True  True  none  add  1
1213 hidden=true:QUOTE_TOOLBAR stack: s(quote-selection hideToolbar)
1214 hidden=true:ANNOTATION_TOOLBAR stack: p(hide) ← Y(update)
```

This case is more direct: **the toolbar never appeared once** (`tbHidden` `true` throughout), because `render()` collapses the selection before the module's own rAF `update()`. The test stalls at `:295 expect(TOOLBAR).toBeVisible()`.

Side note: `spec`'s programmatic selection + the browser's native `selectionchange` fire two events in total; both are non-empty and land in the body text, and both hit bootstrap's `load()`.

### 1.3 Summary of the `hidden` state of both toolbars

| Time | `[data-annotation-toolbar].hidden` | `[data-quote-toolbar].hidden` |
| --- | --- | --- |
| Before clicking the mark | `true` | `true` |
| 1 frame after `selectMark` (selection valid) | `false`（`mode=remove`） | `false` (the quote card pops up along with it; the two are offset and don't overlap) |
| After `render()` (selection collapsed) | `true` | `true` |

Neither toolbar was dismissed by the other — each reads the same already-collapsed selection in its own rAF and dismisses itself.

---

## 2. At which step the selection collapses

**It wasn't cleared by `removeAllRanges()`; it was wiped out by the DOM rebuild.**

Collapse point: `src/scripts/annotation-layer.ts` → `render()` → `unwrap(block)`

```ts
for (const mark of marks) mark.replaceWith(...Array.from(mark.childNodes));
block.normalize();
```

Call chain (`selectionchange` synchronous path, not rAF):

```
document 'selectionchange'(capture/passive)
  ├─ annotation-layer onSelectionChange() → rAF → update() (read collapsed selection → hide)
  ├─ quote-selection onSelectionChange() → rAF → hideToolbar() (same)
  └─ AnnotationLayer.astro inline bootstrap (sync!)
        load() ← no state.loaded guard
          import('~/scripts/annotation-layer') ← module cached, but.then still runs
            .then(() => initAnnotationLayer())
              render(ui) ← unconditional repaint all marks
                unwrap() mark.replaceWith(...) ← ★ mark node containing selection removed from document
                wrap()    range.insertNode(mark)
```

Evidence (verbatim from the build artifact, `dist/_astro/AnnotationLayer.astro_astro_type_script_index_0_lang.CnqS4AuS.js`):

```js
document.addEventListener("selectionchange", () => {
    const t = document.getSelection();
    if (!t || t.isCollapsed || !t.toString().trim()) return;
    const e = t.anchorNode;
    !e || !e.parentElement?.closest(d) || o();   // o() = load(), called on every non-empty selection
}, { passive: true });
```

`load()` sets `state.loaded` to `true` on its first line, but **nothing reads it**: `o()` is called unconditionally. So after "already loaded", every body-text selection (including the synthetic `selectionchange` that `selectMark()` itself re-dispatches) re-runs `render()`.

Source side `initAnnotationLayer()` has same structural issue: `__annotationLayerBound` only guards `addEventListener`, `render(ui)` runs unconditionally at function end — so "re-init" = "destroy current DOM selection". `render()` currently has no "if selection falls inside mark being rebuilt then don't touch" protection.

---

## 3. Minimal fix suggestions (only proposals, no files changed)

### 3.1 Root cause fix (1 line, both test cases rely on it)

`src/components/Article/AnnotationLayer.astro` inline bootstrap's `selectionchange` listener prepend guard:

```ts
document.addEventListener("selectionchange", () => {
    if (state.loaded) return;        // ← New: module already running, skip import→init→render
    const selection = document.getSelection();
    …
});
```

Semantics consistent with `load()` itself (`load()` first line `state.loaded = true`), `astro:page-load → hydrate()` page-repaint path doesn't go through here, unaffected.

**Verified**: with equivalent runtime patch (wrap this listener as "context first trigger effective" = `if (state.loaded) return`) ran two scenarios, result:

```
test1 -> {"toolbarVisible":true,"collapsed":false,"selText":"The cause of this article is simple...","mode":"remove","marks":1,"debug":"0:0-24:remove"}
test2 → {"toolbarVisible":true,"collapsed":false,"selText":"This article's origin is simple...","mode":"remove","marks":1,"debug":"0:0-24:remove"}
  after remove → {"toolbarVisible":false,"marks":0} ← click "Cancel highlight" full chain still works
```

Patch only added in test process (`page.addInitScript` wraps `document.addEventListener`), repo source untouched.

### 3.2 Hardening (suggest same batch to avoid recurrence via another entry)

1. **`initAnnotationLayer()` don't unconditionally `render()`**: only repaint when "no `mark.annotation-mark` in DOM" or "`data-annotation-count` / `data-annotation-painted` mismatch store".
2. **`render()` preserve selection**: record `selection.getRangeAt(0)` endpoints (blockIndex + start/end) before repaint, re-`addRange` at same offset after; or simply skip if selection intersects mark to be rebuilt during repaint.
3. **`onPointerDown` mark branch currently dead code**: `if (!ui || ui.toolbar.hidden) return;` blocks, normal state (toolbar hidden) clicking mark never reaches `preventDefault()`. Move mark check before `toolbar.hidden` guard (only do `event.preventDefault()`, don't mutate `holding` inside), clicking mark browser won't collapse selection to caret first, `selectMark()` no fallback needed. This is UX/robustness fix, **not** required for these two test failures — 3.1 alone makes them green.

Don't touch: `selectMark()` fallback re-emit `selectionchange`, `holdUntil`/`holding` grace logic correct, problem is "repaint" races ahead of them.

---

## 4. Repro commands & timing

### 4.1 Repro (~2 min, 1 min build)

```bash
cd ~/Documents/WebSiteCode/zcblog-v2
npx astro build                                   # ← Required: dist may be artifact of other WIP
npx astro preview --host 127.0.0.1 --port 4321 --ignore-lock   # Background; 4321 has one running
npx playwright test e2e/annotations-article.spec.ts \
  --config playwright.m7-4b.config.ts \
  -g "re-select highlighted text|click already highlighted text"
```

`playwright.m7-4b.config.ts` is repo **untracked** temp runner (reuses 4321 preview, webServer only starts one `sleep` placeholder), used for diagnosis unchanged.

### 4.2 Timeline forensics (probes outside repo, rerunnable)

```bash
cd ~/.hermes/profiles/blog-fe/cache/scratch
node m7-4b-probe2.cjs test1   # Event timeline + selection change stack → probe2-test1.json
node m7-4b-probe2.cjs test2   # → probe2-test2.json
node m7-4b-probe4.cjs         # Counterproof: equivalent fix makes both scenarios green
```

### 4.3 Measured timing

| Steps | Duration |
| --- | --- |
| `npx astro build` (479 pages) | 1 min 7 s |
| Run two failing test cases (including the 120 s timeout one) | 2 min 30 s |
| Single-scenario probe (includes browser startup + highlight creation) | 6–9 s |
| Counter-proof run (two scenarios + cancel highlight) | ~20 s |
| Root cause identified (includes detecting `dist` pollution, reconstruction, and re-testing) | ~18 min |

### 4.4 onsite legacy

- `127.0.0.1:4321` has a `astro preview` created by this card (log `/tmp/m7-4b-preview.log`), which the next worker can directly `--config playwright.m7-4b.config.ts`; `pkill -f "astro preview"` if not needed.
- `dist/` is a clean build of `14f89b7` (gitignored, no diff).
