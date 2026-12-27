import { test, expect, type Page } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { toHtml } from "hast-util-to-html";
import { buildEncryptedFixture, rehypeEncrypted } from "../src/remark-plugin/rehype-encrypted";
import { encryptContent } from "../src/utils/encrypt";

/**
 * M7-5b · encrypted text unlock modal (visual / a11y acceptance)
 *
 * v2 encrypted text is a **build-time** capability (`:::encrypted` → remark → rehype encrypted into blob),
 * site content currently has no encrypted blocks, so this spec uses "generate identical markup + CSS + inline script"
 * fixture injected into real article page (obtain real tokens / real theme / real fonts), then decrypted by real script in fixture.
 *
 * Criteria:
 *  A. Gate state: only entry button visible, `<dialog>` not open, **0 requests** (900ms silent window);
 *  B. Open state: `role=dialog` / `aria-modal=true` / `aria-labelledby` point to title / focus moves to input;
 *  Esc, close button, click overlay all close; focus returns to trigger button after close;
 *  C. Tab cycles within dialog (last → first, first Shift+Tab → last);
 *  D. Error state: readable copy + `role=alert` + `aria-invalid`, focus stays in input;
 *  E. Success state: decrypted content appears, gate card disappears, dialog closes, focus lands on decrypted content;
 *  F. Visual: desktop centered, 390 bottom-aligned; 0 animation under reduced-motion;
 *  G. axe: open state + error state serious/critical = 0 (light/dark);
 *  H. No leaks: fixture markup has no plaintext password, console has no password output; tests only use fake password.
 */

const ARTICLE = "/article/blog-as-a-product/";
const PASSWORD = "fixture-pass"; // fake password: only used in this spec
const WRONG = "wrong-pass";
const HINT = "Test hint text";
const CONTEXT = "ctx-fixture1";
const PLAIN = '<p id="fx-plain">This is the decrypted body.</p>';

const BLOCK = "#encrypted-container-fx1";
const GATE = "#encrypted-gate-fx1";
const OPEN_BTN = "#encrypted-open-fx1";
const DIALOG = "#encrypted-dialog-fx1";
const CLOSE_BTN = "#encrypted-close-fx1";
const INPUT = "#password-input-fx1";
const ERROR = "#password-error-fx1";
const SUBMIT = `${DIALOG} button[type="submit"]`;
const OUTPUT = "#decrypted-content-fx1";

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const SHOT_DIR = path.join(process.cwd(), "docs/_reviews/encrypted-unlock/screens");
const SHOTS = process.env.ENCRYPTED_SHOTS === "1";

test.beforeAll(() => {
    if (SHOTS) mkdirSync(SHOT_DIR, { recursive: true });
});

const fixture = buildEncryptedFixture({
    encryptedData: encryptContent(PLAIN, PASSWORD, CONTEXT),
    context: CONTEXT,
    hint: HINT,
});

/* second encrypted block: different article-level identifier, used to verify cache key and AAD not conflated */
const CONTEXT2 = "ctx-fixture2";
const PLAIN2 = '<p id="fx2-plain">Body of the second post.</p>';
const fixture2 = buildEncryptedFixture({
    encryptedData: encryptContent(PLAIN2, PASSWORD, CONTEXT2),
    context: CONTEXT2,
    hint: HINT,
    uid: "fx2",
});
const OPEN_BTN2 = "#encrypted-open-fx2";
const OUTPUT2 = "#decrypted-content-fx2";

async function setTheme(page: Page, theme: "light" | "dark"): Promise<void> {
    await page.evaluate(
        (value) => document.documentElement.setAttribute("data-theme", value),
        theme,
    );
}

/** mount fixture (real markup / real CSS / real script) into real article page */
async function mountFixture(
    page: Page,
    data: { html: string; css: string; script: string },
    openBtn: string,
): Promise<void> {
    const res = await page.goto(ARTICLE);
    // host page must be real article page: previously got 404 page due to leftover http.server on 4326 → full suite false green
    expect(res?.status(), "Host article page should be 200.").toBe(200);
    await expect(page.locator("article").first()).toBeVisible();
    const tokens = await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue("--color-bg-surface").trim(),
    );
    expect(
        tokens,
        "Host page must include a genuine token (otherwise visual assertions are meaningless).",
    ).not.toBe("");
    await page.evaluate(
        ({
            html,
            css,
            script,
            host,
        }: {
            html: string;
            css: string;
            script: string;
            host: string;
        }) => {
            const style = document.createElement("style");
            style.id = "enc-fixture-css";
            style.textContent = css;
            document.head.append(style);
            const box = document.createElement("div");
            box.id = host;
            box.innerHTML = html;
            document.body.append(box);
            const s = document.createElement("script");
            s.textContent = script;
            document.body.append(s);
        },
        { ...data, host: "enc-fixture-host" },
    );
    await expect(page.locator(openBtn)).toBeVisible();
}

const mount = (page: Page) => mountFixture(page, fixture, OPEN_BTN);

async function axe(page: Page, selector: string) {
    await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(
        async ([sel, tags]) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const result = await (window as any).axe.run(sel, {
                runOnly: { type: "tag", values: tags },
            });
            const hard = (list: { impact?: string }[]) =>
                list.filter((v) => v.impact === "serious" || v.impact === "critical");
            const bad = hard(result.violations);
            return {
                serious: bad.length,
                ids: (bad as { id: string; nodes: { target: string[] }[] }[]).map(
                    (v) => `${v.id}@${v.nodes.map((n) => n.target.join(" ")).join("|")}`,
                ),
            };
        },
        [selector, TAGS],
    );
}

const isOpen = (page: Page) =>
    page.evaluate(
        (sel) => (document.querySelector(sel) as HTMLDialogElement | null)?.open === true,
        DIALOG,
    );

/** wait for dialog entrance animation to finish: axe scanning mid-opacity misjudges entire tree as color-contrast failure */
async function settle(page: Page): Promise<void> {
    await page
        .locator(`${DIALOG} .enc-dialog__panel`)
        .evaluate(async (el) => {
            await Promise.all(el.getAnimations().map((a) => a.finished));
        })
        .catch(() => undefined);
}

test.describe("encrypted text unlock · a11y / visual", () => {
    test("A. Gate state: only entry button, dialog not open, 0 requests", async ({
        page,
        context,
    }) => {
        // Definition: compare with baseline of "same page without fixture" — fixture (unlock entry) must not add any resource requests.
        // directly counting absolute values would falsely flag host page's own swup prefetch / umami tracking / fancybox lazy-load chunk;
        // The baseline uses a **separate page**; otherwise the second navigation hits the lazy-loaded chunk from the previous load (false positive).
        //
        // But the two sides' "navigation done" moments differ; if lazy chunk falls inside baseline window but outside fixture window,
        // But "navigation complete" timing differs between the two sides; if a lazy-loaded chunk falls inside the baseline window but outside the fixture window,
        // it is counted as "fixture-added" → intermittent red (observed in CI `--retries=1`).
        // The fix is not to raise 1200 (that only pushes the boundary out; it still fails intermittently), but to **align both sides to the same start**:
        // Criteria unchanged: still require zero new requests in measurement window.
        // Normalized start: both sides wait for network quiescent before counting "new".
        const collect = async (target: Page, withFixture: boolean): Promise<string[]> => {
            const seen: string[] = [];
            let armed = false;
            const onReq = (req: { url: () => string }) => {
                if (armed) seen.push(req.url());
            };
            if (withFixture) await mount(target);
            else {
                const res = await target.goto(ARTICLE);
                expect(res?.status()).toBe(200);
                await expect(target.locator("article").first()).toBeVisible();
            }
            // Timeout not an error (long-polling/telemetry may have sporadic requests), only to align starting line.
            // Telemetry is host page's own third-party requests (sent every navigation), unrelated to unlock entry
            await target.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => undefined);
            target.on("request", onReq);
            armed = true;
            await target.waitForTimeout(800);
            armed = false;
            target.off("request", onReq);
            return seen;
        };

        const basePage = await context.newPage();
        const baseline = await collect(basePage, false);
        await basePage.close();
        const withFixture = await collect(page, true);
        const extra = withFixture.filter(
            (url) =>
                !baseline.includes(url) &&
                // Markers contain no plaintext passwords / plaintext body
                !url.startsWith("https://umami."),
        );
        expect(extra, `Fixture add request:${extra.join("\n")}`).toHaveLength(0);

        await setTheme(page, "dark");
        await expect(page.locator(GATE)).toBeVisible();
        await expect(page.locator(OPEN_BTN)).toHaveText("Enter password to unlock");
        await expect(page.locator(OUTPUT)).toBeHidden();
        expect(await isOpen(page)).toBe(false);

        // B. Open state semantics + Esc / close key / overlay three ways to close + focus restore
        expect(fixture.html).not.toContain(PASSWORD);
        expect(fixture.html).not.toContain("This is the decrypted body");
    });

    test("Close key", async ({ page }) => {
        await mount(page);
        await page.click(OPEN_BTN);

        const dialog = page.locator(DIALOG);
        await expect(dialog).toBeVisible();
        expect(await isOpen(page)).toBe(true);
        await expect(dialog).toHaveAttribute("role", "dialog");
        await expect(dialog).toHaveAttribute("aria-modal", "true");

        const labelledby = await dialog.getAttribute("aria-labelledby");
        expect(labelledby).toBeTruthy();
        await expect(page.locator(`#${labelledby}`)).toHaveText("Unlock encrypted content");
        await expect(page.locator(INPUT)).toBeFocused();

        // Esc
        await page.keyboard.press("Escape");
        expect(await isOpen(page)).toBe(false);
        await expect(page.locator(OPEN_BTN)).toBeFocused();

        // Overlay (click dialog's own blank/backdrop area)
        await page.click(OPEN_BTN);
        await page.click(CLOSE_BTN);
        expect(await isOpen(page)).toBe(false);
        await expect(page.locator(OPEN_BTN)).toBeFocused();

        // C. Tab focus trap loops inside dialog
        await page.click(OPEN_BTN);
        await page.mouse.click(4, 4);
        expect(await isOpen(page)).toBe(false);
        await expect(page.locator(OPEN_BTN)).toBeFocused();
    });

    test("From last focusable element forward → back to first (close key)", async ({ page }) => {
        await mount(page);
        await page.click(OPEN_BTN);
        await expect(page.locator(INPUT)).toBeFocused();

        // From first backward → back to last
        await page.locator(SUBMIT).focus();
        await page.keyboard.press("Tab");
        await expect(page.locator(CLOSE_BTN)).toBeFocused();

        // First item, previous → wraps to last item
        await page.keyboard.press("Shift+Tab");
        await expect(page.locator(SUBMIT)).toBeFocused();
    });

    test("Re-typing clears error state", async ({ page }) => {
        await mount(page);
        await page.click(OPEN_BTN);
        await page.fill(INPUT, WRONG);
        await page.click(SUBMIT);

        await expect(page.locator(ERROR)).toBeVisible();
        await expect(page.locator(ERROR)).toHaveText("Wrong password, please try again.");
        await expect(page.locator(ERROR)).toHaveAttribute("role", "alert");
        await expect(page.locator(INPUT)).toHaveAttribute("aria-invalid", "true");
        await expect(page.locator(INPUT)).toBeFocused();
        expect(await isOpen(page), "Dialog remains open after error").toBe(true);
        await expect(page.locator(OUTPUT)).toBeHidden();

        // Empty submit has dedicated copy
        await page.fill(INPUT, "x");
        await expect(page.locator(ERROR)).toBeHidden();
        await expect(page.locator(INPUT)).not.toHaveAttribute("aria-invalid", "true");

        // Empty commit has dedicated copy
        await page.fill(INPUT, "");
        await page.click(SUBMIT);
        await expect(page.locator(ERROR)).toHaveText("Please enter a password");
    });

    test("Cache channel: auto-unlock on refresh (sessionStorage, tab scope)", async ({ page }) => {
        await mount(page);
        await page.click(OPEN_BTN);
        await page.fill(INPUT, PASSWORD);
        await page.click(SUBMIT);

        await expect(page.locator(OUTPUT)).toBeVisible();
        await expect(page.locator(OUTPUT)).toContainText("This is the decrypted body.");
        await expect(page.locator(GATE)).toBeHidden();
        expect(await isOpen(page)).toBe(false);
        expect(
            await page.evaluate(
                (sel) => document.activeElement?.id === sel.replace("#", ""),
                OUTPUT,
            ),
        ).toBe(true);

        // E2. Cache key unrelated to article: unlock one article and another in same tab auto-unlocks, AAD still validates per article
        await page.reload();
        await mount(page);
        await expect(page.locator(OUTPUT)).toBeVisible({ timeout: 5000 });
    });

    test("E2. Cache key is independent of the article: after unlocking one article, another article in the same tab auto-unlocks, and AAD is still validated per article", async ({
        page,
    }) => {
        await mount(page);
        await page.click(OPEN_BTN);
        await page.fill(INPUT, PASSWORD);
        await page.click(SUBMIT);
        await expect(page.locator(OUTPUT)).toBeVisible();

        // The second block is encrypted with a different slug (different AAD, different ciphertext) under the same passphrase: if the cache key tracks the slug,
        // it falls back to the gate state here; when the cache key is independent of the post, it hits directly, and decryption still uses the respective slug as AAD.
        await mountFixture(page, fixture2, OPEN_BTN2);
        await expect(page.locator(OUTPUT2)).toBeVisible({ timeout: 5000 });
        await expect(page.locator(OUTPUT2)).toContainText("Body of the second post.");
        await expect(page.locator("#encrypted-gate-fx2")).toBeHidden();
    });

    test("F. Visual: centered on desktop / bottom-aligned at 390 / no animation under reduced-motion", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await mount(page);
        await page.click(OPEN_BTN);
        await expect(page.locator(DIALOG)).toBeVisible();

        const desktop = await page.locator(DIALOG).boundingBox();
        const vw = await page.evaluate(() => window.innerWidth);
        const vh = await page.evaluate(() => window.innerHeight);
        expect(desktop).not.toBeNull();
        const cx = desktop!.x + desktop!.width / 2;
        // Tolerance 10px: classic macOS scrollbars take 15px from the ICB (dialog is centered in the top layer,
        // so the center shifts 7.5px toward the scrollbar side). This is not a layout bug
        expect(Math.abs(cx - vw / 2)).toBeLessThan(10);
        expect(Math.abs(desktop!.y + desktop!.height / 2 - vh / 2)).toBeLessThan(vh * 0.15);

        if (SHOTS) {
            await setTheme(page, "light");
            await page.screenshot({ path: path.join(SHOT_DIR, "unlock-desktop-light.png") });
            await setTheme(page, "dark");
            await page.screenshot({ path: path.join(SHOT_DIR, "unlock-desktop-dark.png") });
        }

        await page.setViewportSize({ width: 390, height: 844 });
        await expect(page.locator(DIALOG)).toBeVisible();
        const mobile = await page.locator(DIALOG).boundingBox();
        const mw = await page.evaluate(() => window.innerWidth);
        const mh = await page.evaluate(() => window.innerHeight);
        expect(mobile).not.toBeNull();
        // Bottom full-width: width ≈ available viewport width (macOS classic scrollbar consumes 15px, tolerance 16), bottom edge flush with viewport bottom (±2px)
        expect(mobile!.width).toBeGreaterThanOrEqual(mw - 16);
        const bottom = mobile!.y + mobile!.height;
        expect(Math.abs(bottom - mh)).toBeLessThan(2);

        if (SHOTS) {
            await page.screenshot({ path: path.join(SHOT_DIR, "unlock-mobile-390.png") });
        }

        // reduced motion: panel 0 animation
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.keyboard.press("Escape");
        await page.click(OPEN_BTN);
        const animations = await page.evaluate((sel) => {
            const panel = document.querySelector(`${sel} .enc-dialog__panel`) as HTMLElement | null;
            const dialog = document.querySelector(sel) as HTMLElement | null;
            return {
                panel: panel ? getComputedStyle(panel).animationName : "missing",
                dialog: dialog ? getComputedStyle(dialog).animationName : "missing",
            };
        }, DIALOG);
        expect(animations.panel).toBe("none");
        expect(animations.dialog).toBe("none");
    });

    test("G. axe: open state / error state serious critical = 0 (light + dark)", async ({
        page,
    }) => {
        await mount(page);
        for (const theme of ["light", "dark"] as const) {
            await setTheme(page, theme);
            await page.click(OPEN_BTN);
            await settle(page);
            const openState = await axe(page, DIALOG);
            expect(openState.serious, `${theme} open: ${openState.ids.join(",")}`).toBe(0);

            await page.fill(INPUT, WRONG);
            await page.click(SUBMIT);
            await expect(page.locator(ERROR)).toBeVisible();
            const errorState = await axe(page, BLOCK);
            expect(errorState.serious, `${theme} error: ${errorState.ids.join(",")}`).toBe(0);

            if (SHOTS && theme === "dark") {
                await page.screenshot({ path: path.join(SHOT_DIR, "unlock-error-dark.png") });
            }
            await page.keyboard.press("Escape");
        }
    });

    test("H. No secrets: console no passwords, page source no passwords", async ({ page }) => {
        const logs: string[] = [];
        page.on("console", (msg) => logs.push(msg.text()));
        await mount(page);
        await page.click(OPEN_BTN);
        await page.fill(INPUT, PASSWORD);
        await page.click(SUBMIT);
        await expect(page.locator(OUTPUT)).toBeVisible();

        expect(logs.join("\n")).not.toContain(PASSWORD);
        const html = await page.content();
        expect(html).not.toContain(PASSWORD);
    });
});

test("unlock next rejects backslash outbound paths", async ({ page }) => {
    let redeemCount = 0;
    let externalNavigationAttempted = false;
    await page.route("**/api/pay/redeem", async (route) => {
        redeemCount += 1;
        if (redeemCount === 1) {
            await route.fulfill({
                status: 400,
                contentType: "application/json",
                body: JSON.stringify({ error: "invalid_code" }),
            });
            return;
        }
        await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ ok: true }),
        });
    });
    await page.route("**://evil.com/**", async (route) => {
        externalNavigationAttempted = true;
        await route.abort();
    });

    await page.goto("/unlock/?next=/%5Cevil.com");
    const origin = new URL(page.url()).origin;
    await expect(page.locator("[data-paid-unlock-page]")).toBeVisible();
    await expect(page.locator(".paid-note code")).toHaveCount(0);

    await page.locator("[data-paid-unlock-input]").fill("invalid");
    await page.locator("[data-paid-unlock-submit]").click();
    await expect(page.locator("[data-paid-unlock-status]")).toContainText("not valid");
    expect(new URL(page.url()).origin).toBe(origin);
    expect(new URL(page.url()).hostname).not.toBe("evil.com");

    await page.locator("[data-paid-unlock-input]").fill("valid");
    await page.locator("[data-paid-unlock-submit]").click();
    await page.waitForURL((url) => url.origin === origin && url.pathname === "/", {
        timeout: 5000,
    });
    await page.waitForTimeout(250);
    expect(redeemCount).toBe(2);
    expect(externalNavigationAttempted).toBe(false);
    expect(new URL(page.url()).origin).toBe(origin);
    expect(new URL(page.url()).hostname).not.toBe("evil.com");
});

test("M7-5b fixture self-test: plugin still compiles encrypted blocks (buildEncryptedFixture co-located with rehype plugin)", () => {
    expect(typeof rehypeEncrypted).toBe("function");
    expect(fixture.css).toContain(".enc-dialog");
    expect(fixture.html).toContain('role="dialog"');
    expect(fixture.html).toContain('aria-modal="true"');
});

test("M7-5b plugin e2e:::encrypted wrapper → output contains styles + dialog + inline script, and no plaintext", () => {
    // Red light at "real hast tree → plugin" layer: fixture only covers block itself, not tree-level style injection and raw script
    const tree = {
        type: "root",
        children: [
            {
                type: "element",
                tagName: "div",
                properties: {
                    className: ["encrypted-container-wrapper"],
                    "data-password": PASSWORD,
                    "data-hint": HINT,
                },
                children: [
                    {
                        type: "element",
                        tagName: "p",
                        properties: {},
                        children: [{ type: "text", value: "Ciphertext body" }],
                    },
                ],
            },
            {
                type: "element",
                tagName: "div",
                properties: {
                    className: ["encrypted-container-wrapper"],
                    "data-password": PASSWORD,
                },
                children: [
                    {
                        type: "element",
                        tagName: "p",
                        properties: {},
                        children: [{ type: "text", value: "Second block" }],
                    },
                ],
            },
        ],
    };
    rehypeEncrypted()(
        tree as never,
        {
            path: `${process.cwd()}/src/content/article/plugin-e2e.md`,
        } as never,
    );
    const html = toHtml(tree as never, { allowDangerousHtml: true });

    // Both blocks compile, styles injected only once (per-tree)
    expect(html.match(/data-encrypted-styles/g) ?? []).toHaveLength(1);
    expect(html.match(/role="dialog"/g) ?? []).toHaveLength(2);
    expect(html).toContain(".enc-dialog");
    expect(html).toContain("<script>");
    expect(html).toContain("PBKDF2");
    // Plaintext password and plaintext body do not appear in artifacts
    expect(html).not.toContain(PASSWORD);
    expect(html).not.toContain("Ciphertext body");
});
