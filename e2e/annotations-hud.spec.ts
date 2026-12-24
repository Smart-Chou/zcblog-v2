import { test, expect, type Page } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * M7-4c · Annotation HUD (list / jump / delete)
 *
 * Criteria grouped into five:
 *  A. **Closed state**: no annotations → entry button not rendered, 0 annotation-hud JS requests;
 *  B. **List**: when annotations exist, entry shows count → open list with "text summary + time", items ordered by paragraph;
 *  click item → panel closes, scroll to corresponding highlight and briefly emphasize;
 *  C. **Delete**: delete one → list and highlight disappear in sync, refresh does not reappear; delete all → empty state +
 *  entry disappears + refresh still 0 requests;
 *  D. **Desktop 1440**: right-side overlay does not horizontally overlap main column; Esc / close key both close, focus returns to entry;
 *  E. **Mobile 390**: drawer sticks to bottom, overlay visible, scroll lock restored after close and returns to original scroll position,
 *  click overlay to close, focus returns, no horizontal overflow; axe serious = 0 (light/dark).
 *
 * Screenshots (docs/_reviews/annotations-hud/screens) are skipped by default; only `ANNOTATIONS_HUD_SHOTS=1` is persisted.
 */

const ARTICLE = "/article/blog-as-a-product/";
const HUD = "[data-annotation-hud]";
const TRIGGER = "[data-annotation-hud-trigger]";
const BADGE = "[data-annotation-hud-count]";
const PANEL = "[data-annotation-hud-panel]";
const LIST = "[data-annotation-hud-list]";
const ITEM = "[data-annotation-hud-item]";
const JUMP = "[data-annotation-hud-jump]";
const DELETE = "[data-annotation-hud-delete]";
const EMPTY = "[data-annotation-hud-empty]";
const SCRIM = ".annotation-hud__scrim";
const LAYER = "[data-annotation-layer]";
const TOOLBAR = "[data-annotation-toolbar]";
const ACTION = '[data-annotation-action="toggle"]';
const MARK = "mark.annotation-mark";
const CONTENT = "#post-content .article-content";

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

const SHOTS = process.env.ANNOTATIONS_HUD_SHOTS === "1";
const SHOT_DIR = path.join("docs", "_reviews", "annotations-hud", "screens");

async function resetStorage(page: Page): Promise<void> {
    await page.goto(ARTICLE, { waitUntil: "domcontentloaded" });
    await page.evaluate(() => {
        try {
            localStorage.removeItem("zcblog:annotations:v1");
        } catch {
            /* Incognito mode has no storage: use case degrades to memory, still valid */
        }
    });
    await page.reload({ waitUntil: "load" });
}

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
        await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
    });
}

/** Select `length` characters in the `blockIndex`th paragraph of the body (starting from the first non-whitespace character). */
async function selectParagraph(page: Page, blockIndex = 0, length = 20): Promise<string> {
    await page.locator(CONTENT).scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    const text = await page.evaluate(
        ([index, want]) => {
            const host = document.querySelector("#post-content .article-content");
            if (!host) throw new Error("article body container not found");
            const block = host.querySelectorAll("p")[index as number];
            if (!block) throw new Error(`block ${index} does not exist`);
            block.scrollIntoView({ block: "center" });
            const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
            let node: Text | null = null;
            while (walker.nextNode()) {
                const candidate = walker.currentNode as Text;
                if (candidate.data.trim().length >= 20) {
                    node = candidate;
                    break;
                }
            }
            if (!node) throw new Error("no long enough text node in block");
            const start = node.data.search(/\S/u);
            const end = Math.min(start + (want as number), node.data.length);
            const range = document.createRange();
            range.setStart(node, start);
            range.setEnd(node, end);
            const selection = window.getSelection()!;
            selection.removeAllRanges();
            selection.addRange(range);
            document.dispatchEvent(new Event("selectionchange"));
            return node.data.slice(start, end);
        },
        [blockIndex, length] as const,
    );
    await expect(page.locator(TOOLBAR)).toBeVisible();
    return text;
}

async function addHighlight(page: Page, blockIndex = 0, length = 20): Promise<string> {
    const selected = await selectParagraph(page, blockIndex, length);
    await page.waitForTimeout(80);
    await page.locator(ACTION).click();
    await expect(page.locator(MARK).nth(blockIndex)).toBeVisible();
    return selected;
}

async function openPanel(page: Page): Promise<void> {
    await page.locator(TRIGGER).click();
    await expect(page.locator(PANEL)).toBeVisible();
}

async function axe(
    page: Page,
    context = "body",
): Promise<{ serious: number; total: number; detail: unknown[] }> {
    await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(
        async ([tags, ctx]) => {
            const result = await (window as unknown as { axe: { run: Function } }).axe.run(ctx, {
                runOnly: { type: "tag", values: tags },
            });
            const serious = result.violations.filter(
                (v: { impact?: string }) => v.impact === "serious" || v.impact === "critical",
            );
            return {
                serious: serious.length,
                total: result.violations.length,
                detail: serious.map((v: { id: string; nodes: { target: string[] }[] }) => ({
                    id: v.id,
                    nodes: v.nodes.map((node) => node.target.join(" ")),
                })),
            };
        },
        [TAGS, context] as const,
    );
}

async function shot(page: Page, name: string): Promise<void> {
    if (!SHOTS) return;
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: path.join(SHOT_DIR, `${name}.png`), fullPage: false });
}

test.describe("M7-4c · Annotation HUD", () => {
    test.beforeEach(async ({ page }) => {
        page.on("pageerror", (error) => console.log("[pageerror]", error.message));
        page.on("console", (message) => {
            if (message.type() === "error") console.log("[console]", message.text());
        });
        await resetStorage(page);
    });

    test("Closed state: entry not rendered, 0 HUD requests", async ({ page }) => {
        const requests: string[] = [];
        page.on("request", (request) => {
            const url = request.url();
            if (/annotation-hud[^/]*\.js/u.test(url)) requests.push(url);
        });

        await page.reload({ waitUntil: "load" });
        await settle(page);

        await expect(page.locator(HUD)).toHaveCount(1);
        await expect(page.locator(TRIGGER)).toBeHidden();
        await expect(page.locator(PANEL)).toBeHidden();
        expect(
            requests,
            `Closed state should not send HUD requests:${requests.join(", ")}`,
        ).toHaveLength(0);
    });

    test("Add two → entry count 2 → list shows summary and time → click item scrolls to highlight and emphasizes", async ({
        page,
    }) => {
        const first = await addHighlight(page, 0, 18);
        const second = await addHighlight(page, 1, 18);

        await expect(page.locator(LAYER)).toHaveAttribute("data-annotation-count", "2");
        await expect(page.locator(TRIGGER)).toBeVisible();
        await expect(page.locator(BADGE)).toHaveText("2");
        await expect(page.locator(TRIGGER)).toHaveAttribute("aria-expanded", "false");

        await openPanel(page);
        await expect(page.locator(TRIGGER)).toHaveAttribute("aria-expanded", "true");
        await expect(page.locator(ITEM)).toHaveCount(2);

        const quotes = await page.locator(`${LIST} .annotation-hud__quote`).allTextContents();
        expect(quotes[0]).toBe(first);
        expect(quotes[1]).toBe(second);

        const time = page.locator(`${ITEM}`).first().locator("time");
        await expect(time).not.toHaveText("");
        await expect(time).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}T/u);

        // Jump back to first: panel closes, scrolls to it, briefly emphasizes
        await page.locator(JUMP).first().click();
        await expect(page.locator(PANEL)).toBeHidden();
        await expect(page.locator(TRIGGER)).toHaveAttribute("aria-expanded", "false");

        const mark = page.locator(MARK).first();
        await expect(mark).toHaveClass(/is-annotation-focus/u);
        const box = await mark.boundingBox();
        const viewport = page.viewportSize()!;
        expect(box).not.toBeNull();
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);
        await expect(mark).toHaveText(first);
        await shot(page, "jump-emphasis-1440-light");

        // Emphasis is "brief": 1.6s then self-dismisses
        await expect(mark).not.toHaveClass(/is-annotation-focus/u, { timeout: 4000 });
    });

    test("Delete one: list and highlight disappear in sync, refresh does not reappear; delete all shows empty state", async ({
        page,
    }) => {
        await addHighlight(page, 0, 18);
        await addHighlight(page, 1, 18);
        await openPanel(page);
        await expect(page.locator(ITEM)).toHaveCount(2);

        await page.locator(DELETE).first().click();
        await expect(page.locator(ITEM)).toHaveCount(1);
        await expect(page.locator(MARK)).toHaveCount(1);
        await expect(page.locator(LAYER)).toHaveAttribute("data-annotation-count", "1");
        await expect(page.locator(BADGE)).toHaveText("1");
        await shot(page, "panel-after-delete-1440-light");

        const stored = await page.evaluate(() => {
            const raw = localStorage.getItem("zcblog:annotations:v1");
            return raw ? JSON.parse(raw) : null;
        });
        expect(stored.records).toHaveLength(1);
        expect(stored.records[0].blockIndex).toBe(1);

        await page.reload({ waitUntil: "load" });
        await settle(page);
        await expect(page.locator(MARK)).toHaveCount(1);
        await expect(page.locator(TRIGGER)).toBeVisible();
        await expect(page.locator(BADGE)).toHaveText("1");

        // Last one also deleted: empty state, entry gone, body no residue
        await openPanel(page);
        await page.locator(DELETE).first().click();
        await expect(page.locator(ITEM)).toHaveCount(0);
        await expect(page.locator(EMPTY)).toBeVisible();
        await expect(page.locator(MARK)).toHaveCount(0);
        await expect(page.locator(LAYER)).toHaveAttribute("data-annotation-count", "0");
        await expect(page.locator(TRIGGER)).toBeHidden();
        await shot(page, "empty-state-1440-light");

        await page.locator(PANEL).locator("[data-annotation-hud-close]").first().click();
        await expect(page.locator(PANEL)).toBeHidden();

        await page.reload({ waitUntil: "load" });
        await settle(page);
        await expect(page.locator(MARK)).toHaveCount(0);
        await expect(page.locator(TRIGGER)).toBeHidden();
    });

    test("1440 desktop: right overlay does not press main column; Esc / close key close and return focus", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.reload({ waitUntil: "load" });
        await addHighlight(page, 0, 18);

        await openPanel(page);
        await shot(page, "panel-1440-light");

        const panel = await page.locator(PANEL).boundingBox();
        const content = await page.locator(CONTENT).boundingBox();
        expect(panel).not.toBeNull();
        expect(content).not.toBeNull();
        const overlapX =
            panel!.x < content!.x + content!.width && panel!.x + panel!.width > content!.x;
        expect(overlapX, "Overlay should not cover main content column").toBe(false);

        await page.keyboard.press("Escape");
        await expect(page.locator(PANEL)).toBeHidden();
        await expect(page.locator(TRIGGER)).toBeFocused();

        // Close key (inside panel)
        await openPanel(page);
        await page.locator(PANEL).locator("[data-annotation-hud-close]").first().click();
        await expect(page.locator(PANEL)).toBeHidden();
        await expect(page.locator(TRIGGER)).toBeFocused();
    });

    test("390 drawer: bottom-stick / scroll lock and restore / overlay and Esc close / focus return / no horizontal overflow", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.reload({ waitUntil: "load" });
        await addHighlight(page, 0, 16);

        // Scroll to body middle first, verify return to original position after close
        //
        // ⚠️ 2026-11-20 Fix race (two iterations, note the detours):
        //   ① Original: `scrollTo` → `waitForTimeout(120)` → read scrollY. The value read was an unsettled intermediate.
        //   ② First fix: "wait two frames after scroll finishes, then read", still flaky — because **the page moves on its own before/after the trigger click**:
        //      `block.scrollIntoView({block:"center"})` inside `addHighlight` and image/font loading
        //      keep changing layout; measured `scrollTo(1013)` then auto-moved to **1034** (diff 21px).
        //      So `scrolled=1013` recorded the **phantom value before click**, while `lockScroll()` recorded 1034,
        //      unlock naturally returned to 1034 → assertion consistently off by 21px (probe measured `netDelta: 0`,
        //      **product restore itself is accurate**, the assertion just used the wrong baseline).
        //   ③ Correct fix: **take baseline from the position `lockScroll()` actually recorded** (`body.style.top = "-Npx"`).
        //      That is the value the product promises to restore on unlock, and the true semantic.
        const targetY = await page.evaluate(() => Math.round(window.innerHeight * 1.2));
        await page.evaluate((y) => window.scrollTo(0, y), targetY);
        // Wait for layout stable: two frames + confirm scrollY stops changing (images/fonts keep pushing layout)
        await page.evaluate(async () => {
            let last = -1;
            for (let i = 0; i < 30; i++) {
                await new Promise<void>((r) => requestAnimationFrame(() => r()));
                if (Math.round(window.scrollY) === last) return;
                last = Math.round(window.scrollY);
            }
        });

        await openPanel(page);
        const panel = await page.locator(PANEL).boundingBox();
        const box = await page.evaluate(() => ({
            width: document.documentElement.clientWidth,
            height: document.documentElement.clientHeight,
        }));
        expect(panel).not.toBeNull();
        expect(panel!.x).toBeLessThanOrEqual(1);
        // Drawer full-width bottom; classic scrollbar may take 15px in viewport, allow this magnitude
        expect(panel!.width).toBeGreaterThanOrEqual(box.width - 16);
        expect(Math.abs(panel!.y + panel!.height - box.height)).toBeLessThanOrEqual(16);

        await expect(page.locator(SCRIM)).toBeVisible();
        const locked = await page.evaluate(() => ({
            html: document.documentElement.style.overflow,
            body: document.body.style.position,
            // lockScroll() wrote the "real position when drawer opened" into body.top (-Npx).
            // This is the value the product promises to restore — assertion must align with it, not with the guessed pre-click value.
            top: document.body.style.top,
        }));
        expect(locked.html).toBe("hidden");
        expect(locked.body).toBe("fixed");
        // `top` looks like "-1034px"; 0 or empty means lock didn't actually record position, a product defect
        expect(locked.top, "Scroll lock should record position on open").toMatch(/^-\d+px$/);
        const lockedY = Math.abs(Number.parseInt(locked.top.replace(/[^\d-]/g, ""), 10));
        expect(lockedY, `Abnormal position recorded by scroll lock:${locked.top}`).toBeGreaterThan(
            0,
        );
        await shot(page, "drawer-390-light");

        await page.keyboard.press("Escape");
        await expect(page.locator(PANEL)).toBeHidden();
        await expect(page.locator(TRIGGER)).toBeFocused();
        const unlocked = await page.evaluate(() => ({
            html: document.documentElement.style.overflow,
            body: document.body.style.position,
        }));
        expect(unlocked.html).toBe("");
        expect(unlocked.body).toBe("");
        // ⚠️ 2026-11-20: Baseline uses `lockedY` (position lockScroll actually recorded), not guessed pre-click scrollY.
        // `unlocked.body === ""` only means lock released, restore **has started**, not that scrollTo has settled,
        // so use expect.poll to wait for convergence; **criterion unchanged** (still 2px tolerance), poll timeout = failure.
        await expect
            .poll(
                async () => {
                    const now = await page.evaluate(() => Math.round(window.scrollY));
                    return Math.abs(now - lockedY);
                },
                {
                    message: `drawer should return to the position before locking: ${lockedY}`,
                    timeout: 3000,
                },
            )
            .toBeLessThanOrEqual(2);

        // Click overlay to close
        await openPanel(page);
        await page.locator(SCRIM).click({ position: { x: 195, y: 60 } });
        await expect(page.locator(PANEL)).toBeHidden();
        await expect(page.locator(TRIGGER)).toBeFocused();

        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow, "No horizontal overflow at 390").toBe(false);
    });

    for (const theme of THEMES) {
        test(`axe: HUD open state serious = 0 (${theme})`, async ({ page }) => {
            await page.setViewportSize({ width: 1440, height: 900 });
            await page.reload({ waitUntil: "load" });
            await setTheme(page, theme);
            await addHighlight(page, 0, 18);
            await openPanel(page);
            await settle(page);

            const content = await axe(page, "article.post");
            expect(content.serious, `Main content:${JSON.stringify(content.detail)}`).toBe(0);
            const hud = await axe(page, HUD);
            expect(hud.serious, `HUD: ${JSON.stringify(hud.detail)}`).toBe(0);
            await shot(page, `panel-1440-${theme}`);
        });
    }
});
