# Round B-03c · B 层 / scripts 第 3 组后段（2 文件；B-03 按 30 条上限拆分） · 148f7f8c

- 扫描范围: `scripts/release/verify-guards.mjs`, `src/components/BaseHead/SitePlayerCopy.astro`
- 结论: P1 11 / P2 0 / P3 0（0 findings：SitePlayerCopy.astro）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### scripts/release/verify-guards.mjs:40-40
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 G1 负例检查已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
// ---- G1 tag and version mismatch ----
```

- 压缩后保留: 无

### scripts/release/verify-guards.mjs:48-48
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 G2 负例检查已表达
- 风险: 低
- 原文:

```
// ---- G2 version lockstep broken ----
```

- 压缩后保留: 无

### scripts/release/verify-guards.mjs:86-86
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 G3 负例检查已表达
- 风险: 低
- 原文:

```
    // ---- G3 fixed group deleted ----
```

- 压缩后保留: 无

### scripts/release/verify-guards.mjs:101-101
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；G4 语义在下方 G4a–G4g 用例与 L102-103 说明已表达
- 风险: 低
- 原文:

```
// ---- G4 publish manifest (PUBLISH_DIRS) semantics: private in manifest must reject / private outside manifest must allow ----
```

- 压缩后保留: 无

### scripts/release/verify-guards.mjs:116-116
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；G4d–G4g 语义在 L117-120 说明与下方用例已表达
- 风险: 低
- 原文:

```
// ---- G4d‑G4g temporary workspace: publish state (packages in publish manifest private:false + pending changeset) ----
```

- 压缩后保留: 无

### scripts/release/verify-guards.mjs:295-295
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；G4f 语义在该行标题与 L296 说明已表达
- 风险: 低
- 原文:

```
// ---- G4f Package outside manifest flipped to private:false → WARN (suspected mistranslation, must not pass silently) ----
```

- 压缩后保留: 无

### scripts/release/verify-guards.mjs:321-321
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；G4g 语义在该行标题与下方用例已表达
- 风险: 低
- 原文:

```
// ---- G4g off-manifest packs remain private → INFO + D-0120 (not FAIL, not silent) ----
```

- 压缩后保留: 无

### scripts/release/verify-guards.mjs:347-347
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 G5 负例检查已表达
- 风险: 低
- 原文:

```
// ---- G5 workflow contract negative test case ----
```

- 压缩后保留: 无

### scripts/release/verify-guards.mjs:425-425
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 G5h 负例检查已表达
- 风险: 低
- 原文:

```
// ---- G5h tag CI verification two-step workflow contract (deleting a step must turn red) ----
```

- 压缩后保留: 无

### scripts/release/verify-guards.mjs:443-443
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 G6 负例检查已表达
- 风险: 低
- 原文:

```
// ---- In G6 dry-run script every npm publish must carry --dry-run ----
```

- 压缩后保留: 无

### scripts/release/verify-guards.mjs:461-461
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 G7 负例检查已表达
- 风险: 低
- 原文:

```
// ---- G7 tag CI verification offline negative case (only feed local JSON / replica, no network) ----
```

- 压缩后保留: 无
