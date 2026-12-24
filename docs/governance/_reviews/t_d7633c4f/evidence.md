# t_d7633c4f · `/music/` in-page player on `bg-raised` dark contrast convergence

Date: 2026-11-10 · Execution: blog-fe · Commit: `46335c2` (local main, not pushed)

---

## 1. Changes (colors only, no structure/spacing/font size changes)

| Location | Attribute | Before | After | Basis |
|---|---|---|---|---|
| `.music-player__label` | `color` | `--color-fg-muted` (4.87 / **4.02**) | `--color-fg-subtle` (4.87 / **5.39**) | 1.4.3 Text ≥4.5 |
| `.music-player__body` | `border` | `--color-border-default` (3.19 / **2.59**) | `--color-border-subtle` (1.26 / 1.07) | §3.8 decorative paper edge (exemption filed), D-0158 |
| `.music-player__close` | `border` | `--color-border-default` (3.19 / **2.59**) | `--color-border-strong` (4.87 / **4.02**) | 1.4.11 Control borders ≥3.0 |

("light/dark" in table. Probe spec = `scripts/probe-player-contrast.py`, same as DESIGN Appendix C.)

**Specify which of the two border types is used in each case:**

- `.music-player__body` panel outer border = **decorative hairline** ("paper edge" in §3.8 Border Ground Rule).
  It only signals "this is a sheet of paper" and does not take on "control identification", so it maps to `border-subtle` and logs an exemption.
  (1.26 / 1.07, no 3:1). The original `border-default` was the wrong tier: that token's duty is
  "identifying controls" (3.04 / 3.32 on canvas), but on `bg-raised` it drops to 2.59, failing even its own contract.
- The capsule stroke of `.music-player__close` = **true control boundary**. The button's own background is `bg-surface`,
  only **1.17** apart from the card's `bg-raised`; the stroke is its only "I can press this" cue → must be ≥3:1, use `border-strong`.

D-0158 (blog-pm, 2026-11-10) elevated this to a system rule: `bg-raised` for secondary text is always `fg-subtle`,
Control boundaries are always `border-strong`. This card's in-place patch matches that exactly; no rework.

## 2. Three existing defects exposed only by scanning the panel (fixed in the same batch)

Original tests ran axe only in the **closed state** — at that point, the `.music-player__body` node was not yet on the page,
so the following three were never caught by a scan (this is the mechanism that let 4.02 / 2.59 survive to today):

| Location | Symptom | Fix | Post-change values |
|---|---|---|---|
| `.music-player__link` | 1.4.1: Inline links distinguished by color only (DESIGN §Link explicitly requires "persistent underline") | Underline is now persistent, no longer hover-only. | — |
| `.music-player__link` | 1.4.3: `fg-link`(accent-400) on `bg-raised`: dark **4.02** | Body text color + accent underline (system has no "link text on raised" tier; the prior tier accent-300 is occupied by `fg-link-hover`) | 9.39 / **8.27** |
| `.music-player[data-music-player-state="error"] .music-player__label` | Error state background changed to `status-danger-bg`, light variant in `fg-subtle` only **3.86** | Error state tag reverts to `fg-default` | **7.44** / 9.15 |

> The second item is for the token side to decide: whether to add a `link-on-raised` level, see t_72873bbc.
> This card does not touch `tokens.json` / `DESIGN.md`.

## 3. Verification (actual run, reproducible)

### 3.1 Probe (added D/D2 sections, reads `music.css` actual consumed tokens)

```
$ python3 scripts/probe-player-contrast.py <repo>/src/styles/tokens/tokens.json
D · Landing validation (/music/ inline player music.css)
| .music-player__label            | color  | fg-subtle     | bg-raised | 4.87 | 5.39 | ≥4.5 | PASS |
| .music-player__close            | border | border-strong | bg-raised | 4.87 | 4.02 | ≥3.0 | PASS |
| .music-player__notice           | color  | fg-default    | bg-raised | 9.39 | 8.27 | ≥4.5 | PASS |
| .music-player__link             | color  | fg-default    | bg-raised | 9.39 | 8.27 | ≥4.5 | PASS |
| .music-player__body             | border | border-subtle | bg-raised | 1.26 | 1.07 |  —   | INFO exempt |
| .music-player[...="error"] __label | color | fg-default   | status-danger-bg | 7.44 | 9.15 | ≥4.5 | PASS |

D2 · Forbidden combos (presence = FAIL)
| __body  | border | border-default | OK (now border-subtle) |
| __label | color  | fg-muted       | OK (now fg-subtle)     |
| __link  | color  | fg-link        | OK (now fg-default)    |
| error __label | color | fg-subtle   | OK (now fg-default)    |

FAIL row count = 0 (exit 0)
```

**Why add section D**: The three sections of A/B/C read `tokens.json`; changing components won't make the ⚠ in table B for
`fg-muted / bg-raised` disappear—that's token-side bookkeeping (t_72873bbc). Card acceptance requires
"code no longer consumes these two combination sets", so section D parses CSS declarations directly and recomputes.
Negative verification: run a pass of the temporary CSS with both places reverted → `FAIL 行数 = 5, exit 1` (checks it isn't a no-op).

### 3.2 Axe (added panel test case)

`e2e/pages-music.spec.ts` Add `5b`: scan no-source state + error state × light/dark once each
(Scope `[data-music-player-mount]`; `violations` and `incomplete` must both be empty.)

```
$ playwright test e2e/pages-music.spec.ts -g "axe music"
4 passed # axe music light / dark (closed, existing) + axe music player panel light / dark (new)
[axe] player panel light: no-source + error both 0 violations / 0 incomplete
[axe] player panel dark: no-source + error both 0 violations / 0 incomplete
```

`incomplete` also asserts empty — rows where axe cannot determine color (e.g., gradient backgrounds) won't silently slip through.

### 3.3 Behavior regression

`关闭态 0 请求` / `点『试听』才加载 chunk + Esc 归还焦点` / `有源条目 1 次音频请求` /
`overflow`/`契约`/`h1`/`证据截图` all pass, only failure was
`关闭后不该再产生请求` (`requests.length` 51 → 54). Standalone script reproduction confirmed those 3 requests are
**page-level** fetch for `/rss.xml` and `/sitemap-0.xml` (unrelated to the player; late on the 2/3 reproduction),
Running this test alone always passes — an existing flaky assertion, not caused by the color change.

`空数据可构建` test failed in the same run: `dist/.prerender/assets/*.js` was affected by **concurrent sibling card's astro build**
Overlay (multiple cards running on same worktree). Unrelated to this card's changes, logged in card as shared worktree contention issue.

### 3.4 gates

`verify-atoms` / `verify-component-inventory` / `verify-doc-drift` / `verify-surface-tokens` /
`verify-entities` / `verify-package-boundary` / `verify-overlay` / `verify-icon-sprite` → **8/8 OK**。

Two reds not from this card:

- `verify-atom-docs`: missing `dist/design/atoms/skeleton/index.html` — shared `dist/` is being rebuilt by a sibling card; artifacts incomplete.
- `check-tokens`: `DESIGN.md` snapshot md5 is stale (source of truth was just changed by D-0158; repo snapshot not resynced) — token-side issue.

### 3.5 visual diff

Panel element screenshots (1440 width @2x, 2186×322), pre- vs post-change pixel-by-pixel comparison (threshold ±2/channel):

| Theme | Diff pixels | Proportion |
|---|---|---|
| light unsourced state | 12 447 / 703 892 | **1.768 %** |
| dark unsourced state | 13 484 / 703 892 | **1.916 %** |

Differences limited to: 1px card outer border, close button pill outline, `正在播放` tag, link underline.
Zero layout shift (font size / spacing / structure unchanged, `:3600` inline height unchanged).
**Zero visual change** in light mode for `fg-muted → fg-subtle` (same as `paper-600`), all light diffs from two borders + underline.

Screenshots (same directory):

- `panel-light-before.png` / `panel-dark-before.png` — before change
- `final-panel-light-nosource.png` / `final-panel-dark-nosource.png` — after change
- `final-panel-light-error.png` / `final-panel-dark-error.png` — error state after change

**Known visual trade-offs**: Card border in dark mode reduced from `border-default`(#616876, 2.59) to `border-subtle`(#2a2e38, 1.07),
The paper edge relies almost solely on "surface luminance delta + radius" to signal hierarchy (`bg-raised` vs `bg-canvas` = 1.28).
This is the already-recorded tradeoff for §3.8 / §3.14.4: decorative 1px has no threshold, elevation in dark mode is expressed by
`border + 亮度差`. If the design requires "overlays in dark mode must have a visible border", that requires a new
"decorative border for raised" tier, a token-side decision (t_72873bbc), out of scope for this card.

## 4. Nothing done

- Do not change `tokens.json` / `DESIGN.md` (token side = t_72873bbc).
- Do not change `--color-status-danger-border` in the error state (decorative; 1.5–2.1 is a registered exemption).
- Do not change visible structure, spacing, font size, DOM, JS.
- Do not push (PO boundary); commit only to local main: `46335c2`.
