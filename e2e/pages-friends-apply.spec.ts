import { test, expect, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * M8-5c · Friend link application modal (steps / copy / issue template)
 *
 * Criteria:
 * 1. Open: Click "Apply via GitHub" → native dialog opens (`[hidden]` removed + `data-overlay`).
 * Focus moves into close button; sheet centered at 1440, bottom at 390.
 * 2. Close via three paths: close button / Esc / click backdrop; all three must return focus to the trigger link.
 * 3. Copy via two paths (stub navigator.clipboard): success shows visible "Copied"; failure shows visible failure text.
 * and source text is selected (not silent). "Copy all" yields 4 lines.
 * 4. 0 horizontal overflow (dialog open state, 1440 / 390).
 * 5. axe: dialog itself serious/critical = 0 (light + dark × 1440 / 390).
 * 6. Frontend does not persist token, does not call API: CTA only points to .github/ISSUE_TEMPLATE/friend-link.yml.
 * Dialog rect + top panel padding (used to judge center / bottom)
 *
 * Run: PW_PREVIEW_PORT=<port> pnpm exec playwright test e2e/pages-friends-apply.spec.ts --reporter=list --retries=0 (requires built dist/).
 */

const ROOT = process.cwd();
const AXE_SOURCE = readFileSync(path.join(ROOT, "node_modules/axe-core/axe.min.js"), "utf8");
const SHOTS = path.resolve(ROOT, "docs/governance/_reviews/friends-apply/screens");
const TEMPLATE_URL = "https://github.com/Smart-Chou/zcblog/issues/new?template=friend-link.yml";

const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

const TRIGGER = ".friends-gh";
const DIALOG = "#friend-apply";

async function openPage(page: Page, theme: Theme, width: number): Promise<void> {
    await page.setViewportSize({ width, height: 900 });
    const response = await page.goto("/friends/", { waitUntil: "load" });
    expect(response?.status(), "GET /friends/").toBe(200);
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
}

async function shot(page: Page, name: string): Promise<void> {
    if (!existsSync(SHOTS)) mkdirSync(SHOTS, { recursive: true });
    const file = path.join(SHOTS, `${name}.png`);
    await page.screenshot({ path: file });
    console.log(`[shot] ${name} → ${file}`);
}

/** Dialog rectangle + top-layer panel padding (used to determine centering / bottom docking). */
async function geometry(page: Page) {
    return page.evaluate((sel) => {
        const el = document.querySelector<HTMLDialogElement>(sel);
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return {
            open: el.open,
            hidden: el.hasAttribute("hidden"),
            display: style.display,
            overlay: el.getAttribute("data-overlay"),
            role: el.getAttribute("role"),
            modal: el.getAttribute("aria-modal"),
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            top: Math.round(rect.top),
            bottom: Math.round(rect.bottom),
            width: Math.round(rect.width),
            radiusTop: style.borderTopLeftRadius,
            radiusBottom: style.borderBottomLeftRadius,
            viewportW: document.documentElement.clientWidth,
            /** Body width = available width after removing scrollbar-gutter (base.css desktop stable resident 15px). */
            usableW: document.body.clientWidth,
            viewportH: window.innerHeight,
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
        };
    }, DIALOG);
}

test.describe("open / close / focus", () => {
    for (const theme of THEMES) {
        test(`1440 ${theme}: centered + focus moves in + Esc restores.`, async ({ page }) => {
            await openPage(page, theme, 1440);
            await expect(page.locator(DIALOG)).toBeHidden();

            await page.locator(TRIGGER).click();
            await expect(page.locator(DIALOG)).toBeVisible();

            const g = await geometry(page);
            expect(g).not.toBeNull();
            console.log(
                `[geometry-raw] innerWidth=${await page.evaluate(() => window.innerWidth)} ` +
                    `clientWidth=${g!.clientWidth} left=${g!.left} right=${g!.right} width=${g!.width} top=${g!.top} bottom=${g!.bottom}`,
            );
            expect(g!.open, "Native dialog.open").toBe(true);
            expect(g!.hidden, "[hidden] Already removed").toBe(false);
            expect(g!.overlay, "data-overlay marker (project overlay convention)").toBe(
                "friend-apply",
            );
            expect(g!.modal).toBe("true");
            expect(g!.width, "Desktop fixed 34rem=544").toBe(544);
            // Backdrop: click dialog body (content layer is.fa__inner, top-left must fall in backdrop area)
            expect(Math.abs(g!.left - (g!.usableW - g!.right))).toBeLessThanOrEqual(2);
            expect(Math.abs(g!.top - (g!.viewportH - g!.bottom))).toBeLessThanOrEqual(2);
            console.log(
                `[geometry] 1440/${theme} ${g!.width}px left=${g!.left} top=${g!.top} usable=${g!.usableW}`,
            );

            await expect(page.locator(`${DIALOG} [data-fa-close]`)).toBeFocused();
            await shot(page, `apply-${theme}-1440`);

            await page.keyboard.press("Escape");
            await expect(page.locator(DIALOG)).toBeHidden();
            const after = await geometry(page);
            expect(after!.overlay, "Mark removed on close").toBeNull();
            expect(after!.display, "[hidden] explicit display:none").toBe("none");
            await expect(page.locator(TRIGGER)).toBeFocused();
        });
    }

    test("Success: single field + copy all both have visible copy", async ({ page }) => {
        await openPage(page, "light", 390);
        await page.locator(TRIGGER).click();
        await expect(page.locator(DIALOG)).toBeVisible();

        const g = await geometry(page);
        expect(g!.width, "Full width at 390 (= available width)").toBe(g!.usableW);
        expect(g!.left).toBe(0);
        expect(
            Math.abs(g!.bottom - g!.viewportH),
            "Bottom flush with viewport",
        ).toBeLessThanOrEqual(1);
        expect(g!.radiusTop, "Top rounded corners").not.toBe("0px");
        expect(g!.scrollWidth, "Zero horizontal overflow when overlay opens").toBeLessThanOrEqual(
            g!.clientWidth + 1,
        );
        console.log(
            `[geometry] 390 ${g!.width}×${g!.bottom - g!.top} bottom=${g!.bottom}/${g!.viewportH}`,
        );
        await shot(page, "apply-light-390");

        await page.locator(`${DIALOG} [data-fa-close]`).click();
        await expect(page.locator(DIALOG)).toBeHidden();
        await expect(page.locator(TRIGGER)).toBeFocused();

        // Failure: visible copy + text already selected (not silent)
        await page.locator(TRIGGER).click();
        await expect(page.locator(DIALOG)).toBeVisible();
        await page.mouse.click(20, 20);
        await expect(page.locator(DIALOG)).toBeHidden();
        await expect(page.locator(TRIGGER)).toBeFocused();
    });
});

test.describe("copy paths (stub navigator.clipboard)", () => {
    async function stubClipboard(page: Page, mode: "ok" | "reject") {
        await page.evaluate((kind) => {
            const sink: string[] = [];
            (window as unknown as { __copied: string[] }).__copied = sink;
            Object.defineProperty(navigator, "clipboard", {
                configurable: true,
                value: {
                    writeText: (text: string) => {
                        if (kind === "reject") return Promise.reject(new Error("blocked"));
                        sink.push(text);
                        return Promise.resolve();
                    },
                },
            });
        }, mode);
    }

    test("Failure copy is visible (not screen-reader only): contrast / size both positive", async ({
        page,
    }) => {
        await openPage(page, "light", 390);
        await page.locator(TRIGGER).click();
        await stubClipboard(page, "ok");

        const status = page.locator("[data-fa-status]");
        await page.locator("[data-fa-copy]").first().click();
        await expect(status).toHaveText("Copied");
        await expect(status).toHaveAttribute("data-tone", "ok");
        await expect(status).toBeVisible();
        await shot(page, "copy-ok-390");

        const first = await page.evaluate(() => {
            const text =
                document.querySelector<HTMLElement>("[data-fa-value]")?.textContent?.trim() ?? "";
            return { text, copied: (window as unknown as { __copied: string[] }).__copied.slice() };
        });
        expect(first.copied[0], "Clipboard receives that field text").toBe(first.text);

        await page.locator("[data-fa-copy-all]").click();
        await expect(status).toHaveText("All site info copied");
        const all = await page.evaluate(
            () => (window as unknown as { __copied: string[] }).__copied.at(-1) ?? "",
        );
        expect(all.split("\n").length, "Copy all = 4 lines").toBe(4);
        expect(all.split("\n")[0]).toContain(": ");
    });

    test("axe (dialog open)", async ({ page }) => {
        await openPage(page, "light", 390);
        await page.locator(TRIGGER).click();
        await stubClipboard(page, "reject");

        const status = page.locator("[data-fa-status]");
        await page.locator("[data-fa-copy]").first().click();
        await expect(status).toHaveAttribute("data-tone", "error");
        await expect(status).toContainText("Copy failed");
        await expect(status).toBeVisible();
        // Failure message is visible (not screen-reader only): contrast / size are both positive
        const box = await status.boundingBox();
        expect(box!.height).toBeGreaterThan(8);
        await shot(page, "copy-fail-390");

        const sel = await page.evaluate(() => {
            const selected = window.getSelection()?.toString() ?? "";
            const text =
                document.querySelector<HTMLElement>("[data-fa-value]")?.textContent?.trim() ?? "";
            return { selected, text };
        });
        expect(sel.selected.trim(), "Source text selected on failure").toBe(sel.text);
    });
});

/* ───────────────── axe ───────────────── */

type AxeViolation = { id: string; impact: string | null; nodes: unknown[] };

async function runAxe(page: Page, selector?: string) {
    await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(async (sel) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const axe = (window as any).axe;
        const scope = sel ? document.querySelector(sel) : document;
        const result = (await axe.run(scope ?? document, {
            runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
            resultTypes: ["violations", "incomplete"],
        })) as { violations: AxeViolation[]; incomplete: AxeViolation[] };
        const map = (list: AxeViolation[]) =>
            list.map((v) => ({
                id: v.id,
                impact: v.impact,
                nodes: v.nodes.length,
                targets: (v.nodes as { target?: unknown[] }[]).map((n) =>
                    String((n.target ?? []).join(" ")),
                ),
            }));
        return { violations: map(result.violations), incomplete: map(result.incomplete) };
    }, selector);
}

test.describe("0 horizontal overflow: 375 / 768 / 1440 × closed / open", () => {
    for (const theme of THEMES) {
        for (const width of [1440, 390] as const) {
            test(`axe ${theme}@${width}`, async ({ page }) => {
                test.setTimeout(150_000);
                await openPage(page, theme, width);
                await page.locator(TRIGGER).click();
                await expect(page.locator(DIALOG)).toBeVisible();

                const scoped = await runAxe(page, DIALOG);
                const serious = scoped.violations.filter(
                    (v) => v.impact === "serious" || v.impact === "critical",
                );
                console.log(
                    `[axe] dialog ${theme}@${width}: serious=${serious.length} total=${scoped.violations.length} incomplete=${scoped.incomplete.length}`,
                );
                if (scoped.violations.length)
                    console.log(`[axe] ${theme}@${width} ${JSON.stringify(scoped.violations)}`);
                expect(
                    serious.map((v) => `${v.id}(${v.nodes})`),
                    `Overlays ${theme}@${width}: serious/critical`,
                ).toEqual([]);

                const full = await runAxe(page);
                const fullSerious = full.violations.filter(
                    (v) => v.impact === "serious" || v.impact === "critical",
                );
                console.log(
                    `[axe] page ${theme}@${width}: serious=${fullSerious.length} ${JSON.stringify(
                        fullSerious.map((v) => ({ id: v.id, targets: v.targets.slice(0, 3) })),
                    )}`,
                );
            });
        }
    }
});

test("Avatar initial contrast", async ({ page }) => {
    for (const theme of THEMES) {
        for (const width of [375, 768, 1440] as const) {
            for (const state of ["closed", "open"] as const) {
                await openPage(page, theme, width);
                if (state === "open") await page.locator(TRIGGER).click();
                const result = await page.evaluate(() => {
                    const doc = document.documentElement;
                    const limit = doc.clientWidth;
                    const offenders = [...document.querySelectorAll("body *")]
                        .filter((el) => {
                            const rect = el.getBoundingClientRect();
                            return rect.width > 0 && rect.right > limit + 1;
                        })
                        .slice(0, 5)
                        .map(
                            (el) =>
                                `${el.tagName.toLowerCase()} right=${Math.round(el.getBoundingClientRect().right)}`,
                        );
                    return {
                        scrollWidth: doc.scrollWidth,
                        clientWidth: doc.clientWidth,
                        offenders,
                    };
                });
                expect(
                    result.scrollWidth,
                    `${width}/${theme}/${state}: ${result.scrollWidth} > ${result.clientWidth}`,
                ).toBeLessThanOrEqual(result.clientWidth + 1);
                expect(
                    result.offenders,
                    `${width}/${theme}/${state}: out-of-bounds elements`,
                ).toEqual([]);
            }
        }
    }
});

test("EN page: same dialog + English copy.", async ({ page }) => {
    await page.goto("/friends/", { waitUntil: "load" });
    await page.locator(TRIGGER).click();
    await expect(page.locator(`${DIALOG} .fa__title`)).toHaveText("Apply for a friend link");
    await expect(page.locator(`${DIALOG} [data-fa-close]`)).toHaveAttribute(
        "aria-label",
        "Close this sheet",
    );
    await expect(page.locator(`${DIALOG} .fa__cta`)).toHaveAttribute("href", TEMPLATE_URL);
    await page.keyboard.press("Escape");
    await expect(page.locator(DIALOG)).toBeHidden();
});

/* ───────────────── Network / Template Link Contract ───────────────── */

test("0 requests + only point to template files", async ({ page }) => {
    // Third-party tracking on the page (umami / GTM) is unrelated to this card: it exists in the baseline, so focus only on
    // additional requests from opening modals / copying / clicking CTAs, especially avoid GitHub.
    const ANALYTICS = /(umami\.|googletagmanager\.com|google-analytics\.com)/;
    const outbound: string[] = [];
    page.on("request", (req) => {
        const url = req.url();
        if (!url.startsWith("http://127.0.0.1") && !ANALYTICS.test(url)) outbound.push(url);
    });

    await openPage(page, "light", 1440);
    await page.locator(TRIGGER).click();
    await expect(page.locator(DIALOG)).toBeVisible();

    const link = page.locator(`${DIALOG} .fa__cta`);
    await expect(link).toHaveAttribute("href", TEMPLATE_URL);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
    // Entry points remain direct links (no functionality downgrade without JS)
    await expect(page.locator(TRIGGER)).toHaveAttribute("href", TEMPLATE_URL);
    await expect(page.locator(TRIGGER)).toHaveAttribute("aria-haspopup", "dialog");

    // Modal contains 0 form submissions, 0 tokens: no token-like strings in DOM
    const html = await page.locator(DIALOG).evaluate((el) => el.outerHTML);
    expect(html).not.toMatch(/(token|secret|bearer|authorization)/i);
    expect(html).not.toContain("api.github.com");

    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 500)));
    expect(outbound, "Open overlay + interaction must not trigger external requests").toEqual([]);
    expect(page.url(), "Not navigated away").toContain("/friends/");
});
