/** 按 pubDate 降序排列（最新在前）。支持 Date 和 string 类型的 pubDate。 */
export function sortByPubDate<T extends { data: { pubDate: Date | string } }>(posts: T[]): T[] {
    return [...posts].sort(compareByPubDate);
}

/** 字节序比较（不用 localeCompare：后者依赖运行环境的 LANG，跨平台会换位）。 */
function compareCodeUnit(a: string, b: string): number {
    if (a === b) return 0;
    return a < b ? -1 : 1;
}

/** pubDate 降序比较器，用于自定义排序中作为回退。支持 Date 和 string 类型。 */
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
    // 同日期必须唯一确定顺序：否则两次构建里同一天的文章会换位，截图与 e2e 都不可复现。
    // 先例：src/types/entities.ts 的 groupTimeline（「同一天按 id 升序兜底」）。
    if (byTime !== 0) return byTime;
    if (typeof a.id !== "string" || typeof b.id !== "string") return 0;
    return compareCodeUnit(a.id, b.id);
}

export function formatDateToYYYYMMDD(date: Date): string {
    return date.toISOString().substring(0, 10);
}

/** locale（注册表语言或 Intl 标签）→ Intl 格式化用的 BCP-47 标签。 */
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

// 国际化日期格式化函数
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

// 国际化日期时间格式化函数（带时分秒）
export function formatDateI18nWithTime(dateInput: Date | string, locale = "zh"): string {
    return formatDateI18n(dateInput, true, locale);
}
