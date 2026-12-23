/**
 * Initialize Fancybox support for article content images
 *
 * M2-5: lightbox must also receive the open-state marker of the overlay base `[data-overlay="lightbox"]`
 * The base loads **on demand** (closed state: 0 requests / 0 initialization), so a capture-phase click listener is used here to warm it up:
 * When user clicks an image, first `import()` the base; after Fancybox is ready <dialog>, watchLightbox() sets the marker
 * (watchLightbox has a built-in "if already open, backfill marker" fallback to avoid races)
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
