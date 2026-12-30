/** Register the sw.js generated in `astro:build:done` (vite-plugin-pwa does not inject registration here).
 *  Preview builds (`PREVIEW_BUILD=1`) compile this out via `__PWA_ENABLED__` (astro.config.mjs vite.define): their self-destructing sw.js loops infinitely if registered. */
declare const __PWA_ENABLED__: boolean;

const pwaEnabled = typeof __PWA_ENABLED__ === "boolean" ? __PWA_ENABLED__ : true;

if (pwaEnabled && typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error) => {
            // Registration failure should not affect page availability (blocked by private mode or enterprise policies).
            console.warn("[pwa] Service Worker registration failed:", error);
        });
    });
}
