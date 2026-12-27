import zh from "~/data/i18n/zh.json";
import en from "~/data/i18n/en.json";
import zhTW from "~/data/i18n/zh-TW.json";
import ja from "~/data/i18n/ja.json";
import ko from "~/data/i18n/ko.json";
import fr from "~/data/i18n/fr.json";
import de from "~/data/i18n/de.json";
import es from "~/data/i18n/es.json";
import ptBR from "~/data/i18n/pt-BR.json";
import ru from "~/data/i18n/ru.json";

/**
 * i18n registry (M2-11a established · M2-11b consolidated 10 languages)
 * ------------------------------------------------------------------
 * This layer does only two things: **language registry** + **missing-key fallback**; it does not touch any copy content.
 *
 * 1. registry: `locales` is the single source of truth for languages. Adding a language = add one JSON + one line
 *  import; page routes, language switcher, and gate (verify-i18n.mjs) are all derived from it,
 *  hard-coding `zh | en` anywhere is prohibited.
 * 2. fallback: dictionary lookup follows `[locale, "zh"]` in order. Untranslated keys fall back to Chinese
 *  (`defaultLocale` = zh, its HTML lang tag is `zh-CN`); only if Chinese is also missing does it return
 *  the key itself (legacy behavior, so red team can spot missing keys). Therefore **partial translation is a valid state**: newly added
 *  languages can translate only route-critical keys; the rest fall back to Chinese. `coverage()` will report the ratio
 * Report out; gate judges by "Key 100% + total count".
 *
 * Routing boundary (important):
 * - `en` has its own hand-written static routes (src/pages/en/**, existing card maintenance), `[locale]`
 *  template does not take it over, otherwise same URL two sources;
 * - `defaultLocale` (zh) builds no prefix, `prefixDefaultLocale: false`;
 * - Therefore `templateLocales()` = enabled(k) - {zh, en}, only it will be
 *  consumed by `src/pages/[locale]/**`'s getStaticPaths.
 *
 * Build switch: `I18N_LOCALES=all` (or comma list, e.g. `I18N_LOCALES=ja,ko`)
 * only then writes new language into dist; when unset still builds only zh/en — new language content not ready yet,
 * keep them out of production artifacts, `dist` page count unchanged (this card does not change live page count).
 */

/** Default site locale: served at the root; other locales are generated under their prefix when enabled. */
export const defaultLocale = "en";

/** Language registry: order = display order in language switcher. */
export const locales = ["zh", "en", "zh-TW", "ja", "ko", "fr", "de", "es", "pt-BR", "ru"] as const;
export type Locale = (typeof locales)[number];

/** Languages with independent content (value range of `lang` field in article collection). */
export const contentLocales = ["zh", "en"] as const;
export type ContentLocale = (typeof contentLocales)[number];

/** Route set built when I18N_LOCALES unset: identical to before this card was introduced. */
const defaultBuildLocales = ["en"] as const;

interface LocaleMeta {
    /** Short labels in language switcher */
    label: string;
    /** BCP-47 tags used by `<html lang>` */
    tag: string;
    /** hreflang tag (follows existing site convention: Chinese uses `zh` not `zh-CN`) */
    hreflang: string;
    /** Language name for AT readout (aria-label) */
    name: string;
}

export const localeMeta: Record<Locale, LocaleMeta> = {
    zh: { label: "中文", tag: "zh-CN", hreflang: "zh", name: "简体中文" },
    en: { label: "EN", tag: "en", hreflang: "en", name: "English" },
    "zh-TW": { label: "繁中", tag: "zh-Hant-TW", hreflang: "zh-Hant-TW", name: "繁體中文" },
    ja: { label: "日本語", tag: "ja", hreflang: "ja", name: "日本語" },
    ko: { label: "한국어", tag: "ko", hreflang: "ko", name: "한국어" },
    fr: { label: "FR", tag: "fr", hreflang: "fr", name: "Français" },
    de: { label: "DE", tag: "de", hreflang: "de", name: "Deutsch" },
    es: { label: "ES", tag: "es", hreflang: "es", name: "Español" },
    "pt-BR": { label: "PT", tag: "pt-BR", hreflang: "pt-BR", name: "Português (Brasil)" },
    ru: { label: "RU", tag: "ru", hreflang: "ru", name: "Русский" },
};

type Dict = typeof zh;
type DeepPartial<T> = {
    [K in keyof T]?: T[K] extends string ? string : DeepPartial<T[K]>;
};

/** Dictionary: new languages allow partial translations (DeepPartial); missing keys follow fallback chain. */
const translations: Record<Locale, DeepPartial<Dict>> = {
    zh,
    en,
    "zh-TW": zhTW,
    ja,
    ko,
    fr,
    de,
    es,
    "pt-BR": ptBR,
    ru,
};

/* ─────────────────── Build Switches ─────────────────── */

function readLocalesEnv(): string {
    try {
        return String(process.env?.I18N_LOCALES ?? "").trim();
    } catch {
        return "";
    }
}

/**
 * Languages enabled for this build (single source for route generation, switcher, hreflang).
 * - Unset → ["zh", "en"] (current production)
 * - `all` → all 10
 * - Comma list → languages in list and in registry; falls back to default set if none recognized
 */
export function enabledLocales(): Locale[] {
    const raw = readLocalesEnv();
    if (!raw) return [...defaultBuildLocales];
    if (raw.toLowerCase() === "all") return [...locales];
    const wanted = raw
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean);
    const picked = locales.filter((locale) =>
        wanted.includes(locale.toLowerCase() as Lowercase<Locale>),
    );
    return picked.length > 0 ? picked : [...defaultBuildLocales];
}

/**
 * Languages taken over by `src/pages/[locale]/**`: every enabled language except the default one,
 * which is served at the root without a prefix.
 */
export function templateLocales(): Locale[] {
    return enabledLocales().filter((locale) => locale !== defaultLocale);
}

/* ─────────────────── Resolution / Fallback ─────────────────── */

/** Strict match against registry (case-insensitive); unknown returns null. */
export function matchLocale(value: string | undefined | null): Locale | null {
    if (!value) return null;
    const probe = value.trim().toLowerCase();
    return locales.find((locale) => locale.toLowerCase() === probe) ?? null;
}

/** Language tag → registry language; unknown always falls back to default language (legacy behavior). */
export function getLocale(locale: string | undefined | null): Locale {
    return matchLocale(locale) ?? defaultLocale;
}

/** Fallback chain: language itself → default language (zh). */
export function fallbackChain(locale: Locale): Locale[] {
    return locale === defaultLocale ? [defaultLocale] : [locale, defaultLocale];
}

/** Content language for a language: falls back to zh when that language has no content yet. */
export function contentLocaleOf(locale: Locale): ContentLocale {
    return locale === "en" ? "en" : "zh";
}

/** Whether a language's page has only fallback content (= duplicate page needing noindex). */
export function isFallbackContent(locale: Locale): boolean {
    return contentLocaleOf(locale) !== locale;
}

/**
 * Article content language for a UI locale.
 * Articles are Chinese-only while the site is designed in English; per-locale mapping returns with translation.
 */
export function articleLangOf(_locale: Locale): ContentLocale {
    return "zh";
}

/** `<html lang>`: the only BCP-47 export in the registry. */
export function htmlLangOf(locale: Locale): string {
    return localeMeta[locale].tag;
}

/** hreflang tag (Chinese keeps `zh`, not `zh-CN`, consistent with existing head output). */
export function hreflangOf(locale: Locale): string {
    return localeMeta[locale].hreflang;
}

/** Short label in language switcher. */
export function localeLabelOf(locale: Locale): string {
    return localeMeta[locale].label;
}

/* ─────────────────── Routing Capabilities ─────────────────── */

/**
 * Five `[locale]` template routes created by this card: `/`, `/blog/N/`, `/archives/`,
 * `/tags/`, `/culture/`. Language switcher and hreflang both use it to decide "does target language have this page", avoiding 404s.
 * this page" to avoid sending users to 404 pages.
 */
export function hasLocaleRoute(path: string): boolean {
    const clean = (path.split(/[?#]/)[0] || "/").replace(/\/{2,}/g, "/");
    if (clean === "/" || clean === "") return true;
    if (clean === "/archives/" || clean === "/tags/" || clean === "/culture/") return true;
    if (/^\/blog\/\d+\/$/.test(clean)) return true;
    return false;
}

/** Strip any known language URL prefix from path (`/ja/blog/1/` → `/blog/1/`). */
export function stripLocalePrefix(path: string): string {
    const prefixed = locales
        .filter((locale) => locale !== defaultLocale)
        .sort((a, b) => b.length - a.length)
        .map((locale) => `/${locale}`)
        .find((prefix) => path === `${prefix}/` || path.startsWith(`${prefix}/`));
    if (!prefixed) return path || "/";
    const rest = path.slice(prefixed.length);
    return rest === "" ? "/" : rest;
}

/** Prefix path with language (default language has no prefix). */
export function getLocalePath(locale: Locale, path: string = ""): string {
    const suffix = path && path !== "/" ? (path.startsWith("/") ? path : `/${path}`) : "/";
    if (locale === defaultLocale) {
        return suffix;
    }
    return `/${locale}${suffix === "/" ? "/" : suffix}`;
}

/* ─────────────────── Dictionary Lookup ─────────────────── */

function lookup(dict: unknown, keys: string[]): unknown {
    let value: unknown = dict;
    for (const key of keys) {
        if (value && typeof value === "object" && key in (value as Record<string, unknown>)) {
            value = (value as Record<string, unknown>)[key];
        } else {
            return undefined;
        }
    }
    return value;
}

function format(template: string, params?: Record<string, string | number>): string {
    if (!params) return template;
    return template.replace(
        /\{\{?(\w+)\}\}?/g,
        (_, paramKey) => params[paramKey]?.toString() ?? `{${paramKey}}`,
    );
}

/**
 * Lookup: iterate fallbackChain dictionaries; return key itself only if all missing.
 * Empty string is a **valid translation** (e.g., friends.subtitle), not treated as missing.
 */
export function t(locale: Locale, key: string, params?: Record<string, string | number>): string {
    const keys = key.split(".");
    for (const candidate of fallbackChain(locale)) {
        const value = lookup(translations[candidate], keys);
        if (typeof value === "string") {
            return format(value, params);
        }
    }
    return key;
}

/** Which language ultimately provided the key (gate/troubleshooting; null = none of the three). */
export function tSource(locale: Locale, key: string): Locale | null {
    const keys = key.split(".");
    for (const candidate of fallbackChain(locale)) {
        if (typeof lookup(translations[candidate], keys) === "string") return candidate;
    }
    return null;
}

/* ─────────────────── Dictionary Health Check (Gate Consumer) ─────────────────── */

function flatten(dict: unknown, prefix = ""): string[] {
    if (!dict || typeof dict !== "object") return [];
    return Object.entries(dict as Record<string, unknown>).flatMap(([key, value]) =>
        typeof value === "object" && value !== null
            ? flatten(value, `${prefix}${key}.`)
            : [`${prefix}${key}`],
    );
}

/** All keys of the default language dictionary (baseline set). */
export const allKeys: string[] = flatten(zh);

/** Keys directly translated for a language (excluding fallback). */
export function translatedKeys(locale: Locale): string[] {
    return flatten(translations[locale]);
}

/** Missing key in a language (= fallback key). */
export function missingKeys(locale: Locale): string[] {
    const own = new Set(translatedKeys(locale));
    return allKeys.filter((key) => !own.has(key));
}

/** Coverage (relative to default language). */
export function coverage(locale: Locale): { translated: number; total: number; ratio: number } {
    const total = allKeys.length;
    const translated = allKeys.length - missingKeys(locale).length;
    return { translated, total, ratio: total === 0 ? 1 : translated / total };
}

/** A key appears in the dictionary that is not in the baseline set (misspelled / expired), gate must be red. */
export function unknownKeys(locale: Locale): string[] {
    const base = new Set(allKeys);
    return translatedKeys(locale).filter((key) => !base.has(key));
}
