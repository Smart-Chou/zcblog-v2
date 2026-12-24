import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { startStaticServer } from "./_support/static-server";

/**
 * C-2 Timeline acceptance (M2-8a)
 *
 * Coverage (`19-m2-plan.md` §M2-8 page-level criteria + this card specifics):
 *  1. Route 200: `/timeline/`, `/en/timeline/`
 *  2. Chinese/English same source: status / counts / year groups identical, and en page h1 is actually English (locale wiring intact)
 *  3. Exactly 1 <h1>; heading levels no skipping (h1 → h2 → h3 → h4)
 *  4. light/dark × 390/768/1440: no horizontal overflow
 * 5. axe (wcag2a/aa + wcag21a/aa + wcag22aa): page body serious=0 critical=0 incomplete=0 (dual theme)
 *  6. **Sorting contract** (core of this card): year groups strictly descending; within same year dates descending; same day fallback to id ascending;
 *  year label matches year of dates in group; entry count = `data-timeline-total`
 *  7. Contract: each entry has title / one-sentence fact / valid kind; `data-timeline-precision` matches date length;
 *  "month-only" entries must have screen-reader text (precision difference cannot be conveyed by visual format alone)
 * 8. Decorative elements (dots) aria-hidden — semantics carried by date and title
 * 9. Navigation: new entry does not overflow at desktop/mobile breakpoints, click 200
 * 10. Empty data: **isolated build** (`PUBLIC_TIMELINE_STATE=empty`, `--outDir test-results/timeline-empty`)
 *  Prove "empty data buildable", does not cover deployment `dist/`
 * 11. Evidence screenshots (light/dark 1440 + light 390) for review card reference
 */

const ROOT = process.cwd();
const AXE_SOURCE = readFileSync(path.join(ROOT, "node_modules/axe-core/axe.min.js"), "utf8");

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [390, 768, 1440] as const;
type Theme = (typeof THEMES)[number];

const TIMELINE = {
    url: "/timeline/",
    en: "/en/timeline/",
    shell: ".entities--timeline",
    status: "data-timeline-status",
    total: "data-timeline-total",
    years: "data-timeline-years",
} as const;

const KINDS = ["build", "site", "infra", "life"] as const;

const EVIDENCE_DIR =
    process.env.TIMELINE_EVIDENCE_DIR ?? path.resolve(ROOT, "test-results/timeline");

/** Empty-state build isolated directory and port: does not overwrite deployment `dist/`, also avoids preview(4428) and other isolated services. */
const EMPTY_OUT_DIR = path.join(ROOT, "test-results/timeline-empty");
const EMPTY_PORT = Number(process.env.TIMELINE_EMPTY_PORT ?? 4431);

/** Same caliber as `src/types/entities.ts` `timelineSortKey`: month precision padded with `-00`. */
const sortKey = (date: string): string => (date.length === 7 ? `${date}-00` : date);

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
    // Theme switch triggers color transition (max --duration-slow 350ms): getComputedStyle during transition
    // Returns interpolated intermediate color, axe calculates contrast against intermediate color → false positive.
    await page.waitForTimeout(420);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

/* ───────────────────────── 1. Routing ───────────────────────── */

for (const [lang, url] of [
    ["zh", TIMELINE.url],
    ["en", TIMELINE.en],
] as const) {
    test(`route 200 timeline ${lang}`, async ({ page }) => {
        const response = await page.goto(url, { waitUntil: "load" });
        expect(response?.status(), `GET ${url}`).toBe(200);
        await expect(page.locator(TIMELINE.shell)).toHaveCount(1);
        await expect(page.locator(`${TIMELINE.shell} h1`)).toHaveCount(1);
    });
}

/* ───────────────────────── 2. ZH/EN Same Source ───────────────────────── */

test("CN/EN pages same source: status / count / year-group counts consistent, en page h1 is English", async ({
    page,
}) => {
    const read = async (url: string) => {
        await page.goto(url, { waitUntil: "load" });
        const shell = page.locator(TIMELINE.shell);
        return {
            status: await shell.getAttribute(TIMELINE.status),
            total: await shell.getAttribute(TIMELINE.total),
            years: await shell.getAttribute(TIMELINE.years),
            h1: (await page.locator(`${TIMELINE.shell} h1`).innerText()).trim(),
        };
    };

    const zh = await read(TIMELINE.url);
    const en = await read(TIMELINE.en);

    expect(en.status, "Status inconsistent between EN and ZH").toEqual(zh.status);
    expect(en.total, "total CN/EN mismatch").toEqual(zh.total);
    expect(en.years, "years Chinese/English inconsistency").toEqual(zh.years);
    expect(zh.status).toBe("ok");
    expect(zh.h1).not.toEqual(en.h1);
    expect(en.h1).toMatch(/^[A-Za-z][A-Za-z\s&]*$/);
    console.log(`[i18n] ${zh.h1} / ${en.h1} · total ${zh.total} · years ${zh.years}`);
});

/* ───────────────────────── 3. h1 / Heading Hierarchy ───────────────────────── */

test("Exactly 1 h1; heading hierarchy no skipping (bilingual)", async ({ page }) => {
    for (const url of [TIMELINE.url, TIMELINE.en]) {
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
        }, TIMELINE.shell);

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

/* ───────────────────────── 4. Horizontal Overflow ───────────────────────── */

test("overflow timeline (light/dark × 390/768/1440)", async ({ page }) => {
    for (const theme of THEMES) {
        for (const width of VIEWPORTS) {
            await page.setViewportSize({ width, height: 900 });
            await openPage(page, TIMELINE.url, theme);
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
                return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, offenders };
            });
            expect(result.offenders, `timeline@${width} (${theme}): out-of-bounds element`).toEqual(
                [],
            );
            expect(
                result.scrollWidth,
                `timeline@${width} (${theme}): scrollWidth ${result.scrollWidth} > clientWidth ${result.clientWidth}`,
            ).toBeLessThanOrEqual(result.clientWidth + 1);
        }
    }
});

/* ───────────────────────── 5. axe ───────────────────────── */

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
    test(`axe timeline ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await openPage(page, TIMELINE.url, theme);
        // Theme transition must settle, otherwise axe captures interpolated intermediate colors (false red)
        await page.addStyleTag({
            content: `${TIMELINE.shell} * { transition: none !important; }`,
        });
        const { violations, incomplete } = await runAxe(page, TIMELINE.shell);
        const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(
            serious.map((v) => `${v.id} (${v.impact}) ${v.nodes[0]?.target ?? ""}`),
            `timeline ${theme}: serious/critical`,
        ).toEqual([]);
        expect(
            incomplete.map((v) => `${v.id} ${v.nodes[0]?.target ?? ""}`),
            `timeline ${theme}: incomplete`,
        ).toEqual([]);
        console.log(
            `[axe] timeline ${theme}: violations=${violations.length} incomplete=${incomplete.length}`,
        );
    });
}

/* ───────────────────────── 6. Sorting Contract (core of this card) ───────────────────────── */

type Group = { year: string; items: Array<{ id: string; date: string }> };

const readGroups = async (page: Page): Promise<Group[]> =>
    page.locator(`${TIMELINE.shell} .timeline-year`).evaluateAll((sections) =>
        sections.map((section) => ({
            year: section.getAttribute("data-timeline-year") ?? "",
            items: [...section.querySelectorAll(".timeline-item")].map((node) => ({
                id: node.getAttribute("data-timeline-id") ?? "",
                date: node.getAttribute("data-timeline-date") ?? "",
            })),
        })),
    );

test("Sort: year desc, same-year date desc, same-day id asc, year label consistent with date", async ({
    page,
}) => {
    await page.goto(TIMELINE.url, { waitUntil: "load" });
    const shell = page.locator(TIMELINE.shell);
    const total = Number(await shell.getAttribute(TIMELINE.total));
    const years = Number(await shell.getAttribute(TIMELINE.years));
    const groups = await readGroups(page);

    expect(groups.length, "Year group count must equal data-timeline-years").toBe(years);
    expect(
        groups.reduce((sum, group) => sum + group.items.length, 0),
        "Total entries must equal data-timeline-total",
    ).toBe(total);
    await expect(page.locator(`${TIMELINE.shell} .timeline-item`)).toHaveCount(total);

    // Year groups strictly descending
    const yearList = groups.map((group) => group.year);
    expect(yearList, `Years must be descending:${yearList.join(" → ")}`).toEqual(
        [...yearList].sort((a, b) => b.localeCompare(a)),
    );
    expect(new Set(yearList).size, "Year groups must not duplicate").toBe(yearList.length);

    for (const group of groups) {
        const dates = group.items.map((item) => item.date);
        // Year label must match year of dates in group (grouping cannot be misaligned)
        for (const date of dates)
            expect(date.slice(0, 4), `${group.year} Group contains ${date}`).toBe(group.year);

        // Date desc (month precision padded with -00, compared at same caliber)
        const sorted = [...dates].sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
        expect(dates, `${group.year} Group dates must be descending:${dates.join(" → ")}`).toEqual(
            sorted,
        );

        // Same day/month: id asc fallback (order must be uniquely determined, otherwise screenshots and assertions not reproducible)
        const seen = new Map<string, string[]>();
        for (const item of group.items) {
            const bucket = seen.get(item.date);
            if (bucket) bucket.push(item.id);
            else seen.set(item.date, [item.id]);
        }
        for (const [date, ids] of seen) {
            if (ids.length < 2) continue;
            expect(ids, `${date} Same-type entries must be ascending by id`).toEqual(
                [...ids].sort((a, b) => a.localeCompare(b)),
            );
        }
    }

    // Repeated builds must yield same order: order determined solely by data, not by write order in data file
    await page.reload({ waitUntil: "load" });
    const again = await readGroups(page);
    expect(again, "Two loads must have identical order (sorting must be data-driven)").toEqual(
        groups,
    );

    console.log(
        `[sort] ${yearList.join(" > ")} · ${total} entries · dates descending within a group · same-day items fall back to id`,
    );
});

/* ───────────────────────── 7. Field & Precision Contract ───────────────────────── */

test("Contract: each item has title/fact/valid category, date precision matches annotation", async ({
    page,
}) => {
    await page.goto(TIMELINE.url, { waitUntil: "load" });
    const items = await page.locator(`${TIMELINE.shell} .timeline-item`).evaluateAll((nodes) =>
        nodes.map((node) => ({
            id: node.getAttribute("data-timeline-id"),
            date: node.getAttribute("data-timeline-date") ?? "",
            kind: node.getAttribute("data-timeline-kind"),
            precision: node.getAttribute("data-timeline-precision"),
            title: (node.querySelector(".timeline-item__title")?.textContent ?? "").trim(),
            detail: (node.querySelector(".timeline-item__detail")?.textContent ?? "").trim(),
            kindText: (node.querySelector(".timeline-item__kind")?.textContent ?? "").trim(),
            datetime: node.querySelector("time")?.getAttribute("datetime") ?? "",
            dateText: (node.querySelector(".timeline-item__date")?.textContent ?? "").trim(),
            srOnly: (node.querySelector(".sr-only")?.textContent ?? "").trim(),
        })),
    );

    expect(items.length).toBeGreaterThan(0);
    expect(new Set(items.map((item) => item.id)).size, "Entry ids must be unique").toBe(
        items.length,
    );

    let monthOnly = 0;
    for (const item of items) {
        expect(item.title.length, `${item.id} Missing title`).toBeGreaterThan(0);
        expect(item.detail.length, `${item.id} Missing one factual sentence`).toBeGreaterThan(0);
        expect(KINDS as readonly string[]).toContain(item.kind ?? "");
        expect(
            item.kindText.length,
            `${item.id} Category must have text, not rely solely on color dot`,
        ).toBeGreaterThan(0);

        // Precision: date 7 chars = month, 10 chars = day; data attribute must match facts
        const expectedPrecision = item.date.length === 7 ? "month" : "day";
        expect(item.precision, `${item.id} Precision annotation mismatches date length`).toBe(
            expectedPrecision,
        );
        expect(item.datetime, `${item.id} <time datetime> must equal original date`).toBe(
            item.date,
        );
        expect(item.dateText.length, `${item.id} Left rail must have date text`).toBeGreaterThan(0);

        if (expectedPrecision === "month") {
            monthOnly += 1;
            // Month-only must have screen-reader text: difference between 11 and 11.02 cannot rely solely on visual format
            expect(
                item.srOnly.length,
                `${item.id} Month only, missing screen-reader description`,
            ).toBeGreaterThan(0);
        } else {
            expect(
                item.srOnly,
                `${item.id} Day precision, must not have extra precision description`,
            ).toBe("");
        }
    }

    expect(
        monthOnly,
        "Sample data should include both precisions (otherwise month-precision branch uncovered)",
    ).toBeGreaterThan(0);
    expect(
        monthOnly,
        "Sample data should also include day precision (otherwise day-precision branch uncovered)",
    ).toBeLessThan(items.length);
    console.log(
        `[contract] ${items.length} entries · ${monthOnly} month-only · precision labels match dates`,
    );
});

/* ───────────────────────── 8. Decorative elements aria-hidden ───────────────────────── */

test("Decorative elements aria-hidden (dots)", async ({ page }) => {
    await page.goto(TIMELINE.url, { waitUntil: "load" });
    const dots = page.locator(`${TIMELINE.shell} .timeline-item__dot`);
    const count = await dots.count();
    expect(count, "No dot to assert").toBeGreaterThan(0);
    const hidden = await dots.evaluateAll((nodes) =>
        nodes.every((node) => node.getAttribute("aria-hidden") === "true"),
    );
    expect(hidden, "Dots must be aria-hidden (semantics carried by date and title)").toBe(true);
    console.log(`[a11y] all ${count} dots are aria-hidden`);
});

/* ───────────────────────── 9. Navigation ───────────────────────── */

test("Navigation: timeline entry exists, no overflow, clickable", async ({ page }) => {
    for (const width of [390, 1440] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/", { waitUntil: "load" });
        await page.locator("#nav-menu-btn").click();
        const nav = page.locator("#nav-dropdown");
        await expect(nav).toBeVisible();

        const link = nav.locator('a[href="/timeline/"]');
        await expect(link, `${width}px: navigation missing timeline`).toHaveCount(1);
        const box = await link.boundingBox();
        expect(box, `${width}px: timeline entry lacks layout box`).not.toBeNull();
        const overflow = await nav.evaluate(
            (el) => el.getBoundingClientRect().right - document.documentElement.clientWidth,
        );
        expect(overflow, `${width}px: Nav panel overflow`).toBeLessThanOrEqual(1);

        await link.click();
        await page.waitForURL("**/timeline/");
        await expect(page.locator(TIMELINE.shell)).toHaveCount(1);
        console.log(`[nav] ${width}px: timeline entry clickable → ${page.url()}`);
    }
});

/* ───────────────────────── 10. Empty data (real build) ───────────────────────── */

test("Empty data buildable: real build produces empty state, routes still 200", async ({
    page,
}) => {
    test.setTimeout(900_000);
    const astroBin = path.join(ROOT, "node_modules/.bin/astro");

    rmSync(EMPTY_OUT_DIR, { recursive: true, force: true });
    execFileSync(astroBin, ["build", "--outDir", EMPTY_OUT_DIR], {
        cwd: ROOT,
        env: { ...process.env, PUBLIC_TIMELINE_STATE: "empty" },
        stdio: "pipe",
    });

    const server = await startStaticServer(EMPTY_OUT_DIR, EMPTY_PORT);
    try {
        const response = await page.goto(`${server.origin}${TIMELINE.url}`, { waitUntil: "load" });
        expect(response?.status(), "Empty state must also return 200").toBe(200);
        await expect(page.locator(TIMELINE.shell)).toHaveAttribute(TIMELINE.status, "empty");
        await expect(page.locator("[data-timeline-empty]")).toBeVisible();
        await expect(page.locator(`${TIMELINE.shell} .timeline-item`)).toHaveCount(0);
        await expect(page.locator(`${TIMELINE.shell} .timeline-year`)).toHaveCount(0);
        // Page header still present: empty state is page state, not an error
        await expect(page.locator(`${TIMELINE.shell} h1`)).toHaveCount(1);
        console.log("[empty] real build: empty state, 0 entries, page header kept, route 200");
    } finally {
        await server.close();
    }
});

/* ───────────────────────── 11. Evidence Screenshots ───────────────────────── */

test("Link list uses ul/li semantics (build artifact assertion)", () => {
    const html = readFileSync(path.join(process.cwd(), "dist/timeline/index.html"), "utf8");
    expect(html).not.toMatch(/<p[^>]*class="[^"]*timeline-item__links/);
    if (html.includes("timeline-item__link")) {
        expect(html).toMatch(/<ul[^>]*class="[^"]*timeline-item__links/);
        expect(html).toMatch(/<li[^>]*class="[^"]*timeline-item__link-item/);
    }
});

test("Evidence screenshot: timeline light/dark 1440 + light 390", async ({ page }) => {
    if (!existsSync(EVIDENCE_DIR)) mkdirSync(EVIDENCE_DIR, { recursive: true });
    const shots = [
        { theme: "light" as Theme, width: 1440, name: "timeline-light-1440.png" },
        { theme: "dark" as Theme, width: 1440, name: "timeline-dark-1440.png" },
        { theme: "light" as Theme, width: 390, name: "timeline-light-390.png" },
    ];
    for (const shot of shots) {
        await page.setViewportSize({ width: shot.width, height: 900 });
        await openPage(page, TIMELINE.url, shot.theme);
        await page.screenshot({ path: path.join(EVIDENCE_DIR, shot.name), fullPage: true });
    }
    console.log(`[evidence] ${shots.length} screenshots → ${EVIDENCE_DIR}`);
});
