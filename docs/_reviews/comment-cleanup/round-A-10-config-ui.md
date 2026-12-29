# Round A-10 · apps/demo 配置 / src/config/ui.ts · 148f7f8c

- 扫描范围: `apps/demo/src/config/ui.ts`
- 结论: P1 19 / P2 0 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### apps/demo/src/config/ui.ts:3-5
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 信息性标题，与 L111-113 逐字重复；L1 overlay 说明保留
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/**
 * Main navigation links
 */
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:11-13
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 信息性标题；`categories` 的 Navbar 用途由 L140-142 说明保留
- 风险: 低
- 原文:

```
/**
 * Navigation bar configuration items
 */
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:15-19
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 五行均为字段名直译（url/title/style/target/svg）；`target` 的 `// Goal` 为误译，无行为约束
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

### apps/demo/src/config/ui.ts:22-24
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 信息性标题；interface 名 `SocialLinkItem` 已表达
- 风险: 低
- 原文:

```
/**
 * Social links configuration items
 */
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:26-29
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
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

### apps/demo/src/config/ui.ts:32-34
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 信息性标题，与 L211-213 重复；interface 名 `FriendsPageConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Friend links page configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:36-37
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 字段名直译（title/note）；L38 隐藏行为与 L39-44 数据槽契约保留
- 风险: 低
- 原文:

```
    title: string; // Title
    note: string; // Description
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:48-50
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 信息性标题，与 L222-224 重复；后者含内容不放进配置的约束，保留
- 风险: 低
- 原文:

```
/**
 * Essay page configuration (P-06 injection point)
 */
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:79-79
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 字段名直译；同块其余字段注释给出默认值、路径或格式约束，保留
- 风险: 低
- 原文:

```
    note?: string; // A brief description
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:82-84
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 信息性标题，与 L231-238 重复；后者含 i18n label、二维码文件名与 demo 限制的 Why，保留
- 风险: 低
- 原文:

```
/**
 * Donation page configuration (P-07 injection point)
 */
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:98-100
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 信息性标题；interface 名 `FooterItem` 已表达
- 风险: 低
- 原文:

```
/**
 * Footer configuration item
 */
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:102-103
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 字段名直译（title/text）；L104 `color` 与 L105 `logo` 说明保留
- 风险: 低
- 原文:

```
    title: string; // Title
    text: string; // Description
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:106-108
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 三行均为字段名直译（logoColor/labelColor/url）
- 风险: 低
- 原文:

```
    logoColor: string; // Icon color style
    labelColor: string; // Tag background color
    url: string; // Link
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:111-113
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 信息性标题，与 L3-5 重复；导出名 `navLinks` 已表达；L117-129 的 M2/M8-4 决策引用保留
- 风险: 低
- 原文:

```
/**
 * Main navigation links
 */
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:181-183
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 信息性标题，与 L22-24 重复；导出名 `socialLinks` 已表达
- 风险: 低
- 原文:

```
/**
 * Social links configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:211-213
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 信息性标题，与 L32-34 重复；导出名 `friendsPage` 已表达；L218 数据槽指针说明保留
- 风险: 低
- 原文:

```
/**
 * Friend links page configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:247-249
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 信息性标题；导出名 `footerList` 与类型 `FooterItem[]` 已表达
- 风险: 低
- 原文:

```
/**
 * Footer configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:271-273
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 信息性标题，只复述 interface 名 `SidebarItem`
- 风险: 低
- 原文:

```
/**
 * Sidebar navigation configuration item
 */
```

- 压缩后保留: 无

### apps/demo/src/config/ui.ts:283-285
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a09-demo-config-20261229
- 代码事实: 信息性标题，只复述导出名 `sidebarConfig` 与类型 `SidebarItem[]`
- 风险: 低
- 原文:

```
/**
 * Sidebar navigation configuration
 */
```

- 压缩后保留: 无
