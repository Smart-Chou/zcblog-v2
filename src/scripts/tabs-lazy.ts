/** On-demand tabs renderer bootstrap: `tabs.ts` costs 572B gz on every article and 0 of 85 articles use `.tabs-container`,
 *  so fetch it only when the build-time rendered container exists (same split as `fancybox-album` / ShortcutHelp). */
import { onPageReady } from "../utils/page-lifecycle";

let loaded = false;

function loadTabs(): void {
    if (loaded) return;
    if (!document.querySelector(".tabs-container")) return;
    loaded = true;
    void import("./tabs");
}

onPageReady(loadTabs);
