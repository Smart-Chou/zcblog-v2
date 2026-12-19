# zcblog-v2 团队花名册（长期驻留）

> 团队定义真源在 `.claude/roles/`（tracked）：`team.json`（角色图 + agent/worktree）+ `specs/<role>.md` + `souls/<bot>.md` + `playbook.md` + `gates.md` + `bin/`。本页只保留**用户侧对接约定**与指针，不复制 `.claude/roles/` 里的角色细节（单一真源，避免手抄第二份）。

## 结构总览

```
你（用户）
   │  自然语言下任务 / 问进度
   ▼
主管 = 主线程（你每次对话的这个会话，也是 Orca 的 coordinator）
   │  唯一沟通入口；接任务 → 拆卡（派 planner）→ 派 builder / content-ops →
   │  审 / 验（reviewer / gate-runner）→ 合入 → 跑最终门禁
   ▼
执行 worker = Orca bots（`.claude/roles/team.json` 定义，`.claude/roles/bin/start.sh <角色>` 派发）
   ├─ planner     拆卡 / 写规格 / 排调度（claude）
   ├─ builder     实现一张卡（codex，worktree new-child）
   ├─ content-ops 文章 / frontmatter / 内容仓（claude）
   ├─ reviewer    独立评审 diff（kimi，builder worktree 只读）
   └─ gate-runner 门禁复跑 / 验证（dsh，builder worktree 只读）
```

## 角色表（详情见 `.claude/roles/specs/<role>.md`，此处只列职责一句话）

| 角色 | agent | 干什么 | 不干什么 |
|---|---|---|---|
| 主管 | 主线程 | 接任务、定优先级、派 bot、收 `worker_done`、审/合入、跑最终门禁 | 不写卡规格（planner 唯一作者）、不把 worker 完整日志读回自己上下文 |
| planner | claude | 查决策 → 拆卡 → 写规格 → 排调度 | 不实现、不审查、不跑门禁、不改源码 |
| builder | codex | worktree 实现一张卡，自测，交 commit | 不 push、不切 main、不改基线、不扩范围 |
| content-ops | claude | 内容仓改文章 / frontmatter / normalize | 不碰代码、不自行 dispatch 部署 |
| reviewer | kimi | 干净上下文审 diff，核对 gate 结果与例外 | 不改代码、不跑 build |
| gate-runner | dsh | 跑命令，回 exit code、关键输出与差异项 | 不改文件、不加 `|| true`、不跳步骤、不预填预期 |

## 巡检 bot（不在卡流水线里，只读为主；D-0260）

| bot | 职责 | 关键权限 |
|---|---|---|
| 安全检查 | 已合并 PR 密钥扫描、`github.security_alert`、仓库安全设置 | 只读 |
| 工作区清理 | 删除已合入且干净的 worktree / `card/*` 分支 / `_dispatch-*` 临时件；非 `card/*` 本地分支只列候选 | **owner 授权执行删除**（唯一可写 bot；非 `card/*` 分支需 owner 确认） |
| 文档保鲜 | 巡检文档计数 / 命令与实测差异 | 只读 |
| 部署监控 | deploy run 结果、线上可达、产物一致性 | 只读 |
| CI 失败 | workflow 失败归因、维护 `memory/flaky-checks.md` | 只写 bot home 的 memory |
| PR 评审 | 新 PR 只读评审；结论作为最终答复由 Orca 发到 PR thread | 只读（不用 `gh pr comment` / `gh pr review`） |
| 未评审的智能体工作 | 列有 commit 但未走评审 / PR 流程的改动，只给流程动作建议 | 只读（不删除、不提议删除） |

## 对接约定（用户侧）

- **你只跟主管说话。** 下任务用一句话目标 + 优先级 +（可选）截止即可；拆卡、派 bot、验收都是主管内部的活。
- 主管不确定需求时**会直接问你**，不要让它猜。
- 问进度：主管回 `.claude/state/CURRENT.md` 的「现在到哪 + 下一步」；看任务队列读 `.claude/state/backlog.md`。
- 紧急打断 / 变更优先级：直接说，主管先收尾当前不可逆步骤（合入、推送）再响应。
- 清理 open 建议：主管先跑 `.claude/roles/bin/reconcile-tasks.py --json`，只关 `stale_evidence` 非空的条目（`dismiss-stale-suggestions.mjs` 默认 dry-run，`--apply` 才执行），其余列给 owner；细则见 `suggestions-cleanup.md`。

## 升级线（谁找谁）

- 任务有歧义 → planner 列问题 → 主管 → 你。
- bot 越界 / 卡住 / 假红 → 主管按 `.claude/roles/playbook.md` §8 处理，不合入、回退重发。
- 视觉基线差异 → bot 只报告，主管逐张确认，重出只在 Linux。
- 门禁红了 → gate-runner 给原文，主管先查 `rules/pitfalls.md` 再当新问题排。

## 持久化载体

| 文件 | 存什么 | 生命周期 |
|---|---|---|
| `.claude/roles/team.json` + `specs/*.md` + `souls/*.md` + `playbook.md` + `gates.md` + `bin/` | 团队定义真源（tracked，`site.manifest.json` 归 X） | 长期，只增删角色时改 |
| `~/.orca/bots/<bot>/SOUL.md` | 各 bot 运行副本（由 `soul-sync.py` 从 `souls/<bot>.md` 生成） | 本机，改源后同步 |
| `.claude/state/team-run/` | `setup.py` 生成的 run/task id 与渲染后的 spec | 本机运行态，gitignored |
| `.claude/state/backlog.md` | 已接、未排期的任务队列 | 跨会话；派出去就移出 |
| `.claude/state/CURRENT.md` | 当前卡、命令结果、下一步 | 会过期，每 phase 换手 |
| `.claude/state/cards/*.md` | 卡片规格（planner 写） | 卡验收后归档/清理 |
| 治理仓 `decision-log.md` | 只增不改的决策记录 | 长期，仅本机 |

## 维护

- 增删角色：改 `.claude/roles/team.json` + `specs/<role>.md` → 同步本页角色表 → 跑 `.claude/roles/bin/setup.py --goal "..."` 验证 DAG 能建。
- 改 bot `SOUL.md`：改 `.claude/roles/souls/<bot>.md` → `python3 .claude/roles/bin/soul-sync.py --apply` → `--check` 应为 0。
- 本页与 `../SKILL.md`、`AGENTS.md` 冲突时，以 `AGENTS.md` 为准。
