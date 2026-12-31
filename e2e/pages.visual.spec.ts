import { test, expect, type Page } from "@playwright/test";

/**
 * Page-level visual baselines: 7 pages × 2 themes × 3 viewports (42 tests per platform; Linux 48 shots because `/culture/` adds a segment) stored in `e2e/__screenshots__/pages{,-linux}/` (Playwright project picks the dir; thresholds in `playwright.config.ts`: macOS 0.1% ratio, Linux 0 px). Reproducible because content comes from `e2e/fixtures/pages-visual/` (`pnpm visual:build:pages`, every article carries `upDate`), third-party requests are stubbed, typewriter and lazy images are settled, and shots cap at 3600 px with `/culture/` segmented.
 * Keep `workers: 1`, regenerate with `pnpm visual:build:pages && pnpm exec playwright test e2e/pages.visual.spec.ts --update-snapshots`, and before rebaselining check reported dimensions and scrollbar presence rather than writing false failures.
 */

const PAGES = [
    { name: "home", path: "/" },
    { name: "article", path: "/article/beszel-server-monitoring-guide/" },
    { name: "archives", path: "/archives/" },
    { name: "albums", path: "/albums/" },
    { name: "culture", path: "/culture/" },
    { name: "projects", path: "/projects/" },
    // The 404 shell is a user-visible page, so it gets the same baseline treatment.
    { name: "404", path: "/404/" },
] as const;

const VIEWPORTS = [375, 768, 1280] as const;
const THEMES = ["light", "dark"] as const;

type Theme = (typeof THEMES)[number];
type PageSpec = (typeof PAGES)[number];

/** Segment size and cap. The article stays capped (repeating prose after ~3 screens);
 *  `SEGMENTED_PAGES` get continuation shots instead of losing their bottom. */
const MAX_SHOT_HEIGHT = 3600;

/** Pages whose bottom must stay inside the pixel gate (currently `/culture/`, whose
 *  heatmap is the last block). Their shot is split into 3600px segments; the first one
 *  keeps the original filename, so existing baselines stay byte-identical. */
const SEGMENTED_PAGES = new Set(["culture"]);

/**
 * The archives/albums/projects heatmap derives its 52/26-week window from `new Date()`.
 * Without a frozen clock, a baseline captured on 2026-11-09 fails on 2026-11-10 even though
 * no CSS moved (the week offset shifts the month labels and active cells by one day).
 * Keep this date in sync with the committed Linux baselines; bump it only with a baseline
 * regeneration commit.
 */
const FROZEN_NOW = "2026-11-09T12:00:00.000Z";

async function freezePageClock(page: Page): Promise<void> {
    await page.addInitScript((iso) => {
        const NativeDate = Date;
        const fixed = NativeDate.parse(iso);
        class FrozenDate extends NativeDate {
            constructor(...args: unknown[]) {
                if (args.length === 0) super(fixed);
                else super(...(args as [value: string | number]));
            }
            static now(): number {
                return fixed;
            }
        }
        window.Date = FrozenDate as unknown as DateConstructor;
    }, FROZEN_NOW);
}

/**
 * Known horizontal overflow allowance (px of document-level scrollWidth extra). The article's long tables and wide code
 * scroll inside their own `overflow-x: auto` box, so every page and viewport must stay ≤ 1px.
 */
const KNOWN_OVERFLOW: Record<string, number> = {};

/**
 * Deterministic stand-in for every off-site image. An SVG (not a PNG) on purpose: it can be
 * inlined as a string, so the spec needs no Buffer/`@types/node` globals, and it scales to
 * whatever box the CSS gives the `<img>`.
 */
const IMAGE_STUB = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>';
const IMAGE_STUB_TYPE = "image/svg+xml";

/**
 * Answer/deny every non-localhost request so two runs of the same build can never differ
 * because of the network. Registered before `page.goto`.
 */
async function stubThirdParty(page: Page): Promise<void> {
    await page.route("**/*", (route) => {
        const { hostname } = new URL(route.request().url());
        if (hostname === "localhost" || hostname === "127.0.0.1") return route.continue();
        if (route.request().resourceType() === "image") {
            return route.fulfill({ status: 200, contentType: IMAGE_STUB_TYPE, body: IMAGE_STUB });
        }
        // umami (partytown), Waline API, hitokoto, mermaid CDN, CF image worker HTML, …
        return route.abort();
    });
}

/**
 * Seed the AI-disclosure notice as already dismissed.
 *
 * The notice is **site config** (`notice` in `src/config`), not theme layout: it is a
 * first-visit banner whose copy belongs to the site owner. Capturing it would make every
 * copy edit churn all 42 theme baselines — the same coupling the fixture build above
 * exists to avoid. C01's show/dismiss behaviour is covered by `e2e/notice.spec.ts`.
 */
async function dismissNoticeForBaseline(page: Page): Promise<void> {
    await page.addInitScript(() => {
        try {
            localStorage.setItem("notice-ai-writing", "1");
        } catch {
            /* storage unavailable: the page still renders */
        }
    });
}

/** Load the page, pin the theme, settle every async render, and return to the top. */
async function openPage(page: Page, spec: PageSpec, theme: Theme): Promise<void> {
    await stubThirdParty(page);
    await freezePageClock(page);
    await dismissNoticeForBaseline(page);

    const response = await page.goto(spec.path, { waitUntil: "load" });
    expect(response?.status(), `GET ${spec.path}`).toBe(200);

    // The real toggle writes both the class and the attribute (ToggleTheme.astro);
    // writing only `data-theme` leaves `html.dark` rules inactive.
    await page.evaluate((value) => {
        const root = document.documentElement;
        root.classList.toggle("dark", value === "dark");
        root.setAttribute("data-theme", value);
        root.style.colorScheme = value;
    }, theme);

    await page.evaluate(async () => {
        // 1. stop the home hero's JS typewriter on its build-time sentence
        document.querySelectorAll(".typewriter").forEach((el) => {
            const typed = el as HTMLElement & {
                __typewriterInstance?: { destroy?: () => void };
            };
            typed.__typewriterInstance?.destroy?.();
            const raw = typed.dataset.text ?? "";
            let first = raw;
            try {
                const parsed: unknown = JSON.parse(raw);
                first = Array.isArray(parsed) ? String(parsed[0] ?? "") : raw;
            } catch {
                /* plain string payload */
            }
            typed.textContent = first;
        });

        // 2. force lazy images, then wait for every image to settle
        document.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((img) => {
            img.loading = "eager";
        });
        await Promise.all(
            [...document.images].map((img) =>
                img.complete
                    ? Promise.resolve()
                    : new Promise<void>((resolve) => {
                          img.onload = () => resolve();
                          img.onerror = () => resolve();
                      }),
            ),
        );
        // `complete` can be true for a lazy image that has not actually decoded yet
        // (naturalWidth 0); decode() closes that gap or rejects harmlessly for stubs.
        await Promise.all([...document.images].map((img) => img.decode().catch(() => undefined)));

        // 3. fonts, then a scroll pass for anything that initialises on visibility
        await document.fonts.ready;
        window.scrollTo(0, document.body.scrollHeight);
        await new Promise<void>((resolve) => setTimeout(resolve, 250));
        window.scrollTo(0, 0);
        await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
    });

    // Waline mounts its comment box asynchronously even when its API is blocked.
    await page.waitForTimeout(600);

    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.locator("h1").first()).toBeVisible();

    // The conveyor of "renders but invisible" bugs: assert the theme really repainted.
    const canvas = await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue("--color-bg-canvas").trim(),
    );
    expect(canvas, "--color-bg-canvas resolves").not.toBe("");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    if (theme === "dark") {
        expect(bg, "dark canvas is not painted dark").not.toBe("rgba(0, 0, 0, 0)");
    }

    // Baseline invariants that a broken layout would violate before any pixel diff runs.
    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    const allowed = KNOWN_OVERFLOW[`${spec.name}@${page.viewportSize()?.width}`] ?? 1;
    expect(overflow, `horizontal overflow (≤${allowed}px)`).toBeLessThanOrEqual(allowed);
}

test.describe("page-level visual baseline", () => {
    // DPR=1 + reduced motion for every shot in this file (no local-Chrome window size leakage).
    test.use({ deviceScaleFactor: 1, reducedMotion: "reduce" });

    for (const width of VIEWPORTS) {
        test.describe(`viewport ${width}`, () => {
            test.use({ viewport: { width, height: 900 } });

            for (const theme of THEMES) {
                test.describe(theme, () => {
                    test.use({ colorScheme: theme });

                    for (const spec of PAGES) {
                        test(`${spec.name}-${theme}-${width}`, async ({ page }) => {
                            await openPage(page, spec, theme);

                            const height = await page.evaluate(
                                () => document.documentElement.scrollHeight,
                            );
                            // One test per page/theme/viewport keeps the CI `42 passed`
                            // assertion intact; a segmented page just makes more than one
                            // `toHaveScreenshot` call (`-2`, `-3`, … snapshots).
                            const segments = SEGMENTED_PAGES.has(spec.name)
                                ? Math.ceil(height / MAX_SHOT_HEIGHT)
                                : 1;

                            for (let index = 0; index < segments; index += 1) {
                                const offset = index * MAX_SHOT_HEIGHT;
                                const shotHeight = Math.min(MAX_SHOT_HEIGHT, height - offset);
                                const suffix = index === 0 ? "" : `-${index + 1}`;

                                // Threshold comes from playwright.config.ts (per project):
                                // macOS 0.1% ratio, Linux CI 0 diff pixels.
                                await expect(page).toHaveScreenshot(
                                    `${spec.name}-${theme}-${width}${suffix}.png`,
                                    {
                                        // `clip` needs `fullPage` to be able to reach below the fold;
                                        // without it Playwright silently caps the clip at the viewport.
                                        fullPage: true,
                                        clip: { x: 0, y: offset, width, height: shotHeight },
                                        animations: "disabled",
                                        caret: "hide",
                                        timeout: 60000,
                                    },
                                );
                            }
                        });
                    }
                });
            }
        });
    }
});
