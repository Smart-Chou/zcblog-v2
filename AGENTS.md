# AGENTS.md · zcblog-v2

## Summary

zcblog-v2 是中文内容型个人站的 Astro 主题与组件系统（主题名 Dogeared，包 `@marxchou/dogeared-*`）；首个客户 marxchou.com，当前生产站 https://zcblog-v2.pages.dev（`push main` 自动部署，D-0175）。日常集成在主工作区的 `dev` 分支，经 PR 合入 `main` 才部署（D-0275）。
技术栈 = **Astro 7 + 原生 CSS（`tokens.json` → `tokens.css` + `src/styles/`）+ pnpm**。**不是** Tailwind（已移除：禁 utility class / `@apply` / `@theme`，D-0100），**不是** Svelte（无 `.svelte`、无框架 `client:*` 组件）。
双仓 + 仓内治理：文章真源在私有仓 `Smart-Chou/zcblog-articles`，本仓 `src/content/article/` 是 gitignored 的构建缓存（手改会在下次部署被覆盖）；治理文档已并入本仓 `docs/governance/`，`docs/DESIGN.md` 为设计契约唯一真源。
指导体系三层：本文件（总纲）→ `rules/` + `docs/`（硬性规则与契约）→ `.claude/skills/`（按任务触发的入口，不重复下层内容；`.agents/skills/` 是指向它的软链，给其它工具用）。`.claude/roles/` 是执行这些入口的 Orca bot 团队（角色定义、playbook、门禁速查表 `gates.md`、`souls/` 与 `soul-sync.py`）。

## Must-follow rules

- 颜色只走语义 token：`--palette-*` 只允许出现在 `tokens.css`；`src/components` / `src/pages` / 其它样式表里出现 `--palette-*`、hex、`rgb()/hsl()` 即违规。 <!-- DESIGN §3.12.3 G-T4 / §6.1 N2 · D-0109 -->
- 尺寸不写字面量：除 `0` / `1px` / `2px` / 百分比 / `auto` 外，一律用 `--space-*` `--text-*` `--radius-*` `--shadow-*`；A7 逐行扫 12 个核心组件（DESIGN §5.6 共 15 份规格 = §5.6.1–12 这 12 个 + §5.6.13–15 三个结构件 PageHero / SectionHead / DataState，后者不在 A7 扫描面内）。 <!-- DESIGN §5.6 A7 -->
- 组件分层单向：atom 不得 import molecule/organism/page，组件不得 import `layouts/`，L1–L3 不得 import `~/config` `~/data` `~/content`；`packages/*` 不得用 `~/` 别名反向读站点代码。 <!-- DESIGN §4.2 D1–D4 · docs/package-boundary.md -->
- atom/molecule 保持 0 JS（无 `<script>`、无 `client:*`）。需要生命周期或跨页单例的交互，升 organism 并在 DESIGN §5.7 立规格再写。 <!-- DESIGN §5.6 A5 / §5.7 -->
- 用户可见文案不硬编码：10 份词典在 `src/data/i18n/*.json`，fallback 链在 `src/utils/i18n.ts`；组件内中文字面量由 A8 判红。 <!-- DESIGN §5.6 A8 -->
- 视觉基线按平台各自生成（macOS / Linux），CI 只认 Linux 的 `maxDiffPixels: 0`；更新基线前逐张确认差异是 intentional —— 旧基线曾把一个图标缺陷固化成了「正确」。 <!-- D-0173 · playwright.config.ts -->
- 视觉改动必须过 screenshot baseline，新功能不得突破 JS/CSS 预算；两者冲突时砍功能，不砍预算。 <!-- D-0133 · DESIGN §7 -->
- 卡粒度 = 一个路由或一个组件族 + 一条 e2e spec；源文件 ≤4 个、净新增 ≤300 行、只碰一个子系统。地基卡（`base.css` / `components.css` / tokens / shell）先做，叶卡再并行。 <!-- D-0149 -->
- frontmatter 归一化只走脚本：内容仓的 v1 布尔键由 `pnpm normalize:content` 转成 `features[]`。手改成 v2 键是绕过契约；增量同步文章后必须重跑一次 build。 <!-- D-0167 · D-0174 -->
- `build-and-deploy` 里的门禁失败即中断部署：该 job 的步骤不许注释、不许加 `|| true` 绕过；并行的 `e2e-series` 不挡部署，但同样不得注释步骤制造假绿；`build` 脚本里只有 `fetch:all` / `fetch:verify` 两步被显式容忍。 <!-- D-0175 -->
- 新增主题文件（新组件、新 sprite、新 public 资源）先 `git add` 再跑 `gates:all` —— `verify-overlay` 的 O1 只扫 `git ls-files`，未 tracked 的文件既不分类也不算违规，等你 commit 后才 `unclassified=N` 红。 <!-- D-0144 -->
- 新决策写进 `docs/governance/decision-log.md`（D-xxxx，只增不改）；数字必须来自命令输出或 CI run，不接受「我本地试过」。 <!-- docs/governance/12-product-charter.md §5 -->
- 提交前清理不必要的注释（只保留解释 Why、契约引用、工具指令与测试锚点；口径见 `.claude/skills/zcblog-orchestration/references/comment-cleanup.md`）；commit message 用英文。 <!-- rules/project-rules.md §5 -->
- 分支流向固定为 `card/*` → `dev` → PR → `main`：主工作区日常检出的分支是 `dev`，提交推 `origin/dev`（不触发任何 workflow、不部署）；发版走 `dev` → `main` 的 PR，合入后 `main` 自动部署（D-0175），再把 `dev` 对齐到 `main`（`git fetch origin && git merge --ff-only origin/main && git push origin dev`；PR 用 merge commit，不用 squash）。`main` 只接受 PR 合入，不直接推本地提交；合入 `main` 与 `git push` 仍需 owner 同意。 <!-- D-0275 -->

## 会话续命与多代理

- 会话开始、压缩后、每张卡换手前，先读 `.claude/state/CURRENT.md`（本机现场状态，已 gitignore）；模板在 `.claude/skills/zcblog-orchestration/references/state.md`。
- 拆卡、派活、验收走 `.claude/skills/zcblog-orchestration/SKILL.md`；一张卡一个 worker + 一个 worktree，worker 只 commit 不 push。
- 主管是 Orca bot「Manager」（`bot:Manager`，claude）；主线程是 owner 直接对话的入口，有卡的活转给主管。需要 owner 决定或授权（合入 main / push / 部署 / 改基线 / 写 D-xxxx / 范围变更等）时，主管发 Orca needs-you 卡片（`orca bot item set <n> --status needs-you --ask ... --option '同意' --option '拒绝'`）等 owner 回答，同意前不做。
- 只有主管（Manager）可以发 needs-you 卡片：其它 bot 不得把 item 设为 `needs-you`（含 `orca bot item set ... --status needs-you`）；需要 owner 决定或授权时，用 `orca orchestration send --to bot:Manager --type question|handoff` 交给主管，自己的 item 保持 `in-progress` 或 `waiting`（`--note` 写明等 Manager 回复）。
- 角色定义在 `.claude/roles/`：`team.json` + `specs/<role>.md` + `playbook.md` + `gates.md`（门禁速查表）+ `souls/*.md`（`bin/soul-sync.py --apply` 生成 `~/.orca/bots/<bot>/SOUL.md`）。本机运行态（`.claude/state/team-run/`）gitignored。
- 巡检边界：流水线/协调 bot（Planner / Builder / Content-ops / Reviewer / Gate-runner / Manager）关闭 Look around；巡检 bot 按域分工（安全检查 / CI 失败 / 部署监控 / PR 评审 / 工作区清理 / 文档保鲜 / 注释清理 / 参考项目跟踪），每轮只提交本域建议并先查重。部署失败根因归 CI 失败，部署监控只做生产影响验证；Dependabot 合并巡检并入安全检查；未评审智能体工作并入工作区清理；PR 评审排除 dependabot[bot]。参考项目跟踪每轮最多交 1 条上游功能候选，Manager 发 owner needs-you 卡片，owner 同意后交 Planner。完整表见 `.claude/skills/zcblog-orchestration/references/team-roster.md`。
- 关键结论写 `docs/governance/decision-log.md`；`CURRENT.md` 只放会过期的现场，≤40 行。
- 本文件目标 <200 行；新增内容先判断该进 `rules/`、`docs/` 还是技能，别把总纲写成手册。

## 运维 / 管理请求

- 清理 open 建议固定流程：先 `.claude/roles/bin/reconcile-tasks.py --json`，只关 `open_suggestions` 中 `stale_evidence` 非空的条目（`.claude/roles/bin/dismiss-stale-suggestions.mjs` 默认 dry-run，`--apply` 才执行）；没有过期证据的列给 owner，不关。细则见 `.claude/skills/zcblog-orchestration/references/suggestions-cleanup.md`。
- 止损：先找既有入口，最多试两条候选路线；连续 2 轮没有状态变更就停止并汇报候选方案。动手前写死判定口径，不边做边扩大范围。
- 模型档位：运维 / 管理类对话关闭 `ultracode`、`effort` 用 `medium` 或 `low`；`ultracode` / `high` 留给代码开发卡。Orca 侧没有「无进展 / 轮次上限」开关。
- 不修改 `/opt/stably-orca`；Orca 建议的关闭走仓内 RuntimeClient 封装，不做 GUI 坐标点击。

## Required documents

仓内（clone 到任何机器都有效，优先读这些）：

- `rules/project-rules.md` — 项目硬性规则、提交约定与门禁总表。required before 任何提交。
- `rules/component-api.md` — 组件 props / API 面与 §5.6 规格的对应关系。required before 改或新增 `src/components/**`。
- `rules/ci-gates.md` — 每条门禁的判据、失败含义与「不许绕过」清单。required before 加跑、跳过或排查门禁。
- `rules/a11y.md` — axe 的五个 WCAG tag、serious/critical 判红、`contrast incomplete` 不算通过、键盘与焦点环硬要求、`axe-known.json` 棘轮（当前为空数组，即全站 0 条 serious/critical）。required before 改交互组件、focus 样式或 `--color-ring-focus`。
- `rules/css-important.md` — `!important` 的五类合法场景、六类严禁与三问准入，以及「先加 `html` 前缀补特异性，不够再硬顶」的本仓做法。required before 在任何 CSS 里写 `!important`。
- `rules/visual-regression.md` — 基线的平台 / 阈值 / 更新与复验流程。required before 动视觉基线或改影响外观的 token。
- `rules/content-contract.md` — 内容模型契约 v6（`.strict()`）与 normalize 规则。required before 改 `src/content.config.ts` 或处理文章。
- `rules/pitfalls.md` — 已踩过的坑（缓存、假红、平台差异）。required before 把一次失败当新问题排查。
- `.claude/skills/zcblog-orchestration/SKILL.md` — 多代理拆卡、派活、独立审查、门禁复跑与压缩续命协议。required before 把一张卡交给子代理、Orca 或 codex。
- `docs/DESIGN.md` — 视觉与组件契约唯一真源（v1.2.0，2973 行；§3 token / §4 分层 / §5 组件规格 / §6 禁止项 / §7 预算）。required before 改 token / 组件 / 层级 / 动效。G-S6 校验其可解析，G-T3 比对 §3.4 键集合。
- `docs/overlay-contract.md` — T（主题可覆盖）/ O（站点身份，一字不动）/ X（缓存不入清单）的路径归属。required before 动 `site.manifest.json` 或 `theme-sync`。
- `docs/package-boundary.md` — `packages/*` 三包边界 B1–B4 与判据。required before 动 `packages/*` 或跨包 import。
- `docs/deploy-matrix.md` — GitHub Pages / Cloudflare Pages / Vercel 同一份产物的适配层。required before 改 `astro.config.mjs` 部署相关、`_redirects`、`vercel.json`。
- `docs/06-performance-budget.md` — `BUDGET` / `TARGET` 两级阈值、棘轮约定（只许下调）、`--scale` 负向验证、JS 跟随静态 import 链的口径。required before 动 `perf-budget.py` 的阈值、改首屏脚本或引入新依赖。
- `docs/release.md` — Changesets lockstep 发布链（只有 tag 推送或手动 dispatch 才进发布）。required before 发布或改 `release.yml`。
- `docs/upgrade.md` — 站点维护者升级手册：哪些文件被覆盖、哪些绝对不动。required before 升级主题或迁移站点。
- `docs/npm-consumer.md` — 只消费 npm 包（不 fork 主题）的接入与回滚矩阵。required before 支持外部消费者。
- `docs/component-inventory.json` — 组件清单的唯一分母（`gates:inventory` 消费；不要在文档或指令里手抄第二份计数）。

仓内治理文档（`docs/governance/`）：

- `docs/governance/decision-log.md` — 4,200+ 行只增不改的决策记录。required before 任何「我要改个规矩」的动作：先搜你的改动是否已有 D-xxxx。
- `docs/governance/12-product-charter.md` — 产品边界、技术栈禁令、许可证（代码 MIT + NOTICE）。required before 引入依赖或扩大范围。
- `docs/governance/挂起事项登记-20261113.md` — 已知缺口登记（H-01…H-22，含已完成与已作废项）。required before 把一个现象当「新 bug」修。

## Validation

- 改源码：`pnpm build`（`normalize:content` → `fetch:all` → `fetch:verify` → `astro build` → 压缩 HTML；当前 `dist/` 766 个 `index.html`）。
- 改 TS / 工具函数：`pnpm test:unit`（vitest，**21 文件（20 运行 + 1 skip）/ 225 用例（221 passed + 4 skip，缺加密产物）**，约 1s）。
- 改页面 / 组件：`pnpm test:e2e`（Playwright，**56 个 spec**；它自带 `astro preview` 服务 `dist/`，所以先 `pnpm build`）。
- 改 token / 样式：`pnpm gates:tokens`（10 条 token 契约，实测 10/10 PASS）与 `pnpm gates:surfaces`（P5 棘轮，颜色只减不增）。
- 提交前：`pnpm gates:all`（串 12 个常驻门禁；`scripts/gates/` 下共 21 个脚本，其余按改动类型单跑，逐条见 `rules/ci-gates.md`）+ `pnpm lint`（= `prettier --check .`，只读）+ `pnpm type-check`（`tsc --noEmit`，覆盖 `src/` + `e2e/` + 两份 config）。`pnpm format` 带 `-w`，别拿它当检查。
- 部署前额外：`node scripts/verify-build.mjs`（A1/A11/A13 + pagefind）与 `python3 scripts/gates/perf-budget.py dist`。
- 内容：`python3 scripts/gates/check-content-contract.py src/content/article` —— 必须在 normalize **之前**跑（normalize 会吃掉 v1 布尔键，之后跑就看不见那类违规，D-0179）。
- 视觉：`pnpm test:visual:pages` / `pnpm test:visual:states`；重出基线只在该平台跑 `pnpm visual:build:pages` / `pnpm visual:build:states`。
- 新增主题文件：先 `git add` 再跑 `gates:all`（见 Must-follow rules 第 11 条，D-0144）。

# Compact instructions

压缩时保留：当前卡的目标与验收命令、已改/待改文件、跑过的门禁及 exit code、失败的原始报错、未决问题与下一步；丢弃重复探索日志和已通过门禁的完整输出。代码路径、命令名、报错原文保留原样。
