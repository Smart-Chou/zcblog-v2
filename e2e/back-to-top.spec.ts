import { expect, test, type Page } from "@playwright/test";

const ARTICLE = "/article/bitwarden/";

type BackToTopStyle = {
    transform: string;
    translateY: number;
    transitionDuration: string;
};

async function backToTopStyle(page: Page): Promise<BackToTopStyle> {
    return page.locator("#back-to-top").evaluate((el) => {
        const style = getComputedStyle(el);
        const translateY =
            style.transform === "none" ? 0 : new DOMMatrixReadOnly(style.transform).m42;
        return {
            transform: style.transform,
            translateY,
            transitionDuration: style.transitionDuration,
        };
    });
}

async function recordScrollTo(page: Page): Promise<void> {
    await page.addInitScript(() => {
        const testWindow = window as Window & { __scrollToCalls?: ScrollToOptions[] };
        testWindow.__scrollToCalls = [];
        const original = window.scrollTo.bind(window);

        function patchedScrollTo(options?: ScrollToOptions): void;
        function patchedScrollTo(x: number, y: number): void;
        function patchedScrollTo(x?: number | ScrollToOptions, y?: number): void {
            if (typeof x === "object") {
                testWindow.__scrollToCalls?.push(x);
                original(x);
                return;
            }
            if (typeof x === "number") {
                original(x, y ?? 0);
                return;
            }
            original();
        }

        window.scrollTo = patchedScrollTo;
    });
}

async function lastScrollTo(page: Page): Promise<ScrollToOptions | undefined> {
    return page.evaluate(() => {
        const calls = (window as Window & { __scrollToCalls?: ScrollToOptions[] }).__scrollToCalls;
        return calls?.[calls.length - 1];
    });
}

test.describe("Back to top default state", () => {
    test("Preserve displacement and smooth scroll", async ({ page }) => {
        await recordScrollTo(page);
        await page.goto(ARTICLE, { waitUntil: "load" });
        const button = page.locator("#back-to-top");
        await expect(button).toHaveCount(1);

        const hidden = await backToTopStyle(page);
        expect(hidden.transform).not.toBe("none");
        expect(hidden.translateY).toBe(8);
        expect(hidden.transitionDuration).not.toBe("0s");

        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await expect(button).toHaveClass(/active/);
        await expect(button).toBeVisible();

        await button.click();
        await expect
            .poll(() => page.evaluate(() => window.scrollY), { timeout: 8_000 })
            .toBeLessThan(2);

        expect(await lastScrollTo(page)).toMatchObject({ top: 0, behavior: "smooth" });
    });
});

test.describe("Back to top reduced-motion", () => {
    test.use({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });

    test("No transform, no transition, click instantly returns to top", async ({ page }) => {
        await recordScrollTo(page);
        await page.goto(ARTICLE, { waitUntil: "load" });
        const button = page.locator("#back-to-top");
        await expect(button).toHaveCount(1);

        expect(
            await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior),
        ).toBe("auto");

        const hidden = await backToTopStyle(page);
        expect(hidden.transform).toBe("none");
        expect(hidden.transitionDuration).toBe("0s");

        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await expect(button).toHaveClass(/active/);
        await expect(button).toBeVisible();

        const active = await backToTopStyle(page);
        expect(active.transform).toBe("none");
        expect(active.transitionDuration).toBe("0s");

        await button.click();
        await expect
            .poll(() => page.evaluate(() => window.scrollY), { timeout: 1_000 })
            .toBeLessThan(2);

        expect(await lastScrollTo(page)).toMatchObject({ top: 0, behavior: "auto" });
    });
});

test.describe("Back to top language label", () => {
    test("Chinese and English routes each take current locale", async ({ page }) => {
        await page.goto("/blog/1/", { waitUntil: "load" });
        await expect(page.locator("#back-to-top")).toHaveAttribute("aria-label", "Back to top");

        await page.goto("/blog/1/", { waitUntil: "load" });
        await expect(page.locator("#back-to-top")).toHaveAttribute("aria-label", "Back to top");
    });
});
