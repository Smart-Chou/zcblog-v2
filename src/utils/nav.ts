/**
 * Build-time href, copy, and highlight logic for inline navigation (8 high-frequency entries) and full dropdown navigation (all 17 entries).
 * Keep runtime re-highlighting in Nav.astro consistent with `isNavActive`; centralization avoids duplicate logic.
 */
import { navLinks, type NavLink } from "~/config";
import { t, hasLocaleRoute, defaultLocale, type Locale } from "~/utils/i18n";

export interface ResolvedNavItem {
    href: string;
    label: string;
    active: boolean;
}

// href → i18n key mapping (href based on Chinese paths; en pages uniformly prefixed with /en)
export const navKeyMap: Record<string, string> = {
    "/": "nav.home",
    "/blog/1/": "nav.blog",
    "/talks/": "nav.talks",
    "/albums/": "nav.albums",
    "/bangumi/": "nav.bangumi",
    "/friends/": "nav.friends",
    "/archives/": "nav.archives",
    "/tags/": "nav.tags",
    "/services/": "nav.services",
    "/radio/": "nav.radio",
    "/projects/": "nav.projects",
    "/skills/": "nav.skills",
    "/devices/": "nav.devices",
    "/games/": "nav.games",
    "/timeline/": "nav.timeline",
    "/music/": "nav.music",
    "/culture/": "nav.culture",
};

/**
 * Header inline navigation 8 entries: same order as Stitch spec "Home Blog Essays Gallery Anime Douban Friends Archive"
 * This repo has no standalone Douban entry; "Tags" occupies position 6. All have zh/en dictionary keys.
 */
export const primaryNavHrefs = [
    "/",
    "/blog/1/",
    "/talks/",
    "/albums/",
    "/bangumi/",
    "/tags/",
    "/friends/",
    "/archives/",
] as const;

/**
 * Parse navigation links for the current language: keep the default locale unchanged, prefix every English route, and prefix only the five built `[locale]` routes for other locales.
 * Keep Chinese routes for unbuilt pages in other locales to avoid sending users to 404s.
 */
export function navHref(href: string, loc: Locale): string {
    if (loc === defaultLocale) return href;
    if (!hasLocaleRoute(href)) return href;
    return href === "/" ? `/${loc}/` : `/${loc}${href}`;
}

// Pagination route match: /blog/1/ → base=/blog/, matches /blog/2/, /blog/3/, etc.
export function isNavActive(href: string, pathname: string): boolean {
    // Single-segment links ("/", "/en/", "/ja/"...) must match exactly: otherwise "/ja/" would
    // /ja/blog/1/ must not count as a home highlight
    //
    // The old logic `/^\/[^/]*\/$/.test("/")` was **false** ("only 1 slash"),
    // causing "/" to fall into the prefix branch `currentPath.startsWith("/")` — every page on the site
    // Treating "Home" as current gives two full-fill `aria-current="page"` items, which screen readers announce twice.
    const isSingleSegment = href === "/" || /^\/[^/]*\/$/.test(href);
    if (isSingleSegment && !href.startsWith("/blog/")) return pathname === href;
    const base = href.replace(/\/\d+\/$/, "/");
    return pathname.startsWith(base);
}

function resolve(link: NavLink, loc: Locale, pathname: string): ResolvedNavItem {
    const href = navHref(link.href, loc);
    return {
        href,
        label: navKeyMap[link.href] ? t(loc, navKeyMap[link.href]) : link.label,
        active: isNavActive(href, pathname),
    };
}

/** All navigation items (dropdown) */
export function getNavItems(loc: Locale, pathname: string): ResolvedNavItem[] {
    return navLinks.map((link) => resolve(link, loc, pathname));
}

/** Header inline navigation items (only take `primaryNavHrefs`, fixed order) */
export function getPrimaryNavItems(loc: Locale, pathname: string): ResolvedNavItem[] {
    return primaryNavHrefs
        .map((href) => navLinks.find((link) => link.href === href))
        .filter((link): link is NavLink => Boolean(link))
        .map((link) => resolve(link, loc, pathname));
}
