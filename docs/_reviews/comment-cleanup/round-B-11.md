# Round B-11 · B 层 / src 样式、组件与脚本第 8 组（12 文件） · 148f7f8c

- 扫描范围: `src/styles/pages/games.css`, `src/pages/games/index.astro`, `src/remark-plugin/remark-code-blocks.ts`, `src/components/UI/FriendPill.astro`, `src/components/Layout/ShortcutHelp.astro`, `src/components/Pages/TagsIndexContent.astro`, `src/components/Display/DeviceCard.astro`, `src/components/Display/ProjectCard.astro`, `src/components/Layout/Header.astro`, `src/styles/pages/timeline.css`, `src/components/Index/Talk.astro`, `src/components/UI/atom/Alert.astro`
- 结论: P1 21 / P2 0 / P3 0（0 findings：games/index、FriendPill、ShortcutHelp、TagsIndexContent、DeviceCard、ProjectCard、Talk、Alert）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/styles/pages/games.css:20-20
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方分组容器规则已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/* ── Group Container ─────────────────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/games.css:33-33
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方卡片网格规则与 L35-36 说明已表达
- 风险: 低
- 原文:

```
/* ── Card Grid ─────────────────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/games.css:59-59
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方无图横幅规则与 L61-64 说明已表达
- 风险: 低
- 原文:

```
/* ── Card: No-Image Banner ───────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/games.css:106-106
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方卡片主体规则已表达
- 风险: 低
- 原文:

```
/* ── Card: Body ───────────────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/games.css:205-205
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方拓扑图规则与 L313 说明已表达
- 风险: 低
- 原文:

```
/* ── Streaming Topology (Desktop Only) ─────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/games.css:311-311
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `@media` 块已表达
- 风险: 低
- 原文:

```
/* ── Responsive ───────────────────────────────────────────────── */
```

- 压缩后保留: 无

### src/remark-plugin/remark-code-blocks.ts:34-34
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 PlantUML 工具函数已表达
- 风险: 低
- 原文:

```
// ── PlantUML utilities ──
```

- 压缩后保留: 无

### src/remark-plugin/remark-code-blocks.ts:86-86
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方同步处理分支已表达
- 风险: 低
- 原文:

```
            // ── Synchronous processing ──
```

- 压缩后保留: 无

### src/remark-plugin/remark-code-blocks.ts:88-88
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的 `lang === "mermaid"` 分支
- 风险: 低
- 原文:

```
            // Mermaid
```

- 压缩后保留: 无

### src/remark-plugin/remark-code-blocks.ts:95-95
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的 `lang === "markmap"` 分支
- 风险: 低
- 原文:

```
            // Markmap
```

- 压缩后保留: 无

### src/remark-plugin/remark-code-blocks.ts:145-145
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的 `lang === "reveal"` 分支
- 风险: 低
- 原文:

```
            // Reveal.js
```

- 压缩后保留: 无

### src/remark-plugin/remark-code-blocks.ts:167-167
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的 youtube 嵌入分支
- 风险: 低
- 原文:

```
            // YouTube embed
```

- 压缩后保留: 无

### src/remark-plugin/remark-code-blocks.ts:184-184
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的 bilibili 嵌入分支
- 风险: 低
- 原文:

```
            // Bilibili embed
```

- 压缩后保留: 无

### src/remark-plugin/remark-code-blocks.ts:201-201
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的普通代码块折叠分支
- 风险: 低
- 原文:

```
            // Regular code block: apply code folding
```

- 压缩后保留: 无

### src/remark-plugin/remark-code-blocks.ts:208-208
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方异步并行处理分支已表达
- 风险: 低
- 原文:

```
        // ── Async processing: parallel fetch of PlantUML SVG ──
```

- 压缩后保留: 无

### src/components/Layout/Header.astro:320-320
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方工具组选择器已表达
- 风险: 低
- 原文:

```
    /* ---- Tool group: language / theme / avatar ---- */
```

- 压缩后保留: 无

### src/components/Layout/Header.astro:403-403
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `@media` 块已表达
- 风险: 低
- 原文:

```
    /* ---- Breakpoints ---- */
```

- 压缩后保留: 无

### src/styles/pages/timeline.css:24-24
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方年份分组规则已表达
- 风险: 低
- 原文:

```
/* ── Year Grouping ───────────────────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/timeline.css:71-71
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方条目规则与 L80-83 说明已表达
- 风险: 低
- 原文:

```
/* ── Entries ─────────────────────────────────────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/timeline.css:260-260
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方桌面端年份列规则已表达
- 风险: 低
- 原文:

```
/* ── Desktop: year in its own column (aligned with timeline left rail) ─────────────────── */
```

- 压缩后保留: 无

### src/styles/pages/timeline.css:289-289
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方窄屏规则已表达
- 风险: 低
- 原文:

```
/* ── Narrow screen: left track narrows, date and title each occupy one line ─────────────────── */
```

- 压缩后保留: 无
