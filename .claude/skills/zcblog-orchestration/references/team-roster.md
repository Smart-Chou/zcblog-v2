# zcblog-v2 团队花名册（长期驻留）

> 团队定义真源在 `.claude/roles/`（tracked）：`team.json`（worker 角色图 + agent/worktree；主管不入 DAG，自己派活）+ `specs/<role>.md` + `souls/<bot>.md` + `playbook.md` + `gates.md` + `bin/`。本页只保留**用户侧对接约定**与指针，不复制 `.claude/roles/` 里的角色细节（单一真源，避免手抄第二份）。

## 结构总览

```
你（用户）
   │  自然语言下任务 / 问进度 / 在 Bot Inbox 点 needs-you 卡片的「同意 / 拒绝」
   ▼
主线程 = 你直接对话的这个会话（owner 入口；不承担日常 bot 协调，把有卡的活转给主管）
   │  `orca orchestration send --to bot:Manager --type handoff ...`
   ▼
主管 = Orca bot「Manager」（claude；协调者，所有 worker 的 ask / handoff 归它）
   │  接任务 → 拆卡（派 planner）→ 派 builder / content-ops →
   │  审 / 验（reviewer / gate-runner）→ 需要你同意时发 needs-you 卡片 → 合入 → 跑最终门禁
   ▼
执行 worker = Orca bots（`.claude/roles/team.json` 定义；主管用 `orchestration send --to bot:<name>` 派发）
   ├─ planner     拆卡 / 写规格 / 排调度（claude）
   ├─ builder     实现一张卡（codex，worktree new-child）
   ├─ content-ops 文章 / frontmatter / 内容仓（claude）
   ├─ reviewer    独立评审 diff（codex，builder worktree 只读）
   └─ gate-runner 门禁复跑 / 验证（codex，builder worktree 只读）
```

其它 bot 需要主管时：`orca orchestration send --to bot:Manager --type question|handoff --subject '...' --body-file <文件>`；由主管派发的 worker 直接回复派活消息，回复会回到主管的会话。

## 角色表（详情见 `.claude/roles/specs/<role>.md`，此处只列职责一句话）

| 角色 | agent | 干什么 | 不干什么 |
|---|---|---|---|
| 主线程 | —（对话会话） | owner 的直接对话入口：接自然语言请求、转给主管、直接答查询/小改动 | 不承担日常 bot 协调、不代替主管派 worker；需 owner 同意的动作仍走主管的 needs-you 卡片 |
| 主管（Orca bot「Manager」） | claude | 接任务、定优先级、派 bot、收 `worker_done`、审/合入、跑最终门禁；需要 owner 决定/授权时发 needs-you 卡片等 owner 回答 | 不经 owner 同意不 push / 不 deploy / 不合入 main / 不改基线；不写卡规格（planner 唯一作者）、不把 worker 完整日志读回自己上下文 |
| planner | claude | 查决策 → 拆卡 → 写规格 → 排调度 | 不实现、不审查、不跑门禁、不改源码 |
| builder | codex | worktree 实现一张卡，自测，交 commit | 不 push、不切 main、不改基线、不扩范围 |
| content-ops | claude | 内容仓改文章 / frontmatter / normalize | 不碰代码、不自行 dispatch 部署 |
| reviewer | codex | 干净上下文审 diff，核对 gate 结果与例外 | 不改代码、不跑 build |
| gate-runner | codex | 跑命令，回 exit code、关键输出与差异项 | 不改文件、不加 `|| true`、不跳步骤、不预填预期 |

## 巡检 bot 与 automation 边界（不在卡流水线里）

Look around 只开给支持它的 claude / codex 巡检 bot（安全检查、CI 失败、PR 评审）：工作日早晨运行，单域、每轮最多提交 1 条建议、先查同 link / 主题是否已有 open 建议或 item，跨域不提交。参考项目跟踪为 codex 巡检 bot，Look around 关闭，仅由每周四 10:00 automation 或 Manager handoff 触发。dsh 巡检 bot（工作区清理、文档保鲜、部署监控、注释清理）不参与 Look around，只由下列 automation 触发（事件或定时）；运行态里残留的 `lookAround.on=true` 是历史字段，Orca 不支持 dsh，不会执行。流水线与协调 bot（Planner / Builder / Content-ops / Reviewer / Gate-runner / Manager）关闭 Look around。

| bot | automation / 触发 | 只查什么 | 不查什么 / 权限 |
|---|---|---|---|
| 安全检查 | `github.security_alert`；每周一 09:00 安全巡检（含 Dependabot 合并 PR） | 已合并 PR 的密钥/注入/重定向风险、Dependabot 合并 PR 异常改动、Dependabot / code scanning / secret scanning 告警、仓库安全设置 | 不评审普通 PR 功能、不建议合并、不派工、不改仓库设置；只读 |
| CI 失败 | workflow 失败唤醒（含 Deploy 根因）；每周一 09:00 周兜底 | GitHub Actions 失败归因与 flaky 记录；Deploy 失败根因 | 不做线上探活 / 产物哈希（归部署监控）、不评审 PR、不派工；只写 bot home memory |
| 部署监控 | `github.deploy_finished` 每次部署；每日 09:00 兜底（无新失败时只探活） | 部署结果、线上可达、canonical、产物哈希、失败时是否上生产 / 生产是否仍指向上一次成功产物 | 不做失败根因（归 CI 失败）、不判断 PR 合并、不派工；只读 |
| PR 评审 | 新 PR 打开（`github.pr_opened`，排除 dependabot[bot] / id 49699333） | 新打开普通 PR 的只读评审 | 不评 Dependabot、不做合并决定、不改文件、不派工；只读（结论由 Orca 发到 PR thread） |
| 工作区清理 | 每周五 16:00 工作区巡检 | 已合入且干净的 worktree / `card/*` 删除；未评审智能体工作只列不删 | 不查安全 / 文档 / PR 合并 / 注释、不派工；删除范围见 D-0260 / D-0271 |
| 文档保鲜 | 每周三 10:00 文档巡检 | 文档计数、命令、路径、引用契约与仓库实际是否一致 | 不评审 PR、不查注释 / 安全 / 工作区、不派工；只读 |
| 文档保鲜（每日复盘 automation） | 每日 23:30 提交复盘（`30 23 * * *`，Asia/Shanghai） | 窗口 `[上次运行, 本次运行)`（每日 23:30 Asia/Shanghai 运行时即 `(前一日 23:30, 当日 23:30]`）内合入 `main` 的提交对照 `rules/pitfalls.md` 既有 28 条与 `~/.orca/bots/bot-3/memory/daily-review.md`，输出最多 5 条 Seen 建议（规则 / 原因 / 证据 / Seen 日期）；3 个不同日期标「建议晋升」；无发现写 `0 findings` | 不改仓库、不直接改 `rules/**`、不 commit / push、不派工、不设 needs-you；只写 `~/.orca/bots/bot-3/memory/`，结果 handoff 给 Manager |
| 注释清理 | 每周二 10:00 注释巡检 | 源码注释与内部说明的分级清理清单 | 不接管工作区 / 文档 / 安全 / 部署 / PR、不派工；只读 |
| 参考项目跟踪 | 每周四 10:00 上游巡检（`0 10 * * 4`，Asia/Shanghai）；Manager handoff 可触发临时复查 | Shirone / Fuwari / Firefly 的 Releases、Tags 与 `watchPaths` 内 commit；对照现状输出周报与最多 1 条候选 | 不改仓库、不自动移植、不派工、不设 needs-you；只写 bot home memory，候选交 Manager |
| 未评审的智能体工作 | 周期 automation 已停用；仅 owner 明确要求时只读查询 | 需要时列未走评审 / PR 的改动 | 职责已并入工作区清理；Look around 关闭；不删除 |

参考项目跟踪的源清单在 `docs/governance/upstream-sources.json`，游标与摘要在 `~/.orca/bots/bot-7/memory/`。每轮最多向 Manager 交 1 条高价值功能候选；Manager 先查重，再发 owner needs-you 卡片，owner 同意后才交 Planner 写卡，拒绝则记录原因并结束。

每日复盘 automation（id `2bcac20a-7fb2-49a8-946a-69cd9edc6cd4`）挂在 `文档保鲜`（bot home `~/.orca/bots/bot-3`）下，每日 23:30 Asia/Shanghai 触发；结果写入 `~/.orca/bots/bot-3/memory/daily-review.md` 并交 Manager；只提 Seen 建议，规则变更由 owner 裁定，不设 needs-you。

已停用 automation：`Dependabot PR 合并后巡检`（职责并入安全检查每周巡检）；`未评审的智能体工作：每工作日巡检`（职责并入工作区清理每周巡检）。

## 对接约定（用户侧）

- **日常你跟主管 bot 对接；主线程保留给你直接对话。** 下任务用一句话目标 + 优先级 +（可选）截止即可；拆卡、派 bot、验收都是主管内部的活。
- 主管不确定需求或需要授权时**会发 needs-you 卡片**，不要让它猜。
- 问进度：主管回 `.claude/state/CURRENT.md` 的「现在到哪 + 下一步」；看任务队列读 `.claude/state/backlog.md`。
- 紧急打断 / 变更优先级：直接说，主管先收尾当前不可逆步骤（合入、推送）再响应。
- 清理 open 建议：主管先跑 `.claude/roles/bin/reconcile-tasks.py --json`，只关 `stale_evidence` 非空的条目（`dismiss-stale-suggestions.mjs` 默认 dry-run，`--apply` 才执行），其余列给 owner；细则见 `suggestions-cleanup.md`。

## 需要 owner 同意（needs-you 卡片）

**只有主管（Manager）可以设 `needs-you`。** 其它 bot 不得运行 `orca bot item set ... --status needs-you`，也不得把自己的 item 设为 needs-you；需要 owner 决定或授权时，用 `orca orchestration send --to bot:Manager --type question|handoff` 交给主管，自己的 item 保持 `in-progress` 或 `waiting`（`--note` 写明等 Manager 回复）。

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
- 主管 bot「Manager」的地址是 `bot:Manager`；它的 SOUL 源文件是 `souls/bot-6.md`（Orca bot home 目录固定为 `bot-6`，不要改名）；改 SOUL 同样走 `soul-sync.py --apply`。
