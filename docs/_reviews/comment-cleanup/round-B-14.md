# Round B-14 · B 层 / src 样式、组件与 e2e 第 11 组（12 文件） · 148f7f8c

- 扫描范围: `src/styles/typography.css`, `src/pages/albums/index.astro`, `src/components/UI/EssayItem.astro`, `src/components/UI/molecule/Pagination.astro`, `src/styles/pages/404.css`, `src/pages/devices/index.astro`, `src/pages/projects/index.astro`, `src/components/UI/Notice.astro`, `src/components/Pages/ArchivesContent.astro`, `src/components/Layout/Footer.astro`, `e2e/design-atoms.visual.spec.ts`, `e2e/poster-assets.spec.ts`
- 结论: P1 20 / P2 0 / P3 0（0 findings：albums/index、EssayItem、Pagination、devices/index、projects/index、Notice、ArchivesContent、design-atoms.visual、poster-assets）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/styles/typography.css:29-29
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方标题排版规则已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/* ---- Headings — Serif editorial ---- */
```

- 压缩后保留: 无

### src/styles/typography.css:85-85
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方引用块规则已表达
- 风险: 低
- 原文:

```
/* ---- Blockquote — Editorial pull quote ---- */
```

- 压缩后保留: 无

### src/styles/typography.css:105-105
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方列表规则已表达
- 风险: 低
- 原文:

```
/* ---- Lists ---- */
```

- 压缩后保留: 无

### src/styles/typography.css:128-128
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方代码排版规则已表达
- 风险: 低
- 原文:

```
/* ---- Code ---- */
```

- 压缩后保留: 无

### src/styles/typography.css:176-176
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方表格规则已表达
- 风险: 低
- 原文:

```
/* ---- Tables ---- */
```

- 压缩后保留: 无

### src/styles/typography.css:200-200
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方上标规则已表达
- 风险: 低
- 原文:

```
/* ---- Superscript ---- */
```

- 压缩后保留: 无

### src/styles/typography.css:217-217
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方正文规则已表达
- 风险: 低
- 原文:

```
/* ---- Post content ---- */
```

- 压缩后保留: 无

### src/styles/typography.css:354-354
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `@media` 块已表达
- 风险: 低
- 原文:

```
/* ---- Responsive ---- */
```

- 压缩后保留: 无

### src/styles/pages/404.css:36-36
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 hero 规则已表达
- 风险: 低
- 原文:

```
/* ── Hero ─────────────────────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/404.css:132-132
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方操作区规则已表达
- 风险: 低
- 原文:

```
/* ── Action area ────────────────────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/404.css:212-212
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方终端诊断卡片规则已表达
- 风险: 低
- 原文:

```
/* ── Terminal diagnostic card ───────────────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/404.css:333-333
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方恢复入口规则已表达
- 风险: 低
- 原文:

```
/* ── Recovery beacon (latest 3 posts) ─────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/404.css:475-475
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方坏链上报规则已表达
- 风险: 低
- 原文:

```
/* ── Broken link reporting ─────────────────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/404.css:536-536
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方焦点环规则已表达
- 风险: 低
- 原文:

```
/* ── Focus ring: shrink to --color-ring-focus ────────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/404.css:665-665
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方热门信号规则已表达
- 风险: 低
- 原文:

```
/* ── Trending signal (recent popular posts, reuses popular.json) ─────────────── */
```

- 压缩后保留: 无

### src/components/Layout/Footer.astro:153-153
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: HTML 注释只复述紧随其后的 meta 行
- 风险: 低
- 原文:

```
    <!-- Meta row -->
```

- 压缩后保留: 无

### src/components/Layout/Footer.astro:196-196
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方统计条规则已表达
- 风险: 低
- 原文:

```
    /* ---- Stats bar ---- */
```

- 压缩后保留: 无

### src/components/Layout/Footer.astro:266-266
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方技术徽章规则已表达
- 风险: 低
- 原文:

```
    /* ---- Tech badges row — equal-width label pills ---- */
```

- 压缩后保留: 无

### src/components/Layout/Footer.astro:317-317
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 meta 行规则已表达
- 风险: 低
- 原文:

```
    /* ---- Meta row ---- */
```

- 压缩后保留: 无

### src/components/Layout/Footer.astro:344-344
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方移动端媒体查询已表达
- 风险: 低
- 原文:

```
    /* ---- Mobile ---- */
```

- 压缩后保留: 无
