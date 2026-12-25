import type { CollectionEntry } from "astro:content";
import { getAllTags, getAllArticles, normalizeTag } from "./article-stats";
import { filterByLang, type ArticleLang } from "./article-url";

/**
 * Generate getStaticPaths for language-filtered tag pages:
 * - zh → /tags/<tag>/ (Chinese articles only)
 * - en → /tags/<tag>/ (English articles only, when English tag routes exist)
 */
export function makeTagPostsGetStaticPaths(lang: ArticleLang) {
    return async function tagPostsGetStaticPaths() {
        const allArticles = filterByLang(await getAllArticles(), lang);
        const allTags = getAllTags(allArticles);
        const uniqueTags = [...new Set(allTags.map(normalizeTag))];
        return uniqueTags.map((tag) => ({
            params: { tag },
            props: {
                articles: allArticles.filter((post: CollectionEntry<"article">) =>
                    (post.data.tags || []).some((t: string) => normalizeTag(t) === tag),
                ),
            },
        }));
    };
}
