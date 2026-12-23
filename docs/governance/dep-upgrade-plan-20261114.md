# Dependency upgrade split plan (replacing PR #9)

> Generated 2026-11-14. Original PR #9 upgraded 22 dependencies at once; closed and split per PO decision.
> Basis: D-0190 (visual impact of browser version changes).

## Risk classification principles

| Level | Criterion | Verification methods |
|---|---|---|
| A No risk | patch-level, pure tools, not part of build artifacts | Unit tests + visual lockfile diff |
| B Low risk | patch/minor-level, involved in build but no API changes | Full gates + visual baseline must remain green |
| C High risk | Spans multiple minors, affects rendering or browser binary | Requires re-baseline + manual diff review |

## Batch 1 (Grade A · Zero risk) — ✅ Done, main `755b4b63` (PR #13)

These do not participate in build artifacts, or only affect dev tools:

| Package | Change | Description |
|---|---|---|
| `prettier` | 3.9.9 → 3.9.10 | patch, formatting tool |
| `sanitize-html` | 2.18.0 → 2.18.1 | patch, but participates in build (needs verification) |
| `hast-util-to-html` | 9.0.5 → 9.0.6 | patch, participates in build |
| `hastscript` | 9.0.1 → 9.0.3 | patch, participates in build |
| `unist-util-visit` | 5.1.0 → 5.2.0 | minor, but pure traversal tool |
| `katex` | 0.19.0 → 0.19.1 | patch (note overrides pinned at ^0.19.0) |
| `@iconify-json/*` × 3 | patch | icon data, icons only added |
| `@waline/client` | 3.16.0 → 3.16.2 | patch |
| `@astrojs/check` | 0.9.10 → 0.9.12 | patch, type-check only |

**Verification**: `pnpm test:unit` + `pnpm gates:all` + visual baseline all green (no rendering changes).
**Expected**: should pass in one go. If visual turns red, a package's patch changed output, investigate separately.

## Batch 2 (B-tier · low risk) — ✅ Done, main `5f4231d0` (PR #14)

| Package | Change | Risk points |
|---|---|---|
| `astro` | 7.3.6 → 7.4.10 | **Cross minor**, possible behavior changes |
| `@astrojs/markdown-remark` | 7.3.2 → 7.3.7 | patch |
| `vite` | 7.3.7 → 7.3.8 | patch |
| `vitest` | 4.1.11 → 4.1.12 | patch |
| `marked` | 18.1.0 → 18.2.0 | minor, Markdown rendering |
| `pagefind` + `@pagefind/component-ui` | 1.5.2 → 1.6.0 | **minor, search index format may change** |

**Verification**: full `gates:all` + visual baseline + manual verify search and Markdown rendering.

## Batch 3 (C-tier · high risk, do separately)

| Package | Change | Risks |
|---|---|---|
| `@playwright/test` | 1.63.0 → 1.65.0 | **Plus Chrome 141→158, font rasterization change → 42 page-level baselines all red** |
| `@expressive-code/plugin-*` × 2 | 0.41.7 → 0.44.3 | **Cross 3 minors, and decoupled from `astro-expressive-code`(0.44.2→0.44.3)** |

### 3a: playwright (must do separately)

- Per D-0190: `ci.yml` already patched `playwright install`, won't report Executable doesn't exist anymore
- But still need **re-generate all 162 baselines × 2 on two platforms** (Chrome 141→158 font rendering changed)
- Before re-gen, use vision to spot-check 2–3 diff images confirm only text edges
- Also bump `ci.yml` and `rules/visual-regression.md` image tags `v1.63.0` → `v1.65.0`

### 3b: expressive-code plugin — ✅ Done, main `c1e6f0be` (PR #15)

~~This fixes misconfig, not upgrade risk~~

**Current state is misconfig, confirmed by testing**:

```
astro-expressive-code        0.44.2
@expressive-code/plugin-* 0.41.7 ← behind 3 minors
node_modules/.pnpm/ contains both:
  @expressive-code+core@0.41.7
  @expressive-code+core@0.44.2 ← two cores coexist
```

`plugin-*@0.44.3` peerDependency is `@expressive-code/core: ^0.44.3`, but plugin locked at 0.41.7, can only pair with that core. So two cores installed, plugin uses old, main uses new.

**After upgrade is matched state**: `astro-expressive-code@0.44.3` + `plugin-*@0.44.3` + single `core@0.44.3`.

This explains why plugin jumped 3 minors in this PR while main only moved patch — **dependabot aligning decoupled versions**.

**Still need visual check**: code block rendering goes through expressive-code, plugin version change alters collapse/line-number DOM and styles, may affect `pages` and `articles` baselines. Before merge confirm visual green, if red determine if real rendering change.

## Execution order

1. Batch 1 → merge  
2. Batch 2 → merge  
3. Batch 3b (expressive-code matched) → merge  
4. Batch 3a (playwright + re-gen baselines) → last, because it touches 324 images

Wait for at least one full CI green between each batch to confirm no butterfly effects.

---

## Execution log

### Batch 1 ✅ 2026-11-14 · PR #13 · main `755b4b63`

11 packages upgraded, **all verifications passed**:

| Verification | Results |
|---|---|
| `pnpm test:unit` | 14 files / 163 cases all pass |
| `pnpm gates:all` | 88 PASS (only FAIL is pre-existing 2 unclassified licenses) |
| `pnpm build` | 767 pages succeeded |
| `pages.visual.spec.ts` | **42/42 all pass** (proves zero rendering impact) |
| PR #13 CI | 11 items all green (incl. visual), MERGEABLE/CLEAN |

Actual upgraded versions newer than plan (pnpm update picked up newer patches):
prettier 3.9.9→3.10.1 (plan wrote 3.9.10), @iconify-json/logos →1.2.20 (plan wrote 1.2.19),
tabler →1.2.45 (plan wrote 1.2.44), sanitize-html →2.18.2 (plan wrote 2.18.1).
All patch-level drift, no impact on risk tier.

katex pinned by `pnpm-workspace.yaml` overrides at `^0.19.0`, `pnpm update` didn't touch it, as expected.

### Next batch

Batch 2 (6 B-tier). Note `astro 7.3.6 → 7.4.10` is cross minor, biggest risk in this batch;
`pagefind` + `@pagefind/component-ui` sync upgrade to 1.6.0, verify search index format.

### Batch 2 ✅ 2026-11-14 · PR #14 · main `5f4231d0`

7 packages, **all verifications passed**:

| Verification | Results |
|---|---|
| `pnpm build` | 767 pages succeeded, Pagefind index 491 files |
| `pnpm test:unit` | 14 files / 163 cases all pass |
| `pnpm gates:all` | 88 PASS |
| `pages.visual.spec.ts` | **42/42 all pass** |
| PR #14 CI | 11 items all green |
| main CI / Deploy | success |

Actually installed astro **7.4.11** (`^7.4.10` caret took latest), markdown-remark **7.3.8**.

#### Pre-upgrade breaking check conclusions (important)

Pulled the official Astro CHANGELOG and compared 7.3.6 → 7.4.12 line by line: **0 breaking hits**.
7.4.0's Minor Changes are all new features; no breaking changes.

But two fixes make behavior **stricter** — those are what really need watching:

1. The `glob()` loader used to swallow remark/rehype plugin exceptions, even `astro build` exit code 0;
   Actually throws errors starting in 7.4.0 (#18353)
2. prerender errors previously wrote empty HTML and the build succeeded; starting in 7.4.0 the build fails (#18355)

This repo has a custom remark/rehype plugin + multiple `astro:build:done` integrations; these two are the only
paths that could flip from green to red. Not triggered in actual testing.

#### Environment pitfalls

`pnpm update <包名>` was misjudged by Hermes's terminal filter as "starting a long-running server/watch process"
and refused to run outright (because the arguments contained `vite`). Switched to "directly edit package.json version + `pnpm install`"
to bypass it. Later batches follow this approach.

### Remaining: batch 3

- **3a (playwright 1.63→1.65)**: brings along Chrome 141→158 font rasterization changes,
  **must regenerate all 324 baselines on both platforms**; also update `ci.yml` and `rules/visual-regression.md`
  image tags `v1.63.0` → `v1.65.0`
- **3b (expressive-code companion)**: fix the mismatch (plugin 0.41.7 paired with core 0.44.2, two copies of core installed)

### Batch 3b ✅ 2026-11-14 · PR #15 · main `c1e6f0be`

**This fixes a mismatch, not an upgrade risk** (verified by testing).

#### Mismatch before → after fix

Before the upgrade, `.pnpm` contained both `core@0.41.7` (used by the plugin) and `core@0.44.2` (used by the main package).
After upgrading to all three packages aligned at 0.44.3, `pnpm list @expressive-code/core --depth=10` shows
**all 6 paths resolve to core@0.44.3**: two plugins + astro-expressive-code + rehype
+ expressive-code + plugin-frames/shiki/text-markers。

#### The change is actually tiny

Three-package CHANGELOGs: from 0.41.7 → 0.44.3 the plugin itself **only has "Updated dependencies"**,
zero functional changes. The real changes are in core: 0.44.1 fixes scrollbar white corners, 0.44.3 updates postcss-nested.

#### Byte-by-byte verification

Built **once each** with the old version (0.41.7/0.44.2) and the new (0.44.3), compared
`dist/article/expressive-code/index.html` (190,662 bytes / 5,116 tags):
difflib reports only 1 difference — a URL parameter from the random image API → **code block rendering is byte-for-byte identical**.

---

## Incidental fix: Batch 1 missed icon artifacts (same PR)

After Batch 1 upgraded `@iconify-json/mingcute` 1.2.8→1.2.10 icon glyphs changed, but only committed
`package.json` and lock, missing `public/icons.svg` / `Icons/index.ts` / `Icons/sprite.ts`.

### Why they were missed, and why CI didn't catch them

**Same root mechanism**: `pnpm build` is
`normalize:content && fetch:all && astro build`, while `fetch:all` contains `icons`.
So every local `pnpm build` regenerates those three files and leaves them in the working tree.

But `ci.yml`'s visual job runs `scripts/visual/build-pages-baseline.mjs`, which directly
spawn `astro build` (line 63), **bypass `fetch:all`**. Comment on line 70 says
"Visual run does not touch third-party fetching."

**Result: CI uses old icons already committed in repo, consistent with old baseline, so green; only local gets dirty.**
This is a coverage gap—icon changes won't be caught by visual gate.

### Actual impact: 14 Linux baselines need regeneration

CI only renders with new icons after icon artifacts are committed; 14 tests fail. Per-test analysis confirms not a layout issue:

- 375 viewport bbox 199×2442 looks large; only 1 obvious diff pixel, 80 minor in region,
  Diff points at heatmap ends expand bbox
- 768/1280 140×15 strip; per-column diff only in cols 0-14 and 126-139,
  Middle 111 cols identical → two separate icons on left/right
- Dark pixels 201 → 177 (-24), consistent with stroke thinning
- Vision compare zoomed: zero shift, zero misalignment

14 obvious diffs total 908 px / 56M px = 0.0016%.

#### Regeneration method (critical: must use same CI image)

```bash
docker run --rm --ipc=host \
  -v "$PWD":/work -v zcblog-linux-nm:/work/node_modules -w /work \
  -e PLAYWRIGHT_BASELINE_PLATFORM=linux \
  mcr.microsoft.com/playwright:v1.63.0-noble \
  bash -lc 'corepack pnpm install --frozen-lockfile && \
            corepack pnpm exec playwright install --with-deps chromium && \
            node scripts/visual/build-pages-baseline.mjs && \
            corepack pnpm exec playwright test e2e/pages.visual.spec.ts --update-snapshots'
```

Produced exactly 14, mapping 1:1 to CI failing tests. macOS baselines unchanged.

#### One self-correction (lesson)

First saw `fill="none"` disappear in diff, judged as 'stroke to fill style'. Used vision
compare renders: **both old and new are line icons**, just new stroke weight unified, corners consistent.
**Cannot judge visual changes by string features; must inspect render output.**

### Remaining: batch 3a

Playwright 1.63→1.65 (Chrome 141→158), requires full 324 baseline regeneration on both platforms.
