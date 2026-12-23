#!/usr/bin/env node
/**
 * check-tokens.mjs — token contract gate (DESIGN.md §3.12.3 four machine gates + schema self-check)
 *
 * Usage:
 *  node scripts/gates/check-tokens.mjs run all 10 gates
 *  node scripts/gates/check-tokens.mjs --check run G-T1 only: tokens.css and tokens.json byte-for-byte identical
 *
 * Exit codes: 0 = all PASS; 1 = any FAIL
 *
 * Gate checklist
 *  G-T1 artifact consistency node build-tokens.mjs --check byte-for-byte compare tokens.css
 *  G-T2 deep/shallow key alignment semantic.light / dark key sets equal
 *  G-T3 table—code consistency DESIGN.md §3.4 52 --color-* rows = tokens.json semantic key set
 *  G-T4 no palette leak src/components, src/pages, src/styles/*.css contain --palette- zero times
 *  G-S1 palette value domain full 6-digit hex (§3.12.1 constrains 2)
 *  G-S2 primitive key names all start with -- (constraint 3)
 *  G-S3 semantic value syntax only reference palette, and references must exist (constraint 4)
 *  G-S4 responsive keys base / max-<bp>, and only --layout-header-height (constraint 5)
 *  G-S5 declaration conservation every --x: in artifact matches JSON expectation exactly
 *  G-S6 designDoc parsable repo-relative paths, parsable (docs/DESIGN.md is the sole source of truth)
 *
 * This script does not depend on any paths outside the repo (CI only needs to checkout the code repo to run).
 */

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import {
    cssPath,
    cssRel,
    declarationCheck,
    lineCount,
    loadTokens,
    md5,
    renderCss,
    repoRoot,
    resolveDesignDoc,
    sha256,
    structureChecks,
    tokensRel,
} from "../../packages/tokens/scripts/build-tokens.mjs";

/** Token source of truth and compiler are both in the `@marxchou/dogeared-tokens` package (from M3-2 onward); gate stays in the repo. */
const builderRel = "packages/tokens/scripts/build-tokens.mjs";

const results = [];
const add = (r) => {
    results.push(r);
};

/* ───────────────────────── G-T1 Artifact Consistency ───────────────────────── */

function gateGenerateConsistency() {
    if (!existsSync(cssPath)) {
        return {
            id: "G-T1",
            title: "artifacts match",
            ok: false,
            detail: `${cssRel} does not exist`,
            problems: [`run node first ${builderRel}`],
        };
    }
    const run = spawnSync(process.execPath, [path.join(repoRoot, builderRel), "--check"], {
        cwd: repoRoot,
        encoding: "utf8",
    });
    const onDisk = readFileSync(cssPath);
    if (run.status === 0) {
        return {
            id: "G-T1",
            title: "artifacts match",
            ok: true,
            detail: `${cssRel} ${onDisk.length} bytes · sha256 ${sha256(onDisk).slice(0, 12)}…`,
            problems: [],
        };
    }
    const output = `${run.stdout ?? ""}${run.stderr ?? ""}`
        .trim()
        .split("\n")
        .filter((l) => l.trim() !== "")
        .map((l) => l.replace(/^\[FAIL\]\s*/, ""));
    return {
        id: "G-T1",
        title: "artifacts match",
        ok: false,
        detail: `node ${builderRel} --check exit code ${run.status}`,
        problems: output.length > 0 ? output : ["build-tokens.mjs --check failed (no output)"],
    };
}

/* ───────────────────────── G-T3 Table-Code Consistency ───────────────────────── */

/** Extract DESIGN.md's §3.4 section (from `### 3.4` to before the next `### x`) */
export function extractSection34(markdown) {
    const lines = markdown.split(/\r?\n/);
    const start = lines.findIndex((line) => /^###\s+3\.4\s/.test(line));
    if (start < 0) return null;
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i += 1) {
        if (/^###\s/.test(lines[i])) {
            end = i;
            break;
        }
    }
    return { lines: lines.slice(start, end), start, end };
}

/** §3.4 table first column's `--color-*` key (doc is contract, DESIGN.md §3.12.3 parsing suggestion) */
export function designDocKeys(markdown) {
    const section = extractSection34(markdown);
    if (!section) return null;
    const keys = [];
    for (const line of section.lines) {
        const m = /^\|\s*`(--color-[a-z0-9-]+)`/.exec(line);
        if (m) keys.push(m[1]);
    }
    return keys;
}

function gateTableCode(tokens, docPath) {
    if (!docPath) {
        return {
            id: "G-T3",
            title: "table-code match",
            ok: false,
            detail: "DESIGN.md unavailable",
            problems: ["G-S6 failed: designDoc parse failed, cannot diff table-code"],
        };
    }
    const md = readFileSync(docPath, "utf8");
    const keys = designDocKeys(md);
    if (keys === null) {
        return {
            id: "G-T3",
            title: "table-code match",
            ok: false,
            detail: "parsed 0 keys",
            problems: [
                `${path.relative(repoRoot, docPath)} missing §3.4 section (heading should be "### 3.4...")`,
            ],
        };
    }
    const docSet = new Set(keys);
    const jsonSet = new Set(Object.keys(tokens.semantic?.light ?? {}));
    const missingInJson = [...docSet].filter((k) => !jsonSet.has(k));
    const missingInDoc = [...jsonSet].filter((k) => !docSet.has(k));
    const dupe = keys.filter((k, i) => keys.indexOf(k) !== i);
    const problems = [
        ...missingInJson.map((k) => `§3.4 present, tokens.json missing:${k}`),
        ...missingInDoc.map((k) => `tokens.json present, §3.4 missing:${k}`),
        ...dupe.map((k) => `§3.4 duplicate lines:${k}`),
    ];
    return {
        id: "G-T3",
        title: "table-code match",
        ok: problems.length === 0,
        detail: `§3.4 ${docSet.size} key / semantic ${jsonSet.size} key · diff ${missingInJson.length + missingInDoc.length}`,
        problems,
        extra: { docKeys: docSet.size, jsonKeys: jsonSet.size },
    };
}

/* ───────────────────────── G-T4 No Palette Leakage ───────────────────────── */

const SCANNED_EXT = new Set([
    ".css",
    ".astro",
    ".html",
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
    ".mjs",
    ".cjs",
    ".md",
    ".mdx",
    ".json",
    ".vue",
    ".svelte",
    ".scss",
    ".sass",
    ".less",
    ".svg",
]);
const SKIPPED_DIRS = new Set(["node_modules", "dist", ".git", ".astro"]);

function walkFiles(dir, out) {
    if (!existsSync(dir)) return out;
    for (const entry of readdirSync(dir)) {
        const full = path.join(dir, entry);
        const st = statSync(full);
        if (st.isDirectory()) {
            if (SKIPPED_DIRS.has(entry)) continue;
            // `packages/tokens/` is the only legal home for palette (artifacts + source of truth), skip entire directory
            if (path.resolve(full) === path.resolve(repoRoot, "packages/tokens")) continue;
            walkFiles(full, out);
        } else if (SCANNED_EXT.has(path.extname(entry).toLowerCase())) {
            out.push(full);
        }
    }
    return out;
}

function gateNoPaletteLeak() {
    const files = [];
    walkFiles(path.join(repoRoot, "src/components"), files);
    walkFiles(path.join(repoRoot, "src/pages"), files);
    const stylesDir = path.join(repoRoot, "src/styles");
    if (existsSync(stylesDir)) {
        for (const entry of readdirSync(stylesDir)) {
            const full = path.join(stylesDir, entry);
            if (statSync(full).isFile() && entry.endsWith(".css")) files.push(full);
        }
    }
    // Besides artifacts and tokens.json, tokens/ directory is the only legal home for palette (walk already skips tokens/)
    const unique = [...new Set(files)].filter((f) => path.resolve(f) !== path.resolve(cssPath));

    const hits = [];
    for (const file of unique) {
        const text = readFileSync(file, "utf8");
        if (!text.includes("--palette-")) continue;
        text.split(/\r?\n/).forEach((line, i) => {
            if (line.includes("--palette-")) {
                hits.push(
                    `${path.relative(repoRoot, file)}:${i + 1}: ${line.trim().slice(0, 120)}`,
                );
            }
        });
    }
    return {
        id: "G-T4",
        title: "no palette leak",
        ok: hits.length === 0,
        detail: `scan ${unique.length} file · --palette- hits ${hits.length}`,
        problems: hits,
    };
}

/* ───────────────────────── G-S6 designDoc Parsable ───────────────────────── */

function gateDesignDoc(tokens) {
    const resolved = resolveDesignDoc(tokens);
    if (!resolved.ok) {
        return {
            id: "G-S6",
            title: "designDoc parseable",
            ok: false,
            detail: "unparseable",
            problems: [resolved.error],
        };
    }
    const rel = path.relative(repoRoot, resolved.path);
    const buf = readFileSync(resolved.path);
    return {
        id: "G-S6",
        title: "designDoc parseable",
        ok: true,
        detail: `${rel} · ${lineCount(buf.toString("utf8"))} line · md5 ${md5(buf).slice(0, 12)}…`,
        problems: [],
    };
}

/* ───────────────────────── Main Flow ───────────────────────── */

function main() {
    // `--check`: only run G-T1 (artifact byte-for-byte match), for card acceptance / quick regression
    if (process.argv.slice(2).includes("--check")) {
        const g = gateGenerateConsistency();
        console.log(`  ${g.ok ? "PASS" : "FAIL"}  ${g.id} ${g.title}  —  ${g.detail}`);
        for (const p of g.problems) console.log(`          · ${p}`);
        console.log("");
        if (!g.ok) {
            console.log("  result: tokens.css and tokens.json mismatch (1 FAIL)");
            return 1;
        }
        console.log(` result: tokens.css and tokens.json byte-identical (${cssRel} · G-T1 PASS)`);
        return 0;
    }

    const { tokens, raw } = loadTokens();
    const sourceSha = sha256(raw);
    const semanticCount = Object.keys(tokens.semantic?.light ?? {}).length;
    const docResolved = resolveDesignDoc(tokens);

    const structure = structureChecks(tokens);
    const byId = new Map(structure.map((c) => [c.id, c]));

    add(gateGenerateConsistency());
    add(byId.get("G-T2"));
    add(gateTableCode(tokens, docResolved.ok ? docResolved.path : null));
    add(gateNoPaletteLeak());
    add(byId.get("G-S1"));
    add(byId.get("G-S2"));
    add(byId.get("G-S3"));
    add(byId.get("G-S4"));

    // G-S5 Declaration Conservation: compare in-memory render result (disk consistency handled by G-T1)
    const css = renderCss(tokens, { sourceSha });
    const decl = declarationCheck(tokens, css);
    add({
        id: "G-S5",
        title: "declaration conservation",
        ok: decl.ok,
        detail: `${decl.total} declarations (expected ${decl.expected})`,
        problems: decl.problems,
    });

    add(gateDesignDoc(tokens));

    const docLine = docResolved.ok
        ? `${path.relative(repoRoot, docResolved.path)} · ${lineCount(readFileSync(docResolved.path, "utf8"))} line · md5 ${md5(readFileSync(docResolved.path)).slice(0, 12)}…`
        : "(unparseable, see G-S6)";
    const cssLine = existsSync(cssPath)
        ? `${cssRel} · ${readFileSync(cssPath).length} bytes · sha256 ${sha256(readFileSync(cssPath)).slice(0, 12)}…`
        : `${cssRel} · missing`;

    console.log("zcblog-v2 · token gates");
    console.log(`  repo        ${repoRoot}`);
    console.log(
        `  tokens.json ${tokensRel} · ${lineCount(raw.toString("utf8"))} line · sha256 ${sourceSha.slice(0, 12)}… · ${semanticCount} semantic keys`,
    );
    console.log(`  designDoc   ${docLine}`);
    console.log(`  tokens.css  ${cssLine}`);
    console.log("");

    for (const r of results) {
        const mark = r.ok ? "PASS" : "FAIL";
        console.log(`  ${mark}  ${r.id.padEnd(5)} ${r.title}  —  ${r.detail}`);
        if (!r.ok) for (const p of r.problems.slice(0, 12)) console.log(`          · ${p}`);
    }

    const passed = results.filter((r) => r.ok).length;
    const failed = results.length - passed;
    console.log("");
    console.log(`  result:${passed}/${results.length} PASS · ${failed} FAIL`);
    if (failed > 0) {
        console.log(
            "  fail = CI red (DESIGN.md §3.12.3). Fix data or regenerate then rerun script.",
        );
        return 1;
    }
    return 0;
}

process.exit(main());
