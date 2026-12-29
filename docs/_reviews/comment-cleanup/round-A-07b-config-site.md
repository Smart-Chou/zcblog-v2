# Round A-07b · theme-template 配置 / src/config/site.ts（A-07 拆分） · 148f7f8c

- 扫描范围: `theme-template/src/config/site.ts`
- 结论: P1 19 / P2 0 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### theme-template/src/config/site.ts:3-5
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L64-66 逐字重复；L1 模板占位说明保留
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/**
 * Website basic information configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:7-14
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 八行均为字段名直译（title..coverImageAlt）；L15-16 的部署替换与统计用途说明保留
- 风险: 低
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
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:17-17
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 字段名直译；L18 `beian` 的空值隐藏行为保留
- 风险: 低
- 原文:

```
    startYear: string; // Website start year
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:19-19
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 字段名直译；L20-21 的 PWA 默认值说明保留
- 风险: 低
- 原文:

```
    beianURL: string; // ICP filing link
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:24-26
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L85-87 重复；interface 名 `ImageServiceConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Image hosting service configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:29-30
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 字段名直译（randomPath/picPath）；L28 `baseUrl` 空值占位行为保留
- 风险: 低
- 原文:

```
    randomPath: string; // Random image path
    picPath: string; // Specific image path
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:38-40
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L107-109 重复；interface 名 `AuthorConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Author information configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:44-45
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 字段名直译（motto/avatar）；L42-43 对 `type`/`url` 的说明保留
- 风险: 低
- 原文:

```
    motto: string; // Motto used in personal profile
    avatar: string; // Avatar used in personal profile
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:48-50
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L99-101 重复；interface 名 `TwitterConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Meta Twitter configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:56-58
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，interface 名 `PageConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Page configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:60-61
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 字段名直译（title/description）
- 风险: 低
- 原文:

```
    title: string; // Page title
    description: string; // Page description
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:64-66
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L3-5 重复；导出名 `site` 已表达
- 风险: 低
- 原文:

```
/**
 * Basic website information
 */
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:85-87
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L24-26 重复；导出名 `imageService` 已表达
- 风险: 低
- 原文:

```
/**
 * Image hosting service
 */
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:99-101
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L48-50 重复；导出名 `twitter` 已表达
- 风险: 低
- 原文:

```
/**
 * Meta Twitter configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:107-109
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L38-40 重复；导出名 `author` 已表达
- 风险: 低
- 原文:

```
/**
 * Author information
 */
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:117-119
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，只复述导出名 `notFoundPage` 与 `PageConfig` 类型
- 风险: 低
- 原文:

```
/**
 * 404 page configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:125-127
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，只复述导出名 `tagsPage` 与 `PageConfig` 类型
- 风险: 低
- 原文:

```
/**
 * Tag page configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:133-135
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，只复述导出名 `archivesPage` 与 `PageConfig` 类型
- 风险: 低
- 原文:

```
/**
 * Archive page configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/site.ts:141-143
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，只复述导出名 `redirectPage` 与 `PageConfig` 类型
- 风险: 低
- 原文:

```
/**
 * Redirect page configuration
 */
```

- 压缩后保留: 无
