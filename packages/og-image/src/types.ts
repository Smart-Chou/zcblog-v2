/**
 * Public types of package `dogeared-og-image`.
 *
 * Interface frozen according to `docs/governance/21-m3-plan.md` §3.3:
 *
 * ```ts
 * createOgImageRoute(options: {
 *   posts: Array<{ slug: string; title: string; tags: string[]; pubDate: Date }>;
 *   site: { title: string; author: string; url: string };
 *   theme: { background: string; foreground: string; accent: string };
 *   fonts?: { regular: string; bold: string };
 * }): APIRoute
 * ```
 *
 * The four frozen keys are required. Only **optional** fields (marked `optional extension` below) are allowed outside the freeze,
 * used for "extract without modifying images"—layout defaults match pre-extraction pixel-by-pixel; sites only need to pass values if they want to change.
 */

/** Single article (OG image rendering only needs slug/title/optional description; tags/pubDate reserved for downstream consumers). */
export interface OgImagePost {
    slug: string;
    title: string;
    tags: string[];
    pubDate: Date;
    /** Optional extension: defaults to `site.description` when omitted. */
    description?: string;
}

/** Site identity. Package does not read site configuration; all injected by the theme side. */
export interface OgImageSite {
    title: string;
    author: string;
    url: string;
    /** Optional extension: fallback copy when an article has no description. */
    description?: string;
}

/**
 * Palette. Theme color must not be imported from the tokens package (dependency direction §3.4),
 * only passed as a literal by the theme side.
 */
export interface OgImageTheme {
    /** Canvas background color; generates a 135° gradient when `gradient` is not provided. */
    background: string;
    /** Title color. */
    foreground: string;
    /** Accent color (left vertical bar, divider, top-right decorative circle derived by alpha). */
    accent: string;
    /** Optional extension: summary text color, defaults to `#8b949e`. */
    muted?: string;
    /** Optional extension: footer URL/site name color, defaults to `#5c6370`. */
    subtle?: string;
    /** Optional extension: footer divider color, defaults to `rgba(255,255,255,0.08)`. */
    divider?: string;
    /** Optional extension: full CSS background-image; default `linear-gradient(135deg, bg 0%, bg 40%, bg 100%)`. */
    gradient?: string;
}

/**
 * Font source: `http(s)://` downloads (cached in `fontCacheDir`), others read via local file paths.
 * Download/read failures always throw and prompt "override via options.fonts", no silent fallback.
 */
export interface OgImageFonts {
    regular: string;
    bold: string;
}

export interface OgImageOptions {
    posts: OgImagePost[];
    site: OgImageSite;
    theme: OgImageTheme;
    /** Optional extension: default uses Noto Sans SC CDN URL (restricted networks: pass local path). */
    fonts?: OgImageFonts;
    /** Optional extension: CDN font cache directory, default `<cwd>/.astro/fonts`. */
    fontCacheDir?: string;
    /**
     * Optional extension (M7-3b): when `true`, same template renders **3:4 portrait share poster 1200×1600**
     *  — Top site/date meta row, larger title, excerpt block, tags pill row, footer url + author.
     *
     * Default (or `false`) keeps existing **1200×630** OG image; default branch render tree, font sizes, margins
     * pixel-identical to pre-extraction (see package smoke test golden sha256).
     */
    poster?: boolean;
}
