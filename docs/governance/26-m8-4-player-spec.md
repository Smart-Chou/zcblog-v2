# 26 · M8-4 Global Floating Player: Component spec and a11y control checklist

> **Card**: `t_d85dd55a` (Parent `t_b32701ae` = M8-4 milestone placeholder)
> **Status**: Spec (**excluding implementation code**) · **Owner**: `blog-design` · **Spec Version**: 1.0
> **Upstream**: `25-stitch-v2-plan.md` §M8-4; Decision `D-0153` (M8-0 = BLOCKED)
> **Downstream**: `t_e04840df` (Implementation, blocked), `t_5f6ee1ca` (QA acceptance), `t_dc2f7a8b` (CSP diff, requires fix per §7)

---

## 0. How to use this document and what it does not do

**What it does**: Defines player form, state, avoidance, and accessibility contract assuming **no audio source**, so implementation cards can be written immediately without design queries.

**What it does not do**:

1. **No implementation code**—no `.astro` snippets, no JS, no CSS rules. The §1 DOM skeleton is a **semantic contract** (element/role/attribute order), not copy-pasteable code.
2. **No preset audio sources, no preset approved CSP**. All cross-origin assumptions are registered in §7, each marked 'Awaiting M8-0 review'.
3. **No changes to `DESIGN.md` and `tokens.json`**. Reasons are documented in §0.2, not due to laziness.

### 0.1 Verified assumptions (all verified, not inferred)

| # | Fact | Source |
|---|---|---|
| P1 | M8-0 judged **BLOCKED**: No audio files inside or outside repository; `music.ts` four works lack `audio` fields | `decision-log.md` D-0153 |
| P2 | `default-src 'self'` **covers `media-src`**: Same-origin audio plays, cross-origin blocked (tested error 4 + `securitypolicyviolation`) | D-0153 item 3 + `_data/m80-csp-media-probe-20261109.md` |
| P3 | CSP rendered page-by-page via **meta** only; no CSP in `public/_headers` | `src/components/BaseHead/ContentSecurityPolicy.astro:41-42` |
| P4 | swup only replaces `main`: `containers: ["main"]` | `astro.config.mjs:322` |
| P5 | `reloadScripts: true`: **every page change re-runs page scripts; module scope is reset** | `astro.config.mjs:337`; `src/utils/page-lifecycle.ts`'s D-0080 comment |
| P6 | `accessibility: true`: @swup/a11y-plugin 5.2.1 is already in use; it announces `Navigated to: {title}` itself and resets focus to `body` | `astro.config.mjs:327`；`node_modules/.pnpm/@swup+a11y-plugin@5.2.1*/README.md` |
| P7 | `viewport-fit=cover` already declared → `env(safe-area-inset-*)` works on iOS (non-zero) | `src/components/BaseHead/GlobalMeta.astro:17` |
| P8 | `music.ts`'s `audio` gate **only accepts absolute http(s) URLs**; same-origin must also be written as `https://marxchou.com/audio/<slug>.mp3` | `src/types/entities.ts:659-663`; D-0153 route A |
| P9 | The `/music/` page already has an **in-page** player (builds DOM on click, lazy-loads, cuts the stream on close) | `src/scripts/music-player.ts`、`src/styles/pages/music.css:203-330` |
| P10 | The back-to-top button is now `position: fixed; bottom: 40px; right: 30px; z-index: 100` (literal) | `src/styles/article.css:502-506` |

### 0.2 Why the spec lives in this document rather than `DESIGN.md`'s §5.7

`DESIGN.md` §8.1 classifies "**new component spec**" as **minor** (1.x.0), while §3.12.1 requires `DESIGN.md` and `tokens.json` to **share the same version number**; `tokens.json`'s sign-off party is `blog-platform` (§8.1 table). `blog-design` unilaterally bumping DESIGN to 1.2.0 amounts to leaving two versions of the contract file pointing at each other—and in zcblog-v2, `docs/DESIGN.md` is a byte-for-byte snapshot (`docs/DESIGN.vendor.json` records md5/line count, and `scripts/gates/check-tokens.mjs`'s G-S6 compares them), so changing the source of truth would expire the snapshot and raise a warning.

So this document is written out fully following the field order of the `DESIGN.md` §5.1 template (Props / Slots / States / accessibility / consumed tokens / sizes / prohibitions / dependencies / visual baseline); the four actions—**merge into §5.7 + bump DESIGN to 1.2.0 + bump `tokens.json` in sync + re-sync the snapshot**—are left to be done together by the right people at M8-0 review (§7 item 8). Until then, this document is the sole contract for this component.

> Why not write `decision-log` now: of §8.6's six categories that must be recorded (palette / semantic role / breakpoints / **new** z-index tiers / contrast thresholds / §7 budget), this spec only touches "use up the existing `--z-overlay`" and "request one budget exception"—the former is not a new tier, and the latter is still awaiting approval in §7 item 7. §8.6 also states explicitly that a "new component spec" needs no separate decision record; a card + evidence suffices (this card has both: card + §8 probe).

---

## 1. Component anatomy

### 1.1 Ownership

| Item | Value | Basis |
|---|---|---|
| Name | `SitePlayer` (site-level floating player) | Distinguished from the in-page `music-player.ts`, which is not renamed |
| **Tier** | **L3 organism** | Has behavior, a lifecycle, and survives across pages (§4.3 "cross-component / cross-page" cell); not a molecule (it has state and side effects) |
| Target path | `src/components/UI/organism/SitePlayer.astro` + `src/scripts/site-player.ts` | §4.1 (the `organism/` directory does not currently exist; this card creates it; do **not** create the lowercase `ui/`—§4.1 already warns about this) |
| import whitelist | Own state machine + `~/utils/page-lifecycle` (`onPageReady`) + `Icons/*` | Does not import any L1/L2 component: the player is a self-contained communication unit; reusing Button would tangle together the two size sets of "44×44 solid round button + 24×24 icon button" |
| Data dependencies | In-page `[data-audio-track]` markers (§1.4) | Injected via props/data; L3 does not import `~/content` (D4) |

> Why not atom/molecule: It holds 'audio element + playback state + cross-page singleton', fitting §4.3's 'cross-component / cross-page' pattern; must be an organism.

### 1.2 Why it must be outside swup's `main`

All three items verified:

1. `containers: ["main"]` of `astro.config.mjs:322` → pagination only replaces `<main id="main-content">` (`BaseLayout.astro:135 / :142`).
2. Mount point is selected **after** `#app` and `<Watermark />` (after `BaseLayout.astro:151`), i.e., outside `main` → **site identity does not change with pagination**.
3. However, `reloadScripts: true` (`astro.config.mjs:337`) causes the script to rerun on every page change, **resetting the module scope**. Therefore, a "singleton" cannot reside solely in the module scope:

> **Hard requirement**: The singleton guard must reside on the **DOM** (root node's `data-player-bound`) or `window.__sitePlayer`, not just rely on module-level `let instance`. The D-0080 comments for `src/scripts/music-player.ts:233` and `page-lifecycle.ts` in the repo have both encountered this issue.

**Rendering method**: The root node is created by the script (only created if data exists), **no SSR output**. Reason: When there is no JS / no data, the entire block must not render (§2's S0). SSR-ing an empty shell and hiding it with CSS is explicitly prohibited; this follows the existing implementation of the `/music/` in-page player (the first hard constraint in `music-player.ts`'s header comment).

### 1.3 DOM Skeleton (semantic contract)

```
aside.site-player                      ← data-state = idle | expanded | error
│ aria-label = {copy.player} ← No role on aside; aside = complementary landmark
├── audio.site-player__media ← No controls, preload="none", no autoplay, aria-hidden not needed
├── div.site-player__row--head
│ ├── button.site-player__play ← 44×44; aria-label changes with state (§4.2)
│ ├── button.site-player__toggle ← track name + artist name; aria-expanded + aria-controls
│ ├── button.site-player__mute ← 24×24; aria-pressed (true toggle)
│   └── button.site-player__close     ← 24×24；aria-label = {copy.close}
├── div.site-player__body ← when hidden, entire section not focusable (§4.6)
│   ├── input[type=range].site-player__seek   ← aria-label + aria-valuetext；min/max/value/step=any
│ └── span.site-player__time ← visible text; aria-hidden="true" (value semantics on slider)
├── div.site-player__volume ← only present when "width > 768" and volume writable
│ ├── svg (aria-hidden) ← static volume icon, no interaction
│   └── input[type=range].site-player__volume-range
└── p.site-player__status               ← role="status" aria-live="polite" aria-atomic="true"
                                           Persistent single node, only writes state transition text (§4.7)
```

**Six controls and responsibilities** (the anatomy required by the task, one-to-one mapping):

| # | Control | Element | Existence condition | Notes |
|---|---|---|---|---|
| 1 | Container | `aside` | With data | `position: fixed`，`--z-overlay` |
| 2 | Play/Pause | `button` 44×44 | Always | Name changes with state, **no need for** `aria-pressed` (§4.2) |
| 3 | Progress | `input[type=range]` | Expanded state | `aria-valuetext` = `0:42 / 3:45` |
| 4 | Volume | Mute `button` + `range` | Mute persists; `range` conditional rendering (§2.2 note) | On iOS, `volume` is read-only → keep mute only |
| 4b | Collapse/Expand | `button` (track name area) | Always | `aria-expanded` / `aria-controls` |
| 5 | Track name | Text inside track name button + artist name | Always | Not a heading element (does not enter heading outline) |
| 6 | Close | `button` 24×24 | Always | Stop playback + break stream + unmount |

### 1.4 Data contract (no preset source, define shape only)

Page outputs a **hidden marker** within `<main>`; player reads it after every `onPageReady`:

| Attribute | Required | Meaning |
|---|---|---|
| `data-audio-track` | Yes | Presence implies "audio available on this page" |
| `data-audio-src` | Yes | Audio URL. **Only absolute http(s) addresses accepted** (must match `entities.ts:659` gatekeeper); even same-origin must use full origin |
| `data-audio-title` | Yes | Track name (i18n provided by page, component does not hard-code copy, G1) |
| `data-audio-artist` | No | Artist name; if absent, collapsed state shows only track name |

Rules:

1. **No marker = no audio = 0 player nodes** (not an empty shell + `hidden`).
2. Source must be data; **any hard-coded URL inside component is a violation** (this card acceptance criterion 4).
3. Same-origin / cross-origin **not judged by component to make exceptions**: component only responsible for entering fallback state at `error`; whether playback works is decided by CSP (§7 items 1, 2).
4. Navigate to another page: marker from new page's `main`, if unreadable → `dispose()` (stop playback + remove `src` + `load()` + detach node, copy `music-player.ts`'s 'zero requests on close' three rules).

---

## 2. State matrix

### 2.1 State matrix (S0–S5 + `ended` sub-states)

| # | state | Trigger | Nodes | Visual (token) | ARIA | Data conditions |
|---|---|---|---|---|---|---|
| **S0** | No data | Page lacks `[data-audio-track]` | **Does not exist** | — | — | `audio` missing |
| **S1** | idle | Has data, never played | collapsible pill | `--space-11` high, `--radius-pill`, `--color-bg-raised` + 1px `--color-border-strong` + `--shadow-4` | Play button label `{play}：{title}`; collapse button `aria-expanded="false"` | Has source |
| **S2** | playing | `play` event | Expanded card | Card: `--radius-lg`, `--color-bg-raised` + 1px `--color-border-subtle` + `--shadow-4`; fill `--color-accent-solid` | Play button label `{pause}：{title}`; live announcement `{playing}：{title}` | Has source, `readyState ≥ 2` |
| **S3** | paused | `pause` event (not `ended`) | Expanded card | Same as S2, progress retained | Play button label back to `{play}：{title}`; live announcement `{paused}` | — |
| **S3b** | ended | `ended` event | Expanded card | Progress returns to 0, play button returns to 'Play' | Live broadcast `{ended}`; **no auto-replay** | — |
| **S4** | loading | `loadstart` / `waiting` | Expanded card | Replace play button with spinner (size `var(--space-3)`, `animation: spin` is one of the two §3.9-allowed infinite types), **button size remains unchanged** (anti-debounce) | Play button `aria-busy="true"`; live **does not** broadcast | — |
| **S5** | error | `error` event / `readyState` never met | **Collapsed into an error pill with `var(--space-11)` height** | `--color-status-danger-bg` + 1px `--color-status-danger-border` + text `--color-status-danger-fg` (8.19 / 5.63) | Live broadcast `{error}` once; retryable / closable | Source unreachable or blocked by CSP |

> **`data-state` has only three values**: `idle` / `expanded` / `error`. Table S2 / S3 / S3b / S4 all map to `data-state="expanded"`; their differences are expressed via `data-playing` and `data-busy`, which are **assertion-only** attributes. Reason: `data-state` is a layout contract (§3.3's `--player-block-size` only recognizes three heights); stuffing all 5 states into it would tightly couple CSS with the state machine.

### 2.2 Three most common mistakes

1. **S0 is not "hidden"**: `display:none`, `visibility:hidden`, and `opacity:0` are all invalid. Verification uses `document.querySelector(".site-player") === null` + zero `media` requests in the network panel (per acceptance criteria).
2. **S5 trade-off (this spec's choice)**: **Do not remove entirely; downgrade to error pill**.
   - Reason: Errors only occur **after the user clicks play**; removing the control entirely at that point means "clicked button, button vanished," leaving screen reader users without explanation (extension of N5: states must have a second channel, and "vanishing" is zero channels).
   - Cost: The pill occupies the bottom-right corner until closed or page change. Accepted—it is only `var(--space-11)` high with clear text and two exit points.
   - Alternative (rejected): Auto-retry x2 — results in repeated failures when no source exists and generates meaningless requests.
3. **S4 No Timeout**: No magic constant for "N-second failure." `stalled` may never end; the browser's own buffering UI already expresses "waiting"; actual failures will trigger `error`. Better to let the spinner spin longer than to introduce a threshold that cannot be proven from a design perspective.

### 2.3 State × Breakpoint Existence (what exists at which size)

| Element | ≤ 768 (Mobile) | > 768 (Desktop) | Basis |
|---|---|---|---|
| Play / Collapse / Mute / Close | ✓ | ✓ | Core Controls |
| Progress + Time | ✓ | ✓ | Dragging requires width; the full bar is widest on mobile |
| Volume Slider | **Do Not Render** | ✓ (and when `volume` is writable) | iOS `HTMLMediaElement.volume` is read-only; hardware keys are the existing mental model on mobile. **Determine via capability detection** (set to 0.5 and read back to see if it returns 0.5), do not use UA sniffing |
| Artist Name | ✓ | ✓ | Mobile also has 211 usable width (§3.2 formula) |

> "Do Not Render" = remove from DOM or use `hidden` attribute to remove from accessibility tree. **Prohibited** to use `display:none` and leave a slider that is still tabbable.

---

## 3. Layout and Avoidance

### 3.1 Positioning and Layering

| Item | Values (all are token expressions) |
|---|---|
| Positioning | `position: fixed` |
| Desktop `inset-inline-end` | `var(--space-4)`（16） |
| Desktop `inset-block-end` | `calc(env(safe-area-inset-bottom, 0px) + var(--space-4))` |
| Mobile `inset-inline` (both left and right) | `var(--space-3)`（12） |
| Mobile `inset-block-end` | `calc(env(safe-area-inset-bottom, 0px) + var(--space-3))` |
| **z-index** | `var(--z-overlay)`（30） |

**Rationale for z-index selection (verifiable)**: Must be above `--z-sticky`(20, Nav/TOC/Back to Top), and must be covered by `--z-modal`(50, `<dialog>`/Search) and `--z-toast`(60). 30 is the only value that satisfies both; `--z-dropdown`(10) is too low, `--z-modal`(50) is too high.

> Semantic expansion (not adding new layers, closed set remains unchanged): `--z-overlay`'s existing comment is "mask, progress bar"; this component is the third consumer—a "persistent floating layer that sits on top of other content but does not intercept full-page interaction." When merging into DESIGN §3.11, append this sentence to that line (§7 item 6).

### 3.2 Dimensions (every unit must map back to a token)

| Parts | Collapsed pill | Expanded Card (> 768) | Expanded bar (≤ 768) |
|---|---|---|---|
| inline-size | `max-content`, max `var(--layout-sidebar)` (280) | `min(var(--layout-sidebar), calc(100vw - var(--space-8)))` | Viewport − `2 × var(--space-3)` |
| Padding | `0 var(--space-2)` (no vertical padding, 44 fully for controls) | `var(--space-3)` | `var(--space-3)` |
| Line spacing | — | `var(--space-2)` | `var(--space-2)` |
| block-size | `var(--space-11)`（44） | `calc(2×space-3 + space-11 + 2×space-2 + 2×space-6)` = **132** | `calc(2×space-3 + space-11 + space-2 + space-6)` = **100** |
| Radius | `var(--radius-pill)` | `var(--radius-lg)`（12） | `var(--radius-lg)` |
| Border | 1px `var(--color-border-strong)` | 1px `var(--color-border-subtle)` | Same as desktop |
| Shadow | `var(--shadow-4)` | `var(--shadow-4)` | `var(--shadow-4)` |

**Why pill uses `border-strong` and card uses `border-subtle`**: The pill is **a control itself** (entirely clickable); its boundary must meet the 3:1 target (probe measured 4.87 / 4.02 PASS). The card boundary is just "paper edge" (§3.8 Border Ground Rule: raised surface = 1px `border-subtle` + primary shadow); control responsibilities are delegated to individual buttons inside.

**Inline composition** (calculated available width via tokens, not visual estimation):

- Collapsed pill: `280 − 2×space-2(16) − space-11(44) − 3×space-2(24) − 2×space-6(48)` → available track name **148**.
- Expanded card row1: `280 − 2×space-3(24) − space-11(44) − 3×space-2(24) − 2×space-6(48)` → available track name **140**.
- Mobile 375 viewport: `375 − 2×space-3(24, 外) − 2×space-3(24, 内) − space-11(44) − 3×space-2(24) − 2×space-6(48)` → available track name **211**.

> 140–148 is only enough for short titles with "two-line truncation" (track name + artist name, `text-overflow: ellipsis`). These values are **calculated results** (to verify sufficiency), not literals for styles. This is **intentional restraint**: full track info resides on `/music/` pages and the page itself; the overlay only handles "what is playing now."

### 3.3 Three non-negotiable avoidance rules

| # | Invariants | Criteria (QA executable) |
|---|---|---|
| V1 | **Do not overlap Back to Top button**: Rectangles must not intersect; spacing ≥ `var(--space-3)` | Intersection check of `getBoundingClientRect()` + spacing comparison, 6 states × 3 viewports |
| V2 | **Do not overlap navigation**: Must not intersect Header rectangle | Same as above (top vs bottom area; theoretically impossible to intersect, but must assert to prevent future positioning changes) |
| V3 | **Last line of body readable**: When scrolled to bottom, last line of body/footer must not intersect player | Compare rect of last `p` after `scrollTo(0, scrollHeight)` with player |

**Reference mechanism (illustrative, not deliverable code; selectors/mechanisms can be replaced as long as invariants are met)**:

```css
/* Within player's scoped <style>, use a single:global() to avoid modifying global stylesheet (N12) */
body:has(.site-player)                { --player-block-size: 0px; }
body:has(.site-player[data-state="idle"])     { --player-block-size: var(--space-11); }
body:has(.site-player[data-state="expanded"]) { --player-block-size: calc(var(--space-11) + 2*var(--space-3) + 2*var(--space-2) + 2*var(--space-6)); }
@media (width <= 768px) {
  body:has(.site-player[data-state="expanded"]) { --player-block-size: calc(var(--space-11) + 2*var(--space-3) + var(--space-2) + var(--space-6)); }
}
body:has(.site-player) #back-to-top {
  inset-block-end: calc(env(safe-area-inset-bottom, 0px) + var(--space-4) + var(--space-3) + var(--player-block-size));
  inset-inline-end: var(--space-4);
  z-index: var(--z-sticky);
}
body:has(.site-player) #app { padding-block-end: calc(var(--player-block-size) + env(safe-area-inset-bottom, 0px) + var(--space-4) + var(--space-3)); }
```

Key points:

1. `--player-block-size` is a **component local variable**, not a design token; it does not enter `tokens.json`. Each value is a sum of tokens (132 = 44+24+16+48, 100 = 44+24+8+24).
2. Back to Top button is **elevated only when player exists** → zero visual change on 400+ pages without player (hard requirement: this card is not meant to alter site-wide visuals).
3. The original `bottom: 40px; right: 30px; z-index: 100` of `#back-to-top` is **already registered drift** (X2/N8); this spec only overrides it when "player exists" and records the resulting convergence requirement in §7 item 6. **Do not modify its base value** (otherwise baseline goes red).
4. `#app`'s `padding-block-end` is V3's implementation mechanism: the overlay inevitably covers mid-viewport content; what can be guaranteed is '**the last line is not covered when scrolled to the bottom**'. That is an honest promise you can assert, whereas 'the overlay never covers any body text' is an impossible false promise.
5. `:has()` is available in the 2026 target browsers; if older engines ever need support, the fallback is 'the player itself does not rely on `:has()`; a script writes `document.body.dataset.player = state` instead' — **the invariant stays the same; the mechanism can change**.

### 3.4 Motion

| Interaction | Attribute | token | reduced-motion |
|---|---|---|---|
| Expand/Collapse | Only do `opacity` fade-in (**no height, no transform**) | `--duration-fast` + `--ease-standard` | Duration to 0 (instant switch) |
| hover / focus | `background-color`、`border-color`、`color` | `--duration-fast` | Unchanged (color transition not a transform animation) |
| Progress fill | Directly set `inline-size`, **no transition** | — | Same as left |
| spinner | `transform: rotate` + `infinite` (one of two allowed by §3.9) | `--duration-slower` + `--ease-linear` | Replace with static 'Loading' text, no spinner |

**Prohibited**: `height`/`block-size` transition (not in §3.9 whitelist), any `translate` (§3.9 hard rule 3), `backdrop-filter` (DESIGN §7 'Design-side three self-disciplines' item 1 only gave nav shell).

---

## 4. a11y contract

### 4.1 role and landmark

- Root element uses `aside` (implies `complementary`) + `aria-label={copy.player}`. **Do not add `role="region"`**: player is page supplementary content, not a main area needing landmark emphasis.
- It is **not inside `main`** (§1.2), so page navigation won't re-read it as content.
- DOM position: after `#app` and `<Watermark />` → Tab order places after footer. Trade-off: doesn't interrupt reading order; cost is many Tab presses to operate—compensated by `Esc` and collapsed state (§4.4).

### 4.2 Play/Pause: name vs `aria-pressed` (this spec's determination)

| Solution | Accessible name | `aria-pressed` | Screen reader hears | Result |
|---|---|---|---|---|
| **A (adopted)** | Changes with state: `{play}：{title}` / `{pause}：{title}` | **Not used** | 'Pause: Nocturne, button' | **Pass** |
| B (rejected) | Fixed `{play}` | `true` = playing | "Play, toggle button, pressed" | Reject |

Reason for rejecting B (not preference):

1. WAI-ARIA APG defines a toggle button as "**pressed state persists between activations**"; play/pause changes "what the element is doing", not "this button is selected".
2. B removes the verb 'Pause': screen reader users hear 'Play, pressed', and the most natural interpretation is 'this button has already been clicked and is now unclickable'—the exact opposite.
3. `aria-pressed` is reserved in this component for **true toggles** only: the mute button (`{mute}` constant, `aria-pressed` flips). This leaves exactly one implementation-side rule for "when to use aria-pressed" — no judgment needed.

> Criteria (QA): `document.querySelector("[data-player-play]").hasAttribute("aria-pressed") === false`, and `getByRole("button", { name: "暂停：<title>" })` hit after playback.

### 4.3 Progress bar

- Native `input[type="range"]`, `min="0"`, `max={duration}` (seconds; when `duration` is unknown, **the whole `disabled`** — don't use `max=0` to fake draggability), `value={currentTime}`, `step="any"`.
- Required attributes: `aria-label={copy.seek}`, `aria-valuetext="{m:ss} / {m:ss}"` (screen reader announces "0:42 / 3:45", not "42").
- `aria-valuenow` is provided by native `value` (**the custom `role="slider"` route requires hand-writing the three `aria-valuenow/min/max` items**; this spec recommends the native control — keyboard semantics for free).
- Visible time text `aria-hidden="true"`: value semantics live only on the slider, so the same information isn't announced twice.
- **`timeupdate` (~4Hz) never goes into a live region**.

### 4.4 Keyboard

| Key | Focus on | Behavior |
|---|---|---|
| `Tab` / `Shift+Tab` | — | In order: play → track name (collapse/expand) → mute → close → progress → volume; **use only the native focus order, no positive `tabindex` values** |
| `Enter` / `Space` | Any `button` | Native activation |
| `←` / `→` | Progress | `∓5s`; `Home` / `End` = start / end |
| `←` / `→` | Volume | `∓5%` |
| `Esc` | Any player control | **Collapse to pill** (no close, no stop). Closing only via the explicit "Close" button |
| `Esc` | Collapsed pill | No action (does not hijack the page's Esc) |

`5s` / `5%` are **behavioral constants, not visual tokens** (§3.6 only governs spacing). Written here for decidability; if the implementation changes to 10s, this section must be updated at the same time.

### 4.5 Focus ring and pointer targets

- All focusable elements: `outline: 2px solid var(--color-ring-focus); outline-offset: 2px` (G4, appear in pairs; **do not use `box-shadow` to build the ring**).
- Ring on card background: **6.75 / 4.02** (≥3:1 PASS, §8 probe A table).
- Pointer targets: play key 44×44 (`--space-11`, primary action); collapse/mute/close 24 (`--space-6`) ×44 (line height); progress and volume sliders 24 high (`--space-6`), visible track 4 (`--space-1`), thumb 16 (`--space-4`).

### 4.6 Expand/collapse and `hidden`

- Collapse/expand button: fixed DOM, only toggles `data-state` + controlled region `hidden`, **does not destroy controls** (destroying drops focus to `body`, keyboard users cannot get it back).
- Regions that are `hidden` are not focusable (native behavior); **must** add a `[hidden]{display:none}`, otherwise the component's own `display:flex` overrides the UA's `display:none` (the most likely a11y bug in this component).
- `aria-controls` points to the controlled region's `id`; when collapsed, focus stays on the collapse button.

### 4.7 Screen reader announcement strategy (no duplication on swup page transitions)

**Fact**: `accessibility: true` → @swup/a11y-plugin 5.2.1 already announces `Navigated to: {title}` on every page transition and resets focus to `body` (P6). Therefore:

| # | Rules | Why |
|---|---|---|
| R1 | The player **does not announce the page title**, does not write to the live region in `astro:page-load` / page transition callbacks | would stack with @swup/a11y-plugin's page transition announcement (P6) into two sentences |
| R2 | The live region is a **persistent single node** (outside `main`), not rebuilt on page transitions | Only DOM insertion triggers announcements; stable node = silent page transitions |
| R3 | Only write **state transition** text: `{playing}：{title}` / `{paused}` / `{ended}` / `{error}` | Writing `timeupdate` = one sentence every 250ms, page unusable |
| R4 | Compare against existing text before writing; **if identical, do not write** | Duplicate `play` events and `waiting→playing` jitter cause double announcements |
| R5 | Do not use `role="alert"` / `aria-live="assertive"` | Playback is user-initiated and should not interrupt the current speech; see the analogous judgment in §5.6.11 |
| R6 | Page transition to a page without audio → `dispose()`, **do not announce "player closed"** | That gets preempted by the immediately following page-change announcement and is just noise. |
| R7 | `aria-busy="true"` is attached to the play button only while loading and removed the moment loading ends (no duration) | A long `busy` makes screen readers hold off speech |

> If the PO wants Chinese page-change announcements (the plugin defaults to English), that is site-wide a11y config (`announcements.visit`), **out of scope for this card**.

### 4.8 Decidable checklist (QA: PASS / FAIL per item)

| # | Criterion | Method | Pass criteria |
|---|---|---|---|
| A1 | No-data page: 0 nodes, 0 audio requests | DOM query + network panel | `.site-player` count 0; no `media` requests |
| A2 | Play button label flips with state. | `getByRole("button", { name })` | Hits `{play}：{title}` then `{pause}：{title}`. |
| A3 | Play button **has no** `aria-pressed` | `hasAttribute` | false |
| A4 | Mute button `aria-pressed` toggles, name unchanged | Attribute snapshot ×2 | `false→true` and `aria-label` are identical |
| A5 | Progress bar: all four semantic attributes present | Read `role`/`aria-valuemin`/`aria-valuemax`/`aria-valuenow`/`aria-valuetext` | All non-empty; `valuetext` matches `^\d+:\d{2} / \d+:\d{2}$` |
| A6 | Fully keyboard reachable + focus ring visible | Tab sequence + `getComputedStyle(outline)` | 6 desktop / 5 mobile controls receive focus in order; `outline-width == 2px`, `outline-color` = ring-focus |
| A7 | `←/→` ±5s on progress | Keyboard script | `currentTime` changes in 4.5–5.5s |
| A8 | `Esc` collapses and keeps playing | Keyboard + `paused` state | `data-state=idle` and `audio.paused === false` |
| A9 | reduced-motion: no movement, no transitions | `emulateMedia({reducedMotion:"reduce"})` + `getComputedStyle` | `transition-duration == 0s`; no `transform` changes |
| A10 | No repeated announcements on page change | Monitor the live region's `MutationObserver` + 3 page changes | Player live region stays `mutations == 0` throughout (except media events) |
| A11 | Page changes do not steal focus | After a page change, `document.activeElement` | `=== body` (plugin behavior), not any element inside the player |
| A12 | All icon buttons have accessible names | axe `button-name` | 0 violation |
| A13 | State not conveyed by color alone | Manual + axe `color-contrast` | Play/pause icon shapes differ; error state has icon + text; axe 0 serious |
| A14 | No autoplay | DOM attributes + events | `<audio autoplay>` absent; no `play()` calls during initial render |
| A15 | Pointer target size | `getBoundingClientRect` | All buttons ≥24×24; play button = 44×44 |
| A16 | Volume slider absent from accessibility tree on non-writable devices | Capability detection injection + `hidden`/DOM count | 0 slider nodes or slider nodes with `hidden` |
| A17 | Touch hit detection does not rely on hover | `@media (hover:hover)` Check stylesheet | All hover rules are inside the media query |
| A18 | Text contrast | See §8 Probe A table | 0 FAIL |

---

## 5. Visual regression baseline

### 5.1 Matrix (3 viewports × 2 themes × 5 states)

| Viewports (reuse the three tiers from `pages.visual`, 375/768/1280) | Theme | state | Assertion focus |
|---|---|---|---|
| 375 (mobile; see §5.4 for safe-area items) | light / dark | `hidden` (S0: no data), `idle`, `playing`, `paused`, `error` | Bottom bar uses mobile height (§3.2 calc 100), left/right `var(--space-3)`, pill does not cover back-to-top |
| 768 (breakpoint boundary) | light / dark | Same as above | Form switch across boundary (≤768 is bar, >768 is card): **768 reads as mobile** |
| 1280 (desktop) | light / dark | Same as above | Card width `var(--layout-sidebar)`, bottom-right `var(--space-4)`, 3 lines (§3.2 calc 132) |

- **Three required test states** (task wording): `hidden` / `idle` / `playing`. `paused` / `error` included as well (near-zero cost, and they are part of the §2 contract).
- The theme pins this down with the existing `pages.visual` approach (`data-theme` + `html.dark` dual-write; writing only `data-theme` does not trigger the `html.dark` rule—`pages.visual.spec.ts:104-110` already has a comment).

### 5.2 File naming and output

| Z-index | Path | Description |
|---|---|---|
| Element-level (stable form) | `e2e/__screenshots__/design-organism/site-player-<state>-<theme>-<width>.png` | Screenshot the player bounding box (`clip` to root rect), **capture only the element**, avoid page noise; use the three 390/768/1440 tiers of `design-atoms` for the viewport. |
| Page-level (occlusion check) | `e2e/__screenshots__/pages{,-linux}/<page>-player-<state>-<theme>-<width>.png` | Follow `pages.visual`'s dual-baseline convention of 375/768/1280 and macOS + `-linux` |

Need both sets because they are two assertions: element-level proves **it looks right on its own**, page-level proves **it doesn't cover other elements**. For screenshots, pin `currentTime` to 30s and use a fixture constant for `duration` to avoid false failures from progress pixel jitter; trigger the `error` state with a **same-origin 404 path** fixture (no cross-origin needed; doesn't touch CSP).

### 5.3 Non-pixel assertions (must run with screenshots)

1. Three rectangle invariants for V1 / V2 / V3 (§3.3).
2. Horizontal overflow ≤ 1px (existing assertion from `pages.visual.spec.ts`, including the `KNOWN_OVERFLOW` mechanism).
3. axe: `color-contrast`, `button-name`, `aria-allowed-attr`, `aria-valid-attr-value` all 0.
4. `data-state` and `<audio>.paused` stay in sync (prevents 'playing icon with stopped audio').

### 5.4 Two items that can only be verified manually (state clearly; don't pretend they're automated)

| Item | Why they can't be automated | How to verify |
|---|---|---|
| iOS Safari bottom safe area | `env(safe-area-inset-bottom)` is non-zero only on real devices (notch/Dynamic Island + `viewport-fit=cover`); always 0 on Chromium desktop | Real device portrait: bar bottom edge = `var(--space-3)` above the safe area, not covered by the Home indicator |
| VoiceOver / TalkBack announcements | No reliable automated screen-reader assertions | Walk through §4.8's A2/A4/A5/A10/A11/A13 item by item |

---

## 6. token whitelist / prohibitions / dependencies / budget

### 6.1 Consumed tokens (whitelist; anything beyond is a violation)

- **Color**: `--color-bg-raised`, `--color-bg-muted`, `--color-border-subtle`, `--color-border-strong`, `--color-fg-heading`, `--color-fg-default`, `--color-fg-subtle`, `--color-accent-solid`, `--color-accent-solid-hover`, `--color-fg-on-accent`, `--color-ring-focus`, `--color-overlay-hover`, `--color-status-danger-{fg,bg,border}`
- **Metrics**: `--space-1 / 2 / 3 / 4 / 6 / 8 / 11`, `--radius-lg`, `--radius-pill`, `--shadow-4`, `--layout-sidebar`, `--text-xs`, `--text-sm`, `--font-sans`, `--font-mono`, `--font-weight-medium`, `--leading-snug`, `--tracking-wide`
- **Motion**: `--duration-fast`, `--duration-slower`, `--ease-standard`, `--ease-linear`
- **Layers**: `--z-overlay`, `--z-sticky`
- **Breakpoints**: `--bp-md` (= 768; write the `768px` literal inside `@media`, §3.10 rule 2)

**Literal whitelist** (G3): `0`, `1px` (hairline/border), `2px` (focus ring), percentages, `auto`, `env(safe-area-inset-bottom, 0px)`. Any px/rem beyond these = violation.

### 6.2 Component-specific prohibitions

1. Rendering an empty shell when there is no data; using CSS hiding instead of not rendering.
2. `autoplay`; `play()` without a user gesture.
3. `role="alert"` / `assertive`; writing `timeupdate` into a live region.
4. Play/pause uses `aria-pressed` (§4.2).
5. `backdrop-filter`, frosted glass, gradients.
6. Scrolling captions / marquee / long-title ticker (§3.9 + reduced-motion).
7. Icon buttons without `aria-label`; ✕ has only an icon, no name (N4).
8. Any hex / `rgb()` / color name / `z-index` literal / `[data-theme]` checks (N1, N2, N8, N9).
9. Third-party audio libraries (`howler` / `plyr` / `media-chrome`...) — task constraint + §7 "new runtime dependencies = 0".
10. Expanding the floating player into a music platform: playlists, lyrics, sharing, playlist switching. **The boundary of M8-4 is "one track + six controls".**
11. Hard-coded copy in components (G1) or hard-coded URLs (§1.4).
12. On the `/music/` page, audio **plays at the same time** as the in-page player (§7 item 5 is pending; choose one before implementation).

### 6.3 Dependencies and budget

| Item | Value |
|---|---|
| Dependency | `~/utils/page-lifecycle` (`onPageReady`), `Icons/*`; **no third-party** |
| JS | Gate script (checks `[data-audio-track]`) **≤ 0.5KB gz**; player chunk (dynamic `import()`) **≤ 4KB gz**; pages with no data **gate only** |
| New fonts | 0 |
| New global stylesheet rules | 0 (all in component scoped `<style>`; cross-component contact via `:global()`, N12) |
| Budget registration | §7 "Every new component defaults to 0 bytes" → this component is an **exception**; it must be registered into `DESIGN.md` §7 and §6.2 at the M8-0 review (§7 item 7) |

---

## 7. Open items pending M8-0 review (**if any item is unresolved, implementation must not begin**)

| # | Open item | Current | Impact on this spec | Who decides |
|---|---|---|---|---|
| 1 | **Audio source and licensing** | D-0153: 0 sources, no licensing → BLOCKED | Decides the origin of `data-audio-src`; with no source, this spec goes fully dormant (0 nodes) | PO |
| 2 | **Same-origin vs cross-origin** | Same-origin means zero CSP changes (P2); cross-origin will be blocked | The cross-origin route makes the `media-src` change in `t_dc2f7a8b` a hard prerequisite; **this spec makes no assumptions for cross-origin** | PO |
| 3 | **CSP placement** | Only in the meta component (P3); `_headers` has no CSP | The `t_dc2f7a8b` card states "Cloudflare Pages `_headers`", which does not match reality; fix per D-0153 item 4 | blog-ops / PO |
| 4 | **Data entry point** | Recommend "page-level `[data-audio-track]`, not rendered site-wide by default" | If switched to "site-wide single track (config)", every page renders the pill, and §3.3's V3 and §5's baseline matrix must be redone | blog-platform |
| 5 | **Relationship with the `/music/` in-page player** | The in-page player already exists and is lazy-loaded (P9) | Pick one: ① no floating player on `/music/` pages (recommended, zero double-audio risk); ② retire the in-page player (larger change surface) | blog-design + blog-platform |
| 6 | **z-index / back-to-top convergence** | `#back-to-top` is a `100` literal (P10, X2/N8 drift) | This spec only covers the case where the player exists; whether to also converge its base value to `--z-sticky` needs a separate decision (touches the baseline) | blog-design (before the M8-4 implementation card) |
| 7 | **JS budget exception** | §7 default: "0 bytes per new component" | Must register in §7 / §6.2: "Player exception: gate ≤0.5KB + chunk ≤4KB" | blog-design + PO |
| 8 | **Spec merged into DESIGN §5.7** | This document stands alone (§0.2) | Merge = DESIGN bump to 1.2.0 + `tokens.json` sync bump (same PR) | blog-platform + blog-pm |
| 9 | **Copy i18n keys** | Site 10 locales (§1.2) | Requires **13 keys** for `copy`: `player` / `play` / `pause` / `seek` / `volume` / `mute` / `close` / `collapse` / `expand` / `error` / `playing` / `paused` / `ended` | blog-platform |
| 10 | **`DESIGN.md` §3.4.7 accent row drift vs `tokens.json` + `bg-raised` dark mode support** | See §8.2; decision card `t_72873bbc` opened (blog-pm) | All values in this document follow Appendix C actual runs, unaffected by drift; `bg-raised` dark mode conclusion (only `fg-subtle` / `border-strong` usable) must merge into DESIGN §3.8/§3.4.7 | blog-pm (decision) → blog-design (documentation) |

---

## 8. Evidence

### 8.1 Contrast (actual run, reproducible)

```
python3 scripts/probe-player-contrast.py ../../WebSiteCode/zcblog-v2/src/styles/tokens/tokens.json
```

**A · Combinations consumed by this spec** (contract rows; 0 FAIL)

| Combination | light | dark | Threshold | Result | Purpose |
|---|---|---|---|---|---|
| fg-heading / bg-raised | 17.09 | 12.42 | ≥4.5 | PASS | Track name |
| fg-default / bg-raised | 9.39 | 8.27 | ≥4.5 | PASS | Body-level icons / time text |
| fg-subtle / bg-raised | 4.87 | 5.39 | ≥4.5 | PASS | Artist name / duration / volume label |
| ring-focus / bg-raised | 6.75 | 4.02 | ≥3.0 | PASS | Focus ring on card background |
| border-strong / bg-raised | 4.87 | 4.02 | ≥3.0 | PASS | Collapsed pill control boundary |
| accent-solid / bg-raised | 6.75 | 4.02 | ≥3.0 | PASS | Progress/volume fill, play button solid background |
| fg-on-accent / accent-solid | 6.75 | 5.15 | ≥4.5 | PASS | Play button icon |
| status-danger-fg / status-danger-bg | 8.19 | 5.63 | ≥4.5 | PASS | Failure state copy |
| border-subtle / bg-raised | 1.26 | 1.07 | — | INFO | Card hairline (decorative, §3.8 Border Ground Rule) |

**B · Why these tiers (selection rationale, not a contract)**

| Text | bg-raised | bg-surface | bg-muted | bg-sunken |
|---|---|---|---|---|
| fg-heading | 17.09 / 12.42 | 17.09 / 14.57 | 14.66 / 13.44 | 15.45 / 13.12 |
| fg-default | 9.39 / 8.27 | 9.39 / 9.69 | 8.05 / 8.94 | 8.49 / 8.73 |
| fg-muted | 4.87 / **4.02 ⚠** | 4.87 / 4.71 | **4.18 ⚠** / 4.34 | 4.41 / 4.24 |
| fg-subtle | 4.87 / 5.39 | 4.87 / 6.32 | **4.18 ⚠** / 5.83 | 4.41 / 5.69 |

| Border | bg-raised | bg-surface | bg-muted | bg-sunken |
|---|---|---|---|---|
| border-default | 3.19 / **2.59 ⚠** | 3.19 / 3.04 | **2.74 ⚠** / 2.81 | 2.88 / 2.74 |
| border-strong | 4.87 / 4.02 | 4.87 / 4.71 | 4.18 / 4.34 | 4.41 / 4.24 |

This is the full rationale in §6.1 for "secondary text uses `fg-subtle` rather than `fg-muted`" and "control borders use `border-strong` rather than `border-default`": **On `bg-raised`, both `fg-muted` and `border-default` fail the contrast threshold in dark mode**. The existing `/music/` in-page player uses exactly these two (`music.css:218-231`), an existing defect — card `t_d7633c4f` (blog-fe) is already open to fix it; the token-side contract issue is in `t_72873bbc` (blog-pm). New components **must not repeat** this combination.

### 8.2 Calculation basis mismatch with `DESIGN.md` §3.4.7 (must be explicit)

The accent-related rows in the `DESIGN.md` §3.4.7 table (`fg-link`, `fg-on-accent`, `ring-focus`, `status-danger-*`) **previously mismatched** current `tokens.json` calculated values (e.g., table listed `fg-on-accent / accent-solid` as 4.66; actual run: 6.75). They were computed against the old brand red, while §3.3.3 / §1.4 and `tokens.json` are already `accent-500 = #a6331b` (D-0148)—the table was not recalculated. **This drift was fixed on 2026-11-10**: t_78e662c8 recalculated the nine §3.4.7 rows per Appendix C (D-0157); t_03abe89d cleared the same stale numbers across §3.14.4 and §5.6.x. This section is kept as a historical record.

Handling in this spec: **All values follow actual runs under the Appendix C basis** (probe output reproducible), and this drift is logged as §7 item 10. No design conclusion changes—the combinations used here PASS under both bases.

### 8.3 Spec self-check (against four task acceptance criteria)

| Acceptance criteria | Fix location | Result |
|---|---|---|
| Includes 5 items (anatomy / state matrix / layout avoidance / a11y / visual baseline) | §1 / §2 / §3 / §4 / §5 | PASS |
| Every visual value is traceable to DESIGN/token | §3.1–3.2, §3.4, §4.5, §6.1: all token expressions; only whitelisted literals are allowed (`0/1px/2px/%/auto`) | PASS |
| Each a11y checklist item is assessable | §4.8 A1–A18 (each row includes method and pass criteria) | PASS |
| No hard-coded values based on unapproved preconditions | §1.4 no source; §2.2 S5 provides the trade-off; §7 10 open items annotated individually; no URL, no CSP assertion, no origin | PASS |

**What was not done** (to avoid downstream misinterpretation): did not modify `DESIGN.md`, did not modify `tokens.json`, did not modify `src/`, did not produce any implementation snippets, did not select an audio source for the player.

---

## 9. Relationship to existing implementation (first diff list for the implementation card)

| This spec | Closest existing implementation | Differences (required implementation changes) |
|---|---|---|
| `SitePlayer` (organism, global floating) | `scripts/music-player.ts` (in-page, builds DOM on click) | New component; **do not reuse** the in-page player's DOM structure (it lacks progress/volume/collapse semantics), only reuse the three "close stops the stream" conventions |
| Play/pause single key + name flip | In-page only has the browser-native `<audio controls>` | Custom controls (native controls cannot meet §4's token and announcement contract) |
| Progress/volume | None (delegated to native controls) | New; `aria-valuetext` must be present |
| No data, no render | Don't build `<audio>` when in-page `audio` is missing | Same approach, lifted to "don't build the whole block" |
| Collapsed pill | In-page is "close means unmount" | Floating layer needs collapse, not unmount (keeps playing) |
| `z-index: var(--z-overlay)` | `#back-to-top` is `z-index: 100` | Needs §3.3's overlay rules + item 6 of §7 |
| Status color failure state | `music.css:326-329` uses `status-danger-border/bg` | Consistent; info uses `status-danger-fg` (8.19 / 5.63) |
