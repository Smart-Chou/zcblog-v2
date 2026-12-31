# Round A-33 · 工具与插件 / src/remark-plugin/remark-asides.ts, src/utils/encrypt.ts · 148f7f8c

- 扫描范围: `src/remark-plugin/remark-asides.ts`, `src/utils/encrypt.ts`
- 结论: P1 6 / P2 0 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/remark-plugin/remark-asides.ts:113-113
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 标签只复述 `iconPaths` 的键名，且与键不一致（此行在 `info` 上方写 Note，`note` 上方写 Information）；L119 同理
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
        // Note container
```

- 压缩后保留: 无

### src/remark-plugin/remark-asides.ts:119-119
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 标签只复述 `iconPaths` 的键名，且与键不一致（`note` 上方写 Information）；图标路径本身决定视觉
- 风险: 低
- 原文:

```
        // Information container
```

- 压缩后保留: 无

### src/remark-plugin/remark-asides.ts:125-125
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 标签只复述 `iconPaths.important` 键名
- 风险: 低
- 原文:

```
        // Important container
```

- 压缩后保留: 无

### src/remark-plugin/remark-asides.ts:131-131
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 标签只复述 `iconPaths.tip` 键名（Hint 与 tip 同义）
- 风险: 低
- 原文:

```
        // Hint container
```

- 压缩后保留: 无

### src/remark-plugin/remark-asides.ts:142-142
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 标签只复述 `iconPaths.warning` 键名与三角图标
- 风险: 低
- 原文:

```
        // Warning triangle container
```

- 压缩后保留: 无

### src/remark-plugin/remark-asides.ts:148-148
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 标签只复述 `iconPaths.danger` 键名与盾牌图标
- 风险: 低
- 原文:

```
        // Error shield container
```

- 压缩后保留: 无
