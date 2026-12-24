import { test, expect, type Page } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * M7-5a acceptance: site-wide shortcuts cheatsheet dialog (`?` / Ctrl-Cmd + /).
 *
 * Definitions (fixed, do not reinterpret during review):
 *  · Open state sole criterion = `[data-overlay="shortcuts"]` exists and is this native `#shortcut-help` dialog;
 *  · "Closed state 0 requests" = no `_astro/(overlay|shortcuts)*.js` requests within 900ms silent window after load;
 *  · "0 layout shift" = PerformanceObserver layout-shift cumulative (excluding recentInput) < 0.01;
 *  · axe scans open-state subtree, serious/critical = 0 and incomplete = 0 (overlay defects only detectable when open).
 */

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const SHOTS = path.join(process.cwd(), "docs/governance/_reviews/shortcuts/screens");
const DIALOG = "#shortcut-help";
const OPEN = '[data-overlay="shortcuts"]';
const CHUNK = /\/_astro\/(overlay|shortcuts)[\w-]*\.[\w-]+\.js/;

async function shot(page: Page, name: string): Promise<void> {
    mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, name) });
}

async function watchCls(page: Page): Promise<void> {
    await page.addInitScript(() => {
        const w = window as unknown as { __cls?: number };
        w.__cls = 0;
        new PerformanceObserver((list) => {
            for (const entry of list.getEntries() as PerformanceEntry[]) {
                const shift = entry as PerformanceEntry & {
                    value: number;
                    hadRecentInput: boolean;
                };
                if (!shift.hadRecentInput) w.__cls = (w.__cls ?? 0) + shift.value;
            }
        }).observe({ type: "layout-shift", buffered: true });
    });
}

const cls = (page: Page) =>
    page.evaluate(() => (window as unknown as { __cls?: number }).__cls ?? 0);

async function setTheme(page: Page, theme: "light" | "dark"): Promise<void> {
    await page.evaluate(
        (value) => document.documentElement.setAttribute("data-theme", value),
        theme,
    );
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

async function axeOpenState(page: Page) {
    await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(
        async ([selector, tags]) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const result = await (window as any).axe.run(selector, {
                runOnly: { type: "tag", values: tags },
            });
            const hard = (list: { impact?: string }[]) =>
                list.filter((v) => v.impact === "serious" || v.impact === "critical").length;
            return {
                serious: hard(result.violations),
                violations: result.violations.map((v: { id: string }) => v.id),
                incomplete: result.incomplete.length,
                incompleteIds: result.incomplete.map((v: { id: string }) => v.id),
                incompleteTargets: result.incomplete.flatMap(
                    (v: { id: string; nodes: { target: string[] }[] }) =>
                        v.nodes.map((n) => `${v.id}:${n.target.join(" ")}`),
                ),
            };
        },
        [OPEN, TAGS] as const,
    );
}

const isOpen = (page: Page) =>
    page.evaluate(() => {
        const dialog = document.getElementById("shortcut-help") as HTMLDialogElement | null;
        return !!dialog?.open;
    });

/* ───────────────── 1. Closed State: 0 Requests / 0 Markers / 0 Shift ───────────────── */

test("Closed state: dialog closed, 0 [data-overlay], no shortcuts/overlay chunk download, CLS=0", async ({
    page,
}) => {
    await watchCls(page);
    const seen: string[] = [];
    page.on("request", (request) => seen.push(request.url()));
    await page.goto("/", { waitUntil: "load" });
    await page.waitForTimeout(900);

    expect(await page.locator("[data-overlay]").count()).toBe(0);
    expect(await page.locator(DIALOG).isVisible()).toBe(false);
    expect(
        seen.filter((url) => CHUNK.test(url)),
        "Closed state must not download the quick-reference chunk.",
    ).toEqual([]);
    expect(await cls(page), "Closed state layout offset is zero.").toBeLessThan(0.01);

    await shot(page, "shortcuts-closed-1440.png");
});

/* ───────────────── 2. `?` Open / Structure / Focus / Esc Return ───────────────── */

test("1440: `?` opens dialog (role/aria, focus inside, 0 shift), Esc closes and returns focus", async ({
    page,
}) => {
    await watchCls(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "load" });
    await page.locator("#nav-menu-btn").focus();
    await page.keyboard.press("?");

    await expect(page.locator(DIALOG)).toBeVisible();
    expect(await isOpen(page)).toBe(true);
    await expect(page.locator(OPEN)).toHaveAttribute("aria-modal", "true");
    await expect(page.locator(DIALOG)).toHaveAttribute("role", "dialog");
    await expect(page.locator(DIALOG)).toHaveAttribute("aria-labelledby", "shortcut-help-title");
    expect(
        await page.evaluate(() => {
            const dialog = document.getElementById("shortcut-help")!;
            return !!document.activeElement && dialog.contains(document.activeElement);
        }),
        "Focus stays within the dialog after opening.",
    ).toBe(true);
    expect(await page.locator(`${DIALOG} .ovl__row`).count()).toBeGreaterThanOrEqual(5);
    // Shortcut entries must be keycaps, not plain text
    expect(await page.locator(`${DIALOG} kbd.ovl__kbd`).count()).toBeGreaterThanOrEqual(5);
    await page.waitForTimeout(200);
    await shot(page, "shortcuts-1440-light.png");

    await page.keyboard.press("Escape");
    await expect(page.locator(OPEN)).toHaveCount(0);
    expect(await isOpen(page)).toBe(false);
    expect(
        await page.evaluate(() => document.activeElement?.id),
        "Focus returns to the trigger button after focus handling.",
    ).toBe("nav-menu-btn");
    expect(await cls(page), "Full open-close process layout offset is zero.").toBeLessThan(0.01);
});

/* ───────────────── 3. Ctrl/Cmd + / ───────────────── */

test("1440: Ctrl/Cmd + / also opens, and does not open two panels simultaneously with `?`", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "load" });
    await page.keyboard.press("ControlOrMeta+/");
    await expect(page.locator(DIALOG)).toBeVisible();
    await expect(page.locator(OPEN)).toHaveCount(1);
    // Legacy cheatsheet sheet (overlay-sheets.ts) also carries [data-overlay="shortcuts"] — only one allowed
    expect(await page.locator(".ovl:not(#shortcut-help)").count()).toBe(0);

    await page.keyboard.press("Escape");
    await expect(page.locator(OPEN)).toHaveCount(0);

    await page.keyboard.press("?");
    await expect(page.locator(OPEN)).toHaveCount(1);
    expect(
        await page.locator(".ovl").count(),
        "Window capture layer truncates overlay.ts of `?` branch.",
    ).toBe(0);
});

/* ───────────────── 4. All Three Close Paths Return Focus ───────────────── */

for (const how of ["esc", "close", "scrim"] as const) {
    test(`Close path ${how}: close dialog and return focus to trigger element`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto("/", { waitUntil: "load" });
        await page.locator("[data-share-action='wechat']").count();
        await page.evaluate(() => document.getElementById("nav-menu-btn")?.focus());
        await page.keyboard.press("?");
        await expect(page.locator(DIALOG)).toBeVisible();

        if (how === "esc") await page.keyboard.press("Escape");
        if (how === "close") await page.locator("[data-shortcut-close]").click();
        if (how === "scrim") await page.mouse.click(8, 8);

        await expect(page.locator(OPEN)).toHaveCount(0);
        expect(await isOpen(page)).toBe(false);
        expect(await page.evaluate(() => document.activeElement?.id)).toBe("nav-menu-btn");
        expect(
            await page.evaluate(() => document.documentElement.style.overflow),
            "Scroll lock is released.",
        ).toBe("");
    });
}

/* ───────────────── 5. No Key Stealing Inside Inputs ───────────────── */

test("Typing `?` inside input does not open dialog (input / textarea / contenteditable / site search box)", async ({
    page,
}) => {
    await page.goto("/", { waitUntil: "load" });
    await page.evaluate(() => {
        const host = document.createElement("div");
        host.id = "probe-host";
        host.style.cssText =
            "position:fixed;inset:40px auto auto 40px;z-index:99999;background:#fff";
        host.innerHTML =
            '<input id="probe-input" type="text" aria-label="probe input">' +
            '<textarea id="probe-textarea" aria-label="probe textarea"></textarea>' +
            '<div id="probe-editable" contenteditable="true" role="textbox" aria-label="probe editable" style="min-height:20px;border:1px solid #000"></div>';
        document.body.appendChild(host);
    });

    for (const selector of ["#probe-input", "#probe-textarea", "#probe-editable"]) {
        await page.locator(selector).click();
        await page.keyboard.type("?");
        await expect(page.locator(DIALOG)).not.toBeVisible();
        expect(
            await page.evaluate((sel) => {
                const el = document.querySelector(sel) as HTMLElement;
                return el.isContentEditable ? el.textContent : (el as HTMLInputElement).value;
            }, selector),
            `${selector} Must fully receive the query mark?.`,
        ).toBe("?");
        await page.keyboard.press("Backspace");
    }

    // Site search box (Pagefind): open search overlay first, then press `?` inside input
    await page.locator("pagefind-modal-trigger button").click();
    const searchInput = page.locator("pagefind-modal .pf-input");
    await expect(searchInput).toBeVisible();
    await searchInput.click();
    await page.keyboard.type("?");
    expect(await isOpen(page), "Search box must not open quick reference at `?`.").toBe(false);
});

/* ───────────────── 6. 390 Mobile Breakpoint ───────────────── */

test("390: `?` opens bottom full-width sheet, close returns to closed state", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "load" });
    await page.keyboard.press("?");
    await expect(page.locator(DIALOG)).toBeVisible();
    const box = await page.locator(`${DIALOG} .shortcut-help__panel`).boundingBox();
    expect(box).not.toBeNull();
    // Scroll lock is `html{overflow:hidden}` + base.css scrollbar-gutter:stable — the 15px scrollbar gutter
    // remains occupied (that's what guarantees 0 shift on open/close), so fixed layers can use clientWidth minus gutter.
    const layout = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
    }));
    expect(Math.round(box!.x), "Left sticky edge applies; sheet is not a centered card.").toBe(0);
    expect(
        Math.round(box!.width),
        "Mobile panel occupies full visible width.",
    ).toBeGreaterThanOrEqual(layout.clientWidth - 16);
    expect(Math.round(box!.y + box!.height), "Panel bottom padding is set.").toBeGreaterThanOrEqual(
        842,
    );
    await page.waitForTimeout(200);
    await shot(page, "shortcuts-390-light.png");

    await page.keyboard.press("Escape");
    await expect(page.locator(OPEN)).toHaveCount(0);
});

/* ───────────────── 7. axe: Open State serious/critical/incomplete All Zero ───────────────── */

for (const theme of ["light", "dark"] as const) {
    test(`axe @${theme}: open state serious=0 incomplete=0`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto("/", { waitUntil: "load" });
        await setTheme(page, theme);
        await page.keyboard.press("?");
        await expect(page.locator(DIALOG)).toBeVisible();
        await page.evaluate(() =>
            document
                .querySelectorAll("[data-overlay]")
                .forEach((node) =>
                    node.getAnimations({ subtree: true }).forEach((a) => a.finish()),
                ),
        );
        await page.waitForTimeout(120);
        const result = await axeOpenState(page);
        console.log(`[axe] shortcuts ${theme} ${JSON.stringify(result)}`);
        expect(result.serious, `serious: ${result.violations.join(",")}`).toBe(0);
        expect(result.incomplete, `incomplete: ${result.incompleteIds.join(",")}`).toBe(0);
        await shot(page, `shortcuts-1440-${theme}.png`);
    });
}

/* ───────────────── 8. reduced-motion: No Running Animations ───────────────── */

test.describe("prefers-reduced-motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("reduced-motion: open state 0 running animations", async ({ page }) => {
        await page.goto("/", { waitUntil: "load" });
        await page.keyboard.press("?");
        await expect(page.locator(DIALOG)).toBeVisible();
        await page.waitForTimeout(300);
        const running = await page.evaluate(() => {
            const dialog = document.getElementById("shortcut-help")!;
            return dialog.getAnimations({ subtree: true }).filter((a) => a.playState === "running")
                .length;
        });
        console.log(`[motion] shortcuts dialog running=${running}`);
        expect(running, "Running animations must be 0 under reduced-motion").toBe(0);
    });
});
