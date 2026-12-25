import { defineConfig, devices } from "@playwright/test";

/**
 * Visual baselines are platform-specific: the specimen fixture ships no `@font-face`,
 * so glyph metrics come from the OS font stack (Georgia/-apple-system on macOS,
 * Liberation/FreeSans/Noto in the Playwright Linux image). Each platform therefore
 * owns its own snapshot directory *and* its own threshold, and exactly one project is
 * instantiated per run — comparing this machine's pixels against the other platform's
 * PNGs is meaningless, so we never run both projects at once.
 *
 *   macOS → e2e/__screenshots__/design-atoms/       (maxDiffPixelRatio 0.01, M1-4)
 *           e2e/__screenshots__/pages/              (maxDiffPixelRatio 0.01, M5-11)
 *   Linux → e2e/__screenshots__/design-atoms-linux/ (maxDiffPixels 0, CI gate)
 *           e2e/__screenshots__/pages-linux/        (maxDiffPixels 0, CI gate)
 *
 * The Linux sets are generated inside `mcr.microsoft.com/playwright:v1.66.1-noble` — the
 * exact image `.github/workflows/ci.yml` (`visual` job) runs — so the gate is
 * deterministic instead of "close enough".
 *
 * M5-11 adds a second suite (`e2e/pages.visual.spec.ts`): six real pages × 2 themes ×
 * 3 viewports = 36 page-level baselines per platform. Both suites share the platform
 * choice; they differ only in snapshot dir, so each project matches exactly one spec file.
 */
const PLATFORM: "macos" | "linux" = (process.env.PLAYWRIGHT_BASELINE_PLATFORM ??
    (process.platform === "linux" ? "linux" : "macos")) as "macos" | "linux";

const BASELINE_PROJECTS = {
    macos: [
        {
            name: "chromium",
            dir: "design-atoms",
            match: /design-atoms\.visual\.spec\.ts$/,
            // M1-4 behaviour, unchanged: 1% of pixels may differ (font AA on macOS).
            expect: {
                toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled" as const },
            },
        },
        {
            name: "chromium-pages",
            dir: "pages",
            match: /pages\.visual\.spec\.ts$/,
            // Page shots are many times larger than atom specimens, so the same 1% ratio
            // would silently allow a whole card to move. 0.1% ≈ the macOS font-AA drift
            // measured on these pages while still red on any layout shift.
            //
            // ⚠️ CI-ONLY (H-11, 2026-11-20 decision): **do not expect it to pass locally.**
            // macOS local run of this project consistently 18 failed (home / archives / 404 ×
            // 3 viewports × 2 themes), measured diff **1%–17%**, while threshold is 0.1%.
            //
            // Root cause is not anti-aliasing: CI container (`…/playwright:v1.66.1-noble`) lacks
            // PingFang SC / Microsoft YaHei, all Chinese falls back to Noto Serif CJK,
            // full-page height measured expected 3270px vs actual 3296px (diff 26px),
            // overall content flow shift. **Both sides render different fonts, not different rasterizations of the same font.**
            //
            // Therefore **do not relax maxDiffPixelRatio below** — to get all green you would need to relax to 0.17,
            // that is no longer a gate. If local prediction of page-level visuals is needed, the only correct way is to run in a Linux container
            // (same stack as CI), see docs/_reviews/M5-15/h11-ci-only-visual.md.
            expect: {
                toHaveScreenshot: { maxDiffPixelRatio: 0.001, animations: "disabled" as const },
            },
        },
        {
            name: "chromium-pages-states",
            dir: "pages-states",
            match: /pages-states\.visual\.spec\.ts$/,
            // Same page-sized shots, same rationale as `pages` — also **CI-only** (H-11).
            expect: {
                toHaveScreenshot: { maxDiffPixelRatio: 0.001, animations: "disabled" as const },
            },
        },
        {
            name: "chromium-organism",
            dir: "design-organism",
            match: /pages-radio\.visual\.spec\.ts$/,
            // Element shots of the armed player (idle / expanded / error), 336×46 … 351×108.
            // On a box this small a ratio is a *per-box* allowance: 0.1% of 351×108 ≈ 38 px,
            // which is what the slider thumb's sub-pixel edge needs on macOS. Measured:
            // `maxDiffPixels: 0` reddens 4/12 shots on the thumb alone (documented in README),
            // so the ratio is the floor here, not a convenience.
            expect: {
                toHaveScreenshot: { maxDiffPixelRatio: 0.001, animations: "disabled" as const },
            },
        },
    ],
    linux: [
        {
            name: "chromium-linux",
            dir: "design-atoms-linux",
            match: /design-atoms\.visual\.spec\.ts$/,
            // Same machine, same image, same font packages → M1-4 measured 0 px drift on
            // re-render, so CI insists on an exact match. Never relax this to make a run pass.
            expect: { toHaveScreenshot: { maxDiffPixels: 0, animations: "disabled" as const } },
        },
        {
            name: "chromium-linux-pages",
            dir: "pages-linux",
            match: /pages\.visual\.spec\.ts$/,
            // Same reasoning: generated in this image, on fixed fixture content, with
            // third-party traffic stubbed → pixel-exact. M5-11 verified 0 drift over 2 runs.
            expect: { toHaveScreenshot: { maxDiffPixels: 0, animations: "disabled" as const } },
        },
        {
            name: "chromium-linux-pages-states",
            dir: "pages-states-linux",
            match: /pages-states\.visual\.spec\.ts$/,
            // State shots are built by `scripts/visual/build-state-baseline.mjs` inside this
            // same image, so the set is reproducible to the pixel.
            expect: { toHaveScreenshot: { maxDiffPixels: 0, animations: "disabled" as const } },
        },
        {
            name: "chromium-linux-organism",
            dir: "design-organism-linux",
            match: /pages-radio\.visual\.spec\.ts$/,
            // Generated inside this same image from the same fixture build, so the set is
            // reproducible to the pixel; no threshold widening here either.
            expect: { toHaveScreenshot: { maxDiffPixels: 0, animations: "disabled" as const } },
        },
    ],
} as const;

const [ATOMS, PAGES, STATES, ORGANISM] = BASELINE_PROJECTS[PLATFORM];

/**
 * Preview port. Default 4321 keeps every existing recipe/CI step unchanged; the override
 * exists because this repo hosts several cards running their visual gate in the same
 * worktree at once — each runner needs its own port, or they queue up behind one lock.
 * `baseURL` and `webServer.url` both read this value so they can never drift.
 */
const PORT = Number(process.env.PW_PREVIEW_PORT ?? 4321);
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
    testDir: "./e2e",
    fullyParallel: false,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: 1,
    reporter: "html",
    // Page-level shots are tall (the long-form article is ~19k CSS px) and each one waits
    // for fonts + images; 30s is not enough headroom on a cold runner.
    timeout: 120000,

    // DESIGN.md §5.6: e2e/__screenshots__/design-atoms/<name>-<theme>-<width>.png
    // Playwright sanitises "/" inside {arg}, so the folder segment lives in the template.
    // No {projectName}/{snapshotSuffix} on purpose — the baseline names are fixed by the
    // design doc, and the platform split is expressed by the project below.
    snapshotPathTemplate: `{testDir}/__screenshots__/${ATOMS.dir}/{arg}{ext}`,

    expect: {
        toHaveScreenshot: {
            maxDiffPixelRatio: 0.01,
            animations: "disabled",
        },
    },

    use: {
        baseURL: BASE_URL,
        trace: "on-first-retry",
    },

    projects: [
        {
            name: ATOMS.name,
            // Atoms is the catch-all bucket: it must not swallow any page- or element-sized
            // suite (each owns its own snapshot dir and threshold).
            testIgnore: [PAGES.match, STATES.match, ORGANISM.match],
            expect: ATOMS.expect,
            snapshotPathTemplate: `{testDir}/__screenshots__/${ATOMS.dir}/{arg}{ext}`,
            use: { ...devices["Desktop Chrome"] },
        },
        {
            name: PAGES.name,
            testMatch: PAGES.match,
            expect: PAGES.expect,
            snapshotPathTemplate: `{testDir}/__screenshots__/${PAGES.dir}/{arg}{ext}`,
            use: { ...devices["Desktop Chrome"] },
        },
        {
            // State-level shots (§7.2): the empty/error branches of the three C-1 entity
            // pages. They come from separate builds (one per state) served by the spec
            // itself, so this project owns its own snapshot dir and threshold, and the
            // `webServer` below (which serves `dist/`) is irrelevant to it.
            name: STATES.name,
            testMatch: STATES.match,
            expect: STATES.expect,
            snapshotPathTemplate: `{testDir}/__screenshots__/${STATES.dir}/{arg}{ext}`,
            use: { ...devices["Desktop Chrome"] },
        },
        {
            // Element-level shots of the armed player (§5.7.1). Same preview server as the
            // other suites — the shapes are produced at runtime by localStorage + a route
            // abort, not by a separate build, so this project needs no fixture of its own.
            name: ORGANISM.name,
            testMatch: ORGANISM.match,
            expect: ORGANISM.expect,
            snapshotPathTemplate: `{testDir}/__screenshots__/${ORGANISM.dir}/{arg}{ext}`,
            use: { ...devices["Desktop Chrome"] },
        },
    ],

    // `PW_SKIP_PREVIEW=1` (what `pnpm test:visual:states` sets) turns the preview server off
    // entirely: the states suite serves its own builds and never reads `dist/`, so requiring a
    // fresh full-site build just to screenshot two static dirs would be pure cost — and it
    // would make the state gate depend on whatever `dist/` a sibling card last wrote.
    webServer:
        process.env.PW_SKIP_PREVIEW === "1"
            ? undefined
            : {
                  // Use local bin instead of `pnpm exec`: webServer launched by /bin/sh, PATH may not have pnpm
                  // (local uses corepack, CI uses corepack shim). This command runs in both macOS and Linux images.
                  //
                  // `--ignore-lock` (**not `--force`**): astro 7.3.6's `preview` only has
                  // `--background/--port/--host/--open/--ignore-lock/--allowed-hosts`, **no `--force`** —
                  // That flag exists only in `astro build`. Writing `--force` gets silently ignored, so as long as
                  // `.astro/preview.json` still has sibling card/SIGKILL'd run's preview (alive),
                  // preview exits with 1: "Another astro preview server is already running" —
                  // no test cases run, resulting in a false positive (astro's error message even recommends this non-existent flag).
                  // `--ignore-lock` neither reads nor writes lock: multiple previews on different ports can coexist, and the runner won't
                  // preempt others' servers. Worktree-level "only one preview" is changed to manual
                  // `astro preview stop` / `status` management (`--ignore-lock` instances are not governed by these two).
                  //
                  // `PW_PREVIEW_PORT` is an escape hatch for concurrent testing: when multiple cards in the same worktree run visual baseline checks,
                  // they can simply use different ports without needing to fork a config.
                  command: `./node_modules/.bin/astro preview --host 127.0.0.1 --port ${PORT} --ignore-lock`,
                  url: BASE_URL,
                  reuseExistingServer: false, // Residual local previews might be mistakenly reused; always have the current runner start a new server.
              },
});
