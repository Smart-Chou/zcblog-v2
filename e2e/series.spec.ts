import { test, expect, type Page } from "@playwright/test";

/**
 * N-1a series page acceptance (M5-12 · D-0145)
 *
 * Run: `pnpm series:e2e`
 *  (real content repo currently has 0 `scripts/series/build-e2e-fixture.mjs` articles, backfill belongs to `e2e/fixtures/series/`)
 *  (The real content repo currently has 0 posts written to `series`; backfill falls under M5-13)
 *  2. Playwright's webServer starts via `astro preview`; this file asserts against 4321
 *
 * Acceptance checklist coverage:
 *  · Articles without `seriesOrder` do not appear in any series surface → "no series, no render"
 *  · Posts without `series` do not appear on any series page → "no series, no render"
 *  · Bilingual: `/en/series/` has English posts only; zh-only series do not emit `/en/series/<slug>/`
 *  · Reciprocal hreflang only when both locales have a same-name series; language switcher creates no dead links
 *  · Layout: exactly 1 h1, no horizontal overflow at 390px width (`.series-step` grid overflows most easily on narrow screens)
 *  · M5-13 (N-1b) post page series navigation: `.series-nav` progress, current post in the series TOC,
 *  prev/next post boundaries (first post has no previous / last post has no next / single-post series has no pagination area),
 *  and posts without `series` have **zero DOM** (not hidden; not rendered at all)
 */

const FIXTURE = {
    hub: "/series/",
    selfHosted: "/series/self-hosted/",
    astroNotes: "/series/astro-notes/",
    enHub: "/en/series/",
    enSelfHosted: "/en/series/self-hosted/",
} as const;

/** Three fixture article titles (match M5-13/*.md one-to-one) */
const ARTICLE = {
    stepOne: "/article/series-step-one/",
    stepTwo: "/article/series-step-two/",
    astroNotes: "/article/series-astro-notes/",
    plain: "/article/series-less-article/",
    enStepOne: "/en/article/series-step-one/",
} as const;

/** titles of the three fixture posts (one-to-one with e2e/fixtures/series/content/article/*.md) */
const TITLES = {
    stepOne: "系列第 1 篇：把服务搬进自家机柜",
    stepTwo: "系列第 2 篇：异地备份与恢复演练",
    astroNotes: "另一个系列：Astro 内容层笔记",
    plain: "不属于任何系列的文章",
} as const;

async function open(page: Page, url: string): Promise<void> {
    const response = await page.goto(url, { waitUntil: "domcontentloaded" });
    expect(response?.status(), `GET ${url}`).toBe(200);
    // ───────────────────────── 1. Index ─────────────────────────
    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
    });
}

/* ───────────────────────── 1. Index ───────────────────────── */

test.describe("Series index /series/", () => {
    test("List only series with posts, sorted by display name; links and counts correct", async ({
        page,
    }) => {
        await open(page, FIXTURE.hub);
        await expect(page.locator(".series-hub")).toHaveCount(1);

        const items = page.locator(".series-list .series-item");
        // Fixture has 3 posts across 2 series; 4th post has no series -> excluded from any series and no 3rd entry generated
        await expect(items).toHaveCount(2);

        const rows = await items.evaluateAll((nodes) =>
            nodes.map((node) => ({
                href: node.querySelector("a")?.getAttribute("href") ?? "",
                name: (node.querySelector("a")?.textContent ?? "").trim(),
                meta: (node.querySelector(".series-meta-line")?.textContent ?? "")
                    .replace(/\s+/g, " ")
                    .trim(),
            })),
        );

        expect(rows.map((row) => row.name)).toEqual(["Astro Notes", "Self Hosted"]);
        expect(rows.map((row) => row.href)).toEqual([
            "/series/astro-notes/",
            "/series/self-hosted/",
        ]);
        // Counts from series member counts: self-hosted 2 posts, astro-notes 1 post
        expect(rows[0].meta).toContain("共 1 篇文章");
        expect(rows[1].meta).toContain("共 2 篇文章");
        // Index header stats (M8-6-5 structure: PageHero meta = total posts, SectionHead meta = series count)
        const heroMeta = (await page.locator(".series-hub .page-hero__meta").textContent()) ?? "";
        expect(heroMeta.replace(/\s+/g, "")).toContain("共3篇文章");
        const sectionMeta =
            (await page.locator(".series-hub .section-head__meta").textContent()) ?? "";
        expect(sectionMeta.replace(/\s+/g, "")).toContain("共2个系列");
        console.log(`[series] 索引 ${rows.length} 个系列：${JSON.stringify(rows)}`);
    });
});

/* ───────────────────────── 2. List ───────────────────────── */

test.describe("Series directory /series/<slug>/", () => {
    test("Sorted by seriesOrder (takes precedence over pubDate), numbering starts at 01", async ({
        page,
    }) => {
        await open(page, FIXTURE.selfHosted);
        await expect(page.locator(".series-detail")).toHaveCount(1);
        await expect(page.locator(".series-detail h1")).toHaveCount(1);
        await expect(page.locator(".series-detail h1")).toHaveText("Self Hosted");

        const steps = page.locator(".series-posts .series-step");
        await expect(steps).toHaveCount(2);

        const rows = await steps.evaluateAll((nodes) =>
            nodes.map((node) => ({
                marker: (node.querySelector(".series-step__marker")?.textContent ?? "").trim(),
                title: (node.querySelector(".post-card-link")?.getAttribute("aria-label") ?? "")
                    .replace(/^(?:Read more|阅读全文): /, "")
                    .trim(),
                href: node.querySelector(".post-card-link")?.getAttribute("href") ?? "",
            })),
        );

        // Post 1 seriesOrder=1 but later pubDate; post 2 seriesOrder=2 but earlier pubDate.
        // Date order would reverse them — this assertion proves seriesOrder takes priority.
        expect(rows.map((row) => row.marker)).toEqual(["01", "02"]);
        expect(rows.map((row) => row.title)).toEqual([TITLES.stepOne, TITLES.stepTwo]);
        expect(rows.every((row) => row.href.startsWith("/article/"))).toBe(true);
        console.log(`[series] 目录顺序：${JSON.stringify(rows)}`);
    });

    test("Single-post series also renders (default seriesOrder does not block)", async ({
        page,
    }) => {
        await open(page, FIXTURE.astroNotes);
        await expect(page.locator(".series-posts .series-step")).toHaveCount(1);
        await expect(page.locator(".series-step__marker")).toHaveText("01");
        await expect(page.locator(".post-card-link")).toHaveAttribute(
            "aria-label",
            `阅读全文: ${TITLES.astroNotes}`,
        );
    });
});

/* ─────────────────── 3. No series = no render ─────────────────── */

test.describe("Posts without series produce zero empty shells", () => {
    test("Control post absent from index and all series directories", async ({ page }) => {
        for (const url of [FIXTURE.hub, FIXTURE.selfHosted, FIXTURE.astroNotes]) {
            await open(page, url);
            const body = (await page.locator("main").textContent()) ?? "";
            expect(body, `${url} Post titles without a series must not appear`).not.toContain(
                TITLES.plain,
            );
            expect(
                body,
                `${url} Lead paragraphs of posts without a series must not appear`,
            ).not.toContain("本站有系列，但这篇不属于任何系列");
        }

        // Index header stats already converge post count to 3 (= posts with series), excluding control post
        await open(page, FIXTURE.hub);
        const meta = (await page.locator(".series-hub .page-hero__meta").textContent()) ?? "";
        expect(meta.replace(/\s+/g, "")).toContain("共3篇文章");
    });

    test("Non-existent series slug returns 404 (no placeholder empty page generated)", async ({
        page,
    }) => {
        const response = await page.goto("/series/not-a-real-series/", {
            waitUntil: "domcontentloaded",
        });
        expect(response?.status()).toBe(404);
    });
});

/* ─────────────────────── 4. i18n / hreflang ─────────────────── */

test.describe("Bilingual", () => {
    test("/en/series/ contains only English posts; zh-only series has no en route", async ({
        page,
    }) => {
        await open(page, FIXTURE.enHub);
        await expect(page.locator(".series-list .series-item")).toHaveCount(1);
        await expect(page.locator(".series-list a")).toHaveAttribute(
            "href",
            "/en/series/self-hosted/",
        );

        await open(page, FIXTURE.enSelfHosted);
        await expect(page.locator(".series-posts .series-step")).toHaveCount(1);
        await expect(page.locator(".post-card-link")).toHaveAttribute(
            "href",
            "/en/article/series-step-one/",
        );

        // astro-notes exists only in Chinese (absent from English fixture), /en/series/astro-notes/ must 404
        const missing = await page.goto("/en/series/astro-notes/", {
            waitUntil: "domcontentloaded",
        });
        expect(missing?.status()).toBe(404);
    });

    test("hreflang only cross-links when both sides have same-named series", async ({ page }) => {
        await open(page, FIXTURE.selfHosted);
        const paired = await page
            .locator('head link[rel="alternate"][hreflang]')
            .evaluateAll((nodes) =>
                nodes.map((node) => [
                    node.getAttribute("hreflang") ?? "",
                    node.getAttribute("href") ?? "",
                ]),
            );
        const pairedMap = Object.fromEntries(paired);
        expect(pairedMap.en, "Series with English counterparts must output en alternate").toContain(
            "/en/series/self-hosted/",
        );

        await open(page, FIXTURE.astroNotes);
        const solo = await page
            .locator('head link[rel="alternate"][hreflang]')
            .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("hreflang") ?? ""));
        expect(solo, "zh-only series must not output /en dead links").not.toContain("en");
        expect(solo).toContain("x-default");
        console.log(`[series] astro-notes hreflang=${JSON.stringify(solo)}`);
    });

    test("Language switcher avoids dead links: zh-only series -> /en/series/", async ({ page }) => {
        await open(page, FIXTURE.astroNotes);
        const enHref = await page
            .locator('.language-switcher-dropdown a[hreflang="en"]')
            .getAttribute("href");
        expect(enHref).toBe("/en/series/");

        await open(page, FIXTURE.enSelfHosted);
        const zhHref = await page
            .locator('.language-switcher-dropdown a[hreflang="zh"]')
            .getAttribute("href");
        expect(zhHref).toBe("/series/self-hosted/");
    });
});

/* ──────────────── 5. Post page series nav (M5-13 · N-1b)─────────────── */

test.describe("Series navigation on article pages", () => {
    test("First post: progress, TOC highlights current, only next link, series directory reachable", async ({
        page,
    }) => {
        await open(page, ARTICLE.stepOne);

        // Directly attached after footer (`.post-footer + .series-nav`) — proves no empty wrapper elements
        const nav = page.locator(".post-sheet .post-footer + .series-nav");
        await expect(nav).toHaveCount(1);
        await expect(nav).toHaveAttribute("data-series", "self-hosted");

        const seriesLink = nav.locator(".series-nav__series-link");
        await expect(seriesLink).toHaveText("Self Hosted");
        await expect(seriesLink).toHaveAttribute("href", FIXTURE.selfHosted);
        await expect(nav.locator(".series-nav__progress")).toHaveText("第 01 / 02 篇");

        const items = nav.locator(".series-nav__list .series-nav__item");
        await expect(items).toHaveCount(2);

        const rows = await items.evaluateAll((nodes) =>
            nodes.map((node) => ({
                marker: (node.querySelector(".series-nav__marker")?.textContent ?? "").trim(),
                current: node.classList.contains("is-current"),
                ariaCurrent:
                    node.querySelector("[aria-current]")?.getAttribute("aria-current") ?? "",
                href: node.querySelector("a")?.getAttribute("href") ?? "",
                label: (node.querySelector(".series-nav__label")?.textContent ?? "").trim(),
            })),
        );

        // Order = seriesOrder (1st post pubDate is later); current post is 1st item and non-clickable
        expect(rows.map((row) => row.marker)).toEqual(["01", "02"]);
        expect(rows.map((row) => row.current)).toEqual([true, false]);
        expect(rows[0].ariaCurrent).toBe("page");
        expect(rows[0].href).toBe("");
        expect(rows[0].label).toBe(TITLES.stepOne);
        expect(rows[1].href).toBe(ARTICLE.stepTwo);

        // Boundary: 1st post has no "Previous in series", but has "Next in series"
        await expect(nav.locator(".series-nav__pager-link.prev")).toHaveCount(0);
        await expect(nav.locator(".series-nav__pager-link.next")).toHaveAttribute(
            "href",
            ARTICLE.stepTwo,
        );

        // Series directory link is reachable (real click covers swup page transitions; cold-start preview first jump is slow,
        // allow 15s — default 5s occasionally times out locally, causing false negatives for "link reachable"
        await seriesLink.click();
        await page.waitForURL(`**${FIXTURE.selfHosted}`, { timeout: 15000 });
        await expect(page.locator(".series-detail")).toBeVisible({ timeout: 15000 });
        await expect(page.locator(".series-detail h1")).toHaveText("Self Hosted");
        console.log(`[series] 文章页导航 → 系列目录可达：${rows.map((r) => r.label).join(" | ")}`);
    });

    test('Last post: has "Previous" but no "Next"; current post is 2nd item', async ({ page }) => {
        await open(page, ARTICLE.stepTwo);

        const nav = page.locator(".series-nav[data-series='self-hosted']");
        await expect(nav).toHaveCount(1);
        await expect(nav.locator(".series-nav__progress")).toHaveText("第 02 / 02 篇");

        const current = nav.locator(".series-nav__item.is-current");
        await expect(current).toHaveCount(1);
        await expect(current).toHaveAttribute("data-position", "02");
        await expect(current.locator("[aria-current='page']")).toHaveText(TITLES.stepTwo);

        await expect(nav.locator(".series-nav__pager-link.prev")).toHaveAttribute(
            "href",
            ARTICLE.stepOne,
        );
        await expect(nav.locator(".series-nav__pager-link.next")).toHaveCount(0);
    });

    test("Single-post series: directory has only 1 item, current post is it, and pager area is not rendered", async ({
        page,
    }) => {
        await open(page, ARTICLE.astroNotes);

        const nav = page.locator(".series-nav[data-series='astro-notes']");
        await expect(nav).toHaveCount(1);
        await expect(nav.locator(".series-nav__progress")).toHaveText("第 01 / 01 篇");
        await expect(nav.locator(".series-nav__list .series-nav__item")).toHaveCount(1);
        await expect(nav.locator(".series-nav__item.is-current [aria-current='page']")).toHaveText(
            TITLES.astroNotes,
        );
        // Neither previous nor next exists →.series-nav__pager is not output (not rendering an empty div)
        await expect(nav.locator(".series-nav__pager")).toHaveCount(0);
    });

    test("Post without series: `.series-nav` and `[data-series]` both have zero DOM", async ({
        page,
    }) => {
        await open(page, ARTICLE.plain);

        await expect(page.locator(".series-nav")).toHaveCount(0);
        await expect(page.locator(".series-nav__pager")).toHaveCount(0);
        await expect(page.locator("[data-series]")).toHaveCount(0);
        // No residual empty/placeholder elements after footer
        await expect(page.locator(".post-sheet .post-footer + .series-nav")).toHaveCount(0);
        // Body renders normally (series nav does not change article rendering); `.post-content` first h2 is
        // sr-only title (aid); check the actual first section of the body
        await expect(page.locator(".post-content .article-content h2").first()).toContainText(
            "没有 series 的文章",
        );
    });

    test("Use English labels for English article pages", async ({ page }) => {
        await open(page, ARTICLE.enStepOne);

        const nav = page.locator(".series-nav[data-series='self-hosted']");
        await expect(nav).toHaveCount(1);
        await expect(nav.locator(".series-nav__progress")).toHaveText("Part 01 of 01");
        await expect(nav.locator(".series-nav__series-link")).toHaveAttribute(
            "href",
            FIXTURE.enSelfHosted,
        );
        await expect(nav.locator(".series-nav__pager")).toHaveCount(0);
    });
});

/* ───────────────────────── 6. Typography ───────────────────────── */

test.describe("Layout", () => {
    for (const [key, url] of Object.entries({
        hub: FIXTURE.hub,
        detail: FIXTURE.selfHosted,
    })) {
        test(`${key}: exactly 1 h1, 390 wide with no horizontal overflow`, async ({ page }) => {
            for (const width of [390, 768, 1440]) {
                await page.setViewportSize({ width, height: 900 });
                await open(page, url);
                const probe = await page.evaluate(() => ({
                    h1: [...document.querySelectorAll("h1")].length,
                    scrollWidth: document.documentElement.scrollWidth,
                    clientWidth: document.documentElement.clientWidth,
                }));
                expect(probe.h1, `${key}@${width}: exactly one h1`).toBe(1);
                expect(
                    probe.scrollWidth,
                    `${key}@${width}: scrollWidth ${probe.scrollWidth} > clientWidth ${probe.clientWidth}`,
                ).toBeLessThanOrEqual(probe.clientWidth + 1);
            }
        });
    }
});
