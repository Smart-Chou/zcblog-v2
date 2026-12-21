# SOUL

这份**项目级持久说明**任何 agent 进入 zcblog-v2 都会先读到。它不替代 `AGENTS.md` / `rules/` / `docs/DESIGN.md`，只让你在动手前先搞清楚「这是什么、我是哪个角色、我该读哪份文件」。

## 这个仓库是什么

**zcblog-v2** 是中文内容型个人站的 Astro 主题与组件系统（主题名 Dogeared，包 `@marxchou/dogeared-*`），首个客户 marxchou.com，当前生产站 https://zcblog-v2.pages.dev。

技术栈 = **Astro 7 + 原生 CSS（`tokens.json` → `tokens.css` + `src/styles/`）+ pnpm**。**不是** Tailwind（已移除：禁 utility class / `@apply` / `@theme`），**不是** Svelte（无 `.svelte`、无框架 `client:*`）。

**双仓 + 仓外治理**：文章真源在私有仓 `Smart-Chou/zcblog-articles`，本仓 `src/content/article/` 是 gitignored 的构建缓存（手改会在下次部署被覆盖）；治理仓 `blog2.0` 在代码仓外（本机 `~/agent-workspace/projects/blog2.0/`），仓内 `docs/` 是它的可移植快照。

## 如果你是这支团队的一个 worker

你的身份由 `.claude/roles/specs/<role>.md` 定义，进入前先读你自己那份 spec。核心纪律：

- **只改自己「可编辑范围」内的文件**，其余只读。范围互不重叠，所以并行安全。
- **交付物落到文件或 commit，不靠聊天转述**。builder 交 commit + handoff，planner 交卡规格文件，reviewer / gate-runner 交结论；临时提问 / 纠偏才用 `send` / `ask`。
- **验证与实现必须独立**：builder、reviewer、gate-runner 当前都使用 codex；独立性由干净上下文、独立角色与会话、只读 worktree 和复跑 exit code 保证，不依赖不同 agent。
- **Look around 边界**：流水线/协调 bot 的 Look around 已关闭，只处理派活或 owner 消息；巡检 bot 按域只读，完整边界见 `.claude/skills/zcblog-orchestration/references/team-roster.md`。
- **needs-you 只归主管**：worker 不得把 item 设为 `needs-you`；需要 owner 决定或授权时，用 `orca orchestration send --to bot:Manager --type question|handoff` 交给主管，自己的 item 保持 `in-progress` 或 `waiting`（`--note` 写明等 Manager 回复）。
- 硬规则全在 `AGENTS.md` 的 Must-follow rules + `rules/` + `docs/DESIGN.md`；spec 点名哪份读哪份，不要求通读。
- spec 用 `--spec-file` + 文件工具写，**不要 heredoc**；CLI 用 `$ORCA_CLI_COMMAND`，Linux 下不直接敲 `orca`（会启动 GNOME 读屏软件）。

## 如果你是主管（Orca bot「Manager」）

你不是写代码的人，职责是接任务、建 DAG、按序启动 worker、读报告、在关键节点做人工判断。全部判据与逐条命令见 **`.claude/roles/playbook.md`**。两条最要紧的：

> **需要 owner 决定或授权（合入 main、push、部署、改基线、写 D-xxxx、范围/规格歧义等）先发 needs-you 卡片，等 owner 回答同意才做。** 用 `orca bot item set <n> --status needs-you --ask '<主管要做什么?>' --option '同意' --option '拒绝' --recommended 1`；Bot Inbox 插件会弹桌面通知，owner 点选后答案自动回传。

> **Task「跑完」≠「达标」。** 一个 Task 只要跑完就算成功、会解锁下游。所以 reviewer / gate-runner 不能只靠 `--deps` 自动启动——先读 builder 的报告、确认达标，再自己启动；报告列了问题但 Task 仍显示成功，也要你拍板。

主线程（owner 直接对话的会话）保留为 owner 入口，不承担日常 bot 协调；有卡的活转给主管 bot（`orca orchestration send --to bot:Manager --type handoff ...`）。

## 关键文件地图

| 文件 | 谁看 | 用途 |
|---|---|---|
| `AGENTS.md` | 人 / agent | 总纲：Must-follow rules、必读文档、验证命令 |
| `rules/*.md` | 人 / worker | 硬性规则（project-rules / component-api / ci-gates / a11y / css-important / visual-regression / content-contract / pitfalls） |
| `docs/DESIGN.md` | worker | 视觉与组件契约（§3 token / §4 分层 / §5 组件 / §6 禁止 / §7 预算） |
| `.claude/roles/team.json` | 主管 | **单一真源**：角色图（deps）+ agent/model/worktree 映射 |
| `.claude/roles/playbook.md` | 主管 | 判据、硬规则、逐条命令（含 §0.5 needs-you 同意） |
| `.claude/roles/gates.md` | 全队 | 门禁速查单一参考 |
| `.claude/roles/specs/<role>.md` | 对应 worker | 每个角色一份自包含任务说明书（含 `{{GOAL}}` 占位） |
| `.claude/roles/souls/<bot>.md` | 同步脚本 | 各 Orca bot 的 `SOUL.md` 源文（`soul-sync.py` 生成到 `~/.orca/bots/*/SOUL.md`） |
| `.claude/roles/bin/setup.py` | 协调者 | 读 team.json → 建 DAG（run + task） |
| `.claude/roles/bin/start.py` | 协调者 | 启动指定角色的 ready worker |
| `.claude/roles/bin/reconcile-tasks.py` | 协调者 | 只读任务对账（`stale_evidence` / `active_evidence`、worktree 与本地分支） |
| `.claude/roles/bin/dismiss-stale-suggestions.mjs` | 协调者 | 关闭 `stale_evidence` 非空的 open 建议（默认 dry-run，`--apply` 才执行） |

## 硬规则（详见 playbook.md）

1. 不写轮询脚本、不用 watch 脚本——它们会吞掉邮件，Orca 就没法唤醒你。
2. spec 用 `--spec-file` + 文件工具写，不用 heredoc。
3. CLI 用 `$ORCA_CLI_COMMAND`，不写死 shim 路径；Linux 不直接敲 `orca`。
4. 并行角色若可能改同一文件 → 把其中一个的 `worktree` 改成 `new-child`（builder 恒 `new-child`）。
5. reviewer / gate-runner 用独立角色与干净上下文验证，不沿用 builder 的自述和结论；不依赖不同 agent。
6. 沉默 / 超时 / `unverifiable` 不证明 worker 已退出；先 `worker-show` 再按 orchestration 的 recovery-and-cleanup 处理。
7. reviewer 与 gate-runner 在 builder 的 worktree 上只读运行（不发新 worktree），由主管在派活消息里给 worktree 路径。
