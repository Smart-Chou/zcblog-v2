/**
 * `/poster/[...slug].png` — Article portrait share poster (3:4, 1200×1600) **build-time static asset**.
 *
 * M7-3b-1 Added `poster?: boolean` to the package (same Satori template sliced 3:4); this file wires it to the site:
 *  1. `getStaticPaths()` enumerates all posts — same list as `/og/[...og].png`
 *  (`buildOgImageOptions()`'s `posts`), so slug sets on both sides are naturally consistent;
 *  2. `GET` reuses the same options, only passing extra `poster: true`.
 *
 * Runs only at build time (`output: "static"` pre-renders to `dist/poster/<slug>.png`):
 * satori/sharp stays on the Node side; browser bundle imports nothing; share modal (M7-3c) only needs
 * `<img src="/poster/<slug>.png">`, no fallback to runtime dynamic requests.
 */
import type { APIContext, APIRoute, GetStaticPaths } from "astro";
import { createOgImageRoute } from "../../../packages/og-image/src/index";
import { buildOgImageOptions } from "~/integrations/og-image-route";

/** Options assembled once, shared by `getStaticPaths` and `GET` (isomorphic with `/og/` route shell). */
const prepared = (async () => {
    const options = await buildOgImageOptions();
    return {
        posts: options.posts,
        route: createOgImageRoute({ ...options, poster: true }),
    };
})();

export const getStaticPaths = (async () => {
    const { posts } = await prepared;
    return posts.map((post) => ({ params: { slug: post.slug } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async (context) => {
    const { route } = await prepared;
    // Factory reuses `/og/[...og].png`'s slug reading implementation (reads `params.og`); this endpoint's
    // rest segment is conventionally named `slug`; here we do a one-time param name mapping — package source unchanged.
    //
    // Pass only `params`: factory destructures only `{ params }` throughout (package-internal route.ts); spreading the entire
    // `APIContext` would hit `clientAddress` and other getters — throwing directly in prerender phase.
    // `PrerenderClientAddressNotAvailable`.
    const adapted = { params: { og: context.params.slug } } as unknown as APIContext;
    return route(adapted);
};
