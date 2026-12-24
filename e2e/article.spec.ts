import { test, expect } from "@playwright/test";

test("Article page has content title", async ({ page }) => {
    await page.goto("/article/bitwarden/");
    await expect(page.locator(".post-title-text")).toBeVisible();
});

test("Back-to-top button appears after scrolling", async ({ page }) => {
    await page.goto("/article/bitwarden/");
    const backToTop = page.locator("#back-to-top");
    await expect(backToTop).not.toHaveClass(/active/);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);
    await expect(backToTop).toHaveClass(/active/);
});

test("Page scrolls up after clicking back-to-top button", async ({ page }) => {
    await page.goto("/article/bitwarden/");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);
    const scrollBefore = await page.evaluate(() => window.scrollY);
    expect(scrollBefore).toBeGreaterThan(300);
    await page.locator("#back-to-top.active").click();
    // Wait for Lenis smooth scroll to complete
    await page.waitForTimeout(3000);
    const scrollAfter = await page.evaluate(() => window.scrollY);
    expect(scrollAfter).toBeLessThan(scrollBefore);
});

test("Waline comment toggle button", async ({ page }) => {
    await page.goto("/article/bitwarden/");
    const toggleBtn = page.locator("#waline-toggle");
    if ((await toggleBtn.count()) === 0) {
        test.skip();
    }
    await expect(toggleBtn).toBeVisible();
});

test("Article page tags exist", async ({ page }) => {
    await page.goto("/article/bitwarden/");
    const tags = page.locator(".post-tags-link");
    const count = await tags.count();
    expect(count).toBeGreaterThan(0);
});

/* ─────────────────────────────────────────────────────────────
   M2-3 (P-02) Append: This card only adds assertions; the 5 original test cases above remain unchanged.
   Article page redesigned structure/behavior regression grid: TOC, share, copyright, related, progress bar.
   ───────────────────────────────────────────────────────────── */

test("Article page structure and design system class names are in place", async ({ page }) => {
    await page.goto("/article/bitwarden/");
    await expect(page.locator(".post")).toHaveCount(1);
    await expect(page.locator(".post-masthead .post-title-text")).toHaveCount(1);
    await expect(page.locator(".post-sheet #post-content")).toHaveCount(1);
    await expect(page.locator(".post-sheet .article-content")).toHaveCount(1);
    // Meta information still includes view count anchor (D-0090)
    await expect(
        page.locator('.waline-pageview-count[data-path="/article/bitwarden/"]'),
    ).toHaveCount(1);
});

test("TOC rendered during build time and is navigable", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/article/bitwarden/");
    const links = page.locator(".toc.post-toc .toc-link");
    expect(await links.count()).toBeGreaterThanOrEqual(3);

    const href = await links.first().getAttribute("href");
    expect(href).toMatch(/^#.+/);
    await links.first().click();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => decodeURIComponent(location.hash))).toBe(
        decodeURIComponent(href ?? ""),
    );
});

test("Share / Copyright / Related sections are all present", async ({ page }) => {
    await page.goto("/article/bitwarden/");
    await expect(page.locator("[data-post-share]")).toHaveCount(1);
    await expect(page.locator(".post-license")).toHaveCount(1);
    await expect(page.locator(".related-posts")).toHaveCount(1);
    // External share links have hrefs at build time (functional without JS)
    const platformHrefs = await page.$$eval(".share-icon[data-share-platform]", (nodes) =>
        nodes.map((node) => node.getAttribute("href") ?? ""),
    );
    expect(platformHrefs.length).toBeGreaterThan(0);
    for (const href of platformHrefs) expect(href).toMatch(/^https?:\/\//);
});

test("Reading progress bar (D-0089) advances with scroll", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/article/bitwarden/");
    await page.waitForTimeout(300);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.5));
    await page.waitForTimeout(500);
    const scaleX = await page.evaluate(() => {
        const bar = document.querySelector(".reading-progress") as HTMLElement | null;
        if (!bar) return -1;
        const match = getComputedStyle(bar).transform.match(/matrix\(([^)]+)\)/);
        return match ? Number(match[1].split(",")[0]) : -1;
    });
    expect(scaleX).toBeGreaterThan(0.1);
});
