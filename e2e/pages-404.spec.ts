import { test, expect, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

/**
 * P-04 · 404 single-page visual acceptance (M6-5a · Stitch v2 · 404_2 desktop / 404_1 mobile)
 *
 * Criteria (card §acceptance):
 *  1. `/404/` 200; exactly 1 <h1>, heading levels do not skip
 *  2. 1440 / 1024 / 390 × light/dark: no horizontal overflow (scrollWidth ≤ clientWidth)
 * 3. axe (wcag2a/aa + wcag21a/aa + wcag22aa): serious = 0, critical = 0
 *  4. Zero-JS readable: terminal diagnostic copy + 3 beacons + back home / archive / search hints all present
 *  5. Zero bitmap: 404 page loads no <img>
 *  6. prefers-reduced-motion: running animations 0 (terminal cursor breath only when motion allowed)
 *  7. Breakpoint forms: ≥1025 beacons 3-col; ≤640 404 becomes watermark behind title (absolute)
 *
 * Screenshots (default skip, written to docs/_reviews/not-found/screens/ when `NF404_SHOTS=1`).
 */

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [
    { width: 1440, height: 900 },
    { width: 1024, height: 900 },
    { width: 390, height: 844 },
] as const;
type Theme = (typeof THEMES)[number];

const SCREENS_DIR = path.join(process.cwd(), "docs/_reviews/not-found/screens");

async function open404(page: Page, theme: Theme, viewport?: { width: number; height: number }) {
    if (viewport) await page.setViewportSize(viewport);
    const response = await page.goto("/404/", { waitUntil: "load" });
    expect(response?.status(), "GET /404/").toBe(200);
    await page.evaluate((value) => {
        /**
         * Theme switch must disable transition first: site has transition on color / background-color
         * --duration-fast transition, reading color right after setAttribute captures "foreground swapped, background still in flight"
         * half-baked state — axe reports #ffffff bg + dark foreground combo that never exists on real page.
         */
        const style = document.createElement("style");
        style.id = "nf-no-transition";
        style.textContent = "*,*::before,*::after{transition:none !important}";
        document.head.appendChild(style);
        document.documentElement.setAttribute("data-theme", value);
    }, theme);
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
}

async function overflowPx(page: Page): Promise<number> {
    return page.evaluate(() => {
        const doc = document.documentElement;
        return Math.max(0, doc.scrollWidth - doc.clientWidth);
    });
}

test.describe("404 · Structure & readability", () => {
    test("Exactly 1 h1, heading levels do not skip", async ({ page }) => {
        await open404(page, "light", VIEWPORTS[0]);
        await expect(page.locator(".not-found")).toHaveCount(1);
        await expect(page.locator("h1")).toHaveCount(1);
        await expect(page.locator(".nf-code")).toHaveText("404");

        const levels = await page.evaluate(() =>
            [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")]
                .filter((node) => !node.closest("[inert]"))
                .map((node) => Number(node.tagName.slice(1))),
        );
        for (let i = 1; i < levels.length; i += 1) {
            expect(
                levels[i] - levels[i - 1],
                `Heading level skip:${levels.join(" → ")}`,
            ).toBeLessThanOrEqual(1);
        }
    });

    test("Zero-JS readable: terminal copy + 3 beacons + three recovery paths", async ({
        browser,
    }) => {
        const context = await browser.newContext({ javaScriptEnabled: false });
        const page = await context.newPage();
        const response = await page.goto("/404/", { waitUntil: "load" });
        expect(response?.status()).toBe(200);

        await expect(page.locator(".nf-terminal__body")).toContainText("HTTP/2 404");
        await expect(page.locator(".nf-beacons__item")).toHaveCount(3);
        await expect(page.locator(".nf-button--primary")).toHaveAttribute("href", "/");
        await expect(page.locator(".nf-button--secondary")).toHaveAttribute("href", "/archives/");
        // Search entry: static placeholder of pagefind trigger in page header (single instance site-wide)
        await expect(page.locator("header pagefind-modal-trigger")).toHaveCount(1);
        await expect(page.locator(".nf-hint__search")).toContainText("⌘K");
        await expect(page.locator(".not-found img")).toHaveCount(0);
        await context.close();
    });

    test("Popular waves: max 3, no duplicates, all point to real articles", async ({ page }) => {
        // popular.json is a traffic snapshot; its slugs only render when the same article is in the
        // local content cache. An empty intersection legitimately hides the whole section.
        const popular = JSON.parse(
            readFileSync(path.join(process.cwd(), "src/data/popular.json"), "utf8"),
        ) as { items?: Array<{ slug: string; lang?: string }> };
        const articleIds = new Set(
            readdirSync(path.join(process.cwd(), "src/content/article"))
                .filter((file) => file.endsWith(".md") || file.endsWith(".mdx"))
                .map((file) => file.replace(/\.mdx?$/, "")),
        );
        const matched = (popular.items ?? []).filter(
            (item) => item.lang !== "en" && articleIds.has(item.slug),
        );
        test.skip(matched.length === 0, "No popular.json slug is in the local article cache");

        await open404(page, "light", VIEWPORTS[0]);

        const section = page.locator(".nf-popular");
        await expect(
            section,
            "Popular section renders when a slug matches a cached article",
        ).toHaveCount(1);

        const links = section.locator(".nf-popular__link");
        const count = await links.count();
        expect(count, "Popular section at least 1 item").toBeGreaterThan(0);
        expect(count, "Maximum 3 items").toBeLessThanOrEqual(3);

        const hrefs = await links.evaluateAll((nodes) =>
            nodes.map((node) => (node as HTMLAnchorElement).getAttribute("href") ?? ""),
        );
        expect(new Set(hrefs).size, "Same article must not appear multiple times").toBe(
            hrefs.length,
        );

        for (const href of hrefs) {
            expect(href, "Popular entries must be article pages only").toMatch(
                /^\/(?:en\/)?article\//,
            );
            const response = await page.request.get(new URL(href, page.url()).toString());
            expect(response.status(), `${href} Must be accessible`).toBe(200);
        }

        await expect(section.locator(".nf-popular__all")).toHaveAttribute("href", "/blog/1/");
    });

    test("Breakpoint forms: desktop 3-col beacons / mobile 404 watermark", async ({ page }) => {
        await open404(page, "light", { width: 1440, height: 900 });
        const desktop = await page.evaluate(() => {
            const list = document.querySelector(".nf-beacons__list") as HTMLElement;
            const code = document.querySelector(".nf-code") as HTMLElement;
            return {
                columns: getComputedStyle(list).gridTemplateColumns.split(" ").length,
                codePosition: getComputedStyle(code).position,
            };
        });
        expect(desktop.columns, "1440 beacon should be 3 columns").toBe(3);
        expect(desktop.codePosition, "Desktop 404 number in document flow").toBe("static");

        await open404(page, "light", { width: 390, height: 844 });
        const mobile = await page.evaluate(() => {
            const list = document.querySelector(".nf-beacons__list") as HTMLElement;
            const code = document.querySelector(".nf-code") as HTMLElement;
            return {
                columns: getComputedStyle(list).gridTemplateColumns.split(" ").length,
                codePosition: getComputedStyle(code).position,
            };
        });
        expect(mobile.columns, "390 beacon should be single column").toBe(1);
        expect(mobile.codePosition, "Mobile 404 number should become watermark (absolute)").toBe(
            "absolute",
        );
    });
});

test.describe("404 · Layout & accessibility", () => {
    for (const theme of THEMES) {
        test(`No horizontal overflow + axe (${theme})`, async ({ page }) => {
            for (const viewport of VIEWPORTS) {
                await open404(page, theme, viewport);
                const overflow = await overflowPx(page);
                console.log(
                    `[404:${theme}] ${viewport.width}px horizontal overflow = ${overflow}px`,
                );
                expect(
                    overflow,
                    `${viewport.width}px · ${theme} No horizontal overflow`,
                ).toBeLessThanOrEqual(1);
            }

            // axe runs once at 1440 (same DOM, breakpoints only change layout).
            // Scope = page main `.not-found`: shell header search placeholder / menu label at 4.4:1 in light mode
            // (--color-fg-muted on --color-bg-canvas), belongs to M6-1 shared shell,
            // not within this card's 3-file boundary — logged as legacy in report.md.
            await open404(page, theme, VIEWPORTS[0]);
            await page.addScriptTag({ content: AXE_SOURCE });
            const result = await page.evaluate(async () => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const axe = (window as any).axe;
                const surface = document.querySelector(".not-found") as HTMLElement;
                return axe.run(surface, {
                    runOnly: {
                        type: "tag",
                        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
                    },
                });
            });
            const blocking = result.violations.filter(
                (v: { impact?: string }) => v.impact === "serious" || v.impact === "critical",
            );
            console.log(
                `[404:${theme}] axe ${result.violations.length} violations (serious/critical = ${blocking.length})`,
            );
            expect(blocking, JSON.stringify(blocking, null, 2)).toHaveLength(0);
        });
    }

    test("prefers-reduced-motion: running animations 0", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await open404(page, "light", VIEWPORTS[0]);
        const running = await page.evaluate(
            () => document.getAnimations().filter((a) => a.playState === "running").length,
        );
        console.log(`[404] reduced-motion running animations = ${running}`);
        expect(running).toBe(0);
    });
});

test.describe("404 · Evidence screenshots", () => {
    test.skip(process.env.NF404_SHOTS !== "1", "set NF404_SHOTS=1 to capture");

    for (const theme of THEMES) {
        for (const viewport of VIEWPORTS) {
            test(`404-${theme}-${viewport.width}`, async ({ page }) => {
                await open404(page, theme, viewport);
                if (!existsSync(SCREENS_DIR)) mkdirSync(SCREENS_DIR, { recursive: true });
                const target = path.join(SCREENS_DIR, `404-${theme}-${viewport.width}.png`);
                await page.screenshot({ path: target, fullPage: true, animations: "disabled" });
                console.log(`[shot] ${target}`);
                expect(existsSync(target)).toBe(true);
            });
        }
    }
});
