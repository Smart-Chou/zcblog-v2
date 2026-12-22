# Worker 交付格式

> builder / Orca worker / 外部 agent 完成任务后按此格式回传；主管只读这份摘要，不读完整日志。

```markdown
# Handoff: <card-slug>

- backend：Claude subagent / Orca(codex) / Orca(claude) / 其它
- 分支：card/<slug>
- commit：<sha>
- 变更统计：`git diff --stat main...HEAD` 的输出（原样）
- 改动文件：逐条列出；规格白名单外的文件必须单独标红

## 验收证据

| 命令 | exit | 关键输出（≤10 行） |
|---|---|---|
| `pnpm build` | 0 | ... |
| `pnpm gates:all` | 0 | RESULT PASS ... |
| ... | ... | ... |

- 失败过又修好的命令也要列出，附第一次失败的原文。
- 没有跑的命令写「未跑」并说明原因；不要写「应该能过」。

## 红检证据

新增或修改了 e2e / unit 用例时必填；纯文档卡或未新增或修改 e2e / unit 用例的卡写「不适用：未新增或修改 e2e / unit 用例」，不得省略本小节。

- 命令（原样）：
- 还原的实现文件：
- 还原后旧实现已生效的确认（命令与输出）：
- 还原后目标用例 exit code / 首次真实 FAIL 原文（≤10 行，不截断关键断言行）：
- 恢复实现后复跑 exit code：
- 不算红检通过：编译 / 类型错误、导入失败、skip、0 tests、超时、环境错误。

## 风险 / 未决

- 需要主管确认的视觉差异：
- 规格歧义或实现取舍：
- 已知未覆盖的边界：

## 下一步建议

- （可选）下一张卡 / 需要补的测试 / 需要更新的文档。
```

## 主管收到后

1. 先跑 `git diff --stat` 与 `git diff` 核对白名单，再信 handoff。
2. 交 reviewer（`.claude/roles/bin/start.py reviewer --card <slug>`）做独立审查。
3. 交 gate-runner（`.claude/roles/bin/start.py gate-runner --card <slug>`）在同一个 builder worktree 复跑；Gate 回复未到不合入（D-0261）。主管代跑时按 `.claude/roles/gates.md` 在集成树全量复跑，并把结果写入 `.claude/state/CURRENT.md`。
4. **合入 / push 前由主管发 needs-you 卡片拿 owner 同意**（见 playbook §0.5；worker 不得自行设 needs-you）；同意后合入并更新 `.claude/state/CURRENT.md`。
