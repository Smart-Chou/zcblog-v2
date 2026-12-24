import { describe, expect, it } from "vitest";
import {
    articleLang,
    articleSlug,
    articleUrl,
    filterByLang,
    findTranslation,
} from "../article-url";

const zhArticle = { id: "vps-fleet-migration", data: { lang: "zh" } };
const zhDashEn = { id: "list-of-things-en", data: { lang: "zh" } };
const enArticle = { id: "vps-fleet-migration-en", data: { lang: "en" } };
const enStandalone = { id: "my-english-post", data: { lang: "en" } };
const noLangArticle = { id: "some-post", data: {} as { lang?: string } };

describe("articleSlug", () => {
    it("strips the -en suffix from English articles", () => {
        expect(articleSlug(enArticle)).toBe("vps-fleet-migration");
    });

    it("keeps an English article without a suffix as is (standalone English post)", () => {
        expect(articleSlug(enStandalone)).toBe("my-english-post");
    });

    it("never trims a Chinese article (even when it ends with -en)", () => {
        expect(articleSlug(zhArticle)).toBe("vps-fleet-migration");
        expect(articleSlug(zhDashEn)).toBe("list-of-things-en");
        expect(articleSlug(noLangArticle)).toBe("some-post");
    });
});

describe("articleLang", () => {
    it("defaults to zh", () => {
        expect(articleLang(noLangArticle)).toBe("zh");
        expect(articleLang(zhArticle)).toBe("zh");
        expect(articleLang(enArticle)).toBe("en");
    });
});

describe("articleUrl", () => {
    it("a Chinese article has no prefix", () => {
        expect(articleUrl(zhArticle)).toBe("/article/vps-fleet-migration/");
        expect(articleUrl(zhDashEn)).toBe("/article/list-of-things-en/");
    });

    it("an English article gets the /en prefix and drops the -en suffix", () => {
        expect(articleUrl(enArticle)).toBe("/en/article/vps-fleet-migration/");
        expect(articleUrl(enStandalone)).toBe("/en/article/my-english-post/");
    });
});

describe("filterByLang", () => {
    it("filters by language", () => {
        const all = [zhArticle, enArticle, noLangArticle];
        expect(filterByLang(all, "zh").map((p) => p.id)).toEqual([
            "vps-fleet-migration",
            "some-post",
        ]);
        expect(filterByLang(all, "en").map((p) => p.id)).toEqual(["vps-fleet-migration-en"]);
    });
});

describe("findTranslation", () => {
    it("the same base slug in different languages are counterparts", () => {
        const all = [zhArticle, enArticle];
        expect(findTranslation(zhArticle, all)).toBe(enArticle);
        expect(findTranslation(enArticle, all)).toBe(zhArticle);
    });

    it("a Chinese slug ending in -en pairs with its -en-en English version", () => {
        const enCounterpart = { id: "list-of-things-en-en", data: { lang: "en" } };
        expect(findTranslation(zhDashEn, [zhDashEn, enCounterpart])).toBe(enCounterpart);
    });

    it("returns undefined when there is no counterpart", () => {
        expect(findTranslation(noLangArticle, [zhArticle, enArticle])).toBeUndefined();
        expect(findTranslation(zhArticle, [zhArticle])).toBeUndefined();
    });
});
