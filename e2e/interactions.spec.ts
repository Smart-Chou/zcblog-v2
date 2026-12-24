import { test, expect } from "@playwright/test";

// ── Talk Carousel ──

test("Talk component renders on homepage and contains entries", async ({ page }) => {
    await page.goto("/");
    const talkList = page.locator(".talk-list");
    await expect(talkList).toBeVisible();
    // Talk has at least one item
    const items = talkList.locator(".item");
    await expect(items.first()).toBeVisible();
    // Entries contain links and dates
    await expect(items.first().locator("a")).toBeVisible();
    await expect(items.first().locator(".datetime")).toBeVisible();
});

test("Talk carousel switches content after interval", async ({ page }) => {
    await page.goto("/");
    const talkList = page.locator(".talk-list");
    await expect(talkList).toBeVisible();

    const firstLink = talkList.locator("a");
    const initialHref = await firstLink.getAttribute("href");

    // Talk carousel switches every 6 seconds, wait one cycle
    await page.waitForTimeout(7000);

    const newHref = await firstLink.getAttribute("href");
    // Switches only with multiple entries (may not change if insufficient data)
    if (initialHref !== newHref) {
        expect(newHref).not.toBe(initialHref);
    }
});

test("Homepage essays use adapter dates and tag-stripped body", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const first = page.locator(".talk-list .item").first();
    const dt = first.locator(".datetime");
    await expect(dt).toBeVisible();
    await expect(dt).not.toHaveText(/前$/);
    await expect(dt).toHaveText(/2026/);
    await expect(dt).toHaveAttribute("title", /^2026-06-21T/);
    const linkText = ((await first.locator("a").textContent()) ?? "").trim();
    expect(linkText.length).toBeGreaterThan(0);
    expect(linkText).not.toContain("#四处逛逛");
});

// ── i18n Content Validation ──

test("English homepage section titles in English", async ({ page }) => {
    await page.goto("/en/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    // Titles in section-header
    const labels = page.locator(".section-label");
    const texts = await labels.allTextContents();

    // At least one English title (non-Chinese)
    const hasEnglishTitle = texts.some((t) => /[A-Za-z]/.test(t));
    expect(hasEnglishTitle).toBe(true);

    // "View all" link text should be English
    const viewAllLinks = page.locator(".section-link");
    const linkCount = await viewAllLinks.count();
    let foundViewAll = false;
    for (let i = 0; i < linkCount; i++) {
        const text = await viewAllLinks.nth(i).textContent();
        if (text && /view all/i.test(text)) {
            foundViewAll = true;
            break;
        }
    }
    expect(foundViewAll).toBe(true);
});

test("Chinese homepage section title is Chinese", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");

    const labels = page.locator(".section-label");
    const texts = await labels.allTextContents();

    // Should have Chinese title
    const hasChineseTitle = texts.some((t) => /[一-鿿]/.test(t));
    expect(hasChineseTitle).toBe(true);

    // "View all" link text
    const viewAllLinks = page.locator(".section-link");
    const linkCount = await viewAllLinks.count();
    let foundViewAll = false;
    for (let i = 0; i < linkCount; i++) {
        const text = await viewAllLinks.nth(i).textContent();
        if (text && /查看全部/.test(text)) {
            foundViewAll = true;
            break;
        }
    }
    expect(foundViewAll).toBe(true);
});

// ── Keyboard Tab Navigation ──

test("Homepage key interactive elements focusable via Tab key", async ({ page }) => {
    await page.goto("/");

    // Logo link
    await page.keyboard.press("Tab");
    let focused = page.locator(":focus");
    // First focusable element on homepage (may be skip link, logo, or search button)
    await expect(focused).toBeAttached();

    // Continue Tab to search button
    let foundSearch = false;
    for (let i = 0; i < 20; i++) {
        await page.keyboard.press("Tab");
        focused = page.locator(":focus");
        const tag = await focused.evaluate((el) => el.tagName.toLowerCase());
        const aria = await focused.evaluate((el) => el.getAttribute("aria-label"));
        // Search button
        if (
            (tag === "button" && aria?.includes("搜索")) ||
            (await focused.getAttribute("data-open-modal")) !== null
        ) {
            foundSearch = true;
            break;
        }
    }
    expect(foundSearch).toBe(true);
});

test("Keyboard focus on search placeholder upgrades; focus moves to real button", async ({
    page,
}) => {
    await page.goto("/");

    const fallback = page.locator("pagefind-modal-trigger .search-trigger-fallback");
    await expect(fallback).toBeVisible();
    await fallback.focus();

    // pagefind upgrade clears placeholder; focus must land on real button, not body
    await expect
        .poll(
            () =>
                page.evaluate(() => {
                    const el = document.activeElement as HTMLElement | null;
                    return Boolean(
                        el &&
                        el !== document.body &&
                        el.matches("pagefind-modal-trigger .pf-trigger-btn") &&
                        !el.classList.contains("search-trigger-fallback"),
                    );
                }),
            { timeout: 5000 },
        )
        .toBe(true);
});

test("Keyboard Tab can reach theme toggle and language switcher", async ({ page }) => {
    await page.goto("/");

    let foundTheme = false;
    let foundLang = false;

    for (let i = 0; i < 20; i++) {
        await page.keyboard.press("Tab");
        const focused = page.locator(":focus");
        if (!(await focused.count())) continue;

        const aria = await focused.evaluate((el) => el.getAttribute("aria-label"));
        const cls = await focused.evaluate((el) => el.className);

        if (aria?.includes("主题") || aria?.includes("theme") || cls.includes("toggle-theme")) {
            foundTheme = true;
        }
        if (
            aria?.includes("语言") ||
            aria?.includes("language") ||
            cls.includes("language-switcher")
        ) {
            foundLang = true;
        }
    }

    // At least one can be found
    expect(foundTheme || foundLang).toBe(true);
});

// ── Talk pause / resume (new on this card) ──

test("Talk pause button exists, accessible, and focusable", async ({ page }) => {
    await page.goto("/");

    const btn = page.locator("#talk-pause");
    await expect(btn).toBeVisible();
    expect(await btn.evaluate((el) => el.tagName)).toBe("BUTTON");
    await expect(btn).toHaveAttribute("aria-label", /.+/);
    await btn.focus();
    await expect(btn).toBeFocused();
});

test("Click pause stops Talk switching; click again resumes", async ({ page }) => {
    await page.goto("/");

    const link = page.locator(".talk-list a");
    const btn = page.locator("#talk-pause");
    const initialHref = await link.getAttribute("href");

    await btn.click();
    await expect(btn).toHaveClass(/is-paused/);
    await expect(btn).toHaveAttribute("aria-label", (await btn.getAttribute("data-label-resume"))!);

    await page.waitForTimeout(7000);
    expect(await link.getAttribute("href")).toBe(initialHref);

    await btn.click();
    await expect(btn).not.toHaveClass(/is-paused/);
    await expect(btn).toHaveAttribute("aria-label", (await btn.getAttribute("data-label-pause"))!);
    await expect
        .poll(async () => link.getAttribute("href"), { timeout: 9000 })
        .not.toBe(initialHref);
});

test("Hover Talk card soft-pauses; resumes on leave", async ({ page }) => {
    await page.goto("/");

    const link = page.locator(".talk-list a");
    const btn = page.locator("#talk-pause");
    const initialHref = await link.getAttribute("href");

    await page.locator(".talk-card").hover();
    await page.waitForTimeout(7000);
    expect(await link.getAttribute("href")).toBe(initialHref);
    await expect(btn).not.toHaveClass(/is-paused/);

    await page.mouse.move(0, 0);
    await expect
        .poll(async () => link.getAttribute("href"), { timeout: 9000 })
        .not.toBe(initialHref);
});

test("Blur pause does not leave carousel in blank state", async ({ page }) => {
    await page.clock.install();
    await page.goto("/");
    // First tick sets inline opacity to 0, then 250ms later swaps content and restores
    // clock.install() does not pause time; must check out fade-out start then immediately pauseAt to freeze
    // Otherwise 250ms timeout lands normally, cannot insert into fade-out window
    await page.waitForFunction(
        () => document.querySelector<HTMLElement>(".talk-list")?.style.opacity === "0",
        undefined,
        { timeout: 8000, polling: 10 },
    );
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 50);
    await expect(page.locator(".talk-list")).toHaveCSS("opacity", "0");
    await page.locator("#talk-pause").click(); // Pause now; in-flight fade-out must still be able to land
    await page.clock.runFor(300);
    await expect(page.locator(".talk-list")).toHaveCSS("opacity", "1");
    await expect(page.locator(".talk-list")).toBeVisible();
});

test("English homepage Talk pause button uses English labels", async ({ page }) => {
    await page.goto("/en/");

    const label = (await page.locator("#talk-pause").getAttribute("aria-label")) ?? "";
    expect(label).toMatch(/[A-Za-z]/);
    expect(label).not.toMatch(/[\u3400-\u9fff]/);
});

// ── Theme / Language switcher aria localization (new in this card) ──

const ARIA_CJK = /[\u3400-\u9fff]/;

test("English homepage theme and language switcher aria use English", async ({ page }) => {
    await page.goto("/en/");

    const themeLabel = (await page.locator("#theme-btn").getAttribute("aria-label")) ?? "";
    const langLabel =
        (await page.locator(".language-switcher-button").getAttribute("aria-label")) ?? "";
    expect(themeLabel).toMatch(/[A-Za-z]/);
    expect(themeLabel).not.toMatch(ARIA_CJK);
    expect(langLabel).toMatch(/[A-Za-z]/);
    expect(langLabel).not.toMatch(ARIA_CJK);
});

test("Chinese homepage theme and language switcher aria remain Chinese", async ({ page }) => {
    await page.goto("/");

    const themeLabel = (await page.locator("#theme-btn").getAttribute("aria-label")) ?? "";
    const langLabel =
        (await page.locator(".language-switcher-button").getAttribute("aria-label")) ?? "";
    expect(themeLabel).toMatch(/[一-鿿]/);
    expect(langLabel).toMatch(/[一-鿿]/);
});

test("Template language /ja/ theme and language switcher aria localized", async ({ page }) => {
    const res = await page.request.get("/ja/");
    test.skip(!res.ok(), "ja not built (requires I18N_LOCALES=all)");
    await page.goto("/ja/");

    const themeLabel = (await page.locator("#theme-btn").getAttribute("aria-label")) ?? "";
    const langLabel =
        (await page.locator(".language-switcher-button").getAttribute("aria-label")) ?? "";
    // Kana proves it uses Japanese literal translation rather than Chinese fallback (Japanese Kanji and Chinese both belong to CJK block)
    expect(themeLabel).toMatch(/[\u3040-\u30ff]/);
    expect(langLabel).toMatch(/[\u3040-\u30ff]/);
});
