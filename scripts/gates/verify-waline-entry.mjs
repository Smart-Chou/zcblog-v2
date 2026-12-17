#!/usr/bin/env node
/**
 * verify-waline-entry.mjs — @waline/client 入口与组件禁用门禁
 *
 * `@waline/client@3.17.0` 的默认入口 `.`（dist/slim.js）与 `./full` 都导出列表 / 最新评论
 * 等组件；只拦 `./full` 会漏掉默认入口。本门禁把「站点只用评论与浏览量入口」写成静态判据：
 *
 *   入口白名单：模块说明符（剥掉 `?query` / `#hash` 后）只允许
 *     `@waline/client`、`@waline/client/pageview`、`@waline/client/waline.css`、
 *     `@waline/client/waline-meta.css`、`@waline/client/style`、`@waline/client/meta`；
 *     其余 `@waline/client/...` 子路径（含 `/full`、`/component`、`/comment`、`/dist/*`）一律 FAIL。
 *   禁用标识符：列表 / 最新评论组件名（大写与小写首字母各一种）在扫描文件中出现即 FAIL，
 *     同时覆盖 `Waline.X` 属性访问与 `waline["X"]` 下标访问。
 *   CDN 脚本：`.astro` / `.html` 里的 `<script ... src="...waline...js">` 即 FAIL。
 *
 * 扫描面：`src/**`、`e2e/**`、`scripts/**`（排除本脚本自身）、`packages/**`、
 * `theme-template/**`、`apps/**` 与根 `astro.config.mjs`；只读
 * `.astro` / `.ts` / `.tsx` / `.js` / `.mjs` / `.cjs` / `.html`，跳过 node_modules / dist / 缓存目录。
 * 不扫 dist：当前构建产物的 `waline.*.js` 仍含上游组件代码（slim.js 自带），不属本门禁判据。
 *
 * 用法
 *   node scripts/gates/verify-waline-entry.mjs              # 校验
 *   node scripts/gates/verify-waline-entry.mjs --root <dir> # 对临时副本跑（负向测试用）
 *
 * 退出码：0 = 全 PASS；1 = 有违反或参数 / root 不可用。
 * 汇总行固定为 `RESULT PASS  files=N violations=0`，供 CI / 卡验收直接 grep。
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* ───────────────────────── 参数 ───────────────────────── */

const argv = process.argv.slice(2);
const scriptRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function parseArgs(args) {
    let root = null;
    for (let i = 0; i < args.length; i += 1) {
        const token = args[i];
        if (token === "--root") {
            const value = args[i + 1];
            if (!value || value.startsWith("--")) return { error: `--root 缺少 <dir>` };
            root = value;
            i += 1;
            continue;
        }
        return { error: `不支持参数：${token}（只接受 --root <dir>）` };
    }
    return { root };
}

const parsed = parseArgs(argv);
if (parsed.error) {
    console.error(`✗ ${parsed.error}`);
    console.log("RESULT FAIL  files=0 violations=0（参数错误）");
    process.exit(1);
}
const repoRoot = path.resolve(parsed.root ?? scriptRoot);
if (!existsSync(repoRoot) || !statSync(repoRoot).isDirectory()) {
    console.error(`✗ root 不存在或不是目录：${repoRoot}`);
    console.log("RESULT FAIL  files=0 violations=0（root 不可用，拒绝空转通过）");
    process.exit(1);
}

/* ───────────────────────── 常量 ───────────────────────── */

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

// 拆段拼接，避免脚本自身被扫中（同 scripts/check-personalization.mjs 的做法）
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

/* ───────────────────────── 工具 ───────────────────────── */

const toPosix = (p) => p.split(path.sep).join("/");
const rel = (p) => toPosix(path.relative(repoRoot, p));

function walk(dir, out) {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        let isDir = entry.isDirectory();
        let isFile = entry.isFile();
        if (entry.isSymbolicLink()) {
            // 只跟文件软链（如 src/components/UI/Badge.astro → packages/ui/src/Badge.astro）；
            // 不跟目录软链，避免绕回 node_modules 或形成环。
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
                message: `禁止的 @waline/client 入口 "${raw}"（只允许 ${[...ALLOWED_SPECIFIERS].map((s) => `"${s}"`).join(" / ")}）`,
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
            message: `禁止使用 Waline 组件标识符 "${match[0]}"`,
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
            message: `禁止用 <script src> 引入 Waline 客户端："${src}"`,
        });
    }
}

/* ───────────────────────── 主流程 ───────────────────────── */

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

console.log("Waline 入口禁用门禁（@waline/client 白名单入口 · 禁止列表 / 最新评论组件）");
console.log(`root: ${repoRoot}`);
console.log(`扫描文件: ${files.length}`);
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
