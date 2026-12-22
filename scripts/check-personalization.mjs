#!/usr/bin/env node
/**
 * check-personalization.mjs — 去个人化门禁
 *
 * 扫描仓库中的个人标识（域名 / 昵称 / 邮箱 / 用户 ID 等）：
 *   --mode=personal（默认）：命中仅允许出现在白名单文件中，出现新泄漏点即失败
 *   --mode=theme            ：任何命中都失败（已发布包的 npm 身份、LICENSE/NOTICE/package.json 署名与根 README 除外；
 *                             公开仓库 slug `smart-chou` 也放行；用于主题快照与公开导出时的门禁）
 *   --mode=dist             ：扫「站点产物 / overlay 源目录」，只认身份串（昵称、个人域名），
 *                             大小写敏感（与 demo.yml 原 grep 同口径）；`@marxchou/dogeared-*`
 *                             这类 npm 包名不算身份，命中行数单独打印。用于 R-50 demo 漂移门禁。
 *   --dir=<path>            ：扫描指定目录而非当前仓库（用于对生成的快照做门禁）
 *
 * 用法:
 *   node scripts/check-personalization.mjs                          # 个人仓自检
 *   node scripts/check-personalization.mjs --mode=theme --dir=/tmp/dogeared
 *   node scripts/check-personalization.mjs --mode=dist --dir=/tmp/demo/dist
 */

import { execSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const SELF = "scripts/check-personalization.mjs";
const MODE = process.argv.find((a) => a.startsWith("--mode="))?.split("=")[1] ?? "personal";
if (!["personal", "theme", "dist"].includes(MODE)) {
    console.error(`✗ 未知 mode：${MODE}（可选 personal / theme / dist）`);
    process.exit(2);
}
const DIR = process.argv.find((a) => a.startsWith("--dir="))?.split("=")[1] ?? null;
const ROOT = DIR ? path.resolve(DIR) : process.cwd();
if (MODE === "dist" && !DIR) {
    console.error("✗ --mode=dist 必须配 --dir=<dist 或 overlay 目录>");
    process.exit(2);
}

// 个人标识模式：拆段拼接，避免脚本自身被扫中
const P = (...parts) => new RegExp(parts.join(""), "i");
const PATTERNS = [
    P("marx", "chou"),
    P("mif", "sh"),
    P("z1853838", "3923"),
    P("zc", "ily"),
    P("1246", "668"),
    P("chow", "cong"),
];

/** 主题模式额外禁止的旧账号、旧品牌与旧设计稿名。 */
const THEME_EXTRA_PATTERNS = [
    P("Smart", "-Chou"),
    P("Marx", "'s Blog"),
    P("marx", "_s_blog"),
    P("dogeared", "-v2"),
    /周聪/,
];

/**
 * dist 模式的身份串：大小写敏感，与 `demo.yml` 原来那行 grep 完全同口径
 * （昵称 MarxChou / 昵称缩写 MIFSH / 个人域名 mcc.im）。
 * npm 包名 `@marxchou/dogeared-*` 是全小写，因此不会被当成站点身份。
 */
const DIST_PATTERNS = [
    new RegExp("MIF" + "SH"),
    new RegExp("mcc" + "\\." + "im"),
    new RegExp("Marx" + "Chou"),
];
/** dist 模式下允许出现、只做计数的包名标识（`@marxchou/` scope）。 */
const DIST_PACKAGE_IDENTITY = new RegExp("@" + "marx" + "chou/", "i");

/** 主题模式允许保留的已发布包身份（含源码转义形式、URL 编码与 npm pack 产物名）。 */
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

/** 公开仓库 slug（小写）在主题模式下放行；`Smart-Chou` 仍会被旧账号规则拦下。 */
const THEME_REPO_IDENTITY = /\bsmart-chou\b/g;

// personal 模式白名单（这些文件出现个人值为预期）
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

// files：相对 ROOT 的 posix 路径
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
    if (text.includes("\u0000")) continue; // 跳过二进制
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

// 主题模式允许保留的署名类文件（作者致谢 / License / 包元数据）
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
        `[check-personalization:dist] 扫描 ${files.length} 个文件｜身份串命中 ${leaked.length} 处` +
            `｜允许的包名标识（${DIST_PACKAGE_IDENTITY.source}）${packageIdentityHits.length} 行`,
    );
    for (const h of leaked) console.log(`  ${h.file}:${h.line}  ${h.text}`);
    if (leaked.length > 0) {
        console.error(`\n❌ 产物/overlay 里还有 ${leaked.length} 处站点身份串（R-50）`);
        process.exit(1);
    }
    console.log(
        `RESULT PASS  scanned=${files.length} identity_hits=0 package_identity_lines=${packageIdentityHits.length}`,
    );
    process.exit(0);
}

console.log(
    `[check-personalization:${MODE}] 扫描 ${files.length} 个文件｜命中 ${hits.length} 处，白名单外 ${leaked.length} 处` +
        (MODE === "theme" ? `｜已放行包身份 ${packageIdentityHits.length} 行` : ""),
);
for (const h of leaked) console.log(`  ${h.file}:${h.line}  ${h.text}`);

if (leaked.length > 0) {
    console.error(`\n❌ 发现 ${leaked.length} 处白名单外的个人标识`);
    process.exit(1);
}
console.log("✅ 门禁通过：白名单外零个人标识");
