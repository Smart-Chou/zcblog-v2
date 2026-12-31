# Round B-15 · B 层 / e2e 第 12 组（12 文件） · 148f7f8c

- 扫描范围: `e2e/unlock-redirect.spec.ts`, `e2e/_support/static-server.ts`, `e2e/pages-404.spec.ts`, `e2e/notice.spec.ts`, `e2e/spa-singletons.spec.ts`, `e2e/quote-card.spec.ts`, `e2e/share-poster.spec.ts`, `e2e/pages-albums-grid.spec.ts`, `e2e/i18n.spec.ts`, `e2e/pages-redirect.spec.ts`, `e2e/pages-albums-detail-grid.spec.ts`, `e2e/annotations-article.spec.ts`
- 结论: P1 23 / P2 0 / P3 0（0 findings：unlock-redirect、static-server、pages-404、notice、spa-singletons、pages-redirect、annotations-article）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### e2e/quote-card.spec.ts:122-122
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L9-13 已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/* ───────────── 1. 1440 Generation State: Dimensions / No Truncation / No Overflow ───────────── */
```

- 压缩后保留: 无

### e2e/quote-card.spec.ts:214-214
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题已表达
- 风险: 低
- 原文:

```
/* ───────────── 2. Download: blob + real PNG bytes ───────────── */
```

- 压缩后保留: 无

### e2e/quote-card.spec.ts:246-246
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L14-15 已表达
- 风险: 低
- 原文:

```
/* ───────────── 3. 0 third-party requests / 0 console errors / no canvas taint ───────────── */
```

- 压缩后保留: 无

### e2e/quote-card.spec.ts:289-289
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题已表达
- 风险: 低
- 原文:

```
/* ───────────── 4. 390: no horizontal overflow ───────────── */
```

- 压缩后保留: 无

### e2e/quote-card.spec.ts:322-322
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题已表达
- 风险: 低
- 原文:

```
/* ───────────── 5. axe: serious/critical 0 ───────────── */
```

- 压缩后保留: 无

### e2e/quote-card.spec.ts:338-338
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题已表达
- 风险: 低
- 原文:

```
/* ───────────── 6. Evidence screenshots (only runs when QUOTE_CARD_SHOTS=1) ───────────── */
```

- 压缩后保留: 无

### e2e/share-poster.spec.ts:92-92
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L9 已表达
- 风险: 低
- 原文:

```
/* ───────────── 1. Closed state: 0 requests ───────────── */
```

- 压缩后保留: 无

### e2e/share-poster.spec.ts:137-137
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L10 已表达
- 风险: 低
- 原文:

```
/* ───────────── 2. 1440 open: poster + QR/platform + download ───────────── */
```

- 压缩后保留: 无

### e2e/share-poster.spec.ts:211-211
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L11 已表达
- 风险: 低
- 原文:

```
/* ───────────── 3. 390: single-column sheet, no overflow, focus return on close ───────────── */
```

- 压缩后保留: 无

### e2e/share-poster.spec.ts:267-267
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L12-13 已表达
- 风险: 低
- 原文:

```
/* ───────────── 4. Copy short link: fallback not silent ───────────── */
```

- 压缩后保留: 无

### e2e/share-poster.spec.ts:300-300
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题已表达
- 风险: 低
- 原文:

```
/* ───────────── 5. Evidence Screenshots (run only if SHARE_POSTER_SHOTS=1) ───────────── */
```

- 压缩后保留: 无

### e2e/pages-albums-grid.spec.ts:144-144
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L9-11 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 1. Column count + geometry + overflow (dual-theme × three viewports) ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-albums-grid.spec.ts:207-207
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L12 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 2. Filter (counts must match across three viewports) ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-albums-grid.spec.ts:275-275
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L13-14 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 3. Truncation stability (long titles + long place names) ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-albums-grid.spec.ts:357-357
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L15-16 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 4. Empty state (run only on empty-state artifact) ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-albums-grid.spec.ts:400-400
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 5. Evidence screenshots ───────────────────────── */
```

- 压缩后保留: 无

### e2e/i18n.spec.ts:215-215
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 test 标题与文件头 L14-15 已表达
- 风险: 低
- 原文:

```
/* ───────────────── de / ru: no horizontal overflow at 390 width ───────────────── */
```

- 压缩后保留: 无

### e2e/pages-albums-detail-grid.spec.ts:169-169
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L9-10 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 1. Column Count Contract (Dual Theme × 3 Viewports) ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-albums-detail-grid.spec.ts:239-239
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L11 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 2. Breakpoint Transitions (Column counts are intentional) ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-albums-detail-grid.spec.ts:259-259
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L12 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 3. Zero Layout Shift (Core) ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-albums-detail-grid.spec.ts:353-353
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L13 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 4. Lightbox Regression ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-albums-detail-grid.spec.ts:394-394
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L14 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 5. Direct Image Host URL Regression ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-albums-detail-grid.spec.ts:427-427
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L16 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 6. Evidence Screenshots ───────────────────────── */
```

- 压缩后保留: 无
