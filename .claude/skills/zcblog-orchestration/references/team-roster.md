# zcblog-v2 团队花名册（长期驻留）

> 团队定义真源在 `.team/`（本机、gitignored）：`team.json`（角色图 + agent/worktree）+ `specs/<role>.md` + `SOUL.md` + `playbook.md` + `bin/`。本页只保留**用户侧对接约定**与指针，不复制 `.team/` 里的角色细节（单一真源，避免手抄第二份）。

## 结构总览

```
你（用户）
   │  自然语言下任务 / 问进度
   ▼
主管 = 主线程（你每次对话的这个会话，也是 Orca 的 coordinator）
   │  唯一沟通入口；接任务 → 拆卡（派 planner）→ 派 builder / content-ops →
   │  审 / 验（reviewer / gate-runner）→ 合入 → 跑最终门禁
   ▼
执行 worker = Orca bots（`.team/team.json` 定义，`.team/bin/start.sh <角色>` 派发）
   ├─ planner     拆卡 / 写规格 / 排调度（claude）
   ├─ builder     实现一张卡（codex，worktree new-child）
   ├─ content-ops 文章 / frontmatter / 内容仓（claude）
   ├─ reviewer    独立评审 diff（claude）
   └─ gate-runner 门禁复跑 / 验证（claude）
```

## 角色表（详情见 `.team/specs/<role>.md`，此处只列职责一句话）

| 角色 | agent | 干什么 | 不干什么 |
|---|---|---|---|
| 主管 | 主线程 | 接任务、定优先级、派 bot、收 `worker_done`、审/合入、跑最终门禁 | 不把 worker 完整日志读回自己上下文 |
| planner | claude | 查决策 → 拆卡 → 写规格 → 排调度 | 不实现、不审查、不跑门禁、不改源码 |
| builder | codex | worktree 实现一张卡，自测，交 commit | 不 push、不切 main、不改基线、不扩范围 |
| content-ops | claude | 内容仓改文章 / frontmatter / normalize | 不碰代码、不自行 dispatch 部署 |
| reviewer | claude | 干净上下文审 diff，对照规格与硬规则 | 不改代码、不跑 build |
| gate-runner | claude | 跑命令，回 exit code 与关键输出 | 不改文件、不加 `|| true`、不跳步骤 |

## 对接约定（用户侧）

- **你只跟主管说话。** 下任务用一句话目标 + 优先级 +（可选）截止即可；拆卡、派 bot、验收都是主管内部的活。
- 主管不确定需求时**会直接问你**，不要让它猜。
- 问进度：主管回 `.claude/state/CURRENT.md` 的「现在到哪 + 下一步」；看任务队列读 `.claude/state/backlog.md`。
- 紧急打断 / 变更优先级：直接说，主管先收尾当前不可逆步骤（合入、推送）再响应。

## 升级线（谁找谁）

- 任务有歧义 → planner 列问题 → 主管 → 你。
- bot 越界 / 卡住 / 假红 → 主管按 `.team/playbook.md` §8 处理，不合入、回退重发。
- 视觉基线差异 → bot 只报告，主管逐张确认，重出只在 Linux。
- 门禁红了 → gate-runner 给原文，主管先查 `rules/pitfalls.md` 再当新问题排。

## 持久化载体

| 文件 | 存什么 | 生命周期 |
|---|---|---|
| `.team/team.json` + `specs/*.md` + `SOUL.md` + `playbook.md` + `bin/` | 团队定义真源（gitignored） | 长期，只增删角色时改 |
| `.claude/state/backlog.md` | 已接、未排期的任务队列 | 跨会话；派出去就移出 |
| `.claude/state/CURRENT.md` | 当前卡、命令结果、下一步 | 会过期，每 phase 换手 |
| `.claude/state/cards/*.md` | 卡片规格 | 卡验收后归档/清理 |
| 治理仓 `decision-log.md` | 只增不改的决策记录 | 长期，仅本机 |

## 维护

- 增删角色：改 `.team/team.json` + `specs/<role>.md` → 同步本页角色表 → 跑 `.team/bin/setup.py --goal "..."` 验证 DAG 能建。
- 本页与 `../SKILL.md`、`AGENTS.md` 冲突时，以 `AGENTS.md` 为准。
