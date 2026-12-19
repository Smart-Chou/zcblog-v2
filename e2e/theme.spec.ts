import { test, expect } from "@playwright/test";

test("主题按钮存在", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#theme-btn")).toBeVisible();
});

test("点击主题按钮切换暗色模式", async ({ page }) => {
    await page.goto("/");
    const btn = page.locator("#theme-btn");
    const isDark = (await page.locator("html").getAttribute("data-theme")) === "dark";
    await btn.click();
    if (isDark) {
        await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
    } else {
        await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    }
});

test("连续点击两次回到原始状态", async ({ page }) => {
    await page.goto("/");
    const isDarkBefore = (await page.locator("html").getAttribute("data-theme")) === "dark";
    const btn = page.locator("#theme-btn");
    await btn.click();
    await btn.click();
    const isDarkAfter = (await page.locator("html").getAttribute("data-theme")) === "dark";
    expect(isDarkAfter).toBe(isDarkBefore);
});

test("主题偏好持久化到 localStorage", async ({ page }) => {
    await page.goto("/");
    const btn = page.locator("#theme-btn");
    const isDarkBefore = (await page.locator("html").getAttribute("data-theme")) === "dark";
    await btn.click();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(500);
    const isDarkAfter = (await page.locator("html").getAttribute("data-theme")) === "dark";
    expect(isDarkAfter).not.toBe(isDarkBefore);
});

test("英文页面主题切换正常", async ({ page }) => {
    await page.goto("/en/");
    const btn = page.locator("#theme-btn");
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", /dark|light/);
});

test("系统主题变化只应用不落盘，且之后仍跟随系统（F-30）", async ({ page }) => {
    const stored = () => page.evaluate(() => localStorage.getItem("preferredTheme"));

    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.evaluate(() => localStorage.removeItem("preferredTheme"));
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    expect(await stored()).toBeNull();

    // ① 系统切深色：主题跟随，但不得写入偏好
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await stored(), "系统变化不得固化为显式选择").toBeNull();

    // ② 再切回浅色仍要跟随（修复前这一步停在 dark）
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    expect(await stored()).toBeNull();

    // ③ 用户显式点击后，系统变化不再覆盖
    await page.locator("#theme-btn").click();
    expect(await stored(), "用户显式切换必须落盘").not.toBeNull();

    // ④ 显式选择后，系统变化不得覆盖（防「守卫被删」仍绿）
    const chosen = await stored();
    expect(chosen).not.toBeNull();
    const installChangeWaiter = () =>
        page.evaluate(() => {
            (window as unknown as { __themeChangeSeen: Promise<void> }).__themeChangeSeen =
                new Promise<void>((resolve) => {
                    matchMedia("(prefers-color-scheme: dark)").addEventListener(
                        "change",
                        () => resolve(),
                        { once: true },
                    );
                });
        });
    const waitForChange = () =>
        page.evaluate(
            () => (window as unknown as { __themeChangeSeen: Promise<void> }).__themeChangeSeen,
        );
    // 当前系统已是 light；先切到显式选择同侧，保证下一行一定产生 matchMedia change
    await installChangeWaiter();
    await page.emulateMedia({ colorScheme: chosen === "dark" ? "dark" : "light" });
    await waitForChange();
    // change 事件是异步派发的；等最终事件真正送达后再断言
    await installChangeWaiter();
    await page.emulateMedia({ colorScheme: chosen === "dark" ? "light" : "dark" });
    await waitForChange();
    await expect(page.locator("html")).toHaveAttribute("data-theme", chosen!);
    expect(await stored()).toBe(chosen);
});

test("主题过渡类生效，基础状态不强制禁用过渡", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const durations = await page.evaluate(() => {
        const root = document.documentElement;
        const read = () => ({
            html: getComputedStyle(root).transitionDuration,
            body: getComputedStyle(document.body).transitionDuration,
        });
        const before = read();
        root.classList.add("theme-transitions-enabled");
        const after = read();
        root.classList.remove("theme-transitions-enabled");
        return { before, after };
    });
    expect(durations.before.html).toBe("0s");
    expect(durations.before.body).toBe("0s");
    expect(durations.after.html).not.toBe("0s");
    expect(durations.after.body).not.toBe("0s");
});
