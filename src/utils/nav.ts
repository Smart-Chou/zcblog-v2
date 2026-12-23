/**
 * Main navigation parsing (M6-1 / header inline navigation)
 *
 * The same `navLinks` now has two outlets:
 * - Header inline navigation (≥1280) only places 8 high-frequency entries to avoid 17 links overflowing the 1140 container;
 * - Dropdown retains all 17 entries, accessible on small screens and for low-frequency pages.
 *
 * Centralize build-time href / copy / highlight logic here; Nav.astro and Header.astro
 * no longer duplicate. Runtime re-highlight after page change remains in Nav.astro script,
 * criteria consistent with `isNavActive`.
 */
import { navLinks, type NavLink } from "~/config";
import { t, hasLocaleRoute, type Locale } from "~/utils/i18n";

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
 * Parse navigation links for current language (M2-11a).
 * - zh: as-is;
 * - en: always add `/en` prefix (manual routes exist, all site pages have English versions);
 * - Other languages: only prefix the 5 routes actually built for `[locale]` template; the rest (Gallery /
 *  Friends / Anime...) have no pages in that language — **keep Chinese routes** — prefer language inconsistency over sending users to 404.
 *
 */
export function navHref(href: string, loc: Locale): string {
    if (loc === "zh") return href;
    if (loc === "en") return href === "/" ? "/en/" : `/en${href}`;
    if (!hasLocaleRoute(href)) return href;
    return href === "/" ? `/${loc}/` : `/${loc}${href}`;
}

// Pagination route match: /blog/1/ → base=/blog/, matches /blog/2/, /blog/3/, etc.
export function isNavActive(href: string, pathname: string): boolean {
    // Single-segment links ("/", "/en/", "/ja/"...) must match exactly: otherwise "/ja/" would
    // also count /ja/blog/1/ as home highlight (M2-11a)
    //
    // M6-1 fix: old logic `/^\/[^/]*\/$/.test("/")` was **false** ("only 1 slash"),
    // causing "/" to fall into the prefix branch `currentPath.startsWith("/")` — every page on the site
    // treated "Home" as current. Previously only showed as extra color highlight; M6-1 made navigation capsules so current page is
    // full fill + aria-current="page", two "current page" items appear on same screen, screen readers announce twice.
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
