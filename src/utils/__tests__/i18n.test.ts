import { describe, it, expect } from "vitest";
import {
    coverage,
    defaultLocale,
    getLocale,
    getLocalePath,
    hasLocaleRoute,
    matchLocale,
    stripLocalePrefix,
    t,
    tSource,
} from "../i18n";

describe("getLocale", () => {
    it("returns 'zh' for 'zh'", () => {
        expect(getLocale("zh")).toBe("zh");
    });

    it("returns 'en' for 'en'", () => {
        expect(getLocale("en")).toBe("en");
    });

    // M2-11a: registry expanded to 10 languages, fr/ja/zh-TW no longer falls back to zh (M2-11b adds 4 more)
    it("returns the new registry locales as-is", () => {
        expect(getLocale("fr")).toBe("fr");
        expect(getLocale("ja")).toBe("ja");
        expect(getLocale("ko")).toBe("ko");
        expect(getLocale("zh-TW")).toBe("zh-TW");
        expect(getLocale("de")).toBe("de");
        expect(getLocale("es")).toBe("es");
        expect(getLocale("pt-BR")).toBe("pt-BR");
        expect(getLocale("ru")).toBe("ru");
        expect(getLocale("pt-br")).toBe("pt-BR");
    });

    it("is case-insensitive but keeps the canonical form", () => {
        expect(getLocale("zh-tw")).toBe("zh-TW");
        expect(getLocale("JA")).toBe("ja");
        expect(matchLocale("zh-tw")).toBe("zh-TW");
    });

    it("returns defaultLocale for unknown locale", () => {
        expect(getLocale("xx")).toBe(defaultLocale);
        expect(matchLocale("xx")).toBeNull();
    });

    it("returns defaultLocale for empty string", () => {
        expect(getLocale("")).toBe(defaultLocale);
    });
});

describe("getLocalePath", () => {
    it("returns path without prefix for the default locale", () => {
        expect(getLocalePath(defaultLocale, "/blog/")).toBe("/blog/");
    });

    it("returns '/' for empty path in the default locale", () => {
        expect(getLocalePath(defaultLocale)).toBe("/");
    });

    it("adds locale prefix for a non-default locale", () => {
        expect(getLocalePath("zh", "/blog/")).toBe("/zh/blog/");
    });

    it("adds locale prefix for a non-default locale with empty path", () => {
        expect(getLocalePath("zh")).toBe("/zh/");
    });

    it("handles the new locales without doubling slashes", () => {
        expect(getLocalePath("ja", "/blog/1/")).toBe("/ja/blog/1/");
        expect(getLocalePath("ja")).toBe("/ja/");
        expect(getLocalePath("zh-TW", "/")).toBe("/zh-TW/");
        expect(getLocalePath("fr", "archives/")).toBe("/fr/archives/");
    });
});

describe("stripLocalePrefix", () => {
    it("strips any registered locale prefix", () => {
        expect(stripLocalePrefix("/ja/blog/1/")).toBe("/blog/1/");
        expect(stripLocalePrefix("/zh/")).toBe("/");
        expect(stripLocalePrefix("/zh-TW/culture/")).toBe("/culture/");
        expect(stripLocalePrefix("/blog/1/")).toBe("/blog/1/");
    });

    it("longest prefix wins so /zh-TW/ is not mistaken for /zh/", () => {
        expect(stripLocalePrefix("/zh-TW/archives/")).toBe("/archives/");
    });
});

describe("hasLocaleRoute", () => {
    it("accepts the five template routes", () => {
        expect(hasLocaleRoute("/")).toBe(true);
        expect(hasLocaleRoute("/blog/1/")).toBe(true);
        expect(hasLocaleRoute("/archives/")).toBe(true);
        expect(hasLocaleRoute("/tags/")).toBe(true);
        expect(hasLocaleRoute("/culture/")).toBe(true);
    });

    it("rejects routes the template set does not build", () => {
        expect(hasLocaleRoute("/talks/")).toBe(false);
        expect(hasLocaleRoute("/article/foo/")).toBe(false);
        expect(hasLocaleRoute("/douban/")).toBe(false);
        expect(hasLocaleRoute("/blog/")).toBe(false);
    });
});

describe("fallback chain", () => {
    it("uses the locale's own dictionary when it has the key", () => {
        expect(t("ja", "blog.title")).toBe("ブログ");
        expect(t("fr", "blog.title")).toBe("Blog");
        expect(t("ko", "archives.title")).toBe("아카이브");
        expect(tSource("ja", "blog.title")).toBe("ja");
    });

    it("falls back to the default locale for keys the locale has not translated", () => {
        // friends.* not in scope for this card translation (gate judged by "all critical keys translated + coverage reported")
        expect(t("ja", "friends.title")).toBe(t(defaultLocale, "friends.title"));
        expect(tSource("ja", "friends.title")).toBe(defaultLocale);
    });

    it("returns the key itself when even the default locale has nothing", () => {
        expect(t("ja", "no.such.key")).toBe("no.such.key");
        expect(tSource("ja", "no.such.key")).toBeNull();
    });

    it("keeps empty strings as valid translations", () => {
        expect(t("fr", "friends.subtitle")).toBe(t(defaultLocale, "friends.subtitle"));
    });

    it("interpolates params", () => {
        expect(t("fr", "archives.postCount", { count: 12 })).toContain("12");
    });

    it("reports coverage per locale", () => {
        expect(coverage("zh").ratio).toBe(1);
        expect(coverage("en").ratio).toBe(1);
        for (const locale of ["zh-TW", "ja", "ko", "fr", "de", "es", "pt-BR", "ru"] as const) {
            const { translated, total, ratio } = coverage(locale);
            expect(total).toBeGreaterThan(100);
            expect(translated).toBeGreaterThan(50);
            expect(ratio).toBeGreaterThan(0.3);
            expect(ratio).toBeLessThanOrEqual(1);
        }
    });
});
