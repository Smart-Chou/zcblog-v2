import { test, expect, type Page } from "@playwright/test";

// Guards for code scanning #18/#19 (search data-url) and #17 (bangumi data-src).
// Not wired into CI/deploy spec lists; run locally or per card acceptance.

async function waitForSearchDelegate(page: Page) {
    await page.waitForFunction(
        () => typeof (window as { __ovlWarm?: unknown }).__ovlWarm === "function",
    );
}

test("Search result data-url only navigates to same-origin http(s) URLs", async ({ page }) => {
    const externalRequests: string[] = [];
    page.on("request", (req) => {
        if (req.url().includes("evil.example")) externalRequests.push(req.url());
    });
    await page.route("https://evil.example/**", (route) => route.abort());

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForSearchDelegate(page);

    await page.evaluate(() => {
        const list = document.createElement("ul");
        list.innerHTML =
            '<li id="guard-external" class="custom-result-item" data-url="https://evil.example/pwn"><span class="custom-hit">x</span></li>' +
            '<li id="guard-js" class="custom-result-item" data-url="javascript:window.__xssHit=1"><span class="custom-hit">x</span></li>';
        document.body.appendChild(list);
    });

    await page.locator("#guard-external").click();
    await page.waitForTimeout(400);
    expect(externalRequests).toEqual([]);
    expect(new URL(page.url()).pathname).toBe("/");

    await page.locator("#guard-js").click();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => (window as { __xssHit?: unknown }).__xssHit)).toBeUndefined();
    expect(new URL(page.url()).pathname).toBe("/");

    await page.evaluate(() => {
        const item = document.createElement("li");
        item.id = "guard-internal";
        item.className = "custom-result-item";
        item.setAttribute("data-url", "/blog/1/");
        item.innerHTML = '<span class="custom-hit">x</span>';
        document.body.appendChild(item);
    });
    await page.locator("#guard-internal").click();
    await page.waitForURL("**/blog/1/", { waitUntil: "domcontentloaded" });
});

test("Bangumi lazy image data-src only loads http(s) URLs", async ({ page }) => {
    await page.route("https://lain.bgm.tv/**", (route) => route.abort());
    await page.goto("/", { waitUntil: "domcontentloaded" });

    await page.evaluate(() => {
        const main = document.querySelector("main") ?? document.body;
        const nav = document.createElement("div");
        nav.className = "tab-nav";
        nav.innerHTML =
            '<button class="tab-btn" data-tab="sec-a" type="button" aria-selected="false">A</button>';
        const section = document.createElement("div");
        section.className = "bangumi-section";
        section.setAttribute("data-section", "sec-a");
        section.innerHTML =
            '<img id="guard-bad" data-src="javascript:window.__xssHit=1" alt="">' +
            '<img id="guard-good" data-src="https://lain.bgm.tv/pic/cover/l/example.jpg" alt="">';
        main.appendChild(nav);
        main.appendChild(section);
    });

    await page.locator('.tab-btn[data-tab="sec-a"]').click();
    await page.waitForTimeout(200);

    expect(await page.evaluate(() => (window as { __xssHit?: unknown }).__xssHit)).toBeUndefined();
    expect(await page.locator("#guard-bad").getAttribute("src")).toBeNull();
    expect(await page.locator("#guard-bad").getAttribute("data-src")).toBe(
        "javascript:window.__xssHit=1",
    );
    expect(await page.locator("#guard-good").getAttribute("src")).toBe(
        "https://lain.bgm.tv/pic/cover/l/example.jpg",
    );
    expect(await page.locator("#guard-good").getAttribute("data-src")).toBeNull();
});
