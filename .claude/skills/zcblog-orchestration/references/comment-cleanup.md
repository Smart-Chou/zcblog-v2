# 注释与说明清理口径

> 适用于 `注释清理` bot、Planner 拆卡、Builder 执行与 Reviewer 评审。巡检只读；实际修改走 Builder 卡。

## 扫描范围

### 纳入

- 源码注释：`src/**`、`scripts/**`、`e2e/**`、`packages/**`、`theme-template/**`、`apps/**` 下的 `.ts`、`.js`、`.mjs`、`.cjs`、`.astro`、`.css` 文件。
- 内部说明：`README.md`、`CONTRIBUTING.md`、`apps/demo/README.md`、`packages/*/README.md`、`theme-template/README.md`、`theme-template/docs/design-guide.md`、`docs/release.md`、`docs/upgrade.md`、`docs/npm-consumer.md`。

### 排除

- 治理契约：`AGENTS.md`、`rules/**`、`docs/DESIGN.md`、`docs/governance/**`、`docs/component-inventory.json`、`docs/surface-token-baseline.json`、`docs/overlay-contract.md`、`docs/package-boundary.md`、`docs/06-performance-budget.md`、`docs/deploy-matrix.md`、`site.manifest.json`、`.github/**`。
- 用户内容：`src/content/**`、`src/data/**`、`src/pages/design/**`、`public/**`、`src/assets/**`。
- 生成物与依赖产物：`dist/**`、`node_modules/**`、`public/pagefind/**`、`src/styles/tokens.css`、`src/components/Icons/{index,sprite,icon-markup}.ts`、锁文件与 vendored 文件；带头部生成标记的文件一律跳过。
- 其它：`.claude/**`、`.agents/**`、`docs/_reviews/**`、`docs/licenses/**`、`CHANGELOG.md`、各类 fixture 中的文章正文。

## 分级与动作

### P1 删除

- 复述紧随其后的代码、标识符、类型签名或控制流，例如「设置 x 为 y」「遍历 items」「返回结果」。
- 调试遗留：临时日志说明、调试开关、临时定位注释。
- 已失效的 `TODO` / `FIXME`：没有关联 issue、决策号或仍有效的负责人，或引用的任务已完成。
- 注释掉的死代码：没有决策号、没有紧邻的临时开关说明，且当前调用链不需要。
- 无信息量的分隔标题、重复文件说明。

### P2 压缩

- 冗长 JSDoc 只重复 prop 名、类型或参数说明，未补充行为约束；保留一句不变量或 Why，其余删除。
- README / 内部说明重复代码、类型或另一份权威文档已写明的事实；只保留一处，其余改为指向权威来源。
- 同一文件内多次重复同一条约束；保留最靠近实现且最完整的一处。

### P3 待确认

- 与当前代码、文件名、调用链或计数矛盾的过期说明；先给出当前事实，再建议更新或删除。
- 目的不明的注释、看似废弃但可能承载历史约束的段落。
- 涉及行为边界、兼容性、安全或用户可见文案的说明。

## 必须保留

- 解释设计动因、取舍、不变量、已知坑或历史决策（如 `D-xxxx`）的注释。
- 第三方库覆盖、浏览器差异、内联样式、CSS `!important` 依据、CSP/安全边界。
- a11y、键盘顺序、焦点环、对比度相关说明。
- 工具指令与机器标记：`@ts-expect-error`、`@ts-check`、`eslint-disable`、`prettier-ignore`、coverage/istanbul ignore、`@vitest-environment`、source map / pure 标记、生成文件头、shebang、许可证头。
- 被测试或门禁按原文匹配的注释；先用 `rg` 在 `e2e/`、`scripts/gates/` 查原文，命中则保留。
- 仍有效的 `TODO` / `FIXME`（带 issue、决策号或明确负责人）。
- 用户可见说明、i18n 文案与文章正文。

## 判定要求

- 只处理真实注释，不把字符串、模板文本、JSON 字段或 Markdown 示例代码当注释。
- 先读注释上下文的实现与调用关系；删掉后若读者无法安全修改代码，改为保留或 P2 压缩。
- 源码注释与 `rules/`、`docs/DESIGN.md` 等契约重复时，源码侧保留最短指针，不改契约文档。
- 过期说明不凭印象删除；在发现项里写明当前代码事实与证据位置。
- 只删除或压缩，不重写技术术语，不调整无关文案风格。

## 输出格式

每轮最多 30 条（每周巡检最多 20 条），按子系统分组：

```markdown
## 扫描范围
- commit:
- 路径:
- 排除:

## 汇总
- P1: N / P2: N / P3: N

## 发现
| file:line | 分级 | 动作 | 注释摘要 | 理由 | 风险 |
```

没有发现时写明扫描的 commit、路径与 `0 findings`。不输出补丁、不改文件、不提交、不推送、不改 automation。

## 转成清理卡

- Planner 只把已批准的 P1 / P2 条目按子系统拆卡，每卡不超过 D-0149 的 4 个源文件、净新增 300 行，且只碰一个子系统。
- Builder 只处理卡内列出的条目，不顺手扩大范围；P3 单独交主管 Manager 决定是否发 owner needs-you。
- Reviewer 核对 diff 只涉及注释或内部说明，行为未变，Why、决策号、工具指令、契约引用与测试锚点都还在。
- Gate-runner 至少复跑 `pnpm lint`、`pnpm type-check`、`pnpm gates:all`；涉及构建或运行时代码时补对应 `pnpm build:ci` 或定向单测 / e2e。
- 删除 CSS 注释若改变 `verify-surface-tokens` 等冻结计数，停止并报告，不在同一张卡里改基线。

## 运行节奏

- 首轮全仓基线由手动任务执行，按五个切片分开：脚本与配置、组件与样式、`src` 逻辑、`e2e`/`packages`/`theme-template`/`apps`、内部说明文档。
- 每周自动化只扫最近 7 天内有提交的合格文件；无改动时报告当前 commit 与 `0 findings`。

## 提交前

- 每次 commit 前对本次改动文件按本口径清理一遍：删掉复述代码、调试遗留与注释掉的死代码，保留 Why、契约引用、工具指令、测试锚点与用户可见说明。
