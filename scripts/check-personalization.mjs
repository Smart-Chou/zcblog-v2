#!/usr/bin/env node
/**
 * check-personalization.mjs — remove personal gate.
 *
 * Scan repo for personal identifiers (domain / nickname / email / user ID etc.):
 *  --mode=personal (default): matches allowed only in allowlisted files; any new leak fails
 *  --mode=theme: Any hit fails (except npm identity and LICENSE/NOTICE/package.json attribution in the published package, and root README;
 *  `smart-chou`=dist: scan "site artifacts / overlay source dirs", only identity strings (nickname, personal domain),
 *  --mode=dist: Scan 'site artifacts / overlay source directory', only match identity strings (nickname, personal domain),
 *  for these demo.yml, matched line numbers printed separately. Used for `@marxchou/dogeared-*` demo drift gate.
 * npm package name is not identity=R-50: scan specified directory instead of current repo (used to gate generated snapshots)
 *  --dir=<path>: scan the specified directory instead of the current repository (used to gate generated snapshots)
 *
 *  Usage:
 *  node scripts/check-personalization.mjs # Personal repo self-check
 *   node scripts/check-personalization.mjs --mode=theme --dir=/tmp/dogeared
 *   node scripts/check-personalization.mjs --mode=dist --dir=/tmp/demo/dist
 */

import { execSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const SELF = "scripts/check-personalization.mjs";
const MODE = process.argv.find((a) => a.startsWith("--mode="))?.split("=")[1] ?? "personal";
if (!["personal", "theme", "dist"].includes(MODE)) {
    console.error(`✗ Unknown mode: ${MODE} (expected personal / theme / dist)`);
    process.exit(2);
}
const DIR = process.argv.find((a) => a.startsWith("--dir="))?.split("=")[1] ?? null;
const ROOT = DIR ? path.resolve(DIR) : process.cwd();
if (MODE === "dist" && !DIR) {
    console.error("✗ --mode=dist requires --dir=<dist or overlay directory>");
    process.exit(2);
}

// Personal identity mode: split and concatenate to avoid script scanning itself
const P = (...parts) => new RegExp(parts.join(""), "i");
const PATTERNS = [
    P("marx", "chou"),
    P("mif", "sh"),
    P("z1853838", "3923"),
    P("zc", "ily"),
    P("1246", "668"),
    P("chow", "cong"),
];

/** Additional prohibited legacy accounts, legacy brands, and legacy design names in theme mode. */
const THEME_EXTRA_PATTERNS = [
    P("Smart", "-Chou"),
    P("Marx", "'s Blog"),
    P("marx", "_s_blog"),
    P("dogeared", "-v2"),
    /周聪/,
];

/**
 * Identity string in dist mode: case-sensitive, exactly same caliber as the original grep line in `demo.yml`
 * (Nickname MarxChou / nickname abbreviation MIFSH / personal domain mcc.im).
 * npm package name `@marxchou/dogeared-*` are all lowercase, so they won't be treated as site identity.
 */
const DIST_PATTERNS = [
    new RegExp("MIF" + "SH"),
    new RegExp("mcc" + "\\." + "im"),
    new RegExp("Marx" + "Chou"),
];
/** Package name identifiers allowed in dist mode, only counted (`@marxchou/` scope). */
const DIST_PACKAGE_IDENTITY = new RegExp("@" + "marx" + "chou/", "i");

/** Published package identities allowed to retain in theme mode (including source-escaped forms, URL encoding, and npm pack artifact names). */
const THEME_PACKAGE_IDENTITY = new RegExp(
    "@" +
        "marx" +
        "chou" +
        "(?:\\\\?\\/|%2F)dogeared-[a-z0-9*._-]*|" +
        "marx" +
        "chou" +
        "-dogeared-[a-z0-9*._-]*",
    "gi",
);

/** Public repo slug (lowercase) allowed in theme mode; `Smart-Chou` still blocked by legacy account rule. */
const THEME_REPO_IDENTITY = /\bsmart-chou\b/g;

// personal mode whitelist (these files expected to contain personal values)
const ALLOWLIST = [
    "src/config/",
    "src/content/pages/",
    "src/data/",
    ".claude/DESIGN.md",
    ".claude/PRODUCT.md",
    "README.md",
    "LICENSE",
    "package.json",
    ".github/workflows/deploy.yml",
    "theme-template/",
    "scripts/snapshot-theme.mjs",
];

const isAllowed = (file) =>
    ALLOWLIST.some((p) => (p.endsWith("/") ? file.startsWith(p) : file === p));

const SKIP_DIR_NAMES = [
    "node_modules",
    ".git",
    "dist",
    ".astro",
    ".vite-cache",
    "test-results",
    "playwright-report",
    "_articles",
    "theme-snapshot",
];

function fromGit() {
    return execSync("git ls-files", { encoding: "utf8" }).split("\n").filter(Boolean);
}

function fromWalk(dir, out = []) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (SKIP_DIR_NAMES.includes(e.name)) continue;
        if (e.name === ".env" || (e.name.startsWith(".env.") && e.name !== ".env.example"))
            continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) fromWalk(p, out);
        else out.push(p);
    }
    return out;
}

// files: posix paths relative to ROOT
let files;
if (DIR) {
    files = fromWalk(ROOT).map((p) => path.relative(ROOT, p).split(path.sep).join("/"));
} else {
    try {
        files = fromGit();
    } catch {
        files = fromWalk(process.cwd()).map((p) =>
            path.relative(process.cwd(), p).split(path.sep).join("/"),
        );
    }
}

const hits = [];
const packageIdentityHits = [];
const activePatterns =
    MODE === "dist"
        ? DIST_PATTERNS
        : MODE === "theme"
          ? [...PATTERNS, ...THEME_EXTRA_PATTERNS]
          : PATTERNS;
for (const file of files) {
    if (file === SELF) continue;
    let text;
    try {
        const abs = path.join(ROOT, file);
        if (!statSync(abs).isFile()) continue;
        text = readFileSync(abs, "utf8");
    } catch {
        continue;
    }
    if (text.includes("\u0000")) continue; // Skip binary files
    text.split("\n").forEach((line, i) => {
        const probe =
            MODE === "theme"
                ? line.replace(THEME_PACKAGE_IDENTITY, "").replace(THEME_REPO_IDENTITY, "")
                : line;
        if (activePatterns.some((re) => re.test(probe))) {
            hits.push({ file, line: i + 1, text: line.trim().slice(0, 160) });
        } else if (
            MODE === "dist" ? DIST_PACKAGE_IDENTITY.test(line) : MODE === "theme" && probe !== line
        ) {
            packageIdentityHits.push({ file, line: i + 1 });
        }
    });
}

// Attribution files allowed to retain in theme mode (author acknowledgments / License / package metadata)
const THEME_ATTRIBUTION_BASENAMES = new Set(["LICENSE", "NOTICE", "package.json"]);
const isThemeAttribution = (file) =>
    file === "README.md" || THEME_ATTRIBUTION_BASENAMES.has(path.posix.basename(file));

const leaked =
    MODE === "theme"
        ? hits.filter((h) => !isThemeAttribution(h.file))
        : MODE === "dist"
          ? hits
          : hits.filter((h) => !isAllowed(h.file));

if (MODE === "dist") {
    console.log(
        `[check-personalization:dist] scanned ${files.length} files | identity hits ${leaked.length}` +
            ` | allowed package identity (${DIST_PACKAGE_IDENTITY.source}) on ${packageIdentityHits.length} lines`,
    );
    for (const h of leaked) console.log(`  ${h.file}:${h.line}  ${h.text}`);
    if (leaked.length > 0) {
        console.error(
            `\n❌ ${leaked.length} site identity strings remain in artifacts/overlay (R-50)`,
        );
        process.exit(1);
    }
    console.log(
        `RESULT PASS  scanned=${files.length} identity_hits=0 package_identity_lines=${packageIdentityHits.length}`,
    );
    process.exit(0);
}

console.log(
    `[check-personalization:${MODE}] scanned ${files.length} files | ${hits.length} hits, ${leaked.length} outside allowlist` +
        (MODE === "theme"
            ? ` | allowed package identity on ${packageIdentityHits.length} lines`
            : ""),
);
for (const h of leaked) console.log(`  ${h.file}:${h.line}  ${h.text}`);

if (leaked.length > 0) {
    console.error(`\n❌ Found ${leaked.length} personal identifiers outside the allowlist`);
    process.exit(1);
}
console.log("✅ Gate passed: zero personal identifiers outside the allowlist");
