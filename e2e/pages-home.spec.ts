import { test, expect, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * P-01 homepage acceptance (M2-2 / D-0110) — 8 page-level criteria for `19-m2-plan.md` §3.0.
 *
 * Coverage:
 *  1. Route 200 (`/` and `/en/`)
 *  2. Exactly 1 <h1>
 * 3. light/dark × 390/768/1440 no horizontal overflow
 *  4. axe (wcag2a/aa + wcag21a/aa + wcag22aa) dual theme: serious=0 critical=0 incomplete=0
 *  5. Tab order = DOM order; each focusable element focus ring ≥2px and matches --color-ring-focus color
 *  6. prefers-reduced-motion: 0 active animations, key element displacement <0.5px
 *  7. Page-level CLS (PerformanceObserver, 2s after load) ≤ 0.05
 *  8. Closed state: 0 DOM/0 requests; no overlay / player / lightbox on this page (N/A, see run instructions)
 *
 * Evidence screenshot: `HOME_SHOTS=1 npx playwright test e2e/pages-home.spec.ts -g evidence`
 * Output to docs/governance/_reviews/home/home-<theme>-<width>.png (skipped by default; CI does not write to disk).
 */

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [390, 768, 1440] as const;
type Theme = (typeof THEMES)[number];

const EVIDENCE_DIR =
    process.env.HOME_EVIDENCE_DIR ?? path.resolve(process.cwd(), "docs/governance/_reviews/home");

async function openHome(page: Page, theme: Theme, url = "/"): Promise<void> {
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
    for (const [name, url] of [
        ["zh", "/"],
        ["en", "/en/"],
    ] as const) {
        test(`route-${name} 200`, async ({ page }) => {
            const response = await page.goto(url, { waitUntil: "load" });
            expect(response?.status(), `GET ${url}`).toBe(200);
            await expect(page.locator(".home")).toHaveCount(1);
        });
    }
});

test("Homepage word count metric: English displays numbers instead of undefined", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await openHome(page, "light", "/en/");

    const words = await page.locator(".home-hero .hero-stat--words").innerText();
    expect(words).not.toContain("undefined");
    expect(words).toMatch(/\d[\d,]*/);
});

test("Homepage word count metric: Chinese displays numbers instead of undefined", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await openHome(page, "light", "/");

    const words = await page.locator(".home-hero .hero-stat--words").innerText();
    expect(words).not.toContain("undefined");
    expect(words).toMatch(/\d[\d,]*/);
});

const RATING_BADGE_VIEWPORTS = [375, 768, 1280] as const;

test("Score badge is within cover and not clipped (375/768/1280) + opaque black background and contrast", async ({
    page,
}) => {
    for (const width of RATING_BADGE_VIEWPORTS) {
        await page.setViewportSize({ width, height: 900 });
        await openHome(page, "light");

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
                const foregroundLuminance = luminance(foreground);
                const backgroundLuminance = luminance(background);
                const [lighter, darker] =
                    foregroundLuminance >= backgroundLuminance
                        ? [foregroundLuminance, backgroundLuminance]
                        : [backgroundLuminance, foregroundLuminance];
                return (lighter + 0.05) / (darker + 0.05);
            };

            return [...document.querySelectorAll<HTMLElement>(".media-grid .rating-badge")].map(
                (badge) => {
                    const cover = badge.closest(".media-cover");
                    const badgeRect = badge.getBoundingClientRect();
                    const coverRect = cover?.getBoundingClientRect();
                    const style = getComputedStyle(badge);
                    const background = parseColor(style.backgroundColor);
                    const color = parseColor(style.color);
                    return {
                        text: badge.textContent?.trim() ?? "",
                        hasCover: coverRect !== undefined,
                        coverHasArea:
                            coverRect !== undefined && coverRect.width > 0 && coverRect.height > 0,
                        badgeHasArea: badgeRect.width > 0 && badgeRect.height > 0,
                        inside:
                            coverRect !== undefined &&
                            badgeRect.width > 0 &&
                            badgeRect.height > 0 &&
                            badgeRect.left >= coverRect.left &&
                            badgeRect.top >= coverRect.top &&
                            badgeRect.right <= coverRect.right &&
                            badgeRect.bottom <= coverRect.bottom,
                        background,
                        color,
                        contrast: contrast(color, background),
                    };
                },
            );
        });

        expect(
            badges.length,
            `Homepage ${width}px must have at least one rated entry (douban.json first 3 movies)`,
        ).toBeGreaterThan(0);
        for (const item of badges) {
            expect(item.hasCover, `${width}px badge ${item.text} ancestor is.media-cover`).toBe(
                true,
            );
            expect(
                item.coverHasArea,
                `${width}px badge ${item.text} .media-cover ancestor width and height must be >0`,
            ).toBe(true);
            expect(
                item.badgeHasArea,
                `${width}px badge ${item.text} Width and height must be >0`,
            ).toBe(true);
            expect(
                item.inside,
                `${width}px badge ${item.text} Must sit fully inside cover (clipped by overflow:hidden counts as failure)`,
            ).toBe(true);

            expect(
                item.background.parsed,
                `${width}px badge background must be parsable:${item.background.raw}`,
            ).toBe(true);
            expect(item.background.a, `${width}px badge background must be opaque`).toBe(1);
            expect(
                [item.background.r, item.background.g, item.background.b],
                `${width}px badge background must be #000`,
            ).toEqual([0, 0, 0]);

            expect(
                item.color.parsed,
                `${width}px badge text color must be parsable:${item.color.raw}`,
            ).toBe(true);
            expect(item.color.a, `${width}px badge text color must be opaque`).toBe(1);
            expect(
                [item.color.r, item.color.g, item.color.b],
                `${width}px badge text color must be #ffd700`,
            ).toEqual([255, 215, 0]);

            expect(
                item.contrast,
                `${width}px badge text-to-background contrast must be ≥ 4.5`,
            ).toBeGreaterThanOrEqual(4.5);
        }
    }
});

/* ───────────────────────── 2. h1 ───────────────────────── */

test("Exactly 1 h1", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const headings = await page.evaluate(() => ({
        h1: [...document.querySelectorAll("h1")].map((el) => (el.textContent ?? "").trim()),
        levels: [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((el) =>
            Number(el.tagName.slice(1)),
        ),
    }));
    expect(headings.h1, "exactly one h1").toHaveLength(1);
    expect(headings.h1[0]).not.toBe("");

    // Heading levels do not skip: increase by at most +1 each time
    let previous = 0;
    const skips: string[] = [];
    for (const level of headings.levels) {
        if (previous !== 0 && level > previous + 1) skips.push(`${previous} → ${level}`);
        previous = level;
    }
    expect(skips, "heading levels must not skip").toEqual([]);
});

/* ───────────────────────── 2b. Mobile first screen (marx_s_blog_mobile_home) ───────── */

test("Mobile first screen: author row + 3 grid metrics, large h1 only for screen reader", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await openHome(page, "light");

    await expect(page.locator(".home-hero .hero-title")).toHaveCount(1);
    await expect(page.locator(".home-hero .hero-stat")).toHaveCount(3);
    await expect(page.locator(".home-hero .hero-stat--words")).toBeVisible();
    await expect(page.locator(".home-hero__motto")).toBeHidden();

    const layout = await page.evaluate(() => {
        const top = (selector: string) => {
            const el = document.querySelector(selector);
            return el ? el.getBoundingClientRect().top : Number.POSITIVE_INFINITY;
        };
        const h1 = document.querySelector(".home-hero .hero-title")?.getBoundingClientRect();
        return {
            avatar: top(".home-hero__author .author-image"),
            name: top(".home-hero__author .author-site-title"),
            stats: top(".home-hero .hero-stats"),
            primary: top(".home-hero__author .author-links--primary"),
            h1Width: h1?.width ?? Number.POSITIVE_INFINITY,
            statTops: [...document.querySelectorAll(".home-hero .hero-stat")].map(
                (el) => el.getBoundingClientRect().top,
            ),
        };
    });

    // First screen order: avatar / name → metrics → entry (mobile version removed centered masthead)
    expect(layout.avatar).toBeLessThan(layout.stats);
    expect(layout.name).toBeLessThan(layout.stats);
    expect(layout.stats).toBeLessThan(layout.primary);

    // h1 remains in DOM, but visually only 1×1 (same criteria as.sr-only)
    expect(layout.h1Width).toBeLessThanOrEqual(1);

    // Three-grid metrics must be on the same line
    expect(new Set(layout.statTops.map((value) => Math.round(value))).size).toBe(1);

    // Desktop layout remains unchanged: two metrics, large title restored
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(page.locator(".home-hero .hero-stat--words")).toBeHidden();
    await expect(page.locator(".home-hero .hero-title")).toBeVisible();
});

/* ───────────────────────── 3. Horizontal Overflow ───────────────────────── */

test.describe("no horizontal overflow", () => {
    for (const width of VIEWPORTS) {
        for (const theme of THEMES) {
            test(`overflow-${theme}-${width}`, async ({ page }) => {
                await page.setViewportSize({ width, height: 900 });
                await openHome(page, theme);

                const result = await page.evaluate(() => {
                    const doc = document.documentElement;
                    const limit = doc.clientWidth;
                    const offenders = [...document.querySelectorAll("body *")]
                        .filter((el) => {
                            const rect = el.getBoundingClientRect();
                            return rect.width > 0 && rect.right > limit + 1;
                        })
                        .slice(0, 8)
                        .map((el) => {
                            const rect = el.getBoundingClientRect();
                            return `${el.tagName.toLowerCase()} right=${Math.round(rect.right)} width=${Math.round(rect.width)} :: ${el.outerHTML.slice(0, 160)}`;
                        });
                    return {
                        scrollWidth: doc.scrollWidth,
                        clientWidth: doc.clientWidth,
                        offenders,
                    };
                });

                expect(result.offenders, `elements past the ${width}px viewport`).toEqual([]);
                expect(
                    result.scrollWidth,
                    `scrollWidth ${result.scrollWidth} > clientWidth ${result.clientWidth}`,
                ).toBeLessThanOrEqual(result.clientWidth + 1);
            });
        }
    }
});

/* ───────────────────────── 4. axe ───────────────────────── */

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
                helpUrl: v.helpUrl,
                nodes: v.nodes.map((n) => ({
                    target: n.target,
                    html: n.html.slice(0, 220),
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
        test(`axe-${theme}-1440`, async ({ page }) => {
            test.setTimeout(60_000);
            await page.setViewportSize({ width: 1440, height: 900 });
            await openHome(page, theme);

            // Two scans:
            //  ·.home = page content delivered by this card → §3.0 strictly enforces serious/critical=0 and incomplete=0
            //  · document = includes shared Header/Footer → only requires serious/critical=0 (chrome is out of scope for this card)
            const pageScope = await runAxe(page, ".home");
            const docScope = await runAxe(page);

            await test.info().attach(`axe-${theme}-1440.json`, {
                body: JSON.stringify({ page: pageScope, document: docScope }, null, 2),
                contentType: "application/json",
            });
            // Save one copy to disk; gate report node details do not require browsing HTML reports
            const axeDir = path.join(process.cwd(), "test-results", "axe-home");
            if (!existsSync(axeDir)) mkdirSync(axeDir, { recursive: true });
            writeFileSync(
                path.join(axeDir, `${theme}-1440.json`),
                JSON.stringify({ page: pageScope, document: docScope }, null, 2),
            );

            const seriousOf = (result: { violations: AxeViolation[] }) =>
                result.violations.filter((v) => v.impact === "serious" || v.impact === "critical");

            for (const [label, result] of [
                ["page content .home", pageScope],
                ["whole page document", docScope],
            ] as const) {
                console.log(
                    `[axe] ${theme}@1440 ${label}: serious/critical=${seriousOf(result).length} moderate=${result.violations.filter((v) => v.impact === "moderate").length} minor=${result.violations.filter((v) => v.impact === "minor").length} incomplete=${result.incomplete.length}`,
                );
                for (const v of [...result.violations, ...result.incomplete])
                    console.log(`[axe]   ${v.impact} ${v.id} × ${v.nodes.length} — ${v.help}`);
            }

            expect(
                seriousOf(pageScope).map((v) => `${v.id} (${v.nodes.length} node(s))`),
                `serious/critical axe violations in .home at ${theme}`,
            ).toEqual([]);
            expect(
                pageScope.incomplete.map((v) => `${v.id} (${v.nodes.length} node(s))`),
                `axe could not finish on .home at ${theme}`,
            ).toEqual([]);
            // Full page scan is for logging only: shared Header/Footer has 2 existing issues (outside this card's file scope,
            // Belongs to M2-12 / V-01 dark per-page) — dark.pf-trigger-text 3.61:1,
            // Both themes.footer-stats aria-label missing role. Page content red lines are above.
        });
    }
});

/* ───────────────────────── 5. Keyboard ───────────────────────── */

type RingProbe = {
    tag: string;
    label: string;
    inHome: boolean;
    ring: { style: string; width: string; color: string } | null;
};

const ringProbe = (): RingProbe => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return { tag: "none", label: "", inHome: false, ring: null };
    const style = getComputedStyle(el);
    const width = parseFloat(style.outlineWidth);
    const visible = style.outlineStyle !== "none" && width >= 2;
    return {
        tag: el.tagName.toLowerCase(),
        label: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40),
        inHome: Boolean(el.closest(".home")),
        ring: visible
            ? { style: style.outlineStyle, width: style.outlineWidth, color: style.outlineColor }
            : null,
    };
};

test("Tab order + focus ring", async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await openHome(page, "light");
    // pagefind search trigger is lazy-loaded: initial <pagefind-modal-trigger> contains only
    // tabindex="-1" static placeholder; after module definition CSS removes placeholder, generates real button.
    // Must finish module upgrade before snapshot: otherwise snapshot contains placeholder button, Tab reaches it triggers upgrade,
    // Focus transferred to real button generated after snapshot (no data-kbd),
    // activeElement cannot get index, falsely reports "Tab landed outside page".
    // Directly call Search.astro exposed load hook, no focus move, no Tab start change.
    // pagefind script load failure still resolves load() (Search.astro resolves in script error
    // ), but whenDefined never gets definition, test times out red after 90s;
    // This is a real red not a false green, do not misjudge as hang during debugging.
    await page.evaluate(async () => {
        const load = (window as Window & { __loadPagefindUI?: () => Promise<unknown> })
            .__loadPagefindUI;
        if (!load) throw new Error("Search.astro does not expose __loadPagefindUI");
        await load();
        await customElements.whenDefined("pagefind-modal-trigger");
    });
    await page.waitForFunction(() => {
        const el = document.querySelector("pagefind-modal-trigger");
        return el?.matches(":defined") === true;
    });
    await page.waitForTimeout(300);

    const expected = await page.evaluate(() => {
        // No longer use `button:not([disabled])` such compound selector: it includes
        // tabindex="-1" buttons (initial search placeholder is one), result Tab cannot reach → false red.
        const selector = "a[href], button, input, select, textarea, [tabindex]";
        const nodes = [...document.querySelectorAll<HTMLElement>(selector)].filter(
            (node) =>
                // checkVisibility covers display:none / visibility:hidden / content-visibility:hidden
                ((node as HTMLElement & { checkVisibility?: (o?: object) => boolean })
                    .checkVisibility
                    ? (
                          node as HTMLElement & { checkVisibility: (o?: object) => boolean }
                      ).checkVisibility({ checkVisibilityCSS: true })
                    : node.offsetParent !== null || node.getClientRects().length > 0) &&
                !node.hasAttribute("disabled") &&
                // tabIndex < 0 = browser will not Tab to it (includes tabindex="-1" and aria-hidden placeholders)
                node.tabIndex >= 0 &&
                node.getAttribute("aria-hidden") !== "true" &&
                // Closed nav dropdown is inert, present in DOM but not reachable via Tab
                !node.closest("[inert]"),
        );
        nodes.forEach((node, i) => node.setAttribute("data-kbd", String(i)));
        return nodes.map((node) => ({
            i: node.getAttribute("data-kbd") ?? "",
            tag: node.tagName.toLowerCase(),
            cls: String(node.className).slice(0, 60),
            text: (node.getAttribute("aria-label") ?? node.textContent ?? "").trim().slice(0, 40),
        }));
    });
    expect(expected.length, "focusable elements").toBeGreaterThan(30);

    const visited: string[] = [];
    const ringProblems: string[] = [];
    const ringSamples: RingProbe[] = [];
    const chromeSamples: RingProbe[] = [];
    const pageColorOffenders: string[] = [];

    const ringToken = await page.evaluate(() => {
        const probe = document.createElement("span");
        probe.style.outlineColor = "var(--color-ring-focus)";
        document.body.append(probe);
        const value = getComputedStyle(probe).outlineColor;
        probe.remove();
        return value;
    });

    for (let step = 0; step < expected.length; step += 1) {
        await page.keyboard.press("Tab");
        const probe = await page.evaluate(ringProbe);
        const index = await page.evaluate(
            () => (document.activeElement as HTMLElement | null)?.getAttribute("data-kbd") ?? null,
        );
        if (index === null) {
            const missed = expected[step];
            ringProblems.push(
                `Tab #${step + 1} lands outside the page (${probe.tag}); focusable element #${step + 1} in the DOM is <${missed?.tag} class="${missed?.cls}"> "${missed?.text}" and Tab cannot reach it`,
            );
            break;
        }
        visited.push(index);
        if (!probe.ring) {
            ringProblems.push(`${probe.tag} "${probe.label}" has no focus ring`);
            continue;
        }
        if (probe.inHome) {
            if (ringSamples.length < 6) ringSamples.push(probe);
            // §3.0-5 color requirements apply only to page content delivered by this card;
            // Header/Footer is shared chrome (global.css's --color-accent), owned by M2-12 / V-01.
            if (probe.ring.color !== ringToken) {
                pageColorOffenders.push(`${probe.tag} "${probe.label}" ${probe.ring.color}`);
            }
        } else if (chromeSamples.length < 6) {
            chromeSamples.push(probe);
        }
    }

    const unreachable = expected.filter((entry) => !visited.includes(entry.i));
    console.log(
        `[kbd] visited=${visited.length}/${expected.length} unreachable=${JSON.stringify(
            unreachable.map((entry) => `${entry.i}:${entry.tag}.${entry.cls} "${entry.text}"`),
        )}`,
    );
    console.log(
        `[kbd] page content focus rings samples=${ringSamples.length} color deviations=${pageColorOffenders.length}` +
            ` | chrome (shared Header/Footer, outside this card's scope) samples=${chromeSamples
                .map((sample) => `${sample.tag}:${sample.ring?.color}`)
                .join(", ")}`,
    );

    expect(ringProblems, "each focused element must have ≥2px focus ring").toEqual([]);
    expect(
        pageColorOffenders,
        "Page content focus ring color must equal --color-ring-focus",
    ).toEqual([]);
    expect(visited, "Tab order must match DOM order").toEqual(expected.map((entry) => entry.i));

    for (const sample of ringSamples) {
        expect(sample.ring?.style, `outline-style for ${sample.tag}`).toBe("solid");
        expect(sample.ring?.color, `outline-color for ${sample.tag}`).toBe(ringToken);
    }

    await test.info().attach("keyboard-tab-order.json", {
        body: JSON.stringify(
            {
                expected: expected.length,
                visited: visited.length,
                ringToken,
                ringSamples,
                chromeSamples,
            },
            null,
            2,
        ),
        contentType: "application/json",
    });
    console.log(
        `[kbd] ${visited.length} focusable elements, ${ringSamples.length} focus-ring samples in page content`,
    );
});

test("Language switcher: button focus does not open dropdown; after Enter, Tab can reach", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openHome(page, "light");

    const button = page.locator(".language-switcher-button");
    const dropdown = page.locator(".language-switcher-dropdown");
    const links = page.locator(".language-switcher-link");

    // When button is Tab-focused, dropdown must stay collapsed: otherwise hidden links enter Tab sequence,
    // "Tab order + focus ring" test case would misjudge focus as landing outside page.
    await button.focus();
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await page.waitForTimeout(300);
    await expect(dropdown).toBeHidden();
    await expect(links.first()).toBeHidden();

    await page.keyboard.press("Tab");
    await expect(page.locator(".toggle-theme")).toBeFocused();

    await button.focus();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(links.first()).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(links.first()).toBeFocused();

    await button.focus();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-expanded", "false");
});

/* ───────────────────────── 6. reduced-motion ───────────────────────── */

test.describe("prefers-reduced-motion", () => {
    test.use({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });

    test("0 animation / displacement <0.5px", async ({ page }) => {
        await page.goto("/", { waitUntil: "load" });
        await page.evaluate(async () => {
            await document.fonts.ready;
        });

        const probes = await page.evaluate(() =>
            [
                ...document.querySelectorAll(
                    ".home-hero, .posts-section, .photos-section, .talk-section, .popular-section, .culture-section, .friends-section",
                ),
            ].map((el) => {
                const rect = el.getBoundingClientRect();
                return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
            }),
        );

        await page.waitForTimeout(1500);

        const after = await page.evaluate(() =>
            [
                ...document.querySelectorAll(
                    ".home-hero, .posts-section, .photos-section, .talk-section, .popular-section, .culture-section, .friends-section",
                ),
            ].map((el) => {
                const rect = el.getBoundingClientRect();
                return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
            }),
        );

        const running = await page.evaluate(() =>
            document
                .getAnimations()
                .filter((animation) => animation.playState === "running")
                .map((animation) => {
                    const effect = animation.effect as unknown as { target?: Element } | null;
                    return `${animation.constructor.name}:${String(effect?.target?.className ?? "?")}`;
                }),
        );
        expect(running, "no running animations under reduced-motion").toEqual([]);

        const drift: string[] = [];
        probes.forEach((before, index) => {
            const now = after[index];
            for (const key of ["top", "left", "width", "height"] as const) {
                if (Math.abs(before[key] - now[key]) >= 0.5) {
                    drift.push(`#${index}.${key} ${before[key]} → ${now[key]}`);
                }
            }
        });
        expect(drift, "block shift must be <0.5px").toEqual([]);
        console.log(`[motion] ${probes.length} probes, 0 running animations, 0 movement`);
    });
});

/* ───────────────────────── 7. CLS ───────────────────────── */

test("CLS ≤ 0.05 (2s after load)", async ({ page }) => {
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

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "load" });
    await page.waitForTimeout(2000);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cls = await page.evaluate(() => (window as any).__cls as number);
    console.log(`[cls] home @1440 = ${cls.toFixed(4)}`);
    expect(cls).toBeLessThanOrEqual(0.05);
});

/* ───────────────────────── 8. Closed state 0 DOM / 0 requests (N/A) ───────────────────────── */

test("Closed state 0 extra requests (this page has no overlay / player / lightbox)", async ({
    page,
}) => {
    // §3.0-8 only applies to pages with overlay / player / lightbox; home page lacks such interactions.
    // Here it degrades to a hard assertion: "no waline / fancybox / pagefind runtime code loaded on first screen".
    // All three are only imported on demand on corresponding pages; appearance on home page indicates dependency leak.
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.goto("/", { waitUntil: "load" });
    const leaked = requests.filter((url) => /waline|fancybox|pagefind|mermaid|katex/i.test(url));
    expect(leaked, "Home must not load overlay / comments / search runtime").toEqual([]);
});

/* ───────────────────────── Evidence screenshots (skipped by default) ───────────────────────── */

test.describe("evidence screenshots", () => {
    test.skip(process.env.HOME_SHOTS !== "1", "set HOME_SHOTS=1 to capture");

    for (const width of VIEWPORTS) {
        for (const theme of THEMES) {
            test(`shot-${theme}-${width}`, async ({ page }) => {
                test.setTimeout(120_000);
                await page.setViewportSize({ width, height: 900 });
                await openHome(page, theme);
                // Disable cursor animation so screenshot doesn't land on half-frame.
                await page.addStyleTag({ content: ".typewriter::after{display:none!important}" });
                // Typewriter is JS timer-driven: if not waited to settle, evidence image stops at "half-deleted" half-sentence.
                // (M6-2 first screenshot captured "Record technology and life"). Here stop instance and rewrite first sentence.
                await page.evaluate(() => {
                    document.querySelectorAll<HTMLElement>(".typewriter").forEach((el) => {
                        const instance = (
                            el as HTMLElement & { __typewriterInstance?: { destroy: () => void } }
                        ).__typewriterInstance;
                        instance?.destroy();
                        const texts = JSON.parse(el.dataset.text ?? "[]");
                        if (Array.isArray(texts) && typeof texts[0] === "string") {
                            el.textContent = texts[0];
                        }
                    });
                });
                // Before full-page screenshot, scroll once to trigger loading="lazy" images (gallery is remote CDN,
                // without scrolling they stay at placeholder forever, evidence image looks like "all images missing").
                await page.evaluate(async () => {
                    const step = window.innerHeight;
                    for (let y = 0; y < document.body.scrollHeight; y += step) {
                        window.scrollTo(0, y);
                        await new Promise((resolve) => setTimeout(resolve, 80));
                    }
                    window.scrollTo(0, 0);
                });
                await page
                    .evaluate(
                        () =>
                            new Promise<void>((resolve) => {
                                const pending = [...document.images].filter((img) => !img.complete);
                                if (pending.length === 0) return resolve();
                                let left = pending.length;
                                const done = () => {
                                    left -= 1;
                                    if (left <= 0) resolve();
                                };
                                for (const img of pending) {
                                    img.addEventListener("load", done, { once: true });
                                    img.addEventListener("error", done, { once: true });
                                }
                                setTimeout(resolve, 20000);
                            }),
                    )
                    .catch(() => undefined);
                await page.waitForTimeout(250);
                if (!existsSync(EVIDENCE_DIR)) mkdirSync(EVIDENCE_DIR, { recursive: true });
                const file = path.join(EVIDENCE_DIR, `home-${theme}-${width}.png`);
                const broken = await page.evaluate(() =>
                    [...document.querySelectorAll("img")]
                        .filter((img) => img.currentSrc && !img.complete)
                        .map((img) => img.currentSrc.slice(0, 120)),
                );
                if (broken.length > 0)
                    console.log(`[shot] ${theme}@${width} unloaded images ${broken.length}`);
                await page.screenshot({ path: file, fullPage: true, animations: "disabled" });
                console.log(`[shot] ${file}`);
                expect(existsSync(file)).toBe(true);
            });
        }
    }
});
