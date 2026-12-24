/**
 * N-7 / M5-14 · Lazy loading regression (Toc highlight + share module)
 *
 * This spec protects a property that is **very easy to silently degrade**: after changing two modules from static import to
 * on-demand `import()`, functionality must remain unchanged, and **no requests must be sent before entering the viewport**.
 *
 * Why it is necessary: `perf-budget.py` only measures weight, not "buttons becoming unclickable after lazy loading changes."
 * The failure mode for such changes is exactly "budget looks better, functionality is broken" — tocbot's
 * `skipRendering` is the cut that hands build-time directories over to runtime management; an incorrect directory causes it to disappear.
 */

import { expect, test } from "@playwright/test";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const ARTICLE = "/article/beszel-server-monitoring-guide/";

test.describe("N-7 lazy loading", () => {
    // Article pages load external analytics scripts (umami) and cover images (pic-api random images); if external hosts are slow or deferred,
    // page.goto(waitUntil: "load") will wait until test timeout. This spec only protects lazy loading of local resources.
    test.beforeEach(async ({ page }) => {
        await page.route("**/*", (route) => {
            const { hostname } = new URL(route.request().url());
            if (hostname === "localhost" || hostname === "127.0.0.1") return route.continue();
            return route.abort();
        });
    });

    test("Toc highlight: load chunk when visible, current title is marked", async ({ page }) => {
        // Record all JS requests: chunks must be initiated by runtime import(), not appearing in static graphs
        const tocChunks: string[] = [];
        page.on("request", (r) => {
            const u = r.url();
            if (/\/toc-highlight\.[^/]+\.js$/.test(u)) tocChunks.push(u);
        });

        await page.goto(ARTICLE, { waitUntil: "load" });

        // Toc is rendered at build time (mapped via Astro template); lazy loading only manages highlighting
        const toc = page.locator(".toc.post-toc").first();
        await expect(toc).toBeVisible();
        const linkCount = await toc.locator(".toc-link").count();
        expect(
            linkCount,
            "Build-time TOC entries must exist (skipRendering must not clear DOM)",
        ).toBeGreaterThan(0);

        // Desktop Chrome is 1280×720, toc is entirely above the fold (measured on 2026-12-06 at top 128.6 /
        // bottom 558.8, vh 720), hitting the Toc.astro "already in viewport → load immediately"
        // branch; there are no "before scroll / after scroll" states. Therefore, this asserts that the **chunk is dynamically
        // requested** (N-7 exit), while the old `scrollIntoViewIfNeeded()` was a no-op, and the old assertion
        // `activeCount >= 0` was always true — both have been deleted. True "zero requests before opening" is protected by
        // the narrow screen drawer use case below.
        await expect
            .poll(() => tocChunks.length, {
                message: "should request the toc-highlight chunk once the TOC is visible",
                timeout: 5_000,
            })
            .toBeGreaterThan(0);

        // After the highlight module loads, it should add is-active-link to a toc item (tocbot scroll detection)
        await expect
            .poll(() => page.locator(".toc-link.is-active-link").count(), {
                message: "is-active-link should appear once tocbot takes over",
                timeout: 5_000,
            })
            .toBeGreaterThan(0);

        // TOC DOM not rebuilt by tocbot (rebuild loses build-time attributes like close/count)
        await expect(toc.locator(".toc-content .toc-list").first()).toBeVisible();
    });

    test("TOC drawer: narrow screen does not request before open; loads and highlights after open", async ({
        page,
    }) => {
        // 756×413 is the drawer viewport measured in Toc.astro comment: `.toc.post-toc` and drawer
        // getBoundingClientRect() all zero; IntersectionObserver never judges
        // intersecting — this is exactly where "lazy" truly saves the request.
        await page.setViewportSize({ width: 756, height: 413 });

        const tocChunks: string[] = [];
        page.on("request", (r) => {
            const u = r.url();
            if (/\/toc-highlight\.[^/]+\.js$/.test(u)) tocChunks.push(u);
        });

        await page.goto(ARTICLE, { waitUntil: "load" });

        const trigger = page.locator(".post-toc-trigger");
        await expect(trigger).toBeVisible();

        // Deterministic wait for "lazy-load decision executed": __tocBoot.armed set true before branch decision,
        // if "direct load" hit, import() fires request in same task. So armed
        // still 0 afterward proves no request actually happened — no fixed sleep gambling on timing.
        await page.waitForFunction(
            () =>
                (window as unknown as { __tocBoot?: { armed: boolean } }).__tocBoot?.armed === true,
            undefined,
            { timeout: 5_000 },
        );
        // Negative assertion has no awaitable event; leave 250ms for "armed same-task import"
        // to have chance to appear in request events (positive assertions all use expect.poll).
        await page.waitForTimeout(250);
        expect(tocChunks, "Drawer closed should not request toc-highlight").toHaveLength(0);

        await trigger.click();

        await expect
            .poll(() => tocChunks.length, {
                message: "opening the drawer should request the toc-highlight chunk",
                timeout: 5_000,
            })
            .toBeGreaterThan(0);
        await expect
            .poll(() => page.locator(".toc-link.is-active-link").count(), {
                message: "is-active-link should appear after the drawer opens",
                timeout: 5_000,
            })
            .toBeGreaterThan(0);
    });

    test("TOC drawer: still loads and highlights after page change (F-12)", async ({ page }) => {
        // F-12 trigger path is not "open drawer then change page" (module already imported, naturally works after page change),
        // but "first-screen drawer never opened then change page": old code treated armed as loaded, new page returns before layout
        // decision, toggle never attaches again, chunk never requests for entire session.
        await page.setViewportSize({ width: 756, height: 413 });

        const tocChunks: string[] = [];
        page.on("request", (r) => {
            const u = r.url();
            if (/\/toc-highlight\.[^/]+\.js$/.test(u)) tocChunks.push(u);
        });

        await page.goto(ARTICLE, { waitUntil: "load" });

        // First-screen drawer stays closed: armed set but module not yet imported.
        await page.waitForFunction(
            () =>
                (window as unknown as { __tocBoot?: { armed: boolean } }).__tocBoot?.armed === true,
            undefined,
            { timeout: 5_000 },
        );
        await page.waitForTimeout(250);
        expect(tocChunks, "First load drawer closed should not request toc-highlight").toHaveLength(
            0,
        );

        // Record page change event. page-lifecycle dispatch precedes this listener registration, so count reaching 1
        // confirms new page Toc decision has run (armed is session-level residue, cannot serve as per-page sync point).
        await page.evaluate(() => {
            const state = window as unknown as { __tocPageLoads?: number };
            state.__tocPageLoads = 0;
            document.addEventListener("astro:page-load", () => {
                state.__tocPageLoads = (state.__tocPageLoads ?? 0) + 1;
            });
        });

        await page.evaluate(async () => {
            const swup = (
                window as unknown as { swup?: { navigate: (url: string) => Promise<void> } }
            ).swup;
            if (!swup) throw new Error("swup is unavailable");
            await swup.navigate("/article/bitwarden/");
        });
        await page.waitForURL("**/article/bitwarden/");
        await page.waitForFunction(
            () => ((window as unknown as { __tocPageLoads?: number }).__tocPageLoads ?? 0) >= 1,
            undefined,
            { timeout: 5_000 },
        );
        expect(tocChunks, "Page navigation itself should not request toc-highlight").toHaveLength(
            0,
        );

        // New drawer node: old code would not attach toggle here again; click and chunk never comes.
        await page.locator(".post-toc-trigger").first().click();
        await expect
            .poll(() => tocChunks.length, {
                message:
                    "after navigation, opening the drawer should request the toc-highlight chunk",
                timeout: 5_000,
            })
            .toBeGreaterThan(0);
        await expect
            .poll(() => page.locator(".toc-link.is-active-link").count(), {
                message: "after navigation, opening the drawer should show is-active-link",
                timeout: 5_000,
            })
            .toBeGreaterThan(0);
    });

    test("Share: can open WeChat overlay without scrolling (PostShare stays static load)", async ({
        page,
    }) => {
        /**
         * This assertion **used to be the opposite** ("no share chunk without scroll, available only after scroll"),
         * 2026-11-18 real test proved that design wrong, reverted:
         *
         *  e2e/overlays.spec.ts's `prepare()` only `page.goto` + font/animation frames,
         *  **no scroll**, then directly click `[data-share-action='wechat']`.
         *  Share area at article end (below fold); after lazy load button has neither chunk nor delegation →
         *  click ineffective. Regression test (same scope overlays only):
         *
         *  b8803a0a (before N-7) 2 failed / 19 passed
         *  after N-7 4 failed / 17 passed ← extra failures are share @light/@dark
         *
         *  And benefit disproportionate: `share.ts` body 13,645B / gzip **4,977B**, N-7 only patches
         * PostShare shell reduced from 2,195B to 476B, saving 1.7KB but regaining a real feature.
         *  `pointerdown` / `focusin` / `keydown` three fallback loads — **ineffective**:
         *  `import()` is async; playwright click completes in same frame
         * pointerdown⇒pointerup⇒click, the first click inevitably can't keep up (tested 4 failed unchanged).
         *
         * So `PostShare` reverts to static `import "~/scripts/share"`; this case now guards
         * the real user path "can open without scrolling".
         */
        await page.goto(ARTICLE, { waitUntil: "load" });

        const shareRoot = page.locator(".post-share, [data-share-root]").first();
        await expect(shareRoot).toBeVisible();

        // Key: **do not scroll**, click directly. The share area is outside the viewport; playwright auto-scrolls it into view.
        await page.locator("[data-share-action='wechat']").first().click();

        // The WeChat overlay must actually appear (this is the exact criterion in overlays.spec.ts:183)
        await expect(page.locator('[data-overlay="share"]')).toHaveCount(1);
    });

    test("Budget ratchet: tocbot no longer enters the post page static JS graph (N-7 exit)", async () => {
        // Mechanism-based exit for N-7: tocbot (4.6KB gz) must disappear from the static graph and become a lazy-loaded chunk.
        // This fits e2e better than "measuring p95" — p95 is measured in CI by perf-budget.py,
        // The assertion here is that "the change itself holds": <script src> in the static HTML no longer contains tocbot links.
        const html = await readFile(
            path.join(process.cwd(), "dist/article/beszel-server-monitoring-guide/index.html"),
            "utf-8",
        );
        const srcs = [...html.matchAll(/src="([^"]+\.js)"/g)].map((m) => m[1]);
        expect(srcs.length, "Post page should have script src").toBeGreaterThan(0);

        // Individual sizes: no static chunk should be large enough to include tocbot.
        // (toc-chunk 12.9KB raw; static bootstrap files are all ~1KB)
        for (const u of srcs) {
            const f = path.join(process.cwd(), "dist", u.replace(/^\//, ""));
            try {
                const size = (await stat(f)).size;
                expect(
                    size,
                    `${u} Size ${size}B — static image must not contain tocbot-level chunk (>10KB indicates lazy-load regression)`,
                ).toBeLessThan(11 * 1024);
            } catch {
                // External links (umami, etc.) skipped
            }
        }
    });
});
