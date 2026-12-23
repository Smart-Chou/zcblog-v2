/**
 * Link redirect integration — handle external links in HTML at build time, adding a redirect page and external-link icons.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fg from "fast-glob";
import { minify } from "html-minifier-terser";
import { JSDOM } from "jsdom";
import type { AstroIntegration } from "astro";
import { config, site } from "../config/index.ts";
import {
    REDIRECT_PAGE,
    toUrlSafeBase64,
    isExternalUrl,
    appendExternalLinkIcon,
} from "../utils/redirect-utils.ts";

const hasClassInTree = (element: Element, classList: string[]): boolean => {
    let current: Element | null = element;
    while (current) {
        if (classList.some((c) => current!.classList.contains(c))) return true;
        current = current.parentElement;
    }
    return false;
};

const redirectIntegration = (): AstroIntegration => ({
    name: "redirectAttributeByLink",
    hooks: {
        "astro:build:done": async ({ dir, logger }) => {
            if (!config.redirect) return;

            const destDir = fileURLToPath(dir);
            const outDirPath = path.relative(process.cwd(), destDir);
            const files = await fg(`${outDirPath}/**/*.html`);

            const { redirectIncludeClass: includeClass, redirectExcludeClass: excludeClass } =
                config;
            const siteHost = new URL(site.url).host;

            const total = files.length;
            let skipped = 0;

            await Promise.all(
                files.map(async (file) => {
                    try {
                        let html = await fs.readFile(file, "utf-8");

                        // Fast pre-check: skip JSDOM if no matching links present
                        const hasCandidateLink = includeClass.some((cls) => html.includes(cls));
                        if (!hasCandidateLink) {
                            skipped++;
                            return;
                        }

                        const dom = new JSDOM(html);
                        const document = dom.window.document;

                        const links = Array.from(document.getElementsByTagName("a")) as Element[];
                        let modified = false;
                        for (const link of links) {
                            if (hasClassInTree(link, excludeClass)) continue;
                            if (!hasClassInTree(link, includeClass)) continue;
                            // Image links (fancybox lightbox / image links): no external-link redirects, no icons.
                            // Keep href pointing to the original image so the lightbox does not receive a /redirect/ page.
                            if (link.querySelector("img")) continue;

                            const href = link.getAttribute("href");
                            if (!href || href.includes(REDIRECT_PAGE)) continue;
                            if (!isExternalUrl(href, siteHost)) continue;

                            link.setAttribute("original-href", href);
                            link.setAttribute("href", `${REDIRECT_PAGE}${toUrlSafeBase64(href)}`);
                            link.setAttribute("target", "_blank");
                            link.setAttribute("rel", "noopener noreferrer");

                            appendExternalLinkIcon(link as unknown as Element);
                            modified = true;
                        }

                        if (!modified) {
                            skipped++;
                            return;
                        }

                        html = dom.serialize();
                        html = await minify(html, {
                            removeComments: true,
                            preserveLineBreaks: true,
                            collapseWhitespace: true,
                        });
                        await fs.writeFile(file, html);
                    } catch (err: any) {
                        if (err.code === "ENOENT") {
                            logger.warn(`Skipping missing file: ${file}`);
                        } else {
                            throw err;
                        }
                    }
                }),
            );

            logger.info(
                `Processed ${total} files (${skipped} skipped) for external link redirects`,
            );
        },
    },
});

export default redirectIntegration;
