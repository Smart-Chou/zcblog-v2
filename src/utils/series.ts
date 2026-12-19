import type { CollectionEntry } from "astro:content";
import { articleSlug, filterByLang, type ArticleLang } from "~/utils/article-url";

/**
 * 系列 / 专栏的数据层（M5-12 · D-0145）
 *
 * 契约（只有两个 frontmatter 字段，见 `src/content.config.ts`）：
 *   · `series`      = URL slug，ASCII 小写 kebab；**不是展示名**
 *   · `seriesOrder` = 系列内升序编号，缺省排在已编号文章之后
 *
 * 展示名从 slug 派生（`seriesNameOf`）：不给站点层加“系列注册表”配置，
 * 也不给内容仓加第三个字段——回填 89 篇文章时，字段越少越不容易写错。
 *
 * 三条硬规则：
 *  1. **零 series = 零系列**：`collectSeries` 只返回有文章的分组，空数组的上游
 *     （`getStaticPaths`）直接返回 `[]`，所以没写 series 的站点不会多出任何路由/空壳。
 *  2. **草稿不进系列**：`draft: true` 的文章既不计数也不排序（与列表页口径一致）。
 *  3. **排序稳定**：`seriesOrder` → pubDate 升序 → slug 字典序，三档兜底，
 *     重复编号不会让两次构建产出不同顺序（视觉基线才不会抖）。
 */

/** 与 `content.config.ts` 的 zod 正则同源；改一处必须改另一处。 */
export const SERIES_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type ArticleEntry = CollectionEntry<"article">;

/** 文章的系列 slug；没写 / 空串 → null（空串在 schema 里已不合法，这里只做防御）。 */
export function seriesSlugOf(post: Pick<ArticleEntry, "data">): string | null {
    const value = post.data.series;
    if (typeof value !== "string") return null;
    const slug = value.trim();
    return slug.length > 0 ? slug : null;
}

/**
 * slug → 展示名：`self-hosted` → `Self Hosted`。
 * 纯数字段原样保留（`astro-7` → `Astro 7`）；中文不在 slug 契约内，无需处理。
 */
export function seriesNameOf(slug: string): string {
    return slug
        .split("-")
        .filter((word) => word.length > 0)
        .map((word) => (/^\d+$/.test(word) ? word : word[0].toUpperCase() + word.slice(1)))
        .join(" ");
}

/** `seriesOrder` 的排序键：缺省 = 已编号文章之后（不参与 Infinity 减法）。 */
function orderKeyOf(post: ArticleEntry): number {
    const value = post.data.seriesOrder;
    return typeof value === "number" && Number.isFinite(value) ? value : Number.POSITIVE_INFINITY;
}

function compareSlug(a: string, b: string): number {
    if (a === b) return 0;
    return a < b ? -1 : 1;
}

/**
 * 系列内排序：seriesOrder 升序 → pubDate 升序（先写先读）→ slug 字典序。
 * 不用 `a - b`：两个缺省值的差是 `Infinity - Infinity = NaN`，`sort` 会退化成实现相关顺序。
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
    /** URL slug（= frontmatter 的 series 值） */
    slug: string;
    /** 展示名（由 slug 派生） */
    name: string;
    /** 系列内文章，已按 `sortSeriesPosts` 排序 */
    posts: ArticleEntry[];
    /** 系列内最新 pubDate，用于索引页的“最近更新” */
    latest: Date;
}

/**
 * 从文章集合里聚合系列。
 * - 只保留至少有 1 篇非草稿文章的系列（索引页因此不需要空态分支）
 * - 系列之间按展示名字典序（稳定，且与计数/时间无关，索引页不会因为发了新文章而整体重排）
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
 * 文章页用的系列上下文（M5-13 · N-1b）：当前文章所属系列 + 它在系列里的位置 + 上下篇。
 *
 * 与列表页共用同一份 `collectSeries` 排序结果 —— 文章页的「下一篇」必须和
 * `/series/<slug>/` 里的下一步一致，两处各写一套排序迟早会漂。
 *
 * 返回 `null` 的四种情况（调用方据此**不渲染任何 DOM**，不留空壳）：
 *   1. 传进来的集合里没有这篇（id 不匹配）
 *   2. 文章没写 `series`
 *   3. 聚合后没有这个系列（防御：理论上不会发生）
 *   4. 当前文章不在系列成员里（草稿 / 并发构建的脏数据）
 */
export interface SeriesContext {
    group: SeriesGroup;
    entry: ArticleEntry;
    /** 当前文章在 `group.posts` 里的下标（0 起） */
    index: number;
    /** 系列成员总数 */
    total: number;
    /** 系列内上一篇（下标 -1）；第一篇为 null */
    prev: ArticleEntry | null;
    /** 系列内下一篇（下标 +1）；最后一篇为 null */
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

/** 某语言的系列（zh / en 各自独立；en 无系列时返回空数组 → 该语言不产出 /series/ 路由）。 */
export function collectSeriesByLang(posts: ArticleEntry[], lang: ArticleLang): SeriesGroup[] {
    return collectSeries(filterByLang(posts, lang));
}

/** 系列页 URL（zh 无前缀，en 带 `/en`）。 */
export function seriesHref(locale: ArticleLang, slug?: string): string {
    const prefix = locale === "en" ? "/en/series" : "/series";
    return slug ? `${prefix}/${slug}/` : `${prefix}/`;
}

/** 系列索引页 URL */
export function seriesIndexHref(locale: ArticleLang): string {
    return seriesHref(locale);
}

/**
 * 系列里“第几篇”用的两位序号（`01`）。索引从 1 起，与页面上展示的 STEP 数字一致。
 * 当前系列的成员数量上限是构建期数据，不需要处理 >99 的补齐。
 */
export function seriesStepLabel(index: number): string {
    return String(index + 1).padStart(2, "0");
}

/**
 * 系列成员总数用的同款两位补零（`03`）。
 * 为什么要单独一个函数：`seriesStepLabel` 是 0 基下标 +1，直接拿它算总数会多一位；
 * 而「第 03 / 3 篇」这种半截补零是文章页最显眼的排版瑕疵。
 */
export function seriesTotalLabel(total: number): string {
    return String(total).padStart(2, "0");
}
