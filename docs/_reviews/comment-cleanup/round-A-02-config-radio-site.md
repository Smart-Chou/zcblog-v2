# Round A-02 · 配置与类型 / src/config/radio.ts, src/config/site.ts · 148f7f8c

- 扫描范围: `src/config/radio.ts`, `src/config/site.ts`
- 结论: P1 21 / P2 0 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/config/radio.ts:23-23
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 字段名 `name` 已表达；L21 的 id 注释给出真实约束（localStorage/API 稳定键），L25-35 的其余字段注释分别说明展示位置或格式约束
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
    /** Display name. */
```

- 压缩后保留: 无

### src/config/radio.ts:35-35
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: L7-8 文件头已完整说明 `live: true` 的语义（无时长、不可 seek、不渲染进度条）；此处只重复该约束
- 风险: 低：重复约束，文件头保留原文
- 原文:

```
    /** Infinite stream. */
```

- 压缩后保留: 无

### src/config/site.ts:1-3
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L62-64 逐字重复；interface 名 `SiteConfig` 与导出名 `site` 已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/**
 * Website basic information configuration
 */
```

- 压缩后保留: 无

### src/config/site.ts:5-13
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 九行均为字段名直译（title/subtitle/description/keywords/favicon/logo/coverImage/coverImageAlt/url），类型签名已表达；L14 `domains` 的真实约束（redirect allowlist 与 Umami 域名过滤）保留
- 风险: 低：字段名与类型自解释
- 原文:

```
    title: string; // Website title
    subtitle: string; // Website subtitle
    description: string; // Website description
    keywords: string; // Website keywords
    favicon: string; // Website favicon URL
    logo: string; // Website logo
    coverImage: string; // Website cover image
    coverImageAlt: string; // Website cover image alt text
    url: string; // Website URL
```

- 压缩后保留: 无

### src/config/site.ts:15-15
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 字段名直译；消费点见 `src/utils/site-meta.ts` 等站点头部元数据生成
- 风险: 低
- 原文:

```
    startYear: string; // Website start year
```

- 压缩后保留: 无

### src/config/site.ts:17-17
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 字段名直译；L16 `beian` 的政策依据（Chinese site policy）保留
- 风险: 低
- 原文:

```
    beianURL: string; // ICP filing link
```

- 压缩后保留: 无

### src/config/site.ts:22-24
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L85-87 逐字重复；interface 名 `ImageServiceConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Image hosting service configuration
 */
```

- 压缩后保留: 无

### src/config/site.ts:26-28
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 三行均为字段名直译（baseUrl/randomPath/picPath）；L29-33 的 Cloudflare Transform 约束与默认值保留
- 风险: 低
- 原文:

```
    baseUrl: string; // Image hosting base URL
    randomPath: string; // Random image path
    picPath: string; // Specific image path
```

- 压缩后保留: 无

### src/config/site.ts:36-38
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L106-108 逐字重复；interface 名 `AuthorConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Author information configuration
 */
```

- 压缩后保留: 无

### src/config/site.ts:42-43
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 两行均为字段名直译（motto/avatar）；L40-41 对 `type`/`url` 的说明保留
- 风险: 低
- 原文:

```
    motto: string; // Motto used in personal profile
    avatar: string; // Avatar used in personal profile
```

- 压缩后保留: 无

### src/config/site.ts:46-48
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L98-100 逐字重复；interface 名 `TwitterConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Meta Twitter configuration
 */
```

- 压缩后保留: 无

### src/config/site.ts:54-56
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，interface 名 `PageConfig` 已表达；各页面导出（L119/L127/L135/L143）的标题注释同样只复述导出名
- 风险: 低
- 原文:

```
/**
 * Page configuration
 */
```

- 压缩后保留: 无

### src/config/site.ts:58-59
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 两行均为字段名直译（title/description）
- 风险: 低
- 原文:

```
    title: string; // Page title
    description: string; // Page description
```

- 压缩后保留: 无

### src/config/site.ts:62-64
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L1-3 重复，导出名 `site` 已表达
- 风险: 低
- 原文:

```
/**
 * Basic website information
 */
```

- 压缩后保留: 无

### src/config/site.ts:85-87
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L22-24 重复，导出名 `imageService` 已表达
- 风险: 低
- 原文:

```
/**
 * Image hosting service
 */
```

- 压缩后保留: 无

### src/config/site.ts:98-100
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L46-48 重复，导出名 `twitter` 已表达
- 风险: 低
- 原文:

```
/**
 * Meta Twitter configuration
 */
```

- 压缩后保留: 无

### src/config/site.ts:106-108
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L36-38 重复，导出名 `author` 已表达
- 风险: 低
- 原文:

```
/**
 * Author information
 */
```

- 压缩后保留: 无

### src/config/site.ts:116-118
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，只复述导出名 `notFoundPage` 与 `PageConfig` 类型
- 风险: 低
- 原文:

```
/**
 * 404 page configuration
 */
```

- 压缩后保留: 无

### src/config/site.ts:124-126
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，只复述导出名 `tagsPage` 与 `PageConfig` 类型
- 风险: 低
- 原文:

```
/**
 * Tag page configuration
 */
```

- 压缩后保留: 无

### src/config/site.ts:132-134
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，只复述导出名 `archivesPage` 与 `PageConfig` 类型
- 风险: 低
- 原文:

```
/**
 * Archive page configuration
 */
```

- 压缩后保留: 无

### src/config/site.ts:140-142
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，只复述导出名 `redirectPage` 与 `PageConfig` 类型
- 风险: 低
- 原文:

```
/**
 * Redirect page configuration
 */
```

- 压缩后保留: 无
