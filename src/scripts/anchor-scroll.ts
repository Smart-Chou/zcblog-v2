/**
 * Unified offset for anchor jumps (D-0075).
 *
 * Background: v1 used `html { scroll-padding-top: 100px }` to position titles below the navbar;
 * After switching to swup, in-site `#hash` clicks are handled by the swup scroll plugin, which scrolls
 * directly via element offsetTop and **ignores scroll-padding-top** — causing titles to be obscured
 * `top: 0`, sitting right under the 72px-high nav bar.
 *
 * Approach: take over same-page anchor clicks in the capture phase (before swup's bubble listener),
 * compute the offset yourself, scroll, and update the address bar with replaceState to keep a single history entry.
 * Offset reads `scroll-padding-top` first, keeping a single source of truth with CSS.
 */

function headerOffset(): number {
    const padding = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    if (Number.isFinite(padding) && padding > 0) return padding;

    const nav = document.querySelector<HTMLElement>(".nav-shell");
    return nav ? nav.getBoundingClientRect().height + 16 : 100;
}

function scrollToHash(hash: string, smooth = true): boolean {
    let id: string;
    try {
        id = decodeURIComponent(hash.replace(/^#/, ""));
    } catch {
        id = hash.replace(/^#/, "");
    }
    if (!id) return false;

    const target = document.getElementById(id);
    if (!target) return false;

    const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerOffset());
    window.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
    return true;
}

document.addEventListener(
    "click",
    (event) => {
        if (event.defaultPrevented) return;

        const anchor = (event.target as HTMLElement | null)?.closest?.(
            'a[href^="#"]',
        ) as HTMLAnchorElement | null;
        if (!anchor) return;

        const hash = anchor.getAttribute("href");
        if (!hash || hash === "#") return;
        if (!scrollToHash(hash)) return;

        event.preventDefault();
        event.stopPropagation();
        history.replaceState(null, "", hash);
    },
    true,
);

// When arriving from elsewhere with hash (or SPA page change but URL still has hash), align using the same offset.
document.addEventListener("astro:page-load", () => {
    if (!location.hash) return;
    requestAnimationFrame(() => scrollToHash(location.hash, false));
});
