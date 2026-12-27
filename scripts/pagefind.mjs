/**
 * Run Pagefind index generation standalone, no full astro build required.
 *
 * Usage: pnpm run pagefind
 * Prerequisite: dist/ contains built HTML (must have run astro build at least once)
 *
 * Config source: src/schemas/pagefind.ts (update CONFIG below when changing)
 */

import * as pagefind from "pagefind";
import { cpSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// ── Config (keep in sync with src/schemas/pagefind.ts) ──────────────────────────
const CONFIG = {
    forceLanguage: undefined, // ISO 639-1; auto-detect if not set
    excludeSelectors: ["nav", "footer", ".post-copyright", ".donate", ".toc", "script", "style"],
    keepIndexUrl: false,
    writePlayground: false,
    includeCharacters: `\uFF0C\u3002\uFF01\uFF1F\uFF1B\uFF1A""''\uFF08\uFF09\u3010\u3011[]`,
    verbose: false,
    logfile: undefined,
    glob: "**/*.{html}", // Full-site scan, gated by rootSelector (both Chinese and English posts indexed)
    rootSelector: "[data-pagefind-body]",
};

// ── Utility Functions ────────────────────────────────────────────────────────────
function assertResponse(response, label) {
    if (response.errors && response.errors.length > 0) {
        for (const err of response.errors) console.error(`[pagefind] ${label} error:`, err);
        throw new Error(`Pagefind ${label} returned errors.`);
    }
    return response;
}

// ── Main Flow ──────────────────────────────────────────────────────────────
async function main() {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const projectRoot = path.resolve(__dirname, "..");
    const distDir = path.join(projectRoot, "dist");
    const publicDir = path.join(projectRoot, "public");

    if (!existsSync(distDir)) {
        console.error("❌ dist/ directory does not exist, please run pnpm build once first");
        process.exit(1);
    }

    const start = performance.now();
    console.log("🔍 Building Pagefind search index...");
    console.log(`   Source: ${distDir}`);
    console.log(`   Glob:   ${CONFIG.glob}`);

    // 1. Create index
    const { index } = assertResponse(
        await pagefind.createIndex({
            forceLanguage: CONFIG.forceLanguage,
            excludeSelectors: CONFIG.excludeSelectors,
            keepIndexUrl: CONFIG.keepIndexUrl,
            writePlayground: CONFIG.writePlayground,
            includeCharacters: CONFIG.includeCharacters,
            rootSelector: CONFIG.rootSelector,
            verbose: CONFIG.verbose,
            logfile: CONFIG.logfile,
        }),
        "createIndex",
    );

    // 2. Add HTML files
    const { page_count } = assertResponse(
        await index.addDirectory({
            path: distDir,
            glob: CONFIG.glob,
        }),
        "addDirectory",
    );
    console.log(`   Indexed ${page_count} pages.`);

    // 3. Write to dist/pagefind/
    const outputPath = path.join(distDir, "pagefind");
    const writeResult = assertResponse(await index.writeFiles({ outputPath }), "writeFiles");
    console.log(`   Written to ${outputPath}`);

    // 4. Copy to public/pagefind/ (for dev server)
    const destPath = path.join(publicDir, "pagefind");
    if (!existsSync(destPath)) {
        mkdirSync(destPath, { recursive: true });
    }
    cpSync(outputPath, destPath, { recursive: true });
    console.log(`   Copied to ${destPath}`);

    const elapsed = ((performance.now() - start) / 1000).toFixed(2);
    console.log(`✅ Done in ${elapsed}s`);

    await pagefind.close();
}

main().catch((err) => {
    console.error("❌", err);
    process.exit(1);
});
