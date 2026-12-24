import { createOgImageRoute } from "@marxchou/dogeared-og-image";

// Same fixture as probe/render.mjs: three image-output paths (bare Node / Astro prerender / esbuild bundle)
// Must produce byte-identical PNGs to separate attribution of 'satori upgrade' from 'bundling method'.
const posts = [
    {
        slug: "hello",
        title: "Third-party clean install acceptance",
        tags: ["release", "packaging"],
        pubDate: new Date("2026-11-06T00:00:00Z"),
        description:
            "Three Dogeared packages installed from local tarballs into an empty Astro project, then built.",
    },
    {
        slug: "cjk-long",
        title: "After upgrade, re-check three export paths for byte-level consistency and check for Chinese 'tofu' artifacts.",
        tags: ["og", "cjk"],
        pubDate: new Date("2026-11-06T00:00:00Z"),
        description: "Chinese title truncation boundaries and ellipsis placement.",
    },
    {
        slug: "latin",
        title: "Satori upgrade changes text measurement, so every glyph advance matters here",
        tags: ["og", "latin"],
        pubDate: new Date("2026-11-06T00:00:00Z"),
        description:
            "Latin line breaking and letter spacing sanity check for the Dogeared OG card renderer.",
    },
];

export const GET = createOgImageRoute({
    posts,
    site: {
        title: "Dogeared Consumer",
        author: "Third Party",
        url: "https://consumer.example.com",
        description: "Clean install smoke test",
    },
    theme: { background: "#0d1117", foreground: "#f0f0f0", accent: "#d4a040" },
});

export const getStaticPaths = () => posts.map((post) => ({ params: { og: post.slug } }));
