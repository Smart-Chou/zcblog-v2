import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * M8-3c album lightbox (album third cut)
 * ------------------------------------------------------------------
 * Contract (`docs/governance/28-m8-card-split.md` §5.3 M8-3c):
 *  1. Desktop (1440): lightbox centered, max viewport 92%; bottom thumbnail bar horizontally scrollable.
 *  2. Mobile (390): full-screen sheet (image edge-to-edge, overlay uses theme background, no arrow floating indicators).
 *  3. Keyboard: ←/→ navigate, Esc close; Tab focus trap; focus returns to clicked image on close.
 *  4. Semantics: `role=dialog` + `aria-modal=true` + readable title (updates on image change).
 *  5. reduced-motion: 0 running animations inside lightbox (same criteria as M7 modal).
 *  6. Touch: mobile swipe left/right to navigate (real CDP touch sequence, not mouse simulation).
 *  7. 0 horizontal overflow (1440 / 390, lightbox open).
 * 8. axe light/dark: serious/critical = 0.
 * 9. Evidence screenshots → `docs/_reviews/albums-lightbox/screens/`.
 *
 * Images are all routed to 1600×1200 SVG: lightbox uses "contain at original aspect ratio",
 * a box measured with a 1×1 PNG is only 1px, which means nothing was tested.
 */

const ROOT = process.cwd();
const DETAIL = "/albums/shenzhen_feng-huang-shan/";
const GRID = "[data-album-grid]";
const ITEM = ".album-grid__item";
const TOTAL = 12;
const DIALOG = "dialog.fancybox__dialog";
const READY = ".fancybox__container.is-ready";

const SCREENS =
    process.env.ALBUMS_LIGHTBOX_EVIDENCE_DIR ??
    path.resolve(ROOT, "test-results/reviews/albums-lightbox/screens");
const AXE_SOURCE = readFileSync(path.join(ROOT, "node_modules/axe-core/axe.min.js"), "utf8");

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="1600" height="1200" fill="#c1440e"/></svg>`;

type Theme = "light" | "dark";

async function stubImages(page: Page): Promise<void> {
    await page.route("https://marxchou.com/cdn-cgi/image/**", (route) =>
        route.fulfill({ status: 200, contentType: "image/svg+xml", body: SVG }),
    );
    await page.route("https://pic-api.marxchou.com/**", (route) =>
        route.fulfill({ status: 200, contentType: "image/svg+xml", body: SVG }),
    );
}

async function openDetail(
    page: Page,
    theme: Theme = "light",
    width = 1440,
    height = 900,
): Promise<void> {
    await page.setViewportSize({ width, height });
    await stubImages(page);
    const response = await page.goto(DETAIL, { waitUntil: "load" });
    expect(response?.status(), `GET ${DETAIL}`).toBe(200);
    await page.evaluate((value) => {
        document.documentElement.setAttribute("data-theme", value);
    }, theme);
    await page.evaluate(async () => {
        await document.fonts.ready;
    });
    // Lightbox is async import + bind: script positions itself, more reliable than sleep
    await page.locator(`${GRID}[data-lightbox-ready="1"]`).waitFor({ timeout: 15_000 });
}

async function openLightbox(page: Page, index = 0): Promise<void> {
    const item = page.locator(ITEM).nth(index);
    await item.scrollIntoViewIfNeeded();
    await item.click();
    await page.locator(READY).waitFor({ timeout: 15_000 });
    expect(
        page.url(),
        "Clicking thumbnail must not navigate away; lightbox must take over",
    ).toContain(DETAIL);
    await expect
        .poll(
            async () =>
                page
                    .locator(".fancybox__slide.is-selected .f-panzoom__content")
                    .first()
                    .evaluate(
                        (el) =>
                            (el as HTMLImageElement).complete &&
                            (el as HTMLImageElement).naturalWidth > 0,
                    ),
            { timeout: 10_000 },
        )
        .toBe(true);
}

const counter = (page: Page) =>
    page
        .locator(".fancybox--album .f-counter")
        .innerText()
        .then((text) => text.replace(/\s+/g, ""));

const ariaLabel = (page: Page) => page.locator(DIALOG).getAttribute("aria-label");

/** Lightbox geometry: viewport, dialog, selected image, slide box, thumbnail strip. */
function geometry(page: Page) {
    return page.evaluate(() => {
        const rect = (el: Element | null) => {
            if (!el) return null;
            const box = el.getBoundingClientRect();
            return {
                x: box.x,
                y: box.y,
                width: box.width,
                height: box.height,
                right: box.right,
                bottom: box.bottom,
                centerX: box.x + box.width / 2,
                centerY: box.y + box.height / 2,
            };
        };
        const dialog = document.querySelector("dialog.fancybox__dialog");
        const container = document.querySelector(".fancybox--album");
        const slide = document.querySelector(".fancybox__slide.is-selected");
        const image = slide?.querySelector(".f-panzoom__content") ?? null;
        const caption = slide?.querySelector(".f-caption") ?? null;
        const thumbs = document.querySelector(".fancybox__thumbs");
        const viewport = document.querySelector(".f-thumbs__viewport");
        const selected = viewport?.querySelector(".f-thumbs__slide.is-selected") ?? null;
        // "92% viewport" is the box ceiling; the image must be **as large as possible** within that ceiling (contain to the limit),
        // so compute an expected size from the slide content box and verify pixel-by-pixel.
        let expectFit: { width: number; height: number } | null = null;
        let slidePadding: number[] = [];
        if (slide && image) {
            const cs = getComputedStyle(slide);
            const padY = parseFloat(cs.paddingTop);
            const padX = parseFloat(cs.paddingLeft);
            slidePadding = [padY, padX];
            const box = slide.getBoundingClientRect();
            const captionHeight = caption ? caption.getBoundingClientRect().height : 0;
            const availW = box.width - padX * 2;
            const availH = box.height - padY * 2 - captionHeight;
            const natural = image as HTMLImageElement;
            const scale = Math.min(availW / natural.naturalWidth, availH / natural.naturalHeight);
            expectFit = {
                width: natural.naturalWidth * scale,
                height: natural.naturalHeight * scale,
            };
        }
        // "Image + caption" as a whole is vertically centered (centering the image alone would push the caption onto the image, making it invisible)
        const figure = (() => {
            const img = rect(image);
            const cap = rect(caption);
            if (!img) return null;
            const top = img.y;
            const bottom = cap ? Math.max(img.bottom, cap.bottom) : img.bottom;
            return { y: top, bottom, height: bottom - top, centerY: (top + bottom) / 2 };
        })();
        return {
            viewport: { width: window.innerWidth, height: window.innerHeight },
            docClient: {
                width: document.documentElement.clientWidth,
                height: document.documentElement.clientHeight,
            },
            dialog: rect(dialog),
            container: rect(container),
            slide: rect(slide),
            image: rect(image),
            expectFit,
            figure,
            caption: rect(caption),
            imageRatio: image
                ? (image as HTMLImageElement).naturalWidth /
                  (image as HTMLImageElement).naturalHeight
                : 0,
            slidePadding,
            thumbs: rect(thumbs),
            thumbsScroll: viewport
                ? {
                      overflowX: getComputedStyle(viewport).overflowX,
                      scrollWidth: viewport.scrollWidth,
                      clientWidth: viewport.clientWidth,
                      scrollLeft: viewport.scrollLeft,
                  }
                : null,
            thumbCount: document.querySelectorAll(".f-thumbs__slide").length,
            selectedThumb: rect(selected),
            arrowDisplay: Array.from(document.querySelectorAll(".f-button.is-arrow")).map(
                (el) => getComputedStyle(el).display,
            ),
            backdropColor: getComputedStyle(document.querySelector(".fancybox__backdrop")!)
                .backgroundColor,
            docOverflow: {
                scrollWidth: document.documentElement.scrollWidth,
                clientWidth: document.documentElement.clientWidth,
            },
            dialogOverflow: dialog
                ? { scrollWidth: dialog.scrollWidth, clientWidth: dialog.clientWidth }
                : null,
        };
    });
}

/* ───────────────────── 1. Desktop: 92% centered + bottom thumbnail strip ───────────────────── */

test("1440 · Open: image ≤92% viewport and centered · bottom thumbnail strip horizontally scrollable", async ({
    page,
}) => {
    await openDetail(page, "light", 1440, 900);
    await openLightbox(page, 0);
    const geo = await geometry(page);
    const image = geo.image!;

    // 92%: neither width nor height exceeds bounds (±1px sub-pixel)
    expect(image.width, "Lightbox image width ≤ 92vw").toBeLessThanOrEqual(
        geo.viewport.width * 0.92 + 1,
    );
    expect(image.height, "Lightbox image height ≤ 92vh").toBeLessThanOrEqual(
        geo.viewport.height * 0.92 + 1,
    );
    // but cannot be a small image: must push the "slide content box" to the limit (contain limit size = expected size)
    expect(image.width, "Image width hits slide content box limit").toBeCloseTo(
        geo.expectFit!.width,
        0,
    );
    expect(image.height, "Image height hits slide content box limit").toBeCloseTo(
        geo.expectFit!.height,
        0,
    );
    // Original 4:3 must contain by ratio (not stretch)
    expect(Math.abs(image.width / image.height - 4 / 3)).toBeLessThan(0.02);

    // Centered: horizontally centered on the lightbox itself; vertically centered as the "image + caption" group within the carousel area
    expect(
        Math.abs(image.centerX - geo.dialog!.centerX),
        "Horizontally centered",
    ).toBeLessThanOrEqual(2);
    expect(
        Math.abs(geo.figure!.centerY - geo.slide!.centerY),
        "Image + caption group vertically centered",
    ).toBeLessThanOrEqual(2);

    // Thumbnail strip: at bottom, full-width, 12 items, native horizontal scroll
    expect(geo.thumbCount, "Thumbnail strip must list all 12 images").toBe(TOTAL);
    expect(
        geo.thumbs!.width,
        "Thumbnail strip full-width (same width as lightbox)",
    ).toBeGreaterThan(geo.dialog!.width - 2);
    expect(geo.thumbs!.y, "Thumbnail strip below image").toBeGreaterThan(geo.slide!.bottom - 1);
    expect(geo.thumbs!.bottom, "Thumbnail strip does not exceed viewport").toBeLessThanOrEqual(
        geo.viewport.height + 1,
    );
    expect(geo.thumbsScroll!.overflowX, "Thumbnail strip horizontal scroll container").toBe("auto");

    // Semantics: role/aria-modal/readable title
    await expect(page.locator(DIALOG)).toHaveAttribute("role", "dialog");
    await expect(page.locator(DIALOG)).toHaveAttribute("aria-modal", "true");
    const label = await ariaLabel(page);
    expect(label, "Readable title must include photo description and location").toMatch(/1\/12$/);
    expect(label!.length, "Readable title must not be empty").toBeGreaterThan(4);

    // 0 horizontal overflow
    expect(geo.docOverflow.scrollWidth, "Document 0 horizontal overflow").toBeLessThanOrEqual(
        geo.docOverflow.clientWidth + 1,
    );
    expect(geo.dialogOverflow!.scrollWidth, "Dialog 0 horizontal overflow").toBeLessThanOrEqual(
        geo.dialogOverflow!.clientWidth + 1,
    );

    expect(await counter(page)).toBe("1/12");
    console.log(
        `[1440] image ${Math.round(image.width)}×${Math.round(image.height)} · ${geo.thumbCount} thumbnails · ${label}`,
    );
});

/* ───────────────────── 2. Keyboard navigation + selection sync ───────────────────── */

test("1440 · →/← navigate: count, aria title, main image, selected thumbnail in sync", async ({
    page,
}) => {
    await openDetail(page, "light", 1440, 900);
    await openLightbox(page, 0);

    const second = await page.locator(ITEM).nth(1).getAttribute("href");
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => counter(page), { timeout: 5_000 }).toBe("2/12");
    await expect.poll(async () => ariaLabel(page), { timeout: 5_000 }).toMatch(/2\/12$/);

    const selected = await page.evaluate(() => {
        const slide = document.querySelector(".fancybox__slide.is-selected");
        return {
            src: slide?.querySelector(".f-panzoom__content")?.getAttribute("src") ?? "",
            thumbIndex: document
                .querySelector(".f-thumbs__slide.is-selected")
                ?.getAttribute("index"),
        };
    });
    expect(selected.src, "Main image must switch to image 2 original").toBe(second);
    expect(selected.thumbIndex, "Selected thumbnail must scroll into view by the 2nd item").toBe(
        "1",
    );

    await page.keyboard.press("ArrowLeft");
    await expect.poll(async () => counter(page), { timeout: 5_000 }).toBe("1/12");
    console.log("[keyboard] → 2/12 → ← 1/12: main image and thumbnail selection stay in sync");
});

/* ───────────────────── 3. Three close methods + focus restore ───────────────────── */

for (const how of ["Esc", "close button", "backdrop"] as const) {
    test(`1440 · ${how} close → focus returns to the clicked thumbnail`, async ({ page }) => {
        await openDetail(page, "light", 1440, 900);
        const target = page.locator(ITEM).nth(2);
        await target.scrollIntoViewIfNeeded();
        await target.focus();
        await target.click();
        await page.locator(READY).waitFor({ timeout: 15_000 });

        if (how === "Esc") {
            await page.keyboard.press("Escape");
        } else if (how === "close button") {
            await page.locator(`${READY} .f-carousel__toolbar [data-fancybox-close]`).click();
        } else {
            // Overlay click: click the empty overlay on the left of the image (the image itself sits in the middle; clicking the image zooms, not closes)
            await page
                .locator(".fancybox__slide.is-selected")
                .click({ position: { x: 24, y: 300 } });
        }

        await expect(page.locator(DIALOG)).toHaveCount(0, { timeout: 10_000 });
        await expect(
            target,
            `[${how}] Focus must return to triggering photo on close`,
        ).toBeFocused();
        console.log(`[close] ${how} → dialog destroyed · focus back to a[data-photo-index="2"]`);
    });
}

/* ───────────────────── 4. Tab focus trap ───────────────────── */

test("1440 · Tab / Shift+Tab focus trap: background content inert, focus only between lightbox and browser UI", async ({
    page,
}) => {
    await openDetail(page, "light", 1440, 900);
    await openLightbox(page, 0);

    /**
     * Native <dialog>.showModal() "trap" actual behavior: rest of page is inert,
     * no page element can receive focus; Tab reaches last focusable element then hands off to browser UI,
     * at which point document.activeElement falls back to <body> (this is browser behavior, not a focus leak).
     * Therefore the criterion is "never lands on a page element outside the lightbox", not "always stays inside the dialog".
     */
    const probe = () =>
        page.evaluate(() => {
            const dialog = document.querySelector("dialog.fancybox__dialog");
            const active = document.activeElement as HTMLElement | null;
            const inDialog = !!(dialog && active && dialog.contains(active));
            const isChrome =
                !active || active === document.body || active === document.documentElement;
            return {
                inDialog,
                isChrome,
                outsidePageElement: !inDialog && !isChrome,
                tag: active?.tagName ?? "",
                label: (active?.getAttribute("aria-label") ?? active?.className ?? "")
                    .toString()
                    .slice(0, 40),
            };
        });

    const visited = new Set<string>();
    for (let i = 0; i < 30; i += 1) {
        await page.keyboard.press("Tab");
        const state = await probe();
        expect(
            state.outsidePageElement,
            `The ${i + 1} th Tab lands on page element outside lightbox (${state.tag}.${state.label})`,
        ).toBe(false);
        if (state.inDialog) visited.add(`${state.tag}.${state.label}`);
    }
    for (let i = 0; i < 10; i += 1) {
        await page.keyboard.press("Shift+Tab");
        const state = await probe();
        expect(state.outsidePageElement, `The ${i + 1} th Shift+Tab jumps to background`).toBe(
            false,
        );
    }
    expect(
        visited.size,
        "Focus trap must contain multiple focusable targets (not pinned to a single element)",
    ).toBeGreaterThan(2);

    // Directly focusing a background link must also fail: inert is the underlying guarantee of the focus trap
    const stolen = await page.evaluate(() => {
        const link = document.querySelector<HTMLElement>(".album-grid__item");
        link?.focus();
        return document.activeElement === link;
    });
    expect(stolen, "Background thumbnails must not steal focus when lightbox is open (inert)").toBe(
        false,
    );

    console.log(
        `[focus] Tab×30 + Shift+Tab×10: 0 landings on background page elements · ${visited.size} distinct focus targets · background inert`,
    );
});

/* ───────────────────── 5. 390 full-screen sheet ───────────────────── */

for (const theme of ["light", "dark"] as const) {
    test(`390 · ${theme}: full-screen sheet (edge-to-edge / opaque overlay / thumbnail strip horizontally scrollable / no arrows)`, async ({
        page,
    }) => {
        await openDetail(page, theme, 390, 844);
        await openLightbox(page, 0);
        const geo = await geometry(page);

        // Full-screen sheet: dialog top-left at 0, size = viewport (headless 15px classic scrollbar does not count as a defect)
        expect(geo.dialog!.x, "sheet flush left").toBe(0);
        expect(geo.dialog!.y, "sheet flush top").toBe(0);
        expect(geo.dialog!.width, "sheet full width").toBeGreaterThanOrEqual(
            geo.docClient.width - 16,
        );
        expect(geo.dialog!.height, "sheet full height").toBeGreaterThanOrEqual(
            geo.docClient.height - 1,
        );
        expect(geo.slide!.width, "sheet image area has no horizontal padding").toBe(
            geo.dialog!.width,
        );
        expect(geo.slidePadding, "sheet image flush edges (slide padding 0)").toEqual([0, 0]);
        expect(geo.image!.width, "At 390px image fills available width").toBeGreaterThan(
            geo.dialog!.width - 12,
        );
        expect(
            geo.backdropColor,
            "Overlay must be solid theme base (not 0.95 translucent layer)",
        ).toMatch(/^rgb\(|^color\(/);
        expect(geo.backdropColor.includes("rgba"), "Overlay must not be semi-transparent").toBe(
            false,
        );

        // Thumbnail strip: 12 items, horizontally scrollable (content width > viewport width)
        expect(geo.thumbCount).toBe(TOTAL);
        expect(
            geo.thumbsScroll!.scrollWidth,
            "Thumbnail strip content must overflow container to enable horizontal scroll",
        ).toBeGreaterThan(geo.thumbsScroll!.clientWidth + 20);

        // Touch devices do not retain left/right arrows
        expect(geo.arrowDisplay.length, "Arrows exist but are hidden").toBeGreaterThan(0);
        expect(new Set(geo.arrowDisplay), "Arrows display:none").toEqual(new Set(["none"]));

        // 0 horizontal overflow
        expect(geo.docOverflow.scrollWidth).toBeLessThanOrEqual(geo.docOverflow.clientWidth + 1);
        expect(geo.dialogOverflow!.scrollWidth).toBeLessThanOrEqual(
            geo.dialogOverflow!.clientWidth + 1,
        );

        // Switch to item 12: selected thumbnail must be scrolled into view (otherwise horizontal scroll is dead)
        for (let i = 0; i < 11; i += 1) await page.keyboard.press("ArrowRight");
        await expect.poll(async () => counter(page), { timeout: 5_000 }).toBe("12/12");
        const after = await geometry(page);
        expect(
            after.selectedThumb!.x,
            "Selected thumbnail left edge inside strip",
        ).toBeGreaterThanOrEqual(after.thumbs!.x - 1);
        expect(
            after.selectedThumb!.right,
            "Selected thumbnail right edge inside strip",
        ).toBeLessThanOrEqual(after.thumbs!.right + 1);
        expect(after.thumbsScroll!.scrollLeft, "Strip scrolled itself").toBeGreaterThan(0);

        console.log(
            `[390/${theme}] sheet 390×844 · image ${Math.round(geo.image!.width)}×${Math.round(geo.image!.height)} · strip ${geo.thumbsScroll!.scrollWidth}>${geo.thumbsScroll!.clientWidth} · scrollLeft=${Math.round(after.thumbsScroll!.scrollLeft)}`,
        );
    });
}

/* ───────────────────── 6. Touch swipe navigation ───────────────────── */

test("390 · Real touch sequence swipe left to navigate (CDP Input.dispatchTouchEvent)", async ({
    page,
    context,
}) => {
    await openDetail(page, "light", 390, 844);
    await openLightbox(page, 0);

    const client = await context.newCDPSession(page);
    const startY = 400;
    const from = 320;
    const to = 60;

    const touch = async (type: "touchStart" | "touchMove" | "touchEnd", x: number) => {
        await client.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: type === "touchEnd" ? [] : [{ x, y: startY, id: 1 }],
        });
    };

    await touch("touchStart", from);
    for (let step = 1; step <= 6; step += 1) {
        await touch("touchMove", from + ((to - from) * step) / 6);
        await page.waitForTimeout(16);
    }
    await touch("touchEnd", to);

    await expect.poll(async () => counter(page), { timeout: 8_000 }).toBe("2/12");
    console.log(
        "[touch] swipe left 260px → 2/12 (same pointer/gesture path, no second lightbox implementation)",
    );
});

/* ───────────────────── 7. reduced-motion: 0 running animations ───────────────────── */

async function openReduced(
    context: BrowserContext,
    viewport: { width: number; height: number },
): Promise<Page> {
    const page = await context.newPage();
    await openDetail(page, "light", viewport.width, viewport.height);
    await openLightbox(page, 0);
    return page;
}

test("reduced-motion: 1440 / 390 open and post-slice lightbox with 0 running animations", async ({
    browser,
}) => {
    for (const viewport of [
        { width: 1440, height: 900 },
        { width: 390, height: 844 },
    ]) {
        const context = await browser.newContext({ reducedMotion: "reduce", viewport });
        const page = await openReduced(context, viewport);

        const running = async () =>
            page.evaluate(() => {
                const dialog = document.querySelector("dialog.fancybox__dialog");
                if (!dialog) return { total: -1, running: ["<no dialog>"] };
                const animations = dialog.getAnimations({ subtree: true });
                return {
                    total: animations.length,
                    running: animations
                        .filter((a) => a.playState !== "finished" && a.playState !== "idle")
                        .map((a) => {
                            const target = (a as unknown as { effect?: { target?: Element } })
                                .effect?.target;
                            return `${a.playState}:${target?.className ?? target?.tagName ?? "?"}`;
                        }),
                };
            });

        const atOpen = await running();
        expect(atOpen.running, `${viewport.width} Zero animations inside lightbox on open`).toEqual(
            [],
        );

        await page.keyboard.press("ArrowRight");
        await expect.poll(async () => counter(page), { timeout: 5_000 }).toBe("2/12");
        const afterSwitch = await running();
        expect(
            afterSwitch.running,
            `${viewport.width} Zero animations inside lightbox on image change`,
        ).toEqual([]);

        // Functionality must not be lost due to disabled animations
        await page.keyboard.press("Escape");
        await expect(page.locator(DIALOG)).toHaveCount(0, { timeout: 10_000 });
        await context.close();
        console.log(
            `[reduced-motion ${viewport.width}] ${atOpen.total} animated targets at open / 0 running · 0 running after switching image`,
        );
    }
});

/* ───────────────────── 8. axe (lightbox open, dual theme) ───────────────────── */

type AxeViolation = {
    id: string;
    impact: string | null;
    help: string;
    nodes: { target: unknown[] }[];
};

async function runAxe(page: Page, selector: string) {
    await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(async (scope) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const axe = (window as any).axe;
        const result = await axe.run(document.querySelector(scope) ?? document, {
            runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
            resultTypes: ["violations"],
        });
        return (result.violations as AxeViolation[]).map((v) => ({
            id: v.id,
            impact: v.impact,
            help: v.help,
            target: v.nodes[0]?.target ?? [],
        }));
    }, selector);
}

for (const theme of ["light", "dark"] as const) {
    test(`axe ${theme} · lightbox open state serious/critical = 0`, async ({ page }) => {
        await openDetail(page, theme, 1440, 900);
        await openLightbox(page, 0);
        const violations = await runAxe(page, DIALOG);
        const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(
            serious.map((v) => `${v.id} (${v.impact}) ${JSON.stringify(v.target)}`),
            `${theme}: serious/critical`,
        ).toEqual([]);
        console.log(
            `[axe] lightbox ${theme}: violations=${violations.length}${
                violations.length ? ` → ${violations.map((v) => v.id).join(",")}` : ""
            }`,
        );
    });
}

/* ───────────────────── 9. Evidence Screenshots ───────────────────── */

test("Evidence screenshots: 1440/390 × light/dark open state + thumbnail bar close-up", async ({
    page,
}) => {
    mkdirSync(SCREENS, { recursive: true });
    for (const shot of [
        { theme: "light" as Theme, width: 1440, height: 900 },
        { theme: "dark" as Theme, width: 1440, height: 900 },
        { theme: "light" as Theme, width: 390, height: 844 },
        { theme: "dark" as Theme, width: 390, height: 844 },
    ]) {
        await openDetail(page, shot.theme, shot.width, shot.height);
        await openLightbox(page, 2);
        await page.screenshot({
            path: path.join(SCREENS, `lightbox-${shot.theme}-${shot.width}.png`),
        });
        // Thumbnail bar close-up: proves "bottom bar + selected state" looks like this
        await page.locator(".fancybox__thumbs").screenshot({
            path: path.join(SCREENS, `thumbs-${shot.theme}-${shot.width}.png`),
        });
    }
    console.log(`[evidence] 8 screenshots → ${SCREENS}`);
});
