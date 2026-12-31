/**
 * Run `DOMContentLoaded` once for first paint and `astro:page-load` on every page change: @swup/astro initializes `page:view` before deferred component modules, so page-load alone misses first-paint initialization.
 * With `reloadScripts`, modules re-execute on each transition; deduplicate listeners by function body while still dispatching each registered callback on every page change.
 */

type ReadyFn = () => void;

interface Registry {
    /** Registered callbacks: key = fn.toString(), value = actual function (first registered copy) */
    fns: Map<string, ReadyFn>;
    /** Whether astro:page-load dispatcher already attached */
    bound: boolean;
    /** Whether first-paint DOMContentLoaded dispatcher already attached */
    dclBound: boolean;
}

const w = window as unknown as { __pageReadyRegistry?: Registry };

function registry(): Registry {
    if (!w.__pageReadyRegistry) {
        w.__pageReadyRegistry = { fns: new Map(), bound: false, dclBound: false };
    }
    return w.__pageReadyRegistry;
}

/**
 * Replace content before fading in; @swup/fade-theme waits for fade-out and adds 0.7–2.4s per transition.
 * Animate opacity only because transforming `main` creates a containing block that makes fixed TOC and back-to-top jump during scroll.
 */
function playEnterAnimation(): void {
    const main = document.querySelector("main");
    if (!main) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    // Background tabs throttle animation timeline to "stuck at first frame"; in that case prefer not to play (otherwise whole page dim).
    if (document.visibilityState !== "visible") return;
    main.classList.remove("page-enter");
    // Force reflow so animation can re-trigger
    void main.getBoundingClientRect();
    main.classList.add("page-enter");
}

function dispatch(): void {
    playEnterAnimation();
    const { fns } = registry();
    fns.forEach((fn) => {
        try {
            fn();
        } catch (err) {
            // Single component crash shouldn't kill whole page init
            console.error("[page-ready]", err);
        }
    });
}

export function onPageReady(fn: ReadyFn): void {
    const reg = registry();
    const key = fn.toString();
    const isNew = !reg.fns.has(key);

    if (isNew) reg.fns.set(key, fn);

    if (!reg.bound) {
        reg.bound = true;
        document.addEventListener("astro:page-load", dispatch);
    }

    if (document.readyState === "loading") {
        // First paint: wait for DOMContentLoaded once, run all at once, avoid "later-registered re-runs earlier-registered"
        if (!reg.dclBound) {
            reg.dclBound = true;
            document.addEventListener("DOMContentLoaded", dispatch, { once: true });
        }
        return;
    }

    // Module re-executed (page-change reloadScripts): this fn already registered, don't run again
    if (!isNew) return;
    try {
        fn();
    } catch (err) {
        console.error("[page-ready]", err);
    }
}
