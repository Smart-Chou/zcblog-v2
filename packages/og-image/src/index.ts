/**
 * Package `dogeared-og-image` public entry; sole runtime export is `createOgImageRoute(options)`.
 * Relative imports use `.js` (ESM spec): `tsc` dist resolves in bare Node, bundlers map `.js` back to `.ts`.
 */
export { createOgImageRoute } from "./route.js";
export type {
    OgImageFonts,
    OgImageOptions,
    OgImagePost,
    OgImageSite,
    OgImageTheme,
} from "./types.js";
