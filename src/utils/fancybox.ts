/// <reference types="astro/client" />

/**
 * Fancybox utility module
 * Provide unified image gallery initialization supporting two modes: dynamic scanning and static gallery.
 */

import fancyboxCssUrl from "@fancyapps/ui/dist/fancybox/fancybox.css?url";

/**
 * Lazy-inject lightbox styles (D-0057)
 * Previously static imports in MarkdownLayout / Gallery / Talks caused all 85 article pages
 * to carry a 1.35s blocking stylesheet — yet it is only useful when the user actually opens an image.
 */
function ensureFancyboxCss(): void {
    if (typeof document === "undefined") return;
    if (document.querySelector(`link[href="${fancyboxCssUrl}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = fancyboxCssUrl;
    document.head.appendChild(link);
}

/**
 * Accessible name for lightbox trigger (M2-13b)
 * Body image alts are mostly empty (decorative); after wrapping with <a> the link has no readable text (axe link-name).
 * Use alt when present; otherwise use a label like "View larger image".
 *
 * Keep only zh / en: this code lives in BaseLayout's common chunk, leaving just 0.2KB for list-page JS budget,
 * Ten language copy pushes the blog list page beyond budget (+0.2KB gz). Non‑Chinese/English pages default to English.
 * Main text fallback aligns with Chinese; only these two languages currently have main text fallback.
 */
function viewImageLabel(): string {
    const lang = (typeof document !== "undefined" ? document.documentElement.lang : "") ?? "";
    return lang.toLowerCase().startsWith("zh") ? "查看大图" : "View full-size image";
}

/**
 * Detect whether the current environment is production.
 */
function isProduction(): boolean {
    if (typeof import.meta !== "undefined" && import.meta.env) {
        return import.meta.env.PROD === true;
    }
    if (typeof process !== "undefined" && (process as any).env) {
        return (process as any).env.NODE_ENV === "production";
    }
    return false;
}

interface FancyboxOptions {
    /** Gallery container selector */
    gallerySelector: string;
    /** Whether keyboard navigation is enabled */
    keyboard?: boolean;
    /** Background opacity (0-1) */
    backdropOpacity?: number;
    /** Whether to show close button */
    closeButton?: boolean;
    /** Whether to show counter */
    counter?: boolean;
    /** Animation type */
    animationEffect?: "slide" | "zoom" | "fade" | false;
    /** Transition duration */
    transitionDuration?: number;
    /** Whether to enable debug mode */
    debug?: boolean;
}

const DEFAULT_OPTIONS: FancyboxOptions = {
    gallerySelector: "#fancybox-gallery",
    keyboard: true,
    backdropOpacity: 0.9,
    closeButton: true,
    counter: true,
    animationEffect: "slide",
    transitionDuration: 300,
};

interface DynamicInitOptions extends Partial<FancyboxOptions> {
    /**
     * Article mode: image container becomes block-level (can carry fade mask / hint badge),
     * and detect long images truncated by max-height, mark img-collapse to show "Click to view full image".
     */
    articleMode?: boolean;
}

/** Determine if image is truncated by CSS max-height; if so, add img-collapse class to container */
function markIfCropped(img: HTMLImageElement, link: HTMLAnchorElement): void {
    const evaluate = () => {
        if (!img.naturalWidth || !img.naturalHeight) return;
        const box = img.getBoundingClientRect();
        if (box.width <= 0 || box.height <= 0) return;
        const uncappedHeight = (box.width / img.naturalWidth) * img.naturalHeight;
        const tolerance = Math.max(12, box.height * 0.05); // Tiny truncation (<5%) does not prompt
        const cropped = uncappedHeight - box.height > tolerance;
        link.classList.toggle("img-collapse", cropped);
    };

    if (img.complete && img.naturalWidth) {
        evaluate();
    } else {
        img.addEventListener("load", evaluate, { once: true });
    }
}

/** Re-evaluate collapse state on window resize (viewport height change affects 60vh truncation) */
let _collapseResizeBound = false;
function bindCollapseResizeHandler(): void {
    if (_collapseResizeBound || typeof window === "undefined") return;
    _collapseResizeBound = true;
    let timer: number | undefined;
    window.addEventListener("resize", () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
            document
                .querySelectorAll<HTMLImageElement>(".post-content a.img-link > img")
                .forEach((img) => {
                    const link = img.closest("a.img-link");
                    if (link) markIfCropped(img, link as HTMLAnchorElement);
                });
        }, 150);
    });
}

/**
 * Initialize dynamic-scan mode Fancybox
 */
async function initDynamicFancybox(
    contentSelector: string = ".post-content",
    options: DynamicInitOptions = {},
): Promise<void> {
    const debug = options.debug ?? !isProduction();

    try {
        if (debug) console.log("初始化动态扫描模式 Fancybox");

        const content = document.querySelector(contentSelector);
        if (!content) return;

        const images = content.querySelectorAll<HTMLImageElement>("img");
        if (images.length === 0) return;

        if (debug) console.log(`找到 ${images.length} 张图片`);

        images.forEach((img) => {
            if (img.closest("a")) return;
            if (img.classList.contains("plantuml-image")) return;

            img.style.cursor = "zoom-in";

            const link = document.createElement("a");
            link.href = img.src;
            link.setAttribute("data-fancybox", "gallery");
            // Image optimization artifacts are same-origin /assets URLs; swup treats them as internal links and intercepts,
            // navigating to the image itself before Fancybox's click handler. Mark as no-swup,
            // so the click stays with the lightbox.
            link.setAttribute("data-no-swup", "");
            link.setAttribute("data-caption", img.alt || "");
            if (options.articleMode) {
                link.classList.add("img-link");
                // Link accessible name (axe link-name): provide "View larger image" when alt is empty; otherwise use alt directly
                link.setAttribute("aria-label", img.alt?.trim() || viewImageLabel());
            } else {
                link.style.display = "contents";
            }

            img.parentNode?.insertBefore(link, img);
            link.appendChild(img);

            if (options.articleMode) markIfCropped(img, link);
        });

        if (options.articleMode) bindCollapseResizeHandler();

        ensureFancyboxCss();
        const { Fancybox } = await import("@fancyapps/ui");
        Fancybox.bind(contentSelector + " img[src]", {
            groupAll: true,
            Carousel: { transition: "slide" },
        });

        if (debug) console.log("Fancybox 绑定完成");
    } catch (error) {
        console.error("初始化动态 Fancybox 时出错:", error);
    }
}

/**
 * // Initialize Fancybox for static gallery mode
 */
async function initStaticFancybox(options: Partial<FancyboxOptions> = {}): Promise<void> {
    const debug = options.debug ?? !isProduction();
    const config = { ...DEFAULT_OPTIONS, ...options, debug };

    try {
        if (debug) console.log("初始化静态画廊模式 Fancybox");

        const gallery = document.querySelector(config.gallerySelector);
        if (!gallery) return;

        ensureFancyboxCss();
        const { Fancybox } = await import("@fancyapps/ui");

        Fancybox.bind(`${config.gallerySelector} a[href]`, {
            groupAll: true,
            Carousel: { transition: config.animationEffect as any },
        });

        if (debug) console.log("Fancybox 静态画廊初始化完成");
    } catch (error) {
        console.error("初始化静态 Fancybox 时出错:", error);
    }
}

/**
 * Register a Fancybox init function that automatically handles SSR, astro:page-load, and initial load.
 *
 * Leak-proof design:
 * 1. Register astro:page-load listener only once (_bound flag)
 * 2. Abort previous operation on each navigation (AbortController)
 * 3. Auto-detect whether current page matches selector; skip if not
 */
let _fancyboxController: AbortController | null = null;
const _registeredSelectors = new Set<string>();

function registerFancybox(selector: string, fn: () => Promise<void>): void {
    if (typeof document === "undefined") return;

    // Each handler held its own page-load listener. Previously a global _fancyboxBound was used,
    // so only the first registered handler received astro:page-load after swup navigation;
    // when navigating from home to an article via swup, the article handler's listener was never attached, so the lightbox didn't work.
    if (_registeredSelectors.has(selector)) return;
    _registeredSelectors.add(selector);

    const init = async () => {
        if (!document.querySelector(selector)) return;

        _fancyboxController?.abort();
        _fancyboxController = new AbortController();

        await fn();
    };

    document.addEventListener("astro:page-load", () => void init());

    // Initial load; script may load after astro:page-load, add one frame
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => void init(), { once: true });
    } else {
        requestAnimationFrame(() => void init());
    }
}

export const initEssayFancybox = () =>
    registerFancybox(".essay-images", () => initDynamicFancybox(".essay-images", { debug: false }));

export const initArticleFancybox = () =>
    registerFancybox(".post-content:not([data-fancybox-off])", () =>
        initDynamicFancybox(".post-content:not([data-fancybox-off])", {
            debug: false,
            articleMode: true,
        }),
    );

export const initAlbumFancybox = () =>
    registerFancybox("#fancybox-gallery", () => initStaticFancybox({ debug: false }));
