# Round B-10 · B 层 / src 样式、组件与脚本第 7 组（12 文件） · 148f7f8c

- 扫描范围: `src/scripts/overlay-sheets.ts`, `src/components/UI/FriendApply.astro`, `src/components/Article/PostMeta.astro`, `src/components/Display/SkillGroup.astro`, `src/components/Display/TimelineItem.astro`, `src/scripts/quote-selection.ts`, `src/utils/search-template.js`, `src/pages/albums/[album].astro`, `src/styles/heatmap.css`, `src/styles/components.css`, `src/styles/pages/overlays.css`, `src/components/Pages/TalksContent.astro`
- 结论: P1 18 / P2 0 / P3 0（0 findings：overlay-sheets、FriendApply、SkillGroup、TimelineItem、albums/[album]、heatmap、TalksContent）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/components/Article/PostMeta.astro:41-41
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述下方日期转换辅助函数名与实现；L48 的「>1 天才显示」约束保留
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/** Safely convert to Date for subsequent comparison and formatting */
```

- 压缩后保留: 无

### src/scripts/quote-selection.ts:210-210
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

### src/utils/search-template.js:61-61
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方标题行模板结构已表达
- 风险: 低
- 原文:

```
    // ── Main Title Row: Icon + Link ──
```

- 压缩后保留: 无

### src/utils/search-template.js:76-76
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方摘要与子结果树模板结构已表达
- 风险: 低
- 原文:

```
    // ── Main summary + sub-result tree (wrapper keeps the vertical line continuous) ──
```

- 压缩后保留: 无

### src/utils/search-template.js:123-123
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 document 级点击委托已表达
- 风险: 低
- 原文:

```
// ── Click event delegation ──
```

- 压缩后保留: 无

### src/styles/components.css:13-13
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方容器类规则已表达
- 风险: 低
- 原文:

```
/* ---- Containers ---- */
```

- 压缩后保留: 无

### src/styles/components.css:34-36
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 `.card` 规则已表达
- 风险: 低
- 原文:

```
/* =========================================
   1. Card (Card surfaces)
   ========================================= */
```

- 压缩后保留: 无

### src/styles/components.css:89-89
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方文章列表规则已表达
- 风险: 低
- 原文:

```
/* ---- Posts list ---- */
```

- 压缩后保留: 无

### src/styles/components.css:116-118
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方胶囊规则已表达
- 风险: 低
- 原文:

```
/* =========================================
   2. Capsule (Pills)
   ========================================= */
```

- 压缩后保留: 无

### src/styles/components.css:171-173
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方徽标规则已表达
- 风险: 低
- 原文:

```
/* =========================================
   3. Badge
   ========================================= */
```

- 压缩后保留: 无

### src/styles/components.css:206-208
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方等宽标签规则已表达
- 风险: 低
- 原文:

```
/* =========================================
   4. Mono label
   ========================================= */
```

- 压缩后保留: 无

### src/styles/components.css:228-230
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方文章标题/列表卡片规则已表达
- 风险: 低
- 原文:

```
/* =========================================
   5. Post title / list card
   ========================================= */
```

- 压缩后保留: 无

### src/styles/components.css:299-299
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `@media` 块已表达
- 风险: 低
- 原文:

```
/* ---- Responsive ---- */
```

- 压缩后保留: 无

### src/styles/pages/overlays.css:13-13
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `.ovl` 遮罩与面板规则已表达
- 风险: 低
- 原文:

```
/* ---------- Base: scrim + panel ---------- */
```

- 压缩后保留: 无

### src/styles/pages/overlays.css:127-127
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方移动端媒体查询已表达
- 风险: 低
- 原文:

```
/* ---------- Mobile breakpoint: panel becomes bottom sheet ---------- */
```

- 压缩后保留: 无

### src/styles/pages/overlays.css:141-141
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方搜索弹层规则已表达
- 风险: 低
- 原文:

```
/* ---------- Search spotlight (Pagefind dialog) ---------- */
```

- 压缩后保留: 无

### src/styles/pages/overlays.css:163-163
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方分享面板规则已表达
- 风险: 低
- 原文:

```
/* ---------- Share sheet (PostShare WeChat QR overlay) ---------- */
```

- 压缩后保留: 无

### src/styles/pages/overlays.css:269-269
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方动效规则已表达
- 风险: 低
- 原文:

```
/* ---------- Motion ---------- */
```

- 压缩后保留: 无
