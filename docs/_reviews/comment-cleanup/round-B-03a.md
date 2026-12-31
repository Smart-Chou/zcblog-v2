# Round B-03a · B 层 / scripts 第 3 组前半（4 文件；B-03 按 30 条上限拆分） · 148f7f8c

- 扫描范围: `scripts/gates/verify-deploy-artifacts.mjs`, `scripts/release/verify-changeset-loop.mjs`, `scripts/release/verify-consumer-matrix.mjs`, `scripts/gates/verify-atom-docs.mjs`
- 结论: P1 26 / P2 0 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### scripts/gates/verify-deploy-artifacts.mjs:75-75
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方产物基础检查已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
// ────────────────────────────────────────────────────── 0. Artifact basics
```

- 压缩后保留: 无

### scripts/gates/verify-deploy-artifacts.mjs:86-86
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 canonical 注入检查与 L100 说明已表达
- 风险: 低
- 原文:

```
// ────────────────────────────────────────────────────── 1. Canonical domain injection
```

- 压缩后保留: 无

### scripts/gates/verify-deploy-artifacts.mjs:138-138
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方平台配置与重定向能力检查已表达
- 风险: 低
- 原文:

```
// ────────────────────────────────────────────────────── 2. Platform config ↔ redirect capability
```

- 压缩后保留: 无

### scripts/gates/verify-deploy-artifacts.mjs:212-212
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 GH Pages 桩检查已表达
- 风险: 低
- 原文:

```
// ────────────────────────────────────────────────────── 3. GH Pages stub
```

- 压缩后保留: 无

### scripts/gates/verify-deploy-artifacts.mjs:255-255
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方静态重定向检查已表达
- 风险: 低
- 原文:

```
// ────────────────────────────────────────────────────── 4. Static redirects (astro.config.redirects)
```

- 压缩后保留: 无

### scripts/gates/verify-deploy-artifacts.mjs:306-306
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方缓存头检查已表达
- 风险: 低
- 原文:

```
// ────────────────────────────────────────────────────── 5. Cache Headers
```

- 压缩后保留: 无

### scripts/gates/verify-deploy-artifacts.mjs:328-328
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方根路径部署前提检查已表达
- 风险: 低
- 原文:

```
// ────────────────────────────────────────────────────── 6. root-only Premise
```

- 压缩后保留: 无

### scripts/gates/verify-deploy-artifacts.mjs:334-334
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方目标专属契约检查已表达
- 风险: 低
- 原文:

```
// ────────────────────────────────────────────────────── 7. Target-Exclusive Contract
```

- 压缩后保留: 无

### scripts/gates/verify-deploy-artifacts.mjs:394-394
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方汇总输出已表达
- 风险: 低
- 原文:

```
// ────────────────────────────────────────────────────── Summary
```

- 压缩后保留: 无

### scripts/release/verify-changeset-loop.mjs:55-55
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方创建临时 monorepo 逻辑与 L56-59 说明已表达
- 风险: 低
- 原文:

```
    // ---- 1. Create temp monorepo (copy only metadata + package contents, not node_modules) ----
```

- 压缩后保留: 无

### scripts/release/verify-changeset-loop.mjs:130-130
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方添加 changeset 逻辑已表达
- 风险: 低
- 原文:

```
    // ---- 2. Add changeset (only bump one package, fixed group should bring all three) ----
```

- 压缩后保留: 无

### scripts/release/verify-changeset-loop.mjs:139-139
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 status 读取逻辑已表达
- 风险: 低
- 原文:

```
    // ---- 3. status can be read ----
```

- 压缩后保留: 无

### scripts/release/verify-changeset-loop.mjs:149-149
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 version 检查逻辑已表达
- 风险: 低
- 原文:

```
    // ---- 4. version: three packages lockstep to 2.1.1 + CHANGELOG ----
```

- 压缩后保留: 无

### scripts/release/verify-changeset-loop.mjs:174-174
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 pack / publish-plan 检查逻辑已表达
- 风险: 低
- 原文:

```
    // ---- 5. After flipping private: pack produces three tarballs, publish-plan lists three ----
```

- 压缩后保留: 无

### scripts/release/verify-changeset-loop.mjs:225-225
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方真实仓库配置不变检查已表达
- 风险: 低
- 原文:

```
    // ---- 6. Real repo config unchanged (everything done in temp dir does not flow back) ----
```

- 压缩后保留: 无

### scripts/release/verify-consumer-matrix.mjs:51-51
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方 fixture 相关函数与 JSDoc 已表达
- 风险: 低
- 原文:

```
// ---------------------------------------------------------------- fixture
```

- 压缩后保留: 无

### scripts/release/verify-consumer-matrix.mjs:71-71
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方本地 Node 发现函数已表达
- 风险: 低
- 原文:

```
// ---------------------------------------------------------------- local node discovery
```

- 压缩后保留: 无

### scripts/release/verify-consumer-matrix.mjs:151-151
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方外部 cell 合并函数已表达
- 风险: 低
- 原文:

```
// ---------------------------------------------------------------- merge external cells
```

- 压缩后保留: 无

### scripts/release/verify-consumer-matrix.mjs:169-169
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 分隔标题；下方校验与渲染函数已表达
- 风险: 低
- 原文:

```
// ---------------------------------------------------------------- validate + render
```

- 压缩后保留: 无

### scripts/gates/verify-atom-docs.mjs:74-74
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方 token 集合与 L84 JSDoc 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── token set ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-atom-docs.mjs:110-110
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方读取逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── Read doc data ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-atom-docs.mjs:148-148
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；D2 定义在文件头 L11-12，下方检查逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── D2 Field completeness ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-atom-docs.mjs:229-229
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；D3 定义在文件头 L13-14，下方检查逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── D3 Doc page exists and interactive ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-atom-docs.mjs:268-268
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；D4–D7 定义在文件头 L15-18，下方检查逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── D4–D7 Text layer scan ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-atom-docs.mjs:332-332
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；D8 定义在文件头 L19，下方检查逻辑已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── D8 Build artifacts (optional) ───────────────────────── */
```

- 压缩后保留: 无

### scripts/gates/verify-atom-docs.mjs:373-373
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
