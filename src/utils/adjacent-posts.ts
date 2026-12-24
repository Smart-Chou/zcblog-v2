import { getAllArticles } from "./article-stats";
import { sortByPubDate } from "./date-utils";
import { articleLang, type ArticleLang } from "./article-url";

// ── Module-level cache: per-language article sort results computed only once ──
const _sortedIdsByLang: Partial<Record<ArticleLang, string[]>> = {};

/** Invalidate cache (call after content update). */
export function invalidateAdjacentCache(): void {
    _sortedIdsByLang.zh = undefined;
    _sortedIdsByLang.en = undefined;
}

/**
 * Get previous/next adjacent articles for current article within same language.
 * On first call, sort by language and cache; subsequent calls O(1) index lookup.
 *
 * @param entryId Article collection id (e.g., `foo.en` for English articles)
 * @param lang Language (only returns adjacent items of same language)
 * @returns {{ prev: string | null; next: string | null }} previous/next published article collection ids
 */
export async function getAdjacentPosts(
    entryId: string,
    lang: ArticleLang,
): Promise<{
    prev: string | null;
    next: string | null;
}> {
    if (!_sortedIdsByLang[lang]) {
        const posts = (await getAllArticles()).filter((p) => articleLang(p) === lang);
        _sortedIdsByLang[lang] = sortByPubDate(posts).map((p) => p.id);
    }

    const sortedIds = _sortedIdsByLang[lang]!;
    const idx = sortedIds.indexOf(entryId);
    if (idx === -1) return { prev: null, next: null };

    return {
        prev: idx > 0 ? sortedIds[idx - 1] : null,
        next: idx < sortedIds.length - 1 ? sortedIds[idx + 1] : null,
    };
}
