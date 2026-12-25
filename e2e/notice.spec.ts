import { test, expect, type Page } from "@playwright/test";

/**
 * C01 · Site-wide announcement bar (AI-assisted writing disclosure) — regression point
 *
 * Announcement bar streams directly with SSR (`.notice-banner` visible by default), component includes a synchronous inline script after `</aside>`:
 * Before first paint, read storage to decide visibility; if unread, write height into `<html>`'s `--notice-height`; read visitors hidden before first paint
 * Hidden; when JS disabled, `@media (scripting: none)` fallback prevents appearance. Five things locked here:
 *  1. First visit (fresh storage) announcement bar truly visible, header pushed below announcement bar by `--notice-height`;
 *  2. First visit positioned before first paint, no layout-shift pushing `#app` down;
 *  3. Read visitors hidden before first paint, no shift, no flash;
 *  4. Click 'Got it' hides, writes read state to localStorage, stays hidden after refresh;
 *  5. Announcement bar does not appear when JS disabled.
 *
 * The announcement bar itself is site config (`notice` in src/config); copy is not fully asserted here, only the title is verified.
 * Visual baseline (pages.visual.spec.ts) presets read state to avoid announcement copy changes churning all 42 theme baselines.
 */

const STORAGE_KEY = "notice-ai-writing";

type LayoutShiftSample = { cls: number; sources: string[] };

async function trackLayoutShift(page: Page): Promise<void> {
    await page.addInitScript(() => {
        const w = window as unknown as { __cls: number; __clsSources: string[] };
        w.__cls = 0;
        w.__clsSources = [];
        new PerformanceObserver((list) => {
            for (const entry of list.getEntries() as unknown as Array<{
                value: number;
                hadRecentInput: boolean;
                sources?: Array<{ node: Node | null }>;
            }>) {
                if (entry.hadRecentInput) continue;
                w.__cls += entry.value;
                for (const source of entry.sources ?? []) {
                    const node = source.node;
                    if (!(node instanceof Element)) continue;
                    const tag = node.tagName.toLowerCase();
                    w.__clsSources.push(node.id ? `${tag}#${node.id}` : tag);
                }
            }
        }).observe({ type: "layout-shift", buffered: true });
    });
}

async function readLayoutShift(page: Page): Promise<LayoutShiftSample> {
    return page.evaluate(() => {
        const w = window as unknown as { __cls: number; __clsSources: string[] };
        return { cls: w.__cls ?? 0, sources: [...(w.__clsSources ?? [])] };
    });
}

test("C01 first visit: announcement bar visible, header pushed down by --notice-height", async ({
    page,
}) => {
    await page.goto("/", { waitUntil: "load" });

    const banner = page.locator("#global-notice");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("AI-Assisted Writing Disclosure");

    await page.evaluate(() => document.fonts.ready);

    const bannerBox = await banner.boundingBox();
    expect(bannerBox, "Announcement bar has layout box").not.toBeNull();
    expect(bannerBox!.height, "Announcement bar has height").toBeGreaterThan(0);

    // On first visit --notice-height is already written before first paint, header `top` does not transition because of it; poll is retained because
    // Window resize / ResizeObserver updates after font load still cause `top` to run --duration-slow transition.
    await expect
        .poll(
            async () => {
                const box = await page.locator("#progress-container").boundingBox();
                return box?.y ?? -1;
            },
            {
                message:
                    "the sticky header top must clear the notice bar (--notice-height is written by ResizeObserver)",
            },
        )
        .toBeGreaterThanOrEqual(bannerBox!.y + bannerBox!.height - 1);
});

test("C01 first visit: in place before first paint, no layout shift (#app not pushed down)", async ({
    page,
}) => {
    await trackLayoutShift(page);
    await page.setViewportSize({ width: 390, height: 900 });

    const response = await page.goto("/donate/", { waitUntil: "load" });
    expect(response?.status(), "GET /donate/").toBe(200);
    await page.waitForTimeout(2000);

    const banner = page.locator("#global-notice");
    await expect(banner).toBeVisible();

    const fs = await readLayoutShift(page);
    console.log(
        `[cls] /donate/ @390 first visit = ${fs.cls.toFixed(4)} sources=${fs.sources.join(",") || "(none)"}`,
    );
    expect(fs.cls).toBeLessThanOrEqual(0.002);
    expect(fs.sources).not.toContain("div#app");
    expect(fs.sources).not.toContain("aside#global-notice");

    const bannerBox = await banner.boundingBox();
    expect(bannerBox, "Announcement bar has layout box").not.toBeNull();
    const noticeHeight = await page.evaluate(() =>
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--notice-height")),
    );
    expect(
        Number.isFinite(noticeHeight),
        "--notice-height already written before first paint",
    ).toBe(true);
    expect(
        Math.abs(noticeHeight - bannerBox!.height),
        "--notice-height matches announcement bar height",
    ).toBeLessThanOrEqual(1);
});

test("C01 return visit (read): hidden before first paint, no displacement, no flash", async ({
    page,
}) => {
    await page.addInitScript(() => {
        try {
            localStorage.setItem("notice-ai-writing", "1");
        } catch {
            /* Skip this test case precondition if storage unavailable */
        }
    });
    await trackLayoutShift(page);
    await page.setViewportSize({ width: 390, height: 900 });

    const response = await page.goto("/donate/", { waitUntil: "load" });
    expect(response?.status(), "GET /donate/").toBe(200);
    await page.waitForTimeout(2000);

    await expect(page.locator("#global-notice")).toBeHidden();
    const appBox = await page.locator("#app").boundingBox();
    expect(appBox, "#app has layout box").not.toBeNull();
    expect(Math.abs(appBox!.y), "#app still at page top").toBeLessThanOrEqual(0.5);

    const fs = await readLayoutShift(page);
    console.log(
        `[cls] /donate/ @390 after dismiss = ${fs.cls.toFixed(4)} sources=${fs.sources.join(",") || "(none)"}`,
    );
    expect(fs.cls).toBeLessThanOrEqual(0.002);
    expect(fs.sources).toEqual([]);
});

test('C01 close: click "Got it" to hide, stays hidden after refresh', async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });

    const banner = page.locator("#global-notice");
    await expect(banner).toBeVisible();

    await page.getByRole("button", { name: "Got it" }).click();
    await expect(banner).toBeHidden();
    expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe("1");

    await page.reload({ waitUntil: "load" });
    await expect(page.locator("#global-notice")).toBeHidden();
    expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe("1");
});

test.describe("C01 no JS", () => {
    test.use({ javaScriptEnabled: false });

    test("C01 no JS: announcement bar does not appear (scripting: none fallback)", async ({
        page,
    }) => {
        await page.goto("/", { waitUntil: "load" });
        await expect(page.locator("#global-notice")).toBeHidden();
    });
});
