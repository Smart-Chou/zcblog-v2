import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { startStaticServer } from "./_support/static-server";

/**
 * C-2 gallery acceptance (M2-8c)
 *
 * Coverage (`19-m2-plan.md` §M2-8 page-level criteria + this card specifics):
 *  1. Route 200: `/albums/`, `/en/albums/`, Chinese and English gallery details
 *  2. CN/EN parity: status / gallery count / photo count / location count match, en page h1 is actually English
 *  3. Exactly 1 h1; heading levels don't skip (list page + detail page)
 *  4. Data order: page order = data file order (SSR-determined), unchanged after reload
 *  5. **Thumbnail / original image separation** (this card core): `img[src]` uses site `/cdn-cgi/image/…width=640`,
 *  `a[href]` uses image host original; both sets count equal photos.length, and no address is shared between them
 *  6. **Three viewport column counts** (this card core): 390 → 1, 768 → 2, 1440 → 3;
 *  Both list and detail pages assert `grid-template-columns` track count (from M8-3b detail page is also grid)
 *  7. **Lightbox reuse** (this card core): click photo → Fancybox opens and shows **original image**;
 *  Esc closes → focus returns to the clicked photo (without focus return, keyboard users lose their place)
 *  8. light/dark × 390/768/1440: no horizontal overflow (list page + detail page)
 *  9. axe (wcag2a/aa + wcag21a/aa + wcag22aa): serious/critical = 0, incomplete = 0 (both themes)
 * 10. Empty data: **real build** (`PUBLIC_ALBUMS_STATE=empty`) proves buildable, then restore regular build
 * 11. Navigation: gallery entry exists, no overflow, clickable
 * 12. Evidence screenshots (list page light/dark 1440 + light 390, detail page light 1440 + lightbox open state)
 *
 * All images are covered by `route()` (1×1 PNG): image host and site /cdn-cgi/image are both external domains,
 * Having e2e actually download 12 original images is both flaky and pointless — this card aims to prove **address shape and count**,
 * Not whether the image host is online today.
 */

const ROOT = process.cwd();
const AXE_SOURCE = readFileSync(path.join(ROOT, "node_modules/axe-core/axe.min.js"), "utf8");

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [390, 768, 1440] as const;
type Theme = (typeof THEMES)[number];

const ALBUMS = {
    url: "/albums/",
    en: "/en/albums/",
    shell: ".entities--albums",
    wall: "[data-albums-wall]",
    item: "[data-album-item]",
    status: "data-albums-status",
    total: "data-albums-total",
    photos: "data-albums-photos",
    places: "data-albums-places",
} as const;

/** A gallery with a moderate photo count: detail page assertions use it (12 photos, not the 70-photo one). */
const ALBUM_ID = "shenzhen_feng-huang-shan";
const DETAIL = `/albums/${ALBUM_ID}/`;
const DETAIL_EN = `/en/albums/${ALBUM_ID}/`;

const GRID = {
    container: "[data-album-grid]",
    item: ".album-grid__item",
    image: ".album-grid__image",
} as const;

/** Site edge thumbnail prefix (artifact of `getPicImageUrl(path, width)`). */
const THUMB = /^https:\/\/marxchou\.com\/cdn-cgi\/image\/[^/]*width=(\d+)[^/]*\//;
/** Image host original prefix (no width). */
const ORIGINAL = /^https:\/\/pic-api\.marxchou\.com\/api\/pic\//;

const EVIDENCE_DIR = process.env.ALBUMS_EVIDENCE_DIR ?? path.resolve(ROOT, "test-results/albums");

/** Empty-state build isolation dir and port: does not overwrite deploy `dist/`, also avoids preview and other isolation services. */
const EMPTY_OUT_DIR = path.join(ROOT, "test-results/albums-empty");
const EMPTY_PORT = Number(process.env.ALBUMS_EMPTY_PORT ?? 4426);

/** 1x1 transparent PNG: as long as it's not a broken image, Fancybox renders it as an image. */
const PIXEL = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/wFz0q1kAAAAAElFTkSuQmCC",
    "base64",
);

/** Both image host and site thumbnails covered: e2e does not depend on external network (see file header). */
async function stubImages(page: Page): Promise<void> {
    await page.route("https://marxchou.com/cdn-cgi/image/**", (route) =>
        route.fulfill({ status: 200, contentType: "image/png", body: PIXEL }),
    );
    await page.route("https://pic-api.marxchou.com/**", (route) =>
        route.fulfill({ status: 200, contentType: "image/png", body: PIXEL }),
    );
}

async function openPage(page: Page, url: string, theme: Theme, width = 1440): Promise<void> {
    await page.setViewportSize({ width, height: 900 });
    await stubImages(page);
    const response = await page.goto(url, { waitUntil: "load" });
    expect(response?.status(), `GET ${url}`).toBe(200);
    await page.evaluate((value) => {
        document.documentElement.setAttribute("data-theme", value);
    }, theme);
    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
    });
    // Theme switch has color transition (max --duration-slow): axe captures interpolated intermediate colors before transition ends
    await page.waitForTimeout(420);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

/* ───────────────────────── 1. Routing ───────────────────────── */

for (const [lang, url] of [
    ["zh", ALBUMS.url],
    ["en", ALBUMS.en],
] as const) {
    test(`route 200 albums ${lang}`, async ({ page }) => {
        await stubImages(page);
        const response = await page.goto(url, { waitUntil: "load" });
        expect(response?.status(), `GET ${url}`).toBe(200);
        await expect(page.locator(ALBUMS.shell)).toHaveCount(1);
        await expect(page.locator(`${ALBUMS.shell} h1`)).toHaveCount(1);
        await expect(page.locator(ALBUMS.item).first()).toBeVisible();
    });
}

test("route 200 album detail (zh + en)", async ({ page }) => {
    for (const url of [DETAIL, DETAIL_EN]) {
        await stubImages(page);
        const response = await page.goto(url, { waitUntil: "load" });
        expect(response?.status(), `GET ${url}`).toBe(200);
        await expect(page.locator(GRID.container)).toHaveCount(1);
        await expect(page.locator(`${ALBUMS.shell} h1`)).toHaveCount(1);
    }
});

test("Non-existent album returns 404, detail page does not rely on runtime redirect", async ({
    request,
}) => {
    const res = await request.get("/albums/not-a-real-album/");
    expect(res.status()).toBe(404);
});

test("Latest volume: first book in data order, 3-tile mosaic, whole-book link", async ({
    page,
}) => {
    await openPage(page, ALBUMS.url, "light");
    const spotlight = page.locator("[data-albums-spotlight]");
    await expect(spotlight).toHaveCount(1);

    // Same as album wall: first book in data order (page does not sort or pick another)
    const firstId = await page.locator(ALBUMS.item).first().getAttribute("data-album-item");
    expect(firstId, "First album on gallery wall must have id").toBeTruthy();
    await expect(spotlight).toHaveAttribute("data-albums-spotlight", firstId!);

    // Exactly 3 mosaic tiles; two thumbnails + one hero all use site thumbnail URLs (not image host originals)
    const images = spotlight.locator(".albums-spotlight__image");
    await expect(images).toHaveCount(3);
    for (const src of await images.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("src") ?? ""),
    )) {
        expect(src, "Mosaic must use thumbnails not originals").toMatch(THUMB);
    }

    await expect(spotlight.locator(".albums-spotlight__mosaic")).toHaveAttribute(
        "href",
        `/albums/${firstId}/`,
    );
    await expect(spotlight.locator(`a[href="/albums/${firstId}/"]`)).toHaveCount(2);
});

test("Detail links generated by page language: English page does not fall back to Chinese, Chinese page does not fall back", async ({
    page,
}) => {
    const readLinks = async (url: string) => {
        await stubImages(page);
        const response = await page.goto(url, { waitUntil: "load" });
        expect(response?.status(), `GET ${url}`).toBe(200);
        return {
            cards: await page.locator(ALBUMS.item).evaluateAll((nodes) =>
                nodes.map((node) => ({
                    id: node.getAttribute("data-album-item") ?? "",
                    href: node.getAttribute("href") ?? "",
                })),
            ),
            spotlight: await page
                .locator("[data-albums-spotlight] .albums-spotlight__mosaic")
                .getAttribute("href"),
        };
    };

    const en = await readLinks(ALBUMS.en);
    expect(en.cards.length, "English gallery wall must not be empty").toBeGreaterThan(0);
    for (const card of en.cards) {
        expect(card.href, `${card.id}: English album cards must point to /en/albums/`).toMatch(
            /^\/en\/albums\//,
        );
        expect(
            card.href,
            `${card.id}: English album cards must not fall back to /albums/`,
        ).not.toMatch(/^\/albums\//);
    }
    expect(en.spotlight, "English spotlight must point to /en/albums/").toMatch(/^\/en\/albums\//);
    expect(en.spotlight, "English spotlight must not fall back to /albums/").not.toMatch(
        /^\/albums\//,
    );

    const zh = await readLinks(ALBUMS.url);
    expect(zh.cards.length, "Chinese gallery wall must not be empty").toBeGreaterThan(0);
    for (const card of zh.cards) {
        expect(card.href, `${card.id}: Chinese album cards must point to /albums/`).toMatch(
            /^\/albums\//,
        );
        expect(card.href, `${card.id}: Chinese album cards must not contain /en/`).not.toContain(
            "/en/",
        );
    }
    expect(zh.spotlight, "Chinese spotlight must point to /albums/").toMatch(/^\/albums\//);
    expect(zh.spotlight, "Chinese spotlight must not contain /en/").not.toContain("/en/");
});

/* ───────────────────────── 2. ZH/EN Same Source ───────────────────────── */

test("ZH/EN pages same source: status / album count / photo count / location count consistent, EN page h1 is English", async ({
    page,
}) => {
    const read = async (url: string) => {
        await stubImages(page);
        await page.goto(url, { waitUntil: "load" });
        const shell = page.locator(ALBUMS.shell);
        return {
            status: await shell.getAttribute(ALBUMS.status),
            total: await shell.getAttribute(ALBUMS.total),
            photos: await shell.getAttribute(ALBUMS.photos),
            places: await shell.getAttribute(ALBUMS.places),
            h1: (await page.locator(`${ALBUMS.shell} h1`).innerText()).trim(),
        };
    };

    const zh = await read(ALBUMS.url);
    const en = await read(ALBUMS.en);

    expect(zh.status, "Sample data should be ok").toBe("ok");
    expect(en.status, "Status inconsistent between EN and ZH").toEqual(zh.status);
    expect(en.total, "Album count inconsistent between EN and ZH").toEqual(zh.total);
    expect(en.photos, "Photo count inconsistent between EN and ZH").toEqual(zh.photos);
    expect(en.places, "Location count inconsistent between EN and ZH").toEqual(zh.places);
    expect(zh.h1).not.toEqual(en.h1);
    expect(en.h1).toMatch(/^[A-Za-z][A-Za-z\s&·]*$/);
    console.log(
        `[i18n] ${zh.h1} / ${en.h1} · albums ${zh.total} · photos ${zh.photos} · places ${zh.places}`,
    );
});

/* ───────────────────────── 3. h1 / Heading Hierarchy ───────────────────────── */

test("Exactly one h1; no heading level skipping (list page + detail page, bilingual)", async ({
    page,
}) => {
    for (const url of [ALBUMS.url, ALBUMS.en, DETAIL, DETAIL_EN]) {
        await stubImages(page);
        await page.goto(url, { waitUntil: "load" });
        const headings = await page.evaluate((sel) => {
            const root = document.querySelector(sel) ?? document;
            return {
                total1: document.querySelectorAll("h1").length,
                inShell: root.querySelectorAll("h1").length,
                levels: [...root.querySelectorAll("h1,h2,h3,h4,h5,h6")]
                    .filter((el) => el.getAttribute("aria-hidden") !== "true")
                    .map((el) => Number(el.tagName.slice(1))),
            };
        }, ALBUMS.shell);

        expect(headings.total1, `${url}: Page must have exactly 1 h1`).toBe(1);
        expect(headings.inShell, `${url}: h1 must reside in page main content`).toBe(1);

        let previous = 0;
        const skips: string[] = [];
        for (const level of headings.levels) {
            if (previous !== 0 && level > previous + 1) skips.push(`${previous} → ${level}`);
            previous = level;
        }
        expect(skips, `${url}: Heading hierarchy must be continuous`).toEqual([]);
        console.log(`[h1] ${url}: 1 h1, ${headings.levels.length} headings, 0 level skips`);
    }
});

/* ───────────────────────── 4. Data Order ───────────────────────── */

test("Page order = data order; remains unchanged after reload", async ({ page }) => {
    await stubImages(page);
    await page.goto(ALBUMS.url, { waitUntil: "load" });
    const order = await page
        .locator(ALBUMS.item)
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-album-item")));

    expect(order.length, "Gallery wall must not be empty").toBeGreaterThan(0);
    expect(new Set(order).size, "data-album-item must be unique").toBe(order.length);

    const shell = page.locator(ALBUMS.shell);
    const declared = Number(await shell.getAttribute(ALBUMS.total));
    expect(order.length, "data-albums-total must equal album count on wall").toBe(declared);

    // Detail page photo order also comes from data files: data-photo-index must be in 0..n-1 order
    const detailOrder = await (async () => {
        await page.goto(DETAIL, { waitUntil: "load" });
        return page
            .locator(GRID.item)
            .evaluateAll((nodes) =>
                nodes.map((node) => Number(node.getAttribute("data-photo-index"))),
            );
    })();
    expect(detailOrder, "Photo order must follow data order").toEqual(
        detailOrder.map((_, index) => index),
    );

    await page.goto(ALBUMS.url, { waitUntil: "load" });
    await page.reload({ waitUntil: "load" });
    const again = await page
        .locator(ALBUMS.item)
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-album-item")));
    expect(again, "Two loads must have identical order").toEqual(order);

    console.log(
        `[order] ${order.length} albums · detail ${detailOrder.length} photos · order unchanged after reload`,
    );
});

/* ───────────────────────── 4b. Location Filter (Reuse GalleryFilter) ───────────────────────── */

test('Location filter: selecting a location shows only local albums; selecting "All" restores all', async ({
    page,
}) => {
    await stubImages(page);
    await page.goto(ALBUMS.url, { waitUntil: "load" });

    const cards = page.locator(ALBUMS.item);
    const total = await cards.count();
    expect(total).toBeGreaterThan(1);

    // Each filter button corresponds to a set of cards; assert that "displayed cards' data-tags all contain this location"
    const labels = await page
        .locator(".filter-tag")
        .evaluateAll((nodes) =>
            nodes.map((node) => node.getAttribute("data-tag") ?? "").filter((tag) => tag !== "all"),
        );
    expect(labels.length, 'Location filter button must not be only "All"').toBeGreaterThan(0);

    for (const label of labels) {
        await page.locator(`.filter-tag[data-tag="${label}"]`).click();
        const visible = await page
            .locator(ALBUMS.item)
            .evaluateAll((nodes) =>
                nodes
                    .filter((node) => (node as HTMLElement).offsetParent !== null)
                    .map((node) => (node.getAttribute("data-tags") ?? "").split(",")),
            );
        expect(visible.length, `${label}: Filter result must not be empty`).toBeGreaterThan(0);
        expect(
            visible.every((tags) => tags.includes(label)),
            `${label}: Filter returned albums from other cities`,
        ).toBe(true);
        console.log(`[filter] ${label}: ${visible.length}/${total} albums`);
    }

    await page.locator('.filter-tag[data-tag="all"]').click();
    const back = await page
        .locator(ALBUMS.item)
        .evaluateAll(
            (nodes) => nodes.filter((node) => (node as HTMLElement).offsetParent !== null).length,
        );
    expect(back, 'Clicking "All" again must show everything').toBe(total);
});

/* ───────────────────────── 5. Thumbnail / Original Image Separation (Core) ───────────────────────── */

test("Thumbnail and original image separation: quantity reconciliation + mutually exclusive URL patterns", async ({
    page,
}) => {
    await openPage(page, DETAIL, "light");

    const grid = page.locator(GRID.container);
    const declared = Number(await grid.getAttribute("data-album-photo-count"));

    const photos = await page.locator(GRID.item).evaluateAll((nodes) =>
        nodes.map((node) => ({
            href: node.getAttribute("href") ?? "",
            src: node.querySelector("img")?.getAttribute("src") ?? "",
            alt: node.querySelector("img")?.getAttribute("alt") ?? "",
            caption: node.getAttribute("data-caption") ?? "",
            path: node.getAttribute("data-photo-path") ?? "",
        })),
    );

    expect(photos.length, "Photo count must not be 0").toBeGreaterThan(0);
    expect(photos.length, "a[href] count must equal photos.length").toBe(declared);
    expect(await page.locator(GRID.image).count(), "img[src] count must equal photos.length").toBe(
        declared,
    );

    for (const photo of photos) {
        expect(photo.href, `${photo.path}: Original must be image-host URL`).toMatch(ORIGINAL);
        expect(photo.href, `${photo.path}: Original must not have width parameter`).not.toMatch(
            THUMB,
        );
        const thumb = THUMB.exec(photo.src);
        expect(thumb, `${photo.path}: Thumbnail must be site /cdn-cgi/image URL`).not.toBeNull();
        expect(thumb?.[1], `${photo.path}: Thumbnail width must be 640`).toBe("640");
        expect(photo.href, `${photo.path}: Thumbnail and original cannot be same URL`).not.toEqual(
            photo.src,
        );
        // Image host key appears on both sides: these are two sizes of the same source, not two different images
        expect(photo.href).toContain(photo.path);
        expect(photo.src).toContain(photo.path);
        // alt / lightbox descriptions must be provided (empty alt on images with content is an a11y defect)
        expect(photo.alt.length, `${photo.path}: Missing alt`).toBeGreaterThan(0);
        expect(photo.caption, `${photo.path}: Lightbox caption missing`).toEqual(photo.alt);
    }

    const distinct = new Set(photos.map((photo) => photo.href));
    expect(distinct.size, "Original URL must be unique (same image must not appear twice)").toBe(
        photos.length,
    );

    // Thumbnail quantity reconciliation: every img src in the grid must be a 640w thumbnail (excluding og:image in page header)
    const gridHtml = await page.locator(GRID.container).innerHTML();
    const thumbHits = gridHtml.match(/cdn-cgi\/image\/width=640/g) ?? [];
    expect(thumbHits.length, "Grid must contain exactly N 640-wide thumbnails").toBe(declared);

    console.log(
        `[split] ${declared} images: ${thumbHits.length} thumbnails (width=640) · ${distinct.size} originals (image host, no width)`,
    );
});

/* ───────────────────────── 6. Three Viewport Column Counts (Core) ───────────────────────── */

test("Three viewport column counts: 390 → 1, 768 → 2, 1440 → 3 (list page + detail page)", async ({
    page,
}) => {
    const expected: Record<number, number> = { 390: 1, 768: 2, 1440: 3 };

    for (const width of VIEWPORTS) {
        await openPage(page, ALBUMS.url, "light", width);
        const wall = await page.locator(ALBUMS.wall).evaluate((node) => {
            const style = getComputedStyle(node);
            return {
                display: style.display,
                tracks: style.gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length,
                value: style.gridTemplateColumns,
            };
        });
        expect(wall.display, `${width}px: Album wall must be grid`).toBe("grid");
        expect(wall.tracks, `${width}px: Album wall column count`).toBe(expected[width]);

        await openPage(page, DETAIL, "light", width);
        /* M8-3b: Change detail page from multi-column masonry to a grid matching the index page's scale,
           Column count is therefore determined by grid-template-columns, not column-count. */
        const grid = await page.locator(GRID.container).evaluate((node) => {
            const style = getComputedStyle(node);
            return {
                display: style.display,
                tracks: style.gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length,
                value: style.gridTemplateColumns,
            };
        });
        expect(grid.display, `${width}px: Photo grid must be grid`).toBe("grid");
        expect(grid.tracks, `${width}px: Photo grid column count (${grid.value})`).toBe(
            expected[width],
        );

        console.log(
            `[columns] ${width}px → wall ${wall.tracks} columns (${wall.value}) · photos ${grid.tracks} columns (${grid.value})`,
        );
    }
});

/* ───────────────────────── 7. Lightbox Reuse (Core) ───────────────────────── */

test("Lightbox: click to show original image; Esc to close and return focus to the clicked item", async ({
    page,
}) => {
    await openPage(page, DETAIL, "light");

    const first = page.locator(GRID.item).first();
    const original = await first.getAttribute("href");
    expect(original, "Photos must have original image URL").not.toBeNull();

    await first.focus();
    await expect(first).toBeFocused();
    await first.click();

    const container = page.locator(".fancybox__container");
    await expect(container).toBeVisible({ timeout: 10_000 });

    // Lightbox must load the original image (image host URL without width), not the thumbnail
    await expect
        .poll(
            async () =>
                page
                    .locator(".fancybox__container img")
                    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("src") ?? "")),
            { timeout: 10_000 },
        )
        .toContain(original as string);
    // Main view (f-panzoom__content) must be the original image; the bottom filmstrip intentionally reuses grid thumbnails (to save a download),
    // so "thumbnails appearing in the lightbox" is not a defect — the defect is the main view using a thumbnail.
    const mainSrcs = await page
        .locator(".fancybox__container .f-panzoom__content")
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("src") ?? ""));
    expect(mainSrcs.length, "Lightbox main view must have image").toBeGreaterThan(0);
    expect(
        mainSrcs.every((src) => ORIGINAL.test(src)),
        "Lightbox main view must all be image-host originals",
    ).toBe(true);
    expect(
        mainSrcs.some((src) => src === original),
        "Lightbox main view must be the exact original that was clicked",
    ).toBe(true);

    await page.keyboard.press("Escape");
    await expect(container).toHaveCount(0, { timeout: 10_000 });
    // Focus must return to the item that opened the lightbox: otherwise, keyboard/screen reader users lose their position on the body after closing
    await expect(
        first,
        "Focus must return to triggering photo after closing lightbox",
    ).toBeFocused();

    console.log(
        `[lightbox] open → main view ${mainSrcs.length} originals · Esc closes → focus back to a[data-photo-index="0"]`,
    );
});

/* ───────────────────────── 8. Horizontal Overflow ───────────────────────── */

test("overflow albums (light/dark × 390/768/1440, list page + detail page)", async ({ page }) => {
    for (const url of [ALBUMS.url, DETAIL]) {
        for (const theme of THEMES) {
            for (const width of VIEWPORTS) {
                await openPage(page, url, theme, width);
                const result = await page.evaluate(() => {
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
                        .slice(0, 8)
                        .map((el) => {
                            const rect = el.getBoundingClientRect();
                            return `${el.tagName.toLowerCase()} right=${Math.round(rect.right)} width=${Math.round(rect.width)} :: ${el.outerHTML.slice(0, 120)}`;
                        });
                    return {
                        scrollWidth: doc.scrollWidth,
                        clientWidth: doc.clientWidth,
                        offenders,
                    };
                });
                expect(
                    result.offenders,
                    `${url}@${width} (${theme}): out-of-bounds element`,
                ).toEqual([]);
                expect(
                    result.scrollWidth,
                    `${url}@${width} (${theme}): scrollWidth ${result.scrollWidth} > clientWidth ${result.clientWidth}`,
                ).toBeLessThanOrEqual(result.clientWidth + 1);
            }
        }
    }
});

/* ───────────────────────── 9. axe ───────────────────────── */

type AxeNode = { target: unknown[]; html: string; summary?: string };
type AxeViolation = { id: string; impact: string | null; help: string; nodes: AxeNode[] };

async function runAxe(page: Page, contextSelector?: string) {
    await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(async (selector) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const axe = (window as any).axe;
        const map = (list: AxeViolation[]) =>
            list.map((v) => ({
                id: v.id,
                impact: v.impact,
                help: v.help,
                nodes: v.nodes.map((n) => ({
                    target: n.target,
                    html: n.html.slice(0, 200),
                    summary: n.summary,
                })),
            }));
        const scope = selector ? document.querySelector(selector) : document;
        const result = (await axe.run(scope ?? document, {
            runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
            resultTypes: ["violations", "incomplete"],
        })) as { violations: AxeViolation[]; incomplete: AxeViolation[] };
        return { violations: map(result.violations), incomplete: map(result.incomplete) };
    }, contextSelector);
}

for (const theme of THEMES) {
    test(`axe albums ${theme} (list page + detail page)`, async ({ page }) => {
        for (const url of [ALBUMS.url, DETAIL]) {
            await openPage(page, url, theme);
            // Theme transition must settle, otherwise axe captures interpolated intermediate colors (false red)
            await page.addStyleTag({
                content: `${ALBUMS.shell} * { transition: none !important; }`,
            });
            const { violations, incomplete } = await runAxe(page, ALBUMS.shell);
            const serious = violations.filter(
                (v) => v.impact === "serious" || v.impact === "critical",
            );
            expect(
                serious.map((v) => `${v.id} (${v.impact}) ${v.nodes[0]?.target ?? ""}`),
                `${url} ${theme}: serious/critical`,
            ).toEqual([]);
            expect(
                incomplete.map((v) => `${v.id} ${v.nodes[0]?.target ?? ""}`),
                `${url} ${theme}: incomplete`,
            ).toEqual([]);
            console.log(
                `[axe] ${url} ${theme}: violations=${violations.length} incomplete=${incomplete.length}`,
            );
        }
    });
}

/* ───────────────────────── 10. Navigation ───────────────────────── */

test("Navigation: album entry exists, no overflow, clickable", async ({ page }) => {
    for (const width of [390, 1440] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/", { waitUntil: "load" });
        await page.locator("#nav-menu-btn").click();
        const nav = page.locator("#nav-dropdown");
        await expect(nav).toBeVisible();

        const link = nav.locator('a[href="/albums/"]');
        await expect(link, `${width}px: Nav missing album entry`).toHaveCount(1);
        const box = await link.boundingBox();
        expect(box, `${width}px: Album entry lacks layout box`).not.toBeNull();
        const overflow = await nav.evaluate(
            (el) => el.getBoundingClientRect().right - document.documentElement.clientWidth,
        );
        expect(overflow, `${width}px: Nav panel overflow`).toBeLessThanOrEqual(1);

        await stubImages(page);
        await link.click();
        await page.waitForURL("**/albums/");
        await expect(page.locator(ALBUMS.shell)).toHaveCount(1);
        console.log(`[nav] ${width}px: albums entry clickable → ${page.url()}`);
    }
});

/* ───────────────────────── 11. Empty Data (Real Build) ───────────────────────── */

test("Empty data buildable: real build produces empty state, routes still 200", async ({
    page,
}) => {
    test.setTimeout(900_000);
    const astroBin = path.join(ROOT, "node_modules/.bin/astro");

    rmSync(EMPTY_OUT_DIR, { recursive: true, force: true });
    execFileSync(astroBin, ["build", "--outDir", EMPTY_OUT_DIR], {
        cwd: ROOT,
        env: { ...process.env, PUBLIC_ALBUMS_STATE: "empty" },
        stdio: "pipe",
    });

    const server = await startStaticServer(EMPTY_OUT_DIR, EMPTY_PORT);
    try {
        await stubImages(page);
        const response = await page.goto(`${server.origin}${ALBUMS.url}`, { waitUntil: "load" });
        expect(response?.status(), "Empty state must also return 200").toBe(200);
        await expect(page.locator(ALBUMS.shell)).toHaveAttribute(ALBUMS.status, "empty");
        await expect(page.locator("[data-albums-empty]")).toBeVisible();
        await expect(page.locator(ALBUMS.item)).toHaveCount(0);
        // Page header still present: empty state is page state, not an error
        await expect(page.locator(`${ALBUMS.shell} h1`)).toHaveCount(1);
        console.log("[empty] isolated build: empty state, 0 albums, page header kept, route 200");
    } finally {
        await server.close();
    }
});

/* ───────────────────────── 12. Evidence Screenshots ───────────────────────── */

test("Evidence screenshots: list page light/dark 1440 + light 390, detail page + lightbox open", async ({
    page,
}) => {
    if (!existsSync(EVIDENCE_DIR)) mkdirSync(EVIDENCE_DIR, { recursive: true });
    const shots = [
        {
            url: ALBUMS.url,
            theme: "light" as Theme,
            width: 1440,
            name: "albums-wall-light-1440.png",
        },
        { url: ALBUMS.url, theme: "dark" as Theme, width: 1440, name: "albums-wall-dark-1440.png" },
        { url: ALBUMS.url, theme: "light" as Theme, width: 390, name: "albums-wall-light-390.png" },
        { url: DETAIL, theme: "light" as Theme, width: 1440, name: "album-detail-light-1440.png" },
        { url: DETAIL, theme: "light" as Theme, width: 390, name: "album-detail-light-390.png" },
    ];
    for (const shot of shots) {
        await openPage(page, shot.url, shot.theme, shot.width);
        await page.screenshot({ path: path.join(EVIDENCE_DIR, shot.name), fullPage: true });
    }

    // Lightbox open also captured: lightbox is reused component, no visual baseline, relies on this image for review
    await openPage(page, DETAIL, "light", 1440);
    await page.locator(GRID.item).first().click();
    await expect(page.locator(".fancybox__container")).toBeVisible({ timeout: 10_000 });
    await page.screenshot({
        path: path.join(EVIDENCE_DIR, "album-lightbox-open-1440.png"),
        fullPage: false,
    });

    console.log(`[evidence] ${shots.length + 1} screenshots → ${EVIDENCE_DIR}`);
});
