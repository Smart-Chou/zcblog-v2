# Round B-03b · B 层 / scripts 第 3 组中段（6 文件；B-03 按 30 条上限拆分） · 148f7f8c

- 扫描范围: `scripts/release/preflight.mjs`, `scripts/release/verify-registry.mjs`, `scripts/release/verify-workflow.mjs`, `scripts/release/consumer-probe.mjs`, `scripts/release/lib.mjs`, `scripts/release/publish-dry-run.mjs`
- 结论: P1 22 / P2 0 / P3 0（0 findings：publish-dry-run）
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### scripts/release/preflight.mjs:55-55
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方版本/配置检查已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
// ---------------------------------------------------------------- V: Version / Config
```

- 压缩后保留: 无

### scripts/release/preflight.mjs:58-58
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 private 检查与 L59-64 说明已表达
- 风险: 低
- 原文:

```
// ---------------------------------------------------------------- P1: private gate (per publish list)
```

- 压缩后保留: 无

### scripts/release/preflight.mjs:105-105
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 LICENSE / NOTICE 检查已表达
- 风险: 低
- 原文:

```
// ---------------------------------------------------------------- P2: LICENSE / NOTICE
```

- 压缩后保留: 无

### scripts/release/preflight.mjs:135-135
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 npm pack 清单检查与 L188 说明已表达
- 风险: 低
- 原文:

```
// ---------------------------------------------------------------- P3: npm pack list
```

- 压缩后保留: 无

### scripts/release/preflight.mjs:203-203
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方发布禁令检查已表达
- 风险: 低
- 原文:

```
// ---------------------------------------------------------------- P4: publish prohibitions (M4-2/M4-3 findings)
```

- 压缩后保留: 无

### scripts/release/preflight.mjs:280-280
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 publish-plan 检查与 L300 说明已表达
- 风险: 低
- 原文:

```
// ---------------------------------------------------------------- P5: changeset publish-plan (silent no-op gate)
```

- 压缩后保留: 无

### scripts/release/preflight.mjs:338-338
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

### scripts/release/verify-registry.mjs:70-70
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；R1–R8 在文件头 L10-11 与下方行内标记已表达
- 风险: 低
- 原文:

```
// ---- R1..R8: For each pack in the release manifest ----
```

- 压缩后保留: 无

### scripts/release/verify-registry.mjs:209-209
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；R9 语义在该行标题与 L211-213 已表达
- 风险: 低
- 原文:

```
// ---- R9: Off-manifest packs must remain 404 (UI does not publish per D-0120) ----
```

- 压缩后保留: 无

### scripts/release/verify-registry.mjs:227-227
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；R10 语义在该行标题与 L229-232 已表达
- 风险: 低
- 原文:

```
// ---- R10: 0.0.0-stage placeholder read-only check (this card does not delete; unpublish requires PO approval) ----
```

- 压缩后保留: 无

### scripts/release/verify-registry.mjs:265-265
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；R11 在文件头 L13 与 L267 说明已表达
- 风险: 低
- 原文:

```
// ---- R11: 24h clock ----
```

- 压缩后保留: 无

### scripts/release/verify-workflow.mjs:50-50
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；W2–W4 语义在文件头 L7 与下方检查逻辑已表达
- 风险: 低
- 原文:

```
// ---- W2/W3/W4 trigger surface ----
```

- 压缩后保留: 无

### scripts/release/verify-workflow.mjs:93-93
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 job 结构检查已表达
- 风险: 低
- 原文:

```
// ---- W5 job structure ----
```

- 压缩后保留: 无

### scripts/release/verify-workflow.mjs:99-99
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；W6 语义在文件头 L8 与 L110 说明已表达
- 风险: 低
- 原文:

```
// ---- W6 real release gate ----
```

- 压缩后保留: 无

### scripts/release/verify-workflow.mjs:143-143
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；W7 语义在文件头 L9 与下方检查逻辑已表达
- 风险: 低
- 原文:

```
// ---- W7 command consistency ----
```

- 压缩后保留: 无

### scripts/release/verify-workflow.mjs:168-168
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；W8 语义在文件头 L10 与 L191-192 说明已表达
- 风险: 低
- 原文:

```
// ---- W8 no silent failures ----
```

- 压缩后保留: 无

### scripts/release/verify-workflow.mjs:205-205
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方认证检查与 L234 说明已表达
- 风险: 低
- 原文:

```
// ---- W9 auth (Trusted Publishing / OIDC) ----
```

- 压缩后保留: 无

### scripts/release/verify-workflow.mjs:248-248
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 preflight job 检查已表达
- 风险: 低
- 原文:

```
// ---- W10 preflight job substantive steps ----
```

- 压缩后保留: 无

### scripts/release/consumer-probe.mjs:253-253
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方生命周期步骤与文件头 L4-14 已表达
- 风险: 低
- 原文:

```
// ---------------------------------------------------------------- lifecycle
```

- 压缩后保留: 无

### scripts/release/lib.mjs:89-89
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方结果收集函数已表达
- 风险: 低
- 原文:

```
// ---- Result Collection ----
```

- 压缩后保留: 无

### scripts/release/lib.mjs:143-143
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方版本锁步检查已表达
- 风险: 低
- 原文:

```
// ---- Version lockstep / tag consistency (verify-versions and preflight share the same criteria) ----
```

- 压缩后保留: 无

### scripts/release/lib.mjs:215-215
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 npm pack 清单函数与 L219/L236 说明已表达
- 风险: 低
- 原文:

```
// ---- npm pack manifest (does not write to registry, only allows npm to report manifest) ----
```

- 压缩后保留: 无
