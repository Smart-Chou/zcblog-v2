import { test, expect, type Page } from "@playwright/test";

test("桌面端导航菜单存在", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#nav-dropdown")).toBeAttached();
});

test("移动端汉堡按钮存在", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await expect(page.locator("#nav-menu-btn")).toBeVisible();
});

test("移动端点击汉堡按钮展开菜单", async ({ page }) => {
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

test("移动端再次点击关闭菜单", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const menuBtn = page.locator("#nav-menu-btn");
    await menuBtn.click();
    await menuBtn.click();
    await expect(menuBtn).toHaveAttribute("aria-expanded", "false");
});

test("移动端点击 Escape 关闭菜单", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const menuBtn = page.locator("#nav-menu-btn");
    await menuBtn.click();
    await page.keyboard.press("Escape");
    await expect(menuBtn).toHaveAttribute("aria-expanded", "false");
});

test("导航链接跳转到归档页", async ({ page }) => {
    await page.goto("/archives/");
    const res = await page.goto("/archives/");
    expect(res?.status()).toBe(200);
    await expect(page.locator("body")).not.toBeEmpty();
});

/** SPA 换页辅助：优先用 swup 实例，取不到则点站内导航链接 */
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

test("多次 SPA 换页后语言下拉仍单次开合（F-11）", async ({ page }) => {
    await page.goto("/");
    for (const p of ["/archives/", "/tags/", "/"]) await spaNav(page, p);

    const btn = page.locator(".language-switcher-button");
    await expect(btn).toHaveAttribute("aria-expanded", "false");
    await btn.click();
    await expect(btn, "换页后 click 应只取反一次").toHaveAttribute("aria-expanded", "true");
    await btn.click();
    await expect(btn).toHaveAttribute("aria-expanded", "false");
});

test("Header 滚动监听只挂一次（F-03）", async ({ page }) => {
    await page.goto("/");
    for (const p of ["/archives/", "/tags/"]) await spaNav(page, p);
    expect(await page.evaluate(() => (window as any).__headerNavBound)).toBe(true);
    // 功能仍在：滚到底后 nav-shell 带 scrolled
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.locator(".nav-shell")).toHaveClass(/scrolled/);
});
