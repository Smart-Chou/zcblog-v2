# 参与贡献

Dogeared 是使用 Astro 7、原生 CSS 与 design tokens 的中文优先个人博客主题。仓库包含主题源码、三个可发布的 npm 子包、overlay 装配器与最小示例站。

仓库地址：<https://github.com/smart-chou/dogeared>

## 开始之前

- 新功能、设计调整、token 变更、分层调整、依赖引入：先开 issue，说明要解决的问题、期望行为与影响范围。
- 错别字、文档修正、有明确复现步骤的 bug 修复：可以直接提 PR。
- 提 issue 前先在现有 issue 中检索同类问题。本仓库未开启 Discussions。

## 本地开发

需要 Node.js 22 或更高版本（CI 使用 Node.js 24）与 pnpm 12。根 `package.json` 通过 `packageManager` 锁定 pnpm 版本。

```bash
git clone https://github.com/smart-chou/dogeared.git
cd dogeared
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

不配置环境变量也可以开发和构建。`pnpm build` 中的外部数据抓取失败会被容忍；需要确定性构建时使用 `pnpm build:ci`。

## 目录入口

| 路径 | 作用 |
| --- | --- |
| `src/` | 主题源码、配置、组件、页面、样式与数据适配 |
| `packages/` | `@marxchou/dogeared-tokens`、`@marxchou/dogeared-ui`、`@marxchou/dogeared-og-image` 三个子包 |
| `theme-template/` | overlay 基线，包含默认 `src/` 与 `public/` |
| `apps/demo/` | 最小示例 overlay |
| `scripts/` | 构建、装配、升级、门禁与发布脚本 |
| `rules/` | 硬性规则与门禁说明 |
| `docs/` | 设计契约、overlay、升级、部署与发布文档 |
| `e2e/` | Playwright 测试 |

## 本地验证

| 命令 | 作用 |
| --- | --- |
| `pnpm lint` | Prettier 只读检查 |
| `pnpm type-check` | TypeScript 检查 |
| `pnpm test:unit` | Vitest 单元测试 |
| `pnpm gates:all` | 串行执行常驻门禁 |
| `pnpm build:ci` | 跳过外部数据抓取，执行确定性构建 |
| `node scripts/verify-build.mjs` | 校验文章产出、pagefind 索引与全局样式链 |
| `node scripts/gates/verify-atom-docs.mjs --dist` | 校验组件文档页构建产物 |
| `python3 scripts/gates/perf-budget.py dist` | 检查页面 HTML、JS 与 CSS 预算 |
| `node scripts/create-site.mjs --overlay apps/demo --out /tmp/dogeared-demo --build` | 装配并构建示例 overlay |

提交前至少运行：

```bash
pnpm lint && pnpm type-check && pnpm test:unit && pnpm gates:all
```

修改源码后继续运行 `pnpm build:ci`、`node scripts/verify-build.mjs` 与 `python3 scripts/gates/perf-budget.py dist`。

新增文件后先执行 `git add`，再运行 `pnpm gates:all`；`verify-overlay` 通过 `git ls-files` 读取文件清单。`pnpm format` 会写入格式化结果，检查格式时使用 `pnpm lint`。

`pnpm test:e2e` 与视觉回归测试依赖浏览器、内容夹具和平台截图基线。公开源码不包含 `e2e/__screenshots__/` 下的基线截图，首次运行视觉测试时按 [`rules/visual-regression.md`](rules/visual-regression.md) 在当前平台生成。

公开 CI 分为三个 job：

- `check`：`pnpm lint`、`pnpm type-check`、`pnpm test:unit`、`pnpm gates:all`。
- `build`：内容契约检查、`pnpm build:ci`、`node scripts/verify-build.mjs`、组件文档产物检查与性能预算。
- `demo`：装配并构建 `apps/demo`，校验 Cloudflare Pages 部署产物。

## 代码约定

- 技术栈为 Astro 7、原生 CSS 与 pnpm。不要引入 Tailwind utility class、`@apply`、`@theme` 或 Svelte。
- 颜色只使用语义 token；`--palette-*` 只允许出现在 `tokens.css`。尺寸除 `0`、`1px`、`2px`、百分比与 `auto` 外使用 `--space-*`、`--text-*`、`--radius-*`、`--shadow-*`。
- 组件分层单向：atom 不得 import molecule、organism 或 page；组件不得 import `layouts/`；L1–L3 不得 import `~/config`、`~/data`、`~/content`。
- atom 与 molecule 保持 0 JS。需要交互逻辑的组件按 `docs/DESIGN.md` 的 organism 规格实现。
- 用户可见文案写入 `src/data/i18n/*.json`，组件内不硬编码中文文案。
- 内容 frontmatter 遵循 [`rules/content-contract.md`](rules/content-contract.md)；overlay 路径遵循 [`docs/overlay-contract.md`](docs/overlay-contract.md)。
- 不要手改生成物：`packages/tokens/tokens.css`、`src/styles/tokens/tokens.css`、`public/icons.svg`、`src/components/Icons/index.ts`、`src/components/Icons/sprite.ts`、`dist/`。
- `!important` 的使用条件见 [`rules/css-important.md`](rules/css-important.md)。

## 提交与 PR

提交信息采用 Conventional Commits，前缀、scope 与摘要都用英文：

```text
feat|fix|docs|test|chore|style|perf|ci|refactor(scope): summary
```

- 提交前清理不必要的注释：只保留解释 Why、契约引用、工具指令与测试锚点，不保留复述代码、调试遗留或注释掉的死代码。
- 一个 PR 解决一个问题，不混入无关重构或全库格式化。
- 在 PR 中贴出验证命令与末尾汇总行。
- 外观变化附明暗主题截图，并说明是否重新生成视觉基线。
- 破坏性变更单列「迁移方法」，说明组件 props、内容契约或 token 名的迁移步骤。
- 从其他地方移植代码时保留许可证声明，并更新 [`NOTICE`](NOTICE)。

## 文档入口

| 目标 | 文档 |
| --- | --- |
| 项目总览与快速开始 | [`README.md`](README.md) |
| AI 编码工具入口 | [`AGENTS.md`](AGENTS.md) |
| 技术栈约束、分层、提交与命令 | [`rules/project-rules.md`](rules/project-rules.md) |
| 设计契约与 token 体系 | [`docs/DESIGN.md`](docs/DESIGN.md) |
| 组件 props 与 API | [`rules/component-api.md`](rules/component-api.md) |
| 内容模型与 frontmatter | [`rules/content-contract.md`](rules/content-contract.md) |
| overlay 的 T / O / X 边界 | [`docs/overlay-contract.md`](docs/overlay-contract.md) |
| 主题升级与回滚 | [`docs/upgrade.md`](docs/upgrade.md) |
| 子包边界 | [`docs/package-boundary.md`](docs/package-boundary.md) |
| 部署目标适配 | [`docs/deploy-matrix.md`](docs/deploy-matrix.md) |
| npm 子包发布 | [`docs/release.md`](docs/release.md) |
| 性能预算 | [`docs/06-performance-budget.md`](docs/06-performance-budget.md) |
| 门禁判据与失败含义 | [`rules/ci-gates.md`](rules/ci-gates.md) |
| 视觉基线 | [`rules/visual-regression.md`](rules/visual-regression.md) |
| 无障碍要求 | [`rules/a11y.md`](rules/a11y.md) |
| 已知问题 | [`rules/pitfalls.md`](rules/pitfalls.md) |

## 许可

代码使用 MIT License，见 [`LICENSE`](LICENSE) 与 [`NOTICE`](NOTICE)。提交 PR 即表示你同意以 MIT License 授权你的贡献。
