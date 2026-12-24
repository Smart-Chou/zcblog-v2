import { test, expect } from "@playwright/test";

const PAGES = [
    { name: "home", path: "/" },
    { name: "blog list", path: "/blog/1/" },
    { name: "archives", path: "/archives/" },
    { name: "tags", path: "/tags/" },
    { name: "friends", path: "/friends/" },
    { name: "talks", path: "/talks/" },
    { name: "albums", path: "/albums/" },
    { name: "bangumi", path: "/bangumi/" },
    { name: "douban", path: "/douban/" },
    { name: "donate", path: "/donate/" },
    { name: "article detail", path: "/article/bitwarden/" },
];

for (const { name, path } of PAGES) {
    test(`${name} (${path}) renders normally`, async ({ page }) => {
        const res = await page.goto(path);
        expect(res?.status()).toBe(200);
        await expect(page.locator("body")).not.toBeEmpty();
    });
}

test("404 page renders normally", async ({ page }) => {
    const res = await page.goto("/this-page-does-not-exist/");
    expect(res?.status()).toBe(404);
    await expect(page.locator("body")).not.toBeEmpty();
});

test("RSS returns normally", async ({ request }) => {
    const res = await request.get("/rss.xml");
    expect(res.status()).toBe(200);
    const contentType = res.headers()["content-type"];
    expect(contentType).toMatch(/xml/);
});

test("Atom feed's updated uses upDate, not earlier than published", async ({ request }) => {
    const res = await request.get("/atom.xml");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toMatch(/xml/);
    const xml = await res.text();
    const entries = [...xml.matchAll(/<entry>[\s\S]*?<\/entry>/g)].map((m) => m[0]);
    expect(entries.length).toBeGreaterThan(0);
    let newer = 0;
    for (const entry of entries) {
        const published = entry.match(/<published>([^<]+)<\/published>/)?.[1];
        const updated = entry.match(/<updated>([^<]+)<\/updated>/)?.[1];
        expect(published, entry).toBeTruthy();
        expect(updated, entry).toBeTruthy();
        expect(new Date(updated!).getTime()).toBeGreaterThanOrEqual(new Date(published!).getTime());
        if (updated !== published) newer += 1;
    }
    expect(newer, "At least one upDate occurs after pubDate (nine current items).").toBeGreaterThan(
        0,
    );
    const feedUpdated = xml.match(/<feed[\s\S]*?<updated>([^<]+)<\/updated>/)?.[1];
    const maxUpdated = Math.max(
        ...entries.map((e) => new Date(e.match(/<updated>([^<]+)<\/updated>/)![1]).getTime()),
    );
    expect(new Date(feedUpdated!).getTime()).toBe(maxUpdated);
});

test("Umami data-domains overlays production site zcblog-v2.pages.dev", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const raw = (await page.locator("script[data-website-id]").getAttribute("data-domains")) ?? "";
    const hosts = raw
        .split(",")
        .map((host) => host.trim())
        .filter(Boolean);
    // D-0174 / D-0175: Online is zcblog-v2.pages.dev; if host isn't in this list, Umami script drops events on client.
    expect(hosts, "Umami domain whitelist must include the production site host.").toContain(
        "zcblog-v2.pages.dev",
    );
    expect(hosts, "Existing domains must not be lost.").toContain("marxchou.com");
});
