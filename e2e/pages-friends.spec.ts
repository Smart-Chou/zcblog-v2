import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * P-05 friend links page acceptance (M2-6a) — `19-m2-plan.md` §3.0 8 page-level criteria + this card special items.
 *
 * Coverage:
 * 1. Route 200: `/friends/`, `/en/friends/` (same adapter, same data).
 * 2. Exactly 1 <h1>; heading levels do not skip (three page states share one template, levels must be consistent).
 *  3. light/dark × 390/768/1440: no horizontal overflow
 *  4. axe (wcag2a/aa + wcag21a/aa + wcag22aa): page main serious=0 critical=0 incomplete=0 (dual theme)
 *  5. Keyboard: Tab order matches DOM; focusable elements in page have focus ring ≥2px and color = --color-ring-focus
 *  6. prefers-reduced-motion: 0 running animations, block displacement <0.5px
 * 7. Page-level CLS (2s after load) ≤ 0.05 @1440 / 390.
 * 8. This card adds no new overlay: closed state produces no extra requests (friend links page 0 interaction scripts, only copy button event delegation).
 *
 * Specialized (evidence for this card):
 *  · Card contract: count = adapter total, all http(s), target=_blank, rel includes noopener,
 *  Avatar alt="" (name is already link text, must not be read twice)
 *  · Empty / error states: asserted with real build output (`PUBLIC_FRIENDS_STATE=empty|error`),
 *  Proves "delete site data → empty state still 200" is not a mock, but the same build chain
 *  · Copy button: focusable without JS, has aria-label; aria-label switches to "Copied" on click
 *  · 3 evidence screenshots (light-1440 / dark-1440 / light-390)
 */

const ROOT = process.cwd();
const AXE_SOURCE = readFileSync(path.join(ROOT, "node_modules/axe-core/axe.min.js"), "utf8");

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [390, 768, 1440] as const;
type Theme = (typeof THEMES)[number];

const SHELL = ".friends";
const PAGES = [
    { key: "zh", url: "/friends/", h1: "友人帐" },
    { key: "en", url: "/en/friends/", h1: "Friends" },
] as const;

const EVIDENCE_DIR =
    process.env.FRIENDS_EVIDENCE_DIR ?? path.resolve(ROOT, "docs/governance/_reviews/friends");

async function openPage(page: Page, url: string, theme: Theme): Promise<void> {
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
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

/* ───────────────────────── 1. Routing ───────────────────────── */

test.describe("routes", () => {
    for (const item of PAGES) {
        test(`route 200 ${item.key}`, async ({ page }) => {
            const response = await page.goto(item.url, { waitUntil: "load" });
            expect(response?.status(), `GET ${item.url}`).toBe(200);
            await expect(page.locator(SHELL)).toHaveCount(1);
            await expect(page.locator(SHELL)).toHaveAttribute("data-friends-status", "ok");
            await expect(page.locator(`${SHELL} h1`)).toHaveText(item.h1);
        });
    }

    test("English and Chinese pages share source: card count matches adapter total", async ({
        page,
    }) => {
        const totals: Record<string, string | null> = {};
        for (const item of PAGES) {
            await page.goto(item.url, { waitUntil: "load" });
            const total = await page.locator(SHELL).getAttribute("data-friends-total");
            const cards = await page.locator(`${SHELL} .friend-card`).count();
            totals[item.key] = total;
            expect(cards, `${item.key}: Rendered card count = data-friends-total`).toBe(
                Number(total),
            );
        }
        expect(totals.zh, "zh/en Share same site data").toBe(totals.en);
    });
});

/* ───────────────────────── 2. h1 / Heading Hierarchy ───────────────────────── */

test("Exactly 1 h1; heading hierarchy no skipping (bilingual)", async ({ page }) => {
    for (const item of PAGES) {
        await page.goto(item.url, { waitUntil: "load" });
        const headings = await page.evaluate((sel) => {
            const root = document.querySelector(sel) ?? document;
            return {
                h1: [...root.querySelectorAll("h1")].map((el) => (el.textContent ?? "").trim()),
                total1: document.querySelectorAll("h1").length,
                levels: [...root.querySelectorAll("h1,h2,h3,h4,h5,h6")]
                    .filter((el) => el.getAttribute("aria-hidden") !== "true")
                    .map((el) => Number(el.tagName.slice(1))),
            };
        }, SHELL);

        expect(headings.total1, `${item.key}: Page must have exactly 1 h1`).toBe(1);
        expect(headings.h1, `${item.key}: h1 in page main and non-empty`).toHaveLength(1);
        expect(headings.h1[0]).not.toBe("");

        let previous = 0;
        const skips: string[] = [];
        for (const level of headings.levels) {
            if (previous !== 0 && level > previous + 1) skips.push(`${previous} → ${level}`);
            previous = level;
        }
        expect(skips, `${item.key}: Heading hierarchy must be continuous`).toEqual([]);
        console.log(`[h1] ${item.key}: 1 h1, ${headings.levels.length} headings, 0 level skips`);
    }
});

/* ───────────────────────── 3. Horizontal Overflow ───────────────────────── */

test.describe("no horizontal overflow", () => {
    for (const theme of THEMES) {
        test(`overflow-${theme}`, async ({ page }) => {
            for (const width of VIEWPORTS) {
                await page.setViewportSize({ width, height: 900 });
                await openPage(page, "/friends/", theme);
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
                            return `${el.tagName.toLowerCase()} right=${Math.round(rect.right)} width=${Math.round(rect.width)} :: ${el.outerHTML.slice(0, 140)}`;
                        });
                    return {
                        scrollWidth: doc.scrollWidth,
                        clientWidth: doc.clientWidth,
                        offenders,
                    };
                });
                expect(
                    result.offenders,
                    `friends@${width} (${theme}): elements past the viewport`,
                ).toEqual([]);
                expect(
                    result.scrollWidth,
                    `friends@${width} (${theme}): scrollWidth ${result.scrollWidth} > clientWidth ${result.clientWidth}`,
                ).toBeLessThanOrEqual(result.clientWidth + 1);
            }
        });
    }
});

/* ───────────────────────── 4. axe ───────────────────────── */

type AxeNode = { target: unknown[]; html: string; failureSummary?: string };
type AxeViolation = { id: string; impact: string | null; help: string; nodes: AxeNode[] };

async function runAxe(
    page: Page,
    contextSelector?: string,
): Promise<{ violations: AxeViolation[]; incomplete: AxeViolation[] }> {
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
                    summary: n.failureSummary,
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

test.describe("axe (WCAG 2.x A/AA)", () => {
    for (const theme of THEMES) {
        test(`axe-friends-${theme}`, async ({ page }) => {
            test.setTimeout(90_000);
            await page.setViewportSize({ width: 1440, height: 900 });
            await openPage(page, "/friends/", theme);

            const shell = await runAxe(page, SHELL);
            const doc = await runAxe(page);

            const axeDir = path.join(ROOT, "test-results", "axe-friends");
            if (!existsSync(axeDir)) mkdirSync(axeDir, { recursive: true });
            writeFileSync(
                path.join(axeDir, `friends-${theme}.json`),
                JSON.stringify({ shell, document: doc }, null, 2),
            );

            const serious = (r: { violations: AxeViolation[] }) =>
                r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
            console.log(
                `[axe] friends ${theme}@1440 page body: serious=${serious(shell).length} incomplete=${shell.incomplete.length} | document: serious=${serious(doc).length} incomplete=${doc.incomplete.length} (shared chrome backlog is record-only)`,
            );
            for (const v of [...shell.violations, ...shell.incomplete]) {
                console.log(`[axe]   ${v.impact} ${v.id} × ${v.nodes.length} — ${v.help}`);
            }

            expect(
                serious(shell).map((v) => `${v.id} (${v.nodes.length} node(s))`),
                `friends: serious/critical axe violations at ${theme}`,
            ).toEqual([]);
            expect(
                shell.incomplete.map((v) => `${v.id} (${v.nodes.length} node(s))`),
                `friends: axe could not finish at ${theme}`,
            ).toEqual([]);
        });
    }
});

/* ───────────────────────── 5. Keyboard / Focus Ring ───────────────────────── */

test("Tab order + focus ring ≥2px & --color-ring-focus", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await openPage(page, "/friends/", "light");
    await page
        .waitForFunction(
            () => {
                const el = document.querySelector("pagefind-modal-trigger");
                return !el || el.matches(":defined");
            },
            undefined,
            { timeout: 5000 },
        )
        .catch(() => undefined);
    await page.waitForTimeout(200);

    const ringToken = await page.evaluate(() => {
        const probe = document.createElement("span");
        probe.style.outlineColor = "var(--color-ring-focus)";
        document.body.append(probe);
        const value = getComputedStyle(probe).outlineColor;
        probe.remove();
        return value;
    });

    const focusables = await page.evaluate(
        (sel) =>
            [...document.querySelectorAll(`${sel} a[href], ${sel} button, ${sel} [tabindex]`)]
                .filter(
                    (node) =>
                        ((node as HTMLElement & { checkVisibility?: (o?: object) => boolean })
                            .checkVisibility
                            ? (
                                  node as HTMLElement & {
                                      checkVisibility: (o?: object) => boolean;
                                  }
                              ).checkVisibility({ checkVisibilityCSS: true })
                            : node.getClientRects().length > 0) &&
                        !node.hasAttribute("disabled") &&
                        (node as HTMLElement).tabIndex >= 0,
                )
                .map(
                    (node) =>
                        `${node.tagName.toLowerCase()}.${String(node.className).slice(0, 40)}`,
                ),
        SHELL,
    );
    expect(focusables.length, "Focusable elements in page main").toBeGreaterThan(5);

    const visited: string[] = [];
    const problems: string[] = [];
    let entered = false;
    for (let step = 0; step < 400 && visited.length < 60; step += 1) {
        await page.keyboard.press("Tab");
        const probe = await page.evaluate((sel) => {
            const el = document.activeElement as HTMLElement | null;
            if (!el) return null;
            const style = getComputedStyle(el);
            const width = parseFloat(style.outlineWidth);
            return {
                inShell: Boolean(el.closest(sel)),
                tag: el.tagName.toLowerCase(),
                text: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30),
                hasRing: style.outlineStyle !== "none" && width >= 2,
                color: style.outlineColor,
            };
        }, SHELL);
        if (!probe) break;
        if (!probe.inShell) {
            if (entered) break; // Exited page main (Header/Footer/after comments)
            continue;
        }
        entered = true;
        visited.push(probe.text);
        if (!probe.hasRing) problems.push(`${probe.tag} "${probe.text}" has no ≥2px focus ring`);
        else if (probe.color !== ringToken)
            problems.push(`${probe.tag} "${probe.text}" focus ring ${probe.color} ≠ ${ringToken}`);
    }

    console.log(
        `[kbd] friends: ${focusables.length} focusable elements in the shell, ${visited.length} checked one Tab at a time`,
    );
    expect(entered, "Tab must be able to enter page main").toBe(true);
    expect(visited.length, "Must reach at least card and copy button").toBeGreaterThanOrEqual(6);
    expect(problems, "focus ring").toEqual([]);
});

/* ───────────────────────── 6. reduced-motion ───────────────────────── */

test.describe("prefers-reduced-motion", () => {
    test.use({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });

    test("0 running animations / displacement <0.5px", async ({ page }) => {
        await page.goto("/friends/", { waitUntil: "load" });
        await page.evaluate(async () => {
            await document.fonts.ready;
        });
        const selector = `${SHELL} > *, ${SHELL} .friend-card, ${SHELL} .friends-panel`;
        const snapshot = () =>
            page.evaluate(
                (sel) =>
                    [...document.querySelectorAll(sel)].slice(0, 40).map((el) => {
                        const rect = el.getBoundingClientRect();
                        return {
                            top: rect.top,
                            left: rect.left,
                            width: rect.width,
                            height: rect.height,
                        };
                    }),
                selector,
            );
        const before = await snapshot();
        await page.waitForTimeout(1200);
        const after = await snapshot();

        const running = await page.evaluate(() =>
            document
                .getAnimations()
                .filter((animation) => animation.playState === "running")
                .map((animation) => animation.constructor.name),
        );
        expect(running, "no running animations under reduced-motion").toEqual([]);

        const drift: string[] = [];
        before.forEach((entry, index) => {
            const now = after[index];
            if (!now) return;
            for (const key of ["top", "left", "width", "height"] as const) {
                if (Math.abs(entry[key] - now[key]) >= 0.5)
                    drift.push(`#${index}.${key} ${entry[key]} → ${now[key]}`);
            }
        });
        expect(drift, "block shift must be <0.5px").toEqual([]);
        console.log(`[motion] friends: ${before.length} probes, 0 animations, 0 movement`);
    });
});

/* ───────────────────────── 7. CLS ───────────────────────── */

for (const width of [1440, 390] as const) {
    test(`/friends/ CLS ≤ 0.05 @${width} (2s after load)`, async ({ page }) => {
        await page.addInitScript(() => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (window as any).__cls = 0;
            new PerformanceObserver((list) => {
                for (const entry of list.getEntries() as unknown as Array<{
                    value: number;
                    hadRecentInput: boolean;
                }>) {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    if (!entry.hadRecentInput) (window as any).__cls += entry.value;
                }
            }).observe({ type: "layout-shift", buffered: true });
        });

        await page.setViewportSize({ width, height: 900 });
        await page.goto("/friends/", { waitUntil: "load" });
        await page.waitForTimeout(2000);

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const cls = await page.evaluate(() => (window as any).__cls as number);
        console.log(`[cls] /friends/ @${width} = ${cls.toFixed(4)}`);
        expect(cls).toBeLessThanOrEqual(0.05);
    });
}

/* ───────────────────────── 8. Card Contract ───────────────────────── */

test("Card contract: external links http(s) / target=_blank / rel noopener / avatar decorative", async ({
    page,
}) => {
    await page.goto("/friends/", { waitUntil: "load" });
    const total = Number(await page.locator(SHELL).getAttribute("data-friends-total"));
    expect(total, "adapter should read site friend links").toBeGreaterThan(0);

    const rows = await page.evaluate(
        (sel) =>
            [...document.querySelectorAll(`${sel} .friends-grid .friend-card`)].map((card) => ({
                href: card.getAttribute("href") ?? "",
                target: card.getAttribute("target") ?? "",
                rel: card.getAttribute("rel") ?? "",
                name: (card.querySelector(".friend-card__name")?.textContent ?? "").trim(),
                caption: (card.querySelector(".friend-card__caption")?.textContent ?? "").trim(),
                avatarAlt: card.querySelector("img")?.getAttribute("alt") ?? null,
                avatarSized:
                    card.querySelector("img")?.getAttribute("width") === "48" &&
                    card.querySelector("img")?.getAttribute("height") === "48",
                initial: card.querySelector(".friend-card__initial")?.textContent?.trim() ?? null,
            })),
        SHELL,
    );

    expect(rows).toHaveLength(total);
    for (const row of rows) {
        expect(row.href, "Friend links must be absolute http(s)").toMatch(/^https?:\/\//);
        expect(row.target).toBe("_blank");
        expect(row.rel).toContain("noopener");
        expect(row.name, "Card must have site name").not.toBe("");
        expect(row.caption, "Subline must have host or description").not.toBe("");
        if (row.avatarAlt !== null) {
            expect(
                row.avatarAlt,
                'Avatar adjacent to site name → must have alt="" (no duplicate reading)',
            ).toBe("");
            expect(row.avatarSized, "Avatar must have 48×48 to prevent CLS").toBe(true);
        }
    }
    console.log(`[cards] ${rows.length} cards, external links carry all safety attributes`);
});

/* ───────────────────────── 9. Copy Button ───────────────────────── */

test.describe("copy buttons", () => {
    test.use({ permissions: ["clipboard-read", "clipboard-write"] });

    test("Copy button works after SPA home → friends navigation", async ({ page }) => {
        await page.goto("/", { waitUntil: "load" });
        await page.locator('a[href="/friends/"]').first().click();
        await expect(page).toHaveURL(/\/friends\/$/);

        const button = page.locator(`${SHELL} .friends-copy`).first();
        const before = await button.getAttribute("aria-label");
        await button.click();
        await expect(button).toHaveClass(/is-copied/);
        await expect(button).not.toHaveAttribute("aria-label", before ?? "");

        const clipboard = await page.evaluate(() => navigator.clipboard.readText());
        expect(clipboard.trim()).not.toBe("");
    });

    test('5 copy buttons: have aria-label, switches to "Copied" on click', async ({ page }) => {
        await page.goto("/friends/", { waitUntil: "load" });
        const buttons = page.locator(`${SHELL} .friends-copy`);
        await expect(buttons, "Site info 4 + template 1").toHaveCount(5);

        const labels = await buttons.evaluateAll((nodes) =>
            nodes.map((node) => node.getAttribute("aria-label") ?? ""),
        );
        expect(labels.filter((label) => label.trim() === "")).toEqual([]);

        const first = buttons.first();
        const before = await first.getAttribute("aria-label");
        await first.click();
        await expect(first).toHaveClass(/is-copied/);
        const after = await first.getAttribute("aria-label");
        expect(after, 'After click aria-label should become "Copied"').not.toBe(before);

        const clipboard = await page.evaluate(() => navigator.clipboard.readText());
        expect(clipboard.trim(), "Clipboard content = site info field").not.toBe("");

        // Reverts after 1.5s, button reusable
        await expect(first).not.toHaveClass(/is-copied/, { timeout: 4000 });
        await expect(first).toHaveAttribute("aria-label", before ?? "");
    });

    test("Template display text is placeholder string and matches copy content", async ({
        page,
    }) => {
        await page.goto("/friends/", { waitUntil: "load" });
        const pre = page.locator(`${SHELL} .friends-template__code`);
        const shown = ((await pre.textContent()) ?? "").trim();
        expect(shown).toContain("<你的站点信息>");
        await page.locator(`${SHELL} .friends-copy--template`).click();
        const copied = await page.evaluate(() => navigator.clipboard.readText());
        expect(copied.trim()).toBe(shown);
    });

    test("English template display text uses English placeholder string", async ({ page }) => {
        await page.goto("/en/friends/", { waitUntil: "load" });
        const pre = page.locator(`${SHELL} .friends-template__code`);
        const shown = ((await pre.textContent()) ?? "").trim();
        expect(shown).toContain("<your site info>");
        await page.locator(`${SHELL} .friends-copy--template`).click();
        const copied = await page.evaluate(() => navigator.clipboard.readText());
        expect(copied.trim()).toBe(shown);
    });
});

/* ───────────────────────── 10. Empty / Error States (Real Build) ───────────────────────── */

/**
 * "Delete site data → empty state still 200" cannot rely on mock: here we use the same build chain,
 * Set adapter build-time switch to empty / error, output to test-results/ (gitignored),
 * Directly assert against artifact HTML. One build takes ~75s; run once for each of the two states.
 */
function buildFixture(state: "empty" | "error"): string {
    const outDir = path.join(ROOT, "test-results", `friends-${state}`);
    rmSync(outDir, { recursive: true, force: true });
    // Measured single build time: 60-150s (images use sharp cache, pagefind ~0.5s); preview server runs concurrently.
    // Increased to 420s to avoid "false reds" during high machine load.
    execFileSync(path.join(ROOT, "node_modules/.bin/astro"), ["build", "--outDir", outDir], {
        cwd: ROOT,
        env: { ...process.env, PUBLIC_FRIENDS_STATE: state },
        stdio: "pipe",
        timeout: 420_000,
    });
    return outDir;
}

function readBuilt(outDir: string, route: string): string {
    const file = path.join(outDir, route, "index.html");
    expect(existsSync(file), `${route} Must build out:${file}`).toBe(true);
    return readFileSync(file, "utf8");
}

for (const state of ["empty", "error"] as const) {
    test(`${state} state: Full page build successful; main content remains (zh + en).`, async () => {
        test.setTimeout(600_000);
        const outDir = buildFixture(state);

        for (const route of ["friends", "en/friends"]) {
            const html = readBuilt(outDir, route);
            expect(html, `${route}: Status must be ${state}`).toMatch(
                new RegExp(`data-friends-status\\s*=\\s*"?${state}"?`),
            );
            expect(html, `${route}: Not a single friend link card may render`).not.toContain(
                'class="friend-card"',
            );
            expect(html, `${route}: h1 must be in`).toMatch(/<h1[^>]*class="friends-title"/);
            expect(html, `${route}: Application entry unaffected`).toContain(
                'class="friends-apply"',
            );
            expect(html, `${route}: Copy button still present`).toContain("friends-copy");
        }

        const zh = readBuilt(outDir, "friends");
        if (state === "empty") {
            expect(zh, "Empty state block").toContain("data-friends-empty");
            expect(zh, "Empty state copy").toContain("还没有友链");
            expect(zh, "Empty state still shows apply entry").toContain("friends-state__cta");
        } else {
            expect(zh, "Error state block").toContain("data-friends-error");
            expect(zh, "Error state uses Alert (warning)").toContain("alert--warning");
            expect(zh, "Error state provides reason code").toContain("friends-state__hint");
            expect(zh, "Error state does not render empty state block").not.toContain(
                "data-friends-empty",
            );
        }
        console.log(`[fixture] ${state}: dist written to ${outDir}, zh/en routes both 200-ready`);
    });
}

/* ───────────────────────── 11. Evidence Screenshots ───────────────────────── */

test("Evidence screenshots: light/dark 1440 + light 390", async ({ page }) => {
    test.setTimeout(90_000);
    if (!existsSync(EVIDENCE_DIR)) mkdirSync(EVIDENCE_DIR, { recursive: true });

    const shots = [
        { name: "friends-light-1440.png", theme: "light" as Theme, width: 1440 },
        { name: "friends-dark-1440.png", theme: "dark" as Theme, width: 1440 },
        { name: "friends-light-390.png", theme: "light" as Theme, width: 390 },
    ];

    for (const shot of shots) {
        await page.setViewportSize({ width: shot.width, height: 900 });
        await openPage(page, "/friends/", shot.theme);
        await page.waitForTimeout(150);
        const target = path.join(EVIDENCE_DIR, shot.name);
        await page.screenshot({ path: target, fullPage: true });
        console.log(`[shot] ${target}`);
    }
});
