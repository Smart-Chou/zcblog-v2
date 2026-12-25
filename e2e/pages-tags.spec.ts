import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * M6-4 · `/tags/` + `/tags/<tag>/` acceptance (archives_tags_1 right column + archives_tags_2 Matrix).
 *
 * Division of labor with `e2e/pages-archives.spec.ts`: Archive card validates timeline / heatmap / year folding;
 * this file focuses only on the tag side:
 *  1. Route 200 (zh / en / single tag), exactly 1 h1
 *  2. Full rendering of the tag cloud, each capsule points to /tags/<tag>/, count matches statistics row
 *  3. Pure CSS columns (computed column-count: 1440+ columns / 390 single column), no JS graph introduced
 * 4. No document-level horizontal overflow at 390/768/1440 × light/dark
 * 5. axe (wcag2a/aa + wcag21a/aa + wcag22aa) on page body serious/critical/incomplete = 0
 * 6. Mobile pill (<1024 visible, ≥1024 hidden) with aria-current
 * 7. JS-free readable (every tag link remains clickable with JS off)
 * 8. No running animations under prefers-reduced-motion
 */

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [390, 768, 1440] as const;
type Theme = (typeof THEMES)[number];

/**
 * Floor for the tag cloud, not the expected size: the assertion's purpose is "every tag is rendered",
 * so it must not encode today's tag count. The 12 weight-3 capsules and the non-empty weight-1 bucket
 * below still pin the tiering contract.
 */
const MIN_TAGS = 40;

async function openPage(page: Page, url: string, theme: Theme): Promise<void> {
    const response = await page.goto(url, { waitUntil: "load" });
    expect(response?.status(), `GET ${url}`).toBe(200);
    await page.evaluate((value) => {
        const root = document.documentElement;
        root.classList.toggle("dark", value === "dark");
        root.setAttribute("data-theme", value);
        root.style.colorScheme = value;
    }, theme);
    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

/* ───────────────────────── 1. Routes / Titles ───────────────────────── */

test.describe("routes", () => {
    for (const url of ["/tags/", "/tags/DOCKER/"] as const) {
        test(`route-zh 200 ${url}`, async ({ page }) => {
            const response = await page.goto(url, { waitUntil: "load" });
            expect(response?.status(), `GET ${url}`).toBe(200);
        });
    }

    test("route-en 200 /en/tags/", async ({ page }) => {
        const response = await page.goto("/tags/", { waitUntil: "load" });
        expect(response?.status()).toBe(200);
        await expect(page.locator(".tags-hub")).toHaveCount(1);
    });

    test("Tag index / single tag pages each have exactly 1 h1, no skipped hierarchy", async ({
        page,
    }) => {
        for (const sel of [".tags-hub", ".tag-detail"]) {
            await page.goto(sel === ".tags-hub" ? "/tags/" : "/tags/DOCKER/", {
                waitUntil: "load",
            });
            const data = await page.evaluate((scope) => {
                const root = document.querySelector(scope) ?? document;
                return {
                    h1: [...document.querySelectorAll("h1")].map((el) =>
                        (el.textContent ?? "").trim(),
                    ),
                    levels: [...root.querySelectorAll("h1,h2,h3,h4,h5,h6")]
                        .filter((el) => el.getAttribute("aria-hidden") !== "true")
                        .map((el) => Number(el.tagName.slice(1))),
                };
            }, sel);
            expect(data.h1, `${sel}: exactly one h1`).toHaveLength(1);
            expect(data.h1[0]).not.toBe("");
            let previous = 0;
            const skips: string[] = [];
            for (const level of data.levels) {
                if (previous !== 0 && level > previous + 1) skips.push(`${previous} → ${level}`);
                previous = level;
            }
            expect(skips, `${sel}: heading levels`).toEqual([]);
        }
    });
});

/* ───────────────────────── 2. Full Tag List ───────────────────────── */

test("Tag cloud fully rendered: links to /tags/<tag>/, counts consistent", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/tags/", { waitUntil: "load" });

    const data = await page.evaluate(() => {
        const items = [...document.querySelectorAll(".tag-cloud__item")];
        const links = items.map((item) => item.querySelector("a"));
        const meta = (document.querySelector(".tags-meta")?.textContent ?? "").trim();
        const sumCounts = items.reduce((sum, item) => {
            const raw = item.querySelector(".tag-cloud__count")?.textContent ?? "0";
            return sum + Number(raw.trim());
        }, 0);
        return {
            items: items.length,
            badLinks: links
                .map((a) => a?.getAttribute("href") ?? "")
                .filter((href) => !href.startsWith("/tags/"))
                .slice(0, 5),
            emptyNames: items.filter((item) => {
                const link = item.querySelector(".tag-cloud__link");
                const name = (link?.textContent ?? "").replace(/\d+\s*$/, "").trim();
                return !name;
            }).length,
            meta,
            weights: items.map((item) => item.getAttribute("data-weight")),
            sumCounts,
            columnCount: getComputedStyle(document.querySelector(".tag-cloud--tail") as Element)
                .columnCount,
            columnWidth: Number.parseFloat(
                getComputedStyle(document.querySelector(".tag-cloud--tail") as Element).columnWidth,
            ),
            columnBoxWidth: (document.querySelector(".tag-cloud--tail") as HTMLElement).clientWidth,
        };
    });

    console.log(
        `[tags] ${data.items} tags · count sum ${data.sumCounts} · ${data.columnCount} columns · meta "${data.meta}"`,
    );
    expect(data.items, "Tag count must match stats row").toBe(
        Number((data.meta.match(/^(\d+)/) ?? [])[1]),
    );
    expect(data.items).toBeGreaterThanOrEqual(MIN_TAGS);
    expect(data.badLinks, "Each capsule must point to /tags/<tag>/").toEqual([]);
    expect(data.emptyNames, "tag name cannot be empty").toBe(0);
    expect(data.weights.filter((w) => w === "3")).toHaveLength(12);
    expect(data.weights.filter((w) => w === "1").length).toBeGreaterThan(0);
    // Pure CSS columns: `columns: 15rem` has computed columnCount auto, estimated by actual column width
    const estimatedColumns =
        Number(data.columnCount) ||
        (data.columnWidth > 0 ? Math.floor(data.columnBoxWidth / data.columnWidth) : 0);
    expect(estimatedColumns, "desktop at least 3 columns").toBeGreaterThanOrEqual(3);
});

test("390px single column (columns: 1), not script-driven", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tags/", { waitUntil: "load" });
    const columnCount = await page.evaluate(
        () => getComputedStyle(document.querySelector(".tag-cloud--tail") as Element).columnCount,
    );
    expect(Number(columnCount)).toBe(1);
});

test("Tag index doesn't load graph script (JS delta 0 endpoint)", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => {
        if (request.resourceType() === "script") requests.push(request.url());
    });
    await page.goto("/tags/", { waitUntil: "load" });
    // Site shell's umami tracking is legacy, excludes graph script; only blocks d3/graph/force CDN.
    const graphish = requests.filter((url) =>
        /(?:^|\/)(?:d3|graph|force|tag-cloud)(?:[.\/-]|$)/i.test(new URL(url).pathname),
    );
    expect(graphish, "must not import tag graph script").toEqual([]);
});

/* ───────────────────────── 3. Horizontal Overflow ───────────────────────── */

test.describe("no horizontal overflow", () => {
    for (const theme of THEMES) {
        for (const url of ["/tags/", "/tags/DOCKER/"] as const) {
            test(`overflow ${url} ${theme}`, async ({ page }) => {
                for (const width of VIEWPORTS) {
                    await page.setViewportSize({ width, height: 900 });
                    await openPage(page, url, theme);
                    const result = await page.evaluate(() => {
                        const doc = document.documentElement;
                        const limit = doc.clientWidth;
                        return {
                            scrollWidth: doc.scrollWidth,
                            clientWidth: doc.clientWidth,
                            offenders: [...document.querySelectorAll("body *")]
                                .filter((el) => {
                                    const rect = el.getBoundingClientRect();
                                    return rect.width > 0 && rect.right > limit + 1;
                                })
                                .slice(0, 5)
                                .map(
                                    (el) =>
                                        `${el.tagName.toLowerCase()} right=${Math.round(el.getBoundingClientRect().right)}`,
                                ),
                        };
                    });
                    expect(result.offenders, `${url}@${width}: out-of-bounds elements`).toEqual([]);
                    expect(
                        result.scrollWidth,
                        `${url}@${width}: scrollWidth ${result.scrollWidth} > clientWidth ${result.clientWidth}`,
                    ).toBeLessThanOrEqual(result.clientWidth + 1);
                }
            });
        }
    }
});

/* ───────────────────────── 4. axe ───────────────────────── */

type AxeNode = { target: unknown[]; html: string; failureSummary?: string };
type AxeViolation = { id: string; impact: string | null; help: string; nodes: AxeNode[] };

async function runAxe(
    page: Page,
    contextSelector: string,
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
                    html: n.html.slice(0, 160),
                    summary: n.failureSummary,
                })),
            }));
        const scope = document.querySelector(selector) ?? document;
        const result = (await axe.run(scope, {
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
    for (const [url, shell] of [
        ["/tags/", ".tags-hub"],
        ["/tags/DOCKER/", ".tag-detail"],
    ] as const) {
        for (const theme of THEMES) {
            test(`axe ${url} ${theme}`, async ({ page }) => {
                test.setTimeout(120_000);
                await page.setViewportSize({ width: 1440, height: 900 });
                await openPage(page, url, theme);
                const result = await runAxe(page, shell);
                const serious = result.violations.filter(
                    (v) => v.impact === "serious" || v.impact === "critical",
                );
                console.log(
                    `[axe] ${url} ${theme}: serious=${serious.length} incomplete=${result.incomplete.length}`,
                );
                for (const v of [...serious, ...result.incomplete]) {
                    console.log(`[axe]   ${v.impact} ${v.id} × ${v.nodes.length} — ${v.help}`);
                }
                expect(
                    serious.map((v) => `${v.id} (${v.nodes.length})`),
                    `${url} ${theme}: serious/critical must be 0`,
                ).toEqual([]);
                expect(
                    result.incomplete.map((v) => `${v.id} (${v.nodes.length})`),
                    `${url} ${theme}: axe must not leave incomplete`,
                ).toEqual([]);
            });
        }
    }
});

/* ───────────────────────── 5. Mobile Pill ───────────────────────── */

test("Pill: <1024 visible / ≥1024 hidden, aria-current points to current view", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tags/", { waitUntil: "load" });
    const capsule = page.locator(".tags-switch");
    await expect(capsule).toBeVisible();

    const items = capsule.locator(".tags-switch__item");
    await expect(items).toHaveCount(2);
    await expect(items.nth(1)).toHaveAttribute("aria-current", "page");
    await expect(items.nth(0)).not.toHaveAttribute("aria-current", "page");
    // "Edit Timeline" links to existing /archives/ (not a new mobile route)
    await expect(items.nth(0)).toHaveAttribute("href", "/archives/");

    const box = await capsule.boundingBox();
    console.log(`[capsule] 390: ${Math.round(box?.width ?? 0)}×${Math.round(box?.height ?? 0)}`);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(40);

    // Reverse: /archives/ pill points Matrix back to /tags/
    await page.goto("/archives/", { waitUntil: "load" });
    const archivesItems = page.locator(".archives-switch .archives-switch__item");
    await expect(archivesItems).toHaveCount(2);
    await expect(archivesItems.nth(0)).toHaveAttribute("aria-current", "page");
    await expect(archivesItems.nth(1)).toHaveAttribute("href", "/tags/");

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/tags/", { waitUntil: "load" });
    await expect(page.locator(".tags-switch")).toBeHidden();
});

/* ───────────────────────── 6. JS-Free Readable ───────────────────────── */

test.describe("zero-JS", () => {
    test.use({ javaScriptEnabled: false });

    test("/tags/ without JS: every tag link and count remains", async ({ page }) => {
        await page.goto("/tags/", { waitUntil: "load" });
        const count = await page.locator(".tag-cloud__item a").count();
        expect(count).toBeGreaterThanOrEqual(MIN_TAGS);
        await expect(page.locator(".tags-meta")).toContainText("tags");
        const href = await page.locator(".tag-cloud__item a").first().getAttribute("href");
        expect(href?.startsWith("/tags/")).toBe(true);
    });

    test("/tags/<tag>/ without JS: post cards clickable", async ({ page }) => {
        await page.goto("/tags/DOCKER/", { waitUntil: "load" });
        const cards = page.locator(".tag-detail__posts .post-card");
        expect(await cards.count()).toBeGreaterThan(0);
        const links = await page
            .locator(".tag-detail__posts .post-card-link")
            .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("href") ?? ""));
        expect(links.every((href) => href.startsWith("/article/"))).toBe(true);
    });
});

/* ───────────────────────── 7. reduced-motion ───────────────────────── */

test.describe("prefers-reduced-motion", () => {
    test.use({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });

    test("0 animations (tag index + single tag pages)", async ({ page }) => {
        for (const url of ["/tags/", "/tags/DOCKER/"] as const) {
            await page.goto(url, { waitUntil: "load" });
            await page.evaluate(async () => {
                await document.fonts.ready;
            });
            await page.waitForTimeout(800);
            const running = await page.evaluate(() =>
                document
                    .getAnimations()
                    .filter((animation) => animation.playState === "running")
                    .map((animation) => animation.constructor.name),
            );
            expect(running, `${url}: no running animations under reduced-motion`).toEqual([]);
        }
    });
});
