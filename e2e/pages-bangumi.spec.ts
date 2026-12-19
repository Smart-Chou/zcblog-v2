import { readFileSync } from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";

/**
 * Bangumi 状态徽标 i18n（D-0211 P1 #7）
 *
 * `Bangumi/Card.astro` 的 `getStatusText` 曾把「想看/读过/在看/搁置…」硬编码在
 * 组件里，`/en/bangumi/` 的徽标照旧显示中文。修好后徽标文案走
 * `bangumi.status.*` 词典，中英各断一次：
 *   1. `/en/bangumi/` 徽标非空且不含 CJK `[看读听玩搁置抛弃未知]`
 *   2. `/bangumi/` 徽标仍属于既有中文集合（回归）
 *
 * 不断言固定条数：收藏数据会变，只要有徽标可断言即可。
 */
const CJK_BADGE = /[看读听玩搁置抛弃未知]/;
const ZH_BADGE = /^(想看|想读|想听|想玩|看过|读过|听过|玩过|在看|在读|在听|在玩|搁置|抛弃|未知)$/;

test("/en/bangumi/ 状态徽标为英文，不残留中文", async ({ page }) => {
    await page.goto("/en/bangumi/", { waitUntil: "domcontentloaded" });
    const badges = page.locator(".status-badge");
    await expect(badges.first()).toBeVisible();

    const texts = (await badges.allTextContents()).map((text) => text.trim()).filter(Boolean);
    expect(texts.length).toBeGreaterThan(0);
    for (const text of texts) {
        expect(text, `英文页徽标不得含中文：${text}`).not.toMatch(CJK_BADGE);
    }
});

test("/bangumi/ 状态徽标保持中文（回归）", async ({ page }) => {
    await page.goto("/bangumi/", { waitUntil: "domcontentloaded" });
    const badges = page.locator(".status-badge");
    await expect(badges.first()).toBeVisible();

    const texts = (await badges.allTextContents()).map((text) => text.trim()).filter(Boolean);
    expect(texts.length).toBeGreaterThan(0);
    for (const text of texts) {
        expect(text, `中文页徽标应属于既有中文集合：${text}`).toMatch(ZH_BADGE);
    }
});

const tab = (page: Page, id: string) => page.locator(`#tab-${id}`);
const panel = (page: Page, id: string) => page.locator(`#panel-${id}`);

async function expectSelectedTab(page: Page, id: string) {
    await expect(tab(page, id)).toHaveAttribute("aria-selected", "true");
    await expect(tab(page, id)).toHaveAttribute("tabindex", "0");
    await expect(panel(page, id)).toBeVisible();
}

test("默认选中首个有数据的分类", async ({ page }) => {
    const data = JSON.parse(
        readFileSync(path.join(process.cwd(), "src/data/bangumi.json"), "utf8"),
    );
    const expected =
        ["anime", "book", "music", "game", "tv"].find((k) => (data[k] ?? []).length > 0) ?? "anime";
    await page.goto("/bangumi/", { waitUntil: "domcontentloaded" });
    await expectSelectedTab(page, expected);
});

test("/bangumi/ tablist 为 roving tabindex，方向键循环切换", async ({ page }) => {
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
        "Tab 离开当前 tab 后不得停在其它 tab 上",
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

test("/bangumi/ Home / End 跳到首尾 tab", async ({ page }) => {
    await page.goto("/bangumi/", { waitUntil: "domcontentloaded" });
    await tab(page, "anime").focus();
    await page.keyboard.press("ArrowRight");
    await expectSelectedTab(page, "book");

    await page.keyboard.press("End");
    await expectSelectedTab(page, "tv");

    await page.keyboard.press("Home");
    await expectSelectedTab(page, "anime");
});

test("/bangumi/ 支持 ?tab=game 与 #tab-game 初始 tab", async ({ page }) => {
    await page.goto("/bangumi/?tab=game", { waitUntil: "domcontentloaded" });
    await expectSelectedTab(page, "game");
    await expect(panel(page, "anime")).toBeHidden();

    await page.goto("/bangumi/#tab-game", { waitUntil: "domcontentloaded" });
    await expectSelectedTab(page, "game");

    await page.goto("/bangumi/?tab=not-a-tab", { waitUntil: "domcontentloaded" });
    await expectSelectedTab(page, "anime");
});

test("/bangumi/ 筛选按钮的 aria-pressed 首屏与点击后一致", async ({ page }) => {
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

test("全局 keydown 不劫持筛选按钮与搜索框", async ({ page }) => {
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

test("豆瓣页 .tab-section 点击切换行为不变", async ({ page }) => {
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
