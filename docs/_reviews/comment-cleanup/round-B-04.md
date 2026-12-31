# Round B-04 · B 层 / src 配置、脚本与组件第 1 组（12 文件） · 148f7f8c

- 扫描范围: `src/config/radio-flags.ts`, `src/scripts/pwa-register.ts`, `src/scripts/tabs-lazy.ts`, `src/pages/poster/[...slug].png.ts`, `src/components/UI/Comments.astro`, `src/schemas/pagefind.ts`, `src/components/BaseHead/ContentSecurityPolicy.astro`, `src/remark-plugin/remark-align.ts`, `src/utils/player-copy.ts`, `src/components/UI/Archive.astro`, `src/components/UI/organism/SitePlayerGate.astro`, `src/utils/safe-next.ts`
- 结论: P1 13 / P2 0 / P3 0（0 findings：radio-flags、pwa-register、tabs-lazy、poster route、Comments、remark-align、player-copy、Archive、SitePlayerGate、safe-next）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/schemas/pagefind.ts:4-4
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方字段名与 JSDoc 已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
    // ── Indexing Range ──
```

- 压缩后保留: 无

### src/schemas/pagefind.ts:5-5
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 字段名 `glob` 直译
- 风险: 低
- 原文:

```
    /** Glob pattern to discover HTML files */
```

- 压缩后保留: 无

### src/schemas/pagefind.ts:10-10
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方字段名与 JSDoc 已表达
- 风险: 低
- 原文:

```
    // ── Content Filtering ──
```

- 压缩后保留: 无

### src/schemas/pagefind.ts:11-11
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 字段名 `excludeSelectors` 直译（忽略选择器）
- 风险: 低
- 原文:

```
    /** Custom selector; Pagefind will ignore these elements during indexing */
```

- 压缩后保留: 无

### src/schemas/pagefind.ts:13-13
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 字段名 `includeCharacters` 直译
- 风险: 低
- 原文:

```
    /** Characters to preserve during indexing and search (will not be stripped as punctuation) */
```

- 压缩后保留: 无

### src/schemas/pagefind.ts:16-16
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方字段名与 JSDoc 已表达
- 风险: 低
- 原文:

```
    // ── Language ──
```

- 压缩后保留: 无

### src/schemas/pagefind.ts:20-20
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方字段名与 JSDoc 已表达
- 风险: 低
- 原文:

```
    // ── Output ──
```

- 压缩后保留: 无

### src/schemas/pagefind.ts:21-21
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 字段名 `keepIndexUrl` 直译
- 风险: 低
- 原文:

```
    /** Retain index.html at the end of search result paths */
```

- 压缩后保留: 无

### src/schemas/pagefind.ts:23-23
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 字段名 `writePlayground` 直译
- 风险: 低
- 原文:

```
    /** Whether to output Pagefind playground to /pagefind/playground/ */
```

- 压缩后保留: 无

### src/schemas/pagefind.ts:26-26
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方字段名与 JSDoc 已表达
- 风险: 低
- 原文:

```
    // ── Debugging ──
```

- 压缩后保留: 无

### src/schemas/pagefind.ts:27-27
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 字段名 `verbose` 直译
- 风险: 低
- 原文:

```
    /** Output detailed indexing logs */
```

- 压缩后保留: 无

### src/schemas/pagefind.ts:29-29
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 字段名 `logfile` 直译（每轮覆盖写可从调用处看出）
- 风险: 低
- 原文:

```
    /** File path for indexing logs (overwritten on each run) */
```

- 压缩后保留: 无

### src/components/BaseHead/ContentSecurityPolicy.astro:72-72
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 纯标签 HTML 注释；紧随其后的 `<meta http-equiv="Content-Security-Policy">` 已表达
- 风险: 低
- 原文:

```
<!-- Content Security Policy -->
```

- 压缩后保留: 无
