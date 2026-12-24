import { test, expect, type Page } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * a11y + structure gate for the 12 atom docs pages — M1-6.
 *
 * Same criteria as design-atoms.a11y.spec.ts (axe WCAG 2.x A/AA + 0 serious/critical +
 * Contrast undeterminable also counts as red), but the target is `/design/atoms/<slug>/`:
 *  1. All 7 required sections are present (purpose/props/slots/states/a11y/tokens/example)
 *  2. No empty tables (<tr> < 2 considered empty)
 *  3. The example area has at least one bounding box (real component instance)
 *  4. Doc page 0 runtime JS (no <script>)
 *  5. Run axe once each for light + dark themes
 *  6. No horizontal overflow at 390px width (wide tables scroll themselves)
 *
 * Report lands in test-results/axe-atom-docs/<slug>-<theme>.json for review.
 */

const DOCS = [
    "button",
    "link",
    "tag",
    "input",
    "card",
    "icon",
    "avatar",
    "divider",
    "breadcrumb",
    "pagination",
    "alert",
    "skeleton",
] as const;

const SECTIONS = ["purpose", "props", "slots", "states", "a11y", "tokens", "example"] as const;
const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);
const AXE_DIR = path.join(process.cwd(), "test-results", "axe-atom-docs");

async function openDoc(page: Page, slug: string, theme: Theme): Promise<void> {
    const response = await page.goto(`/design/atoms/${slug}/`, { waitUntil: "load" });
    expect(response?.status(), `GET /design/atoms/${slug}/`).toBe(200);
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

type AxeNode = { target: unknown[]; html: string; failureSummary?: string };
type AxeViolation = {
    id: string;
    impact: string | null;
    help: string;
    helpUrl: string;
    nodes: AxeNode[];
};

async function runAxe(
    page: Page,
): Promise<{ violations: AxeViolation[]; incomplete: AxeViolation[] }> {
    await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(async () => {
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
        const result = (await axe.run(document, {
            runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
            resultTypes: ["violations", "incomplete"],
        })) as { violations: AxeViolation[]; incomplete: AxeViolation[] };
        return { violations: map(result.violations), incomplete: map(result.incomplete) };
    });
}

test.describe("atom docs · structure", () => {
    test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

    for (const slug of DOCS) {
        test(`${slug} · 7 sections / no empty table / 0 JS`, async ({ page }) => {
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
                        // Site-level integration (astro-vtbot / page-lifecycle) injects an external module script into every page; doc pages must not have inline scripts or islands.
                        // External module script; documentation pages themselves must not include an inline script or island.
                        inlineScripts: document.querySelectorAll("script:not([src])").length,
                        islands: document.querySelectorAll("astro-island").length,
                        headings: sectionIds.map(
                            (id) => document.querySelector(`#${id} h2`)?.textContent?.trim() ?? "",
                        ),
                    };
                },
                SECTIONS as unknown as string[],
            );

            expect(
                structure.tableCount,
                "At least 4 tables (props/slots/states/contrast)",
            ).toBeGreaterThanOrEqual(4);
            expect(structure.emptyTables, "Empty table count").toBe(0);
            expect(structure.exampleFrames, "Example frame count").toBeGreaterThan(0);
            expect(structure.inlineScripts, "Doc page has no inline scripts").toBe(0);
            expect(structure.islands, "Doc page has no hydration islands").toBe(0);
            for (const heading of structure.headings) {
                expect(heading, "Every section has an h2").not.toBe("");
            }
        });
    }
});

test.describe("atom docs · axe (WCAG 2.x A/AA)", () => {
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
                const { violations, incomplete } = await runAxe(page);

                writeFileSync(
                    path.join(AXE_DIR, `${slug}-${theme}.json`),
                    JSON.stringify({ violations, incomplete }, null, 2),
                );

                const serious = violations.filter(
                    (v) => v.impact === "serious" || v.impact === "critical",
                );
                const contrastIncomplete = incomplete.filter((v) => v.id === "color-contrast");

                console.log(
                    `[axe] ${slug} ${theme}: violations=${violations.length} serious=${serious.length} incomplete=${incomplete.length} contrast=${contrastIncomplete.length}`,
                );
                for (const v of [...violations, ...incomplete]) {
                    console.log(`[axe]   ${v.impact} ${v.id} × ${v.nodes.length} — ${v.help}`);
                }

                expect(
                    serious.map((v) => `${v.id} (${v.nodes.length} node(s))`),
                    `serious/critical axe violations at ${slug} ${theme}`,
                ).toEqual([]);
                expect(
                    contrastIncomplete.map((v) => `contrast incomplete × ${v.nodes.length}`),
                    `axe could not determine contrast at ${slug} ${theme}`,
                ).toEqual([]);
            }
        });
    }
});

test.describe("atom docs · 390px", () => {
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
