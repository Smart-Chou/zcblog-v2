# 注释归档：格式与规则

用途：巡检判定为「不必要」的注释，在从源码删除前逐字存到这里。归档是删除的唯一回滚依据。

- 目录：`docs/_reviews/comment-cleanup/`
- 口径：`.claude/skills/zcblog-orchestration/references/comment-cleanup.md`
- 序号：一轮一个文件，`round-<批次>-<主题>.md`；批次号与 `plan.md` 第 3 节表格逐行对齐（A-01 即 `round-A-01-config-feature.md`）
- 该目录在 `docs/_reviews/**` 之下，已被扫描口径排除，也不进入 `export-public` 分发物

## 文件结构

```markdown
# Round <NN> · <领域> · <commit>

- 扫描范围: <文件列表或通配>
- 结论: P1 N / P2 N / P3 N

## 条目

### <file>:<lineStart>-<lineEnd>
- 分级: P1 | P2
- 动作: delete | compress
- 原 commit: <sha>
- 状态: archived | applied | rejected
- 代码事实: <删除后读者仍需知道的事实，或「无」>
- 风险: <低 | 中：...>
- 原文:

<逐字粘贴原文，保留缩进与换行>

- 压缩后保留: <P2 填保留的那一句；P1 填「无」>
```

## 归档判定

- 只归档 P1 / P2。P3 属待确认项，源码不动，因此无原文需要保存，只在巡检报告里出现
- 不归档：工具指令（`@ts-expect-error`、`eslint-disable`、`prettier-ignore`、`@vitest-environment`）、测试锚点、生成头、license、shebang、Why / 不变量 / D-xxxx、CSP 与 a11y 依据
- 删除前先用 `rg` 确认原文没有被 `e2e/`、`scripts/gates/` 逐字匹配；被匹配的一律不归档

## 状态流转

`archived`（已写入，源码未动）→ `applied`（清理卡已删并合入）或 `rejected`（复核后判定保留，源码未动）

`rejected` 的条目保留在文件里，不删除，作为下一轮不再重复上报的依据。

## 复核

清理卡合入后抽 3 条执行 `git show <sha>:<file>`，核对归档原文与删除内容逐字一致；不一致则整卡打回。
