/**
 * Unified offset for anchor jumps: swup's scroll plugin uses element offsetTop and ignores `scroll-padding-top`,
 * so same-page anchor clicks are taken over in capture phase; offset reads `scroll-padding-top` first (single source of truth with CSS).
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
