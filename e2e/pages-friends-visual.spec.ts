import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";

/**
 * M8-5a · Visual alignment for links page (friend cards grid + circle articles list)
 *
 * Criteria (acceptance for this card):
 * 1. 375 / 768 / 1440 × light / dark: site cards = `data-friends-total`,
 * circle entries = `data-friends-feed` (first 6 in snapshot), 6 evidence screenshots.
 * 2. No horizontal overflow in any viewport (scrollWidth ≤ clientWidth + 1, no out-of-bounds elements).
 * 3. axe (wcag2a/aa + wcag21a/aa + wcag22aa) on page body: serious=0 critical=0 incomplete=0 (both themes).
 * 4. Circle list contract: source site name → article title external link (http(s) / rel noopener / target=_blank) → time;
 * 0 external images on page (avatars use local / data: URI, fallback to initials).
 * 5. Empty state: in `PUBLIC_FRIENDS_STATE=empty`'s actual build artifact, 0 link cards, empty state block visible,
 * circle section (snapshot independent of links data) renders normally — only empty snapshot doesn't render (see index.astro normalization).
 *
 * Run: after building pnpm build:ci (or fixture)
 *   PW_PREVIEW_PORT=<port> pnpm exec playwright test e2e/pages-friends-visual.spec.ts --reporter=list --retries=0
 * Empty state built into test-results/friends-visual-empty per spec.
 */

const ROOT = process.cwd();
const AXE_SOURCE = readFileSync(path.join(ROOT, "node_modules/axe-core/axe.min.js"), "utf8");

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [375, 768, 1440] as const;
type Theme = (typeof THEMES)[number];

const SHELL = ".friends";
const SHOTS = path.resolve(ROOT, "docs/governance/_reviews/friends-visual/screens");
const EMPTY_DIR = path.resolve(
    ROOT,
    process.env.FRIENDS_VISUAL_EMPTY_DIR ?? "test-results/friends-visual-empty",
);

async function openPage(page: Page, theme: Theme, width: number): Promise<void> {
    await page.setViewportSize({ width, height: 900 });
    const response = await page.goto("/friends/", { waitUntil: "load" });
    expect(response?.status(), "GET /friends/").toBe(200);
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

async function counts(page: Page) {
    return page.evaluate((sel) => {
        const shell = document.querySelector(sel);
        return {
            total: Number(shell?.getAttribute("data-friends-total") ?? "-1"),
            feed: Number(
                document
                    .querySelector(`${sel} .friends-articles`)
                    ?.getAttribute("data-friends-feed") ?? "-1",
            ),
            status: shell?.getAttribute("data-friends-status") ?? "",
            cards: document.querySelectorAll(`${sel} .friends-grid .friend-card`).length,
            articles: document.querySelectorAll(`${sel} .friends-articles .fri-item`).length,
            feedSection: document.querySelectorAll(`${sel} #friends-feed`).length,
        };
    }, SHELL);
}

/* ───────────────── 1. Card Count + 6 Evidence Screenshots ───────────────── */

test.describe("cards × viewport × theme", () => {
    for (const theme of THEMES) {
        for (const width of VIEWPORTS) {
            test(`${width}/${theme}: card count = total, circle entries = feed, save screenshots`, async ({
                page,
            }) => {
                test.setTimeout(90_000);
                await openPage(page, theme, width);
                const c = await counts(page);

                expect(c.status, "Site data should hit ok").toBe("ok");
                expect(c.total, "Adapter reads friends").toBeGreaterThan(0);
                expect(c.cards, `${width}/${theme}: site card count = data-friends-total`).toBe(
                    c.total,
                );

                expect(c.feed, "First 6 items rendered before snapshot").toBe(6);
                expect(
                    c.articles,
                    `${width}/${theme}: friend circle entry count = data-friends-feed`,
                ).toBe(c.feed);
                expect(c.feedSection, "Exactly 1 friend circle section").toBe(1);

                if (!existsSync(SHOTS)) mkdirSync(SHOTS, { recursive: true });
                const file = path.join(SHOTS, `friends-${theme}-${width}.png`);
                await page.screenshot({ path: file, fullPage: true });
                console.log(
                    `[shot] ${width}/${theme} ${c.cards} cards / ${c.articles} friend posts → ${file}`,
                );
            });
        }
    }
});

/* ───────────────── 2. No Horizontal Overflow ───────────────── */

test.describe("no horizontal overflow", () => {
    for (const theme of THEMES) {
        test(`overflow-${theme}`, async ({ page }) => {
            for (const width of VIEWPORTS) {
                await openPage(page, theme, width);
                const result = await page.evaluate(() => {
                    const doc = document.documentElement;
                    const limit = doc.clientWidth;
                    const clipped = (el: Element): boolean => {
                        let node = el.parentElement;
                        while (node && node !== document.body) {
                            if (
                                /(auto|scroll|hidden|clip)/.test(getComputedStyle(node).overflowX)
                            ) {
                                if (node.getBoundingClientRect().right <= limit + 1) return true;
                            }
                            node = node.parentElement;
                        }
                        return false;
                    };
                    const offenders = [...document.querySelectorAll("body *")]
                        .filter((el) => {
                            const rect = el.getBoundingClientRect();
                            if (!(rect.width > 0) || rect.right <= limit + 1) return false;
                            return !clipped(el);
                        })
                        .slice(0, 8)
                        .map((el) => {
                            const rect = el.getBoundingClientRect();
                            return `${el.tagName.toLowerCase()} right=${Math.round(rect.right)} :: ${el.outerHTML.slice(0, 120)}`;
                        });
                    return {
                        scrollWidth: doc.scrollWidth,
                        clientWidth: doc.clientWidth,
                        offenders,
                    };
                });
                expect(
                    result.offenders,
                    `friends@${width} (${theme}): out-of-bounds element`,
                ).toEqual([]);
                expect(
                    result.scrollWidth,
                    `friends@${width} (${theme}): ${result.scrollWidth} > ${result.clientWidth}`,
                ).toBeLessThanOrEqual(result.clientWidth + 1);
            }
        });
    }
});

/* ───────────────── 3. axe ───────────────── */

type AxeViolation = { id: string; impact: string | null; help: string; nodes: unknown[] };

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
                help: v.help,
                nodes: v.nodes.length,
                targets: (v.nodes as { target?: unknown[] }[]).map((n) =>
                    String((n.target ?? []).join(" ")),
                ),
            }));
        return { violations: map(result.violations), incomplete: map(result.incomplete) };
    }, selector);
}

test.describe("axe (WCAG 2.x A/AA)", () => {
    for (const theme of THEMES) {
        test(`axe-friends-${theme}`, async ({ page }) => {
            test.setTimeout(120_000);
            await openPage(page, theme, 1440);
            const shell = await runAxe(page, SHELL);
            const serious = shell.violations.filter(
                (v) => v.impact === "serious" || v.impact === "critical",
            );
            console.log(
                `[axe] friends ${theme}@1440: serious=${serious.length} incomplete=${shell.incomplete.length} total=${shell.violations.length}`,
            );
            console.log(`[axe] incomplete details ${JSON.stringify(shell.incomplete)}`);
            // Historical issue: axe couldn't even give incomplete results with --color-fg-muted for initials;
            // changed to fg-heading, now 0/0. Keep this guardrail: incomplete only allowed for color-contrast,
            // other rules must be clean, decorative initials covered by contrast calculation below.
            const unresolved = shell.incomplete.filter((v) => v.id !== "color-contrast");
            expect(
                serious.map((v) => `${v.id} (${v.nodes})`),
                `friends ${theme}: serious/critical`,
            ).toEqual([]);
            expect(
                unresolved.map((v) => `${v.id} (${v.nodes})`),
                `friends ${theme}: axe incomplete (excluding color-contrast)`,
            ).toEqual([]);
        });
    }
});

/* ───────────────── 3b. Decorative Initial Contrast (axe only gives incomplete) ───────────────── */

test.describe("Avatar initial contrast.", () => {
    for (const theme of THEMES) {
        test(`Friends contract: site name → title external link (http(s)/${theme}) → time; 0 external images`, async ({
            page,
        }) => {
            await openPage(page, theme, 1440);
            const rows = await page.evaluate((sel) => {
                const rgb = (value: string) => (value.match(/[\d.]+/g) ?? []).map(Number);
                const lum = (channels: number[]) => {
                    const [r, g, b] = channels.map((v) => {
                        const c = v / 255;
                        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
                    });
                    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
                };
                return [...document.querySelectorAll(`${sel} .friend-card__initial`)].map((el) => {
                    const fg = lum(rgb(getComputedStyle(el).color).slice(0, 3));
                    const bg = lum(
                        rgb(getComputedStyle(el.parentElement!).backgroundColor).slice(0, 3),
                    );
                    const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
                    return {
                        initial: (el.textContent ?? "").trim(),
                        ariaHidden: el.getAttribute("aria-hidden"),
                        ratio: Number(ratio.toFixed(2)),
                    };
                });
            }, SHELL);

            expect(rows.length, "Sites without avatar must render initial").toBeGreaterThan(0);
            expect(
                rows.filter((r) => r.ariaHidden !== "true"),
                "Initial must be aria-hidden",
            ).toEqual([]);
            expect(
                rows.filter((r) => r.ratio < 4.5),
                `${theme}: initial contrast insufficient`,
            ).toEqual([]);
            console.log(
                `[contrast] ${theme}: ${rows.length} initials, lowest ${Math.min(...rows.map((r) => r.ratio))}:1`,
            );
        });
    }
});

/* ───────────────── 5. Empty state (real build artifact) ───────────────── */

test("Friends contract: site name → title external link (http(s)/noopener/_blank) → time; 0 external images.", async ({
    page,
}) => {
    await page.goto("/friends/", { waitUntil: "load" });
    const data = await page.evaluate((sel) => {
        const rows = [...document.querySelectorAll(`${sel} .friends-articles .fri-item`)].map(
            (item) => {
                const link = item.querySelector(".fri-title a");
                return {
                    site: (item.querySelector(".fri-site")?.textContent ?? "").trim(),
                    title: (link?.textContent ?? "").trim(),
                    href: link?.getAttribute("href") ?? "",
                    target: link?.getAttribute("target") ?? "",
                    rel: link?.getAttribute("rel") ?? "",
                    updated: (item.querySelector(".fri-updated")?.textContent ?? "").trim(),
                };
            },
        );
        const externalImages = [...document.querySelectorAll(`${sel} img`)]
            .map((img) => img.getAttribute("src") ?? "")
            .filter((src) => /^https?:/i.test(src));
        return { rows, externalImages };
    }, SHELL);

    expect(data.rows.length, "friend circle entries").toBe(6);
    for (const row of data.rows) {
        expect(row.site, "source site name").not.toBe("");
        expect(row.title, "article title").not.toBe("");
        expect(row.href, "Article link must be http(s)").toMatch(/^https?:\/\//);
        expect(row.target).toBe("_blank");
        expect(row.rel).toContain("noopener");
        expect(row.updated, "Time copy from snapshot").not.toBe("");
    }
    expect(data.externalImages, "No external images on page (third-party requests)").toEqual([]);
    console.log(`[feed] ${data.rows.length} friend posts, 0 external images`);
});

/* ───────────────── 5. Empty state (real build output) ───────────────── */

test("Empty state: 0 friend link cards + empty state block visible, friends section unaffected.", async () => {
    test.setTimeout(600_000);
    const file = path.join(EMPTY_DIR, "friends", "index.html");
    if (!existsSync(file)) {
        rmSync(EMPTY_DIR, { recursive: true, force: true });
        execFileSync(path.join(ROOT, "node_modules/.bin/astro"), ["build", "--outDir", EMPTY_DIR], {
            cwd: ROOT,
            env: {
                ...process.env,
                PUBLIC_FRIENDS_STATE: "empty",
                CONTENT_ARTICLE_BASE: "e2e/fixtures/pages-visual/content/article",
                ARTICLE_REPO_PATH: path.join(ROOT, ".visual-baseline-no-content-repo"),
            },
            stdio: "pipe",
            timeout: 420_000,
        });
    }
    expect(
        existsSync(file),
        `Empty state build artifact missing:${file} (PUBLIC_FRIENDS_STATE=empty)`,
    ).toBe(true);
    const html = readFileSync(file, "utf8");

    expect(html, "State must be empty").toContain("data-friends-status=empty");
    expect(html, "Not a single friend link card may render").not.toContain("friend-card");
    expect(html, "Empty state block").toContain("data-friends-empty");
    expect(html, "Empty state copy").toContain("No friend links yet");
    expect(html, "Application entry unaffected").toContain("friends-apply");
    // Friends list from independent snapshot: empty friend link data does not affect it; snapshot empty (articles=[]) → entire section not rendered.
    expect(html, "Friend circle block renders as usual").toContain("data-friends-feed");
    console.log(
        "[empty] empty state: 0 cards / empty block present / friend feed section still there",
    );
});
