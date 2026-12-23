# M7-2a · Mobile comment drawer (desktop stays inline)

- Card: `t_6a93bec0` (blog2 board) · assignee `blog-fe` · 2026-11-09
- Workspace: `/Users/chowcong/Documents/WebSiteCode/zcblog-v2`
- Verdict: **done** — `e2e/pages-comments.spec.ts` 12 passed (production build + real Waline API); axe open state (scope `#comment-wrapper`) light/dark serious/critical = 0; desktop 1440 inline comment geometry matches pre-change values exactly.
- Choice rationale: `selection.md` §4.23 — desktop `marx_s_blog_toc` in-page comment section (no drawer), mobile `waline_comments_drawer` (706×1600 mobile mock).

## 1. What was done

One DOM, two breakpoints. The drawer shell becomes a bottom sheet only at ≤640; at ≥641 the entire shell `display: contents` (zero boxes), and comments remain an inline block in the body flow — desktop gains no new wrapper, overlay, or JS branch.

| Breakpoints | Form | Structure |
| --- | --- | --- |
| ≥641 (including 1440) | Inline comment section (as-is) | Shell `display: contents`; toolbar/overlay `display: none`; `#waline-toggle` → `#waline` lazy loading, `onPageReady` reset, `destroy` lifecycle — not one line changed |
| ≤640（390） | Bottom sheet | 88dvh sheet, top radius 16, grab handle + "Comments / Waline · load on demand" toolbar + 40px round close button; body scrolls inside `.comment-drawer__body`; overlay fills the viewport |

Preserved behaviors (verified one by one, see §3):

- Closed state requests no Waline JS/CSS (`#waline` child nodes 0, `waline.*.js|css` resource entries 0);
- Loads only on click; close only hides, **does not destroy the instance**, so 0 new requests after closing (reopen does not fetch again);
- `#waline-toggle` is clickable in the closed state and can reopen; `aria-expanded` stays in sync;
- `onPageReady` resets both drawer + inline forms; `astro:before-swap` / `beforeunload` still `destroy()`.

### Interaction details

- Open: record `window.scrollY` → `html.comment-drawer-open` (`overflow: hidden`) → focus lands on the close button → drawer `role="dialog" aria-modal="true" aria-labelledby="waline-drawer-title"` (**mounted only when opened on small screens**, not on desktop).
- Close: Esc / close button / overlay click → release the scroll lock → `window.scrollTo(0, savedY)` → focus restored to `#waline-toggle`.
- Focus trap: Tab / Shift+Tab cycle inside the drawer.
- Viewport crossing 640: drawer auto-closes; no fixed overlay lingers on desktop.
- Motion: `translateY(100%) → 0` (`@starting-style` start frame), close transition under `prefers-reduced-motion`.

## 2. Source file list (3 source files, no scope creep)

```
src/components/UI/WalineComment.astro Drawer DOM + open/close logic (+ mobile Waline skin/DOM patch)
src/styles/comments.css New file (~275 lines): shell zero-placeholder baseline + ≤640 drawer + mobile Waline token
src/scripts/comment-drawer.ts New file: on-demand module for mobile drawer interactions (open/close/focus/scroll lock)
e2e/pages-comments.spec.ts New file (~420 lines): 12 cases + screenshot gate
```

`comment-drawer.ts` is the 4th source file added at operator close-out: drawer interaction split out of the main component into a dynamic import, downloaded only on first mobile click. Otherwise WalineComment's in-page JS would push donate/friends/talks's page JS to **30.4 KB** (gate 30 KB), putting the 6 perf pages over budget.

Untouched: `MarkdownLayout.astro`, `FriendsContent/TalksContent/DonateContent`, `overlays.css`, `article.css`, `package.json`, Waline server/config, content schema, tokens, visual baseline.

### Why use `display: contents` instead of `display: none` (desktop)

Desktop requires "comments remain inline in body flow, no change". New shell (drawer → sheet → body → bar/scrim) must occupy 0 box: `display: contents` makes three wrapper layers generate no box, children directly participate in `#comment-wrapper` flow; toolbar and overlay `display: none`. Measured `#comment-wrapper` and `#waline-toggle` rects identical to pre-change (`y=12917.69 / w=355 / h=46.80`).

### Two places "not copying design mockup"

- **Comment count badge (hardcoded 18 in mockup)**: fabricated number, not done. Toolbar only shows real state "Waline · on-demand load".
- **Filter items (All / Author only / Technical discussion)**: Waline lacks this data dimension, belongs to behavior change, not in this card (shell only).

## 3. Acceptance commands and testing

```bash
corepack pnpm run build:ci                       # ✓ 477 pages · 26,002,495 B (after collapse)
M72A_SHOTS=1 corepack pnpm exec playwright test e2e/pages-comments.spec.ts --reporter=line
# → 12 passed (28.2s)
```

| Item | Results |
| --- | --- |
| 390 closed state | `#waline` child nodes **0**; Waline runtime resource entries **0** (`performance.getEntriesByType('resource')`, excluding resident `waline-pageview`); drawer `visibility: hidden`, no `role` |
| 390 open state geometry | sheet **390 × 742.72** (88dvh), `top = 101.28`, `left = 0`, top radius **16px** / bottom **0px**; overlay **390×844**, `opacity 1`, opaque |
| Scroll lock | `html` has `comment-drawer-open`, `overflow: hidden`; wheel on overlay `scrollY` **unchanged** |
| Scrolling inside drawer | `.comment-drawer__body` `overflow-y: auto`; after injecting 1200px probe `scrollTop 320` takes effect, `window.scrollY` unchanged |
| Close restoration | Pre-open `scrollY` → post-close delta **≤ 2px**; focus returns to `#waline-toggle`; label returns to "Expand comments"; can reopen |
| Requests after close | During open phase N Waline requests, within 1.5s after close **still N** (0 new requests) |
| Horizontal overflow (390 open/close) | `scrollWidth - clientWidth` **≤ 1px** (measured 0) |
| 1440 closed state | drawer/sheet `display: contents`, `position: static`; bar/scrim `display: none`; `#comment-wrapper` fixed elements **0**; Waline resources **0** |
| 1440 open state | `#waline` `display: block`, width **706.66** (= content column); no `role=dialog`, scroll not locked, fixed elements **0** |
| axe (390 open, light / dark) | **0 violations (serious/critical = 0)**, scope `#comment-wrapper`, wcag2a/aa + 21a/aa + 22aa |

Evidence screenshots (production build + real Waline API; `docs/_reviews/M7-2a/screens/`):

- `m72a-390-open-light.png` / `m72a-390-open-dark.png`
- `m72a-390-closed-light.png` / `m72a-390-closed-dark.png`
- `m72a-1440-closed-light.png`

## 4. Waline skin: why color swap in drawer (and why not on desktop)

Waline 3.16 default skin has 9 serious nodes in both dark/light (all from its own skin, not drawer shell):

| Rules | Hits | Measured |
| --- | --- | --- |
| `color-contrast` ×8 | `#999` word count/sort/Powered by, `#27ae60` submit key and "chronological" | **2.71–2.87:1** |
| `aria-prohibited-attr` ×1 | `label[for=wl-image-upload][aria-label]` (no role) | Upload entry itself is dead button (`imageUploader` direct reject) |

Handling (all only in mobile drawer, `#comment-wrapper #waline [data-waline]` override variables):

- Skin variables to site tokens: `--waline-theme-color: --color-accent`, `--waline-info-color/light-grey: --color-muted`, `--waline-bg-color: --color-bg-surface`, etc., values all via tokens, `[data-theme="dark"]` auto-flip. Measured contrast: muted on surface **6.34:1** (light) / **6.18:1** (dark); accent on surface **4.99:1** / **5.32:1**; white on accent **5.11:1**.
- Dead upload entry: on mobile after init use MutationObserver to remove `label[for="wl-image-upload"]` (dead button + its aria violation disappear together); desktop unchanged.

**Desktop (1440) does not change this skin layer** — card requires desktop comments stay inline as-is, so desktop still carries Waline's original 9 serious nodes. This is existing debt (existed before this card), **leave to M7-2b (Waline reskin) to handle uniformly**. Therefore spec at 1440 only verifies shape and lazy-load, no axe run; axe gate only targets the new mobile drawer.

## 5. Leftovers (outside this card boundary)

1. **Desktop Waline skin a11y debt**: see §4, 9 serious nodes (8 contrast + 1 aria), need M7-2b reskin card to close on desktop together; then `#comment-wrapper #waline [data-waline]` overlay block can move from ≤640 to both breakpoints.
2. **Waline reaction row too cramped at 390**: 6 emoji columns wrap to two lines at 350px content width (`牛逼哄 / 哄`). This is Waline internal layout; card only adds drawer padding; if "horizontal scroll reaction bar" needed, new card required.
3. **Close animation in browsers without `@starting-style`**: degrades to instant appear/disappear (Chrome 117+ / Safari 17.4+ have animation).
4. **The in-drawer focus trap is a lightweight version**: it only cycles first-to-last, with no "background inert". `aria-modal="true"` is declared, but screen reader isolation of the background depends on its support for aria-modal.

## 6. Reproduce

```bash
corepack pnpm run build:ci
M72A_SHOTS=1 corepack pnpm exec playwright test e2e/pages-comments.spec.ts --reporter=line
```

The worker did not run the full `pages.visual` / `gates:all` / Linux container suite (per the card); at operator close-out, `gates:all` 8/8 was re-run, `gates:surfaces` PASS, `type-check` PASS, `build:ci` 477 pages, `perf-budget` over=0, local `pages.visual` 42 passed.

> Build notes (D-0150): iteration used `astro dev`; close-out ran `build:ci` four times — after the first version passed, the close-button radius was found squashed to 4px by `.post button:focus-visible` (pages/article.css, (0,2,1)), so a second build after the CSS fix; a third after prettier confirmed dist=source; a fourth rebuild after the operator split drawer interactions into a dynamic module for perf. No builds beyond these four. Final perf: `over=0`, page JS max **30.0 KB** (gate 30); local `pages.visual` 42 passed.
