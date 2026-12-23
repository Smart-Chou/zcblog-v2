import { test, expect, type Page } from "@playwright/test";

/**
 * F-32 · Mermaid renders once per page.
 *
 * Duplicate rendering of real mermaid is filtered by "node already has svg", so innerHTML assertion fails.
 * Replace CDN with a stub that logs calls and inserts <svg> into each node:
 * Call count is the only observable difference between "top-level + onPageReady each run once" and "runs once".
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

test("First screen calls mermaid.run exactly once, each page change increments by one (F-32)", async ({
    page,
}) => {
    await stubMermaid(page);
    await page.goto(ARTICLE_A);
    await expect(page.locator("pre.mermaid").first()).toBeAttached();

    // Before fix: top-level renderMermaid() + onPageReady on first screen = 2
    await expect.poll(async () => (await runs(page)).length, { timeout: 10_000 }).toBe(1);

    // Each pre.mermaid has exactly 1 svg (boolean assertion to avoid false positives from changing denominators)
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

    // Total after page change increases by 1 (increased by 2 before fix)
    await expect.poll(async () => (await runs(page)).length, { timeout: 10_000 }).toBe(2);
});

test("Repeated astro:page-load doesn't re-render (idempotent key works)", async ({ page }) => {
    await stubMermaid(page);
    await page.goto(ARTICLE_A);
    await expect.poll(async () => (await runs(page)).length, { timeout: 10_000 }).toBe(1);
    const before = (await runs(page)).length;

    for (let i = 0; i < 3; i += 1) {
        await page.evaluate(() => document.dispatchEvent(new Event("astro:page-load")));
        await expect(page.locator("pre.mermaid").first()).toBeAttached();
    }
    expect((await runs(page)).length, "Rendered nodes must not re-enter run().").toBe(before);
});
