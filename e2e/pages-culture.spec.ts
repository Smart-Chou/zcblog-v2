import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { startStaticServer } from "./_support/static-server";

/**
 * C-2 Culture Aggregation Entry Acceptance (M2-9)
 *
 * Coverage (this card criteria + page-level common criteria):
 *  1. Route 200: `/culture/`, `/en/culture/`
 *  2. CN/EN same source: entry id / count / dedup scope identical; en page h1 is English, entry links to `/en/…`
 *  3. Exactly 1 <h1>; heading levels no skip (h1 → h2 → h3)
 *  4. light/dark × 390/768/1440: no horizontal overflow
 *  5. axe (wcag2a/aa + wcag21a/aa + wcag22aa): serious/critical=0, incomplete=0 (both themes)
 *  6. **Contract**: Each card has source / title / one-line description / 3 stats / category composition; only 1 link per card
 *  (whole card is stretched link, not two tab stops for same target); raw = sum of three cards,
 *  unique = raw − overlap, overlap ≤ playlist count
 *  7. **Only link existing routes**: Every entry `maxRedirects:0` request must 200, no 404 for internal links in page
 *  no 404
 *  8. **Legacy routes retained**: `/bangumi/`, `/douban/`, `/music/` 200 and no 301/302
 *  9. Nav: New "Culture" entry fits on desktop/mobile breakpoints, click 200
 * 10. **Conditional render** (core of this card): Real build `PUBLIC_CULTURE_OMIT=music` → Music entry entire card
 *  not rendered, `dist` has 0 card links, other two cards unchanged dedup scope; then restore normal build
 * 11. Evidence screenshots (light/dark 1440 + light 390) for review card reference
 */

const ROOT = process.cwd();
const AXE_SOURCE = readFileSync(path.join(ROOT, "node_modules/axe-core/axe.min.js"), "utf8");

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [390, 768, 1440] as const;
type Theme = (typeof THEMES)[number];

const CULTURE = {
    url: "/culture/",
    en: "/en/culture/",
    shell: ".entities--culture",
    grid: ".culture-grid",
    card: ".culture-card",
} as const;

/** Fixed order: Bangumi → Douban → Playlist. Order change = product change, not random. */
const ORDER = ["bangumi", "douban", "music"] as const;

/** Legacy routes: this card only adds aggregation entry; no body migration, no 301. */
const LEGACY_ROUTES = ["/bangumi/", "/douban/", "/music/"] as const;

const EVIDENCE_DIR = process.env.CULTURE_EVIDENCE_DIR ?? path.resolve(ROOT, "test-results/culture");

/** Conditional build isolates directory and port: does not overwrite deploy `dist/`, also avoids preview and other isolation services. */
const OMIT_OUT_DIR = path.join(ROOT, "test-results/culture-omit");
const OMIT_PORT = Number(process.env.CULTURE_OMIT_PORT ?? 4427);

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
    // Theme switch triggers color transition (max --duration-slow 350ms): before transition finishes
    // getComputedStyle returns interpolated mid-color; axe computes contrast on mid-color → false red.
    await page.waitForTimeout(420);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

type CardSnapshot = {
    id: string;
    count: number;
    href: string;
    index: string;
    kicker: string;
    title: string;
    note: string;
    stats: Array<{ label: string; value: string }>;
    breakdown: string[];
    links: string[];
};

const readRoot = async (page: Page) => {
    const shell = page.locator(CULTURE.shell);
    return {
        status: await shell.getAttribute("data-culture-status"),
        entries: Number(await shell.getAttribute("data-culture-entries")),
        raw: Number(await shell.getAttribute("data-culture-raw")),
        unique: Number(await shell.getAttribute("data-culture-unique")),
        overlap: Number(await shell.getAttribute("data-culture-overlap")),
        hidden: (await shell.getAttribute("data-culture-hidden")) ?? "",
        h1: (await page.locator(`${CULTURE.shell} h1`).innerText()).trim(),
    };
};

const readCards = async (page: Page): Promise<CardSnapshot[]> =>
    page.locator(CULTURE.card).evaluateAll((nodes) =>
        nodes.map((node) => ({
            id: node.getAttribute("data-culture-entry") ?? "",
            count: Number(node.getAttribute("data-culture-count") ?? "0"),
            href: node.getAttribute("data-culture-href") ?? "",
            index: (node.querySelector(".culture-card__index")?.textContent ?? "").trim(),
            kicker: (node.querySelector(".culture-card__kicker")?.textContent ?? "").trim(),
            title: (node.querySelector(".culture-card__title-link")?.textContent ?? "").trim(),
            note: (node.querySelector(".culture-card__note")?.textContent ?? "").trim(),
            stats: [...node.querySelectorAll(".culture-card__stat")].map((stat) => ({
                label: (stat.querySelector(".culture-card__stat-label")?.textContent ?? "").trim(),
                value: (stat.querySelector(".culture-card__stat-value")?.textContent ?? "").trim(),
            })),
            breakdown: [...node.querySelectorAll(".culture-card__breakdown-item")].map((item) =>
                (item.textContent ?? "").trim(),
            ),
            links: [...node.querySelectorAll("a")].map((link) => link.getAttribute("href") ?? ""),
        })),
    );

/* ───────────────────────── 1. Routing ───────────────────────── */

for (const [lang, url] of [
    ["zh", CULTURE.url],
    ["en", CULTURE.en],
] as const) {
    test(`route 200 culture ${lang}`, async ({ page }) => {
        const response = await page.goto(url, { waitUntil: "load" });
        expect(response?.status(), `GET ${url}`).toBe(200);
        await expect(page.locator(CULTURE.shell)).toHaveCount(1);
        await expect(page.locator(`${CULTURE.shell} h1`)).toHaveCount(1);
        await expect(page.locator(`${CULTURE.grid} ${CULTURE.card}`)).toHaveCount(3);
    });
}

/* ───────────────────────── 2. ZH/EN Same Source ───────────────────────── */

test("CN/EN pages same origin: entry / count / dedup scope consistent; EN page links to /en/ routes", async ({
    page,
}) => {
    await page.goto(CULTURE.url, { waitUntil: "load" });
    const zhRoot = await readRoot(page);
    const zhCards = await readCards(page);

    await page.goto(CULTURE.en, { waitUntil: "load" });
    const enRoot = await readRoot(page);
    const enCards = await readCards(page);

    expect(enRoot.entries).toBe(zhRoot.entries);
    expect(enRoot.raw).toBe(zhRoot.raw);
    expect(enRoot.unique).toBe(zhRoot.unique);
    expect(enRoot.overlap).toBe(zhRoot.overlap);
    expect(enCards.map((card) => card.id)).toEqual(zhCards.map((card) => card.id));
    expect(enCards.map((card) => card.count)).toEqual(zhCards.map((card) => card.count));
    expect(zhRoot.status).toBe("ok");

    // EN is English body, and every item points to EN route (not sending users back to CN page)
    expect(zhRoot.h1).not.toEqual(enRoot.h1);
    expect(enRoot.h1).toMatch(/^[A-Za-z][A-Za-z\s&]*$/);
    for (const card of enCards)
        expect(card.href.startsWith("/en/"), `${card.id}: ${card.href}`).toBe(true);
    for (const card of zhCards) expect(card.href.startsWith("/en/")).toBe(false);

    console.log(
        `[i18n] ${zhRoot.h1} / ${enRoot.h1} · entries ${zhRoot.entries} · raw ${zhRoot.raw} · unique ${zhRoot.unique} · overlap ${zhRoot.overlap}`,
    );
});

/* ───────────────────────── 3. h1 / Heading Hierarchy ───────────────────────── */

test("Exactly 1 h1; heading hierarchy no skipping (bilingual)", async ({ page }) => {
    for (const url of [CULTURE.url, CULTURE.en]) {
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
        }, CULTURE.shell);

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

test("overflow culture (light/dark × 390/768/1440)", async ({ page }) => {
    for (const theme of THEMES) {
        for (const width of VIEWPORTS) {
            await page.setViewportSize({ width, height: 900 });
            await openPage(page, CULTURE.url, theme);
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
            expect(result.offenders, `culture@${width} (${theme}): out-of-bounds element`).toEqual(
                [],
            );
            expect(
                result.scrollWidth,
                `culture@${width} (${theme}): scrollWidth ${result.scrollWidth} > clientWidth ${result.clientWidth}`,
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
    test(`axe culture ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await openPage(page, CULTURE.url, theme);
        // Theme transition must settle, otherwise axe captures interpolated intermediate colors (false red)
        await page.addStyleTag({
            content: `${CULTURE.shell} * { transition: none !important; }`,
        });
        const { violations, incomplete } = await runAxe(page, CULTURE.shell);
        const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(
            serious.map((v) => `${v.id} (${v.impact}) ${v.nodes[0]?.target ?? ""}`),
            `culture ${theme}: serious/critical`,
        ).toEqual([]);
        expect(
            incomplete.map((v) => `${v.id} ${v.nodes[0]?.target ?? ""}`),
            `culture ${theme}: incomplete`,
        ).toEqual([]);
        console.log(
            `[axe] culture ${theme}: violations=${violations.length} incomplete=${incomplete.length}`,
        );
    });
}

/* ───────────────────────── 6. Entry Contract ───────────────────────── */

test("Contract: each card has source/title/description/3 stats/composition; 1 link per card; raw − overlap = unique", async ({
    page,
}) => {
    await page.goto(CULTURE.url, { waitUntil: "load" });
    const root = await readRoot(page);
    const cards = await readCards(page);

    expect(cards.length, "Entry count must equal data-culture-entries").toBe(root.entries);
    expect(
        cards.map((card) => card.id),
        "Order must be fixed: Bangumi → Douban → Playlist",
    ).toEqual([...ORDER]);
    expect(new Set(cards.map((card) => card.id)).size, "Entry IDs must not duplicate").toBe(
        cards.length,
    );

    cards.forEach((card, position) => {
        expect(card.index, `${card.id}Serial numbers must be consecutive in render order`).toBe(
            String(position + 1).padStart(2, "0"),
        );
        expect(card.count, `${card.id}Cards with 0 items should not render at all`).toBeGreaterThan(
            0,
        );
        expect(card.kicker.length, `${card.id}Missing source attribution`).toBeGreaterThan(0);
        expect(card.title.length, `${card.id}Missing title`).toBeGreaterThan(0);
        expect(card.note.length, `${card.id}Missing one-line description`).toBeGreaterThanOrEqual(
            20,
        );
        expect(card.href.startsWith("/"), `${card.id}Entries must be on-site routes`).toBe(true);

        expect(card.stats.length, `${card.id}Stat items should be 3`).toBe(3);
        for (const stat of card.stats) {
            expect(stat.label.length, `${card.id}Stat item missing name`).toBeGreaterThan(0);
            expect(stat.value.length, `${card.id}Stat item missing value`).toBeGreaterThan(0);
        }

        expect(card.breakdown.length, `${card.id}Missing category composition`).toBeGreaterThan(0);
        for (const part of card.breakdown) {
            expect(part, `${card.id}Composition item format must be "Name + Number"`).toMatch(
                /^\S.*\s\d+$/,
            );
        }

        // Whole card is stretched link: one link per card, one tab stop
        expect(card.links, `${card.id}Card should contain only 1 link`).toEqual([card.href]);
    });

    // Order note only lists present entry names (missing source → cannot write absent ones)
    const listMeta = (await page.locator(".section-head__meta").first().innerText()).trim();
    for (const card of cards)
        expect(listMeta, `Order description missing ${card.id}`).toContain(card.title);
    console.log(`[contract] order description: ${listMeta}`);

    // Single count source: sum of card numbers = raw total; deduped = raw − same-origin
    expect(
        cards.reduce((sum, card) => sum + card.count, 0),
        "data-culture-raw must equal sum of three cards",
    ).toBe(root.raw);
    expect(root.unique, "unique must equal raw − overlap").toBe(root.raw - root.overlap);

    const music = cards.find((card) => card.id === "music");
    expect(root.overlap, "Same-source count cannot exceed playlist count").toBeLessThanOrEqual(
        music?.count ?? 0,
    );

    console.log(
        `[contract] ${cards.length} entries · raw ${root.raw} − overlap ${root.overlap} = unique ${root.unique}`,
    );
});

/* ───────────────────────── 7. Link Only Existing Routes ───────────────────────── */

test("Link only existing routes: each entry 200 and no redirect; no 404 for internal links on page", async ({
    page,
    request,
}) => {
    await page.goto(CULTURE.url, { waitUntil: "load" });
    const cards = await readCards(page);

    for (const card of cards) {
        const response = await request.get(card.href, { maxRedirects: 0 });
        expect(response.status(), `GET ${card.href} (maxRedirects:0)`).toBe(200);
    }

    const internal = await page
        .locator(`${CULTURE.shell} a[href^="/"]`)
        .evaluateAll((nodes) => [...new Set(nodes.map((node) => node.getAttribute("href") ?? ""))]);

    for (const href of internal) {
        if (href === "" || href === "#") continue;
        const response = await request.get(href, { maxRedirects: 0 });
        expect(response.status(), `On-page links GET ${href} (maxRedirects:0)`).toBe(200);
    }

    console.log(`[routes] ${cards.length} entries + ${internal.length} internal links all 200`);
});

/* ───────────────────────── 8. Legacy Routes Retained ───────────────────────── */

test("Legacy routes retained: /bangumi/ /douban/ /music/ 200 and no 301/302", async ({
    page,
    request,
}) => {
    for (const route of LEGACY_ROUTES) {
        // maxRedirects:0: 3xx returns status code as-is, so 200 proves "not moved by 301"
        const head = await request.get(route, { maxRedirects: 0 });
        expect(head.status(), `GET ${route} (maxRedirects:0)`).toBe(200);

        const response = await page.goto(route, { waitUntil: "load" });
        expect(response?.status(), `GET ${route}`).toBe(200);
        expect(
            response?.request().redirectedFrom(),
            `${route} Should have no redirects`,
        ).toBeNull();
        expect(new URL(page.url()).pathname, `${route} Should render in place`).toBe(route);
    }
    console.log(`[legacy] ${LEGACY_ROUTES.join(" ")} · all 200 · 0 redirects`);
});

/* ───────────────────────── 9. Navigation ───────────────────────── */

test("Navigation: culture entry exists, no overflow, clickable", async ({ page }) => {
    for (const width of [390, 1440] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/", { waitUntil: "load" });
        await page.locator("#nav-menu-btn").click();
        const nav = page.locator("#nav-dropdown");
        await expect(nav).toBeVisible();

        const link = nav.locator('a[href="/culture/"]');
        await expect(link, `${width}px: nav missing culture entry`).toHaveCount(1);
        const box = await link.boundingBox();
        expect(box, `${width}px: culture entry missing layout box`).not.toBeNull();
        const overflow = await nav.evaluate(
            (el) => el.getBoundingClientRect().right - document.documentElement.clientWidth,
        );
        expect(overflow, `${width}px: Nav panel overflow`).toBeLessThanOrEqual(1);

        await link.click();
        await page.waitForURL("**/culture/");
        await expect(page.locator(CULTURE.shell)).toHaveCount(1);
        console.log(`[nav] ${width}px: culture entry clickable → ${page.url()}`);
    }
});

/* ───────────────────────── 10. Conditional Render (Real Build) ───────────────────────── */

test("Conditional render: real build PUBLIC_CULTURE_OMIT=music → music entry not rendered, others unaffected", async ({
    page,
    browser,
}) => {
    test.setTimeout(900_000);
    const astroBin = path.join(ROOT, "node_modules/.bin/astro");
    if (!existsSync(EVIDENCE_DIR)) mkdirSync(EVIDENCE_DIR, { recursive: true });

    // Pre-build: all three entries present. Screenshot kept as "before conditional render" evidence.
    await page.setViewportSize({ width: 1440, height: 900 });
    await openPage(page, CULTURE.url, "light");
    await expect(page.locator(CULTURE.card)).toHaveCount(3);
    await page.screenshot({
        path: path.join(EVIDENCE_DIR, "culture-conditional-before-1440.png"),
        fullPage: true,
    });

    rmSync(OMIT_OUT_DIR, { recursive: true, force: true });
    execFileSync(astroBin, ["build", "--outDir", OMIT_OUT_DIR], {
        cwd: ROOT,
        env: { ...process.env, PUBLIC_CULTURE_OMIT: "music" },
        stdio: "pipe",
    });

    const server = await startStaticServer(OMIT_OUT_DIR, OMIT_PORT);
    try {
        // Artifact layer: card links must be 0; /music/ in nav is global nav, not in card scope
        const html = readFileSync(path.join(OMIT_OUT_DIR, "culture/index.html"), "utf8");
        const cardLinks = html.match(/data-culture-link="music"/g) ?? [];
        const hrefOccurrences = html.match(/href="\/music\/"/g) ?? [];
        expect(cardLinks.length, "dist must not contain music entry card").toBe(0);
        expect(hrefOccurrences.length, "Artifact retains only global nav /music/").toBe(1);
        console.log(
            `[conditional] ${OMIT_OUT_DIR}/culture/index.html: data-culture-link="music" 0 times; href="/music/" ${hrefOccurrences.length} times (global nav)`,
        );

        // Page layer: new context (disable service worker) to avoid reading previous build cache
        const context = await browser.newContext({ serviceWorkers: "block" });
        const fresh = await context.newPage();
        try {
            await fresh.setViewportSize({ width: 1440, height: 900 });
            const response = await fresh.goto(`${server.origin}${CULTURE.url}`, {
                waitUntil: "load",
            });
            expect(response?.status(), "Route must 200 even when entity missing").toBe(200);

            await expect(fresh.locator(CULTURE.card)).toHaveCount(2);
            await expect(fresh.locator(`${CULTURE.card}[data-culture-entry="music"]`)).toHaveCount(
                0,
            );
            await expect(fresh.locator(`${CULTURE.grid} a[href="/music/"]`)).toHaveCount(0);
            await expect(fresh.locator(`${CULTURE.card}[data-culture-entry="douban"]`)).toHaveCount(
                1,
            );

            const root = await readRoot(fresh);
            expect(root.status).toBe("ok");
            expect(root.entries).toBe(2);
            expect(root.raw, "One less card, raw count must also decrease").toBe(41);
            expect(root.unique, "Only two cards leaves no comparable same-source").toBe(41);
            expect(root.overlap).toBe(0);
            expect(root.hidden, "Excluded sources must be written on page attributes").toContain(
                "music",
            );

            // Order note also must not list present sources: missing music → only "Bangumi → Douban"
            const visibleCards = await readCards(fresh);
            const listMeta = (
                await fresh.locator(".section-head__meta").first().innerText()
            ).trim();
            for (const card of visibleCards) expect(listMeta).toContain(card.title);
            expect(
                listMeta,
                "Music entry not rendered, order description must not show playlist",
            ).not.toContain("歌单");

            await fresh.evaluate(() => {
                document.documentElement.setAttribute("data-theme", "light");
            });
            await fresh.waitForTimeout(420);
            await fresh.screenshot({
                path: path.join(EVIDENCE_DIR, "culture-conditional-after-1440.png"),
                fullPage: true,
            });

            console.log(
                `[conditional] page: 2 cards · raw ${root.raw} · unique ${root.unique} · overlap ${root.overlap} · music entry 0`,
            );
        } finally {
            await context.close();
        }
    } finally {
        await server.close();
    }
});

/* ───────────────────────── 11. Evidence Screenshots ───────────────────────── */

test("Evidence screenshots: culture light/dark 1440 + light 390", async ({ page }) => {
    if (!existsSync(EVIDENCE_DIR)) mkdirSync(EVIDENCE_DIR, { recursive: true });
    const shots = [
        { theme: "light" as Theme, width: 1440, name: "culture-light-1440.png" },
        { theme: "dark" as Theme, width: 1440, name: "culture-dark-1440.png" },
        { theme: "light" as Theme, width: 390, name: "culture-light-390.png" },
    ];
    for (const shot of shots) {
        await page.setViewportSize({ width: shot.width, height: 900 });
        await openPage(page, CULTURE.url, shot.theme);
        await page.screenshot({ path: path.join(EVIDENCE_DIR, shot.name), fullPage: true });
    }
    console.log(`[evidence] ${shots.length} screenshots → ${EVIDENCE_DIR}`);
});

/* ═════════════ 12. Culture page redo (four tracks / Douban heatmap / mobile four) ═════════════
 *
 * This section covers culture-page-specific criteria: acceptance-standard §2.2 P2-06 plus the
 * newly added items in §3.4. Sections 1–11 above are legacy entry contracts, still valid after the redesign
 * (`article.entities.entities--culture` + 3 × `.culture-card`).
 */

/** Fixed order of four tracks: Bangumi → Bookshelf → Movies → Music. Order change = product change, not random. */
const RAIL_ORDER = ["anime", "bookshelf", "cinema", "music"] as const;

/**
 * Heatmap expected value: directly count `douban.json`'s `date`, scope consistent with page —
 * First take latest year in records (`src/pages/culture/index.astro`'s `heatmapYear`),
 * Only aggregate dates of that year (`heatmapDays`), not sum all cross-year records.
 * Cross-check with Node-side ground truth, not recompute on page — must fail red if page computes wrong.
 */
const DOUBAN_ITEMS = JSON.parse(
    readFileSync(path.join(ROOT, "src/data/douban.json"), "utf8"),
) as Array<{ date?: string }>;
const DOUBAN_DAY_COUNTS = DOUBAN_ITEMS.reduce<Record<string, number>>((acc, item) => {
    const day = (item.date ?? "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return acc;
    acc[day] = (acc[day] ?? 0) + 1;
    return acc;
}, {});
/** Latest year: same origin as page `allHeatmapDays.at(-1)` (`YYYY-MM-DD` dictionary order equals date order). */
const HEAT_YEAR = Object.keys(DOUBAN_DAY_COUNTS).sort().at(-1)?.slice(0, 4) ?? "";
const HEAT_YEAR_COUNTS = Object.entries(DOUBAN_DAY_COUNTS).filter(([day]) =>
    day.startsWith(`${HEAT_YEAR}-`),
);
const HEAT_DAYS = HEAT_YEAR_COUNTS.length;
const HEAT_TOTAL = HEAT_YEAR_COUNTS.reduce((sum, [, count]) => sum + count, 0);

test("M8-6-2 four-segment track: anime/bookshelf/cinema/music all four segments present, each with accessible heading, no empty segments.", async ({
    page,
}) => {
    await page.goto(CULTURE.url, { waitUntil: "load" });

    const rails = page.locator(`section.culture-rail[data-culture-rail]`);
    await expect(rails).toHaveCount(RAIL_ORDER.length);

    const ids = await rails.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("data-culture-rail") ?? ""),
    );
    expect(ids, "Four-section order fixed: Bangumi → Bookshelf → Movies → Music").toEqual([
        ...RAIL_ORDER,
    ]);

    for (const id of RAIL_ORDER) {
        const rail = page.locator(`section.culture-rail[data-culture-rail="${id}"]`);
        // Accessible heading: section's aria-labelledby points to an existing heading with non-empty text.
        const labelledBy = await rail.getAttribute("aria-labelledby");
        expect(labelledBy, `${id}section missing aria-labelledby`).toBeTruthy();
        const heading = rail.locator(`#${labelledBy}`);
        await expect(heading, `${id}Title node does not exist`).toHaveCount(1);
        expect((await heading.innerText()).trim().length, `${id}Title is empty`).toBeGreaterThan(0);

        // No empty segments: each segment has at least 1 real entry card, and each card has an external link.
        const cells = rail.locator(".culture-media__cell");
        const cellCount = await cells.count();
        expect(cellCount, `${id}Empty track (0 cards) must not render`).toBeGreaterThan(0);
        expect(await rail.locator(".culture-media__link").count(), `${id}Card has no link`).toBe(
            cellCount,
        );
    }

    // Entry cards must not fabricate watch progress: bangumi `ep_status` full library is 0.
    expect(await page.locator(".culture-media__cell progress").count()).toBe(0);
});

test("M8-6-2 cover: poster/thumbnail variants, placeholder layer persistent, internal covers in dist, external links only via official image host.", async ({
    page,
}) => {
    await page.goto(CULTURE.url, { waitUntil: "load" });

    let total = 0;
    const localCovers = new Set<string>();

    for (const id of RAIL_ORDER) {
        const cards = page.locator(
            `section.culture-rail[data-culture-rail="${id}"] .culture-media`,
        );
        const state = await cards.evaluateAll((nodes) =>
            nodes.map((node) => {
                const cover = node.querySelector<HTMLElement>(".culture-media__cover");
                const img = node.querySelector<HTMLImageElement>(".culture-media__cover-img");
                return {
                    kind: img ? "image" : "placeholder",
                    src: img?.getAttribute("src") ?? "",
                    alt: img?.getAttribute("alt") ?? null,
                    loading: img?.getAttribute("loading") ?? null,
                    // Placeholder layer is cover's::before (CSS-drawn, no HTML bytes), resides under image
                    fallback: cover ? getComputedStyle(cover, "::before").content : "none",
                    ratio: (cover ? getComputedStyle(cover).aspectRatio : "").replace(/\s/g, ""),
                    direction: getComputedStyle(node).flexDirection,
                };
            }),
        );

        expect(state.length, `${id}Track has no cards`).toBeGreaterThan(0);
        total += state.length;

        for (const [index, card] of state.entries()) {
            const at = `${id}#${index + 1}`;
            // On image 404 / load failure,:before stays underneath as fallback (0 JS), not broken-image white box
            expect(
                card.fallback,
                `${at}Placeholder layer removed, no fallback on image failure`,
            ).not.toBe("none");
            if (card.kind === "image") {
                expect(card.alt, `${at}Decorative cover alt must be empty`).toBe("");
                expect(card.loading, `${at}Cover must lazy-load`).toBe("lazy");
                expect(
                    card.src.startsWith("https://lain.bgm.tv/") ||
                        card.src.startsWith("/images/douban/"),
                    `${at}Cover source out of bounds ${card.src}`,
                ).toBe(true);
                if (card.src.startsWith("/images/")) localCovers.add(card.src);
            } else {
                expect(card.src, `${at}Placeholder card must not have img`).toBe("");
            }
        }

        // Two forms: anime/movie = poster (2:3 + vertical), bookshelf/music = thumbnail (image left, text right)
        const row = id === "bookshelf" || id === "music";
        expect(
            state.every((card) => card.direction === (row ? "row" : "column")),
            `${id}Card orientation`,
        ).toBe(true);
        const ratio = id === "music" ? "1/1" : "2/3";
        expect(
            state.every((card) => card.ratio === ratio),
            `${id}Cover aspect ratio ${state[0]?.ratio} ≠ ${ratio}`,
        ).toBe(true);
    }

    // On-site covers must actually be in artifacts: path in data but file missing in dist, placeholder can't cover
    for (const src of localCovers) {
        expect(existsSync(path.join(ROOT, "dist", src)), `${src} Not in dist`).toBe(true);
    }

    console.log(
        `[covers] ${total} cards · all ${localCovers.size} local cover files present in dist`,
    );
});

test("M8-6-2 heatmap scope: only consumes douban.json's date, title reads 'Douban entry date', counts reconciled with data files", async ({
    page,
}) => {
    await page.goto(CULTURE.url, { waitUntil: "load" });

    const heatmap = page.locator(".culture-heatmap");
    await expect(heatmap, "Douban income heatmap must render").toHaveCount(1);

    const title = (await heatmap.locator(".culture-heatmap__title").innerText()).trim();
    expect(title, 'Title must read "Douban Income Date" scope').toContain("豆瓣入账日期");

    // Scope hardcoded: days / total must equal douban.json's date aggregation result
    expect(Number(await heatmap.getAttribute("data-culture-heatmap-days"))).toBe(HEAT_DAYS);
    expect(Number(await heatmap.getAttribute("data-culture-heatmap-total"))).toBe(HEAT_TOTAL);
    expect(
        Number(await heatmap.getAttribute("data-culture-heatmap")),
        "Year taken from latest record in Douban data",
    ).toBe(Number(HEAT_YEAR));

    // 7 rows × N cols full-week alignment: cell count must be multiple of 7
    const cells = await heatmap.locator(".culture-heatmap__cell").count();
    expect(cells % 7, `Cell count ${cells} Not a multiple of 7`).toBe(0);

    // Footnote must declare scope (no silent data source swap): states 'only uses douban.json's date',
    // and explicitly states not using bangumi scraped snapshots — this exclusion note is itself part of scope.
    const footnote = (await heatmap.locator(".culture-heatmap__footnote").innerText()).trim();
    expect(footnote).toContain("douban.json");
    expect(footnote).toContain("date");
    expect(footnote, "Footnote must explain why Bangumi fetch time is not used").toContain(
        "updated_at",
    );

    // Color steps 0–4 all present (5 legend items); per-cell aria-hidden omitted from M8-9 onward (HTML budget),
    // Accessibility handled by ancestor role='img' + aria-label for whole block: cells must not expose readable text.
    expect(await heatmap.locator(".culture-heatmap__swatch").count()).toBe(5);
    const body = heatmap.locator(".culture-heatmap__body");
    expect(await body.getAttribute("role")).toBe("img");
    expect(((await body.getAttribute("aria-label")) ?? "").trim().length).toBeGreaterThan(0);
    expect(
        await heatmap
            .locator(".culture-heatmap__cell")
            .evaluateAll((nodes) => nodes.every((node) => (node.textContent ?? "").trim() === "")),
    ).toBe(true);

    console.log(
        `[heatmap] ${HEAT_DAYS} active days / ${HEAT_TOTAL} entries · ${cells} cells · "${title}"`,
    );
});

test("M8-6-2 structure: no error state, culture-note both numbers reported, card top border 1px + hover shadow-3", async ({
    page,
}) => {
    await page.goto(CULTURE.url, { waitUntil: "load" });

    // Page acceptance criteria: only ok / empty, no error branch (missing entity = whole card not rendered)
    const root = page.locator(CULTURE.shell);
    expect(["ok", "empty"]).toContain(await root.getAttribute("data-culture-status"));
    expect(await page.locator("[data-culture-error]").count()).toBe(0);
    expect(await page.locator('[data-culture-empty="error"]').count()).toBe(0);

    // Douban/playlist same-source dedup: both raw / deduped counts in Hero's count bar (not just the pretty one)
    const meta = await readRoot(page);
    const heroText = (await page.locator(`${CULTURE.shell} .page-hero`).innerText()).trim();
    expect(heroText, "Hero must report deduplicated item count").toContain(String(meta.unique));
    expect(heroText, 'Hero must report "deduplicated" scope').toContain("去重");
    if (meta.overlap > 0) {
        expect(heroText, "Hero must report raw item count").toContain(String(meta.raw));
        expect(heroText, 'Hero must report "raw" scope').toContain("原始");
    }
    // Scope explanation must remain on page (not only in data attributes)
    const note = (await page.locator(".culture-note").first().innerText()).trim();
    expect(note.length, "culture-note scope explanation removed").toBeGreaterThan(20);

    // Top border: 2px → 1px border-subtle (M8-6-2 visual deviation fix)
    const edge = await page
        .locator(".culture-card")
        .first()
        .evaluate((node) => {
            const style = getComputedStyle(node);
            return {
                width: style.borderBlockStartWidth || style.borderTopWidth,
                color: style.borderBlockStartColor || style.borderTopColor,
                radius: style.borderRadius,
            };
        });
    expect(edge.width, "Card top border must be 1px").toBe("1px");
    expect(edge.radius, "Card with rounded corners should not have hard top line").toBeTruthy();

    // hover uses Card atom's shadow-3 (rule must exist in CSSOM, not just in comments)
    const hoverShadows = await page.evaluate(() => {
        const found: string[] = [];
        const walk = (rules: CSSRuleList) => {
            for (const rule of [...rules]) {
                if (rule instanceof CSSMediaRule) walk(rule.cssRules);
                else if (rule instanceof CSSStyleRule) {
                    const text = rule.cssText;
                    if (text.includes(":hover") && text.includes("culture-card")) {
                        found.push(rule.style.boxShadow || "");
                    }
                }
            }
        };
        for (const sheet of [...document.styleSheets]) walk(sheet.cssRules);
        return found;
    });
    expect(hoverShadows.length, "culture-card:hover rule missing").toBeGreaterThan(0);
    expect(
        hoverShadows.some((shadow) => shadow.length > 0),
        "Hover must include box-shadow (shadow-3)",
    ).toBe(true);
});

test("M8-6-2 mobile four sections (375/390): snap works, Tab reachable, height stable, no half-card clipping, 0 horizontal overflow", async ({
    page,
}) => {
    for (const width of [375, 390] as const) {
        await page.setViewportSize({ width, height: 812 });
        await page.goto(CULTURE.url, { waitUntil: "load" });

        // 375 must also pass the overflow gate (the four sections above only run at 390/768/1440).
        const doc = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
        }));
        expect(doc.scrollWidth, `culture@${width}: horizontal overflow`).toBeLessThanOrEqual(
            doc.clientWidth + 1,
        );

        // Above-the-fold check: h1 within the first screen.
        const h1 = await page.locator("#culture-title").boundingBox();
        expect(h1, `culture@${width}: h1 not visible`).not.toBeNull();
        expect(h1!.y).toBeLessThan(812);

        const railsHeight = await page
            .locator(".culture-rails")
            .evaluate((node) => Math.round(node.getBoundingClientRect().height));

        for (const id of RAIL_ORDER) {
            const track = page.locator(`[data-culture-rail-track="${id}"]`);
            const snap = await track.evaluate((node) => getComputedStyle(node).scrollSnapType);
            expect(snap, `${id}@${width}: scroll-snap-type not effective`).toContain("x");

            const geom = await track.evaluate((node) => {
                const box = node.getBoundingClientRect();
                const cells = [...node.querySelectorAll(".culture-media__cell")].map((cell) =>
                    cell.getBoundingClientRect(),
                );
                return {
                    clientWidth: node.clientWidth,
                    scrollWidth: node.scrollWidth,
                    boxWidth: Math.round(box.width),
                    widestCell: Math.round(Math.max(...cells.map((cell) => cell.width))),
                    cellCount: cells.length,
                };
            });

            // No half-card clipping: single card width must not exceed track viewport width (otherwise always see half card on screen)
            expect(
                geom.widestCell,
                `${id}@${width}: card width ${geom.widestCell} > track ${geom.clientWidth}`,
            ).toBeLessThanOrEqual(geom.clientWidth + 1);

            // At scroll end, last card must be fully visible (not clipped half)
            const tail = await track.evaluate((node) => {
                node.scrollLeft = node.scrollWidth;
                const box = node.getBoundingClientRect();
                const cells = [...node.querySelectorAll(".culture-media__cell")];
                const last = cells[cells.length - 1].getBoundingClientRect();
                return {
                    overhang: Math.round(last.right - box.right),
                    scrollLeft: node.scrollLeft,
                };
            });
            expect(
                tail.overhang,
                `${id}@${width}: end clips last card ${tail.overhang}px`,
            ).toBeLessThanOrEqual(1);
            expect(
                tail.scrollLeft,
                `${id}@${width}: track cannot scroll horizontally (insufficient data?)`,
            ).toBeGreaterThanOrEqual(0);

            // Touch swipe doesn't fight vertical scroll: track only consumes x (css scroll-snap-type asserted)
            const overscroll = await track.evaluate(
                (node) => getComputedStyle(node).overscrollBehaviorX,
            );
            expect(overscroll, `${id}@${width}: missing overscroll-behavior-x`).toBe("contain");
        }

        // Height stable: after horizontal swipe across all tracks, container height must remain consistent
        for (const id of RAIL_ORDER) {
            await page.locator(`[data-culture-rail-track="${id}"]`).evaluate((node) => {
                node.scrollLeft = node.scrollWidth;
            });
        }
        const afterHeight = await page
            .locator(".culture-rails")
            .evaluate((node) => Math.round(node.getBoundingClientRect().height));
        expect(afterHeight, `culture@${width}: height jumps after horizontal swipe`).toBe(
            railsHeight,
        );

        // Tab reachable: from end of entry area, Tab through, each section's card links must be focusable
        await page.locator(`${CULTURE.card} a`).last().focus();
        const reached = new Set<string>();
        for (let i = 0; i < 80; i += 1) {
            await page.keyboard.press("Tab");
            const hit = await page.evaluate(() => {
                const active = document.activeElement as HTMLElement | null;
                const rail = active?.closest("[data-culture-rail]");
                return rail?.getAttribute("data-culture-rail") ?? null;
            });
            if (hit) reached.add(hit);
            if (reached.size === RAIL_ORDER.length) break;
        }
        expect(
            [...reached].sort(),
            `culture@${width}: Tab cannot reach some cards in these four sections`,
        ).toEqual([...RAIL_ORDER].sort());

        console.log(`[mobile] ${width}: all four sections pass snap/Tab/height/clipping checks`);
    }
});

test("axe 375: light/dark serious+critical=0, incomplete=0", async ({ page }) => {
    for (const theme of THEMES) {
        await page.setViewportSize({ width: 375, height: 812 });
        await openPage(page, CULTURE.url, theme);
        await page.addStyleTag({
            content: `${CULTURE.shell} * { transition: none !important; }`,
        });
        const { violations, incomplete } = await runAxe(page, CULTURE.shell);
        const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(
            serious.map((v) => `${v.id} (${v.impact}) ${v.nodes[0]?.target ?? ""}`),
            `culture@375 ${theme}: serious/critical`,
        ).toEqual([]);
        expect(
            incomplete.map((v) => `${v.id} ${v.nodes[0]?.target ?? ""}`),
            `culture@375 ${theme}: incomplete`,
        ).toEqual([]);
        console.log(
            `[axe375] ${theme}: violations=${violations.length} incomplete=${incomplete.length}`,
        );
    }
});

test("M8-6-2 evidence: 1440 light/dark, 390/375 light, start/end screenshots for all four segments.", async ({
    page,
}) => {
    const dir =
        process.env.CULTURE_HEATMAP_EVIDENCE_DIR ??
        path.resolve(ROOT, "test-results/culture-heatmap");
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

    for (const shot of [
        { theme: "light" as Theme, width: 1440, name: "culture-light-1440.png" },
        { theme: "dark" as Theme, width: 1440, name: "culture-dark-1440.png" },
        { theme: "light" as Theme, width: 390, name: "culture-light-390.png" },
        { theme: "light" as Theme, width: 375, name: "culture-light-375.png" },
    ]) {
        await page.setViewportSize({ width: shot.width, height: 900 });
        await openPage(page, CULTURE.url, shot.theme);
        await page.screenshot({ path: path.join(dir, shot.name), fullPage: true });
    }

    // Four-segment track start/end: one start + one end screenshot per segment (visible at 375).
    await page.setViewportSize({ width: 375, height: 812 });
    await openPage(page, CULTURE.url, "light");
    for (const id of RAIL_ORDER) {
        const track = page.locator(`[data-culture-rail-track="${id}"]`);
        await track.evaluate((node) => {
            node.scrollLeft = 0;
        });
        await track.screenshot({ path: path.join(dir, `rail-${id}-375-start.png`) });
        await track.evaluate((node) => {
            node.scrollLeft = node.scrollWidth;
        });
        await page.waitForTimeout(120);
        await track.screenshot({ path: path.join(dir, `rail-${id}-375-end.png`) });
    }

    console.log(`[evidence] 4 page-level + 8 four-section start/end → ${dir}`);
});

/* ───────────────────────── Douban tablist keyboard model ───────────────────────── */

const readDoubanTabIds = async (page: Page): Promise<string[]> => {
    await page.goto("/douban/", { waitUntil: "load" });
    const tabs = page.locator('.tab-nav [role="tab"]');
    // Tablist does not render when data is empty; confirm at least two tabs to avoid false positives in arrow key tests.
    expect(await tabs.count()).toBeGreaterThan(1);
    return tabs.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-tab") ?? ""));
};

test("Douban tablist: roving tabindex on first screen, arrow keys / Home / End switch and sync selection state.", async ({
    page,
}) => {
    const [firstId, secondId, ...rest] = await readDoubanTabIds(page);
    const lastId = rest.length > 0 ? rest[rest.length - 1] : secondId;
    const tabs = page.locator('.tab-nav [role="tab"]');

    const first = page.locator(`#tab-${firstId}`);
    await expect(first).toHaveAttribute("tabindex", "0");
    const restIndexes = await tabs.evaluateAll((nodes) =>
        nodes.slice(1).map((node) => node.getAttribute("tabindex")),
    );
    expect(restIndexes.length).toBeGreaterThan(0);
    expect(restIndexes.every((value) => value === "-1")).toBe(true);

    await first.focus();
    await expect(first).toBeFocused();
    await page.keyboard.press("ArrowRight");

    const second = page.locator(`#tab-${secondId}`);
    await expect(second).toBeFocused();
    await expect(second).toHaveAttribute("aria-selected", "true");
    await expect(second).toHaveAttribute("tabindex", "0");
    await expect(page.locator(`#panel-${secondId}`)).toBeVisible();
    await expect(page.locator(`#panel-${firstId}`)).toBeHidden();
    await expect(first).toHaveAttribute("aria-selected", "false");
    await expect(first).toHaveAttribute("tabindex", "-1");

    await page.keyboard.press("ArrowLeft");
    await expect(first).toBeFocused();
    await expect(first).toHaveAttribute("aria-selected", "true");
    await expect(first).toHaveAttribute("tabindex", "0");
    await expect(page.locator(`#panel-${firstId}`)).toBeVisible();
    await expect(page.locator(`#panel-${secondId}`)).toBeHidden();

    // Wrap-around: first tab left arrow goes to last tab.
    await page.keyboard.press("ArrowLeft");
    const last = page.locator(`#tab-${lastId}`);
    await expect(last).toBeFocused();
    await expect(last).toHaveAttribute("aria-selected", "true");
    await expect(last).toHaveAttribute("tabindex", "0");
    await expect(page.locator(`#panel-${lastId}`)).toBeVisible();
    await expect(first).toHaveAttribute("aria-selected", "false");
    await expect(first).toHaveAttribute("tabindex", "-1");

    // End / Home: focus on second tab jumps to last, then back to first.
    await second.focus();
    await page.keyboard.press("End");
    await expect(last).toBeFocused();
    await expect(last).toHaveAttribute("aria-selected", "true");
    await expect(last).toHaveAttribute("tabindex", "0");
    await expect(page.locator(`#panel-${lastId}`)).toBeVisible();

    await page.keyboard.press("Home");
    await expect(first).toBeFocused();
    await expect(first).toHaveAttribute("aria-selected", "true");
    await expect(first).toHaveAttribute("tabindex", "0");
    await expect(page.locator(`#panel-${firstId}`)).toBeVisible();
    await expect(page.locator(`#panel-${lastId}`)).toBeHidden();

    console.log(`[douban-tabs] Arrow/Home/End all work: ${firstId} → ${secondId} → ${lastId}`);
});

test("Douban tablist:?tab= activates second tab on load.", async ({ page }) => {
    const [, secondId] = await readDoubanTabIds(page);
    await page.goto(`/douban/?tab=${secondId}`, { waitUntil: "load" });

    const second = page.locator(`#tab-${secondId}`);
    await expect(second).toHaveAttribute("aria-selected", "true");
    await expect(second).toHaveAttribute("tabindex", "0");
    await expect(page.locator(`#panel-${secondId}`)).toBeVisible();

    console.log(`[douban-tabs] ?tab=${secondId} initially active`);
});

test("Douban tablist: #tab- activates last tab on load.", async ({ page }) => {
    const ids = await readDoubanTabIds(page);
    const lastId = ids[ids.length - 1];
    // Only hash change is same-document navigation, no page reload; clear document to simulate direct link.
    await page.goto("about:blank");
    await page.goto(`/douban/#tab-${lastId}`, { waitUntil: "load" });

    const last = page.locator(`#tab-${lastId}`);
    await expect(last).toHaveAttribute("aria-selected", "true");
    await expect(last).toHaveAttribute("tabindex", "0");
    await expect(page.locator(`#panel-${lastId}`)).toBeVisible();

    console.log(`[douban-tabs] #tab-${lastId} initially active`);
});

test("Douban tablist axe: serious+critical=0, aria-controls points to real panel.", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // Header light 3 color-contrast serious (.pf-trigger-text,
    // span[data-mod-key],.nav-menu-btn-label) under H-18 header local card.
    // Test scans #main-content, focusing on Douban main content and tablist aria relationships.
    for (const theme of THEMES) {
        await openPage(page, "/douban/", theme);
        const { violations, incomplete } = await runAxe(page, "#main-content");
        const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(
            serious.map((v) => `${v.id} (${v.impact}) ${v.nodes[0]?.target ?? ""}`),
            `douban ${theme}: serious/critical`,
        ).toEqual([]);
        expect(
            violations
                .filter((v) => v.id === "aria-valid-attr-value")
                .map((v) => `${v.nodes[0]?.target ?? ""}`),
            `douban ${theme}: aria-controls target must exist`,
        ).toEqual([]);

        // H-18 Solution 1:.status-badge now opaque #000, axe must directly judge contrast;
        // No whitelist, any incomplete triggers failure.
        expect(
            incomplete.map((v) => `${v.id} ${v.nodes[0]?.target ?? ""}`),
            `douban ${theme}: incomplete must be 0`,
        ).toEqual([]);

        const badges = await page.evaluate(() => {
            const parseColor = (value: string) => {
                const match = value.match(
                    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/,
                );
                if (!match) return { raw: value, parsed: false, r: -1, g: -1, b: -1, a: -1 };
                return {
                    raw: value,
                    parsed: true,
                    r: Number(match[1]),
                    g: Number(match[2]),
                    b: Number(match[3]),
                    a: match[4] === undefined ? 1 : Number(match[4]),
                };
            };
            const channel = (value: number) => {
                const scaled = value / 255;
                return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
            };
            const luminance = (color: { r: number; g: number; b: number }) =>
                0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
            const contrast = (
                foreground: { r: number; g: number; b: number },
                background: { r: number; g: number; b: number },
            ) => {
                const fl = luminance(foreground);
                const bl = luminance(background);
                const [lighter, darker] = fl >= bl ? [fl, bl] : [bl, fl];
                return (lighter + 0.05) / (darker + 0.05);
            };

            return [...document.querySelectorAll<HTMLElement>(".status-badge")].map((badge) => {
                const style = getComputedStyle(badge);
                const background = parseColor(style.backgroundColor);
                const color = parseColor(style.color);
                return {
                    text: badge.textContent?.trim() ?? "",
                    background,
                    color,
                    contrast: contrast(color, background),
                };
            });
        });

        expect(
            badges.length,
            `douban ${theme}: page should have at least one.status-badge`,
        ).toBeGreaterThan(0);
        for (const badge of badges) {
            expect(
                badge.background.parsed,
                `${theme} Badge ${badge.text} Background color must be parsable:${badge.background.raw}`,
            ).toBe(true);
            expect(
                badge.background.a,
                `${theme} Badge ${badge.text} Background color must be opaque`,
            ).toBe(1);
            expect(
                [badge.background.r, badge.background.g, badge.background.b],
                `${theme} Badge ${badge.text} Background must be #000`,
            ).toEqual([0, 0, 0]);
            expect(
                badge.color.parsed,
                `${theme} Badge ${badge.text} Text color must be parseable`,
            ).toBe(true);
            expect(badge.color.a, `${theme} Badge ${badge.text} Text color must be opaque`).toBe(1);
            expect(
                [badge.color.r, badge.color.g, badge.color.b],
                `${theme} Badge ${badge.text} Text color must be #fff`,
            ).toEqual([255, 255, 255]);
            expect(
                badge.contrast,
                `${theme} Badge ${badge.text} Text-to-background contrast must be ≥ 4.5`,
            ).toBeGreaterThanOrEqual(4.5);
        }

        console.log(
            `[douban-axe] ${theme} violations=${violations.length} incomplete=${incomplete.length} badges=${badges.length}`,
        );
    }
});

test("Douban card: cover alt empty, rating label 0-5 with valid stars.", async ({ page }) => {
    await page.goto("/douban/", { waitUntil: "load" });
    const cards = page.locator(".douban-card");
    expect(await cards.count()).toBeGreaterThan(0);
    const covers = page.locator(".douban-card img.cover-img");
    for (const img of await covers.all()) {
        await expect(img).toHaveAttribute("alt", "");
    }
    const ratings = page.locator('.douban-card .rating[role="img"]');
    const count = await ratings.count();
    expect(count).toBeGreaterThan(0);
    for (const rating of await ratings.all()) {
        const label = (await rating.getAttribute("aria-label")) ?? "";
        expect(label).toMatch(/^[0-5] \/ 5$/);
        const stars = ((await rating.textContent()) ?? "").trim();
        expect(stars).toMatch(/^[★☆]{5}$/);
    }
});
