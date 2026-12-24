import { test, expect, type Page } from "@playwright/test";

/**
 * `/unlock/` of `?next=` judgment (defect fix regression).
 *
 * The old criterion is three string rules: starting with `/`, not starting with `//`, not containing backslash. `%09` / `%0a` / `%0d`
 * Decoded as tabs and newlines; all three pass; browser URL parser strips them, `/%09/evil.example`
 * thus equivalent to `//evil.example` landing off-site. Now SSR and client share `safeNextPath()`,
 * decision delegated to URL parser: only accept same-origin, http(s) URLs, redirect uses path only.
 *
 * Site is `output: "static"`; at build time `Astro.url.searchParams` is always empty, display-side branch
 * SSR branch absent from static artifacts; shared function semantics governed by `src/utils/__tests__/safe-next.test.ts`
 * override; here we only verify real navigation after successful client exchange.
 */

const HOSTILE = [
    ["%09", "/%09/evil.example"],
    ["%0a", "/%0a/evil.example"],
    ["%0d", "/%0d/evil.example"],
    ["protocol-relative URL", "//evil.example"],
    ["backslash", "/\\evil.example"],
    ["encoded backslash", "/%5c/evil.example"],
] as const;

const SAME_SITE = [
    ["internal list page", "/blog/2/"],
    ["with query and hash", "/x?a=1#h"],
] as const;

async function openUnlock(page: Page, path: string): Promise<string> {
    const res = await page.goto(path);
    expect(res?.status(), `${path} HTTP 200 response required.`).toBe(200);
    await expect(page.locator("[data-paid-unlock-page]")).toBeVisible();
    return new URL(page.url()).origin;
}

/** Block all off-site navigation, and make exchange API return success to reach the redirect step. */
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
    /* Intercept only document-level navigation: off-site fonts / analytics unrelated to "whether navigating off-site", blocking them adds noise */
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
    expect(watch.external(), "Outbound requests prohibited.").toHaveLength(0);
    expect(new URL(page.url()).hostname).not.toBe("evil.example");
    return page.url();
}

test.describe("unlock next decision · client navigation", () => {
    for (const [name, value] of HOSTILE) {
        test(`Stay on site: ${name}`, async ({ page }) => {
            const final = await redeemAndSettle(page, `/unlock/?next=${value}`);
            expect(new URL(final).pathname).toBe("/");
        });
    }

    for (const [name, value] of SAME_SITE) {
        test(`Normal internal navigation: ${name}`, async ({ page }) => {
            const final = await redeemAndSettle(page, `/unlock/?next=${encodeURIComponent(value)}`);
            const url = new URL(final);
            expect(url.pathname + url.search + url.hash).toBe(value);
        });
    }
});
