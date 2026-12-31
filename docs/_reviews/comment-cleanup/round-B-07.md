# Round B-07 · B 层 / src 样式、组件与配置第 4 组（12 文件） · 148f7f8c

- 扫描范围: `src/remark-plugin/remark-github-card.ts`, `src/scripts/anchor-scroll.ts`, `src/styles/global.css`, `src/remark-plugin/remark-encrypted.ts`, `src/components/Display/GameCard.astro`, `src/components/Article/PostNavigation.astro`, `src/components/BaseHead/SeoLinks.astro`, `src/components/Culture/CultureHeatmap.astro`, `src/pages/[locale]/blog/[page].astro`, `src/config/services.ts`, `src/components/Gallery/GalleryFilter.astro`, `src/scripts/umami-counter.ts`
- 结论: P1 27 / P2 0 / P3 0（0 findings：remark-github-card、anchor-scroll、remark-encrypted、GameCard、PostNavigation、CultureHeatmap、blog/[page]、GalleryFilter、umami-counter）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/styles/global.css:1-1
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `@layer` 声明已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/* ---- Cascade Layers ---- */
```

- 压缩后保留: 无

### src/styles/global.css:43-43
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `:focus-visible` 规则已表达
- 风险: 低
- 原文:

```
/* ---- Focus ring ---- */
```

- 压缩后保留: 无

### src/styles/global.css:87-89
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `@media print` 已表达
- 风险: 低
- 原文:

```
/* =========================================
   Print Styles
   ========================================= */
```

- 压缩后保留: 无

### src/styles/global.css:91-91
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后 `header, nav, footer, .reading-progress, .back-to-top { display: none }` 规则
- 风险: 低
- 原文:

```
    /* Hide all non-content elements */
```

- 压缩后保留: 无

### src/styles/global.css:112-112
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的打印全宽规则
- 风险: 低
- 原文:

```
    /* Full-width layout */
```

- 压缩后保留: 无

### src/styles/global.css:124-124
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的黑白打印规则
- 风险: 低
- 原文:

```
    /* Optimize black-and-white printing */
```

- 压缩后保留: 无

### src/styles/global.css:132-132
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的隐藏装饰元素规则
- 风险: 低
- 原文:

```
    /* Remove decorative elements */
```

- 压缩后保留: 无

### src/styles/global.css:141-141
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的 `content: " (" attr(href) ")"` 规则
- 风险: 低
- 原文:

```
    /* Show full URL for links */
```

- 压缩后保留: 无

### src/styles/global.css:148-148
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的内部/空链接隐藏规则
- 风险: 低
- 原文:

```
    /* Hide URL for internal links and empty links */
```

- 压缩后保留: 无

### src/styles/global.css:155-155
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的图片 `max-width` 规则
- 风险: 低
- 原文:

```
    /* Images do not overflow the page */
```

- 压缩后保留: 无

### src/styles/global.css:161-161
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的代码块打印分页规则
- 风险: 低
- 原文:

```
    /* Code blocks do not break across pages */
```

- 压缩后保留: 无

### src/styles/global.css:168-168
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的标题分页规则
- 风险: 低
- 原文:

```
    /* No page break after headings */
```

- 压缩后保留: 无

### src/styles/global.css:178-178
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的内容块分页规则
- 风险: 低
- 原文:

```
    /* Ensure page breaks do not split content */
```

- 压缩后保留: 无

### src/components/BaseHead/SeoLinks.astro:41-41
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: HTML 注释只复述紧随其后的 `<link rel="canonical">`
- 风险: 低
- 原文:

```
<!-- canonical -->
```

- 压缩后保留: 无

### src/components/BaseHead/SeoLinks.astro:44-44
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: HTML 注释只复述紧随其后的 RSS `<link>`
- 风险: 低
- 原文:

```
<!-- RSS -->
```

- 压缩后保留: 无

### src/components/BaseHead/SeoLinks.astro:47-47
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: HTML 注释只复述紧随其后的 Atom `<link>`
- 风险: 低
- 原文:

```
<!-- Atom -->
```

- 压缩后保留: 无

### src/components/BaseHead/SeoLinks.astro:50-50
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: HTML 注释只复述紧随其后的 JSON Feed `<link>`
- 风险: 低
- 原文:

```
<!-- JSON Feed -->
```

- 压缩后保留: 无

### src/components/BaseHead/SeoLinks.astro:53-53
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: HTML 注释只复述紧随其后的分页 `<link>`
- 风险: 低
- 原文:

```
<!-- Pagination navigation -->
```

- 压缩后保留: 无

### src/components/BaseHead/SeoLinks.astro:57-57
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: HTML 注释只复述紧随其后的 hreflang `<link>`；L28-31 的 JSDoc 已说明单语言规则
- 风险: 低
- 原文:

```
<!-- hreflang multilingual annotations -->
```

- 压缩后保留: 无

### src/config/services.ts:1-3
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述类型名 `PricingMode`
- 风险: 低
- 原文:

```
/**
 * Pricing model
 */
```

- 压缩后保留: 无

### src/config/services.ts:6-8
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述类型名 `DeliveryMode`
- 风险: 低
- 原文:

```
/**
 * Delivery method
 */
```

- 压缩后保留: 无

### src/config/services.ts:11-13
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述 interface 名 `ServiceItem`
- 风险: 低
- 原文:

```
/**
 * Service item configuration
 */
```

- 压缩后保留: 无

### src/config/services.ts:25-27
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述导出名 `servicesZh`
- 风险: 低
- 原文:

```
/**
 * Chinese service data
 */
```

- 压缩后保留: 无

### src/config/services.ts:64-66
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述导出名 `servicesEn`
- 风险: 低
- 原文:

```
/**
 * English service data
 */
```

- 压缩后保留: 无

### src/config/services.ts:67-69
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述 interface 名 `ContactInfo`
- 风险: 低
- 原文:

```
/**
 * Contact information configuration
 */
```

- 压缩后保留: 无

### src/config/services.ts:77-79
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述导出名 `contactZh`
- 风险: 低
- 原文:

```
/**
 * Chinese contact information
 */
```

- 压缩后保留: 无

### src/config/services.ts:87-89
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述导出名 `contactEn`
- 风险: 低
- 原文:

```
/**
 * English contact information
 */
```

- 压缩后保留: 无
