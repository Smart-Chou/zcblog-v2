# M8-2 three-page closure verification report (Projects / Devices / Skills)

Card: `t_1ded9be6` (`blog-qa`) Date: 2026-11-10 Worktree: `~/Documents/WebSiteCode/zcblog-v2`
Upstream: `t_bedb46d0` (Projects page), `t_ac163da2` (Devices page), `t_0edb8cfb` (Skills page)
HEAD: `3f3ce0c` (includes concurrent card M7-4b WIP) + three pages uncommitted changes

---

## 0. Conclusion

**REQUEST_CHANGES**

| Item | Results |
|---|---|
| `gates:all` | **9/10 PASS**; only red `verify-doc-drift D3` (mismatch=16) **proven unrelated to M8-2**, responsibility card `t_72873bbc` (also changed `scripts/gates/check-tokens.mjs` added G-T7). Evidence see §1.2 |
| Three-page e2e (added 3 specs, 35 cases) | **35/35 PASS** |
| Existing C-1 contract e2e (2 specs, 36 cases) | **35 passed / 1 failed** ← blocking item |
| Visual baseline macOS | **54/54 × 2 passes, 0 diff** |
| Visual baseline Linux | **54/54 × 2 passes, 0 diff** (18 new snapshots generated this round) |
| Real data does not rollback | PASS (no mock rollback path; three states controlled via build-time flags only) |
| a11y spot check | PASS (axe 0 violations / 0 incomplete, keyboard + focus ring + 44px) |

### Prohibitions (1 item, responsible page: devices page)

**B-1 Device page changes group container class from `.entities-section` to `.entity-group`, breaking existing C-1 contract test—pick one fix:**

```
e2e/pages-c1-devices-games.spec.ts:276
  await expect(page.locator(`${DEVICES.shell} .entities-section`)).toHaveCount(groups);
  → Expected: 2   Received: 0
```

- On HEAD, `src/pages/devices/index.astro`'s group `<section>` is `class="entities-section"` (`git show HEAD:src/pages/devices/index.astro | grep -c 'class="entities-section"'` = 1 template → renders 2 groups); after redo changed to `class="entity-group"`; same test file only updated one selector (`.device-card__status-dot` → `.status-pill__dot`), missed this one.
- The same contract in `/games/` still counts groups using `.entities-section` (`e2e/pages-c1-devices-games.spec.ts:312`, passing), so this is a **unilateral rename on the device page**, not an outdated test.
- Fix A (recommended, zero pixel impact): Change the assertion to `[data-entity-group]`—empirically, this selector hits 2 elements in `/devices/`, equal to `data-devices-groups=2`, and it is already the filter hook for `entity-filter.ts`. Cost: The contract shifts from 'section class name' to 'data hook', with stronger semantics.
- Fix B: Attach both `<section>` and `class="entity-group entities-section"` to the group. Note that `.entities-section { gap: var(--space-6) }` but not `.entity-group { gap: var(--space-4) }`; having both coexist changes spacing → must synchronously regenerate the 6 macOS + 6 Linux baselines for `/devices/`.
- Acceptance: `playwright test e2e/pages-c1-devices-games.spec.ts` all green + (if choosing B) `pages.visual` 54/54 twice.

### Non-blocking items (3 items, cards created individually)

| # | Issue | Impact | Fix |
|---|---|---|---|
| N-1 | The webServer in `playwright.config.ts` uses `astro preview --force`, but astro 7.3.6 preview **does not have the `--force` flag** (only `--ignore-lock`); residual `.astro/preview.json` causes the entire run to report `Another astro preview server is already running` directly | Local false red (hit twice in this round's tests); CI containers have no residuals, so they are unaffected | **Fixed (`t_510a202e`)**: Changed `--ignore-lock` + `PW_PREVIEW_PORT` port override, clarified the actual mechanism in README; see §4.4.1 for evidence |
| N-2 | State-level pixel baselines (spec §7.2, 3 pages × empty/error/loading × 2 themes × 3 viewports = 54 images) still only have screenshots, not connected to pixel gate | State regression can only rely on DOM assertions | **Fixed (`t_510a202e`)**: `build-state-baseline.mjs` + `pages-states.visual.spec.ts` + independent project/snapshot directory + `ci.yml` independent count assertion; see §4.4 for evidence |
| N-3 | Three pages share `src/scripts/entity-filter.ts`, whose `init()` attaches another click delegation to `document` on every `onPageReady`; swup page changes do not clean up | Expected behavior is multi-select chips being toggled twice (appearing unresponsive). **Empirically harmless**: The `root.contains(chip)` guard makes old listeners idle on new DOM; chips still toggle normally after 3 swup round trips (§5.2). Potential debt, non-blocking | Recorded, not scheduled |

---

## 1. Gate results (`gates:all`)

### 1.1 Item by item

| Gate | Results | excerpt |
|---|---|---|
| `verify-atoms` | PASS | 18/18（P1–P10 + A1–A8） |
| `verify-atom-docs` | PASS | 8/8 (12 documents × 7 sections × 5 tables) |
| `verify-component-inventory` | PASS | `total=47 dup=0`（atoms 12 / ui 23 / page-organisms 11 / layout 1） |
| `verify-doc-drift` | **FAIL** | `mismatch=16` (D1/D2/D4 PASS, only D3 contrast numbers) |
| `check-tokens` | PASS | 11/11 |
| `verify-surface-tokens` | PASS | `new_hits=0` (new hard-coded px on pages = 0) |
| `verify-entities` | PASS | 9/9，0 WARN |
| `verify-package-boundary` | PASS | `packages=3 violations=0` |
| `verify-overlay` | PASS | `classified=1437 unclassified=0` |
| `verify-icon-sprite` | PASS | 8/8 |

Commands (`pnpm` not in this session's PATH, run equivalent node script directly; `gates:all` is just these 10 commands executed in order):

```bash
cd ~/Documents/WebSiteCode/zcblog-v2
for g in verify-atoms verify-atom-docs verify-component-inventory verify-doc-drift \
         check-tokens verify-surface-tokens verify-entities verify-package-boundary \
         verify-overlay verify-icon-sprite; do node scripts/gates/$g.mjs; done
```

### 1.2 D3 FAIL attribution (unrelated to this card, proven by three experiments)

All failing items are contrast numbers in Appendix §5.6.13-B, involving `alert / breadcrumb / button / input / link / pagination / tag` seven atom documents—**none of the three pages are included**; new token count for device/skill pages is 0.

| Experiments | Approach | Results |
|---|---|---|
| E1 | Current working tree (three-page changes + concurrent card DESIGN changes) | `RESULT FAIL mismatch=16` |
| E2 | `git archive HEAD` (`3f3ce0c`, none of the three page changes are in) | `RESULT PASS mismatch=0` |
| E3 | Current worktree + revert `docs/DESIGN.md` / `docs/DESIGN.vendor.json` to HEAD version | `RESULT PASS mismatch=0` |

E2 shows HEAD clean; E3 shows **only source of red is `docs/DESIGN.md`'s uncommitted changes**. `git diff docs/DESIGN.md` shows `fg-link / bg-canvas 5.76 → 8.02`, `fg-on-accent / accent-solid 4.66 → 6.75`, `ring-focus / bg-canvas 4.44 → 6.43` etc. recalculated row by row, and adds `fg-subtle / bg-raised`, `border-strong / bg-raised` two rows; same card also adds G-T7 "§3.4.7 contrast table per-row actual calc" in `scripts/gates/check-tokens.mjs`. `src/styles/tokens/tokens.json` and all token CSS **unchanged** (`git status` no relevant files), so three pages' pixel output unaffected (visual baseline all green proves).

Conclusion: `gates:all`'s 9 green gates cover all M8-2 machine criteria; 10th red is `t_72873bbc`'s half-baked doc change; card wraps up by syncing `_docs/data/*.json`'s measured values to turn green again (should rerun E1 to verify).

---

## 2. Three new specs (this run actual)

| spec | Count | Results | Coverage highlights |
|---|---|---|---|
| `e2e/projects-redesign.spec.ts` | 12 (11 functional + 1 tri-state) | **12 passed** | KPI actuals, single/multi select OR/cross-group AND/clear/no results, keyboard Tab+Enter+focus ring, 375 collapse + KPI 2×2, 375/768/1280 dual-theme no overflow, axe 1280 light/dark + 375 expanded, tri-state real build (4.0m) |
| `e2e/pages-devices.spec.ts` | 14 (13 functional + 1 screenshot) | **14 passed** | Bilingual routing/single h1, KPI 4 blocks absolute values, zero count no render, cross-group AND, no-results two copy sets, 375 collapse + 44px + card single-col, axe desktop dual-theme + 375 expanded, extra-long name/unknown enum boundaries, tri-state real build (`PUBLIC_DEVICES_STATE`, 4 builds) |
| `e2e/pages-m8-skills.spec.ts` | 9 | **9 passed** | KPI actuals no relative time, domain single pick, domain×level AND, no-results empty state, keyboard, dl/ul/scale aria-hidden, 390 collapse + 44px, loading/error build-time toggle |

- Three specs total **35 cases, 0 failures, 0 skipped** (`grep -c skipped` = 0).
- Empty and boundary states **not skipped**: `PUBLIC_PROJECTS_STATE / PUBLIC_DEVICES_STATE / PUBLIC_SKILLS_STATE` drives **real `astro build`** (each writes private outDir), assertions read build artifact HTML; `empty` uses `normalizeCollection(..., {force:"empty"})` real response, `loading` forks before normalization (no fake entries), `error` outputs `role=alert` + reason code + retry link.
- Only conditional skip: `projects-redesign.spec.ts:236` `test.skip(plan === null, "当前数据里不存在「必然为空」的状态×技术组合")`. Not triggered on real data this round (35 passed / 0 skipped), but it is a "data change silently drops one test" pattern; recommend later change to hard assertion or remove.

---

## 3. Existing C-1 contract spec (regression)

| spec | Count | Results |
|---|---|---|
| `e2e/pages-c1-projects-skills.spec.ts` | 18 | **18 passed** (axe dual-theme 0/0, focus ring 2px `rgb(166,51,27)` = `#a6331b`, projects 5 cards/2 external, skills 4 groups 19 items, empty data real build 2.2m) |
| `e2e/pages-c1-devices-games.spec.ts` | 18 | **17 passed / 1 failed** ← blocker B-1 |

Failure verbatim (`e2e/pages-c1-devices-games.spec.ts:276`):

```
Error: expect(locator).toHaveCount(expected) failed
Locator:  locator('.entities--devices .entities-section')
Expected: 2   Received: 0   Timeout: 5000ms
```

---

## 4. Visual baseline: inventory and adjudication

### 4.1 Scope and isolation (important)

This repo has 4 cards in parallel in same worktree as of 2026-11-10. First run of `pages.visual` on **main worktree** showed 18 red (home / archives / 404 × 3 viewports × 2 themes); per-image evidence confirmed **sibling cards rewrote `dist/` with real content** (footer changed from fixture `6 文章 / 14 标签 / 4.8k 字数` to real `85 文章 / 272 标签 / 134.4k 字数`, 404 recommendation cards also swapped from fixture articles to real articles). **This is not implementation drift, it's a build directory race**: `pages.visual.spec.ts` reproducibility rests on "preview built from `scripts/visual/build-pages-baseline.mjs` fixtures"; once dist is replaced, premise is gone.

Therefore all visual conclusions in this report come from **isolated copy** (rsync a copy without `/dist`, `/.git`; build + test inside copy):

```bash
S=~/Documents/.../scratch/macos-m82
rsync -a --exclude '/dist' --exclude '/dist-*' --exclude '/.git' --exclude '/.astro' \
      --exclude '/test-results' --exclude '/playwright-report' ./ "$S"/
# Note: `--exclude dist` (no trailing slash) excludes node_modules/.pnpm/*/dist as well, astro won't start in copy
```

`fixture-markers: 4.8k` used as "this preview is indeed fixture content" self-check string; queried once before and after test run.

### 4.2 macOS（`e2e/__screenshots__/pages/`，`maxDiffPixelRatio 0.001`）

| Results | Details |
|---|---|
| pass 1 | **54 passed** (9 pages × 2 themes × 3 viewports) |
| pass 2 (no `--update-snapshots`) | **54 passed** |

All new/changed baselines generated and re-run within their three leaf cards; this round only confirms "no baseline changes, two consecutive runs 0 diff" — conclusion: **no residual diff on macOS, all baselines current for implementation**.

### 4.3 Linux（`e2e/__screenshots__/pages-linux/`，`maxDiffPixels 0`）

Ran inside official image `mcr.microsoft.com/playwright:v1.63.0-noble` (same image as `ci.yml` `visual` job). First full run got **48 passed / 6 failed**, all 6 are `/projects/`; evidence: old baseline 1280×1843, new render 1280×2537 (old layout was list, new is hero+KPI+filter+card grid), i.e. **Linux `/projects/` baselines still at pre-redesign state**.

Disposition (executed and landed this round):

| Page | Linux baseline status | Result |
|---|---|---|
| `/projects/` | Old baseline (pre-redesign layout) → **regenerate 6** | Expected change, update baseline |
| `/devices/` | Missing 6 → **create 6** | Fill baseline gaps |
| `/skills/` | Missing 6 → **create 6** | Fill baseline gaps |
| Remaining 6 pages (home/article/archives/albums/culture/404) | Existing → **untouched, 0 diff** | No change |

After regeneration, ran twice: **54 passed / 54 passed, 0 diff**, `pages-linux` directory 54 files (= 9 pages × 6). Files copied back to main worktree: `projects-*.png` 6 modified (`M`), `devices-*`, `skills-*` 12 new (`??`).

```bash
docker run --rm --ipc=host -v "$S":/repo -w /repo \
  -e PLAYWRIGHT_BASELINE_PLATFORM=linux mcr.microsoft.com/playwright:v1.63.0-noble \
  bash -lc 'corepack pnpm install --frozen-lockfile && node scripts/visual/build-pages-baseline.mjs &&
            ./node_modules/.bin/playwright test e2e/pages.visual.spec.ts --update-snapshots -g "projects-|devices-|skills-" &&
            ./node_modules/.bin/playwright test e2e/pages.visual.spec.ts --retries=0' # rerun to verify stability
```

### 4.4 State-level pixel baseline (spec §7.2): integrated (follow-up card `t_510a202e`)

Three pages' empty/error/loading states originally only had screenshots (`blog2.0/docs/_reviews/M8-2-projects/states/` 6 + several per device/skill), **not in pixel gate**. Reason: it requires "one independent build per state + one static server per state", while `playwright.config.ts` at the time had only one `webServer`, count assertions (`ci.yml`'s 54) would change accordingly; closure round logged as follow-up per "no scope expansion" principle. **Gap closed in `t_510a202e`**:

| Layer | File | Approach |
|---|---|---|
| Build | `scripts/visual/build-state-baseline.mjs` | Build a full site snapshot for each state to `.visual-states/<state>/` (`PUBLIC_{PROJECTS,DEVICES,SKILLS}_STATE` enabled: each page only reads its own switch, ensuring build and pagination build artifacts are equivalent, cost 1/3); use fixture articles (footer article count, otherwise baseline drifts with content repo); after build, assert that all three HTML files contain `data-<page>-status="<state>"` (HTML attributes are compressed without quotes, so regex is used to support both styles) — fail if the switch is invalid, rather than recording an OK state as a baseline |
| Service | `e2e/_support/static-server.ts` | stdlib `node:http` is a read-only static service; `beforeAll` starts three ports within the spec (4401–4403, `PW_STATES_PORT_BASE` is portable), `afterAll` is disabled; does not touch `dist/`, does not touch `astro preview`, and does not write a lock; errors out if the port is occupied instead of comparing against other builds |
| Snapshot | `e2e/pages-states.visual.spec.ts` | 3 pages × 3 states × 3 viewports (375/768/1280) × 2 themes = **54 images/platform**; `beforeAll` reports "run `visual:build:states` first" if build is missing; each case asserts `data-<page>-status=<state>` and horizontal overflow ≤1px before taking a screenshot |
| Configuration | `playwright.config.ts` | Third project: `chromium-pages-states` (`pages-states/`, macOS 0.1%) and `chromium-linux-pages-states` (`pages-states-linux/`, Linux 0 px); atoms' `testIgnore` excludes both sets of page-level specs; `PW_SKIP_PREVIEW=1` does not start the `dist` preview server |
| CI | `.github/workflows/ci.yml` | Added build step + two **independent** `grep -qE "^ +54 passed"` assertions (separate from the 54 page-level ones: directories and data sources differ, so merging counts would allow one set to skip entirely while still passing); renamed job to `atoms 72 + pages 54 + states 54`; updated `timeout-minutes` from 25 to 35 |

Measured (local macOS + `mcr.microsoft.com/playwright:v1.63.0-noble`):

| Run | Results | Notes |
|---|---|---|
| macOS baseline generation (`--update-snapshots`) | 54 images, 1.6m | Spot check `skills-empty-light-1280` (dashed empty state container + wrench icon + "No skill entries yet") and `skills-loading-light-1280` (skeleton blocks) to confirm real states are recorded; footer `6 文章 / 14 标签 / 4.8k` = fixture |
| macOS recheck pass 1 / pass 2 (project threshold 0.1%) | 54 passed ×2 | 1.3m / 1.4m |
| macOS **strict 0 px** pass 1 / pass 2 (temporary config reduced states threshold to `maxDiffPixels: 0`) | 54 passed ×2 | This is evidence of "two-pass 0 diff," not "within 0.1%" |
| Linux generation (inside container) | 54 images | 3.1M, independent of macOS |
| Linux recheck pass 1 / pass 2 (0 px) | 54 passed ×2 | 1.2m / 1.2m |
| Real working tree: `.visual-states` rebuild + `corepack pnpm test:visual:states` (script entry, default ports 4401–4403) | 54 passed | Build time 35.5s; another `PW_STATES_PORT_BASE=4411` also passed with 54 (portable ports available) |

**Scale metric**: The 24 images in spec §7.2 only cover partial states; actual count by "3 pages × 3 states × 2 themes × 3 viewports" is **54 images/platform**, which is a separate tally from the 54 page-level ones. All three numbers (`PAGES × STATES × THEMES × VIEWPORTS`, `ci.yml` job name and two assertions, and the README table) are now consistent.

#### Fixed false server error in 4.4.1 (§0 N-1)

The `astro preview --force` in `webServer.command` does **not exist** in 7.3.6 (`astro preview --help | grep -c -- --force` = 0; `--force` is the cache clear switch for `astro build`). Consequently, old configs would exit immediately upon startup if other preview instances existed, resulting in zero cases run. Evidence (scratch directory outside `.scratch-audit`, see card for logs):

| Experiments | Results |
|---|---|
| A is alive on 4450 (lock points to it); running old command `--port 4451 --force` | **exit 1**: `Another astro preview server is already running. URL: http://127.0.0.1:4450 PID: … Run astro preview stop … or use astro preview --force to replace it` — errors out suggesting a non-existent flag, which is the original source of the typo |
| Same, run new command `--port 4451 --ignore-lock` | Normal start, `HTTP 200`, and **does not rewrite** lock (`Starting a new preview server alongside the one already running at …`) |
| Acceptance state 1: sibling preview (4450) alive, `playwright test e2e/pages.visual.spec.ts` (default 4321) | **54 passed**, sibling preview still `HTTP 200` after run (not killed by mistake) |
| Acceptance state 2: no preview running (`.astro/preview.json` keeps old pid) | **54 passed** |
| Port override `PW_PREVIEW_PORT=4337` | **54 passed** (escape hatch when local 4321 occupied by parallel card, no need to fork a config) |

Repro (`t_510a202e`):

```bash
# State-level: build + two runs (macOS)
pnpm visual:build:states
pnpm test:visual:states                       # = PW_SKIP_PREVIEW=1 playwright test e2e/pages-states.visual.spec.ts
pnpm test:visual:states

# State-level Linux (CI same image)
docker run --rm --ipc=host -v "$PWD":/work -w /work -e PLAYWRIGHT_BASELINE_PLATFORM=linux \
  mcr.microsoft.com/playwright:v1.63.0-noble bash -lc 'corepack enable && \
  corepack pnpm install --frozen-lockfile && node scripts/visual/build-state-baseline.mjs && \
  PW_SKIP_PREVIEW=1 corepack pnpm exec playwright test e2e/pages-states.visual.spec.ts --retries=0'

# Page-level unaffected (switch port when local 4321 busy, don't fork config)
PW_PREVIEW_PORT=4331 pnpm test:visual:pages
```

Changed files: `playwright.config.ts` (third project + `--ignore-lock` + `PW_PREVIEW_PORT`/`PW_SKIP_PREVIEW`), `scripts/visual/build-state-baseline.mjs` (new), `e2e/pages-states.visual.spec.ts` (new), `e2e/_support/static-server.ts` (new), `.github/workflows/ci.yml` (job name + build step + two 54 assertions + timeout 35), `package.json` (`visual:build:states` / `test:visual:states`), `.gitignore` (`.visual-states/`), `README.md` (three baseline sets + concurrency notes), `e2e/__screenshots__/pages-states{,-linux}/` (54 each, new). `.visual-states/` are build artifacts (gitignored, deletable anytime).


### 4.5 `ci.yml` count reconciliation

`PAGES` = 9 items (home / article / archives / albums / culture / projects / devices / skills / 404) × 3 viewports × 2 themes = **54**; `ci.yml` job name and two `grep -qE "^ +54 passed"`, two error messages all 54 — **consistent**. Device page change-note "bump to 60 after three pages land" is arithmetic error (counted `/projects/` twice); skill page change-note's 54 is authoritative.

After `t_510a202e` added another same-value different-account **54**: `PAGES(3) × STATES(3) × VIEWPORTS(3) × THEMES(2)` = 54 state-level snapshots. `ci.yml` job name now `visual (atoms 72 + pages 54 + states 54 · linux baselines)`, two suites each have a pair of `grep -qE "^ +54 passed"` assertions (**not merged into one 108**: directory and data source differ, merge would let one suite skip entirely and still pass). README visual baseline table also three rows three numbers (72 / 54 / 54). Snapshot directory actual count: `pages` 54, `pages-linux` 54, `pages-states` 54, `pages-states-linux` 54.

---

## 5. Real data no-mock-regression spot check

### 5.1 No mock fallback path

| Check | Results |
|---|---|
| Three pages data sources | `~/data/entities/{projects,devices,skills}` (repo-internal TS module) → `normalizeCollection()` → view; no fetch, no JSON fallback |
| `grep -i "mock\|dummy\|fake"` three pages + C-layer components | Only hits comment "no mock fallback"; `src/data/entities/games.ts`'s `sample-*` is existing sample data, unrelated to three pages |
| `normalizeCollection`'s `force` params | Returns only `{status:"empty"}` / `{status:"error"}` two **states**, `items` always empty array, synthesizes no items |
| Filter implementation | `entity-filter.ts` only toggles `hidden` / `aria-pressed` / text, no requests, no URL change, no localStorage write, no sorting |
| Three-state trigger | `PUBLIC_*_STATE` build-time env var, e2e only; `loading` branches **before** data fetch, does not fabricate items |

### 5.2 Actuals and KPI self-consistency

| Page | Data files | Page assertions (e2e run logs) |
|---|---|---|
| Projects | `projects` 5 items, `updated 2026-11-02` | `[projects] 5 张卡 · 3 进行中 · 21 项技术 · 更新 2026-11-02` |
| Devices | `devices` 5 items, `updated 2026-11-04` | `[i18n] devices: 设备 / Devices · total 5 · groups 2`；`[devices] 5 台 · 2 个分类 · id 唯一` |
| Skill | `skills` 4 groups, `updated 2026-11-01` | `[kpi] 4 · 19 · 2 · 2026-11-01`；`[skills] 4 组 · 19 项`；`领域 5/19`、`领域+等级 3/19` |

The empty state is triggered by **an actual empty return**: the empty-data test case for C-1 uses real `astro build` to empty the content, then asserts `0 卡片 / 0 分组 + 路由 200`; the three pages share the same pattern; a filter with no results uses separate front-end-only copy (reproducible and clearable via the `frontend × exploring` combination).

### 5.3 swup filter items still work after page transition (tested on §0 N-3)

Suspected when reading source: click delegation on `document` increments each page transition, multi-select chip toggled twice. Tested (`window.swup.navigate` round-trip `/projects/ ↔ /skills/` 3 rounds then click tech stack chip):

| Round | chip `aria-pressed` | Visible items | Conclusion |
|---|---|---|---|
| Open directly | false → true | 5 → 2 | Normal |
| Round-trip once | false → true | 5 → 2 | Normal |
| Round-trip twice | false → true | 5 → 2 | Normal |
| Round-trip thrice | false → true | 5 → 2 | Normal |

Cause: old closure holds **root unloaded by swup**, `root.contains(chip)` is false → old listeners spin on new DOM. Probe script: `.scratch-audit/t_1ded9be6/swup-chip-probe.mjs`.

---

## 6. a11y spot check

| Item | Evidence |
|---|---|
| axe（wcag2a/aa + 21a/aa + 22aa） | `/projects/` 1280 light/dark + 375 expanded → 0 violations / 0 incomplete; `/devices/` desktop dual themes + 375 expanded → 0; `/skills/` light/dark → 0; C-1 suite's devices/games/projects/skills dual themes also 0 |
| Keyboard-reachable filter controls | `Tab` reachable chip, `Enter` switch `aria-pressed` (use cases on projects/skills/devices pages) |
| Focus visible | `[focus] outline 2px solid rgb(166, 51, 27)`, i.e., `--color-ring-focus`; filter chips and project external links have assertions |
| Touch Targets | 375/390 collapsed chips ≥ 44px (one each on three pages) |
| Semantic structure | Single h1, no skipping (bilingual), readings use `<dl>`, lists use `<ul role=list>`, notches/status dots `aria-hidden`, status text mandatory (not just color dots) |
| Contrast | Three pages, 0 new tokens; `--color-fg-*` usage within existing DESIGN combos (both `gates:tokens` G-T7 and `verify-surface-tokens` green) |

---

## 7. Legacy and follow-up

| # | Item | Responsibility recommendation | Blocking convergence |
|---|---|---|---|
| 1 | Devices page C-1 contract red (§0 B-1) | `blog-fe` | **Yes** |
| 2 | `playwright.config.ts`'s `--force` → `--ignore-lock` (astro 7.3.6 lacks `--force`); document `reuseExistingServer` strategy in README | `blog-fe` | No (local false positive) — **Closed: `t_510a202e` (§4.4.1)** |
| 3 | State-level pixel baseline + multi-build/multi-static service pipelines (spec §7.2) | `blog-fe` | No — **Closed: `t_510a202e` (§4.4)** |
| 4 | `entity-filter.ts`'s `document` listener accumulation (harmless in testing, but should `removeEventListener` before `init` or switch to `AbortController`) | `blog-fe` | No |
| 5 | Device page `.entity-group` vs project/skill `.entities-section` naming convergence; `.entity-kpi*/.entity-filter*` three CSS copies each stored separately should extract shared table | `blog-fe` | No |
| 6 | `docs/DESIGN.md` + `_docs/data/*.json` contrast sync (D3 back to green) | `t_72873bbc` parent card | No (not M8-2) |
| 7 | Old `.project-card*` rule still in `entities.css`; `SkillGroup.astro` no longer referenced — deletion is breaking, keep operator | operator | No |

Reproduction materials (this card temp dir, not checked in): `.scratch-audit/t_1ded9be6/`
`gates-all.log`、`e2e-c1.log`、`e2e-pages.log`、`build-real.log`、`linux-visual*.log`、
`swup-probe.log`, `pw-4323.config.ts` (backup Playwright config: port 4323 + `--ignore-lock`, to avoid sibling card using 4321).

---

## 8. Other fact checks

| Item | Measured | Result |
|---|---|---|
| `tsc --noEmit` | 0 error | PASS |
| Full build with real content | `479 page(s) built`（49.9s） | Differs by 1 from three-card report's 478 — extra is concurrency card M7-4b added `src/pages/design/components/annotations.astro`, **not M8-2 regression** |
| `pages-linux` file count | 54 | Consistent with `ci.yml` assertion |
| Skip for three specs | 0 | Empty/boundary states real execution |
