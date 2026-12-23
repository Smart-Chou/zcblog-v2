/**
 * Article pageviews (Waline pageview) resident init (D-0090).
 *
 * Previously this util was `import "~/utils/waline-pageview"` by article/list page components individually.
 * On SPA navigation `@swup/astro` head plugin only moves `link[rel=stylesheet] / script[src] / style`,
 * while the same module URL in the same document **executes only once** (module map deduplication),
 * so on "navigate from another page into article" the util never runs:
 * no /article request, `.waline-pageview-count` stuck at build-time rendered 0.
 * Direct open / refresh of article page works (module first execution) — matches user reports exactly.
 *
 * Fix follows D-0080 conclusion: move "per-page init" into BaseLayout resident module,
 * drive via document-level events, stop relying on page scripts re-executing.
 * Added another layer of lazy loading: the waline pageview module is not downloaded on pages without counter elements.
 */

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
