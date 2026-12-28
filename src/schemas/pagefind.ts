import { z } from "astro/zod";

export const pagefindConfigSchema = z.object({
    // ── Indexing Range ──
    /** Glob pattern to discover HTML files */
    glob: z.string().default("**/*.{html}"),
    /** CSS selector to specify the root element for indexing (v1.5.0+). Defaults to indexing the entire <body> if not set */
    rootSelector: z.string().optional(),

    // ── Content Filtering ──
    /** Custom selector; Pagefind will ignore these elements during indexing */
    excludeSelectors: z.array(z.string()).default([]),
    /** Characters to preserve during indexing and search (will not be stripped as punctuation) */
    includeCharacters: z.string().optional(),

    // ── Language ──
    /** Ignore detected languages and index the entire site as a single language (ISO 639-1 code) */
    forceLanguage: z.string().optional(),

    // ── Output ──
    /** Retain index.html at the end of search result paths */
    keepIndexUrl: z.boolean().default(false),
    /** Whether to output Pagefind playground to /pagefind/playground/ */
    writePlayground: z.boolean().default(false),

    // ── Debugging ──
    /** Output detailed indexing logs */
    verbose: z.boolean().default(false),
    /** File path for indexing logs (overwritten on each run) */
    logfile: z.string().optional(),
});

export type PagefindConfig = z.infer<typeof pagefindConfigSchema>;

// ⚠️ When modifying this config, please update CONFIG in scripts/pagefind.mjs accordingly
export const pagefindConfig = pagefindConfigSchema.parse({
    excludeSelectors: ["nav", "footer", ".post-copyright", ".donate", ".toc", "script", "style"],
    includeCharacters: `\uFF0C\u3002\uFF01\uFF1F\uFF1B\uFF1A""''\uFF08\uFF09\u3010\u3011[]`,
    // Full site scan, controlled by rootSelector ([data-pagefind-body]) — only article pages are indexed,
    // and both Chinese and English articles (/article/ and /en/article/) are included
    glob: "**/*.{html}",
    rootSelector: "[data-pagefind-body]",
});
