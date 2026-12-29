# Round B-08 · B 层 / src 样式、组件与脚本第 5 组（12 文件） · 148f7f8c

- 扫描范围: `src/utils/git-date.ts`, `src/components/BaseHead/Analytics.astro`, `src/components/Layout/BottomTabs.astro`, `src/styles/toc.css`, `src/components/UI/molecule/DataState.astro`, `src/rehype-plugin/rehype-task-list-a11y.ts`, `src/scripts/shortcuts.ts`, `src/components/Article/RelatedPosts.astro`, `src/scripts/music-player.ts`, `src/components/Display/MusicTrack.astro`, `src/components/Series/SeriesNav.astro`, `src/components/Article/AnnotationLayer.astro`
- 结论: P1 14 / P2 0 / P3 0（0 findings：git-date、BottomTabs、DataState、rehype-task-list-a11y、shortcuts、music-player、MusicTrack、SeriesNav、AnnotationLayer）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/components/BaseHead/Analytics.astro:43-43
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: HTML 注释只复述紧随其后的 Umami / 统计脚本标签
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
<!-- Analytics --><!-- Umami -->{
```

- 压缩后保留: 无

### src/components/BaseHead/Analytics.astro:58-58
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: HTML 注释只复述紧随其后的 Google Analytics 脚本标签
- 风险: 低
- 原文:

```
<!-- Google Analytics -->
```

- 压缩后保留: 无

### src/styles/toc.css:7-7
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `.toc` 包装规则已表达
- 风险: 低
- 原文:

```
/* ---- Wrapper ---- */
```

- 压缩后保留: 无

### src/styles/toc.css:17-17
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `.toc-content` 规则已表达
- 风险: 低
- 原文:

```
/* ---- Content container ---- */
```

- 压缩后保留: 无

### src/styles/toc.css:34-34
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方列表重置规则已表达
- 风险: 低
- 原文:

```
/* ---- Reset lists ---- */
```

- 压缩后保留: 无

### src/styles/toc.css:41-43
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔横幅；下方默认 dimmed、active path / hover 提亮的规则已表达
- 风险: 低
- 原文:

```
/* ────────────────────────────────────────
   Item visibility: all visible by default (dimmed); active path / hover brightens
   ──────────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/toc.css:60-62
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔横幅；下方 `.toc-link` 规则已表达
- 风险: 低
- 原文:

```
/* ────────────────────────────────────────
   Link styles
   ──────────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/toc.css:64-64
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方一级目录链接规则已表达
- 风险: 低
- 原文:

```
/* First-level item link */
```

- 压缩后保留: 无

### src/styles/toc.css:80-80
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方一级目录前缀圆点规则已表达
- 风险: 低
- 原文:

```
/* First-level item prefix dot */
```

- 压缩后保留: 无

### src/styles/toc.css:105-105
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方一级目录激活态规则已表达
- 风险: 低
- 原文:

```
/* First-level item active state */
```

- 压缩后保留: 无

### src/styles/toc.css:116-116
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方二级嵌套列表规则已表达
- 风险: 低
- 原文:

```
/* Second-level nested list */
```

- 压缩后保留: 无

### src/styles/toc.css:126-126
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方二级目录链接规则已表达
- 风险: 低
- 原文:

```
/* Second-level item link */
```

- 压缩后保留: 无

### src/styles/toc.css:146-146
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方二级目录激活态规则已表达
- 风险: 低
- 原文:

```
/* Second-level item active state */
```

- 压缩后保留: 无

### src/components/Article/RelatedPosts.astro:23-23
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的 `if (relatedPosts.length === 0) return;` 分支
- 风险: 低
- 原文:

```
    // Render nothing when no related posts
```

- 压缩后保留: 无
