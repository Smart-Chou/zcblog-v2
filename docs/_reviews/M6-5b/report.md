# M6-5b · Redirect guard single-page visual (redirect_guard)

- Card: `t_b6795919` (blog2 board), parent card `M6-5a` (for serial sorting)
- Selection: `selection.md` §4.25 — Desktop `redirect_guard_modal` + Mobile `redirect_guard`, **shell swap only**
- Modified source files (3 files, exactly at the card limit):
  - `src/pages/redirect.astro` (rewrite: structure + state machine + inline script)
  - `src/styles/redirect.css` (rewrite: all rules moved into `.rg` scope)
  - `e2e/pages-redirect.spec.ts` (new)
- Untouched: `404.astro` / `404.css` / `components.css` / `base.css` / `overlays.css` / content schema / palette / dependencies / i18n data files

## 1. What was done

### One DOM, two breakpoints

| Breakpoints | Form | Structure |
| --- | --- | --- |
| ≥641 (incl. 1024 / 1440) | `redirect_guard_modal` | Toolbar (status dot + `Security Guard // Outbound Redirect` + `Esc` keycap + close key) → shield/warning title row + `外部跳转` capsule → target parse card (URL bar + copy + protocol/DOMAIN/REL three facts) → 3 standalone roam declarations → status row (`aria-live`) → action row (left "Stay on site" / right solid red clay CTA + countdown chip) → router footer |
| ≤640 | `redirect_guard` | Same DOM narrowed: title block centered, fact list single-col, action row `column-reverse` full-width (primary CTA on top), English parenthetical hidden, footer wraps |

Zero bitmaps, zero internal scroll, zero overlays (guard is page-level dialog, page itself scrolls).

### Protocol: retained clause by clause, no judgment logic changed.

- `?url=` **base64url decode** (`-`→`+`, `_`→`/`, pad `=`), `//` prefix pad `https:`
- **Blocklist first → allowlist second** (`["*.taobao.com", "*.jd.com"]`; allowlist = `site.domains` + wildcards + `github.com` / `astro.build` / `vercel.com` / `t.me`)
- Allowlist hit → **5s countdown then `location.replace`**; blocklist → CTA `disabled` + copy `禁止跳转`; neither → clickable but no auto-nav (original behavior)
- **Parse failure → exit open state**: `data-overlay` / `role` / `aria-*` zeroed, fallback to fallback panel (M2-5 contract unchanged, legacy gate still green)
- Existing `contextmenu` / `F12` anti-debug listeners preserved (existing security behavior, not changed)

### New additions (all within "visual + interaction shell" scope)

1. **State machine** `data-state`: `guard` (default) / `safe` (allowlist) / `warn` (unverified) / `danger` (blocklist) / `error` (parse failure) / `dismissed` (user cancel). Colors driven solely by state, all via `--color-status-*` semantic tokens.
2. **Keyboard cancel**: `Esc` equals close key → stop timer, exit open state, show cancel panel, **focus restore** to "Back to Home" (`#rg-fallback-home-dismissed`). Error state likewise restores to `#rg-fallback-home`.
3. **Copy target address**: `navigator.clipboard.writeText` (copies text in-page only, does not render `<a>` pointing to target site — no new external link interception bypass).
4. **Three real facts** replace fictional items in the design: protocol (HTTPS/HTTP, from `new URL().protocol`), DOMAIN (`hostname`), REL (`nofollow · noopener`). No forged "certificate authority issued / TLS 1.3 / VERIFIED" conclusions that cannot be verified; verdict card uses only `待解析 / 已验证 / 黑名单 / 未验证 / 解析失败`.
5. **Zero JS fallback**: title, lede, 3 statements, "stay on site" link, `<noscript>` note are all SSR content; CTA carries `hidden`, removed only after JS takes over — no dead buttons.

## 2. Verification (real execution)

```bash
corepack pnpm run build:ci
corepack pnpm exec playwright test e2e/pages-redirect.spec.ts --reporter=line
```

| Item | Results |
| --- | --- |
| `build:ci` | **pass** · 477 pages · `dist/redirect/index.html` 56,286 B |
| This card spec | **20 passed** (12 criteria + 8 evidence screenshots) |
| Horizontal overflow 1440 / 1024 / 390 × light/dark | **0 px** all |
| axe (wcag2a/aa + 21a/aa + 22aa, scope `.rg`) | **0 violations** (light and dark), fallback state tested separately also 0 |
| `prefers-reduced-motion: reduce` | Running animations **0** |
| Legacy gate `e2e/overlays.spec.ts` (3 redirect guards) | **3 passed** — includes `[data-overlay]` closed state 0 nodes, `axe serious=0 incomplete=0` (light/dark), open pulls no extra overlay resources |
| Zero JS (`javaScriptEnabled: false`) | Title / lede / 3 statements / `#rg-stay` (`href="/"`) / noscript note all present, CTA hidden |
| Blocklist | `#jump-button` disabled, verdict card "blocklist", `data-state="danger"` |
| Parse failed | `[data-overlay]` count 0, fallback panel visible, title bar still has text (no blank screen), CTA hidden |
| Esc | `data-state="dismissed"`, focus `#rg-fallback-home-dismissed`, still at `/redirect/` after 6s wait (table stopped) |

Evidence screenshots (`docs/_reviews/M6-5b/screens/`):

- `redirect-light-{1440,1024,390}.png`, `redirect-dark-{1440,1024,390}.png` (normal guard state)
- `redirect-error-light-1440.png` (parse failure fallback)
- `redirect-dismissed-light-1440.png` (Esc cancel + focus restore)

## 3. Two pitfalls encountered (fixed, more useful here than in commit)

1. **Infinite loop animation trips M2-5 gate.** `overlays.spec.ts` calls `Animation.finish()` on all animations in `[data-overlay]` subtree, but infinite-iteration animation `finish()` throws `InvalidStateError`. Breathing animation for status dot removed, replaced with static solid. Guard page 'alive' signal not worth a gate.
2. **`×` and `←` text glyphs flagged `incomplete` by axe.** `color-contrast: .rg__stay-arrow` (glyph weight/background miscalc) + `label-content-name-mismatch: #rg-close` (visible text `×` not in `aria-label`). Both replaced with existing sprite icons (`tabler:x` / `tabler:chevron-left`), icons not in text layer, both violations gone. Legacy gate requires `incomplete=0`, stricter than serious.
3. Icons must come from **generated sprite**: `scripts/generate-icons.js` produces `src/components/Icons/index.ts` and `public/icons.svg`, both outside this card's 3-file boundary, so initial `tabler:shield-check` / `tabler:world-search` rendered as `?` (visible in screenshots). Switched to included `tabler:alert-triangle-filled` / `tabler:world`, now works.

## 4. Deviations and undone items (PO decisions kept here)

- **'24h skip re-prompt' checkbox not implemented.** Both designs have it, but implementation requires localStorage trust list — security policy change, out of card scope.
- **Mobile 'no auto-redirect' not changed.** selection §4.25 argues 'countdown desktop only'; card explicitly requires 'keep 5s countdown'. Follow card (protocol unchanged), mobile still has 5s auto-redirect. If following selection, separate behavior card needed.
- **Verdict card does not write 'VERIFIED / TLS 1.3 / CA-signed'.** Pure static site cannot verify cert chain; writing it would be fabrication. Now only writes parsed facts (protocol / domain / rel).
- **Tab label remains site shell (header/footer)**: axe scope uses `.rg` (same caliber as M6-5a), shell's 4.4:1 light small text belongs to M6-1 shared layer, logged by M6-5a as M6-6.

## 5. Legacy / Handover

- Dual-platform visual baseline (mac/lin) not refreshed — per card, handed to operator/CI for batch run.
- Full gates (`gates:all` / `gates:surfaces` / `pages.visual`) not run, only ran this card spec + one `build:ci` + old redirect three subcases.
- Card took ~55min, over 25min budget (mainly 4 `build:ci` rebuilds: axe contrast fix, icon rename, infinite animation and text glyph two legacy gate fixes each needed rebuild). WIP commit `543913b` pushed at 60%.
- Repo not pushed (operator decides per authorization).
