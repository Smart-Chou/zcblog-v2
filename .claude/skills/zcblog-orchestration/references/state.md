# CURRENT.md 模板与更新时机

> 复制到 `.claude/state/CURRENT.md`（已 gitignore，只存本机现场状态）。
> 它解决「会话一压缩就忘」：压缩后先读这一页，再决定下一步。

```markdown
# CURRENT

- 更新：YYYY-MM-DD HH:MM
- phase：planning / dispatched / reviewing / integrating / done
- 当前卡：<slug>
- 目标：<一句话>
- 规格：.claude/state/cards/<slug>.md
- 分支 / commit：card/<slug> @ <sha>
- 已改文件：
  - `path/a`
- 待改文件：
  - `path/b`
- 跑过的命令：
  - `pnpm gates:all` → PASS（classified=… unclassified=0）
  - `pnpm exec playwright test e2e/x.spec.ts` → FAIL，原文：`…`
- 未决问题：
  - …
- 下一步（具体到一个动作）：
  - …
- 待写入 decision-log 的结论：
  - …
```

## 更新时机

| 时机 | 必须更新 |
|---|---|
| 规格定稿、派活前 | phase=dispatched，写卡 slug、规格路径、白名单 |
| worker 交付、审查前 | 写 commit、改动文件、handoff 路径 |
| 审查 / 门禁有失败 | 写失败命令、exit code、原始报错 |
| 合入完成 | phase=integrating / done，写复跑结果 |
| 会话即将压缩或结束 | 写「下一步」与未决问题，保证下个会话能直接接上 |
| 换卡前 | 清掉上一张卡的现场，只留仍然有效的结论 |

## 写法

- 只写会过期的现场状态；长期规则进 `rules/`，关键决策进 `decision-log.md`。
- ≤40 行；不贴完整日志、不贴整段 diff。
- 命令结果只保留 exit code + 第一条错误 / 汇总行。
- 路径写仓内相对路径；仓外归档路径标注「仅本机」。
- 下个会话读完后，第一件事是核对 `git status` 与 `git log --oneline -5`，确认文件与 commit 还在。
