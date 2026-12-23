/**
 * Build-time `.astro` module declaration.
 *
 * This package's public API is `.astro` components (Badge / Button); their prop types are written in each file's
 * frontmatter, readable only by Astro's language service. This `.d.ts` only serves `index.ts` bucket file compilation:
 * Allow `tsc` to compile `export { default as Badge } from "./Badge.astro"` into ESM in dist,
 * instead of "module not found". Consumer-side types still provided by Astro's own generated `*.astro` declarations.
 *
 * Not in `files` allowlist (only read by tsc at build time, not published).
 */
declare module "*.astro" {
    const component: any;
    export default component;
}
