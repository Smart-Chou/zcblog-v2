/**
 * Content model contract: optional `series`, `seriesOrder`, `category`, and `reveal` feature are compatibility additions;
 * no backfill is required.
 */
import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";

const FEATURE = ["mermaid", "mathjax", "katex", "plantuml", "chart", "markmap", "reveal"] as const;

/**
 * Content directory can be overridden: page-level visual baseline must run on **fixed content**,
 * Otherwise, the rendering of local articles, home/archives/popular, changes overall,
 * Visual gate will turn red in places unrelated to the theme. Visual operation uses
 * `CONTENT_ARTICLE_BASE=e2e/fixtures/pages-visual/content/article` build,
 * Regular build/deploy does not set this variable, behavior unchanged.
 */
const ARTICLE_BASE = process.env.CONTENT_ARTICLE_BASE || "./src/content/article";

export const article = defineCollection({
    loader: glob({ pattern: "**/*.{md,mdx}", base: ARTICLE_BASE }),
    schema: ({ image }) =>
        z
            .object({
                /* ── REQUIRED ───────────────────────────────────────────── */

                // Current 0 articles exceed 60. 60 cap is SERP truncation line; exceeding just looks bad, shouldn't break build.
                /** Hard constraints enforce only "non-empty"; the 60-character SEO/OG quality limit is delegated to lint. */
                title: z.string().min(1),

                /**
                 * Hard constraints 1–200 guarantee only "non-empty and non-breaking". The soft 60–160 quality range is
                 * delegated to lint, which currently does not check it; tighter build constraints would reject existing content.
                 */
                description: z.string().min(1).max(200),

                pubDate: z.coerce.date(),

                /** 0..6. Currently hard-coded to 6 by template; lift the upper limit, remove the lower limit (single-post tag pages are thin content). */
                tags: z.array(z.string().min(1)).max(6).default([]),

                /* ── Optional (default values not persisted) ───────────────────────────── */

                /** Intro, rendered at the start of body and list cards. Current status: 74 posts have it, 5 exceed 200 chars (max 278). */
                summary: z.string().max(300).optional(),

                upDate: z.coerce.date().optional(),

                /**
                 * Series / Column. **Values are URL slugs**, not display names:
                 * Only lowercase ASCII kebab (`^[a-z0-9]+(-[a-z0-9]+)*$`) is allowed, so
                 * `/series/<slug>/` does not need encodeURI and won't create duplicate routes due to casing/spaces.
                 * Display name is derived from the slug (see `seriesNameOf` of `src/utils/series.ts`),
                 * so no extra `seriesTitle` field is added — smaller contracts are easier to backfill.
                 * Articles without `series` are unaffected: they produce no series routes and render no empty shells.
                 */
                series: z
                    .string()
                    .min(1)
                    .max(48)
                    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
                        message: "series must be ASCII lowercase kebab slug (e.g., self-hosted)",
                    })
                    .optional(),

                /**
                 * Order within series (ascending, starting from 0 or 1); default = after numbered articles,
                 * then by pubDate ascending. Duplicate numbers won't break the build; pubDate fallback determines order.
                 */
                seriesOrder: z.number().int().min(0).max(999).optional(),

                /**
                 * Category. **Optional, hidden by default**; existing articles are not backfilled.
                 * Same slug rules as `series` (lowercase ASCII kebab, ≤24), value is URL slug,
                 * display name is derived from slug; if zero categories, **no** `/categories/` route is generated and no badge is rendered.
                 * Legacy v1 category values are discarded by `scripts/normalize-frontmatter.mjs`,
                 * with no automatic mapping (mapping would create an unintended localized category page).
                 */
                category: z
                    .string()
                    .min(1)
                    .max(24)
                    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
                        message: "category must be ASCII lowercase kebab slug (e.g., self-hosted)",
                    })
                    .optional(),

                /**
                 * Bilingual mechanism unchanged: `<slug>-en.md` + lang:en → /en/article/<slug>/,
                 * Disable `.en.md` (Astro content layer swallows periods). All default = translations not yet written.
                 */
                lang: z.enum(["zh", "en"]).default("zh"),

                /**
                 * Cover image. Current status: 57 posts with `url: ""`, 3 without image, 16 with relative paths, 10 remote.
                 * Empty strings must be valid (otherwise 60 posts will break); code falls back to site default image;
                 * Relative paths are **valid**; build assertions provide fallback checks for newly added relative images.
                 */
                image: z
                    .object({
                        url: z.preprocess(
                            (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
                            z.union([image(), z.string().url()]).optional(),
                        ),
                        alt: z.string().default(""),
                    })
                    .optional(),

                /** Only write when extra renderers are needed. Empty array = all disabled (equivalent to current false). */
                features: z.array(z.enum(FEATURE)).default([]),

                draft: z.boolean().default(false),
                // Sticky weight (legacy v1 field; local articles may carry sticky: 0). Used for sorting blog-paths,
                // so it is kept in the schema instead of being deleted during normalization (see scripts/normalize-frontmatter.mjs).
                sticky: z.number().int().min(0).default(0),

                /** Current status: 72 posts explicitly set `true`, 1 post explicitly set `false` (expressive-code), total 73 posts with key; default true, retained as per-post override switch. */
                waline: z.boolean().default(true),

                /*
                 * ── Rendering Switches: Must be retained ────────────────────────────────
                 * v2 removed these three citing "0% measured usage rate," which is incorrect:
                 * No one explicitly writing it ≠ default not taking effect. Templates use truthy checks.
                 * (MarkdownLayout.astro:169-172 `frontmatter.toc && <Toc/>`),
                 * If a field becomes undefined, 86 post pages will simultaneously lose TOC / donate / author cards.
                 */
                toc: z.boolean().default(true),
                donate: z.boolean().default(true),
                author: z.boolean().default(true),
            })
            .strict(),
});

const pages = defineCollection({
    loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/pages" }),
    schema: z.object({
        title: z.string(),
        description: z.string().optional(),
    }),
});

export const collections = { article, pages };
