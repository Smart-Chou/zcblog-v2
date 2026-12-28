import { test, expect, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * P-02 Article details acceptance (M2-3) — 8 page-level criteria for `19-m2-plan.md` §3.0 + article page special checks.
 *
 * Coverage:
 *  1. Route 200 (`/article/bitwarden/` and `/article/blog-seo-practice/`)
 *  2. Exactly 1 <h1>; heading hierarchy does not skip levels
 * 3. light/dark × 390/768/1440 no horizontal overflow
 * 4. axe (wcag2a/aa + wcag21a/aa + wcag22aa): `.post` and `.toc.post-toc`
 * serious=0 critical=0 incomplete=0 (dual themes)
 * 5. Tab order = DOM order; focus ring ≥2px and color = --color-ring-focus for each focusable element within `.post` / `.toc`
 * 6. prefers-reduced-motion: 0 running animations, block shifts <0.5px
 * 7. Page-level CLS (≤ 2s after load) ≤ 0.05
 * 8. Closed state: 0 extra network requests when share modal is closed (QR code is inline SVG at build time)
 *
 * Specialized (evidence for this card):
 * · D-0082 TOC build-time render: read `dist/article/<slug>/index.html` directly, assert TOC nodes match anchors
 * · TOC links navigable: click TOC links in JS on/off states to land on corresponding headings
 * · D-0089 reading progress: `.reading-progress` scaleX increases (0 → >0.1) on scroll
 * · D-0090 views: `.waline-pageview-count[data-path="/article/bitwarden/"]` exists
 * · Share/copyright/related sections in 390/1440, light/dark screenshots (saved when ARTICLE_SHOTS=1)
 */

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);

const ARTICLE = "/article/bitwarden/";
const ARTICLE_EN = "/article/blog-seo-practice/";
/** Same article in build artifacts (D-0082 static evidence) */
const ARTICLE_FILE = path.join(process.cwd(), "dist", "article", "bitwarden", "index.html");

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [390, 768, 1440] as const;
type Theme = (typeof THEMES)[number];

/**
 * Third-party QR service detection: match hostname/pathname only, never the query string.
 * Article HTML embeds random cover URLs `pic-api.marxchou.com/api/random?<10 chars>`; a random
 * query containing "qr" (e.g. ?ncXQRHQSzC) is a cover image, not a QR service request.
 */
const QR_URL_PATTERN = /qr|qrcode|chart\.googleapis|api\.qrserver/i;

function isThirdPartyQrRequest(url: string, origin: string): boolean {
    if (url.startsWith(origin)) return false;
    const { hostname, pathname } = new URL(url);
    return QR_URL_PATTERN.test(hostname) || QR_URL_PATTERN.test(pathname);
}

const EVIDENCE_DIR =
    process.env.ARTICLE_EVIDENCE_DIR ??
    path.resolve(process.cwd(), "docs/governance/_reviews/article");

async function openArticle(page: Page, theme: Theme, url = ARTICLE): Promise<void> {
    const response = await page.goto(url, { waitUntil: "load" });
    expect(response?.status(), `GET ${url}`).toBe(200);
    await page.evaluate((value) => {
        const style = document.createElement("style");
        style.id = "article-no-transition";
        style.textContent =
            "*,*::before,*::after{transition:none !important;animation:none !important}";
        document.head.appendChild(style);
        document.documentElement.setAttribute("data-theme", value);
    }, theme);
    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.locator(".post")).toHaveCount(1);
}

/* ───────────────────────── 1. Routing ───────────────────────── */

test.describe("routes", () => {
    test("route-zh 200", async ({ page }) => {
        const response = await page.goto(ARTICLE, { waitUntil: "load" });
        expect(response?.status(), `GET ${ARTICLE}`).toBe(200);
        await expect(page.locator(".post")).toHaveCount(1);
        await expect(page.locator(".post-sheet")).toHaveCount(1);
    });

    test("route-en 200", async ({ page }) => {
        // Local articles currently have 0 `lang: en` articles, /en/article/* routes are empty:
        // No testable EN article pages → skip as "no content to verify", note reason in report.
        // Once added to an English article (lang: en), this will automatically become a true assertion.
        const enDir = path.join(process.cwd(), "dist", "en", "article");
        const hasEnArticles = existsSync(enDir);
        test.skip(
            !hasEnArticles,
            "local articles have no lang: en articles: /en/article/* routes are empty",
        );

        const response = await page.goto(ARTICLE_EN, { waitUntil: "load" });
        expect(response?.status(), `GET ${ARTICLE_EN}`).toBe(200);
        await expect(page.locator(".post-sheet")).toHaveCount(1);
    });
});

/* ───────────────────────── 2. h1 / Heading Hierarchy ───────────────────────── */

test("Exactly 1 h1, heading levels do not skip", async ({ page }) => {
    await page.goto(ARTICLE, { waitUntil: "load" });
    const headings = await page.evaluate(() => ({
        h1: [...document.querySelectorAll("h1")].map((el) => (el.textContent ?? "").trim()),
        // Count only outline headings: remark-aside `:::tip` heading is <h5 aria-hidden="true">,
        // Generated by markdown extension, not participating in document hierarchy (also not read by screen readers), not part of this page's layout.
        levels: [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")]
            .filter((el) => el.getAttribute("aria-hidden") !== "true")
            .map((el) => Number(el.tagName.slice(1))),
        hiddenAsideHeadings: [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(
            (el) => el.getAttribute("aria-hidden") === "true",
        ).length,
    }));
    expect(headings.h1, "exactly one h1").toHaveLength(1);
    expect(headings.h1[0]).not.toBe("");

    let previous = 0;
    const skips: string[] = [];
    for (const level of headings.levels) {
        if (previous !== 0 && level > previous + 1) skips.push(`${previous} → ${level}`);
        previous = level;
    }
    expect(skips, "heading levels must not skip").toEqual([]);
    console.log(
        `[h1] 1 h1, ${headings.levels.length} headings in the outline, 0 level skips (plus ${headings.hiddenAsideHeadings} aria-hidden aside headings)`,
    );
});

/* ───────────────────────── 3. Horizontal Overflow ───────────────────────── */

test.describe("no horizontal overflow", () => {
    for (const width of VIEWPORTS) {
        for (const theme of THEMES) {
            test(`overflow-${theme}-${width}`, async ({ page }) => {
                await page.setViewportSize({ width, height: 900 });
                await openArticle(page, theme);

                const result = await page.evaluate(() => {
                    const doc = document.documentElement;
                    const limit = doc.clientWidth;
                    // Elements clipped by an ancestor overflow container (horizontal scrolling of code blocks, cards within
                    // long URLs) are not considered 'page overflow': they scroll within the container and do not expand the document width.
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
            test.setTimeout(90_000);
            await page.setViewportSize({ width: 1440, height: 900 });
            await openArticle(page, theme);

            // Three scans:
            //  ·.post card-delivered article body (header + paper + share/copyright/related)
            //  ·.toc.post-toc card-delivered TOC box
            //  · document includes shared Header/Footer "⌘K"/Footer legacy issues → log only
            const postScope = await runAxe(page, ".post");
            const tocScope = await runAxe(page, ".toc.post-toc");
            const docScope = await runAxe(page);

            await test.info().attach(`axe-${theme}-1440.json`, {
                body: JSON.stringify(
                    { post: postScope, toc: tocScope, document: docScope },
                    null,
                    2,
                ),
                contentType: "application/json",
            });
            const axeDir = path.join(process.cwd(), "test-results", "axe-article");
            if (!existsSync(axeDir)) mkdirSync(axeDir, { recursive: true });
            writeFileSync(
                path.join(axeDir, `${theme}-1440.json`),
                JSON.stringify({ post: postScope, toc: tocScope, document: docScope }, null, 2),
            );

            const seriousOf = (result: { violations: AxeViolation[] }) =>
                result.violations.filter((v) => v.impact === "serious" || v.impact === "critical");

            for (const [label, result] of [
                ["article body .post", postScope],
                ["TOC .toc", tocScope],
                ["whole page document", docScope],
            ] as const) {
                console.log(
                    `[axe] ${theme}@1440 ${label}: serious/critical=${seriousOf(result).length} moderate=${result.violations.filter((v) => v.impact === "moderate").length} minor=${result.violations.filter((v) => v.impact === "minor").length} incomplete=${result.incomplete.length}`,
                );
                for (const v of [...result.violations, ...result.incomplete])
                    console.log(`[axe]   ${v.impact} ${v.id} × ${v.nodes.length} — ${v.help}`);
            }

            for (const [label, result] of [
                ["article body .post", postScope],
                ["TOC .toc", tocScope],
            ] as const) {
                expect(
                    seriousOf(result).map((v) => `${v.id} (${v.nodes.length} node(s))`),
                    `serious/critical axe violations in ${label} at ${theme}`,
                ).toEqual([]);
                expect(
                    result.incomplete.map((v) => `${v.id} (${v.nodes.length} node(s))`),
                    `axe could not finish on ${label} at ${theme}`,
                ).toEqual([]);
            }
        });
    }
});

/* ───────────────────────── 5. Keyboard ───────────────────────── */

type RingProbe = {
    tag: string;
    label: string;
    scope: "post" | "toc" | "chrome";
    ring: { style: string; width: string; color: string } | null;
};

const ringProbe = (): RingProbe => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return { tag: "none", label: "", scope: "chrome", ring: null };
    const style = getComputedStyle(el);
    const width = parseFloat(style.outlineWidth);
    const visible = style.outlineStyle !== "none" && width >= 2;
    return {
        tag: el.tagName.toLowerCase(),
        label: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40),
        scope: el.closest(".post") ? "post" : el.closest(".toc.post-toc") ? "toc" : "chrome",
        ring: visible
            ? { style: style.outlineStyle, width: style.outlineWidth, color: style.outlineColor }
            : null,
    };
};

test("Tab order + focus ring", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await openArticle(page, "light");
    // pagefind search trigger is lazy-loaded: the placeholder button is replaced by the real
    // button on upgrade. Finish the upgrade before snapshotting, otherwise Tab triggers the swap
    // mid-sequence, detaches the tracked node, and the new button has no data-kbd index.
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

    // #back-to-top is focusable only after scroll threshold: enumerate at bottom first,
    // otherwise it appears mid-Tab sequence, becoming an unenumerated target. Enumerate, scroll up, then start Tabbing.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);

    const expected = await page.evaluate(() => {
        // summary is a native browser tab stop (expansion toggle for <details>), not in a/button/input,
        // missing it will cause all subsequent step numbers to be misaligned.
        const selector = "a[href], button, input, select, textarea, summary, [tabindex]";
        const nodes = [...document.querySelectorAll<HTMLElement>(selector)].filter(
            (node) =>
                ((node as HTMLElement & { checkVisibility?: (o?: object) => boolean })
                    .checkVisibility
                    ? (
                          node as HTMLElement & { checkVisibility: (o?: object) => boolean }
                      ).checkVisibility({ checkVisibilityCSS: true })
                    : node.offsetParent !== null || node.getClientRects().length > 0) &&
                !node.hasAttribute("disabled") &&
                node.tabIndex >= 0 &&
                node.getAttribute("aria-hidden") !== "true" &&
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
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    expect(expected.length, "focusable elements").toBeGreaterThan(30);

    const visited: string[] = [];
    const ringProblems: string[] = [];
    const ringSamples: RingProbe[] = [];
    const chromeSamples: RingProbe[] = [];
    const colorOffenders: string[] = [];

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
        if (probe.scope === "chrome") {
            if (chromeSamples.length < 6) chromeSamples.push(probe);
            continue;
        }
        if (ringSamples.length < 8) ringSamples.push(probe);
        if (probe.ring.color !== ringToken) {
            colorOffenders.push(`${probe.scope} ${probe.tag} "${probe.label}" ${probe.ring.color}`);
        }
    }

    const unreachable = expected.filter((entry) => !visited.includes(entry.i));
    console.log(
        `[kbd] visited=${visited.length}/${expected.length} unreachable=${JSON.stringify(
            unreachable.map((entry) => `${entry.i}:${entry.tag}.${entry.cls} "${entry.text}"`),
        )}`,
    );
    console.log(
        `[kbd] in-page focus rings samples=${ringSamples.length} color deviations=${colorOffenders.length} | chrome (shared Header/Footer) samples=${chromeSamples
            .map((sample) => `${sample.tag}:${sample.ring?.color}`)
            .join(", ")}`,
    );

    expect(ringProblems, "each focused element must have ≥2px focus ring").toEqual([]);
    expect(
        colorOffenders,
        "page content (.post /.toc) focus ring color must = --color-ring-focus",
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
});

/* ───────────────────────── 5b. Back to Top (F-27) ───────────────────────── */

test("Back to Top: native button, focusable, aria-label from i18n", async ({ page }) => {
    await page.goto(ARTICLE, { waitUntil: "load" });
    const button = page.locator("#back-to-top");
    await expect(button).toHaveCount(1);

    // Button is visibility:hidden before threshold; scroll deep into page to make it focusable
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(button).toHaveClass(/active/);
    await expect(button).toBeVisible();

    const meta = await button.evaluate((el) => ({
        tag: el.tagName,
        type: el.getAttribute("type"),
        label: el.getAttribute("aria-label"),
    }));
    expect(meta.tag).toBe("BUTTON");
    expect(meta.type).toBe("button");
    expect(meta.label).toBe("Back to top");

    await button.focus();
    await expect(button).toBeFocused();
});

test("Back to Top: keyboard Enter / Space triggers scroll to top", async ({ page }) => {
    await page.goto(ARTICLE, { waitUntil: "load" });
    const button = page.locator("#back-to-top");

    for (const key of ["Enter", "Space"] as const) {
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await expect(button).toHaveClass(/active/);
        await expect(button).toBeVisible();
        await button.focus();
        await expect(button).toBeFocused();

        await page.keyboard.press(key);
        await expect
            .poll(() => page.evaluate(() => window.scrollY), {
                timeout: 8_000,
                message: `${key} should trigger a smooth scroll back to top`,
            })
            .toBeLessThan(2);
    }
});

test("Back to Top: aria-label is English on English pages", async ({ page }) => {
    // Content repository currently has no articles with lang: en, /en/article/* is empty; English blog list also renders BackToTop,
    // use /en/blog/1/ to verify path inference logic for the same component.
    await page.goto("/blog/1/", { waitUntil: "load" });
    const label = (await page.locator("#back-to-top").getAttribute("aria-label")) ?? "";
    expect(label).toBe("Back to top");
    expect(label).toMatch(/[A-Za-z]/);
    expect(label).not.toMatch(/[\u4e00-\u9fff]/);
});

/* ───────────────────────── 6. reduced-motion ───────────────────────── */

test.describe("prefers-reduced-motion", () => {
    test.use({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });

    test("0 animation / displacement <0.5px", async ({ page }) => {
        await page.goto(ARTICLE, { waitUntil: "load" });
        await page.evaluate(async () => {
            await document.fonts.ready;
        });

        const selector =
            ".post-masthead, .post-sheet, .post-cover, .post-footer, .post-sheet .share-bar, .post-nav, .related-posts, .toc.post-toc";
        const snapshot = () =>
            page.evaluate(
                (sel) =>
                    [...document.querySelectorAll(sel)].map((el) => {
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

        const probes = await snapshot();
        await page.waitForTimeout(1500);
        const after = await snapshot();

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
    await page.goto(ARTICLE, { waitUntil: "load" });
    await page.waitForTimeout(2000);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cls = await page.evaluate(() => (window as any).__cls as number);
    console.log(`[cls] article @1440 = ${cls.toFixed(4)}`);
    expect(cls).toBeLessThanOrEqual(0.05);
});

/* ───────────────────────── 8. Zero extra requests in closed state ───────────────────────── */

test("Share overlay closed state: 0 extra network requests (QR code generated locally on click)", async ({
    page,
}) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.goto(ARTICLE, { waitUntil: "load" });
    await page.waitForTimeout(600);

    // QR code is no longer inlined in HTML (10.4KB per article); changed to await import("uqr") for local rendering when clicking "WeChat".
    // Criterion remains "Zero third-party QR services": any QR service request is a failure (local chunk is same-origin /_astro/*.js).
    // Same-origin is determined by page.url() origin: baseURL is 127.0.0.1, only excluding localhost would cause same-origin
    // chunks containing "qr" hashes (e.g., feature.DkFqrIlh.js) to be misidentified as third-party services.
    const origin = new URL(page.url()).origin;
    // Random cover URL query must not be classified as a QR request (deterministic guard; the
    // build-time random suffix makes the live requests check fail only ~1% of builds).
    expect(
        isThirdPartyQrRequest("https://pic-api.marxchou.com/api/random?ncXQRHQSzC", origin),
        "random cover image query containing qr is not a QR request",
    ).toBe(false);
    expect(
        isThirdPartyQrRequest("https://api.qrserver.com/v1/create-qr-code/?data=x", origin),
        "known QR service hostname must still match",
    ).toBe(true);
    expect(
        isThirdPartyQrRequest("https://chart.googleapis.com/chart?cht=qr", origin),
        "known QR service hostname must still match",
    ).toBe(true);
    expect(
        isThirdPartyQrRequest("https://example.com/static/qrcode.png", origin),
        "third-party path containing qrcode must still match",
    ).toBe(true);
    const qrRequests = requests.filter((url) => isThirdPartyQrRequest(url, origin));
    expect(
        qrRequests,
        "share QR must be generated locally, no third-party QR service requests",
    ).toEqual([]);

    // WeChat overlay closed by default: aria-hidden, and visually fully transparent (opacity:0 is not hidden; measured here)
    const pop = page.locator(".share-wechat-wrap .share-pop").first();
    if ((await pop.count()) > 0) {
        await expect(pop).toHaveAttribute("aria-hidden", "true");
        const style = await pop.evaluate((el) => {
            const computed = getComputedStyle(el as HTMLElement);
            return { opacity: Number(computed.opacity), pointerEvents: computed.pointerEvents };
        });
        expect(style.opacity, "QR overlay must be transparent before click").toBe(0);
        expect(style.pointerEvents, "overlay must not capture mouse events before click").toBe(
            "none",
        );

        // QR container in closed state must be empty: HTML no longer carries QR path data
        const qrItems = await pop
            .locator("[data-share-qr]")
            .evaluateAll((nodes) => nodes.map((node) => node.childElementCount));
        expect(qrItems, "closed state HTML must not inline QR").toEqual(qrItems.map(() => 0));
    }

    // External share links are written into href during build (works without JS)
    const hrefs = await page.$$eval(".share-icon[data-share-platform]", (nodes) =>
        nodes.map((node) => node.getAttribute("href") ?? ""),
    );
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(href.startsWith("http")).toBe(true);

    console.log(`[share] ${requests.length} requests while closed, 0 third-party QR related`);
});

test("Logo sprite: icons use /icons.svg and all resolve to graphics (no missing images)", async ({
    page,
}) => {
    const spriteRequests: { url: string; status: number }[] = [];
    page.on("response", (response) => {
        if (response.url().includes("/icons.svg")) {
            spriteRequests.push({ url: response.url(), status: response.status() });
        }
    });

    await page.goto(ARTICLE, { waitUntil: "load" });
    await page.waitForTimeout(800);

    // preload exists in head; actual request must be 200 (404 causes all icons to silently disappear)
    expect(spriteRequests.length, "post page must request /icons.svg once").toBeGreaterThan(0);
    for (const req of spriteRequests) expect(req.status, req.url).toBe(200);
    expect(spriteRequests[0].url, "sprite URL must include content hash query string").toMatch(
        /\?v=[0-9a-f]{8}#?/,
    );

    const report = await page.evaluate(async () => {
        const spriteHref = document
            .querySelector('link[rel="preload"][as="image"]')
            ?.getAttribute("href");
        const doc = await fetch(spriteHref ?? "/icons.svg").then((r) => r.text());
        const ids = new Set([...doc.matchAll(/<g id="([^"]+)"/g)].map((m) => m[1]));
        const uses = [...document.querySelectorAll("svg > use")]
            .map((u) => u.getAttribute("href") ?? "")
            // Only count cross-document sprite references; inline fallback icons (logos:telegram / mingcute:github-line)
            // Self-contained `<use href="#...">` is not a sprite missing image and should not be misidentified.
            .filter((href) => href.includes("/icons.svg"));
        const missing: string[] = [];
        const invisible: string[] = [];
        let zeroBox = 0;
        for (const href of uses) {
            const id = href.split("#")[1] ?? "";
            if (!ids.has(id)) missing.push(id);
            const use = document.querySelector(`use[href="${CSS.escape(href)}"]`);
            // Icons in theme switcher / share drawer are hidden by default; zero size is expected; only visible icons require non-zero size.
            if (use && !use.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) {
                invisible.push(id);
                continue;
            }
            const box = use?.getBoundingClientRect();
            if (!box || box.width < 1 || box.height < 1) zeroBox++;
        }
        return { total: uses.length, missing, zeroBox, invisible, spriteG: ids.size };
    });

    console.log(
        `[sprite] ${report.total} <use> instances, ${report.spriteG} <g> in the sprite, missing id ${report.missing.length}, zero size ${report.zeroBox} (hidden ${report.invisible.length})`,
    );
    expect(report.total, "post page icon instances should be > 20").toBeGreaterThan(20);
    expect(
        report.missing,
        "all <use> ids must exist in sprite (one missing = one missing icon)",
    ).toEqual([]);
    expect(report.zeroBox, "all icons must render non-zero size").toBe(0);
});

/* ───────────────────────── D-0082 · TOC build artifact ───────────────────────── */
test("D-0082: TOC is written into the build artifact", async () => {
    expect(existsSync(ARTICLE_FILE), `missing build artifact ${ARTICLE_FILE}`).toBe(true);
    const html = readFileSync(ARTICLE_FILE, "utf8");

    // Structure: TOC wrapper + list + at least 3 anchor links (tocbot only enhances, does not do initial render)
    expect(html).toContain('class="toc post-toc"');
    expect(html).toContain('class="toc-list"');
    const links = [...html.matchAll(/<a href="#([^"]+)" class="toc-link"/g)].map((m) => m[1]);
    expect(links.length, "build artifact directory entry count").toBeGreaterThanOrEqual(3);

    // Every TOC anchor must have a matching id in the body
    const missing = links.filter((slug) => !html.includes(`id="${slug}"`));
    expect(missing, "TOC anchors missing corresponding heading ids in content").toEqual([]);

    // TOC title also at build time (no JS dependency)
    expect(html).toMatch(/class="post-toc__title">Contents/);

    const nested = (html.match(/class="toc-list-item is-collapsible"/g) ?? []).length;
    console.log(
        `[toc] build output: ${links.length} TOC anchors, ${nested} collapsible top-level items, 0 missing ids`,
    );
});

test("TOC links navigable (1440, after tocbot takes over)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openArticle(page, "light");

    const firstTocLink = page.locator(".toc.post-toc .toc-link").first();
    await expect(firstTocLink).toBeVisible();
    const hash = await firstTocLink.getAttribute("href");
    expect(hash).toMatch(/^#.+/);

    await firstTocLink.click();
    // tocbot's `scrollSmoothDuration` is 420ms; rAF stability probe in some headless
    // runs never sees two consecutive frames with same value (scrollY repeatedly micro-adjusted by smooth scroll / scroll anchoring)
    // Fixed wait of 900ms covers 420ms + 420ms backfill window, then measure landing point.
    await page.waitForTimeout(900);

    const target = await page.evaluate((selector) => {
        const el = document.querySelector(selector);
        return el ? el.getBoundingClientRect().top : null;
    }, hash ?? "#");

    expect(target, `anchor ${hash} Target does not exist.`).not.toBeNull();
    // tocbot scrollSmoothOffset is -100px; heading landing point = fixed header height + offset
    // Criterion: "below header, and not more than header + 160px" — not covered by header, not too far down.
    const headerHeight = await page.evaluate(
        () => document.querySelector("header")?.getBoundingClientRect().height ?? 0,
    );
    expect(
        target as number,
        "After clicking the directory, title must be placed below the fixed page header.",
    ).toBeGreaterThan(headerHeight);
    expect(
        target as number,
        "Clicking a TOC link scrolls the heading near the viewport top",
    ).toBeLessThan(headerHeight + 160);
    // location.hash percent-encodes Chinese anchors, normalize decoding before compare
    expect(await page.evaluate(() => decodeURIComponent(location.hash))).toBe(
        decodeURIComponent(hash ?? ""),
    );
    console.log(
        `[toc] click ${hash} → heading top=${(target as number).toFixed(1)}px (header ${headerHeight.toFixed(1)}px)`,
    );
});

test.describe("No JS: TOC still renders and navigable (D-0082)", () => {
    test.use({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });

    test("TOC visible + anchor navigation works", async ({ page }) => {
        const response = await page.goto(ARTICLE, { waitUntil: "load" });
        expect(response?.status()).toBe(200);

        const toc = page.locator(".toc.post-toc");
        await expect(toc).toBeVisible();
        await expect(page.locator(".toc.post-toc .post-toc__title")).toHaveText(/Contents/);

        const links = page.locator(".toc.post-toc .toc-link");
        const count = await links.count();
        expect(count, "Directory entries without JS.").toBeGreaterThanOrEqual(3);

        const href = await links.nth(1).getAttribute("href");
        expect(href).toMatch(/^#.+/);
        await links.nth(1).click();
        await page.waitForTimeout(300);

        const target = await page.evaluate((selector) => {
            const el = document.querySelector(selector);
            return el ? el.getBoundingClientRect().top : null;
        }, href ?? "#");
        expect(target).not.toBeNull();
        expect(Math.abs(target as number)).toBeLessThan(160);
        console.log(`[toc] no-js: ${count} TOC links, clicking ${href} hits the heading`);
    });
});

/* ───────────────────── M6-3 · Mobile TOC Drawer (390) ───────────────────── */

test.describe("M6-3: Mobile TOC drawer", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("Static TOC card hidden + drawer closes on Esc with focus restore", async ({ page }) => {
        await page.goto(ARTICLE, { waitUntil: "load" });
        await page.waitForTimeout(400);

        // 390: Right-column static TOC card no longer occupies space (otherwise same TOC appears twice on narrow)
        const tocBox = await page.evaluate(() => {
            const toc = document.querySelector(".toc.post-toc");
            if (!toc) return null;
            const rect = toc.getBoundingClientRect();
            const style = getComputedStyle(toc);
            return {
                w: Math.round(rect.width),
                h: Math.round(rect.height),
                display: style.display,
                visibility: style.visibility,
            };
        });
        expect(tocBox, "Directory node must remain in HTML (build-time render).").not.toBeNull();
        expect(
            tocBox!.w === 0 || tocBox!.display === "none" || tocBox!.visibility === "hidden",
            `Mobile static directory card must be invisible, verified. ${JSON.stringify(tocBox)}`,
        ).toBe(true);

        const trigger = page.locator(".post-toc-trigger");
        await expect(trigger).toBeVisible();
        await expect(trigger).toHaveAttribute("popovertarget", "post-toc-drawer");
        expect((await trigger.innerText()).trim().length).toBeGreaterThan(0);

        await trigger.click();
        await page.waitForTimeout(250);
        const isOpen = () =>
            page.evaluate(
                () => document.getElementById("post-toc-drawer")?.matches(":popover-open") ?? false,
            );
        expect(await isOpen(), "After clicking «Directory», drawer must open.").toBe(true);

        const drawerLinks = page.locator("#post-toc-drawer .toc-link");
        const linkCount = await drawerLinks.count();
        expect(linkCount, "Drawer directory entries").toBeGreaterThanOrEqual(3);

        // Drawer must slide out from right edge (not centered modal)
        const drawerBox = await page.evaluate(() => {
            const el = document.getElementById("post-toc-drawer");
            if (!el) return null;
            const rect = el.getBoundingClientRect();
            return {
                x: Math.round(rect.x),
                right: Math.round(rect.right),
                clientWidth: document.documentElement.clientWidth,
            };
        });
        expect(drawerBox).not.toBeNull();
        expect(drawerBox!.x, "Drawer left edge must reserve mask space").toBeGreaterThan(0);
        // headless Chromium uses classic scrollbar (15px): drawer aligns to "available viewport" right edge, not clientWidth
        // Right edge — delta is 0 on real device with overlay scrollbar; here relax to 16px per scrollbar width.
        expect(
            drawerBox!.clientWidth - drawerBox!.right,
            "Drawer must align to right edge",
        ).toBeLessThanOrEqual(16);

        await page.keyboard.press("Escape");
        await page.waitForTimeout(250);
        expect(await isOpen(), "Esc must close drawer").toBe(false);
        const focused = await page.evaluate(() => document.activeElement?.className ?? "");
        expect(focused, "Focus must return to trigger button on close").toContain(
            "post-toc-trigger",
        );

        // Click backdrop (empty space left of drawer) light-dismiss
        await trigger.click();
        await page.waitForTimeout(200);
        await page.mouse.click(6, 420);
        await page.waitForTimeout(250);
        expect(await isOpen(), "Clicking mask must close drawer").toBe(false);

        console.log(
            `[toc] mobile drawer: ${linkCount} TOC links, x=${drawerBox!.x}, closes on Esc/backdrop + focus restored`,
        );
    });
});

test.describe("No JS: Mobile TOC drawer still works (declarative popover)", () => {
    test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

    test("Drawer opens + anchor navigation works", async ({ page }) => {
        const response = await page.goto(ARTICLE, { waitUntil: "load" });
        expect(response?.status()).toBe(200);

        const trigger = page.locator(".post-toc-trigger");
        await expect(trigger).toBeVisible();
        await trigger.click();
        await page.waitForTimeout(400);

        const links = page.locator("#post-toc-drawer .toc-link");
        const count = await links.count();
        expect(count, "Drawer directory entries without JS").toBeGreaterThanOrEqual(3);

        const href = await links.nth(1).getAttribute("href");
        expect(href).toMatch(/^#.+/);
        await links.nth(1).click();
        await page.waitForTimeout(400);

        const target = await page.evaluate(
            (selector) => document.querySelector(selector)?.getBoundingClientRect().top ?? null,
            href ?? "#",
        );
        expect(target, "Clicking TOC without JS must jump to heading").not.toBeNull();
        expect(Math.abs(target as number)).toBeLessThan(160);
        console.log(`[toc] mobile no-js: ${count} TOC links, clicking ${href} → top=${target}`);
    });
});

/* ───────────────────────── D-0089 · Reading Progress ───────────────────────── */

test("D-0089: Reading progress bar advances on scroll", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(ARTICLE, { waitUntil: "load" });
    await page.waitForTimeout(400);

    const readScale = () =>
        page.evaluate(() => {
            const bar = document.querySelector(".reading-progress") as HTMLElement | null;
            if (!bar) return null;
            const transform = getComputedStyle(bar).transform;
            if (transform === "none") return 0;
            const match = transform.match(/matrix\(([^)]+)\)/);
            return match ? Number(match[1].split(",")[0]) : 0;
        });

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    const atTop = await readScale();
    expect(atTop).not.toBeNull();
    expect(atTop as number).toBeLessThan(0.1);

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.5));
    await page.waitForTimeout(500);
    const mid = await readScale();
    expect(mid as number, "Progress bar should advance at halfway scroll").toBeGreaterThan(0.1);
    expect(mid as number).toBeLessThanOrEqual(1);

    console.log(`[progress] scaleX: top=${atTop} mid=${mid}`);
});

/* ───────────────────────── D-0090 · View Count ───────────────────────── */

test("D-0090: View count placeholder with data-path", async ({ page }) => {
    await page.goto(ARTICLE, { waitUntil: "load" });
    const counter = page.locator('.waline-pageview-count[data-path="/article/bitwarden/"]');
    await expect(counter).toHaveCount(1);
    // Shows "—" on entry; number backfilled by Waline API (not waited in static assertion)
    expect((await counter.textContent())?.trim().length).toBeGreaterThan(0);
});

/* ───────────────────────── Share / Copyright / Related Three Blocks ───────────────────────── */

test("Share / Copyright / Related three blocks present (both viewports)", async ({ page }) => {
    for (const width of [390, 1440] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(ARTICLE, { waitUntil: "load" });

        const share = page.locator(".post-share");
        const license = page.locator(".post-license");
        const related = page.locator(".related-posts");

        await expect(share, `share @${width}`).toHaveCount(1);
        await expect(license, `license @${width}`).toHaveCount(1);
        await expect(related, `related @${width}`).toHaveCount(1);

        await expect(share).toBeVisible();
        await expect(license).toBeVisible();
        await expect(related).toBeVisible();
        await expect(page.locator(".related-posts-item").first()).toBeVisible();

        // Related posts cards link to internal pages
        const href = await page.locator(".related-posts-link").first().getAttribute("href");
        expect(href).toMatch(/^\/article\//);
    }
});

/* ───────────────────────── Evidence screenshots (skipped by default) ───────────────────────── */

test.describe("evidence screenshots", () => {
    test.skip(process.env.ARTICLE_SHOTS !== "1", "set ARTICLE_SHOTS=1 to capture");

    const shot = async (page: Page, file: string) => {
        if (!existsSync(EVIDENCE_DIR)) mkdirSync(EVIDENCE_DIR, { recursive: true });
        const target = path.join(EVIDENCE_DIR, file);
        await page.screenshot({ path: target, fullPage: true, animations: "disabled" });
        console.log(`[shot] ${target}`);
        expect(existsSync(target)).toBe(true);
        return target;
    };

    const blockShot = async (page: Page, selector: string, file: string) => {
        if (!existsSync(EVIDENCE_DIR)) mkdirSync(EVIDENCE_DIR, { recursive: true });
        const target = path.join(EVIDENCE_DIR, file);
        await page.locator(selector).first().scrollIntoViewIfNeeded();
        await page.waitForTimeout(150);
        await page.locator(selector).first().screenshot({ path: target, animations: "disabled" });
        console.log(`[shot] ${target}`);
        expect(existsSync(target)).toBe(true);
        return target;
    };

    for (const theme of THEMES) {
        for (const width of [390, 1440] as const) {
            test(`full-${theme}-${width}`, async ({ page }) => {
                test.setTimeout(120_000);
                await page.setViewportSize({ width, height: 900 });
                await openArticle(page, theme);
                // Scroll once to trigger lazy images, then back to top
                await page.evaluate(async () => {
                    const step = window.innerHeight;
                    for (let y = 0; y < document.body.scrollHeight; y += step) {
                        window.scrollTo(0, y);
                        await new Promise((resolve) => setTimeout(resolve, 60));
                    }
                    window.scrollTo(0, 0);
                });
                await page.waitForTimeout(300);
                await shot(page, `article-${theme}-${width}.png`);

                await blockShot(page, ".post-share", `share-${theme}-${width}.png`);
                await blockShot(page, ".post-license", `license-${theme}-${width}.png`);
                await blockShot(page, ".related-posts", `related-${theme}-${width}.png`);
                if (width === 1440)
                    await blockShot(page, ".toc.post-toc", `toc-${theme}-${width}.png`);

                // Article hero (title + meta + cover)
                await blockShot(page, ".post-masthead", `masthead-${theme}-${width}.png`);
            });
        }
    }
});

test("features[] drives chart / markmap / plantuml renderer mounting", async ({ page }) => {
    await page.goto("/article/blog-feature-demo/", { waitUntil: "load" });
    expect(await page.locator(".plantuml-diagram").count()).toBeGreaterThan(0);

    const chart = page.locator(".chart-container").first();
    await chart.waitFor({ state: "attached" });
    await expect
        .poll(() => chart.evaluate((el) => Boolean((el as any).__chartInit)), { timeout: 15000 })
        .toBe(true);

    const markmap = page.locator(".markmap-container").first();
    await markmap.waitFor({ state: "attached" });
    await expect
        .poll(() => markmap.evaluate((el) => Boolean((el as any).__markmapInit)), {
            timeout: 15000,
        })
        .toBe(true);
});

test("Regular article pages do not mount chart / markmap / reveal renderers (regression)", async ({
    page,
}) => {
    await page.goto("/article/bitwarden/", { waitUntil: "load" });
    await expect(page.locator(".chart-container")).toHaveCount(0);
    await expect(page.locator(".markmap-container")).toHaveCount(0);
    await expect(page.locator(".reveal-wrapper")).toHaveCount(0);
});

/**
 * Math resources loaded by feature: body has 0 formulas, pages declaring [mermaid, mathjax] in frontmatter
 * mathjax must not pull in KaTeX CSS. Precondition: the sampled local article does not declare katex; if changed to declare, assertion invalid.
 */
test("Math resources loaded by feature (expressive-code does not pull KaTeX CSS)", async ({
    page,
}) => {
    const requests: string[] = [];
    page.on("request", (req) => requests.push(req.url()));
    const response = await page.goto("/article/expressive-code/", { waitUntil: "load" });
    expect(response?.status(), "GET /article/expressive-code/").toBe(200);

    const mathjax = requests.filter((u) => /mathjax/i.test(u));
    const katexCss = requests.filter((u) => /katex\.min\.css/i.test(u));
    expect(katexCss, "Articles declaring mathjax must not load KaTeX CSS").toEqual([]);
    expect(mathjax, "Posts declaring mathjax should load MathJax").toHaveLength(1);
});

test('Expiration warning uses dictionary copy, no hard-coded "Expiration warning:"', async () => {
    const html = readFileSync(
        path.join(process.cwd(), "dist/article/bitwarden/index.html"),
        "utf8",
    );
    expect(html).toContain("post-stale");
    expect(html).toContain("may be outdated");
    expect(html).not.toContain("Expiration warning");
    expect(html).not.toContain("article.staleWarning");
});
