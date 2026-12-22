# Dogeared

Dogeared 是一个基于 Astro 7 的中文优先个人博客主题，使用原生 CSS 与 design tokens，内置 Pagefind 搜索、PWA、多语言界面词典、Markdown 扩展，以及可选的评论、统计、图床和数据抓取能力。仓库同时提供三个可发布的 npm 子包，以及基于 overlay 的站点装配与主题升级工具。

仓库地址：<https://github.com/smart-chou/dogeared>

![Astro](https://img.shields.io/badge/Astro-7.x-BC52EE?logo=astro&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green.svg)
![Node](https://img.shields.io/badge/Node-22%2B-339933?logo=node.js&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-12-F69220?logo=pnpm&logoColor=white)
![i18n](https://img.shields.io/badge/i18n-10%20locales-blue)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="screenshots/home-dark.png">
    <img alt="Dogeared 首页" src="screenshots/home-light.png" width="760">
  </picture>
</p>

| 文章页（Callout 容器）             | 代码块                          |
| ---------------------------------- | ------------------------------- |
| ![](screenshots/article-light.png) | ![](screenshots/code-light.png) |

| 列表页                          | 搜索（Pagefind）                |
| ------------------------------- | ------------------------------- |
| ![](screenshots/blog-light.png) | ![](screenshots/search-light.png) |

## 特性

- **编辑风视觉**：暖纸配色、衬线标题与克制排版，亮色和暗色主题使用同一套语义 token。
- **静态搜索**：Pagefind 构建期索引，无需后端。
- **多语言**：10 个界面 locale 词典位于 `src/data/i18n/`；文章内容支持 `zh` / `en` 双语，并提供语言切换与 `hreflang` 配对。
- **Markdown 扩展**：Callout、Tabs、图片网格、GitHub 卡片、Mermaid、PlantUML、KaTeX、MathJax、Chart.js、Markmap、Expressive Code 代码块、加密内容。
- **可选能力**：Waline / Twikoo 评论、Umami 统计与热门文章、图床缩略图、友链申请、IndexNow 推送、捐赠页、公告栏、全站水印、文章分享、外链重定向。
- **PWA**：可安装，支持静态资源预缓存与离线页面回退。
- **数据页面**：随笔、豆瓣、Bangumi、相册、友链、项目、技能、设备、游戏、时间线、音乐、电台、文化、服务页。
- **设计系统**：设计契约、token 体系、组件规格与性能预算集中在 `docs/`。
- **可发布子包**：`@marxchou/dogeared-tokens`、`@marxchou/dogeared-ui`、`@marxchou/dogeared-og-image`。
- **overlay 工作流**：`theme-template/` 提供站点基线，`apps/demo/` 提供最小示例，`create-site` 负责装配，`theme-sync` 负责升级。

## 环境要求

- Node.js 22+
- pnpm 12（根 `package.json` 锁定 `pnpm@12.10.1`）
- 可选：`corepack enable`

## 快速开始

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

开发服务器默认运行在 <http://localhost:4321>。构建与预览：

```bash
pnpm build
pnpm preview
```

`pnpm build` 依次执行内容归一化、第三方 CSS 复制、可选数据抓取、Astro 构建和 HTML 压缩。未配置数据源环境变量时，抓取脚本会跳过对应步骤，仓库内的占位数据仍可完成构建。需要跳过抓取的确定性构建使用：

```bash
pnpm build:ci
```

根目录的 `src/config/`、`src/content/`、`src/data/`、`src/assets/`、`public/` 是默认站点数据。直接修改这些文件即可开发自己的站点；需要与主题升级隔离时，改用 overlay 工作流。

## Overlay 与升级

仓库使用三类路径管理主题与站点边界：

| 类 | 含义 | 升级行为 |
| --- | --- | --- |
| **T · theme** | 主题代码、样式、路由、工具链、文档与包 | 由 `theme-sync --apply` 整体更新 |
| **O · overlay** | 站点身份、内容、数据、资产与平台配置 | 升级时保持不变 |
| **X · exclude** | 构建产物、缓存与归档文件 | 不参与主题升级 |

分类真源是根目录 `site.manifest.json`。以下工具共用同一份清单和分类器：

- `scripts/gates/verify-overlay.mjs`：检查所有 tracked 文件是否恰好归属 T / O / X。
- `scripts/theme-sync.mjs`：预览或应用主题升级，只写入 T 路径。
- `scripts/create-site.mjs`：按 `theme → baseline → shim → overlay` 四层装配可构建站点。

`theme-template/` 导出 overlay 基线 `src/` 与 `public/`；`apps/demo/` 是最小示例 overlay。用示例 overlay 装配并构建站点：

```bash
node scripts/create-site.mjs --overlay apps/demo --out ../my-site --build
```

其他常用参数：

```bash
node scripts/create-site.mjs --check-overlay apps/demo
node scripts/create-site.mjs --overlay apps/demo --out ../my-site --build --install
node scripts/create-site.mjs --overlay apps/demo --out ../my-site --force
```

`--install` 执行真实的 `pnpm install --frozen-lockfile`；未指定时，如果当前仓库存在 `node_modules`，装配器会复用该依赖目录。`SITE_URL` 环境变量可在构建期覆盖 `site.url`，用于验证部署域名。

主题升级预览：

```bash
node scripts/theme-sync.mjs --from <current-tag> --to <new-tag> --dry-run
node scripts/theme-sync.mjs --from <current-tag> --to <new-tag> --dry-run --overlay apps/demo
```

应用升级：

```bash
node scripts/theme-sync.mjs --from <current-tag> --to <new-tag> --apply
```

`overlay_changed` 与 `unclassified_changed` 必须为 `0`。`--apply` 只覆盖 T 路径，遇到未提交改动会拒绝执行。完整规则见 [`docs/overlay-contract.md`](docs/overlay-contract.md) 与 [`docs/upgrade.md`](docs/upgrade.md)。

## 配置

| 路径 | 作用 |
| --- | --- |
| `src/config/site.ts` | 站点标题、描述、域名、作者、图床、页面 meta 默认值 |
| `src/config/feature.ts` | 语言、分页、代码折叠、评论、搜索、统计、公告、水印、分享、捐赠、外链重定向 |
| `src/config/ui.ts` | 主导航、分类入口、社交链接、友链 / 随笔 / 捐赠页配置、页脚、侧边栏 |
| `src/config/services.ts` | 服务页条目与联系方式 |
| `src/data/i18n/*.json` | 界面文案词典，覆盖 10 个 locale |
| `src/content/article/*.md` | 文章内容 |
| `src/content/pages/*.md` | 独立页面内容 |
| `src/data/*.json` | 站点数据：友链、相册、豆瓣、Bangumi、随笔、热门文章、统计等 |
| `src/data/entities/*.ts` | 项目、技能、设备、游戏、时间线等实体数据 |
| `src/data/adapters/*.ts` | 实体与页面使用的数据适配层 |
| `src/assets/` | 参与 Astro 处理的图片、图标与二维码 |
| `public/` | 原样复制的静态资源与平台配置 |
| `src/content.config.ts` | 文章与页面内容 schema |

`src/config/site.ts` 与 i18n 文件中的 `site` 块都包含站点标题、副标题和描述。修改这些信息时，两处保持一致。

### 文章 frontmatter

文章 schema 在 `src/content.config.ts` 中定义，字段、默认值、归一化规则与门禁说明见 [`rules/content-contract.md`](rules/content-contract.md)。最小示例：

```markdown
---
title: 我的第一篇文章
description: 这篇文章讲什么。
summary: 一句话摘要，会显示在文章卡片与 RSS 中。
pubDate: 2026-01-01
tags:
    - 随笔
---

正文从这里开始。
```

中英文文章使用以下命名：

- 中文文章：`<slug>.md`，默认路由 `/article/<slug>/`
- 英文文章：`<slug>-en.md`，frontmatter 写 `lang: en`，路由 `/en/article/<slug>/`

英文文章使用 `-en.md` 后缀。Astro 内容层会吞掉 `.en.md` 文件名中的句点，导致路由变成 `<slug>en`。

## 可选服务

外部能力默认关闭。配置入口在 `src/config/feature.ts`、`src/config/site.ts` 和 `.env.example`。

| 能力 | 配置方式 |
| --- | --- |
| Waline / Twikoo 评论 | `feature.ts` 的 `comments.provider` 与对应服务配置 |
| Umami 统计 | `feature.ts` 的 `umami.*`，构建期数据由 `UMAMI_*` 环境变量提供 |
| 热门文章 | `feature.ts` 的 `popular.*`，数据由 `scripts/fetch-popular.mjs` 生成 |
| 图床缩略图 | `site.ts` 的 `imageService.transform.*` |
| 友链申请 | `ui.ts` 的 `friendsPage.friendLinkApplyUrl` |
| IndexNow / 百度推送 | 部署环境配置 `INDEXNOW_KEY` / `BAIDU_TOKEN`，本地可运行 `pnpm seo:indexnow --all` |
| 捐赠、公告、水印、分享 | `feature.ts` 中对应开关 |
| 外链重定向 | `feature.ts` 的 `redirect.*` 与 `site.ts` 的 `domains` |

构建期数据抓取使用以下环境变量，未配置时跳过：

| 环境变量 | 数据 |
| --- | --- |
| `BLINKO_API_URL` / `BLINKO_API_TOKEN` | 随笔 |
| `DOUBAN_USER_ID` | 豆瓣 |
| `BANGUMI_USER_ID` | Bangumi |
| `FOREVERBLOG_RSS_URL` | 友链文章 |
| `UMAMI_API_URL` / `UMAMI_WEBSITE_ID` / `UMAMI_USERNAME` / `UMAMI_PASSWORD` | 热门文章 |
| `UMAMI_SHARE_SLUG` | 页脚全站统计 |
| `ENCRYPTION_PASSWORD` | 加密文章 |
| `BUILD_CONCURRENCY` | 构建并发数 |

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 启动开发服务器 |
| `pnpm build` | 完整构建，包含可选数据抓取 |
| `pnpm build:ci` | 跳过数据抓取的确定性构建 |
| `pnpm preview` | 预览 `dist/` |
| `pnpm new-post` | 交互式新建文章 |
| `pnpm type-check` | TypeScript 检查 |
| `pnpm lint` | Prettier 只读检查 |
| `pnpm format` | Prettier 写入格式化 |
| `pnpm test:unit` | Vitest 单元测试 |
| `pnpm test:e2e` | Playwright 端到端测试，先执行 `pnpm build` |
| `pnpm gates:all` | 串行执行 12 个常驻门禁 |
| `pnpm gates:overlay` | 单独检查 T / O / X overlay 契约 |
| `pnpm test:visual:pages` | 页面级视觉回归 |
| `pnpm test:visual:states` | 状态级视觉回归 |

`verify-overlay` 使用 `git ls-files` 获取文件清单。新增文件后先执行 `git add`，再运行 `pnpm gates:all`。`pnpm format` 会改写文件，检查格式时使用 `pnpm lint`。

视觉基线按平台分别生成。公开源码默认不包含 `e2e/__screenshots__/` 下的基线截图，首次运行视觉门禁前按 [`rules/visual-regression.md`](rules/visual-regression.md) 在当前平台生成基线。

## 目录结构

```text
.
├── .github/workflows/             # CI 检查与 GitHub Pages 部署
├── AGENTS.md                      # AI 编码工具入口
├── CONTRIBUTING.md                # 贡献指南
├── apps/demo/                     # 最小示例 overlay
├── docs/                          # 设计系统、overlay、升级、发布、部署文档
├── e2e/                           # Playwright 测试
├── packages/                      # tokens / ui / og-image 三个 npm 子包
├── public/                        # 默认站点静态资源
├── rules/                         # 开发与门禁硬规则
├── screenshots/                   # README 截图
├── scripts/                       # 构建、门禁、装配、升级、发布脚本
├── src/
│   ├── components/                # 组件
│   ├── config/                    # 站点配置
│   ├── content/                   # 文章与页面
│   ├── data/                      # 数据、词典与实体
│   ├── integrations/              # Astro 集成
│   ├── layouts/                   # 页面布局
│   ├── pages/                     # 路由
│   ├── remark-plugin/             # Markdown 转换
│   ├── rehype-plugin/             # HTML 转换
│   ├── schemas/                   # 数据 schema
│   ├── scripts/                   # 页面运行期脚本
│   ├── styles/                    # 全局样式与 token 生成物
│   ├── types/                     # 类型定义
│   └── utils/                     # 工具函数
├── theme-template/                # overlay 基线（src/ 与 public/）
├── astro.config.mjs
├── package.json
├── pnpm-workspace.yaml
└── site.manifest.json             # T / O / X 分类清单
```

## 文档

### 设计与组件

- [`docs/DESIGN.md`](docs/DESIGN.md)：设计契约、token 体系、组件规格、禁止项与性能预算。
- [`rules/component-api.md`](rules/component-api.md)：组件 props、API 面与规格对应关系。
- [`rules/css-important.md`](rules/css-important.md)：`!important` 的合法场景与准入规则。
- [`docs/package-boundary.md`](docs/package-boundary.md)：三个子包的边界与依赖方向。
- [`docs/npm-consumer.md`](docs/npm-consumer.md)：只消费 npm 子包的接入方式。

### 内容与质量

- [`rules/content-contract.md`](rules/content-contract.md)：frontmatter 契约、归一化与内容门禁。
- [`rules/project-rules.md`](rules/project-rules.md)：技术栈约束、分层结构、提交约定与命令。
- [`rules/ci-gates.md`](rules/ci-gates.md)：各门禁的判据、失败含义与修复方式。
- [`rules/a11y.md`](rules/a11y.md)：无障碍检查要求。
- [`rules/visual-regression.md`](rules/visual-regression.md)：视觉基线的平台、阈值与更新流程。
- [`rules/pitfalls.md`](rules/pitfalls.md)：已知构建、缓存与平台问题。
- [`docs/06-performance-budget.md`](docs/06-performance-budget.md)：性能预算与棘轮约定。

### 部署与发布

- [`docs/overlay-contract.md`](docs/overlay-contract.md)：T / O / X 分类规则与升级语义。
- [`docs/upgrade.md`](docs/upgrade.md)：主题升级、回滚与验证流程。
- [`docs/deploy-matrix.md`](docs/deploy-matrix.md)：GitHub Pages / Cloudflare Pages / Vercel 的产物适配说明。
- [`docs/release.md`](docs/release.md)：三个 npm 子包的 lockstep 发布流程。

## 部署

仓库默认提供 GitHub Pages 工作流 `.github/workflows/deploy.yml`。推送到 `main` 后自动构建并发布 `dist/`；首次使用需要在仓库 Settings → Pages 中将 Source 设为 GitHub Actions。

其他静态托管平台使用以下构建参数：

```text
Build command: pnpm build
Output directory: dist
```

部署前将 `src/config/site.ts` 的 `url` 与 `domains` 改为真实域名。Cloudflare Pages 与 Vercel 的适配层说明见 [`docs/deploy-matrix.md`](docs/deploy-matrix.md)。

## 参与贡献

开始修改前先读 [`CONTRIBUTING.md`](CONTRIBUTING.md) 与 [`rules/project-rules.md`](rules/project-rules.md)。修改组件或样式时同时核对 [`docs/DESIGN.md`](docs/DESIGN.md) 与 [`rules/component-api.md`](rules/component-api.md)；修改内容模型时核对 [`rules/content-contract.md`](rules/content-contract.md)。

提交前运行：

```bash
pnpm lint && pnpm type-check && pnpm test:unit && pnpm gates:all
```

修改源码后继续运行 `pnpm build:ci` 与 `node scripts/verify-build.mjs`。涉及页面或交互时再运行 `pnpm build` 与对应的 Playwright 用例。GitHub Actions 中的公开 CI 会执行与本地相同的检查，并额外构建 `apps/demo` 示例站。

新增文件先执行 `git add`。

项目技术栈约束：

- CSS 使用原生 CSS 与 design tokens，Tailwind 不在依赖与构建链内。
- 交互组件使用原生 JS / TS，Svelte 不在技术栈内。
- 颜色只使用语义 token；尺寸使用 `--space-*`、`--text-*`、`--radius-*`、`--shadow-*`。
- atom 与 molecule 组件保持 0 JS。
- 用户可见文案写入 `src/data/i18n/*.json`。

## 许可

MIT License。许可证与第三方声明见 [`LICENSE`](LICENSE) 与 [`NOTICE`](NOTICE)。
