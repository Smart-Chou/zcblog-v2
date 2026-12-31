/** Reading progress bar: CSS scroll-driven animation was dropped because lightningcss merges `animation-timeline` into the `animation` shorthand (Chrome then rejects the declaration, leaving `animation-name: none`) and the scroll timeline stays inactive in some environments; instead document-level scroll + rAF writes transform directly (one passive listener, one style write per frame, no layout thrash). */
/** Resident module + event delegation: SPA navigation swaps elements, not listeners. */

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
