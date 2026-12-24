/** Sort by pubDate descending (newest first). Supports Date and string pubDate types. */
export function sortByPubDate<T extends { data: { pubDate: Date | string } }>(posts: T[]): T[] {
    return [...posts].sort(compareByPubDate);
}

/** Byte-order comparison (no localeCompare: it depends on runtime LANG and reorders across platforms). */
function compareCodeUnit(a: string, b: string): number {
    if (a === b) return 0;
    return a < b ? -1 : 1;
}

/** pubDate descending comparator, used as fallback in custom sorts. Supports Date and string types. */
export function compareByPubDate<T extends { data: { pubDate: Date | string }; id?: string }>(
    a: T,
    b: T,
): number {
    const aTime =
        typeof a.data.pubDate === "string"
            ? new Date(a.data.pubDate).getTime()
            : a.data.pubDate.getTime();
    const bTime =
        typeof b.data.pubDate === "string"
            ? new Date(b.data.pubDate).getTime()
            : b.data.pubDate.getTime();
    const byTime = bTime - aTime;
    // Same date must have deterministic order: otherwise posts on the same day swap between builds, breaking screenshot and e2e reproducibility.
    // Precedent: src/types/entities.ts groupTimeline ("same-day fallback by id ascending").
    if (byTime !== 0) return byTime;
    if (typeof a.id !== "string" || typeof b.id !== "string") return 0;
    return compareCodeUnit(a.id, b.id);
}

export function formatDateToYYYYMMDD(date: Date): string {
    return date.toISOString().substring(0, 10);
}

/** locale (registry language or Intl tag) → BCP-47 tag for Intl formatting. */
const localeMap: Record<string, string> = {
    zh: "zh-CN",
    zh_cn: "zh-CN",
    "zh-tw": "zh-TW",
    zh_tw: "zh-TW",
    en: "en-US",
    ja: "ja-JP",
    ko: "ko-KR",
    fr: "fr-FR",
    de: "de-DE",
    es: "es-ES",
    "pt-br": "pt-BR",
    ru: "ru-RU",
};

function resolveIntlLocale(locale: string): string {
    return localeMap[locale.trim().toLowerCase()] || "zh-CN";
}

export function formatDateI18n(
    dateInput: Date | string,
    includeTime?: boolean,
    locale?: string,
): string;
export function formatDateI18n(dateInput: Date | string, locale?: string): string;
export function formatDateI18n(
    dateInput: Date | string,
    includeTimeOrLocale: boolean | string = false,
    locale = "zh",
): string {
    const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
    const includeTime = typeof includeTimeOrLocale === "boolean" ? includeTimeOrLocale : false;
    const resolvedLocale = typeof includeTimeOrLocale === "string" ? includeTimeOrLocale : locale;

    const options: Intl.DateTimeFormatOptions = {
        year: "numeric",
        month: "long",
        day: "numeric",
    };

    if (includeTime) {
        options.hour = "2-digit";
        options.minute = "2-digit";
        options.second = "2-digit";
    }

    const intlLocale = resolveIntlLocale(resolvedLocale);
    return includeTime
        ? date.toLocaleString(intlLocale, options)
        : date.toLocaleDateString(intlLocale, options);
}

export function formatDateI18nWithTime(dateInput: Date | string, locale = "zh"): string {
    return formatDateI18n(dateInput, true, locale);
}
