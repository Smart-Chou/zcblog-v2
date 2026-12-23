# M7-3b-2 · Article poster static assets + poster test wiring

- Card: `t_990e78a4` (blog2 board) · assignee `blog-platform` · 2026-11-09
- Workspace: `/Users/chowcong/Documents/WebSiteCode/zcblog-v2`
- Conclusion: **Done** — 3:4 posters for 85 articles pre-rendered to `dist/poster/<slug>.png` at **site build time** (all 1200×1600, strictly 3:4); `pnpm --filter ./packages/og-image test` now runs smoke + poster (17/17 pass); `/og/<slug>.png` 1200×630 output is unaffected. No share overlay UI wired (M7-3c), no browser JS changes, no package source changes.

## 1. What changed (3 source files, card limit 4)

| File | Changes |
|---|---|
| `packages/og-image/package.json` | `scripts.test`: `node --test test/smoke.test.mjs` → `node --test test/*.test.mjs`. Version/dependencies/`exports` unchanged. |
| `src/pages/poster/[...slug].png.ts` (new) | Astro endpoint: `getStaticPaths()` enumerates `buildOgImageOptions().posts`, `GET` uses `createOgImageRoute({ ...options, poster: true })`. |
| `e2e/poster-assets.spec.ts` (new) | Three assertions: all `dist/poster/*` are 3:4; in preview, `/poster/<slug>.png` is an actual static asset (1200×1600); `/og/` for the same slug remains 1200×630. |

`src/integrations/og-image-route.ts` **unchanged**: it already `export async function buildOgImageOptions()` (exported when M3-4 was extracted), the endpoint can reuse it directly — no need to change it just to "touch four files", so `/og/` behavior carries zero risk.

### Two implementation gotchas (both resolved in the new endpoint; no out-of-scope package edits)

1. **Parameter name mapping**: inside the package, `readSlug()` only reads `params.og` (same implementation as `/og/[...og].png`), while this endpoint's rest segment is named `slug` per the card. In `GET`, map `context.params.slug` to `{ params: { og } }` and pass it to factory.
2. **Cannot spread `APIContext`**: first version used `route({ ...context, params: {...} })`; `astro build` failed immediately:
   `[PrerenderClientAddressNotAvailable] Astro.clientAddress cannot be used inside prerendered route`. Spreading the object accesses getters such as `clientAddress`, and the prerender phase has no request context. factory only ever destructures `{ params }`, so passing only `params` is enough (`as unknown as APIContext`; the comment states why).

## 2. Acceptance (actual run output)

### Package test wiring

```bash
$ corepack pnpm --filter ./packages/og-image test
$ node scripts/build.mjs → BUILD_OK 5/5 required artifacts · 6 entries · 29229 B
$ node --test test/*.test.mjs
ℹ tests 17 ℹ pass 17 ℹ fail 0 ℹ skipped 0 (smoke 10 + poster 7, 4.2s incl build)
```

`POSTER_METRICS` (single render in the same process after fixture warmup): default OG `26 ms / 67,910 B`, poster `64 ms / 179,886 B`; smoke golden `49,574 B / 6b9d8762…` still matches byte-for-byte — no fallback on the default branch.

### Site build

```bash
$ corepack pnpm run build:ci
[build] 477 page(s) built in 5m 42s
[build] Complete!
real 5m51s
$ corepack pnpm run type-check       # tsc --noEmit, 0 errors
```

- **Generated count: 85 cards** (= post count; 85 entries in `/poster/` build log).
- **Dimensions: 85/85 all 1200×1600**, `width*4 === height*3` all pass (verified by Python reading IHDR directly; 0 exceptions).
- **Artifact**: `dist/poster/` (13 MB), per card 103,273–192,705 B (mean 164,054 B).
- **Per-card time**: summing `(+Xms)` for `/poster/*.png` in the build log gives **8,358 ms / 85 ≈ 98 ms/card** (including cold start and concurrency contention); after in-package warm-up, pure render is **64 ms**. About **2.4%** of the 5m42s full-site build; no need to trim to a single fixture.
- **`/og/` unaffected**: `dist/og/` 85 images, **85/85 still 1200×630** (rechecked with the same script).
- **Browser bundle clean**: `grep -rl "satori\|sharp" dist/assets dist/_astro` → 0 hits. satori/sharp only on the Node side at build time.

### e2e (ran only this spec; not the full suite)

```bash
$ ./node_modules/.bin/playwright test e2e/poster-assets.spec.ts --reporter=line
3 passed (3.8s)
```

## 3. Artifact path

| Path | Description |
|---|---|
| `dist/poster/<slug>.png` | 85 3:4 posters (1200×1600), generated at build time, not tracked in git |
| `dist/poster/blog-as-a-product.png` | Spot-checked sample: 164,809 B; visual review: top metadata row / title / summary panel / 6 tags pills / footer all present, no clipping, no overflow, no footer collision |
| `dist/og/<slug>.png` | Existing 1200×630 OG: regression passed |

## 4. Explicitly not done / known boundaries

1. **No UI wiring**: the share overlay (M7-3c) just references `/poster/<slug>.png` directly; this change did not modify `src/components/**`, `share.ts`, or any browser JS, and `dist` has no client chunk referencing the poster URL
2. **No release, no version bump**: `@marxchou/dogeared-og-image` remains 2.1.2; `dist` (package build artifact) is in gitignore and not committed.
3. **Build cost**: 85 posters ≈ +8.4s build machine time (less wall-clock impact with concurrency). Consider an on-demand subset only if post count grows significantly; not needed now.
4. **e2e dependency `dist`**: `poster-assets.spec.ts` checks the build artifact and must run after this card's `build:ci` (the preview server also starts from `dist`).

## 5. Review entry point (for operator)

```bash
cd /Users/chowcong/Documents/WebSiteCode/zcblog-v2
corepack pnpm --filter ./packages/og-image test    # 17/17, including poster
corepack pnpm run build:ci                         # 477 pages + 85 posters
./node_modules/.bin/playwright test e2e/poster-assets.spec.ts --reporter=line
# Criteria memo: dist/poster/*.png all 1200×1600 with w*4===h*3; dist/og/*.png still 1200×630
```


## 6. Operator wrap-up addendum (2026-11-09)

- Visual review found a ~25% gap remaining between the summary panel and tags: route.ts inserted another `flexGrow:1` placeholder outside descBox, splitting the remaining height between the two.
- Changed so that when tags exist the placeholder is `flexGrow:0`, letting descBox's `flexGrow:1` fill the remaining height (OG branch has tags=null, placeholder stays 1, default 1200×630 unaffected).
- `packages/og-image` build 5/5 and poster 7/7 re-runs passed; `docs/_reviews/M7-3b-1/poster.png` regenerated (180,309 B).
- The site's 85 posters are regenerated by CI `build:ci`; no more repeating the 5m42s build locally.
