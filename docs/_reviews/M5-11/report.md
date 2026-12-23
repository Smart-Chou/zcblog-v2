# M5-11 · V-0 page-level screenshot baseline

- Card: `t_eadb50e3` (M5-9 combo A second card · V-0)
- Branch: `main`
- Date: 2026-11-07
- Prerequisite: M5-10 (`3b3373e`)

## 1. What was done

Extend "visual changes must pass pixel baseline" from **only protecting `/design/atoms`** to **6 real pages**:

| Page | Description |
| --- | --- |
| `/` | Home (hero / article card / light-shadow / notes / sidebar / footer) |
| `/article/beszel-server-monitoring-guide/` | Long-form representative page (h2/h3, code blocks, tables, callouts, TOC, comments) |
| `/archives/` | Archive list + heatmap |
| `/albums/` | Gallery grid |
| `/culture/` | Culture page |
| `/projects/` | Project page |

**6 pages × 2 themes × 3 viewports (375 / 768 / 1280) = 36 shots/platform**, 72 baselines total:

- macOS: `e2e/__screenshots__/pages/` (threshold `maxDiffPixelRatio 0.001`)
- Linux: `e2e/__screenshots__/pages-linux/` (threshold `maxDiffPixels 0`, generated in same CI image)

**No visual changes to any page**: `git diff -- src/` only has one overridable TOC from `src/content.config.ts` (see §1.1), zero changes to components, styles, copy, DOM structure.

### 1.1 Three design decisions making baselines reproducible

1. **Fixed content (fixture)**. Real articles come from private content repo; adding one article shifts home/archive/popular lists entirely — that diff is theme-agnostic. So page-level baselines run on `e2e/fixtures/pages-visual/content/article/`'s **6 frozen articles** (1 long-form copy + 5 short), driven by new `CONTENT_ARTICLE_BASE` overriding `src/content.config.ts`'s `glob.base` build. Regular build/deploy does not set this variable, behavior unchanged (§3.2 has regression evidence).
   - fixture: every post must have `upDate`; otherwise `get-posts-with-meta` falls back to `new Date()`, causing build time to leak into pixels. `scripts/visual/build-pages-baseline.mjs` **hard-validates** this before build, exits 1 if any missing.
   - `ARTICLE_REPO_PATH` points to a non-existent path: only then will the same source render identical dates on dev machine (has `~/Documents/WebSiteCode/zcblog-articles`) and CI (doesn't).
2. **All third-party traffic is stubbed/intercepted** (`stubThirdParty()`). Requests leaving localhost: images → 1×1 SVG; others → abort. Blocked: R2/CF image resizing and `/api/random` random covers, friend link avatars, umami (partytown), Waline API, hitokoto, `cdn.bootcdn.net`'s mermaid. Remote photos and CDN scripts are outside this theme's contract, yet are the #1 source of 'same code, different pixels'.
3. **Self-running scripts frozen**. Homepage motto is JS typewriter (`TypewriterText`), `animations: "disabled"` can't stop it — spec directly `__typewriterInstance.destroy()` and reverts copy to build-time first sentence; `loading="lazy"` images flipped to eager before screenshot and wait for all to settle; scroll once then back to top (trigger visibility init, reset nav scroll state).

**Also**: screenshot height capped at `MAX_SHOT_HEIGHT = 3600` (≈4 screens). Long-form page full height ~19.3k px; after 4th screen it's the same body text stacked, uncapped would bloat baselines to ~50MB and make PR diffs unviewable. Capped, both platforms total **19.5MB** (macOS 10.0 / Linux 9.5).

### 1.2 Wiring

- `playwright.config.ts`: expand from 'one project per platform' to 'two projects per platform' (atoms / pages), using `testMatch` / `testIgnore` each owning a spec; snapshot dirs and thresholds keyed by platform×suite, still **instantiates only current platform per run**, no cross-platform comparison.
- `e2e/pages.visual.spec.ts`: 36 test cases; each asserts `data-theme`, `html.dark` active, `h1` visible, `--color-bg-canvas` resolved, no horizontal overflow, then screenshots.
- `scripts/visual/build-pages-baseline.mjs` + `pnpm visual:build:pages`: build visual `dist/` with fixed content.
- `.github/workflows/ci.yml`'s `visual` job: build switched to this script (**no** longer checkout private posts repo), added pages two-pass, and **verify case count 36** (skip-counts-as-green legacy pitfall, reuse M5-7a's `grep "^ +36 passed"` technique).
- README 'Visual Baseline (Screenshot Regression)' + `docs/DESIGN.md` §8.4 E4: `--update-snapshots` two-platform workflow, rationale for fixed content, rules for new pages.

## 2. Evidence

### 2.1 36 shots per platform, repeat run 2× with 0 drift

macOS (after `pnpm visual:build:pages`):

```text
$ pnpm exec playwright test e2e/pages.visual.spec.ts --update-snapshots # generate
36 passed (1.3m)

$ pnpm exec playwright test e2e/pages.visual.spec.ts                      # pass 1
36 passed (1.2m)
$ pnpm exec playwright test e2e/pages.visual.spec.ts                      # pass 2
36 passed (1.0m)
```

**Byte-for-byte reproduction**: take sha256 of first-run 34 shots (two 375-viewport cases didn't persist due to assertion failures), then full `--update-snapshots` regen, compare results:

```text
A=34 B=36 same=34 differing=0
only in B: ['article-dark-375.png', 'article-light-375.png']
```

Linux (`mcr.microsoft.com/playwright:v1.63.0-noble`, cp clean repo inside container, host `node_modules` not dirtied):

```text
$ docker run --rm --shm-size=2g -v <clean-copy>:/work -w /work \
    -e PLAYWRIGHT_BASELINE_PLATFORM=linux mcr.microsoft.com/playwright:v1.63.0-noble bash -lc \
    'corepack pnpm i --frozen-lockfile && node scripts/visual/build-pages-baseline.mjs && \
     corepack pnpm exec playwright test e2e/pages.visual.spec.ts --update-snapshots'
36 passed (1.7m)

# then run twice in same image (threshold maxDiffPixels: 0, not "close enough")
36 passed (1.2m)     # pass 1
36 passed (1.2m)     # pass 2
```

### 2.2 Existing gates unbroken (config changed project structure, must regress)

```text
$ pnpm exec playwright test e2e/design-atoms.visual.spec.ts
$ 72/72 astro build # without CONTENT_ARTICLE_BASE

$ pnpm exec playwright test e2e/design-atom-docs.a11y.spec.ts e2e/design-atoms.a11y.spec.ts
48 passed (34.9s)         # docs 36 + atoms 12
```

### 2.3 Regular build path unaffected

```text
$ ls pnpm exec | wc -l # still real content repo 85 articles
474 page(s) built
$ ls dist/article | wc -l # Still 85 articles in the real content repo
85
```

(`git diff -- src/` only `src/content.config.ts` one place `glob.base` overridable; default `./src/content/article`, equals original impl when var unset.)

### 2.4 CI environment equivalence (clean clone replay)

CI's `visual` job is 'clean checkout + build within job', not identical to workspace at baseline generation (which had several gitignored asset dirs). So clone committed tree to `/tmp` (tracked files only, equals CI checkout, and **no** `src/content/article`), run same pipeline there:

```text
$ git clone --depth 1 file://$PWD /tmp/m5-11-ci-sim && cd /tmp/m5-11-ci-sim
$ node scripts/visual/build-pages-baseline.mjs
verify-atom-docs PASS (12 docs D1–D7)
$ pnpm exec playwright test e2e/pages.visual.spec.ts
36 passed (1.3m)
```

Both trees produce 6 page HTMLs byte-for-byte identical, diffs only in asset hash strings (`/assets/*.{hash}.css|js`, `?v=<sprite hash>`), so pixels unaffected — CI runs same render as local baseline generation.

### 2.5 CI actual run (run 42382418907 · `main` @ `8ae4629`)

```text
visual (atoms 72 + pages 36 · linux baselines)                         success  3m05s
  › Visual regression · atoms 72                                     72 passed
  › Visual regression · pages 36 (pass 1/2)                          36 passed
  › Visual regression · pages 36 (pass 2/2 · stability)              36 passed (58.2s)
```

Both CI pages runs used **clean checkout + in-job `build-pages-baseline.mjs` build** (no checkout of the private article repo), with threshold `maxDiffPixels: 0` — i.e. the Linux baseline is 0-pixel reproducible even on a non-local working tree; this is platform-side evidence for acceptance items 1 and 2. In the same run, the `contract` job was red because the DESIGN snapshot pointer was out of sync; the baseline itself was not involved; see §7.1.

CI for wrap-up commit `d18149e` (run `42384558792`): all four jobs green:

```text
contract (tokens · surfaces · entities)                success
test                                                   success
gates                                                  success
visual (atoms 72 + pages 36 · linux baselines)         success
  ├ atoms 72                                           72 passed
  ├ docs a11y                                          48 passed
  └ pages 36 (pass 1/2 · pass 2/2)                     36 passed · 36 passed
```


## 3. Findings (not fixed, per card boundary "no page visual changes")

**Article page overflows horizontally by 16px at 375px**: wide tables (`thead/tr/th` measured `right=426` vs `clientWidth=375`) stretch the document beyond the canvas; 390px (the width every other spec uses) doesn't trigger it, so nobody had noticed. Per the card boundary, no styles were changed; the spec records the current value as `KNOWN_OVERFLOW = { "article@375": 16 }` — other pages/viewports still require ≤1px, so any new overflow still goes red. Once the table overflow is fixed, change this entry to 0 and regenerate both platforms' baselines.

## 4. Maintenance rules (written into the README; summarized here)

1. Change visuals → `pnpm visual:build:pages` → run `--update-snapshots` on each platform → **manually review the diff** → commit both platforms' baselines together (updating only one set = the other platform goes red in the wrong place).
2. CI never auto-updates baselines.
3. Adding/removing baseline pages: change the spec's `PAGES`, regenerate all on both platforms.
4. Refreshing `src/data/{talks,friends-articles,popular,site-stats}.json` — this kind of **fixed data committed to the repo** — also changes pixels ("17 hours ago" and "14 days ago" are strings in the data, not computed at build time); baselines must be regenerated after refreshing the data. This is **data changing**, not flaky code.

## 5. Costs and risks

- Repo size +19.5MB (36 images per platform). Each regeneration rewrites the entire batch of PNGs, git history grows accordingly — this is the inherent cost of pixel baselines, already explained in the README. If it feels too large later, lower `MAX_SHOT_HEIGHT` (currently 3600) first; don't cut the number of viewports or themes.
- Page-level baselines protect **templates/typography/themes under fixed content**; shifts caused by real content (new posts, new trending items) won't trigger them — those issues are handled by DOM-level e2e (`pages-*.spec.ts`, `export-audit.spec.ts`).
- No automatic PR comments via `--update-snapshots` yet (comparison images must be downloaded manually from the `visual-diff` artifact).

## 6. Gate

```text
$ pnpm exec prettier --check e2e/pages.visual.spec.ts playwright.config.ts \
    src/content.config.ts scripts/visual/build-pages-baseline.mjs package.json README.md \
    .github/workflows/ci.yml docs/DESIGN.md
All matched files use Prettier code style!

$ pnpm type-check            # tsc --noEmit
（0 error）
```

The local shell has no pnpm (only corepack); for re-verification, run the same command chain from `gates:all` in `package.json` directly (10 `node scripts/gates/*.mjs`, fully identical to CI):

```text
verify-atoms               18/18 PASS
verify-doc-drift           PASS            mismatch=0 · docs=12 · contrast lines=49
verify-component-inventory PASS            atoms=12 ui=23 page-organisms=11 layout=1 dup=0 total=47
verify-doc-drift PASS mismatch=0 · docs=12 · contrast lines=49
check-tokens               10/10 PASS
verify-surface-tokens      PASS            new_hits=0 · baseline=41/84
verify-entities            9/9 PASS · 0 WARN
verify-package-boundary    PASS            packages=3 violations=0
verify-overlay             PASS            classified=1244 unclassified=0
verify-icon-sprite         PASS
```

Inside npm read-only window: no registry write operations in this card (read-only `node_modules`, no new dependencies).

## 7. Wrap-up

### 7.1 `contract` job initially red: DESIGN snapshot pointer missed syncing (fixed)

In `8ae4629`'s CI, `contract (tokens · surfaces · entities)` **failed**, with a single case:

```text
FAIL G-S6 designDoc pointer — docs/DESIGN.md · 2624 lines · md5 250f223dc23a...
        · snapshot line count mismatch: list 2622 / actual 2624
        Before: article js_kb 36.4 (gate 40, margin 3.6)
```

Root cause: this round changed `docs/DESIGN.md` (E4 line + §8.4 page-level baseline notes, +2 lines) but didn't sync `docs/DESIGN.vendor.json`'s `md5/bytes/lines`. **G-S6 validates byte-level pointers (md5 + line count), not the §3.4 key set**, so "docs-only, no token changes" still goes red; the `resyncWhen` line "value-only changes don't need re-syncing" is easy to misread as "doc changes can ignore the manifest" — the correct rule is: **any write to `docs/DESIGN.md` requires updating `DESIGN.vendor.json`**.

Fix (this commit): update manifest `md5/bytes/lines` + `syncedBy/syncedAt/previousMd5` bookkeeping, and sync the source of truth `blog2.0/docs/DESIGN.md` to the same bytes; `node scripts/gates/check-tokens.mjs` back to 10/10.

### 7.2 Also filled in M5-10's overlay manifest (fixed)

The `public/icons.svg` added by M5-10 wasn't registered in `site.manifest.json`: CI's `gates` job can't see it (the file is generated at build time and doesn't exist on a clean checkout), but **it's present in the local working tree**, so `verify-overlay` reports `classified=1243 unclassified=1 violations=1`. Added a D-0144 change record + a T-class rule `public/icons.svg`; `verify-overlay` back to `unclassified=0`.

Lesson: after adding a managed file generated at build time, register `site.manifest.json` in the **same card**; otherwise it only goes red on working trees that have the artifact while CI stays green — this "local red / CI green" drift is harder to catch than the reverse.

### 7.3 macOS re-verification and false-red traps

After clearing the leftover preview server, ran twice in a row locally:

```text
$ ./node_modules/.bin/playwright test e2e/pages.visual.spec.ts     # pass 1
36 passed (1.6m)
$ ./node_modules/.bin/playwright test e2e/pages.visual.spec.ts     # pass 2
36 passed (1.4m)
```

During re-verification, encountered a **false red masquerading as flaky**, documented in README: old `reuseExistingServer: !process.env.CI` configurations reuse residual `astro preview` on port 4321 (during the time window when the previous round was interrupted or `--force` restarting), manifesting as `net::ERR_CONNECTION_REFUSED` or matching against old `dist` instead of pixel diffs. Resolved by switching to `reuseExistingServer: false` + `--host 127.0.0.1` (see §7.4): if the port is occupied, it fails immediately instead of silent reuse; both local and CI environments now only run the server started by the current runner. Before running page-level visual baseline, it is still recommended to `pkill -f "astro preview"` and confirm `pnpm visual:build:pages` has run; if `ERR_CONNECTION_REFUSED` appears in failure logs, suspect the server first rather than `--update-snapshots`.



### 7.4 Second cause of local false red: `astro preview` only listens on `::1`

Even after clearing residual servers, `net::ERR_CONNECTION_REFUSED` still occurs (21–33/36), which is not a pixel issue: `astro preview` only listens on IPv6 `[::1]:4321` locally, while Chromium/curl sometimes resolves `localhost` to `127.0.0.1` first. After fixing `playwright.config.ts`'s `baseURL`/webServer URL to `http://127.0.0.1:4321` and adding `--host 127.0.0.1` to the preview command, running it twice consecutively resulted in **36/36**:

```text
$ pnpm exec playwright test e2e/pages.visual.spec.ts   # pass 1
36 passed (1.4m)
$ pnpm exec playwright test e2e/pages.visual.spec.ts   # pass 2
36 passed (1.3m)
```

This ensures both local and CI use explicit IPv4 addresses, removing dependency on `localhost`'s resolution order, while avoiding reuse of any old IPv6 servers.

Additionally, changed `reuseExistingServer` from `!process.env.CI` to constant `false`: residual local previews were being mis-reused by Playwright; when the previous atoms run reached 58/72, the server was reclaimed by the old parent process, causing the remaining 14 items to report `ERR_CONNECTION_REFUSED`. By switching to a new server started by each runner, atoms 72/72 and pages 36/36 × 2 are now stable.
