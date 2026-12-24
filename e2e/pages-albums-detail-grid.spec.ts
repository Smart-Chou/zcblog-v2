import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

/**
 * M8-3b gallery detail grid (gallery second cut)
 * ------------------------------------------------------------------
 * Contract (`docs/governance/28-m8-card-split.md` §5.3 M8-3b):
 *  1. Column count **same caliber as index**: < 768 → 1 col · 768 → 2 col · ≥ 1280 → 3 col.
 *  Breakpoints on both sides (767/768, 1279/1280), proving column count is CSS breakpoint driven, not coincidence.
 *  2. Aspect lock: each tile `aspect-ratio` constant 4/3 (three viewports, two themes),
 *  tiles in same row equal width/height, row-top aligned — grid must not have masonry stagger.
 *  3. **Zero layout shift** (core of this card): hold all image requests, measure layout; release, measure again — tile positions/sizes must match pixel-perfect. No width/height in data,
 *  so this only passes when "box height does not depend on image".
 *  4. 375 / 768 / 1280 × light / dark: 0 horizontal overflow (full-page scrollWidth + out-of-bounds elements, two ways).
 *  4. 375 / 768 / 1280 × light / dark: 0 horizontal overflow (two checks: full-page scrollWidth + out-of-bounds elements).
 *  5. Lightbox unaffected (must not regress before M8-3c takes over): click photo → Fancybox opens and main view is **original image**;
 *  After closing with Esc, focus returns to the clicked photo.
 *  6. No regression in thumbnail / original separation: `a[href]` = `img[src]` = photos.length, thumbnails still use width=640.
 * Images all routed to 1×1 PNG: image host and site /`docs/_reviews/albums-detail/screens/` are external domains,
 *
 * All images route to a 1×1 PNG: the image host and site /cdn-cgi/image are both external domains,
 * This card proves typography and layout stability, not whether the image host is online today.
 */

const ROOT = process.cwd();

const DETAIL = "/albums/shenzhen_feng-huang-shan/";
const GRID = "[data-album-grid]";
const ITEM = ".album-grid__item";
const IMAGE = ".album-grid__image";

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [375, 768, 1280] as const;
const COLUMNS: Record<number, number> = { 375: 1, 768: 2, 1280: 3 };
type Theme = (typeof THEMES)[number];

/** Theme transition max 4/3: measuring before settled captures interpolation mid-state */
const RATIO_MIN = 1.28;
const RATIO_MAX = 1.38;

const SCREENS =
    process.env.ALBUMS_DETAIL_EVIDENCE_DIR ??
    path.resolve(ROOT, "test-results/reviews/albums-detail/screens");

const THUMB = /^https:\/\/marxchou\.com\/cdn-cgi\/image\/[^/]*width=(\d+)[^/]*\//;
const ORIGINAL = /^https:\/\/pic-api\.marxchou\.com\/api\/pic\//;

const PIXEL = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/wFz0q1kAAAAAElFTkSuQmCC",
    "base64",
);

async function stubImages(page: Page): Promise<void> {
    await page.route("https://marxchou.com/cdn-cgi/image/**", (route) =>
        route.fulfill({ status: 200, contentType: "image/png", body: PIXEL }),
    );
    await page.route("https://pic-api.marxchou.com/**", (route) =>
        route.fulfill({ status: 200, contentType: "image/png", body: PIXEL }),
    );
}

async function openDetail(page: Page, theme: Theme, width: number, url = DETAIL): Promise<void> {
    await page.setViewportSize({ width, height: 900 });
    await stubImages(page);
    const response = await page.goto(url, { waitUntil: "load" });
    expect(response?.status(), `GET ${url} @${width}`).toBe(200);
    await page.evaluate((value) => {
        document.documentElement.setAttribute("data-theme", value);
    }, theme);
    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
    });
    // Theme transition max --duration-slow: measuring before it settles captures a mid-interpolation state.
    await page.waitForTimeout(420);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

/** Grid geometry: column count, tile aspect ratio, row alignment. */
async function gridReport(page: Page) {
    return page.evaluate(
        ({ gridSel, itemSel, imageSel }) => {
            const grid = document.querySelector(gridSel) as HTMLElement | null;
            const style = grid ? getComputedStyle(grid) : null;
            const items = [...document.querySelectorAll(itemSel)] as HTMLElement[];
            const tiles = items.map((item) => {
                const rect = item.getBoundingClientRect();
                const image = item.querySelector(imageSel) as HTMLElement | null;
                const imageRect = image?.getBoundingClientRect() ?? null;
                return {
                    w: rect.width,
                    h: rect.height,
                    x: rect.x,
                    y: rect.y,
                    ratio: rect.width / rect.height,
                    aspect: getComputedStyle(item).aspectRatio,
                    objectFit: image ? getComputedStyle(image).objectFit : "",
                    imageCovers: imageRect
                        ? Math.abs(imageRect.width - rect.width) < 1 &&
                          Math.abs(imageRect.height - rect.height) < 1
                        : false,
                };
            });
            return {
                display: style?.display ?? null,
                tracks: style
                    ? style.gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length
                    : 0,
                columns: style?.gridTemplateColumns ?? "",
                gap: style?.gap ?? "",
                declared: grid?.getAttribute("data-album-tile-ratio") ?? "",
                declaredPhotos: Number(grid?.getAttribute("data-album-photo-count") ?? -1),
                tiles,
            };
        },
        { gridSel: GRID, itemSel: ITEM, imageSel: IMAGE },
    );
}

/** Page-level horizontal overflow: total page scrollWidth + overflowing elements (excluding those already clipped by ancestors). */
async function overflowReport(page: Page) {
    return page.evaluate(() => {
        const doc = document.documentElement;
        const limit = doc.clientWidth;
        const clippedByAncestor = (el: Element): boolean => {
            let node = el.parentElement;
            while (node && node !== document.body) {
                const style = getComputedStyle(node);
                if (/(auto|scroll|hidden|clip)/.test(style.overflowX)) {
                    const rect = node.getBoundingClientRect();
                    if (rect.right <= limit + 1) return true;
                }
                node = node.parentElement;
            }
            return false;
        };
        const offenders = [...document.querySelectorAll("body *")]
            .filter((el) => {
                const rect = el.getBoundingClientRect();
                if (!(rect.width > 0) || rect.right <= limit + 1) return false;
                return !clippedByAncestor(el);
            })
            .slice(0, 6)
            .map(
                (el) =>
                    `${el.tagName.toLowerCase()}.${el.className} right=${Math.round(el.getBoundingClientRect().right)}`,
            );
        return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, offenders };
    });
}

/**
 * Layout snapshot in document coordinates (offset* independent of scroll position, providing evidence of page shifts).
 * Total height of tiles and footer: if any tile expands after images load, this must remain unchanged.
 */
async function layoutSnapshot(page: Page) {
    return page.evaluate((itemSel) => {
        const items = [...document.querySelectorAll(itemSel)] as HTMLElement[];
        return {
            height: document.documentElement.scrollHeight,
            tiles: items.map((item) => ({
                left: item.offsetLeft,
                top: item.offsetTop,
                width: item.offsetWidth,
                height: item.offsetHeight,
            })),
        };
    }, ITEM);
}

/* ───────────────────────── 1. Column Count Contract (Dual Theme × 3 Viewports) ───────────────────────── */

for (const theme of THEMES) {
    test(`Column Count Contract ${theme}: 375 → 1, 768 → 2, 1280 → 3, 0 horizontal overflow`, async ({
        page,
    }) => {
        for (const width of VIEWPORTS) {
            await openDetail(page, theme, width);
            const grid = await gridReport(page);
            const over = await overflowReport(page);

            expect(grid.display, `${width}px (${theme}): Photo grid must be grid`).toBe("grid");
            expect(grid.tracks, `${width}px (${theme}): Column count (${grid.columns})`).toBe(
                COLUMNS[width],
            );
            expect(
                grid.tiles.length,
                `${width}px (${theme}): Tile count must not be 0`,
            ).toBeGreaterThan(0);
            expect(grid.tiles.length, "Tile count must equal data-album-photo-count").toBe(
                grid.declaredPhotos,
            );

            const ratios = grid.tiles.map((tile) => tile.ratio);
            expect(
                Math.min(...ratios),
                `${width}px (${theme}): Aspect ratio lock failed (minimum)`,
            ).toBeGreaterThan(RATIO_MIN);
            expect(
                Math.max(...ratios),
                `${width}px (${theme}): Aspect ratio lock failed (maximum)`,
            ).toBeLessThan(RATIO_MAX);
            expect(
                grid.tiles.every((tile) => tile.objectFit === "cover"),
                `${width}px (${theme}): Images must have object-fit: cover (otherwise tile shows background color)`,
            ).toBe(true);
            expect(
                grid.tiles.every((tile) => tile.imageCovers),
                `${width}px (${theme}): Images must fill tile`,
            ).toBe(true);

            // Row alignment: identical top y and width for tiles in each row (masonry-style misalignment is a defect in a grid).
            const rows = new Map<number, number[]>();
            for (const tile of grid.tiles) {
                const key = Math.round(tile.y);
                rows.set(key, [...(rows.get(key) ?? []), tile.w]);
            }
            for (const [top, widths] of rows) {
                expect(
                    Math.max(...widths) - Math.min(...widths),
                    `${width}px (${theme}): Row y=${top} tiles in row not equal width ${widths.map((w) => Math.round(w))}`,
                ).toBeLessThanOrEqual(1);
            }

            expect(over.offenders, `${width}px (${theme}): out-of-bounds element`).toEqual([]);
            expect(
                over.scrollWidth,
                `${width}px (${theme}): scrollWidth ${over.scrollWidth} > clientWidth ${over.clientWidth}`,
            ).toBeLessThanOrEqual(over.clientWidth + 1);

            console.log(
                `[grid] ${theme} ${width}px → ${grid.tracks} columns · gap ${grid.gap} · ` +
                    `${grid.tiles.length} tiles · tile ${Math.round(grid.tiles[0].w)}×${Math.round(grid.tiles[0].h)} · ` +
                    `ratio ${Math.min(...ratios).toFixed(2)}–${Math.max(...ratios).toFixed(2)} · ` +
                    `rows ${rows.size} · scroll ${over.scrollWidth}/${over.clientWidth}`,
            );
        }
    });
}

/* ───────────────────────── 2. Breakpoint Transitions (Column counts are intentional) ───────────────────────── */

test("Breakpoint transitions: 767 → 1, 768 → 2, 1279 → 2, 1280 → 3", async ({ page }) => {
    const cases: [number, number][] = [
        [375, 1],
        [767, 1],
        [768, 2],
        [1023, 2],
        [1279, 2],
        [1280, 3],
        [1440, 3],
    ];
    for (const [width, expected] of cases) {
        await openDetail(page, "light", width);
        const grid = await gridReport(page);
        expect(grid.tracks, `${width}px: Column count (${grid.columns})`).toBe(expected);
        console.log(`[breakpoint] ${width}px → ${grid.tracks} columns (${grid.columns})`);
    }
});

/* ───────────────────────── 3. Zero Layout Shift (Core) ───────────────────────── */

test("Zero layout shift: tile position and size must be pixel-perfect between image loading and loaded states.", async ({
    page,
}) => {
    for (const width of VIEWPORTS) {
        await page.setViewportSize({ width, height: 900 });

        let release!: () => void;
        const gate = new Promise<void>((resolve) => (release = resolve));
        const hold = async (route: import("@playwright/test").Route) => {
            await gate;
            await route.fulfill({ status: 200, contentType: "image/png", body: PIXEL });
        };
        await page.route("https://marxchou.com/cdn-cgi/image/**", hold);
        await page.route("https://pic-api.marxchou.com/**", hold);

        const response = await page.goto(DETAIL, { waitUntil: "domcontentloaded" });
        expect(response?.status(), `GET ${DETAIL} @${width}`).toBe(200);
        await page.evaluate(async () => {
            await document.fonts.ready;
            await new Promise<void>((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            );
        });

        // No images loaded: layout must match the state without image height information.
        const before = await layoutSnapshot(page);
        const beforeLoaded = await page.evaluate(
            () => [...document.images].filter((img) => img.complete && img.naturalWidth > 0).length,
        );
        expect(before.tiles.length, "Tiles must not be 0").toBeGreaterThan(0);
        const beforeHeight = (await page.locator(ITEM).first().boundingBox())!.height;
        expect(
            beforeHeight,
            `${width}px: Tile height must not be 0 before images arrive (must be held open by aspect ratio lock)`,
        ).toBeGreaterThan(40);

        // Pass: images load sequentially.
        release();
        await page.waitForFunction(
            () =>
                [...document.images]
                    .filter((img) => img.loading !== "lazy")
                    .every((img) => img.complete),
            undefined,
            { timeout: 15_000 },
        );
        // Scroll to bottom then back to top: force loading of lazy-loaded images (lazy loading only requests when in viewport).
        await page.evaluate(async () => {
            const step = window.innerHeight / 2;
            for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
                window.scrollTo(0, y);
                await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
            }
            window.scrollTo(0, 0);
        });
        await page.waitForFunction(
            () => [...document.images].every((img) => img.complete && img.naturalWidth > 0),
            undefined,
            { timeout: 20_000 },
        );
        await page.waitForTimeout(300);

        const after = await layoutSnapshot(page);
        const afterLoaded = await page.evaluate(
            () => [...document.images].filter((img) => img.complete && img.naturalWidth > 0).length,
        );

        expect(afterLoaded, "After release all images should finish loading").toBeGreaterThan(
            beforeLoaded,
        );
        expect(after.tiles.length, "Image arrival must not change tile count").toBe(
            before.tiles.length,
        );
        expect(
            after.height,
            `${width}px: Total page height changed after images arrived (${before.height} → ${after.height})`,
        ).toBe(before.height);
        for (let i = 0; i < before.tiles.length; i += 1) {
            expect(
                after.tiles[i],
                `${width}px: Tile # ${i + 1} tile position/size changed after images arrived (layout shift)`,
            ).toEqual(before.tiles[i]);
        }

        console.log(
            `[cls] ${width}px: images ${beforeLoaded}/${before.tiles.length} → ${afterLoaded}/${after.tiles.length} · ` +
                `page height ${before.height} → ${after.height} · ${before.tiles.length} tiles shift 0`,
        );

        await page.unroute("https://marxchou.com/cdn-cgi/image/**");
        await page.unroute("https://pic-api.marxchou.com/**");
    }
});

/* ───────────────────────── 4. Lightbox Regression ───────────────────────── */

test("Lightbox remains functional: main view shows original image; Esc closes lightbox and returns focus to the clicked tile.", async ({
    page,
}) => {
    await openDetail(page, "light", 1280);

    const first = page.locator(ITEM).first();
    const original = await first.getAttribute("href");
    expect(original, "Photos must have original image URL").not.toBeNull();

    await first.focus();
    await expect(first).toBeFocused();
    await first.click();

    const container = page.locator(".fancybox__container");
    await expect(container).toBeVisible({ timeout: 10_000 });

    const mainSrcs = await page
        .locator(".fancybox__container .f-panzoom__content")
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("src") ?? ""));
    expect(mainSrcs.length, "Lightbox main view must have image").toBeGreaterThan(0);
    expect(
        mainSrcs.every((src) => ORIGINAL.test(src)),
        "Lightbox main view must all be CDN originals (not thumbnails)",
    ).toBe(true);
    expect(
        mainSrcs.some((src) => src === original),
        "Lightbox main view must be the exact original that was clicked",
    ).toBe(true);

    await page.keyboard.press("Escape");
    await expect(container).toHaveCount(0, { timeout: 10_000 });
    await expect(
        first,
        "Focus must return to triggering photo after closing lightbox",
    ).toBeFocused();

    console.log(`[lightbox] main view ${mainSrcs.length} originals · Esc closes → focus restored`);
});

/* ───────────────────────── 5. Thumbnail / Original Image Separation Regression ───────────────────────── */

test("Thumbnail/Original separation: verify count + width=640 thumbnails.", async ({ page }) => {
    await openDetail(page, "light", 1280);

    const grid = page.locator(GRID);
    const declared = Number(await grid.getAttribute("data-album-photo-count"));
    const photos = await page.locator(ITEM).evaluateAll((nodes) =>
        nodes.map((node) => ({
            href: node.getAttribute("href") ?? "",
            src: node.querySelector("img")?.getAttribute("src") ?? "",
        })),
    );

    expect(photos.length, "a[href] count must equal photos.length").toBe(declared);
    expect(await page.locator(IMAGE).count(), "img[src] count must equal photos.length").toBe(
        declared,
    );
    for (const photo of photos) {
        expect(photo.href, "Originals must be CDN URLs").toMatch(ORIGINAL);
        expect(photo.href, "Originals must not have width parameter").not.toMatch(THUMB);
        expect(THUMB.exec(photo.src)?.[1], "Thumbnail width must be 640").toBe("640");
    }
    console.log(`[split] ${declared} images: originals from image host · thumbnails width=640`);
});

/* ───────────────────────── 6. Evidence Screenshots ───────────────────────── */

test("Evidence screenshots: 375 / 768 / 1280 × light / dark + lightbox open state → docs/_reviews/albums-detail/screens/", async ({
    page,
}) => {
    mkdirSync(SCREENS, { recursive: true });
    let shots = 0;
    for (const theme of THEMES) {
        for (const width of VIEWPORTS) {
            await openDetail(page, theme, width);
            await page.screenshot({
                path: path.join(SCREENS, `album-detail-${theme}-${width}.png`),
                fullPage: true,
            });
            shots += 1;
        }
    }

    await openDetail(page, "light", 1280);
    await page.locator(ITEM).first().click();
    await expect(page.locator(".fancybox__container")).toBeVisible({ timeout: 10_000 });
    await page.screenshot({
        path: path.join(SCREENS, "album-detail-lightbox-1280.png"),
        fullPage: false,
    });
    shots += 1;

    console.log(`[evidence] ${shots} screenshots → ${SCREENS}`);
});
