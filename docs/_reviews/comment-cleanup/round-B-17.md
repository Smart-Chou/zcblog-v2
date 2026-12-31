# Round B-17 · B 层 / packages 与配置副本第 14 组（5 文件） · 148f7f8c

- 扫描范围: `packages/ui/scripts/build.mjs`, `packages/tokens/test/smoke.test.mjs`, `packages/ui/test/smoke.test.mjs`, `theme-template/src/config/services.ts`, `apps/demo/src/config/services.ts`
- 结论: P1 27 / P2 1 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### packages/ui/scripts/build.mjs:10-11
- 分级: P2
- 动作: compress
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: L11 是 L10 结尾句的重复表述（同一「坏包不会静默发布」结论），保留信息完整的 L10
- 风险: 低：压缩后约束不变
- 原文:

```
// This way `exports` references are all real files, and no entry point is `.ts`—the "installed but import explodes" kind of bad package won't be silently published.
// That kind of bad package won't be silently shipped.
```

- 压缩后保留: `// This way `exports` references are all real files, and no entry point is `.ts`—the "installed but import explodes" kind of bad package won't be silently published.`

### packages/ui/scripts/build.mjs:48-48
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 步骤注释复述紧随其后的 tsc 编译步骤
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
// 2) Barrel files → dist/index.js + dist/index.d.ts
```

- 压缩后保留: 无

### packages/ui/scripts/build.mjs:57-57
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 步骤注释复述紧随其后的导出目标存在性自检
- 风险: 低
- 原文:

```
// 3) Self-verification: every export target in the manifest must exist (exposing mismatched entries before release).
```

- 压缩后保留: 无

### packages/ui/scripts/build.mjs:75-75
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 步骤注释复述紧随其后的 dist 组件存在性检查
- 风险: 低
- 原文:

```
// 4) Barrel files must point to actual components in dist (to prevent tsc from silently stripping.astro files).
```

- 压缩后保留: 无

### packages/tokens/test/smoke.test.mjs:24-24
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L9-12 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 1. exports Shape ───────────────────────── */
```

- 压缩后保留: 无

### packages/tokens/test/smoke.test.mjs:59-59
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L13-14 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 2. Artifact Consistency ───────────────────────── */
```

- 压缩后保留: 无

### packages/tokens/test/smoke.test.mjs:84-84
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L15-16 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 3. Package Shape ───────────────────────── */
```

- 压缩后保留: 无

### packages/ui/test/smoke.test.mjs:26-26
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L9-11 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 1. Release Shape ───────────────────────── */
```

- 压缩后保留: 无

### packages/ui/test/smoke.test.mjs:80-80
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L12 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 2. Component Contract ───────────────────────── */
```

- 压缩后保留: 无

### packages/ui/test/smoke.test.mjs:92-92
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L13 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 3. Documented Limitations (Bare Node Cannot Import)───────────────────────── */
```

- 压缩后保留: 无

### packages/ui/test/smoke.test.mjs:122-122
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L14-15 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 4. Dependency Ownership ───────────────────────── */
```

- 压缩后保留: 无

### packages/ui/test/smoke.test.mjs:136-136
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 编号分隔标题；下方 test 标题与文件头 L16 已表达
- 风险: 低
- 原文:

```
/* ───────────────────────── 5. Release Ready (M5-8)───────────────────────── */
```

- 压缩后保留: 无

### theme-template/src/config/services.ts:3-5
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述类型名 `PricingMode`
- 风险: 低
- 原文:

```
/**
 * Pricing model
 */
```

- 压缩后保留: 无

### theme-template/src/config/services.ts:8-10
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述类型名 `DeliveryMode`
- 风险: 低
- 原文:

```
/**
 * Delivery method
 */
```

- 压缩后保留: 无

### theme-template/src/config/services.ts:13-15
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述 interface 名 `ServiceItem`
- 风险: 低
- 原文:

```
/**
 * Service item configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/services.ts:27-29
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述导出名 `servicesZh`
- 风险: 低
- 原文:

```
/**
 * Chinese service data
 */
```

- 压缩后保留: 无

### theme-template/src/config/services.ts:54-56
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述 interface 名 `ContactInfo`
- 风险: 低
- 原文:

```
/**
 * Contact information configuration
 */
```

- 压缩后保留: 无

### theme-template/src/config/services.ts:64-66
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述导出名 `contactZh`
- 风险: 低
- 原文:

```
/**
 * Chinese contact information
 */
```

- 压缩后保留: 无

### theme-template/src/config/services.ts:74-76
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述导出名 `contactEn`
- 风险: 低
- 原文:

```
/**
 * English contact information
 */
```

- 压缩后保留: 无

### theme-template/src/config/services.ts:84-86
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述导出名 `servicesEn`
- 风险: 低
- 原文:

```
/**
 * English service data
 */
```

- 压缩后保留: 无

### apps/demo/src/config/services.ts:3-5
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述类型名 `PricingMode`
- 风险: 低
- 原文:

```
/**
 * Pricing model
 */
```

- 压缩后保留: 无

### apps/demo/src/config/services.ts:8-10
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述类型名 `DeliveryMode`
- 风险: 低
- 原文:

```
/**
 * Delivery method
 */
```

- 压缩后保留: 无

### apps/demo/src/config/services.ts:13-15
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述 interface 名 `ServiceItem`
- 风险: 低
- 原文:

```
/**
 * Service item configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/services.ts:27-29
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述导出名 `servicesZh`
- 风险: 低
- 原文:

```
/**
 * Chinese service data
 */
```

- 压缩后保留: 无

### apps/demo/src/config/services.ts:54-56
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述导出名 `servicesEn`
- 风险: 低
- 原文:

```
/**
 * English service data
 */
```

- 压缩后保留: 无

### apps/demo/src/config/services.ts:57-59
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述 interface 名 `ContactInfo`
- 风险: 低
- 原文:

```
/**
 * Contact information configuration
 */
```

- 压缩后保留: 无

### apps/demo/src/config/services.ts:67-69
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述导出名 `contactZh`
- 风险: 低
- 原文:

```
/**
 * Chinese contact information
 */
```

- 压缩后保留: 无

### apps/demo/src/config/services.ts:77-79
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: JSDoc 只复述导出名 `contactEn`
- 风险: 低
- 原文:

```
/**
 * English contact information
 */
```

- 压缩后保留: 无
