# Round A-09a · apps/demo 配置 / src/config/feature.ts（A-09 拆分：feature.ts 与 site.ts 分两轮） · 148f7f8c

- 扫描范围: `apps/demo/src/config/feature.ts`
- 结论: P1 26 / P2 0 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### apps/demo/src/config/feature.ts:3-5
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 模块标题与 L136-138 逐字重复；interface 名 `FeaturesConfig` 已表达；L1 示例 overlay 说明保留
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/**
 * Website Feature Configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:8-13
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 六行均为字段名直译（PageSize/codeFoldingStartLines/ga/redirect/redirectIncludeClass/redirectExcludeClass）；L7 `lang` 取值约束保留
- 风险: 低
- 原文:

```
    PageSize: number; // Number of articles on the article page
    codeFoldingStartLines: number; // Starting line number for code folding
    ga: string | false; // If you want to integrate with Google Analytics, just enter your GA-ID here
    redirect: boolean; // Whether to enable link redirection
    redirectIncludeClass: string[]; // Classes included in link redirection
    redirectExcludeClass: string[]; // Classes excluded from link redirection
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:16-18
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；interface 名 `ViewConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Page View Configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:20-21
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 字段名直译（backtotop/author）
- 风险: 低
- 原文:

```
    backtotop: boolean; // Back to Top
    author: boolean; // Show Author
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:24-26
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；与 L165-167 逐字重复；interface 名 `DonateConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Donation Configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:28-29
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 字段名直译（enable/tip）；L30-32 二维码路径说明保留（其与路径取值的矛盾已在 A-01 P3 报告）
- 风险: 低
- 原文:

```
    enable: boolean; // Whether to enable donation feature
    tip: string; // Donation prompt
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:33-33
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 字段名直译（paypalUrl）
- 风险: 低
- 原文:

```
    paypalUrl: string; // PayPal donation address
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:36-38
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；interface 名 `WalineConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Waline comment feature configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:40-46
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 七行均为字段名直译（enable/serverUrl/lang/pageSize/reaction/search/whiteList），与 A-01 对 src/config/feature.ts 的结论一致
- 风险: 低
- 原文:

```
    enable: boolean; // Enable
    serverUrl: string; // Comment server address
    lang: string; // Comment language
    pageSize: number; // Comment page size
    reaction: string[]; // Enable emoji
    search: boolean; // Enable search
    whiteList: string[]; // Whitelist always enabled
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:58-60
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 只复述 interface 名 `CommentsConfig`；本副本无 src/config/feature.ts 中的 Why 段落
- 风险: 低
- 原文:

```
/**
 * Comment system routing configuration.
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:75-77
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；interface 名 `SearchConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Search feature configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:82-84
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；interface 名 `UmamiConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Umami statistics configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:86-88
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 三行均为字段名直译（enable/umamiBaseUrl/umamiId）；L89 `shareSlug` 空值隐藏行为保留
- 风险: 低
- 原文:

```
    enable: boolean; // Enable
    umamiBaseUrl: string; // Umami server address
    umamiId: string; // Umami website ID
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:97-97
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 字段名直译（limit）；L96 `enable` 的数据缺失隐藏行为保留
- 风险: 低
- 原文:

```
    limit: number; // Number of articles to display on the homepage
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:100-102
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；interface 名 `NoticeConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Notice board configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:114-116
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；interface 名 `WatermarkConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Watermark configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:128-130
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；与 L255-257 逐字重复；interface 名 `ShareConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Article sharing configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:132-132
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 字段名直译（enable）；L133 `sites` 的平台枚举与顺序约束保留
- 风险: 低
- 原文:

```
    enable: boolean; // Enable article sharing
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:136-138
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；与 L3-5 逐字重复；导出名 `config` 与类型 `FeaturesConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Website Feature Configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:149-151
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；导出名 `pageView` 与类型 `ViewConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Blog view configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:157-159
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；导出名 `postView` 与类型 `ViewConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Article page view configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:165-167
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；与 L24-26 逐字重复；导出名 `donate` 与类型 `DonateConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Donation Configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:208-210
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；导出名 `search` 与类型 `SearchConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Search feature configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:215-217
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；导出名 `umami` 与类型 `UmamiConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Statistics configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:225-227
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；导出名 `popular` 与类型 `PopularConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Popular articles configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/feature.ts:255-257
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 分隔性标题；与 L128-130 逐字重复；导出名 `share` 与类型 `ShareConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Article sharing configuration
 */
```

- 压缩后保留: 无
