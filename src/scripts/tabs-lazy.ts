/**
 * Tabs renderer's on-demand bootstrap (M8-9).
 *
 * Background: `tabs.ts` is unconditionally imported by the article template, costing 572B gz on every article first paint.
 * Measured: 0 of 85 articles use `.tabs-container` (remark-tabs plugin artifact),
 * This code never runs on the vast majority of pages.
 *
 * Criterion uses build-time rendered DOM marker: only fetch renderer if container actually exists.
 * Same discipline as `~/scripts/fancybox-album` (see BaseLayout),
 * Also reuses ShortcutHelp's 'light guide + heavy module' dichotomy.
 */
import { onPageReady } from "../utils/page-lifecycle";

let loaded = false;

function loadTabs(): void {
    if (loaded) return;
    if (!document.querySelector(".tabs-container")) return;
    loaded = true;
    void import("./tabs");
}

onPageReady(loadTabs);
