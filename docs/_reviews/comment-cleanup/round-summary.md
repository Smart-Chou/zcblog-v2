# 全仓注释清理基线：扫描汇总

- 扫描 commit: `148f7f8c`（2026-12-28，当前 HEAD；基线密度表基于 `f34b17b6`）
- 口径: `.claude/skills/zcblog-orchestration/references/comment-cleanup.md`
- 范围: 496 文件（A 层 96 / B 层 197 / C 层 203）
- 归档文件: 97 个 `round-*.md`（A 67 / B 21 / C 9；超 30 条的批次拆 `a`/`b`/`c`，0 findings 轮次也落盘记账）
- 条目合计: 1128 条（P1 1121 / P2 7），全部已逐字归档；P3 6 条只报不改
- 说明: 基线后 `src/pages/en/**` 已随英文单语言切换删除（26 个），当前树不存在，在对应 C 层轮次中记账、无归档条目

## 分层结果

| 层 | 文件 | 轮次文件 | 说明 |
|---|---|---|---|
| A（≥40 注释行） | 96 | 67 | A-01～A-65；A-07/A-09 各拆 a/b |
| B（10–39 行） | 197 | 21 | B-01～B-17；B-02/B-03/B-16 拆分 |
| C（<10 行） | 203 | 9 | C-01～C-09；只抓 P1，26 个已删除文件记账 |

## P3 待确认（源码未动）

1. A-01 · `src/config/feature.ts:28-30` — 二维码注释称图片放 `public` 目录，实际配置值为 `../assets/qr/...`
2. A-04 · `src/types/entities.ts:128` — 注释写 `category` 上限「≤24px」，校验实际按字符数（`CATEGORY_MAX = 24`、`value.length <= max`）
3. A-06 · `packages/og-image/test/poster.test.mjs:7-9` — 注释称 `package.json` test 只跑 `smoke.test.mjs`，实际已为 `node --test test/*.test.mjs`
4. A-20 · `src/styles/redirect.css:731` — 标题称 reduced-motion 只关「呼吸点」，但呼吸动画早已改为静态实心点
5. A-47 · `scripts/report-data-freshness.mjs:108` — `fmtSpan` 的 JSDoc 被挂在 `displayWidth` 上
6. B-02b · `scripts/snapshot-theme.mjs:61-70` — `EXCLUDED_PATHS` 行尾注释与路径整体错位

## 基线后删除的文件（26）

`src/pages/en/` 下全部 26 个页面与 feed 路由：`index.astro`、`culture/index.astro`、`projects/index.astro`、`albums/index.astro`、`albums/[album].astro`、`devices/index.astro`、`music/index.astro`、`skills/index.astro`、`timeline/index.astro`、`games/index.astro`、`talks/index.astro`、`friends/index.astro`、`radio/index.astro`、`services/index.astro`、`tags/index.astro`、`tags/[tag].astro`、`donate/index.astro`、`archives/index.astro`、`series/[...slug].astro`、`rss.xml.ts`、`atom.xml.ts`、`feed.json.ts`、`article/[...article].astro`、`blog/[page].astro`、`bangumi/index.astro`、`douban/index.astro`。

## 后续

P1/P2 条目由 Planner 按子系统拆清理卡、Builder 应用后回填归档状态（`archived → applied`）；P3 交 Manager 决定是否上 needs-you。
