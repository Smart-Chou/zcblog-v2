import { test, expect, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * M7-3d-1 · Quote card Canvas renderer + internal demo page
 *
 * This cut does not involve article selection, so all criteria land on demo page `/design/components/quote-card/`:
 *  1. Generation state: canvas intrinsic 1080×1440, CSS ratio 3:4, metrics say no clipping or overflow;
 *  quote lines map back to source (`lines.join("")` === normalized quote) — machine criterion for "no char truncation";
 *  2. Quote area right edge must have no ink: targets bugs where "ctx.font polluted by previous block's 132px quote"
 *  measure correct, draw wrong (observed: measureText 840px, fillText overflows canvas);
 *  3. Download: `<a download>` href is blob:, filename contains `quote`, click actually yields PNG
 *  (bytes start with \x89PNG, not empty blob);
 * 4. 0 third-party requests, 0 console errors, 0 canvas pollution (getImageData does not throw SecurityError);
 *  5. 390/1440 no horizontal overflow; axe serious/critical = 0 (light/dark).
 *
 * Screenshots (docs/_reviews/quote-card/screens) are skipped by default; only `QUOTE_CARD_SHOTS=1` is persisted.
 */

const PAGE_PATH = "/design/components/quote-card/";
const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

const CARD_W = 1080;
const CARD_H = 1440;
/** Content right boundary (see quote-card.ts: 1080 − 88), 8px tolerance on right for decorative dots/antialiasing. */
const CONTENT_RIGHT = 992;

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

interface Metrics {
    width: number;
    height: number;
    theme: Theme;
    quote: {
        fontSize: number;
        lines: string[];
        lineWidths: number[];
        maxLineWidth: number;
        top: number;
        bottom: number;
    };
    title: { lines: string[]; maxLineWidth: number };
    truncated: boolean;
    overflow: boolean;
}

function normalize(text: string): string {
    return text.replace(/\s+/gu, "");
}

/** When generated, return metrics from the canvas; also bring back the status copy. */
async function generate(page: Page, options: { regenerate?: boolean } = {}): Promise<Metrics> {
    const root = page.locator("[data-quote-card-root]");
    const canvas = page.locator("[data-quote-card]");
    await expect(root).toHaveAttribute("data-quote-state", "ready", { timeout: 20000 });

    if (options.regenerate) {
        /* Theme switching requires a redraw: a light theme has already been drawn on page load; without redraw, the old one will be measured.
           `data-quote-render` is render sequence number; version considered done only when it changes. */
        const before = await canvas.getAttribute("data-quote-render");
        await page.locator("[data-quote-generate]").click();
        await expect
            .poll(() => canvas.getAttribute("data-quote-render"), { timeout: 20000 })
            .not.toBe(before);
        await expect(root).toHaveAttribute("data-quote-state", "ready", { timeout: 20000 });
    }

    const raw = await canvas.getAttribute("data-quote-metrics");
    expect(raw, "canvas must have data-quote-metrics").toBeTruthy();
    return JSON.parse(raw as string) as Metrics;
}

async function axe(page: Page) {
    await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(
        async ([tags]) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const result = await (window as any).axe.run(document, {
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
        [TAGS],
    );
}

/* ───────────── 1. 1440 Generation State: Dimensions / No Truncation / No Overflow ───────────── */

for (const theme of THEMES) {
    test(`${theme}: 1440 generation state → 1080×1440, 3:4, no truncation, quote within right boundary`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1440, height: 1000 });
        await page.goto(PAGE_PATH, { waitUntil: "load" });
        await setTheme(page, theme);
        await settle(page);
        // Theme switch must repaint this version (page already painted light once on entry)
        const metrics = await generate(page, { regenerate: true });

        /* Canvas intrinsic size + display ratio on page */
        const box = await page.evaluate(() => {
            const canvas = document.querySelector<HTMLCanvasElement>("[data-quote-card]")!;
            const rect = canvas.getBoundingClientRect();
            return {
                intrinsic: [canvas.width, canvas.height],
                css: [Math.round(rect.width), Math.round(rect.height)],
                pageOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
            };
        });
        expect(box.intrinsic, "canvas intrinsic size must be 1080×1440").toEqual([CARD_W, CARD_H]);
        expect(metrics.width).toBe(CARD_W);
        expect(metrics.height).toBe(CARD_H);
        expect(box.css[0] / box.css[1], "Display ratio must be 3:4").toBeCloseTo(0.75, 2);
        expect(box.pageOverflow, "No horizontal scroll at 1440").toBe(false);
        expect(metrics.theme).toBe(theme);

        /* No truncation: every line is part of source, concatenated = source; not scaled below floor */
        expect(metrics.truncated, "Fixture copy must not be truncated").toBe(false);
        expect(metrics.overflow, "No block exceeds safe area").toBe(false);
        expect(normalize(metrics.quote.lines.join(""))).toBe(
            normalize(
                (await page.locator("[data-quote-card-root]").getAttribute("data-quote")) ?? "",
            ),
        );
        expect(metrics.quote.fontSize).toBeGreaterThanOrEqual(36);
        expect(metrics.quote.lines.length).toBeGreaterThanOrEqual(2);

        /* No overflow: each line measured width ≤ content width */
        expect(metrics.quote.maxLineWidth).toBeLessThanOrEqual(CONTENT_RIGHT - 108);
        for (const width of metrics.quote.lineWidths) {
            expect(width).toBeLessThanOrEqual(CONTENT_RIGHT - 108);
        }
        expect(metrics.title.maxLineWidth).toBeLessThanOrEqual(CONTENT_RIGHT - 108);

        /* "Measure correct, draw wrong" regression gate: quote area right edge must have no ink */
        const ink = await page.evaluate(
            ([right, top, bottom]) => {
                const canvas = document.querySelector<HTMLCanvasElement>("[data-quote-card]")!;
                const ctx = canvas.getContext("2d")!;
                const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
                // Reference background taken from blank area right of quote (light is paper, dark is ink, both follow theme),
                // cannot hard-code paper color — otherwise dark theme would judge entire canvas as "ink".
                const refY = Math.min(height - 1, bottom + 260);
                const ref = (() => {
                    const i = (refY * width + (width - 20)) * 4;
                    return [data[i], data[i + 1], data[i + 2]];
                })();
                let hits = 0;
                let maxX = 0;
                for (let y = top; y <= bottom; y++) {
                    for (let x = right; x < width; x++) {
                        const i = (y * width + x) * 4;
                        const diff =
                            Math.abs(data[i] - ref[0]) +
                            Math.abs(data[i + 1] - ref[1]) +
                            Math.abs(data[i + 2] - ref[2]);
                        if (diff > 60) {
                            hits += 1;
                            if (x > maxX) maxX = x;
                        }
                    }
                }
                return { hits, maxX, ref, canvasWidth: width };
            },
            [CONTENT_RIGHT + 8, 340, 900],
        );
        expect(
            ink.hits,
            `Quote area at x>${CONTENT_RIGHT + 8} still has ink (furthest x=${ink.maxX})`,
        ).toBe(0);

        /* Title/quote/author all present */
        await expect(page.locator("dl.fixture dd").first()).not.toHaveText("");
        await expect(page.locator("[data-quote-status]")).toContainText("1080 × 1440");
        expect(metrics.title.lines.join("")).toContain("Treat the blog as a product");
    });
}

/* ───────────── 2. Download: blob + real PNG bytes ───────────── */

test("Download: href is blob, filename contains quote, click yields real PNG", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(PAGE_PATH, { waitUntil: "load" });
    await settle(page);
    await generate(page);

    const link = page.locator("[data-quote-download]");
    const href = await link.getAttribute("href");
    expect(href?.startsWith("blob:"), `Download link must point to blob (actual ${href})`).toBe(
        true,
    );
    const filename = await link.getAttribute("download");
    expect(filename, "download attribute must include filename").toContain("quote");
    expect(filename).toMatch(/\.png$/);
    await expect(link).not.toHaveAttribute("aria-disabled", "true");

    /* Real click once: Playwright must receive download event, and on-disk bytes start with PNG magic */
    const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
    expect(download.suggestedFilename()).toContain("quote");
    const file = await download.path();
    expect(file).toBeTruthy();
    const bytes = readFileSync(file as string);
    expect(bytes.subarray(0, 8).toString("hex"), "PNG magic").toBe("89504e470d0a1a0a");
    expect(bytes.length).toBeGreaterThan(20_000);

    /* Click "Regenerate" again: canvas still draws, blob refreshes, no error */
    await generate(page, { regenerate: true });
    expect(await link.getAttribute("href")).not.toBe(href);
});

/* ───────────── 3. 0 third-party requests / 0 console errors / no canvas taint ───────────── */

test("0 external requests, 0 console errors, canvas not tainted", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    const requests: string[] = [];
    const failures: string[] = [];
    const errors: string[] = [];
    page.on("request", (req) => requests.push(req.url()));
    page.on("requestfailed", (req) => failures.push(`${req.url()} · ${req.failure()?.errorText}`));
    page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));

    await page.goto(PAGE_PATH, { waitUntil: "load" });
    await settle(page);
    await generate(page);
    await generate(page, { regenerate: true });
    await settle(page);

    const foreign = requests.filter(
        (url) => !/^(http:\/\/127\.0\.0\.1|http:\/\/localhost|blob:|data:)/.test(url),
    );
    expect(foreign, "Demo page must have zero cross-origin requests").toEqual([]);
    expect(errors, "Console must have no errors (including canvas taint)").toEqual([]);
    expect(failures, "No failed requests allowed").toEqual([]);

    /* Taint would make getImageData throw SecurityError — being able to read pixels back means no taint */
    const readable = await page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>("[data-quote-card]")!;
        try {
            const { data } = canvas.getContext("2d")!.getImageData(0, 0, 4, 4);
            return { ok: true, first: data[0] };
        } catch (error) {
            return { ok: false, message: String(error) };
        }
    });
    expect(
        readable.ok,
        `Canvas tainted:${readable && "message" in readable ? readable.message : ""}`,
    ).toBe(true);
});

/* ───────────── 4. 390: no horizontal overflow ───────────── */

test("390: Card does not overflow, page does not scroll horizontally, still able to generate and download", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PAGE_PATH, { waitUntil: "load" });
    await settle(page);
    const metrics = await generate(page, { regenerate: true });

    const mobile = await page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>("[data-quote-card]")!;
        const rect = canvas.getBoundingClientRect();
        return {
            canvas: [Math.round(rect.left), Math.round(rect.width), Math.round(rect.height)],
            ratio: Number((rect.width / rect.height).toFixed(3)),
            pageOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
            scrollWidth: document.documentElement.scrollWidth,
        };
    });
    expect(
        mobile.pageOverflow,
        `390 page horizontal overflow (scrollWidth=${mobile.scrollWidth})`,
    ).toBe(false);
    expect(mobile.ratio).toBeCloseTo(0.75, 2);
    expect(mobile.canvas[0]).toBeGreaterThanOrEqual(0);
    expect(mobile.canvas[0] + mobile.canvas[1]).toBeLessThanOrEqual(390 + 1);
    expect(metrics.truncated).toBe(false);

    const link = page.locator("[data-quote-download]");
    expect(await link.getAttribute("href")).toMatch(/^blob:/);
});

/* ───────────── 5. axe: serious/critical 0 ───────────── */

for (const theme of THEMES) {
    test(`axe @${theme}: serious/critical = 0`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 1000 });
        await page.goto(PAGE_PATH, { waitUntil: "load" });
        await setTheme(page, theme);
        await settle(page);
        await generate(page, { regenerate: true });

        const result = await axe(page);
        console.log(`[axe] quote-card @${theme} ${JSON.stringify(result)}`);
        expect(result.serious, `axe serious/critical: ${JSON.stringify(result.detail)}`).toBe(0);
    });
}

/* ───────────── 6. Evidence screenshots (only runs when QUOTE_CARD_SHOTS=1) ───────────── */

const SHOT_DIR = path.resolve(process.cwd(), "docs/_reviews/quote-card/screens");

test.describe("Quote card evidence screenshots", () => {
    test.skip(process.env.QUOTE_CARD_SHOTS !== "1", "set QUOTE_CARD_SHOTS=1 to capture");

    for (const theme of THEMES) {
        for (const viewport of [
            { width: 1440, height: 1000, tag: "1440" },
            { width: 390, height: 844, tag: "390" },
        ]) {
            test(`${theme}: ${viewport.tag} generation state + card original image`, async ({
                page,
            }) => {
                if (!existsSync(SHOT_DIR)) mkdirSync(SHOT_DIR, { recursive: true });
                await page.setViewportSize({ width: viewport.width, height: viewport.height });
                await page.goto(PAGE_PATH, { waitUntil: "load" });
                await setTheme(page, theme);
                await settle(page);
                await generate(page, { regenerate: true });
                await page.waitForTimeout(200);
                await page.screenshot({
                    path: path.join(SHOT_DIR, `page-${theme}-${viewport.tag}.png`),
                    fullPage: viewport.tag === "390",
                });

                /* Card body saved at original 1080×1440 size, review without guessing from thumbnails */
                const dataUrl = await page.evaluate(() =>
                    document
                        .querySelector<HTMLCanvasElement>("[data-quote-card]")!
                        .toDataURL("image/png"),
                );
                const base64 = dataUrl.split(",")[1] ?? "";
                const { writeFileSync } = await import("node:fs");
                writeFileSync(
                    path.join(SHOT_DIR, `card-${theme}-1080x1440.png`),
                    Buffer.from(base64, "base64"),
                );
            });
        }
    }
});
