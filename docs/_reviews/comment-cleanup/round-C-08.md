# Round C-08 · C 层 / 第 8 组（25 文件） · 148f7f8c

- 扫描范围: `src/utils/__tests__/get-posts-with-meta.test.ts`, `src/utils/__tests__/image-utils.test.ts`, `src/utils/__tests__/redirect-utils.test.ts`, `src/utils/__tests__/series-dates.test.ts`, `src/utils/index.ts`, `src/utils/post-meta/calculate-stats.ts`, `src/utils/post-meta/index.ts`, `src/utils/post-meta/read-metadata.ts`, `src/utils/series-dates.ts`, `e2e/article.spec.ts`, `e2e/theme.spec.ts`, `e2e/navigation.spec.ts`, `e2e/lightbox-album.spec.ts`, `e2e/smoke.spec.ts`, `e2e/back-to-top.spec.ts`, `packages/ui/src/index.ts`, `packages/og-image/src/index.ts`, `packages/og-image/scripts/build.mjs`, `packages/ui/src/Badge.astro`, `packages/ui/src/Button.astro`, `theme-template/src/data/entities/albums.ts`, `theme-template/src/data/entities/devices.ts`, `theme-template/src/data/entities/games.ts`, `theme-template/src/data/entities/music.ts`, `theme-template/src/data/entities/projects.ts`
- 结论: P1 3 / P2 0 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### packages/og-image/scripts/build.mjs:43-43
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 只复述紧随其后的入口与类型声明存在性/非空自检代码
- 风险: 低：e2e/ 与 scripts/gates/ 无逐字匹配
- 原文:

```
// Artifact self-check: entry and type declarations must exist and not be empty files.
```

- 压缩后保留: 无

### packages/ui/src/Badge.astro:25-25
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方尺寸变体规则已表达
- 风险: 低
- 原文:

```
    /* Sizes */
```

- 压缩后保留: 无

### packages/ui/src/Badge.astro:39-39
- 分级: P1
- 动作: delete
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 信息性分隔标题；下方颜色变体规则已表达
- 风险: 低
- 原文:

```
    /* Variants */
```

- 压缩后保留: 无
