# zcblog-v2 团队花名册（长期驻留）

> 团队定义真源在 `.claude/roles/`（tracked）：`team.json`（worker 角色图 + agent/worktree；主管不入 DAG，自己派活）+ `specs/<role>.md` + `souls/<bot>.md` + `playbook.md` + `gates.md` + `bin/`。本页只保留**用户侧对接约定**与指针，不复制 `.claude/roles/` 里的角色细节（单一真源，避免手抄第二份）。

## 结构总览

```
你（用户）
   │  自然语言下任务 / 问进度 / 在 Bot Inbox 点 needs-you 卡片的「同意 / 拒绝」
   ▼
主线程 = 你直接对话的这个会话（owner 入口；不承担日常 bot 协调，把有卡的活转给主管）
   │  `orca orchestration send --to bot:主管 --type handoff ...`
   ▼
主管 = Orca bot「主管」（claude；协调者，所有 worker 的 ask / handoff 归它）
   │  接任务 → 拆卡（派 planner）→ 派 builder / content-ops →
   │  审 / 验（reviewer / gate-runner）→ 需要你同意时发 needs-you 卡片 → 合入 → 跑最终门禁
   ▼
执行 worker = Orca bots（`.claude/roles/team.json` 定义；主管用 `orchestration send --to bot:<name>` 派发）
   ├─ planner     拆卡 / 写规格 / 排调度（claude）
   ├─ builder     实现一张卡（codex，worktree new-child）
   ├─ content-ops 文章 / frontmatter / 内容仓（claude）
   ├─ reviewer    独立评审 diff（kimi，builder worktree 只读）
   └─ gate-runner 门禁复跑 / 验证（dsh，builder worktree 只读）
```

其它 bot 需要主管时：`orca orchestration send --to bot:主管 --type question|handoff --subject '...' --body-file <文件>`；由主管派发的 worker 直接回复派活消息，回复会回到主管的会话。

## 角色表（详情见 `.claude/roles/specs/<role>.md`，此处只列职责一句话）

| 角色 | agent | 干什么 | 不干什么 |
|---|---|---|---|
| 主线程 | —（对话会话） | owner 的直接对话入口：接自然语言请求、转给主管、直接答查询/小改动 | 不承担日常 bot 协调、不代替主管派 worker；需 owner 同意的动作仍走主管的 needs-you 卡片 |
| 主管（Orca bot「主管」） | claude | 接任务、定优先级、派 bot、收 `worker_done`、审/合入、跑最终门禁；需要 owner 决定/授权时发 needs-you 卡片等 owner 回答 | 不经 owner 同意不 push / 不 deploy / 不合入 main / 不改基线；不写卡规格（planner 唯一作者）、不把 worker 完整日志读回自己上下文 |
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
| 注释清理 | 巡检源码注释与内部说明中的复述、调试遗留、过期 TODO 与重复文字，输出分级清理清单 | 只读（改代码走 Builder 卡） |
| 部署监控 | deploy run 结果、线上可达、产物一致性 | 只读 |
| CI 失败 | workflow 失败归因、维护 `memory/flaky-checks.md` | 只写 bot home 的 memory |
| PR 评审 | 新 PR 只读评审；结论作为最终答复由 Orca 发到 PR thread | 只读（不用 `gh pr comment` / `gh pr review`） |
| 未评审的智能体工作 | 列有 commit 但未走评审 / PR 流程的改动，只给流程动作建议 | 只读（不删除、不提议删除） |

## 对接约定（用户侧）

- **日常你跟主管 bot 对接；主线程保留给你直接对话。** 下任务用一句话目标 + 优先级 +（可选）截止即可；拆卡、派 bot、验收都是主管内部的活。
- 主管不确定需求或需要授权时**会发 needs-you 卡片**，不要让它猜。
- 问进度：主管回 `.claude/state/CURRENT.md` 的「现在到哪 + 下一步」；看任务队列读 `.claude/state/backlog.md`。
- 紧急打断 / 变更优先级：直接说，主管先收尾当前不可逆步骤（合入、推送）再响应。
- 清理 open 建议：主管先跑 `.claude/roles/bin/reconcile-tasks.py --json`，只关 `stale_evidence` 非空的条目（`dismiss-stale-suggestions.mjs` 默认 dry-run，`--apply` 才执行），其余列给 owner；细则见 `suggestions-cleanup.md`。

## 需要 owner 同意（needs-you 卡片）

当 bot 需要主管、而主管需要你决定或授权时，主管在对应的 Orca item 上设 `needs-you`：

- 卡片标题 / `--ask` 问题写清**主管要做什么**（例：`同意主管把 card/xxx（commit abc1234）合入 main 并 push 吗？`），`--comment-file` 给背景与证据，选项 `同意` / `拒绝`（`--recommended 1`）。
- 本机装了 Orca **Bot Inbox** 插件：item 变为 needs-you 时弹桌面通知，右侧栏 Bot Inbox 面板显示问题与按钮；点选或自己写回答，答案自动回传给主管（item 回到 in-progress，主管被唤醒后继续）。
- **没等到你的回答前，主管不会执行该动作**；你拒绝就停下并记进 item。
- 至少这些要经过 needs-you：合入 main、`git push`、dispatch 部署、改视觉基线、改 `tokens*` / `site.manifest.json` / `.github/workflows/**`、写新决策 D-xxxx、规格歧义 / 范围变更、其它不可逆或对外动作。
- 普通 status / handoff / worker_done 回报、能按规格与规则直接回答的 worker 提问，不弹窗。

## 升级线（谁找谁）

- 任务有歧义 → planner 列问题 → 主管 bot → needs-you 卡片 → 你。
- bot 越界 / 卡住 / 假红 → 主管按 `.claude/roles/playbook.md` §8 处理，不合入、回退重发；涉及授权走 needs-you 卡片。
- 视觉基线差异 → bot 只报告，主管逐张确认，重出只在 Linux 且先经 needs-you 卡片同意。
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
| `docs/governance/decision-log.md` | 只增不改的决策记录 | 长期 |

## 维护

- 增删角色：改 `.claude/roles/team.json` + `specs/<role>.md` → 同步本页角色表 → 跑 `.claude/roles/bin/setup.py --goal "..."` 验证 DAG 能建。
- 改 bot `SOUL.md`：改 `.claude/roles/souls/<bot>.md` → `python3 .claude/roles/bin/soul-sync.py --apply` → `--check` 应为 0。
- 本页与 `../SKILL.md`、`AGENTS.md` 冲突时，以 `AGENTS.md` 为准。
- 主管 bot 的地址是 `bot:主管`；改它的 SOUL 同样走 `souls/<bot-home-name>.md` → `soul-sync.py --apply`。
