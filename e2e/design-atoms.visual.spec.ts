import { test, expect, type Page } from "@playwright/test";

/**
 * Visual regression baseline for /design/atoms: 12 specimens × 3 viewports × 2 themes = 72 baselines at `e2e/__screenshots__/design-atoms/<name>-<theme>-<width>.png`; production `astro preview` only, element shots of `[data-specimen]` (never full-page), fixed viewport + DPR=1, `document.fonts.ready`, animations disabled via `animations: "disabled"` + reduced-motion, diff thresholds in playwright.config.ts (macOS 0.01 ratio, Linux CI 0 pixels).
 * Baselines are platform-specific (no `@font-face`, OS font stack): macOS → `design-atoms/*.png` (`chromium`, local); Linux → `design-atoms-linux/*.png` (`chromium-linux`, regenerate only inside `mcr.microsoft.com/playwright:v1.66.1-noble`, the CI image).
 */

const SPECIMENS = [
    "button",
    "link",
    "tag",
    "input",
    "card",
    "icon",
    "avatar",
    "divider",
    "breadcrumb",
    "pagination",
    "alert",
    "skeleton",
] as const;

const VIEWPORTS = [390, 768, 1440] as const;
const THEMES = ["light", "dark"] as const;

type Theme = (typeof THEMES)[number];

/** Load the fixture, force the theme, and settle fonts + layout before any screenshot. */
async function openFixture(page: Page, theme: Theme): Promise<void> {
    // The AI-disclosure notice is site config, not theme layout; keep it out of atom shots.
    await page.addInitScript(() => {
        try {
            localStorage.setItem("notice-ai-writing", "1");
        } catch {
            /* storage unavailable: the page still renders */
        }
    });

    const response = await page.goto("/design/atoms/", { waitUntil: "load" });
    expect(response?.status(), "GET /design/atoms/").toBe(200);

    // The page ships a light-only toggle fixture; baselines need the attribute, not a click.
    await page.evaluate((value) => {
        document.documentElement.setAttribute("data-theme", value);
    }, theme);

    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        });
    });

    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    // Dark must actually repaint the canvas, otherwise the "dark" shot is a duplicate of light.
    const canvas = await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue("--color-bg-canvas").trim(),
    );
    expect(canvas, "--color-bg-canvas resolves").not.toBe("");
}

test.describe("design/atoms visual baseline", () => {
    // DPR=1 + reduced motion for every shot in this file (no local-Chrome window size leakage).
    test.use({ deviceScaleFactor: 1, reducedMotion: "reduce" });

    for (const width of VIEWPORTS) {
        test.describe(`viewport ${width}`, () => {
            test.use({ viewport: { width, height: 900 } });

            for (const theme of THEMES) {
                test.describe(theme, () => {
                    test.use({ colorScheme: theme });

                    for (const specimen of SPECIMENS) {
                        test(`${specimen}-${theme}-${width}`, async ({ page }) => {
                            await openFixture(page, theme);

                            const element = page.locator(`[data-specimen="${specimen}"]`);
                            await expect(element).toHaveCount(1);
                            await expect(element).toBeVisible();

                            // Threshold comes from playwright.config.ts (per project):
                            // macOS 1% ratio, Linux CI 0 diff pixels.
                            await expect(element).toHaveScreenshot(
                                `${specimen}-${theme}-${width}.png`,
                                {
                                    animations: "disabled",
                                    caret: "hide",
                                },
                            );
                        });
                    }
                });
            }
        });
    }
});
