# Round A-31 · 客户端脚本 / src/scripts/site-player.ts, src/scripts/toc-highlight.ts · 148f7f8c

- 扫描范围: `src/scripts/site-player.ts`, `src/scripts/toc-highlight.ts`
- 结论: P1 2 / P2 0 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/scripts/toc-highlight.ts:83-83
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 直接复述下一行 `querySelectorAll(".is-active-path").forEach(... remove("is-active-path"))` 的行为
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
                // Clear all old paths.
```

- 压缩后保留: 无

### src/scripts/toc-highlight.ts:90-90
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 直接复述紧随其后的 `while` 循环（沿 parentElement 向上给 `toc-list-item` 加 `is-active-path`）
- 风险: 低
- 原文:

```
                // Walk up from the active link, mark all ancestor.toc-list-item elements.
```

- 压缩后保留: 无
