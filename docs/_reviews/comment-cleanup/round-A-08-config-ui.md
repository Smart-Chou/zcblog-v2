# Round A-08 · theme-template 配置 / src/config/ui.ts · 148f7f8c

- 扫描范围: `theme-template/src/config/ui.ts`
- 结论: P1 22 / P2 0 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### theme-template/src/config/ui.ts:3-5
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L86-88 逐字重复；L1 模板占位说明保留
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/**
 * Main navigation links
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:11-13
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题；`categories` 的 Navbar 用途由 L109-111 说明保留
- 风险: 低
- 原文:

```
/**
 * Navigation bar configuration items
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:15-19
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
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

### theme-template/src/config/ui.ts:22-24
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题；interface 名 `SocialLinkItem` 已表达
- 风险: 低
- 原文:

```
/**
 * Social links configuration items
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:26-29
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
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

### theme-template/src/config/ui.ts:32-34
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L167-169 重复；interface 名 `FriendsPageConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Friend links page configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:36-37
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 字段名直译（title/note）；L38-39 的隐藏行为与数据槽说明保留
- 风险: 低
- 原文:

```
    title: string; // Title
    note: string; // Description
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:42-44
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L178-180 重复；interface 名 `TalksPageConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Notes page configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:51-53
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 只复述 interface 名 `DonateAccountItem`；本副本无 src/config/ui.ts 中的依赖方向说明
- 风险: 低
- 原文:

```
/**
 * Donation payment methods
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:62-62
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 字段名直译；同块其余字段注释给出默认值、路径或格式约束，保留
- 风险: 低
- 原文:

```
    note?: string; // A brief description
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:65-67
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L187-189 重复；interface 名 `DonatePageConfig` 已表达
- 风险: 低
- 原文:

```
/**
 * Donation page configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:73-75
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题；interface 名 `FooterItem` 已表达
- 风险: 低
- 原文:

```
/**
 * Footer configuration item
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:77-78
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 字段名直译（title/text）；L79 `color` 与 L80 `logo` 说明保留
- 风险: 低
- 原文:

```
    title: string; // Title
    text: string; // Description
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:81-83
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 三行均为字段名直译（logoColor/labelColor/url）
- 风险: 低
- 原文:

```
    logoColor: string; // Icon color style
    labelColor: string; // Tag background color
    url: string; // Link
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:86-88
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L3-5 重复；导出名 `navLinks` 已表达
- 风险: 低
- 原文:

```
/**
 * Main navigation links
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:143-145
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L22-24 重复；导出名 `socialLinks` 已表达
- 风险: 低
- 原文:

```
/**
 * Social links configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:167-169
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L32-34 重复；导出名 `friendsPage` 已表达；L173 申请入口说明保留
- 风险: 低
- 原文:

```
/**
 * Friend links page configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:178-180
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L42-44 重复；导出名 `talksPage` 已表达
- 风险: 低
- 原文:

```
/**
 * Notes page configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:187-189
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，与 L65-67 重复；导出名 `donatePage` 已表达
- 风险: 低
- 原文:

```
/**
 * Donation page configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:198-200
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题；导出名 `footerList` 与类型 `FooterItem[]` 已表达
- 风险: 低
- 原文:

```
/**
 * Footer configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:222-224
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，只复述 interface 名 `SidebarItem`
- 风险: 低
- 原文:

```
/**
 * Sidebar navigation configuration item
 */
```

- 压缩后保留: 无

### theme-template/src/config/ui.ts:234-236
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a07-theme-config-20261229
- 代码事实: 信息性标题，只复述导出名 `sidebarConfig` 与类型 `SidebarItem[]`
- 风险: 低
- 原文:

```
/**
 * Sidebar navigation configuration
 */
```

- 压缩后保留: 无
