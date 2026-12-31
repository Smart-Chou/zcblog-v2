# Round B-01 · B 层 / scripts 第 1 组（12 文件） · 148f7f8c

- 扫描范围: `scripts/copy-vendor-css.mjs`, `scripts/compute-sri.mjs`, `scripts/fetch-site-stats.mjs`, `scripts/normalize-frontmatter.mjs`, `scripts/release/prepare-next-minor-fixture.mjs`, `scripts/verify-build.mjs`, `scripts/indexnow-submit.mjs`, `scripts/pagefind.mjs`, `scripts/series/backfill-series.mjs`, `scripts/fetch-popular.mjs`, `scripts/paid-codes.mjs`, `scripts/check-personalization.mjs`
- 结论: P1 25 / P2 0 / P3 0（0 findings：copy-vendor-css、normalize-frontmatter、prepare-next-minor-fixture、indexnow-submit、fetch-popular、paid-codes、check-personalization）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### scripts/compute-sri.mjs:9-9
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述下一行对象的 `label: "Chart.js"`
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
    // Chart.js
```

- 压缩后保留: 无

### scripts/compute-sri.mjs:11-11
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述下一行对象的 `label: "D3 v7"`
- 风险: 低
- 原文:

```
    // D3
```

- 压缩后保留: 无

### scripts/compute-sri.mjs:13-13
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述下方两个对象的 `label: "markmap-lib"` / `"markmap-view"`
- 风险: 低
- 原文:

```
    // markmap
```

- 压缩后保留: 无

### scripts/compute-sri.mjs:22-22
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述下方两个对象的 `label: "Reveal.js JS"` / `"Reveal.js CSS"`
- 风险: 低
- 原文:

```
    // Reveal.js
```

- 压缩后保留: 无

### scripts/compute-sri.mjs:25-25
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述下一行对象的 `label: "MathJax"`
- 风险: 低
- 原文:

```
    // MathJax
```

- 压缩后保留: 无

### scripts/compute-sri.mjs:30-30
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述下一行对象的 `label: "Mermaid"`
- 风险: 低
- 原文:

```
    // Mermaid
```

- 压缩后保留: 无

### scripts/compute-sri.mjs:32-32
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述下一行对象的 `label: "KaTeX CSS"`
- 风险: 低
- 原文:

```
    // KaTeX
```

- 压缩后保留: 无

### scripts/fetch-site-stats.mjs:38-38
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 步骤注释复述紧随其后的 share metadata 请求；文件头 L8-10 已列出两步协议
- 风险: 低
- 原文:

```
        // 1) Public share metadata (token + shareId)
```

- 压缩后保留: 无

### scripts/fetch-site-stats.mjs:47-47
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 步骤注释复述紧随其后的 stats 请求；文件头 L8-10 已列出两步协议
- 风险: 低
- 原文:

```
        // 2) All-time aggregated stats (startAt=0 means since the site first had data)
```

- 压缩后保留: 无

### scripts/verify-build.mjs:72-72
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 A1 检查逻辑与文件头 L3 已表达
- 风险: 低
- 原文:

```
// ---------------------------------------------------------------- A1
```

- 压缩后保留: 无

### scripts/verify-build.mjs:92-92
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 A11 检查逻辑与文件头 L3 已表达
- 风险: 低
- 原文:

```
// --------------------------------------------------------------- A11
```

- 压缩后保留: 无

### scripts/verify-build.mjs:101-101
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 A13 检查逻辑与 L39-44 说明已表达
- 风险: 低
- 原文:

```
// --------------------------------------------------------------- A13
```

- 压缩后保留: 无

### scripts/verify-build.mjs:148-148
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 pagefind 产物检查逻辑与文件头 L3 已表达
- 风险: 低
- 原文:

```
// ------------------------------------------------------- pagefind artifacts
```

- 压缩后保留: 无

### scripts/verify-build.mjs:164-164
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 A17 检查逻辑与 L165-167 的 Why 已表达
- 风险: 低
- 原文:

```
// -------------------------------------------------- A17 global style chain integrity
```

- 压缩后保留: 无

### scripts/verify-build.mjs:192-192
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方汇总输出已表达
- 风险: 低
- 原文:

```
// ---------------------------------------------------------------- Summary
```

- 压缩后保留: 无

### scripts/pagefind.mjs:15-15
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 `CONFIG` 常量与文件头 L7 已表达
- 风险: 低
- 原文:

```
// ── Config (keep in sync with src/schemas/pagefind.ts) ──────────────────────────
```

- 压缩后保留: 无

### scripts/pagefind.mjs:28-28
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方工具函数已表达
- 风险: 低
- 原文:

```
// ── Utility Functions ────────────────────────────────────────────────────────────
```

- 压缩后保留: 无

### scripts/pagefind.mjs:37-37
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 `main` 函数已表达
- 风险: 低
- 原文:

```
// ── Main Flow ──────────────────────────────────────────────────────────────
```

- 压缩后保留: 无

### scripts/pagefind.mjs:54-54
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 步骤注释复述紧随其后的 `pagefind.createIndex(...)` 调用
- 风险: 低
- 原文:

```
    // 1. Create index
```

- 压缩后保留: 无

### scripts/pagefind.mjs:69-69
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 步骤注释复述紧随其后的 `index.addDirectory(...)` 调用
- 风险: 低
- 原文:

```
    // 2. Add HTML files
```

- 压缩后保留: 无

### scripts/pagefind.mjs:79-79
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 步骤注释复述紧随其后的 `index.writeFiles(...)` 目标路径
- 风险: 低
- 原文:

```
    // 3. Write to dist/pagefind/
```

- 压缩后保留: 无

### scripts/pagefind.mjs:84-84
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 步骤注释复述紧随其后的复制到 public/pagefind/ 逻辑
- 风险: 低
- 原文:

```
    // 4. Copy to public/pagefind/ (for dev server)
```

- 压缩后保留: 无

### scripts/series/backfill-series.mjs:49-49
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方计划校验逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── Plan validation ───────────────────────── */
```

- 压缩后保留: 无

### scripts/series/backfill-series.mjs:78-78
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 frontmatter 读写函数 JSDoc 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── frontmatter read/write ───────────────────────── */
```

- 压缩后保留: 无

### scripts/series/backfill-series.mjs:145-145
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方执行逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── execution ───────────────────────── */
```

- 压缩后保留: 无
