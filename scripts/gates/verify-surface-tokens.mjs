#!/usr/bin/env node
/**
 * verify-surface-tokens.mjs — P5 ratchet (accounted by scope, baseline only decreases)
 *
 * Scan surface (each scope's literals accounted by eight type keys):
 *   pages          src/pages/**
 *  components src/components/** (UI/atom, UI/molecule determined by verify-atoms' A2/A7)
 *   config         src/config/**
 *   remark-plugin  src/remark-plugin/**
 *   theme-template theme-template/src/**
 *
 * Eight keys: px / rem / em / vh / vw / line-height / colors / named-colors.
 * Length excludes @media lines, whole-line comments, inside var() and calc(); generated artifacts three files exclude length only.
 * colors = line-level hex / rgb() / hsl(); named-colors only recognized at CSS color declaration positions.
 * config / remark-plugin / theme-template: colors and named-colors only recognized inside style: / style= quotes.
 *
 * Usage
 *  node scripts/gates/verify-surface-tokens.mjs # validate
 *  node scripts/gates/verify-surface-tokens.mjs --update # rewrite baseline (per scope reject increase)
 *  node scripts/gates/verify-surface-tokens.mjs --root <dir> # run on temp copy (negative testing)
 *
 * Exit codes: 0 = all PASS; 1 = any FAIL
 */

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* ───────────────────────── Parameters ───────────────────────── */

const argv = process.argv.slice(2);
const argValue = (name) => {
    const index = argv.indexOf(name);
    return index >= 0 ? argv[index + 1] : undefined;
};
const scriptRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const repoRoot = path.resolve(argValue("--root") ?? scriptRoot);
const update = argv.includes("--update");
const rel = (p) => path.relative(repoRoot, p);

const BASELINE_REL = "docs/surface-token-baseline.json";
/** 2026-11-04 frozen component color literal total. Changing this = loosening ratchet, must record in card comment and go through review. */
const FROZEN_COMPONENT_TOTAL = 84;
// pages legacy tracked in scopes.pages.literals per entry, no more total constant.

const SKIP_DIRS = new Set([
    "node_modules",
    "dist",
    ".git",
    ".astro",
    "test-results",
    "playwright-report",
    ".vite-cache",
    ".wrangler",
]);
const SOURCE_EXT = /\.(astro|ts|tsx|js|mjs|css)$/;

const PX_WHITELIST = new Set(["0px", "1px", "2px"]);
const HEX_RE = /(?<![-\w&])#[0-9a-fA-F]{3,8}\b/g;
const COLOR_FN_RE = /\b(?:rgba?|hsla?)\(/g;
const TAILWIND_RE = /\b(?:tailwind|@apply|@theme)\b/;
const PX_RE = /(?<![\w-])-?(\d+(?:\.\d+)?)px\b/g;
const LENGTH_RE = /(?<![\w.-])-?(\d+(?:\.\d+)?)(rem|em|vh|vw)\b/g;
const LINE_HEIGHT_RE = /line-height\s*:\s*([^;}]+)/gi;
const NAMED_COLOR_RE =
    /(?:^|[;{\s"'])(?:color|background(?:-color)?|border(?:-[a-z]+)?-color|fill|stroke|outline-color)\s*:\s*(white|black|red|orange|blue|green|gray|grey|yellow|purple|pink|lime|cyan)\b/gi;

const LITERAL_KEYS = ["px", "rem", "em", "vh", "vw", "line-height", "colors", "named-colors"];
const GENERATED_LENGTH_FILES = new Set([
    "src/components/Icons/index.ts",
    "src/components/Icons/sprite.ts",
    "src/components/Icons/icon-markup.ts",
]);
/** These three scopes only recognize color literals inside style: / style= quotes (CSS declaration positions). */
const STYLE_ONLY_SCOPES = new Set(["config", "remark-plugin", "theme-template"]);

const SCOPES = {
    pages: { dir: "src/pages" },
    components: { dir: "src/components", excludeAtoms: true },
    config: { dir: "src/config" },
    "remark-plugin": { dir: "src/remark-plugin" },
    "theme-template": { dir: "theme-template/src" },
};

/* ───────────────────────── Tools ───────────────────────── */

const problems = [];
const rows = [];
const addCheck = (id, title, ok, detail, detailProblems = []) => {
    rows.push({ id, title, ok, detail, problems: detailProblems });
    if (!ok) problems.push(...detailProblems.map((problem) => `${id} ${problem}`));
};

function walk(dir, out = []) {
    for (const name of readdirSync(dir)) {
        if (SKIP_DIRS.has(name)) continue;
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) walk(full, out);
        else if (SOURCE_EXT.test(name)) out.push(full);
    }
    return out;
}

const toPosix = (p) => p.split(path.sep).join("/");

/** Generated artifacts must be compatible with CI's `prettier --check .`: format in place after writing. */
function formatWithPrettier(file) {
    const bin = path.join(repoRoot, "node_modules/.bin/prettier");
    if (!existsSync(bin)) return;
    const result = spawnSync(bin, ["--write", "--log-level", "warn", file], {
        cwd: repoRoot,
        stdio: "inherit",
    });
    if (result.status !== 0)
        console.error(
            "prettier --write failed: gate values are unaffected, but the CI lint step will fail",
        );
}

/** Normalize color literals: hex lowercase, collapse whitespace inside functions (rgba(0, 0, 0,.5) → rgba(0,0,0,.5)). */
function normalizeColor(literal) {
    if (literal.startsWith("#")) return literal.toLowerCase();
    const open = literal.indexOf("(");
    return `${literal.slice(0, open)}(${literal
        .slice(open + 1)
        .replace(/\s+/g, "")
        .replace(/\)$/, "")})`;
}

/** Extract color literals from a line; rgb()/hsl() may nest var(), captured by balanced parentheses. */
function scanColorHits(line) {
    const hits = [];
    for (const match of line.matchAll(HEX_RE)) hits.push({ start: match.index, text: match[0] });
    COLOR_FN_RE.lastIndex = 0;
    let match;
    while ((match = COLOR_FN_RE.exec(line)) !== null) {
        let depth = 0;
        let end = match.index;
        for (let i = match.index + match[0].length - 1; i < line.length; i++) {
            if (line[i] === "(") depth++;
            else if (line[i] === ")") {
                depth--;
                if (depth === 0) {
                    end = i + 1;
                    break;
                }
            }
        }
        if (end > match.index)
            hits.push({ start: match.index, text: line.slice(match.index, end) });
    }
    return hits.map((hit) => ({ ...hit, text: normalizeColor(hit.text) }));
}

const isCommentLine = (line) => {
    const trimmed = line.trim();
    return (
        trimmed.startsWith("//") ||
        trimmed.startsWith("/*") ||
        trimmed.startsWith("*") ||
        trimmed.startsWith("<!--")
    );
};

/** Find all var(...) / calc(...) parenthesis ranges on the line for position-based exclusion. */
function functionRanges(line) {
    const ranges = [];
    const re = /\b(?:var|calc)\(/g;
    let match;
    while ((match = re.exec(line)) !== null) {
        const open = line.indexOf("(", match.index);
        let depth = 0;
        for (let i = open; i < line.length; i++) {
            if (line[i] === "(") depth++;
            else if (line[i] === ")") {
                depth--;
                if (depth === 0) {
                    ranges.push([open, i]);
                    break;
                }
            }
        }
    }
    return ranges;
}

const insideRanges = (index, ranges) => ranges.some(([start, end]) => index > start && index < end);

/** Intervals inside `style: "…"` / `style="…"` quotes, for scopes that only recognize CSS declaration positions. */
function styleRanges(line) {
    const out = [];
    const re = /\bstyle\s*[:=]\s*(["'])/g;
    let match;
    while ((match = re.exec(line)) !== null) {
        const quote = match[1];
        const open = match.index + match[0].length;
        const close = line.indexOf(quote, open);
        if (close > open) out.push([open, close]);
    }
    return out;
}

const emptyLiterals = () => Object.fromEntries(LITERAL_KEYS.map((key) => [key, []]));

function scanFile(file, { skipLength = false, scopeName } = {}) {
    const source = readFileSync(file, "utf8");
    const literals = emptyLiterals();
    const tailwind = [];
    const styleOnly = STYLE_ONLY_SCOPES.has(scopeName);
    source.split(/\r?\n/).forEach((line, index) => {
        const where = `${toPosix(rel(file))}:${index + 1}`;
        const sRanges = styleOnly ? styleRanges(line) : null;
        for (const hit of scanColorHits(line)) {
            if (sRanges && !insideRanges(hit.start, sRanges)) continue;
            literals.colors.push(`${where}:${hit.text}`);
        }
        for (const match of line.matchAll(NAMED_COLOR_RE)) {
            const namedStart = match.index + match[0].lastIndexOf(match[1]);
            if (sRanges && !insideRanges(namedStart, sRanges)) continue;
            literals["named-colors"].push(`${where}:${match[1].toLowerCase()}`);
        }
        if (TAILWIND_RE.test(line)) tailwind.push(`${where}: ${line.trim().slice(0, 90)}`);
        if (/@media/.test(line)) return;
        if (isCommentLine(line)) return;
        if (skipLength) return;

        const ranges = functionRanges(line);
        for (const match of line.matchAll(PX_RE)) {
            if (insideRanges(match.index, ranges)) continue;
            if (PX_WHITELIST.has(`${match[1]}px`)) continue;
            literals.px.push(`${where}:${match[0]}`);
        }
        for (const match of line.matchAll(LENGTH_RE)) {
            if (insideRanges(match.index, ranges)) continue;
            if (Number(match[1]) === 0) continue;
            literals[match[2]].push(`${where}:${match[0]}`);
        }
        for (const match of line.matchAll(LINE_HEIGHT_RE)) {
            const value = match[1].trim().replace(/\s*!important$/i, "");
            if (/^var\(/i.test(value)) continue;
            if (!/^-?\d+(?:\.\d+)?$/.test(value)) continue;
            if (Number(value) === 1) continue;
            literals["line-height"].push(`${where}:${value}`);
        }
    });
    return { literals, tailwind };
}

const sortLiterals = (literals) =>
    Object.fromEntries(LITERAL_KEYS.map((key) => [key, [...literals[key]].sort()]));

/* ───────────────────────── SCAN ───────────────────────── */

const scopeData = {};
for (const [name, definition] of Object.entries(SCOPES)) {
    const dir = path.join(repoRoot, definition.dir);
    if (!existsSync(dir)) {
        console.error(`FATAL not found ${definition.dir} (root=${repoRoot})`);
        process.exit(1);
    }
    let files = walk(dir);
    if (definition.excludeAtoms)
        files = files.filter(
            (file) =>
                !toPosix(file).includes("/UI/atom/") && !toPosix(file).includes("/UI/molecule/"),
        );
    const literals = emptyLiterals();
    const tailwind = [];
    for (const file of files) {
        const skipLength = name === "components" && GENERATED_LENGTH_FILES.has(toPosix(rel(file)));
        const scan = scanFile(file, { skipLength, scopeName: name });
        for (const key of LITERAL_KEYS) literals[key].push(...scan.literals[key]);
        tailwind.push(...scan.tailwind);
    }
    scopeData[name] = { files, literals, tailwind };
}

/* ───────────────────────── BASELINE ───────────────────────── */

const baselinePath = path.join(repoRoot, BASELINE_REL);
const previous = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, "utf8")) : null;

function legacyTotals() {
    if (previous?.legacy_totals) return previous.legacy_totals;
    if (previous?.totals) return previous.totals;
    const files = new Set();
    let literals = 0;
    let hex6 = 0;
    let hex3 = 0;
    let colorFunction = 0;
    for (const entry of scopeData.components.literals.colors) {
        const match = entry.match(/^(.*?):\d+:(.*)$/);
        files.add(match[1]);
        literals++;
        if (/^#[0-9a-f]{6}$/.test(match[2])) hex6++;
        else if (/^#[0-9a-f]{3}$/.test(match[2])) hex3++;
        else colorFunction++;
    }
    return { files: files.size, literals, hex6, hex3, color_function: colorFunction };
}

function buildBaseline() {
    const scopes = {};
    for (const [name, data] of Object.entries(scopeData)) {
        scopes[name] = { files: data.files.length, literals: sortLiterals(data.literals) };
    }
    return {
        version: 2,
        generated_by: "node scripts/gates/verify-surface-tokens.mjs --update",
        rules: {
            pages: "src/pages/**: eight-key literals registered individually in scopes.pages.literals, only decrease not increase; Tailwind = 0.",
            components:
                "src/components/** (UI/atom, UI/molecule determined by verify-atoms): eight-key literals registered individually in scopes.components.literals; frozen_total=84 is v1 color historical ceiling, not included in length sum.",
            config: "src/config/**: eight-key literals registered individually; named colors only recognized at CSS color declaration positions, object fields registered as known gaps.",
            "remark-plugin":
                "src/remark-plugin/**: eight-key literals registered individually; SVG fill/stroke attributes registered as known gaps.",
            "theme-template":
                "theme-template/src/**: template copy matches site caliber, billed separately; all eight keys must appear.",
        },
        frozen_total: previous?.frozen_total ?? FROZEN_COMPONENT_TOTAL,
        legacy_totals: legacyTotals(),
        scopes,
    };
}

const measured = buildBaseline();

const counts = (name, keys = LITERAL_KEYS) =>
    keys.map((key) => `${key}=${scopeData[name].literals[key].length}`).join(" ");

if (update) {
    if (previous?.scopes) {
        for (const name of Object.keys(SCOPES)) {
            const beforeScope = previous.scopes[name]?.literals;
            if (!beforeScope) continue;
            for (const key of LITERAL_KEYS) {
                const before = (beforeScope[key] ?? []).length;
                const after = measured.scopes[name].literals[key].length;
                if (after > before) {
                    console.error(
                        `reject baseline relaxation:${name}.${key} ${before} → ${after}first remove added literals (use tokens), then tighten baseline.`,
                    );
                    process.exit(1);
                }
            }
        }
    }
    writeFileSync(baselinePath, `${JSON.stringify(measured, null, 4)}\n`, "utf8");
    formatWithPrettier(baselinePath);
    console.log(`updated ${BASELINE_REL}`);
    for (const name of Object.keys(SCOPES))
        console.log(`  ${name}: files=${scopeData[name].files.length} ${counts(name)}`);
    console.log(
        `  legacy_totals: ${measured.legacy_totals.files} file / ${measured.legacy_totals.literals} items (v1 spec)`,
    );
    process.exit(0);
}

if (!previous) {
    console.error(
        `FATAL missing ${BASELINE_REL}; run node scripts/gates/verify-surface-tokens.mjs --update first`,
    );
    process.exit(1);
}
if (!previous.scopes) {
    console.error(`FATAL ${BASELINE_REL} not v2 (missing scopes); run --update migration first`);
    process.exit(1);
}

function compareScope(name, keys) {
    const result = [];
    const allowed = previous.scopes[name]?.literals;
    if (!allowed) return [`${name}: baseline missing scopes.${name}.literals`];
    for (const key of keys) {
        if (!Array.isArray(allowed[key])) {
            result.push(`${name}: baseline missing ${key} Key`);
            continue;
        }
        const pool = [...allowed[key]];
        for (const entry of scopeData[name].literals[key]) {
            const index = pool.indexOf(entry);
            if (index === -1) result.push(`${entry}: added ${key} Literal`);
            else pool.splice(index, 1);
        }
        for (const leftover of pool)
            result.push(
                `${leftover}: in baseline ${key} no longer exists (use --update to tighten)`,
            );
    }
    return result;
}

/* ───────────────────────── P1 PAGE COLORS ───────────────────────── */

const pageColorKeys = ["colors", "named-colors"];
const pageColorProblems = compareScope("pages", pageColorKeys);
addCheck(
    "P1",
    "src/pages/** color literals only decrease, not increase (including named colors)",
    pageColorProblems.length === 0,
    counts("pages", pageColorKeys),
    pageColorProblems,
);

/* ───────────────────────── P2 PAGE TAILWIND ───────────────────────── */

addCheck(
    "P2",
    "src/pages/** Tailwind / @apply / @theme = 0",
    scopeData.pages.tailwind.length === 0,
    `Hits ${scopeData.pages.tailwind.length}`,
    scopeData.pages.tailwind,
);

/* ───────────────────────── P3 PAGE SIZING & LINE HEIGHT ───────────────────────── */

const sizeKeys = ["px", "rem", "em", "vh", "vw", "line-height"];
const pageSizeProblems = compareScope("pages", sizeKeys);
addCheck(
    "P3",
    "src/pages/** sizes and unitless line-height only decrease, not increase",
    pageSizeProblems.length === 0,
    counts("pages", sizeKeys),
    pageSizeProblems,
);

/* ───────────────────────── C1 COMPONENT COLORS ───────────────────────── */

const componentColorProblems = compareScope("components", pageColorKeys);
const componentsColorTotal = scopeData.components.literals.colors.length;
if (componentsColorTotal > FROZEN_COMPONENT_TOTAL)
    componentColorProblems.push(
        `total component literals ${componentsColorTotal} > frozen upper limit ${FROZEN_COMPONENT_TOTAL}`,
    );
const baselineColorTotal = previous.scopes.components.literals.colors.length;
addCheck(
    "C1",
    "src/components/** colors only decrease, not increase (baseline ratchet)",
    componentColorProblems.length === 0,
    `${counts("components", pageColorKeys)} · upper limit ${FROZEN_COMPONENT_TOTAL} · baseline colors ${baselineColorTotal} items`,
    componentColorProblems,
);

/* ───────────────────────── C2 COMPONENT TAILWIND ───────────────────────── */

addCheck(
    "C2",
    "src/components/** Tailwind / @apply / @theme = 0",
    scopeData.components.tailwind.length === 0,
    `Hits ${scopeData.components.tailwind.length}`,
    scopeData.components.tailwind,
);

/* ───────────────────────── C3 COMPONENT SIZING & LINE HEIGHT ───────────────────────── */

const componentSizeProblems = compareScope("components", sizeKeys);
addCheck(
    "C3",
    "src/components/** sizes and unitless line-height only decrease, not increase",
    componentSizeProblems.length === 0,
    counts("components", sizeKeys),
    componentSizeProblems,
);

/* ───────────────────────── X1–X3 NEW SCOPES ───────────────────────── */

for (const [id, name, title] of [
    ["X1", "config", "src/config/** eight-key literals only decrease, not increase"],
    ["X2", "remark-plugin", "src/remark-plugin/** eight-key literals only decrease, not increase"],
    [
        "X3",
        "theme-template",
        "theme-template/src/** eight-key literals only decrease, not increase",
    ],
]) {
    const scopeProblems = compareScope(name, LITERAL_KEYS);
    addCheck(id, title, scopeProblems.length === 0, counts(name), scopeProblems);
}

/* ───────────────────────── Output ───────────────────────── */

const pad = (text, width) => {
    const visual = [...text].reduce((sum, char) => sum + (/[\u4e00-\u9fff]/.test(char) ? 2 : 1), 0);
    return text + " ".repeat(Math.max(0, width - visual));
};

console.log("P5 ratchet gate (surface tokens)");
console.log(`root: ${repoRoot}`);
console.log("");
for (const row of rows) {
    console.log(
        `${row.id.padEnd(4)} ${pad(row.title, 44)} ${row.ok ? "PASS" : "FAIL"}  ${row.detail}`,
    );
    for (const problem of row.problems) console.log(`     - ${problem}`);
}

console.log("");
for (const name of Object.keys(SCOPES)) console.log(`${name}: ${counts(name)}`);

const failed = rows.filter((row) => !row.ok);
console.log("");
if (failed.length) {
    console.log(`RESULT FAIL  ${failed.length}/${rows.length} item failed`);
    process.exit(1);
}
console.log(
    `RESULT PASS  ${rows.length}/${rows.length} items pass components_colors=${componentsColorTotal}/${FROZEN_COMPONENT_TOTAL} frozen_total=${previous.frozen_total ?? FROZEN_COMPONENT_TOTAL}`,
);
