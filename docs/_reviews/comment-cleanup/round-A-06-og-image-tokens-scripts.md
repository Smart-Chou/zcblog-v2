# Round A-06 · packages / og-image poster.test.mjs, tokens build-tokens.mjs · 148f7f8c

- 扫描范围: `packages/og-image/test/poster.test.mjs`, `packages/tokens/scripts/build-tokens.mjs`
- 结论: P1 18 / P2 0 / P3 1
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

<!-- P3 见文末；P3 不归档、不改源码 -->

### packages/og-image/test/poster.test.mjs:38-38
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 信息性分隔标题；下方 `SITE` / `THEME` / `SMOKE_POST` / `GOLDEN` / `LONG_POST` 常量名已表达
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
/* ───────────────────────── FIXED INPUT ───────────────────────── */
```

- 压缩后保留: 无

### packages/og-image/test/poster.test.mjs:82-82
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 信息性分隔标题；下方 `resolveFonts` 函数名已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── Fonts ───────────────────────── */
```

- 压缩后保留: 无

### packages/og-image/test/poster.test.mjs:119-119
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 信息性分隔标题；下方 `test(...)` 标题已说明分组与是否依赖字体
- 风险: 低
- 原文:

```
/* ───────────────────────── 1. Package shape (no fonts required) ───────────────────────── */
```

- 压缩后保留: 无

### packages/og-image/test/poster.test.mjs:141-141
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 信息性分隔标题；下方 `test(...)` 标题已说明分组与是否依赖字体
- 风险: 低
- 原文:

```
/* ───────────────────────── 2. Dimensions and default baseline (fonts required) ───────────────────────── */
```

- 压缩后保留: 无

### packages/og-image/test/poster.test.mjs:186-186
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 信息性分隔标题；下方 `test(...)` 标题已说明像素结构断言
- 风险: 低
- 原文:

```
/* ───────────────────────── 3. Pixel Structure (No Glyph Clipping / No Overflow) ───────────────────────── */
```

- 压缩后保留: 无

### packages/og-image/test/poster.test.mjs:314-314
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 信息性分隔标题；下方 `test(...)` 标题已说明产物与指标
- 风险: 低
- 原文:

```
/* ───────────────────────── 4. Artifacts + Metrics ───────────────────────── */
```

- 压缩后保留: 无

### packages/tokens/scripts/build-tokens.mjs:82-82
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 信息性分隔标题；下方 `sha256` / `md5` / `lineCount` / `orderedSteps` 名称已表达
- 风险: 低
- 原文:

```
/* ─────────────────────────── Tooling ─────────────────────────── */
```

- 压缩后保留: 无

### packages/tokens/scripts/build-tokens.mjs:106-106
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 信息性分隔标题；下方 `loadTokens` / `parseResponsive` / `structureChecks` 名称已表达
- 风险: 低
- 原文:

```
/* ─────────────────────────── Load / Validate ─────────────────────────── */
```

- 压缩后保留: 无

### packages/tokens/scripts/build-tokens.mjs:302-302
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 信息性分隔标题；下方 `renderCss` 名称已表达
- 风险: 低
- 原文:

```
/* ─────────────────────────── Rendering ─────────────────────────── */
```

- 压缩后保留: 无

### packages/tokens/scripts/build-tokens.mjs:324-324
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 步骤编号注释；输出顺序已在文件头 L15-17 与产物生成字符串中说明，下方紧接 palette 段生成代码
- 风险: 低
- 原文:

```
    // 1. palette
```

- 压缩后保留: 无

### packages/tokens/scripts/build-tokens.mjs:338-338
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 步骤编号注释；输出顺序已在文件头 L15-17 与产物生成字符串中说明，下方紧接 primitive 段生成代码
- 风险: 低
- 原文:

```
    // 2. primitive
```

- 压缩后保留: 无

### packages/tokens/scripts/build-tokens.mjs:349-349
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 步骤编号注释；输出顺序已在文件头 L15-17 与产物生成字符串中说明，下方紧接 semantic.light 段生成代码
- 风险: 低
- 原文:

```
    // 3. semantic.light
```

- 压缩后保留: 无

### packages/tokens/scripts/build-tokens.mjs:358-358
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 步骤编号注释；输出顺序已在文件头 L15-17 与产物生成字符串中说明，下方紧接 semantic.dark 段生成代码
- 风险: 低
- 原文:

```
    // 4. semantic.dark
```

- 压缩后保留: 无

### packages/tokens/scripts/build-tokens.mjs:365-365
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 步骤编号注释；输出顺序已在文件头 L15-17 与产物生成字符串中说明，下方紧接 responsive 段生成代码
- 风险: 低
- 原文:

```
    // 5. responsive
```

- 压缩后保留: 无

### packages/tokens/scripts/build-tokens.mjs:388-388
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 信息性分隔标题；下方 `expectedDeclarations` / `declarationCheck` 名称与 JSDoc 已表达
- 风险: 低
- 原文:

```
/* ─────────────────────────── Artifact Self-check ─────────────────────────── */
```

- 压缩后保留: 无

### packages/tokens/scripts/build-tokens.mjs:422-422
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 信息性分隔标题；下方 `designDocCandidates` / `resolveDesignDoc` 名称已表达
- 风险: 低
- 原文:

```
/* ─────────────────────────── designDoc Parsing ─────────────────────────── */
```

- 压缩后保留: 无

### packages/tokens/scripts/build-tokens.mjs:460-460
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 信息性分隔标题；下方 `firstDiff` 名称已表达
- 风险: 低
- 原文:

```
/* ─────────────────────────── Diff Localization ─────────────────────────── */
```

- 压缩后保留: 无

### packages/tokens/scripts/build-tokens.mjs:496-496
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: applied
- 应用: card/comment-cleanup-a05-packages-20261229
- 代码事实: 信息性分隔标题；下方 `USAGE` / `build` 与直接执行分支已表达
- 风险: 低
- 原文:

```
/* ─────────────────────────── CLI ─────────────────────────── */
```

- 压缩后保留: 无

### packages/og-image/test/poster.test.mjs:7-9
- 分级: P3
- 动作: update
- 当前事实: `packages/og-image/package.json` 的 `test` 脚本已是 `node --test test/*.test.mjs`（package.json:34），poster.test.mjs 随包测试一起运行；注释仍称 test 脚本只跑 `test/smoke.test.mjs`、本用例必须单独运行。
- 证据: packages/og-image/test/poster.test.mjs:7-9 原文；对照 packages/og-image/package.json:34 `"test": "node --test test/*.test.mjs"`。
- 原文:  * Note: `package.json`'s `test` script still `node --test test/smoke.test.mjs` (this card forbids changing
 * package.json), so this case must run separately; `pnpm --filter ./packages/og-image test`
 * still only runs smoke (default OG golden baseline on that chain).
