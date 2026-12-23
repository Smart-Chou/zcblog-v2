import type { CollectionEntry } from "astro:content";
import { config } from "~/config";
import { enrichPost } from "~/utils/get-posts-with-meta";
import { compareByPubDate } from "~/utils";
import { getAllArticles } from "~/utils/article-stats";
import {
    articleLang,
    articleSlug,
    articleUrl,
    filterByLang,
    type ArticleLang,
} from "~/utils/article-url";

interface PaginateFn {
    (
        data: unknown[],
        options: { pageSize: number },
    ): Promise<{
        data: unknown[];
        url: { prev?: string; next?: string };
        currentPage: number;
        lastPage: number;
    }>;
}

/**
 * Generate language-filtered blog list getStaticPaths:
 * - zh → /blog/N/ (Chinese posts only)
 * - en → /en/blog/N/ (English posts only)
 */
export function makeBlogGetStaticPaths(lang: ArticleLang) {
    return async function blogGetStaticPaths({ paginate }: { paginate: PaginateFn }) {
        // Only include posts of the corresponding language; paginate([]) still generates page 1 (empty state) when none exist
        const allPosts = filterByLang(await getAllArticles(), lang);
        const pageSize = config.PageSize || 10;

        const postsWithPrecomputedMeta = allPosts.map((post: CollectionEntry<"article">) => {
            const enriched = enrichPost(post);
            const sticky = post.data.sticky || 0;
            return {
                ...enriched,
                slug: articleSlug(post),
                url: articleUrl(post),
                lang: articleLang(post),
                sticky,
            };
        });

        const sortedPosts = postsWithPrecomputedMeta.sort(
            (
                a: (typeof postsWithPrecomputedMeta)[number],
                b: (typeof postsWithPrecomputedMeta)[number],
            ) => {
                const stickyDiff = (Number(b.sticky) || 0) - (Number(a.sticky) || 0);
                return stickyDiff || compareByPubDate(a, b);
            },
        );
        return paginate(sortedPosts, { pageSize });
    };
}
