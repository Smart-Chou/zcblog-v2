# Round A-03 · 配置与类型 / src/config/ui.ts · 148f7f8c

- 扫描范围: `src/config/ui.ts`
- 结论: P1 17 / P2 0 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/config/ui.ts:1-3
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L109-111 逐字重复；interface 名 `NavLink` 与导出名 `navLinks` 已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/**
 * Main navigation links
 */
```

- 压缩后保留: 无

### src/config/ui.ts:9-11
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题；`categories` 的用途由 L138-140 的 Navbar 说明与消费点覆盖
- 风险: 低
- 原文:

```
/**
 * Navigation bar configuration items
 */
```

- 压缩后保留: 无

### src/config/ui.ts:13-17
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 五行均为字段名直译（url/title/style/target/svg）；`target` 的 `// Goal` 是 target 的误译，无行为约束，实际取值为 `_blank`/`_self`
- 风险: 低
- 原文:

```
    url: string; // Link
    title: string; // Title
    style?: string; // Color style
    target: string; // Goal
    svg: string; // icon
```

- 压缩后保留: 无

### src/config/ui.ts:20-22
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，interface 名 `SocialLinkItem` 已表达
- 风险: 低
- 原文:

```
/**
 * Social links configuration items
 */
```

- 压缩后保留: 无

### src/config/ui.ts:24-27
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 四行均为字段名直译（url/title/style/svg）
- 风险: 低
- 原文:

```
    url: string; // Link
    title: string; // Title
    style: string; // Color style
    svg: string; // icon
```

- 压缩后保留: 无

### src/config/ui.ts:30-32
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L209-211 重复；interface 名 `FriendsPageConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Friend links page configuration
 */
```

- 压缩后保留: 无

### src/config/ui.ts:34-35
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 两行均为字段名直译（title/note）；L36 `friendLinkApplyUrl` 的「leave empty to hide button」行为约束保留
- 风险: 低
- 原文:

```
    title: string; // Title
    note: string; // Description
```

- 压缩后保留: 无

### src/config/ui.ts:46-48
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L220-222 重复；后者含「slot pointers only, content in site data files」约束，保留
- 风险: 低
- 原文:

```
/**
 * Essay page configuration (P-06 injection point)
 */
```

- 压缩后保留: 无

### src/config/ui.ts:77-77
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 字段名 `note` 直译；同块其余字段注释分别给出默认值、路径或格式约束，保留
- 风险: 低
- 原文:

```
    note?: string; // A brief description
```

- 压缩后保留: 无

### src/config/ui.ts:80-82
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L229-234 重复；后者含 i18n label 与二维码文件名的 Why，保留
- 风险: 低
- 原文:

```
/**
 * Donation page configuration (P-07 injection point)
 */
```

- 压缩后保留: 无

### src/config/ui.ts:96-98
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，interface 名 `FooterItem` 已表达
- 风险: 低
- 原文:

```
/**
 * Footer configuration item
 */
```

- 压缩后保留: 无

### src/config/ui.ts:100-101
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 两行均为字段名直译（title/text）；L102 `color` 与 L103 `logo` 说明保留
- 风险: 低
- 原文:

```
    title: string; // Title
    text: string; // Description
```

- 压缩后保留: 无

### src/config/ui.ts:104-106
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 三行均为字段名直译（logoColor/labelColor/url）；实际颜色值均为 CSS token 变量，由 L255-271 数据体现
- 风险: 低
- 原文:

```
    logoColor: string; // Icon color style
    labelColor: string; // Tag background color
    url: string; // Link
```

- 压缩后保留: 无

### src/config/ui.ts:109-111
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L1-3 重复，导出名 `navLinks` 已表达
- 风险: 低
- 原文:

```
/**
 * Main navigation links
 */
```

- 压缩后保留: 无

### src/config/ui.ts:179-181
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L20-22 重复，导出名 `socialLinks` 已表达
- 风险: 低
- 原文:

```
/**
 * Social links configuration
 */
```

- 压缩后保留: 无

### src/config/ui.ts:209-211
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，与 L30-32 重复，导出名 `friendsPage` 已表达；L216 数据槽指针说明保留
- 风险: 低
- 原文:

```
/**
 * Friend links page configuration
 */
```

- 压缩后保留: 无

### src/config/ui.ts:251-253
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a01-config-core-20261229
- 代码事实: 信息性标题，导出名 `footerList` 与类型 `FooterItem[]` 已表达
- 风险: 低
- 原文:

```
/**
 * Footer configuration
 */
```

- 压缩后保留: 无
