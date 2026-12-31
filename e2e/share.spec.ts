import { test, expect, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * M7-3a · Share entry bar + WeChat QR code popup (visual shell change, behavior unchanged)
 *
 * This card only changes skin: platform count/order/links, QR lazy loading, copy link, external link/Esc, focus return all unchanged
 * src/scripts/share.ts (This card unchanged). Therefore the assertions here are divided into four groups:
 *  1. Structural contract: 10 hook node order unchanged, external links still point to the real share domain;
 *  2. Lazy loading spec: closed state has 0 [data-overlay] / 0 QR pack requests / [data-share-qr] empty;
 *  3. Open state: 1 [data-overlay="share"], axe serious/critical=0 (dual theme), click outside + Esc
 *  closing restores focus to the button;
 *  4. Dual breakpoints: 390 has no horizontal overflow, same DOM is usable, overlay sticks to bottom and can be closed.
 *
 * Scope matches e2e/overlays.spec.ts (that file asserts full six-piece set, this file asserts only the share piece)
 * Two files do not import each other: spec helper reuse would drag in the other's test collection.
 */

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const ARTICLE = "/article/blog-as-a-product/";
const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

/** Same order as src/config/feature.ts share.sites; native hidden on desktop but remains in DOM */
const EXPECTED_ORDER = [
    "wechat",
    "weibo",
    "qzone",
    "douban",
    "x",
    "telegram",
    "facebook",
    "reddit",
    "copy",
    "native",
];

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

/**
 * Third-party QR service detection: match hostname/pathname only, never the query string.
 * Article HTML embeds random cover URLs `pic-api.marxchou.com/api/random?<10 chars>`; a random
 * query containing "qr" is a cover image, not a QR service request.
 */
const QR_URL_PATTERN = /qr|qrcode|chart\.googleapis|api\.qrserver/i;

function isThirdPartyQrRequest(url: string, origin: string): boolean {
    if (url.startsWith(origin)) return false;
    const { hostname, pathname } = new URL(url);
    return QR_URL_PATTERN.test(hostname) || QR_URL_PATTERN.test(pathname);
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

/** Overlay base: page that never opened any overlay must not download it either (scope same as e2e/overlays.spec.ts) */
const COLD_ASSET = /\/_astro\/(?:overlay|overlay-sheets)[\w-]*\.[\w-]+\.js/;

const count = (page: Page) =>
    page.evaluate(() => document.querySelectorAll("[data-overlay]").length);

/* ───────────── 1. Structural contract: count / order / links / closed state ───────────── */

test("1440 closed: 10 share hooks unchanged order, external links retain real share domains, 0 nodes / 0 QR requests", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const requests: { url: string; sw: boolean; type: string }[] = [];
    page.on("request", (req) =>
        requests.push({
            url: req.url(),
            sw: req.serviceWorker() !== null,
            type: req.resourceType(),
        }),
    );

    await page.goto(ARTICLE, { waitUntil: "load" });
    await settle(page);
    await page.waitForTimeout(400); // Give lazy-load/prefetch a window

    const bar = page.locator("[data-post-share]");
    await expect(bar).toHaveCount(1);
    await expect(bar).toBeVisible();
    // Same backbone after reskin:.share-bar.post-share
    await expect(bar).toHaveClass(/share-bar/);
    await expect(bar).toHaveClass(/post-share/);

    // Order: WeChat / Weibo / Qzone / Douban / X / Telegram / Facebook / Reddit / Copy / System share
    const order = await page.$$eval("[data-post-share] .share-icons > *", (nodes) =>
        nodes.map((node) => {
            const el = node as HTMLElement;
            if (el.matches(".share-wechat-wrap")) return "wechat";
            return (
                el.getAttribute("data-share-platform") ??
                el.getAttribute("data-share-action") ??
                "unknown"
            );
        }),
    );
    expect(order, "Platform count/order must not change with reskin").toEqual(EXPECTED_ORDER);

    // External share links are written into href during build (works without JS)
    const hrefs = await page.$$eval("[data-post-share] .share-icon[data-share-platform]", (ns) =>
        ns.map((n) => n.getAttribute("href") ?? ""),
    );
    expect(hrefs).toHaveLength(7);
    expect(hrefs[0]).toMatch(/^https:\/\/service\.weibo\.com\/share\/share\.php\?/);
    expect(hrefs[2]).toMatch(/^https:\/\/www\.douban\.com\/share\/service\?/);
    expect(hrefs[4]).toMatch(/^https:\/\/t\.me\/share\/url\?/);
    for (const href of hrefs) expect(href).toMatch(/^https?:\/\//);

    // Closed: overlay aria-hidden, transparent, no event capture, QR container empty
    const pop = page.locator(".share-pop").first();
    await expect(pop).toHaveAttribute("aria-hidden", "true");
    const cold = await pop.evaluate((el) => {
        const s = getComputedStyle(el as HTMLElement);
        return {
            opacity: Number(s.opacity),
            pointerEvents: s.pointerEvents,
            visibility: s.visibility,
            qrChildren: el.querySelector("[data-share-qr]")?.childElementCount ?? -1,
        };
    });
    expect(cold.opacity, "Closed-state overlay must be transparent").toBe(0);
    expect(cold.pointerEvents).toBe("none");
    expect(cold.visibility).toBe("hidden");
    expect(cold.qrChildren, "Closed-state HTML must not inline QR code").toBe(0);

    expect(await count(page), "Closed state 0 [data-overlay] elements").toBe(0);
    console.log(
        "[net] requests hitting the overlay base while closed: ",
        JSON.stringify(requests.filter((r) => COLD_ASSET.test(r.url))),
    );
    expect(
        requests.filter((r) => COLD_ASSET.test(r.url)),
        "Closed state must not download overlay base",
    ).toEqual([]);

    // Strict closed "0 requests": no new script requests within silent 600ms
    // (uqr QR pack and overlay base both import on-demand only when WeChat clicked)
    const scriptsClosed = requests.filter((r) => r.type === "script").length;
    await page.waitForTimeout(600);
    expect(
        requests.filter((r) => r.type === "script").length,
        "Closed state suppresses new script requests within a 600 ms silent window.",
    ).toBe(scriptsClosed);

    // Post-reskin visual anchors: red-clay vertical bar + monospace count + surface tray, all pure CSS (no new node requests)
    const skin = await bar.evaluate((el) => {
        const icons = el.querySelector(".share-icons") as HTMLElement;
        const label = el.querySelector(".share-label") as HTMLElement;
        const count = el.querySelector(".share-count") as HTMLElement;
        return {
            /**
             * Vertical bar changed from `::before` pseudo-element to **real border** (`share.css:33`
             * `border-inline-start: 2px solid var(--color-accent-solid)`).
             * Reason for change documented in `share.css:38` comments: pseudo-element would cover
             * `.share-label` / `.share-count`, **axe reports color-contrast incomplete**.
             *
             * Therefore must read border width, not `::before` width — pseudo-element already
             * No longer exists; `getComputedStyle(el, "::before").width` is always `"auto"`,
             * assertion stays permanently red (this has been red since before CI integration, unrelated to any JS changes).
             */
            accentRule: getComputedStyle(el).borderInlineStartWidth,
            iconsBg: getComputedStyle(icons).backgroundColor,
            labelFont: getComputedStyle(label).fontFamily,
            countText: count.textContent?.trim() ?? "",
        };
    });
    expect(skin.accentRule).toBe("2px");
    expect(
        skin.iconsBg,
        "Desktop icon panel must render as a solid surface, not transparent.",
    ).not.toBe("rgba(0, 0, 0, 0)");
    expect(skin.labelFont.toLowerCase()).toMatch(/mono|jetbrains/);
    expect(skin.countText).toBe("10");
});

/* ───────────── 2. Open State × Dual Theme: axe + Lazy QR + Esc Focus Return ───────────── */

for (const theme of THEMES) {
    test(`${theme}: Open WeChat overlay → 1 marker / local QR render / axe serious=0 / Esc closes and returns focus`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        const requests: string[] = [];
        page.on("request", (req) => requests.push(req.url()));

        await page.goto(ARTICLE, { waitUntil: "load" });
        await setTheme(page, theme);
        await settle(page);

        const scriptsBefore = requests.filter((url) => /\/_astro\/[\w.-]+\.js/.test(url));
        const trigger = page.locator("[data-share-action='wechat']");
        await trigger.click();
        await expect(page.locator('[data-overlay="share"]')).toHaveCount(1);
        await expect(trigger).toHaveAttribute("aria-expanded", "true");

        // QR remains lazy-loaded: SVG drawn only on open, and must be same-origin (no third-party QR services)
        const qr = page.locator('[data-overlay="share"] [data-share-qr]');
        await expect(qr.locator("svg")).toHaveCount(1);

        // Positive evidence of lazy load: opening indeed pulls a new script chunk (overlay base + uqr pack)
        const scriptsAfter = requests.filter((url) => /\/_astro\/[\w.-]+\.js/.test(url));
        const pulled = scriptsAfter.filter((url) => !scriptsBefore.includes(url));
        console.log(
            `[net] share @${theme} open pulls ${pulled.length} new chunks: ${pulled
                .map((u) => u.split("/").pop())
                .join(",")}`,
        );
        expect(
            pulled.length,
            "WeChat launch loads overlay base/QR pack on demand.",
        ).toBeGreaterThan(0);
        const origin = new URL(page.url()).origin;
        // Random cover URL query must not be classified as a QR request (deterministic guard; the
        // build-time random suffix makes the live requests check fail only ~1% of builds).
        expect(
            isThirdPartyQrRequest("https://pic-api.marxchou.com/api/random?ncXQRHQSzC", origin),
            "random cover image query containing qr is not a QR request",
        ).toBe(false);
        expect(
            isThirdPartyQrRequest("https://api.qrserver.com/v1/create-qr-code/?data=x", origin),
            "known QR service hostname must still match",
        ).toBe(true);
        expect(
            isThirdPartyQrRequest("https://chart.googleapis.com/chart?cht=qr", origin),
            "known QR service hostname must still match",
        ).toBe(true);
        expect(
            isThirdPartyQrRequest("https://example.com/static/qrcode.png", origin),
            "third-party path containing qrcode must still match",
        ).toBe(true);
        expect(
            requests.filter((url) => isThirdPartyQrRequest(url, origin)),
            "QR codes must be generated locally.",
        ).toEqual([]);

        // Post-reskin card structure (selection §4.17 shell: eyebrow / title / viewfinder / help / footnote)
        for (const sel of [
            ".share-card",
            ".share-card-head",
            ".share-eyebrow",
            ".share-qr",
            ".share-qr-title",
            ".share-qr-img",
            ".share-qr-help",
            ".share-url",
        ]) {
            await expect(
                page.locator(`[data-overlay="share"] ${sel}`),
                `Card element is missing. ${sel}`,
            ).toHaveCount(1);
        }
        // QR viewfinder must be light-background in both themes (dark theme inversion would break scanning)
        const qrBg = await page
            .locator('[data-overlay="share"] .share-qr-img')
            .evaluate((el) => getComputedStyle(el).backgroundColor);
        expect(qrBg).toBe("rgb(255, 255, 255)");

        await page.evaluate(() =>
            document
                .querySelectorAll("[data-overlay]")
                .forEach((node) =>
                    node.getAnimations({ subtree: true }).forEach((a) => a.finish()),
                ),
        );
        await page.waitForTimeout(120);

        const axe = await axeShare(page);
        console.log(`[axe] share @${theme} serious=${axe.serious} ${JSON.stringify(axe)}`);
        expect(axe.serious, `axe serious: ${JSON.stringify(axe.seriousDetail)}`).toBe(0);

        await page.keyboard.press("Escape");
        await expect(page.locator('[data-overlay="share"]')).toHaveCount(0);
        expect(await count(page)).toBe(0);
        expect(
            await page.evaluate(() =>
                document.activeElement?.matches("[data-share-action='wechat']"),
            ),
            "After closing, focus returns to the WeChat trigger button.",
        ).toBe(true);
        await expect(trigger).toHaveAttribute("aria-expanded", "false");
        await expect(page.locator(".share-pop")).toHaveAttribute("aria-hidden", "true");
    });
}

test("Outside-click mask close: click outside card to dismiss overlay, focus likewise restored", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(ARTICLE, { waitUntil: "load" });
    await settle(page);
    const trigger = page.locator("[data-share-action='wechat']");
    await trigger.click();
    await expect(page.locator('[data-overlay="share"]')).toHaveCount(1);
    await page.waitForTimeout(250); // Let fade-in finish to avoid treating "mid-transition half-screen mask" as layout

    await page.mouse.click(30, 400); // Mask top-left, outside card
    await expect(page.locator('[data-overlay="share"]')).toHaveCount(0);
    expect(
        await page.evaluate(() => document.activeElement?.matches("[data-share-action='wechat']")),
    ).toBe(true);
});

/* ───────────── 3. Copy Link: Behavior Unchanged (Write Clipboard + Feedback Badge) ───────────── */

test("Copy link: writes current article URL, button shows.copied and feedback badge", async ({
    page,
    context,
}) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(ARTICLE, { waitUntil: "load" });
    await settle(page);

    const copy = page.locator("[data-share-action='copy']");
    await expect(copy).toBeVisible();
    await copy.click();
    await expect(copy).toHaveClass(/copied/);
    await expect(copy.locator(".share-copied-chip")).toBeVisible();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toContain("/article/blog-as-a-product/");
});

/* ───────────── 4. 390: Same DOM Narrow Usable, No Horizontal Overflow, Sheet Closable ───────────── */

test("390: entry bar switches to grid, no horizontal overflow; QR sheet open/close with focus return", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(ARTICLE, { waitUntil: "load" });
    await settle(page);

    const bar = page.locator("[data-post-share]");
    await expect(bar).toBeVisible();

    // Same DOM: all 10 hooks present (narrow just changes form)
    const order = await page.$$eval("[data-post-share] .share-icons > *", (nodes) =>
        nodes.map((node) => {
            const el = node as HTMLElement;
            if (el.matches(".share-wechat-wrap")) return "wechat";
            return (
                el.getAttribute("data-share-platform") ??
                el.getAttribute("data-share-action") ??
                "unknown"
            );
        }),
    );
    expect(order).toEqual(EXPECTED_ORDER);

    // Narrow form: 2-row 5-col grid (not the desktop tray)
    const layout = await page.evaluate(() => {
        const icons = document.querySelector("[data-post-share] .share-icons") as HTMLElement;
        const s = getComputedStyle(icons);
        const first = icons.firstElementChild?.getBoundingClientRect();
        return {
            display: s.display,
            columns: s.gridTemplateColumns,
            tileWidth: first?.width ?? 0,
        };
    });
    expect(layout.display).toBe("grid");
    expect(layout.columns.split(" ").length).toBe(5);
    expect(layout.tileWidth).toBeGreaterThan(40);

    // No horizontal overflow
    const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
    }));
    expect(
        overflow.scrollWidth,
        "Dimension 390 disallows horizontal overflow.",
    ).toBeLessThanOrEqual(overflow.innerWidth + 1);

    // Sheet: bottom-anchored, full-width, closable, focus restored
    const trigger = page.locator("[data-share-action='wechat']");
    await trigger.click();
    await expect(page.locator('[data-overlay="share"]')).toHaveCount(1);
    await expect(page.locator('[data-overlay="share"] [data-share-qr] svg')).toHaveCount(1);
    const sheet = await page.locator('[data-overlay="share"] .share-card').evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return { left: rect.left, width: rect.width, bottom: rect.bottom, viewport: innerWidth };
    });
    expect(sheet.width).toBeGreaterThanOrEqual(sheet.viewport - 20); // Subtract scrollbar-gutter:stable 15px
    expect(Math.round(sheet.bottom)).toBeGreaterThanOrEqual(843);

    await page.locator("[data-overlay='share'] [data-share-close]").click();
    await expect(page.locator('[data-overlay="share"]')).toHaveCount(0);
    expect(
        await page.evaluate(() => document.activeElement?.matches("[data-share-action='wechat']")),
    ).toBe(true);
});

/* ───────────── 5. Evidence Screenshots (Runs Only with SHARE_SHOTS=1) ───────────── */

const SHOT_DIR = path.resolve(process.cwd(), "docs/_reviews/share/screens");

test.describe("Share reskin evidence screenshots", () => {
    test.skip(process.env.SHARE_SHOTS !== "1", "set SHARE_SHOTS=1 to capture");
    test.use({ viewport: { width: 1440, height: 900 } });

    for (const theme of THEMES) {
        test(`${theme}: 1440 entry bar + open state`, async ({ page }) => {
            if (!existsSync(SHOT_DIR)) mkdirSync(SHOT_DIR, { recursive: true });
            await page.goto(ARTICLE, { waitUntil: "load" });
            await setTheme(page, theme);
            await settle(page);
            await page.locator("[data-post-share]").scrollIntoViewIfNeeded();
            await page.waitForTimeout(250);
            await page
                .locator("[data-post-share]")
                .screenshot({ path: path.join(SHOT_DIR, `bar-${theme}-1440.png`) });

            await page.locator("[data-share-action='wechat']").click();
            await expect(page.locator('[data-overlay="share"] [data-share-qr] svg')).toHaveCount(1);
            await page.waitForTimeout(300);
            await page.screenshot({ path: path.join(SHOT_DIR, `modal-${theme}-1440.png`) });
        });

        test(`${theme}: 390 entry bar + open state`, async ({ page }) => {
            await page.setViewportSize({ width: 390, height: 844 });
            if (!existsSync(SHOT_DIR)) mkdirSync(SHOT_DIR, { recursive: true });
            await page.goto(ARTICLE, { waitUntil: "load" });
            await setTheme(page, theme);
            await settle(page);
            await page.locator("[data-post-share]").scrollIntoViewIfNeeded();
            await page.waitForTimeout(250);
            await page
                .locator("[data-post-share]")
                .screenshot({ path: path.join(SHOT_DIR, `bar-${theme}-390.png`) });

            await page.locator("[data-share-action='wechat']").click();
            await expect(page.locator('[data-overlay="share"] [data-share-qr] svg')).toHaveCount(1);
            await page.waitForTimeout(300);
            await page.screenshot({ path: path.join(SHOT_DIR, `sheet-${theme}-390.png`) });
        });
    }
});
