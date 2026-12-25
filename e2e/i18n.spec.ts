import { test, expect, type Page } from "@playwright/test";

/**
 * i18n e2e (M2-11a build · M2-11b closeout 8 gate template languages)
 *
 * Two run modes, same assertions:
 * - Default build (only zh/en): new language tests `test.skip`, first 5 still run;
 * - `I18N_LOCALES=all` build then `astro preview`: 8 new languages' 5 template routes
 *  assert each (/, /blog/1/, /archives/, /tags/, /culture/).
 *
 * Criteria all land on **user-perceivable signals**: `<html lang>`, page title, canonical /
 * hreflang, nav link targets, switcher current item — no assertions on build-time internals.
 *
 * M2-11b addendum: de / ru horizontal overflow assertions at 390 width (German long compounds and Cyrillic long words
 * are the two languages most likely to break titles/nav, short-label languages won't reveal the issue they blow up first).
 */

const LOCALES = [
    {
        code: "zh-TW",
        htmlLang: "zh-Hant-TW",
        label: "繁中",
        archivesTitle: "歸檔",
    },
    { code: "ja", htmlLang: "ja", label: "日本語", archivesTitle: "アーカイブ" },
    { code: "ko", htmlLang: "ko", label: "한국어", archivesTitle: "아카이브" },
    { code: "fr", htmlLang: "fr", label: "FR", archivesTitle: "Archives" },
    { code: "de", htmlLang: "de", label: "DE", archivesTitle: "Archiv" },
    { code: "es", htmlLang: "es", label: "ES", archivesTitle: "Archivo" },
    { code: "pt-BR", htmlLang: "pt-BR", label: "PT", archivesTitle: "Arquivo" },
    { code: "ru", htmlLang: "ru", label: "RU", archivesTitle: "Архив" },
];

/** Whether the language has landed on disk (default build does not → skip entire test group instead of false red) */
async function localeBuilt(page: Page, code: string): Promise<boolean> {
    const res = await page.request.get(`/${code}/`);
    return res.ok();
}

function absolute(path: string): string {
    const baseURL = test.info().project.use.baseURL;
    if (!baseURL) throw new Error("Playwright baseURL is not configured");
    return new URL(path, baseURL).href;
}

async function expectShellLocale(page: Page, locale: "zh" | "en"): Promise<void> {
    const isEnglish = locale === "en";
    await expect(page.locator(".header-nav .header-nav-link").first()).toHaveText(
        isEnglish ? "Home" : "首页",
    );
    await expect(
        page.locator(`.footer-stats a[href="${isEnglish ? "/en/rss.xml" : "/rss.xml"}"]`),
    ).toHaveCount(1);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator(".bottom-tabs__label")).toHaveText(
        isEnglish ? ["Blog", "Talks", "Culture", "Albums"] : ["博客", "随笔", "文化", "相册"],
    );
}

test("Chinese homepage uses default language", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
});

test("English homepage has lang=en", async ({ page }) => {
    await page.goto("/en/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("Chinese homepage outputs English hreflang alternate", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('head link[rel="alternate"][hreflang="en"]')).toHaveCount(1);
});

test("Talks page outputs English hreflang alternate", async ({ page }) => {
    await page.goto("/talks/");
    await expect(page.locator('head link[rel="alternate"][hreflang="en"]')).toHaveCount(1);
});

test("No English hreflang alternate when exceeding English pagination range", async ({ page }) => {
    await page.goto("/blog/2/", { waitUntil: "domcontentloaded" });
    await expect(page.locator('head link[rel="alternate"][hreflang="en"]')).toHaveCount(0);
});

test("No English hreflang alternate for tags that exist only in Chinese", async ({ page }) => {
    await page.goto("/tags/MARKDOWN/");
    await expect(page.locator('head link[rel="alternate"][hreflang="en"]')).toHaveCount(0);
});

test("Language switcher exists", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".language-switcher-button")).toBeVisible();
});

test("Switching to English navigates to /en/", async ({ page }) => {
    await page.setViewportSize({ width: 1360, height: 900 });
    await page.goto("/");
    // Hover expands dropdown
    await page.locator(".language-switcher").hover();
    const enLink = page.locator('.language-switcher-link[hreflang="en"]');
    await expect(enLink).toBeVisible();
    const load = page.waitForEvent("load");
    await enLink.click();
    await load;
    await expect(page).toHaveURL(/\/en\//);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expectShellLocale(page, "en");
});

test("English page switches to Chinese", async ({ page }) => {
    await page.setViewportSize({ width: 1360, height: 900 });
    await page.goto("/en/");
    await page.locator(".language-switcher").hover();
    const zhLink = page.locator('.language-switcher-link[hreflang="zh"]');
    await expect(zhLink).toBeVisible();
    const load = page.waitForEvent("load");
    await zhLink.click();
    await load;
    await expect(page).toHaveURL(absolute("/"));
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expectShellLocale(page, "zh");
});

test("Same-language page navigation still retains page shell via SPA", async ({ page }) => {
    await page.setViewportSize({ width: 1360, height: 900 });
    await page.goto("/en/");
    await page
        .locator(".footer")
        .evaluate((footer) => footer.setAttribute("data-spa-sentinel", "preserved"));
    await page.locator('.header-nav-link[href="/en/blog/1/"]').click();
    await expect(page).toHaveURL(absolute("/en/blog/1/"));
    await expect(page.locator(".footer")).toHaveAttribute("data-spa-sentinel", "preserved");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

for (const locale of LOCALES) {
    const { code, htmlLang, label, archivesTitle } = locale;

    test(`[${code}] Homepage lang / title uses that language`, async ({ page }) => {
        test.skip(
            !(await localeBuilt(page, code)),
            `${code} not built (requires I18N_LOCALES=all)`,
        );
        await page.goto(`/${code}/`);
        await expect(page.locator("html")).toHaveAttribute("lang", htmlLang);
        await expect(page.locator(".language-switcher-button .language-label")).toHaveText(label);
    });

    test(`[${code}] All 5 template routes accessible`, async ({ page }) => {
        test.skip(
            !(await localeBuilt(page, code)),
            `${code} not built (requires I18N_LOCALES=all)`,
        );
        for (const path of ["/", "/blog/1/", "/archives/", "/tags/", "/culture/"]) {
            const res = await page.request.get(`/${code}${path}`);
            expect(res.status(), `/${code}${path}`).toBe(200);
        }
    });

    test(`[${code}] Archive page title is that language`, async ({ page }) => {
        test.skip(
            !(await localeBuilt(page, code)),
            `${code} not built (requires I18N_LOCALES=all)`,
        );
        await page.goto(`/${code}/archives/`);
        await expect(page.locator("html")).toHaveAttribute("lang", htmlLang);
        await expect(page).toHaveTitle(new RegExp(archivesTitle));
    });

    test(`[${code}] Switcher lists all languages and highlights current item`, async ({ page }) => {
        test.skip(
            !(await localeBuilt(page, code)),
            `${code} not built (requires I18N_LOCALES=all)`,
        );
        await page.goto(`/${code}/`);
        const links = page.locator(".language-switcher-link");
        await expect(links).toHaveCount(LOCALES.length + 2); // zh + en + 4
        const active = page.locator(".language-switcher-link.active");
        await expect(active).toHaveCount(1);
        await expect(active).toHaveAttribute("hreflang", code);
    });

    test(`[${code}] Navigation only points to routes that actually have pages in that language`, async ({
        page,
    }) => {
        test.skip(
            !(await localeBuilt(page, code)),
            `${code} not built (requires I18N_LOCALES=all)`,
        );
        await page.goto(`/${code}/`);
        const nav = page.locator("#nav-dropdown");
        // Template-created routes → with language prefix
        await expect(nav.locator(`a[href="/${code}/archives/"]`)).toHaveCount(1);
        await expect(nav.locator(`a[href="/${code}/blog/1/"]`)).toHaveCount(1);
        // Uncreated language pages → stay on Chinese route (no fabricating /ja/talks/ 404s)
        await expect(nav.locator(`a[href="/${code}/talks/"]`)).toHaveCount(0);
        await expect(nav.locator('a[href="/talks/"]')).toHaveCount(1);
    });

    test(`[${code}] Canonical points back to Chinese page (fallback content not duplicated in index)`, async ({
        page,
    }) => {
        test.skip(
            !(await localeBuilt(page, code)),
            `${code} not built (requires I18N_LOCALES=all)`,
        );
        await page.goto(`/${code}/archives/`);
        const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
        expect(canonical).toContain("/archives/");
        expect(canonical).not.toContain(`/${code}/`);
    });
}

test("Fallback content language not in hreflang, canonical points back to Chinese page", async ({
    page,
}) => {
    test.skip(!(await localeBuilt(page, "ja")), "ja not built (requires I18N_LOCALES=all)");
    await page.goto("/ja/");
    // Fallback content language page canonical points back to Chinese page → per hreflang spec cannot be annotated
    await expect(page.locator('link[rel="alternate"][hreflang="ja"]')).toHaveCount(0);
    await expect(page.locator('link[rel="alternate"][hreflang="ko"]')).toHaveCount(0);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(canonical).not.toContain("/ja/");
    // Chinese page also does not point back to these fallback pages
    await page.goto("/");
    const zhHref = await page.locator('link[rel="alternate"][hreflang="zh"]').getAttribute("href");
    expect(zhHref).not.toContain("/ja/");
    await expect(page.locator('link[rel="alternate"][hreflang="ja"]')).toHaveCount(0);
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveCount(1);
});

test("Switch from new language back to Chinese", async ({ page }) => {
    test.skip(!(await localeBuilt(page, "ja")), "ja not built (requires I18N_LOCALES=all)");
    await page.goto("/ja/archives/");
    await page.locator(".language-switcher").hover();
    await page.locator('.language-switcher-link[hreflang="zh"]').click();
    await expect(page).toHaveURL(absolute("/archives/"));
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
});

test("Switch from new language to another new language", async ({ page }) => {
    test.skip(!(await localeBuilt(page, "ja")), "ja not built (requires I18N_LOCALES=all)");
    await page.goto("/ja/archives/");
    await page.locator(".language-switcher").hover();
    await page.locator('.language-switcher-link[hreflang="ko"]').click();
    await expect(page).toHaveURL(/\/ko\/archives\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "ko");
});

/* ───────────────── de / ru: no horizontal overflow at 390 width ───────────────── */

/**
 * German via compound words, Russian via long Cyrillic words, both at 390 width (iPhone 12/13/14 portrait)
 * Most likely to push h1 / stats numbers / navigation out of viewport — this is template reusing same CSS, only swapping copy
 * when the only truly visible regression occurs. Criteria same as pages-culture overflow use cases:
 * Out-of-bounds elements (not clipped by ancestor overflow) + documentElement.scrollWidth.
 */
for (const code of ["de", "ru"]) {
    test(`[${code}] 390 width no horizontal overflow`, async ({ page }) => {
        test.skip(
            !(await localeBuilt(page, code)),
            `${code} not built (requires I18N_LOCALES=all)`,
        );
        for (const theme of ["light", "dark"]) {
            for (const path of ["/", "/archives/", "/tags/"]) {
                await page.setViewportSize({ width: 390, height: 844 });
                await page.goto(`/${code}${path}`, { waitUntil: "load" });
                await page.evaluate((value) => {
                    document.documentElement.setAttribute("data-theme", value);
                }, theme);
                await page.evaluate(async () => {
                    await document.fonts.ready;
                });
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
                    `${code}${path}@390 (${theme}): out-of-bounds element`,
                ).toEqual([]);
                expect(
                    result.scrollWidth,
                    `${code}${path}@390 (${theme}): scrollWidth ${result.scrollWidth} > clientWidth ${result.clientWidth}`,
                ).toBeLessThanOrEqual(result.clientWidth + 1);
            }
        }
    });
}

/**
 * Section pages (Bangumi / Douban) i18n (P1 #2 + #7):
 * These two pages' SectionPage previously omitted locale, causing `/en/bangumi/`, `/en/douban/`
 * Entire page `<html lang>`, skip-link, Header navigation fell back to Chinese. After fix, both Chinese and English each tested once,
 * And plugged `douban.status.` null leak into badge text.
 */
test("English section pages /en/bangumi/ /en/douban/ entire page language and navigation in English", async ({
    page,
}) => {
    for (const path of ["/en/bangumi/", "/en/douban/"]) {
        await page.goto(path);
        await expect(page.locator("html"), path).toHaveAttribute("lang", "en");
        await expectShellLocale(page, "en");
    }
});

test("Chinese section page /douban/ language and navigation remain Chinese (regression)", async ({
    page,
}) => {
    await page.goto("/douban/");
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expectShellLocale(page, "zh");
});

test("douban page does not leak douban.status. literal (null fallback)", async ({ page }) => {
    await page.goto("/douban/");
    await expect(page.locator("body")).not.toContainText("douban.status.");
});

test.describe("English page language consistent after forwarding", () => {
    test("/en/services/ title and CTA in English", async ({ page }) => {
        await page.goto("/en/services/", { waitUntil: "load" });
        expect(await page.locator("html").getAttribute("lang")).toBe("en");
        await expectShellLocale(page, "en");
        await expect(page.locator("h1").first()).toHaveText("Services");
        await expect(page.locator(".contact-cta")).toHaveText("Interested? Contact me");
    });

    test("/en/radio/ title and description in English", async ({ page }) => {
        await page.goto("/en/radio/", { waitUntil: "load" });
        expect(await page.locator("html").getAttribute("lang")).toBe("en");
        await expectShellLocale(page, "en");
        await expect(page).toHaveTitle(/^Radio · Dogeared Radio/);
        const desc = await page.locator('meta[name="description"]').getAttribute("content");
        expect(desc ?? "").toContain("A live signal for the desk");
    });

    test("/en/friends/ title is Friends", async ({ page }) => {
        await page.goto("/en/friends/", { waitUntil: "load" });
        expect(await page.locator("html").getAttribute("lang")).toBe("en");
        await expectShellLocale(page, "en");
        await expect(page.locator("h1").first()).toHaveText("Friends");
    });
});
