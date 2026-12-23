#!/usr/bin/env node
/**
 * build-tokens.mjs — tokens.json → tokens.css (zero dependencies · Node ESM)
 *
 * Location: this file belongs to the tokens package (packages/tokens/scripts/),
 *  tokens.json / tokens.css are both at the package root; the package has **zero runtime dependencies**.
 *
 * Usage:
 *  node packages/tokens/scripts/build-tokens.mjs # generate / update tokens.css
 *  node packages/tokens/scripts/build-tokens.mjs --check # only verify that on-disk tokens.css matches JSON
 *   node packages/tokens/scripts/build-tokens.mjs --help
 *
 * Exit codes: 0 = success / match; 1 = mismatch or invalid data; 2 = usage error
 *
 * ── Output order (DESIGN.md §3.12.2, fixed, diff-readable)────────────────────
 *   :root{palette} → :root{primitive} → :root{semantic.light}
 *   → [data-theme="dark"]{semantic.dark} → @media{responsive}
 *
 * ── designDoc parsing rules (tokens.json.designDoc = "docs/DESIGN.md")──────────
 *  1. Only **repository-relative paths** are accepted; absolute paths or those containing `..` escape → immediate error.
 *  (local absolute paths must not be written into repository source files)
 *  2. Default resolution is from the repository root; repository root = package root up two levels (packages/tokens → repository root).
 *  When the package is placed in `node_modules`, two levels up is `node_modules`; then continue upward to find
 *  `pnpm-workspace.yaml` (max 4 levels) as repository root; `TOKENS_REPO_ROOT` can be explicitly specified.
 *  3. Environment variable `TOKENS_DESIGN_DOC` is a **strict override** (relative to repository root or absolute): when set, only that path is recognized,
 *  errors immediately if wrong, no silent fallback to default docs/DESIGN.md. Used to temporarily validate another DESIGN.md.
 *  4. When env is not set, candidate paths in order: <repoRoot>/docs/DESIGN.md → <repoRoot>/DESIGN.md;
 *  If none exist, error and list attempted paths.
 *  `DESIGN.md` is not bundled (179KB design doc belongs to repo docs/), so resolution must reach the repository root.
 *  `docs/DESIGN.md` in the repository is the sole source of truth for the design contract (gate G-S6 verifies it is parsable).
 */

import { createHash } from "node:crypto";
import {
    existsSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** Package root (packages/tokens/scripts → packages/tokens): tokens.json / tokens.css residence */
export const packageRoot = path.resolve(HERE, "..");
export const tokensPath = path.join(packageRoot, "tokens.json");
export const cssPath = path.join(packageRoot, "tokens.css");
/** Repo-relative path, written into generated artifact header (no absolute paths; diff stable across machines). */
export const tokensRel = "packages/tokens/tokens.json";
export const cssRel = "packages/tokens/tokens.css";

/**
 * Repo root. Default = package root up two levels (packages/tokens → repo root, planned §3.1 convention).
 * When package installed in node_modules (up two levels is node_modules), continue upward to find
 * `pnpm-workspace.yaml` as repo root; `TOKENS_REPO_ROOT` can explicitly override.
 * Used only to resolve `docs/DESIGN.md` (not bundled) and gate G-T4 site directory scan.
 */
function resolveRepoRoot() {
    const env = (process.env.TOKENS_REPO_ROOT ?? "").trim();
    if (env) return path.resolve(env);
    const direct = path.resolve(packageRoot, "../..");
    if (existsSync(path.join(direct, "pnpm-workspace.yaml"))) return direct;
    let dir = direct;
    for (let i = 0; i < 4; i += 1) {
        const parent = path.dirname(dir);
        if (parent === dir) break;
        dir = parent;
        if (existsSync(path.join(dir, "pnpm-workspace.yaml"))) return dir;
    }
    return direct;
}

export const repoRoot = resolveRepoRoot();

/** v1.0 allows only this one token to use responsive override (DESIGN.md §3.12.1 constraint 5) */
const RESPONSIVE_ALLOWED_TOKENS = new Set(["--layout-header-height"]);

/* ─────────────────────────── Tooling ─────────────────────────── */

export function sha256(buf) {
    return createHash("sha256").update(buf).digest("hex");
}

export function md5(buf) {
    return createHash("md5").update(buf).digest("hex");
}

/** Line count per `wc -l` convention (trailing newline does not add a line). */
export function lineCount(text) {
    const s = String(text);
    const breaks = s.split("\n").length;
    return s.endsWith("\n") ? breaks - 1 : breaks;
}

/** Palette step: if all numeric, sort by value ascending (0→950); otherwise preserve JSON write order. */
function orderedSteps(group) {
    const keys = Object.keys(group);
    const allNumeric = keys.every((k) => /^\d+$/.test(k));
    return allNumeric ? [...keys].sort((a, b) => Number(a) - Number(b)) : keys;
}

/* ─────────────────────────── Load / Validate ─────────────────────────── */

export function loadTokens(file = tokensPath) {
    const raw = readFileSync(file);
    return { tokens: JSON.parse(raw.toString("utf8")), raw };
}

const PALETTE_VAR = /^var\(--palette-[a-z0-9-]+\)$/;
const COLOR_MIX =
    /^color-mix\(\s*in oklab,\s*var\(--palette-[a-z0-9-]+\)\s+\d+(?:\.\d+)?%,\s*var\(--palette-[a-z0-9-]+\)\s*\)$/;
const LITERAL_COLOR = /^(?:#[0-9a-f]{3,8}|rgba?\([^()]*\)|hsla?\([^()]*\))$/i;

/**
 * responsive segment parsing (shares rendering and gate)
 * return { groups: [{ bp, px, bpToken, decls: [[token, value]] }], problems }
 * Only `max-<bp>` emits to @media; `base` must equal primitive, no duplicate output.
 */
export function parseResponsive(tokens) {
    const problems = [];
    const buckets = new Map(); // px -> bucket
    const primitive = tokens.primitive ?? {};
    const responsive = tokens.responsive ?? {};

    for (const [tokenName, entry] of Object.entries(responsive)) {
        if (!RESPONSIVE_ALLOWED_TOKENS.has(tokenName)) {
            problems.push(
                `${tokenName}: v1.0 responsive only allows --layout-header-height (§3.12.1 constraint 5)`,
            );
            continue;
        }
        if (!(tokenName in primitive)) {
            problems.push(`${tokenName}: key not in primitive, nowhere to override`);
            continue;
        }
        if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
            problems.push(`${tokenName}: value must be { base?, max-<bp>: value } object`);
            continue;
        }
        for (const [key, value] of Object.entries(entry)) {
            if (key === "base") {
                if (value !== primitive[tokenName]) {
                    problems.push(
                        `${tokenName}.base = ${value}, but primitive = ${primitive[tokenName]}(base must equal primitive)`,
                    );
                }
                continue;
            }
            const m = /^max-([a-z0-9]+)$/.exec(key);
            if (!m) {
                problems.push(`${tokenName}.${key}: only base or max-<bp> allowed`);
                continue;
            }
            const bpToken = `--bp-${m[1]}`;
            const pxRaw = primitive[bpToken];
            if (pxRaw === undefined) {
                problems.push(`${tokenName}.${key}: not in primitive ${bpToken}`);
                continue;
            }
            const px = Number.parseInt(String(pxRaw), 10);
            if (!Number.isFinite(px) || px <= 0) {
                problems.push(`${tokenName}.${key}: ${bpToken} = ${pxRaw} is not a valid px value`);
                continue;
            }
            if (typeof value !== "string" || value.trim() === "") {
                problems.push(`${tokenName}.${key}: value is empty`);
                continue;
            }
            if (!buckets.has(px)) buckets.set(px, { px, bpName: m[1], bpToken, decls: [] });
            buckets.get(px).decls.push([tokenName, value.trim()]);
        }
    }

    // Wide breakpoints first, narrow after: narrow overrides wide (max-width semantics, consistent with §3.10).
    const groups = [...buckets.values()].sort((a, b) => b.px - a.px);
    return { groups, problems };
}

/**
 * Structure/schema validation (DESIGN.md §3.12.1 six constraints + §3.4 value syntax).
 * Returns [{ id, title, ok, detail, problems }]
 */
export function structureChecks(tokens) {
    const results = [];
    const light = tokens.semantic?.light ?? {};
    const dark = tokens.semantic?.dark ?? {};
    const palette = tokens.palette ?? {};
    const primitive = tokens.primitive ?? {};

    // G-T2 light/dark key alignment
    {
        const lk = new Set(Object.keys(light));
        const dk = new Set(Object.keys(dark));
        const missingInDark = [...lk].filter((k) => !dk.has(k));
        const extraInDark = [...dk].filter((k) => !lk.has(k));
        results.push({
            id: "G-T2",
            title: "light/dark key alignment",
            ok: missingInDark.length === 0 && extraInDark.length === 0,
            detail: `light ${lk.size} / dark ${dk.size}`,
            problems: [
                ...missingInDark.map((k) => `dark missing ${k}`),
                ...extraInDark.map((k) => `dark extra ${k}`),
            ],
        });
    }

    // G-S1 palette value domain: all hex (constraint 2).
    {
        const problems = [];
        let count = 0;
        for (const [hue, group] of Object.entries(palette)) {
            for (const [step, value] of Object.entries(group)) {
                count += 1;
                if (!/^#[0-9a-fA-F]{6}$/.test(String(value))) {
                    problems.push(
                        `--palette-${hue}-${step} = ${value}(palette only allows 6-digit hex)`,
                    );
                }
            }
        }
        results.push({
            id: "G-S1",
            title: "palette value domain",
            ok: problems.length === 0,
            detail: `${count} keys · all hex`,
            problems,
        });
    }

    // G-S2 primitive keys include -- (Constraint 3)
    {
        const bad = Object.keys(primitive).filter((k) => !k.startsWith("--"));
        results.push({
            id: "G-S2",
            title: "primitive key names",
            ok: bad.length === 0,
            detail: `${Object.keys(primitive).length} keys · all start with --`,
            problems: bad.map((k) => `${k}: primitive keys must already have --`),
        });
    }

    // G-S3 semantic value syntax (Constraint 4) + palette reference integrity
    {
        const paletteNames = new Set();
        for (const [hue, group] of Object.entries(palette)) {
            for (const step of Object.keys(group)) paletteNames.add(`--palette-${hue}-${step}`);
        }
        const problems = [];
        let count = 0;
        for (const [theme, group] of [
            ["light", light],
            ["dark", dark],
        ]) {
            for (const [key, value] of Object.entries(group)) {
                count += 1;
                const v = String(value).trim();
                if (v.includes("--color-")) {
                    problems.push(
                        `${theme}.${key}: references another semantic key (semantic cross-references prohibited)`,
                    );
                    continue;
                }
                if (!(PALETTE_VAR.test(v) || COLOR_MIX.test(v) || LITERAL_COLOR.test(v))) {
                    problems.push(`${theme}.${key}: value does not match allowed forms ${v}`);
                    continue;
                }
                for (const ref of v.matchAll(/var\((--palette-[a-z0-9-]+)\)/g)) {
                    if (!paletteNames.has(ref[1]))
                        problems.push(`${theme}.${key}: references non-existent ${ref[1]}`);
                }
            }
        }
        results.push({
            id: "G-S3",
            title: "semantic value syntax",
            ok: problems.length === 0,
            detail: `${count} keys · reference palette only`,
            problems,
        });
    }

    // G-S4 responsive key validity (Constraint 5)
    {
        const { problems, groups } = parseResponsive(tokens);
        results.push({
            id: "G-S4",
            title: "responsive keys",
            ok: problems.length === 0,
            detail: `${groups.length} breakpoint blocks · ${Object.keys(tokens.responsive ?? {}).length} token`,
            problems,
        });
    }

    return results;
}

/* ─────────────────────────── Rendering ─────────────────────────── */

function declList(pairs, indent) {
    return pairs.map(([k, v]) => `${indent}${k}: ${v};`);
}

export function renderCss(tokens, { sourceSha = "", sourceRel = tokensRel } = {}) {
    const { groups, problems } = parseResponsive(tokens);
    if (problems.length > 0) throw new Error(`responsive invalid:\n - ${problems.join("\n  - ")}`);

    const out = [];
    out.push("/* ==========================================================================");
    out.push("   tokens.css — GENERATED FILE, DO NOT EDIT BY HAND");
    out.push(`   source : ${sourceRel}`);
    out.push(`   version: ${tokens.version ?? "n/a"}`);
    out.push(`   sha256 : ${sourceSha}`);
    out.push("   build  : node packages/tokens/scripts/build-tokens.mjs");
    out.push("   order  : :root{palette} → :root{primitive} → :root{semantic.light}");
    out.push('            → [data-theme="dark"]{semantic.dark} → @media{responsive}');
    out.push("   ========================================================================== */");
    out.push("");

    // 1. palette
    out.push(
        "/* ---------- L0 · palette (only tokens.css self-references --palette-*) ---------- */",
    );
    out.push(":root {");
    for (const [hue, group] of Object.entries(tokens.palette ?? {})) {
        out.push(`  /* ${hue} */`);
        for (const step of orderedSteps(group)) {
            out.push(...declList([[`--palette-${hue}-${step}`, group[step]]], "  "));
        }
    }
    out.push("}");
    out.push("");

    // 2. primitive
    out.push(
        "/* ---------- L2 · primitive (metrics / font families, key names are CSS variable names) ---------- */",
    );
    out.push(":root {");
    for (const [key, value] of Object.entries(tokens.primitive ?? {})) {
        out.push(...declList([[key, value]], "  "));
    }
    out.push("}");
    out.push("");

    // 3. semantic.light
    out.push(
        "/* ---------- L1 · semantic · light (sole color source for components) ---------- */",
    );
    out.push(":root {");
    out.push(...declList(Object.entries(tokens.semantic?.light ?? {}), "  "));
    out.push("}");
    out.push("");

    // 4. semantic.dark
    out.push("/* ---------- L1 · semantic · dark (key set identical to light) ---------- */");
    out.push('[data-theme="dark"] {');
    out.push(...declList(Object.entries(tokens.semantic?.dark ?? {}), "  "));
    out.push("}");
    out.push("");

    // 5. responsive
    if (groups.length > 0) {
        out.push(
            "/* ---------- responsive (§3.10 upper-bound semantics: width <= Npx means max-width: Npx) ---------- */",
        );
        for (const g of groups) {
            out.push(
                `/* ${g.bpToken} = ${g.px}px (inclusive, consistent with --bp-* "up to N") */`,
            );
            out.push(`@media (width <= ${g.px}px) {`);
            out.push("  :root {");
            out.push(...declList(g.decls, "    "));
            out.push("  }");
            out.push("}");
            out.push("");
        }
    }

    // Exactly one trailing newline
    while (out.length > 0 && out[out.length - 1] === "") out.pop();
    return `${out.join("\n")}\n`;
}

/* ─────────────────────────── Artifact Self-check ─────────────────────────── */

function expectedDeclarations(tokens) {
    const expected = new Map();
    const bump = (name) => expected.set(name, (expected.get(name) ?? 0) + 1);
    for (const [hue, group] of Object.entries(tokens.palette ?? {})) {
        for (const step of orderedSteps(group)) bump(`--palette-${hue}-${step}`);
    }
    for (const key of Object.keys(tokens.primitive ?? {})) bump(key);
    for (const key of Object.keys(tokens.semantic?.light ?? {})) bump(key);
    for (const key of Object.keys(tokens.semantic?.dark ?? {})) bump(key);
    for (const g of parseResponsive(tokens).groups) for (const [key] of g.decls) bump(key);
    return expected;
}

/** Declaration conservation: The occurrence count of each --x in the artifact must exactly match the JSON expectation (no more, no less) */
export function declarationCheck(tokens, css) {
    const actual = new Map();
    for (const m of css.matchAll(/^[ \t]+(--[a-z0-9-]+)\s*:/gm)) {
        actual.set(m[1], (actual.get(m[1]) ?? 0) + 1);
    }
    const expected = expectedDeclarations(tokens);
    const problems = [];
    for (const [name, want] of expected) {
        const got = actual.get(name) ?? 0;
        if (got !== want) problems.push(`${name}: expected ${want} times, actual ${got} Run`);
    }
    for (const [name, got] of actual) {
        if (!expected.has(name)) problems.push(`${name}: generated output has extra ${got} Run`);
    }
    const sum = (m) => [...m.values()].reduce((a, b) => a + b, 0);
    return { ok: problems.length === 0, total: sum(actual), expected: sum(expected), problems };
}

/* ─────────────────────────── designDoc Parsing ─────────────────────────── */

export function designDocCandidates(tokens, root = repoRoot) {
    const raw = typeof tokens.designDoc === "string" ? tokens.designDoc.trim() : "";
    if (!raw) return { error: "tokens.json.designDoc missing or not a string", candidates: [] };
    if (path.isAbsolute(raw)) {
        return {
            error: `designDoc must not use absolute paths:${raw}(repo files cannot use local absolute paths)`,
            candidates: [],
        };
    }
    if (raw.split(/[\\/]/).includes("..")) {
        return { error: `designDoc must not escape repository:${raw}`, candidates: [] };
    }
    const candidates = [];
    const env = (process.env.TOKENS_DESIGN_DOC ?? "").trim();
    // Explicit override: If set, only that value is recognized (errors on typos; no silent fallback to default docs/DESIGN.md)
    if (env) return { candidates: [path.isAbsolute(env) ? env : path.resolve(root, env)] };
    candidates.push(path.resolve(root, raw));
    candidates.push(path.resolve(root, "DESIGN.md"));
    return { candidates };
}

/** Returns { ok, path?, candidates, error? }; does not throw exceptions if files are not found, leaving error reporting to the caller */
export function resolveDesignDoc(tokens, root = repoRoot) {
    const { candidates, error } = designDocCandidates(tokens, root);
    if (error) return { ok: false, candidates: [], error };
    const hit = candidates.find((p) => existsSync(p) && p.endsWith(".md"));
    if (!hit) {
        return {
            ok: false,
            candidates,
            error: `Cannot find file pointed by tokens.json.designDoc; tried:\n - ${candidates.join("\n  - ")}`,
        };
    }
    return { ok: true, path: hit, candidates };
}

/* ─────────────────────────── Diff Localization ─────────────────────────── */

export function firstDiff(expected, actual) {
    const len = Math.min(expected.length, actual.length);
    let offset = 0;
    while (offset < len && expected[offset] === actual[offset]) offset += 1;
    const atEnd = offset === len && expected.length === actual.length;
    if (atEnd) return null;

    const slice = expected.subarray(0, offset);
    const text = slice.toString("utf8");
    const line = text.split("\n").length;
    // Note: offset is in **bytes**, while string indices are UTF-16 code units; these differ when Chinese comments are present.
    // Column numbers must be calculated in the same coordinate system, otherwise (3-byte characters) will report false column numbers at the offset scale.
    const col = text.length - (text.lastIndexOf("\n") + 1) + 1;

    const expLines = expected.toString("utf8").split("\n");
    const actLines = actual.toString("utf8").split("\n");
    const expLine = expLines[line - 1] ?? "(end of file)";
    const actLine = actLines[line - 1] ?? "(end of file)";

    let differing = 0;
    const max = Math.max(expLines.length, actLines.length);
    for (let i = 0; i < max; i += 1) if (expLines[i] !== actLines[i]) differing += 1;

    return {
        offset,
        line,
        col,
        expectedLine: expLine,
        actualLine: actLine,
        differing,
        expectedTotal: expLines.length,
    };
}

/* ─────────────────────────── CLI ─────────────────────────── */

const USAGE = `tokens.json → tokens.css

  node packages/tokens/scripts/build-tokens.mjs generate / update tokens.css
  node packages/tokens/scripts/build-tokens.mjs --check verify disk tokens.css matches JSON byte-for-byte
  node packages/tokens/scripts/build-tokens.mjs --help

Environment variables:
  TOKENS_DESIGN_DOC strictly overrides designDoc path (relative to repo root or absolute), fails if invalid; default docs/DESIGN.md
  TOKENS_REPO_ROOT overrides repo root detection (used when package installed into node_modules)`;

export function build({ check = false, log = console.log } = {}) {
    const { tokens, raw } = loadTokens();
    const sourceSha = sha256(raw);

    const checks = structureChecks(tokens);
    const failed = checks.filter((c) => !c.ok);
    for (const c of checks) {
        const mark = c.ok ? "[OK]  " : "[FAIL]";
        log(`${mark} ${c.id} ${c.title} — ${c.detail}`);
        if (!c.ok) for (const p of c.problems.slice(0, 10)) log(`         ${p}`);
    }
    if (failed.length > 0) {
        log(
            `[FAIL] structure validation failed (${failed.length}/${checks.length}), refuses to generate tokens.css`,
        );
        return 1;
    }

    const doc = resolveDesignDoc(tokens);
    if (!doc.ok) {
        log(`[FAIL] designDoc — ${doc.error}`);
        return 1;
    }
    log(`[OK]   designDoc — ${path.relative(repoRoot, doc.path)}`);

    const css = renderCss(tokens, { sourceSha });
    const decl = declarationCheck(tokens, css);
    if (!decl.ok) {
        log(
            `[FAIL] G-S5 declaration conservation — ${decl.total} items (expected ${decl.expected})`,
        );
        for (const p of decl.problems.slice(0, 10)) log(`         ${p}`);
        return 1;
    }
    log(`[OK] G-S5 declaration conservation — ${decl.total} declarations`);

    if (!check) {
        const before = existsSync(cssPath) ? readFileSync(cssPath) : null;
        if (before && before.equals(Buffer.from(css, "utf8"))) {
            log(
                `[SKIP] ${cssRel} already latest (${before.length} bytes · sha256 ${sha256(before).slice(0, 12)}…)`,
            );
            return 0;
        }
        writeFileSync(cssPath, css);
        const buf = readFileSync(cssPath);
        log(`[WRITE] ${cssRel} — ${buf.length} bytes · sha256 ${sha256(buf).slice(0, 12)}…`);
        if (before) log(`         before overlay ${before.length} bytes`);
        return 0;
    }

    // --check: Write actual temporary files and perform byte-by-byte comparison (involves disk I/O to verify encoding issues simultaneously)
    if (!existsSync(cssPath)) {
        log(
            `[FAIL] G-T1 artifact consistency — ${cssRel} does not exist; run node packages/tokens/scripts/build-tokens.mjs first`,
        );
        return 1;
    }
    const dir = mkdtempSync(path.join(tmpdir(), "tokens-check-"));
    const tmpFile = path.join(dir, "tokens.css");
    try {
        writeFileSync(tmpFile, css);
        const fresh = readFileSync(tmpFile);
        const onDisk = readFileSync(cssPath);
        if (fresh.equals(onDisk)) {
            log(
                `[OK] G-T1 artifact consistency — ${cssRel} ${onDisk.length} bytes · sha256 ${sha256(onDisk).slice(0, 12)}…`,
            );
            return 0;
        }
        const d = firstDiff(fresh, onDisk);
        log(`[FAIL] G-T1 artifact consistency — ${cssRel} differs from tokens.json`);
        log(
            `       first diff: line ${d.line} col ${d.col} (byte offset ${d.offset}, total ${d.differing} lines differ)`,
        );
        log(`         expected artifact: ${d.expectedLine.trim() || "(empty line)"}`);
        log(`         actual on disk: ${d.actualLine.trim() || "(empty line)"}`);
        log(`       fix: node packages/tokens/scripts/build-tokens.mjs`);
        return 1;
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
}

const invokedDirectly = (() => {
    if (process.argv[1] === undefined) return false;
    try {
        // Resolve realpath on both sides: correctly handles macOS /var → /private/var and execution within symlinked directories
        return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
    } catch {
        return false;
    }
})();

if (invokedDirectly) {
    const args = process.argv.slice(2);
    if (args.includes("--help") || args.includes("-h")) {
        console.log(USAGE);
        process.exit(0);
    }
    const unknown = args.filter((a) => a !== "--check");
    if (unknown.length > 0) {
        console.error(`unknown arg:${unknown.join(" ")}\n\n${USAGE}`);
        process.exit(2);
    }
    process.exit(build({ check: args.includes("--check") }));
}
