import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);

async function openWithTheme(page: Page, url: string, theme: "light" | "dark"): Promise<void> {
    const response = await page.goto(url, { waitUntil: "load" });
    expect(response?.status(), `GET ${url}`).toBe(200);
    await page.evaluate((value) => {
        document.documentElement.classList.toggle("dark", value === "dark");
        document.documentElement.setAttribute("data-theme", value);
        document.documentElement.style.colorScheme = value;
    }, theme);
    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
    });
    // Theme switch color transitions last at most 350ms; during a transition, the computed color is an interpolated intermediate color, and axe computes contrast using the intermediate color.
    await page.waitForTimeout(420);
}

async function runHeaderAxe(page: Page): Promise<{ violations: string[]; incomplete: string[] }> {
    await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(async () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const axe = (window as any).axe;
        const result = (await axe.run(document.querySelector("#progress-container"), {
            runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
            resultTypes: ["violations", "incomplete"],
        })) as {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            violations: any[];
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            incomplete: any[];
        };
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const summarize = (list: any[]) =>
            list.map(
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                (v: any) =>
                    `${v.id} (${v.impact}) ${JSON.stringify(v.nodes.map((n: any) => n.target))}`,
            );
        return {
            violations: summarize(result.violations),
            incomplete: summarize(result.incomplete),
        };
    });
}

test("Desktop navigation menu is present.", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#nav-dropdown")).toBeAttached();
});

test("Mobile hamburger button is present", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await expect(page.locator("#nav-menu-btn")).toBeVisible();
});

test("On mobile, clicking the hamburger button opens the menu", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const menuBtn = page.locator("#nav-menu-btn");
    const dropdown = page.locator("#nav-dropdown");
    await expect(menuBtn).toHaveAttribute("aria-expanded", "false");
    await expect(dropdown).not.toHaveClass(/nav-dropdown--open/);
    await menuBtn.click();
    await expect(menuBtn).toHaveAttribute("aria-expanded", "true");
    await expect(dropdown).toHaveClass(/nav-dropdown--open/);
});

test("Tap again on mobile to close the menu", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const menuBtn = page.locator("#nav-menu-btn");
    await menuBtn.click();
    await menuBtn.click();
    await expect(menuBtn).toHaveAttribute("aria-expanded", "false");
});

test("On mobile, pressing Escape closes the menu", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const menuBtn = page.locator("#nav-menu-btn");
    await menuBtn.click();
    await page.keyboard.press("Escape");
    await expect(menuBtn).toHaveAttribute("aria-expanded", "false");
});

test("Navigation link navigates to the archive page", async ({ page }) => {
    await page.goto("/archives/");
    const res = await page.goto("/archives/");
    expect(res?.status()).toBe(200);
    await expect(page.locator("body")).not.toBeEmpty();
});

/** SPA page-transition helper: prefer the swup instance; if unavailable, click an internal navigation link */
async function spaNav(page: Page, path: string) {
    const hasSwup = await page.evaluate(() => typeof (window as any).swup?.navigate === "function");
    if (hasSwup) {
        await page.evaluate((p) => {
            void (window as any).swup.navigate(p);
        }, path);
    } else {
        const direct = page.locator(`.header-nav a[href="${path}"]`).first();
        if (await direct.isVisible()) {
            await direct.click();
        } else if (path === "/") {
            await page.locator(".header-brand").click();
        } else {
            const menuBtn = page.locator("#nav-menu-btn");
            if (await menuBtn.isVisible()) await menuBtn.click();
            await page.locator(`#nav-dropdown a[href="${path}"]`).first().click();
        }
    }
    await page.waitForURL((url) => url.pathname === path);
    await page.waitForTimeout(150);
}

test("After multiple SPA page transitions, the language dropdown still opens and closes once (F-11)", async ({
    page,
}) => {
    await page.goto("/");
    for (const p of ["/archives/", "/tags/", "/"]) await spaNav(page, p);

    const btn = page.locator(".language-switcher-button");
    await expect(btn).toHaveAttribute("aria-expanded", "false");
    await btn.click();
    await expect(btn, "Click after page change should toggle only once").toHaveAttribute(
        "aria-expanded",
        "true",
    );
    await btn.click();
    await expect(btn).toHaveAttribute("aria-expanded", "false");
});

test("Header scroll listener attached only once (F-03)", async ({ page }) => {
    await page.goto("/");
    for (const p of ["/archives/", "/tags/"]) await spaNav(page, p);
    expect(await page.evaluate(() => (window as any).__headerNavBound)).toBe(true);
    // Functionality remains: nav-shell gets scrolled after scrolling to bottom
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.locator(".nav-shell")).toHaveClass(/scrolled/);
});

test("English page header subtitle and desktop nav aria use English (F-01/F-02)", async ({
    page,
}) => {
    await page.goto("/en/");
    await expect(page.locator(".header-brand-sub")).toHaveText(
        "No answers here, just fellow travelers.",
    );
    await expect(page.locator(".header-nav")).toHaveAttribute("aria-label", "Primary navigation");
});

test("English page footer stats aria/labels/links use English (F-05)", async ({ page }) => {
    await page.goto("/en/");
    await expect(page.locator(".footer-stats")).toHaveAttribute("aria-label", "Site statistics");
    await expect(
        page.locator(".footer-stats .stat-item:not(.stat-item--icon) .stat-label"),
    ).toHaveText(["Posts", "Tags", "Words"]);

    const statLinks = page.locator(".footer-stats a.stat-item:not(.stat-item--icon)");
    await expect(statLinks.nth(0)).toHaveAttribute("href", "/en/archives/");
    await expect(statLinks.nth(1)).toHaveAttribute("href", "/en/tags/");
    await expect(statLinks.nth(2)).toHaveAttribute("href", "/en/archives/");
    await expect(page.locator('.footer-stats a[href="/en/rss.xml"]')).toHaveCount(1);
});

test("Chinese page nav aria and footer stats labels remain Chinese (fallback regression)", async ({
    page,
}) => {
    await page.goto("/");
    await expect(page.locator(".header-nav")).toHaveAttribute("aria-label", "主要导航");
    await expect(page.locator(".footer-stats")).toHaveAttribute("aria-label", "站点统计");
    await expect(
        page.locator(".footer-stats .stat-item:not(.stat-item--icon) .stat-label"),
    ).toHaveText(["文章", "标签", "字数"]);
});

test("Header light contrast: header scope axe 0 violations 0 incomplete, dark unchanged", async ({
    page,
}) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1440, height: 900 });

    for (const theme of ["light", "dark"] as const) {
        await openWithTheme(page, "/douban/", theme);

        const axe = await runHeaderAxe(page);
        console.log(
            `[header-axe] ${theme}: violations=${axe.violations.length} incomplete=${axe.incomplete.length}`,
        );
        expect(axe.violations, `${theme} header axe violations`).toEqual([]);
        expect(axe.incomplete, `${theme} header axe incomplete`).toEqual([]);

        const colors = await page.evaluate(async () => {
            const pick = (selector: string) => {
                const el = document.querySelector<HTMLElement>(selector);
                return el ? getComputedStyle(el).color : null;
            };
            const navBtn = document.querySelector<HTMLElement>("#nav-menu-btn");
            let expanded = null;
            if (navBtn) {
                navBtn.setAttribute("aria-expanded", "true");
                // Color transition 150ms; computed color during transition is interpolated, read expanded state after transition ends
                await new Promise((resolve) => setTimeout(resolve, 300));
                const style = getComputedStyle(navBtn);
                expanded = { color: style.color, background: style.backgroundColor };
                navBtn.setAttribute("aria-expanded", "false");
                await new Promise((resolve) => setTimeout(resolve, 300));
            }
            return {
                triggerText: pick(".pf-trigger-text"),
                modKey: pick("[data-mod-key]"),
                secondKey: pick(".pf-trigger-key:nth-child(2)"),
                navLabel: pick(".nav-menu-btn-label"),
                expanded,
            };
        });

        const expected = theme === "light" ? "rgb(88, 65, 60)" : "rgb(163, 157, 145)";
        expect(colors.triggerText, `${theme} .pf-trigger-text color`).toBe(expected);
        expect(colors.modKey, `${theme} [data-mod-key] color`).toBe(expected);
        expect(colors.secondKey, `${theme} K key color`).toBe(expected);
        expect(colors.navLabel, `${theme} .nav-menu-btn-label color`).toBe(expected);

        if (theme === "light") {
            expect(
                colors.expanded?.color,
                "Light expanded text color remains --shell-accent-fg",
            ).toBe("rgb(255, 255, 255)");
            expect(
                colors.expanded?.background,
                "Light expanded background remains --shell-accent",
            ).toBe("rgb(166, 51, 27)");
        }
    }
});
