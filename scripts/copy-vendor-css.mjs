/**
 * copy-vendor-css.mjs
 *
 * Copy CSS from npm package to `public/assets/vendor/` to enable same-origin self-hosting for the site.
 *
 * Why this step is needed (N-2b Twikoo):
 *  `twikoo`'s `package.json` only has `"exports": { ".": "./dist/twikoo.min.js" }`,
 *  **does not export CSS subpath**. So `import css from "twikoo/dist/twikoo.css?url"`
 *  will error at build time:
 *     `"./dist/twikoo.css" is not exported under the conditions [...]`
 *  (rolldown:vite-resolve throws error, verified 2026-11-20).
 *
 * Why not commit CSS directly to repo:
 *  It's a 36 KB third-party generated artifact that drifts with dependency versions; committing would decouple from `node_modules`
 *  (upgrade twikoo forget to re-copy → styles silently become stale). Build-time copied artifact written into `.gitignore`,
 *  always consistent with the current dependencies.
 *
 * Why not switch to loading CSS from a CDN:
 *  `style-src` now only has `'self'` + `'unsafe-inline'` + bootcdn and pulls CSS from jsdelivr
 * Either relax `style-src` (security cost) or violate the "no relaxation" principle of H-12.
 * Same-origin self-hosting requires no CSP changes.
 */
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Each item: npm package internal path → target path under public */
const VENDOR_CSS = [
    {
        from: "node_modules/twikoo/dist/twikoo.css",
        to: "public/assets/vendor/twikoo.css",
        // Only required when twikoo is enabled; silently skipped if the package is not installed, preventing demo/assembly site build failures
        optional: true,
    },
];

let copied = 0;
for (const item of VENDOR_CSS) {
    const src = join(root, item.from);
    const dest = join(root, item.to);

    if (!existsSync(src)) {
        if (item.optional) {
            console.log(`  ⏭ Skip (not installed):${item.from}`);
            continue;
        }
        console.error(`  ✗ Missing required file:${item.from}`);
        process.exitCode = 1;
        continue;
    }

    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(src, dest);
    console.log(`  ✓ ${item.from} → ${item.to}`);
    copied += 1;
}

console.log(`  vendor CSS copied ${copied} Item`);
