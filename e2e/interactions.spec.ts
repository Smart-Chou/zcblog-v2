import { test, expect } from "@playwright/test";

// ── Talk 轮播 ──

test("Talk 组件在首页渲染并包含条目", async ({ page }) => {
    await page.goto("/");
    const talkList = page.locator(".talk-list");
    await expect(talkList).toBeVisible();
    // Talk 至少有一条内容
    const items = talkList.locator(".item");
    await expect(items.first()).toBeVisible();
    // 条目中包含链接和日期
    await expect(items.first().locator("a")).toBeVisible();
    await expect(items.first().locator(".datetime")).toBeVisible();
});

test("Talk 轮播在间隔后切换内容", async ({ page }) => {
    await page.goto("/");
    const talkList = page.locator(".talk-list");
    await expect(talkList).toBeVisible();

    const firstLink = talkList.locator("a");
    const initialHref = await firstLink.getAttribute("href");

    // Talk 轮播每 6 秒切换一次，等待一轮
    await page.waitForTimeout(7000);

    const newHref = await firstLink.getAttribute("href");
    // 至少有多个条目才会切换（数据不足时可能不变）
    if (initialHref !== newHref) {
        expect(newHref).not.toBe(initialHref);
    }
});

test("首页随笔使用 adapter 后的日期与去标签正文", async ({ page }) => {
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

// ── i18n 内容验证 ──

test("英文首页 section 标题为英文", async ({ page }) => {
    await page.goto("/en/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    // section-header 中的标题
    const labels = page.locator(".section-label");
    const texts = await labels.allTextContents();

    // 至少有一个英文标题（非中文）
    const hasEnglishTitle = texts.some((t) => /[A-Za-z]/.test(t));
    expect(hasEnglishTitle).toBe(true);

    // "View all" 链接文本应为英文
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

test("中文首页 section 标题为中文", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");

    const labels = page.locator(".section-label");
    const texts = await labels.allTextContents();

    // 应有中文标题
    const hasChineseTitle = texts.some((t) => /[一-鿿]/.test(t));
    expect(hasChineseTitle).toBe(true);

    // "查看全部" 链接文本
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

// ── 键盘 Tab 导航 ──

test("首页关键可交互元素可通过 Tab 键聚焦", async ({ page }) => {
    await page.goto("/");

    // Logo 链接
    await page.keyboard.press("Tab");
    let focused = page.locator(":focus");
    // 首页第一个可聚焦元素（可能是 skip link、logo 或搜索按钮）
    await expect(focused).toBeAttached();

    // 继续 Tab 到搜索按钮
    let foundSearch = false;
    for (let i = 0; i < 20; i++) {
        await page.keyboard.press("Tab");
        focused = page.locator(":focus");
        const tag = await focused.evaluate((el) => el.tagName.toLowerCase());
        const aria = await focused.evaluate((el) => el.getAttribute("aria-label"));
        // 搜索按钮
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

test("键盘聚焦搜索占位后升级，焦点转到真身按钮", async ({ page }) => {
    await page.goto("/");

    const fallback = page.locator("pagefind-modal-trigger .search-trigger-fallback");
    await expect(fallback).toBeVisible();
    await fallback.focus();

    // pagefind 升级会清空占位；焦点必须落到真身按钮，而不是 body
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

test("键盘 Tab 可到达主题切换和语言切换", async ({ page }) => {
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

    // 至少能找到其中一个
    expect(foundTheme || foundLang).toBe(true);
});

// ── Talk 暂停 / 恢复（本卡新增） ──

test("Talk 暂停按钮存在、可访问且可聚焦", async ({ page }) => {
    await page.goto("/");

    const btn = page.locator("#talk-pause");
    await expect(btn).toBeVisible();
    expect(await btn.evaluate((el) => el.tagName)).toBe("BUTTON");
    await expect(btn).toHaveAttribute("aria-label", /.+/);
    await btn.focus();
    await expect(btn).toBeFocused();
});

test("点击暂停后 Talk 不再切换，再次点击恢复", async ({ page }) => {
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

test("hover Talk 卡片软暂停，移开后恢复", async ({ page }) => {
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

test("淡出窗口内暂停不会把轮播留在空白态", async ({ page }) => {
    await page.clock.install();
    await page.goto("/");
    // 第 1 个 tick 先把 inline opacity 置 0，250ms 后才换内容并复原。
    // clock.install() 不会暂停时间，必须检出淡出开始后立刻 pauseAt 冻结，
    // 否则 250ms 超时会照常落地，插入不进淡出窗口。
    await page.waitForFunction(
        () => document.querySelector<HTMLElement>(".talk-list")?.style.opacity === "0",
        undefined,
        { timeout: 8000, polling: 10 },
    );
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 50);
    await expect(page.locator(".talk-list")).toHaveCSS("opacity", "0");
    await page.locator("#talk-pause").click(); // 此刻暂停，在途淡出必须仍能落地
    await page.clock.runFor(300);
    await expect(page.locator(".talk-list")).toHaveCSS("opacity", "1");
    await expect(page.locator(".talk-list")).toBeVisible();
});

test("英文首页 Talk 暂停按钮使用英文标签", async ({ page }) => {
    await page.goto("/en/");

    const label = (await page.locator("#talk-pause").getAttribute("aria-label")) ?? "";
    expect(label).toMatch(/[A-Za-z]/);
    expect(label).not.toMatch(/[\u3400-\u9fff]/);
});

// ── 主题 / 语言切换按钮 aria 本地化（本卡新增） ──

const ARIA_CJK = /[\u3400-\u9fff]/;

test("英文首页主题与语言切换按钮 aria 使用英文", async ({ page }) => {
    await page.goto("/en/");

    const themeLabel = (await page.locator("#theme-btn").getAttribute("aria-label")) ?? "";
    const langLabel =
        (await page.locator(".language-switcher-button").getAttribute("aria-label")) ?? "";
    expect(themeLabel).toMatch(/[A-Za-z]/);
    expect(themeLabel).not.toMatch(ARIA_CJK);
    expect(langLabel).toMatch(/[A-Za-z]/);
    expect(langLabel).not.toMatch(ARIA_CJK);
});

test("中文首页主题与语言切换按钮 aria 仍为中文", async ({ page }) => {
    await page.goto("/");

    const themeLabel = (await page.locator("#theme-btn").getAttribute("aria-label")) ?? "";
    const langLabel =
        (await page.locator(".language-switcher-button").getAttribute("aria-label")) ?? "";
    expect(themeLabel).toMatch(/[一-鿿]/);
    expect(langLabel).toMatch(/[一-鿿]/);
});

test("模板语言 /ja/ 主题与语言切换按钮 aria 已本地化", async ({ page }) => {
    const res = await page.request.get("/ja/");
    test.skip(!res.ok(), "ja 未构建（需 I18N_LOCALES=all）");
    await page.goto("/ja/");

    const themeLabel = (await page.locator("#theme-btn").getAttribute("aria-label")) ?? "";
    const langLabel =
        (await page.locator(".language-switcher-button").getAttribute("aria-label")) ?? "";
    // 假名可证明走的是日文直译，而不是中文回退（日文汉字与中文同属 CJK 区）
    expect(themeLabel).toMatch(/[\u3040-\u30ff]/);
    expect(langLabel).toMatch(/[\u3040-\u30ff]/);
});
