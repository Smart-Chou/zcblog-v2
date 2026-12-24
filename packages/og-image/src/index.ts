/**
 * Package `dogeared-og-image` public entry.
 *
 * The sole runtime export is `createOgImageRoute(options)` (§3.3 frozen).
 *
 * Relative imports with `.js` extension (ESM spec): after `tsc` outputs dist, bare Node resolves artifacts directly;
 * Source-side bundler (Vite/Astro/rolldown) maps `.js` back to same-named `.ts`.
 */
export { createOgImageRoute } from "./route.js";
export type {
    OgImageFonts,
    OgImageOptions,
    OgImagePost,
    OgImageSite,
    OgImageTheme,
} from "./types.js";
