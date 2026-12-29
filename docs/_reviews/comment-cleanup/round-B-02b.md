# Round B-02b · B 层 / scripts 第 2 组后半（6 文件；B-02 按 30 条上限拆分） · 148f7f8c

- 扫描范围: `scripts/gates/verify-doc-drift.mjs`, `scripts/gates/verify-og.mjs`, `scripts/gates/check-tokens.mjs`, `scripts/theme-sync.mjs`, `scripts/snapshot-theme.mjs`, `scripts/fetch-bangumi.mjs`
- 结论: P1 23 / P2 0 / P3 1（0 findings：theme-sync）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

<!-- P3 见文末；P3 不归档、不改源码 -->

### scripts/gates/verify-doc-drift.mjs:29-29
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方参数常量已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/* ───────────────────────── Parameters ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-doc-drift.mjs:69-69
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方工具函数已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── Tools ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-doc-drift.mjs:85-85
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方解析函数已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── Parse DESIGN.md ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-doc-drift.mjs:174-174
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；D1–D4 定义在文件头 L8-15，下方检查逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── D1–D4 ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-doc-drift.mjs:338-338
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方输出逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── Output ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-og.mjs:50-50
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方工具函数 JSDoc 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── Tools ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-og.mjs:96-96
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；O1–O4 定义在文件头 L10-12，下方检查逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── O1 ~ O4: Artifacts ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-og.mjs:179-179
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；O5 定义在文件头 L13-14，下方检查逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── O5: Package-internal `~/` Aliases ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-og.mjs:206-206
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；O6/O7 定义在文件头 L15-18，下方探针与 L212-215 说明已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── O6 / O7: Behavioral Probes ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-og.mjs:379-379
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方输出逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── Output ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/check-tokens.mjs:53-53
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；G-T1 定义在文件头 L9，下方检查逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── G-T1 Artifact Consistency ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/check-tokens.mjs:93-93
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；G-T3 定义在文件头 L11，下方检查逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── G-T3 Table-Code Consistency ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/check-tokens.mjs:165-165
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；G-T4 定义在文件头 L12，下方检查逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── G-T4 No Palette Leakage ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/check-tokens.mjs:241-241
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；G-S6 定义在文件头 L17，下方检查逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── G-S6 designDoc Parsable ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/check-tokens.mjs:265-265
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方主流程入口已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── Main Flow ───────────────────────── */
```

- 压缩后保留: 无

### scripts/snapshot-theme.mjs:42-42
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方排除规则常量已表达
- 风险: 低
- 原文:

```
// ---------- Exclusion rules (POSIX paths relative to repository root) ----------
```

- 压缩后保留: 无

### scripts/snapshot-theme.mjs:111-111
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 步骤分隔标题；下方复制逻辑已表达
- 风险: 低
- 原文:

```
// ---------- 1) Copy repository tree ----------
```

- 压缩后保留: 无

### scripts/snapshot-theme.mjs:136-136
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 步骤分隔标题；下方 overlay 应用逻辑已表达
- 风险: 低
- 原文:

```
// ---------- 2) Apply theme-template overlay ----------
```

- 压缩后保留: 无

### scripts/snapshot-theme.mjs:153-153
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 步骤分隔标题；下方文本替换逻辑与 L155/L163/L180 说明已表达
- 风险: 低
- 原文:

```
// ---------- 3) Text replacement ----------
```

- 压缩后保留: 无

### scripts/snapshot-theme.mjs:217-217
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 步骤分隔标题；下方去个人化门禁调用已表达
- 风险: 低
- 原文:

```
// ---------- 4) De-personalization gate ----------
```

- 压缩后保留: 无

### scripts/snapshot-theme.mjs:232-232
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方汇总输出已表达
- 风险: 低
- 原文:

```
// ---------- Summary ----------
```

- 压缩后保留: 无

### scripts/fetch-bangumi.mjs:28-28
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方工具函数已表达
- 风险: 低
- 原文:

```
// ── Utility Functions ──
```

- 压缩后保留: 无

### scripts/fetch-bangumi.mjs:86-86
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 `main()` 已表达
- 风险: 低
- 原文:

```
// ── Main Logic ──
```

- 压缩后保留: 无

### scripts/snapshot-theme.mjs:61-70
- 分级: P3
- 动作: update
- 当前事实: EXCLUDED_PATHS 上十条行尾注释与路径整体错位：`README.md` 写 `Local env vars`、`.env` 写 `Personal-repo-only content sync check`、`scripts/check-personalization.mjs` 写 `This script itself`、`scripts/snapshot-theme.mjs` 写 `Build-time generated`、`public/pagefind` 写 `Personal content images`、`public/images` 写 `Personal QR code directory`、`public/qr` 写 `Article covers (personal assets)`、`src/assets/coverimage` 写 `Article fonts (personal assets)`。注释看起来是插入条目后未同步顺延。
- 证据: scripts/snapshot-theme.mjs:61-70 原文；对照排除列表实际路径含义与 L72/L78/L85-86 的其他排除项说明。
- 原文:     "README.md", // Local env vars
    ".env", // Personal-repo-only content sync check
    "scripts/check-content-sync.py", // Personal-repo gate tools (not needed in snapshot)
    "scripts/check-personalization.mjs", // This script itself
    "scripts/snapshot-theme.mjs", // Build-time generated
    "public/pagefind", // Personal content images
    "public/images", // Personal QR code directory
    "public/qr", // Article covers (personal assets)
    "src/assets/coverimage", // Article fonts (personal assets)
    "src/assets/fonts", // Article font (personal asset)
