/** Waline pageview resident init: `@swup/astro` swaps head tags but a module URL executes only once per document, so a
 *  per-page import never reruns on SPA navigation; registered globally via document-level events and lazy-loaded only when `.waline-pageview-count` exists. */

import { onPageReady } from "~/utils/page-lifecycle";

type PageviewModule = { initWalinePageview: () => void };

let loading: Promise<PageviewModule> | null = null;
/** Already reported paths are tracked to avoid duplicate counting within a single navigation (prevents re-triggering during asynchronous module loading). */
let lastPath: string | null = null;

function ensureModule(): Promise<PageviewModule> {
    loading ??= import("~/utils/waline-pageview") as Promise<PageviewModule>;
    return loading;
}

function run(): void {
    if (!document.querySelector(".waline-pageview-count")) return;
    const path = location.pathname + location.search;
    if (path === lastPath) return;
    lastPath = path;

    void ensureModule()
        .then((mod) => {
            // If the user navigates away during asynchronous loading, the old page will no longer be counted.
            if (location.pathname + location.search !== path) return;
            mod.initWalinePageview();
        })
        .catch((err) => {
            console.error("[pageview]", err);
        });
}

if (typeof document !== "undefined") {
    onPageReady(run);
}
