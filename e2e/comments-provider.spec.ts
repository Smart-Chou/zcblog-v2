import { test, expect, type Page } from "@playwright/test";

/* Comment provider contract (`none` / `waline` / `twikoo`): `enable` derives from `comments.provider`.
   `none` = zero comment requests and no `#comment-wrapper`; waline/twikoo lazy-load (twikoo: npm `import("twikoo")` bundled into `'self'`, no `twikoo.min.js`, cloud domain in `connect-src`); giscus needs `frame-src 'self'`; `PUBLIC_COMMENTS_PROVIDER` selects one provider per build, the other half `test.skip`. */

const ARTICLE = "/article/bitwarden/";

/** Any traffic to **comment runtime** (excludes view count, that's a separate feature). */
function isCommentTraffic(url: string): boolean {
    // View count (`waline-pageview` → `@waline/client/pageview` → `/api/article`)
    // is the header "read count", independent of comment toggle: provider=none still reports normally.
    // `pages-comments.spec.ts:39` also excludes it. Must dismiss it to avoid
    // misclassifying "reader count" as "comment zone secretly loaded".
    if (/pageview/i.test(url) || /waline[-_]pv\b/i.test(url)) return false;
    if (/\/api\/article\b/.test(url)) return false;
    // Component's own script chunk (build artifact name contains WalineComment / TwikooComment) does not count as third-party request
    if (/WalineComment/i.test(url)) return false;
    if (/TwikooComment/i.test(url)) return false;
    if (/\?url(?:&|$)/.test(url)) return false;
    if (/@waline[+/]client/i.test(url)) return true;
    // Twikoo runtime must not appear in collapsed state
    if (/twikoo\.min\./i.test(url)) return true;
    if (/waline(?:[-.][\w-]+)?\.(?:js|css)(?:\?|$)/i.test(url)) return true;
    // Comment zone's true interface is `/api/comment`
    return /waline\.marxchou\.com\/api\/comment/i.test(url);
}

/**
 * Reads the active provider in the current artifact (decided by build-time constant folding, runtime is read-only).
 *
 * Check order matters: first check **which specific** toggle exists, then check for wrapper.
 * Checking only wrapper misclassifies twikoo as waline (both share same `#comment-wrapper` id,
 * this is intentional — drawer styles and `comments.css` both hang on it).
 */
async function renderedProvider(page: Page): Promise<"none" | "waline" | "twikoo" | "unknown"> {
    const dom = await page.evaluate(() => ({
        wrapper: document.getElementById("comment-wrapper") !== null,
        walineToggle: document.getElementById("waline-toggle") !== null,
        twikooToggle: document.getElementById("twikoo-toggle") !== null,
    }));

    if (dom.walineToggle && !dom.twikooToggle) return "waline";
    if (dom.twikooToggle && !dom.walineToggle) return "twikoo";
    // Both toggles present simultaneously = routing logic broken (Comments.astro should render only one)
    if (dom.walineToggle && dom.twikooToggle) return "unknown";
    if (!dom.wrapper) return "none";
    // Wrapper exists but no toggles: half-open half-closed, also a broken state
    return "unknown";
}

async function openArticle(page: Page) {
    const response = await page.goto(ARTICLE, { waitUntil: "load" });
    expect(response?.status(), `GET ${ARTICLE}`).toBe(200);
}

test.describe("N-2a Comment provider contract", () => {
    test("provider=none: zero comment requests, zero comment DOM", async ({ page }) => {
        const requests: string[] = [];
        page.on("request", (req) => {
            if (isCommentTraffic(req.url())) requests.push(req.url());
        });

        await openArticle(page);

        const provider = await renderedProvider(page);
        // Skip instead of red when artifact is not none: the two halves of this spec are **mutually exclusive** (one artifact = one provider), forcing both green would demand one tree produce two HTMLs.
        // "Whether none artifact actually ran" is guaranteed by the ledger test cases below, not by memory.
        // Closed state zero DOM
        test.skip(
            provider !== "none",
            `current build provider=${provider}, skipping the none case`,
        );

        // zero requests
        expect(await page.evaluate(() => document.getElementById("comment-wrapper"))).toBeNull();
        expect(await page.evaluate(() => document.getElementById("waline"))).toBeNull();
        expect(await page.evaluate(() => document.getElementById("waline-toggle"))).toBeNull();

        // Zero requests
        expect(
            requests,
            `When provider=none there should be no comment requests:${requests.join(", ")}`,
        ).toEqual([]);
    });

    test("provider=waline: button exists but runtime not loaded by default (lazy load unchanged)", async ({
        page,
    }) => {
        const requests: string[] = [];
        page.on("request", (req) => {
            if (isCommentTraffic(req.url())) requests.push(req.url());
        });

        await openArticle(page);

        const provider = await renderedProvider(page);
        test.skip(
            provider !== "waline",
            `current build provider=${provider}, skipping the waline case`,
        );

        // Collapsed state: button present, #waline empty
        await expect(page.locator("#waline-toggle")).toBeVisible();
        expect(await page.evaluate(() => document.getElementById("waline")!.children.length)).toBe(
            0,
        );

        // No runtime request before click
        expect(
            requests,
            `Collapsed state should not load Waline runtime:${requests.join(", ")}`,
        ).toEqual([]);
    });

    test("provider=twikoo: button exists but 361 KB runtime not loaded by default (N-2b lazy load)", async ({
        page,
    }) => {
        const requests: string[] = [];
        page.on("request", (req) => {
            if (isCommentTraffic(req.url())) requests.push(req.url());
        });

        await openArticle(page);

        const provider = await renderedProvider(page);
        test.skip(
            provider !== "twikoo",
            `current build provider=${provider}, skipping the twikoo case`,
        );

        // Collapsed state: button present, #twikoo empty
        await expect(page.locator("#twikoo-toggle")).toBeVisible();
        expect(await page.evaluate(() => document.getElementById("twikoo")!.children.length)).toBe(
            0,
        );

        // No runtime request before click — especially important: twikoo.min.js is 361 KB/gzip 121 KB,
        // If statically imported, article JS jumps from 32.5 KB straight through the 40 KB gate.
        expect(
            requests,
            `Collapsed state should not load Twikoo runtime:${requests.join(", ")}`,
        ).toEqual([]);

        // Must not mis-render Waline either
        expect(await page.evaluate(() => document.getElementById("waline"))).toBeNull();
    });

    test("Contract self-consistency: each provider's enable derived from comments.provider (build-time consistent)", async ({
        page,
    }) => {
        /**
         * This does not rely on requests; only verifies "config layer cannot contradict itself".
         * Approach: DOM existence must correspond 1:1 with provider — because render condition is
         * `waline.enable` / `twikoo.enable`, both derived from `comments.provider === x`.
         * If someone hard-codes enable=true somewhere, "provider=none but button still there" appears;
         * If routing component written wrong, "two toggles exist simultaneously" — both caught by this.
         */
        await openArticle(page);
        const provider = await renderedProvider(page);
        expect(
            provider,
            "Cannot determine current provider (DOM half-open/half-closed or double-open)",
        ).not.toBe("unknown");

        const counts = await page.evaluate(() => ({
            waline: document.querySelectorAll("#waline-toggle").length,
            twikoo: document.querySelectorAll("#twikoo-toggle").length,
        }));

        if (provider === "waline") {
            expect(
                counts.waline,
                "When provider=waline there should be exactly one Waline collapse button",
            ).toBe(1);
            expect(counts.twikoo, "When provider=waline there should be no Twikoo button").toBe(0);
        } else if (provider === "twikoo") {
            expect(
                counts.twikoo,
                "provider=twikoo must have exactly one Twikoo collapse button",
            ).toBe(1);
            expect(counts.waline, "provider=twikoo must not have Waline button").toBe(0);
        } else {
            expect(
                counts.waline + counts.twikoo,
                "provider=none must not have collapse button",
            ).toBe(0);
        }
    });
});
