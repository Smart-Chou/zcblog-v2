import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";

/**
 * M7-2a · Mobile comment drawer (≤640) acceptance
 *
 * Criteria (card face):
 *  1. 390 open: drawer appears from bottom, scrollable, scroll position restored on close; `#waline-toggle` still operable; horizontal overflow 0
 *  2. 390 closed: no Waline JS/CSS request; loads on open; 0 new requests after close (retain existing lazy-load behavior)
 *  3. 1440 open/close: still inline comment area, no fixed overlay; desktop layout unchanged
 *  4. axe open serious/critical = 0 (scope `#comment-wrapper`)
 *  5. Screenshots: 390 open/closed × light/dark, 1440 closed light (write to docs/_reviews/comments/screens/ when `COMMENTS_SHOTS=1`)
 *
 * This file runs only the comment drawer and does not touch search / visual baseline / gate (each of those suites is managed by its own card).
 */

const ARTICLE = "/article/bitwarden/";
const MOBILE = { width: 390, height: 844 } as const;
const DESKTOP = { width: 1440, height: 900 } as const;
const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

const SHOTS = process.env.COMMENTS_SHOTS === "1";
const SHOT_DIR = path.join(process.cwd(), "docs/_reviews/comments/screens");

/** M7-2b: desktop 1440 open-state evidence screenshot (written to docs/_reviews/comments-desktop/screens/ at `COMMENTS_DESKTOP_SHOTS=1`) */
const SHOTS_B = process.env.COMMENTS_DESKTOP_SHOTS === "1";
const SHOT_DIR_B = path.join(process.cwd(), "docs/_reviews/comments-desktop/screens");

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);

/** Waline runtime code / styles (excluding the always-present `waline-pageview` counter script on post pages,
 *  module resolution of `?url` in the development server, and the component's own WalineComment script block). */
function isWalineRuntime(url: string): boolean {
    if (/pageview/i.test(url) || /waline[-_]pv\b/i.test(url)) return false;
    if (/WalineComment/i.test(url)) return false;
    if (/\?url(?:&|$)/.test(url)) return false;
    if (/@waline[+/]client/i.test(url)) return true;
    return /\/waline(?:[-.][\w-]+)?\.(?:js|css)(?:\?|$)/i.test(url);
}

/** Any traffic to Waline (including APIs), used for incremental assertion of '0 new requests after close'. */
function isWalineTraffic(url: string): boolean {
    if (/pageview/i.test(url)) return false;
    if (/\?url(?:&|$)/.test(url)) return false;
    return /waline/i.test(url);
}

async function openArticle(
    page: Page,
    viewport: { width: number; height: number },
    theme: Theme = "light",
) {
    await page.setViewportSize(viewport);
    const response = await page.goto(ARTICLE, { waitUntil: "load" });
    expect(response?.status(), `GET ${ARTICLE}`).toBe(200);
    await page.evaluate((value) => {
        const style = document.createElement("style");
        style.textContent = "*,*::before,*::after{transition:none !important}";
        document.head.appendChild(style);
        document.documentElement.setAttribute("data-theme", value);
    }, theme);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
}

/** Programmatic click: avoid Playwright's scrollIntoView silently changing scrollY in 'record scroll position' test cases. */
async function clickToggleByDom(page: Page) {
    await page.evaluate(() => document.getElementById("waline-toggle")?.click());
}

async function walineRequests(page: Page): Promise<string[]> {
    const urls = await page.evaluate(() =>
        performance.getEntriesByType("resource").map((entry) => entry.name),
    );
    return urls.filter(isWalineRuntime);
}

async function overflowPx(page: Page): Promise<number> {
    return page.evaluate(() => {
        const doc = document.documentElement;
        return Math.max(0, doc.scrollWidth - doc.clientWidth);
    });
}

type AxeViolation = { id: string; impact: string | null; nodes: number; help: string };

async function axeViolations(page: Page, context: string): Promise<AxeViolation[]> {
    await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(async (ctx) => {
        const axe = (window as unknown as { axe: any }).axe;
        const root = document.querySelector(ctx);
        const result = await axe.run(root ?? document, {
            runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
        });
        return result.violations.map((violation: any) => ({
            id: violation.id,
            impact: violation.impact,
            nodes: violation.nodes.length,
            help: violation.help,
        }));
    }, context);
}

async function shot(page: Page, name: string, fullPage = false) {
    if (!SHOTS) return;
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: path.join(SHOT_DIR, `${name}.png`), fullPage });
}

async function shotDesktop(page: Page, name: string, fullPage = false) {
    if (!SHOTS_B) return;
    mkdirSync(SHOT_DIR_B, { recursive: true });
    await page.screenshot({ path: path.join(SHOT_DIR_B, `${name}.png`), fullPage });
}

/* ─────────────────────────── 390: Closed State ─────────────────────────── */

test("390 closed: no Waline runtime request, drawer invisible, does not intercept interactions", async ({
    page,
}) => {
    await openArticle(page, MOBILE);

    expect(
        await walineRequests(page),
        "Closed state should not trigger any Waline resource requests",
    ).toEqual([]);
    expect(await page.evaluate(() => document.getElementById("waline")!.children.length)).toBe(0);

    const drawer = page.locator("#waline-drawer");
    await expect(drawer).toHaveAttribute("data-state", "closed");
    await expect(drawer).toBeHidden();
    // Closed state has no dialog semantics (desktop/mobile consistent: role only attached when open)
    expect(await drawer.getAttribute("role")).toBeNull();

    const toggle = page.locator("#waline-toggle");
    await expect(toggle).toBeVisible();
    await expect(toggle).toBeEnabled();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(await overflowPx(page)).toBeLessThanOrEqual(1);

    await page.locator("#waline-toggle").scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    await shot(page, "comments-390-closed-light");
});

/* ─────────────────────────── 390: Open State ─────────────────────────── */

test("390 open: drawer appears bottom-anchored, overlay covers viewport, page scroll locked, focus on close button", async ({
    page,
}) => {
    await openArticle(page, MOBILE);
    await clickToggleByDom(page);

    const drawer = page.locator("#waline-drawer");
    await expect(drawer).toHaveAttribute("data-state", "open", { timeout: 5000 });
    await expect(drawer).toHaveAttribute("role", "dialog");
    await expect(drawer).toHaveAttribute("aria-modal", "true");

    const geometry = await page.evaluate(() => {
        const sheet = document.querySelector(".comment-drawer__sheet") as HTMLElement;
        const scrim = document.querySelector(".comment-drawer__scrim") as HTMLElement;
        const rect = sheet.getBoundingClientRect();
        const scrimRect = scrim.getBoundingClientRect();
        const cs = getComputedStyle(sheet);
        return {
            sheet: {
                top: rect.top,
                bottom: rect.bottom,
                left: rect.left,
                right: rect.right,
                width: rect.width,
                height: rect.height,
                transform: cs.transform,
                radiusTop: cs.borderTopLeftRadius,
                radiusBottom: cs.borderBottomLeftRadius,
                background: cs.backgroundColor,
            },
            scrim: {
                top: scrimRect.top,
                left: scrimRect.left,
                width: scrimRect.width,
                height: scrimRect.height,
                opacity: getComputedStyle(scrim).opacity,
                background: getComputedStyle(scrim).backgroundColor,
            },
            viewport: { width: window.innerWidth, height: window.innerHeight },
            htmlOverflow: getComputedStyle(document.documentElement).overflow,
            htmlClass: document.documentElement.classList.contains("comment-drawer-open"),
            activeClass: (document.activeElement as HTMLElement)?.className ?? "",
        };
    });

    // Bottom-anchored, full-width, 88dvh (844 × 0.88 = 742.72)
    expect(geometry.sheet.bottom).toBeCloseTo(MOBILE.height, 0);
    expect(geometry.sheet.width).toBeCloseTo(MOBILE.width, 0);
    expect(geometry.sheet.left).toBeCloseTo(0, 0);
    expect(geometry.sheet.height).toBeGreaterThan(MOBILE.height * 0.85);
    expect(geometry.sheet.height).toBeLessThan(MOBILE.height * 0.9);
    expect(geometry.sheet.radiusTop).toBe("16px");
    expect(geometry.sheet.radiusBottom).toBe("0px");
    expect(
        geometry.sheet.transform === "none" ||
            geometry.sheet.transform === "matrix(1, 0, 0, 1, 0, 0)",
    ).toBe(true);
    expect(geometry.sheet.background).not.toBe("rgba(0, 0, 0, 0)");

    // Overlay covers viewport and is visibly colored
    expect(geometry.scrim.top).toBeCloseTo(0, 0);
    expect(geometry.scrim.left).toBeCloseTo(0, 0);
    expect(geometry.scrim.width).toBeCloseTo(MOBILE.width, 0);
    expect(geometry.scrim.height).toBeCloseTo(MOBILE.height, 0);
    expect(geometry.scrim.opacity).toBe("1");
    expect(geometry.scrim.background).not.toBe("rgba(0, 0, 0, 0)");

    // Lock scroll + focus
    expect(geometry.htmlClass).toBe(true);
    expect(geometry.htmlOverflow).toBe("hidden");
    expect(geometry.activeClass).toContain("comment-drawer__close");

    const scrollLocked = await page.evaluate(async () => {
        // First leave top, then wheel has direction to test
        window.scrollTo(0, 800);
        await new Promise((resolve) => requestAnimationFrame(resolve));
        return window.scrollY;
    });
    // Wheel on overlay (above sheet), page itself should not move
    await page.mouse.move(195, 40);
    await page.mouse.wheel(0, 500);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollLocked);

    expect(await overflowPx(page)).toBeLessThanOrEqual(1);
});

test("390 open: content scrolls inside drawer, page itself does not move", async ({ page }) => {
    await openArticle(page, MOBILE);
    await clickToggleByDom(page);
    await expect(page.locator("#waline-drawer")).toHaveAttribute("data-state", "open");

    const result = await page.evaluate(async () => {
        const body = document.querySelector(".comment-drawer__body") as HTMLElement;
        const spacer = document.createElement("div");
        spacer.style.height = "1200px";
        spacer.dataset.probe = "scroll";
        document.getElementById("waline")!.appendChild(spacer);

        const before = {
            clientH: body.clientHeight,
            scrollH: body.scrollHeight,
            winY: window.scrollY,
        };
        body.scrollTop = 320;
        await new Promise((resolve) => requestAnimationFrame(resolve));
        const after = { scrollTop: body.scrollTop, winY: window.scrollY };

        spacer.remove();
        return { before, after, overflowY: getComputedStyle(body).overflowY };
    });

    expect(result.overflowY).toBe("auto");
    expect(result.before.scrollH).toBeGreaterThan(result.before.clientH);
    expect(result.after.scrollTop).toBeGreaterThan(0);
    expect(result.after.winY).toBe(result.before.winY);
});

test("390 close: scroll position restored, button reopenable, no horizontal overflow", async ({
    page,
}) => {
    await openArticle(page, MOBILE);
    const toggle = page.locator("#waline-toggle");
    await toggle.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    const before = await page.evaluate(() => window.scrollY);
    expect(before).toBeGreaterThan(1000);

    await clickToggleByDom(page);
    await expect(page.locator("#waline-drawer")).toHaveAttribute("data-state", "open");

    await page.locator(".comment-drawer__close").click();
    await expect(page.locator("#waline-drawer")).toHaveAttribute("data-state", "closed");

    const after = await page.evaluate(() => ({
        y: window.scrollY,
        htmlOverflow: getComputedStyle(document.documentElement).overflow,
        activeId: (document.activeElement as HTMLElement)?.id ?? "",
        toggleText: document.getElementById("waline-toggle")!.textContent!.trim(),
    }));
    expect(Math.abs(after.y - before)).toBeLessThanOrEqual(2);
    expect(after.htmlOverflow).not.toBe("hidden");
    expect(after.activeId).toBe("waline-toggle");
    expect(after.toggleText).toBe("Show Comments");

    // After closing, button still usable: click again, drawer reappears
    await toggle.click();
    await expect(page.locator("#waline-drawer")).toHaveAttribute("data-state", "open");
    expect(await overflowPx(page)).toBeLessThanOrEqual(1);
});

test("390 after close 0 new Waline requests (instance retained, only hidden)", async ({ page }) => {
    const requested: string[] = [];
    page.on("request", (request) => requested.push(request.url()));

    await openArticle(page, MOBILE);
    await clickToggleByDom(page);
    await expect(page.locator("#waline-drawer")).toHaveAttribute("data-state", "open");
    await page.waitForTimeout(2500);

    const afterOpen = requested.filter(isWalineTraffic).length;
    expect(afterOpen, "Should actually load Waline runtime when opened").toBeGreaterThan(0);

    await page.locator(".comment-drawer__close").click();
    await expect(page.locator("#waline-drawer")).toHaveAttribute("data-state", "closed");
    await page.waitForTimeout(1500);

    expect(
        requested.filter(isWalineTraffic).length,
        "Closing only hides, does not rebuild instance, so no new requests should occur",
    ).toBe(afterOpen);
    // Content still in DOM (reopen no need to reload)
    expect(
        await page.evaluate(() => document.getElementById("waline")!.children.length),
    ).toBeGreaterThan(0);
});

test("390 Esc closes drawer and restores focus", async ({ page }) => {
    await openArticle(page, MOBILE);
    await clickToggleByDom(page);
    await expect(page.locator("#waline-drawer")).toHaveAttribute("data-state", "open");

    await page.keyboard.press("Escape");
    await expect(page.locator("#waline-drawer")).toHaveAttribute("data-state", "closed");
    expect(await page.evaluate(() => (document.activeElement as HTMLElement)?.id)).toBe(
        "waline-toggle",
    );
});

test("390 click overlay closes drawer", async ({ page }) => {
    await openArticle(page, MOBILE);
    await clickToggleByDom(page);
    await expect(page.locator("#waline-drawer")).toHaveAttribute("data-state", "open");

    await page.locator(".comment-drawer__scrim").click({ position: { x: 195, y: 40 } });
    await expect(page.locator("#waline-drawer")).toHaveAttribute("data-state", "closed");
});

/* ─────────────────────────── 1440: desktop stays inline ─────────────────────────── */

test("1440 closed state: shell zero placeholder (display: contents), no dialog semantics", async ({
    page,
}) => {
    await openArticle(page, DESKTOP);

    const state = await page.evaluate(() => {
        const drawer = document.getElementById("waline-drawer")!;
        const sheet = document.querySelector(".comment-drawer__sheet") as HTMLElement;
        const bar = document.querySelector(".comment-drawer__bar") as HTMLElement;
        const scrim = document.querySelector(".comment-drawer__scrim") as HTMLElement;
        return {
            drawerDisplay: getComputedStyle(drawer).display,
            drawerPosition: getComputedStyle(drawer).position,
            sheetDisplay: getComputedStyle(sheet).display,
            barDisplay: getComputedStyle(bar).display,
            scrimDisplay: getComputedStyle(scrim).display,
            role: drawer.getAttribute("role"),
            wrapperDisplay: getComputedStyle(document.getElementById("comment-wrapper")!).display,
            fixedCount: [...document.querySelectorAll("#comment-wrapper *")].filter(
                (el) => getComputedStyle(el).position === "fixed",
            ).length,
        };
    });

    expect(state.drawerDisplay).toBe("contents");
    expect(state.sheetDisplay).toBe("contents");
    expect(state.drawerPosition).toBe("static");
    expect(state.barDisplay).toBe("none");
    expect(state.scrimDisplay).toBe("none");
    expect(state.role).toBeNull();
    expect(state.fixedCount).toBe(0);
    expect(await walineRequests(page)).toEqual([]);

    await page.locator("#waline-toggle").scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    await shot(page, "comments-1440-closed-light");
});

test("1440 open/close: comments inline expand, no fixed overlay, no scroll lock", async ({
    page,
}) => {
    await openArticle(page, DESKTOP);
    const toggle = page.locator("#waline-toggle");
    await expect(toggle).toBeVisible();

    await clickToggleByDom(page);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await page.waitForTimeout(600);

    const opened = await page.evaluate(() => {
        const waline = document.getElementById("waline")!;
        const wrapper = document.getElementById("comment-wrapper")!;
        const rect = waline.getBoundingClientRect();
        const drawer = document.getElementById("waline-drawer")!;
        return {
            display: getComputedStyle(waline).display,
            role: drawer.getAttribute("role"),
            htmlOverflow: getComputedStyle(document.documentElement).overflow,
            htmlClass: document.documentElement.classList.contains("comment-drawer-open"),
            width: rect.width,
            wrapperWidth: wrapper.getBoundingClientRect().width,
            fixedCount: [...document.querySelectorAll("#comment-wrapper *")].filter(
                (el) => getComputedStyle(el).position === "fixed",
            ).length,
        };
    });

    expect(opened.display).toBe("block");
    expect(opened.role).toBeNull();
    expect(opened.htmlClass).toBe(false);
    expect(opened.htmlOverflow).not.toBe("hidden");
    expect(opened.fixedCount).toBe(0);
    // Inline state width from article.css's --content-width / body column, not 390 drawer
    expect(opened.width).toBeGreaterThan(600);
    expect(opened.width).toBeLessThanOrEqual(opened.wrapperWidth + 1);

    await clickToggleByDom(page);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(
        await page.evaluate(() => getComputedStyle(document.getElementById("waline")!).display),
    ).toBe("none");
});

/* ─────────────────────────── axe ─────────────────────────── */

for (const theme of THEMES) {
    test(`390 open state axe (${theme})serious/critical = 0`, async ({ page }) => {
        await openArticle(page, MOBILE, theme);
        await clickToggleByDom(page);
        await expect(page.locator("#waline-drawer")).toHaveAttribute("data-state", "open");
        await page.waitForTimeout(2500); // Wait for Waline to finish rendering form, don't audit half DOM

        const violations = await axeViolations(page, "#comment-wrapper");
        const blocking = violations.filter(
            (violation) => violation.impact === "serious" || violation.impact === "critical",
        );
        expect(blocking, `[comments:390:${theme}] ${JSON.stringify(blocking)}`).toEqual([]);
        await shot(page, `comments-390-open-${theme}`);
    });
}

/* Desktop (1440) open state axe gate (M7-2b):
   M7-2a puts Waline skin token and dead upload hidden only at ≤640; desktop inline comments therefore still have
   8 color-contrast (#999 / #27ae60, 2.7–2.9:1) + 1 aria-prohibited-attr.
   M7-2b promotes same overlay to all breakpoints (only change color vars + hide dead entry), desktop also gated. */

for (const theme of THEMES) {
    test(`1440 open state axe (${theme})serious/critical = 0`, async ({ page }) => {
        await openArticle(page, DESKTOP, theme);
        await clickToggleByDom(page);
        await expect(page.locator("#waline-toggle")).toHaveAttribute("aria-expanded", "true");
        await page.waitForTimeout(3000); // Wait for Waline to finish rendering form/list, don't audit half DOM

        // Desktop skin changed colors but remains inline: no fixed overlay, no scroll lock, no dialog semantics
        const structure = await page.evaluate(() => {
            const waline = document.getElementById("waline")!;
            return {
                fixedCount: [...document.querySelectorAll("#comment-wrapper *")].filter(
                    (el) => getComputedStyle(el).position === "fixed",
                ).length,
                htmlClass: document.documentElement.classList.contains("comment-drawer-open"),
                role: document.getElementById("waline-drawer")!.getAttribute("role"),
                widthRatio:
                    waline.getBoundingClientRect().width /
                    document.getElementById("comment-wrapper")!.getBoundingClientRect().width,
                uploadLabelDisplay: (() => {
                    const el = document.querySelector<HTMLElement>(
                        '#waline label[for="wl-image-upload"]',
                    );
                    return el ? getComputedStyle(el).display : "absent";
                })(),
            };
        });
        expect(structure.fixedCount).toBe(0);
        expect(structure.htmlClass).toBe(false);
        expect(structure.role).toBeNull();
        expect(structure.widthRatio).toBeCloseTo(1, 2);
        expect(structure.uploadLabelDisplay).toBe("none");

        const violations = await axeViolations(page, "#comment-wrapper");
        const blocking = violations.filter(
            (violation) => violation.impact === "serious" || violation.impact === "critical",
        );
        expect(blocking, `[comments:1440:${theme}] ${JSON.stringify(blocking)}`).toEqual([]);

        await page.locator("#waline").scrollIntoViewIfNeeded();
        await page.evaluate(() => window.scrollBy(0, -72));
        await page.waitForTimeout(200);
        await shotDesktop(page, `comments-desktop-1440-open-${theme}`);
    });
}

/* ─────────────────────────── Screenshots (Dark Closed) ─────────────────────────── */

test("390 closed state (dark) evidence screenshot", async ({ page }) => {
    test.skip(!SHOTS, "set COMMENTS_SHOTS=1 to write docs/_reviews/comments/screens/");
    await openArticle(page, MOBILE, "dark");
    await page.locator("#waline-toggle").scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    await shot(page, "comments-390-closed-dark");
});
