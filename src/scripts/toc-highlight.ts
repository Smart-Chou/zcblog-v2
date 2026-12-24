/**
 * TOC highlight (N-7 / M5-14)
 *
 * `Toc.astro`'s inline bootstrap loads `import()` on demand:
 *  - TOC below fold and never entered viewport → **never loads**, 0 requests;
 *  - TOC enters viewport (or UA lacks IntersectionObserver) → load this module.
 *
 * Why worth moving: originally `import tocbot from "tocbot"` was static import, tocbot
 * uncompressed 44KB / bundled 4.6KB gz, **always** counted in article page JS graph, while here it only does
 * two things: ① add `is-active-link` to current heading on scroll; ② rewrite on TOC link click
 * `history.pushState` (see below). TOC structure itself is build-time rendered (`<ol class="toc-list">`
 * already has `is-collapsible`), tocbot default still `innerHTML = ""` clears and rebuilds it.
 *
 * Behavior **fully equivalent** to pre-move: tocbot.init params unchanged, none added.
 * (Once considered using `skipRendering: true` to preserve build-time DOM, but measured it makes tocbot directly
 * `return this`, highlight all lost — see comment at init below.)
 */

import { onPageReady } from "~/utils/page-lifecycle";
import tocbot from "tocbot";

let tocAbortController: AbortController | null = null;

/** Whether already initialized (swup page change resets module scope, use window flag to guard) */
type HighlightState = { ready: boolean };
const w = window as unknown as { __tocHighlight?: HighlightState };

export function initTocHighlight(): void {
    onPageReady(() => {
        const state: HighlightState = (w.__tocHighlight ??= { ready: false });

        requestAnimationFrame(() => {
            const tocRoot = document.querySelector<HTMLElement>(".toc.post-toc");
            const tocContent = tocRoot?.querySelector<HTMLElement>(".toc-content");
            if (!tocRoot || !tocContent) return;

            // ⚠️ **Cannot** use `skipRendering: true` here. Although this site's TOC is build-time rendered,
            // but tocbot source skipRendering semantics is 'skip rendering **and return immediately**':
            //   } else { // No need to attach listeners if skipRendering is true
            //     return this
            //   }
            // (tocbot.js:692-697) — highlight/scroll listeners also skipped, TOC becomes dead.
            // Measured: set true → `is-active-link` stays 0, scroll anywhere no update.
            //
            // So keep default (false, it clears and rebuilds TOC per #post-content).
            // This card's gain comes from 'tocbot no longer in static JS graph', not dependent on skipRendering.

            tocbot.init({
                tocSelector: ".toc-content",
                contentSelector: "#post-content",
                headingSelector: "h2, h3",
                headingsOffset: 100,
                scrollSmoothOffset: -100,
                scrollSmooth: false,
                enableUrlHashUpdateOnScroll: false,
                collapseDepth: 2,
                includeTitleTags: false,
                ignoreSelector: ".toc-ignore",
            });

            // tocbot uses pushState to update hash on TOC link click, creates history entry
            // Intercept and switch to replaceState so clicking multiple TOC items keeps only one history entry
            const _push = history.pushState.bind(history);
            history.pushState = function (state, title, url) {
                if (typeof url === "string" && url.startsWith("#")) {
                    return history.replaceState(state, title, url);
                }
                return _push(state, title, url);
            };

            // Restore the original pushState on page transitions to avoid conflicts with other libraries
            document.addEventListener("astro:after-swap", function restore() {
                history.pushState = _push;
                document.removeEventListener("astro:after-swap", restore);
            });

            // ---- Active path management: highlight only the current active heading and its ancestors ----
            // M6-3 TOC now uses CSS sticky (no longer script-calculated fixed/absolute bottom-stick):
            // Layout moves to stylesheet, script only manages state; SPA navigation no longer needs to clear inline styles.
            function updateActivePath() {
                const activeLink = tocRoot?.querySelector(".is-active-link") as HTMLElement | null;

                // Clear all old paths.
                tocRoot?.querySelectorAll(".is-active-path").forEach((el) => {
                    el.classList.remove("is-active-path");
                });

                if (!activeLink) return;

                // Walk up from the active link, mark all ancestor.toc-list-item elements.
                let el: HTMLElement | null = activeLink;
                while (el && el !== tocRoot) {
                    if (el.classList.contains("toc-list-item")) {
                        el.classList.add("is-active-path");
                    }
                    el = el.parentElement;
                }
            }

            // First load: force tocbot to detect the active heading at current scroll position.
            tocbot.refresh();
            // Update path after tocbot finishes refreshing the DOM.
            requestAnimationFrame(() => {
                updateActivePath();
            });

            if (tocAbortController) {
                tocAbortController.abort();
            }
            tocAbortController = new AbortController();

            // ---- Prevent page scroll on hover, scroll only the TOC ----
            tocContent.addEventListener(
                "wheel",
                (e) => {
                    if (!tocRoot.matches(":hover")) return;
                    const { scrollTop, scrollHeight, clientHeight } = tocContent;
                    const atTop = scrollTop === 0;
                    const atBottom = scrollTop + clientHeight >= scrollHeight - 1;

                    if ((e.deltaY < 0 && atTop) || (e.deltaY > 0 && atBottom)) {
                        // Already at boundary, let page take over scrolling.
                        return;
                    }
                    e.preventDefault();
                    tocContent.scrollTop += e.deltaY;
                },
                { passive: false, signal: tocAbortController.signal },
            );

            let ticking = false;
            window.addEventListener(
                "scroll",
                () => {
                    if (ticking) return;
                    ticking = true;
                    requestAnimationFrame(() => {
                        updateActivePath();
                        ticking = false;
                    });
                },
                { passive: true, signal: tocAbortController.signal },
            );

            state.ready = true;
        });
    });
}
