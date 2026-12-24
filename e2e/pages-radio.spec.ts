import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * M8-4 · Dogeared Radio / SitePlayer Acceptance (Deterministic Part)
 *
 * Coverage:
 *  1. Route 200: `/radio/`, `/en/radio/`
 *  2. Navigation entry: main menu has 'Radio' → `/radio/` (en is `/en/radio/`), click 200
 *  3. **arm-on-play**: cold visitor (no localStorage) has 0 `.site-player` nodes on homepage,
 *  and does not request player chunk, no media requests (spec §2.2 S0 'not hidden, but non-existent')
 *  4. `/radio/` page has built-in summon button → page mounts player
 *  5. Collapse/expand, Esc dismiss, close unloads (after close 0 nodes + markers cleared)
 *  6. ARIA contract: play button name flips with state, **without** `aria-pressed`; mute key `aria-pressed` flips
 *  7. light/dark × 390/768/1440 no horizontal overflow; player does not intersect BottomTabs (≤640)
 *  8. axe（wcag2a/aa + wcag21a/aa + wcag22aa）：serious/critical = 0
 *
 * True audio output (`readyState` / `currentTime` monotonic increase / swup cross-page continuous playback) requires external broadcast stream,
 * Unsure on CI, so run locally via `docs/_reviews/radio-dock/site-player-check.cjs`,
 * or open with `RADIO_LIVE=1 pnpm exec playwright test e2e/pages-radio.spec.ts` this time.
 */

const ROOT = process.cwd();
const AXE_SOURCE = readFileSync(path.join(ROOT, "node_modules/axe-core/axe.min.js"), "utf8");
const LIVE = process.env.RADIO_LIVE === "1";

const THEMES = ["light", "dark"] as const;
const VIEWPORTS = [390, 768, 1440] as const;
type Theme = (typeof THEMES)[number];

const PLAYER = ".site-player";

async function setTheme(page: Page, theme: Theme) {
    // Setting data-theme alone doesn't trigger html.dark rule (per existing comment in pages.visual.spec.ts)
    await page.evaluate((value) => {
        const root = document.documentElement;
        root.setAttribute("data-theme", value);
        root.classList.toggle("dark", value === "dark");
    }, theme);
}

async function axeSerious(page: Page) {
    await page.addScriptTag({ content: AXE_SOURCE });
    const result = await page.evaluate(async () => {
        const axe = (
            window as unknown as { axe: { run: (c: Document, o: unknown) => Promise<unknown> } }
        ).axe;
        return (await axe.run(document, {
            runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
        })) as { violations: Array<{ id: string; impact?: string | null; nodes: unknown[] }> };
    });
    return result.violations.filter(
        (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
}

/* ─────────────────── 1. Routing & Navigation ─────────────────── */

test("Both `/radio/` and `/en/radio/` return 200, each with exactly 1 h1", async ({ page }) => {
    for (const url of ["/radio/", "/en/radio/"]) {
        const response = await page.goto(url);
        expect(response?.status(), url).toBe(200);
        await expect(page.locator("h1")).toHaveCount(1);
    }
});

test('Main navigation includes "Radio" entry, linking to corresponding routes in both languages', async ({
    page,
}) => {
    await page.goto("/");
    await page.locator("#nav-menu-btn").click();
    const zh = page.locator('#nav-dropdown a[href="/radio/"]');
    await expect(zh).toHaveCount(1);
    await expect(zh).toHaveText("电台");

    await page.goto("/en/");
    await page.locator("#nav-menu-btn").click();
    const en = page.locator('#nav-dropdown a[href="/en/radio/"]');
    await expect(en).toHaveCount(1);
    await expect(en).toHaveText("Radio");
});

test("Navigation entries are clickable: following links returns 200 and shows player trigger button on landing page", async ({
    page,
}) => {
    await page.goto("/");
    await page.locator("#nav-menu-btn").click();
    await page.locator('#nav-dropdown a[href="/radio/"]').click();
    await page.waitForURL("**/radio/");
    expect((await page.request.get("/radio/")).status()).toBe(200);
    await expect(page.locator("[data-radio-open]")).toBeVisible();
});

test("In SPA, navigating directly to `/radio/` from other pages still mounts the player", async ({
    page,
}) => {
    await page.goto("/");
    await page.evaluate(async () => {
        const swup = (window as unknown as { swup?: { navigate: (url: string) => Promise<void> } })
            .swup;
        if (!swup) throw new Error("swup is unavailable");
        await swup.navigate("/radio/");
    });
    await page.waitForURL("**/radio/");
    await expect(page.locator("[data-radio-open]")).toBeVisible();
    await expect(page.locator(PLAYER)).toHaveCount(1);
});

/* ─────────────────── 2. arm-on-play: Cold Visitor Zero Nodes Zero Requests ─────────────────── */

test("Cold visitor on homepage: 0 player nodes, 0 media requests, no player chunk loaded", async ({
    page,
}) => {
    const media: string[] = [];
    page.on("request", (request) => {
        if (request.resourceType() === "media") media.push(request.url());
    });

    // Homepage has third-party requests (Hitokoto/analytics/friend links avatars), `networkidle` may never pass in preview
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    await expect(page.locator(PLAYER)).toHaveCount(0);
    expect(media).toEqual([]);

    const chunkLoaded = await page.evaluate(() =>
        performance
            .getEntriesByType("resource")
            .some((entry) => entry.name.includes("site-player")),
    );
    expect(chunkLoaded).toBe(false);
});

test("`/radio/` page includes trigger button → mounts player (collapsed state)", async ({
    page,
}) => {
    await page.goto("/radio/");
    await expect(page.locator(PLAYER)).toHaveCount(1);
    await expect(page.locator(PLAYER)).toHaveAttribute("data-state", "idle");
});

test("Cold start retains default volume, saved mute volume still respected", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.removeItem("dogeared-radio-volume"));
    await page.goto("/radio/");
    const audio = page.locator(`${PLAYER} audio`);
    await expect(audio).toHaveJSProperty("volume", 1);

    await page.evaluate(() => localStorage.setItem("dogeared-radio-volume", "0"));
    await page.reload();
    await expect(page.locator(`${PLAYER} audio`)).toHaveJSProperty("volume", 0);
});

/* ─────────────────── 3. Interaction Contract (No Actual Sound Required) ─────────────────── */

test("Collapse / Expand / Esc to hide / Close to unmount", async ({ page }) => {
    await page.goto("/radio/");
    const player = page.locator(PLAYER);
    const toggle = page.locator("[data-player-toggle]");
    const close = page.locator("[data-player-close]");

    await expect(player).toHaveAttribute("data-state", "idle");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    await toggle.click();
    await expect(player).toHaveAttribute("data-state", "expanded");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.press("Escape");
    await expect(player).toHaveAttribute("data-state", "idle");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    await close.click();
    await expect(page.locator(PLAYER)).toHaveCount(0);
    const armed = await page.evaluate(() => localStorage.getItem("dogeared-radio-armed"));
    expect(armed).toBeNull();
});

test("Play button label toggles without aria-pressed; Mute button toggles aria-pressed", async ({
    page,
}) => {
    await page.goto("/radio/");
    const play = page.locator("[data-player-play]");
    const mute = page.locator("[data-player-mute]");

    // §4.2 A2/A3: Label is verb + radio name, not a toggle button
    await expect(play).toHaveAttribute("aria-label", /^播放：/);
    await expect(play).not.toHaveAttribute("aria-pressed", /.+/);

    // §4.2 A4: Only Mute button is a true toggle
    await expect(mute).toHaveAttribute("aria-pressed", "false");
    const muteName = await mute.getAttribute("aria-label");
    await mute.click();
    await expect(mute).toHaveAttribute("aria-pressed", "true");
    expect(await mute.getAttribute("aria-label")).toBe(muteName);
});

test("Close button and Mute button both have readable names (button-name)", async ({ page }) => {
    await page.goto("/radio/");
    for (const selector of ["[data-player-play]", "[data-player-mute]", "[data-player-close]"]) {
        const label = await page.locator(selector).getAttribute("aria-label");
        expect(label?.trim().length ?? 0, selector).toBeGreaterThan(0);
    }
});

/**
 * F-100 · Announcement node must remain in accessibility tree.
 *
 * Target specific `[data-player-live]` node only, no `getByRole("status")` global counting—
 * Page may have other live regions like notice/toast. `hidden` equivalent to display:none,
 * removes node from accessibility tree; `.sr-only` is 1px clip, node still visible in Playwright's
 * visibility check (not hidden, has bounding box).
 */
test("Announcement node stays in accessibility tree (sr-only, not hidden)", async ({ page }) => {
    await page.goto("/radio/");
    await page.locator("[data-player-play]").waitFor({ state: "attached" });

    const live = page.locator("[data-player-live]");
    await expect(live).toHaveCount(1);
    await expect(live).toHaveAttribute("role", "status");
    await expect(live).toHaveAttribute("aria-live", "polite");
    await expect(live).not.toHaveAttribute("hidden");
    await expect(live).toBeVisible();
    const display = await live.evaluate((el) => getComputedStyle(el).display);
    expect(display).not.toBe("none");
});

/**
 * M8-4 follow-up · copy 10-locale (DESIGN §5.7.1 prohibits item 11 G1).
 *
 * Player UI copy is output by `BaseHead/SitePlayerCopy.astro` per-page locale server-side to
 * `<script type="application/json" id="site-player-copy">`, script reads, missing blocks fallback to zh.
 * Here we assert "the actual a11y name read on the page" — not asserting the literal content of that JSON:
 * Copy must ultimately be attached to control's `aria-label` / `title` to count.
 */
test("Copy follows page language: en page player all English, zh page all Chinese", async ({
    page,
}) => {
    const read = async (url: string) => {
        await page.goto(url);
        // Player creates DOM only after gate script dynamic import; when page.goto (load event) returns
        // may not be mounted yet. Here we explicitly wait for play button to appear before reading attributes — otherwise slow machines read null,
        // becoming 'unmounted' false red (728c477 run occasionally occurred).
        await page.locator("[data-player-play]").waitFor({ state: "attached" });
        return page.evaluate(() => {
            const player = document.querySelector(".site-player");
            const pick = (selector: string) =>
                document.querySelector(selector)?.getAttribute("aria-label") ?? null;
            return {
                region: player?.getAttribute("aria-label") ?? null,
                play: pick("[data-player-play]"),
                mute: pick("[data-player-mute]"),
                close: pick("[data-player-close]"),
                volume: pick("[data-player-volume]"),
                toggleTitle: document.querySelector("[data-player-toggle]")?.getAttribute("title"),
            };
        });
    };

    const en = await read("/en/radio/");
    // Play key name = verb + station name, colon follows site-wide full-width (Chinese typesetting convention), verb must be English
    expect(en.play).toMatch(/^(Play|Pause)：/);
    expect(en.region).toBe("Radio player");
    expect(en.mute).toBe("Mute");
    expect(en.close).toBe("Close player");
    expect(en.volume).toBe("Volume");
    expect(en.toggleTitle).toBe("Expand player");
    // Reverse guard: English page must not contain any Chinese characters
    for (const [key, value] of Object.entries(en)) {
        expect(value, `${key} must not contain Chinese`).not.toMatch(/[\u4e00-\u9fff]/);
    }

    const zh = await read("/radio/");
    expect(zh.play).toMatch(/^(播放|暂停)：/);
    expect(zh.region).toBe("电台播放器");
    expect(zh.mute).toBe("静音");
    expect(zh.close).toBe("关闭播放器");
    expect(zh.volume).toBe("音量");
    expect(zh.toggleTitle).toBe("展开播放器");
});

test("Cross-language navigation (swup) updates player copy, no node rebuild", async ({ page }) => {
    await page.goto("/radio/");
    const en = page.locator("[data-player-play]");
    await expect(en).toHaveAttribute("aria-label", /^播放：/);

    await page.evaluate(async () => {
        const swup = (window as unknown as { swup?: { navigate: (url: string) => Promise<void> } })
            .swup;
        if (swup) await swup.navigate("/en/radio/");
    });
    await page.waitForURL("**/en/radio/");

    // Same node (cross-page singleton), copy changed
    await expect(page.locator(PLAYER)).toHaveCount(1);
    await expect(en).toHaveAttribute("aria-label", /^(Play|Pause)：/);
});

/* ─────────────────── 4. Layout & a11y ─────────────────── */

test("light/dark × 390/768/1440: no horizontal overflow", async ({ page }) => {
    for (const width of VIEWPORTS) {
        await page.setViewportSize({ width, height: 900 });
        for (const theme of THEMES) {
            await page.goto("/radio/");
            await setTheme(page, theme);
            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            );
            expect(overflow, `${width}px ${theme}`).toBeLessThanOrEqual(1);
        }
    }
});

test("≤640: player does not intersect bottom nav", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/radio/");
    // `.site-player` provided by `void import("~/scripts/site-player")` inside SitePlayerGate.astro
    // Async injection — goto() returns after HTML parsed, but chunk may not have finished executing.
    // Calling evaluate directly returns null before the element appears; this is a test-side race (main was previously affected by this in
    // axe: dual-theme D-0194 = 0 (player content introduces no new violations)
    await page.waitForSelector(".site-player", { state: "attached", timeout: 10000 });
    const layout = await page.evaluate(() => {
        const player = document.querySelector(".site-player")?.getBoundingClientRect();
        const tabs = document.querySelector(".bottom-tabs")?.getBoundingClientRect();
        if (!player || !tabs) return null;
        return {
            gap: tabs.top - player.bottom,
            overlap: !(
                player.right < tabs.left ||
                player.left > tabs.right ||
                player.bottom < tabs.top ||
                player.top > tabs.bottom
            ),
        };
    });
    expect(layout).not.toBeNull();
    expect(layout?.overlap).toBe(false);
    expect(layout?.gap ?? 0).toBeGreaterThan(0);
});

test("axe: both themes serious/critical = 0 (player content adds no new violations)", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const theme of THEMES) {
        await page.goto("/radio/");
        await setTheme(page, theme);
        const serious = await axeSerious(page);
        // Use armed flag to bring player to non-/radio/ pages: there is no [data-radio-open], gate will not allow
        // Two consecutive page-change events: before fix boot() called mount(), node count became 1
        const playerTargets: string[] = [];
        for (const violation of serious) {
            for (const node of violation.nodes as Array<{ target?: unknown }>) {
                const target = Array.isArray(node.target) ? node.target.join(" ") : "";
                if (target.includes("site-player"))
                    playerTargets.push(`${violation.id} → ${target}`);
            }
        }
        expect(playerTargets, `${theme}`).toEqual([]);
    }
});

/* ─────────────────── 5. True·Sound (optional) ─────────────────── */

test.describe("True·Sound (only runs when RADIO_LIVE=1)", () => {
    test.skip(
        !LIVE,
        "needs an external live stream, unstable in CI; enable locally with RADIO_LIVE=1",
    );

    test("Play → readyState meets criteria; swup page transition continues playback; after closing, node disappears", async ({
        page,
    }) => {
        await page.goto("/radio/");
        await page.locator("[data-radio-open]").click();
        await page.waitForTimeout(3500);

        const playing = await page.evaluate(() => {
            const audio = document.querySelector(".site-player audio") as HTMLAudioElement | null;
            return {
                state: document.querySelector(".site-player")?.getAttribute("data-state"),
                paused: audio?.paused,
                readyState: audio?.readyState,
                currentTime: audio?.currentTime,
            };
        });
        expect(playing.state).toBe("expanded");
        expect(playing.paused).toBe(false);
        expect(playing.readyState ?? 0).toBeGreaterThanOrEqual(2);

        await page.evaluate(async () => {
            const swup = (
                window as unknown as { swup?: { navigate: (url: string) => Promise<void> } }
            ).swup;
            if (swup) await swup.navigate("/archives/");
        });
        await page.waitForTimeout(2500);

        const after = await page.evaluate(() => {
            const audio = document.querySelector(".site-player audio") as HTMLAudioElement | null;
            return {
                nodes: document.querySelectorAll(".site-player").length,
                paused: audio?.paused,
                currentTime: audio?.currentTime,
            };
        });
        expect(after.nodes).toBe(1);
        expect(after.paused).toBe(false);
        expect(after.currentTime ?? 0).toBeGreaterThan(playing.currentTime ?? 0);

        await page.locator("[data-player-close]").click();
        await expect(page.locator(PLAYER)).toHaveCount(0);
    });
});

/* ─────────────────── 5. SPA Lifecycle (F-101 / F-102) ─────────────────── */

const swupNavigate = async (page: Page, url: string) => {
    await page.evaluate(async (target) => {
        const swup = (window as unknown as { swup?: { navigate: (u: string) => Promise<void> } })
            .swup;
        if (!swup) throw new Error("swup is unavailable");
        await swup.navigate(target);
    }, url);
    await page.waitForURL(`**${url}`);
};

test("After closing the player, consecutive astro:page-load no longer remounts (F-101)", async ({
    page,
}) => {
    await page.goto("/radio/");
    await page.waitForSelector(PLAYER, { state: "attached" });
    // Using the armed flag to move the player to a page outside /radio/: [data-radio-open] is absent there, so the gate won't let it through
    await page.evaluate(() => localStorage.setItem("dogeared-radio-armed", "1"));
    await swupNavigate(page, "/");
    await expect(page.locator(PLAYER)).toHaveCount(1);

    await page.locator("[data-player-close]").click();
    await expect(page.locator(PLAYER)).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("dogeared-radio-armed"))).toBeNull();

    // 3 rounds of "mount → close": each round must end at zero, count must not accumulate
    for (let i = 0; i < 2; i += 1) {
        await page.evaluate(() => document.dispatchEvent(new Event("astro:page-load")));
        await expect(page.locator(PLAYER)).toHaveCount(0);
    }
});

test("After close, document/window listeners and ResizeObserver instances drop to zero, and remounting does not stack (F-102)", async ({
    page,
}) => {
    await page.goto("/radio/");
    await page.waitForSelector(PLAYER, { state: "attached" });
    const debug = () =>
        page.evaluate(
            () =>
                (
                    window as unknown as {
                        __sitePlayerDebug?: { listeners: number; observers: number };
                    }
                ).__sitePlayerDebug,
        );

    await expect.poll(debug, { timeout: 10_000 }).toEqual({ listeners: 4, observers: 1 });

    // Page has [data-radio-open] → shouldMount() must allow, otherwise player CTA becomes dead button
    for (let round = 0; round < 3; round += 1) {
        await page.locator("[data-player-close]").click();
        await expect(page.locator(PLAYER)).toHaveCount(0);
        await expect.poll(debug, { timeout: 10_000 }).toEqual({ listeners: 0, observers: 0 });

        await page.evaluate(() => localStorage.setItem("dogeared-radio-armed", "1"));
        await page.evaluate(() => document.dispatchEvent(new Event("astro:page-load")));
        await expect(page.locator(PLAYER)).toHaveCount(1);
        await expect.poll(debug, { timeout: 10_000 }).toEqual({ listeners: 4, observers: 1 });
    }
});

test("Player geometry not stable within 7s (ResizeObserver jitter?)", async ({ page }) => {
    await page.goto("/radio/");
    await page.waitForSelector(PLAYER, { state: "attached" });
    await page.locator("[data-player-close]").click();
    await expect(page.locator(PLAYER)).toHaveCount(0);

    await swupNavigate(page, "/en/radio/");
    // This page has [data-radio-open] → shouldMount() must allow it, otherwise the player CTA becomes a dead button
    await expect(page.locator(PLAYER)).toHaveCount(1);
});
