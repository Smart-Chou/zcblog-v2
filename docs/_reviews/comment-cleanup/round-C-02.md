# Round C-02 · C 层 / 第 2 组（25 文件；其中 5 个 src/pages/en/** 已删除） · 148f7f8c

- 扫描范围: `src/env.d.ts`, `src/pages/[locale]/archives.astro`, `src/integrations/og-image.ts`, `src/pages/[locale]/tags.astro`, `src/components/Culture/CultureGrid.astro`, `src/pages/archives/index.astro`, `src/pages/tags/index.astro`, `src/styles/align.css`, `src/layouts/PostLayout.astro`, `src/pages/tags/[tag].astro`, `src/pages/en/talks/index.astro`, `src/scripts/a11y-scroll.ts`, `src/components/UI/PostCardShell.astro`, `src/utils/tag-paths.ts`, `src/components/BaseHead/Scripts.astro`, `src/pages/en/friends/index.astro`, `src/pages/en/radio/index.astro`, `src/pages/en/services/index.astro`, `src/pages/radio/index.astro`, `src/components/Article/PostCardImage.astro`, `src/pages/en/tags/[tag].astro`, `src/components/Article/Breadcrumb.astro`, `src/utils/redirect-utils.ts`, `src/styles/markmap.css`, `src/pages/en/donate/index.astro`
- 结论: P1 5 / P2 0 / P3 0（5 个 src/pages/en/** 文件基线后已删除；其余 0 findings）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/pages/tags/[tag].astro:12-12
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的 `makeTagPostsGetStaticPaths("zh")` 参数与文件名
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
// Chinese tag page
```

- 压缩后保留: 无

### src/components/BaseHead/Scripts.astro:11-11
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 纯标签 HTML 注释；下方样式/脚本输出块已表达
- 风险: 低
- 原文:

```
<!-- Style / Scripts -->{
```

- 压缩后保留: 无

### src/styles/markmap.css:14-14
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方浅色主题规则已表达
- 风险: 低
- 原文:

```
/* Light theme */
```

- 压缩后保留: 无

### src/styles/markmap.css:24-24
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方深色主题规则已表达
- 风险: 低
- 原文:

```
/* Dark theme */
```

- 压缩后保留: 无

### src/styles/markmap.css:34-34
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `@media` 块已表达
- 风险: 低
- 原文:

```
/* Responsive */
```

- 压缩后保留: 无
