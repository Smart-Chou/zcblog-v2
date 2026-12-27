import { onPageReady } from "../utils/page-lifecycle";
/**
 * Scrollable region focusable (axe rule scrollable-region-focusable)
 *
 * Code blocks and wide tables are horizontally scrollable on narrow screens, but keyboard users can't scroll them
 * Only add tabindex="0" when content truly overflows, to avoid giving all pre elements a Tab stop.
 */
function markScrollable(): void {
    document.querySelectorAll<HTMLElement>("pre, table").forEach((el) => {
        if (el.hasAttribute("tabindex")) return;
        const scrollable = el.scrollWidth > el.clientWidth + 1;
        if (scrollable) {
            el.setAttribute("tabindex", "0");
            // After a scrollable container becomes focusable, it needs an accessible name, otherwise screen readers will only read "group".
            if (!el.hasAttribute("aria-label") && !el.hasAttribute("role")) {
                el.setAttribute("role", "region");
                el.setAttribute(
                    "aria-label",
                    el.tagName === "TABLE"
                        ? "Table (scrollable horizontally)"
                        : "Code (scrollable horizontally)",
                );
            }
        }
    });
}

markScrollable();
onPageReady(markScrollable);
window.addEventListener("resize", markScrollable, { passive: true });
