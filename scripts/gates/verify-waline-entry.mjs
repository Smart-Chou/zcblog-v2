#!/usr/bin/env node
/**
 * `@waline/client` entry-point and component prohibition gate: sites may only use comment and view-count entry points, because the default `.` and `./full` entries also export list / latest-comments components.
 * Allows only the six allowlisted specifiers (after stripping `?query`/`#hash`), bans the component names (incl. `Waline.X` / `waline["X"]`) and CDN script tags; scans source files only, never `dist` (its bundle still contains upstream component code). Usage: `node scripts/gates/verify-waline-entry.mjs [--root <dir>]`; exit 0 = PASS, 1 = violation or bad args; summary line `RESULT PASS  files=N violations=0` is what CI greps.
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* ───────────────────────── Parameters ───────────────────────── */

const argv = process.argv.slice(2);
const scriptRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function parseArgs(args) {
    let root = null;
    for (let i = 0; i < args.length; i += 1) {
        const token = args[i];
        if (token === "--root") {
            const value = args[i + 1];
            if (!value || value.startsWith("--")) return { error: `--root missing <dir>` };
            root = value;
            i += 1;
            continue;
        }
        return { error: `unsupported argument:${token}(only accepts --root <dir>)` };
    }
    return { root };
}

const parsed = parseArgs(argv);
if (parsed.error) {
    console.error(`✗ ${parsed.error}`);
    console.log("RESULT FAIL files=0 violations=0 (arg error)");
    process.exit(1);
}
const repoRoot = path.resolve(parsed.root ?? scriptRoot);
if (!existsSync(repoRoot) || !statSync(repoRoot).isDirectory()) {
    console.error(`✗ root does not exist or is not a directory:${repoRoot}`);
    console.log("RESULT FAIL files=0 violations=0 (root unavailable, refuse empty pass)");
    process.exit(1);
}

/* ───────────────────────── Constants ───────────────────────── */

const SELF_REL = "scripts/gates/verify-waline-entry.mjs";
const SCAN_DIRS = ["src", "e2e", "scripts", "packages", "theme-template", "apps"];
const SCAN_FILES = ["astro.config.mjs"];
const SOURCE_EXT = /\.(astro|ts|tsx|js|mjs|cjs|html)$/;
const SCRIPT_TAG_EXT = /\.(astro|html)$/;
const SKIP_DIRS = new Set([
    "node_modules",
    "dist",
    ".git",
    ".astro",
    ".vite-cache",
    "test-results",
    "playwright-report",
    ".wrangler",
]);

// Split and concatenate segments so the scan does not match the script itself (same approach as scripts/check-personalization.mjs)
const WALINE_SCOPE = "@waline/" + "client";
const ALLOWED_SPECIFIERS = new Set([
    WALINE_SCOPE,
    WALINE_SCOPE + "/pageview",
    WALINE_SCOPE + "/waline.css",
    WALINE_SCOPE + "/waline-meta.css",
    WALINE_SCOPE + "/style",
    WALINE_SCOPE + "/meta",
]);
const BANNED_IDENTIFIER_RE = new RegExp(
    "\\b(?:" +
        ["User" + "List", "Recent" + "Comments", "user" + "List", "recent" + "Comments"].join("|") +
        ")\\b",
    "g",
);

const SPECIFIER_PATTERNS = [
    /\bfrom\s*(['"])([^'"\n]+)\1/g,
    /\bimport\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g,
    /\bimport\s+(['"])([^'"\n]+)\1/g,
    /\bdeclare\s+module\s+(['"])([^'"\n]+)\1/g,
    /\brequire\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g,
];
const SCRIPT_TAG_RE = /<script\b([^>]*)>/gi;
const SRC_ATTR_RE = /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i;

/* ───────────────────────── Tools ───────────────────────── */

const toPosix = (p) => p.split(path.sep).join("/");
const rel = (p) => toPosix(path.relative(repoRoot, p));

function walk(dir, out) {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        let isDir = entry.isDirectory();
        let isFile = entry.isFile();
        if (entry.isSymbolicLink()) {
            // Follow file symlinks only (e.g. src/components/UI/Badge.astro → packages/ui/src/Badge.astro);
            // Do not follow directory symlinks to avoid looping back into node_modules or forming cycles.
            const target = statSync(full);
            isDir = target.isDirectory();
            isFile = target.isFile();
            if (isDir) continue;
        }
        if (isDir) {
            if (SKIP_DIRS.has(entry.name)) continue;
            walk(full, out);
        } else if (isFile && SOURCE_EXT.test(entry.name)) {
            out.push(full);
        }
    }
}

function collectFiles() {
    const out = [];
    for (const dir of SCAN_DIRS) walk(path.join(repoRoot, dir), out);
    for (const file of SCAN_FILES) {
        const full = path.join(repoRoot, file);
        if (existsSync(full) && statSync(full).isFile()) out.push(full);
    }
    return [...new Set(out)].sort().filter((file) => rel(file) !== SELF_REL);
}

function buildLineIndex(text) {
    const starts = [0];
    for (let i = 0; i < text.length; i += 1) {
        if (text.charCodeAt(i) === 10) starts.push(i + 1);
    }
    return (index) => {
        let lo = 0;
        let hi = starts.length - 1;
        while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (starts[mid] <= index) lo = mid;
            else hi = mid - 1;
        }
        return lo + 1;
    };
}

function checkSpecifiers(text, lineAt, violations, relPath) {
    const seen = new Set();
    for (const pattern of SPECIFIER_PATTERNS) {
        pattern.lastIndex = 0;
        let match;
        while ((match = pattern.exec(text)) !== null) {
            const raw = match[2];
            const base = raw.split(/[?#]/, 1)[0];
            const isWaline = base === WALINE_SCOPE || base.startsWith(WALINE_SCOPE + "/");
            if (!isWaline) continue;
            if (ALLOWED_SPECIFIERS.has(base)) continue;
            const key = `${match.index}:${raw}`;
            if (seen.has(key)) continue;
            seen.add(key);
            violations.push({
                file: relPath,
                line: lineAt(match.index),
                message: `Forbidden @waline/client entry "${raw}" (only allow ${[...ALLOWED_SPECIFIERS].map((s) => `"${s}"`).join(" / ")})`,
            });
        }
    }
}

function checkIdentifiers(text, lineAt, violations, relPath) {
    const seen = new Set();
    BANNED_IDENTIFIER_RE.lastIndex = 0;
    let match;
    while ((match = BANNED_IDENTIFIER_RE.exec(text)) !== null) {
        const line = lineAt(match.index);
        const key = `${line}:${match[0]}`;
        if (seen.has(key)) continue;
        seen.add(key);
        violations.push({
            file: relPath,
            line,
            message: `Forbidden Waline component identifier "${match[0]}"`,
        });
    }
}

function checkScriptTags(text, lineAt, violations, relPath) {
    SCRIPT_TAG_RE.lastIndex = 0;
    let match;
    while ((match = SCRIPT_TAG_RE.exec(text)) !== null) {
        const attrs = match[1];
        const srcMatch = SRC_ATTR_RE.exec(attrs);
        if (!srcMatch) continue;
        const src = srcMatch[1] ?? srcMatch[2] ?? srcMatch[3] ?? "";
        const pathname = src.split(/[?#]/, 1)[0].toLowerCase();
        if (!pathname.includes("waline") || !/\.m?js$/.test(pathname)) continue;
        violations.push({
            file: relPath,
            line: lineAt(match.index),
            message: `Forbidden to import Waline client via <script src>:"${src}"`,
        });
    }
}

/* ───────────────────────── Main Flow ───────────────────────── */

const files = collectFiles();
const violations = [];

for (const file of files) {
    const relPath = rel(file);
    const text = readFileSync(file, "utf8");
    const lineAt = buildLineIndex(text);
    checkSpecifiers(text, lineAt, violations, relPath);
    checkIdentifiers(text, lineAt, violations, relPath);
    if (SCRIPT_TAG_EXT.test(relPath)) checkScriptTags(text, lineAt, violations, relPath);
}

violations.sort(
    (a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.message.localeCompare(b.message),
);

console.log(
    "Waline entry disable gate (@waline/client whitelisted entry · deny list / latest comments component)",
);
console.log(`root: ${repoRoot}`);
console.log(`Scanning files: ${files.length}`);
console.log("");
if (violations.length > 0) {
    for (const violation of violations) {
        console.log(`${violation.file}:${violation.line}  ${violation.message}`);
    }
    console.log("");
    console.log(`RESULT FAIL  files=${files.length} violations=${violations.length}`);
    process.exit(1);
}
console.log(`RESULT PASS  files=${files.length} violations=0`);
process.exit(0);
