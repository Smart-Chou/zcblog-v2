import { test, expect } from "@playwright/test";

const PAGES = [
    { name: "首页", path: "/" },
    { name: "博客列表", path: "/blog/1/" },
    { name: "归档", path: "/archives/" },
    { name: "标签", path: "/tags/" },
    { name: "友链", path: "/friends/" },
    { name: "随笔", path: "/talks/" },
    { name: "相册", path: "/albums/" },
    { name: "番剧", path: "/bangumi/" },
    { name: "豆瓣", path: "/douban/" },
    { name: "打赏", path: "/donate/" },
    { name: "文章详情", path: "/article/bitwarden/" },
];

for (const { name, path } of PAGES) {
    test(`${name} (${path}) 正常渲染`, async ({ page }) => {
        const res = await page.goto(path);
        expect(res?.status()).toBe(200);
        await expect(page.locator("body")).not.toBeEmpty();
    });
}

test("404 页面正常渲染", async ({ page }) => {
    const res = await page.goto("/this-page-does-not-exist/");
    expect(res?.status()).toBe(404);
    await expect(page.locator("body")).not.toBeEmpty();
});

test("RSS 正常返回", async ({ request }) => {
    const res = await request.get("/rss.xml");
    expect(res.status()).toBe(200);
    const contentType = res.headers()["content-type"];
    expect(contentType).toMatch(/xml/);
});

test("Atom feed 的 updated 使用 upDate，且不早于 published", async ({ request }) => {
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
    expect(newer, "至少 1 篇 upDate 晚于 pubDate（当前内容 9 篇）").toBeGreaterThan(0);
    const feedUpdated = xml.match(/<feed[\s\S]*?<updated>([^<]+)<\/updated>/)?.[1];
    const maxUpdated = Math.max(
        ...entries.map((e) => new Date(e.match(/<updated>([^<]+)<\/updated>/)![1]).getTime()),
    );
    expect(new Date(feedUpdated!).getTime()).toBe(maxUpdated);
});

test("Umami data-domains 覆盖生产站 zcblog-v2.pages.dev", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const raw = (await page.locator("script[data-website-id]").getAttribute("data-domains")) ?? "";
    const hosts = raw
        .split(",")
        .map((host) => host.trim())
        .filter(Boolean);
    // D-0174 / D-0175：线上是 zcblog-v2.pages.dev；主机不在这个列表里，Umami 脚本会在客户端丢事件。
    expect(hosts, "Umami 域名白名单必须包含生产站主机").toContain("zcblog-v2.pages.dev");
    expect(hosts, "既有域名不能丢").toContain("marxchou.com");
});
