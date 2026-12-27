import { test, expect, type Page } from "@playwright/test";

/**
 * N-1a series page acceptance (M5-12 · D-0145)
 *
 * Run: `pnpm series:e2e`
 *  (the local articles currently have 0 posts with `series`; series fixtures live in `e2e/fixtures/series/`, backfill falls under M5-13)
 *  2. Playwright's webServer starts via `astro preview`; this file asserts against 4321
 *
 * Acceptance checklist coverage:
 *  · Articles without `seriesOrder` do not appear in any series surface → "no series, no render"
 *  · Posts without `series` do not appear on any series page → "no series, no render"
 *  · Bilingual: `/series/` has English posts only; zh-only series do not emit `/series/<slug>/`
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
} as const;

/** Three fixture article titles (match M5-13/*.md one-to-one) */
const ARTICLE = {
    stepOne: "/article/series-step-one/",
    stepTwo: "/article/series-step-two/",
    astroNotes: "/article/series-astro-notes/",
    plain: "/article/series-less-article/",
} as const;

/** titles of the three fixture posts (one-to-one with e2e/fixtures/series/content/article/*.md) */
const TITLES = {
    stepOne: "Series post 1: moving services into the home rack",
    stepTwo: "Series post 2: offsite backup and restore drills",
    astroNotes: "Another series: Astro content layer notes",
    plain: "An article without any series",
} as const;

async function open(page: Page, url: string): Promise<void> {
    const response = await page.goto(url, { waitUntil: "domcontentloaded" });
    expect(response?.status(), `GET ${url}`).toBe(200);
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
        expect(rows[0].meta).toContain("1 posts");
        expect(rows[1].meta).toContain("2 posts");
        // Index header stats (M8-6-5 structure: PageHero meta = total posts, SectionHead meta = series count)
        const heroMeta = (await page.locator(".series-hub .page-hero__meta").textContent()) ?? "";
        expect(heroMeta.replace(/\s+/g, "")).toContain("3posts");
        const sectionMeta =
            (await page.locator(".series-hub .section-head__meta").textContent()) ?? "";
        expect(sectionMeta.replace(/\s+/g, "")).toContain("2series");
        console.log(`[series] index ${rows.length} series: ${JSON.stringify(rows)}`);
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
                    .replace(/^(?:Read more): /, "")
                    .trim(),
                href: node.querySelector(".post-card-link")?.getAttribute("href") ?? "",
            })),
        );

        // Post 1 seriesOrder=1 but later pubDate; post 2 seriesOrder=2 but earlier pubDate.
        // Date order would reverse them — this assertion proves seriesOrder takes priority.
        expect(rows.map((row) => row.marker)).toEqual(["01", "02"]);
        expect(rows.map((row) => row.title)).toEqual([TITLES.stepOne, TITLES.stepTwo]);
        expect(rows.every((row) => row.href.startsWith("/article/"))).toBe(true);
        console.log(`[series] TOC order: ${JSON.stringify(rows)}`);
    });

    test("Single-post series also renders (default seriesOrder does not block)", async ({
        page,
    }) => {
        await open(page, FIXTURE.astroNotes);
        await expect(page.locator(".series-posts .series-step")).toHaveCount(1);
        await expect(page.locator(".series-step__marker")).toHaveText("01");
        await expect(page.locator(".post-card-link")).toHaveAttribute(
            "aria-label",
            `Read more: ${TITLES.astroNotes}`,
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
            ).not.toContain("This site has series, but this post belongs to none");
        }

        // Index header stats already converge post count to 3 (= posts with series), excluding control post
        await open(page, FIXTURE.hub);
        const meta = (await page.locator(".series-hub .page-hero__meta").textContent()) ?? "";
        expect(meta.replace(/\s+/g, "")).toContain("3posts");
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

test.describe("Single-locale output", () => {
    test("Series hub lists every series with posts; no /en tree is emitted", async ({ page }) => {
        await open(page, FIXTURE.hub);
        const rows = await page.locator(".series-list .series-item").evaluateAll((nodes) =>
            nodes.map((node) => ({
                href: node.querySelector("a")?.getAttribute("href") ?? "",
                name: (node.querySelector("a")?.textContent ?? "").trim(),
            })),
        );
        expect(rows.map((row) => row.name)).toEqual(["Astro Notes", "Self Hosted"]);
        expect(rows.map((row) => row.href)).toEqual([
            "/series/astro-notes/",
            "/series/self-hosted/",
        ]);

        const prefixed = await page.goto("/en/series/", { waitUntil: "domcontentloaded" });
        expect(prefixed?.status()).toBe(404);
    });

    test("hreflang carries one self-referential locale plus x-default", async ({ page }) => {
        await open(page, FIXTURE.selfHosted);
        const alternates = await page
            .locator('head link[rel="alternate"][hreflang]')
            .evaluateAll((nodes) =>
                nodes.map((node) => [
                    node.getAttribute("hreflang") ?? "",
                    node.getAttribute("href") ?? "",
                ]),
            );
        const map = Object.fromEntries(alternates);
        expect(map.en, "canonical entry stays self-referential").toContain("/series/self-hosted/");
        expect(map["x-default"]).toBe(map.en);
        expect(Object.keys(map).sort()).toEqual(["en", "x-default"]);
    });

    test("No language switcher while a single locale is built", async ({ page }) => {
        await open(page, FIXTURE.astroNotes);
        await expect(page.locator(".language-switcher")).toHaveCount(0);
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
        await expect(nav.locator(".series-nav__progress")).toHaveText("Part 01 of 02");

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
        console.log(
            `[series] article nav → series TOC reachable: ${rows.map((r) => r.label).join(" | ")}`,
        );
    });

    test('Last post: has "Previous" but no "Next"; current post is 2nd item', async ({ page }) => {
        await open(page, ARTICLE.stepTwo);

        const nav = page.locator(".series-nav[data-series='self-hosted']");
        await expect(nav).toHaveCount(1);
        await expect(nav.locator(".series-nav__progress")).toHaveText("Part 02 of 02");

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
        await expect(nav.locator(".series-nav__progress")).toHaveText("Part 01 of 01");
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
            "An article without any series",
        );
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
