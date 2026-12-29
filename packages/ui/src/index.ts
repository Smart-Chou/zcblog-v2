/**
 * zcblog UI package entry; zero-dependency primitives only. Package identity string only appears in package.json's name.
 * Package inclusion criteria: do not import `~/config` / `~/data` / `~/assets` / `./Icons`; `grep -c "~/"` in the package = 0.
 */
export { default as Badge } from "./Badge.astro";
export { default as Button } from "./Button.astro";
