import { defineConfig } from "astro/config";
import os from "node:os";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unified } from "@astrojs/markdown-remark";
import sitemap from "@astrojs/sitemap";
import icon from "astro-icon";
import mdx from "@astrojs/mdx";
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm"; // GitHub Flavored Markdown
import remarkCjkFriendly from "remark-cjk-friendly/parseOnly";
import remarkCjkFriendlyGfmStrikethrough from "remark-cjk-friendly-gfm-strikethrough/parseOnly";
import rehypeSlug from "rehype-slug"; // Add ID to heading
import rehypeAutolinkHeadings from "rehype-autolink-headings"; // Add anchor to heading
import rehypeComponents from "rehype-components"; /* Render the custom directive content */
import { remarkCodeBlocks } from "./src/remark-plugin/remark-code-blocks.ts";
import { remarkInlineSyntax } from "./src/remark-plugin/remark-inline-syntax.ts";
import { remarkAsides } from "./src/remark-plugin/remark-asides.ts";
import { remarkImageGrid } from "./src/remark-plugin/remark-image-grid.ts";
import { remarkGithubCard } from "./src/remark-plugin/remark-github-card.ts";
import { GithubCardComponent } from "./src/rehype-plugin/rehype-github-card.ts";
import { rehypeTaskListA11y } from "./src/rehype-plugin/rehype-task-list-a11y.ts";
import { remarkTabs } from "./src/remark-plugin/remark-tabs.ts";
import { remarkAlign } from "./src/remark-plugin/remark-align.ts";
import { remarkInclude } from "./src/remark-plugin/remark-include.ts";
import { site as siteCfg } from "./src/config/site.ts";
import { loadEnvFile } from "./scripts/lib/env.mjs";

// Load .env into process.env (for local development/builds for remark-encrypted etc. to read; silently skip if CI has no .env)
loadEnvFile();
import { remarkEncrypted } from "./src/remark-plugin/remark-encrypted.ts";
import { rehypeEncrypted } from "./src/remark-plugin/rehype-encrypted.ts";
import expressiveCode, { ensureColorContrastOnBackground } from "astro-expressive-code";
let ansiBackground = "";
import { pluginLineNumbers } from "@expressive-code/plugin-line-numbers";
import { pluginCollapsibleSections } from "@expressive-code/plugin-collapsible-sections";
import redirectAttributeByLink from "./src/integrations/redirect.ts";
import { searchPagefind } from "./src/integrations/pagefind.ts";
import ogImage from "./src/integrations/og-image.ts";
import { pagefindConfig } from "./src/schemas/pagefind";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import rehypeCallouts from "rehype-callouts";
import astroVtBot from "astro-vtbot";
import { VitePWA } from "vite-plugin-pwa";
import swup from "@swup/astro";
import { collapseDist } from "./scripts/postbuild/collapse-html-whitespace.mjs";

// ── Deployment Target Injection (M3-7) ───────────────────────────────────────────────────────
// The same source code needs to be built on GH Pages / Cloudflare Pages / Vercel, differences during build
// Canonical domain only: canonical / og:url / sitemap / RSS all derived from `site`.
// Therefore, `SITE_URL` is allowed to override `src/config/site.ts`'s url here—scripts/deploy-matrix.sh
// Injected once for each of the three targets, making the artifacts distinguishable and testable. Not setting it maintains previous behavior, production builds are unaffected.
const SITE_URL = process.env.SITE_URL || siteCfg.url;

// ── PWA ──────────────────────────────────────────────────────────────────────
// In Astro 7 (Vite 7 environment model), vite-plugin-pwa's own closeBundle does not execute in the client
// during build, causing sw.js to never be generated (while registerSW.js is still injected and registered → 404 online).
// Explicitly call plugin's api.generateSW() in astro:build:done phase to add the generation step;
// This integration is placed at the end of integrations to ensure precache manifest includes pagefind/og etc.
// Build finalization artifact. Fixed 2026-10-03.
// Preview builds (PREVIEW_BUILD=1) do not assemble Service Worker:
// SW pre-caches all HTML (400+ pages). Once a redeploy changes resource hashes,
// old HTML referencing CSS is no longer in the new deploy → blank page with no styles (tested and hit).
const isPreviewBuild = process.env.PREVIEW_BUILD === "1";

const pwaPlugins = isPreviewBuild
    ? []
    : VitePWA({
          registerType: "autoUpdate",
          workbox: {
              // ⚠️ HTML not in pre-cache (R-26 / D-0062):
              // Each deploy changes hashed resources entirely. Old HTML in pre-cache will reference deleted CSS,
              // visitors with SW installed see "page has no styles".
              // Now HTML always goes through the network (see navigate rule NetworkFirst below).
              // Pre-cache only keeps static assets in the build artifact whose hashes are stable.
              globPatterns: ["**/*.{js,css,woff2,woff,svg,ico}"],
              // Must be explicitly disabled: the plugin registers by default
              // NavigationRoute(createHandlerBoundToURL("index.html")),
              // and index.html is no longer in the pre-cache manifest → Workbox throws on SW startup
              // non-precached-url, the entire SW fails to install (harder to debug than missing styles).
              navigateFallback: null,
              cleanupOutdatedCaches: true,
              runtimeCaching: [
                  {
                      // Page navigation: network first, fallback to cache after 4s timeout (offline readable last visited page).
                      // Original rule was StaleWhileRevalidate and matched same-origin requests for the entire site,
                      // effectively returning cache first for all HTML — exposed once a deploy changes hashes.
                      urlPattern: ({ request }) => request.mode === "navigate",
                      handler: "NetworkFirst",
                      options: {
                          cacheName: "pages-cache",
                          networkTimeoutSeconds: 4,
                          expiration: { maxEntries: 50, maxAgeSeconds: 86400 },
                      },
                  },
                  {
                      urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp|ico)$/,
                      handler: "CacheFirst",
                      options: {
                          cacheName: "images-cache",
                          expiration: { maxEntries: 200, maxAgeSeconds: 2592000 },
                      },
                  },
                  {
                      urlPattern: /\.(?:woff2?|ttf|otf|eot)$/,
                      handler: "CacheFirst",
                      options: {
                          cacheName: "fonts-cache",
                          expiration: { maxEntries: 50, maxAgeSeconds: 2592000 },
                      },
                  },
              ],
          },
          manifest: {
              name: siteCfg.title,
              short_name: siteCfg.shortName ?? siteCfg.title,
              description: siteCfg.pwaDescription ?? siteCfg.description,
              theme_color: "#c2413b",
              background_color: "#ffffff",
              display: "standalone",
              icons: [
                  {
                      src: "/favicon.svg",
                      sizes: "any",
                      type: "image/svg+xml",
                  },
              ],
          },
      });

const pwaServiceWorker = {
    name: "pwa-service-worker",
    hooks: {
        "astro:build:done": async ({ dir, logger }) => {
            if (isPreviewBuild) {
                // Preview build writes a "self-destructing SW": browser fetches sw.js on every navigation,
                // gets new script → installs → activates → clears all cache → self-unregisters → reloads window.
                // Without this file, browsers with old SW installed will always fetch old HTML from cache
                // (old CSS hashes are already gone with the new deploy = page has no styles), and will never wait for an update.
                await writeFile(
                    new URL("sw.js", dir),
                    `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
    event.waitUntil(
        (async () => {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
            await self.registration.unregister();
            const clients = await self.clients.matchAll({ type: "window" });
            clients.forEach((c) => c.navigate(c.url));
        })(),
    );
});
`,
                );
                logger.info("PWA: preview build, already written to self-destroy sw.js");
                return;
            }
            const main = pwaPlugins.find((p) => p && p.name === "vite-plugin-pwa");
            const api = main?.api;
            if (!api) {
                logger.warn("PWA: vite-plugin-pwa API not found, sw.js not generated");
                return;
            }
            await api.generateSW();
            logger.info("PWA: service worker (sw.js) generated");
        },
    },
};

// ── Sitemap Preview Styles ──────────────────────────────────────────────────────────
// @astrojs/sitemap's xslURL only emits text/xsl (XSLT is deprecated in browsers),
// Here, at the end of the build, explicit preview style directives of type "text/css" are injected (same solution as feed preview).
// Must be placed after sitemap() in integrations: it writes to disk during astro:build:done.
const sitemapPreviewStylesheet = {
    name: "sitemap-preview-stylesheet",
    hooks: {
        "astro:build:done": async ({ dir, logger }) => {
            const distDir = fileURLToPath(dir);
            const pi = '<?xml-stylesheet href="/assets/rss/styles.css" type="text/css"?>';
            let patched = 0;
            for (const name of await readdir(distDir)) {
                if (!/^sitemap(-\d+)?\.xml$/.test(name) && name !== "sitemap-index.xml") continue;
                const file = join(distDir, name);
                const xml = await readFile(file, "utf8");
                if (xml.includes("xml-stylesheet")) continue;
                await writeFile(file, xml.replace(/(<\?xml[^>]*\?>)/, `$1${pi}`));
                patched += 1;
            }
            if (patched > 0)
                logger.info(`Sitemap preview style: injected ${patched} A single file.`);
        },
    },
};

// ── Static Stubs for /tag/:tag → /tags/:tag/ (M3-7) ──────────────────────────────────
// Three targets have different capabilities for 301s: Cloudflare Pages uses public/_redirects,
// Vercel uses vercel.json redirects, GitHub Pages has **no server-side redirects** (only meta-refresh).
// Tags are dynamically generated content collections, `astro.config.redirects` cannot be statically generated. So after build:done,
// based on generated dist/tags/<tag>/, stub pages are added for each tag.
// Semantic difference (stub SEO weight is weaker than 301) see docs/deploy-matrix.md; all three targets produce stubs,
// as they are source-level adaptation layers, not platform configurations.
// Placed before htmlCollapse: stubs go through the same folding as other HTML, producing smaller artifacts with no extra branching.
const tagRedirectStubs = {
    name: "tag-redirect-stubs",
    hooks: {
        "astro:build:done": async ({ dir, logger }) => {
            const root = fileURLToPath(dir);
            const tagsDir = join(root, "tags");
            if (!existsSync(tagsDir)) {
                logger.warn("tag-redirect-stubs: dist/tags does not exist, skipping");
                return;
            }
            const tags = readdirSync(tagsDir, { withFileTypes: true })
                .filter((e) => e.isDirectory() && existsSync(join(tagsDir, e.name, "index.html")))
                .map((e) => e.name);
            for (const tag of tags) {
                const target = `/tags/${tag}/`;
                const file = join(root, "tag", tag, "index.html");
                await mkdir(dirname(file), { recursive: true });
                await writeFile(
                    file,
                    `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">` +
                        `<title>Redirecting to: ${target}</title>` +
                        `<meta http-equiv="refresh" content="0;url=${target}">` +
                        `<meta name="robots" content="noindex">` +
                        `<link rel="canonical" href="${SITE_URL}${target}">` +
                        `</head><body><a href="${target}">Redirecting to <code>${target}</code></a>` +
                        `</body></html>\n`,
                    "utf-8",
                );
            }
            logger.info(`tag-redirect-stubs: ${tags.length} A /tag/*/ stub`);
        },
    },
};

// ── HTML Redundancy Folding (M2-11a) ────────────────────────────────────────────────────
// perf-budget's list bucket is 105KB by **original bytes**. The archives page is already close to the limit, growing linearly with article count.
// Tested Astro's default compressHTML has removed all "indentation between tags" (0 in artifact).
// What can truly be saved are HTML comments, redundant quotes around attribute values, and `data-astro-cid-*="true"` redundant values (approx. -3%).
// Protected script/style/pre/textarea/code are byte-compared before and after folding; modification fails the build.
// Placed at the end of integrations: operates on HTML after all artifacts, including pagefind/og/sitemap, are written.
const htmlCollapse = {
    name: "html-collapse",
    hooks: {
        "astro:build:done": async ({ dir, logger }) => {
            const res = await collapseDist(fileURLToPath(dir), {
                logger: { log: (m) => logger.info(m), error: (m) => logger.error(m) },
            });
            if (res.saved > 0) logger.info(`HTML folding: -${res.saved} B (-${res.pct}%)`);
        },
    },
};

// https://astro.build/config
export default defineConfig({
    site: SITE_URL,
    // /blog itself has no page (canonical entry is /blog/1/): the redirect keeps historical external links from 404ing (audited 2026-10).
    redirects: {
        "/blog": "/blog/1/",
        "/design/components/ui-pagination": "/design/atoms/pagination/",
    },
    prefetch: {
        defaultStrategy: "hover",
    },
    // i18n Configuration (M2-11a)
    // ⚠️ This locale list must match the `locales` registry in src/utils/i18n.ts verbatim —
    // Route prefixes, Astro.currentLocale, hreflang all depend on it; inconsistency causes
    // I2 in `node scripts/gates/verify-i18n.mjs` to fail immediately.
    //
    // ⚠️ **No `fallback: {...}` is intentionally written here**: Astro's fallback generates a copy for each missing page
    // with "default language content + target language URL". Tested, this duplicated the entire Chinese site 4 times
    // (474 pages → 2470 HTMLs). Fallbacks in this card occur in two places and both require explicit control:
    //   ① Dictionary fallback (src/utils/i18n.ts's fallbackChain: missing word → zh);
    //   ② Content fallback (contentLocaleOf: new language temporarily has no content → zh article, canonical points back to Chinese page).
    // Route sets are solely determined by `src/pages/[locale]/**`'s getStaticPaths (5 template routes).
    i18n: {
        defaultLocale: "en",
        locales: ["zh", "en", "zh-TW", "ja", "ko", "fr", "de", "es", "pt-BR", "ru"],
        routing: {
            prefixDefaultLocale: false, // Default language (Chinese) has no prefix.
        },
    },
    markdown: {
        processor: unified({
            remarkPlugins: [
                [remarkMath, { singleDollarTextMath: false }],
                remarkInlineSyntax,
                remarkCodeBlocks,
                remarkDirective,
                remarkInclude,
                remarkAlign,
                remarkAsides({}),
                remarkGfm,
                remarkCjkFriendly,
                remarkCjkFriendlyGfmStrikethrough,
                remarkImageGrid,
                remarkGithubCard,
                remarkTabs,
                remarkEncrypted,
            ],
            rehypePlugins: [
                rehypeKatex,
                rehypeCallouts,
                rehypeSlug, // Add ID to heading
                [rehypeAutolinkHeadings, { behavior: "append" }], // Add anchor to heading
                [rehypeComponents, { components: { github: GithubCardComponent } }],
                rehypeTaskListA11y, // Task list checkbox aria-label added (M2-13b)
                rehypeEncrypted,
            ],
        }),
    },
    integrations: [
        redirectAttributeByLink(),
        // In-site navigation transition (D-0049): swup core 9.0KB gz + scroll-plugin 3.8KB gz,
        // replaces the removed ClientRouter (98.5KB gz). Container uses <main>, navigation/footer remain static.
        swup({
            // Do not use fade theme (D-0084): @swup/astro's default is "fade", must be explicitly false to disable. It chains "fade out → replace content → fade in",
            // swup must wait for fade out to complete before replacing content. Locally tested content:replace falls between
            // 0s→46ms, 0.2s→831ms, 0.4s→673ms, 1s→2403ms — the main cause of slow page transitions here,
            // not network. @swup/astro's theme default is "fade", so it must be explicitly passed false to truly disable it;
            // switched to "replace first, then use CSS for 0.18s fade-in" approach (page-lifecycle.ts + base.css).
            theme: false,
            containers: ["main"],
            cache: true,
            // Prefetch: links on hover + entering viewport (default is hover only, visible must be explicitly enabled)
            // visible will fetch HTML into swup cache 500ms after the link enters the viewport. Clicking navigation will then hit the cache, no longer waiting for the network.
            preload: { hover: true, visible: true },
            accessibility: true,
            smoothScrolling: true,
            // awaitAssets:true - Wait for the new page's stylesheets to load before replacing content: better to wait tens of milliseconds longer than to have a "flash of unstyled content";
            // persistAssets:false - **Must** remove the old page's stylesheets when changing pages. Previously, it was set to true to "avoid flashing unstyled pages",
            //   resulting in the homepage's HomeContent.css always remaining in the head, its
            //   `.post-card-title{font-size:var(--text-lg);font-weight:400}` matching the same-named element on the documentation page,
            //   compressing the list page title from 30px/600 to 18px/400 - meaning "article card styles are incorrect and only become normal after refreshing".
            updateHead: { awaitAssets: true, persistAssets: false },
            // Top progress bar: provides feedback on slow links, preventing the "clicked but no response" feeling
            progress: true,
            reloadScripts: true,
            loadOnIdle: false,
            globalInstance: true,
        }),
        ogImage(),
        sitemap({
            // Multilingual sitemap configuration
            i18n: {
                defaultLocale: "en",
                locales: {
                    zh: "zh-CN",
                    en: "en-US",
                },
            },
            // Filter out pages that should not be included
            filter: (page) => {
                // 5 template routes for new languages (M2-11a create 4 gates · M2-11b complete 10 gates) currently
                // only have fallback to the main content: canonical points to the Chinese page, and it's not included in the sitemap - otherwise the same batch of
                // articles will appear with 9 URLs. Release after the main content translation is implemented.
                let pathname = page;
                try {
                    pathname = new URL(page).pathname;
                } catch {
                    /* page is already the path */
                }
                if (/^\/(?:zh-TW|ja|ko|fr|de|es|pt-BR|ru)(?:\/|$)/.test(pathname)) {
                    return false;
                }
                // Design experiment pages not included in sitemap (16-m1-brief §3.4: not in main navigation; not participating in sitemap)
                if (page.includes("/design/")) {
                    return false;
                }
                // Exclude redirect intermediate pages
                if (page === `${SITE_URL}/redirect/`) {
                    return false;
                }
                // English article pages (/en/article/): This route is only generated if the article's lang is actually 'en',
                // therefore no longer excluded; hreflang pairing is explicitly calculated by SeoLinks within the page (2026-10 Bilingual completion)
                // Exclude tag pages (already set to noindex)
                if (page.includes("/tags/")) {
                    return false;
                }
                // Exclude blog pagination
                if (/\/blog\/\d+\/$/.test(page)) {
                    return false;
                }
                // Exclude thin content pages
                const thinPages = [
                    "/albums/",
                    "/en/albums/",
                    "/bangumi/",
                    "/en/bangumi/",
                    "/talks/",
                    "/en/talks/",
                    "/donate/",
                    "/en/donate/",
                    "/cookies/",
                    "/en/cookies/",
                    "/copyright/",
                    "/en/copyright/",
                    "/friends/",
                    "/en/friends/",
                ];
                if (thinPages.some((p) => page.includes(p))) {
                    return false;
                }
                return true;
            },
        }),
        icon(),
        expressiveCode({
            plugins: [pluginLineNumbers(), pluginCollapsibleSections()],
            themes: ["github-dark"],
            customizeTheme: (theme) => {
                // EC uses frames.terminalBackground (= theme.colors["terminal.background"]) as the ANSI block background;
                // ANSI span colors come from Shiki's ANSI path (bypassing minSyntaxHighlightingColorContrast),
                // so each token must be lifted against this background to >= 4.6:1 or dark axe reports color-contrast.
                ansiBackground = theme.colors["terminal.background"] ?? theme.bg;
            },
            shiki: {
                transformers: [
                    {
                        name: "ansi-contrast",
                        tokens(lines) {
                            if (this.options.lang !== "ansi" || !ansiBackground) return lines;
                            return lines.map((line) =>
                                line.map((token) =>
                                    token.color
                                        ? {
                                              ...token,
                                              color: ensureColorContrastOnBackground(
                                                  token.color,
                                                  ansiBackground,
                                                  4.6,
                                              ),
                                          }
                                        : token,
                                ),
                            );
                        },
                    },
                ],
            },
            useDarkModeMediaQuery: false,
            // Enable copy button
            enableCopyButton: true,
            // Display language identifier
            showLanguage: true,
            // Optimize rendering performance
            renderInPlace: true,
        }),
        mdx(),
        {
            name: "pagefind-integration",
            hooks: {
                "astro:build:done": async ({ dir, logger }) => {
                    await searchPagefind({ dir, logger, pagefindConfig });
                },
            },
        },
        astroVtBot({
            viewTransitionsFallback: "animate",
        }),
        pwaServiceWorker,
        sitemapPreviewStylesheet,
        tagRedirectStubs,
        htmlCollapse,
    ],
    image: {
        layout: "constrained",
        responsiveStyles: true,
        domains: ["avatars.githubusercontent.com"],
        remotePatterns: [
            {
                protocol: "https",
                hostname: "avatars.githubusercontent.com",
            },
        ],
        service: {
            entrypoint: "astro/assets/services/sharp",
            config: {
                limitInputPixels: false,
            },
        },
    },
    trailingSlash: "always",
    output: "static",
    // Build output configuration
    build: {
        concurrency: Number(process.env.BUILD_CONCURRENCY) || os.cpus().length,
        // M5-10 (N-3): Component styles are all externally linked, no longer inlined into HTML.
        //
        // Each page originally had two constant inline <style> (component scoped styles + Astro image styles),
        // totaling about 8KB of raw bytes, repeated on each of the 748 pages. The article page HTML budget (195→150KB) forces
        // us to move "repeated constants" out: external files have content hashes and use immutable caching.
        // On the second visit, it's 0 bytes, 0 round trips. Astro's default 'auto' (inline <4KB) will continue to inline,
        // so 'never' is explicitly set here.
        inlineStylesheets: "never",
    },
    vite: {
        plugins: [...pwaPlugins],
        // Disable SW registration for preview builds (preview writes a self-destructing sw.js, registration would cause infinite reloads)
        define: {
            __PWA_ENABLED__: JSON.stringify(!isPreviewBuild),
        },
        build: {
            // esbuild has lower memory usage than terser, suitable for memory-constrained CI build environments
            minify: "esbuild",
            // Static resource hashing for cache busting
            assetsDir: "assets",
            rollupOptions: {
                output: {
                    entryFileNames: "assets/[name].[hash].js",
                    chunkFileNames: "assets/[name].[hash].js",
                    assetFileNames: "assets/[name].[hash].[ext]",
                    // Code splitting: split JS by module
                    manualChunks(id) {
                        if (id.includes("node_modules")) {
                            // pageview becomes its own chunk (article/list page view counts are statically imported,
                            // avoiding the entire @waline/client main bundle from being preloaded; the main bundle is only loaded on demand
                            // when the user first expands comments) 2026-10-03
                            if (id.includes("@waline")) {
                                // ?url resource modules (waline.css?url) cannot be merged into the lazy-loaded main bundle,
                                // otherwise the on-demand imported URL string would pull the entire main bundle into synchronous dependencies
                                if (id.includes("?") || id.endsWith(".css")) return undefined;
                                if (id.includes("pageview")) return "waline-pv";
                                return "waline";
                            }
                            if (id.includes("astro-icon")) return "icons";
                            // No longer fallback to "vendor": lazy-loaded packages (fancybox / vue / marked /
                            // recaptcha) and the above-the-fold bundle are merged into the same chunk, Rollup can only make the above-the-fold
                            // load entirely, making dynamic import useless (D-0052). Let Rollup handle the splitting automatically.
                        }
                    },
                },
            },
        },
        // CSS optimization
        cssCodeSplit: true,
        cssMinify: "esbuild",
        assetsInlineLimit: 4096,
        // Build performance optimization
        cacheDir: ".vite-cache",
        optimizeDeps: {
            include: ["astro-icon", "@waline/client"],
            exclude: [],
        },
    },
});
