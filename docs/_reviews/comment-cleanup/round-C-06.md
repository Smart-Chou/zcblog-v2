# Round C-06 · C 层 / 第 6 组（25 文件；其中 1 个 src/pages/en/** 已删除） · 148f7f8c

- 扫描范围: `src/pages/[...custom].astro`, `src/utils/__tests__/i18n.test.ts`, `src/components/BaseHead/JsonLd.astro`, `src/components/BaseHead/OpenGraph.astro`, `src/components/UI/Author.astro`, `src/components/Pages/DoubanContent.astro`, `src/styles/paid.css`, `src/components/Pages/ServicesContent.astro`, `src/integrations/pagefind.ts`, `src/pages/atom.xml.ts`, `src/pages/en/atom.xml.ts`, `src/remark-plugin/__tests__/remark-encrypted.test.ts`, `src/components/Article/PostCard.astro`, `src/components/Article/PostTag.astro`, `src/components/Article/TagsPostCard.astro`, `src/components/Bangumi/BangumiLoader.astro`, `src/components/Bangumi/BangumiSection.astro`, `src/components/BaseHead/Article.astro`, `src/components/BaseHead/ExternalResources.astro`, `src/components/BaseHead/Favicon.astro`, `src/components/BaseHead/FontPreload.astro`, `src/components/BaseHead/GlobalMeta.astro`, `src/components/BaseHead/Robots.astro`, `src/components/BaseHead/Twitter.astro`, `src/components/Douban/DoubanCard.astro`
- 结论: P1 11 / P2 0 / P3 0（1 个 src/pages/en/** 文件基线后已删除；其余 0 findings）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/components/BaseHead/JsonLd.astro:21-21
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的日期转换与校验代码
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
// Safely handle dates, ensuring each is a valid Date object.
```

- 压缩后保留: 无

### src/components/BaseHead/JsonLd.astro:56-56
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 纯标签 HTML 注释；紧随其后的 `application/ld+json` script 已表达
- 风险: 低
- 原文:

```
<!-- JSON-LD -->
```

- 压缩后保留: 无

### src/components/BaseHead/OpenGraph.astro:17-17
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 字段分组标签；下方 meta 标签本身已表达
- 风险: 低
- 原文:

```
/** Browser and search engine related */
```

- 压缩后保留: 无

### src/components/BaseHead/OpenGraph.astro:30-30
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 纯标签 HTML 注释；紧随其后的 `og:*` meta 标签已表达
- 风险: 低
- 原文:

```
<!-- Open Graph -->
```

- 压缩后保留: 无

### src/styles/paid.css:179-179
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方解锁页规则已表达
- 风险: 低
- 原文:

```
/* /unlock/ page */
```

- 压缩后保留: 无

### src/components/Pages/ServicesContent.astro:91-91
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方联系区规则已表达
- 风险: 低
- 原文:

```
    /* ---- Contact Section ---- */
```

- 压缩后保留: 无

### src/components/BaseHead/Article.astro:33-33
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 纯标签 HTML 注释；紧随其后的 `article:*` meta 标签已表达
- 风险: 低
- 原文:

```
<!-- Open Graph: Article -->
```

- 压缩后保留: 无

### src/components/BaseHead/Favicon.astro:5-5
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 纯标签 HTML 注释；紧随其后的 favicon link 标签已表达
- 风险: 低
- 原文:

```
<!-- Favicon -->{
```

- 压缩后保留: 无

### src/components/BaseHead/GlobalMeta.astro:15-15
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 纯标签 HTML 注释；紧随其后的全局 meta 标签已表达
- 风险: 低
- 原文:

```
<!-- Global Meta -->
```

- 压缩后保留: 无

### src/components/BaseHead/Robots.astro:11-11
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 纯标签 HTML 注释；紧随其后的 robots meta 标签已表达
- 风险: 低
- 原文:

```
<!-- Browser and search engine related -->
```

- 压缩后保留: 无

### src/components/BaseHead/Twitter.astro:16-16
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 纯标签 HTML 注释；紧随其后的 `twitter:*` meta 标签已表达
- 风险: 低
- 原文:

```
<!-- Twitter Card -->
```

- 压缩后保留: 无
