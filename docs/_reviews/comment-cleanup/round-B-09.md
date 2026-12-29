# Round B-09 · B 层 / src 样式、组件与脚本第 6 组（12 文件） · 148f7f8c

- 扫描范围: `src/scripts/overlay.ts`, `src/styles/fancybox-overrides.css`, `src/components/UI/atom/SectionHead.astro`, `src/components/Series/SeriesHub.astro`, `src/pages/series/[...slug].astro`, `src/components/UI/organism/SitePlayer.astro`, `src/styles/pages/series.css`, `src/remark-plugin/remark-include.ts`, `src/components/Index/Photos.astro`, `src/components/UI/molecule/PageHero.astro`, `src/scripts/tab-nav.ts`, `src/components/Layout/SectionPage.astro`
- 结论: P1 22 / P2 0 / P3 0（0 findings：SectionHead、SeriesHub、series/[...slug]、Photos、PageHero、tab-nav）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/scripts/overlay.ts:87-87
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方键盘事件处理已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/* ─────────────────────── Keyboard: Esc / Tab /? ─────────────────────── */
```

- 压缩后保留: 无

### src/scripts/overlay.ts:125-125
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方声明式钩子函数 JSDoc 已表达
- 风险: 低
- 原文:

```
/* ─────────────────────── Declarative Hooks ─────────────────────── */
```

- 压缩后保留: 无

### src/styles/fancybox-overrides.css:5-5
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `.fancybox__container` 规则已表达
- 风险: 低
- 原文:

```
/* Fancybox root container styles */
```

- 压缩后保留: 无

### src/styles/fancybox-overrides.css:14-14
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方深色主题覆盖选择器已表达
- 风险: 低
- 原文:

```
/* Dark theme adaptation */
```

- 压缩后保留: 无

### src/styles/fancybox-overrides.css:22-22
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方按钮覆盖规则已表达
- 风险: 低
- 原文:

```
/* Button styles */
```

- 压缩后保留: 无

### src/styles/fancybox-overrides.css:32-32
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方图片覆盖规则已表达
- 风险: 低
- 原文:

```
/* Image styles */
```

- 压缩后保留: 无

### src/styles/fancybox-overrides.css:42-42
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方箭头按钮规则已表达
- 风险: 低
- 原文:

```
/* Arrow buttons */
```

- 压缩后保留: 无

### src/styles/fancybox-overrides.css:64-64
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方移动端媒体查询已表达
- 风险: 低
- 原文:

```
/* Mobile adaptation */
```

- 压缩后保留: 无

### src/styles/fancybox-overrides.css:72-72
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 reduced-motion 媒体查询已表达
- 风险: 低
- 原文:

```
/* Reduce motion preference */
```

- 压缩后保留: 无

### src/components/UI/organism/SitePlayer.astro:147-147
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方直播指示点规则已表达
- 风险: 低
- 原文:

```
    /* ── Live indicator ─────────────────────────────────────────────── */
```

- 压缩后保留: 无

### src/components/UI/organism/SitePlayer.astro:190-190
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方展开音量行规则已表达
- 风险: 低
- 原文:

```
    /* ── Expanded row (volume)────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/series.css:186-186
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `@media` 块已表达
- 风险: 低
- 原文:

```
/* ── Breakpoints ─────────────────────────────────────────────────── */
```

- 压缩后保留: 无

### src/remark-plugin/remark-include.ts:27-27
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的当前文件变量赋值
- 风险: 低
- 原文:

```
        // Track the current file being processed for relative path resolution
```

- 压缩后保留: 无

### src/remark-plugin/remark-include.ts:40-40
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的路径提取代码；L56/L64 的 `#L1-L10` 格式说明保留
- 风险: 低
- 原文:

```
            // Extract path from the directive label
```

- 压缩后保留: 无

### src/remark-plugin/remark-include.ts:77-77
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的相对路径解析代码
- 风险: 低
- 原文:

```
            // Resolve path relative to the current markdown file
```

- 压缩后保留: 无

### src/remark-plugin/remark-include.ts:104-104
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的 raw HTML 插入代码
- 风险: 低
- 原文:

```
            // Insert as raw HTML to preserve formatting
```

- 压缩后保留: 无

### src/remark-plugin/remark-include.ts:105-105
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的代码块包裹分支
- 风险: 低
- 原文:

```
            // For code files, wrap in a code block
```

- 压缩后保留: 无

### src/components/Layout/SectionPage.astro:12-12
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 字段分组标签；下方 `empty*` 字段名已表达
- 风险: 低
- 原文:

```
    // Empty state
```

- 压缩后保留: 无

### src/components/Layout/SectionPage.astro:17-17
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 字段分组标签；下方 `image` / `keywords` / `publishedTime` 等字段名已表达
- 风险: 低
- 原文:

```
    // SEO
```

- 压缩后保留: 无

### src/components/Layout/SectionPage.astro:23-23
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 字段分组标签；下方 `fullWidth` 字段名已表达
- 风险: 低
- 原文:

```
    // Layout
```

- 压缩后保留: 无

### src/components/Layout/SectionPage.astro:25-25
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 字段分组标签；下方 `noindex` 字段名已表达
- 风险: 低
- 原文:

```
    // SEO
```

- 压缩后保留: 无

### src/components/Layout/SectionPage.astro:27-27
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 字段分组标签；下方 `locale` 字段名已表达
- 风险: 低
- 原文:

```
    // i18n
```

- 压缩后保留: 无
