# Round A-01 · 配置与类型 / src/config/feature.ts · f34b17b6

- 扫描范围: `src/config/feature.ts`
- 结论: P1 26 / P2 1 / P3 1
- 工作区: 有 31 个与本轮无关的已修改文件（其他 agent 的改动），本轮未触碰

## 条目

<!-- P3 见文末；P3 不归档、不改源码 -->

### src/config/feature.ts:1-3
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 模块标题与 L152 的 `export const config` 注释逐字重复；interface 名 `FeaturesConfig` 已表达同一信息
- 风险: 低：无测试或门禁逐字匹配该文本（已用 rg 在 e2e/、scripts/gates/ 检索为空）
- 原文:

```
/**
 * Website Feature Configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:6-7
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: L6 与 L7 都是字段名直译；`PageSize` 的实际消费点是 `src/utils/blog-paths.ts:35` 与 `src/components/BaseHead/SeoLinks.astro:65`
- 风险: 低
- 原文:

```
    PageSize: number; // Number of articles on the article page
    codeFoldingStartLines: number; // Starting line number for code folding
```

- 压缩后保留: 无

### src/config/feature.ts:8-8
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 字段的联合类型 `string | false` 已表达「填 GA-ID 或 false 关闭」；文字为用法叮嘱，无约束
- 风险: 低
- 原文:

```
    ga: string | false; // If you want to integrate with Google Analytics, just enter your GA-ID here
```

- 压缩后保留: 无

### src/config/feature.ts:9-11
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 三个字段名 `redirect` / `redirectIncludeClass` / `redirectExcludeClass` 自解释；消费点 `src/scripts/redirect-handler.ts`
- 风险: 低
- 原文:

```
    redirect: boolean; // Whether to enable link redirection
    redirectIncludeClass: string[]; // Classes included in link redirection
    redirectExcludeClass: string[]; // Classes excluded from link redirection
```

- 压缩后保留: 无

### src/config/feature.ts:14-16
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 分隔性标题，interface 名 `ViewConfig` 已表达；同类标题在 L173 再次出现
- 风险: 低
- 原文:

```
/**
 * Page View Configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:18-19
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: L18/L19 是字段名直译（`backtotop`、`author`）；e2e/pages-article.spec.ts:436-482 中的 "Back to Top" 出现在测试标题与分节，不匹配本行原文
- 风险: 低：已确认测试锚点为 e2e 自身文本
- 原文:

```
    backtotop: boolean; // Back to Top
    author: boolean; // Show Author
```

- 压缩后保留: 无

### src/config/feature.ts:22-24
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 与 L181-183 逐字重复；interface 名 `DonateConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Donation Configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:26-27
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 字段名直译（`enable`、`tip`）
- 风险: 低
- 原文:

```
    enable: boolean; // Whether to enable donation feature
    tip: string; // Donation prompt
```

- 压缩后保留: 无

### src/config/feature.ts:31-32
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 字段名直译（`paypalUrl`）
- 风险: 低
- 原文:

```
    paypalUrl: string; // PayPal donation address
}
```

- 压缩后保留: 无

### src/config/feature.ts:34-36
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: interface 名 `WalineConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Waline comment feature configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:38-44
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 七行均为字段名直译；`whiteList` 的「always enabled」语义由消费点 `src/components/UI/WalineComment.astro` 决定，注释未给出约束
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

### src/config/feature.ts:82-86
- 分级: P2
- 动作: compress
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 设计动因已在 L47-57 的 `CommentProvider` 注释中完整说明，此处只是指针
- 风险: 低：压缩后保留同一指针，不丢信息
- 原文:

```
/**
 * Comment system routing configuration.
 *
 * Reason for separation from `WalineConfig` see comment `CommentProvider` above.
 */
```

- 压缩后保留: `/** Provider 与 `WalineConfig` 分离的原因见上方 `CommentProvider` 注释。 */`

### src/config/feature.ts:91-93
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 与 L233-235 逐字重复；interface 名 `SearchConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Search feature configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:98-100
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: interface 名 `UmamiConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Umami statistics configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:102-104
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 三行为字段名直译；L105 `shareSlug` 的「留空则隐藏页脚」是真实行为约束，保留不动
- 风险: 低
- 原文:

```
    enable: boolean; // Enable
    umamiBaseUrl: string; // Umami server address
    umamiId: string; // Umami website ID
```

- 压缩后保留: 无

### src/config/feature.ts:113-113
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 字段名直译（`limit`）；L112 `enable` 的「数据缺失时自动隐藏」是真实行为，保留不动
- 风险: 低
- 原文:

```
    limit: number; // Number of articles to display on the homepage
```

- 压缩后保留: 无

### src/config/feature.ts:116-118
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: interface 名 `NoticeConfig` 已表达；L123-127 五个字段注释各含真实行为（path 匹配、localStorage key、storage 类型、确认按钮），全部保留
- 风险: 低
- 原文:

```
/**
 * Notice board configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:130-132
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: interface 名 `WatermarkConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Watermark configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:144-146
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 与 L280-282 逐字重复；interface 名 `ShareConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Article sharing configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:148-148
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 字段名直译（`enable`）；L149 `sites` 列出可选平台与顺序，属真实信息，保留不动
- 风险: 低
- 原文:

```
    enable: boolean; // Enable article sharing
```

- 压缩后保留: 无

### src/config/feature.ts:152-154
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 与 L1-3 逐字重复的模块标题；const 名 `config` 与其类型标注已表达
- 风险: 低
- 原文:

```
/**
 * Website Feature Configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:165-167
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 分隔性标题；const 名 `pageView` 与该类型 `ViewConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Blog view configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:173-175
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 分隔性标题；const 名 `postView` 已表达
- 风险: 低
- 原文:

```
/**
 * Article page view configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:181-183
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 与 L22-24 逐字重复；const 名 `donate` 与该类型 `DonateConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Donation Configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:233-235
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 与 L91-93 逐字重复；const 名 `search` 已表达
- 风险: 低
- 原文:

```
/**
 * Search feature configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:240-242
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 分隔性标题；const 名 `umami` 与该类型 `UmamiConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Statistics configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:250-252
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 分隔性标题；const 名 `popular` 已表达；数据来源说明在 L108-110 的 interface 注释中，保留不动
- 风险: 低
- 原文:

```
/**
 * Popular articles configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:280-282
- 分级: P1
- 动作: delete
- 原 commit: `f34b17b6`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 与 L144-146 逐字重复；const 名 `share` 已表达
- 风险: 低
- 原文:

```
/**
 * Article sharing configuration
 */
```

- 压缩后保留: 无

### src/config/feature.ts:28-30
- 分级: P3
- 动作: 更新描述（交 Manager 决定是否开卡）
- 当前事实: 注释称二维码图片「should be placed in the public directory」，实际读的是 `src/assets/qr/`：`src/components/UI/Donate.astro:15` 用 `import.meta.glob("~/assets/qr/*", { eager: true })` 按文件名匹配，配置值为 `"../assets/qr/wechat-pay.png"` 等（feature.ts:187-189）。`public/` 下没有 qr 目录。
- 证据: src/components/UI/Donate.astro:15、:20-28；src/config/feature.ts:187-189；`ls public/` 无 qr 目录但仍保留 `src/assets/qr/{wechat-pay.png,alipay.jpg,paypal.png}`
- 原文: wechatQRCode: string; // WeChat QR code image URL, image URL should be placed in the public directory
