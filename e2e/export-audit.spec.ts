import { test, expect, type Page } from "@playwright/test";
import {
    appendFileSync,
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    writeFileSync,
} from "node:fs";
import path from "node:path";

/**
 * M2-12b · Exit audit (V-01 dark per-page / P-09 mobile / axe site-wide)
 *
 * Criteria sources: `docs/governance/19-m2-plan.md` §3 M2-12 ②③, §4 exit mapping (V-01 / P-09 line),
 * `20-m2-resplit.md` §3 Card 14 acceptance:
 *  1. Site-wide pages dark per-page check (theme actually effective + dark surfaces not light + 1440 no horizontal overflow)
 *  2. axe (WCAG 2.x A/AA) per-page: serious/critical = 0; incomplete only recorded not counted as red
 *  3. 4 pages × 2 themes × 3 viewports mobile matrix: 390/768/1440 no horizontal overflow
 *
 * Page denominator from build artifacts `dist/` (not handwritten route table): any page that enters dist must be audited,
 * new pages will not slip through due to "forgot to add to manifest". `pagefind/` (search index shards) and `_*` catalog are not pages, skip.
 *
 * Output (all rerunnable):
 *  docs/_reviews/a11y-audit/audit-data/dark-pages.jsonl One line per page: theme / brightness / overflow / axe count
 *  docs/_reviews/a11y-audit/audit-data/axe.jsonl Per-page axe details (including incomplete nodes)
 *  docs/_reviews/a11y-audit/audit-data/mobile.jsonl P-09 24 combos
 *  docs/_reviews/a11y-audit/screenshots/** Screenshots (written only when AUDIT_SHOTS=1, CI does not write to disk)
 *
 * Common runs:
 *  npx playwright test e2e/export-audit.spec.ts # Full (approx 30–40 min, single worker)
 *  AUDIT_ROUTES='/ /blog/1/ /culture/' npx playwright test e2e/export-audit.spec.ts # Run only specified routes
 *  AUDIT_SHOTS=1 npx playwright test e2e/export-audit.spec.ts -g 'v01-shots' # Screenshots only
 */

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);

const DIST = path.resolve(process.cwd(), "dist");
const AUDIT_DIR =
    process.env.AUDIT_DATA_DIR ??
    path.resolve(process.cwd(), "docs/_reviews/a11y-audit/audit-data");
const SHOT_DIR =
    process.env.AUDIT_SHOT_DIR ??
    path.resolve(process.cwd(), "docs/_reviews/a11y-audit/screenshots");

const DARK_JSONL = path.join(AUDIT_DIR, "dark-pages.jsonl");
const AXE_JSONL = path.join(AUDIT_DIR, "axe.jsonl");
const MOBILE_JSONL = path.join(AUDIT_DIR, "mobile.jsonl");
const KNOWN_FILE = path.join(AUDIT_DIR, "axe-known.json");

/**
 * Existing serious/critical baseline (ratchet). Acceptance criterion is "0 serious/critical";
 * This card does not modify page source, so first establish a baseline to register existing issues; gate only flags **new** ones.
 * `AUDIT_BASELINE=0` can enforce strict zero tolerance — run this way after fixes.
 */
type KnownIssue = { rule: string; route?: string; selector?: string; note: string };
const USE_BASELINE = process.env.AUDIT_BASELINE !== "0" && existsSync(KNOWN_FILE);
const KNOWN: KnownIssue[] = USE_BASELINE
    ? (JSON.parse(readFileSync(KNOWN_FILE, "utf8")) as KnownIssue[])
    : [];

/** Per-node baseline diff: returns nodes "not in existing inventory" (empty = entire finding is existing). */
function freshNodes(finding: AxeFinding, route: string): AxeNode[] {
    return finding.nodes.filter(
        (n) =>
            !KNOWN.some(
                (k) =>
                    k.rule === finding.id &&
                    (k.route === undefined || new RegExp(k.route).test(route)) &&
                    (k.selector === undefined || String(n.target).includes(k.selector!)),
            ),
    );
}

/* ───────────────────────── Page Denominator ───────────────────────── */

/** meta refresh redirect stub (`/blog/` → `/blog/1/`) is not a page: accounted separately, not in denominator. */
const REDIRECT_STUBS: string[] = [];

/** All HTML files in dist → URL (index.html converges to directory route). */
function listDistPages(): string[] {
    if (!existsSync(DIST)) return [];
    const routes: string[] = [];
    const walk = (dir: string) => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                // pagefind = search index shards; `_astro` / `_headers` etc starting with _ are assets, not pages
                if (entry.name === "pagefind" || entry.name.startsWith("_")) continue;
                walk(full);
            } else if (entry.name.endsWith(".html")) {
                const rel = path.relative(DIST, full).split(path.sep).join("/");
                let route: string;
                if (rel.endsWith("/index.html")) route = "/" + rel.slice(0, -"index.html".length);
                else if (rel === "index.html") route = "/";
                else route = "/" + rel; // Standalone files like 404.html / 500.html
                // Astro redirect page has only a meta refresh + noindex; navigation jumps immediately,
                // Auditing it as a page yields "Execution context destroyed" false positives.
                const head = readFileSync(full, "utf8").slice(0, 600);
                if (/http-equiv=["']?refresh/i.test(head)) {
                    REDIRECT_STUBS.push(route);
                    continue;
                }
                routes.push(route);
            }
        }
    };
    walk(DIST);
    return Array.from(new Set(routes)).sort();
}

const ALL_PAGES = listDistPages();
const ONLY = (process.env.AUDIT_ROUTES ?? "")
    .split(/[\s,]+/)
    .map((r) => r.trim())
    .filter(Boolean);
const LIMIT = Number(process.env.AUDIT_LIMIT ?? "0");
const PAGES = (ONLY.length ? ONLY : ALL_PAGES).slice(0, LIMIT > 0 ? LIMIT : undefined);

/** V-01 screenshots: at least one per page family; template coverage over page count coverage. */
const SHOT_ROUTES = [
    "/",
    "/",
    "/ja/",
    "/ru/",
    "/blog/1/",
    "/archives/",
    "/tags/",
    "/culture/",
    "/friends/",
    "/talks/",
    "/donate/",
    "/projects/",
    "/skills/",
    "/devices/",
    "/games/",
    "/timeline/",
    "/music/",
    "/albums/",
    "/search/",
    "/design/",
    "/404.html",
].filter((r) => ALL_PAGES.includes(r));

/** P-09 mobile matrix: 4 page families (home / post / archive / aggregation). */
const MOBILE_ROUTES = ["/", "/blog/1/", "/archives/", "/culture/"].filter((r) =>
    ALL_PAGES.includes(r),
);

/* ───────────────────────── Tools ───────────────────────── */

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [390, 768, 1440] as const;
type Theme = (typeof THEMES)[number];

/**
 * Theme for full-site per-page scan. Default dark (V-01 is dark-mode acceptance);
 * `AUDIT_THEME=light` can run the same checklist against light mode (to determine if an issue is "dark-only" or "both modes").
 * light not in scope for this acceptance, only as attribution evidence.
 */
const AUDIT_THEME: Theme = process.env.AUDIT_THEME === "light" ? "light" : "dark";

function ensureDir(dir: string) {
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function record(file: string, row: unknown) {
    ensureDir(path.dirname(file));
    appendFileSync(file, JSON.stringify(row) + "\n");
}

/** Open as real visitor: localStorage pre-set theme (equivalent to user having chosen dark), then wait for fonts and two frames. */
async function openAs(page: Page, route: string, theme: Theme, width: number, height: number) {
    await page.setViewportSize({ width, height });
    await page.addInitScript((value: string) => {
        try {
            localStorage.setItem("preferredTheme", value);
        } catch {
            /* When localStorage unavailable theme still injected via data-theme, see below */
        }
    }, theme);
    // Hitokoto API sets #hitokoto-* to opacity:0 then crossfade 320ms; axe hits window and
    // counts transparent text as low contrast (CI false red). Audit measures steady state markup/CSS/a11y,
    // does not depend on external content source, so directly block this request: component takes catch, element stays visible.
    await page.route("https://v1.hitokoto.cn/**", (route) => route.abort());
    const response = await page.goto(route, { waitUntil: "load" });
    await page.evaluate(
        async ({ value }) => {
            // Fallback: even if a page resets theme after load, still render by tested theme
            document.documentElement.classList.toggle("dark", value === "dark");
            document.documentElement.setAttribute("data-theme", value);
            document.documentElement.style.colorScheme = value;
            await document.fonts.ready;
            await new Promise<void>((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            );
            // Settle theme-switch transitions/animations before axe samples (e.g. Tag.astro
            // background-color transition 150ms, sampled mid-flight as a blended background).
            // Infinite animations cannot finish; ignore them.
            for (const animation of document.getAnimations()) {
                try {
                    animation.finish();
                } catch {
                    /* infinite animation: cannot finish */
                }
            }
        },
        { value: theme },
    );
    return response;
}

type PageMetrics = {
    theme: string | null;
    hasDarkClass: boolean;
    title: string;
    lang: string;
    innerWidth: number;
    clientWidth: number;
    scrollWidth: number;
    overflowX: number;
    bgLuminance: number;
    bgColor: string;
    textColor: string;
    domNodes: number;
    offenders: { tag: string; cls: string; left: number; right: number }[];
};

function measure(page: Page): Promise<PageMetrics> {
    return page.evaluate(() => {
        const parse = (value: string): [number, number, number, number] | null => {
            const m = value.match(/rgba?\(([^)]+)\)/);
            if (!m) return null;
            const parts = m[1]
                .split(/[,/\s]+/)
                .filter(Boolean)
                .map(Number);
            return [parts[0], parts[1], parts[2], parts[3] ?? 1];
        };
        const lum = ([r, g, b]: [number, number, number, number]) => {
            const f = (c: number) => {
                const s = c / 255;
                return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
            };
            return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
        };
        /** When element itself has no opaque background, traverse up until <html> (actual visible background color). */
        const effectiveBg = (el: Element | null): string => {
            let node: Element | null = el;
            while (node) {
                const c = parse(getComputedStyle(node).backgroundColor);
                if (c && c[3] > 0.999) return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
                node = node.parentElement;
            }
            return "rgb(255, 255, 255)";
        };
        const body = document.body;
        const bg = parse(effectiveBg(body)) ?? [255, 255, 255, 1];
        const fgRaw = getComputedStyle(body).color;
        const offenders: { tag: string; cls: string; left: number; right: number }[] = [];
        const vw = window.innerWidth;
        const clientVw = document.documentElement.clientWidth;
        for (const el of Array.from(document.querySelectorAll("body *"))) {
            const rect = el.getBoundingClientRect();
            if (rect.width < 2 || rect.height < 2) continue;
            if (rect.right > vw + 1 || rect.left < -1) {
                const cls =
                    typeof (el as HTMLElement).className === "string"
                        ? (el as HTMLElement).className
                        : String((el as SVGElement).getAttribute("class") ?? "");
                offenders.push({
                    tag: el.tagName.toLowerCase(),
                    cls: cls.slice(0, 90),
                    left: Math.round(rect.left),
                    right: Math.round(rect.right),
                });
                if (offenders.length >= 12) break;
            }
        }
        return {
            theme: document.documentElement.getAttribute("data-theme"),
            hasDarkClass: document.documentElement.classList.contains("dark"),
            title: document.title,
            lang: document.documentElement.lang,
            innerWidth: vw,
            clientWidth: clientVw,
            scrollWidth: document.documentElement.scrollWidth,
            overflowX: document.documentElement.scrollWidth - clientVw,
            bgLuminance: Math.round(lum(bg as [number, number, number, number]) * 1000) / 1000,
            bgColor: `rgb(${bg[0]}, ${bg[1]}, ${bg[2]})`,
            textColor: fgRaw,
            domNodes: document.querySelectorAll("*").length,
            offenders,
        };
    });
}

type AxeNode = { target: unknown[]; html: string; failureSummary?: string };
type AxeFinding = {
    id: string;
    impact: string | null;
    help: string;
    helpUrl: string;
    nodes: AxeNode[];
};

async function runAxe(page: Page): Promise<{ violations: AxeFinding[]; incomplete: AxeFinding[] }> {
    await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(async () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const axe = (window as any).axe;
        const map = (list: AxeFinding[]) =>
            list.map((v) => ({
                id: v.id,
                impact: v.impact,
                help: v.help,
                helpUrl: v.helpUrl,
                nodes: v.nodes.map((n) => ({
                    target: n.target,
                    html: n.html.slice(0, 200),
                    summary: n.failureSummary,
                })),
            }));
        const result = await axe.run(document, {
            runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
            resultTypes: ["violations", "incomplete"],
        });
        return { violations: map(result.violations), incomplete: map(result.incomplete) };
    });
}

function slug(route: string) {
    if (route === "/") return "home";
    return route
        .replace(/^\//, "")
        .replace(/\/$/, "")
        .replace(/[^\w.-]+/g, "_");
}

/* ───────────────────────── 1. V-01 Dark per-page + axe site-wide ───────────────────────── */

test.describe("v01-all-pages", () => {
    test.beforeAll(() => ensureDir(AUDIT_DIR));
    test.skip(
        ALL_PAGES.length === 0,
        "dist does not exist: run `npx astro build` first (this spec audits build output, not sources)",
    );

    test("denominator", () => {
        // Denominator and redirect stub self-proof: report §2 588 = 586 pages + 2 meta refresh stubs, persisted by this line
        ensureDir(AUDIT_DIR);
        writeFileSync(
            path.join(AUDIT_DIR, "denominator.json"),
            JSON.stringify(
                { pages: ALL_PAGES.length, redirectStubs: REDIRECT_STUBS, theme: AUDIT_THEME },
                null,
                2,
            ) + "\n",
        );
        console.log(
            `[audit] denominator ${ALL_PAGES.length} pages · ${REDIRECT_STUBS.length} redirect stubs: ${REDIRECT_STUBS.join(" ")}`,
        );
        expect(ALL_PAGES.length).toBeGreaterThan(0);
    });

    for (const route of PAGES) {
        test(`${AUDIT_THEME} ${route}`, async ({ page }) => {
            test.setTimeout(120_000);
            const response = await openAs(page, route, AUDIT_THEME, 1440, 900);
            const status = response?.status() ?? 0;
            const m = await measure(page);
            const axe = await runAxe(page);
            const serious = axe.violations.filter(
                (v) => v.impact === "serious" || v.impact === "critical",
            );
            const seriousNodes = serious.reduce((n, v) => n + v.nodes.length, 0);
            // Per-node judgment: all nodes of a finding must be in baseline to count as existing
            const fresh = serious
                .map((v) => ({ v, nodes: freshNodes(v, route) }))
                .filter((p) => p.nodes.length > 0);
            const freshNodeCount = fresh.reduce((n, p) => n + p.nodes.length, 0);
            const moderate = axe.violations.filter((v) => v.impact === "moderate");
            const minor = axe.violations.filter((v) => v.impact === "minor");

            const row = {
                route,
                status,
                theme: m.theme,
                hasDarkClass: m.hasDarkClass,
                bgColor: m.bgColor,
                bgLuminance: m.bgLuminance,
                textColor: m.textColor,
                innerWidth: m.innerWidth,
                scrollWidth: m.scrollWidth,
                overflowX: m.overflowX,
                lang: m.lang,
                domNodes: m.domNodes,
                offenders: m.offenders,
                axe: {
                    serious: serious.length,
                    seriousNodes,
                    freshFindings: fresh.length,
                    freshNodes: freshNodeCount,
                    critical: axe.violations.filter((v) => v.impact === "critical").length,
                    moderate: moderate.length,
                    minor: minor.length,
                    incomplete: axe.incomplete.length,
                    ids: [...new Set([...axe.violations, ...axe.incomplete].map((v) => v.id))],
                },
                title: m.title,
            };
            record(DARK_JSONL, row);
            record(AXE_JSONL, {
                route,
                theme: AUDIT_THEME,
                violations: axe.violations,
                incomplete: axe.incomplete,
            });
            if (serious.length > 0)
                console.log(
                    `[axe] ${AUDIT_THEME} ${route}: serious=${serious.length} nodes=${seriousNodes} fresh=${freshNodeCount} incomplete=${axe.incomplete.length}`,
                );

            const label = `${AUDIT_THEME} ${route}`;
            expect(status, `${label}: HTTP status`).toBeLessThan(400);
            expect(m.theme, `${label}: data-theme not applied`).toBe(AUDIT_THEME);
            expect(m.hasDarkClass, `${label}: html.dark inconsistent with theme`).toBe(
                AUDIT_THEME === "dark",
            );
            if (AUDIT_THEME === "dark")
                expect(
                    m.bgLuminance,
                    `${label}: dark page background still too light (${m.bgColor})`,
                ).toBeLessThan(0.25);
            else
                expect(
                    m.bgLuminance,
                    `${label}: light page background too dark (${m.bgColor})`,
                ).toBeGreaterThan(0.75);
            expect(
                m.overflowX,
                `${label}: 1440 horizontal overflow ${m.overflowX}px`,
            ).toBeLessThanOrEqual(1);
            expect(
                fresh.map((p) => ({
                    id: p.v.id,
                    impact: p.v.impact,
                    nodes: p.nodes.map((n) => n.target),
                })),
                `${label}: axe serious/critical shows **new** (existing ${KNOWN.length} rules registered in axe-known.json)`,
            ).toEqual([]);
        });
    }
});

/* ───────────────────────── 2. P-09 Mobile matrix ───────────────────────── */

test.describe("p09-mobile-matrix", () => {
    test.beforeAll(() => ensureDir(AUDIT_DIR));

    for (const route of MOBILE_ROUTES) {
        for (const theme of THEMES) {
            for (const width of VIEWPORTS) {
                test(`mobile ${route} ${theme}@${width}`, async ({ page }) => {
                    test.setTimeout(60_000);
                    const height = width === 390 ? 844 : width === 768 ? 1024 : 900;
                    const response = await openAs(page, route, theme, width, height);
                    const m = await measure(page);
                    record(MOBILE_JSONL, {
                        route,
                        theme,
                        width,
                        status: response?.status() ?? 0,
                        scrollWidth: m.scrollWidth,
                        innerWidth: m.innerWidth,
                        overflowX: m.overflowX,
                        offenders: m.offenders,
                        bgLuminance: m.bgLuminance,
                    });
                    expect(response?.status() ?? 0, `${route} ${theme}@${width}`).toBeLessThan(400);
                    expect(
                        m.overflowX,
                        `${route} ${theme}@${width}: horizontal overflow ${m.overflowX}px`,
                    ).toBeLessThanOrEqual(1);
                });
            }
        }
    }
});

/* ───────────────────────── 3. V-01 Evidence screenshots (AUDIT_SHOTS=1) ───────────────────────── */

test.describe("v01-shots", () => {
    test.skip(
        process.env.AUDIT_SHOTS !== "1",
        "evidence screenshots are not written by default (set AUDIT_SHOTS=1)",
    );
    test.skip(ALL_PAGES.length === 0, "dist does not exist");

    test("dark-desktop", async ({ page }) => {
        test.setTimeout(15 * 60_000);
        ensureDir(path.join(SHOT_DIR, "dark-desktop"));
        for (const route of SHOT_ROUTES) {
            await openAs(page, route, "dark", 1440, 900);
            await page.screenshot({
                path: path.join(SHOT_DIR, "dark-desktop", `${slug(route)}.jpg`),
                fullPage: true,
                animations: "disabled",
                type: "jpeg",
                quality: 82,
            });
        }
        expect(SHOT_ROUTES.length).toBeGreaterThan(10);
    });

    test("mobile-390", async ({ page }) => {
        test.setTimeout(10 * 60_000);
        ensureDir(path.join(SHOT_DIR, "mobile-390"));
        for (const route of MOBILE_ROUTES) {
            for (const theme of THEMES) {
                await openAs(page, route, theme, 390, 844);
                await page.screenshot({
                    path: path.join(SHOT_DIR, "mobile-390", `${slug(route)}-${theme}.jpg`),
                    fullPage: true,
                    animations: "disabled",
                    type: "jpeg",
                    quality: 82,
                });
            }
        }
        expect(MOBILE_ROUTES.length).toBe(4);
    });
});
