/**
 * Initialization running on both first load and SPA page changes.
 *
 * Background (D-0070): ClientRouter era `astro:page-load` also fired on **first load**,
 * after switching to @swup/astro, first `page:view` fires before our component modules execute
 * (swup initializes in head, module scripts are deferred). Result: components listening to this event
 *  — TOC, mermaid, comments, tabs, back-to-top, a11y scroll area — none initialized on first paint:
 * empty TOC, charts not rendered, page looks "missing stuff", refresh same.
 *
 * Convention consistent with ~10 existing components in repo: `DOMContentLoaded` run once on first paint,
 * `astro:page-load` run on every page change. Don't only listen page-load.
 *
 * Background 2 (D-0080): `@swup/astro` with `reloadScripts` enabled, **every page change will [affect] the page's
 * scripts in the page** (including bundled module scripts, module scope thus reset to initial values).
 * So each component's `onPageReady` call attaches another `astro:page-load`
 * listener to document; N page changes = N copies; each event runs all N init logic, slower over time.
 * Using "function body text" as dedup key: when module re-executes, same component passes fn with identical source,
 * so only register once from second time on. The fn that truly needs to run on every page change is still the same one, run uniformly at dispatch.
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
 * Page-transition entrance animation (D-0084).
 *
 * Don't use @swup/fade-theme: it chains fade-out and fade-in in the page-change chain, swup waits for fade-out before replacing content,
 * measured 0.7–2.4s extra per change. Changed to "replace first, then fade-in" — animation not in page-change timing.
 * Only animate opacity, no transform: any transform on `main` creates new containing block for fixed TOC / back-to-top,
 * they jump on scroll.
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
