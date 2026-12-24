#!/usr/bin/env node
/**
 * verify-package-boundary.mjs — M3-1 package boundary gate
 *
 * Turn the four prohibitions (B1–B4) for `docs/governance/21-m3-plan.md` §3.4 from docs into runnable criteria,
 * plus W0 (skeleton prerequisite): workspace declaration, three package manifests and version lockstep.
 *
 *  W0 workspace skeleton: `pnpm-workspace.yaml` has `packages:`; all three package dirs are members;
 *  `package.json` name / version (lockstep with theme) / publish status compliant
 *  (tokens/og-image publishable + publishConfig.access=public; ui stays private).
 *  B1 No `~/` alias imports inside packages (packages cannot reverse-read site code).
 *  B2 No site identity strings inside packages (author name / personal domain / account ID / analytics site ID).
 * Sole exemption: package's own npm name (`@marxchou/dogeared-*`, appearing in README install example
 *  is package identity, not site identity; other author names still caught).
 *  B3 Packages must not declare dependencies outside whitelist; internal cross-refs must be `workspace:*`.
 *  B4 Site private data must not enter packages: `src/data`, `src/config`, `src/assets/qr`,
 *  `public/assets/note` (sample 10) per-file sha256; any hit inside package = FAIL.
 *
 * Usage
 *  node scripts/gates/verify-package-boundary.mjs # validate
 *  node scripts/gates/verify-package-boundary.mjs --root <dir> # run on temp copy (negative test)
 *
 * Exit codes: 0 = all PASS; 1 = any violation.
 * Summary line fixed as `RESULT PASS  packages=N violations=0`, for CI / card acceptance grep.
 */

import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* ───────────────────────── Parameters & Constants ───────────────────────── */

const argv = process.argv.slice(2);
const argValue = (name) => {
    const index = argv.indexOf(name);
    return index >= 0 ? argv[index + 1] : undefined;
};
const scriptRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const repoRoot = path.resolve(argValue("--root") ?? scriptRoot);
const rel = (p) => path.relative(repoRoot, p) || ".";

/** Three packages: dir name → expected package.json name. M3 §3.1–§3.3 frozen. */
const REQUIRED = new Map([
    ["tokens", "@marxchou/dogeared-tokens"],
    ["ui", "@marxchou/dogeared-ui"],
    ["og-image", "@marxchou/dogeared-og-image"],
]);

/** Publish manifest (D-0120 → D-0139): all three packages published from M5-8. */
const RELEASE_PACKAGES = new Set(["tokens", "ui", "og-image"]);

/**
 * B3 whitelist: dependency directions from §3.4 (tokens leaf zero deps; ui only astro as peer;
 * og-image only allows satori/sharp for images + astro as peer, and must not depend on tokens/ui).
 */
const DEP_WHITELIST = {
    tokens: {
        dependencies: [],
        devDependencies: [],
        peerDependencies: [],
        optionalDependencies: [],
    },
    ui: {
        dependencies: [],
        devDependencies: [],
        peerDependencies: ["astro"],
        optionalDependencies: [],
    },
    "og-image": {
        dependencies: ["satori", "sharp"],
        devDependencies: [],
        peerDependencies: ["astro"],
        optionalDependencies: [],
    },
};
const DEP_FIELDS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];

/**
 * B2 site identity strings (consistent with scripts/check-personalization.mjs scope + umami site id).
 * Segment stitching: avoid export sanitization rewriting literals into placeholder values, causing gate false positives on legitimate placeholders.
 */
const IDENTITY_PATTERNS = [
    { id: "author", re: new RegExp("marx" + "chou", "i") },
    { id: "domain", re: new RegExp("mcc" + "\\." + "im", "i") },
    { id: "account", re: new RegExp("zc" + "ily", "i") },
    { id: "analytics", re: new RegExp("73" + "b29141", "i") },
];

/** B4 site private data sources (relative to repo root). Array = whole dir; number = sample first N (path-sorted). */
const PRIVATE_SOURCES = [
    { dir: "src/data", sample: 0, note: "entire directory" },
    { dir: "src/config", sample: 0, note: "entire directory" },
    { dir: "src/assets/qr", sample: 0, note: "entire directory" },
    { dir: "public/assets/note", sample: 10, note: "sample 10" },
];
/** B4 path prohibition: packages must not contain these dirs (home of site private data). */
const FORBIDDEN_DIR_SUFFIXES = ["src/data", "src/config", "public/assets/note", "src/assets/qr"];

const SKIP_DIRS = new Set([
    "node_modules",
    "dist",
    ".git",
    ".astro",
    ".vite-cache",
    "test-results",
    "playwright-report",
]);
const TEXT_EXT = /\.(astro|ts|tsx|js|mjs|cjs|json|css|md|yaml|yml|txt)$/;

/* ───────────────────────── Tools ───────────────────────── */

function walk(dir, out = []) {
    if (!existsSync(dir)) return out;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
            if (SKIP_DIRS.has(entry.name)) continue;
            walk(path.join(dir, entry.name), out);
        } else {
            out.push(path.join(dir, entry.name));
        }
    }
    return out;
}

const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

/** Parse only the `packages:` block sequence; no yaml dependency (repo has no direct yaml dep). */
function parseWorkspaceMembers(text) {
    const lines = text.split(/\r?\n/);
    const start = lines.findIndex((line) => /^packages\s*:/.test(line));
    if (start < 0)
        return {
            ok: false,
            reason: "`packages:` field missing (repo still single-package)",
            globs: [],
        };
    if (lines[start].replace(/^packages\s*:/, "").trim())
        return {
            ok: false,
            reason: "`packages:` uses inline array, criteria script only accepts block sequence",
            globs: [],
        };

    const globs = [];
    for (let i = start + 1; i < lines.length; i++) {
        const line = lines[i];
        if (!line.trim()) continue;
        if (/^\S/.test(line)) break; // Next top-level key
        const match = /^\s+-\s+(.+)$/.exec(line);
        if (!match) continue;
        globs.push(
            match[1]
                .replace(/\s+#.*$/, "")
                .replace(/^["']|["']$/g, "")
                .trim(),
        );
    }
    if (!globs.length) return { ok: false, reason: "`packages:` empty", globs: [] };
    return { ok: true, globs };
}

/** Only support `<dir>/*`: explicitly reject other forms to avoid "looks supported but not expanded". */
function expandGlob(glob) {
    const match = /^([^"']*?)\/\*$/.exec(glob);
    if (!match) return { ok: false, dirs: [], glob };
    const base = match[1];
    const abs = path.join(repoRoot, base);
    if (!existsSync(abs) || !statSync(abs).isDirectory()) return { ok: true, dirs: [], glob, base };
    const dirs = readdirSync(abs, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .filter((entry) => existsSync(path.join(abs, entry.name, "package.json")))
        .map((entry) => path.join(base, entry.name))
        .sort();
    return { ok: true, dirs, glob, base };
}

function readJson(file) {
    try {
        return { ok: true, value: JSON.parse(readFileSync(file, "utf8")) };
    } catch (error) {
        return { ok: false, error: String(error.message ?? error) };
    }
}

/* ───────────────────────── W0 Skeleton ───────────────────────── */

const checks = [];
const addCheck = (id, title, problems) => checks.push({ id, title, problems });

const workspaceFile = path.join(repoRoot, "pnpm-workspace.yaml");
const w0 = [];

if (!existsSync(workspaceFile)) {
    w0.push("pnpm-workspace.yaml does not exist");
} else {
    const parsed = parseWorkspaceMembers(readFileSync(workspaceFile, "utf8"));
    if (!parsed.ok) w0.push(parsed.reason);
    else {
        const members = [];
        for (const glob of parsed.globs) {
            const expanded = expandGlob(glob);
            if (!expanded.ok) {
                w0.push(`unsupported glob "${glob}" (criteria script only supports <dir>/*)`);
                continue;
            }
            members.push(...expanded.dirs);
        }
        const names = new Set(members.map((m) => path.basename(m)));
        for (const pkg of REQUIRED.keys()) {
            if (!names.has(pkg))
                w0.push(
                    `packages/${pkg} not a workspace member (not covered by ${parsed.globs.join(" ")} covered)`,
                );
        }
        for (const extra of names) {
            if (!REQUIRED.has(extra))
                w0.push(
                    `packages/${extra} not in M3 frozen three packages (new packages must go through decision-log first)`,
                );
        }
    }
}

const themeManifest = readJson(path.join(repoRoot, "package.json"));
const themeVersion = themeManifest.ok ? themeManifest.value.version : null;
if (!themeVersion) w0.push("root package.json cannot read version (version lockstep undetermined)");

const packageDirs = [];
for (const pkg of REQUIRED.keys()) {
    const dir = path.join(repoRoot, "packages", pkg);
    const manifestPath = path.join(dir, "package.json");
    if (!existsSync(manifestPath)) {
        w0.push(`packages/${pkg}/package.json missing`);
        continue;
    }
    packageDirs.push(dir);
    const manifest = readJson(manifestPath);
    if (!manifest.ok) {
        w0.push(`packages/${pkg}/package.json not valid JSON:${manifest.error}`);
        continue;
    }
    const value = manifest.value;
    if (value.name !== REQUIRED.get(pkg))
        w0.push(`packages/${pkg} name=${value.name}, expected ${REQUIRED.get(pkg)}`);
    if (themeVersion && value.version !== themeVersion)
        w0.push(
            `packages/${pkg} version=${value.version}, with theme ${themeVersion} not lockstep`,
        );
    // M4 publish stance (D-0120): tokens/og-image publishable, ui stays private.
    // M3 "all three packages private / no publishConfig" expired with publish card, cannot remain a gate.
    if (RELEASE_PACKAGES.has(pkg)) {
        if (value.private !== false)
            w0.push(
                `packages/${pkg} should declare "private": false (M4 initial publish manifest)`,
            );
        if (value.publishConfig?.access !== "public")
            w0.push(`packages/${pkg} missing publishConfig.access="public"`);
    } else {
        if (value.private !== true)
            w0.push(`packages/${pkg} should declare "private": true (D-0120 not publishing yet)`);
        if ("publishConfig" in value)
            w0.push(`packages/${pkg} should not declare publishConfig (not publishing yet)`);
    }
}

addCheck("W0", "workspace skeleton (packages: / three-package manifest / lockstep)", w0);

/* ───────────────────────── B1 ~ B4 ───────────────────────── */

const packageFiles = packageDirs.flatMap((dir) => walk(dir));

// B1 — package `~/` alias imports; relative paths must not escape package dir
const b1 = [];
const SPECIFIER_RE = /(?:from\s*|import\s*\(\s*|require\s*\(\s*)["']([^"']+)["']/g;
for (const file of packageFiles) {
    if (!TEXT_EXT.test(file)) continue;
    const pkgRoot = packageDirs.find((dir) => file.startsWith(dir + path.sep));
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    lines.forEach((line, index) => {
        for (const match of line.matchAll(SPECIFIER_RE)) {
            const specifier = match[1];
            if (specifier.startsWith("~/"))
                b1.push(
                    `${rel(file)}:${index + 1}  alias import ${specifier}(package must not read site code)`,
                );
            if (!specifier.startsWith(".")) continue;
            const resolved = path.resolve(path.dirname(file), specifier);
            if (pkgRoot && resolved !== pkgRoot && !resolved.startsWith(pkgRoot + path.sep))
                b1.push(
                    `${rel(file)}:${index + 1}  relative path ${specifier} escapes package directory → ${rel(resolved)}`,
                );
        }
    });
}
addCheck("B1", "package-internal `~/` alias imports = 0, relative paths do not escape", b1);

// B2 — package site identity strings (package's own npm name exempt in all files; other identity strings not exempt)
const b2 = [];
for (const file of packageFiles) {
    if (!TEXT_EXT.test(file)) continue;
    let text = readFileSync(file, "utf8");
    for (const pkgName of REQUIRED.values())
        text = text.split(pkgName).join("<pkg-identity-exempt>");
    if (path.basename(file) === "package.json") {
        text = text.replace(/("name"\s*:\s*)"[^"]*"/, '$1"<scope-exempt>"');
    }
    text.split(/\r?\n/).forEach((line, index) => {
        for (const { id, re } of IDENTITY_PATTERNS) {
            if (!re.test(line)) continue;
            b2.push(`${rel(file)}:${index + 1}  [${id}] ${line.trim().slice(0, 100)}`);
        }
    });
}
addCheck(
    "B2",
    "package-internal site identity strings (author name/personal domain/account ID/analytics site ID) = 0",
    b2,
);

// B3 — dependency whitelist + workspace: protocol
const b3 = [];
for (const pkg of REQUIRED.keys()) {
    const manifestPath = path.join(repoRoot, "packages", pkg, "package.json");
    if (!existsSync(manifestPath)) continue;
    const manifest = readJson(manifestPath);
    if (!manifest.ok) continue;
    const allowed = DEP_WHITELIST[pkg];
    for (const field of DEP_FIELDS) {
        const declared = manifest.value[field] ?? {};
        if (typeof declared !== "object" || Array.isArray(declared)) {
            b3.push(`packages/${pkg}: "${field}" not an object`);
            continue;
        }
        for (const [name, specifier] of Object.entries(declared)) {
            if (!allowed[field].includes(name))
                b3.push(
                    `packages/${pkg}: ${field}.${name}=${specifier} not in whitelist [${allowed[field].join(", ") || "empty"}]`,
                );
            if (/^@marxchou\/zcblog-/.test(name) && !String(specifier).startsWith("workspace:"))
                b3.push(
                    `packages/${pkg}: ${field}.${name}=${specifier}, internal references must be workspace:*`,
                );
        }
    }
    if (pkg === "og-image") {
        for (const banned of ["@marxchou/dogeared-tokens", "@marxchou/dogeared-ui"]) {
            for (const field of DEP_FIELDS) {
                const declared = manifest.value[field] ?? {};
                if (declared[banned])
                    b3.push(
                        `packages/og-image: must not depend on ${banned}(§3.4 dependency direction)`,
                    );
            }
        }
    }
}
addCheck("B3", "Dependencies ⊆ allowlist + internal references workspace:*", b3);

// B4 — site private data not in packages
const b4 = [];
const privateHashes = new Map();
for (const source of PRIVATE_SOURCES) {
    const abs = path.join(repoRoot, source.dir);
    if (!existsSync(abs)) continue;
    let files = walk(abs).sort();
    if (source.sample > 0) files = files.slice(0, source.sample);
    for (const file of files) {
        if (statSync(file).size === 0) continue;
        privateHashes.set(sha256(file), rel(file));
    }
}
for (const file of packageFiles) {
    if (statSync(file).size === 0) continue;
    const digest = sha256(file);
    if (privateHashes.has(digest))
        b4.push(
            `${rel(file)} Matches site private files ${privateHashes.get(digest)} Content identical (sha256 match)`,
        );
    const normalized = rel(file).replaceAll(path.sep, "/");
    for (const banned of FORBIDDEN_DIR_SUFFIXES) {
        if (normalized.includes(`/${banned}/`))
            b4.push(`${rel(file)} Located in disabled directory ${banned}/`);
    }
}
if (!privateHashes.size)
    b4.push("No site private data sources readable (B4 judged empty run, reject approval)");
addCheck("B4", `Site private data not in package (sha256 ${privateHashes.size} samples)`, b4);

/* ───────────────────────── Output ───────────────────────── */

const pad = (text, width) => {
    const visual = [...text].reduce((sum, char) => sum + (/[\u4e00-\u9fff]/.test(char) ? 2 : 1), 0);
    return text + " ".repeat(Math.max(0, width - visual));
};

const packages = packageDirs.length;
const violations = checks.reduce((sum, check) => sum + check.problems.length, 0);

console.log("M3-1 package boundary gate (packages/*)");
console.log(`root: ${repoRoot}`);
console.log("");
for (const check of checks) {
    const state = check.problems.length === 0 ? "PASS" : "FAIL";
    console.log(
        `${check.id.padEnd(3)} ${pad(check.title, 46)} ${state}  ${check.problems.length} Item`,
    );
    for (const problem of check.problems) console.log(`    - ${problem}`);
}

console.log("");
if (violations > 0) {
    console.log(`RESULT FAIL  packages=${packages} violations=${violations}`);
    process.exit(1);
}
console.log(
    `RESULT PASS  packages=${packages} violations=0${themeVersion ? ` theme_version=${themeVersion}` : ""}`,
);
process.exit(0);
