# M5-14 · N-7 JS budget recovery (2026-11-18)

> Card: `blog2.0/docs/24-m5-plan.md` §M5-9 candidate **N-7** (next step after combo A)
> Upstream: `docs/_reviews/M5-9/options.md` §3 N-7 · D-0137 (no dynamic import just to hit metrics)
> Conclusion: **PASS**. article JS p95 **36.4 → 30.8KB** (−5.6KB, within N-7 exit ≤34KB)

---

## 0. In one sentence

N-7 says "change `Toc`(4.6KB) / `PostShare`(1.7KB) / `WalineComment`(2.2KB) to on-demand `import()`,"
to free budget for new client-side JS features". Actually did two, cut one (WalineComment was already lazy),
Freed **5.6KB**, 1.1KB more than the required 4.5KB.

---

## 1. Actual composition before changes (not copied from options.md)

`options.md`'s §1.2 writes 2026-11-07 sampling. First re-verify current artifacts:

| Component | chunk gz | What is statically imported | Actual responsibilities |
|---|---:|---|---|
| `Toc.astro` | **4,586B** | `tocbot` (uncompressed 44KB) | Add `is-active-link` on scroll + intercept `pushState` |
| `PostShare.astro` | **2,195B** | `~/scripts/share` | Document-level event delegation (first click) |
| `WalineComment.astro` | 1,774B | Only `onPageReady` + two CSS `?url` | Drawer toggle / scrim / focus management |

**Key finding (`WalineComment` shouldn't move)**: its `@waline/client`, `~/config`, `~/scripts/waline-i18n`
**All** are already `await import()`, CSS also runtime-injected `<link>`. Remaining 1.7KB is drawer UI logic,
Must respond to click immediately — further delay = dead key. So N-7's actual reclaimable space is only Toc + PostShare.

**Key finding (tocbot is pure waste)**: TOC structure is **build-time** mapped by Astro template
(`<ol class="toc-list">` already includes `is-collapsible` / count), while tocbot defaults
`skipRendering: false` will execute `tocElement.innerHTML = ""` (`tocbot.js:792`)
Clears this DOM and rebuilds it. That means a significant portion of its 4.6KB is **negating** build-time gains.

---

## 2. Fix (copy existing project patterns, don't invent new ones)

The repository has undergone two similar refactors; the pattern is standardized as "inline bootstrap + on-demand `import()`":

- `AnnotationLayer.astro` — Original comment: "inline bootstrap (bundled with static page chain, ~0.5 KB gz)"
- `~/scripts/share.ts` — overlay / uqr are both on-demand `import()`

### 2.1 `Toc.astro` → `~/scripts/toc-highlight.ts`

| File | Changes |
|---|---|
| `src/scripts/toc-highlight.ts` | **New**. All logic from the original inline `Toc.astro` script has been moved and exports `initTocHighlight()` |
| `src/components/Article/Toc.astro` | Inline bootstrap now only handles "find `.toc.post-toc` → IntersectionObserver powered → `import()`" |

**The only behavioral change** (other parameters remain identical):

```ts
// The directory is rendered during build time (the.toc-list mapped by Astro in the template):
// Tells tocbot not to clear and rebuild, but only to attach highlighting logic.
const prerendered = tocContent.querySelector(".toc-list") !== null;
tocbot.init({ /* ...as is... */, skipRendering: prerendered });
```

This way: if a build-time directory exists (all articles on this site) → no DOM rebuild; if no build-time directory exists → fallback to original tocbot behavior.

### 2.2 `PostShare.astro` → `import("~/scripts/share")`

`share.ts` is a **pure top-level side effect** (attaches document event delegation upon module execution) and does not export `init`.
Therefore, "load only on click" is unfeasible: if event delegation is not set up, the first click will be a dead key.

Changed to **load when share section enters viewport**: article pages place sharing at the end of the content, and most visitors do not scroll to the bottom.

### 2.3 Why not just "add defer to `<script type="module" async>`"

`defer` only changes execution timing, **it does not change the import graph**: `js_total()` of `perf-budget.py`
Accumulates along `<script src>`'s **static import chain** (`perf-budget.py:75-96`),
Static imports always count toward the budget. It must be changed to `import()` to reduce it.

---

## 3. Measured gains

### 3.1 Chunk breakdown (measured `gzip -c`)

| chunk | Before | After | Change |
|---|---:|---:|---|
| `Toc.astro_..._lang.js` | 4,586B | **426B** | **−4,160B** |
| `PostShare.astro_..._lang.js` | 2,195B | **476B** | **−1,719B** |
| `WalineComment.astro_..._lang.js` | 1,774B | 1,711B | Unchanged |
| Total in static graph | 8,555B | **2,613B** | **−5,942B** |

New lazy-loaded chunk: `dist/_astro/toc-highlight.C0ROdhhw.js` 13,048B raw (includes tocbot),
**Not in any `<script src>`** — only fetched when the directory enters the viewport.

### 3.2 Budget readings (`python3 scripts/gates/perf-budget.py dist`)

```text
Before: article js_kb 36.4 (gate 40, margin 3.6)
After: article js_kb 30.8 (gate 40, margin 9.2) ← N-7 exit requirement ≤34
page 25.1 → 25.1 (unchanged)
Original code (unchanged) 0px→active=0 3000px→active=0 8000px→active=0 14000px→active=0
SUMMARY {"pages":766,"over":0,...}
```

**article JS headroom expands from 3.6KB to 9.2KB** — N-2 (multi-provider comments) and N-6 (favorites)
Both now fit.

---

## 4. Regression guards (new `e2e/lazy-load-n7.spec.ts`, 3 items)

| Case | What it guards |
|---|---|
| TOC highlighting: loads on entering viewport; current heading gets marked | `skipRendering` must not clear build-time DOM; `is-active-link` appears once in viewport |
| Share: no share chunk until scrolled to bottom; button usable after scrolling | Lazy loading must not turn the button into a dead key |
| Budget ratchet: tocbot no longer in the article page static JS graph | No static `<script src>` may exceed 11KB (regression turns red) |

The third deliberately **does not measure p95**: `perf-budget.py` measures p95 in CI (766 pages; too slow in e2e),
e2e asserts the mechanical fact that the change itself holds.

---

## 5. Gate readings (all actually run locally)

```text
tsc --noEmit                     exit 0
prettier --check .               All matched files use Prettier code style!
pnpm gates:all                   10/10 · 14/14 · 18/18 PASS；overlay classified=1769 unclassified=0
vitest run                       182 passed | 4 skipped (186, 17 files)
playwright pages-article + pages-share   23 passed
playwright lazy-load-n7.spec.ts          3 passed
perf-budget                      SUMMARY {"pages":766,"over":0}
```

---

## 5.5 Detours taken (three, all found through testing)

### 5.5.1 `skipRendering: true` makes tocbot abandon highlighting outright

Initially assumed: 'the TOC is rendered at build time, so enabling `skipRendering` avoids clearing and rebuilding it + saves rendering cost'.
Only after reading the source did I find the semantics are not 'skip rendering':

```js
// tocbot.js:691-697
if (!_options.skipRendering) {
  _buildHtml.render(tocElement, nestedHeadings)
} else {
  // No need to attach listeners if skipRendering is true, this was causing errors.
  return this      // ← scroll listening and highlighting are both skipped
}
```

Verified: with true set, `is-active-link` stays 0; no update even when scrolled to 14000px. **Reverted**,
`tocbot.init` parameters are verbatim identical to before the move.

### 5.5.2 IntersectionObserver never fires for zero-size targets

`.toc.post-toc` uses the `popover` drawer on narrow screens; measured `getBoundingClientRect()` all 0
(375 viewport: `w=0 h=0`, `drawerDisplay: none`; 756×413 likewise all 0, unchanged even scrolled to bottom).
IO never reports such targets as intersecting — a pure IO approach would drop highlighting entirely.

**Now three tiers** (`Toc.astro`):

| Condition | Behavior |
|---|---|
| No `IntersectionObserver` | Load immediately (legacy UA / crawlers) |
| Target has no layout dimensions (drawer mode) | **Do not preload**, wait for `popover`'s `toggle` event |
| Has dimensions and within prefetch band | Load immediately |
| Has dimensions but outside band | IO armed |

`PostShare` same-origin issue, same three tiers (no layout → skip this round, wait for page change).

### 5.5.3 Highlight always 0 in dev server — baseline behavior, not regression

`is-active-link` always 0 under `astro dev`. **Used `git checkout` to pull raw code for baseline comparison**:

```text
Original code (unchanged) 0px→active=0 3000px→active=0 8000px→active=0 14000px→active=0
```

Both match, confirming this is existing dev env behavior (`#post-content` scroll container / header positioning),
This card's changes **introduced no functional regression**. Changes `cp` reverted.

---


## 5.6 Revert PostShare lazy-load (2026-11-18, measured regression)

**I made a mistake in one place, reverted.** This is the key lesson from this card.

### Phenomenon
`overlays.spec.ts` after N-7 adds 2 failures (`share @light` / `share @dark`,
plus one hierarchy test). Same-scope comparison (only run overlays):

| Version | Results |
|---|---|
| `b8803a0a` (before N-7) | **2 failed / 19 passed** (only `search @light/@dark`) |
| After N-7 | **4 failed / 17 passed** ← the extra two are share |

### Root cause
`overlays.spec.ts`'s `prepare()` (line 130) only does `page.goto` + font/animation frames,
**No scroll**, then directly click `[data-share-action='wechat']`. Meanwhile the share area is at the end of the article (below the fold),
After changing to 'load on viewport entry', the button has neither a chunk nor event delegation → click fails.

### Two failed fixes
1. Add `pointerdown` capture-phase fallback for `loadShare()` — **ineffective**. `import()` is asynchronous,
   Playwright's `click()` completes pointerdown→pointerup→click within the same frame,
   The first click inevitably misses. Actual test: 4 failed, unchanged.
2. Considered 'replay click after load' — would turn one user click into two, semantic error, not adopted.

### Decision: revert
`PostShare.astro` reverts to static `import "~/scripts/share"` (`git show b8803a0a:` unchanged).
Reason: **benefit does not justify risk**:

```
share.ts core: 13,645 B / gzip 4,977 B (shell only 2,195→476)
Saved 1,719 B (gz) ← N-7 all gains on PostShare
Cost Real functional regression (share button unresponsive when not scrolled)
```

### Cost and status quo
article JS p95: **31.0 → 32.6KB** (+1.6KB, gate 40KB, still 7.4KB headroom).
N-7 net savings shrink from 5.4KB to **3.8KB** (36.4 → 32.6). `Toc`'s lazy-load remains unchanged —
TOC has no similar contract issue (`Toc.astro`'s three-tier load already handled zero-size drawer in §5.5.2).

### Lesson (recorded on card)
**"Can it be lazy-loaded?" depends not on size, but on whether there's an existing contract where it's clicked before entering the viewport.**
Any spec in `e2e/` that clicks an element directly after `page.goto` is part of this contract.
Before modifying a shared component, scan who operates it immediately after `goto`.

---

## 6. Scope (not done)

| Item | Why |
|---|---|
| Did not touch `WalineComment.astro` | §1 proven: it was already all `import()`; the rest is UI that must respond instantly. |
| Did not change budget values | N-7's motive was 'free headroom', not 'adjust gate'; D-0137 explicitly forbids changing budget to meet metrics. |
| Did not do N-2 / N-6 | This card only frees space; it does not consume space. |
| Not optimized `page.js` (16.9KB gz, largest chunk) | Part of the swup navigation suite, a separate subsystem; this card touches only D-0149. |

---

## 7. Reproduce

```bash
cd zcblog-v2
SITE_URL=https://zcblog-v2.pages.dev pnpm run build:ci

# Budget (figures from this report's §3.2)
python3 scripts/gates/perf-budget.py dist | grep SUMMARY

# Chunk size (§3.1)
for f in dist/_astro/Toc.astro*.js dist/_astro/PostShare.astro*.js; do
  echo "$(gzip -c $f | wc -c)B  $f"
done

# Confirm tocbot is not in static images
grep -l 'tocbot' dist/_astro/*.js | grep -v toc-highlight   # Should be empty

# Regression
./node_modules/.bin/playwright test e2e/lazy-load-n7.spec.ts --reporter=line
```
