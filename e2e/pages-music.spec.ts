import { test, expect, type Page, type Request } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { startStaticServer } from "./_support/static-server";

/**
 * C-2 Music acceptance (M2-8b)
 *
 * Coverage (`19-m2-plan.md` §M2-8 page-level criteria + this card specifics):
 *  1. Route 200: `/music/`, `/en/music/`
 * 2. Chinese-English parity: status / count / artist / decade span consistent, en page h1 is actually English
 * 3. Exactly 1 h1; heading levels do not skip
 *  4. light/dark × 390/768/1440: no horizontal overflow
 * 5. axe (wcag2a/aa + wcag21a/aa + wcag22aa): main serious/critical=0, incomplete=0 (dual theme)
 * 6. **Closed state 0 requests** (core of this card): page in post-load window has neither player chunk nor audio requests,
 *  DOM has no `<audio>`; `performance` resource timeline likewise clean
 * 7. **On-demand load**: after clicking a "Preview", player chunk requested exactly once (module cache),
 *  sourceless entry still 0 audio requests, panel shows "no preview source" + external link; Esc closes and returns focus
 * 8. **Sourced path**: inject audio URL into entry (production data has no source — this site does not self-host audio),
 *  Click triggers 1 audio request; close `<audio>` and buffer disconnect together, no new requests
 *  9. No JS: list, external links, descriptions all in SSR HTML, page contains no `<audio>`
 * 10. Empty data: **isolated build** (`PUBLIC_MUSIC_STATE=empty`, `--outDir test-results/music-empty`)
 *  Prove buildability without overwriting deployment `dist/`
 * 11. Navigation: new entry exists, no overflow, clickable
 * 12. Evidence screenshots (light/dark 1440 + light 390)
 *
 * Why item 8 injects source: M2 boundary is "no Meting/NetEase Cloud, no self-hosted audio", four sample items
 * all lack `audio`. To prove "request only after click" chain, must supplement one in browser
 * test address (caught by route(), no network), still follows production code path reading `data-music-audio`.
 * Address deliberately **same-origin** (`/fixture/…`): site CSP is `default-src 'self'` and lacks `media-src`,
 * cross-origin audio blocked by browser (observed hits error state). So "external preview source" to work,
 * platform must add `media-src` to CSP — that's M3 concern, this card doesn't touch CSP, only records boundary in data comments.
 * Add source to production data = only change data files (plus that CSP decision).
 */

const ROOT = process.cwd();
const AXE_SOURCE = readFileSync(path.join(ROOT, "node_modules/axe-core/axe.min.js"), "utf8");

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [390, 768, 1440] as const;
type Theme = (typeof THEMES)[number];

const MUSIC = {
    url: "/music/",
    en: "/en/music/",
    shell: ".entities--music",
    status: "data-music-status",
    total: "data-music-total",
    artists: "data-music-artists",
    span: "data-music-span",
    sources: "data-music-audio-sources",
    mount: "[data-music-player-mount]",
    body: "[data-music-player-body]",
    notice: "[data-music-player-notice]",
} as const;

/** Player chunk: dynamic import artifact, name contains music-player (should not exist on first screen). */
const PLAYER_CHUNK = /\/music-player\.[\w-]+\.js$/;
const AUDIO_EXT = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac)$/i;
/** Same-origin test audio: CSP is default-src 'self', cross-origin audio blocked (see file header). */
const FIXTURE_PATH = "/fixture/tone.wav";

const EVIDENCE_DIR = process.env.MUSIC_EVIDENCE_DIR ?? path.resolve(ROOT, "test-results/music");

/** Empty-state build isolation dir and port: doesn't overwrite deployment `dist/`, also avoids preview(4399) and states(4401/4402). */
const EMPTY_OUT_DIR = path.join(ROOT, "test-results/music-empty");
const EMPTY_PORT = Number(process.env.MUSIC_EMPTY_PORT ?? 4403);

/** One 0.25s 8kHz mono WAV: enough for Chromium to recognize, no external assets needed. */
function wavBuffer(): Buffer {
    const sampleRate = 8000;
    const samples = Math.floor(sampleRate * 0.25);
    const dataSize = samples * 2;
    const buffer = Buffer.alloc(44 + dataSize);
    buffer.write("RIFF", 0);
    buffer.writeUInt32LE(36 + dataSize, 4);
    buffer.write("WAVE", 8);
    buffer.write("fmt ", 12);
    buffer.writeUInt32LE(16, 16);
    buffer.writeUInt16LE(1, 20);
    buffer.writeUInt16LE(1, 22);
    buffer.writeUInt32LE(sampleRate, 24);
    buffer.writeUInt32LE(sampleRate * 2, 28);
    buffer.writeUInt16LE(2, 32);
    buffer.writeUInt16LE(16, 34);
    buffer.write("data", 36);
    buffer.writeUInt32LE(dataSize, 40);
    return buffer;
}

const isPlayerChunk = (url: string): boolean => PLAYER_CHUNK.test(new URL(url).pathname);
const isAudioRequest = (request: Request): boolean =>
    request.resourceType() === "media" || AUDIO_EXT.test(new URL(request.url()).pathname);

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
    // Theme switch has color transition (max --duration-slow): axe captures interpolated intermediate colors before transition ends
    await page.waitForTimeout(420);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

/* ───────────────────────── 1. Routing ───────────────────────── */

for (const [lang, url] of [
    ["zh", MUSIC.url],
    ["en", MUSIC.en],
] as const) {
    test(`route 200 music ${lang}`, async ({ page }) => {
        const response = await page.goto(url, { waitUntil: "load" });
        expect(response?.status(), `GET ${url}`).toBe(200);
        await expect(page.locator(MUSIC.shell)).toHaveCount(1);
        await expect(page.locator(`${MUSIC.shell} h1`)).toHaveCount(1);
    });
}

/* ───────────────────────── 2. ZH/EN Same Source ───────────────────────── */

test("Both zh/en pages same-origin: status / count / artist / span consistent, en page h1 is English", async ({
    page,
}) => {
    const read = async (url: string) => {
        await page.goto(url, { waitUntil: "load" });
        const shell = page.locator(MUSIC.shell);
        return {
            status: await shell.getAttribute(MUSIC.status),
            total: await shell.getAttribute(MUSIC.total),
            artists: await shell.getAttribute(MUSIC.artists),
            span: await shell.getAttribute(MUSIC.span),
            h1: (await page.locator(`${MUSIC.shell} h1`).innerText()).trim(),
        };
    };

    const zh = await read(MUSIC.url);
    const en = await read(MUSIC.en);

    expect(zh.status, "Sample data should be ok").toBe("ok");
    expect(en.status, "Status inconsistent between EN and ZH").toEqual(zh.status);
    expect(en.total, "total CN/EN mismatch").toEqual(zh.total);
    expect(en.artists, "Artist name Chinese/English mismatch").toEqual(zh.artists);
    expect(en.span, "Decade span Chinese/English mismatch").toEqual(zh.span);
    expect(zh.h1).not.toEqual(en.h1);
    expect(en.h1).toMatch(/^[A-Za-z][A-Za-z\s&]*$/);
    console.log(`[i18n] ${zh.h1} / ${en.h1} · total ${zh.total} · span ${zh.span}`);
});

/* ───────────────────────── 3. h1 / Heading Hierarchy ───────────────────────── */

test("Exactly 1 h1; heading hierarchy no skipping (bilingual)", async ({ page }) => {
    for (const url of [MUSIC.url, MUSIC.en]) {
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
        }, MUSIC.shell);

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

test("overflow music (light/dark × 390/768/1440)", async ({ page }) => {
    for (const theme of THEMES) {
        for (const width of VIEWPORTS) {
            await page.setViewportSize({ width, height: 900 });
            await openPage(page, MUSIC.url, theme);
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
            expect(result.offenders, `music@${width} (${theme}): out-of-bounds element`).toEqual(
                [],
            );
            expect(
                result.scrollWidth,
                `music@${width} (${theme}): scrollWidth ${result.scrollWidth} > clientWidth ${result.clientWidth}`,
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
    test(`axe music ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await openPage(page, MUSIC.url, theme);
        // Theme transition must settle, otherwise axe captures interpolated intermediate colors (false red)
        await page.addStyleTag({ content: `${MUSIC.shell} * { transition: none !important; }` });
        const { violations, incomplete } = await runAxe(page, MUSIC.shell);
        const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(
            serious.map((v) => `${v.id} (${v.impact}) ${v.nodes[0]?.target ?? ""}`),
            `music ${theme}: serious/critical`,
        ).toEqual([]);
        expect(
            incomplete.map((v) => `${v.id} ${v.nodes[0]?.target ?? ""}`),
            `music ${theme}: incomplete`,
        ).toEqual([]);
        console.log(
            `[axe] music ${theme}: violations=${violations.length} incomplete=${incomplete.length}`,
        );
    });
}

/* ─────────── 5b. axe: player panel (open / error, 2026-11 contrast fix regression gate) ───────────
 *
 * Closed state page has no panel node at all, so 5's axe never scans `.music-player__body`:
 * The defect that slips through on `bg-raised` in dark mode is `fg-muted`(4.02) / `border-default`(2.59).
 * Here scan both panel landing states, lock down:
 *  - No-source state: `__label` uses fg-subtle, `__close` boundary uses border-strong (≥3:1), notice reachable;
 *  - Error state: copy on danger-bg (danger-border is decorative hairline, not asserted here).
 */

for (const theme of THEMES) {
    test(`axe music player panel ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await openPage(page, MUSIC.url, theme);
        await page.addStyleTag({ content: `${MUSIC.shell} * { transition: none !important; }` });

        const assertClean = async (state: string) => {
            const { violations, incomplete } = await runAxe(page, MUSIC.mount);
            expect(
                violations.map((v) => `${v.id} (${v.impact}) ${v.nodes[0]?.target ?? ""}`),
                `player ${state} ${theme}: violations`,
            ).toEqual([]);
            expect(
                incomplete.map((v) => `${v.id} ${v.nodes[0]?.target ?? ""}`),
                `player ${state} ${theme}: incomplete (color not determined = not detected)`,
            ).toEqual([]);
        };

        // ① No-source state: label / notice / close button co-visible
        await page.locator(".music-track").first().locator("[data-music-play]").click();
        await expect(page.locator(MUSIC.mount)).toHaveAttribute(
            "data-music-player-state",
            "no-source",
        );
        await expect(page.locator(MUSIC.body)).toBeVisible();
        await assertClean("no-source");

        // ② Error state: switch to another item and inject a guaranteed-fail source (same-origin, no network)
        const second = page.locator(".music-track").nth(1);
        await second.evaluate((node) =>
            node.setAttribute("data-music-audio", "/fixture/missing-tone.wav"),
        );
        await second.locator("[data-music-play]").click();
        await expect(page.locator(MUSIC.mount)).toHaveAttribute("data-music-player-state", "error");
        await expect(page.locator(MUSIC.notice)).toBeVisible();
        await assertClean("error");

        console.log(
            `[axe] player panel ${theme}: 0 violations / 0 incomplete in both no-source and error`,
        );
    });
}

/* ───────────────────────── 6. Closed state 0 requests (core of this card) ───────────────────────── */

test("Closed state: 0 player chunks, 0 audio requests, 0 <audio>", async ({ page }) => {
    const requests: Array<{ url: string; type: string }> = [];
    page.on("request", (request) =>
        requests.push({ url: request.url(), type: request.resourceType() }),
    );

    await page.goto(MUSIC.url, { waitUntil: "load" });
    // Leave window for lazy-load/prefetch: if requests exist, this duration is enough to surface
    await page.waitForTimeout(1200);

    const chunks = requests.filter((entry) => isPlayerChunk(entry.url));
    const audio = requests.filter(
        (entry) => entry.type === "media" || AUDIO_EXT.test(new URL(entry.url).pathname),
    );

    expect(
        chunks.map((entry) => entry.url),
        "First screen should not request player chunk",
    ).toEqual([]);
    expect(
        audio.map((entry) => entry.url),
        "First screen should not have audio requests",
    ).toEqual([]);

    const perf = await page.evaluate(() =>
        performance
            .getEntriesByType("resource")
            .map((entry) => entry.name)
            .filter(
                (name) =>
                    /music-player\.[\w-]+\.js$/.test(name) ||
                    /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac)(\?|$)/i.test(name),
            ),
    );
    expect(perf, "Performance resource timeline should not have player/audio either").toEqual([]);

    await expect(page.locator("audio, video, source")).toHaveCount(0);
    await expect(page.locator(MUSIC.mount)).toHaveAttribute("data-music-player-state", "closed");
    await expect(page.locator(MUSIC.body)).toHaveCount(0);
    // Production data has no preview sources (site doesn't self-host audio): this number is 0, page must report 0 truthfully
    await expect(page.locator(MUSIC.shell)).toHaveAttribute(MUSIC.sources, "0");

    console.log(
        `[closed] ${requests.length} requests · 0 player chunks · 0 audio files · 0 <audio>`,
    );
});

/* ───────────────────────── 7. On-demand load (no-source item) ───────────────────────── */

test("Click 'Preview' to load player chunk; no-source item 0 audio requests, Esc closes and returns focus", async ({
    page,
}) => {
    // Third-party analytics (gtag / umami) and swup same-origin prefetch (X-Requested-With: swup) may arrive after close assertion,
    // routing layer blocks third-party, closed state only counts "same-origin and non-swup-prefetch" requests.
    await page.route("**/*", (route) => {
        const { hostname } = new URL(route.request().url());
        if (hostname === "localhost" || hostname === "127.0.0.1") return route.continue();
        return route.abort();
    });
    const requests: Array<{ url: string; type: string; swup: boolean }> = [];
    page.on("request", (request) =>
        requests.push({
            url: request.url(),
            type: request.resourceType(),
            swup: request.headers()["x-requested-with"] === "swup",
        }),
    );

    await page.goto(MUSIC.url, { waitUntil: "load" });
    const origin = new URL(page.url()).origin;
    const siteRequests = () =>
        requests.filter((entry) => entry.url.startsWith(origin) && !entry.swup);
    const firstTrack = page.locator(".music-track").first();
    const playButton = firstTrack.locator("[data-music-play]");
    await expect(playButton).toBeVisible();

    const tracks = page.locator(".music-track");
    for (let index = 0; index < (await tracks.count()); index += 1) {
        const track = tracks.nth(index);
        const trackTitle = (await track.locator(".music-track__title").innerText()).trim();
        await expect(track.locator("[data-music-play]")).toHaveAccessibleName(
            `试听 · ${trackTitle}`,
        );
    }

    expect(
        requests.filter((entry) => isPlayerChunk(entry.url)),
        "No player chunk before click",
    ).toEqual([]);

    await playButton.click();
    await expect(page.locator(MUSIC.body)).toBeVisible();
    await expect(page.locator(MUSIC.mount)).toHaveAttribute("data-music-player-state", "no-source");
    await expect(page.locator(MUSIC.notice)).toBeVisible();
    await expect(page.locator("[data-music-player-close]")).toBeFocused();
    await expect(page.locator("audio")).toHaveCount(0);

    // Module downloads once (second click hits cache)
    const secondPlayButton = page.locator(".music-track").nth(1).locator("[data-music-play]");
    await secondPlayButton.click();
    await page.waitForTimeout(400);
    const chunks = requests.filter((entry) => isPlayerChunk(entry.url));
    expect(chunks.length, "Player chunk should only request once (module cache)").toBe(1);

    const audio = requests.filter(
        (entry) => entry.type === "media" || AUDIO_EXT.test(new URL(entry.url).pathname),
    );
    expect(
        audio.map((entry) => entry.url),
        "No audio request if no source",
    ).toEqual([]);

    // Switch to second item title follows (panel reused, not rebuilt)
    const title = (await page.locator("[data-music-now-title]").innerText()).trim();
    expect(title.length).toBeGreaterThan(0);

    const beforeClose = siteRequests().length;
    await page.keyboard.press("Escape");
    await expect(page.locator(MUSIC.mount)).toHaveAttribute("data-music-player-state", "closed");
    await expect(page.locator(MUSIC.body)).toHaveCount(0);
    await expect(page.locator("[data-music-player-idle]")).toBeVisible();
    // Focus returns to button of "last opened item"
    await expect(secondPlayButton).toBeFocused();
    await page.waitForTimeout(400);
    const added = siteRequests().slice(beforeClose);
    expect(
        added.map((entry) => `${entry.type} ${entry.url}`),
        "No further requests after close",
    ).toEqual([]);

    console.log(`[lazy] chunk=1 · audio=0 · panel state no-source · Esc restores focus`);
});

/* ───────────────────────── 8. With-source path (test injection) ───────────────────────── */

test("With-source item: click → 1 audio request, close → cut source and no further requests", async ({
    page,
}) => {
    const audioRequests: string[] = [];
    await page.route(`**${FIXTURE_PATH}`, async (route) => {
        audioRequests.push(route.request().url());
        await route.fulfill({
            status: 200,
            headers: { "content-type": "audio/wav", "accept-ranges": "bytes" },
            body: wavBuffer(),
        });
    });

    await page.goto(MUSIC.url, { waitUntil: "load" });
    const fixtureAudio = new URL(FIXTURE_PATH, page.url()).href;
    const firstTrack = page.locator(".music-track").first();
    // Production data has no source; here supplement test address for same item — player still reads data-music-audio
    await firstTrack.evaluate((node, audio) => {
        node.setAttribute("data-music-audio", audio);
    }, fixtureAudio);

    expect(audioRequests, "Injection address itself should not trigger requests").toEqual([]);

    await firstTrack.locator("[data-music-play]").click();
    await expect(page.locator("audio[data-music-audio-element]")).toHaveCount(1);
    await expect(page.locator("audio[data-music-audio-element]")).toHaveAttribute(
        "src",
        fixtureAudio,
    );
    await expect(page.locator(MUSIC.mount)).not.toHaveAttribute(
        "data-music-player-state",
        "closed",
    );
    await expect.poll(() => audioRequests.length, { timeout: 5000 }).toBe(1);
    expect(audioRequests[0]).toBe(fixtureAudio);

    // Close = cut source: element removed from DOM, no request retried even after waiting
    await page.locator("[data-music-player-close]").click();
    await expect(page.locator(MUSIC.mount)).toHaveAttribute("data-music-player-state", "closed");
    await expect(page.locator("audio")).toHaveCount(0);
    await page.waitForTimeout(800);
    expect(audioRequests.length, "No audio requests after close").toBe(1);

    console.log(`[source] 1 audio request · audio=0 after close · no extra request`);
});

/* ───────────────────────── 9. No JS ───────────────────────── */

test("No JS: list / external links / notes all in HTML, page contains no <audio>", async ({
    browser,
    baseURL,
}) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    try {
        const response = await page.goto(MUSIC.url, { waitUntil: "load" });
        expect(response?.status(), "Must return 200 without JS").toBe(200);

        const total = Number(await page.locator(MUSIC.shell).getAttribute(MUSIC.total));
        expect(total).toBeGreaterThan(0);
        await expect(page.locator(".music-track")).toHaveCount(total);
        await expect(page.locator(".music-track__link")).toHaveCount(total);
        await expect(page.locator("audio, video, source")).toHaveCount(0);
        await expect(page.locator("[data-music-player-state]")).toHaveAttribute(
            "data-music-player-state",
            "closed",
        );
        // Closed-state note also in SSR: knows "player not opened" without JS
        await expect(page.locator("[data-music-player-idle]")).toBeVisible();

        console.log(`[no-js] ${total} tracks · ${total} external links · 0 <audio>`);
    } finally {
        await context.close();
    }
});

/* ───────────────────────── 10. Data contract ───────────────────────── */

test("Contract: each item has title/performer/year, id unique, years descending by data order, has-source flag self-consistent", async ({
    page,
}) => {
    await page.goto(MUSIC.url, { waitUntil: "load" });
    const rows = await page.locator(".music-track").evaluateAll((nodes) =>
        nodes.map((node) => ({
            id: node.getAttribute("data-music-id") ?? "",
            year: node.getAttribute("data-music-year") ?? "",
            audio: node.getAttribute("data-music-audio") ?? "",
            hasAudio: node.getAttribute("data-music-has-audio"),
            title: (node.querySelector(".music-track__title")?.textContent ?? "").trim(),
            artist: (node.querySelector(".music-track__artist")?.textContent ?? "").trim(),
            note: (node.querySelector(".music-track__note")?.textContent ?? "").trim(),
            hint: (node.querySelector(".music-track__hint")?.textContent ?? "").trim(),
            linkTarget: node.querySelector(".music-track__link")?.getAttribute("target") ?? "",
            linkRel: node.querySelector(".music-track__link")?.getAttribute("rel") ?? "",
            cover: node.querySelector(".music-track__cover img")?.getAttribute("alt") ?? null,
        })),
    );

    expect(rows.length).toBeGreaterThan(0);
    expect(new Set(rows.map((row) => row.id)).size, "id must be unique").toBe(rows.length);

    const shell = page.locator(MUSIC.shell);
    const declaredSources = Number(await shell.getAttribute(MUSIC.sources));
    expect(
        rows.filter((row) => row.audio !== "").length,
        "data-music-audio-sources must match actual sourced entry count",
    ).toBe(declaredSources);

    for (const row of rows) {
        expect(row.title.length, `${row.id} Missing title`).toBeGreaterThan(0);
        expect(row.artist.length, `${row.id} Missing performer`).toBeGreaterThan(0);
        expect(row.note.length, `${row.id} Missing description`).toBeGreaterThan(0);
        expect(row.year, `${row.id} Year must be YYYY`).toMatch(/^\d{4}$/);
        // Has-source ⇔ data-music-audio non-empty; no-source must write "no preview source", cannot rely on button style alone
        expect(row.hasAudio, `${row.id} Source marker inconsistent with data-music-audio`).toBe(
            String(row.audio !== ""),
        );
        if (row.audio === "")
            expect(row.hint.length, `${row.id} No source but missing description`).toBeGreaterThan(
                0,
            );
        if (row.audio !== "")
            expect(row.hint, `${row.id} Should not show 'no source' when source exists`).toBe("");
        expect(row.linkTarget, `${row.id} External links must open in new window`).toBe("_blank");
        expect(row.linkRel, `${row.id} External links must include noopener`).toContain("noopener");
        // Cover is decorative (title is adjacent): alt must be an empty string; do not repeat the title
        if (row.cover !== null) expect(row.cover, `${row.id} Cover alt must be empty`).toBe("");
    }

    // Data file order = page order; contract is descending by release year
    const years = rows.map((row) => row.year);
    expect(years, `Years must be descending:${years.join(" → ")}`).toEqual(
        [...years].sort((a, b) => b.localeCompare(a)),
    );

    // Order remains unchanged after reload (order is determined by data, not client-side sorting)
    await page.reload({ waitUntil: "load" });
    const again = await page
        .locator(".music-track")
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-music-id")));
    expect(again, "Two loads must have identical order").toEqual(rows.map((row) => row.id));

    console.log(
        `[contract] ${rows.length} rows · ${declaredSources} with a source · years descending · external link safety attributes complete`,
    );
});

/* ───────────────────────── 11. Navigation ───────────────────────── */

test("Navigation: music entry exists, does not overflow, and is clickable", async ({ page }) => {
    for (const width of [390, 1440] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/", { waitUntil: "load" });
        await page.locator("#nav-menu-btn").click();
        const nav = page.locator("#nav-dropdown");
        await expect(nav).toBeVisible();

        const link = nav.locator('a[href="/music/"]');
        await expect(link, `${width}px: navigation missing music entry`).toHaveCount(1);
        const box = await link.boundingBox();
        expect(box, `${width}px: music entry lacks layout box`).not.toBeNull();
        const overflow = await nav.evaluate(
            (el) => el.getBoundingClientRect().right - document.documentElement.clientWidth,
        );
        expect(overflow, `${width}px: Nav panel overflow`).toBeLessThanOrEqual(1);

        await link.click();
        await page.waitForURL("**/music/");
        await expect(page.locator(MUSIC.shell)).toHaveCount(1);
        console.log(`[nav] ${width}px: music entry clickable → ${page.url()}`);
    }
});

/* ───────────────────────── 12. Empty Data (Real Build) ───────────────────────── */

test("Empty data buildable: real build produces empty state, routes still 200", async ({
    page,
}) => {
    test.setTimeout(900_000);
    const astroBin = path.join(ROOT, "node_modules/.bin/astro");

    rmSync(EMPTY_OUT_DIR, { recursive: true, force: true });
    execFileSync(astroBin, ["build", "--outDir", EMPTY_OUT_DIR], {
        cwd: ROOT,
        env: { ...process.env, PUBLIC_MUSIC_STATE: "empty" },
        stdio: "pipe",
    });

    const server = await startStaticServer(EMPTY_OUT_DIR, EMPTY_PORT);
    try {
        const response = await page.goto(`${server.origin}${MUSIC.url}`, { waitUntil: "load" });
        expect(response?.status(), "Empty state must also return 200").toBe(200);
        await expect(page.locator(MUSIC.shell)).toHaveAttribute(MUSIC.status, "empty");
        await expect(page.locator("[data-music-empty]")).toBeVisible();
        await expect(page.locator(`${MUSIC.shell} .music-track`)).toHaveCount(0);
        // Header and player mount points remain: empty state is a page state, not an error state
        await expect(page.locator(`${MUSIC.shell} h1`)).toHaveCount(1);
        await expect(page.locator(MUSIC.mount)).toHaveAttribute(
            "data-music-player-state",
            "closed",
        );
        await expect(page.locator("audio")).toHaveCount(0);
        console.log(
            "[empty] isolated build: empty state, 0 items, page header and player kept, route 200",
        );
    } finally {
        await server.close();
    }
});

/* ───────────────────────── 13. Evidence Screenshots ───────────────────────── */

test("Evidence screenshots: music light/dark 1440 + light 390 (including player closed state)", async ({
    page,
}) => {
    if (!existsSync(EVIDENCE_DIR)) mkdirSync(EVIDENCE_DIR, { recursive: true });
    const shots = [
        { theme: "light" as Theme, width: 1440, name: "music-light-1440.png" },
        { theme: "dark" as Theme, width: 1440, name: "music-dark-1440.png" },
        { theme: "light" as Theme, width: 390, name: "music-light-390.png" },
    ];
    for (const shot of shots) {
        await page.setViewportSize({ width: shot.width, height: 900 });
        await openPage(page, MUSIC.url, shot.theme);
        await page.screenshot({ path: path.join(EVIDENCE_DIR, shot.name), fullPage: true });
    }

    // Include one screenshot of the player panel open state: panel styles have no separate visual baseline and rely on this image for review
    await page.setViewportSize({ width: 1440, height: 900 });
    await openPage(page, MUSIC.url, "light");
    await page.locator(".music-track").first().locator("[data-music-play]").click();
    await expect(page.locator(MUSIC.body)).toBeVisible();
    await page.screenshot({
        path: path.join(EVIDENCE_DIR, "music-player-open-1440.png"),
        fullPage: true,
    });

    console.log(`[evidence] ${shots.length + 1} screenshots → ${EVIDENCE_DIR}`);
});
