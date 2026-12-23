/**
 * zcblog UI package entry (package identity string only appears in package.json's name, B2 spec).
 *
 * M3 ships only two zero-dependency primitives (21-m3-plan.md §3.2): Badge (M3-3a), Button (M3-3b).
 * Package inclusion criteria: do not import `~/config` / `~/data` / `~/assets` / `./Icons`; `grep -c "~/"` in the package = 0.
 */
export { default as Badge } from "./Badge.astro";
export { default as Button } from "./Button.astro";
