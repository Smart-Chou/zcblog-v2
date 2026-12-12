#!/usr/bin/env node
/**
 * verify-surface-tokens.mjs — P5 棘轮（按 scope 分账，基线只减不增）
 *
 * 扫描面（每个 scope 的 literals 均按八个种类键分账）：
 *   pages          src/pages/**
 *   components     src/components/**（UI/atom、UI/molecule 由 verify-atoms 的 A2/A7 判）
 *   config         src/config/**
 *   remark-plugin  src/remark-plugin/**
 *   theme-template theme-template/src/**
 *
 * 八键：px / rem / em / vh / vw / line-height / colors / named-colors。
 * 长度排除 @media 行、整行注释、var() 与 calc() 内；生成物三文件只排除长度。
 * colors 为行级 hex / rgb() / hsl()；named-colors 只认 CSS 颜色声明位置。
 * config / remark-plugin / theme-template：colors 与 named-colors 只认 style: / style= 引号内的声明位置。
 *
 * 用法
 *   node scripts/gates/verify-surface-tokens.mjs            # 校验
 *   node scripts/gates/verify-surface-tokens.mjs --update   # 重写基线（逐 scope 拒绝变长）
 *   node scripts/gates/verify-surface-tokens.mjs --root <dir>  # 对临时副本跑（负向测试用）
 *
 * 退出码：0 = 全 PASS；1 = 有 FAIL
 */

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* ───────────────────────── 参数 ───────────────────────── */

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
/** 2026-11-04 冻结的组件颜色字面量总数。改这里 = 放宽棘轮，必须写进卡评论并走 review。 */
const FROZEN_COMPONENT_TOTAL = 84;
// pages 的存量在 scopes.pages.literals 里逐条登记，不再有总数常量。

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
/** 这三个 scope 的颜色字面量只认 style: / style= 引号内的 CSS 声明位置。 */
const STYLE_ONLY_SCOPES = new Set(["config", "remark-plugin", "theme-template"]);

const SCOPES = {
    pages: { dir: "src/pages" },
    components: { dir: "src/components", excludeAtoms: true },
    config: { dir: "src/config" },
    "remark-plugin": { dir: "src/remark-plugin" },
    "theme-template": { dir: "theme-template/src" },
};

/* ───────────────────────── 工具 ───────────────────────── */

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

/** 生成物必须与 CI 的 `prettier --check .` 相容：写完就地格式化。 */
function formatWithPrettier(file) {
    const bin = path.join(repoRoot, "node_modules/.bin/prettier");
    if (!existsSync(bin)) return;
    const result = spawnSync(bin, ["--write", "--log-level", "warn", file], {
        cwd: repoRoot,
        stdio: "inherit",
    });
    if (result.status !== 0)
        console.error("prettier --write 失败：门禁值不受影响，但 CI 的 lint 会红");
}

/** 归一化颜色字面量：hex 小写、函数内空白压掉（rgba(0, 0, 0, .5) → rgba(0,0,0,.5)）。 */
function normalizeColor(literal) {
    if (literal.startsWith("#")) return literal.toLowerCase();
    const open = literal.indexOf("(");
    return `${literal.slice(0, open)}(${literal
        .slice(open + 1)
        .replace(/\s+/g, "")
        .replace(/\)$/, "")})`;
}

/** 抓一行里的颜色字面量；rgb()/hsl() 允许嵌套 var()，按括号配平截取。 */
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

/** 找出本行所有 var( … ) / calc( … ) 的括号区间，供「按位置」排除。 */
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

/** `style: "…"` / `style="…"` 引号内的区间，供只认 CSS 声明位置的 scope 使用。 */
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

/* ───────────────────────── 扫描 ───────────────────────── */

const scopeData = {};
for (const [name, definition] of Object.entries(SCOPES)) {
    const dir = path.join(repoRoot, definition.dir);
    if (!existsSync(dir)) {
        console.error(`FATAL 找不到 ${definition.dir}（root=${repoRoot}）`);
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

/* ───────────────────────── 基线 ───────────────────────── */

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
            pages: "src/pages/**：八键字面量逐条登记在 scopes.pages.literals，只减不增；Tailwind = 0。",
            components:
                "src/components/**（UI/atom、UI/molecule 由 verify-atoms 判）：八键字面量逐条登记在 scopes.components.literals；frozen_total=84 是 v1 颜色历史上限，不参与长度求和。",
            config: "src/config/**：八键字面量逐条登记；命名色只认 CSS 颜色声明位置，对象字段登记为已知缺口。",
            "remark-plugin":
                "src/remark-plugin/**：八键字面量逐条登记；SVG fill/stroke 属性登记为已知缺口。",
            "theme-template":
                "theme-template/src/**：模板副本与站点同口径，单独分账；八键均须出现。",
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
                        `拒绝放宽基线：${name}.${key} ${before} → ${after}。先清掉新增的字面量（用 token），再收紧基线。`,
                    );
                    process.exit(1);
                }
            }
        }
    }
    writeFileSync(baselinePath, `${JSON.stringify(measured, null, 4)}\n`, "utf8");
    formatWithPrettier(baselinePath);
    console.log(`更新 ${BASELINE_REL}`);
    for (const name of Object.keys(SCOPES))
        console.log(`  ${name}: files=${scopeData[name].files.length} ${counts(name)}`);
    console.log(
        `  legacy_totals: ${measured.legacy_totals.files} 文件 / ${measured.legacy_totals.literals} 条（v1 口径）`,
    );
    process.exit(0);
}

if (!previous) {
    console.error(
        `FATAL 缺 ${BASELINE_REL}；先跑 node scripts/gates/verify-surface-tokens.mjs --update`,
    );
    process.exit(1);
}
if (!previous.scopes) {
    console.error(`FATAL ${BASELINE_REL} 不是 v2（缺 scopes）；先跑 --update 迁移`);
    process.exit(1);
}

function compareScope(name, keys) {
    const result = [];
    const allowed = previous.scopes[name]?.literals;
    if (!allowed) return [`${name}: 基线缺 scopes.${name}.literals`];
    for (const key of keys) {
        if (!Array.isArray(allowed[key])) {
            result.push(`${name}: 基线缺 ${key} 键`);
            continue;
        }
        const pool = [...allowed[key]];
        for (const entry of scopeData[name].literals[key]) {
            const index = pool.indexOf(entry);
            if (index === -1) result.push(`${entry}: 新增 ${key} 字面量`);
            else pool.splice(index, 1);
        }
        for (const leftover of pool)
            result.push(`${leftover}: 基线里的 ${key} 已不存在（用 --update 收紧）`);
    }
    return result;
}

/* ───────────────────────── P1 页面颜色 ───────────────────────── */

const pageColorKeys = ["colors", "named-colors"];
const pageColorProblems = compareScope("pages", pageColorKeys);
addCheck(
    "P1",
    "src/pages/** 颜色字面量只减不增（含命名色）",
    pageColorProblems.length === 0,
    counts("pages", pageColorKeys),
    pageColorProblems,
);

/* ───────────────────────── P2 页面 Tailwind ───────────────────────── */

addCheck(
    "P2",
    "src/pages/** Tailwind / @apply / @theme = 0",
    scopeData.pages.tailwind.length === 0,
    `命中 ${scopeData.pages.tailwind.length}`,
    scopeData.pages.tailwind,
);

/* ───────────────────────── P3 页面尺寸与行高 ───────────────────────── */

const sizeKeys = ["px", "rem", "em", "vh", "vw", "line-height"];
const pageSizeProblems = compareScope("pages", sizeKeys);
addCheck(
    "P3",
    "src/pages/** 尺寸与无单位 line-height 只减不增",
    pageSizeProblems.length === 0,
    counts("pages", sizeKeys),
    pageSizeProblems,
);

/* ───────────────────────── C1 组件颜色 ───────────────────────── */

const componentColorProblems = compareScope("components", pageColorKeys);
const componentsColorTotal = scopeData.components.literals.colors.length;
if (componentsColorTotal > FROZEN_COMPONENT_TOTAL)
    componentColorProblems.push(
        `组件字面量总数 ${componentsColorTotal} > 冻结上限 ${FROZEN_COMPONENT_TOTAL}`,
    );
const baselineColorTotal = previous.scopes.components.literals.colors.length;
addCheck(
    "C1",
    "src/components/** 颜色只减不增（基线棘轮）",
    componentColorProblems.length === 0,
    `${counts("components", pageColorKeys)} · 上限 ${FROZEN_COMPONENT_TOTAL} · 基线颜色 ${baselineColorTotal} 条`,
    componentColorProblems,
);

/* ───────────────────────── C2 组件 Tailwind ───────────────────────── */

addCheck(
    "C2",
    "src/components/** Tailwind / @apply / @theme = 0",
    scopeData.components.tailwind.length === 0,
    `命中 ${scopeData.components.tailwind.length}`,
    scopeData.components.tailwind,
);

/* ───────────────────────── C3 组件尺寸与行高 ───────────────────────── */

const componentSizeProblems = compareScope("components", sizeKeys);
addCheck(
    "C3",
    "src/components/** 尺寸与无单位 line-height 只减不增",
    componentSizeProblems.length === 0,
    counts("components", sizeKeys),
    componentSizeProblems,
);

/* ───────────────────────── X1–X3 新 scope ───────────────────────── */

for (const [id, name, title] of [
    ["X1", "config", "src/config/** 八键字面量只减不增"],
    ["X2", "remark-plugin", "src/remark-plugin/** 八键字面量只减不增"],
    ["X3", "theme-template", "theme-template/src/** 八键字面量只减不增"],
]) {
    const scopeProblems = compareScope(name, LITERAL_KEYS);
    addCheck(id, title, scopeProblems.length === 0, counts(name), scopeProblems);
}

/* ───────────────────────── 输出 ───────────────────────── */

const pad = (text, width) => {
    const visual = [...text].reduce((sum, char) => sum + (/[\u4e00-\u9fff]/.test(char) ? 2 : 1), 0);
    return text + " ".repeat(Math.max(0, width - visual));
};

console.log("P5 棘轮门禁（surface tokens）");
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
    console.log(`RESULT FAIL  ${failed.length}/${rows.length} 项不通过`);
    process.exit(1);
}
console.log(
    `RESULT PASS  ${rows.length}/${rows.length} 项通过  components_colors=${componentsColorTotal}/${FROZEN_COMPONENT_TOTAL} frozen_total=${previous.frozen_total ?? FROZEN_COMPONENT_TOTAL}`,
);
