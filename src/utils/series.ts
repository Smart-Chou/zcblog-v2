import type { CollectionEntry } from "astro:content";
import { articleSlug, filterByLang, type ArticleLang } from "~/utils/article-url";

/**
 * Data layer for series / columns (M5-12 · D-0145)
 *
 * Contract (only two frontmatter fields; see `src/content.config.ts`):
 *  · `series` = URL slug, ASCII lowercase kebab; **not display name**
 *  · `seriesOrder` = ascending sequence number within series, defaults after already-numbered posts
 *
 * Display name derived from slug (`seriesNameOf`): no "series registry" config at site level,
 * and no third field in content repo — fewer fields means fewer mistakes when backfilling 89 posts.
 *
 * Three hard rules:
 *  1. **Zero series = zero series**: `collectSeries` returns only groups with posts; upstream with empty array
 *  (`getStaticPaths`) returns `[]` directly, so sites without series get no extra routes/shells.
 *  2. **Drafts excluded from series**: posts in `draft: true` neither counted nor sorted (consistent with list page).
 *  3. **Stable sort**: `seriesOrder` → pubDate asc → slug lexicographic, three-tier fallback,
 *  duplicate numbers won't cause different order across builds (visual baseline stays steady).
 */

/** Same origin as `content.config.ts` zod regex; change one must change the other. */
export const SERIES_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type ArticleEntry = CollectionEntry<"article">;

/** Post's series slug; missing / empty string → null (empty string already invalid in schema, this is just defense). */
export function seriesSlugOf(post: Pick<ArticleEntry, "data">): string | null {
    const value = post.data.series;
    if (typeof value !== "string") return null;
    const slug = value.trim();
    return slug.length > 0 ? slug : null;
}

/**
 * slug → display name: `self-hosted` → `Self Hosted`.
 * Pure numeric segments preserved as-is (`astro-7` → `Astro 7`); Chinese not in slug contract, no handling needed.
 */
export function seriesNameOf(slug: string): string {
    return slug
        .split("-")
        .filter((word) => word.length > 0)
        .map((word) => (/^\d+$/.test(word) ? word : word[0].toUpperCase() + word.slice(1)))
        .join(" ");
}

/** Sort key for `seriesOrder`: default = after numbered posts (does not participate in Infinity subtraction). */
function orderKeyOf(post: ArticleEntry): number {
    const value = post.data.seriesOrder;
    return typeof value === "number" && Number.isFinite(value) ? value : Number.POSITIVE_INFINITY;
}

function compareSlug(a: string, b: string): number {
    if (a === b) return 0;
    return a < b ? -1 : 1;
}

/**
 * In-series sort: seriesOrder asc → pubDate asc (first written first read) → slug lexicographic.
 * Don't use `a - b`: difference between two defaults is `Infinity - Infinity = NaN`, `sort` would degrade to implementation-dependent order.
 */
export function sortSeriesPosts(posts: ArticleEntry[]): ArticleEntry[] {
    return [...posts].sort((a, b) => {
        const orderA = orderKeyOf(a);
        const orderB = orderKeyOf(b);
        if (orderA !== orderB) return orderA < orderB ? -1 : 1;

        const timeA = a.data.pubDate.getTime();
        const timeB = b.data.pubDate.getTime();
        if (timeA !== timeB) return timeA - timeB;

        return compareSlug(articleSlug(a), articleSlug(b));
    });
}

export interface SeriesGroup {
    /** URL slug (= frontmatter series value) */
    slug: string;
    /** Display name (derived from slug) */
    name: string;
    /** Posts in series, already sorted by `sortSeriesPosts` */
    posts: ArticleEntry[];
    /** Latest pubDate in series, for index page "recently updated" */
    latest: Date;
}

/**
 * Aggregate series from post collection.
 * - Keep only series with at least 1 non-draft post (index page therefore needs no empty-state branch)
 * - Series sorted by display name lexicographically (stable, independent of count/time; index won't fully reorder when new post published)
 */
export function collectSeries(posts: ArticleEntry[]): SeriesGroup[] {
    const buckets = new Map<string, ArticleEntry[]>();

    for (const post of posts) {
        if (post.data.draft) continue;
        const slug = seriesSlugOf(post);
        if (!slug) continue;
        const bucket = buckets.get(slug);
        if (bucket) bucket.push(post);
        else buckets.set(slug, [post]);
    }

    const groups: SeriesGroup[] = [];
    for (const [slug, bucket] of buckets) {
        const sorted = sortSeriesPosts(bucket);
        const latest = sorted.reduce(
            (max, post) => (post.data.pubDate.getTime() > max.getTime() ? post.data.pubDate : max),
            sorted[0].data.pubDate,
        );
        groups.push({ slug, name: seriesNameOf(slug), posts: sorted, latest });
    }

    return groups.sort((a, b) => a.name.localeCompare(b.name, "en") || compareSlug(a.slug, b.slug));
}

/**
 * Post page series context (M5-13 · N-1b): current post's series + its position in series + prev/next.
 *
 * Shares same `collectSeries` sort result as list page — post page "next" must match
 * next step in `/series/<slug>/`; two separate sort implementations will eventually drift.
 *
 * Returns `null` in four cases (caller **renders no DOM**, leaves no shell):
 *  1. Passed collection lacks this post (id mismatch)
 *  2. Post has no `series`
 *  3. Aggregation lacks this series (defense: theoretically impossible)
 *  4. Current post not in series members (draft / dirty data from concurrent build)
 */
export interface SeriesContext {
    group: SeriesGroup;
    entry: ArticleEntry;
    /** Current post's index in `group.posts` (0-based) */
    index: number;
    /** Total series members */
    total: number;
    /** Previous post in series (index -1); null for first */
    prev: ArticleEntry | null;
    /** Next post in series (index +1); null for last */
    next: ArticleEntry | null;
}

export function seriesContextOf(posts: ArticleEntry[], entryId: string): SeriesContext | null {
    const entry = posts.find((post) => post.id === entryId);
    if (!entry) return null;

    const slug = seriesSlugOf(entry);
    if (!slug) return null;

    const group = collectSeries(posts).find((candidate) => candidate.slug === slug);
    if (!group) return null;

    const index = group.posts.findIndex((post) => post.id === entryId);
    if (index === -1) return null;

    return {
        group,
        entry,
        index,
        total: group.posts.length,
        prev: index > 0 ? group.posts[index - 1] : null,
        next: index < group.posts.length - 1 ? group.posts[index + 1] : null,
    };
}

/** Series for a given language (zh / en independent; en returns empty array when no series → no /series/ route for that language). */
export function collectSeriesByLang(posts: ArticleEntry[], lang: ArticleLang): SeriesGroup[] {
    return collectSeries(filterByLang(posts, lang));
}

/** Series page URL (zh no prefix, en with `/en`). */
export function seriesHref(locale: ArticleLang, slug?: string): string {
    const prefix = locale === "en" ? "/en/series" : "/series";
    return slug ? `${prefix}/${slug}/` : `${prefix}/`;
}

/** Series index page URL */
export function seriesIndexHref(locale: ArticleLang): string {
    return seriesHref(locale);
}

/**
 * Two-digit sequence number for "which post in series" (`01`). Index starts at 1, matches STEP number shown on page.
 * Current series member count upper bound is build-time data; no need to handle >99 padding.
 */
export function seriesStepLabel(index: number): string {
    return String(index + 1).padStart(2, "0");
}

/**
 * Series member total uses the same two-digit zero-padding (`03`).
 * Why a separate function: `seriesStepLabel` is 0-based index +1; using it directly for total adds an extra digit.
 * And "No. 03 / 3" half-padded numbering is the most visible typographic flaw on article pages.
 */
export function seriesTotalLabel(total: number): string {
    return String(total).padStart(2, "0");
}
