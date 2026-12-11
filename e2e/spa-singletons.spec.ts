import { test, expect, type Page } from "@playwright/test";

/**
 * F-32 · Mermaid 每页只渲染一次。
 *
 * 真实 mermaid 的重复渲染会被「节点已有 svg」过滤掉，所以断言 innerHTML 抓不到。
 * 这里把 CDN 换成一个只记调用次数、给每个节点塞一个 <svg> 的桩：
 * 调用次数是唯一能区分「顶层 + onPageReady 各跑一次」与「只跑一次」的观测点。
 */
const MERMAID_CDN = "https://cdn.bootcdn.net/ajax/libs/mermaid/10.9.0/mermaid.min.js";
const SVG = "http://www.w3.org/2000/svg";
const ARTICLE_A = "/article/blog-feature-demo/";
const ARTICLE_B = "/article/beszel-server-monitoring-guide/";

const STUB = `
window.__mermaidRunNodes = [];
window.mermaid = {
    initialize() {},
    run({ nodes }) {
        window.__mermaidRunNodes.push(nodes.length);
        for (const node of nodes) {
            if (!node.querySelector("svg")) {
                node.append(document.createElementNS("${SVG}", "svg"));
            }
        }
    },
};
`;

async function stubMermaid(page: Page) {
    await page.route(MERMAID_CDN, (route) =>
        route.fulfill({ contentType: "application/javascript", body: STUB }),
    );
}

const runs = (page: Page) =>
    page.evaluate(
        () => (window as unknown as { __mermaidRunNodes?: number[] }).__mermaidRunNodes ?? [],
    );

test("首屏恰好调用一次 mermaid.run，连续换页每次只增一次（F-32）", async ({ page }) => {
    await stubMermaid(page);
    await page.goto(ARTICLE_A);
    await expect(page.locator("pre.mermaid").first()).toBeAttached();

    // 修复前：顶层 renderMermaid() + onPageReady 首屏调用 = 2
    await expect.poll(async () => (await runs(page)).length, { timeout: 10_000 }).toBe(1);

    // 每个 pre.mermaid 恰好 1 个 svg（布尔断言，避免「分母也变了」的假绿）
    await expect
        .poll(
            async () =>
                page
                    .locator("pre.mermaid")
                    .evaluateAll(
                        (els) =>
                            els.length > 0 &&
                            els.every((el) => el.querySelectorAll("svg").length === 1),
                    ),
            { timeout: 10_000 },
        )
        .toBe(true);

    await page.evaluate(async (url) => {
        const swup = (window as unknown as { swup?: { navigate: (u: string) => Promise<void> } })
            .swup;
        if (!swup) throw new Error("swup is unavailable");
        await swup.navigate(url);
    }, ARTICLE_B);
    await page.waitForURL(`**${ARTICLE_B}`);
    await expect(page.locator("pre.mermaid").first()).toBeAttached();

    // 换页后总数只 +1（修复前会 +2）
    await expect.poll(async () => (await runs(page)).length, { timeout: 10_000 }).toBe(2);
});

test("重复 astro:page-load 不会重复渲染（幂等键生效）", async ({ page }) => {
    await stubMermaid(page);
    await page.goto(ARTICLE_A);
    await expect.poll(async () => (await runs(page)).length, { timeout: 10_000 }).toBe(1);
    const before = (await runs(page)).length;

    for (let i = 0; i < 3; i += 1) {
        await page.evaluate(() => document.dispatchEvent(new Event("astro:page-load")));
        await expect(page.locator("pre.mermaid").first()).toBeAttached();
    }
    expect((await runs(page)).length, "已渲染节点不得再次进入 run()").toBe(before);
});
