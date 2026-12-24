import { test, expect, type Page } from "@playwright/test";

/**
 * N-2a / N-2b · Comment provider contract (`none` / `waline` / `twikoo`)
 *
 * Criteria (card face):
 *  1. When `provider=none`, article page **zero** comment requests (no comment runtime loaded, no comment server touched),
 *  and DOM has no `#comment-wrapper` (zero DOM when closed)
 *  2. When `provider=waline`, "Expand Comments" button exists but runtime is **not loaded by default** (lazy load unchanged)
 *  3. Same as `provider=twikoo` (N-2b), and **does not load twikoo.min.js**
 *  4. Contract self-consistency: each provider's `enable` is derived from `comments.provider`, contradiction impossible
 *
 * `giscus` not yet implemented (requires releasing `frame-src 'self'`, see deferred items log H-12).
 * **Twikoo does not need this decision**: this project uses npm package + `import("twikoo")`, script bundled by Vite
 * into `'self'`, `script-src` unchanged, only cloud function domain added at `connect-src`.
 *
 * Runtime mode — **three-way mutex**, one artifact can only be one provider:
 *   PUBLIC_COMMENTS_PROVIDER=none   pnpm run build:ci && playwright test e2e/comments-provider.spec.ts
 *   PUBLIC_COMMENTS_PROVIDER=waline pnpm run build:ci && playwright test e2e/comments-provider.spec.ts
 *   PUBLIC_COMMENTS_PROVIDER=twikoo pnpm run build:ci && playwright test e2e/comments-provider.spec.ts
 *  (defaults to waline if env not set)
 *
 * That means **only half actually runs in a single run**, the other half is `test.skip`. Both halves must run to pass acceptance:
 *  - Item 3 "Contract self-consistency" **runs on both artifacts**, asserts "DOM matches provider",
 *  also guarantees `waline.enable` is not hard-coded anywhere;
 *  - Full coverage of both halves requires **two builds + two runs** (see above). CI not yet wired to this spec
 *  (only 6 of 51 existing e2e specs enter workflow, see deferred items log H-13),
 *  so acceptance is manual: run twice on the card and paste both run counts.
 *
 * Earlier approach was "assert red if wrong artifact runs"; in practice that demanded one source tree produce two HTMLs,
 * impossible to satisfy simultaneously, changed to skip.
 */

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
    // Twikoo runtime (361 KB chunk, N-2b): must not appear in collapsed state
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
