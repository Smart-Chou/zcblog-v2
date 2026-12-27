/**
 * OG image route factory (Satori → SVG → Sharp → PNG).
 *
 * Extracted from `src/integrations/og-image-route.ts` (M3-4). Difference from original **only in dependency direction**:
 * Post list, site identity, palette no longer `import` site code (`src/config`, `src/utils/article-stats`),
 * All injected by theme via `options` (§3.3). Render tree, font size, spacing, cache headers preserved verbatim,
 * PNGs for same post before/after extraction are byte-identical.
 *
 * Font: `options.fonts` overridable (URL or local path). CDN failure **throws** and suggests override,
 * No silent fallback to fontless rendering.
 */
import type { APIRoute } from "astro";
import satori from "satori";
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import type { OgImageFonts, OgImageOptions, OgImagePost } from "./types.js";

const DEFAULT_FONT_URLS: OgImageFonts = {
    regular:
        "https://raw.githubusercontent.com/notofonts/noto-cjk/main/Sans/SubsetOTF/SC/NotoSansSC-Regular.otf",
    bold: "https://raw.githubusercontent.com/notofonts/noto-cjk/main/Sans/SubsetOTF/SC/NotoSansSC-Bold.otf",
};

/** Layout defaults: one-to-one correspondence with pre-extraction `og-image-route.ts` literals. */
const DEFAULT_MUTED = "#8b949e";
const DEFAULT_SUBTLE = "#5c6370";
const DEFAULT_DIVIDER = "rgba(255,255,255,0.08)";
const FONT_FAMILY = "Noto Sans SC";
const DEFAULT_FONT_CACHE = path.join(process.cwd(), ".astro", "fonts");
const OVERRIDE_HINT = "options.fonts option accepts local font file path for offline builds.";
const FONT_MAX_ATTEMPTS = 3;
const FONT_RETRY_BASE_DELAY_MS = 1000;

/* ───────────────────────── Layout ───────────────────────── */

/**
 * A set of layout parameters. `OG_LAYOUT` maps one-to-one with the pre-extraction literal (pixel-perfect baseline),
 * `POSTER_LAYOUT` is a 3:4 variant of M7-3b: same template, same tree, only changing size/font size/spacing
 * and appending a "top meta info row" and "tags capsule row". The default branch does not render these two blocks.
 */
interface CardLayout {
    width: number;
    height: number;
    paddingTop: number;
    paddingX: number;
    paddingBottom: number;
    titleSize: number;
    titleLineHeight: number;
    /** Title truncation budget (character count): CJK is approx. 2x Latin width, provided in two tiers. */
    titleMaxCjk: number;
    titleMaxLatin: number;
    dividerWidth: number;
    dividerHeight: number;
    dividerMarginTop: number;
    descSize: number;
    descLineHeight: number;
    descMarginTop: number;
    descMaxChars: number;
    /** Whether the summary is wrapped in a color block (for posters; for OG, null = plain text, consistent with pre-extraction). */
    descBox: {
        padding: string;
        radius: number;
        marginTop: number;
        alpha: number;
        /** The panel consumes part of the remaining vertical space (text is vertically centered within the panel) to prevent large empty areas at the bottom of posters. */
        grow: boolean;
        /** Panel height limit: prevents short summaries from being stretched into large empty color blocks (null = unlimited). */
        maxHeight: number | null;
    } | null;
    /** Tags capsule row (for posters; for OG, null = do not render). */
    tags: { size: number; padding: string; marginTop: number; gap: number; alpha: number } | null;
    /** Top meta info row: site identity + date (for posters). */
    meta: { size: number; letterSpacing: string; marginBottom: number } | null;
    decorCircle: { top: number; right: number; size: number };
    decorDot: { bottom: number; right: number; size: number };
    footerSize: number;
    footerPaddingTop: number;
}

const OG_LAYOUT: CardLayout = {
    width: 1200,
    height: 630,
    paddingTop: 72,
    paddingX: 88,
    paddingBottom: 56,
    titleSize: 80,
    titleLineHeight: 1.35,
    titleMaxCjk: 14,
    titleMaxLatin: 42,
    dividerWidth: 100,
    dividerHeight: 4,
    dividerMarginTop: 28,
    descSize: 24,
    descLineHeight: 1.55,
    descMarginTop: 24,
    descMaxChars: 100,
    descBox: null,
    tags: null,
    meta: null,
    decorCircle: { top: -60, right: -60, size: 280 },
    decorDot: { bottom: 48, right: 88, size: 8 },
    footerSize: 18,
    footerPaddingTop: 24,
};

/**
 * 1200×1600 (3:4) poster. Content width = 1200 − 96×2 − 6 (left vertical bar) = 1002px:
 * Title 92px/line height 1.3 → approx. 10 CJK characters per line, truncation budget 38 chars ≈ 4 lines (≤478px);
 * Summary 28px/line height 1.65, inner width 930px → approx. 33 CJK characters per line, budget 220 chars ≈ 7 lines (≤387px).
 * All budgets leave whitespace for the "worst case": vertical occupancy approx. 1175px < 1432px available, with flexGrow absorbing the difference.
 */
const POSTER_LAYOUT: CardLayout = {
    width: 1200,
    height: 1600,
    paddingTop: 88,
    paddingX: 96,
    paddingBottom: 80,
    titleSize: 92,
    titleLineHeight: 1.3,
    titleMaxCjk: 38,
    titleMaxLatin: 76,
    dividerWidth: 120,
    dividerHeight: 4,
    dividerMarginTop: 40,
    descSize: 28,
    descLineHeight: 1.65,
    descMarginTop: 0,
    descMaxChars: 220,
    descBox: {
        padding: "40px 48px",
        radius: 18,
        marginTop: 36,
        alpha: 0.07,
        grow: true,
        maxHeight: 640,
    },
    tags: { size: 22, padding: "10px 20px", marginTop: 40, gap: 12, alpha: 0.14 },
    meta: { size: 20, letterSpacing: "1.4px", marginBottom: 56 },
    decorCircle: { top: -80, right: -80, size: 360 },
    decorDot: { bottom: 72, right: 96, size: 8 },
    footerSize: 20,
    footerPaddingTop: 28,
};

/* ───────────────────────── Colors ───────────────────────── */

/**
 * Translucent versions derived from the accent color (for decorative circles).
 * Only parses `#rgb` / `#rrggbb`; other formats (`rgba()`, `hsl()`) are returned as-is without guessing.
 */
function withAlpha(color: string, alpha: number): string {
    const hex = color.trim();
    const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
    if (!match) return hex;
    const digits = match[1];
    const full =
        digits.length === 3
            ? digits
                  .split("")
                  .map((char) => char + char)
                  .join("")
            : digits;
    const r = Number.parseInt(full.slice(0, 2), 16);
    const g = Number.parseInt(full.slice(2, 4), 16);
    const b = Number.parseInt(full.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/* ───────────────────────── Fonts ───────────────────────── */

const isRemote = (source: string) => /^https?:\/\//i.test(source);

/**
 * Cache filename: uses the URL basename (same name as pre-extraction `.astro/fonts/NotoSansSC-*.otf`,
 * hits existing cache without re-downloading), with `<name>.source` written next to it to record the source URL;
 * Different sources with the same name cannot impersonate each other; conflicts use hash-based filenames.
 */
function cacheTarget(cacheDir: string, source: string): string {
    const base = path.basename(new URL(source).pathname) || "font.otf";
    const plain = path.join(cacheDir, base);
    const sidecar = `${plain}.source`;
    if (!fs.existsSync(plain)) return plain;
    if (!fs.existsSync(sidecar)) {
        // Historical pre-extraction cache: if source is unknown but written by default CDN, claim it directly to avoid re-downloading 6MB.
        fs.writeFileSync(sidecar, source, "utf8");
        return plain;
    }
    if (fs.readFileSync(sidecar, "utf8").trim() === source) return plain;
    const digest = Buffer.from(source).toString("base64url").slice(-12);
    const ext = path.extname(base);
    return path.join(cacheDir, `${path.basename(base, ext)}-${digest}${ext}`);
}

function isRetryableStatus(status: number): boolean {
    return status === 408 || status === 429 || status >= 500;
}

async function fetchFont(url: string, dest: string, label: string): Promise<Buffer> {
    let response: Response | null = null;
    for (let attempt = 1; attempt <= FONT_MAX_ATTEMPTS; attempt += 1) {
        try {
            response = await fetch(url);
        } catch (error) {
            if (attempt < FONT_MAX_ATTEMPTS) {
                await delay(FONT_RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
                continue;
            }
            const reason = error instanceof Error ? error.message : String(error);
            throw new Error(
                `[og-image] Font download failed (${label}): ${reason}. Source=${url}; ${OVERRIDE_HINT}. `,
                { cause: error },
            );
        }
        if (response.ok) break;
        if (!isRetryableStatus(response.status) || attempt === FONT_MAX_ATTEMPTS) {
            throw new Error(
                `[og-image] Font download failed (${label}): HTTP ${response.status}. Source=${url}; ${OVERRIDE_HINT}. `,
            );
        }
        await delay(FONT_RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
    }
    if (!response?.ok) {
        throw new Error(
            `[og-image] Font download failed (${label}): HTTP ${response?.status ?? "unknown"}. Source=${url}; ${OVERRIDE_HINT}. `,
        );
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length === 0) {
        throw new Error(
            `[og-image] Font download failed (${label}): empty response. Source=${url}; ${OVERRIDE_HINT}. `,
        );
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buffer);
    if (isRemote(url)) fs.writeFileSync(`${dest}.source`, url, "utf8");
    return buffer;
}

function delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadFont(source: string, label: string, cacheDir: string): Promise<Buffer> {
    if (!isRemote(source)) {
        const local = path.resolve(source);
        if (!fs.existsSync(local)) {
            throw new Error(
                `[og-image] Font file not found (${label}): ${local}; ${OVERRIDE_HINT}. `,
            );
        }
        return fs.readFileSync(local);
    }
    const dest = cacheTarget(cacheDir, source);
    if (fs.existsSync(dest)) {
        try {
            return fs.readFileSync(dest);
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            throw new Error(`[og-image] Font cache unreadable (${label}): ${dest} — ${reason}. `);
        }
    }
    return fetchFont(source, dest, label);
}

/* ───────────────────────── Entry Points ───────────────────────── */

function assertOptions(options: OgImageOptions): void {
    const missing: string[] = [];
    if (!Array.isArray(options?.posts)) missing.push("posts[]");
    if (!options?.site?.title) missing.push("site.title");
    if (!options?.site?.url) missing.push("site.url");
    if (!options?.theme?.background) missing.push("theme.background");
    if (!options?.theme?.foreground) missing.push("theme.foreground");
    if (!options?.theme?.accent) missing.push("theme.accent");
    if (missing.length) {
        throw new Error(
            `[og-image] createOgImageRoute missing required option:${missing.join(", ")}. `,
        );
    }
}

/** Extract slug from `context.params.og` (the rest parameter of `/og/[...og].png`). */
function readSlug(
    params: Record<string, string | string[] | undefined> | undefined,
): string | null {
    const raw = params?.og;
    if (typeof raw === "string" && raw.length > 0) return raw;
    if (Array.isArray(raw) && raw.length > 0) return raw.join("/");
    return null;
}

/**
 * Create a `APIRoute` of `/og/[...og].png`.
 *
 * The site side still needs to export `getStaticPaths()` (enums for static build belong to theme-side knowledge),
 * and pass the slug into `props`/`params` — aligned with `options.posts[].slug`.
 */
export function createOgImageRoute(options: OgImageOptions): APIRoute {
    assertOptions(options);

    const posts = new Map<string, OgImagePost>();
    for (const post of options.posts) posts.set(post.slug, post);

    const fonts = options.fonts ?? DEFAULT_FONT_URLS;
    const cacheDir = options.fontCacheDir ?? DEFAULT_FONT_CACHE;
    const theme = options.theme;
    const layout = options.poster ? POSTER_LAYOUT : OG_LAYOUT;
    const background =
        theme.gradient ??
        `linear-gradient(135deg, ${theme.background} 0%, ${theme.background} 40%, ${theme.background} 100%)`;
    const muted = theme.muted ?? DEFAULT_MUTED;
    const subtle = theme.subtle ?? DEFAULT_SUBTLE;
    const divider = theme.divider ?? DEFAULT_DIVIDER;
    const siteUrl = options.site.url.replace("https://", "");

    // A factory downloads fonts only once; concurrent requests share the same Promise (failures are also shared and thrown directly).
    // Load sequentially to avoid hammering the default CDN with concurrent multi-megabyte requests.
    let fontPromise: Promise<{ regular: Buffer; bold: Buffer }> | null = null;
    const loadFonts = () => {
        fontPromise ??= (async () => {
            const regular = await loadFont(fonts.regular, "regular", cacheDir);
            const bold = await loadFont(fonts.bold, "bold", cacheDir);
            return { regular, bold };
        })();
        return fontPromise;
    };

    return async ({ params }) => {
        const slug = readSlug(params);
        const post = slug ? posts.get(slug) : undefined;
        if (!post) {
            return new Response(`og-image: unknown post slug "${slug ?? ""}"`, {
                status: 404,
                headers: { "Content-Type": "text/plain; charset=utf-8" },
            });
        }

        const { regular, bold } = await loadFonts();

        const title = post.title || "Article";
        const description = post.description || options.site.description || "";

        // CJK characters are approx. 2x Latin width: in a 1200px container, OG's 80px font size fits approx. 12-14 CJK characters,
        // while the poster's 92px font size fits approx. 10. Truncation budget follows the layout (see OG_LAYOUT / POSTER_LAYOUT),
        // ensuring budgets accommodate the "worst case" to prevent text from hitting the footer or overflowing the canvas.
        const isCJK = /[\u4e00-\u9fff\u3400-\u4dbf]/.test(title);
        const maxLen = isCJK ? layout.titleMaxCjk : layout.titleMaxLatin;
        const displayTitle = title.length > maxLen ? title.slice(0, maxLen) + "…" : title;
        const displayDesc =
            description.length > layout.descMaxChars
                ? description.slice(0, layout.descMaxChars) + "…"
                : description;

        // Date in the poster's top meta info row (YYYY-MM-DD, no locale guessing; invalid dates are left empty).
        const metaDate =
            post.pubDate instanceof Date && !Number.isNaN(post.pubDate.getTime())
                ? post.pubDate.toISOString().slice(0, 10)
                : "";

        const tagsSpec = layout.tags;
        const chips =
            tagsSpec && Array.isArray(post.tags) && post.tags.length > 0 ? post.tags : null;

        const descNode = {
            type: "div",
            props: {
                children: displayDesc,
                style: {
                    fontSize: `${layout.descSize}px`,
                    fontWeight: 400,
                    color: muted,
                    marginTop: `${layout.descMarginTop}px`,
                    lineHeight: `${layout.descLineHeight}`,
                },
            },
        };

        const svg = await satori(
            {
                type: "div",
                props: {
                    style: {
                        width: "100%",
                        height: "100%",
                        display: "flex",
                        flexDirection: "column",
                        // satori 0.27+ changed the default box model from border-box to CSS default content-box:
                        // Without explicit declaration, a 1200×630 canvas is expanded by padding(88/72/56)+borderLeft(6) to
                        // 1382×758, pushing the footer row and bottom-right decorative dot off-canvas. Explicit border-box in 0.26
                        // is a no-op (output is byte-for-byte identical to pre-upgrade, see docs/_reviews/M4-9/report.md).
                        boxSizing: "border-box",
                        padding: `${layout.paddingTop}px ${layout.paddingX}px ${layout.paddingBottom}px`,
                        backgroundImage: background,
                        borderLeftWidth: "6px",
                        borderLeftStyle: "solid",
                        borderLeftColor: theme.accent,
                        position: "relative",
                    },
                    children: [
                        // Poster exclusive: top "site identity / date" meta info row. OG branch (meta=null) does not render.
                        ...(layout.meta
                            ? [
                                  {
                                      type: "div",
                                      props: {
                                          style: {
                                              display: "flex",
                                              flexDirection: "row",
                                              justifyContent: "space-between",
                                              alignItems: "center",
                                              marginBottom: `${layout.meta.marginBottom}px`,
                                          },
                                          children: [
                                              {
                                                  type: "div",
                                                  props: {
                                                      children: options.site.title,
                                                      style: {
                                                          fontSize: `${layout.meta.size}px`,
                                                          fontWeight: 700,
                                                          color: theme.accent,
                                                          letterSpacing: layout.meta.letterSpacing,
                                                      },
                                                  },
                                              },
                                              {
                                                  type: "div",
                                                  props: {
                                                      children: metaDate,
                                                      style: {
                                                          fontSize: `${layout.meta.size}px`,
                                                          fontWeight: 400,
                                                          color: subtle,
                                                          letterSpacing: layout.meta.letterSpacing,
                                                      },
                                                  },
                                              },
                                          ],
                                      },
                                  },
                              ]
                            : []),
                        {
                            type: "div",
                            props: {
                                style: {
                                    position: "absolute",
                                    top: `${layout.decorCircle.top}px`,
                                    right: `${layout.decorCircle.right}px`,
                                    width: `${layout.decorCircle.size}px`,
                                    height: `${layout.decorCircle.size}px`,
                                    borderRadius: "50%",
                                    backgroundColor: withAlpha(theme.accent, 0.07),
                                },
                            },
                        },
                        {
                            type: "div",
                            props: {
                                style: {
                                    position: "absolute",
                                    bottom: `${layout.decorDot.bottom}px`,
                                    right: `${layout.decorDot.right}px`,
                                    width: `${layout.decorDot.size}px`,
                                    height: `${layout.decorDot.size}px`,
                                    borderRadius: "50%",
                                    backgroundColor: withAlpha(theme.accent, 0.6),
                                },
                            },
                        },
                        {
                            type: "div",
                            props: {
                                children: displayTitle,
                                style: {
                                    fontSize: `${layout.titleSize}px`,
                                    fontWeight: 700,
                                    color: theme.foreground,
                                    letterSpacing: "-0.3px",
                                    lineHeight: `${layout.titleLineHeight}`,
                                },
                            },
                        },
                        {
                            type: "div",
                            props: {
                                style: {
                                    width: `${layout.dividerWidth}px`,
                                    height: `${layout.dividerHeight}px`,
                                    backgroundColor: theme.accent,
                                    marginTop: `${layout.dividerMarginTop}px`,
                                    borderRadius: "2px",
                                },
                            },
                        },
                        // Posters place the summary in a color block (if descBox exists and summary has content); OG branch and empty summaries
                        // use plain text nodes, consistent with pre-extraction (empty summaries still occupy marginTop to maintain pixel baseline).
                        ...(layout.descBox && displayDesc.length > 0
                            ? [
                                  {
                                      type: "div",
                                      props: {
                                          style: {
                                              display: "flex",
                                              ...(layout.descBox.grow
                                                  ? {
                                                        flexGrow: 1,
                                                        alignItems: "center",
                                                        ...(layout.descBox.maxHeight
                                                            ? {
                                                                  maxHeight: `${layout.descBox.maxHeight}px`,
                                                              }
                                                            : {}),
                                                    }
                                                  : {}),
                                              backgroundColor: withAlpha(
                                                  theme.accent,
                                                  layout.descBox.alpha,
                                              ),
                                              borderRadius: `${layout.descBox.radius}px`,
                                              padding: layout.descBox.padding,
                                              marginTop: `${layout.descBox.marginTop}px`,
                                          },
                                          children: [descNode],
                                      },
                                  },
                              ]
                            : [descNode]),
                        // OG branch: flexible gap between summary and footer (consistent with pre-extraction);
                        // The poster branch pulls the tags line under the same gap, forming a "content block + bottom track".
                        // Do not insert elastic placeholders when tags are present; otherwise, descBox's flexGrow only gets
                        // half the remaining height, leaving a meaningless large gap between the summary and tags.
                        { type: "div", props: { style: { flexGrow: tagsSpec ? 0 : 1 } } },
                        // Poster-specific: tags capsule row (not rendered when tags=null in OG branch or article has no tags).
                        ...(tagsSpec && chips
                            ? [
                                  {
                                      type: "div",
                                      props: {
                                          style: {
                                              display: "flex",
                                              flexDirection: "row",
                                              flexWrap: "wrap",
                                              gap: `${tagsSpec.gap}px`,
                                              marginTop: `${tagsSpec.marginTop}px`,
                                          },
                                          children: chips.map((tag) => ({
                                              type: "div",
                                              props: {
                                                  children: `#${tag}`,
                                                  style: {
                                                      fontSize: `${tagsSpec.size}px`,
                                                      fontWeight: 400,
                                                      color: theme.foreground,
                                                      padding: tagsSpec.padding,
                                                      borderRadius: "999px",
                                                      backgroundColor: withAlpha(
                                                          theme.accent,
                                                          tagsSpec.alpha,
                                                      ),
                                                  },
                                              },
                                          })),
                                      },
                                  },
                              ]
                            : []),
                        {
                            type: "div",
                            props: {
                                style: {
                                    borderTopWidth: "1px",
                                    borderTopStyle: "solid",
                                    borderTopColor: divider,
                                    paddingTop: `${layout.footerPaddingTop}px`,
                                    display: "flex",
                                    flexDirection: "row",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                },
                                children: [
                                    {
                                        type: "div",
                                        props: {
                                            children: siteUrl,
                                            style: {
                                                fontSize: `${layout.footerSize}px`,
                                                fontWeight: 400,
                                                color: subtle,
                                                letterSpacing: "0.2px",
                                            },
                                        },
                                    },
                                    {
                                        type: "div",
                                        props: {
                                            children: options.site.title,
                                            style: {
                                                fontSize: `${layout.footerSize}px`,
                                                fontWeight: 400,
                                                color: subtle,
                                            },
                                        },
                                    },
                                ],
                            },
                        },
                    ],
                },
            },
            {
                width: layout.width,
                height: layout.height,
                fonts: [
                    { name: FONT_FAMILY, data: regular, weight: 400 },
                    { name: FONT_FAMILY, data: bold, weight: 700 },
                ],
            },
        );

        const pngBuffer = await sharp(Buffer.from(svg)).png().toBuffer();

        return new Response(new Uint8Array(pngBuffer), {
            headers: {
                "Content-Type": "image/png",
                "Cache-Control": "public, max-age=31536000, immutable",
            },
        });
    };
}
