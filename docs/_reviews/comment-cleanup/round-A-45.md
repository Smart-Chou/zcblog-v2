# Round A-45 · scripts 其他 / scripts/generate-icons.js, scripts/lib/fetch-status.mjs · 148f7f8c

- 扫描范围: `scripts/generate-icons.js`, `scripts/lib/fetch-status.mjs`
- 结论: P1 7 / P2 0 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### scripts/generate-icons.js:22-22
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述下方 `ICON_SETS` 映射（键为图标集前缀，值为 `@iconify-json/*` 包名）
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
// Supported icon sets and their package names
```

- 压缩后保留: 无

### scripts/generate-icons.js:29-29
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述下方 `iconSetCache = new Map()` 变量名
- 风险: 低
- 原文:

```
// Icon set data cache
```

- 压缩后保留: 无

### scripts/generate-icons.js:32-34
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述函数名 `getAllFiles` 与实现
- 风险: 低
- 原文:

```
/**
 * Recursively retrieve all files in the directory
 */
```

- 压缩后保留: 无

### scripts/generate-icons.js:61-61
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述下方 `patterns` 数组用途；L63-77 各正则的格式说明保留
- 风险: 低
- 原文:

```
    // Match all icon name references
```

- 压缩后保留: 无

### scripts/generate-icons.js:131-131
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的 `iconToSVG(...)` / `iconToHTML(...)` 调用
- 风险: 低
- 原文:

```
    // Convert to SVG
```

- 压缩后保留: 无

### scripts/generate-icons.js:139-139
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的 `if (!svg.includes("currentColor"))` 补 `fill` 分支
- 风险: 低
- 原文:

```
    // Ensure currentColor support
```

- 压缩后保留: 无

### scripts/generate-icons.js:367-367
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的 `buildSprite` / `generateSpriteManifest` 调用与输出常量
- 风险: 低
- 原文:

```
    // Generate sprite (public/icons.svg) + manifest (sprite.ts)
```

- 压缩后保留: 无
