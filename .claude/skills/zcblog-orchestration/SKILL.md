---
name: zcblog-orchestration
description: Multi-agent card orchestration for zcblog-v2 - split work into card-sized tasks, dispatch to Claude subagents or Orca/codex/Antigravity workers, enforce independent review and gate acceptance, integrate results, and keep state across context compaction. Use when a task spans more than one file or route, when parallel workers are wanted, or when resuming after a long or compacted session.
---

# zcblog-v2 多代理拆卡与验收

本页只回答四件事：**怎么拆、派给谁、怎么验、压缩后怎么接上**。硬性规则仍以 `AGENTS.md`、`rules/`、`docs/DESIGN.md` 为准；本页不复制判据。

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

| 角色 | 载体 | 职责 | 不做什么 |
|---|---|---|---|
| 主管 | 主线程（你对话的会话，Orca coordinator） | 接任务、定优先级与 backlog、写规格、派 bot、收 `worker_done`、审结论、合入、跑最终门禁、写 `CURRENT.md` 与决策记录 | 不把 worker 完整日志读回自己上下文 |
| builder（实现） | Orca bot（`worker-start --agent codex\|claude`） | 在 worktree 实现**一张卡**，按验收命令自测，提交一个 commit | 不 push、不切 main、不改视觉基线、不扩范围 |
| content-ops（内容） | Orca bot（`--agent claude`） | 内容仓改文章、frontmatter 契约、normalize、A2b / 数据新鲜度 | 不碰代码、不自行 dispatch 部署 |
| `zcblog-lead`（规划） | Claude subagent | 查决策、读契约、拆卡、写卡规格、排调度 | 不实现、不审查、不跑门禁、不改源码 |
| `zcblog-card-reviewer` | Claude subagent（只读） | 用干净上下文只读审查 diff，对照规格与硬规则给结论 | 不改代码、不跑 build |
| `zcblog-gate-runner` | Claude subagent（只读） | 跑指定门禁 / 测试，只回「命令 → exit code → 关键输出」 | 不修改文件、不加 `|| true`、不跳过步骤 |

团队全景与「你只跟主管说话」的对接约定见 `references/team-roster.md`；已接未排期的任务队列走 `.claude/state/backlog.md`。

外部 worker 没有 Claude 的 subagent 定义，但仍读 `AGENTS.md`；把本页和卡片规格一起给它即可。

## 2. 拆卡

一张卡 = **一个路由或一个组件族 + 一条 e2e spec**；源文件 ≤4 个、净新增 ≤300 行、只碰一个子系统（D-0149）。超了就拆：

1. **地基卡先做**：`tokens.json` / `base.css` / `components.css` / shell / 共享工具。
2. **叶卡再并行**：每张卡的文件集合互不相交。
3. **一次只派能独立验收的卡**：验收命令跑不起来的卡，先补测试或夹具。

拆完先查重：在仓外治理仓的 `decision-log.md` 搜关键词（本机实际路径 `~/agent-workspace/projects/blog2.0/docs/decision-log.md`；`AGENTS.md` 里的 `~/Documents/...` 已过期）。拍过的事照旧执行，要推翻就写新 D-xxxx。

## 3. 写规格

用 [`references/card-spec.md`](references/card-spec.md)。至少要写清：

- 目标一句话、为什么现在做。
- **允许改的文件 / 目录**（白名单）与**不碰**（黑名单）。
- 依据：D-xxxx / `DESIGN` §x / `rules/x.md`。
- 验收命令**原样照抄**，不要写「跑一下相关测试」。
- 完成定义与交付格式。
- 禁止项：push、切 main、改基线、改 `site.manifest.json`、改 tokens、扩范围。

规格里有歧义就停下问，不要让 worker 猜。

## 4. 派活（执行 = Orca bot，只读 / 规划 = subagent）

实现与内容类 worker 一律派 Orca bot；只读审查 / 门禁 / 规划用 Claude subagent。

### Orca bot（builder / content-ops）

1. 角色前置语（`references/worker-roles/builder.md` 或 `content-ops.md`）与本卡规格（`card-spec.md` 填好的目标 / 白名单 / 验收命令）合并成一份自包含 spec，写到 `.claude/state/cards/<slug>.md`。
2. 派发：

```text
ORCA orchestration worker-start --environment local --spec "<spec 全文>" --worktree new-child --name card-<slug> --agent <codex|claude>
```

3. 一个 worker 一张卡；互不相交的独立卡可并行 start（一次 shell 起最多约 4 个，见 `references/parallel-start.md`），然后**结束回合**，等 Orca 唤醒你。
4. 收 `worker_done` 后核对白名单、交 reviewer、复跑门禁，再合入。

- 合入用 `git cherry-pick <sha>`（同仓对象库）或 `git show <sha> | git apply`。
- 换 `--agent` 后端不改变验收口径。

### Claude subagent（只读 / 规划）

```
用一个 zcblog-lead 把新任务拆成卡、写好 .claude/state/cards/<slug>.md 与调度方案。
让 zcblog-card-reviewer 审 diff，再让 zcblog-gate-runner 按规格复跑。
```

- reviewer / gate-runner 只读，不写文件；lead 只写 `.claude/state/cards/*.md` 与 backlog，不碰源码。
- 主线程不要把 worker 的完整日志读回来；让它按 `references/handoff.md` 只回摘要。

## 5. 验收（顺序不能省）

1. **reviewer**：干净上下文审 diff。它只看规格、diff 和规则，不看 builder 的自述。
2. **gate-runner**：按卡片规格跑命令，回 exit code 与关键输出。
3. **主线程复跑**：合入后在集成树上重跑 `pnpm gates:all`、`pnpm lint`、`pnpm type-check`，以及卡片指定的定向 e2e。**worker 说 PASS 不算数，只认你这里 exit 0。**

门禁选择速查：

| 改了什么 | 至少跑 |
|---|---|
| 源码 / 页面 / 组件 | `pnpm build`；页面组件再加定向 `pnpm test:e2e` |
| TS / 工具函数 | `pnpm test:unit` |
| token / 样式 | `pnpm gates:tokens`、`pnpm gates:surfaces` |
| 文章 / frontmatter | `python3 scripts/gates/check-content-contract.py src/content/article`（**必须在 normalize 之前**，D-0179） |
| 提交前 | `pnpm gates:all` + `pnpm lint` + `pnpm type-check` |
| 视觉 | `pnpm test:visual:pages`；基线只在 Linux 重出 |

新增主题文件先 `git add` 再跑 `gates:all`，否则 `verify-overlay` 看不到未 tracked 的文件（D-0144）。

## 6. 合入

1. 确认 worker 的 commit 只包含规格白名单内的文件。
2. `git cherry-pick <sha>`；冲突时回 worker 或主线程手工解，不 force。
3. 在集成树上复跑验收；通过后才更新 `CURRENT.md` 的 phase。
4. 视觉基线：worker 只能报告哪几张变了；是否 intentional 由主线程逐张确认，重出只在 Linux（`pnpm visual:build:pages` / `visual:build:states`），之后同镜像复验。
5. 需要记的新决策追加到 `decision-log.md`（只增不改，数字来自命令输出）。

## 7. 压缩续命

- `.claude/state/CURRENT.md` 是**现场状态的唯一入口**；会话开始、压缩后、每个 phase 切换都先读它。
- 模板见 [`references/state.md`](references/state.md)。只写会过期的现场：当前卡、已改/待改文件、跑过的命令与结果、失败原文、未决问题、下一步。
- 不要把完整日志、整段 diff、重复探索写进去；保持 ≤40 行。
- 关键结论写 `decision-log.md`；`CURRENT.md` 只做「现在进行到哪」。
- 长任务优先把探索/跑测试交给 subagent，主线程只接摘要，避免上下文被工具输出撑爆。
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
- `SKILL.md` 保持 <500 行；细节放 `references/`，按需读。
- 新增/改名 subagent 后，同步 `.claude/agents/README.md` 与本页角色表。
- 本页与 `AGENTS.md` 冲突时以 `AGENTS.md` 为准；发现漂移先改本页。

## 参考

- [`references/team-roster.md`](references/team-roster.md) — 团队花名册：角色全景、对接约定、升级线、持久化载体
- [`references/card-spec.md`](references/card-spec.md) — 卡片规格模板（与角色前置语合并成 Orca spec）
- [`references/worker-roles/builder.md`](references/worker-roles/builder.md) — builder Orca bot 角色前置语
- [`references/worker-roles/content-ops.md`](references/worker-roles/content-ops.md) — content-ops Orca bot 角色前置语
- [`references/handoff.md`](references/handoff.md) — worker 交付格式
- [`references/state.md`](references/state.md) — `CURRENT.md` 模板与更新时机
