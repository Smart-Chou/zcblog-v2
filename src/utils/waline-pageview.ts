import { pageviewCount } from "@waline/client/pageview";
import { waline } from "~/config";

export function initWalinePageview(): void {
    if (!waline.enable) return;

    const serverURL = waline.serverUrl;
    if (!serverURL) {
        console.warn("Waline server URL is not configured");
        return;
    }

    try {
        pageviewCount({
            serverURL,
            selector: ".waline-pageview-count",
            update: true,
        });
    } catch (error) {
        console.error("Failed to initialize Waline pageview:", error);
    }
}

// Not auto-run here: invoked via dynamic import from ~/scripts/pageview (BaseLayout resident module) on demand,
// otherwise SPA navigation won't re-execute the module and count stays at 0 (D-0090).
