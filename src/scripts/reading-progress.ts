/**
 * Reading progress bar (D-0089).
 *
 * Originally used CSS scroll-driven animation (`animation-timeline: scroll(root)`). Two unstable links in that chain:
 *
 * 1. Minifier (lightningcss) merges `animation` shorthand and `animation-timeline` into
 *  `animation: linear reading-progress scroll(root)`; Chrome rejects "timeline inside shorthand" syntax,
 *  entire declaration dropped → computed becomes `animation-name: none`, progress bar reduces to static 2px line, never moves.
 * 2. Even if declaration survives, scroll timeline inactive in some envs (tested headless Chrome:
 *  `getAnimations()[0].currentTime` always null; page scrolls but animation doesn't run).
 *
 * So revert to simplest, most stable approach: document-level scroll + rAF, write transform directly.
 * Cost: one passive scroll listener + one style write per frame; no layout thrash.
 * Use resident module + event delegation (D-0080); SPA navigation swaps elements, not listeners.
 */

import { onPageReady } from "~/utils/page-lifecycle";

let bound = false;
let bar: HTMLElement | null = null;
let ticking = false;

function update(): void {
    ticking = false;
    if (!bar || !bar.isConnected) return;
    const se = (document.scrollingElement || document.documentElement) as HTMLElement;
    const max = se.scrollHeight - se.clientHeight;
    const progress = max > 0 ? se.scrollTop / max : 0;
    bar.style.transform = `scaleX(${Math.min(1, Math.max(0, progress))})`;
}

function schedule(): void {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
}

onPageReady(() => {
    bar = document.querySelector<HTMLElement>(".reading-progress");
    if (!bound) {
        bound = true;
        document.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule, { passive: true });
    }
    update();
});
