import { getCollection } from "astro:content";
import type { CollectionEntry } from "astro:content";
import getReadingTime from "reading-time";
import { articleLang, type ArticleLang } from "./article-url";

/**
 * Get all "published" articles (Astro caches internally, repeated calls do not re-read).
 * Exclude drafts by default: shared by list / archive / tag / adjacent navigation / stats / OG image entry points.
 */
export function getAllArticles(): Promise<CollectionEntry<"article">[]> {
    return getCollection(
        "article",
        ({ data }: CollectionEntry<"article">) => !(data.draft ?? false),
    );
}

/** Get published articles for a given language (zh includes articles without lang field; en only lang: en). */
export async function getArticlesByLang(lang: ArticleLang): Promise<CollectionEntry<"article">[]> {
    return (await getAllArticles()).filter((post) => articleLang(post) === lang);
}

// ── Module-level cache: site-wide stats computed once ──
let _statsCache: ArticleStats | null = null;

/** Invalidate cache (call after content update). */
export function invalidateStatsCache(): void {
    _statsCache = null;
}

export interface ArticleStats {
    totalPosts: number;
    totalTags: number;
    /** Total word count — using reading-time library (consistent with article page wordCount methodology). */
    totalWords: number;
}

/** Normalize tag names (case-fold + spaces to hyphens) to ensure consistent tag statistics. */
export function normalizeTag(tag: string): string {
    return tag.toUpperCase().replace(/\s+/g, "-");
}

export async function getArticleStats(): Promise<ArticleStats> {
    if (_statsCache) return _statsCache;

    // Consistent with home/list scope: drafts excluded from site stats.
    const allPosts = (await getAllArticles()).filter((post) => !(post.data.draft ?? false));
    const totalPosts = allPosts.length;
    const totalTags = new Set(getAllTags(allPosts).map(normalizeTag)).size;
    const totalWords = allPosts.reduce((sum: number, post: CollectionEntry<"article">) => {
        const body = post.body || "";
        return sum + getReadingTime(body).words;
    }, 0);
    _statsCache = { totalPosts, totalTags, totalWords };
    return _statsCache;
}

/**
 * Extract tags from posts.
 * Use `new Set(getAllTags(posts).map(normalizeTag))` for unique, normalized count.
 * @param maxPerPost - Max tags to take from each post (default: all).
 */
export function getAllTags(posts: CollectionEntry<"article">[], maxPerPost?: number): string[] {
    return posts.flatMap((p) => {
        const tags = p.data.tags || [];
        return maxPerPost != null ? tags.slice(0, maxPerPost) : tags;
    });
}
