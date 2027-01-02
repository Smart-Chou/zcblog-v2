import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { t } from "../i18n";

const LOCALES = ["zh", "en", "zh-TW", "ja", "ko", "fr", "de", "es", "pt-BR", "ru"] as const;
const SITE_FIELDS = ["title", "subtitle", "description", "coverImageAlt"] as const;
const PERSONAL_WORDS = ["ma" + "rx", "ma" + "rxchou"];

type SiteCopy = Record<string, Record<string, string>>;

function readJson(relativePath: string): unknown {
    return JSON.parse(readFileSync(join(process.cwd(), relativePath), "utf8"));
}

const rootSiteCopy = readJson("src/data/site-copy.json") as SiteCopy;
const templateSiteCopy = readJson("theme-template/src/data/site-copy.json") as SiteCopy;

describe("site-copy overlay", () => {
    describe("shape", () => {
        it("root site-copy.json has exactly the 10 locales and four non-empty string fields", () => {
            expect(Object.keys(rootSiteCopy).sort()).toEqual([...LOCALES].sort());
            for (const locale of LOCALES) {
                const entry = rootSiteCopy[locale];
                expect(Object.keys(entry).sort()).toEqual([...SITE_FIELDS].sort());
                for (const field of SITE_FIELDS) {
                    expect(typeof entry[field]).toBe("string");
                    expect(entry[field].trim().length).toBeGreaterThan(0);
                }
            }
        });

        it("theme-template site-copy.json matches the root shape and has no personal site words", () => {
            expect(Object.keys(templateSiteCopy).sort()).toEqual(Object.keys(rootSiteCopy).sort());
            for (const locale of LOCALES) {
                const entry = templateSiteCopy[locale];
                expect(Object.keys(entry).sort()).toEqual(Object.keys(rootSiteCopy[locale]).sort());
                for (const field of SITE_FIELDS) {
                    const value = entry[field];
                    expect(typeof value).toBe("string");
                    expect(value.trim().length).toBeGreaterThan(0);
                    const lower = value.toLowerCase();
                    for (const word of PERSONAL_WORDS) {
                        expect(lower).not.toContain(word);
                    }
                }
            }
        });
    });

    describe("overlay is effective", () => {
        it("t(locale, 'site.subtitle') equals the site-copy.json subtitle for every locale", () => {
            for (const locale of LOCALES) {
                expect(t(locale, "site.subtitle")).toBe(rootSiteCopy[locale].subtitle);
            }
        });

        it("t(locale, field) equals site-copy.json for en and zh on all four fields", () => {
            for (const locale of ["en", "zh"] as const) {
                for (const field of SITE_FIELDS) {
                    expect(t(locale, `site.${field}`)).toBe(rootSiteCopy[locale][field]);
                }
            }
        });
    });

    describe("overlay is not a no-op", () => {
        it("site.subtitle from t differs from the neutral dictionary default for every locale", () => {
            for (const locale of LOCALES) {
                const dict = readJson(`src/data/i18n/${locale}.json`) as {
                    site: Record<string, string>;
                };
                expect(t(locale, "site.subtitle")).not.toBe(dict.site.subtitle);
            }
        });
    });

    describe("dictionaries are neutral", () => {
        it("no i18n dictionary contains personal site identity words", () => {
            for (const locale of LOCALES) {
                const raw = readFileSync(
                    join(process.cwd(), `src/data/i18n/${locale}.json`),
                    "utf8",
                ).toLowerCase();
                for (const word of PERSONAL_WORDS) {
                    expect(raw).not.toContain(word);
                }
            }
        });
    });
});
