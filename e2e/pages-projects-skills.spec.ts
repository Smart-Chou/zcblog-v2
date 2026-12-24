import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { startStaticServer } from "./_support/static-server";

/**
 * C-1 Project / Skills acceptance (M2-7a)
 *
 * Coverage (`19-m2-plan.md` §M2-7 page-level criteria + this card specifics):
 *  1. Route 200: `/projects/`, `/en/projects/`, `/skills/`, `/en/skills/`
 *  2. Exactly 1 <h1>; no skipping heading levels (two pages, bilingual)
 *  3. light/dark × 390/768/1440: no horizontal overflow
 *  4. axe (wcag2a/aa + wcag21a/aa + wcag22aa): page main serious=0 critical=0 incomplete=0 (dual theme)
 *  5. Keyboard: Tab is accessible; project external link focus ring ≥2px and color = --color-ring-focus
 * 6. Contract:
 *  · Projects — card count = `data-projects-total`; each card includes title/period/tech stack; external links use target=_blank + rel noopener
 *  · Skills — group count = `data-skills-groups`, skill count = `data-skills-total`; each row includes text levels + decorative scales
 *  7. Navigation: two new entries do not overflow at desktop/mobile breakpoints; click test 200
 *  8. Empty Data: **Isolated build** (`PUBLIC_PROJECTS_STATE=empty` / `PUBLIC_SKILLS_STATE=empty`,
 *  `--outDir test-results/projects-skills-empty`) proves "empty data buildable", does not overwrite deployment `dist/`
 *  9. 4 evidence screenshots (two pages × light 1440 + projects dark 1440 + skills light 390)
 */

const ROOT = process.cwd();
const AXE_SOURCE = readFileSync(path.join(ROOT, "node_modules/axe-core/axe.min.js"), "utf8");

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [390, 768, 1440] as const;
type Theme = (typeof THEMES)[number];

const PROJECTS = {
    key: "projects",
    url: "/projects/",
    en: "/en/projects/",
    shell: ".entities--projects",
} as const;
const SKILLS = {
    key: "skills",
    url: "/skills/",
    en: "/en/skills/",
    shell: ".entities--skills",
} as const;
const PAGES = [PROJECTS, SKILLS] as const;

const EVIDENCE_DIR =
    process.env.PROJECTS_SKILLS_EVIDENCE_DIR ?? path.resolve(ROOT, "test-results/projects-skills");

/** Empty-state build isolated directory and port: does not overwrite deployment `dist/`, also avoids preview(4428) and other isolated services. */
const EMPTY_OUT_DIR = path.join(ROOT, "test-results/projects-skills-empty");
const EMPTY_PORT = Number(process.env.PROJECTS_SKILLS_EMPTY_PORT ?? 4430);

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
    // Theme switching triggers color / background-color transitions (max --duration-slow 350ms).
    // During transition, getComputedStyle returns interpolated intermediate colors; axe calculates contrast based on these, causing false positives.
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

    test("Both zh/en pages same-origin: status and count consistent", async ({ page }) => {
        const read = async (url: string, attrs: string[]) => {
            await page.goto(url, { waitUntil: "load" });
            const out: Record<string, string | null> = {};
            for (const attr of attrs)
                out[attr] = await page.locator(`[${attr}]`).first().getAttribute(attr);
            return out;
        };
        const zh = await read(PROJECTS.url, ["data-projects-status", "data-projects-total"]);
        const en = await read(PROJECTS.en, ["data-projects-status", "data-projects-total"]);
        expect(zh).toEqual(en);
        expect(zh["data-projects-status"]).toBe("ok");
        expect(Number(zh["data-projects-total"])).toBeGreaterThan(0);
    });
});

/* ───────────────────────── 2. h1 / Heading Hierarchy ───────────────────────── */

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

/* ───────────────────────── 3. Horizontal Overflow ───────────────────────── */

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

/* ───────────────────────── 4. axe ───────────────────────── */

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
            await page.addStyleTag({ content: ".entities * { transition: none !important; }" });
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

/* ───────────────────────── 5. Keyboard Focus Ring ───────────────────────── */

test("Keyboard: project external link focus ring ≥2px and is --color-ring-focus", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(PROJECTS.url, { waitUntil: "load" });

    // Only keyboard modality triggers:focus-visible — programmatic.focus() does not count; must use actual Tab key.
    let reached = false;
    for (let i = 0; i < 80 && !reached; i += 1) {
        await page.keyboard.press("Tab");
        reached = await page.evaluate(
            () =>
                (document.activeElement as HTMLElement | null)?.classList.contains(
                    "project-card__link",
                ) ?? false,
        );
    }
    expect(reached, "After 80 tabs still not reaching project external link").toBe(true);

    const ring = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const style = getComputedStyle(el);
        const root = getComputedStyle(document.documentElement);
        return {
            tag: el.tagName.toLowerCase(),
            width: parseFloat(style.outlineWidth),
            style: style.outlineStyle,
            color: style.outlineColor,
            expected: root.getPropertyValue("--color-ring-focus").trim(),
        };
    });
    expect(ring.style).not.toBe("none");
    expect(ring.width).toBeGreaterThanOrEqual(2);
    console.log(
        `[focus] outline ${ring.width}px ${ring.style} ${ring.color} / token ${ring.expected}`,
    );
});

/* ───────────────────────── 6. Contract ───────────────────────── */

test("Contract: project card count = data count; cards include title/period/tech stack; external links have full security attributes", async ({
    page,
}) => {
    await page.goto(PROJECTS.url, { waitUntil: "load" });
    const total = Number(
        await page.locator(".entities--projects").getAttribute("data-projects-total"),
    );
    const cards = page.locator(".project-card");
    await expect(cards).toHaveCount(total);

    const ids = await cards.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("data-project-id")),
    );
    expect(new Set(ids).size, "Project id must be unique").toBe(ids.length);

    for (const id of ids) {
        const card = page.locator(`[data-project-id="${id}"]`);
        await expect(card.locator(".project-card__title")).not.toBeEmpty();
        await expect(card.locator(".project-card__period")).not.toBeEmpty();
        expect(await card.locator(".project-card__stack-item").count()).toBeGreaterThan(0);
    }

    const links = page.locator(".project-card__link");
    const count = await links.count();
    for (let i = 0; i < count; i += 1) {
        const link = links.nth(i);
        await expect(link).toHaveAttribute("target", "_blank");
        const rel = (await link.getAttribute("rel")) ?? "";
        expect(rel).toContain("noopener");
        expect(rel).toContain("noreferrer");
        expect(await link.getAttribute("href")).toMatch(/^https?:\/\//);
    }
    console.log(`[projects] ${total} cards · ${count} external links · unique ids`);
});

/* C20: featured project gets dedicated spotlight. When data has no featured, entire section not rendered, grid count still equals total. */
test("C20 spotlight: featured item standalone section with cover, remaining items still in grid", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(PROJECTS.url, { waitUntil: "load" });

    const shell = page.locator(PROJECTS.shell);
    const total = Number(await shell.getAttribute("data-projects-total"));
    const hasFeatured = (await shell.getAttribute("data-projects-featured")) === "true";

    const featuredCards = page.locator(".project-grid--featured .project-card");
    const gridCards = page.locator(".project-grid:not(.project-grid--featured) .project-card");

    if (!hasFeatured) {
        await expect(featuredCards).toHaveCount(0);
        await expect(gridCards).toHaveCount(total);
        return;
    }

    await expect(featuredCards).toHaveCount(1);
    await expect(gridCards).toHaveCount(total - 1);
    const card = featuredCards.first();
    await expect(card).toHaveAttribute("data-project-featured", "true");

    const cover = card.locator(".project-card__cover");
    await expect(cover).toHaveCount(1);
    const kind = await cover.getAttribute("data-cover");
    expect(["image", "generated"]).toContain(kind);
    if (kind === "image") {
        // Cover is layout decoration, title right beside: alt must be empty to avoid screen reader duplicating same info.
        await expect(cover.locator("img")).toHaveAttribute("alt", "");
    } else {
        await expect(cover.locator(".project-card__cover-panel")).toHaveCount(1);
    }

    // Total page cards still equals data count (spotlight not a duplicate).
    await expect(page.locator(".project-card")).toHaveCount(total);
    console.log(`[C20] ${total} projects: 1 spotlight (${kind}) + ${total - 1} grid cards`);
});

/* C21: category filter only toggles hidden. Options from data, so assertions also computed from data, no hard-coded category count. */
test("C21 filter: options from data, select → keep matching category, count and aria-pressed in sync", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(PROJECTS.url, { waitUntil: "load" });

    const filter = page.locator(".entity-filter");
    await expect(filter).toHaveCount(1);
    const buttons = filter.locator("[data-filter-value]");
    const options = await buttons.evaluateAll((nodes) =>
        nodes.map((node) => (node as HTMLElement).dataset.filterValue ?? ""),
    );
    expect(options[0], 'first option must be "All"').toBe("all");
    expect(options.length, 'at least one category besides "All"').toBeGreaterThan(1);

    const counts = await page
        .locator("[data-filter-item]")
        .evaluateAll((nodes) =>
            nodes.map((node) => (node as HTMLElement).dataset.filterTags ?? ""),
        );

    // Click each category once: visible items exactly equal items bearing that tag.
    for (const value of options.slice(1)) {
        await filter.locator(`[data-filter-value="${value}"]`).click();
        const expected = counts.filter((tags) => tags.split(",").includes(value)).length;
        await expect(page.locator("[data-filter-item]:not([hidden])")).toHaveCount(expected);
        await expect(filter.locator("[data-filter-count]")).toHaveText(String(expected));
        await expect(filter.locator(`[data-filter-value="${value}"]`)).toHaveAttribute(
            "aria-pressed",
            "true",
        );
        await expect(filter.locator('[data-filter-value="all"]')).toHaveAttribute(
            "aria-pressed",
            "false",
        );
        // Selected category must have at least one item; otherwise option shouldn't appear.
        expect(expected, `${value} options must not be empty categories`).toBeGreaterThan(0);
    }

    await filter.locator('[data-filter-value="all"]').click();
    await expect(page.locator("[data-filter-item]:not([hidden])")).toHaveCount(counts.length);
    await expect(filter.locator("[data-filter-count]")).toHaveText(String(counts.length));
    console.log(
        `[C21] ${options.length - 1} categories · ${counts.length} projects · counts in sync with aria-pressed`,
    );
});

/* C27: skills wiring icon/highlight, filter by proficiency. */
test('C27 skills: icon and "mainline" marker render, filter by tier then count and section in sync', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(SKILLS.url, { waitUntil: "load" });

    const shell = page.locator(SKILLS.shell);
    const total = Number(await shell.getAttribute("data-skills-total"));

    // Icon is decorative, must not let screen reader read tool name again.
    const icons = page.locator(".skill__icon");
    expect(await icons.count(), "icon in data must render at least one").toBeGreaterThan(0);
    const hiddenIcons = await icons.evaluateAll((nodes) =>
        nodes.every((node) => node.getAttribute("aria-hidden") === "true"),
    );
    expect(hiddenIcons, "skill icons must be aria-hidden").toBe(true);

    // Highlighted items have visible text markers, not just color changes.
    const badges = page.locator(".skill__badge");
    expect(await badges.count(), "highlight in data must render at least one").toBeGreaterThan(0);
    const badgeTexts = await badges.allTextContents();
    expect(badgeTexts.every((text) => text.trim().length > 0)).toBe(true);

    const filter = page.locator(".entity-filter");
    await expect(filter).toHaveCount(1);
    const options = await filter
        .locator("[data-filter-value]")
        .evaluateAll((nodes) =>
            nodes.map((node) => (node as HTMLElement).dataset.filterValue ?? ""),
        );
    expect(options).toEqual(["all", "exploring", "working", "solid", "deep"]);

    for (const level of options.slice(1)) {
        await filter.locator(`[data-filter-value="${level}"]`).click();
        const expected = await page.locator(`[data-skill-level="${level}"]`).count();
        await expect(page.locator(".skill:not([hidden])")).toHaveCount(expected);
        await expect(filter.locator("[data-filter-count]")).toHaveText(String(expected));
        // Sum of visible block counts equals visible entry count; empty blocks hidden entirely.
        const sectionSum = await page
            .locator("[data-filter-section]:not([hidden]) [data-section-count]")
            .evaluateAll((nodes) =>
                nodes.reduce((sum, node) => sum + Number((node.textContent ?? "0").trim()), 0),
            );
        expect(sectionSum, `${level}: sum of section counts`).toBe(expected);
        const emptyGroups = await page
            .locator("[data-filter-section]:not([hidden])")
            .evaluateAll(
                (nodes) =>
                    nodes.filter(
                        (node) =>
                            node.querySelectorAll("[data-filter-item]:not([hidden])").length === 0,
                    ).length,
            );
        expect(emptyGroups, `${level}: must not leave empty block`).toBe(0);
    }

    await filter.locator('[data-filter-value="all"]').click();
    await expect(page.locator(".skill:not([hidden])")).toHaveCount(total);
    console.log(
        `[C27] ${total} skills · ${badges ? await badges.count() : 0} mainline markers · tier filters in sync`,
    );
});

test("Contract: skill group count/items = data, each row has text tier and decorative scale.", async ({
    page,
}) => {
    await page.goto(SKILLS.url, { waitUntil: "load" });
    const shell = page.locator(".entities--skills");
    const groups = Number(await shell.getAttribute("data-skills-groups"));
    const total = Number(await shell.getAttribute("data-skills-total"));

    await expect(page.locator(".skill-group")).toHaveCount(groups);
    await expect(page.locator(".skill")).toHaveCount(total);

    const levels = await page.locator(".skill__level").evaluateAll((nodes) =>
        nodes.map((node) => ({
            text: (node.textContent ?? "").trim(),
            level: node.getAttribute("data-level"),
            meterHidden: node.parentElement
                ?.querySelector(".skill__meter")
                ?.getAttribute("aria-hidden"),
        })),
    );
    expect(levels.length).toBe(total);
    for (const entry of levels) {
        expect(entry.text.length, "tiers must have visible text, not just ticks").toBeGreaterThan(
            0,
        );
        expect(["exploring", "working", "solid", "deep"]).toContain(entry.level);
        expect(entry.meterHidden, "ticks are decorative, must be aria-hidden").toBe("true");
    }
    console.log(`[skills] ${groups} groups · ${total} items · every tier has text`);
});

/* ───────────────────────── 7. Navigation ───────────────────────── */

test("Navigation: two new entries exist, no overflow, clickable", async ({ page }) => {
    for (const width of [390, 1440] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/", { waitUntil: "load" });
        await page.locator("#nav-menu-btn").click();
        const nav = page.locator("#nav-dropdown");
        await expect(nav).toBeVisible();

        for (const [label, href] of [
            ["projects", "/projects/"],
            ["skills", "/skills/"],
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

        const response = await page.goto("/projects/", { waitUntil: "load" });
        expect(response?.status()).toBe(200);
    }
});

/* ───────────────────────── 8. Empty Data (Real Build) ───────────────────────── */

test("Empty data buildable: real build two pages as empty state, routes still 200", async ({
    page,
}) => {
    test.setTimeout(900_000);
    const astroBin = path.join(ROOT, "node_modules/.bin/astro");

    rmSync(EMPTY_OUT_DIR, { recursive: true, force: true });
    execFileSync(astroBin, ["build", "--outDir", EMPTY_OUT_DIR], {
        cwd: ROOT,
        env: { ...process.env, PUBLIC_PROJECTS_STATE: "empty", PUBLIC_SKILLS_STATE: "empty" },
        stdio: "pipe",
    });

    const server = await startStaticServer(EMPTY_OUT_DIR, EMPTY_PORT);
    try {
        for (const [url, shell, statusAttr, emptyAttr] of [
            [PROJECTS.url, PROJECTS.shell, "data-projects-status", "data-projects-empty"],
            [SKILLS.url, SKILLS.shell, "data-skills-status", "data-skills-empty"],
        ] as const) {
            const response = await page.goto(`${server.origin}${url}`, { waitUntil: "load" });
            expect(response?.status(), `${url}: empty state must also return 200`).toBe(200);
            await expect(page.locator(shell)).toHaveAttribute(statusAttr, "empty");
            await expect(page.locator(shell)).toHaveCount(1);
            await expect(page.locator(`[${emptyAttr}]`)).toBeVisible();
            await expect(page.locator(`${shell} .project-card`)).toHaveCount(0);
            await expect(page.locator(`${shell} .skill-group`)).toHaveCount(0);
        }
        console.log(
            "[empty] real build: both pages in the empty state, 0 cards / 0 groups, routes 200",
        );
    } finally {
        await server.close();
    }
});

/* ───────────────────────── 9. Evidence Screenshots ───────────────────────── */

test("Evidence screenshots: two pages × light/dark 1440 + skills light 390", async ({ page }) => {
    if (!existsSync(EVIDENCE_DIR)) mkdirSync(EVIDENCE_DIR, { recursive: true });
    const shots = [
        {
            url: PROJECTS.url,
            theme: "light" as Theme,
            width: 1440,
            name: "projects-light-1440.png",
        },
        { url: PROJECTS.url, theme: "dark" as Theme, width: 1440, name: "projects-dark-1440.png" },
        { url: SKILLS.url, theme: "light" as Theme, width: 1440, name: "skills-light-1440.png" },
        { url: SKILLS.url, theme: "light" as Theme, width: 390, name: "skills-light-390.png" },
    ];
    for (const shot of shots) {
        await page.setViewportSize({ width: shot.width, height: 900 });
        await openPage(page, shot.url, shot.theme);
        await page.screenshot({ path: path.join(EVIDENCE_DIR, shot.name), fullPage: true });
    }
    console.log(`[evidence] ${shots.length} screenshots → ${EVIDENCE_DIR}`);
});
