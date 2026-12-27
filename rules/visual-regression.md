# Visual Regression

> This doc covers: pixel baseline dual-platform accounting, directory structure, generation and update flow, false-positive interpretation, and the costliest pitfall: "old baseline may encode a defect."
> **Must-read when**: changing any visible styles, changing tokens, adding/removing pages, modifying fixture content, or when visual gate runs all red.
> Division with `rules/ci-gates.md` §4 (gate position in CI): they say where it runs; this says how baseline is generated, when to regenerate, and when **never** to regenerate.
> Parameter source of truth is `playwright.config.ts`; process source of truth is `README.md` "Visual Baseline (Screenshot Regression)" section.

---

## 1. Baselines accounted per platform; cross-platform comparison meaningless.

Sample fixtures lack `@font-face`; glyphs from OS font stack (macOS uses Georgia/-apple-system, Playwright Linux image uses Liberation/FreeSans/Noto). So **each platform has its own directory and threshold**, only one project instantiated at a time. <!-- playwright.config.ts:5-15 -->

| Suite | Coverage | macOS directories / thresholds | Linux directories / thresholds |
|---|---|---|---|
| Atomic `/design/atoms` | 12 atoms × 3 viewports × 2 themes = 72 | `design-atoms/` · `maxDiffPixelRatio: 0.01` | `design-atoms-linux/` · `maxDiffPixels: 0` |
| Page-level | 7 pages × 3 viewports × 2 themes = 42 | `pages/` · `maxDiffPixelRatio: 0.001` | `pages-linux/` · `maxDiffPixels: 0` |
| State-level (§7.2) | 3 pages × 2 states × 3 viewports × 2 themes = 36 | `pages-states/` · `0.001` | `pages-states-linux/` · `maxDiffPixels: 0` |
| Player elements | 3 variants × 2 themes × 2 viewports = 12 | `design-organism/` · `0.001` | `design-organism-linux/` · `maxDiffPixels: 0` |

- **CI only recognizes the four Linux suites, criterion is `maxDiffPixels: 0`** — same image, same font pack, same browser build number, re-render measured at 0 pixel drift. **Never relax it just to make one run pass**. <!-- playwright.config.ts:76-80 · D-0173 -->
- Platform decided by `PLAYWRIGHT_BASELINE_PLATFORM`; defaults to `process.platform` if unset. **Do not run two projects simultaneously** — comparing this machine's pixels against another machine's PNG yields meaningless conclusions.
- Page-level does not share atomic 1% threshold: full-page image is much larger, 1% allows an entire card to shift without alarm, so macOS tightened to 0.1%; player elements are tiny boxes like 336×46, proportional threshold is **per box** allowance, 0 pixels would flag slider sub-pixel edges red 4/12. <!-- playwright.config.ts:40-70 -->

## 2. Directories and totals (330 PNGs)

```
e2e/__screenshots__/
├── design-atoms/ 72 macOS atomic
├── design-atoms-linux/ 72 Linux atomic (CI criteria)
├── pages/ 42 macOS page-level (non-gate since H-11, excludes second segment)
├── pages-linux/ 48 Linux page-level (CI criteria, includes /culture/ second segment 6 shots)
├── pages-states/ 36 macOS state-level
├── pages-states-linux/ 36 Linux state-level (CI criteria)
├── design-organism/ 12 macOS player
└── design-organism-linux/ 12 Linux player (CI criteria)
```

Total Linux 168 + macOS 162 = **330**. Naming rule `<page>-<theme>-<width>.png` (atomic is `<component>-<theme>-<width>.png`, state-level is `<page>-<state>-<theme>-<width>.png`, player is `player-<state>-<theme>-<width>.png`), fixed by `snapshotPathTemplate` to corresponding project directories. Page-level capped at 3600px and needing to preserve footer (currently only `/culture/`) append continuation `<page>-<theme>-<width>-2.png`; continuation captured in same test, **test count unchanged**. macOS page set from H-11 onward no longer a gate (CI only runs Linux, local macOS also fails to pass), so no second segment added.
**Each suite counts separately, not merged into one number**: `ci.yml` has `pages 42` / `states 36` / `player 12` each with `grep -qE` hard-asserted counts; `atoms 72` relies only on exit code, no count assertions. Merging into a total, one suite entirely skipped or under-run still shows green.

## 3. Screenshots must be reproducible: six hard prerequisites

1. **Fixed content**. Page-level and state-level both run on `e2e/fixtures/pages-visual/content/article` (`CONTENT_ARTICLE_BASE` refers to past), no touching `src/content/article/` — otherwise adding one article shifts home/archive/popular entirely, gate fails on theme-unrelated changes. Build must be in same CI image as screenshots: Node's `localeCompare` default sort varies with `LANG` (host `zh_CN.UTF-8` puts Chinese tags first, container `C.UTF-8` puts them last), host build makes `/archives/` tag cloud block falsely red.
2. **Every fixture must carry `upDate`**. Missing falls back to `new Date()`, baseline encodes "generation day" into pixels; `build-pages-baseline.mjs` errors out directly.
3. **`ARTICLE_REPO_PATH` points to non-existent path**. Otherwise `src/utils/git-date.ts` reads `git log` from the local repository on a dev machine, skips in CI, same source renders different dates on two platforms.
4. **All third-party traffic stubbed or blocked**: any request leaving localhost, images respond with 1×1 PNG (R2/CF image resize, random covers, friend avatars), scripts and services aborted (umami, Waline API, hitokoto, CDN-hosted mermaid).
5. **Self-run JS must be frozen**: home hero's `TypewriterText` is JS timed rotation, `animations: "disabled"` cannot stop it — spec destroys instance and restores first build-time sentence. State-level build adds `scripts/visual/freeze-clock.cjs` to keep "N days ago" out of pixels.
6. **Lazy-load forced visible, screenshot height capped at 3600 CSS px**: otherwise below-fold `loading="lazy"` images appear intermittently per scroll timing; 19k px long-form full capture neither reviewable nor catches new regressions. Pages needing to preserve footer (`SEGMENTED_PAGES`, currently only `/culture/` heatmap) segmented at 3600px: first segment keeps original name, continuation `-2`, test count unchanged.

<!-- e2e/pages.visual.spec.ts header comment · scripts/visual/build-pages-baseline.mjs · build-state-baseline.mjs -->

## 4. Baseline update standard procedure (CI criteria are the four Linux suites)

**CI criteria are the four Linux suites only** (§1, `maxDiffPixels: 0`). macOS `pages/` (page-level) has been a non-gate since H-11 and is not regenerated for copy/text changes (owner decision 2026-12-24); for copy changes update only `e2e/__screenshots__/pages-linux/`. macOS sets that are still maintained locally follow step 2 below; macOS `pages/` is skipped unless the owner explicitly asks.

```bash
# 1. Build with fixed content (overwrites dist/; re-run pnpm build for normal preview)
pnpm visual:build:pages

# 2. macOS baselines
pnpm exec playwright test e2e/pages.visual.spec.ts --update-snapshots

# 3. Linux baseline: must run in same CI image, browser installed fresh per lockfile
#    Image tag and @playwright/test version must match; when upgrading playwright, update both places.
docker run --rm --ipc=host -v "$PWD":/work -w /work \
  -e PLAYWRIGHT_BASELINE_PLATFORM=linux \
  mcr.microsoft.com/playwright:v1.66.1-noble \
  bash -lc 'npm i -g pnpm@12.10.1 && pnpm install --frozen-lockfile && \
            pnpm exec playwright install --with-deps chromium && \
            node scripts/visual/build-pages-baseline.mjs && \
            pnpm exec playwright test e2e/pages.visual.spec.ts --update-snapshots'

# 4. Verify: two consecutive runs must both pass
pnpm exec playwright test e2e/pages.visual.spec.ts
```

State-level swap to `pnpm visual:build:states` + `e2e/pages-states.visual.spec.ts` (`PW_SKIP_PREVIEW=1`, it spins its own static server, does not read `dist/`). Atomic/player same swap to corresponding specs.

- **Manual diff review required before commit**: CI never auto-updates baselines.
- **Linux suite cannot reuse host `node_modules`**: `rolldown` is native binary, macOS version crashes in Linux container (symptom `✗ empty build failed`). Use named volume `-v zcblog-linux-nm:/work/node_modules` to `pnpm install --frozen-lockfile` inside container. Image lacks corepack (`ci.yml` from v1.65.0 measured `corepack: not found`), container uses `npm i -g pnpm@12.10.1` to install pnpm, aligned with `packageManager`; `npm` occasional TLS `ECONNRESET` retry. <!-- D-0173 -->
- Add/remove baseline page: change `e2e/pages.visual.spec.ts`'s `PAGES`, regenerate the **Linux** set (the CI criterion), and post diff screenshots in PR. macOS `pages/` is a non-gate from H-11 onward and is not regenerated; `SEGMENTED_PAGES`'s continuation only adds the Linux set.
- `loading` and `filtered-empty` two states **currently not in matrix** (`EntityStatus` only has `ok|empty|error`, filter UI not merged). Generating those two states for `main` would only record `ok` layout as fake states — better missing than fake. <!-- D-0156 unresolved · scripts/visual/build-state-baseline.mjs -->

## 4.1 Browser version change inevitably turns entire baseline red (not a regression)

"Re-render 0 pixel drift" premise is **same browser build number**. Playwright browser revision follows npm version (1.63 → `chromium_headless_shell-1243`, 1.65 → `-1254`), while image tag is independent: once they diverge, result is:

| Phenomenon | Meaning |
|---|---|
| `browserType.launch: Executable doesn't exist at /ms-playwright/chromium_headless_shell-1254/...` | **Image lacks new browser version**. Not a code issue, workflow missing `playwright install` |
| 42 pages all red, each page ratio ~0.01, red dots on diff images all at text stroke edges | **Browser changed font rasterization.** Subpixel AA changed, not layout breakage |

**Criterion: Check the distribution of ratio, not per-page numbers.** When the layout is genuinely broken, diff ratios vary across pages (some 0.03, some 0.4); with pure rendering noise, **all pages cluster at the same tiny ratio** (measured: all 42 pages in PR #9 were 0.01). Then use vision to inspect a diff image and confirm the red dots are 'scattered specks along stroke edges' rather than 'continuous red edges matching element outlines'.

**When seeing this all-red pattern, do not hunt in business code.** Order is:

1. Confirm whether browser version changed (compare `package.json`'s `@playwright/test` with workflow image tag)
2. Version did change → **regenerate the Linux suites** (and any macOS set still maintained locally, except non-gate macOS `pages/`), and note in PR "regenerated due to Chrome X→Y font rendering change"
3. Before regenerating, spot-check 2–3 diff images with vision to confirm differences only at text edges, no shifts, no spacing changes

**Do not relax `maxDiffPixels: 0` to 0.01 to "fix" it.** That would make this gate miss real 1px shifts — exactly why it exists.

### Workflow iron rules

**Do not rely on preinstalled browser in image.** Image provides only system deps (fonts, libs); browser must be installed fresh per lockfile:

```yaml
- name: Install Playwright browsers (version follows lockfile; do not rely on image tag)
  run: pnpm exec playwright install --with-deps chromium
```

`a11y-pr.yml` / `a11y-nightly.yml` have always done this; `ci.yml`'s visual job missed this step once, causing 12 atom docs cases to fail on `browserType.launch` when dependabot upgraded playwright. <!-- D-0190 -->

## 5. Pitfall: old baselines may encode defects

**Most expensive lesson**: 36 state-level baselines all red on current code under 36/36, dimensions identical, full-image diff 1.691%, clustered into 11 vertical bands. Root cause was not "stale baseline" — old baseline treated "`tabler:category` icon missing" bug as correct visual state — icon width 0, right-side elements in same flex container shifted left 15px. After fixing icon, page changed correctly, baseline then correctly turned red. <!-- D-0173 · pitfalls §1.1 -->

Therefore **before regenerating baseline you must answer "is this diff intentional?"**, if you cannot answer, investigate:

1. **Check dimensions first**: expected / actual sizes differ → layout really moved, treat as regression.
2. **Sizes identical, diff covers entire page** → 90% chance it's **scrollbar presence/absence** (content width trimmed ~15px, every line "off by a bit", characteristic diff forms full-height vertical band at right edge). Re-run; if still reproduces, check whether `dist/` was produced by `pnpm visual:build:pages`.
3. **Diff clusters into bands** → run shift scoring: `dx=+N px` match rate near 100%, `dx=0` noticeably lower → whole-page shift (flex/icon/spacing), not antialiasing.
4. **Use controlled experiment to pin root cause**: revert suspect commit only, keep rest, re-run. 36 passed = that commit.

**Never** use `--update-snapshots` to mask false reds. Baseline is the criterion, not a snapshot of status quo.

## 6. Other common sources of false reds

- **`reuseExistingServer: false`**: runner starts its own `astro preview`. Symptom of old version reusing leftover server is `net::ERR_CONNECTION_REFUSED` or comparing against stale `dist` — not pixel diff.
- **Fixed address `127.0.0.1`**: `astro preview` defaults to listening on `[::1]`; using `localhost` causes drift between IPv6/IPv4.
- **Do not increase `workers: 1`**: 42 full-page screenshots and runs will stress preview server and font loading into timing flakes; failure logs look identical to real regressions.
- **Parallel jobs swapping ports**: `PW_PREVIEW_PORT=4337` / `PW_STATES_PORT_BASE=4411`, do not share 4321 and 4401–4402.
- **`astro preview` uses `--ignore-lock`, not `--force`** (`--force` belongs only to `astro build`; if written it is silently ignored; leftover preview causes entire suite to run zero cases).

<!-- README.md "Visual baseline (screenshot regression)" · playwright.config.ts -->

## 7. Screenshot audit pipeline (not pixel diff)

`e2e/export-audit.spec.ts` (`pnpm audit:a11y`) is another line: denominator comes from `dist/` (when entering a product page it must be audited, no manual routing table), do three things—full-site dark page by page (theme effective + dark surface not bright + 1440 no horizontal overflow), axe WCAG 2.x A/AA page by page (serious/critical = 0, incomplete only record), 4 pages × 2 themes × 3 viewport mobile overflow matrix.

- `AUDIT_SHOTS=1` only writes `docs/_reviews/M2-12/screenshots/**`, CI does not write to disk; details fall into `audit-data/{dark-pages,axe,mobile}.jsonl`.
- Run on `a11y-pr.yml` (12 route smoke) and `a11y-nightly.yml` (full strict) respectively.
- It answers "whether it's right/can it be used", pixel baseline answers "whether it looks changed". The two complement each other and cannot replace each other.
