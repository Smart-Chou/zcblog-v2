# zcblog-v2 团队花名册（长期驻留）

> 本页是「这支团队」的持久定义：谁是谁、干什么、不干什么、怎么升级、怎么跟你（用户）对接。
> 会过期的现场状态（当前卡、跑过的命令、下一步）不进这里，走 `.claude/state/CURRENT.md`；还没排期的任务走 `.claude/state/backlog.md`。
> 角色定义细节在 `.claude/agents/*.md`，拆卡协议在 `../SKILL.md`；本页只做「团队全景 + 对接约定」。

## 结构总览

```
你（用户）
   │  自然语言下任务 / 问进度
   ▼
主管 = 主线程（你每次对话的这个会话）
   │  唯一的沟通入口；接任务、定优先级、合入、写决策记录、最终门禁把关
   ├─→ zcblog-lead（规划子代理）：查决策 → 读契约 → 拆卡 → 写规格 → 排调度
   │       返回一份干净方案，主管只读摘要，上下文不被撑爆
   ▼
执行 worker（限定角色，各司其职）
   ├─ zcblog-card-builder   实现单卡（worktree 隔离，只 commit 不 push）
   ├─ zcblog-content-ops    文章 / frontmatter / 内容仓
   ├─ zcblog-card-reviewer  独立审 diff（只读）
   └─ zcblog-gate-runner    跑门禁回 exit code（只读）
```

## 角色表

| 角色 | 载体 | 干什么 | 不干什么 |
|---|---|---|---|
| 主管 | **主线程**（你对话的会话） | 接任务、定优先级与 backlog、派活、审结论、合入、跑最终门禁、写 `decision-log.md` 与 `CURRENT.md` | 不把 worker 完整日志读回自己上下文 |
| `zcblog-lead` | 规划子代理 | 查决策、读契约、拆卡、写卡规格、排调度 | 不实现、不审查、不跑门禁、不改源码 |
| `zcblog-card-builder` | 执行子代理 | 在 worktree 实现一张卡，按验收命令自测，交一个 commit | 不 push、不切 main、不改基线、不扩范围 |
| `zcblog-content-ops` | 执行子代理 | 内容仓改文章、frontmatter 契约、normalize、A2b/新鲜度 | 不碰代码、不自行 dispatch 部署 |
| `zcblog-card-reviewer` | 审查子代理 | 干净上下文只读审 diff，对照规格与硬规则给结论 | 不改代码、不跑 build |
| `zcblog-gate-runner` | 门禁子代理 | 跑指定命令，只回「命令 → exit code → 关键输出」 | 不改文件、不加 `|| true`、不跳步骤 |

## 对接约定（用户侧）

- **你只跟主管说话。** 下任务用一句话目标 + 优先级 +（可选）截止即可；拆卡、派活、验收都是主管内部的活。
- 主管不确定需求时**会直接问你**，不要让它猜。
- 问进度：主管回 `.claude/state/CURRENT.md` 的「现在到哪 + 下一步」；要看任务队列，读 `.claude/state/backlog.md`。
- 紧急打断 / 变更优先级：直接说，主管会先收尾当前不可逆步骤（合入、推送）再响应。

## 升级线（谁找谁）

- 任务描述有歧义 → `zcblog-lead` 列出问题 → 主管 → 你。
- worker 越界 / 卡住 / 假红 → 主管按 `../SKILL.md` §8 处理，不合入、回退重发。
- 视觉基线差异 → worker 只报告，是否 intentional 由主管逐张确认，重出只在 Linux。
- 门禁红了 → `zcblog-gate-runner` 给原文，主管先查 `rules/pitfalls.md` 再当新问题排。

## 持久化载体

| 文件 | 存什么 | 生命周期 |
|---|---|---|
| `team-roster.md`（本页） | 团队结构与对接约定 | 长期，只在角色增减时改 |
| `.claude/state/backlog.md` | 已接、未排期的任务队列 | 跨会话；派出去就移出 |
| `.claude/state/CURRENT.md` | 当前卡、命令结果、下一步 | 会过期，每 phase 换手 |
| `.claude/state/cards/*.md` | 卡片规格 | 卡验收后归档/清理 |
| 治理仓 `decision-log.md` | 只增不改的决策记录 | 长期，仅本机 |

## 维护

- 一个 agent 一个角色，不合并成「全能 agent」。
- 增删角色：改 `.claude/agents/*.md` → 同步 `.claude/agents/README.md` 与本页角色表 → 跑 `claude plugin validate .claude/agents`。
- 本页与 `../SKILL.md`、`AGENTS.md` 冲突时，以 `AGENTS.md` 为准。
