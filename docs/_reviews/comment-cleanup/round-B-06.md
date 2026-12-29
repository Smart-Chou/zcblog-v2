# Round B-06 · B 层 / src 组件与工具第 3 组（12 文件） · 148f7f8c

- 扫描范围: `src/components/UI/FriendCard.astro`, `src/scripts/ensure-script.ts`, `src/remark-plugin/remark-image-grid.ts`, `src/scripts/entity-filter.ts`, `src/utils/toc.ts`, `src/integrations/og-image-route.ts`, `src/utils/adjacent-posts.ts`, `src/utils/image-map.ts`, `src/components/UI/atom/Icon.astro`, `src/utils/article-stats.ts`, `src/utils/image-utils.ts`, `src/styles/pagefind-props.css`
- 结论: P1 18 / P2 0 / P3 0（0 findings：FriendCard、ensure-script、remark-image-grid、entity-filter、toc、og-image-route、image-map、Icon、image-utils 以外的 9 文件）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/utils/adjacent-posts.ts:5-5
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方缓存变量与 L14-21 JSDoc 已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
// ── Module-level cache: per-language article sort results computed only once ──
```

- 压缩后保留: 无

### src/utils/article-stats.ts:22-22
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方缓存变量与 L25 说明已表达
- 风险: 低
- 原文:

```
// ── Module-level cache: site-wide stats computed once ──
```

- 压缩后保留: 无

### src/utils/image-utils.ts:6-6
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述下一行 `hasImageService = Boolean(imageService.baseUrl)` 的变量名与实现
- 风险: 低
- 原文:

```
/** Whether an external image hosting service is configured */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:9-9
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `--pagefind-*` 颜色变量已表达
- 风险: 低
- 原文:

```
        /* ── Colors ── */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:20-20
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方骨架屏相关变量已表达
- 风险: 低
- 原文:

```
        /* Skeleton loading */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:24-24
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方焦点环变量已表达
- 风险: 低
- 原文:

```
        /* ── Focus Ring ── */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:29-29
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方字体变量已表达
- 风险: 低
- 原文:

```
        /* ── Fonts ── */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:32-32
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方圆角变量已表达
- 风险: 低
- 原文:

```
        /* ── Radius ── */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:35-35
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方阴影变量已表达
- 风险: 低
- 原文:

```
        /* ── Shadow ── */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:41-41
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方输入框变量已表达
- 风险: 低
- 原文:

```
        /* ── Input ── */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:45-45
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方排版变量已表达
- 风险: 低
- 原文:

```
        /* ── Typography ── */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:50-50
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方结果图变量已表达
- 风险: 低
- 原文:

```
        /* ── Search result image ── */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:54-54
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方弹层尺寸变量已表达
- 风险: 低
- 原文:

```
        /* ── Modal size ── */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:59-59
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方搜索框变量已表达
- 风险: 低
- 原文:

```
        /* ── Searchbox ── */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:63-63
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方下拉框变量已表达
- 风险: 低
- 原文:

```
        /* ── Dropdown ── */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:67-67
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方错误态变量已表达
- 风险: 低
- 原文:

```
        /* ── Error state ── */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:73-73
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方图标 data URI 变量已表达
- 风险: 低
- 原文:

```
        /* ── Icon (SVG data URI) ── */
```

- 压缩后保留: 无

### src/styles/pagefind-props.css:77-77
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方深色主题覆盖规则已表达
- 风险: 低
- 原文:

```
    /* ── Dark mode ── */
```

- 压缩后保留: 无
