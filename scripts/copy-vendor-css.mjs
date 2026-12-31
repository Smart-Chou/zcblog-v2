/**
 * Copy vendor CSS into `public/assets/vendor/` for same-origin self-hosting: `twikoo` does not export
 * `dist/twikoo.css`, and committing it or loading from a CDN would drift from dependencies or relax `style-src`.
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
