/**
 * Public types of package `dogeared-og-image`; `createOgImageRoute` requires `posts`, `site` and `theme` (only `fonts` is optional).
 * Only **optional** fields marked `optional extension` are allowed beyond this contract; layout defaults match pre-extraction pixel output.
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

/** Palette: theme colors are passed as literals by the theme side, not imported from the tokens package. */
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
     * Optional extension: when `true`, renders a **3:4 portrait share poster 1200×1600** (top site/date meta row,
     * larger title, excerpt block, tags pill row, footer url + author); default keeps the **1200×630** OG image.
     */
    poster?: boolean;
}
