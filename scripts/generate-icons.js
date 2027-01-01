/**
 * Icon preprocessing script
 * Automatically scan icons used in Astro components at build time and generate inline SVG data
 *
 * Usage: node scripts/generate-icons.js
 */

import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "fs";
import path, { join, dirname } from "path";
import { fileURLToPath } from "url";
import { createHash } from "crypto";
import { gzipSync } from "zlib";
import { getIconData, iconToSVG, iconToHTML, replaceIDs } from "@iconify/utils";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = join(__dirname, "..");
const SRC_DIR = join(ROOT_DIR, "src");
const OUTPUT_FILE = join(SRC_DIR, "components", "Icons", "index.ts");
const SPRITE_FILE = join(ROOT_DIR, "public", "icons.svg");
const MANIFEST_FILE = join(SRC_DIR, "components", "Icons", "sprite.ts");

// Supported icon sets and their package names
const ICON_SETS = {
    tabler: "@iconify-json/tabler",
    logos: "@iconify-json/logos",
    mingcute: "@iconify-json/mingcute",
};

// Icon set data cache
const iconSetCache = new Map();

/**
 * Recursively retrieve all files in the directory
 */
function getAllFiles(dir, extensions = [".astro", ".ts", ".tsx"]) {
    const files = [];

    function walk(currentDir) {
        const items = readdirSync(currentDir);
        for (const item of items) {
            const fullPath = join(currentDir, item);
            const stat = statSync(fullPath);

            if (stat.isDirectory()) {
                if (!item.startsWith(".") && item !== "node_modules") {
                    walk(fullPath);
                }
            } else if (extensions.some((ext) => item.endsWith(ext))) {
                files.push(fullPath);
            }
        }
    }

    walk(dir);
    return files;
}

function extractIconNames(content) {
    const icons = new Set();

    // Match all icon name references
    const patterns = [
        // <DynamicIcon name="xxx:yyy" />
        /DynamicIcon\s+name=["']([a-z0-9-]+:[a-z0-9-]+)["']/gi,
        // DynamicIcon name={`xxx:yyy`}
        /DynamicIcon\s+name=\{[`'"]([a-z0-9-]+:[a-z0-9-]+)[`'"]\}/gi,
        // <Icon name="xxx:yyy" /> / <Icon class="..." name="xxx:yyy" /> (UI/atom/Icon wrapper component)
        /<Icon\s+[^>]*name=["']([a-z0-9-]+:[a-z0-9-]+)["']/gi,
        // getIconSvg("xxx:yyy") or getIconSvg('xxx:yyy')
        /getIconSvg\(["']([a-z0-9-]+:[a-z0-9-]+)["']\)/gi,
        // hasIcon("xxx:yyy")
        /hasIcon\(["']([a-z0-9-]+:[a-z0-9-]+)["']\)/gi,
        // iconName="xxx:yyy" / svg="xxx:yyy" (icon name passed via component props)
        /(?:iconName|svg)=["']([a-z0-9-]+:[a-z0-9-]+)["']/gi,
        // svg: "xxx:yyy" (icon reference in TypeScript config)
        /svg:\s*["']([a-z0-9-]+:[a-z0-9-]+)["']/gi,
        // icon: "xxx:yyy" (icon reference in TypeScript config),
        /icon:\s*["']([a-z0-9-]+:[a-z0-9-]+)["']/gi,
    ];

    for (const pattern of patterns) {
        let match;
        while ((match = pattern.exec(content)) !== null) {
            icons.add(match[1]);
        }
    }

    return icons;
}

async function loadIconSet(prefix) {
    if (iconSetCache.has(prefix)) {
        return iconSetCache.get(prefix);
    }

    const packageName = ICON_SETS[prefix];
    if (!packageName) {
        console.warn(`⚠️ Unknown icon set: ${prefix}`);
        return null;
    }

    try {
        const iconSetPath = join(ROOT_DIR, "node_modules", packageName, "icons.json");
        const data = JSON.parse(readFileSync(iconSetPath, "utf-8"));
        iconSetCache.set(prefix, data);
        return data;
    } catch (error) {
        console.warn(`⚠️ Failed to load icon set ${packageName}: ${error.message}`);
        return null;
    }
}

async function getIconSvg(iconName) {
    const [prefix, name] = iconName.split(":");
    if (!prefix || !name) {
        console.warn(`⚠️ Invalid icon name: ${iconName}`);
        return null;
    }

    const iconSet = await loadIconSet(prefix);
    if (!iconSet) {
        return null;
    }

    const iconData = getIconData(iconSet, name);
    if (!iconData) {
        console.warn(`⚠️ Icon not found: ${iconName}`);
        return null;
    }

    // Convert to SVG
    const renderData = iconToSVG(iconData, {
        height: "1em",
        width: "1em",
    });

    let svg = iconToHTML(replaceIDs(renderData.body), renderData.attributes);

    // Ensure currentColor support
    if (!svg.includes("currentColor")) {
        svg = svg.replace("<svg", '<svg fill="currentColor"');
    }

    return svg;
}

/**
 * Generate icon sprite (public/icons.svg) + manifest (src/components/Icons/sprite.ts)
 *
 * Why `<g id>` instead of `<symbol viewBox>`: `<symbol>` would add a layer to `<use>`
 * With a nested viewport, the preserveAspectRatio transform Chrome applies at that layer is not pixel-identical to an outer <svg> that has
 * viewBox directly (measured: 24-unit icons differ by 11~59 px; 256-unit icons even more so).
 * Using `<g id>` + outer `<svg viewBox>` reproduces the original coordinate scale; pixel diff: 0 (measured with 0/2304).
 *
 * A few icons include `id` themselves and internally cross-reference via `url(#id)` / `href="#id"` (gradients, <use> self-references),
 * For cross-document `<use>`, these references cannot be resolved in the host document — mark as inlineOnly, with
 * icon-markup.ts falling back to inline SVG (cost: only those few icons).
 */
function buildSprite(iconsMap) {
    const names = Array.from(iconsMap.keys()).sort((a, b) => a.localeCompare(b));
    const entries = [];
    const manifest = {};
    const inlineOnly = [];
    const seen = new Map();

    for (const name of names) {
        const svg = iconsMap.get(name);
        const match = svg.match(/^<svg\b([^>]*)>([\s\S]*)<\/svg>$/);
        if (!match) {
            console.warn(`⚠️ Failed to parse SVG: ${name}`);
            continue;
        }
        const [, rawAttrs, body] = match;
        const viewBox = (rawAttrs.match(/viewBox="([^"]+)"/) || [])[1];
        if (!viewBox) {
            console.warn(`⚠️ Icon missing viewBox, skipping sprite: ${name}`);
            continue;
        }

        const id = name.replace(/[:/]/g, "-");
        if (seen.has(id)) {
            console.warn(`⚠️ sprite id conflict: ${name} / ${seen.get(id)}`);
            continue;
        }
        seen.set(id, name);
        manifest[name] = viewBox;

        // Move presentation attributes on the root element (fill/stroke/...) to <g>: child inheritance chain unchanged
        const rest = rawAttrs
            .replace(/\s*(xmlns|width|height|viewBox|version)="[^"]*"/g, "")
            .replace(/\s+/g, " ")
            .trim();

        if (/\b(?:url\(#|href="#)/.test(body)) {
            inlineOnly.push(name);
            continue;
        }
        entries.push(`<g id="${id}"${rest ? " " + rest : ""}>${body}</g>`);
    }

    const sprite = `<svg xmlns="http://www.w3.org/2000/svg">${entries.join("")}</svg>\n`;
    return { sprite, manifest, inlineOnly };
}

/**
 * Generate a sprite manifest module (build-time/server-side only; excluded from the client bundle)
 */
function generateSpriteManifest(manifest, version, inlineOnly) {
    const rows = Object.entries(manifest)
        .map(([name, viewBox]) => `\t"${name}": "${viewBox}",`)
        .join("\n");
    const inlineRows = inlineOnly.map((name) => `\t"${name}",`).join("\n");

    return `/**
 * Auto-generated icon sprite manifest
 * Generated by scripts/generate-icons.js at build time
 * Do not edit this file manually
 *
 * SPRITE_VERSION = content hash of public/icons.svg (first 8 chars). Appended to <use> href query string,
 * so _headers immutable cache won't pin old sprite in browser.
 */

export const SPRITE_URL = "/icons.svg";

export const SPRITE_VERSION = "${version}";

/** Icon name → viewBox; key set is also the closed set of "this icon exists". */
export const ICON_VIEWBOXES: Record<string, string> = {
${rows}
};

/**
 * Icon has built-in url(#id) / href("#id") internal refs; cross-document <use> cannot resolve in host document,
 * so these icons remain inline output (see icon-markup.ts).
 */
export const ICON_INLINE_ONLY: string[] = [
${inlineRows}
];
`;
}

/**
 * Format generated artifacts with the project's own prettier config (files produced by the generator must pass format:check)
 */
async function format(content, filepath) {
    writeFileSync(filepath, content, "utf-8");
    const { spawnSync } = await import("node:child_process");
    const res = spawnSync(
        join(ROOT_DIR, "node_modules", ".bin", "prettier"),
        ["--write", filepath],
        { encoding: "utf-8" },
    );
    if (res.status !== 0) console.warn(`⚠️ prettier format failed: ${res.stderr || res.stdout}`);
    return readFileSync(filepath, "utf-8");
}

/**
 * Format only, without writing to disk: for --check.
 *
 * Why use stdin instead of writing to a temp file: prettier's `--stdin-filepath` uses that path's
 * config and parser inference to format; output is byte-for-byte identical to `--write` (verified: both generated artifacts match),
 * and produces no temporary files. The generator's three steps ("write to disk + prettier --write + read back") are equivalent here to
 * "piping through prettier".
 */
async function formatInMemory(content, filepath) {
    const { spawnSync } = await import("node:child_process");
    const res = spawnSync(
        join(ROOT_DIR, "node_modules", ".bin", "prettier"),
        ["--stdin-filepath", filepath],
        { input: content, encoding: "utf-8", maxBuffer: 64 * 1024 * 1024 },
    );
    if (res.status !== 0) {
        throw new Error(`prettier --stdin-filepath failed: ${res.stderr || res.stdout}`);
    }
    return res.stdout;
}

function generateIconsFile(iconsMap) {
    const iconEntries = Array.from(iconsMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(
            ([name, svg]) =>
                `\t"${name}":\n\t\t'${svg.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`,
        )
        .join(",\n");

    const content = `/**
 * Auto-generated icon data file
 * Generated by scripts/generate-icons.js at build time
 * Do not edit this file manually
 */

const iconSvgData: Record<string, string> = {
${iconEntries}
};

/**
 * Get inline SVG HTML from iconify-format icon name
 * @param iconName Icon name, e.g. "material-symbols:search"
 * @returns SVG HTML string
 */
export function getIconSvg(iconName: string): string {
	return iconSvgData[iconName] || "";
}

export default iconSvgData;
`;

    return content;
}

async function main() {
    const CHECK = process.argv.includes("--check");
    console.log("🔍 Scanning source files for icon usage...\n");

    const files = getAllFiles(SRC_DIR);
    console.log(`📁 Found ${files.length} source files\n`);

    const allIcons = new Set();

    for (const file of files) {
        if (file.endsWith("icons.ts")) continue;

        const content = readFileSync(file, "utf-8");
        const icons = extractIconNames(content);

        for (const icon of icons) {
            allIcons.add(icon);
        }
    }

    console.log(`🎨 Discovered ${allIcons.size} unique icons:\n`);

    const iconsBySet = {};
    for (const icon of allIcons) {
        const [prefix] = icon.split(":");
        if (!iconsBySet[prefix]) {
            iconsBySet[prefix] = [];
        }
        iconsBySet[prefix].push(icon);
    }

    for (const [prefix, icons] of Object.entries(iconsBySet)) {
        console.log(`   ${prefix}: ${icons.length} icons`);
    }
    console.log("");

    const iconsMap = new Map();
    let successCount = 0;
    let failCount = 0;

    for (const iconName of allIcons) {
        const svg = await getIconSvg(iconName);
        if (svg) {
            iconsMap.set(iconName, svg);
            successCount++;
        } else {
            failCount++;
        }
    }

    console.log(`✅ Successfully loaded ${successCount} icons`);
    if (failCount > 0) {
        console.log(`❌ Failed ${failCount} icons`);
    }

    // Generate output files (run all outputs through prettier: CI's format:check compares generated artifacts byte-for-byte)
    const iconsFileRaw = generateIconsFile(iconsMap);

    // Generate sprite (public/icons.svg) + manifest (sprite.ts)
    const { sprite, manifest, inlineOnly } = buildSprite(iconsMap);
    const version = createHash("sha256").update(sprite).digest("hex").slice(0, 8);
    const manifestRaw = generateSpriteManifest(manifest, version, inlineOnly);

    const targets = [
        { file: OUTPUT_FILE, raw: iconsFileRaw, prettier: true },
        { file: SPRITE_FILE, raw: sprite, prettier: false },
        { file: MANIFEST_FILE, raw: manifestRaw, prettier: true },
    ];

    /* ── --check: compare only, no disk writes ──────────────────────────────────────────
     *
     * Why it exists: `--build-pages-baseline.mjs` directly spawns `astro build`, bypassing
     * `pnpm build`'s `fetch:all`, so the visual gate uses the generated icon artifacts **committed in the repo**.
     * Only upgrading `@iconify-json/*` without rerunning the generator makes CI and production silently diverge:
     * The gate is green (comparison uses the old icon's old baseline), but the live site has the new icon.
     *
     * The criterion is "re-render using the current iconify data in node_modules and match the on-disk output byte-for-byte".
     * Any mismatch means the generated artifact is stale; run `pnpm run icons`.
     */
    if (CHECK) {
        const stale = [];
        for (const t of targets) {
            const expected = t.prettier ? await formatInMemory(t.raw, t.file) : t.raw;
            const actual = existsSync(t.file) ? readFileSync(t.file, "utf-8") : null;
            if (actual === null) {
                stale.push({ file: t.file, reason: "File missing" });
            } else if (actual !== expected) {
                // Give a locatable summary: context around the first mismatch + both lengths.
                let i = 0;
                const min = Math.min(actual.length, expected.length);
                while (i < min && actual[i] === expected[i]) i++;
                stale.push({
                    file: t.file,
                    reason: `First diff at char ${i} character`,
                    actualLen: actual.length,
                    expectedLen: expected.length,
                    ctxActual: actual.slice(Math.max(0, i - 40), i + 40).replace(/\n/g, "⏎"),
                    ctxExpected: expected.slice(Math.max(0, i - 40), i + 40).replace(/\n/g, "⏎"),
                });
            }
        }

        const rel = (f) => path.relative(ROOT_DIR, f);
        if (stale.length === 0) {
            console.log(`PASS Icon artifacts match @iconify-json data (${targets.length} files)`);
            console.log(`\n1/1 PASS ✅`);
            process.exitCode = 0;
        } else {
            console.log(
                `FAIL Icon artifacts mismatch @iconify-json data (${stale.length}/${targets.length} files stale)`,
            );
            for (const s of stale) {
                console.log(`     ${rel(s.file)} — ${s.reason}`);
                if (s.actualLen !== undefined) {
                    console.log(
                        `       Disk ${s.actualLen} chars / regenerate ${s.expectedLen} character`,
                    );
                    console.log(`       Disk:...${s.ctxActual}…`);
                    console.log(`       Expected:...${s.ctxExpected}…`);
                }
            }
            console.log(`\n Fix: pnpm run icons`);
            console.log(
                `  Reason: package.json @iconify-json/* version changed, or generator logic changed,`,
            );
            console.log(
                `        But public/icons.svg / Icons/index.ts / Icons/sprite.ts didn't rerun.`,
            );
            console.log(
                `        ci.yml visual job runs build-pages-baseline.mjs directly invoking astro build,`,
            );
            console.log(
                `        bypassing fetch:all, so visual baseline compares **old** icons — won't turn red.`,
            );
            console.log(`\n0/1 PASS ❌`);
            process.exitCode = 1;
        }
        return;
    }

    const output = await format(iconsFileRaw, OUTPUT_FILE);
    writeFileSync(OUTPUT_FILE, output, "utf-8");

    console.log(`\n📑 Generated: ${OUTPUT_FILE}`);
    console.log(`📦 File size: ${(Buffer.byteLength(output, "utf-8") / 1024).toFixed(2)} KB\n`);

    writeFileSync(SPRITE_FILE, sprite, "utf-8");
    writeFileSync(MANIFEST_FILE, await format(manifestRaw, MANIFEST_FILE), "utf-8");

    console.log(`🧩 sprite: ${SPRITE_FILE} (${Object.keys(manifest).length} icons, v=${version})`);
    console.log(
        `   gzipped ${(gzipSync(Buffer.from(sprite, "utf-8"), { level: 9 }).length / 1024).toFixed(2)} KB`,
    );
    if (inlineOnly.length > 0) {
        console.log(
            `   ⚠️ Keep inline (icons include url(#)/href(#) references, cross-document <use> can't resolve): ${inlineOnly.join(", ")}`,
        );
    }
    console.log(`📑 Generated: ${MANIFEST_FILE}\n`);
}

main().catch((err) => {
    // Don't just call console.error: uncaught exceptions are swallowed, and the process still exits with 0,
    // so the gate reports green without finishing.
    console.error(err);
    process.exitCode = 1;
});
