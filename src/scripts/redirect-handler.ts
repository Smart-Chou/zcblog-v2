import { onPageReady } from "../utils/page-lifecycle";
// Only import feature-flag submodule; skip ~/config bucket file: bucket's `export const {site, author, …}` and
// `export * from "./site"` would pull site copy (title/description/keywords...) into client chunk,
// adding 3.9KB gz per list page first screen (R-44). All we actually need: redirect / two class allowlists.
import { config } from "~/config/feature";
import {
    REDIRECT_PAGE,
    toUrlSafeBase64,
    isExternalUrl,
    appendExternalLinkIcon,
} from "~/utils/redirect-utils";

function initRedirectHandler() {
    try {
        if (!config.redirect) return;

        const { redirectIncludeClass: includeClass, redirectExcludeClass: excludeClass } = config;

        const hasClassInTree = (element: HTMLElement): boolean => {
            let current: HTMLElement | null = element;
            while (current) {
                if (includeClass.some((c) => current!.classList.contains(c))) return true;
                current = current.parentElement;
            }
            return false;
        };

        const isExcluded = (element: HTMLElement): boolean => {
            let current: HTMLElement | null = element;
            while (current) {
                if (excludeClass.some((c) => current!.classList.contains(c))) return true;
                current = current.parentElement;
            }
            return false;
        };

        const currentHost = window.location.host;
        const links = [...document.getElementsByTagName("a")];
        if (links.length === 0) return;

        for (const link of links) {
            if (isExcluded(link)) continue;
            if (!hasClassInTree(link)) continue;

            // Image links (fancybox lightbox / image links): no external redirect, no icon.
            if (link.querySelector("img")) continue;

            const href = link.getAttribute("href");
            if (!href || href.includes(REDIRECT_PAGE)) continue;
            if (!isExternalUrl(href, currentHost)) continue;

            link.setAttribute("original-href", href);
            link.setAttribute("href", `${REDIRECT_PAGE}${toUrlSafeBase64(href)}`);
            link.setAttribute("target", "_blank");
            link.setAttribute("rel", "noopener noreferrer");

            appendExternalLinkIcon(link);
        }
    } catch (error) {
        console.error("Error processing link:", error);
    }
}

// Ensure View Transitions cross-page navigation registers listener only once.
let _redirectBound = false;
if (!_redirectBound) {
    _redirectBound = true;
    onPageReady(initRedirectHandler);
}
