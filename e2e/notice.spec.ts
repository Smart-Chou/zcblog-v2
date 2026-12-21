import { test, expect, type Page } from "@playwright/test";

/**
 * C01 · 全站公告条（AI 辅助写作声明）—— 回归点
 *
 * 公告条随 SSR 直接入流（`.notice-banner` 默认可见），组件在 `</aside>` 后带一段同步内联脚本：
 * 首绘前读存储决定显隐，未读时把高度写进 `<html>` 的 `--notice-height`；已读访客在首绘前即被
 * 隐藏；关掉 JS 时由 `@media (scripting: none)` 兜底不出现。这里锁住五件事：
 *   1. 首次访问（fresh storage）公告条真的可见，页头被 `--notice-height` 推到公告条下方；
 *   2. 首次访问首绘前已就位，没有把 `#app` 推下的 layout-shift；
 *   3. 已读访客首绘前隐藏，无位移、无闪现；
 *   4. 点「知道了」后隐藏，并把已读状态写进 localStorage，刷新后保持隐藏；
 *   5. 关掉 JS 时公告条不出现。
 *
 * 公告条本身是站点配置（`notice` in src/config），文案不在这里断言全量，只认标题。
 * 视觉基线（pages.visual.spec.ts）预设已读状态，避免公告文案改动把 42 张主题基线一起 churn。
 */

const STORAGE_KEY = "notice-ai-writing";

type LayoutShiftSample = { cls: number; sources: string[] };

async function trackLayoutShift(page: Page): Promise<void> {
    await page.addInitScript(() => {
        const w = window as unknown as { __cls: number; __clsSources: string[] };
        w.__cls = 0;
        w.__clsSources = [];
        new PerformanceObserver((list) => {
            for (const entry of list.getEntries() as unknown as Array<{
                value: number;
                hadRecentInput: boolean;
                sources?: Array<{ node: Node | null }>;
            }>) {
                if (entry.hadRecentInput) continue;
                w.__cls += entry.value;
                for (const source of entry.sources ?? []) {
                    const node = source.node;
                    if (!(node instanceof Element)) continue;
                    const tag = node.tagName.toLowerCase();
                    w.__clsSources.push(node.id ? `${tag}#${node.id}` : tag);
                }
            }
        }).observe({ type: "layout-shift", buffered: true });
    });
}

async function readLayoutShift(page: Page): Promise<LayoutShiftSample> {
    return page.evaluate(() => {
        const w = window as unknown as { __cls: number; __clsSources: string[] };
        return { cls: w.__cls ?? 0, sources: [...(w.__clsSources ?? [])] };
    });
}

test("C01 首次访问：公告条可见，页头被 --notice-height 推开", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });

    const banner = page.locator("#global-notice");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("AI 辅助写作声明");

    await page.evaluate(() => document.fonts.ready);

    const bannerBox = await banner.boundingBox();
    expect(bannerBox, "公告条有布局盒").not.toBeNull();
    expect(bannerBox!.height, "公告条有高度").toBeGreaterThan(0);

    // 首访时 --notice-height 已在首绘前写好，页头 `top` 不会因它走过渡；保留 poll 是因为
    // 窗口缩放 / 字体加载后的 ResizeObserver 更新仍会让 `top` 走 --duration-slow 过渡。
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

test("C01 首访：首绘前已就位，无 layout-shift（#app 不被推下）", async ({ page }) => {
    await trackLayoutShift(page);
    await page.setViewportSize({ width: 390, height: 900 });

    const response = await page.goto("/donate/", { waitUntil: "load" });
    expect(response?.status(), "GET /donate/").toBe(200);
    await page.waitForTimeout(2000);

    const banner = page.locator("#global-notice");
    await expect(banner).toBeVisible();

    const fs = await readLayoutShift(page);
    console.log(
        `[cls] /donate/ @390 首访 = ${fs.cls.toFixed(4)} sources=${fs.sources.join(",") || "(none)"}`,
    );
    expect(fs.cls).toBeLessThanOrEqual(0.002);
    expect(fs.sources).not.toContain("div#app");
    expect(fs.sources).not.toContain("aside#global-notice");

    const bannerBox = await banner.boundingBox();
    expect(bannerBox, "公告条有布局盒").not.toBeNull();
    const noticeHeight = await page.evaluate(() =>
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--notice-height")),
    );
    expect(Number.isFinite(noticeHeight), "--notice-height 已在首绘前写入").toBe(true);
    expect(
        Math.abs(noticeHeight - bannerBox!.height),
        "--notice-height 与公告条高度一致",
    ).toBeLessThanOrEqual(1);
});

test("C01 回访（已读）：首绘前隐藏，无位移、无闪现", async ({ page }) => {
    await page.addInitScript(() => {
        try {
            localStorage.setItem("notice-ai-writing", "1");
        } catch {
            /* 存储不可用则跳过本用例前置 */
        }
    });
    await trackLayoutShift(page);
    await page.setViewportSize({ width: 390, height: 900 });

    const response = await page.goto("/donate/", { waitUntil: "load" });
    expect(response?.status(), "GET /donate/").toBe(200);
    await page.waitForTimeout(2000);

    await expect(page.locator("#global-notice")).toBeHidden();
    const appBox = await page.locator("#app").boundingBox();
    expect(appBox, "#app 有布局盒").not.toBeNull();
    expect(Math.abs(appBox!.y), "#app 仍在页面顶部").toBeLessThanOrEqual(0.5);

    const fs = await readLayoutShift(page);
    console.log(
        `[cls] /donate/ @390 已读 = ${fs.cls.toFixed(4)} sources=${fs.sources.join(",") || "(none)"}`,
    );
    expect(fs.cls).toBeLessThanOrEqual(0.002);
    expect(fs.sources).toEqual([]);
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

test.describe("C01 无 JS", () => {
    test.use({ javaScriptEnabled: false });

    test("C01 无 JS：公告条不出现（scripting: none 兜底）", async ({ page }) => {
        await page.goto("/", { waitUntil: "load" });
        await expect(page.locator("#global-notice")).toBeHidden();
    });
});
