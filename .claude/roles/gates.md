# 门禁速查（单一参考）

> 全队只在这一份里查「改了什么 → 至少跑什么」。判据与失败含义以 `rules/ci-gates.md` 与 `rules/project-rules.md` §7 为准；本页只是派活 / 验收时的选门禁查表。

| 改了什么 | 至少跑 |
|---|---|
| 源码 / 页面 / 组件 | `pnpm build`；页面组件再加定向 `pnpm exec playwright test e2e/<spec>.spec.ts` |
| TS / 工具函数 | `pnpm test:unit` |
| token / 样式 | `pnpm gates:tokens`、`pnpm gates:surfaces` |
| 文章 / frontmatter | `python3 scripts/gates/check-content-contract.py src/content/article`（**必须在 `normalize:content` 之前**，D-0179） |
| 提交前 | `pnpm gates:all` + `pnpm lint` + `pnpm type-check` |
| 视觉 | `pnpm test:visual:pages` / `pnpm test:visual:states`（基线只在 Linux 重出） |
| 部署前（额外） | `node scripts/verify-build.mjs`、`python3 scripts/gates/perf-budget.py dist` |

## 硬约束

- 新增主题文件先 `git add` 再跑 `gates:all`，否则 `verify-overlay` 的 O1 看不到未 tracked 的文件（D-0144）。
- 不许 `|| true`、不许注释步骤、不许跳过、不许改测试让它变绿；没有 exit 0 不写 PASS，汇总行（如 `RESULT PASS classified=…`）原样保留。
- 需要 `dist/` 的 e2e / 视觉测试，先确认 `pnpm build` 跑的是本次树、不是旧产物。
- `pnpm gates:all` 只含 12 条常驻门禁；`verify-component-docs`、`verify-i18n`、`verify-og`、`verify-deploy-artifacts`、`verify-theme-readiness`、三道内容门禁、`perf-budget` 需按改动类型单跑。逐条见 `rules/ci-gates.md`。
- 卡规格里的「验收命令」要按本表裁剪后原样照抄（可执行）；gate-runner 只跑这些命令，加复现失败所需的最小命令。
