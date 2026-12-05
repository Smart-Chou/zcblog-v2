import { test, expect } from "@playwright/test";

/**
 * C01 · 全站公告条（AI 辅助写作声明）—— 回归点
 *
 * `.notice-banner` 的组件样式默认 `display: none`；脚本此前只清空行内样式，于是回落到
 * 样式表里的 `display: none`，公告条永不出现。这里锁住三件事：
 *   1. 首次访问（fresh storage）必须真的可见；
 *   2. 可见时页头被 `--notice-height` 推到公告条下方，不被遮住；
 *   3. 点「知道了」后隐藏，并把已读状态写进 localStorage，刷新后保持隐藏。
 *
 * 公告条本身是站点配置（`notice` in src/config），文案不在这里断言全量，只认标题。
 * 视觉基线（pages.visual.spec.ts）预设已读状态，避免公告文案改动把 42 张主题基线一起 churn。
 */

const STORAGE_KEY = "notice-ai-writing";

test("C01 首次访问：公告条可见，页头被 --notice-height 推开", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });

    const banner = page.locator("#global-notice");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("AI 辅助写作声明");

    await page.evaluate(() => document.fonts.ready);

    const bannerBox = await banner.boundingBox();
    expect(bannerBox, "公告条有布局盒").not.toBeNull();
    expect(bannerBox!.height, "公告条有高度").toBeGreaterThan(0);

    // #progress-container 的 top 带 --duration-slow 过渡：--notice-height 从 0 变 47px 时
    // 页头会动画下移，立刻测量会读到过渡中间值。轮询到它稳定在公告条下方。
    await expect
        .poll(
            async () => {
                const box = await page.locator("#progress-container").boundingBox();
                return box?.y ?? -1;
            },
            {
                message:
                    "固定页头的 top 必须让到公告条下方（--notice-height 由 ResizeObserver 写入）",
            },
        )
        .toBeGreaterThanOrEqual(bannerBox!.y + bannerBox!.height - 1);
});

test("C01 关闭：点「知道了」隐藏，刷新后保持隐藏", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });

    const banner = page.locator("#global-notice");
    await expect(banner).toBeVisible();

    await page.getByRole("button", { name: "知道了" }).click();
    await expect(banner).toBeHidden();
    expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe("1");

    await page.reload({ waitUntil: "load" });
    await expect(page.locator("#global-notice")).toBeHidden();
    expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe("1");
});
