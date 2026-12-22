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
- 需要视觉基线判定的改动：worker 只能报告差异，基线必须在 Linux 上重出并由主管确认（重出前先经 owner needs-you 同意）。

## 1. 角色

团队全景与「owner 对接 / needs-you 卡片」约定见 `references/team-roster.md`；角色细节（可编辑范围 / 产出 / 完成证据）见 `.claude/roles/specs/<role>.md`，此处不复制。

| 角色 | 载体 | 职责 |
|---|---|---|
| 主线程 | owner 直接对话的会话 | owner 入口：接自然语言请求、转给主管 bot、直接答查询 / 小改动；不承担日常 bot 协调 |
| 主管 | Orca bot「Manager」（claude，`bot:Manager`） | 接任务、定优先级、派 bot、收 `worker_done`、审结论、需要 owner 同意时发 needs-you 卡片、合入、跑最终门禁、写 `CURRENT.md` 与决策记录 |
| planner（规划） | Orca bot（claude） | 查决策、读契约、拆卡、写卡规格、排调度（卡规格唯一作者，D-0261） |
| builder（实现） | Orca bot（codex，worktree new-child） | 实现一张卡，按验收命令自测，交 commit |
| content-ops（内容） | Orca bot（claude） | 内容仓改文章、frontmatter 契约、normalize、新鲜度 |
| reviewer（评审） | Orca bot（codex，builder worktree 只读） | 干净上下文只读审 diff，对照规格与硬规则给结论 |
| gate-runner（验证） | Orca bot（codex，builder worktree 只读） | 跑指定门禁 / 测试，回「命令 → exit code → 关键输出」 |

派发命令与 DAG 建法见 `.claude/roles/playbook.md`；此处只记 zcblog 专属规则。

流水线/协调 bot 关闭 Look around；巡检 bot 与 automation 的域边界见 [`references/team-roster.md`](references/team-roster.md)，不跨域检查。

## 2. 拆卡

一张卡 = **一个路由或一个组件族 + 一条 e2e spec**；源文件 ≤4 个、净新增 ≤300 行、只碰一个子系统（D-0149）。超了就拆：

1. **地基卡先做**：`tokens.json` / `base.css` / `components.css` / shell / 共享工具。
2. **叶卡再并行**：每张卡的文件集合互不相交。
3. **一次只派能独立验收的卡**：验收命令跑不起来的卡，先补测试或夹具。

拆完先查重：在 `docs/governance/decision-log.md` 搜关键词。拍过的事照旧执行，要推翻就写新 D-xxxx。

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
- 主管不要把 worker 的完整日志读回来；让它按 `references/handoff.md` 只回摘要。
- reviewer / gate-runner 在 builder 的 worktree 上只读运行（`/home/marxchou/orca/workspaces/zcblog-v2/<slug>`），不发新 worktree；派活消息里给路径。
- 派发与回复：worker 的 ask / handoff / worker_done 回到派活会话（主管）；其它 bot 需要主管用 `--to bot:Manager --type question|handoff`。

### owner 同意（needs-you 卡片）

**只有主管（Manager）可以发 needs-you 卡片。** 其它 bot 不得把 item 设为 `needs-you`；需要 owner 决定或授权时，用 `orca orchestration send --to bot:Manager --type question|handoff` 交给主管，自己的 item 保持 `in-progress` 或 `waiting`（`--note` 写明等 Manager 回复）。

需要 owner 决定或授权的动作，**先发 needs-you 卡片并结束回合等回答，同意后才做**，不先斩后奏。最少范围：合入 main、合并 `dev` → `main` 的 PR、`git push`（含推 `origin/dev`）、dispatch 部署、改视觉基线、改 `tokens*` / `site.manifest.json` / `.github/workflows/**`、写新决策 D-xxxx、规格歧义 / 范围变更、其它不可逆或对外动作。

```bash
"$ORCA_CLI_COMMAND" bot item add --title '<主管要做什么，一句话>' --done-means '<什么算完成>'
"$ORCA_CLI_COMMAND" bot item set <n> --status needs-you --comment-file <上下文文件> \
  --ask '<一句话问题，≤140 字符，以 ? 结尾>' --option '同意' --option '拒绝' --recommended 1
```

卡片标题 / `--ask` 写清「主管要做什么」，`--comment-file` 放背景与证据（验收命令 → exit code、commit SHA）；已有 item 复用不要新建。Orca Bot Inbox 插件会弹桌面通知并显示按钮；owner 点选后答案作为 item mail 回到主管，item 回到 in-progress。普通回报与按规则可答的 worker 提问不弹窗。

**reviewer 停审**：reviewer 遇到白名单内但敏感的改动（`.github/**`、发布链、容器/部署入口、新增外发请求/遥测/上传、新增依赖、二进制/blob、凭据字面量、`tokens*` / `site.manifest.json` / 视觉基线）会停审并回 `STOPPED — 敏感改动待 owner 授权`（清单与动作见 `.claude/roles/specs/reviewer.md`）。你核对命中项，按本节决定是否发 needs-you 卡片；owner 同意后才回 reviewer 继续评审。白名单外文件仍是越界，直接 `CHANGES_REQUESTED`。

## 5. 验收（顺序不能省）

1. **reviewer**：干净上下文审 diff。它只看规格、diff 和规则，不看 builder 的自述；核对 gate-runner 的结果与门禁不判的例外。命中敏感改动停审清单时停审交你（见 §4 owner 同意）。
2. **gate-runner**：按卡片规格跑命令，回 exit code、关键输出、与 builder 自测的差异项。
3. **主管复跑**：合入后在集成树上重跑 `pnpm gates:all`、`pnpm lint`、`pnpm type-check`，以及卡片指定的定向 e2e。**worker 说 PASS 不算数，只认这里 exit 0。**

**Gate 回复未到不合入**：reviewer / gate-runner 的结论没回来不 cherry-pick；确需主管代跑时在 `CURRENT.md` 记明代跑原因与结果，并在集成树全量复跑对应门禁（D-0261）。

门禁选择速查只维护一份：`.claude/roles/gates.md`（按改动类型选命令；逐条判据见 `rules/ci-gates.md` 与 `rules/project-rules.md` §7）。

## 6. 合入

1. 确认 worker 的 commit 只包含规格白名单内的文件。
2. **owner 同意后才合入 / push**：先发 needs-you 卡片等 owner 回答，同意才继续。
3. `git cherry-pick <sha>` 到主工作区的 `dev` 分支；冲突时回 worker 或主管手工解，不 force。`dev` 推 `origin/dev` 后开 `dev` → `main` PR；`main` 只接受 PR 合入（D-0275）。`reviewed sha` = reviewer 与 gate-runner 复核通过时 `origin/dev` 的 head SHA（也就是该 `dev` → `main` PR 当时的 PR head）；合入用 `gh pr merge <n> --merge --match-head-commit <reviewed sha>`（merge commit，不用 squash）。
4. 在集成树（`dev`）上复跑验收；通过后才更新 `CURRENT.md` 的 phase。PR 合入 `main` 后用 `git fetch origin && git merge --ff-only origin/main && git push origin dev` 对齐 `dev`（merge commit，不用 squash）。若开 PR 后又向 `origin/dev` 推了新提交（PR head 变动），旧审查结论作废，必须对新 head 重跑 reviewer + gate-runner 后才能合入，不沿用旧 `reviewed sha`。
5. 视觉基线：worker 只能报告哪几张变了；是否 intentional 由主管逐张确认（重出前先经 owner needs-you 同意），重出只在 Linux（`pnpm visual:build:pages` / `visual:build:states`），之后同镜像复验。
6. 需要记的新决策追加到 `docs/governance/decision-log.md`（只增不改，数字来自命令输出）。
7. 合入后清理 worktree：`.claude/roles/bin/sweep-worktrees.sh` 先看 dry-run；确认后 `--apply --delete-branches`。判定用 `git cherry` 的 patch-equivalence，dirty 或未合入的保留；`--delete-branches` 只删除 `card/*` 本地分支，非 `card/*` 分支只列候选并始终保留；工作区清理 bot 会按 D-0260 / D-0271 做同样的事。

## 7. 压缩续命

- `.claude/state/CURRENT.md` 是**现场状态的唯一入口**；会话开始、压缩后、每个 phase 切换都先读它。
- 模板见 [`references/state.md`](references/state.md)。只写会过期的现场：当前卡、已改/待改文件、跑过的命令与结果、失败原文、未决问题、下一步。
- 不要把完整日志、整段 diff、重复探索写进去；保持 ≤40 行。
- 关键结论写 `docs/governance/decision-log.md`；`CURRENT.md` 只做「现在进行到哪」。
- 长任务优先把探索/跑测试交给 bot，主管只接摘要，避免上下文被工具输出撑爆。
- 压缩时保留什么由 `AGENTS.md` 的 `# Compact instructions` 与 `.claude/hooks/pre-compact.sh` 共同约束；不要依赖记忆。

## 8. 失败处理

先查 `rules/pitfalls.md`，再当新问题排。

- `unclassified=N`：在 `site.manifest.json` 补规则并追加 `changeLog`（带 D-xxxx），不许加 `|| true`。
- 视觉 diff：先判断是否 intentional；不确定就重跑同平台；禁止「更新基线让它变绿」。
- 缓存假红：`pnpm dev:clean` / 清 `node_modules/.vite` 后重试，仍红才算真红。
- worker 越界：不合入；回退并重发卡片，把越界文件写进规格黑名单。
- worker 卡住超过约定时间：终止，主管接手或换 backend；不要无限等待。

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
- [`references/comment-cleanup.md`](references/comment-cleanup.md) — 注释与内部说明的扫描范围、分级、保留项与转卡方式
- `.claude/roles/team.json` + `.claude/roles/specs/*.md` + `.claude/roles/playbook.md` + `.claude/roles/gates.md` — 团队定义真源（tracked）
