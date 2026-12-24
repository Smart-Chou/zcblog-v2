import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * M8-3c · Album lightbox acceptance (complements the pages-albums basic lightbox test case)
 *
 * Covers the four new items in this card: desktop/mobile layout, bottom thumbnail strip, keyboard image switching and focus trap,
 * reduced-motion 0 animation. Basic test case (original image / Esc / focus restoration) stays in pages-albums.spec.ts.
 */

const ROOT = process.cwd();
const AXE_SOURCE = readFileSync(path.join(ROOT, "node_modules/axe-core/axe.min.js"), "utf8");
const DETAIL = "/albums/shenzhen_feng-huang-shan/";
const DETAIL_MANY = "/albums/shenzhen_lian-hua-shan/";
const TRIGGER = "#fancybox-gallery a[href]";

const PIXEL = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/wFz0q1kAAAAAElFTkSuQmCC",
    "base64",
);

async function openLightbox(
    page: Page,
    width: number,
    theme: "light" | "dark",
    url: string = DETAIL,
): Promise<void> {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.route("https://marxchou.com/cdn-cgi/image/**", (route) =>
        route.fulfill({ status: 200, contentType: "image/png", body: PIXEL }),
    );
    await page.route("https://pic-api.marxchou.com/**", (route) =>
        route.fulfill({ status: 200, contentType: "image/png", body: PIXEL }),
    );
    await page.goto(url, { waitUntil: "load" });
    await page.evaluate(
        (value) => document.documentElement.setAttribute("data-theme", value),
        theme,
    );
    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
    });
    await expect(page.locator("#fancybox-gallery")).toHaveAttribute("data-lightbox-ready", "1", {
        timeout: 15_000,
    });

    await page.locator(TRIGGER).first().click();
    const dialog = page.locator(".fancybox__container").first();
    await expect(dialog).toBeVisible({ timeout: 15_000 });
    await expect(page.locator(".fancybox__thumbs")).toBeVisible({ timeout: 15_000 });
}

async function waitForCaptionSettled(page: Page): Promise<void> {
    await expect
        .poll(() =>
            page.evaluate(() => {
                const caption = document.querySelector<HTMLElement>(
                    ".fancybox__slide.is-selected .f-caption",
                );
                return caption ? Number(getComputedStyle(caption).opacity) : null;
            }),
        )
        .toBe(1);
}

test("1440: Desktop large image + bottom thumbnail strip; strip scrolls horizontally", async ({
    page,
}) => {
    await openLightbox(page, 1440, "light", DETAIL_MANY);

    const dialog = page.locator(".fancybox__container").first();
    const box = await dialog.boundingBox();
    expect(box, "Lightbox must have dimensions").not.toBeNull();
    expect(
        (
            await dialog.evaluate((el) =>
                getComputedStyle(el).getPropertyValue("--f-carousel-slide-padding"),
            )
        ).trim(),
        "Desktop large image must keep 4% viewport margin",
    ).toBe("4vh 4vw");

    const thumbs = page.locator(".fancybox__thumbs .f-thumbs__slide");
    await expect(thumbs.first()).toBeVisible();
    expect(await thumbs.count()).toBeGreaterThan(1);

    const viewport = page.locator(".fancybox__thumbs .f-thumbs__viewport");
    const scroll = await viewport.evaluate((el) => ({
        overflowX: getComputedStyle(el).overflowX,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
    }));
    expect(scroll.overflowX).toBe("auto");
    expect(scroll.scrollWidth).toBeGreaterThan(scroll.clientWidth);

    console.log(
        `[lightbox] 1440 thumbnail strip ${await thumbs.count()} items · scrollWidth=${scroll.scrollWidth}`,
    );
});

test("390: Full-screen sheet, horizontal overflow 0", async ({ page }) => {
    await openLightbox(page, 390, "light");

    const dialog = page.locator(".fancybox__container").first();
    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    const viewport = await page.evaluate(() => ({
        width: Math.min(document.documentElement.clientWidth, document.body.clientWidth),
        height: window.innerHeight,
    }));
    expect(box!.width, "Mobile sheet must fill viewport width").toBeGreaterThanOrEqual(
        viewport.width - 1,
    );
    expect(box!.height, "Mobile sheet must fill viewport height").toBeGreaterThanOrEqual(
        viewport.height - 1,
    );
    expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);

    await expect(page.locator(".fancybox__thumbs .f-thumbs__slide").first()).toBeVisible();
});

test("Keyboard: → switches image, Esc closes, focus returns to triggering photo", async ({
    page,
}) => {
    await openLightbox(page, 1440, "light");

    const dialog = page.locator(".fancybox__container").first();
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await expect(dialog).toHaveAttribute("role", "dialog");
    await expect
        .poll(() => dialog.getAttribute("aria-label"), { timeout: 5_000 })
        .toMatch(/1\/\d+/);
    await page.keyboard.press("ArrowRight");
    await expect
        .poll(() => dialog.getAttribute("aria-label"), { timeout: 5_000 })
        .toMatch(/2\/\d+/);
    await expect
        .poll(() =>
            page.evaluate(() => {
                const el = document.activeElement as HTMLElement | null;
                return el?.classList.contains("fancybox__container") === true;
            }),
        )
        .toBe(true);

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator(TRIGGER).nth(1)).toBeFocused();
});

test("reduced-motion: 0 running animations while lightbox is open", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openLightbox(page, 1440, "light");

    const { total, running } = await page.evaluate(() => {
        const dialog =
            document.querySelector("dialog.fancybox__dialog") ??
            document.querySelector(".fancybox__container");
        if (!dialog) return { total: -1, running: ["<no dialog>"] };
        const animations = dialog.getAnimations({ subtree: true });
        return {
            total: animations.length,
            running: animations
                .filter((a) => a.playState !== "finished" && a.playState !== "idle")
                .map((a) => {
                    const target = (a as unknown as { effect?: { target?: Element } }).effect
                        ?.target;
                    return `${a.playState}:${target?.className ?? target?.tagName ?? "?"}`;
                }),
        };
    });
    console.log(`[reduced-motion] animated targets ${total} / running ${running.length}`);
    expect(running, "Lightbox open state 0 running animations").toEqual([]);
});

for (const theme of ["light", "dark"] as const) {
    test(`axe ${theme}: lightbox open state serious=0 incomplete=0`, async ({ page }) => {
        await openLightbox(page, 1440, theme);
        await waitForCaptionSettled(page);
        await page.addScriptTag({ content: AXE_SOURCE });
        const result = await page.evaluate(async () => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const axe = (window as any).axe;
            const scope = document.querySelector(".fancybox__container");
            const run = await axe.run(scope ?? document, {
                runOnly: {
                    type: "tag",
                    values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
                },
                resultTypes: ["violations", "incomplete"],
            });
            return { violations: run.violations, incomplete: run.incomplete };
        });
        const serious = result.violations.filter(
            (v: { impact: string | null }) => v.impact === "serious" || v.impact === "critical",
        );
        console.log(
            `[axe-lightbox] ${theme} incomplete=${JSON.stringify(
                result.incomplete.map(
                    (v: { id: string; nodes: { target: unknown[]; html: string }[] }) => ({
                        id: v.id,
                        nodes: v.nodes.map((n) => ({
                            target: n.target,
                            html: n.html.slice(0, 160),
                        })),
                    }),
                ),
            )}`,
        );
        expect(
            serious.map((v: { id: string }) => v.id),
            `${theme}: serious/critical`,
        ).toEqual([]);
        expect(
            result.incomplete.map((v: { id: string }) => v.id),
            `${theme}: incomplete`,
        ).toEqual([]);
    });

    test(`caption ${theme}: deterministic semantic background color + contrast ≥ 4.5`, async ({
        page,
    }) => {
        await openLightbox(page, 1440, theme);
        await waitForCaptionSettled(page);
        const probe = await page.evaluate(() => {
            const caption = document.querySelector<HTMLElement>(
                ".fancybox__slide.is-selected .f-caption",
            );
            if (!caption) return null;
            const style = getComputedStyle(caption);
            const parse = (value: string) => {
                const match = value.match(
                    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/,
                );
                if (!match) return null;
                return {
                    r: Number(match[1]),
                    g: Number(match[2]),
                    b: Number(match[3]),
                    a: match[4] === undefined ? 1 : Number(match[4]),
                };
            };
            const fg = parse(style.color);
            const bg = parse(style.backgroundColor);
            if (!fg || !bg) return null;
            const channel = (value: number) => {
                const scaled = value / 255;
                return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
            };
            const luminance = (color: { r: number; g: number; b: number }) =>
                0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
            const [a, b] = [luminance(fg), luminance(bg)];
            return {
                color: style.color,
                background: style.backgroundColor,
                opacity: Number(style.opacity),
                bgAlpha: bg.a,
                contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
            };
        });
        expect(probe, `${theme}: lightbox must render.f-caption`).not.toBeNull();
        expect(probe!.opacity, `${theme}: caption must not stack opacity`).toBe(1);
        expect(probe!.bgAlpha, `${theme}: caption background must be opaque`).toBe(1);
        expect(
            probe!.contrast,
            `${theme}: caption contrast insufficient (${probe!.color} on ${probe!.background})`,
        ).toBeGreaterThanOrEqual(4.5);
        console.log(`[caption] ${theme} ${probe!.contrast.toFixed(2)}:1`);
    });
}
