# Round A-07a · theme-template 配置 / src/config/feature.ts（A-07 拆分：feature.ts 超 30 条上限，与 site.ts 分两轮） · 148f7f8c

- 扫描范围: `theme-template/src/config/feature.ts`
- 结论: P1 30 / P2 0 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### theme-template/src/config/feature.ts:3-5
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 模块标题与 L131-133 逐字重复；interface 名 `FeaturesConfig` 已表达；L1 文件级模板默认说明保留
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/**
 * Website Feature Configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:8-13
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 六行均为字段名直译（PageSize/codeFoldingStartLines/ga/redirect/redirectIncludeClass/redirectExcludeClass）；`ga` 的 `string | false` 已表达开关语义；L7 `lang` 的取值约束（en | zh-CN）保留
- 风险: 低
- 原文:

```
    PageSize: number; // Number of articles on the article page
    codeFoldingStartLines: number; // Starting line number for code folding
    ga: string | false; // Google Analytics integration: provide a GA-ID to enable; false = disabled
    redirect: boolean; // Whether to enable link redirection
    redirectIncludeClass: string[]; // Classes included in link redirection
    redirectExcludeClass: string[]; // Classes excluded from link redirection
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:16-18
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；interface 名 `ViewConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Page View Configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:20-21
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 字段名直译（backtotop/author）
- 风险: 低
- 原文:

```
    backtotop: boolean; // Back to Top
    author: boolean; // Show Author
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:24-26
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；与 L160-162 逐字重复；interface 名 `DonateConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Donation Configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:28-29
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 字段名直译（enable/tip）；L30-32 二维码路径说明与 L33 空值隐藏行为保留
- 风险: 低
- 原文:

```
    enable: boolean; // Whether to enable donation feature
    tip: string; // Donation prompt
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:36-38
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；interface 名 `WalineConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Waline comment feature configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:40-40
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 字段名直译；L41 `serverUrl` 的「required when enabled」约束保留
- 风险: 低
- 原文:

```
    enable: boolean; // Enable
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:42-46
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 五行均为字段名直译（lang/pageSize/reaction/search/whiteList）
- 风险: 低
- 原文:

```
    lang: string; // Comment language
    pageSize: number; // Comment page size
    reaction: string[]; // Enable emoji
    search: boolean; // Enable search
    whiteList: string[]; // Whitelist always enabled
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:49-51
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 只复述类型名 `CommentProvider`；本副本已无 src/config/feature.ts 中的分离原因说明
- 风险: 低
- 原文:

```
/**
 * Comment provider identifier
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:54-56
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 只复述 interface 名 `TwikooConfig`
- 风险: 低
- 原文:

```
/**
 * Twikoo configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:63-65
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 只复述 interface 名 `CommentsConfig`；无额外约束
- 风险: 低
- 原文:

```
/**
 * Comment system routing configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:70-72
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；interface 名 `SearchConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Search feature configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:77-79
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；interface 名 `UmamiConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Umami statistics configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:81-83
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 三行均为字段名直译（enable/umamiBaseUrl/umamiId）；L84 `shareSlug` 空值隐藏行为保留
- 风险: 低
- 原文:

```
    enable: boolean; // Enable
    umamiBaseUrl: string; // Umami server address
    umamiId: string; // Umami website ID
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:92-92
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 字段名直译（limit）；L91 `enable` 的数据缺失隐藏行为保留
- 风险: 低
- 原文:

```
    limit: number; // Number of articles to display on the homepage
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:95-97
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；interface 名 `NoticeConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Notice board configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:109-111
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；interface 名 `WatermarkConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Watermark configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:123-125
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；与 L253-255 逐字重复；interface 名 `ShareConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Article sharing configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:127-127
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 字段名直译（enable）；L128 `sites` 的平台枚举与顺序约束保留
- 风险: 低
- 原文:

```
    enable: boolean; // Enable article sharing
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:131-133
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；与 L3-5 逐字重复；导出名 `config` 与类型 `FeaturesConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Website Feature Configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:144-146
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；导出名 `pageView` 与类型 `ViewConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Blog view configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:152-154
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；导出名 `postView` 与类型 `ViewConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Article page view configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:160-162
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；与 L24-26 逐字重复；导出名 `donate` 与类型 `DonateConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Donation Configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:172-181
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 两个标题都只复述导出名 `comments` / `waline`；L173-175 与 L179-181 之间的代码行保留
- 风险: 低
- 原文:

```
/**
 * Comment system config
 */
export const comments: CommentsConfig = {
    provider: "none",
};

/**
 * Comment system config
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:192-194
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 只复述导出名 `twikoo` 与类型 `TwikooConfig`
- 风险: 低
- 原文:

```
/**
 * Twikoo configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:201-203
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；导出名 `search` 与类型 `SearchConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Search feature configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:208-210
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；导出名 `umami` 与类型 `UmamiConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Statistics configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:227-229
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；导出名 `notice` 与类型 `NoticeConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Notice board configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/feature.ts:253-255
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 分隔性标题；与 L123-125 逐字重复；导出名 `share` 与类型 `ShareConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Article sharing configuration
 */
```

- 压缩后保留: 无
