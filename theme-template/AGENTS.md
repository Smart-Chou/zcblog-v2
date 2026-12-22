# AGENTS.md

面向在本仓库工作的 AI 编码工具。人类贡献者从 [`CONTRIBUTING.md`](CONTRIBUTING.md) 与 [`README.md`](README.md) 开始。

## 必读文档

- [`rules/project-rules.md`](rules/project-rules.md)：技术栈、分层、提交约定与命令。
- [`docs/DESIGN.md`](docs/DESIGN.md)：设计契约与 token 体系。
- [`rules/component-api.md`](rules/component-api.md)：组件 props 与 API。
- [`rules/content-contract.md`](rules/content-contract.md)：内容模型与 frontmatter。
- [`docs/overlay-contract.md`](docs/overlay-contract.md)：T / O / X 边界。
- [`docs/package-boundary.md`](docs/package-boundary.md)：子包边界。
- [`rules/ci-gates.md`](rules/ci-gates.md)：门禁判据与失败含义。

## 必须遵守

- 技术栈为 Astro 7、原生 CSS 与 pnpm，不引入 Tailwind 或 Svelte。
- 颜色只使用语义 token；尺寸使用 `--space-*`、`--text-*`、`--radius-*`、`--shadow-*`。
- 组件分层单向：atom 不 import molecule、organism 或 page；组件不 import `layouts/`；L1–L3 不 import `~/config`、`~/data`、`~/content`。
- atom 与 molecule 保持 0 JS。
- 用户可见文案写入 `src/data/i18n/*.json`。
- 修改设计契约或 token 时同步 `packages/tokens/tokens.json`，并运行 `pnpm gates:tokens`。
- 新增文件后先 `git add`，再运行 `pnpm gates:all`。
- 提交前清理不必要的注释（只保留解释 Why、契约引用、工具指令与测试锚点）；commit message 用英文。
- 提交前运行 `pnpm lint`、`pnpm type-check`、`pnpm test:unit`、`pnpm gates:all`；修改源码后运行 `pnpm build:ci` 与 `node scripts/verify-build.mjs`。
- 视觉基线按平台生成，公开仓库不分发 `e2e/__screenshots__/`；详见 `rules/visual-regression.md`。
