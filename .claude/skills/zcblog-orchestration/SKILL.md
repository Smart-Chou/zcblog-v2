---
name: zcblog-orchestration
description: Multi-agent card orchestration for zcblog-v2 - split work into card-sized tasks, dispatch to Orca bots (team defined in .claude/roles/), enforce independent review and gate acceptance, integrate results, and keep state across context compaction. Use when a task spans more than one file or route, when parallel workers are wanted, or when resuming after a long or compacted session.
---

# zcblog-v2 多代理拆卡与验收

本页只回答四件事：**怎么拆、派给谁、怎么验、压缩后怎么接上**。硬性规则仍以 `AGENTS.md`、`rules/`、`docs/DESIGN.md` 为准；本页不复制判据。

执行 worker 一律是 **Orca bot**，团队定义真源在 `.claude/roles/`（`team.json` + `specs/*.md` + `souls/*.md` + `playbook.md` + `gates.md` + `bin/`，tracked，`site.manifest.json` 归 X）。本机运行态在 `.claude/state/`（gitignored）。派发走 `.claude/roles/bin/setup.py` / `.claude/roles/bin/start.py`；本页只讲 zcblog 专属的拆卡 / 验收口径。

## 0. 什么时候用 / 不用

用：

- 一次改动会碰多个文件、多个路由，或需要并行推进。
- 已经有明确验收命令，只差执行。
- 会话很长、刚被压缩，需要把现场状态接回来。

不用：

- 一句话能改完的小修（直接做，别为一张卡建团队）。
- 规格还没定：先走 `zcblog-new-feature` 把卡定清楚，再派活。
- 需要视觉基线判定的改动：worker 只能报告差异，基线必须在 Linux 上重出并由主线程确认。

## 1. 角色

团队全景与「你只跟主管说话」的对接约定见 `references/team-roster.md`；角色细节（可编辑范围 / 产出 / 完成证据）见 `.claude/roles/specs/<role>.md`，此处不复制。

| 角色 | 载体 | 职责 |
|---|---|---|
| 主管 | 主线程（你对话的会话，Orca coordinator） | 接任务、定优先级、派 bot、收 `worker_done`、审结论、合入、跑最终门禁、写 `CURRENT.md` 与决策记录 |
| planner（规划） | Orca bot（claude） | 查决策、读契约、拆卡、写卡规格、排调度（卡规格唯一作者，D-0261） |
| builder（实现） | Orca bot（codex，worktree new-child） | 实现一张卡，按验收命令自测，交 commit |
| content-ops（内容） | Orca bot（claude） | 内容仓改文章、frontmatter 契约、normalize、新鲜度 |
| reviewer（评审） | Orca bot（kimi，builder worktree 只读） | 干净上下文只读审 diff，对照规格与硬规则给结论 |
| gate-runner（验证） | Orca bot（dsh，builder worktree 只读） | 跑指定门禁 / 测试，回「命令 → exit code → 关键输出」 |

派发命令与 DAG 建法见 `.claude/roles/playbook.md`；此处只记 zcblog 专属规则。

## 2. 拆卡

一张卡 = **一个路由或一个组件族 + 一条 e2e spec**；源文件 ≤4 个、净新增 ≤300 行、只碰一个子系统（D-0149）。超了就拆：

1. **地基卡先做**：`tokens.json` / `base.css` / `components.css` / shell / 共享工具。
2. **叶卡再并行**：每张卡的文件集合互不相交。
3. **一次只派能独立验收的卡**：验收命令跑不起来的卡，先补测试或夹具。

拆完先查重：在仓外治理仓的 `decision-log.md` 搜关键词（本机实际路径 `~/agent-workspace/projects/blog2.0/docs/decision-log.md`）。拍过的事照旧执行，要推翻就写新 D-xxxx。

## 3. 写规格

卡规格**只由 planner 写**（D-0261）；主管只给目标、优先级与约束，planner 不可用时先派 planner，不自己代写。用 [`references/card-spec.md`](references/card-spec.md)。至少要写清：

- 目标一句话、为什么现在做。
- **允许改的文件 / 目录**（白名单）与**不碰**（黑名单）。
- 依据：D-xxxx / `DESIGN` §x / `rules/x.md`。
- 验收命令**原样照抄**，不要写「跑一下相关测试」。
- 完成定义与交付格式。
- 禁止项：push、切 main、改基线、改 `site.manifest.json`、改 tokens、扩范围。

规格里有歧义就停下问，不要让 worker 猜。

## 4. 派活（全部 Orca bot）

1. 让 planner 把任务拆成卡、写好 `.claude/state/cards/<slug>.md` 与调度方案。
2. 建 DAG：`.claude/roles/bin/setup.py --goal "..."`（读 `team.json` 建 run + 5 个 task，拓扑序按 deps，`{{GOAL}}` 自动渲染进 spec）。
3. 派发 ready worker：`.claude/roles/bin/start.py <角色>`（builder / content-ops；reviewer / gate-runner 带 `--card <slug>` 解析为 builder 的 `branch:card/<slug>`）。
   - **内容任务短路**：只改文章 / frontmatter 时不用建全 DAG，直接 `"$ORCA_CLI_COMMAND" orchestration send --to bot:content-ops --type handoff --chat new --subject "<主题>" --body-file <文件>`。
4. 一个 worker 一张卡；互不相交的独立卡可并行 start，然后**结束回合**，等 Orca 唤醒你。
5. 收 `worker_done` 后核对白名单、交 reviewer、复跑门禁，再合入。

- 合入用 `git cherry-pick <sha>`（同仓对象库）或 `git show <sha> | git apply`。
- 换 `--agent` 后端不改变验收口径。
- 主线程不要把 worker 的完整日志读回来；让它按 `references/handoff.md` 只回摘要。
- reviewer / gate-runner 在 builder 的 worktree 上只读运行（`/home/marxchou/orca/workspaces/zcblog-v2/<slug>`），不发新 worktree；派活消息里给路径。

## 5. 验收（顺序不能省）

1. **reviewer**：干净上下文审 diff。它只看规格、diff 和规则，不看 builder 的自述；核对 gate-runner 的结果与门禁不判的例外。
2. **gate-runner**：按卡片规格跑命令，回 exit code、关键输出、与 builder 自测的差异项。
3. **主线程复跑**：合入后在集成树上重跑 `pnpm gates:all`、`pnpm lint`、`pnpm type-check`，以及卡片指定的定向 e2e。**worker 说 PASS 不算数，只认你这里 exit 0。**

**Gate 回复未到不合入**：reviewer / gate-runner 的结论没回来不 cherry-pick；确需主管代跑时在 `CURRENT.md` 记明代跑原因与结果，并在集成树全量复跑对应门禁（D-0261）。

门禁选择速查只维护一份：`.claude/roles/gates.md`（按改动类型选命令；逐条判据见 `rules/ci-gates.md` 与 `rules/project-rules.md` §7）。

## 6. 合入

1. 确认 worker 的 commit 只包含规格白名单内的文件。
2. `git cherry-pick <sha>`；冲突时回 worker 或主线程手工解，不 force。
3. 在集成树上复跑验收；通过后才更新 `CURRENT.md` 的 phase。
4. 视觉基线：worker 只能报告哪几张变了；是否 intentional 由主线程逐张确认，重出只在 Linux（`pnpm visual:build:pages` / `visual:build:states`），之后同镜像复验。
5. 需要记的新决策追加到 `decision-log.md`（只增不改，数字来自命令输出）。
6. 合入后清理 worktree：`.claude/roles/bin/sweep-worktrees.sh` 先看 dry-run；确认后 `--apply --delete-branches`。判定用 `git cherry` 的 patch-equivalence，dirty 或未合入的保留；工作区清理 bot 会按 D-0260 做同样的事。

## 7. 压缩续命

- `.claude/state/CURRENT.md` 是**现场状态的唯一入口**；会话开始、压缩后、每个 phase 切换都先读它。
- 模板见 [`references/state.md`](references/state.md)。只写会过期的现场：当前卡、已改/待改文件、跑过的命令与结果、失败原文、未决问题、下一步。
- 不要把完整日志、整段 diff、重复探索写进去；保持 ≤40 行。
- 关键结论写 `decision-log.md`；`CURRENT.md` 只做「现在进行到哪」。
- 长任务优先把探索/跑测试交给 bot，主线程只接摘要，避免上下文被工具输出撑爆。
- 压缩时保留什么由 `AGENTS.md` 的 `# Compact instructions` 与 `.claude/hooks/pre-compact.sh` 共同约束；不要依赖记忆。

## 8. 失败处理

先查 `rules/pitfalls.md`，再当新问题排。

- `unclassified=N`：在 `site.manifest.json` 补规则并追加 `changeLog`（带 D-xxxx），不许加 `|| true`。
- 视觉 diff：先判断是否 intentional；不确定就重跑同平台；禁止「更新基线让它变绿」。
- 缓存假红：`pnpm dev:clean` / 清 `node_modules/.vite` 后重试，仍红才算真红。
- worker 越界：不合入；回退并重发卡片，把越界文件写进规格黑名单。
- worker 卡住超过约定时间：终止，主线程接手或换 backend；不要无限等待。

## 9. 团队维护

- 同一类问题第二次出现，就把它固化成一张卡片模板放到 `references/`，并在本页加一行。
- `SKILL.md` 保持 <500 行；细节放 `references/` 或 `.claude/roles/`，按需读。
- 增删角色改 `.claude/roles/team.json` + `specs/<role>.md`，再同步 `references/team-roster.md` 角色表；改 bot `SOUL.md` 只改 `.claude/roles/souls/<bot>.md`，然后 `python3 .claude/roles/bin/soul-sync.py --apply`（`--check` 查漂移）。
- 本页与 `AGENTS.md` 冲突时以 `AGENTS.md` 为准；发现漂移先改本页。

## 10. 运维 / 清理 open 建议

**固定模板**（细节见 [`references/suggestions-cleanup.md`](references/suggestions-cleanup.md)）：

1. 先跑 `.claude/roles/bin/reconcile-tasks.py --json`，只读拿 `open_suggestions`。
2. 只关 `stale_evidence` 非空的条目：先 `node .claude/roles/bin/dismiss-stale-suggestions.mjs`（默认 dry-run），确认后 `--apply`；没有过期证据的不要关，列出来给 owner。
3. `--id <id>` 只用于 owner 明确指定的例外项；`active_evidence` 非空视为仍有效，不关。

**止损规则**：运维 / 管理请求先找既有入口（`.claude/roles/bin/` → `references/` → Orca CLI / RuntimeClient），最多试两条候选路线；连续 2 轮工具调用没有状态变更就停止，汇报已核实事实、候选方案与卡点。Orca 侧没有「无进展 / 轮次上限」开关；此类对话关闭 `ultracode`、`effort` 用 `medium` / `low`（`ultracode` 留给代码开发卡），并先写死判定再动手。不修改 `/opt/stably-orca`，不做 GUI 坐标点击。

## 参考

- [`references/team-roster.md`](references/team-roster.md) — 团队花名册：角色全景、对接约定、升级线、持久化载体
- [`references/card-spec.md`](references/card-spec.md) — 卡片规格模板
- [`references/handoff.md`](references/handoff.md) — worker 交付格式
- [`references/state.md`](references/state.md) — `CURRENT.md` 模板与更新时机
- [`references/suggestions-cleanup.md`](references/suggestions-cleanup.md) — open 建议清理模板、`stale_evidence` 口径、止损规则
- `.claude/roles/team.json` + `.claude/roles/specs/*.md` + `.claude/roles/playbook.md` + `.claude/roles/gates.md` — 团队定义真源（tracked）
