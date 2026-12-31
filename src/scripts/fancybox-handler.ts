/**
 * Initialize Fancybox for article images and mark the on-demand overlay base `[data-overlay="lightbox"]` open-state:
 * a capture-phase click listener warms the base via `import()` so `watchLightbox()` sets the marker (with an already-open backfill fallback) without loading it on page load.
 */

import { initArticleFancybox } from "~/utils/fancybox";

initArticleFancybox();

document.addEventListener(
    "click",
    (event) => {
        const target = event.target as HTMLElement | null;
        if (!target?.closest("[data-fancybox]")) return;
        void import("./overlay").then((mod) => mod.watchLightbox());
    },
    true,
);
