import { test, expect, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * M7-3c · Share overlay adds poster preview + download / short-link fallback
 *
 * Verifying "integration did not break lazy loading and accessibility":
 *  1. Closed state: `/poster/*.png` 0 requests, `<img>` no src, overlay base still not downloaded;
 *  2. 1440 open: left 3:4 poster (naturalWidth/Height = 1200/1600) + right QR/platform;
 *  Download link points to current slug and has download;
 *  3. 390 open: single-column sheet, poster no horizontal overflow, focus returns to trigger button after close;
 *  4. "Copy short link" no backend: copy canonical URL, status line states fallback explicitly (no fake short link);
 *  5. axe open state serious/critical = 0 (dual theme).
 *
 * Screenshots (docs/_reviews/share-poster/screens) are skipped by default; only `SHARE_POSTER_SHOTS=1` is persisted.
 * Caliber consistent with e2e/share.spec.ts; two files do not import each other (avoid pulling each other into test collection).
 */

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const ARTICLE = "/article/blog-as-a-product/";
const SLUG = "blog-as-a-product";
const POSTER = `/poster/${SLUG}.png`;
const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

const POSTER_REQ = /\/poster\/[\w.-]+\.png/;
const OVERLAY_ASSET = /\/_astro\/(?:overlay|overlay-sheets)[\w-]*\.[\w-]+\.js/;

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

/** Poster is a real 1200×1600 image — wait for decode complete before measuring dimensions, don't measure 0×0 */
async function openShare(page: Page): Promise<void> {
    await page.locator("[data-share-action='wechat']").click();
    await expect(page.locator('[data-overlay="share"]')).toHaveCount(1);
    await expect
        .poll(
            () =>
                page.evaluate(() => {
                    const img = document.querySelector<HTMLImageElement>("[data-share-poster]");
                    return img ? img.naturalWidth : 0;
                }),
            { timeout: 20000, message: "poster preview did not load real pixels" },
        )
        .toBe(1200);
}

async function axeShare(page: Page) {
    await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(
        async ([selector, tags]) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const result = await (window as any).axe.run(selector, {
                runOnly: { type: "tag", values: tags },
            });
            const serious = result.violations.filter(
                (v: { impact?: string }) => v.impact === "serious" || v.impact === "critical",
            );
            return {
                serious: serious.length,
                violations: result.violations.map((v: { id: string }) => v.id),
                seriousDetail: serious.map((v: { id: string; nodes: unknown[] }) => ({
                    id: v.id,
                    nodes: v.nodes.length,
                })),
            };
        },
        ['[data-overlay="share"]', TAGS],
    );
}

/* ───────────── 1. Closed state: 0 requests ───────────── */

test("1440 closed state: no request for /poster/*.png, <img> no src, overlay base not downloaded", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const requests: { url: string; type: string }[] = [];
    page.on("request", (req) => requests.push({ url: req.url(), type: req.resourceType() }));

    await page.goto(ARTICLE, { waitUntil: "load" });
    await settle(page);
    await page.waitForTimeout(500); // Lazy load / prefetch window

    const img = page.locator("[data-share-poster]");
    await expect(img).toHaveCount(1);
    // Preview image in HTML only has slug, no src — this is the root cause of "closed state 0 requests"
    expect(await img.getAttribute("data-share-poster")).toBe(SLUG);
    expect(await img.getAttribute("src"), "Closed state <img> must not have src").toBeNull();

    // Download link is static href (attribute does not trigger request)
    const dl = page.locator("[data-share-download]");
    await expect(dl).toHaveCount(1);
    expect(await dl.getAttribute("href")).toBe(POSTER);
    await expect(dl).toHaveAttribute("download", /\.png$/);

    expect(
        requests.filter((r) => POSTER_REQ.test(r.url)),
        "Closed state must not request poster PNG",
    ).toEqual([]);
    expect(
        requests.filter((r) => OVERLAY_ASSET.test(r.url)),
        "Closed state must not download overlay base",
    ).toEqual([]);

    // Overlay still closes per old caliber (aria-hidden + transparent + does not consume events)
    const pop = page.locator(".share-pop").first();
    await expect(pop).toHaveAttribute("aria-hidden", "true");
    const cold = await pop.evaluate((el) => {
        const s = getComputedStyle(el as HTMLElement);
        return { opacity: Number(s.opacity), pe: s.pointerEvents };
    });
    expect(cold.opacity).toBe(0);
    expect(cold.pe).toBe("none");
});

/* ───────────── 2. 1440 open: poster + QR/platform + download ───────────── */

for (const theme of THEMES) {
    test(`${theme}: 1440 open → left 3:4 poster 1200×1600, right QR/platform, download points to current slug, axe=0`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        const posterReqs: string[] = [];
        page.on("request", (req) => {
            if (POSTER_REQ.test(req.url())) posterReqs.push(req.url());
        });

        await page.goto(ARTICLE, { waitUntil: "load" });
        await setTheme(page, theme);
        await settle(page);
        expect(posterReqs, "0 poster requests before opening").toEqual([]);

        await openShare(page);
        expect(
            posterReqs.length,
            "Opened and fetched poster once on demand",
        ).toBeGreaterThanOrEqual(1);

        const layout = await page.evaluate(() => {
            const img = document.querySelector<HTMLImageElement>("[data-share-poster]")!;
            const frame = img.closest(".share-poster-frame")!.getBoundingClientRect();
            const card = document.querySelector(".share-card")!.getBoundingClientRect();
            const panel = document.querySelector(".share-panel")!.getBoundingClientRect();
            return {
                nat: [img.naturalWidth, img.naturalHeight],
                ratio: Number((frame.width / frame.height).toFixed(3)),
                frame: [Math.round(frame.width), Math.round(frame.height)],
                card: [Math.round(card.width), Math.round(card.height)],
                // Left poster / right panel: panel must be entirely to the right of preview
                panelLeft: Math.round(panel.left),
                frameRight: Math.round(frame.right),
            };
        });
        expect(layout.nat).toEqual([1200, 1600]);
        expect(layout.ratio, "Preview box must be 3:4").toBeCloseTo(0.75, 2);
        expect(
            layout.panelLeft,
            "Sidebar must sit to the right of poster (two-column)",
        ).toBeGreaterThan(layout.frameRight);
        // Card must not push out of viewport
        expect(layout.card[1]).toBeLessThanOrEqual(900);

        // Right column: WeChat QR (locally generated) + platform direct links
        await expect(page.locator('[data-overlay="share"] [data-share-qr] svg')).toHaveCount(1);
        await expect(
            page.locator('[data-overlay="share"] .share-platforms .share-platform'),
        ).toHaveCount(7);

        const dl = page.locator('[data-overlay="share"] [data-share-download]');
        expect(await dl.getAttribute("href")).toBe(POSTER);
        const download = await dl.getAttribute("download");
        expect(download, "Download must include download attribute").toBeTruthy();
        expect(download).toMatch(/\.png$/);

        await page.evaluate(() =>
            document
                .querySelectorAll("[data-overlay]")
                .forEach((node) =>
                    node.getAnimations({ subtree: true }).forEach((a) => a.finish()),
                ),
        );
        await page.waitForTimeout(150);

        const axe = await axeShare(page);
        console.log(`[axe] share-poster @${theme} serious=${axe.serious} ${JSON.stringify(axe)}`);
        expect(axe.serious, `axe serious: ${JSON.stringify(axe.seriousDetail)}`).toBe(0);
    });
}

/* ───────────── 3. 390: single-column sheet, no overflow, focus return on close ───────────── */

test("390: single-column sheet, poster no overflow, focus returns after close", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(ARTICLE, { waitUntil: "load" });
    await settle(page);

    const trigger = page.locator("[data-share-action='wechat']");
    await trigger.click();
    await expect(page.locator('[data-overlay="share"]')).toHaveCount(1);
    await expect
        .poll(
            () =>
                page.evaluate(() => {
                    const img = document.querySelector<HTMLImageElement>("[data-share-poster]");
                    return img ? img.naturalWidth : 0;
                }),
            { timeout: 20000 },
        )
        .toBe(1200);

    const mobile = await page.evaluate(() => {
        const card = document.querySelector(".share-card")!;
        const img = document.querySelector<HTMLImageElement>("[data-share-poster]")!;
        const r = card.getBoundingClientRect();
        const ir = img.getBoundingClientRect();
        const frame = img.closest(".share-poster-frame")!.getBoundingClientRect();
        const s = getComputedStyle(document.querySelector(".share-modal")!);
        return {
            display: s.display,
            flexDirection: s.flexDirection,
            card: [Math.round(r.left), Math.round(r.width), Math.round(r.bottom)],
            frameRatio: Number((frame.width / frame.height).toFixed(3)),
            imgOverflowX: ir.right > r.right + 1 || ir.left < r.left - 1,
            pageOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
    });
    expect(mobile.display, "390 must be single-column flex").toBe("flex");
    expect(mobile.flexDirection, "390 must be single-column flex").toBe("column");
    expect(mobile.frameRatio, "Poster remains 3:4").toBeCloseTo(0.75, 2);
    expect(mobile.imgOverflowX, "Poster must not overflow card horizontally").toBe(false);
    expect(mobile.pageOverflow, "390 page must not scroll horizontally").toBe(false);
    // sheet bottom-aligned, full width (minus scrollbar-gutter 15px)
    expect(mobile.card[1]).toBeGreaterThanOrEqual(390 - 20);
    expect(mobile.card[2]).toBeGreaterThanOrEqual(843);

    await page.locator('[data-overlay="share"] [data-share-close]').click();
    await expect(page.locator('[data-overlay="share"]')).toHaveCount(0);
    expect(
        await page.evaluate(() => document.activeElement?.matches("[data-share-action='wechat']")),
        "Focus returns to trigger button on close",
    ).toBe(true);
});

/* ───────────── 4. Copy short link: fallback not silent ───────────── */

test("Copy short link: when no short link service, copy canonical URL + show fallback copy", async ({
    page,
    context,
}) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(ARTICLE, { waitUntil: "load" });
    await settle(page);
    await openShare(page);

    const note = page.locator('[data-overlay="share"] [data-share-note]');
    await expect(note).toHaveText("");

    const btn = page.locator('[data-overlay="share"] [data-share-action="shortlink"]');
    await btn.click();

    // Copied is canonical URL (not a fabricated short link)
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toMatch(/^https?:\/\//);
    expect(clip).toContain(ARTICLE);
    expect(clip, "Must not forge short-link domains").not.toMatch(/\/s\/|t\.cn|bit\.ly|dwz\.cn/i);

    // Fallback copy must appear and explicitly mention short link unavailability
    await expect(note).toHaveAttribute("data-tone", "degraded");
    await expect(note).toBeVisible();
    const text = (await note.textContent())?.trim() ?? "";
    expect(text.length).toBeGreaterThan(8);
    expect(text).toMatch(/短链|short link/i);
    await expect(btn).toHaveClass(/copied/, { timeout: 2000 });
});

/* ───────────── 5. Evidence Screenshots (run only if SHARE_POSTER_SHOTS=1) ───────────── */

const SHOT_DIR = path.resolve(process.cwd(), "docs/_reviews/share-poster/screens");

test.describe("Poster overlay evidence screenshots", () => {
    test.skip(process.env.SHARE_POSTER_SHOTS !== "1", "set SHARE_POSTER_SHOTS=1 to capture");

    for (const theme of THEMES) {
        test(`${theme}: 1440 open state`, async ({ page }) => {
            if (!existsSync(SHOT_DIR)) mkdirSync(SHOT_DIR, { recursive: true });
            await page.setViewportSize({ width: 1440, height: 900 });
            await page.goto(ARTICLE, { waitUntil: "load" });
            await setTheme(page, theme);
            await settle(page);
            await openShare(page);
            await page.waitForTimeout(300);
            await page.screenshot({ path: path.join(SHOT_DIR, `modal-${theme}-1440.png`) });

            // Include evidence for short link fallback status line (this is the only "copy" artifact of this card)
            await page.locator('[data-overlay="share"] [data-share-action="shortlink"]').click();
            await expect(page.locator('[data-overlay="share"] [data-share-note]')).not.toHaveText(
                "",
            );
            await page.screenshot({
                path: path.join(SHOT_DIR, `modal-${theme}-1440-shortlink.png`),
            });
        });

        test(`${theme}: 390 open state`, async ({ page }) => {
            if (!existsSync(SHOT_DIR)) mkdirSync(SHOT_DIR, { recursive: true });
            await page.setViewportSize({ width: 390, height: 844 });
            await page.goto(ARTICLE, { waitUntil: "load" });
            await setTheme(page, theme);
            await settle(page);
            await openShare(page);
            await page.waitForTimeout(300);
            await page.screenshot({ path: path.join(SHOT_DIR, `sheet-${theme}-390.png`) });
        });
    }
});
