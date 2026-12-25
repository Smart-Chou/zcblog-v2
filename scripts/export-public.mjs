#!/usr/bin/env node
/**
 * export-public.mjs — export public theme source tree from private working repo
 *
 * Flow: allowlist copy → theme-template overlay (overlay files only) → text sanitization →
 * Remove personalization gate (check-personalization --mode=theme) → residual scan → Export report.
 *
 *  Usage:
 *   node scripts/export-public.mjs --dry-run
 *   node scripts/export-public.mjs --out /tmp/dogeared-export --force
 *   node scripts/export-public.mjs --out ../dogeared --force
 *
 * Parameters:
 *  --out <dir> output directory (default ../dogeared-public)
 *  --force clear output directory if not empty
 *  --dry-run only compute and print, do not write any files
 *  --template <dir> template directory (default theme-template)
 *  --with-screenshots export e2e/__screenshots__ together (excluded by default)
 *  --no-gate skip check-personalization gate (residual scan still fails the export)
 *  --report <path> report path (default <out>.report.md, placed outside export directory)
 *
 * Exit codes: 0 = export complete (gate passes and residual scan has 0 hits);
 * 1 = param / IO / gate / residual scan failure
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    rmSync,
    statSync,
    symlinkSync,
    writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as prettier from "prettier";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/* ───────────────────────── Parameters ───────────────────────── */

const argv = process.argv.slice(2);
const hasFlag = (name) => argv.includes(`--${name}`);
const argValue = (name) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : null;
};

const DRY_RUN = hasFlag("dry-run");
const FORCE = hasFlag("force");
const WITH_SCREENSHOTS = hasFlag("with-screenshots");
const NO_GATE = hasFlag("no-gate");
const OUT = path.resolve(
    process.cwd(),
    argValue("out") ?? path.join(ROOT, "..", "dogeared-public"),
);
const TEMPLATE_DIR = argValue("template") ?? "theme-template";
// Report placed outside export directory to avoid committing to public repo and to prevent check-personalization from treating rule IDs in the report as leaks
const REPORT_PATH = argValue("report") ?? `${OUT}.report.md`;

/* ───────────────────────── Public Manifest ───────────────────────── */

const PUBLIC_ALLOW = [
    // Root config
    ".changeset/config.json",
    ".editorconfig",
    ".env.example",
    ".npmrc",
    ".prettierignore",
    ".prettierrc.mjs",
    "CHANGELOG.md",
    "LICENSE",
    "NOTICE",
    "astro.config.mjs",
    "package.json",
    "playwright.config.ts",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "tsconfig.json",
    "vercel.json",
    "vitest.config.ts",
    // Theme-level GitHub automation
    ".github/ISSUE_TEMPLATE/friend-link.yml",
    ".github/scripts/friend-link.mjs",
    ".github/workflows/friend-link.yml",
    ".github/workflows/release.yml",
    // Theme source (O-layer personal config / data / content / assets covered by template, not in allowlist)
    "src/components/**",
    "src/content.config.ts",
    "src/data/adapters/**",
    "src/data/i18n/**",
    "src/env.d.ts",
    "src/integrations/**",
    "src/layouts/**",
    "src/pages/**",
    "src/remark-plugin/**",
    "src/rehype-plugin/**",
    "src/schemas/**",
    "src/scripts/**",
    "src/styles/**",
    "src/types/**",
    "src/utils/**",
    "src/config/index.ts",
    "src/config/radio.ts",
    "src/config/radio-flags.ts",
    // Theme-level static assets
    "public/assets/rss/**",
    "public/favicon.*",
    "public/fonts/**",
    "public/icons.svg",
    "public/logo.webp",
    "public/_headers",
    "public/_redirects",
    // Publishable packages
    "packages/**",
    // Build / gate / release / visual scripts
    "scripts/**",
    // Example overlay
    "apps/demo/**",
    // Testing
    "e2e/**",
    // Public contract docs
    "docs/06-performance-budget.md",
    "docs/DESIGN.md",
    "docs/component-inventory.json",
    "docs/deploy-matrix.md",
    "docs/licenses/**",
    "docs/npm-consumer.md",
    "docs/overlay-contract.md",
    "docs/package-boundary.md",
    "docs/release.md",
    "docs/surface-token-baseline.json",
    "docs/upgrade.md",
    // Hard rules
    "rules/**",
];

const PUBLIC_DENY = [
    // Private repo tools / personal deploy
    "scripts/check-personalization.mjs",
    "scripts/export-public.mjs",
    "scripts/snapshot-theme.mjs",
    "scripts/paid-admin.mjs",
    "scripts/paid-codes.mjs",
    "scripts/paid-import.mjs",
    "src/scripts/__tests__/export-public.test.ts",
    // Tentative assets (330 PNGs, included only in --with-screenshots)
    "e2e/__screenshots__/**",
];

// Template takes only overlay files; package.json expired, design-guide and DESIGN.md duplicate, all excluded
// Template also provides public rules/ci-gates.md, overriding the exported private gate doc
const TEMPLATE_ALLOW = [
    "README.md",
    "AGENTS.md",
    "CONTRIBUTING.md",
    "rules/ci-gates.md",
    ".gitignore",
    ".github/workflows/ci.yml",
    ".github/workflows/deploy.yml",
    "public/**",
    "screenshots/**",
    "src/assets/**",
    "src/config/site.ts",
    "src/config/feature.ts",
    "src/config/ui.ts",
    "src/config/services.ts",
    "src/content/**",
    "src/data/*.json",
    "src/data/entities/**",
];

/* ───────────────────────── Text Sanitization ───────────────────────── */

// Per-file replacements (i18n site copy, following snapshot-theme.mjs terminology)
const FILE_REWRITES = [
    {
        file: "src/data/i18n/zh.json",
        id: "i18n-zh-title",
        from: /"title": "Marx's Blog"/g,
        to: '"title": "Dogeared"',
    },
    {
        file: "src/data/i18n/zh.json",
        id: "i18n-zh-subtitle",
        from: /"subtitle": "这里没有答案，但有同路人。"/g,
        to: '"subtitle": "写下你的想法，折起这一角。"',
    },
    {
        file: "src/data/i18n/zh.json",
        id: "i18n-zh-description",
        from: /"description": "MarxChou 的个人博客。非科班独立开发者，记录工具调研、踩坑解法、想法验证与收入数据。"/g,
        to: '"description": "Dogeared 主题的演示站点：记录工具、教程与想法。"',
    },
    {
        file: "src/data/i18n/zh.json",
        id: "i18n-zh-cover-alt",
        from: /"coverImageAlt": "Marx's Blog Cover"/g,
        to: '"coverImageAlt": "Dogeared Cover"',
    },
    {
        file: "src/data/i18n/en.json",
        id: "i18n-en-title",
        from: /"title": "Marx's Blog"/g,
        to: '"title": "Dogeared"',
    },
    {
        file: "src/data/i18n/en.json",
        id: "i18n-en-subtitle",
        from: /"subtitle": "No answers here, just fellow travelers."/g,
        to: '"subtitle": "Write it down, fold the corner."',
    },
    {
        file: "src/data/i18n/en.json",
        id: "i18n-en-description",
        from: /"description": "Personal blog of MarxChou — a non-CS indie developer in Shenzhen, building SaaS products from scratch with AI-assisted coding\. Documenting tool explorations, pitfalls, idea validation, and revenue data\."/g,
        to: '"description": "Demo site for Dogeared — notes on tools, tutorials, and ideas."',
    },
    {
        file: "src/data/i18n/en.json",
        id: "i18n-en-cover-alt",
        from: /"coverImageAlt": "Marx's Blog Cover"/g,
        to: '"coverImageAlt": "Dogeared Cover"',
    },
];

// Per-file replacements: public repo keeps release-chain docs but removes personal npm account and bare scope references
const PATH_REWRITES = [
    {
        file: "src/components/Index/HeroMasthead.astro",
        id: "brand-comment-example",
        from: /Marx's Blog → Marx \/ Blog/g,
        to: "Example's Blog → Example / Blog",
    },
    {
        file: "apps/demo/README.md",
        id: "demo-deploy-section",
        from: /## 部署到 Cloudflare Pages 预览（不动生产）[\s\S]*?(?=## 已知限制)/,
        to: [
            "## 部署到 Cloudflare Pages",
            "",
            "`apps/demo` 可作为 Cloudflare Pages 的示例站点：",
            "",
            "```bash",
            'SITE_URL="https://demo.example.com" \\',
            "  node scripts/create-site.mjs --overlay apps/demo --out /tmp/demo --build --install",
            "node scripts/gates/verify-deploy-artifacts.mjs /tmp/demo/dist \\",
            '  --target cloudflare --expect-site "https://demo.example.com"',
            "npx wrangler pages deploy /tmp/demo/dist --project-name <pages-project> --branch demo",
            "```",
            "",
            "`SITE_URL` 必须和站点实际域名一致，否则 canonical / sitemap 会指回默认域名。",
            "",
            "",
        ].join("\n"),
    },
    {
        file: "apps/demo/README.md",
        id: "demo-identity-scan",
        from: /命中 \*\*0\*\* 次（判据 `node scripts\/check-personalization\.mjs --mode=dist --dir=<dist\|overlay>`，\n  与 CI 同一条命令）；/,
        to: "命中 **0** 次（由站点身份检查判定，与 CI 同一条命令）；",
    },
    {
        file: "scripts/gates/check-relative-assets.py",
        id: "usage-path",
        from: /scripts\/check-relative-assets\.py/g,
        to: "scripts/gates/check-relative-assets.py",
    },
    {
        file: "scripts/gates/check-legacy-keys.py",
        id: "usage-path",
        from: /scripts\/check-legacy-keys\.py/g,
        to: "scripts/gates/check-legacy-keys.py",
    },
    {
        file: "src/components/Layout/Footer.astro",
        id: "script-path",
        from: /scripts\/umami-counter\.ts/g,
        to: "src/scripts/umami-counter.ts",
    },
    {
        file: "src/components/UI/organism/SitePlayer.astro",
        id: "script-path",
        from: /`scripts\/site-player\.ts`/g,
        to: "`src/scripts/site-player.ts`",
    },
    {
        file: "docs/release.md",
        id: "release-npm-account",
        from: /\bmifsh\b/gi,
        to: "<npm-account>",
    },
    {
        file: "docs/release.md",
        id: "release-npm-org",
        from: /\bnpm org ls marxchou\b/gi,
        to: "npm org ls <npm-scope>",
    },
    {
        file: "docs/release.md",
        id: "release-npm-scope",
        from: /@marxchou(?!\/dogeared-|\\\/dogeared-|%2Fdogeared-)/gi,
        to: "@<npm-scope>",
    },
    {
        file: "src/pages/design/_docs/data/alert.json",
        id: "doc-drift-decision-marker",
        from: /≥ 4\.5\s*[（(]D-0104[）)]/g,
        to: "≥ 4.5（以既有决策为准）",
    },
    {
        file: "src/pages/design/_docs/data/alert.json",
        id: "doc-drift-decision-marker-note",
        from: /(`--color-fg-default`)\s*[（(]D-0104[）)]/g,
        to: "$1（以既有决策为准）",
    },
    {
        file: "scripts/verify-build.mjs",
        id: "public-feature-samples",
        from: /const FEATURE_SAMPLES = \[[\s\S]*?\n\];/,
        to: [
            "const FEATURE_SAMPLES = [",
            '    { slug: "getting-started", render: { \'class="expressive-code"\': 2 } },',
            "];",
        ].join("\n"),
    },
    {
        file: "scripts/gates/verify-doc-drift.mjs",
        id: "doc-drift-decision-marker",
        from: /\\bD-\\d\{4\}\\b/g,
        to: "以既有决策为准",
    },
    {
        file: "scripts/gates/verify-overlay.mjs",
        id: "public-overlay-change-id",
        from: /if \(!\/\^D-\\d\{4\}\$\/\.test\(entry\.decision\)\)\n\s+problems\.push\(`\$\{where\}\.decision=\$\{entry\.decision\} (?:不是 D-NNNN 形式|Not in D-NNNN format)`\);/,
        to: "if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(entry.decision))\n                problems.push(`${where}.decision=${entry.decision} 不是合法变更标识`);",
    },
    {
        file: "scripts/gates/verify-overlay.mjs",
        id: "public-overlay-probe",
        from: /\["docs\/_reviews\/probe\.md", "X", "评审档案排除"\],/,
        to: '["docs/licenses/probe.md", "X", "许可证与归档文件排除"],',
    },
    {
        file: "docs/overlay-contract.md",
        id: "overlay-friend-link-paths",
        from: /`friend-link\.mjs`、`ISSUE_TEMPLATE\/friend-link\.yml`/g,
        to: "`.github/scripts/friend-link.mjs`、`.github/ISSUE_TEMPLATE/friend-link.yml`",
    },
    {
        file: "docs/package-boundary.md",
        id: "public-package-boundary-ci",
        from: /CI：`\.github\/workflows\/ci\.yml` 的 `contract` job（源码级契约，不读 `dist`、不需要构建），与 `check-tokens` \/ `surface-tokens` \/ `entities` 同源。/,
        to: "CI：`.github/workflows/ci.yml` 的 `check` job 运行 `pnpm gates:all`，包含 `verify-package-boundary`；`check-tokens` / `surface-tokens` / `entities` 同属这套源码级契约（不读 `dist`、不需要构建）。",
    },
    {
        file: "rules/ci-gates.md",
        id: "public-ci-jobs-section",
        from: /## 4\. CI 里各门的位置[\s\S]*?(?=## 5\. 哪些是阻断性的)/,
        to: [
            "## 4. CI 里各门的位置",
            "",
            "`.github/workflows/ci.yml` 三个 job：",
            "",
            "| job | 步骤里的门禁 |",
            "|---|---|",
            "| `check` | `pnpm lint` → `pnpm type-check` → `pnpm test:unit` → `pnpm gates:all` |",
            "| `build` | `check-content-contract.py src/content/article` → `pnpm build:ci` → `verify-build.mjs` → `verify-atom-docs --dist` → `perf-budget.py dist` |",
            "| `demo` | `create-site.mjs --overlay apps/demo --out … --build` → `verify-deploy-artifacts.mjs --target cloudflare` |",
            "",
            "其余 workflow：`deploy.yml` 在 push 到 `main` 或手动 dispatch 时执行 `pnpm build` 并发布 GitHub Pages；`release.yml` 负责三包发布，publish job 前运行 `pnpm gates:all`。",
            "",
            "**没接任何 workflow 的门禁**：`verify-i18n`、`verify-og`、`verify-component-docs`、`verify-theme-readiness`（只有 npm script）。它们目前是「本地/里程碑手动门禁」，不要声称它们挡住了 CI。<!-- grep .github/workflows + package.json -->",
            "",
            "",
        ].join("\n"),
    },
    {
        file: "rules/ci-gates.md",
        id: "public-blocking-section",
        from: /- \*\*阻断部署\*\*[\s\S]*?- \*\*阻断合并\*\*[^\n]*\n/,
        to: [
            "- **阻断部署**（`deploy.yml` 的 `build-and-deploy` job 任一红即中断，不许注释、不许加 `|| true`）：`pnpm build` 与 Pages 发布步骤；`build` 脚本里只有 `fetch:all` / `fetch:verify` 两步被显式容忍。",
            "- **阻断合并**（PR 上红）：`check` / `build` / `demo` **三个 job 的全部步骤**。",
            "",
        ].join("\n"),
    },
    {
        file: "rules/ci-gates.md",
        id: "public-icons-check-rationale",
        from: /\*\*为什么这个洞特别隐蔽\*\*[\s\S]*?(?=\n\n\*\*红 = 跑 `pnpm run icons`)/,
        to: "**为什么这个洞特别隐蔽**：视觉基线构建脚本直接 spawn `astro build`，**绕过 `pnpm build` 的 `fetch:all`**。所以只升 iconify 不重跑生成器时，CI 拿旧图标比旧基线 → 绿；而部署会重跑 `fetch:all` 出新的 → 线上是新图形。**门禁与线上静默分叉**。",
    },
];

// Global replacements: longer strings first, then shorter
const GLOBAL_REWRITES = [
    { id: "pkg-name", from: /@marxchou\/zcblog/g, to: "dogeared" },
    {
        id: "repo-url",
        from: /github\.com\/([A-Za-z0-9_.-]+)\/zcblog/g,
        to: "github.com/smart-chou/dogeared",
    },
    { id: "articles-repo", from: /zcblog-articles/g, to: "dogeared-articles" },
    {
        id: "articles-slug",
        from: /\byourname\/dogeared-articles\b/g,
        to: "smart-chou/dogeared-articles",
    },
    { id: "repo-slug", from: /\byourname\/dogeared(?![\w-])/g, to: "smart-chou/dogeared" },
    { id: "old-account", from: /Smart-Chou/g, to: "smart-chou" },
    { id: "old-repo-v2", from: /dogeared-v2/g, to: "dogeared" },
    { id: "brand-v2", from: /zcblog-v2/g, to: "dogeared" },
    { id: "brand", from: /zcblog/g, to: "dogeared" },
    { id: "old-brand", from: /Marx's Blog/g, to: "Dogeared" },
    { id: "old-design-name", from: /marx_s_blog/g, to: "dogeared" },
    { id: "owner-name", from: /周聪/g, to: "项目负责人" },
    { id: "npm-org-url", from: /npmjs\.com\/org\/marxchou/g, to: "npmjs.com/org/<npm-scope>" },
    { id: "memos-domain", from: /memos\.marxchou\.com/g, to: "memos.example.com" },
    { id: "umami-domain", from: /umami\.marxchou\.com/g, to: "umami.example.com" },
    { id: "picapi-domain", from: /pic-api\.marxchou\.com/g, to: "pic-api.example.com" },
    { id: "site-domain", from: /marxchou\.com/g, to: "example.com" },
    { id: "escaped-domain", from: /marxchou\\\.com/g, to: "example\\.com" },
    { id: "alt-domain", from: /mcc\.im/g, to: "example.com" },
    { id: "handle", from: /MIFSH912?/g, to: "yourhandle" },
    { id: "zcily", from: /zcily/gi, to: "example" },
    { id: "umami-id", from: /73b29141/g, to: "00000000" },
];

// Dangling references: unexported workflows / private scripts / non-existent script paths replaced with neutral wording
// Already exported (PUBLIC_ALLOW / TEMPLATE_ALLOW) ci.yml, deploy.yml, release.yml, friend-link.yml are not in the table.
const WORKFLOW_LABELS = {
    perf: "性能流水线",
    "a11y-pr": "无障碍 PR 流水线",
    "a11y-nightly": "无障碍夜间流水线",
    "deploy-matrix": "部署矩阵流水线",
    demo: "示例站流水线",
    "visual-baseline-linux": "Linux 视觉基线流水线",
    notify: "通知流水线",
};

const DANGLING_REWRITES = [
    {
        id: "workflow-ref",
        from: /`\.github\/workflows\/\{ci,perf,a11y-pr,a11y-nightly,friend-link,deploy-matrix\}\.yml`/g,
        to: "`.github/workflows/ci.yml`、`.github/workflows/friend-link.yml` 与其余辅助流水线",
    },
    {
        id: "workflow-ref",
        from: /\.github\/workflows\/(perf|a11y-pr|a11y-nightly|deploy-matrix|demo|visual-baseline-linux|notify)\.yml(?::\d+)?/g,
        to: (_match, name) => WORKFLOW_LABELS[name],
    },
    {
        id: "workflow-ref",
        from: /(?<![A-Za-z0-9_./-])(perf|a11y-pr|a11y-nightly|deploy-matrix|demo|visual-baseline-linux|notify)\.yml(?::\d+)?(?![A-Za-z0-9_.-])/g,
        to: (_match, name) => WORKFLOW_LABELS[name],
    },
    {
        id: "dangling-script",
        from: /scripts\/check-personalization\.mjs/g,
        to: "站点身份检查脚本",
    },
    {
        id: "dangling-script",
        from: /check-personalization/g,
        to: "站点身份检查",
    },
    {
        id: "dangling-script",
        from: /（真跑，`scripts\/probe-player-contrast\.py` 复现）/g,
        to: "（按 §3.4.7 的算法实测）",
    },
    {
        id: "dangling-script",
        from: /scripts\/probe-player-contrast\.py/g,
        to: "对比度校验脚本",
    },
    {
        id: "dangling-script",
        from: /放在 `scripts\/gates\/design-tokens-check\.py`（M1-5 落地），`python3` 直接跑/g,
        to: "把下面的脚本存为本地文件，`python3` 直接跑",
    },
    {
        id: "dangling-script",
        from: /scripts\/gates\/design-tokens-check\.py/g,
        to: "内联校验脚本",
    },
    {
        id: "dangling-doc",
        from: /docs\/28\b/g,
        to: "实体契约文档",
    },
    {
        id: "dangling-doc",
        from: /docs\/27\b/g,
        to: "赞赏页规格",
    },
    {
        id: "dangling-doc",
        from: /docs\/26-m8-4-player-spec\.md/g,
        to: "播放器规格",
    },
];

// Internal governance refs → neutral wording in public repo (applies only at export, does not modify source repo)
const GOV_M = String.raw`M\d+(?:-[0-9A-Za-z]+)+`;
const GOV_D = String.raw`D-(?:\d{4}(?:-\d+)?|0xxx|[ED])`;
const GOV_H = String.raw`H-\d{2}`;
const GOV_ANY = `(?:${GOV_D}|${GOV_H}|${GOV_M})`;
const GOV_SEP = String.raw`[（(、，,·：:；;+="'|/／]`;
const GOV_SLASH = String.raw`[ \t]*[/／][ \t]*`;
const GOV_LINE_PREFIX = String.raw`^[ \t]*(?:>[ \t]*)?(?:(?:\/\/|\/\*\*?|<!--)[ \t]*|[-*+][ \t]+)?`;

const HISTORICAL_REVIEW_DIRS = [
    ["m2-12", "a11y-audit"],
    ["m2-2-home", "home"],
    ["m2-3-article", "article"],
    ["m2-4-archives", "archives"],
    ["m2-5-overlays", "overlays"],
    ["m2-6a-friends", "friends"],
    ["m2-6b-talks-donate", "talks-donate"],
    ["m6-5a", "not-found"],
    ["m6-5b", "redirects"],
    ["m7-1a", "search"],
    ["m7-2a", "comments"],
    ["m7-2b", "comments-desktop"],
    ["m7-3a", "share"],
    ["m7-3b-1", "poster"],
    ["m7-3c", "share-poster"],
    ["m7-3d-1", "quote-card"],
    ["m7-3d-2", "quote-selection"],
    ["m7-4a", "annotations"],
    ["m7-4b", "annotations-article"],
    ["m7-4c", "annotations-hud"],
    ["m7-5a", "shortcuts"],
    ["m7-5b", "encrypted-unlock"],
    ["m8-2-projects", "projects"],
    ["m8-3a", "albums-grid"],
    ["m8-3b", "albums-detail"],
    ["m8-3c", "albums-lightbox"],
    ["m8-5a", "friends-visual"],
    ["m8-5c", "friends-apply"],
    ["m8-6-1", "devices-games"],
    ["m8-6-2-culture", "culture-heatmap"],
    ["m4-1", "release-notices"],
    ["m4-2", "release-packages"],
    ["m4-3", "release-verify"],
    ["m4-9", "consumer-audit"],
    ["m5-3", "release-workflow"],
    ["m5-5", "registry-verify"],
    ["m5-6", "consumer-matrix"],
    ["m5-7b", "overlay-audit"],
    ["m5-8", "npm-publish"],
    ["m5-15", "ci-visual"],
];

const GOVERNANCE_REWRITES = [
    // Paths and doc names (longer strings first)
    {
        id: "gov-paths",
        from: /docs\/governance\/decision-log\.md/g,
        to: "决策记录",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/_reviews\//g,
        to: "test-results/reviews/",
    },
    {
        id: "gov-paths",
        from: /docs\/_reviews\//g,
        to: "test-results/reviews/",
    },
    {
        id: "gov-paths",
        from: /test-results\/reviews\/M(?=\d)/g,
        to: "test-results/reviews/m",
    },
    {
        id: "gov-paths",
        from: /test-results\/reviews\/m3-exit\//g,
        to: "test-results/reviews/readiness/",
    },
    // Paths like path.join("docs", "_reviews",...) are also normalized
    {
        id: "gov-paths",
        from: /"docs",\s*"governance",\s*"_reviews"/g,
        to: '"test-results", "reviews"',
    },
    {
        id: "gov-paths",
        from: /"docs",\s*"_reviews"/g,
        to: '"test-results", "reviews"',
    },
    // Historical phase code directories → semantic directory names
    ...HISTORICAL_REVIEW_DIRS.map(([from, to]) => ({
        id: "gov-paths",
        from: new RegExp(String.raw`test-results\/reviews\/${from}(?![0-9a-z-])`, "g"),
        to: `test-results/reviews/${to}`,
    })),
    {
        id: "gov-paths",
        from: /test-results\/reviews\/m5-\*\//g,
        to: "test-results/reviews/release-*/",
    },
    {
        id: "gov-paths",
        from: /test-results\/reviews\/ci-visual\/h11-ci-only-visual\.md/g,
        to: "test-results/reviews/ci-visual/ci-only-visual.md",
    },
    {
        id: "gov-paths",
        from: /`m8-wip-20261110`/g,
        to: "`visual-baseline`",
    },
    // Internal governance docs → neutral names (these docs are not exported with the public repo)
    {
        id: "gov-paths",
        from: /docs\/governance\/12-product-charter\.md/g,
        to: "产品边界说明",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/13-package-boundaries\.md/g,
        to: "包边界说明",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/16-m1-brief\.md/g,
        to: "设计交付说明",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/17-stitch-baseline\.md/g,
        to: "视觉基线说明",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/19-m2-plan\.md/g,
        to: "页面交付规范",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/21-m3-plan\.md/g,
        to: "主题交付规范",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/26-m8-4-player-spec\.md/g,
        to: "播放器规格",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/28-m8-card-split\.md/g,
        to: "卡片拆分规格",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/04-architecture\.md/g,
        to: "架构说明",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/11-team-org\.md/g,
        to: "协作规范",
    },
    // Bare doc filenames in source that omit the docs/governance/ prefix
    {
        id: "gov-paths",
        from: /\b16-m1-brief(?:\.md)?/g,
        to: "设计交付说明",
    },
    {
        id: "gov-paths",
        from: /\b19-m2-plan(?:\.md)?/g,
        to: "页面交付规范",
    },
    {
        id: "gov-paths",
        from: /\b20-m2-resplit(?:\.md)?/g,
        to: "阶段拆分说明",
    },
    {
        id: "gov-paths",
        from: /\b21-m3-plan(?:\.md)?/g,
        to: "主题交付规范",
    },
    {
        id: "gov-paths",
        from: /\b26-m8-4-player-spec(?:\.md)?/g,
        to: "播放器规格",
    },
    {
        id: "gov-paths",
        from: /\b28-m8-card-split(?:\.md)?/g,
        to: "卡片拆分规格",
    },
    {
        id: "gov-paths",
        from: /\bm80-csp-media-src-20261112\.md/g,
        to: "CSP 说明",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/schema\/article\.schema\.ts/g,
        to: "rules/content-contract.md",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/\*\*/g,
        to: "项目规范",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\//g,
        to: "项目规范",
    },
    {
        id: "gov-paths",
        from: /docs\/_data\//g,
        to: "test-results/data/",
    },
    {
        id: "gov-paths",
        from: /test-results\/data\/m80-audio-source-audit-/g,
        to: "test-results/data/audio-source-audit-",
    },
    {
        id: "gov-paths",
        from: /dogeared\/\.claude\/DESIGN\.md/g,
        to: "旧版设计文档",
    },
    {
        id: "gov-paths",
        from: /archive\/DESIGN\.md/g,
        to: "旧版设计文档",
    },
    {
        id: "gov-paths",
        from: /\.claude\/DESIGN\.md/g,
        to: "docs/DESIGN.md",
    },
    {
        id: "gov-paths",
        from: /\.claude\/\*\*/g,
        to: "AI 辅助配置",
    },
    {
        id: "gov-paths",
        from: /\.agents\/skills\/\*\*/g,
        to: "Agent 技能配置",
    },
    {
        id: "gov-paths",
        from: /\.agents\/\*\*/g,
        to: "Agent 配置",
    },
    {
        id: "gov-paths",
        from: /\.claude\//g,
        to: "AI 辅助配置",
    },
    {
        id: "gov-paths",
        from: /\.agents\/skills\//g,
        to: "Agent 技能配置",
    },
    {
        id: "gov-paths",
        from: /\.agents\//g,
        to: "Agent 配置",
    },
    // Decision records (including references left after path-rule replacement)
    {
        id: "decision-log",
        from: /decision-log\.md/g,
        to: "决策记录",
    },
    {
        id: "decision-log",
        from: /decision[ -]log/gi,
        to: "决策记录",
    },
    // Numbered placeholders
    {
        id: "id-placeholder",
        from: /\bD-(?:[Xx]{4}|[Nn]{4})\b/g,
        to: "决策编号",
    },
    {
        id: "id-placeholder",
        from: /\bH-(?:[Xx]{2})\b/g,
        to: "已知事项编号",
    },
    {
        id: "gov-id-combined",
        from: /\bD-D\s*决策\s*①/g,
        to: "既有决策①",
    },
    {
        id: "gov-id-combined",
        from: /\bD-E\s*①/g,
        to: "既有决策①",
    },
    {
        id: "gov-id-combined",
        from: /决策\s*D-D\s*①/g,
        to: "既有决策①",
    },
    {
        id: "gov-id-combined",
        from: /\bD-D\s*①/g,
        to: "既有决策①",
    },
    {
        id: "gov-id-combined",
        from: /决策\s*D-D\b/g,
        to: "既有决策",
    },
    // HTML comments containing only a number are removed entirely
    {
        id: "gov-id-comment",
        from: new RegExp(String.raw`<!--\s*(?:${GOV_ANY}\s*(?:[·,，/]\s*)?)+-->`, "g"),
        to: "",
    },
    // Milestone ranges combined with M/D
    {
        id: "gov-id-combined",
        from: new RegExp(
            String.raw`\b${GOV_M}(?:[ \t]*(?:…|\.{2,}|[–—~～]|至|到)[ \t]*${GOV_M})+\b`,
            "g",
        ),
        to: "早期阶段",
    },
    {
        id: "gov-id-combined",
        from: new RegExp(String.raw`\b${GOV_M}[ \t]*[/／][ \t]*[0-9]+[a-z]?(?![0-9A-Za-z_-])`, "g"),
        to: "该阶段",
    },
    {
        id: "gov-id-combined",
        from: new RegExp(String.raw`\b${GOV_M}\s*[/／]\s*${GOV_D}\s*[起后]`, "g"),
        to: "自该版本起",
    },
    {
        id: "gov-id-combined",
        from: new RegExp(String.raw`\b${GOV_M}\s*决策\s*${GOV_D}\b`, "g"),
        to: "既有决策",
    },
    {
        id: "gov-id-combined",
        from: new RegExp(String.raw`\b${GOV_M}\s*[/／]\s*${GOV_D}\b`, "g"),
        to: "既有决策",
    },
    // Slash-separated lists merged by strongest semantic whole
    {
        id: "gov-id-slash-list",
        from: new RegExp(
            String.raw`(?<![A-Za-z0-9_-])${GOV_D}(?:${GOV_SLASH}${GOV_ANY})+(?![A-Za-z0-9_-])`,
            "g",
        ),
        to: "既有决策",
    },
    {
        id: "gov-id-slash-list",
        from: new RegExp(
            String.raw`(?<![A-Za-z0-9_-])${GOV_ANY}(?:${GOV_SLASH}${GOV_ANY})*${GOV_SLASH}${GOV_D}(?:${GOV_SLASH}${GOV_ANY})*(?![A-Za-z0-9_-])`,
            "g",
        ),
        to: "既有决策",
    },
    {
        id: "gov-id-slash-list",
        from: new RegExp(
            String.raw`(?<![A-Za-z0-9_-])${GOV_H}(?:${GOV_SLASH}${GOV_ANY})+(?![A-Za-z0-9_-])`,
            "g",
        ),
        to: "既有事项",
    },
    {
        id: "gov-id-slash-list",
        from: new RegExp(
            String.raw`(?<![A-Za-z0-9_-])${GOV_ANY}(?:${GOV_SLASH}${GOV_ANY})*${GOV_SLASH}${GOV_H}(?:${GOV_SLASH}${GOV_ANY})*(?![A-Za-z0-9_-])`,
            "g",
        ),
        to: "既有事项",
    },
    {
        id: "gov-id-slash-list",
        from: new RegExp(
            String.raw`(?<![A-Za-z0-9_-])${GOV_M}(?:${GOV_SLASH}${GOV_M})+(?![A-Za-z0-9_-])`,
            "g",
        ),
        to: "该阶段",
    },
    // Pure numbered parentheses and range parentheses removed entirely
    {
        id: "gov-id-paren",
        from: new RegExp(String.raw`[（(]\s*(?:${GOV_ANY}\s*(?:[/／、,，·]\s*)?)+[）)]`, "g"),
        to: "",
    },
    {
        id: "gov-id-paren",
        from: new RegExp(String.raw`[（(]\s*${GOV_M}\s*[起后]\s*[）)]`, "g"),
        to: "",
    },
    // Parentheses starting with a number: keep parentheses and following text
    {
        id: "gov-id-label",
        from: new RegExp(String.raw`([（(]\s*)${GOV_ANY}\s*[，,]\s*`, "g"),
        to: "$1",
    },
    // Retain semantics when a number is followed by "de"
    {
        id: "gov-id-possessive",
        from: new RegExp(String.raw`${GOV_D}[ \t]*的`, "g"),
        to: "既有决策的",
    },
    {
        id: "gov-id-possessive",
        from: new RegExp(String.raw`${GOV_H}[ \t]*的`, "g"),
        to: "既有事项的",
    },
    {
        id: "gov-id-possessive",
        from: new RegExp(String.raw`${GOV_M}[ \t]*的`, "g"),
        to: "该阶段的",
    },
    // Time/Direction suffixes
    {
        id: "gov-id-time",
        from: new RegExp(String.raw`(?:自\s*)?${GOV_ANY}[ \t]*[起后]`, "g"),
        to: "此后",
    },
    {
        id: "gov-id-time",
        from: new RegExp(String.raw`(?:自\s*)?${GOV_ANY}[ \t]*前`, "g"),
        to: "此前",
    },
    // Remove trailing "· ID"
    {
        id: "gov-id-label",
        from: new RegExp(
            String.raw`[ \t]*·[ \t]*${GOV_ANY}(?:[ \t]*[/／][ \t]*${GOV_ANY})*[ \t]*(?=[）)])`,
            "g",
        ),
        to: "",
    },
    // Remove ID tags following line starts or separators
    {
        id: "gov-id-label",
        from: new RegExp(
            `((?:${GOV_LINE_PREFIX}|${GOV_SEP})[ \t]*)${GOV_ANY}[ \t]*(?:[：:·][ \t]*|[ \t]+)`,
            "gm",
        ),
        to: "$1",
    },
    // Replace remaining IDs with neutral terms
    {
        id: "decision-id",
        from: new RegExp(String.raw`\b${GOV_D}\b`, "g"),
        to: "既有决策",
    },
    {
        id: "open-item-id",
        from: new RegExp(String.raw`\b${GOV_H}\b`, "g"),
        to: "既有事项",
    },
    {
        id: "milestone-id",
        from: new RegExp(String.raw`\b${GOV_M}\b`, "g"),
        to: "该阶段",
    },
    {
        id: "decision-id",
        from: /\bD-(?=[0-9A-Za-z]*[A-Za-z])[0-9A-Za-z]+\b/g,
        to: "既有决策",
    },
    // Text cleanup: only collapse spaces and dangling punctuation around replacement terms (do not touch ASCII symbols or original layout)
    {
        id: "gov-tidy",
        from: /(既有决策|既有事项|该阶段|早期阶段|此前|此后)(?:[ \t]*[·、,，;；/／][ \t]*\1)+/g,
        to: "$1",
    },
    {
        id: "gov-tidy",
        from: /`?决策记录`?[ \t]*(?=既有决策)/g,
        to: "",
    },
    {
        id: "gov-tidy",
        from: /挂起事项登记[ \t]*(?=既有事项)/g,
        to: "",
    },
    {
        id: "gov-tidy",
        from: /([\u4e00-\u9fff])[ \t]+((?:既有决策|既有事项|该阶段|早期阶段|决策记录|决策编号|已知事项编号|此后|此前))/g,
        to: "$1$2",
    },
    {
        id: "gov-tidy",
        from: /((?:既有决策|既有事项|该阶段|早期阶段|决策记录|决策编号|已知事项编号|此后|此前))[ \t]+([\u4e00-\u9fff])/g,
        to: "$1$2",
    },
    {
        id: "gov-tidy",
        from: /[ \t]+([，。、；：！？）])/g,
        to: "$1",
    },
    {
        id: "gov-tidy",
        from: /([（「『《])[ \t]+/g,
        to: "$1",
    },
    {
        id: "gov-tidy",
        from: /（[ \t]*[、，,·；;：:]+[ \t]*/g,
        to: "（",
    },
    {
        id: "gov-tidy",
        from: /[ \t]*[、，,·；;：:]+）[ \t]*/g,
        to: "）",
    },
];

// Raw stage names M1–M8 → neutral phrasing; protect path data and matrix formulas before application
const BARE_M_BOUNDARY = String.raw`(?<![A-Za-z0-9_-])M[1-8](?![0-9A-Za-z_-])`;
const BARE_M_REWRITES = [
    {
        id: "bare-stage-range",
        from: /(?<![A-Za-z0-9_-])M[1-8](?:[ \t]*(?:[–—~-]|至|到)[ \t]*M[1-8])+(?![0-9A-Za-z_-])/g,
        to: "早期阶段",
    },
    {
        id: "bare-stage-english",
        from: /\bM2[ \t]+neither\b/g,
        to: "the current implementation neither",
    },
    {
        id: "bare-stage-leave",
        from: /留[ \t]*M[1-8](?![0-9A-Za-z_-])/g,
        to: "留待后续",
    },
    {
        id: "bare-stage-unit",
        from: /(?<![A-Za-z0-9_-])M[1-8][ \t]*阶段/g,
        to: "该阶段",
    },
    {
        id: "bare-stage-unit",
        from: /(?<![A-Za-z0-9_-])M[1-8][ \t]*时代/g,
        to: "该阶段",
    },
    {
        id: "bare-stage-relative",
        from: /(?<![A-Za-z0-9_-])M[1-8][ \t]*之前/g,
        to: "此前",
    },
    {
        id: "bare-stage-relative",
        from: /(?<![A-Za-z0-9_-])M[1-8][ \t]*之后/g,
        to: "此后",
    },
    {
        id: "bare-stage-relative",
        from: /(?<![A-Za-z0-9_-])M[1-8][ \t]*前(?![端面期缀])/g,
        to: "此前",
    },
    {
        id: "bare-stage-relative",
        from: /(?<![A-Za-z0-9_-])M[1-8][ \t]*后(?![端面续期缀])/g,
        to: "此后",
    },
    {
        id: "bare-stage",
        from: new RegExp(BARE_M_BOUNDARY, "g"),
        to: "该阶段",
    },
    {
        id: "bare-stage-tidy",
        from: /([\u4e00-\u9fff])[ \t]+(该阶段|此前|此后|早期阶段|留待后续)/g,
        to: "$1$2",
    },
    {
        id: "bare-stage-tidy",
        from: /(该阶段|此前|此后|早期阶段|留待后续)[ \t]+([\u4e00-\u9fff])/g,
        to: "$1$2",
    },
];

// Internal work cards / pages / risk IDs (N/P/R/C family) are not exported; public contract IDs P1–P10, N1–N12, C1–C3, R1–R11 are excluded from this
const INTERNAL_CODE_SRC = String.raw`(?<![A-Za-z0-9_#-])(?:P-(?:\d{2}|RD)|P\d+-[0-9A-Za-z]+(?:[/／]\d{2})*|N-\d+[a-z]?|R-\d{2}|R\d+-\d{2}|C-\d+[a-z]?|C\d{2})(?![A-Za-z0-9_-])`;
const INTERNAL_CODE_RE = new RegExp(INTERNAL_CODE_SRC, "g");
const INTERNAL_DROP = "\uE010";

const INTERNAL_CODE_PHRASES = [
    {
        id: "internal-code-phrase",
        from: /\bC01['’]s\b/g,
        to: "the notice's",
    },
    {
        id: "internal-code-phrase",
        from: /\bP-05[ \t]*起归设计系统/g,
        to: "现已归设计系统",
    },
    {
        id: "internal-code-phrase",
        from: /\bP-06[ \t]*随笔[ \t]*\/[ \t]*P-07[ \t]*赞赏/g,
        to: "随笔 / 赞赏",
    },
    {
        id: "internal-code-phrase",
        from: /\bV-01[ \t]*\/[ \t]*P-09[ \t]*行/g,
        to: "V-01 / 移动 行",
    },
    {
        id: "internal-code-phrase",
        from: /\bP-09[ \t]*24[ \t]*组合/g,
        to: "移动 24 组合",
    },
    {
        id: "internal-code-phrase",
        from: /是[ \t]*P2-01…P2-05/g,
        to: "符合页面结构契约",
    },
    {
        id: "internal-code-phrase",
        from: /§2\.2[ \t]*P2-06/g,
        to: "§2.2 页面专项",
    },
    {
        id: "internal-code-phrase",
        from: /\bP-(?:05|06)[ \t]*的验收是/g,
        to: "验收标准是",
    },
    {
        id: "internal-code-phrase",
        from: /\bP-06[ \t]*\/[ \t]*P-07[ \t]*同一判据/g,
        to: "其它页面同一判据",
    },
    {
        id: "internal-code-phrase",
        from: /\bP5-01[ \t]*\/[ \t]*P5-02[ \t]*的/g,
        to: "既有",
    },
    {
        id: "internal-code-phrase",
        from: /由[ \t]*P3-a[ \t]*统一清/g,
        to: "由调用方统一清",
    },
    {
        id: "internal-code-phrase",
        from: /\bC21[ \t]*\/[ \t]*C27[ \t]*\/[ \t]*C28[ \t]*共用/g,
        to: "三页共用",
    },
    {
        id: "internal-code-phrase",
        from: /与[ \t]*C-1[ \t]*\/[ \t]*C-2[ \t]*其余页/g,
        to: "与其余页",
    },
    {
        id: "internal-code-phrase",
        from: /\bR-47[ \t]*收口[ \t]*——[ \t]*/g,
        to: "",
    },
    {
        id: "internal-code-phrase",
        from: /\bR-47[ \t]*的直接成因/g,
        to: "该问题的直接成因",
    },
    {
        id: "internal-code-phrase",
        from: /\bR-47[ \t]*的真实风险/g,
        to: "该约定的真实风险",
    },
    {
        id: "internal-code-phrase",
        from: /\bR-31[ \t]*明确要求/g,
        to: "预算约束明确要求",
    },
    {
        id: "internal-code-phrase",
        from: /\bN-2b（2026-11-20）把/g,
        to: "2026-11-20 把",
    },
    {
        id: "internal-code-phrase",
        from: /与[ \t]*R-31[ \t]*已经把账算到/g,
        to: "已经把账算到",
    },
    {
        id: "internal-code-phrase",
        from: /`risks\.md`[ \t]+R-31（([^）\n]+)）、R-34（([^）\n]+)）/g,
        to: "`risks.md`（$1、$2）",
    },
    {
        id: "internal-code-phrase",
        from: /\bN-7[ \t]*之前/g,
        to: "此前",
    },
    {
        id: "internal-code-phrase",
        from: /\bN-7[ \t]*之后/g,
        to: "此后",
    },
    {
        id: "internal-code-phrase",
        from: /与[ \t]*P-06[ \t]*同一套骨架/g,
        to: "与随笔 adapter 同一套骨架",
    },
];

const INTERNAL_CODE_CLEANUP = [
    {
        id: "internal-code-cleanup",
        from: new RegExp(String.raw`${INTERNAL_DROP}[ \t]*的[ \t]*`, "g"),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(String.raw`${INTERNAL_DROP}[ \t]*起[ \t]*`, "g"),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(
            String.raw`${INTERNAL_DROP}(?:[ \t]*[/／、,，·…—–~-][ \t]*${INTERNAL_DROP})+`,
            "g",
        ),
        to: INTERNAL_DROP,
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(
            String.raw`[（(][ \t/／、,，;；:：·…—–~-]*${INTERNAL_DROP}[ \t/／、,，;；:：·…—–~-]*[）)]`,
            "g",
        ),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(String.raw`\[[ \t]*${INTERNAL_DROP}[ \t]*\][ \t]*`, "g"),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(String.raw`${INTERNAL_DROP}[ \t]*[/／][ \t]*`, "g"),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(
            String.raw`(?<![/\\])[ \t]*[/／][ \t]*${INTERNAL_DROP}(?=[ \t]*(?:[）)\]]|[,，。；;：:|]|$))`,
            "gm",
        ),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(String.raw`${INTERNAL_DROP}[ \t]*[：:·—–-][ \t]*`, "g"),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(String.raw`([\u4e00-\u9fff（(])[ \t]*${INTERNAL_DROP}[ \t]*`, "g"),
        to: "$1",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(String.raw`${INTERNAL_DROP}[ \t]+`, "g"),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(INTERNAL_DROP, "g"),
        to: "",
    },
    {
        id: "internal-code-tidy",
        from: /(既有决策|既有事项|该阶段|早期阶段)(?:[ \t]*[·、,，;；/／][ \t]*(?:既有决策|既有事项|该阶段|早期阶段))+/g,
        to: (match) =>
            match.includes("既有决策")
                ? "既有决策"
                : match.includes("既有事项")
                  ? "既有事项"
                  : match.includes("早期阶段")
                    ? "早期阶段"
                    : "该阶段",
    },
    {
        id: "internal-code-tidy",
        from: /[ \t]*[、，；;·][ \t]*(?=）)/g,
        to: "",
    },
    {
        id: "internal-code-tidy",
        from: /（[ \t]*[、，；;·：]+[ \t]*/g,
        to: "（",
    },
    {
        id: "internal-code-tidy",
        from: /[ \t]*[、，；;][ \t]*(?=\|)/g,
        to: " ",
    },
    {
        id: "internal-code-tidy",
        from: /[ \t]+([，。、；：！？）])/g,
        to: "$1",
    },
    {
        id: "internal-code-tidy",
        from: /([\u4e00-\u9fff])[ \t]+([「『《])/g,
        to: "$1$2",
    },
    {
        id: "internal-code-tidy",
        from: /([\u4e00-\u9fff])[ \t]+(该问题|其它页面|该约定|三页共用|此前|此后|该阶段|早期阶段|留待后续)/g,
        to: "$1$2",
    },
    {
        id: "internal-code-tidy",
        from: /(该问题|其它页面|该约定|三页共用|此前|此后|该阶段|早期阶段|留待后续)[ \t]+([\u4e00-\u9fff])/g,
        to: "$1$2",
    },
    {
        id: "internal-code-tidy",
        from: /([（「『《])[ \t]+/g,
        to: "$1",
    },
];

// Convert internal process terminology (task cards / kanban / collaborative roles) to neutral phrasing during export
const WORKFLOW_WORDING_REWRITES = [
    // This card
    { id: "workflow-wording", from: /（本卡核心）/g, to: "（核心约束）" },
    { id: "workflow-wording", from: /本卡核心/g, to: "核心约束" },
    { id: "workflow-wording", from: /（本卡的核心判据）/g, to: "（核心判据）" },
    { id: "workflow-wording", from: /（本卡）/g, to: "" },
    { id: "workflow-wording", from: /本卡专项/g, to: "本次专项" },
    { id: "workflow-wording", from: /本卡验收/g, to: "本次验收" },
    { id: "workflow-wording", from: /本卡证据/g, to: "本次证据" },
    { id: "workflow-wording", from: /本卡授权/g, to: "本次授权" },
    { id: "workflow-wording", from: /本卡评论/g, to: "评审评论" },
    { id: "workflow-wording", from: /本卡判据/g, to: "本次判据" },
    { id: "workflow-wording", from: /本卡的主场/g, to: "本次改动的重点" },
    { id: "workflow-wording", from: /(?<!账)本卡/g, to: "本次改动" },
    // Card face / Card face §...
    { id: "workflow-wording", from: /判据（卡面 §验收）：/g, to: "判据：" },
    { id: "workflow-wording", from: /判据（卡面）：/g, to: "判据：" },
    { id: "workflow-wording", from: /（卡面硬要求）/g, to: "（硬要求）" },
    {
        id: "workflow-wording",
        from: /（卡面 §阶段 a-1 \/ 验收标准 §3\.4 M-05、M-09）/g,
        to: "",
    },
    { id: "workflow-wording", from: /（卡面[^）\n]*）/g, to: "" },
    { id: "workflow-wording", from: /卡面/g, to: "" },
    // Task card / Kanban process
    { id: "workflow-wording", from: /（卡粒度）/g, to: "（单次改动粒度）" },
    { id: "workflow-wording", from: /卡粒度/g, to: "单次改动粒度" },
    { id: "workflow-wording", from: /卡纪律/g, to: "改动纪律" },
    { id: "workflow-wording", from: /卡评论/g, to: "评审评论" },
    { id: "workflow-wording", from: /卡验收/g, to: "验收" },
    { id: "workflow-wording", from: /卡标 done/g, to: "任务标 done" },
    { id: "workflow-wording", from: /看卡状态/g, to: "看任务状态" },
    { id: "workflow-wording", from: /卡名/g, to: "名称" },
    {
        id: "workflow-wording",
        from: /在 `blog2` 板开卡，卡里必须写/g,
        to: "新建任务时必须写",
    },
    { id: "workflow-wording", from: /写进卡里/g, to: "写进任务里" },
    { id: "workflow-wording", from: /单独开卡/g, to: "单独立项" },
    { id: "workflow-wording", from: /另开卡/g, to: "另行立项" },
    { id: "workflow-wording", from: /卡内 finding[ \t]*/g, to: "评审发现" },
    { id: "workflow-wording", from: /由卡内手动跑/g, to: "由人工手动跑" },
    {
        id: "workflow-wording",
        from: /在卡内删除该文件/g,
        to: "在该次改动中删除该文件",
    },
    { id: "workflow-wording", from: /四张卡各自/g, to: "四次改动各自" },
    { id: "workflow-wording", from: /来源卡/g, to: "来源改动" },
    { id: "workflow-wording", from: /各卡/g, to: "各次改动" },
    {
        id: "workflow-wording",
        from: /每张卡的第一次门禁束/g,
        to: "每次改动的第一次门禁束",
    },
    { id: "workflow-wording", from: /每卡门禁束/g, to: "每次改动的门禁束" },
    { id: "workflow-wording", from: /一张卡 = 一个路由/g, to: "一次改动 = 一个路由" },
    { id: "workflow-wording", from: /一张卡把状态级基线/g, to: "一次改动把状态级基线" },
    { id: "workflow-wording", from: /叶子卡/g, to: "叶子改动" },
    { id: "workflow-wording", from: /发布卡/g, to: "发布流程" },
    { id: "workflow-wording", from: /包卡/g, to: "包发布流程" },
    { id: "workflow-wording", from: /评审卡/g, to: "评审" },
    { id: "workflow-wording", from: /归档卡/g, to: "归档页" },
    { id: "workflow-wording", from: /并行卡/g, to: "并行改动" },
    { id: "workflow-wording", from: /后续卡/g, to: "后续改动" },
    { id: "workflow-wording", from: /第 14 卡验收/g, to: "第 14 项验收" },
    { id: "workflow-wording", from: /把债写在卡上/g, to: "把技术债写进文档" },
    { id: "workflow-wording", from: /（卡 \+ 理由）/g, to: "（改动 + 理由）" },
    { id: "workflow-wording", from: /但要有卡 \+ 证据/g, to: "但要有改动 + 证据" },
    { id: "workflow-wording", from: /（属该阶段卡）/g, to: "（属该阶段改动）" },
    { id: "workflow-wording", from: /该阶段的页面卡/g, to: "该阶段的页面改动" },
    {
        id: "workflow-wording",
        from: /另开按 CSS 声明位置解析的卡/g,
        to: "另行立项按 CSS 声明位置解析",
    },
    { id: "workflow-wording", from: /兄弟卡/g, to: "兄弟任务" },
    { id: "workflow-wording", from: /多张卡同时/g, to: "多个改动同时" },
    { id: "workflow-wording", from: /卡的状态/g, to: "任务状态" },
    { id: "workflow-wording", from: /按卡拆开/g, to: "按改动拆开" },
    { id: "workflow-wording", from: /同卡删除/g, to: "同次改动删除" },
    { id: "workflow-wording", from: /既有卡维护/g, to: "既有流程维护" },
    { id: "workflow-wording", from: /其它卡/g, to: "其它改动" },
    { id: "workflow-wording", from: /改之前先读卡/g, to: "改之前先读文档" },
    { id: "workflow-wording", from: /页头局部卡/g, to: "页头局部改动" },
    {
        id: "workflow-wording",
        from: /该阶段卡片的验收条款/g,
        to: "该阶段的验收条款",
    },
    {
        id: "workflow-wording",
        from: /`协作规范` §5\.2 的交接三件套同口径/g,
        to: "交付口径一致",
    },
    { id: "workflow-wording", from: /已在 report\.md 记为遗留/g, to: "已记为遗留" },
    { id: "workflow-wording", from: /已在 report\.md 记为待决项/g, to: "已记为待决项" },
    { id: "workflow-wording", from: /供 report\.md 引用/g, to: "供报告引用" },
    // Process completion point
    { id: "workflow-wording", from: /docs-misc-sync 收口时/g, to: "最近一次盘点时" },
    { id: "workflow-wording", from: /从该阶段收口的/g, to: "从该阶段完成时的" },
    { id: "workflow-wording", from: /收口时/g, to: "完成时" },
    // Collaborative roles and internal kanban names
    { id: "workflow-wording", from: /PO（项目负责人）/g, to: "项目负责人" },
    {
        id: "workflow-wording",
        from: /PO[ \t]+(?=[\u4e00-\u9fff（「])/g,
        to: "项目负责人",
    },
    { id: "workflow-wording", from: /\bPO\b/g, to: "项目负责人" },
    {
        id: "workflow-wording",
        from: /脚本：`~\/\.hermes\/profiles\/blog-design\/cache\/scratch\/probe-atoms\.py`/g,
        to: "校验方式：本地临时脚本 probe-atoms.py",
    },
    {
        id: "workflow-wording",
        from: /取证脚本在 `~\/\.hermes\/profiles\/blog-design\/cache\/scratch\/`/g,
        to: "取证脚本放在本地临时目录",
    },
    { id: "workflow-wording", from: /`blog-design`/g, to: "设计" },
    { id: "workflow-wording", from: /\bblog-design\b/g, to: "设计" },
    { id: "workflow-wording", from: /`blog-platform`/g, to: "平台" },
    { id: "workflow-wording", from: /\bblog-platform\b/g, to: "平台" },
    { id: "workflow-wording", from: /`blog-fe`/g, to: "前端" },
    { id: "workflow-wording", from: /\bblog-fe\b/g, to: "前端" },
    { id: "workflow-wording", from: /`blog-qa`/g, to: "QA" },
    { id: "workflow-wording", from: /\bblog-qa\b/g, to: "QA" },
    { id: "workflow-wording", from: /`blog-pm`（验收）/g, to: "项目验收" },
    { id: "workflow-wording", from: /`blog-pm`/g, to: "项目验收" },
    { id: "workflow-wording", from: /\bblog-pm\b/g, to: "项目验收" },
    {
        id: "workflow-wording",
        from: /产出人：项目验收（门禁盘点）/g,
        to: "产出人：维护者（门禁盘点）",
    },
    {
        id: "workflow-wording",
        from: /\bPM\b[ \t]+(?=[\u4e00-\u9fff（「])/g,
        to: "项目验收",
    },
    { id: "workflow-wording", from: /\bPM\b/g, to: "项目验收" },
    {
        id: "workflow-wording",
        from: /([\u4e00-\u9fff])[ \t]+(项目负责人|项目验收|最近一次盘点时)/g,
        to: "$1$2",
    },
    {
        id: "workflow-wording",
        from: /(项目负责人|项目验收|最近一次盘点时)[ \t]+(?=[\u4e00-\u9fff（「])/g,
        to: "$1",
    },
];

// Remove acceptance item IDs (M-xx) and QA document section references during export
const ACCEPTANCE_REF_REWRITES = [
    {
        id: "acceptance-ref",
        from: /（acceptance-standard §2\.2 页面专项 \+ §3\.4 M-01…M-16 中\n \* 本页新增的部分）/g,
        to: "（本页新增的部分）",
    },
    { id: "acceptance-ref", from: /\/\* \/ M-\d{2}：/g, to: "/* " },
    { id: "acceptance-ref", from: /\/\* M-\d{2}：/g, to: "/* " },
    { id: "acceptance-ref", from: /\/\/ M-\d{2}：/g, to: "// " },
    { id: "acceptance-ref", from: /（M-\d{2}）/g, to: "" },
    { id: "acceptance-ref", from: /M-\d{2}：/g, to: "" },
    { id: "acceptance-ref", from: /acceptance-standard/g, to: "验收标准" },
    { id: "acceptance-ref", from: /（QA §[^）\n]*）/g, to: "" },
    { id: "acceptance-ref", from: /QA §[^\s，。；）]*/g, to: "" },
];

const PACKAGE_IDENTITY_RE =
    /@marxchou(?:\\?\/|%2F)dogeared-[a-z0-9*._-]*|marxchou-dogeared-[a-z0-9*._-]*/gi;

const PLACEHOLDER_VALUE_RE =
    /^(?:|\.{2,}|<[^>]*>|\{\{[^}]*\}\}|\$\{[^}]*\}|\$[A-Za-z_][A-Za-z0-9_]*|undefined|null|true|false|--[a-z0-9-]+|(?:your|example|sample|placeholder|changeme|change-me|dummy|fake|test|mock|redacted|todo|none)[-_ ]?.*|(?:secret|password|passwd|token|apikey|api[_-]?key|key)(?:[-_ ]?(?:here|value|placeholder|example|change[-_]?me|xxx))?|x{3,}|\*{3,}|-+)$/i;

const HARDCODED_ASSIGN_RE =
    /(?<![A-Za-z0-9_])(?:["']?)(?:(?:[A-Z][A-Z0-9]*_)+(?:PASSWORD|PASSWD|TOKEN|SECRET|KEY|PAT)(?:_V[0-9A-Z]+)?|api[_-]?key|apikey|access[_-]?key|secret[_-]?key|client[_-]?secret|secret|password|passwd|(?:auth|access|refresh|api)[_-]?token|token)(?:["']?)\s*[:=]\s*(?:(["'])([^"'\n]{6,})\1|([A-Za-z0-9_\-/+=]{12,}))/i;
const HARDCODED_ASSIGN_ALL_RE = new RegExp(HARDCODED_ASSIGN_RE.source, "gi");
const BENIGN_KEY_NAME_RE =
    /(?:^|_)(?:STORAGE|CACHE|STATION|VOLUME|THEME|LOCALE|SCHEMA|SORT|PRIMARY|FOREIGN|PUBLIC|MAP|COOKIE|ANNOTATION|ANNOTATIONS|TRACK)_KEY$/i;

const SECRET_RESIDUAL_CHECKS = [
    {
        id: "密钥与凭据：私钥块",
        re: /-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY(?: BLOCK)?-----/,
    },
    {
        id: "密钥与凭据：GitHub token",
        re: /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/,
    },
    { id: "密钥与凭据：npm token", re: /\bnpm_[A-Za-z0-9]{30,}\b/ },
    {
        id: "密钥与凭据：AWS access key",
        re: /\b(?:AKIA|ASIA|AIDA|AROA|AIPA|ANPA|ANVA|APKA|ASCA)[A-Z0-9]{16}\b/,
    },
    { id: "密钥与凭据：Slack token", re: /\bxox[baprs]-[0-9A-Za-z-]{10,}(?![0-9A-Za-z-])/ },
    {
        id: "密钥与凭据：Google API key",
        re: /\bAIza[0-9A-Za-z_-]{30,}(?![A-Za-z0-9_-])/,
    },
    {
        id: "密钥与凭据：sk- 模型 / Stripe key",
        re: /\b(?:sk-[A-Za-z0-9_-]{20,}|(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,})\b/,
    },
    {
        id: "密钥与凭据：JWT",
        re: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
    },
    {
        id: "密钥与凭据：带用户名的连接串",
        re: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?|amqps?):\/\/[^\s/@:]+(?::[^\s/@]+)?@[^\s/@]+/i,
    },
    {
        id: "密钥与凭据：URL 内嵌 basic auth",
        re: /\b[a-z][a-z0-9+.-]*:\/\/[^:\s/@]+:[^@\s/]+@[^\s/@]+/i,
    },
    {
        id: "密钥与凭据：硬编码凭据赋值",
        re: HARDCODED_ASSIGN_RE,
        skipFile: (rel) =>
            rel === "pnpm-lock.yaml" ||
            /(^|\/)(?:__tests__|fixtures?|test-data|e2e)\//.test(rel) ||
            /\.(?:test|spec)\.[^/]+$/.test(rel),
        accept: (line) => {
            HARDCODED_ASSIGN_ALL_RE.lastIndex = 0;
            for (const match of line.matchAll(HARDCODED_ASSIGN_ALL_RE)) {
                const name = match[0].match(/^["']?([A-Za-z0-9_]+)["']?\s*[:=]/)?.[1] ?? "";
                if (BENIGN_KEY_NAME_RE.test(name)) continue;
                const value = match[2] ?? match[3] ?? "";
                if (PLACEHOLDER_VALUE_RE.test(value)) continue;
                if (match[2] && value.length < 12 && /^[A-Za-z]+$/.test(value)) continue;
                if (!match[2] && (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value))) continue;
                return true;
            }
            return false;
        },
    },
];

// Post-export residual scan (report and fail only, no automatic rewriting)
const RESIDUAL_CHECKS = [
    {
        id: "个人标识（除已发布包名 / 署名文件）",
        re: /marxchou|mcc\.im|mifsh|zcily/i,
        stripPackageIdentity: true,
        skipAttribution: true,
    },
    { id: "旧品牌", re: /zcblog/i },
    { id: "旧账号 Smart-Chou", re: /Smart-Chou/ },
    { id: "公开仓库 slug 占位符", re: /yourname\/dogeared(?:-articles)?\b/ },
    { id: "旧品牌 Marx's Blog", re: /Marx's Blog/ },
    { id: "旧设计稿名 marx_s_blog", re: /marx_s_blog/i },
    { id: "旧仓库名 dogeared-v2", re: /dogeared-v2/i },
    { id: "个人姓名", re: /周聪/ },
    { id: "旧组件目录路径", re: /components\/C\// },
    { id: "C 层内部代号", re: /C ?层/ },
    { id: "决策号 D-xxxx", re: /\bD-[0-9A-Za-z]+\b/ },
    { id: "挂起号 H-xx", re: /\bH-(?:\d{2}|[Xx]{2})\b/ },
    { id: "里程碑 M#-#", re: /\bM\d+(?:-[0-9A-Za-z]+)+\b/, protectCode: true },
    {
        id: "裸阶段名 M1–M8",
        re: /(?<![A-Za-z0-9_-])M[1-8](?![0-9A-Za-z_-])/,
        protectCode: true,
    },
    {
        id: "内部编号 N/P/R/C",
        re: new RegExp(INTERNAL_CODE_SRC),
        protectCode: true,
        skipFile: (rel) => rel === "pnpm-lock.yaml" || rel.startsWith("public/assets/vendor/"),
    },
    {
        id: "内部环境变量代号",
        re: /\bM\d+[A-Z0-9]*_[A-Z0-9_]+\b/,
        protectCode: true,
    },
    {
        id: "输出目录代号",
        re: /(?:test-results|_reviews)\/(?:[A-Za-z0-9_*-]+\/)*(?:[a-z][a-z0-9]*-)?m\d+[a-z]?(?=[-_/"'`\s)）]|$)/,
        protectCode: true,
    },
    {
        id: "内部治理文档文件名",
        re: /\b(?:16-m1-brief|19-m2-plan|20-m2-resplit|21-m3-plan|26-m8-4-player-spec|28-m8-card-split|m80-csp-media-src-20261112)\b/,
    },
    { id: "内部任务号 t_xxxxxxxx", re: /\bt_[0-9a-f]{8}\b/ },
    {
        id: "内部流程措辞",
        re: /(?:(?<!账)本卡|卡面|卡粒度|卡纪律|卡评论|卡验收|卡内 finding|来源卡|发布卡|包卡|评审卡|归档卡|并行卡|后续卡|叶子卡|拆卡|卡名|卡标 done|看卡状态|各卡|每卡门禁束|四张卡各自|第 14 卡)/,
    },
    {
        id: "内部角色称谓",
        re: /\bPO\b|\bPM\b|\bblog2\b|\bblog-(?:design|pm|fe|qa|platform)\b/,
    },
    { id: "验收项编号 M-xx", re: /\bM-\d{2}\b/ },
    { id: "QA 文档章节引用", re: /QA\s*§|acceptance-standard/ },
    { id: "治理/评审路径", re: /docs\/(?:governance|_reviews)\// },
    { id: "悬空治理路径", re: /docs\/internal\// },
    { id: "AI 角色路径", re: /\.claude\/|\.agents\/|\.ai\// },
    {
        id: "悬空 workflow",
        re: /\.github\/workflows\/(?:perf|a11y-pr|a11y-nightly|deploy-matrix|demo|visual-baseline-linux|notify)\.yml/,
    },
    {
        id: "悬空脚本",
        re: /scripts\/(?:check-personalization\.mjs|probe-player-contrast\.py|gates\/design-tokens-check\.py)/,
    },
    { id: "decision-log", re: /decision[ -]log/i },
    ...SECRET_RESIDUAL_CHECKS,
];

const FILENAME_RESIDUAL_CHECKS = [
    {
        id: "内部代号文件名",
        re: /(^|[-_.])(?:m\d{1,2}[a-z]?|n\d{1,2}|c\d{1,2}|p\d{1,2}|r\d{1,2}|h-\d{2})(?=[-_.]|$)/i,
    },
    { id: "单字母组件目录", re: /(^|\/)src\/components\/[A-Z]\// },
];

/* ───────────────────────── Utility Functions ───────────────────────── */

const toPosix = (p) => p.split(path.sep).join("/");

function globToRegExp(glob) {
    let re = "";
    for (let i = 0; i < glob.length; i++) {
        const ch = glob[i];
        if (ch === "*") {
            if (glob[i + 1] === "*") {
                re += ".*";
                i++;
                if (glob[i + 1] === "/") i++;
            } else {
                re += "[^/]*";
            }
        } else {
            re += ch.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
        }
    }
    return new RegExp(`^${re}$`);
}

const matchers = (patterns) => patterns.map((p) => globToRegExp(p));
const matchesAny = (rel, regexps) => regexps.some((re) => re.test(rel));

const WALK_SKIP_DIRS = new Set([
    ".git",
    "node_modules",
    "dist",
    ".astro",
    ".vite-cache",
    ".visual-states",
    "test-results",
    "playwright-report",
    ".team",
    ".claude",
    ".agents",
    "__pycache__",
    ".cache",
    "release-pack",
    "theme-snapshot",
    "tasks",
    "_articles",
    "governance",
    "_reviews",
]);

const WALK_SKIP_PREFIXES = [
    "public/pagefind",
    "public/assets/vendor",
    "src/content/article",
    "src/assets/fonts",
    "src/assets/coverimage",
    "paid-keys",
];

function walkFiles(dir, base = ROOT, out = [], skipPrefixes = WALK_SKIP_PREFIXES) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (WALK_SKIP_DIRS.has(entry.name)) continue;
        const abs = path.join(dir, entry.name);
        const rel = toPosix(path.relative(base, abs));
        if (skipPrefixes.some((p) => rel === p || rel.startsWith(`${p}/`))) continue;
        if (entry.isDirectory()) walkFiles(abs, base, out, skipPrefixes);
        else out.push(rel);
    }
    return out;
}

function listRepoFiles() {
    try {
        const stdout = execFileSync("git", ["ls-files", "-z"], {
            cwd: ROOT,
            encoding: "utf8",
            maxBuffer: 16 * 1024 * 1024,
        });
        return { source: "git ls-files", files: stdout.split("\0").filter(Boolean) };
    } catch {
        return { source: "fs walk", files: walkFiles(ROOT) };
    }
}

const isBinary = (buf) => buf.includes(0);

const isPathData = (value) =>
    /^M[1-8](?:\.\d|\d|\s+[-+]?(?:\d|\.))/.test(value) &&
    /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,+\-\s]+$/.test(value);

function protectCode(text) {
    const guards = [];
    const stash = (match) => {
        const token = `\uE000${guards.length}\uE001`;
        guards.push(match);
        return token;
    };
    text = text
        .replace(/\bd\s*=\s*"[^"\n]*"/g, stash)
        .replace(/\bd\s*=\s*'[^'\n]*'/g, stash)
        .replace(/\bd\s*:\s*"[^"\n]*"/g, stash)
        .replace(/\bd\s*:\s*'[^'\n]*'/g, stash)
        .replace(/\bM[12](?=[ \t]*=[ \t]*\[)/g, stash)
        .replace(/(?<=\bmul\()M[12](?=[ \t]*,)/g, stash)
        .replace(/"([^"\n]*)"/g, (match, inner) =>
            isPathData(inner) ? `"${stash(inner)}"` : match,
        )
        .replace(/'([^'\n]*)'/g, (match, inner) =>
            isPathData(inner) ? `'${stash(inner)}'` : match,
        );
    return {
        text,
        restore(value) {
            return guards.length
                ? value.replace(/\uE000(\d+)\uE001/g, (_, i) => guards[Number(i)])
                : value;
        },
    };
}

function applyRewrites(rel, buf, stats) {
    let text = buf.toString("utf8");
    const originalText = text;
    const record = (id, count) => {
        if (!count) return;
        const entry = stats.get(id) ?? { files: new Set(), count: 0 };
        entry.files.add(rel);
        entry.count += count;
        stats.set(id, entry);
    };
    const apply = (rule) => {
        const matches = text.match(rule.from);
        if (!matches) return;
        text = text.replace(rule.from, rule.to);
        record(rule.id, matches.length);
    };
    for (const rule of PATH_REWRITES) {
        if (rule.file === rel) apply(rule);
    }
    if (rel.startsWith("src/data/i18n/")) {
        for (const rule of FILE_REWRITES) {
            if (rule.file === rel) apply(rule);
        }
        if (rel !== "src/data/i18n/zh.json" && rel !== "src/data/i18n/en.json") {
            apply({
                id: "i18n-title",
                from: /"title": "Marx's Blog"/g,
                to: '"title": "Dogeared"',
            });
            apply({
                id: "i18n-cover-alt",
                from: /"coverImageAlt": "[^"\n]*Marx's Blog[^"\n]*"/g,
                to: '"coverImageAlt": "Dogeared Cover"',
            });
            apply({
                id: "i18n-description",
                from: /"description": "[^"\n]*"/g,
                to: '"description": "Dogeared — a warm editorial blog theme for Astro."',
            });
        }
    }
    for (const rule of GLOBAL_REWRITES) apply(rule);
    for (const rule of DANGLING_REWRITES) apply(rule);

    // SVG path data, icon strings, and OKLab matrix variables are excluded from stage name / internal ID rewriting
    const guarded = protectCode(text);
    text = guarded.text;
    for (const rule of GOVERNANCE_REWRITES) apply(rule);
    for (const rule of WORKFLOW_WORDING_REWRITES) apply(rule);
    if (rel !== "pnpm-lock.yaml" && !rel.startsWith("public/assets/vendor/")) {
        for (const rule of BARE_M_REWRITES) apply(rule);
        for (const rule of INTERNAL_CODE_PHRASES) apply(rule);
        apply({ id: "internal-code", from: INTERNAL_CODE_RE, to: INTERNAL_DROP });
        for (const rule of INTERNAL_CODE_CLEANUP) apply(rule);
    }
    for (const rule of ACCEPTANCE_REF_REWRITES) apply(rule);
    const restored = guarded.restore(text);
    for (const name of exportedWorkflowNames) {
        const workflowPath = `.github/workflows/${name}`;
        if (originalText.split(workflowPath).length > restored.split(workflowPath).length) {
            workflowViolations.push({ rel, name });
        }
    }
    return restored;
}

function rewritePackageJson(buf, droppedScripts) {
    const pkg = JSON.parse(buf.toString("utf8"));
    pkg.name = "dogeared";
    pkg.description =
        "Dogeared — a warm editorial blog theme for Astro: Pagefind search, optional Waline comments, PWA, zh-CN/en i18n.";
    for (const key of ["check:personal", "snapshot:theme", "test:roles", "preview:deploy"]) {
        if (pkg.scripts && key in pkg.scripts) {
            delete pkg.scripts[key];
            droppedScripts.push(key);
        }
    }
    return `${JSON.stringify(pkg, null, 4)}\n`;
}

function syncGeneratedTokenHashes(outBuffers, stats) {
    const tokensJson = outBuffers.get("packages/tokens/tokens.json");
    if (!tokensJson) return;
    const digest = createHash("sha256").update(tokensJson).digest("hex");
    for (const rel of ["packages/tokens/tokens.css", "src/styles/tokens/tokens.css"]) {
        const css = outBuffers.get(rel);
        if (!css) continue;
        const text = css.toString("utf8");
        const updated = text.replace(/^(\s*sha256\s*:\s*)[0-9a-f]{64}(\s*)$/m, `$1${digest}$2`);
        if (updated === text) continue;
        outBuffers.set(rel, Buffer.from(updated, "utf8"));
        if (!DRY_RUN) writeFileSync(path.join(OUT, rel), outBuffers.get(rel));
        const entry = stats.get("tokens-css-sha256") ?? { files: new Set(), count: 0 };
        entry.files.add(rel);
        entry.count += 1;
        stats.set("tokens-css-sha256", entry);
    }
}

async function formatPublicBuffer(rel, buf) {
    if (isBinary(buf)) return { ok: true, changed: false, buf };
    const info = await prettier.getFileInfo(rel, {
        ignorePath: path.join(ROOT, ".prettierignore"),
    });
    if (info.ignored || !info.inferredParser) return { ok: true, changed: false, buf };
    try {
        const config = await prettier.resolveConfig(path.join(ROOT, rel), {
            editorconfig: true,
        });
        const text = buf.toString("utf8");
        const formatted = await prettier.format(text, {
            ...config,
            filepath: path.join(OUT, rel),
        });
        if (formatted === text) return { ok: true, changed: false, buf };
        return { ok: true, changed: true, buf: Buffer.from(formatted, "utf8") };
    } catch (err) {
        return { ok: false, rel, reason: err.message };
    }
}

async function formatPublicBuffers(outBuffers, stats) {
    let formatted = 0;
    for (const [rel, buf] of outBuffers) {
        const result = await formatPublicBuffer(rel, buf);
        if (!result.ok) return result;
        if (!result.changed) continue;
        outBuffers.set(rel, result.buf);
        if (!DRY_RUN) writeFileSync(path.join(OUT, rel), result.buf);
        formatted += 1;
        const entry = stats.get("prettier-format") ?? { files: new Set(), count: 0 };
        entry.files.add(rel);
        entry.count += 1;
        stats.set("prettier-format", entry);
    }
    return { ok: true, formatted };
}

function refreshPublicSurfaceBaseline() {
    if (DRY_RUN) return { ok: true, skipped: true };
    const script = path.join(ROOT, "scripts/gates/verify-surface-tokens.mjs");
    if (!existsSync(script)) return { ok: true, skipped: true };
    try {
        execFileSync(process.execPath, [script, "--update", "--root", OUT], {
            cwd: ROOT,
            stdio: "pipe",
            encoding: "utf8",
        });
    } catch (err) {
        return {
            ok: false,
            skipped: false,
            reason: String(err.stderr || err.stdout || err.message).trim(),
        };
    }
    const baseline = path.join(OUT, "docs/surface-token-baseline.json");
    const prettier = path.join(ROOT, "node_modules/.bin/prettier");
    if (existsSync(baseline) && existsSync(prettier)) {
        try {
            execFileSync(prettier, ["--write", "--log-level", "warn", baseline], {
                cwd: ROOT,
                stdio: "pipe",
                encoding: "utf8",
            });
        } catch (err) {
            return {
                ok: false,
                skipped: false,
                reason: `prettier: ${String(err.stderr || err.stdout || err.message).trim()}`,
            };
        }
    }
    return { ok: true, skipped: false };
}

function refreshPublicIconArtifacts() {
    if (DRY_RUN) return { ok: true, skipped: true };
    const script = path.join(OUT, "scripts/generate-icons.js");
    if (!existsSync(script)) return { ok: true, skipped: true };
    const sourceModules = path.join(ROOT, "node_modules");
    if (!existsSync(sourceModules)) {
        return { ok: false, skipped: false, reason: "源仓缺少 node_modules，无法重生成图标" };
    }
    const outModules = path.join(OUT, "node_modules");
    const createdLink = !existsSync(outModules);
    if (createdLink) symlinkSync(sourceModules, outModules, "dir");
    try {
        execFileSync(process.execPath, [script], {
            cwd: OUT,
            stdio: "pipe",
            encoding: "utf8",
        });
    } catch (err) {
        return {
            ok: false,
            skipped: false,
            reason: String(err.stderr || err.stdout || err.message).trim(),
        };
    } finally {
        if (createdLink) rmSync(outModules, { force: true });
    }
    return { ok: true, skipped: false };
}

function scanResiduals(files, readOut) {
    const result = new Map();
    for (const { id } of RESIDUAL_CHECKS)
        result.set(id, { files: new Set(), lines: 0, sample: "" });
    for (const { id } of FILENAME_RESIDUAL_CHECKS)
        result.set(id, { files: new Set(), lines: 0, sample: "" });
    const isAttribution = (rel) => {
        const base = rel.split("/").pop();
        return rel === "README.md" || ["LICENSE", "NOTICE", "package.json"].includes(base);
    };
    for (const rel of files) {
        for (const check of FILENAME_RESIDUAL_CHECKS) {
            if (!check.re.test(rel)) continue;
            const entry = result.get(check.id);
            entry.lines += 1;
            if (!entry.sample) entry.sample = rel;
            entry.files.add(rel);
        }
        const buf = readOut(rel);
        if (isBinary(buf)) continue;
        const text = buf.toString("utf8");
        if (!text) continue;
        const lines = text.split("\n");
        const protectedLines = lines.some((line) => line.includes("M"))
            ? protectCode(text).text.split("\n")
            : lines;
        for (const check of RESIDUAL_CHECKS) {
            if (check.skipFile?.(rel)) continue;
            const entry = result.get(check.id);
            if (check.skipAttribution && isAttribution(rel)) continue;
            let hit = false;
            for (const [i, line] of lines.entries()) {
                const candidate = check.protectCode ? protectedLines[i] : line;
                const probe = check.stripPackageIdentity
                    ? candidate.replace(PACKAGE_IDENTITY_RE, "")
                    : candidate;
                if (!check.re.test(probe)) continue;
                if (check.accept && !check.accept(probe)) continue;
                hit = true;
                entry.lines++;
                if (!entry.sample) entry.sample = `${rel}:${i + 1} ${line.trim().slice(0, 100)}`;
            }
            if (hit) entry.files.add(rel);
        }
    }
    return result;
}

function buildPublicManifest(files) {
    const sourceManifest = JSON.parse(readFileSync(path.join(ROOT, "site.manifest.json"), "utf8"));
    const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
    const fileSet = new Set(files);
    const ruleMatches = (glob) => {
        const re = globToRegExp(glob);
        return files.some((rel) => re.test(rel));
    };

    const classes = {};
    for (const cls of ["T", "O", "X"]) {
        const sourceClass = sourceManifest.classes?.[cls] ?? {};
        const rules = [...(sourceClass.rules ?? [])];
        if (cls === "T" && !rules.includes("screenshots/**") && ruleMatches("screenshots/**")) {
            rules.push("screenshots/**");
        }
        classes[cls] = {
            label: sourceClass.label,
            upgrade: sourceClass.upgrade,
            rules: [...new Set(rules.filter((glob) => ruleMatches(glob)))],
            reserved: [...new Set(sourceClass.reserved ?? [])],
        };
    }

    const overrides = (sourceManifest.overrides ?? []).map((entry) => ({ ...entry }));
    const overrideMap = new Map(overrides.map((entry) => [entry.path, entry.class]));
    const classify = (rel) => {
        if (overrideMap.has(rel)) return [overrideMap.get(rel)];
        const found = new Set();
        for (const cls of ["T", "O", "X"]) {
            for (const glob of [...classes[cls].rules, ...classes[cls].reserved]) {
                if (globToRegExp(glob).test(rel)) found.add(cls);
            }
        }
        return [...found];
    };

    const anchors = [];
    const seenAnchors = new Set();
    const addAnchor = (entry) => {
        if (!entry?.path || !entry?.class || seenAnchors.has(entry.path)) return;
        if (!fileSet.has(entry.path)) return;
        const actual = classify(entry.path);
        if (actual.length !== 1 || actual[0] !== entry.class) return;
        seenAnchors.add(entry.path);
        anchors.push({ path: entry.path, class: entry.class });
    };
    for (const anchor of sourceManifest.anchors ?? []) addAnchor(anchor);
    addAnchor({ path: "package.json", class: "T" });
    addAnchor({ path: "theme-template/src/config/site.ts", class: "T" });
    addAnchor({ path: "src/config/site.ts", class: "O" });
    addAnchor({ path: "apps/demo/README.md", class: "O" });
    addAnchor({ path: "docs/licenses/AUDIO-SOURCES.md", class: "X" });

    const today = new Date().toISOString().slice(0, 10);
    return {
        manifestVersion: 1,
        $comment:
            "站点 overlay 清单：T = 主题代码（升级时整体替换）；O = 站点 overlay（升级永不触碰）；X = 排除（构建产物、缓存与非主题文件）。判据：node scripts/gates/verify-overlay.mjs --report → unclassified=0。契约：docs/overlay-contract.md。",
        theme: {
            name: "dogeared",
            package: "dogeared",
            version: pkg.version,
            ref: `v${pkg.version}`,
            repository: "https://github.com/smart-chou/dogeared",
        },
        planBaseline: {
            files: files.length,
            source: "公开导出基线",
        },
        changeLog: [
            {
                decision: `public-${today}`,
                date: today,
                summary: "公开源码导出：补齐 overlay 基线、公开清单与可运行门禁。",
            },
        ],
        classes,
        overrides,
        anchors,
    };
}

/* ───────────────────────── Main Flow ───────────────────────── */

const allowRes = matchers(PUBLIC_ALLOW);
const denyPats = WITH_SCREENSHOTS
    ? PUBLIC_DENY.filter((p) => !p.startsWith("e2e/__screenshots__"))
    : PUBLIC_DENY;
const denyRes = matchers(denyPats);
const templateRes = matchers(TEMPLATE_ALLOW);

const { source, files: repoFiles } = listRepoFiles();
const selected = repoFiles.filter((rel) => !matchesAny(rel, denyRes) && matchesAny(rel, allowRes));
const deniedByRule = repoFiles.filter(
    (rel) => matchesAny(rel, denyRes) && matchesAny(rel, allowRes),
);

const templateRoot = path.join(ROOT, TEMPLATE_DIR);
const templateFiles = existsSync(templateRoot) ? walkFiles(templateRoot, templateRoot, [], []) : [];
const overlay = templateFiles
    .filter((rel) => matchesAny(rel, templateRes))
    .map((rel) => ({ src: path.join(templateRoot, rel), rel }));
const baseline = templateFiles
    .filter((rel) => rel.startsWith("src/") || rel.startsWith("public/"))
    .map((rel) => ({ src: path.join(templateRoot, rel), rel: `theme-template/${rel}` }));
const templateSkipped = templateFiles.filter((rel) => !matchesAny(rel, templateRes));

if (DRY_RUN) {
    console.log("[dry-run] 不写任何文件");
}

// Output directory validation
if (!DRY_RUN) {
    if (OUT === ROOT || ROOT.startsWith(`${OUT}${path.sep}`)) {
        console.error(`✗ 输出目录不能是仓库根或其父目录: ${OUT}`);
        process.exit(1);
    }
    if (existsSync(OUT) && readdirSync(OUT).length > 0) {
        if (!FORCE) {
            console.error(`✗ 输出目录非空: ${OUT}（加 --force 清空重写）`);
            process.exit(1);
        }
        rmSync(OUT, { recursive: true, force: true });
    }
    mkdirSync(OUT, { recursive: true });
}

// Assemble export content (rewriting performed in memory; dry-run provides full statistics)
const rewriteStats = new Map();
const workflowViolations = [];
let exportedWorkflowNames = new Set();
const droppedScripts = [];
const written = [];
const outBuffers = new Map();
const failed = [];

const addFile = (rel, abs, isTemplate) => {
    let buf;
    try {
        buf = readFileSync(abs);
    } catch (err) {
        failed.push({ rel, reason: err.message });
        return;
    }
    let out;
    if (rel === "package.json" && !isTemplate) {
        out = Buffer.from(rewritePackageJson(buf, droppedScripts), "utf8");
    } else if (isBinary(buf)) {
        out = buf;
    } else {
        out = Buffer.from(applyRewrites(rel, buf, rewriteStats), "utf8");
    }
    outBuffers.set(rel, out);
    written.push(rel);
    if (!DRY_RUN) {
        const dest = path.join(OUT, rel);
        mkdirSync(path.dirname(dest), { recursive: true });
        writeFileSync(dest, out);
    }
};

exportedWorkflowNames = new Set(
    [...selected, ...overlay.map(({ rel }) => rel), ...baseline.map(({ rel }) => rel)]
        .filter((rel) => rel.startsWith(".github/workflows/") && rel.endsWith(".yml"))
        .map((rel) => rel.slice(".github/workflows/".length)),
);

for (const rel of selected) addFile(rel, path.join(ROOT, rel), false);
for (const { rel, src } of overlay) addFile(rel, src, true);
for (const { rel, src } of baseline) addFile(rel, src, false);

const publicManifestFiles = [...outBuffers.keys(), "site.manifest.json"].sort();
const publicManifest = buildPublicManifest(publicManifestFiles);
const publicManifestBuf = Buffer.from(`${JSON.stringify(publicManifest, null, 4)}\n`, "utf8");
outBuffers.set("site.manifest.json", publicManifestBuf);
written.push("site.manifest.json");
const formatResult = await formatPublicBuffers(outBuffers, rewriteStats);
if (!formatResult.ok) {
    console.error(`✗ 公开文件格式化失败：${formatResult.rel}: ${formatResult.reason}`);
    process.exit(1);
}
syncGeneratedTokenHashes(outBuffers, rewriteStats);
if (!DRY_RUN) {
    const dest = path.join(OUT, "site.manifest.json");
    mkdirSync(path.dirname(dest), { recursive: true });
    writeFileSync(dest, outBuffers.get("site.manifest.json"));
}

const iconRefresh = refreshPublicIconArtifacts();
if (!iconRefresh.ok) {
    console.error(`✗ 公开图标产物重生成失败：${iconRefresh.reason}`);
    process.exit(1);
}
const surfaceBaselineRefresh = refreshPublicSurfaceBaseline();
if (!surfaceBaselineRefresh.ok) {
    console.error(`✗ 公开 surface-token 基线刷新失败：${surfaceBaselineRefresh.reason}`);
    process.exit(1);
}
for (const rel of [
    "src/components/Icons/index.ts",
    "src/components/Icons/sprite.ts",
    "public/icons.svg",
    "docs/surface-token-baseline.json",
]) {
    if (DRY_RUN || !outBuffers.has(rel)) continue;
    outBuffers.set(rel, readFileSync(path.join(OUT, rel)));
}

const exportedFiles = [...outBuffers.keys()].sort();
const residuals = scanResiduals(exportedFiles, (rel) => outBuffers.get(rel));

// Summary statistics
const topCounts = new Map();
for (const rel of exportedFiles) {
    const seg = rel.includes("/") ? rel.split("/")[0] : "(root)";
    topCounts.set(seg, (topCounts.get(seg) ?? 0) + 1);
}

const lines = [];
const push = (s = "") => lines.push(s);

push("# 公开导出报告");
push("");
const sourceNote = source === "git ls-files" ? "tracked 文件" : "文件，git 不可用时回退为目录遍历";
push(`- 来源：${source}（${repoFiles.length} 个 ${sourceNote}）`);
push(
    `- 导出：${exportedFiles.length} 个文件（白名单 ${selected.length} + 模板覆盖 ${overlay.length} + overlay 基线 ${baseline.length} + 公开清单 1，按路径去重）`,
    `- 白名单内按规则排除：${deniedByRule.length} 个（${deniedByRule
        .slice(0, 6)
        .map((f) => `\`${f}\``)
        .join("、")}${deniedByRule.length > 6 ? " …" : ""}）`,
);
push(`- 输出目录：${DRY_RUN ? "(dry-run，未写盘)" : OUT}`);
push(`- 模板目录：${TEMPLATE_DIR}/`);
push("");
push("## 按顶层目录");
push("");
push("| 目录 | 文件数 |");
push("| --- | --- |");
for (const [seg, n] of [...topCounts.entries()].sort((a, b) => b[1] - a[1])) {
    push(`| \`${seg}\` | ${n} |`);
}
push("");
push("## 模板覆盖");
push("");
push(
    `- 覆盖文件：${overlay.length} 个（来自 \`${TEMPLATE_DIR}/\`，含 README / CONTRIBUTING / AGENTS / 配置 / 数据 / 内容 / 资产 / CI 与 deploy.yml）`,
);
if (templateSkipped.length > 0) {
    push(`- 模板中跳过：${templateSkipped.map((f) => `\`${f}\``).join("、")}`);
}
push("");
push("## 文本清洗（命中次数）");
push("");
push("| 规则 | 命中文件 | 命中次数 |");
push("| --- | --- | --- |");
for (const [id, s] of rewriteStats) push(`| \`${id}\` | ${s.files.size} | ${s.count} |`);
if (rewriteStats.size === 0) push("| — | 0 | 0 |");
if (droppedScripts.length > 0) {
    push("");
    push(`- \`package.json\` 移除的私有脚本：${droppedScripts.map((s) => `\`${s}\``).join("、")}`);
}
push("");
push("## 残留扫描（导出后）");
push("");
push(
    `- 共 ${residuals.size} 类（文本 ${RESIDUAL_CHECKS.length} 类，其中密钥与凭据 ${SECRET_RESIDUAL_CHECKS.length} 类；文件名 ${FILENAME_RESIDUAL_CHECKS.length} 类）。任一类别命中即判红：\`RESULT FAIL\`，退出码 1；\`--no-gate\` 只跳过 \`check-personalization\`，不跳过残留扫描。`,
);
push("");
push("| 类别 | 文件数 | 行数 | 示例 |");
push("| --- | --- | --- | --- |");
for (const [id, e] of residuals) {
    push(
        `| ${id} | ${e.files.size} | ${e.lines} | ${e.sample ? `\`${e.sample.replace(/\|/g, "\\|")}\`` : "—"} |`,
    );
}
push("");
push("## 已知缺口");
push("");
push(
    `- \`e2e/__screenshots__\`：330 张 PNG ${WITH_SCREENSHOTS ? "已导出" : "未导出（加 --with-screenshots 带出）"}。`,
);
push(
    "- `.github/workflows/`：导出 `ci.yml`（公开模板）、`deploy.yml`（模板）、`release.yml` 与 `friend-link.yml`；其余工作流绑定个人站点或私有内容仓，未导出，文档中的引用已改为中性名称。",
);
push("- `.changeset/`：只导出发布链依赖的 `config.json`；`README.md` 属私有工作流说明，未导出。");
push("- `CONTRIBUTING.md` / `AGENTS.md` / 根 `README.md`：取 `theme-template/` 中的公开版本。");
push(
    "- `theme-template/package.json` 已过期（含 `tailwindcss` 依赖），未导出；公开仓库只导出 `theme-template/{src,public}` 作为 overlay 基线。",
);
push(
    '- 密钥与凭据残留扫描覆盖导出树中的文本文件（二进制跳过），按形态匹配私钥块、GitHub/npm/AWS/Slack/Google/sk-/JWT、带用户名连接串、URL basic auth 与硬编码凭据赋值；硬编码赋值覆盖 `[A-Z][A-Z0-9]*_` 前缀的 PASSWORD/TOKEN/SECRET/KEY/PAT 常量，不扫描占位值、测试夹具、`pnpm-lock.yaml`（避免 integrity 哈希误报）、少于 12 字符的纯字母引号值（如 `token: "primary"`）与 `STORAGE_KEY` / `CACHE_KEY` / `STATION_KEY` / `VOLUME_KEY` 等非凭据键名。',
);
push("");
push("## Overlay 基线");
push("");
push(
    "- 公开仓库导出 `site.manifest.json` 与 `theme-template/{src,public}`；清单由源清单裁剪到公开文件集，保留 T/O/X 规则、reserved 与 overrides。",
);
push(
    "- 公开清单的 `theme.version` 与根 `package.json` lockstep，`changeLog` 使用中性变更标识；`scripts/gates/verify-overlay.mjs` 在导出时改用公开清单口径与公开探针。",
);
push(
    `- \`docs/surface-token-baseline.json\`：${
        surfaceBaselineRefresh.skipped
            ? "dry-run 跳过；正式导出时按公开文件重算行号与条目"
            : "已按公开文件重算并格式化"
    }。`,
);
push(
    `- 图标生成物 \`src/components/Icons/{index.ts,sprite.ts}\` 与 \`public/icons.svg\`：${
        iconRefresh.skipped ? "dry-run 跳过；正式导出时按公开源码重生成" : "已按公开源码重生成"
    }。`,
);
push("");
push("## 个人标识口径");
push("");
push(
    "- 已发布包身份 `@marxchou/dogeared-*`（含 `\\/` 转义、`%2F` 编码与 `marxchou-dogeared-*.tgz`）在 theme 模式放行；其余个人串仍判红。",
);
push(
    "- `LICENSE`、`NOTICE`、`package.json`（含 `packages/*` 副本）与根 `README.md` 保留署名，不参与门禁。",
);
push(
    "- `docs/release.md` 的 npm 账号与裸 scope 指向在导出时改写为 `<npm-account>` / `<npm-scope>`；已发布包名原样保留。",
);
push(
    "- `Smart-Chou`、`dogeared-v2`、`Marx's Blog`、`marx_s_blog` 在导出时改写为 `smart-chou`、`dogeared`、`Dogeared`、`dogeared`；仓库 slug 占位符 `yourname/dogeared` 与 `yourname/dogeared-articles` 改写为 `smart-chou/dogeared` 与 `smart-chou/dogeared-articles`；负责人姓名改写为「项目负责人」。",
);
push("");
push("## 内部治理引用口径");
push("");
push(
    "- 决策号、挂起号、里程碑号与裸阶段名 `M1`–`M8` 改写为中性表述（既有决策 / 既有事项 / 该阶段 / 早期阶段）；只含编号的括号与注释直接移除。",
);
push(
    "- `N/P/R/C` 内部工作卡、页面与风险编号（如 `N-2b`、`P-04`、`R-47`、`C20`）在导出时移除，仅保留自然语言说明。",
);
push(
    "- 内部代号文件名已改为描述性名称：`src/components/Display/`、`verify-theme-readiness.mjs`、`lazy-load-toc.spec.ts`、`pages-{devices-games,projects-skills}.spec.ts`、`pages-friends-{visual,apply}.spec.ts`。",
);
push(
    "- e2e 历史环境变量与输出目录改为语义名（如 `SEARCH_SHOTS`、`COMMENTS_DESKTOP_SHOTS`、`ALBUMS_EVIDENCE_DIR`、`test-results/projects-skills`、`test-results/reviews/search/screens`）；历史 `test-results/reviews/m*` 引用在导出时映射为对应语义目录。",
);
push(
    "- 公开契约编号 `P1`–`P10`、`N1`–`N12`、`C1`–`C3`、`R1`–`R11` 保留；SVG 路径数据、图标字符串、OKLab 矩阵与锁文件不参与改写。",
);
push(
    "- `docs/governance/` 中的治理文档改为中性名称；`docs/_reviews/`、`docs/_data/` 等证据路径改为 `test-results/` 下的生成目录，不再产生不存在的 `docs/internal/`。",
);
push(
    "- 未导出的 workflow 与私有脚本引用改为中性名称；`docs/DESIGN.md` 中不存在的脚本路径改为内联说明或算法口径。",
);
push(
    "- `.claude/` / `.agents/` 改写为「AI 辅助配置 / Agent 配置」等中性表述；`decision-log` 统一写作「决策记录」。",
);
push(
    "- `verify-doc-drift` 的对比度豁免标记同步改为「以既有决策为准」，保持门禁可复跑；源仓文档不改。",
);
push(
    "- 「本卡」「卡面」「卡粒度」「发布卡」等内部流程措辞改写为中性表述（本次改动 / 本次验收 / 评审评论 / 完成时）；协作角色 `blog-*` 与 `PO` 改为「设计 / 平台 / 前端 / QA / 项目验收 / 项目负责人」，内部看板名与本地取证路径一并改写；界面用语「卡片」及热力图的「看板」（仪表盘）保留。",
);
push(
    "- 验收项编号 `M-01`–`M-16` 在导出时移除（保留其后的自然语言说明）；`QA §x.y` 章节引用与 `acceptance-standard §…` 文档引用一并移除。",
);
push("");
push("## 待决定");
push("");
push(
    "- `rules/pitfalls.md` 与 `docs/upgrade.md` 记录的是原站运维经历，域名已替换为 `example.com`，内容取舍待定。",
);
if (failed.length > 0) {
    push("");
    push("## 读取失败");
    push("");
    for (const f of failed) push(`- \`${f.rel}\`：${f.reason}`);
}
if (workflowViolations.length > 0) {
    push("");
    push("## 已导出 workflow 被改写");
    push("");
    for (const v of workflowViolations)
        push(`- \`${v.rel}\`：\`.github/workflows/${v.name}\` 被改写`);
}
push("");
const report = `${lines.join("\n")}\n`;

if (!DRY_RUN) {
    mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
    writeFileSync(REPORT_PATH, report);
}

console.log(report);

// De-identification gate (runs on export directory; skipped during dry-run)
let gatePass = null;
if (!DRY_RUN && !NO_GATE) {
    console.log("── check-personalization --mode=theme ──");
    try {
        execFileSync(
            process.execPath,
            [path.join(ROOT, "scripts/check-personalization.mjs"), "--mode=theme", `--dir=${OUT}`],
            { stdio: "inherit" },
        );
        gatePass = true;
    } catch {
        gatePass = false;
    }
}

const residualFiles = new Set();
for (const entry of residuals.values()) {
    for (const rel of entry.files) residualFiles.add(rel);
}
const failedExport = gatePass === false || workflowViolations.length > 0 || residualFiles.size > 0;
const summary = `RESULT ${failedExport ? "FAIL" : "PASS"} files=${exportedFiles.length} overlay=${overlay.length} rewrites=${rewriteStats.size} residuals=${residualFiles.size} workflowViolations=${workflowViolations.length}`;
console.log(summary);
if (residualFiles.size > 0) {
    console.error(`✗ 残留扫描命中 ${residualFiles.size} 个文件（见报告「残留扫描（导出后）」）`);
}
if (workflowViolations.length > 0) {
    console.error("✗ 已导出的 workflow 路径被改写规改掉：");
    for (const v of workflowViolations) {
        console.error(`  - ${v.rel}: .github/workflows/${v.name}`);
    }
}
process.exit(failedExport ? 1 : 0);
