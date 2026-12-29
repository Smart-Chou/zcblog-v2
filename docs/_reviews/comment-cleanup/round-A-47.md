# Round A-47 · scripts 其他 / scripts/report-data-freshness.mjs, scripts/visual/build-state-baseline.mjs · 148f7f8c

- 扫描范围: `scripts/report-data-freshness.mjs`, `scripts/visual/build-state-baseline.mjs`
- 结论: P1 9 / P2 2 / P3 1
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

<!-- P3 见文末；P3 不归档、不改源码 -->

### scripts/report-data-freshness.mjs:36-36
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方阈值常量与文件头 L13-14 说明已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
// ── Tiered Thresholds (days) ──
```

- 压缩后保留: 无

### scripts/report-data-freshness.mjs:40-40
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 CLI 参数解析已表达
- 风险: 低
- 原文:

```
// ── CLI ──
```

- 压缩后保留: 无

### scripts/report-data-freshness.mjs:53-57
- 分级: P2
- 动作: compress
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: L56 以 `//` 开头重复了 L55 的同一句说明（机器翻译重复行），保留 L54-55 即可
- 风险: 低：压缩后约束不变
- 原文:

```
/**
 * Used to say "skipped because X not configured" even without fetch logs.
 * If script/var names drift, runtime does a source diff and prints drift (no silent staleness).
 * // If scripts/variable names change, a source code comparison is performed at runtime to report any discrepancies (no silent failures).
 */
```

- 压缩后保留: `/**\n * Used to say "skipped because X not configured" even without fetch logs.\n * If script/var names drift, runtime does a source diff and prints drift (no silent staleness).\n */`

### scripts/report-data-freshness.mjs:98-98
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方工具函数 JSDoc 已表达
- 风险: 低
- 原文:

```
// ── Utilities ──
```

- 压缩后保留: 无

### scripts/report-data-freshness.mjs:160-160
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方扫描函数 JSDoc 已表达
- 风险: 低
- 原文:

```
// ── Scan ──
```

- 压缩后保留: 无

### scripts/report-data-freshness.mjs:247-247
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题，与 L273 重复；下方主流程已表达
- 风险: 低
- 原文:

```
/** ── Main flow ── */
```

- 压缩后保留: 无

### scripts/report-data-freshness.mjs:273-273
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题，与 L247 重复；下方主流程已表达
- 风险: 低
- 原文:

```
// ── Main flow ──
```

- 压缩后保留: 无

### scripts/report-data-freshness.mjs:369-370
- 分级: P2
- 动作: compress
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 两行表达同一约束（CI 每次提交刷新 git 时间，失败也可能显示 just now；新鲜度不等于抓取健康度），L369 还夹带无意义的 `D-0181`，保留更准确的 L370
- 风险: 低：压缩后约束不变
- 原文:

```
// CI refreshes D-0181 on every commit, so failures can also show as "just now". Freshness ≠ fetch health.
// CI refreshes git time on every commit, so failures can also show as "just now". Freshness does not indicate fetch health.
```

- 压缩后保留: `// CI refreshes git time on every commit, so failures can also show as "just now". Freshness does not indicate fetch health.`

### scripts/report-data-freshness.mjs:375-375
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方终端输出函数已表达
- 风险: 低
- 原文:

```
// ── Terminal output ──
```

- 压缩后保留: 无

### scripts/report-data-freshness.mjs:464-464
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 step summary 生成函数已表达
- 风险: 低
- 原文:

```
// ── GitHub step summary ──
```

- 压缩后保留: 无

### scripts/visual/build-state-baseline.mjs:109-109
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方按状态构建逻辑与 L142-143/L151-152 说明已表达
- 风险: 低
- 原文:

```
/* ── 2. Per-state build ─────────────────────────────────────────────────────── */
```

- 压缩后保留: 无

### scripts/report-data-freshness.mjs:108
- 分级: P3
- 动作: update-or-delete
- 当前事实: JSDoc 内容 `Days → "168.3 days" / "5.2 hours" ...` 描述的是下方 `fmtSpan(ms)`（L133 有同名 JSDoc），却挂在 `displayWidth(text)` 函数上；`displayWidth` 实际计算字符串显示宽度（东亚宽字符按 2 计）。
- 证据: scripts/report-data-freshness.mjs:108-109 原文与函数签名；对照 L112-124 `displayWidth` 实现、L133-134 `fmtSpan` 的同文 JSDoc。
- 原文: /** Days → "168.3 days" / "5.2 hours" (<1 day uses hours, avoids screen full of 0.x days) */
