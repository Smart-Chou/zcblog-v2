/**
 * `/og/[...og].png`'s site-side route shell (render logic in `packages/og-image`).
 *
 * This file handles three theme-side responsibilities (21-m3-plan.md §3.3 "assembled by theme injecting options"):
 *  1. Palette: `OG_IMAGE_THEME` — literals from original route, moved out verbatim, pixel-for-pixel identical output;
 *  2. `buildOgImageOptions()` — reads site identity (`~/config`) and article collection
 *  (`~/utils/article-stats`), assembles into `createOgImageRoute()`'s input params,
 *  so package no longer has `~/` dependency;
 *  3. `getStaticPaths()` — enumerates slugs to pre-render (site knowledge; package shouldn't know).
 *
 * options are assembled once (module-level Promise), shared by `getStaticPaths` and `GET`,
 * avoid rereading the post collection for every image.
 */
import type { APIRoute } from "astro";
import { createOgImageRoute } from "../../packages/og-image/src/index";
import type { OgImageOptions, OgImageTheme } from "../../packages/og-image/src/types";
import { author, site } from "~/config";
import { getAllArticles } from "~/utils/article-stats";

/** OG image layout palette. The package must not depend on `@marxchou/dogeared-tokens` (§3.4); colors can only be injected as values. */
export const OG_IMAGE_THEME: OgImageTheme = {
    background: "#0d1117",
    foreground: "#f0f0f0",
    accent: "#d4a040",
    muted: "#8b949e",
    subtle: "#5c6370",
    divider: "rgba(255,255,255,0.08)",
    gradient: "linear-gradient(135deg, #0d1117 0%, #161b22 40%, #0f1419 100%)",
};

/**
 * options needed to assemble the package. Do not pass fonts — use the package default CDN URL + `.astro/fonts` cache;
 * On restricted networks (or in CI), set `fonts: { regular, bold }` here to a local file to override.
 */
export async function buildOgImageOptions(): Promise<OgImageOptions> {
    const articles = await getAllArticles();
    return {
        posts: articles.map((entry) => ({
            slug: entry.id,
            title: entry.data.title,
            tags: entry.data.tags ?? [],
            pubDate: entry.data.pubDate,
            description: entry.data.description ?? "",
        })),
        site: {
            title: site.title,
            author: author.type ?? site.title,
            url: site.url,
            description: site.description,
        },
        theme: OG_IMAGE_THEME,
    };
}

const prepared = (async () => {
    const options = await buildOgImageOptions();
    /**
     * Articles with a cover use that cover directly as the share card (see MarkdownLayout),
     * so `/og/<slug>.png` is generated only for the remaining cover-less articles; the
     * generated card stays their fallback and keeps the artifact set equal to its consumers.
     */
    const coverless = new Set(
        (await getAllArticles()).filter((entry) => !entry.data.image?.url).map((entry) => entry.id),
    );
    return {
        posts: options.posts.filter((post) => coverless.has(post.slug)),
        route: createOgImageRoute(options),
    };
})();

export async function getStaticPaths() {
    const { posts } = await prepared;
    return posts.map((post) => ({ params: { og: post.slug } }));
}

export const GET: APIRoute = async (context) => {
    const { route } = await prepared;
    return route(context);
};
