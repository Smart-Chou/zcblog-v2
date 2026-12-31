# Round B-13 · B 层 / src 样式、组件与脚本第 10 组（12 文件） · 148f7f8c

- 扫描范围: `src/pages/index.astro`, `src/components/UI/atom/Avatar.astro`, `src/components/Article/AnnotationHud.astro`, `src/components/Pages/FriendsContent.astro`, `src/scripts/annotation-hud.ts`, `src/components/Article/QuoteSelection.astro`, `src/pages/music/index.astro`, `src/remark-plugin/remark-tabs.ts`, `src/components/BaseHead/BaseHead.astro`, `src/styles/markdown-extend.css`, `src/remark-plugin/__tests__/rehype-encrypted.spec.ts`, `src/components/UI/atom/Skeleton.astro`
- 结论: P1 18 / P2 1 / P3 0（0 findings：pages/index、Avatar、AnnotationHud、FriendsContent、remark-tabs、BaseHead、rehype-encrypted.spec、Skeleton）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/scripts/annotation-hud.ts:59-59
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 DOM 查询辅助函数 JSDoc 已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/* ───────────────────────── DOM ───────────────────────── */
```

- 压缩后保留: 无

### src/scripts/annotation-hud.ts:128-128
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方列表渲染函数已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── List ───────────────────────── */
```

- 压缩后保留: 无

### src/scripts/annotation-hud.ts:208-208
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方开关面板函数已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── Toggle ───────────────────────── */
```

- 压缩后保留: 无

### src/scripts/annotation-hud.ts:262-262
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方跳转/删除动作函数已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── Jump / Delete ───────────────────────── */
```

- 压缩后保留: 无

### src/scripts/annotation-hud.ts:325-325
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方事件绑定与行内说明已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── Events ───────────────────────── */
```

- 压缩后保留: 无

### src/components/Article/QuoteSelection.astro:136-136
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方浮动工具栏规则已表达
- 风险: 低
- 原文:

```
    /* ── Floating Toolbar ─────────────────────────────────────────── */
```

- 压缩后保留: 无

### src/components/Article/QuoteSelection.astro:202-202
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方遮罩层规则已表达
- 风险: 低
- 原文:

```
    /* ── Overlay ───────────────────────────────────────────────── */
```

- 压缩后保留: 无

### src/pages/music/index.astro:214-216
- 分级: P2
- 动作: compress
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: L214 与 L215 是同一段说明的两份叠写（L214 在句中截断），L215-216 完整；保留完整版本
- 风险: 低：压缩后约束不变
- 原文:

```
    // Player lazy load: here only ~30 lines wiring, real player (with <audio> creation) on first "Listen" click. List container new node per page change, so listener on list not
    // import() only when "Preview" is clicked. The list container is a new node on every page change, so the listener is attached to the list, not
    // On document — swup's reloadScripts prevents the same listener from stacking up.
```

- 压缩后保留: `// import() only when "Preview" is clicked. The list container is a new node on every page change, so the listener is attached to the list, not` + `// On document — swup's reloadScripts prevents the same listener from stacking up.`

### src/styles/markdown-extend.css:10-10
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方折叠剧透规则已表达
- 风险: 低
- 原文:

```
/* ---- Spoiler ---- */
```

- 压缩后保留: 无

### src/styles/markdown-extend.css:25-25
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方上标/下标规则已表达
- 风险: 低
- 原文:

```
/* ---- Superscript / Subscript ---- */
```

- 压缩后保留: 无

### src/styles/markdown-extend.css:37-37
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方高亮规则已表达
- 风险: 低
- 原文:

```
/* ---- Highlight ---- */
```

- 压缩后保留: 无

### src/styles/markdown-extend.css:49-49
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方响应式视频嵌入规则已表达
- 风险: 低
- 原文:

```
/* ---- Responsive Video Embeds ---- */
```

- 压缩后保留: 无

### src/styles/markdown-extend.css:67-67
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方图片网格规则已表达
- 风险: 低
- 原文:

```
/* ---- Image Gallery Grid ---- */
```

- 压缩后保留: 无

### src/styles/markdown-extend.css:95-95
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 admonition 增强规则已表达
- 风险: 低
- 原文:

```
/* ---- Admonitions Enhancements ---- */
```

- 压缩后保留: 无

### src/styles/markdown-extend.css:112-112
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 GitHub 卡片规则已表达
- 风险: 低
- 原文:

```
/* ---- GitHub repository card ---- */
```

- 压缩后保留: 无

### src/styles/markdown-extend.css:229-229
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方加载骨架规则已表达
- 风险: 低
- 原文:

```
/* Loading skeleton */
```

- 压缩后保留: 无

### src/styles/markdown-extend.css:284-284
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 Mermaid 图规则已表达
- 风险: 低
- 原文:

```
/* ---- Mermaid diagram ---- */
```

- 压缩后保留: 无

### src/styles/markdown-extend.css:298-298
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 PlantUML 图规则已表达
- 风险: 低
- 原文:

```
/* ---- PlantUML diagram ---- */
```

- 压缩后保留: 无

### src/styles/markdown-extend.css:316-316
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 Chart.js 图规则已表达
- 风险: 低
- 原文:

```
/* ---- Chart.js diagram ---- */
```

- 压缩后保留: 无
