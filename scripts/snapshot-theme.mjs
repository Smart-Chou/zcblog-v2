#!/usr/bin/env node
/**
 * snapshot-theme.mjs — Generate dogeared theme snapshot from personal repo
 *
 * Three steps:
 *  2) Apply theme-template/ overlay (placeholder config, sample data, demo content, theme README, common workflows)
 *  3) Text replacement (brand strings, i18n site copy) → de-personalization gate (theme mode, any leak fails)
 *   3) Text replacement (brand strings, i18n site copy) → Remove personalization access control (theme mode, any leak results in failure)
 *
 *  Usage:
 *   node scripts/snapshot-theme.mjs --out ../dogeared [--force]
 *   pnpm snapshot:theme -- --out ../dogeared
 */

import { execFileSync } from "node:child_process";
import {
    copyFileSync,
    cpSync,
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    rmSync,
    statSync,
    writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const TEMPLATE_DIR = "theme-template";

const args = process.argv.slice(2);
const argValue = (name) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : null;
};
const OUT = path.resolve(process.cwd(), argValue("out") ?? path.join(ROOT, "..", "dogeared"));
const FORCE = args.includes("--force");

// ---------- Exclusion rules (POSIX paths relative to repository root) ----------
const EXCLUDED_DIR_NAMES = new Set([
    ".git",
    "node_modules",
    "dist",
    ".astro",
    ".vite-cache",
    "test-results",
    "playwright-report",
    "theme-snapshot",
    "_articles",
    "tasks",
    ".claude",
    ".superpowers",
    ".codegraph",
    ".impeccable",
    TEMPLATE_DIR,
]);
const EXCLUDED_PATHS = [
    "README.md", // Local env vars
    ".env", // Personal-repo-only content sync check
    "scripts/check-content-sync.py", // Personal-repo gate tools (not needed in snapshot)
    "scripts/check-personalization.mjs", // This script itself
    "scripts/snapshot-theme.mjs", // Build-time generated
    "public/pagefind", // Personal content images
    "public/images", // Personal QR code directory
    "public/qr", // Article covers (personal assets)
    "src/assets/coverimage", // Article fonts (personal assets)
    "src/assets/fonts", // Article font (personal asset)
];
// Article index: keep only functional demo posts; exclude personal posts from snapshot
const ARTICLE_KEEP = new Set(["blog-feature-demo.md"]);

const isExcluded = (rel, isDir) => {
    const base = path.posix.basename(rel);
    if (base === ".DS_Store") return true;
    // Site verification files (IndexNow key / Bing / Google / Baidu verification, etc.): site owner exclusive; theme users must create their own
    if (
        rel.startsWith("public/") &&
        (/\.txt$/i.test(base) ||
            /^(BingSiteAuth\.xml|google[0-9a-z]+\.html|baidu_verify_.+\.html)$/i.test(base))
    )
        return true;
    // public/assets: include only rss/ (preview stylesheet, shipped with theme); exclude the rest (e.g., note/ personal content images).
    // Note: cannot place public/assets entirely in EXCLUDED_PATHS — parent directory excluded prevents descent; child exceptions cannot take effect.
    if (rel.startsWith("public/assets/") && !rel.startsWith("public/assets/rss")) return true;
    if (!isDir) {
        if (rel === ".env" || (rel.startsWith(".env.") && rel !== ".env.example")) return true;
        if (rel.startsWith("src/content/article/")) return !ARTICLE_KEEP.has(base);
        if (rel.startsWith("src/content/pages/")) return true; // Provided by theme-template as generic pages
        if (rel.startsWith("src/assets/qr/")) return true; // Placeholder images provided by theme-template
        if (rel.startsWith("src/data/") && !rel.startsWith("src/data/i18n/")) return true; // Sample data provided by theme-template
    }
    for (const e of EXCLUDED_PATHS) {
        if (rel === e || rel.startsWith(e + "/")) return true;
    }
    const segs = rel.split("/");
    if (segs.some((s) => EXCLUDED_DIR_NAMES.has(s))) return true;
    // Post illustration directory (src/assets/<slug>-illustrations/)
    if (
        segs[0] === "src" &&
        segs[1] === "assets" &&
        segs.length >= 3 &&
        segs[2].endsWith("-illustrations")
    )
        return true;
    return false;
};

// ---------- 1) Copy repository tree ----------
const relPosix = (p) => path.relative(ROOT, p).split(path.sep).join("/");

console.log(`📦 Theme snapshot target:${OUT}`);
if (existsSync(OUT) && readdirSync(OUT).length > 0) {
    if (!FORCE) {
        console.error(
            "❌ Target directory exists and is not empty. Use --force to overwrite, or specify another --out.",
        );
        process.exit(1);
    }
    rmSync(OUT, { recursive: true, force: true });
    console.log("   (--force: old directory cleared)");
}

cpSync(ROOT, OUT, {
    recursive: true,
    filter: (src) => {
        if (src === ROOT) return true;
        const rel = relPosix(src);
        return !isExcluded(rel, statSync(src).isDirectory());
    },
});
console.log("✅ Repository tree copied (personal assets / data / local files excluded)");

// ---------- 2) Apply theme-template overlay ----------
function copyTemplate(dir, relBase = "") {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
        const rel = relBase ? `${relBase}/${e.name}` : e.name;
        const from = path.join(dir, e.name);
        const to = path.join(OUT, rel);
        if (e.isDirectory()) {
            copyTemplate(from, rel);
        } else {
            mkdirSync(path.dirname(to), { recursive: true });
            copyFileSync(from, to);
        }
    }
}
copyTemplate(path.join(ROOT, TEMPLATE_DIR));
console.log(`✅ Template overlay applied (${TEMPLATE_DIR}/ → snapshot root)`);

// ---------- 3) Text replacement ----------
const SUBSTITUTIONS = [
    // Brand strings (only files confirmed to contain solely brand name)
    { file: "src/content/article/blog-feature-demo.md", from: /zcblog/g, to: "dogeared" },
    { file: "scripts/fetch-douban.mjs", from: /zcblog/g, to: "dogeared" },
    { file: "scripts/fetch-friends.mjs", from: /zcblog/g, to: "dogeared" },
    { file: "scripts/fetch-bangumi.mjs", from: /zcblog/g, to: "dogeared" },
    { file: "scripts/link-check.mjs", from: /zcblog/g, to: "dogeared" },
    { file: "src/styles/markdown-extend.css", from: /zcblog/g, to: "dogeared" },
    { file: "src/utils/git-date.ts", from: /zcblog-articles/g, to: "my-blog-articles" },
    // i18n site copy (zh)
    { file: "src/data/i18n/zh.json", from: /"title": "Marx's Blog"/g, to: '"title": "Dogeared"' },
    {
        file: "src/data/i18n/zh.json",
        from: /"subtitle": "这里没有答案，但有同路人。"/g,
        to: '"subtitle": "Write your thoughts, fold this corner."',
    },
    {
        file: "src/data/i18n/zh.json",
        from: /"description": "MarxChou 的个人博客。非科班独立开发者，记录工具调研、踩坑解法、想法验证与收入数据。"/g,
        to: '"description": "Demo site for the Dogeared theme: recording tools, tutorials, and ideas."',
    },
    {
        file: "src/data/i18n/zh.json",
        from: /"coverImageAlt": "Marx's Blog Cover"/g,
        to: '"coverImageAlt": "Dogeared Cover"',
    },
    // i18n site copy (en)
    { file: "src/data/i18n/en.json", from: /"title": "Marx's Blog"/g, to: '"title": "Dogeared"' },
    {
        file: "src/data/i18n/en.json",
        from: /"subtitle": "No answers here, just fellow travelers."/g,
        to: '"subtitle": "Write it down, fold the corner."',
    },
    {
        file: "src/data/i18n/en.json",
        from: /"description": "Personal blog of MarxChou — a non-CS indie developer in Shenzhen, building SaaS products from scratch with AI-assisted coding. Documenting tool explorations, pitfalls, idea validation, and revenue data."/g,
        to: '"description": "Demo site for Dogeared — notes on tools, tutorials, and ideas."',
    },
    {
        file: "src/data/i18n/en.json",
        from: /"coverImageAlt": "Marx's Blog Cover"/g,
        to: '"coverImageAlt": "Dogeared Cover"',
    },
];

let totalSubs = 0;
for (const { file, from, to } of SUBSTITUTIONS) {
    const target = path.join(OUT, file);
    if (!existsSync(target)) {
        console.warn(`⚠️ Replacement skipped (file does not exist):${file}`);
        continue;
    }
    const before = readFileSync(target, "utf8");
    const matches = before.match(from)?.length ?? 0;
    if (matches === 0) {
        console.warn(`⚠️ Replacement missed (may have drifted, please check):${file}`);
        continue;
    }
    writeFileSync(target, before.replace(from, to));
    totalSubs += matches;
}
console.log(`✅ Text replacement complete (${totalSubs} occurrences)`);

// ---------- 4) De-personalization gate ----------
console.log("\n🔎 Running de-personalization gate (theme mode)...");
try {
    execFileSync(
        process.execPath,
        [path.join(ROOT, "scripts/check-personalization.mjs"), "--mode=theme", `--dir=${OUT}`],
        { stdio: "inherit" },
    );
} catch {
    console.error(
        "\n❌ Gate failed: personal identifiers present in snapshot (see output above). Snapshot retained for investigation.",
    );
    process.exit(1);
}

// ---------- Summary ----------
function countFiles(dir, out = []) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.name === "node_modules" || e.name === ".git") continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) countFiles(p, out);
        else out.push(p);
    }
    return out;
}
const fileCount = countFiles(OUT).length;
console.log(`\n🎉 Theme snapshot generation complete`);
console.log(`   Directory:${OUT}`);
console.log(`   File count:${fileCount}`);
console.log("\nNext (during Phase 5 provisioning):");
console.log(`   cd ${OUT}`);
console.log("   pnpm install && pnpm build # independent build verification");
console.log("   git init && git add -A && git commit -m 'chore: init dogeared'");
