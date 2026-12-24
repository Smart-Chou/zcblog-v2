/**
 * Gallery lightbox (M8-3c · third cut)
 * ------------------------------------------------------------------
 * Dependency remains only `@fancyapps/ui` 6.1.15 (card explicitly prohibits pulling a second lightbox library).
 * This card wraps gallery lightbox into "desktop large image + bottom thumbnail strip / mobile fullscreen sheet",
 * and hard-codes keyboard · focus · reduced-motion concerns in one place.
 *
 * Why gallery no longer uses `~/utils/fancybox.ts`'s `initStaticFancybox`:
 * That entry is shared by posts/notes, only exposes legacy options like transition/counter;
 * Gallery needs Thumbs (scrollable horizontal strip), dialog aria decoration, reduced-motion branch
 * all added would burden post lightbox with these behaviors. So gallery binds once itself,
 * shared module unchanged (`initAlbumFancybox` retained but no longer called by this page).
 *
 * Implementation locations for four acceptance points:
 *  1. Layout (92% viewport / thumbnail strip / mobile sheet) all in `fancybox-overrides.css`,
 *  scope `.fancybox--album`, post lightbox styles unaffected.
 *  2. Keyboard ←/→/Esc uses fancybox built-in keyboard table (explicitly hard-coded here, not eating defaults);
 *  container is `div.fancybox__container[tabindex=0]`, not native `<dialog>`; this file adds
 *  `role="dialog"` / `aria-modal` / accessible name, and moves focus into container on open so keyboard table takes effect.
 *  3. Focus returns to thumbnail on close: fancybox's `placeFocusBack` (default true) focuses back
 * The current slide's triggerEl, i.e., the clicked `<a>`; this file does not change this path.
 * 4. reduced-motion: Check once during bind to disable fade/zoom/show/hide and carousel transitions,
 * combined with CSS animation/transition:none, ensuring zero running animations inside the lightbox (same logic for M7 modal).
 *
 * The thumbnail bar's horizontal scroll uses `type:"scrollable"` + CSS to override it into a native `overflow-x:auto`
 *  to horizontal strip (default scrollable is vertical sidebar). fancybox 6.1.15 Thumbs calculates
 *  target position by `scrollLeft` on image change (only valid for vertical), horizontal strip miscalculates, so we patch once here
 * "scroll selected item to center" — we don't reimplement the thumbnail bar, only fix which cell scrolls.
 */

/** Album grid container (AlbumGrid.astro holds this id, `a[href]` enters the lightbox as a group). */
const GALLERY = "#fancybox-gallery";
const TRIGGER = `${GALLERY} a[href]`;
const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

/** fancybox only uses these members; its types are not imported (deep d.ts chains are not included in the project). */
type LightboxApi = {
    getContainer: () => HTMLElement | undefined;
    getCarousel: () =>
        | {
              getPageIndex: () => number;
              getPages: () => unknown[];
              on: (event: string, fn: () => void) => unknown;
          }
        | undefined;
    getSlide: () => { triggerEl?: HTMLElement } | undefined;
};

const prefersReducedMotion = (): boolean =>
    typeof window !== "undefined" && window.matchMedia(REDUCE_QUERY).matches;

const isZh = (): boolean => (document.documentElement.lang || "").toLowerCase().startsWith("zh");

/** Inject lightbox styles on demand (D-0057): uses the same CSS as utils/fancybox.ts, inserted once per href. */
async function ensureFancyboxCss(): Promise<void> {
    const { default: fancyboxCssUrl } =
        await import("@fancyapps/ui/dist/fancybox/fancybox.css?url");
    if (document.querySelector(`link[href="${fancyboxCssUrl}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = fancyboxCssUrl;
    document.head.appendChild(link);
}

/** Album name (page h1). Returns an empty string if not found, handled by caller fallback. */
function albumTitle(): string {
    const heading = document.querySelector("h1");
    return (heading?.textContent || "").trim();
}

/**
 * Scroll the currently selected thumbnail to the center of the bar.
 * Read getBoundingClientRect from both sides to calculate the difference, avoiding offsetLeft (unreliable in grids).
 */
function centerSelectedThumb(api: LightboxApi, behavior: ScrollBehavior): void {
    const viewport = api.getContainer()?.querySelector<HTMLElement>(".f-thumbs__viewport");
    const current = viewport?.querySelector<HTMLElement>(".f-thumbs__slide.is-selected");
    if (!viewport || !current) return;
    const box = viewport.getBoundingClientRect();
    const item = current.getBoundingClientRect();
    const delta = item.left - box.left - (box.width - item.width) / 2;
    if (Math.abs(delta) < 1) return;
    viewport.scrollTo({ left: viewport.scrollLeft + delta, behavior });
}

/**
 * Add accessible name and role to the lightbox container, and refresh the title on image change.
 * Fancybox 6 DOM consists of `<dialog class="fancybox__dialog">` wrapping
 * `<div class="fancybox__container" tabindex="0">`; the accessible name must be applied to both layers
 * (the inner layer is the focus container, the outer layer is the dialog recognized by screen readers/axe), otherwise it will read fancybox's default
 * "image lightbox". Focus trap is handled by fancybox's container focus management.
 */
function decorateDialog(api: LightboxApi): void {
    const container = api.getContainer();
    if (!container) return;
    const modal = container.closest("dialog") ?? container;
    const targets = modal === container ? [container] : [container, modal];
    for (const target of targets) {
        target.setAttribute("role", "dialog");
        target.setAttribute("aria-modal", "true");
    }

    const refresh = () => {
        // Does not rely on fancybox's carousel API (the instance might not be ready during ready event;
        // counting DOM elements is more stable and ensures image change refreshes and a11y assertions share the same source).
        const slides = Array.from(container.querySelectorAll<HTMLElement>(".fancybox__slide"));
        const selected = slides.find((slide) => slide.classList.contains("is-selected"));
        const index = Number(selected?.getAttribute("index") ?? 0);
        const total = document.querySelectorAll(TRIGGER).length;
        const caption = albumTitle() || (isZh() ? "相册大图" : "Photo");
        for (const target of targets) {
            target.setAttribute(
                "aria-label",
                total > 0 ? `${caption} · ${index + 1}/${total}` : caption,
            );
        }

        // fancybox attaches aria-labelledby to the slide, but the div lacks a role, causing axe to trigger
        // aria-prohibited-attr; adding a valid group role gives the tag proper context.
        for (const slide of slides) slide.setAttribute("role", "group");

        try {
            centerSelectedThumb(api, "auto");
        } catch {
            // Thumbnail bar scrolling is an enhancement; lightbox remains usable if container/selected item is not found.
        }
    };

    refresh();
    // After ready, fancybox sets the mainTpl `aria-label="{{MODAL}}"` placeholder to null,
    // which would overwrite synchronous settings; we apply it again in the next frame to ensure the final DOM uses our calculated accessible name.
    window.requestAnimationFrame(refresh);
    window.setTimeout(refresh, 0);
    window.setTimeout(refresh, 120);
    //  move focus into lightbox container (tabindex=0) on open; otherwise focus stays on thumbnail <a>,
    //  fancybox ←/→ keyboard table ineffective, keyboard users can only Esc to close.
    window.requestAnimationFrame(() => container.focus({ preventScroll: true }));
    //  fancybox returns focus to trigger thumbnail after ready; we reclaim after 120ms,
    //  same beat as second aria-label write (transition/render stable by then).
    window.setTimeout(() => container.focus({ preventScroll: true }), 120);
    //  carousel's `change` event not subscribable at ready (getCarousel() not ready yet),
    //  but image change always mutates slide class; MutationObserver covers keyboard/click/swipe three paths.
    const carousel = container.querySelector(".fancybox__carousel");
    if (carousel) {
        const observer = new MutationObserver(() => window.setTimeout(refresh, 0));
        observer.observe(carousel, { subtree: true, attributes: true, attributeFilter: ["class"] });
    }
    api.getCarousel?.()?.on?.("change", refresh);
}

async function initAlbumLightbox(): Promise<void> {
    const gallery = document.querySelector<HTMLElement>(GALLERY);
    // Lightbox only exists on gallery detail page; exit early if container not found (zero overhead on other pages)
    if (!gallery || !gallery.querySelector("a[href]")) return;

    await ensureFancyboxCss();
    const [{ Fancybox }, { zh_CN }, { en_EN }] = await Promise.all([
        import("@fancyapps/ui"),
        import("@fancyapps/ui/dist/fancybox/l10n/zh_CN.js"),
        import("@fancyapps/ui/dist/fancybox/l10n/en_EN.js"),
    ]);

    const reduce = prefersReducedMotion();

    Fancybox.bind(TRIGGER, {
        mainClass: "fancybox--album",
        groupAll: true,
        // Dark overlay is site-established spec (same color as post lightbox), not following site light/dark
        theme: "dark",
        backdropClick: "close",
        dragToClose: true,
        // reduced-motion: disable fade enter/exit / spring tween zoom from thumbnail.
        // Leave only static CSS layout, otherwise "0 running animations" check fails.
        fadeEffect: !reduce,
        zoomEffect: !reduce,
        showClass: reduce ? false : "f-zoomInUp",
        hideClass: reduce ? false : "f-fadeOut",
        l10n: isZh() ? zh_CN : en_EN,
        // Explicitly hard-code keyboard spec (default table still has Delete/Backspace/PageUp, converged out)
        keyboard: {
            Escape: "close",
            ArrowLeft: "prev",
            ArrowRight: "next",
        },
        Carousel: {
            transition: reduce ? false : "slide",
            // scrollable: changed to horizontal native scrollbar in CSS (fancybox defaults to vertical sidebar)
            Thumbs: { type: "scrollable", showOnStart: true, minCount: 2 },
            // Gallery does not need autoplay/fullscreen buttons; keep only counter + thumbnails toggle + close
            Toolbar: {
                display: { left: ["counter"], middle: [], right: ["thumbs", "close"] },
            },
        },
        on: {
            ready: (api: unknown) => decorateDialog(api as LightboxApi),
        },
    });

    // Test hook: set flag only after binding completes (e2e uses it to know "clickable", not sleep)
    gallery.setAttribute("data-lightbox-ready", "1");
}

/** After swup page transition body is not rebuilt, scripts do not re-run; rebind same-group selector on each page-load */
let pageLoadBound = false;

export function registerAlbumLightbox(): void {
    if (document.querySelector(GALLERY)) void initAlbumLightbox();

    if (pageLoadBound) return;
    pageLoadBound = true;
    document.addEventListener("astro:page-load", () => {
        if (document.querySelector(GALLERY)) void initAlbumLightbox();
    });
}

registerAlbumLightbox();
