# Round B-16a · B 层 / e2e 第 13 组前半（6 文件；B-16 按 30 条上限拆分） · 148f7f8c

- 扫描范围: `e2e/pages-friends-visual.spec.ts`, `e2e/interactions.spec.ts`, `e2e/design-atom-docs.a11y.spec.ts`, `e2e/pages-comments.spec.ts`, `e2e/pages-friends-apply.spec.ts`, `e2e/pages-tags.spec.ts`
- 结论: P1 25 / P2 1 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### e2e/pages-friends-visual.spec.ts:72-72
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L10-13 已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/* ───────────────── 1. Card Count + 6 Evidence Screenshots ───────────────── */
```

- 压缩后保留: 无

### e2e/pages-friends-visual.spec.ts:108-108
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L14 已表达
- 风险: 低
- 原文:

```
/* ───────────────── 2. No Horizontal Overflow ───────────────── */
```

- 压缩后保留: 无

### e2e/pages-friends-visual.spec.ts:160-160
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L15 已表达
- 风险: 低
- 原文:

```
/* ───────────────── 3. axe ───────────────── */
```

- 压缩后保留: 无

### e2e/pages-friends-visual.spec.ts:220-220
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 test 标题与 L204-206 说明已表达
- 风险: 低
- 原文:

```
/* ───────────────── 3b. Decorative Initial Contrast (axe only gives incomplete) ───────────────── */
```

- 压缩后保留: 无

### e2e/pages-friends-visual.spec.ts:267-267
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 test 标题与文件头 L17-18 已表达
- 风险: 低
- 原文:

```
/* ───────────────── 5. Empty state (real build artifact) ───────────────── */
```

- 压缩后保留: 无

### e2e/pages-friends-visual.spec.ts:306-306
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题，与 L267 重复（编号同为 5）；下方 test 标题已表达
- 风险: 低
- 原文:

```
/* ───────────────── 5. Empty state (real build output) ───────────────── */
```

- 压缩后保留: 无

### e2e/interactions.spec.ts:3-3
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 test 标题已表达
- 风险: 低
- 原文:

```
// ── Talk Carousel ──
```

- 压缩后保留: 无

### e2e/interactions.spec.ts:48-48
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 test 标题已表达
- 风险: 低
- 原文:

```
// ── i18n Content Validation ──
```

- 压缩后保留: 无

### e2e/interactions.spec.ts:76-76
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 test 标题已表达
- 风险: 低
- 原文:

```
// ── Keyboard Tab Navigation ──
```

- 压缩后保留: 无

### e2e/interactions.spec.ts:159-159
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 test 标题已表达
- 风险: 低
- 原文:

```
// ── Talk pause / resume (new on this card) ──
```

- 压缩后保留: 无

### e2e/interactions.spec.ts:240-240
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 test 标题与 L261 说明已表达
- 风险: 低
- 原文:

```
// ── Theme switcher aria localization ──
```

- 压缩后保留: 无

### e2e/design-atom-docs.a11y.spec.ts:120-121
- 分级: P2
- 动作: compress
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 两行是同一约束的两份表述（站点级集成注入外部 module script，文档页自身不得有 inline script/island），保留信息更完整的 L120
- 风险: 低：压缩后约束不变
- 原文:

```
                        // Site-level integration (astro-vtbot / page-lifecycle) injects an external module script into every page; doc pages must not have inline scripts or islands.
                        // External module script; documentation pages themselves must not include an inline script or island.
```

- 压缩后保留: `// Site-level integration (astro-vtbot / page-lifecycle) injects an external module script into every page; doc pages must not have inline scripts or islands.`

### e2e/pages-comments.spec.ts:124-124
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 test 标题与文件头 L10 已表达
- 风险: 低
- 原文:

```
/* ─────────────────────────── 390: Closed State ─────────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-comments.spec.ts:154-154
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 test 标题与文件头 L11 已表达
- 风险: 低
- 原文:

```
/* ─────────────────────────── 390: Open State ─────────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-comments.spec.ts:354-354
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 test 标题与文件头 L12 已表达
- 风险: 低
- 原文:

```
/* ─────────────────────────── 1440: desktop stays inline ─────────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-comments.spec.ts:439-439
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 axe 测试与 L457-460 说明已表达
- 风险: 低
- 原文:

```
/* ─────────────────────────── axe ─────────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-comments.spec.ts:508-508
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方截图测试已表达
- 风险: 低
- 原文:

```
/* ─────────────────────────── Screenshots (Dark Closed) ─────────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-friends-apply.spec.ts:235-235
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 axe 测试已表达
- 风险: 低
- 原文:

```
/* ───────────────── axe ───────────────── */
```

- 压缩后保留: 无

### e2e/pages-friends-apply.spec.ts:353-353
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方测试与 L356-357 说明已表达
- 风险: 低
- 原文:

```
/* ───────────────── Network / Template Link Contract ───────────────── */
```

- 压缩后保留: 无

### e2e/pages-tags.spec.ts:54-54
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L11-12 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 1. Routes / Titles ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-tags.spec.ts:101-101
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L13 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 2. Full Tag List ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-tags.spec.ts:178-178
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L14 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 3. Horizontal Overflow ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-tags.spec.ts:216-216
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L15 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 4. axe ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-tags.spec.ts:285-285
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L16 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 5. Mobile Pill ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-tags.spec.ts:318-318
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L17 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 6. JS-Free Readable ───────────────────────── */
```

- 压缩后保留: 无

### e2e/pages-tags.spec.ts:343-343
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L18 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 7. reduced-motion ───────────────────────── */
```

- 压缩后保留: 无
