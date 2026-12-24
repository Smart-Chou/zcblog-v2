import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * P-06 Essays / P-07 Kudos acceptance (M2-6b)
 *
 * Coverage (page-level criteria for `19-m2-plan.md` §3.0 + card-specific):
 *  1. Route 200: `/talks/`, `/en/talks/`, `/donate/`, `/en/donate/`
 * 2. Exactly 1 <h1>; title hierarchy doesn't skip (both pages, dual languages)
 *  3. light/dark × 390/768/1440: no horizontal overflow
 *  4. axe (wcag2a/aa + wcag21a/aa + wcag22aa): page main serious=0 critical=0 incomplete=0 (dual theme)
 * 5. Keyboard: Tab enters page body; focusable elements in shell have ≥2px focus ring, color = --color-ring-focus
 *  6. prefers-reduced-motion: 0 running animations, block displacement <0.5px
 * 7. Page-level CLS (2s after load) ≤ 0.05 @1440 / 390.
 *  8. Contract:
 *  · Essays — card count = adapter total; external links use target="_blank" + rel="noopener"; images include dimensions
 *  · Support — payment method count = injected count and each QR code has alt/src; zero empty src in page
 *  9. Empty state / error state: Assert using real build artifacts (`PUBLIC_TALKS_STATE` / `PUBLIC_DONATE_STATE`),
 *  proving "data missing/corrupted → still 200" is not a mock, but the same build chain
 * 10. 6 evidence screenshots (two pages × light/dark 1440 + light 390)
 */

const ROOT = process.cwd();
const AXE_SOURCE = readFileSync(path.join(ROOT, "node_modules/axe-core/axe.min.js"), "utf8");

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [390, 768, 1440] as const;
type Theme = (typeof THEMES)[number];

const TALKS = { key: "talks", url: "/talks/", en: "/en/talks/", shell: ".talks" } as const;
const DONATE = { key: "donate", url: "/donate/", en: "/en/donate/", shell: ".donations" } as const;
const PAGES = [TALKS, DONATE] as const;

const EVIDENCE_DIR =
    process.env.TALKS_DONATE_EVIDENCE_DIR ??
    path.resolve(ROOT, "docs/governance/_reviews/talks-donate");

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
    // Theme switching triggers color / background-color transitions on elements (max --duration-slow 350ms).
    // During transition, getComputedStyle returns the **interpolated intermediate color**; axe calculates contrast against that intermediate color →
    // False red (observed occasional 2.89 / 1.5 for "light bg dark text / dark bg light text" color mixing). Wait until transition settles before testing.
    await page.waitForTimeout(420);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

/* ───────────────────────── 1. Routing + State Properties ───────────────────────── */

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

    test("Both pages share Chinese/English source: status and counts match", async ({ page }) => {
        const read = async (url: string, shell: string, attrs: string[]) => {
            await page.goto(url, { waitUntil: "load" });
            const out: Record<string, string | null> = {};
            for (const attr of attrs) out[attr] = await page.locator(shell).getAttribute(attr);
            return out;
        };
        const talksZh = await read(TALKS.url, TALKS.shell, [
            "data-talks-status",
            "data-talks-total",
        ]);
        const talksEn = await read(TALKS.en, TALKS.shell, [
            "data-talks-status",
            "data-talks-total",
        ]);
        expect(talksZh["data-talks-total"]).toBe(talksEn["data-talks-total"]);
        expect(talksZh["data-talks-status"]).toBe("ok");

        const donateZh = await read(DONATE.url, DONATE.shell, [
            "data-donate-status",
            "data-donate-total",
            "data-donate-accounts",
        ]);
        const donateEn = await read(DONATE.en, DONATE.shell, [
            "data-donate-status",
            "data-donate-total",
            "data-donate-accounts",
        ]);
        expect(donateZh).toEqual(donateEn);
        expect(donateZh["data-donate-accounts"]).toBe("3");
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
                    inShell: [...root.querySelectorAll("h1")].length,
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
    test(`overflow ${page_.key}（light/dark × 390/768/1440）`, async ({ page }) => {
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

type AxeNode = { target: unknown[]; html: string; failureSummary?: string };
type AxeViolation = { id: string; impact: string | null; help: string; nodes: AxeNode[] };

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
                nodes: v.nodes.map((n) => ({
                    target: n.target,
                    html: n.html.slice(0, 200),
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

for (const page_ of PAGES) {
    test(`axe ${page_.key} (page body serious=0 / incomplete=0, dual theme)`, async ({ page }) => {
        test.setTimeout(120_000);
        const axeDir = path.join(ROOT, "test-results", "axe-talks-donate");
        if (!existsSync(axeDir)) mkdirSync(axeDir, { recursive: true });

        for (const theme of THEMES) {
            await page.setViewportSize({ width: 1440, height: 900 });
            await openPage(page, page_.url, theme);

            // Contrast is a static property: disable transitions/animations before measuring to avoid interpolated intermediate colors (see openPage comment).
            await page.addStyleTag({
                content:
                    "*, *::before, *::after { transition: none !important; animation: none !important; }",
            });

            const shell = await runAxe(page, page_.shell);
            const doc = await runAxe(page);

            writeFileSync(
                path.join(axeDir, `${page_.key}-${theme}.json`),
                JSON.stringify({ shell, document: doc }, null, 2),
            );

            const serious = (r: { violations: AxeViolation[] }) =>
                r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
            console.log(
                `[axe] ${page_.key} ${theme}@1440 page body: serious=${serious(shell).length} incomplete=${shell.incomplete.length} | document: serious=${serious(doc).length} incomplete=${doc.incomplete.length} (shared chrome backlog is record-only)`,
            );
            for (const v of [...shell.violations, ...shell.incomplete]) {
                console.log(`[axe]   ${v.impact} ${v.id} × ${v.nodes.length} — ${v.help}`);
                for (const node of v.nodes.slice(0, 3)) console.log(`[axe]     ${node.html}`);
            }

            expect(
                serious(shell).map((v) => `${v.id} (${v.nodes.length} node(s))`),
                `${page_.key}: serious/critical axe violations at ${theme}`,
            ).toEqual([]);
            expect(
                shell.incomplete.map((v) => `${v.id} (${v.nodes.length} node(s))`),
                `${page_.key}: axe could not finish at ${theme}`,
            ).toEqual([]);
        }
    });
}

/* ───────────────────────── 5. Keyboard / Focus Ring ───────────────────────── */

test("Tab order + focus ring ≥2px and = --color-ring-focus (both pages)", async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1440, height: 900 });

    for (const page_ of PAGES) {
        await openPage(page, page_.url, "light");
        await page
            .waitForFunction(
                () => {
                    const el = document.querySelector("pagefind-modal-trigger");
                    return !el || el.matches(":defined");
                },
                undefined,
                { timeout: 5000 },
            )
            .catch(() => undefined);
        await page.waitForTimeout(200);

        const ringToken = await page.evaluate(() => {
            const probe = document.createElement("span");
            probe.style.outlineColor = "var(--color-ring-focus)";
            document.body.append(probe);
            const value = getComputedStyle(probe).outlineColor;
            probe.remove();
            return value;
        });

        const focusables = await page.evaluate(
            (sel) =>
                [...document.querySelectorAll(`${sel} a[href], ${sel} button, ${sel} [tabindex]`)]
                    .filter(
                        (node) =>
                            ((node as HTMLElement & { checkVisibility?: (o?: object) => boolean })
                                .checkVisibility
                                ? (
                                      node as HTMLElement & {
                                          checkVisibility: (o?: object) => boolean;
                                      }
                                  ).checkVisibility({ checkVisibilityCSS: true })
                                : node.getClientRects().length > 0) &&
                            !node.hasAttribute("disabled") &&
                            (node as HTMLElement).tabIndex >= 0,
                    )
                    .map(
                        (node) =>
                            `${node.tagName.toLowerCase()}.${String(node.className).slice(0, 40)}`,
                    ),
            page_.shell,
        );
        const minFocusables = page_.key === "talks" ? 5 : 1;
        expect(
            focusables.length,
            `${page_.key}: focusable elements in page main`,
        ).toBeGreaterThanOrEqual(minFocusables);

        const visited: string[] = [];
        const problems: string[] = [];
        let entered = false;
        for (let step = 0; step < 400 && visited.length < 60; step += 1) {
            await page.keyboard.press("Tab");
            const probe = await page.evaluate((sel) => {
                const el = document.activeElement as HTMLElement | null;
                if (!el) return null;
                const style = getComputedStyle(el);
                return {
                    inShell: Boolean(el.closest(sel)),
                    tag: el.tagName.toLowerCase(),
                    text: (el.getAttribute("aria-label") ?? el.textContent ?? "")
                        .trim()
                        .slice(0, 30),
                    hasRing: style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2,
                    color: style.outlineColor,
                };
            }, page_.shell);
            if (!probe) break;
            if (!probe.inShell) {
                if (entered) break; // Exited page main (Header/Footer/after comments)
                continue;
            }
            entered = true;
            visited.push(probe.text);
            if (!probe.hasRing)
                problems.push(`${page_.key}: ${probe.tag} "${probe.text}" has no ≥2px focus ring`);
            else if (probe.color !== ringToken)
                problems.push(
                    `${page_.key}: ${probe.tag} "${probe.text}" focus ring ${probe.color} ≠ ${ringToken}`,
                );
        }

        console.log(
            `[kbd] ${page_.key}: ${focusables.length} focusable elements in the shell, ${visited.length} checked one Tab at a time`,
        );
        expect(entered, `${page_.key}: Tab must reach main content`).toBe(true);
        expect(
            visited.length,
            `${page_.key}: must reach at least one content link`,
        ).toBeGreaterThanOrEqual(page_.key === "talks" ? 3 : 1);
        expect(problems, `${page_.key}: focus ring`).toEqual([]);
    }
});

/* ───────────────────────── 6. reduced-motion ───────────────────────── */

test.describe("prefers-reduced-motion", () => {
    test.use({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });

    test("0 running animations / displacement <0.5px (both pages)", async ({ page }) => {
        for (const page_ of PAGES) {
            await page.goto(page_.url, { waitUntil: "load" });
            await page.evaluate(async () => {
                await document.fonts.ready;
            });
            const selector = `${page_.shell} > *, ${page_.shell} .essay-card, ${page_.shell} .qr-card, ${page_.shell} .donator`;
            const snapshot = () =>
                page.evaluate(
                    (sel) =>
                        [...document.querySelectorAll(sel)].slice(0, 40).map((el) => {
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
            const before = await snapshot();
            await page.waitForTimeout(1200);
            const after = await snapshot();

            const running = await page.evaluate(() =>
                document
                    .getAnimations()
                    .filter((animation) => animation.playState === "running")
                    .map((animation) => animation.constructor.name),
            );
            expect(running, `${page_.key}: no running animations under reduced-motion`).toEqual([]);

            const drift: string[] = [];
            before.forEach((entry, index) => {
                const now = after[index];
                if (!now) return;
                for (const key of ["top", "left", "width", "height"] as const) {
                    if (Math.abs(entry[key] - now[key]) >= 0.5)
                        drift.push(`${page_.key} #${index}.${key} ${entry[key]} → ${now[key]}`);
                }
            });
            expect(drift, `${page_.key}: block displacement must be <0.5px`).toEqual([]);
            console.log(`[motion] ${page_.key}: ${before.length} probes, 0 animations, 0 movement`);
        }
    });
});

/* ───────────────────────── 7. CLS ───────────────────────── */

for (const page_ of PAGES) {
    for (const width of [1440, 390] as const) {
        test(`${page_.url} CLS ≤ 0.05 @${width} (2s after load)`, async ({ page }) => {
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

            await page.setViewportSize({ width, height: 900 });
            await page.goto(page_.url, { waitUntil: "load" });
            await page.waitForTimeout(2000);

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const cls = await page.evaluate(() => (window as any).__cls as number);
            console.log(`[cls] ${page_.url} @${width} = ${cls.toFixed(4)}`);
            expect(cls).toBeLessThanOrEqual(0.05);
        });
    }
}

/* ───────────────────────── 8. Essay Card Contract ───────────────────────── */

test("Essay contract: card count = adapter total / external link security attributes / images include dimensions and alt", async ({
    page,
}) => {
    await page.goto(TALKS.url, { waitUntil: "load" });
    const total = Number(await page.locator(TALKS.shell).getAttribute("data-talks-total"));
    expect(total, "adapter should read site notes").toBeGreaterThan(0);

    const rows = await page.evaluate((sel) => {
        return [...document.querySelectorAll(`${sel} .essay-card`)].map((card) => {
            const source = card.querySelector(".essay-card__source");
            return {
                id: card.getAttribute("data-talk-id") ?? "",
                text: (card.querySelector(".essay-card__text")?.textContent ?? "").trim(),
                tags: [...card.querySelectorAll(".essay-card__tag")].map((el) =>
                    (el.textContent ?? "").trim(),
                ),
                href: source?.getAttribute("href") ?? null,
                target: source?.getAttribute("target") ?? null,
                rel: source?.getAttribute("rel") ?? null,
                images: [...card.querySelectorAll(".essay-card__image")].map((img) => ({
                    src: img.getAttribute("src") ?? "",
                    alt: img.getAttribute("alt"),
                    width: img.getAttribute("width"),
                    height: img.getAttribute("height"),
                })),
            };
        });
    }, TALKS.shell);

    expect(rows).toHaveLength(total);
    const ids = rows.map((row) => row.id);
    expect(new Set(ids).size, "note IDs must be unique (anchor/dedup)").toBe(ids.length);

    for (const row of rows) {
        expect(row.text, "content cannot be empty").not.toBe("");
        expect(row.text.includes("#"), "topic tags removed from content").toBe(false);
        if (row.href !== null) {
            expect(row.href).toMatch(/^https?:\/\//);
            expect(row.target).toBe("_blank");
            expect(row.rel).toContain("noopener");
        }
        for (const image of row.images) {
            expect(image.src).toMatch(/^(https?:\/\/|\/assets\/)/);
            expect(image.alt, "images must have readable alt").toBeTruthy();
            expect(image.width, "images have explicit width (prevent CLS)").toBeTruthy();
            expect(image.height).toBeTruthy();
        }
    }
    console.log(
        `[cards] ${rows.length} talks, ${rows.reduce((sum, row) => sum + row.images.length, 0)} inline images, unique ids`,
    );
});

test("Post date: valid time remains formatted", async ({ page }) => {
    await page.goto(TALKS.url, { waitUntil: "load" });
    const dates = page.locator(`${TALKS.shell} .talks-timeline time[datetime]`);
    await expect(dates.first()).toBeVisible();

    const { datetime, text } = await dates.first().evaluate((element) => ({
        datetime: element.getAttribute("datetime"),
        text: element.textContent?.trim() ?? "",
    }));
    expect(datetime).toBeTruthy();
    expect(Number.isNaN(Date.parse(datetime ?? ""))).toBe(false);
    expect(text).not.toBe("");
    expect(text).not.toBe("Invalid Date");
    expect(text).not.toBe(datetime);
});

/* ───────────────────────── 9. Appreciation contract (including 'no render empty images') ───────────────────────── */

test("Appreciation contract: payment method = injection count, each QR code has src+alt, page 0 empty src", async ({
    page,
}) => {
    const response = await page.goto(DONATE.url, { waitUntil: "load" });
    expect(response?.status()).toBe(200);

    const accounts = Number(await page.locator(DONATE.shell).getAttribute("data-donate-accounts"));
    const total = Number(await page.locator(DONATE.shell).getAttribute("data-donate-total"));
    const status = await page.locator(DONATE.shell).getAttribute("data-donate-status");
    expect(accounts, "injection point has 3 payment methods").toBe(3);
    // M8-6-4: The 4 placeholder names (Zhang San / Li Si / Wu Ten / Zheng Eleven) in the ledger have been cleared according to acceptance → default build goes to real empty state
    // Here we no longer assume 'the ledger must have data', but assert on status branch (ok must have entries, empty must total=0)
    if (status === "ok") {
        expect(total, "ok state: ledger must actually have entries").toBeGreaterThan(0);
    } else {
        expect(status, "non-ok state can only be empty (ledger empty, no fabricated records)").toBe(
            "empty",
        );
        expect(total, "Empty state total must be 0").toBe(0);
        await expect(page.locator(`${DONATE.shell} [data-donate-empty]`)).toHaveCount(1);
    }

    const methods = await page.evaluate((sel) => {
        return [...document.querySelectorAll(`${sel} .qr-card`)].map((card) => {
            const img = card.querySelector("img");
            return {
                name: (card.querySelector(".qr-card__name")?.textContent ?? "").trim(),
                src: img?.getAttribute("src") ?? null,
                alt: img?.getAttribute("alt") ?? null,
                width: img?.getAttribute("width") ?? null,
                href: card.querySelector(".qr-card__action")?.getAttribute("href") ?? null,
            };
        });
    }, DONATE.shell);

    expect(methods).toHaveLength(accounts);
    for (const method of methods) {
        expect(method.name, "each method has a readable name").not.toBe("");
        if (method.src !== null) {
            expect(method.src).not.toBe("");
            expect(method.src).toMatch(/^(\/|https?:)/);
            expect(method.alt, "QR code alt describes purpose").toBeTruthy();
            expect(method.width).toBe("200");
        } else {
            // Methods without QR codes must be external links (PayPal), otherwise they are empty shell cards
            expect(method.href, "when no code image, must have http(s) target").toMatch(
                /^https?:\/\//,
            );
        }
    }

    const emptySrc = await page.evaluate(
        () =>
            [...document.querySelectorAll("img")].filter((img) => !img.getAttribute("src")).length,
    );
    expect(emptySrc, "entire page must not contain empty-src <img>").toBe(0);

    const donators = await page.locator(`${DONATE.shell} .donator`).count();
    expect(donators, "roster entry count = adapter total").toBe(total);
    console.log(`[donate] ${methods.length} methods / ${donators} supporters / 0 empty src`);
});

/* ───────────────────────── 9b. Icon Closed Set ───────────────────────── */

test("All icons from closed set: 0 fallback? in page body", async ({ page }) => {
    for (const page_ of PAGES) {
        await page.goto(page_.url, { waitUntil: "load" });
        const fallbacks = await page.evaluate(
            (sel) =>
                [...document.querySelectorAll(`${sel} .icon > span`)]
                    .map((el) => (el.textContent ?? "").trim())
                    .filter((text) => text === "?"),
            page_.shell,
        );
        expect(
            fallbacks,
            `${page_.key}: DynamicIcon renders? fallback when icon name not found`,
        ).toEqual([]);
    }
});

/* ───────────────── 9c. M8-6-4 Sponsorship Page Structure Contract (P4-01...P4-06) ───────────────── */

test("P4-01/02: Container properties complete, exactly one h1.donations-title#donate-title", async ({
    page,
}) => {
    const response = await page.goto(DONATE.url, { waitUntil: "load" });
    expect(response?.status()).toBe(200);

    await expect(page.locator("article.donations")).toHaveCount(1);
    for (const attr of [
        "data-donate-status",
        "data-donate-total",
        "data-donate-accounts",
        "data-donate-enabled",
    ]) {
        expect(
            await page.locator(DONATE.shell).getAttribute(attr),
            `missing ${attr}`,
        ).not.toBeNull();
    }

    // M8-6-4 replaces header with PageHero: h1 semantic class appended via titleClass, id passed via id prop →
    // Legacy contract selectors `h1.donations-title#donate-title` remain valid.
    await expect(page.locator("h1.donations-title#donate-title")).toHaveCount(1);
    await expect(page.locator(`${DONATE.shell} .page-hero__title`)).toHaveCount(1);
    await expect(page.locator(DONATE.shell)).toHaveAttribute("aria-labelledby", "donate-title");

    // Section headers use SectionHead (Payment Methods / Ledger / Contributors / Q&A); empty states use DataState.
    const heads = await page.locator(`${DONATE.shell} .section-head`).count();
    expect(heads, "all four section heads must be SectionHead").toBeGreaterThanOrEqual(4);
    expect(
        await page.locator(`${DONATE.shell} [data-donate-empty] .data-state`).count(),
        "empty state must be rendered by DataState",
    ).toBe(1);
});

test("P4-03: 3-column payment cards, QR codes have alt/src, PayPal external links use http(s)", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(DONATE.url, { waitUntil: "load" });

    const cards = await page.evaluate((sel) => {
        const root = document.querySelector(sel) as HTMLElement;
        return {
            tracks: getComputedStyle(root.querySelector(".donations-methods") as HTMLElement)
                .gridTemplateColumns.split(" ")
                .filter(Boolean).length,
            cards: [...root.querySelectorAll(".qr-card")].map((card) => {
                const img = card.querySelector("img");
                const action = card.querySelector(".qr-card__action") as HTMLElement | null;
                const rect = action?.getBoundingClientRect();
                return {
                    name: (card.querySelector(".qr-card__name")?.textContent ?? "").trim(),
                    src: img?.getAttribute("src") ?? null,
                    alt: img?.getAttribute("alt") ?? null,
                    width: img?.getAttribute("width") ?? null,
                    href: action?.getAttribute("href") ?? null,
                    target: action?.getAttribute("target") ?? null,
                    rel: action?.getAttribute("rel") ?? null,
                    actionHeight: rect?.height ?? 0,
                    actionWidth: rect?.width ?? 0,
                };
            }),
        };
    }, DONATE.shell);

    expect(cards.tracks, "≥1024 must be 3 columns").toBe(3);
    expect(cards.cards).toHaveLength(3);
    expect(cards.cards.map((card) => card.name)).toEqual(["微信支付", "支付宝", "PayPal"]);

    for (const card of cards.cards) {
        expect(card.src, `${card.name}: code image must have src`).toBeTruthy();
        expect(card.src, `${card.name}: src cannot be empty string`).not.toBe("");
        expect(card.alt, `${card.name}: alt must be readable`).toBeTruthy();
        expect(card.width, `${card.name}: with explicit width`).toBe("200");
    }

    const paypal = cards.cards.find((card) => card.name === "PayPal");
    expect(paypal?.href, "PayPal must be a real external link").toMatch(/^https?:\/\//);
    expect(paypal?.target).toBe("_blank");
    expect(paypal?.rel).toContain("noopener");
    expect(paypal?.actionHeight, "external link button hit area ≥44").toBeGreaterThanOrEqual(44);
    expect(paypal?.actionWidth, "external link button hit area ≥44").toBeGreaterThanOrEqual(44);
});

test("P4-06: Annual Ledger = table + caption + th[scope], with zero amount and zero progress", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(DONATE.url, { waitUntil: "load" });

    const ledger = page.locator(`${DONATE.shell} [data-donate-ledger]`);
    await expect(ledger).toHaveCount(1);
    await expect(ledger.locator("table")).toHaveCount(1);

    const caption = (await ledger.locator("caption").innerText()).trim();
    expect(caption.length, "caption must have substantive copy").toBeGreaterThan(8);
    expect(await ledger.locator('th[scope="col"]').count()).toBeGreaterThanOrEqual(2);
    expect(await ledger.locator('th[scope="row"]').count()).toBeGreaterThanOrEqual(1);
    expect(
        await ledger
            .locator("tbody tr")
            .first()
            .evaluate((el) => getComputedStyle(el).display),
    ).toBe("table-row");

    const text = await ledger.innerText();
    // No real data → do not render amounts, do not render progress overlays, do not write 0, do not copy numbers from design mockups
    expect(text, "ledger must not contain amounts").not.toMatch(/[¥￥$]\s?\d/);
    expect(text, "ledger must not contain percentage progress").not.toMatch(/\d\s?%/);
    expect(text).not.toContain("1,420");
    expect(text).not.toContain("68%");
    expect(
        await page
            .locator(`${DONATE.shell} [role="progressbar"], ${DONATE.shell} progress`)
            .count(),
        "no progress bar when real data not provided",
    ).toBe(0);
});

test("P4-04/05: Contributors count = total, Q&A has 3 non-empty entries, Acknowledgments are persistent", async ({
    page,
}) => {
    await page.goto(DONATE.url, { waitUntil: "load" });

    const total = Number(await page.locator(DONATE.shell).getAttribute("data-donate-total"));
    expect(await page.locator(`${DONATE.shell} .donator`).count(), "roster entry count").toBe(
        total,
    );

    const faq = await page.evaluate((sel) => {
        const root = document.querySelector(sel) as HTMLElement;
        return [...root.querySelectorAll(".donations-faq__item")].map((item) => ({
            q: (item.querySelector(".donations-faq__q")?.textContent ?? "").trim(),
            a: (item.querySelector(".donations-faq__a")?.textContent ?? "").trim(),
            foot: (item.querySelector(".donations-faq__foot")?.textContent ?? "").trim(),
        }));
    }, DONATE.shell);

    expect(faq, "sponsor FAQ must have exactly 3 items").toHaveLength(3);
    for (const item of faq) {
        expect(item.q.length, "question must not be empty").toBeGreaterThan(4);
        expect(item.a.length, "answer must not be empty").toBeGreaterThan(20);
        expect(item.foot.length, "footnote must not be empty").toBeGreaterThan(4);
        expect(item.q).not.toContain("待补充");
        expect(item.a).not.toContain("待补充");
    }
    expect(faq.map((item) => item.q)).toEqual([
        "赞助款项会用到哪里？",
        "赞助后如何登上芳名录？",
        "可以完全保持匿名吗？",
    ]);

    await expect(page.locator(`${DONATE.shell} .donations-thanks`)).toHaveCount(1);
});

test("G-08: 0 placeholder fake data in page body (including 4 cleared names)", async ({ page }) => {
    const patterns = [
        "示例",
        "样例",
        "sample-",
        "placeholder",
        "Lorem",
        "待替换",
        "待补充",
        "seed（",
        "TODO",
        "FIXME",
        "张三",
        "李四",
        "王五",
        "赵六",
        "吴十",
        "郑十一",
        "测试用户",
    ];

    for (const url of [DONATE.url, DONATE.en]) {
        await page.goto(url, { waitUntil: "load" });
        const html = (await page.locator(DONATE.shell).innerHTML()).toLowerCase();
        const hits = patterns.filter((pattern) => html.includes(pattern.toLowerCase()));
        expect(hits, `${url}: Placeholder/dummy data`).toEqual([]);
        const emptySrc = await page.evaluate(
            () =>
                [...document.querySelectorAll("img")].filter((img) => !img.getAttribute("src"))
                    .length,
        );
        expect(emptySrc, `${url}: Empty src <img>`).toBe(0);
    }
});

test("Mobile (375 / 390): Payment cards and Q&A in single column, Ledger cardified, 0 horizontal overflow, hit area ≥44", async ({
    page,
}) => {
    test.setTimeout(90_000);

    for (const width of [375, 390] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(DONATE.url, { waitUntil: "load" });
        await page.evaluate(async () => {
            await document.fonts.ready;
        });

        const probe = await page.evaluate((sel) => {
            const root = document.querySelector(sel) as HTMLElement;
            const tracks = (selector: string) =>
                getComputedStyle(root.querySelector(selector) as HTMLElement)
                    .gridTemplateColumns.split(" ")
                    .filter(Boolean).length;
            const table = root.querySelector(".donations-ledger__table") as HTMLElement;
            const row = root.querySelector("tbody tr") as HTMLElement;
            const actions = [...root.querySelectorAll(".qr-card__action")].map((node) => {
                const rect = node.getBoundingClientRect();
                return {
                    text: (node.textContent ?? "").trim(),
                    width: rect.width,
                    height: rect.height,
                };
            });
            return {
                methods: tracks(".donations-methods"),
                faq: tracks(".donations-faq__list"),
                rowDisplay: getComputedStyle(row).display,
                tableOverflow: table.scrollWidth - table.clientWidth,
                docOverflow:
                    document.documentElement.scrollWidth - document.documentElement.clientWidth,
                actions,
            };
        }, DONATE.shell);

        expect(probe.methods, `${width}: Payment card must be single column`).toBe(1);
        expect(probe.faq, `${width}: Q&A must be single column`).toBe(1);
        expect(probe.rowDisplay, `${width}: Ledger rows must become card blocks`).toBe("block");
        expect(
            probe.tableOverflow,
            `${width}: Ledger table must not scroll horizontally`,
        ).toBeLessThanOrEqual(1);
        expect(
            probe.docOverflow,
            `${width}: Page must not overflow horizontally`,
        ).toBeLessThanOrEqual(1);
        for (const action of probe.actions) {
            expect(
                action.height,
                `${width}: ${action.text} Hit area height`,
            ).toBeGreaterThanOrEqual(44);
            expect(action.width, `${width}: ${action.text} Hit area width`).toBeGreaterThanOrEqual(
                44,
            );
        }
        console.log(
            `[donate-mobile] ${width}: single-column payment/FAQ, ledger ${probe.rowDisplay}, 0 overflow, ${probe.actions.length} external link buttons ≥44`,
        );
    }
});

/* ───────────────── 9d. M8-6-3 Essay Page Structure Contract (P3-01...P3-07) ───────────────── */

test("P3-01/02: Container properties complete, exactly one h1.talks-title#talks-title", async ({
    page,
}) => {
    const response = await page.goto(TALKS.url, { waitUntil: "load" });
    expect(response?.status()).toBe(200);

    await expect(page.locator("article.talks")).toHaveCount(1);
    for (const attr of ["data-talks-status", "data-talks-total"]) {
        expect(
            await page.locator(TALKS.shell).getAttribute(attr),
            `missing ${attr}`,
        ).not.toBeNull();
    }

    // M8-6-3 Replace page header with PageHero: h1 semantic class appended via titleClass, id passed via id →
    // Legacy contract selectors `h1.talks-title#talks-title` remain valid.
    await expect(page.locator("h1.talks-title#talks-title")).toHaveCount(1);
    await expect(page.locator(`${TALKS.shell} .page-hero__title`)).toHaveCount(1);
    await expect(page.locator(TALKS.shell)).toHaveAttribute("aria-labelledby", "talks-title");
});

test("P3-03: Hero chip — count always present; tag count / latest time rendered conditionally based on data", async ({
    page,
}) => {
    await page.goto(TALKS.url, { waitUntil: "load" });
    const total = Number(await page.locator(TALKS.shell).getAttribute("data-talks-total"));

    const probe = await page.evaluate((sel) => {
        const root = document.querySelector(sel) as HTMLElement;
        return {
            chips: [...root.querySelectorAll(".page-hero__meta .page-hero__chip")].map((chip) => ({
                text: (chip.textContent ?? "").trim(),
                quiet: chip.classList.contains("page-hero__chip--quiet"),
            })),
            topics: root.querySelectorAll(".talks-topics .talks-topic").length,
        };
    }, TALKS.shell);

    expect(probe.chips.length, "Count chip always present").toBeGreaterThanOrEqual(1);
    expect(probe.chips[0]?.text, "First chip is count").toContain(String(total));

    const tagChips = probe.chips.filter((chip) => /\d+\s*(个话题|topics)/.test(chip.text));
    expect(tagChips.length, "Tag count chip only when tags>0").toBe(probe.topics > 0 ? 1 : 0);

    const newestChips = probe.chips.filter((chip) => /\d{4}/.test(chip.text));
    expect(newestChips.length, "Latest time chip at most one").toBeLessThanOrEqual(1);
    if (newestChips.length === 1)
        expect(newestChips[0].quiet, "Latest time chip uses quiet tier").toBe(true);

    expect(probe.chips.length, "Total chips = count (+tag count)(+latest time)").toBe(
        1 + (probe.topics > 0 ? 1 : 0) + newestChips.length,
    );
});

test("P3-04/05: Timeline is <ol>, card count = total, body/external link contract", async ({
    page,
}) => {
    await page.goto(TALKS.url, { waitUntil: "load" });
    const total = Number(await page.locator(TALKS.shell).getAttribute("data-talks-total"));

    const probe = await page.evaluate((sel) => {
        const root = document.querySelector(sel) as HTMLElement;
        const list = root.querySelector(".talks-timeline");
        return {
            tag: list?.tagName ?? "",
            cards: root.querySelectorAll(".essay-card").length,
            ids: [...root.querySelectorAll(".essay-card")].map(
                (el) => el.getAttribute("data-talk-id") ?? "",
            ),
            texts: [...root.querySelectorAll(".essay-card__text")].map((el) =>
                (el.textContent ?? "").trim(),
            ),
            links: [...root.querySelectorAll(".essay-card__source")].map((el) => ({
                href: el.getAttribute("href") ?? "",
                target: el.getAttribute("target"),
                rel: el.getAttribute("rel") ?? "",
            })),
        };
    }, TALKS.shell);

    expect(probe.tag, "Timeline must be <ol>").toBe("OL");
    expect(probe.cards, "Card count = data-talks-total").toBe(total);
    expect(total, "adapter should read site notes").toBeGreaterThan(0);
    expect(new Set(probe.ids).size, "note IDs must be unique (anchor/dedup)").toBe(
        probe.ids.length,
    );

    for (const text of probe.texts) {
        expect(text, "content cannot be empty").not.toBe("");
        expect(text.includes("#"), "topic tags removed from content").toBe(false);
    }
    for (const link of probe.links) {
        expect(link.href).toMatch(/^https?:\/\//);
        expect(link.target).toBe("_blank");
        expect(link.rel).toContain("noopener");
    }
    console.log(
        `[P3] ${probe.cards} cards / ol / unique ids / ${probe.links.length} external links valid`,
    );
});

test("P3-06: ≥1024 left column sticky persistent; 768–1023 degrade to top horizontal scroll without squeezing main content", async ({
    page,
}) => {
    test.setTimeout(120_000);

    const probeLayout = (sel: string) =>
        page.evaluate((s) => {
            const root = document.querySelector(s) as HTMLElement;
            const layout = root.querySelector(".talks-layout") as HTMLElement;
            const aside = root.querySelector(".talks-filters") as HTMLElement | null;
            const main = root.querySelector(".talks-main") as HTMLElement;
            const topics = root.querySelector(".talks-topics") as HTMLElement | null;
            if (!aside || !topics) return null;
            const track = (node: HTMLElement) =>
                getComputedStyle(node).gridTemplateColumns.split(" ").filter(Boolean).length;
            return {
                position: getComputedStyle(aside).position,
                columns: track(layout),
                overflowX: getComputedStyle(topics).overflowX,
                ratio: aside.getBoundingClientRect().width / layout.getBoundingClientRect().width,
                asideTop: aside.getBoundingClientRect().top,
                mainTop: main.getBoundingClientRect().top,
                scrollY: window.scrollY,
            };
        }, sel);

    // ≥1024: two-column + sticky
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(TALKS.url, { waitUntil: "load" });
    await page.evaluate(async () => {
        await document.fonts.ready;
    });

    const desktop = await probeLayout(TALKS.shell);
    expect(desktop, "1440 must have filter bar + topic cloud").not.toBeNull();
    expect(desktop!.columns, "≥1024 two columns").toBe(2);
    expect(desktop!.position, "≥1024 left column sticky").toBe("sticky");
    expect(desktop!.ratio, "Left column ≈ 3.5/12 grid (lower bound)").toBeGreaterThan(0.2);
    expect(desktop!.ratio, "Left column ≈ 3.5/12 grid (upper bound)").toBeLessThan(0.4);

    // Sticky effective: after scroll left column remains in viewport (without sticky it would have scrolled away)
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(150);
    const scrolled = await probeLayout(TALKS.shell);
    expect(scrolled!.scrollY, "Page actually scrolled").toBeGreaterThan(400);
    expect(scrolled!.asideTop, "Left column still stays below page header").toBeGreaterThanOrEqual(
        0,
    );
    expect(scrolled!.asideTop, "Left column still stays below page header").toBeLessThan(200);
    console.log(
        `[P3-06] 1440: two columns, left column ${(desktop!.ratio * 100).toFixed(1)}%, sticky (top=${Math.round(scrolled!.asideTop)} after scrolling 500)`,
    );

    // 768–1023: single column + non-sticky + filter above main content + tag cloud horizontal scroll + no main content squeeze
    for (const width of [768, 900, 1023] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(TALKS.url, { waitUntil: "load" });
        await page.evaluate(async () => {
            await document.fonts.ready;
        });
        const tablet = await probeLayout(TALKS.shell);
        expect(tablet, `${width}: Must have filter bar + topic cloud`).not.toBeNull();
        expect(tablet!.columns, `${width}: Must degrade to single column`).toBe(1);
        expect(tablet!.position, `${width}: No sticky allowed`).not.toBe("sticky");
        expect(tablet!.asideTop, `${width}: Filter must be above content`).toBeLessThan(
            tablet!.mainTop,
        );
        expect(tablet!.ratio, `${width}: Filter not squeezed (occupies full row)`).toBeGreaterThan(
            0.9,
        );
        expect(["auto", "scroll"], `${width}: Topic cloud must scroll horizontally`).toContain(
            tablet!.overflowX,
        );
    }
});

test("P3-07: Tag cloud uses Tag atom (neutral/sm), renders only in ok state", async ({ page }) => {
    await page.goto(TALKS.url, { waitUntil: "load" });

    await expect(page.locator(`${TALKS.shell} .talks-topics`)).toHaveCount(1);
    await expect(page.locator(`${TALKS.shell} .section-head`)).not.toHaveCount(0);

    const tags = await page.evaluate(
        (sel) =>
            [...document.querySelectorAll(`${sel} .talks-topics .tag`)].map((el) => ({
                cls: el.className,
                text: (el.textContent ?? "").trim(),
            })),
        TALKS.shell,
    );
    expect(tags.length, "Topic cloud non-empty").toBeGreaterThan(0);
    for (const tag of tags) {
        expect(tag.cls, "Tag must be neutral").toContain("tag--neutral");
        expect(tag.cls, "Tag must be sm").toContain("tag--sm");
        expect(tag.text.startsWith("#"), "Topic starts with #").toBe(true);
    }
    console.log(`[P3-07] ${tags.length} topics use the Tag atom (neutral/sm)`);
});

test("Notes mobile (375/390): single column, 0 horizontal overflow, external link hit area ≥44", async ({
    page,
}) => {
    test.setTimeout(120_000);

    for (const width of [375, 390] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(TALKS.url, { waitUntil: "load" });
        await page.evaluate(async () => {
            await document.fonts.ready;
        });

        const probe = await page.evaluate((sel) => {
            const root = document.querySelector(sel) as HTMLElement;
            const layout = root.querySelector(".talks-layout") as HTMLElement;
            const entry = root.querySelector(".talks-entry") as HTMLElement;
            const topics = root.querySelector(".talks-topics") as HTMLElement | null;
            const box = (node: Element | null) => {
                const rect = node?.getBoundingClientRect();
                return rect ? { width: rect.width, height: rect.height } : null;
            };
            const tracks = (node: HTMLElement) =>
                getComputedStyle(node).gridTemplateColumns.split(" ").filter(Boolean).length;
            return {
                columns: tracks(layout),
                entryColumns: tracks(entry),
                dayAlign: getComputedStyle(root.querySelector(".talks-entry__day") as HTMLElement)
                    .textAlign,
                railDisplay: getComputedStyle(root.querySelector(".talks-rail") as HTMLElement)
                    .display,
                topicsOverflow: topics ? getComputedStyle(topics).overflowX : null,
                source: box(root.querySelector(".talks-source")),
                cardSources: [...root.querySelectorAll(".essay-card__source")].slice(0, 3).map(box),
                docOverflow:
                    document.documentElement.scrollWidth - document.documentElement.clientWidth,
            };
        }, TALKS.shell);

        expect(probe.columns, `${width}: Page single column`).toBe(1);
        expect(probe.entryColumns, `${width}: Date folded above card`).toBe(1);
        expect(probe.dayAlign, `${width}: Date left-aligned`).toBe("start");
        expect(probe.railDisplay, `${width}: Mobile hide track`).toBe("none");
        expect(["auto", "scroll"], `${width}: Topic cloud horizontal scroll`).toContain(
            probe.topicsOverflow,
        );
        expect(
            probe.docOverflow,
            `${width}: Page must not overflow horizontally`,
        ).toBeLessThanOrEqual(1);

        expect(
            probe.source!.height,
            `${width}: Page header source external link hit area height`,
        ).toBeGreaterThanOrEqual(44);
        for (const [index, source] of probe.cardSources.entries()) {
            expect(
                source!.height,
                `${width}: Card #${index + 1} External link hit area height`,
            ).toBeGreaterThanOrEqual(44);
            expect(
                source!.width,
                `${width}: Card #${index + 1} External link hit area width`,
            ).toBeGreaterThanOrEqual(44);
        }
        console.log(
            `[talks-mobile] ${width}: single column / 0 overflow / ${probe.cardSources.length} external links ≥44`,
        );
    }
});

/* ───────────────────────── 10. Empty / Error States (Real Build) ───────────────────────── */

/**
 * "Delete site data → empty state still 200" cannot rely on mock: here we use the same build chain,
 * Set adapter build-time switch to empty / error, output to test-results/ (gitignored),
 * Then read artifact HTML directly for assertions. Single build measured 40–150s (sharp uses cache).
 */
function buildFixture(kind: "talks" | "donate", state: string): string {
    const outDir = path.join(ROOT, "test-results", `talks-donate-${kind}-${state}`);
    rmSync(outDir, { recursive: true, force: true });
    const env =
        kind === "talks"
            ? { ...process.env, PUBLIC_TALKS_STATE: state }
            : { ...process.env, PUBLIC_DONATE_STATE: state };
    execFileSync(path.join(ROOT, "node_modules/.bin/astro"), ["build", "--outDir", outDir], {
        cwd: ROOT,
        env,
        stdio: "pipe",
        timeout: 420_000,
    });
    return outDir;
}

function readBuilt(outDir: string, route: string): string {
    const file = path.join(outDir, route, "index.html");
    expect(existsSync(file), `${route} Must build out:${file}`).toBe(true);
    return readFileSync(file, "utf8");
}

/**
 * Attribute assertions on artifact HTML must be **quote-agnostic** (QA §5.5-4):
 * `postbuild/collapse-html-whitespace.mjs` folds `data-x="ok"` into `data-x=ok`
 * (`class`/`id`/`href`/`src`/`rel` etc. semantic attributes keep quotes), writing literal `data-x="ok"` causes false red.
 */
function hasAttr(html: string, name: string, value: string): boolean {
    return new RegExp(`\\s${name}=["']?${value}["']?(?=[\\s>])`).test(html);
}

function expectAttr(html: string, name: string, value: string, label = `${name}=${value}`) {
    expect(hasAttr(html, name, value), `missing ${label}`).toBe(true);
}

for (const state of ["empty", "error"] as const) {
    test(`Notes ${state} state: full page builds successfully, page main body still present (zh + en)`, async () => {
        test.setTimeout(600_000);
        const outDir = buildFixture("talks", state);

        for (const route of ["talks", "en/talks"]) {
            const html = readBuilt(outDir, route);
            expectAttr(html, "data-talks-status", state, `${route}: status must be ${state}`);
            expect(html, `${route}: Not a single note may render`).not.toContain(
                'class="essay-card"',
            );
            expect(html, `${route}: h1 must be in`).toMatch(/<h1[^>]*class="[^"]*talks-title/);
        }

        const zh = readBuilt(outDir, "talks");
        if (state === "empty") {
            expect(zh, "Empty state block").toContain("data-talks-empty");
            expect(zh, "Empty state copy").toContain("还没有随笔");
            expect(zh, "Empty state does not render topic cloud").not.toContain("talks-topics");
            expect(zh, "Empty state does not render filter bar").not.toContain("talks-filters");
        } else {
            expect(zh, "Error state block").toContain("data-talks-error");
            expect(zh, "Error state uses Alert (warning)").toContain("alert--warning");
            expect(zh, "Error state provides reason code").toContain("data-state__code");
            expect(zh, "Error state does not render empty state block").not.toContain(
                "data-talks-empty",
            );
            expect(zh, "Error state does not render topic cloud").not.toContain("talks-topics");
        }
        console.log(
            `[fixture] talks-${state}: dist written to ${outDir}, zh/en routes both 200-ready`,
        );
    });

    test(`Appreciation ${state} state: full page builds successfully, zero code images when payment methods = 0 (zh + en)`, async () => {
        test.setTimeout(600_000);
        const outDir = buildFixture("donate", state);

        for (const route of ["donate", "en/donate"]) {
            const html = readBuilt(outDir, route);
            expectAttr(html, "data-donate-status", state, `${route}: status must be ${state}`);
            expectAttr(html, "data-donate-accounts", "0", `${route}: no payment methods injected`);
            expect(html, `${route}: Not a single supporter may render`).not.toContain(
                'class="donator"',
            );
            expect(html, `${route}: Payment method container must not appear`).not.toContain(
                "donations-methods",
            );
            expect(html, `${route}: Empty src never allowed`).not.toContain('src=""');
            expect(html, `${route}: h1 must be in`).toMatch(/<h1[^>]*class="[^"]*donations-title/);
            expect(html, `${route}: h1 id must be donate-title`).toMatch(
                /<h1[^>]*id="donate-title"/,
            );
            expect(html, `${route}: Acknowledgment paragraph remains`).toContain(
                "donations-thanks",
            );
        }

        const zh = readBuilt(outDir, "donate");
        if (state === "empty") {
            expect(zh, "Empty state block").toContain("data-donate-empty");
            expect(zh, "Empty state copy").toContain("还没有赞赏记录");
            expect(zh, "Prompt for unconfigured payment method").toContain(
                "data-donate-no-methods",
            );
        } else {
            expect(zh, "Error state block").toContain("data-donate-error");
            expect(zh, "Error state uses Alert (warning)").toContain("alert--warning");
            expect(zh, "Error state provides reason code").toContain("data-state__code");
            expect(zh, "Error state does not render empty state block").not.toContain(
                "data-donate-empty",
            );
        }
        console.log(
            `[fixture] donate-${state}: dist written to ${outDir}, zh/en routes both 200-ready`,
        );
    });
}

/* ───────────────────────── 10b. No Payment Methods State (Fifth State) ───────────────────────── */

test("Appreciation no-accounts state (fifth state): build succeeds, 0 code images, 0 empty images", async () => {
    test.setTimeout(600_000);
    const outDir = buildFixture("donate", "no-accounts");

    for (const route of ["donate", "en/donate"]) {
        const html = readBuilt(outDir, route);
        // Current fixture also empties ledger → status=empty, accounts=0 (QA §2.4 explicitly states this constraint)
        expectAttr(html, "data-donate-status", "empty", `${route}: no-accounts status`);
        expectAttr(
            html,
            "data-donate-accounts",
            "0",
            `${route}: not a single payment method may render`,
        );
        expect(html, `${route}: No QR code images may appear`).not.toContain('class="qr-card"');
        expect(html, `${route}: Empty src never allowed`).not.toContain('src=""');
        expect(html, `${route}: Unconfigured prompt block`).toContain("data-donate-no-methods");
        expect(html, `${route}: Unopened prompt block takes another branch`).not.toContain(
            "data-donate-closed",
        );
        expect(html, `${route}: Acknowledgment paragraph remains`).toContain("donations-thanks");
        expect(html, `${route}: Ledger structure unaffected by payment method`).toContain(
            "donations-ledger__table",
        );
    }
    console.log(
        `[fixture] donate-no-accounts: dist written to ${outDir}, 0 QR images 0 empty images`,
    );
});

/* ───────────────────────── 11. Evidence Screenshots ───────────────────────── */

for (const page_ of PAGES) {
    test(`Evidence screenshot ${page_.key}: light/dark 1440 + light 390`, async ({ page }) => {
        test.setTimeout(90_000);
        if (!existsSync(EVIDENCE_DIR)) mkdirSync(EVIDENCE_DIR, { recursive: true });

        const shots = [
            { name: `${page_.key}-light-1440.png`, theme: "light" as Theme, width: 1440 },
            { name: `${page_.key}-dark-1440.png`, theme: "dark" as Theme, width: 1440 },
            { name: `${page_.key}-light-390.png`, theme: "light" as Theme, width: 390 },
            // M8-6-3 / M8-6-4 onward both pages require 375 evidence (QA §3.5 mobile minimum)
            { name: `${page_.key}-light-375.png`, theme: "light" as Theme, width: 375 },
        ];

        for (const shot of shots) {
            await page.setViewportSize({ width: shot.width, height: 900 });
            await openPage(page, page_.url, shot.theme);
            await page.waitForTimeout(150);
            const target = path.join(EVIDENCE_DIR, shot.name);
            await page.screenshot({ path: target, fullPage: true });
            console.log(`[shot] ${target}`);
        }
    });
}
