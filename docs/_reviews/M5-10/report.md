# M5-10 · N-3 icon sprite and article HTML weight reduction

- Card: `t_196b2d0c` (M5-9 Combo A first card)
- Branch: `main`
- Date: 2026-11-07
- Decision: D-0143

## 1. What was done

Changed UI icons from 'per-page inline SVG' to 'single sprite at build time + one `<use>` per instance':

- `scripts/generate-icons.js`: added `public/icons.svg` (70 of 72 icons use sprite, 2 built-in
  `url(#)` / `href="#` icons remain inline) and `src/components/Icons/sprite.ts`
  (`SPRITE_VERSION` = first 8 chars of sprite content sha256, `ICON_VIEWBOXES`, `ICON_INLINE_ONLY`).
- `src/components/Icons/icon-markup.ts`: output
  `<svg viewBox><use href="/icons.svg?v=<hash>#id"></use></svg>`, retain
  `class` / `width` / `height` / `style` / `currentColor` / `aria-hidden` semantics; inline icons
  Auto-fallback to original SVG.
- `DynamicIcon.astro`, `PostShare.astro` switched to `iconMarkup()`.
- `public/_headers`: `/icons.svg` plus `Cache-Control: public, max-age=31536000, immutable`;
  `SpritePreload.astro` preload in `<head>`.
- `astro.config.mjs`: `build.inlineStylesheets: "never"`, changed per-page fixed ~8KB scoped
  `<style>` to hashed external CSS (`/assets/*` already immutable).
- `PostShare`'s QR code switched from build-time inline (10.4KB per article) to `import("uqr")` rendering on WeChat click;
  No third-party QR service introduced.
- `scripts/gates/verify-icon-sprite.mjs` + `gates:icons` / `gates:all`: S1–S7 drift gate
  (sprite exists, hash matches manifest, manifest/sprite bidirectional no orphans, inlineOnly not in sprite,
  `_headers` immutable）。

**Key implementation choice**: sprite uses `<g id>`, not `<symbol viewBox>`. `<symbol>` adds an extra nesting level
viewport, measured 24-unit icons differ by 11–59 pixels; `<g id>` + outer `<svg viewBox>` matches old inline
pixel-perfect (0/2304). This is why the visual baseline still 72/72 passes this round.

## 2. Evidence

### 2.1 Build & perf

```text
$ pnpm run build:ci
474 page(s) built in 1m 25s
748 pages · 25,108,888 B (after html-collapse)
EXIT=0
```

`python3 scripts/gates/perf-budget.py dist`：

| Type | HTML p95 before | HTML p95 after | Worst page before | Worst page after | JS p95 | CSS p95 | Over budget |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| article | 176.1 KB | **148.4 KB** | 212.8 KB | **185.3 KB** | 38.6 KB | 34.0 KB | **0** |
| list | — | 59.4 KB | — | — | 24.5 KB | 27.5 KB | 0 |
| page | — | 54.2 KB | — | — | 24.5 KB | 29.2 KB | 0 |

- article p95 target ≤150, worst ≤190, both pass; `article/beszel-server-monitoring-guide/index.html`
  's JS still has +0.9KB headroom (38.6/40).
- CSS p95 from 31.8 → 34.0KB (externalization brings request/file org changes), threshold 45KB, **not exceeded**.

### 2.2 Visual baseline

```text
$ pnpm exec playwright test e2e/design-atoms.visual.spec.ts
72 passed (1.1m)                       # macOS chromium

$ docker run --rm --shm-size=2g -v /tmp/m5-10-linux:/work -w /work \
    mcr.microsoft.com/playwright:v1.63.0-noble bash -lc \
    'corepack pnpm i --frozen-lockfile && corepack pnpm exec astro build && \
     corepack pnpm exec playwright test e2e/design-atoms.visual.spec.ts'
72 passed (1.2m)                       # Linux chromium-linux
```

Both macOS and Linux baselines all green, thresholds not relaxed (macOS 1% ratio / Linux 0 diff pixels).

### 2.3 e2e & gate

```text
$ pnpm exec playwright test e2e/pages-article.spec.ts
21 passed, 5 skipped (55.7s)

[sprite] 29 pnpm exec instances, sprite contains 70 e2e/pages-article.spec.ts, missing id 0, zero-size 0 (hidden 6)
[sprite] 29 <use> instances, 70 <g> in sprite, missing id 0, zero-size 0 (hidden 6)
1 passed

$ pnpm run gates:all
RESULT PASS classified=1157 unclassified=0
S1–S7 8/8 PASS

$ pnpm run type-check
EXIT=0
```

`e2e/pages-article.spec.ts`'s sprite assertion only counts `href` containing `/icons.svg` cross-document refs;
`logos:telegram` / `mingcute:github-line` inline fallback includes same-document `<use href="#…">`, no more false positives.
Hidden theme toggle/share drawer icons excluded via `checkVisibility()`, visible icons zero-size still hard fail.

### 2.4 Consumer assembly

```text
$ node scripts/create-site.mjs --overlay apps/demo --out /tmp/m5-10-demo --build
RESULT PASS out=/tmp/m5-10-demo html=118 overlay=apps/demo title_hits=13 build=24.2s
layers=theme:497/baseline:28/shim:13/overlay:9
EXIT=0
```

New `icon-markup.ts` / `sprite.ts` / `SpritePreload.astro` added to `git ls-files`,
`create-site`'s theme layer assembles with bundle; otherwise `Rolldown failed to resolve import` occurs.
"~/components/Icons/icon-markup"` (reproduced and fixed on first build).

## 3. Changed files

- `scripts/generate-icons.js`
- `scripts/gates/verify-icon-sprite.mjs` (new)
- `public/icons.svg` (new, 22,617 B / 70 `<g>`)
- `src/components/Icons/sprite.ts` (new)
- `src/components/Icons/icon-markup.ts` (new)
- `src/components/Icons/DynamicIcon.astro`
- `src/components/Icons/index.ts`
- `src/components/BaseHead/BaseHead.astro`
- `src/components/BaseHead/SpritePreload.astro` (new)
- `src/components/Article/PostShare.astro`
- `src/scripts/share.ts`
- `astro.config.mjs`
- `public/_headers`
- `package.json`
- `e2e/pages-article.spec.ts`

## 4. Residuals and boundaries

- Above-the-fold adds one `/icons.svg` request (22.6KB raw / ~6.3KB gz, preloaded, then immutable hit);
  This is the known trade-off of "one cache for per-page HTML reduction".
- Article CSS p95 34.0KB (threshold 45) still has headroom; if V-0/N-1 adds more styles later, re-evaluate.
- Did not touch production site, did not touch npm registry; npm read-only window is unrelated to this card.
