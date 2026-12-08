import { test, expect } from "@playwright/test";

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
