import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

/**
 * M8-3a Album index grid (initial album cut).
 * ------------------------------------------------------------------
 * Contract (`docs/governance/28-m8-card-split.md` §5.3 M8-3a):
 *  1. Columns: < 768 → 1 col · 768 → 2 cols · ≥ 1280 → 3 cols (**not auto-fill**;
 *  column count is determined by breakpoints, making the resulting number contractually significant).
 *  2. 375 / 768 / 1280 × light / dark: 0 horizontal overflow (verified via page scrollWidth and overflowing elements).
 *  3. Correct card count after filtering: clicking each location button must show cards where data-tags include that location;
 *  clicking "All" (reset) must restore all cards — filtering must not regress due to grid changes.
 *  card height unchanged (test with long title + long place name to prove truncation actually works, not just short data).
 *  Card height unchanged (stress-test with a long title + long place name to prove truncation is working, not that the data just happens to be short).
 *  5. Empty state: with an empty-data build (`PUBLIC_ALBUMS_STATE=empty`), `[data-albums-empty]` is visible,
 *  6. Evidence screenshots → `ALBUMS_BUILD=empty`.
 * Images all routed to 1×1 PNG: image host is external domain, this card proves layout not whether image host is up today.
 *  6. Evidence screenshot → `docs/_reviews/albums-grid/screens/`.
 *
 * All images route to 1×1 PNG: the image host is an external domain; this card proves the layout, not whether the image host is online today.
 */

const ROOT = process.cwd();
const VARIANT = process.env.ALBUMS_BUILD ?? "full"; // full | empty

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [375, 768, 1280] as const;
const COLUMNS: Record<number, number> = { 375: 1, 768: 2, 1280: 3 };
type Theme = (typeof THEMES)[number];

const URL_ALBUMS = "/albums/";
const WALL = "[data-albums-wall]";
const CARD = "[data-album-item]";
const FILTER = ".gallery-filter";
const TAG = ".filter-tag";

const SCREENS =
    process.env.ALBUMS_GRID_EVIDENCE_DIR ??
    path.resolve(ROOT, "test-results/reviews/albums-grid/screens");

const PIXEL = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwB/wFz0q1kAAAAASUVORK5CYII=",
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

async function openAlbums(page: Page, theme: Theme, width: number): Promise<void> {
    await page.setViewportSize({ width, height: 900 });
    await stubImages(page);
    const response = await page.goto(URL_ALBUMS, { waitUntil: "load" });
    expect(response?.status(), `GET ${URL_ALBUMS} @${width}`).toBe(200);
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

/** Grid + card geometry: column count, cover ratio, equal-height cards, whether filter bar overflows. */
async function gridReport(page: Page) {
    return page.evaluate(
        ({ wallSel, cardSel, filterSel }) => {
            const wall = document.querySelector(wallSel) as HTMLElement | null;
            const filter = document.querySelector(filterSel) as HTMLElement | null;
            const doc = document.documentElement;
            const cards = [...document.querySelectorAll(cardSel)] as HTMLElement[];
            const style = wall ? getComputedStyle(wall) : null;
            const ratios = cards.map((card) => {
                const cover = card.querySelector(".album-card__cover") as HTMLElement;
                const rect = cover.getBoundingClientRect();
                return rect.width / rect.height;
            });
            const heights = cards.map((card) => card.getBoundingClientRect().height);
            const namesBeyond = cards.filter((card) => {
                const name = card.querySelector(".album-card__name") as HTMLElement;
                return name.scrollWidth > name.clientWidth + 1;
            }).length;
            return {
                display: style?.display ?? null,
                tracks: style
                    ? style.gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length
                    : 0,
                columns: style?.gridTemplateColumns ?? "",
                gap: style?.gap ?? "",
                cards: cards.length,
                ratioMin: ratios.length ? Math.min(...ratios) : 0,
                ratioMax: ratios.length ? Math.max(...ratios) : 0,
                heightMin: heights.length ? Math.min(...heights) : 0,
                heightMax: heights.length ? Math.max(...heights) : 0,
                namesBeyond,
                filterRect: filter ? filter.getBoundingClientRect().toJSON() : null,
                clientWidth: doc.clientWidth,
            };
        },
        { wallSel: WALL, cardSel: CARD, filterSel: FILTER },
    );
}

/* ───────────────────────── 1. Column count + geometry + overflow (dual-theme × three viewports) ───────────────────────── */

for (const theme of THEMES) {
    test(`Grid contract ${theme}: 375 → 1, 768 → 2, 1280 → 3 columns, 0 horizontal overflow`, async ({
        page,
    }) => {
        for (const width of VIEWPORTS) {
            await openAlbums(page, theme, width);
            const grid = await gridReport(page);
            const over = await overflowReport(page);

            expect(grid.display, `${width}px (${theme}): Album wall must be grid`).toBe("grid");
            expect(grid.tracks, `${width}px (${theme}): Column count (${grid.columns})`).toBe(
                COLUMNS[width],
            );
            expect(grid.cards, `${width}px (${theme}): Card count must not be 0`).toBeGreaterThan(
                0,
            );

            // Cover 4:3 ratio lock: ratio unchanged at any column count
            expect(
                grid.ratioMin,
                `${width}px (${theme}): Cover aspect ratio too small`,
            ).toBeGreaterThan(1.28);
            expect(
                grid.ratioMax,
                `${width}px (${theme}): Cover aspect ratio too large`,
            ).toBeLessThan(1.38);

            // Card height lock: all cards on same wall equal height (row height 1fr + cards fill)
            expect(
                grid.heightMax - grid.heightMin,
                `${width}px (${theme}): Cards not equal height ${grid.heightMin}–${grid.heightMax}`,
            ).toBeLessThanOrEqual(1);

            // Filter bar fully within viewport (no horizontal overflow)
            expect(grid.filterRect, `${width}px (${theme}): Filter bar missing`).not.toBeNull();
            const box = grid.filterRect!;
            expect(
                box.x,
                `${width}px (${theme}): Filter bar overflow left ${box.x}`,
            ).toBeGreaterThanOrEqual(-1);
            expect(
                box.x + box.width,
                `${width}px (${theme}): Filter bar overflow right ${Math.round(box.x + box.width)} > ${grid.clientWidth}`,
            ).toBeLessThanOrEqual(grid.clientWidth + 1);

            // 0 horizontal overflow: whole page + per-element both ways
            expect(over.offenders, `${width}px (${theme}): out-of-bounds element`).toEqual([]);
            expect(
                over.scrollWidth,
                `${width}px (${theme}): scrollWidth ${over.scrollWidth} > clientWidth ${over.clientWidth}`,
            ).toBeLessThanOrEqual(over.clientWidth + 1);

            console.log(
                `[grid] ${theme} ${width}px → ${grid.tracks} columns · gap ${grid.gap} · ` +
                    `${grid.cards} cards · height ${Math.round(grid.heightMin)}–${Math.round(grid.heightMax)} · ` +
                    `ratio ${grid.ratioMin.toFixed(2)}–${grid.ratioMax.toFixed(2)} · scroll ${over.scrollWidth}/${over.clientWidth}`,
            );
        }
    });
}

/* ───────────────────────── 2. Filter (counts must match across three viewports) ───────────────────────── */

for (const width of VIEWPORTS) {
    test(`Filter @${width}: visible card count per location button = data-tags hit count, 'All' = reset`, async ({
        page,
    }) => {
        await openAlbums(page, "light", width);

        const cards = page.locator(CARD);
        const total = await cards.count();
        expect(total, "Sample data should have albums").toBeGreaterThan(1);

        // Expected values computed from DOM: no hard-coded numbers, assertions don't false-pass when data changes
        const expected = await cards.evaluateAll((nodes) =>
            Object.fromEntries(
                [...document.querySelectorAll(".filter-tag")]
                    .map((btn) => btn.getAttribute("data-tag") ?? "")
                    .filter((tag) => tag !== "all")
                    .map((tag) => [
                        tag,
                        nodes.filter((node) =>
                            (node.getAttribute("data-tags") ?? "").split(",").includes(tag),
                        ).length,
                    ]),
            ),
        );
        const tags = Object.keys(expected);
        expect(tags.length, 'Filter buttons must not be only "All"').toBeGreaterThan(0);

        const visibleCount = () =>
            cards.evaluateAll(
                (nodes) => nodes.filter((node) => node.getBoundingClientRect().height > 0).length,
            );

        for (const tag of tags) {
            await page.locator(`${TAG}[data-tag="${tag}"]`).click();
            await expect(page.locator(`${TAG}[data-tag="${tag}"]`)).toHaveAttribute(
                "aria-pressed",
                "true",
            );
            expect(await visibleCount(), `${tag}: Card count after filter`).toBe(expected[tag]);

            // After filtering, grid column count unchanged, still 0 overflow (column count determined by CSS, not JS)
            const grid = await gridReport(page);
            expect(
                grid.tracks,
                `${tag} @${width}: Grid column count must not be changed by filter`,
            ).toBe(COLUMNS[width]);
            const over = await overflowReport(page);
            expect(
                over.offenders,
                `${tag} @${width}: Out-of-bounds elements appear after filter`,
            ).toEqual([]);
            expect(over.scrollWidth).toBeLessThanOrEqual(over.clientWidth + 1);

            console.log(`[filter] @${width} ${tag}: ${expected[tag]}/${total} cards`);
        }

        // 'All' = reset button: no new control, clicking 'All' again resets
        await page.locator(`${TAG}[data-tag="all"]`).click();
        await expect(page.locator(`${TAG}[data-tag="all"]`)).toHaveAttribute(
            "aria-pressed",
            "true",
        );
        expect(await visibleCount(), 'Clicking "All" must restore all (reset)').toBe(total);
    });
}

/* ───────────────────────── 3. Truncation stability (long titles + long place names) ───────────────────────── */

test("Long title / long place name: 2 lines + 1 line truncation, card height unchanged and does not break the grid.", async ({
    page,
}) => {
    for (const width of VIEWPORTS) {
        await openAlbums(page, "light", width);
        const before = await gridReport(page);

        // Change the first card to extreme content: long album name + long place name + long description (not in data, so modify DOM on site).
        await page
            .locator(CARD)
            .first()
            .evaluate((card) => {
                const name = card.querySelector(".album-card__name")!;
                name.textContent =
                    "Lingyin Temple and North Peak cableway, West Lake, Hangzhou (2024 National Day telephoto street sweep)";
                const place = card.querySelector(".album-card__place-text");
                if (place)
                    place.textContent =
                        "A deliberately long location line used by the truncation fixture";
                const desc = card.querySelector(".album-card__desc");
                if (desc) {
                    desc.textContent =
                        "This paragraph only exists to push the caption into two-line clamping, proving long copy never grows the card.".repeat(
                            3,
                        );
                }
            });

        const after = await gridReport(page);

        // Title 2-line truncation: no horizontal scrolling inside the box, and height does not exceed 2 lines.
        const name = await page
            .locator(CARD)
            .first()
            .locator(".album-card__name")
            .evaluate((el) => {
                const line = parseFloat(getComputedStyle(el).lineHeight);
                return {
                    h: el.getBoundingClientRect().height,
                    scrollW: el.scrollWidth,
                    clientW: el.clientWidth,
                    line,
                };
            });
        expect(name.scrollW, `${width}px: Long title overflows card width`).toBeLessThanOrEqual(
            name.clientW + 1,
        );
        expect(name.h, `${width}px: Long title exceeds 2 lines (${name.h}px)`).toBeLessThanOrEqual(
            name.line * 2 + 1,
        );

        // Meta information locked in one line: location is omitted, no line break, no overflow.
        const meta = await page
            .locator(CARD)
            .first()
            .locator(".album-card__meta")
            .evaluate((el) => ({
                h: el.getBoundingClientRect().height,
                scrollW: el.scrollWidth,
                clientW: el.clientWidth,
            }));
        expect(meta.h, `${width}px: Meta wraps`).toBeLessThanOrEqual(24);
        expect(meta.scrollW, `${width}px: Meta overflows`).toBeLessThanOrEqual(meta.clientW + 1);

        // Card height remains locked (equal height), and the wall does not widen/overflow due to long text.
        expect(
            after.heightMax - after.heightMin,
            `${width}px: Cards unequal height after long text ${after.heightMin}–${after.heightMax}`,
        ).toBeLessThanOrEqual(1);
        const over = await overflowReport(page);
        expect(over.offenders, `${width}px: Long text causes horizontal overflow`).toEqual([]);
        expect(over.scrollWidth).toBeLessThanOrEqual(over.clientWidth + 1);

        console.log(
            `[clamp] ${width}px: title ${Math.round(name.h)}px / meta ${Math.round(meta.h)}px · ` +
                `cards ${Math.round(before.heightMin)}–${Math.round(before.heightMax)} → ${Math.round(after.heightMin)}–${Math.round(after.heightMax)}`,
        );
    }
});

/* ───────────────────────── 4. Empty state (run only on empty-state artifact) ───────────────────────── */

test(`Empty state: 0 cards, empty-state copy visible, header retained (ALBUMS_BUILD=${VARIANT})`, async ({
    page,
}) => {
    test.skip(
        VARIANT !== "empty",
        "this case runs only on the empty-data build (ALBUMS_BUILD=empty)",
    );

    await openAlbums(page, "light", 1280);
    await expect(page.locator("[data-albums-status]")).toHaveAttribute(
        "data-albums-status",
        "empty",
    );
    await expect(page.locator("[data-albums-empty]")).toBeVisible();
    await expect(page.locator(CARD)).toHaveCount(0);
    await expect(page.locator(WALL)).toHaveCount(0);
    // Empty state is a page state, not an error: header / h1 must remain
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator(FILTER)).toHaveCount(0);

    const over = await overflowReport(page);
    expect(over.offenders, "Empty state: out-of-bounds elements").toEqual([]);
    expect(over.scrollWidth).toBeLessThanOrEqual(over.clientWidth + 1);

    mkdirSync(SCREENS, { recursive: true });
    await page.screenshot({
        path: path.join(SCREENS, "albums-empty-light-1280.png"),
        fullPage: true,
    });

    console.log("[empty] 0 cards · empty state visible · h1 kept · 0 overflow");
});

test("Non-empty guard: empty state does not appear in non-empty builds", async ({ page }) => {
    test.skip(VARIANT !== "full", "runs only on the regular build");
    await openAlbums(page, "light", 1280);
    await expect(page.locator("[data-albums-status]")).toHaveAttribute("data-albums-status", "ok");
    await expect(page.locator("[data-albums-empty]")).toHaveCount(0);
    await expect(page.locator(CARD).first()).toBeVisible();
});

/* ───────────────────────── 5. Evidence screenshots ───────────────────────── */

test("Evidence screenshots: 375 / 768 / 1280 × light / dark → docs/_reviews/albums-grid/screens/", async ({
    page,
}) => {
    test.skip(
        VARIANT !== "full",
        "screenshots run only on the regular build (empty state has its own)",
    );
    mkdirSync(SCREENS, { recursive: true });
    let shots = 0;
    for (const theme of THEMES) {
        for (const width of VIEWPORTS) {
            await openAlbums(page, theme, width);
            await page.screenshot({
                path: path.join(SCREENS, `albums-${theme}-${width}.png`),
                fullPage: true,
            });
            shots += 1;
        }
    }
    console.log(`[evidence] ${shots} screenshots → ${SCREENS}`);
});
