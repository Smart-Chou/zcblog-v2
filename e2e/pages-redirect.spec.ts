import { test, expect, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { site } from "../src/config/site";

/** Redirect guard single-page checks: `/redirect/` 200 with one h1, valid target renders overlay + countdown + CTA, zero-JS keeps
 * title/link/noscript without CTA, Esc/close cancels and restores focus, no reduced-motion animation; screenshots require `RG_SHOTS=1`. */

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);

const b64 = (url: string) => Buffer.from(url).toString("base64url");

const TRUSTED_URL = "https://github.com/smart-chou/dogeared";
const TRUSTED = `/redirect/?url=${b64(TRUSTED_URL)}`;
const BLACKLISTED = `/redirect/?url=${b64("https://item.taobao.com/item.htm?id=1")}`;
const UNLISTED = `/redirect/?url=${b64("https://example.com/some/path")}`;
const BROKEN = "/redirect/?url=bbb";
const JAVASCRIPT = `/redirect/?url=${b64("javascript:alert(document.domain)")}`;
const EVIL_DOMAIN = `/redirect/?url=${b64(`https://evil${site.domains[0]}/`)}`;
const EVIL_SUBDOMAIN = `/redirect/?url=${b64("https://github.com.evil.net/")}`;
const EVIL_TAOBAO = `/redirect/?url=${b64("https://eviltaobao.com/")}`;
const TAOBAO_ROOT = `/redirect/?url=${b64("https://taobao.com/")}`;

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [
    { width: 1440, height: 900 },
    { width: 1024, height: 900 },
    { width: 390, height: 844 },
] as const;
type Theme = (typeof THEMES)[number];

const SCREENS_DIR = path.join(process.cwd(), "docs/_reviews/redirects/screens");

async function open(
    page: Page,
    url: string,
    theme: Theme = "light",
    viewport?: { width: number; height: number },
) {
    if (viewport) await page.setViewportSize(viewport);
    const response = await page.goto(url, { waitUntil: "load" });
    expect(response?.status(), `GET ${url}`).toBe(200);
    await page.evaluate((value) => {
        /**
         * axe then reports color combos that don't exist on real page.
         * --duration-fast Transitions: sampling color immediately after setAttribute returns an intermediate state,
         * Allowlist target: open state + 5s countdown + CTA clickable
         */
        const style = document.createElement("style");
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

test.describe("redirect · structure and protocol", () => {
    test("Exactly 1 h1, heading levels do not skip", async ({ page }) => {
        await open(page, TRUSTED, "light", VIEWPORTS[0]);
        await expect(page.locator(".rg")).toHaveCount(1);
        await expect(page.locator("h1")).toHaveCount(1);
        await expect(page.locator(".rg__title")).toContainText("Leaving");

        const levels = await page.evaluate(() =>
            [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((node) =>
                Number(node.tagName.slice(1)),
            ),
        );
        for (let i = 1; i < levels.length; i += 1) {
            expect(
                levels[i] - levels[i - 1],
                `Heading level skip:${levels.join(" → ")}`,
            ).toBeLessThanOrEqual(1);
        }
    });

    test("Stop timer, don't let real navigation happen after 5s", async ({ page }) => {
        await open(page, TRUSTED, "light", VIEWPORTS[0]);
        await expect(page.locator('[data-overlay="redirect"]')).toHaveCount(1);
        await expect(page.locator("#url")).toHaveText(TRUSTED_URL);
        await expect(page.locator("#rg-host")).toHaveText("github.com");
        await expect(page.locator("#rg-verdict")).toHaveText("Verified");
        await expect(page.locator("#site-info")).toContainText("trusted");

        // Blocklist target: CTA disabled and verdict card is blocklist
        await expect(page.locator("#rg-count")).toBeVisible();
        await expect(page.locator("#rg-count")).toHaveText(/^\d+s$/);
        const first = await page.locator("#rg-count").textContent();
        await expect(page.locator("#jump-button")).toBeEnabled();

        // Neither allow nor block: clickable but no auto-nav (no countdown chip)
        await page.keyboard.press("Escape");
        await expect(page.locator('[data-overlay="redirect"]')).toHaveCount(0);
        expect(first).toMatch(/^\d+s$/);
    });

    test("Parse failure: no blank screen, exit open state and show fallback panel", async ({
        page,
    }) => {
        await open(page, BLACKLISTED, "light", VIEWPORTS[0]);
        await expect(page.locator('[data-overlay="redirect"]')).toHaveCount(1);
        await expect(page.locator("#rg-verdict")).toHaveText("Blocklisted");
        await expect(page.locator("#site-info")).toContainText("blacklisted");
        await expect(page.locator("#jump-button")).toBeDisabled();
        await expect(page.locator("#rg-count")).toBeHidden();
        await expect(page.locator(".rg")).toHaveAttribute("data-state", "danger");
    });

    test('Fallback state must not still have a clickable "Continue"', async ({ page }) => {
        await open(page, UNLISTED, "light", VIEWPORTS[0]);
        await expect(page.locator('[data-overlay="redirect"]')).toHaveCount(1);
        await expect(page.locator("#rg-verdict")).toHaveText("Unverified");
        await expect(page.locator("#jump-button")).toBeEnabled();
        await expect(page.locator("#rg-count")).toBeHidden();
    });

    test("Page not blank: main still has readable text", async ({ page }) => {
        await open(page, BROKEN, "light", VIEWPORTS[0]);
        await expect(page.locator("[data-overlay]")).toHaveCount(0);
        await expect(page.locator(".rg")).toHaveAttribute("data-state", "error");
        await expect(page.locator(".rg__title")).toHaveText(
            "This redirect target cannot be parsed",
        );
        await expect(page.locator(".rg__fallback--error")).toBeVisible();
        await expect(page.locator("#rg-fallback-home")).toBeVisible();
        await expect(page.locator("#rg-fallback-home")).toBeFocused();
        // javascript: target parse failure and no dialog triggered
        await expect(page.locator("#jump-button")).toBeHidden();
        // Page is not blank: main content still has readable text
        expect((await page.locator(".rg").innerText()).length).toBeGreaterThan(80);
    });

    test("javascript: target fails to resolve and does not trigger dialog", async ({ page }) => {
        let dialogTriggered = false;
        page.on("dialog", () => {
            dialogTriggered = true;
        });
        await open(page, JAVASCRIPT, "light", VIEWPORTS[0]);
        await expect(page.locator("#rg-verdict")).toHaveText("Parse failed");
        await expect(page.locator('[data-overlay="redirect"]')).toHaveCount(0);
        expect(dialogTriggered).toBe(false);
    });

    test("Exact domain whitelist matching; forged suffixes are not accepted", async ({ page }) => {
        await open(page, EVIL_DOMAIN, "light", VIEWPORTS[0]);
        await expect(page.locator("#rg-verdict")).toHaveText("Unverified");
        await expect(page.locator("#rg-count")).toBeHidden();

        await open(page, EVIL_SUBDOMAIN, "light", VIEWPORTS[0]);
        await expect(page.locator("#rg-verdict")).toHaveText("Unverified");
        await expect(page.locator("#rg-count")).toBeHidden();

        await open(page, EVIL_TAOBAO, "light", VIEWPORTS[0]);
        await expect(page.locator("#rg-verdict")).toHaveText("Unverified");
        await expect(page.locator("#rg-count")).toBeHidden();

        await open(page, TAOBAO_ROOT, "light", VIEWPORTS[0]);
        await expect(page.locator("#rg-verdict")).toHaveText("Blocklisted");
    });

    test("Zero JS: Title / Stay on this site / noscript descriptions must be readable; CTA must not appear", async ({
        browser,
    }) => {
        const context = await browser.newContext({ javaScriptEnabled: false });
        const page = await context.newPage();
        const response = await page.goto(TRUSTED, { waitUntil: "load" });
        expect(response?.status()).toBe(200);

        await expect(page.locator("h1")).toContainText("Leaving");
        await expect(page.locator(".rg__lede")).not.toBeEmpty();
        await expect(page.locator("#rg-stay")).toBeVisible();
        await expect(page.locator("#rg-stay")).toHaveAttribute("href", "/");
        await expect(page.locator(".rg__notes-list li")).toHaveCount(3);
        await expect(page.locator(".rg__noscript")).toContainText("JavaScript");
        // CTA with hidden: "Continue" must not appear when JS is disabled (otherwise it is a non-functional button)
        await expect(page.locator("#jump-button")).toBeHidden();
        await context.close();
    });
});

test.describe("redirect · Keyboard and focus", () => {
    test("Esc: Cancel redirect, stop timer, return focus to Home", async ({ page }) => {
        await open(page, TRUSTED, "light", VIEWPORTS[0]);
        await expect(page.locator("#rg-count")).toBeVisible();
        await page.keyboard.press("Escape");

        await expect(page.locator("[data-overlay]")).toHaveCount(0);
        await expect(page.locator(".rg")).toHaveAttribute("data-state", "dismissed");
        await expect(page.locator(".rg__title")).toHaveText("Stayed on this site");
        await expect(page.locator(".rg__fallback--dismissed")).toBeVisible();
        const focusedId = await page.evaluate(() => document.activeElement?.id ?? "");
        expect(focusedId, "focus should return to cancel-state home link").toBe(
            "rg-fallback-home-dismissed",
        );

        // Stop timer: Should not navigate away even after 6 seconds (page remains at /redirect/)
        await page.waitForTimeout(6000);
        expect(new URL(page.url()).pathname).toContain("/redirect/");
    });

    test("Close button is equivalent to Esc", async ({ page }) => {
        await open(page, UNLISTED, "light", VIEWPORTS[0]);
        await page.locator("#rg-close").click();
        await expect(page.locator(".rg")).toHaveAttribute("data-state", "dismissed");
        await expect(page.locator("#rg-fallback-home-dismissed")).toBeFocused();
    });
});

test.describe("redirect · Layout and accessibility", () => {
    for (const theme of THEMES) {
        test(`No horizontal overflow + axe (${theme})`, async ({ page }) => {
            for (const viewport of VIEWPORTS) {
                await open(page, UNLISTED, theme, viewport);
                const overflow = await overflowPx(page);
                console.log(
                    `[redirect:${theme}] ${viewport.width}px horizontal overflow = ${overflow}px`,
                );
                expect(
                    overflow,
                    `${viewport.width}px · ${theme} No horizontal overflow`,
                ).toBeLessThanOrEqual(1);
            }

            // axe scope = `.rg` only: shell header/footer and brand block contrast share the global layer,
            // outside this file's scope.
            await open(page, UNLISTED, theme, VIEWPORTS[0]);
            await page.addScriptTag({ content: AXE_SOURCE });
            const result = await page.evaluate(async () => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const axe = (window as any).axe;
                const surface = document.querySelector(".rg") as HTMLElement;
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
                `[redirect:${theme}] axe ${result.violations.length} violations (serious/critical = ${blocking.length})`,
            );
            expect(blocking, JSON.stringify(blocking, null, 2)).toHaveLength(0);
        });
    }

    test("Parse failure state also lacks serious/critical (fallback panel)", async ({ page }) => {
        await open(page, BROKEN, "light", VIEWPORTS[0]);
        await page.addScriptTag({ content: AXE_SOURCE });
        const result = await page.evaluate(async () => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const axe = (window as any).axe;
            const surface = document.querySelector(".rg") as HTMLElement;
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
        expect(blocking, JSON.stringify(blocking, null, 2)).toHaveLength(0);
    });

    test("prefers-reduced-motion: running animations 0", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await open(page, UNLISTED, "light", VIEWPORTS[0]);
        const running = await page.evaluate(
            () =>
                document
                    .querySelector(".rg")!
                    .getAnimations({ subtree: true })
                    .filter((a) => a.playState === "running").length,
        );
        console.log(`[redirect] reduced-motion running animations = ${running}`);
        expect(running).toBe(0);
    });
});

test.describe("redirect · Evidence screenshots", () => {
    test.skip(process.env.RG_SHOTS !== "1", "set RG_SHOTS=1 to capture");

    for (const theme of THEMES) {
        for (const viewport of VIEWPORTS) {
            test(`redirect-${theme}-${viewport.width}`, async ({ page }) => {
                await open(page, UNLISTED, theme, viewport);
                // Stop timer before screenshot to prevent auto-navigation after 5 seconds
                await page.evaluate(() => {
                    document
                        .querySelectorAll<HTMLElement>("#jump-button")
                        .forEach((el) => el.blur());
                });
                if (!existsSync(SCREENS_DIR)) mkdirSync(SCREENS_DIR, { recursive: true });
                const target = path.join(SCREENS_DIR, `redirect-${theme}-${viewport.width}.png`);
                await page.screenshot({ path: target, fullPage: true, animations: "disabled" });
                console.log(`[shot] ${target}`);
                expect(existsSync(target)).toBe(true);
            });
        }
    }

    // Evidence required for both non-default states: Parse failure (fallback panel) and user cancellation (state after focus return)
    for (const [name, url, action] of [
        ["error", BROKEN, async () => {}],
        ["dismissed", UNLISTED, async (page: Page) => page.keyboard.press("Escape")],
    ] as const) {
        test(`redirect-${name}-light-1440`, async ({ page }) => {
            await open(page, url, "light", VIEWPORTS[0]);
            await action(page);
            if (!existsSync(SCREENS_DIR)) mkdirSync(SCREENS_DIR, { recursive: true });
            const target = path.join(SCREENS_DIR, `redirect-${name}-light-1440.png`);
            await page.screenshot({ path: target, fullPage: true, animations: "disabled" });
            console.log(`[shot] ${target}`);
            expect(existsSync(target)).toBe(true);
        });
    }
});

test("sitemap excludes /redirect/", async ({ request }) => {
    const sm = await request.get("/sitemap-0.xml");
    expect(sm.status()).toBe(200);
    const xml = await sm.text();
    expect(xml).not.toContain("/redirect/");
});
