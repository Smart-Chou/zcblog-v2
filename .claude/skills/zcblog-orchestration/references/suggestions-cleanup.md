# 清理 open 建议与运维止损

> 适用于「清理 Orca open 建议」「对账」「dismiss 过期建议」这类运维 / 管理请求。默认只读，关闭建议是唯一的状态变更。

## 清理 open 建议（固定模板，顺序不能省）

1. **先对账**：运行 `.claude/roles/bin/reconcile-tasks.py --json`（或使用已有报告 `--report <path>`），只读生成当前 `open_suggestions`。
2. **默认 dry-run**：运行 `node .claude/roles/bin/dismiss-stale-suggestions.mjs`，列出 `open_suggestions` 中 `stale_evidence` 非空的条目（`id`、`bot_id`、`bot`、`title`、证据）。
3. **只关 `stale_evidence` 非空的条目**：请求明确要求清理时，先 dry-run 核对，再运行 `--apply`；逐条输出成功 / 失败。没有 `stale_evidence` 的条目一律不关（`active_evidence` 非空同样不关）。
4. **其余列给 owner**：把未关闭条目的 `id`、`bot`、`title`、`active_evidence` / 无证据原因列出来，由 owner 决定；不要为了「清空列表」扩大判定。

`--id <suggestion-id>` 只用于 owner 明确指定的例外项（可重复或逗号分隔）；未指定时只选 `stale_evidence` 非空项。`--id` 不存在于 `open_suggestions` 时直接报错退出，不做任何 dismiss。

## `stale_evidence` 与 `active_evidence`

| 字段 | 含义 | 来源 |
|---|---|---|
| `stale_evidence` | 证明建议已过期、可关闭 | 标题匹配已关闭 item；`title`/`why`/`ask` 显式引用 `item #N` 且 item 已关闭；`title`/`why`/`ask` 有明确完成/合入/包含语义且 7–40 位 commit SHA 已在 `base`（`git merge-base --is-ancestor`）；建议有明确合并/关闭/完成 PR 动作且 `base` 有可靠 PR 合并证据；卡路径 / 卡分支已合入；清理类建议在 git 状态采集完整且当前已无已合入 worktree 或本地分支 |
| `active_evidence` | 证明建议仍有效 | 清理类建议当前仍有已合入 worktree 或已合入本地分支待清理（覆盖全部非 `main` 且未 checkout 的本地分支，不再只看 `card/*`） |
| `unknown_evidence` | 证明当前无法确认建议是否过期 | `git worktree list` / `for-each-ref` / `git cherry` 失败、超时或缺 git 时，清理类建议无法确认“已无残留”，同时输出 `warnings` |

判定口径：

- 清理类建议要求标题同时出现「清理 / 删除 / 移除」等动作与「分支 / worktree / 工作区」对象；裸「残留」不构成清理类建议（例如「排查残留连接泄漏」按一般建议处理）。清理类只按当前残留决定：有残留 → `active_evidence`，无残留且 git 状态采集完整 → `stale_evidence`，git 状态采集不完整 → `unknown_evidence`（`stale_evidence` 必须为空）；`why` / `ask` 里提到某个已合入 PR 不会把它改判为过期。
- 仅引用 `PR #N`、`refs`、`follow-up`、`revert`、回归或 commit SHA 不构成过期证据；PR 证据排除 `revert` / `refs` / `follow-up` / 回归等语义，commit SHA 需要有明确完成/合入/包含语义且 `base` 中确实包含该提交。
- `reconcile-tasks.py` 的 JSON 计数拆成 `open_suggestions_with_stale_evidence`、`open_suggestions_with_active_evidence`、`open_suggestions_with_unknown_evidence`；报告带 `git_state.complete` / `git_state.errors`，表格带 `id`、`bot_id`、三列证据。
- 只有 `stale_evidence` 非空才是关闭依据；`active_evidence` 或 `unknown_evidence` 非空、三列都为空、或只有模糊相似但未达阈值的，都不关闭。

## 脚本与 RuntimeClient

仓库内封装：`.claude/roles/bin/dismiss-stale-suggestions.mjs`（Node ESM）。

```bash
# 默认 dry-run（不调用 dismiss；检查 client.js 存在并探测版本）
node .claude/roles/bin/dismiss-stale-suggestions.mjs

# 关闭 stale_evidence 非空的条目（逐条输出成功/失败）
node .claude/roles/bin/dismiss-stale-suggestions.mjs --apply

# 人工指定例外项（先 dry-run 核对，再 --apply）
node .claude/roles/bin/dismiss-stale-suggestions.mjs --dry-run --id <suggestion-id>

# 读取已有对账 JSON 或透传 reconcile 参数
node .claude/roles/bin/dismiss-stale-suggestions.mjs --report /path/to/reconcile.json
```

- 启动时探测 `${ORCA_INSTALL_DIR:-/opt/stably-orca}/resources/app.asar.unpacked/out/cli/runtime/client.js` 是否存在，并从同目录 `out/package.json` 读取版本；缺失时 exit 2 并提示设置 `ORCA_INSTALL_DIR`。
- `--apply` 才 `require` RuntimeClient 并逐条调用 `bots.suggestions.dismiss`（参数 `{ botId, suggestionId }`）；用 `new RuntimeClient(undefined, undefined, null, null)` 强制本机调用，不读 runtime socket / token，不依赖 `orca bot` 子命令（Orca 1.4.314 的 `orca bot` 没有 suggestions 子命令）。
- 退出码：`0` 无失败；`1` 至少一条 dismiss 失败；`2` 参数 / client 探测 / 对账读取失败。
- **不修改 `/opt/stably-orca` 下任何文件**（root 所有，Orca 更新会覆盖）；Orca 升级后先跑 dry-run，确认 client 路径与版本仍匹配。不做 GUI 坐标点击（本机 Wayland 下桌面截图全黑、Electron AT-SPI 基本不可用）。

## 运维 / 管理请求的硬停止规则

- **先找入口**：仓内脚本（`.claude/roles/bin/`）→ 本目录 `references/` 与 `.claude/roles/` → Orca CLI → RuntimeClient；不要靠通读 Orca 安装包源码找入口。
- **最多两条候选路线**；连续 2 轮工具调用没有产生状态变更（命令成功、文件变化、Orca 状态变化）就停止，汇报已核实事实、候选方案、卡点与需要 owner 决定的事项。
- **动手前写死判定**：单次请求先固定「过期」口径（例如「只关 `reconcile-tasks.py --json` 里 `open_suggestions` 中 `stale_evidence` 非空的条目」），不边查边扩大范围。
- **模型与思考档位**：运维 / 管理类对话关闭 `ultracode`、`effort` 用 `medium` 或 `low`；`ultracode` / `high` 留给代码开发卡。Orca 侧没有「无进展 / 轮次上限」开关，这条约束与上面的提示词规则才是实际止损点（`~/.claude/settings.json` 的 `ultracode` / `modelSettings.*.effortLevel` 由全局配置生效）。
