import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { startStaticServer } from "./_support/static-server";

/**
 * C-1 device/game acceptance (M2-7b)
 *
 * Coverage (`19-m2-plan.md` §M2-7 page-level criteria + this card specifics):
 *  1. Route 200: `/devices/`, `/en/devices/`, `/games/`, `/en/games/`
 *  2. CN/EN same origin: status / count / group count fully consistent, and EN page h1 is truly English (locale wiring intact)
 * 3. Exactly 1 <h1>; heading levels do not skip (two pages, bilingual)
 *  4. light/dark × 390/768/1440: no horizontal overflow
 * 5. axe (wcag2a/aa + wcag21a/aa + wcag22aa): page body serious=0 critical=0 incomplete=0 (dual theme)
 * 6. Contract:
 *  · Device — card count = `data-devices-total`; group count = category count; each card has name / ≥1 spec / text status; status only from in-use|backup|retired, id unique
 * State only comes from in-use|backup|retired, id is unique
 * · Games — card count = `data-games-total`; group count = `data-games-groups`; each card has title / platform / review;
 * If rated, must have 5-step scale + lit steps = score + "n/5" text; if unrated, must not render 0 score
 *  7. Decorative elements (numbers / status dots / rating scales) all aria-hidden — semantics not reliant on shape
 *  8. Navigation: two new entries fit within desktop/mobile breakpoints without overflow, click 200
 *  9. Empty data: **isolated build** (`PUBLIC_DEVICES_STATE=empty` / `PUBLIC_GAMES_STATE=empty`,
 *  `--outDir test-results/devices-games-empty`) proves "empty data buildable", does not overwrite deployment `dist/`
 * 10. 4 evidence screenshots (devices light/dark 1440 + games light 1440 / light 390)
 */

const ROOT = process.cwd();
const AXE_SOURCE = readFileSync(path.join(ROOT, "node_modules/axe-core/axe.min.js"), "utf8");

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [375, 390, 768, 1440] as const;
type Theme = (typeof THEMES)[number];

const DEVICES = {
    key: "devices",
    url: "/devices/",
    en: "/en/devices/",
    shell: ".entities--devices",
    total: "data-devices-total",
    groups: "data-devices-groups",
    card: ".device-card",
} as const;

const GAMES = {
    key: "games",
    url: "/games/",
    en: "/en/games/",
    shell: ".entities--games",
    total: "data-games-total",
    groups: "data-games-groups",
    card: ".game-card",
} as const;

const PAGES = [DEVICES, GAMES] as const;

const EVIDENCE_DIR =
    process.env.DEVICES_GAMES_EVIDENCE_DIR ?? path.resolve(ROOT, "test-results/devices-games");

/** Empty-state build isolated directory and port: does not overwrite deployment `dist/`, also avoids preview(4428) and other isolated services. */
const EMPTY_OUT_DIR = path.join(ROOT, "test-results/devices-games-empty");
const EMPTY_PORT = Number(process.env.DEVICES_GAMES_EMPTY_PORT ?? 4429);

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

test.describe("routes", () => {
    for (const page_ of PAGES) {
        for (const [lang, url] of [
            ["zh", page_.url],
            ["en", page_.en],
        ] as const) {
            test(`route 200 ${page_.key} ${lang}`, async ({ page }) => {
                const response = await page.goto(url, { waitUntil: "load" });
                expect(response?.status(), `GET ${url}`).toBe(200);
                await expect(page.locator(page_.shell)).toHaveCount(1);
                await expect(page.locator(`${page_.shell} h1`)).toHaveCount(1);
            });
        }
    }
});

/* ───────────────────────── 2. ZH/EN Same Source ───────────────────────── */

test("CN/EN pages same source: status / count / group count consistent, EN page h1 is English", async ({
    page,
}) => {
    const read = async (url: string, attrs: string[], shellHeading: string) => {
        await page.goto(url, { waitUntil: "load" });
        const out: Record<string, string | null> = {};
        for (const attr of attrs)
            out[attr] = await page.locator(`[${attr}]`).first().getAttribute(attr);
        out.h1 = (await page.locator(shellHeading).innerText()).trim();
        return out;
    };

    for (const page_ of PAGES) {
        const attrs = ["data-" + page_.key + "-status", page_.total, page_.groups];
        const zh = await read(page_.url, attrs, `${page_.shell} h1`);
        const en = await read(page_.en, attrs, `${page_.shell} h1`);

        for (const attr of attrs)
            expect(en[attr], `${page_.key}: ${attr} Chinese-English mismatch`).toEqual(zh[attr]);
        // M8-6-1: Game data source consolidated to real empty set (`games.ts` left empty → status=empty).
        // CN/EN must share source, but no longer forced to require ok — devices still ok, games allow empty.
        expect(["ok", "empty"]).toContain(zh[`data-${page_.key}-status`]);
        expect(zh.h1).not.toEqual(en.h1);
        expect(en.h1).toMatch(/^[A-Za-z][A-Za-z\s&]*$/);
        console.log(
            `[i18n] ${page_.key}: ${zh.h1} / ${en.h1} · total ${zh[page_.total]} · groups ${zh[page_.groups]}`,
        );
    }
});

/* ───────────────────────── 3. h1 / Heading Hierarchy ───────────────────────── */

test("Exactly 1 h1, heading hierarchy no skipping (both pages bilingual)", async ({ page }) => {
    for (const page_ of PAGES) {
        for (const url of [page_.url, page_.en]) {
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
            }, page_.shell);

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
    }
});

/* ───────────────────────── 4. Horizontal Overflow ───────────────────────── */

for (const page_ of PAGES) {
    test(`overflow ${page_.key} (light/dark × 390/768/1440)`, async ({ page }) => {
        for (const theme of THEMES) {
            for (const width of VIEWPORTS) {
                await page.setViewportSize({ width, height: 900 });
                await openPage(page, page_.url, theme);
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
                    return {
                        scrollWidth: doc.scrollWidth,
                        clientWidth: doc.clientWidth,
                        offenders,
                    };
                });
                expect(
                    result.offenders,
                    `${page_.key}@${width} (${theme}): out-of-bounds element`,
                ).toEqual([]);
                expect(
                    result.scrollWidth,
                    `${page_.key}@${width} (${theme}): scrollWidth ${result.scrollWidth} > clientWidth ${result.clientWidth}`,
                ).toBeLessThanOrEqual(result.clientWidth + 1);
            }
        }
    });
}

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

for (const page_ of PAGES) {
    for (const theme of THEMES) {
        test(`axe ${page_.key} ${theme}`, async ({ page }) => {
            await page.setViewportSize({ width: 1440, height: 900 });
            await openPage(page, page_.url, theme);
            // Theme transition must settle, otherwise axe captures interpolated intermediate colors (false red)
            await page.addStyleTag({
                content: `${page_.shell} * { transition: none !important; }`,
            });
            const { violations, incomplete } = await runAxe(page, page_.shell);
            const serious = violations.filter(
                (v) => v.impact === "serious" || v.impact === "critical",
            );
            expect(
                serious.map((v) => `${v.id} (${v.impact}) ${v.nodes[0]?.target ?? ""}`),
                `${page_.key} ${theme}: serious/critical`,
            ).toEqual([]);
            expect(
                incomplete.map((v) => `${v.id} ${v.nodes[0]?.target ?? ""}`),
                `${page_.key} ${theme}: incomplete`,
            ).toEqual([]);
            console.log(
                `[axe] ${page_.key} ${theme}: violations=${violations.length} incomplete=${incomplete.length}`,
            );
        });
    }
}

/* ───────────────────────── 6. Contract ───────────────────────── */

test("Contract: device card count = data rows, name/spec/status complete and id unique", async ({
    page,
}) => {
    await page.goto(DEVICES.url, { waitUntil: "load" });
    const shell = page.locator(DEVICES.shell);
    const total = Number(await shell.getAttribute(DEVICES.total));
    const groups = Number(await shell.getAttribute(DEVICES.groups));

    await expect(page.locator(DEVICES.card)).toHaveCount(total);
    await expect(page.locator(`${DEVICES.shell} .entities-section`)).toHaveCount(groups);

    const cards = await page.locator(DEVICES.card).evaluateAll((nodes) =>
        nodes.map((node) => ({
            id: node.getAttribute("data-device-id"),
            status: node.getAttribute("data-device-status"),
            category: node.getAttribute("data-device-category"),
            name: (node.querySelector(".device-card__name")?.textContent ?? "").trim(),
            // specPairs takes precedence over specs (C28): both layouts count as "has spec".
            specs:
                node.querySelectorAll(".device-card__spec").length +
                node.querySelectorAll(".device-card__pair").length,
            statusText: (node.querySelector(".device-card__status")?.textContent ?? "").trim(),
        })),
    );

    expect(new Set(cards.map((card) => card.id)).size, "Device id must be unique").toBe(
        cards.length,
    );
    for (const card of cards) {
        expect(card.name.length, `Devices ${card.id} Missing name`).toBeGreaterThan(0);
        expect(card.specs, `Devices ${card.id} At least one spec required`).toBeGreaterThan(0);
        expect(
            card.statusText.length,
            `Devices ${card.id} Status must have text, not just a color dot`,
        ).toBeGreaterThan(0);
        expect(["in-use", "backup", "retired"]).toContain(card.status);
        expect(["computer", "display", "audio", "peripheral", "network", "other"]).toContain(
            card.category,
        );
    }
    console.log(
        `[devices] ${total} devices · ${groups} groups · unique ids · specs and status complete`,
    );
});

/* C28: featured / specPairs / rating wiring, plus category filter. */
test("C28 device: featured badge, key-value specs, rating and category filter", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(DEVICES.url, { waitUntil: "load" });

    const shell = page.locator(DEVICES.shell);
    const total = Number(await shell.getAttribute(DEVICES.total));
    const groupCount = Number(await shell.getAttribute(DEVICES.groups));

    // featured: must render badge when data present, and card full row (layout handled by CSS, here only check attributes).
    const featured = page.locator('.device-card[data-device-featured="true"]');
    const featuredCount = await featured.count();
    if (featuredCount > 0) {
        await expect(featured.first().locator(".device-card__badge")).not.toBeEmpty();
        const box = await featured.first().boundingBox();
        const grid = await page.locator(".device-grid").first().boundingBox();
        expect(box, "Featured card has layout box").not.toBeNull();
        expect(grid, "Device grid has layout box").not.toBeNull();
        expect(
            Math.abs(box!.width - (grid!.width - 2)), // Remove container left/right 1px borders
            "Featured card must span full row",
        ).toBeLessThanOrEqual(2);
    }

    // specPairs: cards with data-spec-pairs, both label and value must not be empty.
    const pairsCards = page.locator(".device-card:has([data-spec-pairs])");
    const pairsCount = await pairsCards.count();
    if (pairsCount > 0) {
        const pairs = await pairsCards.first().evaluate((node) =>
            [...node.querySelectorAll(".device-card__pair")].map((pair) => ({
                label: (pair.querySelector("dt")?.textContent ?? "").trim(),
                value: (pair.querySelector("dd")?.textContent ?? "").trim(),
            })),
        );
        expect(pairs.length, "specPairs card must have at least 1 entry").toBeGreaterThan(0);
        for (const pair of pairs) {
            expect(pair.label.length, "Spec key cannot be empty").toBeGreaterThan(0);
            expect(pair.value.length, "Spec value cannot be empty").toBeGreaterThan(0);
        }
    }

    // rating: if no rating in data, entire block not rendered; if present, scale must be aria-hidden, number with /5.
    const ratings = page.locator(".device-card__rating");
    const ratingCount = await ratings.count();
    for (let i = 0; i < ratingCount; i += 1) {
        const rating = ratings.nth(i);
        await expect(rating.locator(".device-card__rating-meter")).toHaveAttribute(
            "aria-hidden",
            "true",
        );
        await expect(rating.locator(".device-card__rating-value")).toHaveText(/^\d(?:\.\d)? \/ 5$/);
    }

    // Category filter: options from groups, selection retains only that category, section counts sync.
    const filter = page.locator(".entity-filter");
    await expect(filter).toHaveCount(1);
    const options = await filter
        .locator("[data-filter-value]")
        .evaluateAll((nodes) =>
            nodes.map((node) => (node as HTMLElement).dataset.filterValue ?? ""),
        );
    expect(options[0]).toBe("all");
    expect(options.length, "Except All, must cover all non-empty categories").toBe(groupCount + 1);

    const tags = await page
        .locator("[data-filter-item]")
        .evaluateAll((nodes) =>
            nodes.map((node) => (node as HTMLElement).dataset.filterTags ?? ""),
        );
    for (const value of options.slice(1)) {
        await filter.locator(`[data-filter-value="${value}"]`).click();
        const expected = tags.filter((tag) => tag.split(",").includes(value)).length;
        await expect(page.locator("[data-filter-item]:not([hidden])")).toHaveCount(expected);
        await expect(filter.locator("[data-filter-count]")).toHaveText(String(expected));
        const sectionSum = await page
            .locator("[data-filter-section]:not([hidden]) [data-section-count]")
            .evaluateAll((nodes) =>
                nodes.reduce((sum, node) => sum + Number((node.textContent ?? "0").trim()), 0),
            );
        expect(sectionSum, `${value}: sum of section counts`).toBe(expected);
    }

    await filter.locator('[data-filter-value="all"]').click();
    await expect(page.locator("[data-filter-item]:not([hidden])")).toHaveCount(total);
    console.log(
        `[C28] ${total} devices · featured=${featuredCount} · specPairs=${pairsCount} · rating=${ratingCount} · filters in sync`,
    );
});

test("Device card renders model, devices without model do not output that row", async ({
    page,
}) => {
    await page.goto("/devices/", { waitUntil: "load" });
    const cards = page.locator(".device-card");
    expect(await cards.count()).toBeGreaterThan(1);
    expect(await page.locator(".device-card__model").count()).toBe(1);
    await expect(
        page.locator('.device-card[data-device-id="nuc9"] .device-card__model'),
    ).toHaveText("NUC9 Extreme Kit · Ghost Canyon");
    expect(await page.locator(".device-card__affiliate").count()).toBe(0);
    await page.goto("/en/devices/", { waitUntil: "load" });
    await expect(
        page.locator('.device-card[data-device-id="nuc9"] .device-card__model'),
    ).toHaveText("NUC9 Extreme Kit · Ghost Canyon");
    expect(await page.locator(".device-card__affiliate").count()).toBe(0);
});

test("Contract: game card count/group count = data, rating scale and text self-consistent", async ({
    page,
}) => {
    await page.goto(GAMES.url, { waitUntil: "load" });
    const shell = page.locator(GAMES.shell);
    const status = await shell.getAttribute("data-games-status");
    const total = Number(await shell.getAttribute(GAMES.total));
    const groups = Number(await shell.getAttribute(GAMES.groups));

    await expect(page.locator(GAMES.card)).toHaveCount(total);
    await expect(page.locator(`${GAMES.shell} .entities-section`)).toHaveCount(groups);

    // M8-6-1: 4 sample entries removed, page goes live with **real empty state** (empty state is designed state, not a defect).
    // Assert by status branch here: empty must have 0 cards 0 groups, ok then validates card fields per item.
    if (status === "empty") {
        expect(total, "Empty state total must be 0").toBe(0);
        expect(groups, "Empty state groups must be 0").toBe(0);
        await expect(page.locator(`${GAMES.shell} [data-games-empty]`)).toHaveCount(1);
        await expect(page.locator(`${GAMES.shell} [data-games-error]`)).toHaveCount(0);
        await expect(page.locator(`${GAMES.shell} .game-card`)).toHaveCount(0);
        // G-13: Empty state must not have skeleton fake cards / empty images
        expect(await page.locator(`${GAMES.shell} .game-card img`).count()).toBe(0);
        console.log("[games] real empty state: 0 games · 0 groups · 0 cards · empty block visible");
        return;
    }

    expect(status, "Non-empty state can only be ok (error covered by dedicated case)").toBe("ok");
    expect(total, "ok state must actually have entries").toBeGreaterThan(0);

    const cards = await page.locator(GAMES.card).evaluateAll((nodes) =>
        nodes.map((node) => {
            const rating = node.getAttribute("data-game-rating");
            const scale = node.querySelector(".game-card__scale");
            const banner = node.querySelector(".game-card__banner");
            const rect = banner ? banner.getBoundingClientRect() : null;
            return {
                id: node.getAttribute("data-game-id"),
                status: node.getAttribute("data-game-status"),
                title: (node.querySelector(".game-card__title")?.textContent ?? "").trim(),
                platforms: (node.querySelector(".game-card__platforms")?.textContent ?? "").trim(),
                note: (node.querySelector(".game-card__note")?.textContent ?? "").trim(),
                stateText: (node.querySelector(".game-card__state")?.textContent ?? "").trim(),
                rating,
                segments: scale ? scale.querySelectorAll(".game-card__seg").length : 0,
                lit: scale ? scale.querySelectorAll(".game-card__seg.is-on").length : 0,
                score: (node.querySelector(".game-card__score")?.textContent ?? "").trim(),
                bannerRatio: rect && rect.height > 0 ? rect.width / rect.height : 0,
                images: node.querySelectorAll("img").length,
                progressbars: node.querySelectorAll('[role="progressbar"]').length,
            };
        }),
    );

    // Group order fixed playing → finished → backlog → shelved (P1-04)
    const order = await page.$$eval(`${GAMES.shell} .entities-section`, (sections) =>
        sections.map((section) => {
            const heading = section.querySelector("h2");
            return heading?.id ?? "";
        }),
    );
    const expectedOrder = ["playing", "finished", "backlog", "shelved"];
    const seen = order.map((id) => id.replace("game-state-", ""));
    expect(seen, "Groups must follow fixed order").toEqual(
        expectedOrder.filter((state) => seen.includes(state)),
    );

    expect(new Set(cards.map((card) => card.id)).size, "Game id must be unique").toBe(cards.length);
    for (const card of cards) {
        expect(card.title.length, `Games ${card.id} Missing title`).toBeGreaterThan(0);
        expect(card.platforms.length, `Games ${card.id} Missing platform`).toBeGreaterThan(0);
        expect(card.note.length, `Games ${card.id} Missing one-line review`).toBeGreaterThan(0);
        expect(card.stateText.length, `Games ${card.id} Status must have text`).toBeGreaterThan(0);
        expect(["playing", "finished", "shelved", "backlog"]).toContain(card.status);
        // Rated: scale 5 steps, lit count = score, and has "M8-6" text (only count cells, screen reader cannot get)
        expect(card.images, `Games ${card.id} Must not load cover image`).toBe(0);
        expect(card.progressbars, `Games ${card.id} No progress bar without denominator`).toBe(0);
        // Banner fixed 16:9 (±2% tolerance, avoid sub-pixel error)
        expect(card.bannerRatio, `Games ${card.id} Banner must be 16:9`).toBeGreaterThan(1.72);
        expect(card.bannerRatio, `Games ${card.id} Banner must be 16:9`).toBeLessThan(1.82);

        if (card.rating) {
            // If rated: scale 5 steps, lit count = score, and has "n/5" text (screen readers can't get it by counting cells)
            expect(card.segments, `Games ${card.id} Rating scale must be 5 segments`).toBe(5);
            expect(card.lit, `Games ${card.id} Lit segments must equal score ${card.rating}`).toBe(
                Number(card.rating),
            );
            expect(card.score).toBe(`${card.rating}/5`);
        } else {
            // If unrated: must not show "0/5" such non-existent score
            expect(card.segments).toBe(0);
            expect(card.score).toBe("");
        }
    }
    console.log(`[games] ${total} games · ${groups} status groups · ratings consistent with text`);
});

/* ───────────────────────── 7. Decorative elements aria-hidden ───────────────────────── */

test("decorative elements are all aria-hidden (index / status dot / rating scale)", async ({
    page,
}) => {
    // `required: false` entries allowed 0 hits: M8-6-1 games page launches with real empty state,
    // no cards means no index/scale to assert — but once cards exist, decorative pieces must be aria-hidden.
    const expectations = [
        {
            url: DEVICES.url,
            shell: DEVICES.shell,
            selectors: [".device-card__index", ".device-card__status-dot"],
            required: true,
        },
        {
            url: GAMES.url,
            shell: GAMES.shell,
            selectors: [".game-card__index", ".game-card__scale"],
            required: false,
        },
    ] as const;

    for (const { url, shell, selectors, required } of expectations) {
        await page.goto(url, { waitUntil: "load" });
        for (const selector of selectors) {
            const count = await page.locator(`${shell} ${selector}`).count();
            if (count === 0 && !required) {
                console.log(`[a11y] ${url}: no ${selector} in the empty state, skipping`);
                continue;
            }
            expect(count, `${url}: none ${selector} assertable`).toBeGreaterThan(0);
            const hidden = await page
                .locator(`${shell} ${selector}`)
                .evaluateAll((nodes) =>
                    nodes.every((node) => node.getAttribute("aria-hidden") === "true"),
                );
            expect(
                hidden,
                `${url}: ${selector} Must be aria-hidden (semantics carried by text)`,
            ).toBe(true);
        }
    }
    console.log("[a11y] index / status dots / rating ticks are all aria-hidden");
});

/* ───────────────────────── 8. Navigation ───────────────────────── */

test("Nav: two new entries exist, don't overflow, and are clickable", async ({ page }) => {
    for (const width of [390, 1440] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/", { waitUntil: "load" });
        await page.locator("#nav-menu-btn").click();
        const nav = page.locator("#nav-dropdown");
        await expect(nav).toBeVisible();

        for (const [label, href] of [
            ["devices", "/devices/"],
            ["games", "/games/"],
        ] as const) {
            const link = nav.locator(`a[href="${href}"]`);
            await expect(link, `${width}px: nav missing ${label}`).toHaveCount(1);
            const box = await link.boundingBox();
            expect(box, `${width}px: ${label} No layout box`).not.toBeNull();
            const overflow = await nav.evaluate(
                (el) => el.getBoundingClientRect().right - document.documentElement.clientWidth,
            );
            expect(overflow, `${width}px: Nav panel overflow`).toBeLessThanOrEqual(1);
        }

        const response = await page.goto("/devices/", { waitUntil: "load" });
        expect(response?.status()).toBe(200);
    }
});

/* ───────────────────────── 8.5 M8-6-1 games page specifics ───────────────────────── */

test("M8-6-1 P1-03/P1-07: Hero meta conditional render + streaming topology desktop only", async ({
    page,
}) => {
    // P1-03: Total chip always present; completed / hours chip only when >0; updated time chip only when feed.updated non-empty
    for (const url of [GAMES.url, GAMES.en] as const) {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(url, { waitUntil: "load" });
        const shell = page.locator(GAMES.shell);
        const total = Number(await shell.getAttribute(GAMES.total));
        const chips = await page.$$eval(`${GAMES.shell} .page-hero__chip`, (nodes) =>
            nodes.map((node) => (node.textContent ?? "").trim()),
        );
        expect(chips.length, `${url}: page header must have total chip`).toBeGreaterThanOrEqual(1);
        expect(chips[0], `${url}: first chip is total`).toContain(String(total));
        const joined = chips.join(" | ");
        if (total === 0) {
            expect(joined, `${url}: must not show "0 titles cleared" when 0 titles`).not.toMatch(
                /0\s*(款通关|finished)/,
            );
            expect(joined, `${url}: must not show "0 hours recorded" when 0 hours`).not.toMatch(
                /0\s*(小时记录|hours logged)/,
            );
        }
    }

    // P1-07: Topology present on desktop, absent ≤767 (it's not content, it's a flex spot)
    for (const [width, visible] of [
        [1440, true],
        [390, false],
        [375, false],
    ] as const) {
        for (const theme of THEMES) {
            await page.setViewportSize({ width, height: 900 });
            await openPage(page, GAMES.url, theme);
            const shown = await page.locator(".game-topology").isVisible();
            expect(shown, `${width}px ${theme}: topological visibility`).toBe(visible);
        }
    }
    console.log(
        "[devices-games] Hero chips render conditionally OK · topology visible at 1440 / hidden at 375·390",
    );
});

/* ───────────────────────── 9. Empty data (real build) ───────────────────────── */

test("Empty data buildable: real build two pages as empty state, routes still 200", async ({
    page,
}) => {
    test.setTimeout(900_000);
    const astroBin = path.join(ROOT, "node_modules/.bin/astro");

    rmSync(EMPTY_OUT_DIR, { recursive: true, force: true });
    execFileSync(astroBin, ["build", "--outDir", EMPTY_OUT_DIR], {
        cwd: ROOT,
        env: { ...process.env, PUBLIC_DEVICES_STATE: "empty", PUBLIC_GAMES_STATE: "empty" },
        stdio: "pipe",
    });

    const server = await startStaticServer(EMPTY_OUT_DIR, EMPTY_PORT);
    try {
        for (const [url, shell, statusAttr, emptyAttr, card] of [
            [DEVICES.url, DEVICES.shell, "data-devices-status", "data-devices-empty", DEVICES.card],
            [GAMES.url, GAMES.shell, "data-games-status", "data-games-empty", GAMES.card],
        ] as const) {
            const response = await page.goto(`${server.origin}${url}`, { waitUntil: "load" });
            expect(response?.status(), `${url}: empty state must also return 200`).toBe(200);
            await expect(page.locator(shell)).toHaveAttribute(statusAttr, "empty");
            await expect(page.locator(shell)).toHaveCount(1);
            await expect(page.locator(`[${emptyAttr}]`)).toBeVisible();
            await expect(page.locator(`${shell} ${card}`)).toHaveCount(0);
        }
        console.log("[empty] real build: both pages in the empty state, 0 cards, routes 200");
    } finally {
        await server.close();
    }
});

/* ───────────────────────── 10. Evidence Screenshots ───────────────────────── */

test("Evidence screenshots: games 1440 light/dark + 390 light + 375 light", async ({ page }) => {
    if (!existsSync(EVIDENCE_DIR)) mkdirSync(EVIDENCE_DIR, { recursive: true });
    // M8-6-1: This page ∉ PAGES → V-06 uses evidence instead of gated baseline (acceptance criteria §4.2 / §2.1).
    const shots = [
        { url: GAMES.url, theme: "light" as Theme, width: 1440, name: "games-light-1440.png" },
        { url: GAMES.url, theme: "dark" as Theme, width: 1440, name: "games-dark-1440.png" },
        { url: GAMES.url, theme: "light" as Theme, width: 390, name: "games-light-390.png" },
        { url: GAMES.url, theme: "light" as Theme, width: 375, name: "games-light-375.png" },
    ];
    for (const shot of shots) {
        await page.setViewportSize({ width: shot.width, height: 900 });
        await openPage(page, shot.url, shot.theme);
        await page.screenshot({ path: path.join(EVIDENCE_DIR, shot.name), fullPage: true });
    }
    console.log(`[evidence] ${shots.length} screenshots → ${EVIDENCE_DIR}`);
});
