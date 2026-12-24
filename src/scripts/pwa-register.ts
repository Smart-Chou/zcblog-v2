/**
 * Register Service Worker (D-0068).
 *
 * Background: vite-plugin-pwa does not automatically inject the registration script in this repo (Astro 7 / Vite 7),
 * and we manually supplemented the sw.js generation in `astro:build:done` using `api.generateSW()`,
 * consequently, sw.js has been shipped in every version for a long time without ever being registered—offline capabilities were dead code.
 *
 * Preview builds (PREVIEW_BUILD=1) must skip this: they write a "self-destructing sw.js"
 * (clears cache on activate → unregisters itself → reloads window), which would cause an infinite loop if registered.
 * `__PWA_ENABLED__` is replaced during build time by astro.config.mjs's vite.define;
 * in preview builds, the entire block is compiled out, leaving no trace in the artifacts.
 */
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
