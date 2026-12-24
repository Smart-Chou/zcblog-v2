import { readFileSync } from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";

/**
 * Bangumi status badge i18n (D-0211 P1 #7)
 *
 * `Bangumi/Card.astro`'s `getStatusText` previously hard-coded "Want to watch/Read/Reading/On hold..." in
 * In component, `/en/bangumi/`'s badge still displays Chinese. After fix, badge copy uses
 * `bangumi.status.*` dictionary, CN and EN each asserted once:
 *  1. `/en/bangumi/` badge non-empty and contains no CJK `[看读听玩搁置抛弃未知]`
 *  2. `/bangumi/` badge still belongs to existing Chinese set (regression)
 *
 * Do not assert fixed count: collection data changes, just need at least one badge to assert.
 */
const CJK_BADGE = /[看读听玩搁置抛弃未知]/;
const ZH_BADGE = /^(想看|想读|想听|想玩|看过|读过|听过|玩过|在看|在读|在听|在玩|搁置|抛弃|未知)$/;

test("/en/bangumi/ status badge in English, no residual Chinese", async ({ page }) => {
    await page.goto("/en/bangumi/", { waitUntil: "domcontentloaded" });
    const badges = page.locator(".status-badge");
    await expect(badges.first()).toBeVisible();

    const texts = (await badges.allTextContents()).map((text) => text.trim()).filter(Boolean);
    expect(texts.length).toBeGreaterThan(0);
    for (const text of texts) {
        expect(text, `English page logo must not contain Chinese:${text}`).not.toMatch(CJK_BADGE);
    }
});

test("/bangumi/ status badge remains Chinese (regression)", async ({ page }) => {
    await page.goto("/bangumi/", { waitUntil: "domcontentloaded" });
    const badges = page.locator(".status-badge");
    await expect(badges.first()).toBeVisible();

    const texts = (await badges.allTextContents()).map((text) => text.trim()).filter(Boolean);
    expect(texts.length).toBeGreaterThan(0);
    for (const text of texts) {
        expect(text, `Chinese page logo must belong to existing Chinese set:${text}`).toMatch(
            ZH_BADGE,
        );
    }
});

const tab = (page: Page, id: string) => page.locator(`#tab-${id}`);
const panel = (page: Page, id: string) => page.locator(`#panel-${id}`);

async function expectSelectedTab(page: Page, id: string) {
    await expect(tab(page, id)).toHaveAttribute("aria-selected", "true");
    await expect(tab(page, id)).toHaveAttribute("tabindex", "0");
    await expect(panel(page, id)).toBeVisible();
}

test("Default selects first category with data", async ({ page }) => {
    const data = JSON.parse(
        readFileSync(path.join(process.cwd(), "src/data/bangumi.json"), "utf8"),
    );
    const expected =
        ["anime", "book", "music", "game", "tv"].find((k) => (data[k] ?? []).length > 0) ?? "anime";
    await page.goto("/bangumi/", { waitUntil: "domcontentloaded" });
    await expectSelectedTab(page, expected);
});

test("/bangumi/ tablist uses roving tabindex, arrow keys cycle tabs", async ({ page }) => {
    await page.goto("/bangumi/", { waitUntil: "domcontentloaded" });
    const tabs = page.locator(".tab-nav .tab-btn[data-tab]");
    await expect(tabs.first()).toBeVisible();
    expect(await tabs.count()).toBeGreaterThan(2);

    await expectSelectedTab(page, "anime");
    for (const id of ["book", "music", "game", "tv"]) {
        await expect(tab(page, id)).toHaveAttribute("aria-selected", "false");
        await expect(tab(page, id)).toHaveAttribute("tabindex", "-1");
    }

    await tab(page, "anime").focus();
    await page.keyboard.press("Tab");
    expect(
        await page.evaluate(
            () => document.activeElement?.closest(".tab-nav .tab-btn[data-tab]") !== null,
        ),
        "Tab must not remain on other tabs after leaving current tab",
    ).toBe(false);

    await tab(page, "anime").focus();
    await page.keyboard.press("ArrowRight");
    await expectSelectedTab(page, "book");
    await expect(tab(page, "anime")).toHaveAttribute("aria-selected", "false");
    await expect(tab(page, "anime")).toHaveAttribute("tabindex", "-1");
    await expect(panel(page, "anime")).toBeHidden();

    await page.keyboard.press("ArrowLeft");
    await expectSelectedTab(page, "anime");
    await page.keyboard.press("ArrowLeft");
    await expectSelectedTab(page, "tv");
    await expect(panel(page, "anime")).toBeHidden();
    await page.keyboard.press("ArrowRight");
    await expectSelectedTab(page, "anime");
});

test("/bangumi/ Home / End jump to first/last tab", async ({ page }) => {
    await page.goto("/bangumi/", { waitUntil: "domcontentloaded" });
    await tab(page, "anime").focus();
    await page.keyboard.press("ArrowRight");
    await expectSelectedTab(page, "book");

    await page.keyboard.press("End");
    await expectSelectedTab(page, "tv");

    await page.keyboard.press("Home");
    await expectSelectedTab(page, "anime");
});

test("/bangumi/ supports?tab=game and #tab-game initial tab", async ({ page }) => {
    await page.goto("/bangumi/?tab=game", { waitUntil: "domcontentloaded" });
    await expectSelectedTab(page, "game");
    await expect(panel(page, "anime")).toBeHidden();

    await page.goto("/bangumi/#tab-game", { waitUntil: "domcontentloaded" });
    await expectSelectedTab(page, "game");

    await page.goto("/bangumi/?tab=not-a-tab", { waitUntil: "domcontentloaded" });
    await expectSelectedTab(page, "anime");
});

test("/bangumi/ filter button aria-pressed consistent on first load and after click", async ({
    page,
}) => {
    await page.goto("/bangumi/", { waitUntil: "domcontentloaded" });
    const filters = panel(page, "anime").locator(".filter-btn");
    const all = panel(page, "anime").locator('.filter-btn[data-filter="all"]');
    const collect = panel(page, "anime").locator('.filter-btn[data-filter="collect"]');

    await expect(all).toHaveAttribute("aria-pressed", "true");
    await expect(collect).toHaveAttribute("aria-pressed", "false");
    expect(
        await filters.evaluateAll(
            (btns) => btns.filter((btn) => btn.getAttribute("aria-pressed") === "true").length,
        ),
    ).toBe(1);

    await collect.click();
    await expect(collect).toHaveAttribute("aria-pressed", "true");
    await expect(all).toHaveAttribute("aria-pressed", "false");
});

test("Global keydown does not hijack filter buttons and search box", async ({ page }) => {
    await page.goto("/bangumi/", { waitUntil: "domcontentloaded" });
    const filter = panel(page, "anime").locator(".filter-btn").first();
    await filter.focus();
    await page.keyboard.press("ArrowRight");
    await expectSelectedTab(page, "anime");
    expect(await filter.evaluate((el) => el === document.activeElement)).toBe(true);

    await page.locator("pagefind-modal-trigger").click();
    const input = page.locator("pagefind-modal input").first();
    await expect(input).toBeVisible({ timeout: 10000 });
    await input.focus();
    await page.keyboard.press("ArrowRight");
    await expectSelectedTab(page, "anime");
    expect(await input.evaluate((el) => el === document.activeElement)).toBe(true);

    await tab(page, "anime").focus();
    await page.keyboard.press("Alt+ArrowRight");
    await expectSelectedTab(page, "anime");
    await expect(tab(page, "book")).toHaveAttribute("aria-selected", "false");
    await expect(tab(page, "book")).toHaveAttribute("tabindex", "-1");
});

test("Douban page.tab-section click switch behavior unchanged", async ({ page }) => {
    await page.goto("/douban/", { waitUntil: "domcontentloaded" });
    const tabs = page.locator(".tab-nav .tab-btn[data-tab]");
    await expect(tabs.first()).toBeVisible();
    expect(await tabs.count()).toBeGreaterThan(1);

    await expect(panel(page, "book")).toBeVisible();
    await tabs.nth(1).click();
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".tab-section").nth(1)).toBeVisible();
    await expect(panel(page, "book")).toBeHidden();
});
