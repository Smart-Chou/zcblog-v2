/**
 * OG image generation integration: wire `packages/og-image`'s route factory into `/og/[...og].png`.
 *
 * This file is imported by `astro.config.mjs` during the "config loading" phase, so **cannot** appear here
 * modules like `astro:content` that can only be resolved in the Vite graph (`~/utils/article-stats` will pull
 * `astro:content`, fails right at config time with "Cannot find module 'astro:content'").
 * So "assembling options" goes in the route shell `og-image-route.ts` — that's the theme side at render time.
 */
import type { AstroIntegration } from "astro";

export default function ogImageIntegration(): AstroIntegration {
    return {
        name: "og-image",
        hooks: {
            "astro:config:setup": ({ injectRoute }) => {
                injectRoute({
                    pattern: "/og/[...og].png",
                    entrypoint: "./src/integrations/og-image-route.ts",
                });
            },
        },
    };
}
