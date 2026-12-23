# M1-5b · CI-level visual gate (/design/atoms · Linux baseline)

- Date: 2026-11-03 (CI run 16:11–16:22 UTC) · Executed/reviewed by: `blog-qa` · Card: `t_9d4f9b9e` (parent cards `t_a4275cb0` / M1-5)
- Upstream basis: `docs/decision-log.md` D-0104 (M1-5 downgraded the visual gate to local-only, CI-level work spun off into a separate card), D-0105 (M1 exit audit), `_reviews/M1-5-gate.md` §3.4 (the four steps of this card)
- Tool versions: `@playwright/test` **1.63.0** (unchanged) · image `mcr.microsoft.com/playwright:v1.63.0-noble` (digest `sha256:eff16c30…`) · Node 24 (inside the image) · no new runtime dependencies
- **Conclusion: the visual gate has been upgraded from `local-only` to CI-level. Two real consecutive runs on CI, 72/72 PASS; change one token value → 15 failed / job red; revert → green.**

| # | Card acceptance items | Conclusion | Evidence |
|---|---|---|---|
| 1 | Same-version official image build | **PASS** | `docker manifest inspect` has amd64+arm64; inside the image `node -v` = v24.20.0 |
| 2 | Generate 72 Linux baselines with the same image into a separate directory | **PASS** | `e2e/__screenshots__/design-atoms-linux/` 72 images / 2.1 MB (commit `ec283c5`) |
| 3 | New CI job, without `--update-snapshots`, run twice in a row | **PASS** | run [41671558318](https://github.com/Smart-Chou/zcblog-v2/actions/runs/41671558318) → `72 passed (29.2s)` + `72 passed (28.2s)` |
| 4 | Negative verification: change a token → job red | **PASS** | run [41672633774](https://github.com/Smart-Chou/zcblog-v2/actions/runs/41672633774) → `15 failed / 57 passed`，`Visual regression · pass 1/2` failure |
| 5 | Threshold tightened to `maxDiffPixels: 0`, split by project | **PASS** | `playwright.config.ts`: macOS project verdict unchanged (`maxDiffPixelRatio 0.01`), Linux project `maxDiffPixels 0` |
| — | macOS baselines still runnable locally | **PASS** | Local rebuild of 408 pages → `72 passed (56.5s)` (project `chromium`, `design-atoms/`) |
| — | No new runtime dependencies; Playwright version unchanged | **PASS** | `package.json` no new deps; `@playwright/test` still `^1.63.0` |

---

## 1. Baseline and project split

Baseline is **platform-specific**: specimen has no `@font-face`, glyph metrics from system font stack. So two baseline sets coexist, one project per platform, only one instantiated per machine (comparing macOS pixels to Linux PNG is meaningless).

| Platform | Baseline directory | Playwright project | Decision thresholds | Generation environment |
|---|---|---|---|---|
| macOS | `e2e/__screenshots__/design-atoms/` (72 images, M1-4 kept as-is) | `chromium` | `maxDiffPixelRatio 0.01` (**unchanged**) | Local Chrome, `astro build` + `astro preview` |
| Linux | `e2e/__screenshots__/design-atoms-linux/` (72 images, new in this card) | `chromium-linux` | **`maxDiffPixels 0`** + default `threshold 0.2` | `mcr.microsoft.com/playwright:v1.63.0-noble` |

Implementation notes (`playwright.config.ts`):

- `PLATFORM` = `PLAYWRIGHT_BASELINE_PLATFORM` or `process.platform === "linux" ? "linux" : "macos"`; CI job explicitly writes `PLAYWRIGHT_BASELINE_PLATFORM: linux`.
- `projects` contains only one item; its `name` / `snapshotPathTemplate` / `expect.toHaveScreenshot` all come from `BASELINE_PROJECTS[PLATFORM]` — directory and threshold switch together by platform, avoiding mismatches like "baseline directory changed but threshold didn't".
- Spec no longer hard-codes thresholds (original hard-coded `maxDiffPixelRatio: MAX_DIFF_PIXEL_RATIO` would override config); threshold exists in only one place in config.
- Spec top comment rewritten: original "KNOWN LIMITATION — platform-specific baselines" replaced with two baseline paths + one "regenerate only inside image" command.

## 2. CI wiring

`.github/workflows/ci.yml` adds `visual` job (parallel to `test` / `gates`):

```yaml
visual:
    name: visual (design/atoms · linux baselines)
    runs-on: ubuntu-latest
    timeout-minutes: 20
    container:
        image: mcr.microsoft.com/playwright:v1.63.0-noble
        options: --ipc=host
    env:
        PLAYWRIGHT_BASELINE_PLATFORM: linux
```

Four design decisions:

1. **Image tag must equal `@playwright/test` version**. Browser build number in image (`chromium-1243`) is bound to Playwright version; cross-version screenshots are not comparable. When upgrading Playwright, image tag must be updated in sync (see §7).
2. **No `--update-snapshots`**, and `--retries=0`. Config CI default `retries: 2` would hide flakes; "72/72" must pass on first try.
3. **No content repo checkout**: `/design/atoms` does not depend on articles; gate must not be reddened by third-party API jitter; only runs `corepack pnpm exec astro build` (local 30s / with content 2m15s). Job measured 2m04s (install 40s + build 60s + two test runs 57s).
4. **Failure leaves evidence**: `if: failure()` uploads `test-results/` + `playwright-report/` (negative run step indeed produced `visual-diff` artifact).

Two incidental fixes (both within this card scope, no component/visual changes):

- `webServer.command` changed from `pnpm exec astro preview --port 4321` to `./node_modules/.bin/astro preview --port 4321 --force`. Reason: webServer started by `/bin/sh`; PATH may not have pnpm (local uses corepack shim, M1-5 §6 hit this before); `--force` because `.astro/preview.json` may retain killed process pid, without it `astro preview` exits directly causing false gate red (hit once locally).
- Initial CI (run `41670299522`) `test` job failed at `format:check`: 7 `.astro` + 3 css/json in M1 **never ran through prettier** (these files had only been in the working tree; CI saw them for the first time). Ran `prettier --write` and regenerated `tokens.css` for `tokens.json` (the generated artifact embeds the sha256 of `tokens.json`; formatting invalidates it — `check-tokens` G-T1 will catch it). **Formatting did not change rendering**: after formatting, the Linux baseline still 72/72 (0 px tolerance); no regeneration needed.

## 3. Evidence

### 3.1 green: run 41671558318 (push `0f2b76b`, main)

- URL: https://github.com/Smart-Chou/zcblog-v2/actions/runs/41671558318 · Conclusion `success`
- job name: `visual (design/atoms · linux baselines)` · 16:11:20Z → 16:13:24Z
- Two outputs (same job, same image, `--retries=0`):

```
Visual regression · pass 1/2 :: success
  ✓  72 [chromium-linux] › … › viewport 1440 › dark › skeleton-dark-1440 (369ms)
  72 passed (29.2s)

Visual regression · pass 2/2 (stability) :: success
  ✓  72 [chromium-linux] › … › viewport 1440 › dark › skeleton-dark-1440 (350ms)
  72 passed (28.2s)
```

- `test` (68s) and `gates` (5m23s) from the same run also both reported success.

### 3.2 red: run 41672633774 (`workflow_dispatch`, branch `probe/visual-gate-negative`, `7b30b38`)

Only one change: `tokens.json`'s `palette.accent.500` `#c84b31 → #2563eb`, and `node src/styles/tokens/build-tokens.mjs` regenerated `tokens.css` (`check-tokens` remained 10/10, so another gate wasn't to blame).

- URL：https://github.com/Smart-Chou/zcblog-v2/actions/runs/41672633774
- `Visual regression · pass 1/2 :: failure` → `pass 2/2 :: skipped` → `Upload visual diff on failure :: success`
- Output:

```
  15 failed
    … viewport 390 › light › button-light-390 / tag / input / pagination / alert
    … viewport 768 › light › button / tag / input / pagination / alert
    … viewport 1440 › light › button / tag / input / pagination / alert
  57 passed (50.1s)
```

- Single diff detail (Playwright original): `button-light-390` **24090 pixels (ratio 0.08 of all image pixels) are different**; `tag-light-390` 467 px; `alert-light-390` 721 px. Dark theme unaffected—dark theme roles go through `accent-400`, changes only land in light.
- Both `test` and `gates` jobs in this run are success: the visual gate turned red, not lint/type/unit/content gates.

## 4. What threshold tightening means (measured boundaries, don't misread)

- Area tolerance changed from `1%` to `0`: for the 0.054%–0.139% pixel change caused by the Alert text color change in M1-5, 72/72 passed under the old threshold; under the current criteria it would fail. This is the intended effect of this card.
- But **color tolerance remains pixelmatch default `threshold 0.2` (YIQ)**. Measured: `#c84b31 → #c0402a` (per-channel diff 7–11/255, ΔY≈0.04) does **not** trigger failure, 72/72 passes. That means the gate's sensitivity floor is 'single-pixel color diff ≥ 0.2 and area > 0', not 'any change'.
- Did not further lower `threshold`: going below 0.05 would include anti-aliasing noise, requiring re-validation of cross-run stability; this card doesn't do that (card constraint is 'don't raise threshold', also didn't require pushing threshold into noise zone). This goes into residual risks.

## 5. Reproduction / Maintenance

Regenerate Linux baseline (only do in image, not on macOS):

```bash
docker run --rm -v "$PWD":/work -w /work mcr.microsoft.com/playwright:v1.63.0-noble bash -lc \
  'corepack enable && corepack pnpm i --frozen-lockfile && corepack pnpm exec astro build && \
   corepack pnpm exec playwright test e2e/design-atoms.visual.spec.ts --update-snapshots'
```

- **Correct workflow for component/style changes**: first regenerate Linux baseline in image via `--update-snapshots` and commit, so PR diff shows binary changes; then regenerate `design-atoms/` locally on macOS (`PLAYWRIGHT_BASELINE_PLATFORM=macos`, default).
- **Upgrade Playwright**: `package.json` and image tag must be same version, otherwise browser build number changes → all 72 red. Regenerate both baseline sets at once when upgrading.
- **Re-run negative verification**: `gh workflow run ci.yml --ref probe/visual-gate-negative` (branch kept on remote, do not merge; cleanup with `git push origin --delete probe/visual-gate-negative`).
- Local macOS: `corepack pnpm exec astro build && corepack pnpm exec playwright test e2e/design-atoms.visual.spec.ts` → project `chromium`, threshold 1%.

## 6. Residual Risks / Not Done

1. **`threshold 0.2` blind spot** (§4): minor color adjustments (ΔY < 0.2) won't turn red. Need separate card to verify noise for stricter threshold.
2. **Image tag and Playwright version are manually synced**: no script enforces consistency. Optional follow-up: assert `package.json` version == image tag in ci.yml in `verify-atoms` or a small script.
3. **Only covers `/design/atoms`**: real pages (article page, home page) have no pixel gate; this card doesn't expand scope.
4. **`gates` job coupled with content repo**: visual job deliberately doesn't pull content repo, so article-related visual regressions not covered by this gate.
5. Probe branch `probe/visual-gate-negative` left on remote (this run headless, deletion not executed), only used for re-run negative verification.

## 7. Files changed in this card

| File | Content |
|---|---|
| `playwright.config.ts` | Dual-platform project (dir+threshold), `PLATFORM` selection, webServer changed to local bin + `--force` |
| `e2e/design-atoms.visual.spec.ts` | Threshold moved to config, comments changed to two baseline sets + regenerate commands |
| `e2e/__screenshots__/design-atoms-linux/*.png` | 72 Linux baselines (new) |
| `.github/workflows/ci.yml` | Added `visual` job (image / two passes / `--retries=0` / failure leaves evidence) |
| `src/components/UI/{atom,molecule}/*.astro`、`src/pages/design/atoms.astro`、`src/styles/{global.css,variables.css}`、`src/styles/tokens/tokens.json` | Only prettier formatting (no rendering changes) |
| `src/styles/tokens/tokens.css` | Regenerated, only `sha256` line changed |

Commits: `965a8e7` (M1 design system added to the repo; previously never committed) → `ec283c5` (this card: Linux baseline + CI wiring) → `0f2b76b` (formatting + tokens regeneration + `--force`).
