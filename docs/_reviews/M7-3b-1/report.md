# M7-3b-1 · og-image package 3:4 poster rendering variant (no UI integration)

- Card: `t_d9cb5eca` (blog2 board) · assignee `blog-platform` · 2026-11-09
- Workspace: `/Users/chowcong/Documents/WebSiteCode/zcblog-v2`
- Conclusion: **Complete** — `@marxchou/dogeared-og-image` uses the **same Satori template** to add a 3:4 share poster variant (1200×1600); default branch remains 1200×630 and is **byte-for-byte unchanged**. No UI integration, no article static asset generation, no changes to `src/**`, no version bump, no publish.
- Source files: **3** (card hard limit) — `packages/og-image/src/types.ts`, `packages/og-image/src/route.ts`, `packages/og-image/test/poster.test.mjs` (new).

## 1. What changed

### API (only optional keys added, frozen surface remains unchanged)

```ts
createOgImageRoute({ posts, site, theme, fonts?, fontCacheDir?, poster?: boolean })
```

- `poster?: boolean` (`types.ts`): `true` → 3:4 portrait 1200×1600; default / `false` → existing 1200×630.
- **No new runtime exports**: variants are toggled via options rather than a second factory (package assertion `Object.keys(pkg)` remains `["createOgImageRoute"]`).
- `index.ts` unchanged (no type names added); `package.json` / lockfile / tokens / `src/**` all untouched.

### Layout: one template, two parameter sets

In `route.ts`, consolidate the pre-extraction literals into `OG_LAYOUT` (pixel-by-pixel baseline) and `POSTER_LAYOUT` (3:4); the render tree is still **the same tree**. The poster adds only two nodes (top metadata row, tags pill row); the OG branch maintains the atomic tree via `meta: null` / `tags: null` / `descBox: null`.

| Item | Default OG | Poster |
|---|---|---|
| Canvas | 1200×630 | 1200×1600 (strict 3:4) |
| Margin | 72 / 88 / 56 | 88 / 96 / 80 |
| Content width | 1024 | 1002 (1200−96×2−6-px vertical strip) |
| Title | 80px / 1.35, truncated at 14 CJK chars and 42 Latin chars | 92px / 1.3, truncated at 38 CJK chars and 76 Latin chars |
| divider | 100×4，marginTop 28 | 120×4，marginTop 40 |
| excerpt | Bare text 24px / 1.55, 100-char truncation | Solid-color panel 28px / 1.65, 220-char truncation, radius 18, padding 40×48, **panel fills remaining height (max 640px, text vertically centered)** |
| tags | — (not rendered) | `#tag` capsule row 22px, gap 12, sits on bottom track |
| Top meta | — | Left site name (accent color) + right `YYYY-MM-DD` |
| Footer | URL left / site name right, 18px | Same structure 20px / paddingTop 28 |
| Decoration | Circle 280 @ −60/−60; dot 8 @ bottom48/right88 | Circle 360 @ −80/−80; dot 8 @ bottom72/right96 (mirrored `paddingBottom−8`, does not overlap footer text) |

Truncation budget derived from worst-case fit: title 38 chars ≈ 4 lines (≤478px), excerpt 220 chars ≈ 7 lines (≤387px); together with margins, divider, capsule row, footer, worst-case usage ~1274px < available 1432px, slack absorbed by `flexGrow` — structurally cannot collide with footer.

## 2. Acceptance (actual run output)

```bash
corepack pnpm --filter ./packages/og-image build   # BUILD_OK 5/5 required artifacts · 6 entries · 29229 B
corepack pnpm --filter ./packages/og-image test    # 10 tests / pass 10 / fail 0 / skipped 0
node --test test/poster.test.mjs                   # 7 tests / pass 7 / fail 0 / skipped 0
```

(`pnpm` not in local PATH, use `corepack pnpm`; equivalent command.)

- **Default OG does not fall back**: smoke's golden assertion `49,574 B / 6b9d8762…` still passes — after refactor, 1200×630 PNG is **byte-for-byte identical** to M4-9 baseline; `poster.test.mjs` independently recomputes the same golden again.
- **`poster: false` and omitting `poster` are byte-for-byte equivalent** (same render tree).
- **Poster dimensions**: PNG IHDR 1200×1600, `width*4 === height*3` holds strictly.
- **Pixel structure (sharp decoded, scanning rows/cols, worst-case fixture):**
  - Bottom blank last 30 rows **0 ink dots** (footer not on canvas);
  - Rightmost 30 columns for y>320 **0 ink dots** (text does not intrude into right blank);
  - First ink dot at row 94 (top meta), last ink dot at row 1517 (within footer bottom 1520);
  - ≥24 consecutive blank rows between excerpt and bottom track (indicates not filled/collided by content);
  - Tags capsule row hits ≥24 rows of accent color band, and sits at y=1427 (> 0.6×1600) above footer.
- **Dependency direction**: `dist` only has `route.js` import `satori` / `sharp` (build-time), entry and type surface not leaked; site side still only references this package in `src/integrations/og-image-route.ts` (Astro endpoint, build-time), browser side does not import satori/sharp.

### Output image (`docs/_reviews/M7-3b-1/`)

- `poster.png` —— 1200×1600，179,886 B。
- `og-1200x630.png` — default OG of same fixture, 67,910 B (for reference).

### Performance and memory (single render after fixture warm-up, Node 22.23.1 / same process; range across two runs)

| | Default OG | Poster |
|---|---|---|
| Duration | 26–32 ms | 62–64 ms (≈2.4×, canvas pixel count 2.54×) |
| RSS delta | +1.4–3.2 MB | +8.7–10.0 MB |
| Process RSS baseline | 438–463 MB | 459–482 MB |
| PNG bytes | 67,910 B (stable) | 179,886 B (stable) |

Runtime is roughly linear with pixel count (residual variance is local machine jitter); RSS delta comes mainly from satori intermediate SVG and sharp pixel buffers, both one-time and not accumulating in-process (RSS returns to near baseline after warm-up render + measured render). Fonts (two OTFs totaling 16.8 MB) are shared by `fontPromise` inside factory and read only once.

## 3. Differences from default OG (excluding size)

1. One extra metadata row at the top (site identity + date), title font size 80→92, looser title/excerpt truncation budgets (14/42→38/76, 100→220 chars).
2. Excerpt changes from bare text to a color-block panel (7% accent color + 18px radius); the panel absorbs remaining height and vertically centers its contents, avoiding a large empty area in the lower half of the poster.
3. Add a tags pill row, and **tags + footer form the bottom track** (the `flexGrow` gap moves between the excerpt and tags); this change is a no-op for OG (OG tags is null, the gap stays between the excerpt and footer).
4. Decorative circle 280→360; decorative dots mirrored per `paddingBottom−8`.
5. Cache headers, 404 behavior, font loading/caching/failure semantics, `assertOptions` validation: **completely unchanged**.

## 4. Explicitly not done / known boundaries

1. **`poster.test.mjs` is not wired into `pnpm test`**: in this package, `scripts.test` hard-codes `node --test test/smoke.test.mjs`, and this card prohibits changing `package.json`. So the poster case must be run separately (`node --test test/poster.test.mjs`); `pnpm --filter ./packages/og-image test` still only runs smoke. **Wiring belongs to the next card** (just change `scripts.test` to `node --test test/*.test.mjs`; not done because it is out of scope).
2. **Not wired to UI**: factory still outputs the `APIRoute` response for the poster; no static article assets generated; `src/**` unchanged. Share overlay/M7-3b-2 needs its own factory instance for `poster: true` (can coexist with this instance; font sharing stays within each factory).
3. **Visual fine-tuning belongs to M7-3b-2**: current layout is the structure-first version (all elements present, no clipped text, no overflow). LLM visual review raised two aesthetic notes (summary panel taller than text; gap from summary bottom to tags is 174px, larger than other gaps)—these are deliberate whitespace choices (poster bottom anchored by tags + footer track). If M7-3b-2 needs to align with the editorial-style draft from `selection.md` §4.17 (larger title, quote decoration, author line), tune params in that card per the draft; leave this card unchanged.
4. **Version unchanged; publish not run**: `packages/og-image` still 2.1.2, `private:false` unchanged; npm still shows latest 2.1.2. Release is handled by M5's release chain, not this card.
5. **Zero cross-package impact**: `dist` is a build artifact (gitignore), uncommitted; `src/**`, tokens, site design system, lockfile all untouched (`git status` has only 3 source files + this directory).

## 5. Review entry point (for operator)

```bash
cd /Users/chowcong/Documents/WebSiteCode/zcblog-v2
corepack pnpm --filter ./packages/og-image build
corepack pnpm --filter ./packages/og-image test          # Default OG golden
cd packages/og-image && node --test test/poster.test.mjs  # 3:4 variant + output image
# Output: docs/_reviews/M7-3b-1/{poster.png,og-1200x630.png}
```

Acceptance criteria quick note: `poster.png` is 1200×1600 and 3:4; `og-1200x630.png` is byte-identical to the pre-change image for the same fixture (golden `6b9d876220aa74da…`).
