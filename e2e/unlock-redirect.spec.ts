import { test, expect, type Page } from "@playwright/test";

/**
 * `/unlock/` 的 `?next=` 判定（缺陷修复回归）。
 *
 * 旧判据是三条字符串规则：以 `/` 开头、不以 `//` 开头、不含反斜杠。`%09` / `%0a` / `%0d`
 * 解码后是制表符与换行，三条全过，浏览器解析 URL 时剥掉它们，`/%09/evil.example`
 * 于是等价于 `//evil.example` 落到站外。现在 SSR 与客户端共用 `safeNextPath()`，
 * 判定交给 URL 解析器：只接受与本站同源、协议为 http(s) 的地址，跳转只用路径部分。
 *
 * 本站是 `output: "static"`，构建时 `Astro.url.searchParams` 恒为空，展示侧那段
 * SSR 分支在静态产物里不会出现；共享函数的语义由 `src/utils/__tests__/safe-next.test.ts`
 * 覆盖，这里只验客户端兑换成功后的真实跳转。
 */

const HOSTILE = [
    ["%09", "/%09/evil.example"],
    ["%0a", "/%0a/evil.example"],
    ["%0d", "/%0d/evil.example"],
    ["协议相对地址", "//evil.example"],
    ["反斜杠", "/\\evil.example"],
    ["编码反斜杠", "/%5c/evil.example"],
] as const;

const SAME_SITE = [
    ["站内列表页", "/blog/2/"],
    ["带 query 与 hash", "/x?a=1#h"],
] as const;

async function openUnlock(page: Page, path: string): Promise<string> {
    const res = await page.goto(path);
    expect(res?.status(), `${path} 应 200`).toBe(200);
    await expect(page.locator("[data-paid-unlock-page]")).toBeVisible();
    return new URL(page.url()).origin;
}

/** 挡掉一切站外导航，并让兑换接口返回成功，以走到跳转那一步。 */
async function arm(page: Page): Promise<{ external: () => string[] }> {
    const external: string[] = [];
    const origin = new URL(page.url()).origin;
    await page.route("**/api/pay/redeem", (route) =>
        route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ ok: true }),
        }),
    );
    /* 只拦 document 级导航：站外字体 / 埋点与「是否跳站外」无关，拦了反而造成噪声 */
    await page.route(
        (url) => url.origin !== origin,
        (route) => {
            if (route.request().resourceType() !== "document") return route.continue();
            external.push(route.request().url());
            return route.abort();
        },
    );
    return { external: () => external };
}

async function redeemAndSettle(page: Page, path: string): Promise<string> {
    const origin = await openUnlock(page, path);
    const watch = await arm(page);
    await page.locator("[data-paid-unlock-input]").fill("test-code");
    await page.locator("[data-paid-unlock-submit]").click();
    await page.waitForURL((url) => url.origin === origin, { timeout: 5000 });
    await page.waitForTimeout(250);
    expect(watch.external(), "不得发起任何站外请求").toHaveLength(0);
    expect(new URL(page.url()).hostname).not.toBe("evil.example");
    return page.url();
}

test.describe("unlock next 判定 · 客户端跳转", () => {
    for (const [name, value] of HOSTILE) {
        test(`不离开本站：${name}`, async ({ page }) => {
            const final = await redeemAndSettle(page, `/unlock/?next=${value}`);
            expect(new URL(final).pathname).toBe("/");
        });
    }

    for (const [name, value] of SAME_SITE) {
        test(`正常站内跳转：${name}`, async ({ page }) => {
            const final = await redeemAndSettle(page, `/unlock/?next=${encodeURIComponent(value)}`);
            const url = new URL(final);
            expect(url.pathname + url.search + url.hash).toBe(value);
        });
    }
});
