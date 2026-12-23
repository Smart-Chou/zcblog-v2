// M4-9 consumer fixture: minimal Astro project, only mounts one OG prerender route.
// The "Astro prerender" path in three-path verification uses it; the other two paths (bare Node / esbuild bundle) see
// task workspace probe/render.mjs and probe/bundle-render.mjs.
import { defineConfig } from "astro/config";

export default defineConfig({
    site: "https://consumer.example.com",
    output: "static",
});
