# 注释清理：执行计划

- 版本: 1（2026-12-24，commit `f34b17b6`）
- 口径: `.claude/skills/zcblog-orchestration/references/comment-cleanup.md`（唯一真源，本文件不复述分级定义）
- 范围: 全部 496 个口径内文件，共 11,112 行注释 / 81,886 行代码（13.6%）
- 归档落点: `docs/_reviews/comment-cleanup/`（本目录）。`docs/_reviews/**` 已在口径排除项内，且 `export-public.mjs` 与 `verify-*` 都会跳过 `_reviews`，归档不会进入分发物

## 1. 目标与非目标

目标：

- 口径内每个文件都被读过一次，产出分级条目，无遗漏（496 / 496）
- 每条「不必要」的注释在删除前逐字进入本目录归档文件，删除内容可回滚
- 源码里只留 Why、不变量、D-xxxx、第三方约束、a11y/CSP 依据、工具指令、生成标记、测试锚点

非目标：

- 不改技术术语、不改用户可见文案、不改 `rules/**` 与 `docs/DESIGN.md` 契约文本
- 不调视觉或 token 基线，不碰 `docs/surface-token-baseline.json`
- 不把这条流水线塞进「注释清理：每周巡检」自动化（周巡只扫最近 7 天改动）

## 2. 分层与节奏

按文件内纯注释行数分三层，堆量集中在少数文件：

| 层 | 阈值 | 文件数 | 注释行 | 覆盖注释量 |
|---|---|---|---|---|
| A | ≥40 行 | 96 | 6,105 | 55% |
| B | 10–39 行 | 197 | 约 3,000 | 27% |
| C | <10 行 | 203 | 约 2,000 | 18% |

执行顺序：A → B → C。A 层先跑完并复盘一次口径判断，再进入 B/C。

每轮（一次会话）产出上限：30 条。密集文件（如 `src/types/entities.ts` 304 行注释）单文件即可吃满一轮，因此按「条目」而不是按「文件」切轮。

## 3. A 层批次表（96 文件 / 65 批）

| 批次 | 领域 | 文件数 | 注释行 | 文件 |
|---|---|---|---|---|
| A-01 | 1 配置与类型 | 1 | 106 | `src/config/feature.ts` |
| A-02 | 1 配置与类型 | 2 | 85 | `src/config/radio.ts`<br>`src/config/site.ts` |
| A-03 | 1 配置与类型 | 1 | 80 | `src/config/ui.ts` |
| A-04 | 1 配置与类型 | 1 | 304 | `src/types/entities.ts` |
| A-05 | 10 packages | 2 | 112 | `packages/og-image/src/route.ts`<br>`packages/og-image/src/types.ts` |
| A-06 | 10 packages | 2 | 120 | `packages/og-image/test/poster.test.mjs`<br>`packages/tokens/scripts/build-tokens.mjs` |
| A-07 | 11 theme-template | 2 | 119 | `theme-template/src/config/feature.ts`<br>`theme-template/src/config/site.ts` |
| A-08 | 11 theme-template | 1 | 53 | `theme-template/src/config/ui.ts` |
| A-09 | 12 apps | 2 | 121 | `apps/demo/src/config/feature.ts`<br>`apps/demo/src/config/site.ts` |
| A-10 | 12 apps | 1 | 89 | `apps/demo/src/config/ui.ts` |
| A-11 | 2 样式 | 2 | 101 | `packages/tokens/variables.css`<br>`src/styles/article.css` |
| A-12 | 2 样式 | 2 | 90 | `src/styles/base.css`<br>`src/styles/comments.css` |
| A-13 | 2 样式 | 2 | 108 | `src/styles/home.css`<br>`src/styles/pages/albums.css` |
| A-14 | 2 样式 | 1 | 47 | `src/styles/pages/archives.css` |
| A-15 | 2 样式 | 1 | 119 | `src/styles/pages/article.css` |
| A-16 | 2 样式 | 2 | 97 | `src/styles/pages/culture.css`<br>`src/styles/pages/entities.css` |
| A-17 | 2 样式 | 1 | 54 | `src/styles/pages/friends.css` |
| A-18 | 2 样式 | 1 | 92 | `src/styles/pages/home.css` |
| A-19 | 2 样式 | 2 | 105 | `src/styles/pages/music.css`<br>`src/styles/pages/share.css` |
| A-20 | 2 样式 | 2 | 83 | `src/styles/pages/talks.css`<br>`src/styles/redirect.css` |
| A-21 | 2 样式 | 1 | 67 | `src/styles/search-global.css` |
| A-22 | 3 组件 | 2 | 100 | `src/components/Article/Toc.astro`<br>`src/components/Layout/LanguageSwitcher.astro` |
| A-23 | 3 组件 | 1 | 41 | `src/components/Layout/Nav.astro` |
| A-24 | 3 组件 | 1 | 94 | `src/components/UI/Search.astro` |
| A-25 | 3 组件 | 1 | 40 | `src/components/UI/TwikooComment.astro` |
| A-26 | 4 客户端脚本 | 1 | 68 | `src/scripts/annotation-layer.ts` |
| A-27 | 4 客户端脚本 | 1 | 76 | `src/scripts/annotations.ts` |
| A-28 | 4 客户端脚本 | 1 | 66 | `src/scripts/fancybox-album.ts` |
| A-29 | 4 客户端脚本 | 1 | 94 | `src/scripts/quote-card.ts` |
| A-30 | 4 客户端脚本 | 1 | 52 | `src/scripts/share.ts` |
| A-31 | 4 客户端脚本 | 2 | 123 | `src/scripts/site-player.ts`<br>`src/scripts/toc-highlight.ts` |
| A-32 | 5 工具与插件 | 1 | 80 | `src/remark-plugin/rehype-encrypted.ts` |
| A-33 | 5 工具与插件 | 2 | 115 | `src/remark-plugin/remark-asides.ts`<br>`src/utils/encrypt.ts` |
| A-34 | 5 工具与插件 | 1 | 58 | `src/utils/fancybox.ts` |
| A-35 | 5 工具与插件 | 1 | 79 | `src/utils/i18n.ts` |
| A-36 | 5 工具与插件 | 1 | 65 | `src/utils/series.ts` |
| A-37 | 6 src 其他 | 2 | 113 | `src/content.config.ts`<br>`src/pages/culture/index.astro` |
| A-38 | 7 门禁脚本 | 2 | 110 | `scripts/gates/verify-atoms.mjs`<br>`scripts/gates/verify-component-docs.mjs` |
| A-39 | 7 门禁脚本 | 1 | 85 | `scripts/gates/verify-component-inventory.mjs` |
| A-40 | 7 门禁脚本 | 2 | 120 | `scripts/gates/verify-entities.mjs`<br>`scripts/gates/verify-i18n.mjs` |
| A-41 | 7 门禁脚本 | 2 | 120 | `scripts/gates/verify-overlay.mjs`<br>`scripts/gates/verify-package-boundary.mjs` |
| A-42 | 7 门禁脚本 | 2 | 105 | `scripts/gates/verify-surface-tokens.mjs`<br>`scripts/gates/verify-theme-readiness.mjs` |
| A-43 | 8 scripts 其他 | 1 | 51 | `scripts/create-site.mjs` |
| A-44 | 8 scripts 其他 | 1 | 81 | `scripts/export-public.mjs` |
| A-45 | 8 scripts 其他 | 2 | 118 | `scripts/generate-icons.js`<br>`scripts/lib/fetch-status.mjs` |
| A-46 | 8 scripts 其他 | 2 | 125 | `scripts/postbuild/collapse-html-whitespace.mjs`<br>`scripts/probe-radio-empty.mjs` |
| A-47 | 8 scripts 其他 | 2 | 110 | `scripts/report-data-freshness.mjs`<br>`scripts/visual/build-state-baseline.mjs` |
| A-48 | 9 e2e | 2 | 107 | `e2e/annotations-hud.spec.ts`<br>`e2e/comments-provider.spec.ts` |
| A-49 | 9 e2e | 2 | 92 | `e2e/design-atoms.a11y.spec.ts`<br>`e2e/design-component-docs.a11y.spec.ts` |
| A-50 | 9 e2e | 2 | 110 | `e2e/encrypted-unlock.spec.ts`<br>`e2e/export-audit.spec.ts` |
| A-51 | 9 e2e | 2 | 111 | `e2e/lazy-load-toc.spec.ts`<br>`e2e/overlays.spec.ts` |
| A-52 | 9 e2e | 2 | 115 | `e2e/pages-albums-lightbox.spec.ts`<br>`e2e/pages-albums.spec.ts` |
| A-53 | 9 e2e | 1 | 50 | `e2e/pages-archives.spec.ts` |
| A-54 | 9 e2e | 1 | 93 | `e2e/pages-article.spec.ts` |
| A-55 | 9 e2e | 1 | 97 | `e2e/pages-culture.spec.ts` |
| A-56 | 9 e2e | 2 | 101 | `e2e/pages-devices-games.spec.ts`<br>`e2e/pages-friends.spec.ts` |
| A-57 | 9 e2e | 1 | 68 | `e2e/pages-home.spec.ts` |
| A-58 | 9 e2e | 2 | 117 | `e2e/pages-music.spec.ts`<br>`e2e/pages-projects-skills.spec.ts` |
| A-59 | 9 e2e | 1 | 60 | `e2e/pages-radio.spec.ts` |
| A-60 | 9 e2e | 1 | 115 | `e2e/pages-radio.visual.spec.ts` |
| A-61 | 9 e2e | 2 | 126 | `e2e/pages-states.visual.spec.ts`<br>`e2e/pages-talks-donate.spec.ts` |
| A-62 | 9 e2e | 1 | 44 | `e2e/pages-timeline.spec.ts` |
| A-63 | 9 e2e | 1 | 115 | `e2e/pages.visual.spec.ts` |
| A-64 | 9 e2e | 2 | 96 | `e2e/quote-selection.spec.ts`<br>`e2e/series.spec.ts` |
| A-65 | 9 e2e | 1 | 47 | `e2e/share.spec.ts` |

批次边界按领域对齐，使一张清理卡只落一个子系统（口径 §Convert to Cleanup Cards）。

同族合并：`src/config/{feature,ui,site}.ts`、`apps/demo/src/config/*`、`theme-template/src/config/*` 为同一套配置的三份副本（各 40–106 行注释）。A-01 判定一次，A-07 / A-09（对应 `theme-template/**` 与 `apps/demo/**`）按同一结论套用，判定理由不重复产出。

## 4. B / C 层

- B 层 197 文件：12 个文件一轮，只出明确 P1（复述代码）与 P2（重复约束），不逐条讨论；预计 17 轮
- C 层 203 文件：25 个文件一轮，只抓 P1；预计 9 轮
- 两层多数文件会产出 `0 findings`，这类文件在轮次小结里按路径列表记账，不写入归档

## 5. 单条记录与归档格式

每轮一个归档文件：`docs/_reviews/comment-cleanup/round-<批次>-<主题>.md`（如 `round-A-01-config-feature.md`），批次号与第 3 节表格一致，条目格式见同目录 `README.md`。要点：

- 原文逐字粘贴，保留缩进与换行；不改写、不翻译
- 记录判定时的 commit，便于 `git show <sha>:<file>` 复核
- 归档文件先于源码删除写入；两者在同一次清理卡内提交

## 6. 落地路径

巡检（本 bot）只读，产出条目与归档。源码改动走既有流水线：

1. 巡检轮次 → 条目清单 + 归档文件
2. Planner 按子系统拆清理卡（每卡 ≤4 个源文件、只含卡上列出的条目）
3. Builder 只删卡上条目，应用后勾选归档条目状态
4. Gate-runner 至少跑 `pnpm lint`、`pnpm type-check`、`pnpm gates:all`；涉及构建产物时加 `pnpm build:ci`
5. Reviewer 核对：diff 只含注释与内部说明、行为未变、归档条目与删除内容逐字一致

## 7. 验收与风险

验收：口径内 496 文件全部出现在某一轮的扫描范围里；每条删除在归档中可检索到原文；门禁全绿。

已知风险与处置：

- `verify-surface-tokens` 依赖冻结计数：删 CSS 注释若影响计数，当卡停手并上报，不调基线
- `theme-template/` 与 `apps/demo/` 是分发副本：改动需与 `src/config/*` 判定一致，避免三份分歧
- 大文件（`src/types/entities.ts` 304 行注释、`e2e/pages.visual.spec.ts` 115 行）单轮独立处理，不与别的文件混批
