import { test, expect, type Page } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * a11y + structure gate for the 22 legacy UI docs pages — M2-10a (11 pages) + M2-10b (11 pages).
 *
 * Same criteria as `design-atom-docs.a11y.spec.ts`, but **example area exception**:
 *
 *  1. All 7 required sections are present (purpose/props/slots/states/a11y/tokens/example)
 *  2. No empty tables (`<tr>` < 2 treated as empty), and 5 tables per page (props/slots/states/contrast/size)
 *  3. The example area has at least one bounding box (real component instance)
 *  4. Docs layout 0 runtime JS: no hydration island; inline `<script>` allowed only from displayed components
 *  (7 out of 22 have built-in scripts: TypewriterText / Notice / Watermark / WalineComment /
 *  Search / Hitokoto / Donate that actually produce scripts, see COMPONENTS_WITH_SCRIPT)
 *  5. Run axe once for each of the light and dark themes:
 *  · **Outside `#example`** (document layout itself) = 0 serious/critical, and 0 color-contrast incomplete
 *  · **Inside `#example`** (legacy component artifacts) = allow color-contrast violations (this group's contrast debt is recorded here,
 *  contrast table in doc body already itemized), but structural/tag/ARIA violations still not allowed
 *  6. No horizontal overflow at 390px width (wide tables scroll themselves)
 *
 * Also `/design/` home page and 3 tutorials have structural + axe assertions (same spec, avoids another test file).
 *
 * Each page's axe report goes to `test-results/axe-component-docs/<slug>-<theme>.json`, example zone debt also inside.
 */

const DOCS = [
    "badge",
    "ui-button",
    "ui-card",
    "archive",
    "pageheader",
    "typewritertext",
    "cardgrid",
    "qrcard",
    "friendpill",
    "donatorslist",
    "author",
    "notice",
    "watermark",
    "walinecomment",
    "search",
    "heatmap",
    "donate",
    "essayitem",
    "friendcard",
    "hitokoto",
    "servicecard",
    "emptystate",
] as const;

/**
 * Components with built-in `<script>` (other pages must have 0 inline scripts).
 *
 * Value is "max allowed inline script blocks per page": Astro inlines component scripts into one module,
 * Search has an additional `is:inline` segmentation patch, so it gets 2 separately.
 * Watermark at `enable: false` frontmatter returns directly, script may not emit — allow 0–1.
 */
const COMPONENTS_WITH_SCRIPT = new Map<string, number>([
    ["typewritertext", 1],
    ["notice", 1],
    ["watermark", 1],
    ["walinecomment", 1],
    ["search", 2],
    ["hitokoto", 1],
    ["donate", 1],
]);

/**
 * Example zone exception registry (corresponds to DESIGN.md §6.2 "only allow violations after registration, no silent violations").
 *
 * Only register violations **unfixable in this doc page environment**, with reason and fix; count is exact—
 * After component fixed, must tighten here (extra = red, fewer = red). Contrast debt not listed here: that's this group's components'
 * real debt, itemized in doc body contrast table, `#example` inside all allowed.
 */
const DEMO_EXCEPTIONS: Record<string, Record<string, { count: number; why: string }>> = {};

const SECTIONS = ["purpose", "props", "slots", "states", "a11y", "tokens", "example"] as const;
const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);
const AXE_DIR = path.join(process.cwd(), "test-results", "axe-component-docs");

async function openDoc(page: Page, slug: string, theme: Theme): Promise<void> {
    const response = await page.goto(`/design/components/${slug}/`, { waitUntil: "load" });
    expect(response?.status(), `GET /design/components/${slug}/`).toBe(200);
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

type AxeNode = { target: unknown[]; html: string; failureSummary?: string; summary?: string };
type AxeViolation = {
    id: string;
    impact: string | null;
    help: string;
    helpUrl: string;
    nodes: AxeNode[];
};

/**
 * `context` uses axe's include / exclude syntax:
 *  Strict side = `{ exclude: [["#example"]] }`; Example side = `["#example"]`.
 */
async function runAxe(
    page: Page,
    context: { exclude: string[][] } | string[],
): Promise<{ violations: AxeViolation[]; incomplete: AxeViolation[] }> {
    await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(async (target) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const axe = (window as any).axe;
        const map = (list: AxeViolation[]) =>
            list.map((v) => ({
                id: v.id,
                impact: v.impact,
                help: v.help,
                helpUrl: v.helpUrl,
                nodes: v.nodes.map((n) => ({
                    target: n.target,
                    html: n.html.slice(0, 220),
                    summary: n.failureSummary,
                })),
            }));
        const result = (await axe.run(target, {
            runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
            resultTypes: ["violations", "incomplete"],
        })) as { violations: AxeViolation[]; incomplete: AxeViolation[] };
        return { violations: map(result.violations), incomplete: map(result.incomplete) };
    }, context);
}

test.describe("legacy UI docs · structure", () => {
    test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

    for (const slug of DOCS) {
        test(`${slug} · 7 sections / no empty table / 0 doc-authored JS`, async ({ page }) => {
            await openDoc(page, slug, "light");

            for (const id of SECTIONS) {
                await expect(page.locator(`#${id}`), `section #${id}`).toHaveCount(1);
            }

            const structure = await page.evaluate(
                (sectionIds) => {
                    const tables = [...document.querySelectorAll("table")];
                    const example = document.querySelector("#example");
                    return {
                        emptyTables: tables.filter((table) => table.rows.length < 2).length,
                        tableCount: tables.length,
                        exampleFrames: example
                            ? example.querySelectorAll("figure.frame, .frame").length
                            : 0,
                        inlineScripts: [...document.querySelectorAll("script:not([src])")].map(
                            (script) => script.textContent ?? "",
                        ),
                        islands: document.querySelectorAll("astro-island").length,
                        headings: sectionIds.map(
                            (id) => document.querySelector(`#${id} h2`)?.textContent?.trim() ?? "",
                        ),
                        indexLinks: document.querySelectorAll(".doc-index__link").length,
                    };
                },
                SECTIONS as unknown as string[],
            );

            expect(
                structure.tableCount,
                "At least 4 tables (props/slots/states/contrast)",
            ).toBeGreaterThanOrEqual(4);
            expect(structure.emptyTables, "Empty table count").toBe(0);
            expect(
                structure.tableCount,
                "5 tables per page (props/slots/states/contrast/size)",
            ).toBeGreaterThanOrEqual(5);
            expect(structure.exampleFrames, "Example frame count").toBeGreaterThan(0);
            expect(structure.islands, "Doc page has no hydration islands").toBe(0);
            expect(structure.indexLinks, "Footer index lists all 22 docs").toBe(DOCS.length);
            for (const heading of structure.headings) {
                expect(heading, "Every section has an h2").not.toBe("");
            }

            const allowedScripts = COMPONENTS_WITH_SCRIPT.get(slug) ?? 0;
            expect(
                structure.inlineScripts.length,
                allowedScripts > 0
                    ? `${slug} inline scripts must not exceed the ${allowedScripts} the component ships`
                    : `${slug} docs page has no inline script`,
            ).toBeLessThanOrEqual(allowedScripts);
            if (slug === "typewritertext") {
                for (const script of structure.inlineScripts) {
                    // Astro minifies inline scripts (class names renamed to single letters), so assert markers not class names:
                    // `__typewriterInstance` is the component script's unique takeover marker.
                    expect(script, "Inline scripts must belong to TypewriterText").toContain(
                        "__typewriterInstance",
                    );
                }
            }
            if (slug === "search") {
                // is:inline's segmentation patch is unique to this block: overrides Intl.Segmenter
                expect(
                    structure.inlineScripts.some((script) => script.includes("Intl.Segmenter")),
                    "Search must include CJK tokenization patch",
                ).toBe(true);
            }
        });
    }
});

test.describe("legacy UI docs · axe (WCAG 2.x A/AA)", () => {
    test.use({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
        reducedMotion: "reduce",
    });

    for (const slug of DOCS) {
        test(`${slug} · axe light + dark`, async ({ page }) => {
            mkdirSync(AXE_DIR, { recursive: true });
            for (const theme of THEMES) {
                await openDoc(page, slug, theme);

                // ① Document layout (outside #example): strict.
                const shell = await runAxe(page, { exclude: [["#example"]] });
                // ② Example zone: structural violations still not allowed, contrast debt allowed (body already itemized).
                const demo = await runAxe(page, ["#example"]);

                writeFileSync(
                    path.join(AXE_DIR, `${slug}-${theme}.json`),
                    JSON.stringify({ shell, demo }, null, 2),
                );

                const seriousShell = shell.violations.filter(
                    (v) => v.impact === "serious" || v.impact === "critical",
                );
                const contrastShell = shell.incomplete.filter((v) => v.id === "color-contrast");
                const demoContrast = demo.violations.filter((v) => v.id === "color-contrast");
                const allowed = DEMO_EXCEPTIONS[slug] ?? {};
                const demoProblems: string[] = [];
                for (const violation of demo.violations) {
                    if (violation.id === "color-contrast") continue;
                    const registered = allowed[violation.id];
                    if (!registered) {
                        demoProblems.push(
                            `${violation.id} (${violation.nodes.length} node(s)) — unregistered violation in the example zone`,
                        );
                        continue;
                    }
                    if (registered.count !== violation.nodes.length) {
                        demoProblems.push(
                            `${violation.id} count changed: registered ${registered.count}, measured ${violation.nodes.length} — update the registry when you tighten it`,
                        );
                    }
                }
                for (const rule of Object.keys(allowed)) {
                    if (!demo.violations.some((violation) => violation.id === rule)) {
                        demoProblems.push(
                            `${rule} in the registry no longer violates — remove it from DEMO_EXCEPTIONS`,
                        );
                    }
                }

                console.log(
                    `[axe] ${slug} ${theme}: shell violations=${shell.violations.length} serious=${seriousShell.length} contrast-incomplete=${contrastShell.length} · demo contrast=${demoContrast.length} registered=${Object.keys(allowed).length} other=${demoProblems.length}`,
                );
                for (const v of [...shell.violations, ...shell.incomplete, ...demo.violations]) {
                    console.log(`[axe]   ${v.impact} ${v.id} × ${v.nodes.length} — ${v.help}`);
                }

                expect(
                    seriousShell.map((v) => `${v.id} (${v.nodes.length} node(s))`),
                    `serious/critical axe violations in doc shell at ${slug} ${theme}`,
                ).toEqual([]);
                expect(
                    contrastShell.map((v) => `contrast incomplete × ${v.nodes.length}`),
                    `axe could not determine contrast in doc shell at ${slug} ${theme}`,
                ).toEqual([]);
                expect(
                    demoProblems,
                    `Example zone only has contrast debt and registered exceptions (${slug} ${theme})`,
                ).toEqual([]);
            }
        });
    }
});

test.describe("legacy UI docs · 390px", () => {
    test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });

    for (const slug of DOCS) {
        test(`${slug} · No horizontal overflow`, async ({ page }) => {
            await openDoc(page, slug, "light");
            const overflow = await page.evaluate(() => ({
                scrollWidth: document.documentElement.scrollWidth,
                innerWidth: window.innerWidth,
            }));
            expect(
                overflow.scrollWidth,
                `documentElement.scrollWidth=${overflow.scrollWidth} innerWidth=${overflow.innerWidth}`,
            ).toBeLessThanOrEqual(overflow.innerWidth + 1);
        });
    }
});

test.describe("legacy UI docs · cross-links", () => {
    test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

    test("Footer index of 22 pages + prev/next + back links all point to existing pages", async ({
        page,
        request,
    }) => {
        const seen = new Set<string>();
        for (const slug of DOCS) {
            await page.goto(`/design/components/${slug}/`, { waitUntil: "load" });
            const hrefs = await page.evaluate(() => [
                ...[...document.querySelectorAll(".doc-nav__link, .doc-index__link")].map(
                    (anchor) => anchor.getAttribute("href") ?? "",
                ),
            ]);
            for (const href of hrefs) {
                expect(href, `${slug} nav links must not be empty`).not.toBe("");
                if (seen.has(href)) continue;
                seen.add(href);
                const response = await request.get(href, { maxRedirects: 0 });
                expect(response.status(), `GET ${href}(from ${slug})`).toBe(200);
            }
        }
        // 22 sibling docs + 1 '← atom doc' return link.
        expect(seen.size, "deduped nav target count").toBe(DOCS.length + 1);
    });
});

/* ───────────────────── /design/ home page and 3 tutorials (M2-10b) ───────────────────── */

const DOC_ENTRIES = [
    { path: "/design/", name: "docs home" },
    { path: "/design/guides/getting-started/", name: "tutorial · getting started" },
    { path: "/design/guides/writing-content/", name: "tutorial · writing content" },
    { path: "/design/guides/deploy/", name: "tutorial · deploy" },
] as const;

test.describe("design docs · home page and tutorial structure", () => {
    test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

    for (const entry of DOC_ENTRIES) {
        test(`${entry.name} · Structure + no hydration islands`, async ({ page }) => {
            const response = await page.goto(entry.path, { waitUntil: "load" });
            expect(response?.status(), `GET ${entry.path}`).toBe(200);

            const structure = await page.evaluate(() => ({
                h1: document.querySelectorAll("h1").length,
                islands: document.querySelectorAll("astro-island").length,
                tables: document.querySelectorAll("table").length,
                emptyTables: [...document.querySelectorAll("table")].filter(
                    (table) => table.rows.length < 2,
                ).length,
                links: document.querySelectorAll("a[href]").length,
                broken: [...document.querySelectorAll("a[href]")]
                    .map((anchor) => anchor.getAttribute("href") ?? "")
                    .filter((href) => href === "" || href === "#").length,
            }));

            expect(structure.h1, "One h1 per page").toBe(1);
            expect(structure.islands, "Doc page has no hydration islands").toBe(0);
            expect(structure.emptyTables, "Empty table count").toBe(0);
            expect(structure.links, "Page has internal links").toBeGreaterThan(0);
            expect(structure.broken, "No empty href.").toBe(0);
        });
    }

    test("Homepage index covers 37 component docs + 3 tutorials, and every internal link returns 200", async ({
        page,
        request,
    }) => {
        await page.goto("/design/", { waitUntil: "load" });
        const counts = await page.evaluate(() => ({
            rows: document.querySelectorAll("tbody tr[data-kind]").length,
            cards: document.querySelectorAll('li[data-kind="guide"]').length,
            hrefs: [...document.querySelectorAll('a[href^="/design/"]')].map(
                (anchor) => anchor.getAttribute("href") ?? "",
            ),
        }));
        // 15 atom/molecule + 22 legacy UI = 37 rows; 3 tutorial cards
        expect(counts.rows, "Index row count (37 component documents).").toBe(37);
        expect(counts.cards, "Tutorial card count.").toBe(3);

        const unique = [...new Set(counts.hrefs)].filter((href) => href !== "/design/");
        for (const href of unique) {
            const response = await request.get(href, { maxRedirects: 0 });
            expect(response.status(), `GET ${href}From /design/homepage.`).toBe(200);
        }
    });

    test("22 legacy UI entries (table rows) visible, atom rows and tutorial cards hidden", async ({
        page,
    }) => {
        await page.goto("/design/", { waitUntil: "load" });
        const buttons = page.locator(".filter__btn");
        expect(await buttons.count()).toBe(4);

        await page.locator('.filter__btn[data-filter="ui"]').click();
        await expect(page.locator('.filter__btn[data-filter="ui"]')).toHaveAttribute(
            "aria-pressed",
            "true",
        );
        const visible = await page.evaluate(
            () =>
                [...document.querySelectorAll("[data-kind]")].filter(
                    (row) => !(row as HTMLElement).hidden,
                ).length,
        );
        // When filter hides cards, computed style is display:none (no!important)
        expect(visible).toBe(22);
        await expect(page.locator("#filter-status")).toContainText("22");
    });

    test("When filtering hides cards, their computed style is display:none (does not rely on!important)", async ({
        page,
    }) => {
        await page.goto("/design/", { waitUntil: "load" });
        const guide = page.locator('.card[data-kind="guide"]').first();
        await expect(guide).toBeVisible();
        await page.locator('[data-filter="ui"]').click();
        await expect(guide).toBeHidden();
        expect(await guide.evaluate((el) => getComputedStyle(el).display)).toBe("none");
        const hasExplicitCardHiddenRule = await page.evaluate(() => {
            const hasRule = (rules: CSSRuleList): boolean =>
                [...rules].some((rule) => {
                    if (rule instanceof CSSStyleRule) {
                        return (
                            rule.style.display === "none" &&
                            rule.selectorText.includes(".card") &&
                            rule.selectorText.includes("[hidden]")
                        );
                    }
                    const nested = (rule as unknown as { cssRules?: CSSRuleList }).cssRules;
                    return nested ? hasRule(nested) : false;
                });
            return [...document.styleSheets].some((sheet) => {
                try {
                    return hasRule(sheet.cssRules);
                } catch {
                    return false;
                }
            });
        });
        expect(hasExplicitCardHiddenRule, ".card[hidden] has an explicit hidden rule.").toBe(true);
        await page.locator('[data-filter="all"]').click();
        await expect(guide).toBeVisible();
    });
});

test.describe("design docs · home and tutorial axe (WCAG 2.x A/AA)", () => {
    test.use({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
        reducedMotion: "reduce",
    });

    for (const entry of DOC_ENTRIES) {
        test(`${entry.name} · axe light + dark`, async ({ page }) => {
            mkdirSync(AXE_DIR, { recursive: true });
            for (const theme of THEMES) {
                const response = await page.goto(entry.path, { waitUntil: "load" });
                expect(response?.status(), `GET ${entry.path}`).toBe(200);
                await page.evaluate((value) => {
                    document.documentElement.setAttribute("data-theme", value);
                }, theme);
                await page.evaluate(async () => {
                    await document.fonts.ready;
                });

                const result = await runAxe(page, { exclude: [] });
                writeFileSync(
                    path.join(AXE_DIR, `page-${entry.path.replace(/\//g, "_")}-${theme}.json`),
                    JSON.stringify(result, null, 2),
                );
                const serious = result.violations.filter(
                    (violation) =>
                        violation.impact === "serious" || violation.impact === "critical",
                );
                const contrast = result.incomplete.filter(
                    (violation) => violation.id === "color-contrast",
                );
                console.log(
                    `[axe] ${entry.path} ${theme}: violations=${result.violations.length} serious=${serious.length} contrast-incomplete=${contrast.length}`,
                );
                expect(
                    serious.map((violation) => `${violation.id} (${violation.nodes.length})`),
                    `serious/critical axe violations at ${entry.path} ${theme}`,
                ).toEqual([]);
                expect(
                    contrast.map((violation) => `contrast incomplete × ${violation.nodes.length}`),
                    `axe could not determine contrast at ${entry.path} ${theme}`,
                ).toEqual([]);
            }
        });
    }
});

test.describe("design docs · home and tutorial 390px", () => {
    test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });

    for (const entry of DOC_ENTRIES) {
        test(`${entry.name} · No horizontal overflow`, async ({ page }) => {
            const response = await page.goto(entry.path, { waitUntil: "load" });
            expect(response?.status(), `GET ${entry.path}`).toBe(200);
            const overflow = await page.evaluate(() => ({
                scrollWidth: document.documentElement.scrollWidth,
                innerWidth: window.innerWidth,
            }));
            expect(
                overflow.scrollWidth,
                `documentElement.scrollWidth=${overflow.scrollWidth} innerWidth=${overflow.innerWidth}`,
            ).toBeLessThanOrEqual(overflow.innerWidth + 1);
        });
    }
});
