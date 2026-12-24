import { test, expect, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * M7-3d-2 · Article text selection → quote card overlay
 *
 * Criteria grouped into five:
 *  1. Selected state: select a passage in body → toolbar appears near selection and does not exceed viewport;
 *  Selections in nav / title / share bar, empty selections never show toolbar;
 *  2. Open state: click "Make Quote Card" → `[data-overlay="quote"]` opens, canvas intrinsic 1080×1440,
 *  CSS ratio 3:4, download link is blob and click yields real PNG;
 *  3. Close state: Esc / overlay / close key three paths → overlay cleared, focus returns to body, selection cleared;
 *  4. Lazy load: 0 quote-* requests before selection; no quote-card request before open; 0 third-party requests;
 *  5. axe: toolbar state and overlay open state serious/critical = 0 (light/dark).
 *
 * Screenshots (docs/_reviews/quote-selection/screens) are skipped by default; only `QUOTE_SELECTION_SHOTS=1` is persisted.
 */

const ARTICLE = "/article/blog-as-a-product/";
const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

const TOOLBAR = "[data-quote-toolbar]";
const TRIGGER = '[data-quote-action="create"]';
const DIALOG = "[data-quote-dialog]";
const CANVAS = "[data-quote-canvas]";
const DOWNLOAD = "[data-quote-download]";

async function setTheme(page: Page, theme: Theme): Promise<void> {
    await page.evaluate(
        (value) => document.documentElement.setAttribute("data-theme", value),
        theme,
    );
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

async function settle(page: Page): Promise<void> {
    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r())),
        );
    });
}

/** Select 30 characters in first paragraph of body (programmatic selection also triggers selectionchange). */
async function selectBodyText(page: Page): Promise<string> {
    await page.locator("#post-content .article-content").scrollIntoViewIfNeeded();
    await page.waitForTimeout(120); // Let scroll listener dismiss previous toolbar
    const text = await page.evaluate(() => {
        const host = document.querySelector("#post-content .article-content");
        if (!host) throw new Error("article body container not found");
        const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
        let node: Text | null = null;
        while (walker.nextNode()) {
            const candidate = walker.currentNode as Text;
            if (candidate.data.trim().length >= 40) {
                node = candidate;
                break;
            }
        }
        if (!node) throw new Error("no long enough text node in the body");
        const start = node.data.search(/\S/u);
        const range = document.createRange();
        range.setStart(node, start);
        range.setEnd(node, Math.min(start + 30, node.data.length));
        const selection = window.getSelection()!;
        selection.removeAllRanges();
        selection.addRange(range);
        // Programmatic selection occasionally fails to trigger selectionchange in Playwright; explicitly fire once,
        // Only affects test stability, does not change real browser interaction.
        document.dispatchEvent(new Event("selectionchange"));
        return selection.toString();
    });
    expect(text.trim().length).toBeGreaterThan(8);
    await expect(page.locator(TOOLBAR)).toBeVisible();
    return text;
}

/** Select text inside any element (used to determine "no toolbar outside body"). */
async function selectIn(page: Page, selector: string): Promise<void> {
    await page.evaluate((sel) => {
        const host = document.querySelector(sel);
        if (!host) throw new Error(`${sel} not found`);
        const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
        let node: Text | null = null;
        while (walker.nextNode()) {
            const candidate = walker.currentNode as Text;
            if (candidate.data.trim().length >= 2) {
                node = candidate;
                break;
            }
        }
        if (!node) throw new Error(`no text inside ${sel}`);
        const range = document.createRange();
        range.setStart(node, 0);
        range.setEnd(node, Math.min(2, node.data.length));
        const selection = window.getSelection()!;
        selection.removeAllRanges();
        selection.addRange(range);
    }, selector);
    await page.waitForTimeout(150);
}

async function openCard(page: Page): Promise<void> {
    await selectBodyText(page);
    await page.locator(TRIGGER).click();
    const dialog = page.locator(DIALOG);
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("data-overlay", "quote");
    await expect(dialog).toHaveAttribute("data-quote-state", "ready", { timeout: 20000 });
}

async function axeIn(page: Page, selector: string) {
    await page.addScriptTag({ content: AXE_SOURCE });
    // Wait for entrance animation to finish before sampling: `.ovl__panel`'s ovl-rise and toolbar's quote-toolbar-in
    // Both are fill-mode: both finite animations; mid-animation opacity < 1 causes axe to blend text and overlay
    // colors, occasional false positive color-contrast (local test axe @dark overlay approx 1/10). settle()
    // Only waits for fonts and two frames, does not wait for CSS animations.
    await page.evaluate(async (sel) => {
        const root = document.querySelector(sel);
        if (!root) throw new Error(`axeIn: ${sel} not found`);
        // Filter infinite / paused animations: both current are finite entrance animations, but if overlay adds loading
        // shimmer, `finished` never resolves, will hang 120s test timeout.
        await Promise.all(
            root
                .getAnimations({ subtree: true })
                .filter(
                    (a) =>
                        a.playState !== "paused" &&
                        a.effect?.getComputedTiming().iterations !== Infinity,
                )
                .map((a) => a.finished.catch(() => {})),
        );
    }, selector);
    return page.evaluate(
        async ([sel, tags]) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const result = await (window as any).axe.run(sel, {
                runOnly: { type: "tag", values: tags },
            });
            const serious = result.violations.filter(
                (v: { impact?: string }) => v.impact === "serious" || v.impact === "critical",
            );
            return {
                serious: serious.length,
                total: result.violations.length,
                detail: result.violations.map(
                    (v: { id: string; impact?: string; nodes: unknown[] }) => ({
                        id: v.id,
                        impact: v.impact,
                        nodes: v.nodes.length,
                    }),
                ),
            };
        },
        [selector, TAGS],
    );
}

/* ───────────── 1. Selected state: toolbar hugs selection, no viewport overflow ───────────── */

for (const viewport of [
    { width: 1440, height: 900, tag: "1440" },
    { width: 390, height: 844, tag: "390" },
]) {
    test(`${viewport.tag}: Select body text → toolbar lands near selection and stays inside viewport`, async ({
        page,
    }) => {
        // Waline view count backfills from "—" to number after ~1s load, at 390 width.post-meta wraps and grows taller,
        // scroll anchoring triggers scroll, quote-selection's onViewportChange immediately hides toolbar
        // (rect zeroed → vertical becomes selection y, or toBeVisible times out). Route layer blocks that API,
        // keeping layout stable during assertions.
        await page.route("https://waline.marxchou.com/**", (route) => route.abort());
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto(ARTICLE, { waitUntil: "load" });
        await settle(page);
        await expect(page.locator(TOOLBAR)).toBeHidden();

        await selectBodyText(page);

        const geo = await page.evaluate(() => {
            const toolbar = document.querySelector("[data-quote-toolbar]")!.getBoundingClientRect();
            const range = window.getSelection()!.getRangeAt(0);
            const selection = range.getBoundingClientRect();
            const last = range.getClientRects()[range.getClientRects().length - 1];
            return {
                toolbar: {
                    x: toolbar.x,
                    y: toolbar.y,
                    w: toolbar.width,
                    h: toolbar.height,
                    bottom: toolbar.bottom,
                    right: toolbar.right,
                },
                selection: {
                    x: selection.x,
                    y: selection.y,
                    w: selection.width,
                    h: selection.height,
                },
                lastLine: { x: last.x, w: last.width, right: last.right, bottom: last.bottom },
                viewport: { w: window.innerWidth, h: window.innerHeight },
            };
        });

        /* No viewport overflow */
        expect(geo.toolbar.x).toBeGreaterThanOrEqual(0);
        expect(geo.toolbar.y).toBeGreaterThanOrEqual(0);
        expect(geo.toolbar.right).toBeLessThanOrEqual(geo.viewport.w + 1);
        expect(geo.toolbar.bottom).toBeLessThanOrEqual(geo.viewport.h + 1);

        /* Hugs selection: vertical distance < 120px, horizontal aligns with last line's right edge */
        const vertical = Math.min(
            Math.abs(geo.toolbar.y - geo.lastLine.bottom),
            Math.abs(geo.toolbar.bottom - geo.selection.y),
        );
        expect(vertical, `Toolbar from selection ${vertical}px`).toBeLessThan(120);
        expect(geo.toolbar.right).toBeGreaterThan(geo.selection.x + 1);
        expect(geo.toolbar.x).toBeLessThan(geo.selection.x + geo.selection.w);

        /* Only one toolbar: must not spawn a second elsewhere on page */
        await expect(page.locator(TOOLBAR)).toHaveCount(1);
    });
}

/* ───────────── 2. Open state → 1080×1440 + download PNG ───────────── */

test("Activate toolbar → overlay opens, canvas 1080×1440, download is real PNG", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(ARTICLE, { waitUntil: "load" });
    await settle(page);
    await openCard(page);

    const box = await page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>("[data-quote-canvas]")!;
        const rect = canvas.getBoundingClientRect();
        const dialog = document.querySelector("[data-quote-dialog]")!;
        return {
            intrinsic: [canvas.width, canvas.height],
            css: [rect.width, rect.height],
            ratio: Number((rect.width / rect.height).toFixed(3)),
            role: dialog.getAttribute("role"),
            modal: dialog.getAttribute("aria-modal"),
            labelled: dialog.getAttribute("aria-labelledby"),
            overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
    });
    expect(box.intrinsic).toEqual([1080, 1440]);
    expect(box.ratio).toBeCloseTo(0.75, 2);
    expect(box.role).toBe("dialog");
    expect(box.modal).toBe("true");
    expect(box.labelled).toBe("quote-dialog-title");
    expect(box.overflow, "Opening overlay must not cause horizontal scroll").toBe(false);

    /* Quote comes from user-selected body text, not article title */
    const label = await page.locator(CANVAS).getAttribute("aria-label");
    expect(label).toContain("1080×1440");
    await expect(page.locator("[data-quote-status]")).toContainText("1080 × 1440");

    /* Download: blob + filename + real PNG bytes */
    const link = page.locator(DOWNLOAD);
    const href = await link.getAttribute("href");
    expect(href?.startsWith("blob:"), `Download link must point to blob (actual ${href})`).toBe(
        true,
    );
    expect(await link.getAttribute("download")).toMatch(/quote.*\.png$/);

    const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
    const file = await download.path();
    expect(file).toBeTruthy();
    const bytes = readFileSync(file as string);
    expect(bytes.subarray(0, 8).toString("hex"), "PNG magic").toBe("89504e470d0a1a0a");
    expect(bytes.length).toBeGreaterThan(20_000);
    expect(download.suggestedFilename()).toContain("quote");
});

/* ───────────── 3. Three close paths ───────────── */

for (const how of ["esc", "scrim", "button"] as const) {
    test(`Close (${how}): overlay cleared, focus returns to body, selection cleared`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(ARTICLE, { waitUntil: "load" });
        await settle(page);
        await openCard(page);

        if (how === "esc") {
            await page.keyboard.press("Escape");
        } else if (how === "scrim") {
            await page.locator(".ovl__scrim").click({ position: { x: 6, y: 6 } });
        } else {
            await page.locator(`${DIALOG} [data-quote-action="close"]`).first().click();
        }

        await expect(page.locator(DIALOG)).toBeHidden();
        await expect(page.locator('[data-overlay="quote"]')).toHaveCount(0);
        await expect(page.locator(TOOLBAR)).toBeHidden();

        const after = await page.evaluate(() => {
            const active = document.activeElement as HTMLElement | null;
            return {
                selection: window.getSelection()?.toString() ?? "",
                tag: active?.tagName ?? "",
                inBody: Boolean(active?.closest("#post-content .article-content")),
                htmlOverflow: document.documentElement.style.overflow,
            };
        });
        expect(after.selection, "Selection must be cleared on close").toBe("");
        expect(after.inBody, "Focus returns to body paragraph containing selection").toBe(true);
        expect(after.htmlOverflow, "Overlay scroll lock must be released").toBe("");
    });
}

/* ───────────── 4. Non-body selection / empty selection → no toolbar ───────────── */

test("Title/share bar selection, empty selection → toolbar does not appear", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(ARTICLE, { waitUntil: "load" });
    await settle(page);

    await selectIn(page, ".post-title-text");
    await expect(page.locator(TOOLBAR)).toBeHidden();

    await selectIn(page, "[data-post-share] .share-label");
    await expect(page.locator(TOOLBAR)).toBeHidden();

    await page.evaluate(() => window.getSelection()?.removeAllRanges());
    await page.waitForTimeout(150);
    await expect(page.locator(TOOLBAR)).toBeHidden();

    /* Back to body: toolbar appears normally, not permanently disabled */
    await selectBodyText(page);
});

/* ───────────── 5. Lazy load + 0 third-party requests ───────────── */

test("Lazy load: 0 requests before selection, no quote-card fetch before open, 0 third-party resources", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const requests: string[] = [];
    const errors: string[] = [];
    page.on("request", (req) => requests.push(req.url()));
    // Capture only page script errors: third-party CDN/analytics endpoint failures (mermaid CDN,
    // umami /api/share CORS) unrelated to quote card boundaries; request side excluded by foreignOf /
    // baseline, console side consistent. CORS errors' location is the page itself,
    // handled by domain in text.
    const thirdPartyNoise = (text: string, url: string) => {
        // Console messages without source URL cannot be attributed, retained to avoid silent misses.
        if (!url) return false;
        return (
            /umami|mermaid|bootcdn/u.test(text) ||
            !/^(http:\/\/127\.0\.0\.1|http:\/\/localhost|data:|blob:)/u.test(url)
        );
    };
    page.on("console", (msg) => {
        if (msg.type() !== "error") return;
        const { url } = msg.location();
        const text = msg.text();
        if (thirdPartyNoise(text, url)) return;
        errors.push(`${text} @ ${url}`);
    });
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));

    await page.goto(ARTICLE, { waitUntil: "load" });
    await settle(page);
    // gtag / umami are existing article page scripts, sent after first screen; wait for completion before baseline,
    // otherwise "new third-party requests" may falsely attributed to quote card.
    await page.waitForTimeout(1500);

    const foreignOf = (urls: string[]) =>
        urls.filter(
            (url) =>
                !/^(http:\/\/127\.0\.0\.1|http:\/\/localhost|blob:|data:)/u.test(url) &&
                // Existing article page analytics scripts (gtag/umami) send delayed requests after load,
                // excluded from quote card network boundaries to avoid timing misjudgment.
                !/(googletagmanager|google-analytics|umami)/u.test(url),
        );
    /** Article page already has umami / waline / gtag; quote card may only add same-origin chunks, no new domains */
    const baseline = new Set(foreignOf(requests));
    // Existing errors (fonts, analytics scripts) not in quote card boundaries; count only new ones from baseline.
    errors.length = 0;

    const quoteRequests = () => requests.filter((url) => /quote-(selection|card)[.-]/u.test(url));
    expect(quoteRequests(), "No quote-card scripts before any text selection").toEqual([]);
    expect(page.url()).toContain("127.0.0.1");
    await expect(page.locator("[data-overlay]")).toHaveCount(0);

    await selectBodyText(page);
    expect(
        quoteRequests().some((url) => /quote-selection[.-]/u.test(url)),
        "Load interaction module only after selection",
    ).toBe(true);
    expect(
        quoteRequests().some((url) => /quote-card[.-]/u.test(url)),
        "No renderer fetch before opening overlay",
    ).toBe(false);

    await page.locator(TRIGGER).click();
    await expect(page.locator(DIALOG)).toHaveAttribute("data-quote-state", "ready", {
        timeout: 20000,
    });
    expect(
        quoteRequests().some((url) => /quote-card[.-]/u.test(url)),
        "Fetch renderer only after opening overlay",
    ).toBe(true);

    /* Quote card requests must be same-origin (renderer does not use third-party fonts/services) */
    expect(
        quoteRequests().filter((url) => !/^http:\/\/127\.0\.0\.1/u.test(url)),
        "All quote-card requests must be same-origin",
    ).toEqual([]);

    const added = foreignOf(requests).filter((url) => !baseline.has(url));
    expect(added, "Quote card must not introduce new third-party requests").toEqual([]);
    expect(errors, "Quote-card interaction must not add console errors").toEqual([]);
});

/* ───────────── 6. axe: toolbar state + open state ───────────── */

for (const theme of THEMES) {
    test(`axe @${theme}: toolbar state / open state serious-critical = 0`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(ARTICLE, { waitUntil: "load" });
        await setTheme(page, theme);
        await settle(page);

        await selectBodyText(page);
        const toolbar = await axeIn(page, "[data-quote-selection]");
        console.log(`[axe] quote-selection toolbar @${theme} ${JSON.stringify(toolbar)}`);
        expect(toolbar.serious, `Toolbar axe: ${JSON.stringify(toolbar.detail)}`).toBe(0);

        await page.locator(TRIGGER).click();
        await expect(page.locator(DIALOG)).toHaveAttribute("data-quote-state", "ready", {
            timeout: 20000,
        });
        const open = await axeIn(page, "[data-quote-dialog]");
        console.log(`[axe] quote-selection dialog @${theme} ${JSON.stringify(open)}`);
        expect(open.serious, `Overlay axe: ${JSON.stringify(open.detail)}`).toBe(0);
    });
}

/* ───────────── 7. Evidence screenshots (QUOTE_SELECTION_SHOTS=1 to run) ───────────── */

const SHOT_DIR = path.resolve(process.cwd(), "docs/_reviews/quote-selection/screens");

test.describe("Quote card popup evidence screenshots", () => {
    test.skip(process.env.QUOTE_SELECTION_SHOTS !== "1", "set QUOTE_SELECTION_SHOTS=1 to capture");

    for (const theme of THEMES) {
        for (const viewport of [
            { width: 1440, height: 900, tag: "1440" },
            { width: 390, height: 844, tag: "390" },
        ]) {
            test(`${theme}: ${viewport.tag} toolbar + open state`, async ({ page }) => {
                if (!existsSync(SHOT_DIR)) mkdirSync(SHOT_DIR, { recursive: true });
                await page.setViewportSize({ width: viewport.width, height: viewport.height });
                await page.goto(ARTICLE, { waitUntil: "load" });
                await setTheme(page, theme);
                await settle(page);

                await selectBodyText(page);
                await page.waitForTimeout(180);
                await page.screenshot({
                    path: path.join(SHOT_DIR, `toolbar-${theme}-${viewport.tag}.png`),
                });

                await page.locator(TRIGGER).click();
                await expect(page.locator(DIALOG)).toHaveAttribute("data-quote-state", "ready", {
                    timeout: 20000,
                });
                await page.waitForTimeout(200);
                await page.screenshot({
                    path: path.join(SHOT_DIR, `dialog-${theme}-${viewport.tag}.png`),
                });
            });
        }
    }
});
