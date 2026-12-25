import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";

// Note: Search UI migrated to Pagefind Component UI (pagefind-modal-* Web Components).
// 2026-10 audit selector update: legacy button[data-open-modal] / dialog /.pagefind-ui__result no longer valid.
//
// M7-1a (2026-11-09): Added "spotlight visual + breakpoint + axe + evidence screenshots" four test groups.
// Existing 8 behavior tests (entry / open / Esc / input results / closed state 0 requests / close 0 new requests / ⌘K)
// Preserve as-is — this card only swaps the shell, Pagefind behavior untouched.

test("Search button exists on page", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("pagefind-modal-trigger")).toBeVisible();
});

test("Click button opens search modal", async ({ page }) => {
    await page.goto("/");
    const dialog = page.locator("pagefind-modal dialog");
    await expect(dialog).toBeHidden();
    await page.locator("pagefind-modal-trigger").click();
    await expect(dialog).toBeVisible();
});

test("Escape closes search modal", async ({ page }) => {
    await page.goto("/");
    await page.locator("pagefind-modal-trigger").click();
    const dialog = page.locator("pagefind-modal dialog");
    await expect(dialog).toBeVisible();
    // Focus input first, then press Escape
    await page.locator("pagefind-modal input").first().click();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
});

test("Search modal contains input", async ({ page }) => {
    await page.goto("/");
    await page.locator("pagefind-modal-trigger").click();
    const input = page.locator("pagefind-modal input").first();
    await expect(input).toBeVisible({ timeout: 10000 });
});

test("Results appear after entering query", async ({ page }) => {
    await page.goto("/");
    await page.locator("pagefind-modal-trigger").click();
    const input = page.locator("pagefind-modal input").first();
    await expect(input).toBeVisible({ timeout: 10000 });
    await input.fill("bitwarden");
    const results = page.locator(".custom-result-item");
    await expect(results.first()).toBeVisible({ timeout: 15000 });
});

/* ───────── M2-5: Search spotlight wired into overlay base ───────── */

test("Closed: 0 [data-overlay], and no pagefind / overlay modules downloaded", async ({ page }) => {
    const requested: string[] = [];
    page.on("request", (req) => requested.push(req.url()));
    await page.goto("/", { waitUntil: "load" });
    await page.waitForTimeout(900);
    expect(await page.evaluate(() => document.querySelectorAll("[data-overlay]").length)).toBe(0);
    expect(requested.filter((u) => /pagefind-component-ui|\/overlay[\w-]*\./.test(u))).toEqual([]);
});

test("Open → close: markers zeroed, focus returns to trigger button, 0 new requests after close", async ({
    page,
}) => {
    type PagefindInputElement = HTMLElement & {
        instance?: { availableFilters?: unknown } | null;
    };
    const ASSET = /pagefind|overlay[\w-]*\./;
    const requests: string[] = [];
    page.on("request", (req) => {
        if (ASSET.test(req.url())) requests.push(req.url());
    });
    await page.goto("/", { waitUntil: "load" });
    await page.locator("pagefind-modal-trigger").click();
    await expect(page.locator('[data-overlay="search"]')).toHaveCount(1);
    await expect(page.locator('[data-overlay="search"]')).toHaveAttribute("role", "dialog");
    // Wait for Pagefind lazy loading initialization to settle (worker + entry/meta/wasm) when opening, otherwise
    // Initialization requests sent after closing are misjudged as new requests in closed state (resource timing entries also arrive late)
    await page.waitForFunction(
        () => {
            const input = document.querySelector<PagefindInputElement>("pagefind-input");
            return input?.instance?.availableFilters != null;
        },
        undefined,
        { timeout: 15000 },
    );
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-overlay="search"]')).toHaveCount(0);
    expect(
        await page.evaluate(() => document.activeElement?.matches("pagefind-modal-trigger button")),
        "Focus returns to trigger button",
    ).toBe(true);
    const closed = [...requests];
    await page.waitForTimeout(600);
    expect(requests, "No pagefind / overlay resources within 600ms after close").toEqual(closed);
});

test("mod+k can open even when the module is not loaded (warm-up hook)", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    await page.waitForTimeout(300);
    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.locator('[data-overlay="search"]')).toHaveCount(1, { timeout: 8000 });
});

/* ───────── M7-1a: spotlight visual (desktop command panel / mobile narrow version)───────── */

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);
const SCREENS_DIR = path.join(process.cwd(), "docs/_reviews/search/screens");
const SHOTS = process.env.SEARCH_SHOTS === "1";
const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

const VIEWPORTS = {
    desktop: { width: 1440, height: 900 },
    mobile: { width: 390, height: 844 },
} as const;

/** Open the pop-up and run a real query (results from Pagefind local index, not mocked) */
async function openSearch(
    page: Page,
    opts: { theme: Theme; viewport: { width: number; height: number }; query?: string },
) {
    await page.setViewportSize(opts.viewport);
    await page.goto("/", { waitUntil: "load" });
    await page.evaluate((theme) => {
        // Disable transition before theme switch: site gives color/background-color a --duration-fast,
        // immediate color read would catch "foreground swapped, background still in flight" half-state (axe would false-flag contrast).
        const style = document.createElement("style");
        style.textContent =
            "*,*::before,*::after{transition:none !important;animation:none !important}";
        document.head.appendChild(style);
        document.documentElement.setAttribute("data-theme", theme);
    }, opts.theme);
    await page.evaluate(() => document.fonts.ready);
    await page.locator("pagefind-modal-trigger").click();
    const input = page.locator("pagefind-modal input").first();
    await expect(input).toBeVisible({ timeout: 15000 });
    await input.fill(opts.query ?? "server");
    await expect(page.locator(".custom-result-item").first()).toBeVisible({ timeout: 20000 });
    await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
}

test("1440: command palette form (680px / radius 12 / first item highlighted + left red-clay bar / close key visible)", async ({
    page,
}) => {
    await openSearch(page, { theme: "light", viewport: VIEWPORTS.desktop });
    const dialog = page.locator("dialog.pf-modal");
    const box = await dialog.boundingBox();
    expect(box, "Overlay rendered").not.toBeNull();
    expect(Math.round(box!.width), "Desktop command palette width 680px").toBe(680);
    // Horizontal center: dialog margin auto centers, scrollbar unchanged on open, but overlay open adds html overflow:hidden which removes scrollbar width (~15px) — so center judged "within scrollbar"
    // 390: narrow variant of same overlay (full-screen / no horizontal overflow / status chips collapsed / close key visible)
    expect(
        Math.abs(Math.round(box!.x) - (1440 - 680) / 2),
        "Horizontally centered (allow 15px scrollbar tolerance)",
    ).toBeLessThanOrEqual(16);

    const shell = await page.evaluate(() => {
        const d = document.querySelector<HTMLElement>("dialog.pf-modal")!;
        const cs = getComputedStyle(d);
        const first = document.querySelector<HTMLElement>(".custom-result-item")!;
        const firstCs = getComputedStyle(first);
        return {
            radius: cs.borderTopLeftRadius,
            top: Math.round(d.getBoundingClientRect().top),
            firstBg: firstCs.backgroundColor,
            firstShadow: firstCs.boxShadow,
            closeVisible: !!document.querySelector(".pf-modal-close")?.getClientRects().length,
            statusVisible: !!document.querySelector(".search-head-status")?.getClientRects().length,
            inputFont: getComputedStyle(document.querySelector<HTMLElement>(".pf-input")!).fontSize,
        };
    });
    expect(shell.radius, "Overlay radius follows --search-modal-radius").toBe("12px");
    expect(shell.top, "Top 12vh (900 × 0.12)").toBe(108);
    expect(shell.firstBg, "First result (best match) has warm background").not.toBe(
        "rgba(0, 0, 0, 0)",
    );
    expect(shell.firstShadow, "First result shows red-clay thin bar on left").toContain("inset");
    expect(shell.closeVisible, "Desktop also shows close button").toBe(true);
    expect(shell.statusVisible, "Desktop shows index status chip").toBe(true);
    expect(shell.inputFont, "Input font size follows --text-xl").toBe("20px");
});

test("390: same overlay, narrow layout (full screen / no horizontal overflow / status chip collapsed / close button visible)", async ({
    page,
}) => {
    await openSearch(page, { theme: "light", viewport: VIEWPORTS.mobile });
    const box = await page.locator("dialog.pf-modal").boundingBox();
    expect(Math.round(box!.width), "Mobile = full width").toBe(390);
    expect(Math.round(box!.height), "Mobile = full height").toBe(844);

    const mobile = await page.evaluate(() => {
        const d = document.querySelector<HTMLElement>("dialog.pf-modal")!;
        const doc = document.documentElement;
        return {
            radius: getComputedStyle(d).borderTopLeftRadius,
            overflow: Math.max(0, doc.scrollWidth - doc.clientWidth),
            statusVisible: !!document.querySelector(".search-head-status")?.getClientRects().length,
            closeVisible: !!document.querySelector(".pf-modal-close")?.getClientRects().length,
            excerptClamp: (
                getComputedStyle(
                    document.querySelector<HTMLElement>(".custom-excerpt")!,
                ) as unknown as {
                    webkitLineClamp: string;
                }
            ).webkitLineClamp,
        };
    });
    expect(mobile.radius, "Narrow version drops desktop radius").toBe("0px");
    expect(mobile.overflow, "390 no horizontal overflow").toBeLessThanOrEqual(1);
    expect(mobile.statusVisible, "Narrow version hides index status chip").toBe(false);
    expect(mobile.closeVisible, "Narrow version keeps close button").toBe(true);
    expect(mobile.excerptClamp, "Narrow version clamps summary to two lines").toBe("2");
});

for (const theme of THEMES) {
    test(`axe (${theme}): overlay open state serious/critical = 0`, async ({ page }) => {
        await openSearch(page, { theme, viewport: VIEWPORTS.desktop });
        await page.addScriptTag({ content: AXE_SOURCE });
        const result = await page.evaluate(async () => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const axe = (window as any).axe;
            const surface = document.querySelector(".pf-modal") as HTMLElement;
            return axe.run(surface, {
                runOnly: {
                    type: "tag",
                    values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
                },
            });
        });
        const blocking = result.violations.filter(
            (v: { impact?: string }) => v.impact === "serious" || v.impact === "critical",
        );
        console.log(
            `[search:${theme}] axe ${result.violations.length} violations (serious/critical = ${blocking.length})`,
        );
        for (const v of blocking) console.log(`  · ${v.id} — ${v.help} (${v.nodes.length})`);
        expect(blocking, `${theme} No serious/critical`).toHaveLength(0);
    });
}

test("Evidence screenshots: 1440 / 390 × light / dark", async ({ page }) => {
    test.skip(!SHOTS, "set SEARCH_SHOTS=1 to write docs/_reviews/search/screens/");
    mkdirSync(SCREENS_DIR, { recursive: true });
    for (const [label, viewport] of Object.entries(VIEWPORTS)) {
        for (const theme of THEMES) {
            await openSearch(page, { theme, viewport });
            await page.screenshot({
                path: path.join(SCREENS_DIR, `search-${label}-${theme}.png`),
                fullPage: false,
            });
        }
    }
});
