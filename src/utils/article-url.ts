import type { CollectionEntry } from "astro:content";

/**
 * Article language / URL utilities (bilingual support)
 *
 * Conventions:
 * - English posts: frontmatter must include `lang: en`; when pairing with a Chinese version, filename uses
 *  `<slug>-en.md` (same directory as Chinese `<slug>.md`).
 *  ⚠️ Note: cannot use `.en.md`: Astro content layer strips English periods from id (`foo.en` → `foo…en`),
 *  causing URL to become `xxxen`. Hyphens are safe end-to-end.
 * - Chinese posts are `<slug>.md` (`lang` defaults to zh), filename is never trimmed;
 * - Translation pair = two posts with same base slug, opposite languages;
 * - URLs: Chinese `/article/<slug>/`, English `/en/article/<slug>/`.
 */

export type ArticleLang = "zh" | "en";

interface ArticleLike {
    id: string;
    data: { lang?: string };
}

/** Article language (defaults to zh) */
export function articleLang(entry: ArticleLike): ArticleLang {
    return entry.data.lang === "en" ? "en" : "zh";
}

/**
 * Base slug used in URL:
 * - English posts: strip trailing `-en` from filename (`foo-en` → `foo`; if suffix absent, keep as-is, supports standalone English posts);
 * - Chinese posts: **as-is** (never trimmed, to avoid damaging normal Chinese slugs ending with `-en`).
 */
export function articleSlug(entry: ArticleLike): string {
    if (articleLang(entry) === "en") {
        return entry.id.replace(/-en$/, "");
    }
    return entry.id;
}

/** Full article URL (with language prefix) */
export function articleUrl(entry: ArticleLike): string {
    const prefix = articleLang(entry) === "en" ? "/en/article" : "/article";
    return `${prefix}/${articleSlug(entry)}/`;
}

/** Filter posts by language */
export function filterByLang<T extends ArticleLike>(entries: T[], lang: ArticleLang): T[] {
    return entries.filter((entry) => articleLang(entry) === lang);
}

/** Find translation counterpart (same base slug, opposite language); return undefined if none */
export function findTranslation<T extends ArticleLike>(
    entry: ArticleLike,
    all: T[],
): T | undefined {
    const slug = articleSlug(entry);
    const lang = articleLang(entry);
    return all.find(
        (candidate) => articleSlug(candidate) === slug && articleLang(candidate) !== lang,
    );
}

/** Convenience: determine if a collection post counts as English (for quick reference everywhere) */
export function isEnArticle(entry: CollectionEntry<"article">): boolean {
    return articleLang(entry) === "en";
}
