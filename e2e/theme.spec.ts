import { test, expect } from "@playwright/test";

test("Theme button exists", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#theme-btn")).toBeVisible();
});

test("Clicking theme button switches to dark mode", async ({ page }) => {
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

test("Two consecutive clicks return to original state", async ({ page }) => {
    await page.goto("/");
    const isDarkBefore = (await page.locator("html").getAttribute("data-theme")) === "dark";
    const btn = page.locator("#theme-btn");
    await btn.click();
    await btn.click();
    const isDarkAfter = (await page.locator("html").getAttribute("data-theme")) === "dark";
    expect(isDarkAfter).toBe(isDarkBefore);
});

test("Theme preference persists to localStorage", async ({ page }) => {
    await page.goto("/");
    const btn = page.locator("#theme-btn");
    const isDarkBefore = (await page.locator("html").getAttribute("data-theme")) === "dark";
    await btn.click();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(500);
    const isDarkAfter = (await page.locator("html").getAttribute("data-theme")) === "dark";
    expect(isDarkAfter).not.toBe(isDarkBefore);
});

test("Theme switching works on English pages", async ({ page }) => {
    await page.goto("/en/");
    const btn = page.locator("#theme-btn");
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", /dark|light/);
});

test("System theme changes apply but aren't saved, and continue to follow system (F-30)", async ({
    page,
}) => {
    const stored = () => page.evaluate(() => localStorage.getItem("preferredTheme"));

    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.evaluate(() => localStorage.removeItem("preferredTheme"));
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    expect(await stored()).toBeNull();

    // ① System switches to dark: theme follows, but preference isn't written
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await stored(), "System changes must not be frozen as explicit selections.").toBeNull();

    // ② Switching back to light still follows (stuck on dark before fix)
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    expect(await stored()).toBeNull();

    // ③ After explicit user click, system changes no longer override
    await page.locator("#theme-btn").click();
    expect(await stored(), "Explicit user toggle must be committed to disk.").not.toBeNull();

    // ④ After explicit selection, system changes must not override (prevents false positives if guard is removed)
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
    // Current system is already light; first switch to explicit selection on the same side, ensure the next line definitely produces a matchMedia change
    await installChangeWaiter();
    await page.emulateMedia({ colorScheme: chosen === "dark" ? "dark" : "light" });
    await waitForChange();
    // The change event is asynchronously dispatched; wait until the final event is truly delivered before asserting
    await installChangeWaiter();
    await page.emulateMedia({ colorScheme: chosen === "dark" ? "light" : "dark" });
    await waitForChange();
    await expect(page.locator("html")).toHaveAttribute("data-theme", chosen!);
    expect(await stored()).toBe(chosen);
});

test("Theme transition class takes effect, base state does not forcibly disable transition", async ({
    page,
}) => {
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
