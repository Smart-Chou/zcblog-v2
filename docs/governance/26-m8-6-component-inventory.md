# 26 · M8-6 共享组件与 token 盘点（地基卡输入）

> 卡片：`t_df1498a2` · 角色：blog-design · 日期：2026-11-09
> 输入基线：`zcblog-v2/docs/DESIGN.md` **v1.1.0**（2624 行）+ `packages/tokens/tokens.json` **1.1.0**（340 行，accent-500 已按 D-0148 落为 `#A6331B`）+ `blog2.0/_design/stitch-v2/selection.md`（M6-0，677 行）
> 本文只出**盘点 + 范围 + 规格要点**；不写页面代码、不改 `DESIGN.md` / `tokens.json` / 任何 `.astro`。
> 仓库现状（实测）：`main` = `b8baa9f`；`docs/` 下无 M8 计划文件，M8-6 的唯一计划出处是 `25-stitch-v2-plan.md` §3（M8-6 行）。

---

## 0. 一页结论

1. **6 页的颜色层已经合规**：`entities(.css/-b)`、`culture`、`talks`、`donate`、`tags` 六份页面样式 **0 hex / 0 rgb() / 0 hsl()**（唯一命中是文件头那句「本文件 0 hex / rgb() / hsl()」注释），颜色全部走 v1.1 语义键（去重实测 **23 个键**，见 §10.C1）。地基卡**不需要动 palette/semantic**。
2. **真正的重复不在卡片，在页头与状态**：页头有 **4 套类名、5 页复用**；小标题 3 套 4 页；元信息 chip 4 套 4 页；空态 4 份、错误态 3 份。这四类才是地基卡的靶子。
3. **卡片壳不用新建**：`UI/atom/Card.astro` 已实现 §5.6.5（border + radius-lg + hover shadow-3 + focus-within + reduced-motion），全站有 **7 个真实消费方**（`Index/Popular`、`Index/Friends`、`Article/RelatedPosts`、`Pages/FriendsContent`、`pages/index`、`pages/en/index`、`pages/[locale]/index`）+ 3 处文档/注册引用。5 页的卡只需**改用 Card**，不需要新组件。
4. **地基卡最小必要 = 3 个组件**：`PageHero`（molecule）、`SectionHead`（atom）、`DataState`（molecule，含 empty/error 两态）。其余 8 项被判定「不做」，理由逐条列在 §6.2（0 复用、或页内 6 行 CSS 比一个组件 + 4 份文档更便宜）。
5. **新增组件会改 P9 分母**：`verify-component-inventory.mjs` 把 `atom=10 / molecule=2 / total=47` 冻结，新增 3 个组件 → `atom=11 / molecule=4 / total=50`，**必须走 decision-log**（门禁脚本注释原文：「改这里 = 改 P9 的口径，必须走 decision-log」）。这是地基卡的第一颗钉子，必须先钉。
6. **现存 `PageHeader` / `EmptyState` 不能复用**：它们是 v0.9 遗留，消费 `--color-title` / `--color-text` / `--color-muted`（这些名字只在 `packages/tokens/variables.css` 里，不在 tokens.json），字号 `2rem`/`1.25rem`、`padding: 4rem`、空态用 emoji `📭` —— 全部不在 v1.1 阶梯上。`DataState` 是**取代**它，不是改造它。

---

## 1. 基线与假设

| 基线项 | 采用值 | 出处 |
|---|---|---|
| 设计系统真源 | DESIGN.md v1.1.0 | `zcblog-v2/docs/DESIGN.md:1` |
| token 真源 | tokens.json 1.1.0（palette 43 键 / semantic 52 键 light=dark 键集 / primitive 是全量度） | `packages/tokens/tokens.json:1-4` |
| 生成物 | `packages/tokens/tokens.css`（274 行，**未分层**），页面经 `src/styles/tokens/tokens.css` 软链按路由 import | `packages/tokens/tokens.css:1-9` |
| 强调色 | `accent-500 #A6331B` / dark `accent-400 #E05D43`（D-0148） | `tokens.json:114-119` |
| 内容宽度 | `--layout-content 1200` / `--layout-content-wide 1140` / `--layout-article 780` | `tokens.json:325-327` |
| 断点（闭集 6 个） | 450 / 640 / 768 / 1024 / 1280 / 1440（§3.10，N7 禁止第 7 个数字） | `DESIGN.md:599-620` |
| 卡粒度规则 | 叶卡 ≤4 源文件 / ≤300 行 / 25 min / 60 iter（D-0149、D-0152） | `decision-log.md:2043-2052, 2073-2078` |
| 组件分母 | atom 10 + molecule 2 + ui 23 + layout 1 + page-organism 11 = 47 | `docs/component-inventory.json:5-12`、`scripts/gates/verify-component-inventory.mjs:61` |
| M6-0 逐页主方案 | games=`gaming_hub_2`+`gaming_hub_1`；culture=`blog_3`+`mobile_culture_hub`；talks=`talks_blinko_1`+`talks_blinko_2`；donate=`donate_supporters_2`+`_1`；series=`series_collections_1`+`_2` | `selection.md:79-84` |

**假设（未产出或未拍板处的处理方式，全部可推翻）**

| # | 假设 | 依据 / 影响 |
|---|---|---|
| A1 | 任务里的「M3E token 体系」= 现行 `DESIGN.md §3` + `tokens.json`。M3E 只是骨架标签，实际取值是 Stitch 基线；全仓 `M3E` 只出现 1 次（`DESIGN.md:2360`，讲强调色沿革） | 不另立第二套 token；本文件出现的每个 token 名都能在 `tokens.json` 里解析（§10 给命令） |
| A2 | 6 页**不依赖 M8-1 的 schema v2**。v2 只给 projects/devices/skills 加可选字段，这 6 页的实体契约（game / culture 三源 / talk / donator / series）不变 | 页卡可与 M8-1 并行；若 PM 决定把 `category?` 也铺到这 6 页，需重开本文件 |
| A3 | M8-0（`t_9079ba85`）因无合法音频源 BLOCKED（D-0153），只卡 M8-4；本文件不涉及音频/CSP | 地基卡依赖写「M8-1 完成」，不写 M8-0 |
| A4 | 「移动页」= 5 个内容页的 390px 形态 + Stitch 唯一一张内容页移动稿 `mobile_culture_hub`。`mobile_home` / `mobile_article_detail` / `mobile_albums_gallery` 分属 M6-2 / M6-3 / M8-3，本卡只做交叉检查不重做 | `ls screens \| grep mobile` 实测只有 4 张移动稿（§10.C3）；selection.md 给 games/talks/donate/series 的「移动版」其实是桌面稿的另一张变体，不是移动稿 |
| A5 | 视觉基线扩容由 QA 决定（本文件只报告影响面） | 现状 `pages.visual` 的 7 页里有 `/culture/`，没有 games/talks/donate/series（§10.C4） |

---

## 2. 6 页现状实测

| 页 | 路由 | 页面入口（行数） | 样式文件（行数） | 窄屏断点 | 数据三态 | 视觉基线 |
|---|---|---|---|---|---|---|
| 游戏 | `/games/`、`/en/games/` | `src/pages/games/index.astro`（219） | `entities.css`(707) + `entities-b.css`(432) | 768 / 450 | ok / empty / error（`PUBLIC_GAMES_STATE`） | 无 |
| 文化 | `/culture/`、`/en/culture/` | `src/pages/culture/index.astro`（336） | `entities.css` + `culture.css`(272) + `entities-b.css` | **仅 `min-width:1024`，无 max-width 断点** | ok / empty（`PUBLIC_CULTURE_STATE`）；缺来源则整卡不渲染（无 error 态） | **有**（culture，6 张/平台） |
| 随笔 | `/talks/`、`/en/talks/` | `talks/index.astro`(21) → `Pages/TalksContent.astro`(228) | `talks.css`(354) | 768 / 450 | ok / empty / error（`PUBLIC_TALKS_STATE`） | 无 |
| 赞助 | `/donate/`、`/en/donate/` | `donate/index.astro`(40) → `Pages/DonateContent.astro`(254) | `donate.css`(283) | 768 / 450，**无 `prefers-reduced-motion`** | ok / empty / error / 未开放 / 无收款方式（5 态） | 无 |
| 系列 | `/series/`、`/series/<slug>/`、`/en/series/...` | `series/[...slug].astro`(95) → `Series/SeriesHub`(62) + `SeriesPosts`(69) | **`tags.css`(558，与 `/tags/` 共用)** | 1024 / 768 / 450，但**不覆盖 `.series-*`** | **无空态**：零系列 = 零路由（D-0145） | 无 |
| 移动页 | 上述 5 页 @390 | — | 同上 | 同上 | 同上 | culture 已有 375 档基线 |

**共性事实**：6 页全静态构建、**0 客户端数据请求**，因此**没有加载态**（无 Skeleton、无 spinner、无 loading 分支）；页面 JS 只有 BaseLayout 的公共脚本。

---

## 3. 逐页组件梳理

标记含义：★=跨页重复结构（候选抽取）　◆=已存在可复用组件　○=页内私有

### 3.1 游戏 `/games/`

```
BaseLayout
└ <article.entities.entities--games data-games-*>
  ├ <header.entities-hero>                       ★页头：kicker(h1::before 48px accent 短尺) + h1 + lede + chip×1..4
  ├ <p.entities-notice>                          ○降级提示（entry-dropped 时出现）
  ├ <div.game-sections>
  │ └ <section.entities-section> ×N(在玩/已通关/待玩/搁置，固定顺序)
  │   ├ <div.entities-section__head>             ★小标题 + meta
  │   └ <ol.game-grid><li><GameCard/></li>       ◆卡壳 ○卡内容（序号/平台/年份/五星/评价/时长）
  └ 错误态 <div.entities-state> Alert + hint      ★错误态（Alert ◆ + mono 原因码）
    空态  <div.entities-state--empty> icon+title+text  ★空态
```
组件：`BaseLayout`、`Icon`◆、`Alert`◆、`GameCard`○（86 行，0 数据、0 样式块）。

### 3.2 文化 `/culture/`

```
<article.entities--culture>
├ <header.entities-hero>                          ★页头（与游戏同一套类名）
├ <section.entities-section>
│ ├ <div.entities-section__head>                  ★小标题 + meta
│ ├ <CultureGrid> → <CultureCard/> ×2..3          ◆容器 ○卡（01 序号 / 来源 kicker / 标题+箭头 / 说明 / dl 统计 / 分类构成 ul）
│ └ <p.culture-note>                              ○口径说明
└ 空态 <div.entities-state--empty>                 ★空态
```
组件：`Icon`◆、`CultureGrid`○、`CultureCard`○（99 行）。**无 error 态**（缺实体 = 不渲染，是本页的产品判据）。
复用 `entities.css` 的页头与 section 头 → **改页头会同时改游戏页**。

### 3.3 随笔 `/talks/`

```
<TalksContent>
├ <article.talks data-talks-*>
│ ├ <header.talks-hero>                        ★页头（kicker/title/lede/chip×3/来源外链）
│ ├ <section.talks-section> 时间线
│ │ ├ <div.talks-section__head>                ★小标题 + meta（"最新在上"）
│ │ └ <div.talks-track><span.talks-rail>      ○1px 竖轨（真实元素，非 ::before）
│ │   └ <ol.talks-timeline><li.talks-entry>     ○日期列 8rem + 卡片
│ │     └ <EssayItem/>                         ◆卡片（组件内 scoped style）
│ └ <section.talks-section> 话题
│   └ <ul.talks-topics><Tag tone=neutral size=sm>◆
└ 错误态 <div.talks-state> Alert+hint            ★错误态
  空态  <div.talks-state--empty>                 ★空态
+ <WalineComment/>                               ◆评论（talks + donate 共用）
```

### 3.4 赞助 `/donate/`

```
<DonateContent>
├ <article.donations data-donate-*>
│ ├ <header.donations-hero>                    ★页头（chip×3：支持者/累计金额/方式数）
│ ├ <section.donations-section> 收款方式
│ │ ├ <div.donations-section__head>            ★小标题 + meta
│ │ ├ Alert(未开放 / 无方式)                    ◆
│ │ └ <ul.donations-methods><QrCard/>          ◆（1/6 页，不做）
│ ├ <section.donations-section> 名单
│ │ ├ <div.donations-section__head>            ★
│ │ ├ <DonatorsList/>                          ◆
│ │ └ 错误态 Alert+hint                        ★错误态
│ ├ 空态 <div.donations-state--empty>          ★空态
│ └ <section.donations-thanks>                 ○收尾块（radius-xl = 弹窗档，见 §5.1）
+ <WalineComment/>                              ◆
```

### 3.5 系列 `/series/`

```
SeriesHub（索引）
├ <header.tags-hero>                            ★页头（借用 tags.css，无底部分隔线）
└ <ul.series-list><li.series-item>              ○列表项（链接 + 条数 + 最新日期）
SeriesPosts（单个系列）
├ <header.tag-detail__hero>                     ★页头变体（带"← 返回"Link◆）
├ <ol.series-posts><li.series-step>             ★序号 01（accent 色）+ TagsPostCard◆
└ <Author/>                                    ◆
```
**本页没有自己的样式文件**：`.series-*` 全部写在 `tags.css`（文件头自注「M5-12，未在本卡范围内」）→ 动 series 视觉 = 动 `/tags/`。这是地基卡必须尊重的共享边界（§9 R3）。

### 3.6 移动页（390px）

| 页 | 现状 | Stitch 稿 | 判定 |
|---|---|---|---|
| culture | 无窄屏断点，靠 `auto-fill` 自然塌成 1 列 | `mobile_culture_hub`：番剧/书架/电影/音乐 四段 snap 轮播 | **M8-6 内唯一有真移动稿的页**；四段轮播属页卡，不进地基卡 |
| games | 768 / 450 两条，卡在 450 内边距收 space-5→space-4 | 无移动稿，用 `gaming_hub_1` | 页卡 |
| talks | 768（时间轴 8rem 列塌成单列）/ 450 | 无移动稿，用 `talks_blinko_2` | 页卡 |
| donate | 768（methods 单列）/ 450 | 无移动稿，用 `donate_supporters_1` | 页卡 |
| series | 无 `.series-*` 专属断点（flex column 天然单列） | 无移动稿，用 `series_collections_2` | 页卡 |

---

## 4. 组件清单与分类结论（主表）

> 「复用页数」只统计 M8-6 的 6 页；`/tags/`、`/projects/` 等旁证在备注里。

| # | 结构件 | 复用页 | 页数 | 现有实现（证据） | 分类 | 去向 |
|---|---|---|---|---|---|---|
| 1 | **页头 Hero**（kicker + h1 + lede + meta chips + 可选底部分隔线） | 游戏 / 文化 / 随笔 / 赞助 / 系列 | **5** | 4 套类名：`.entities-hero`(entities.css:39)、`.talks-hero`(talks.css:38)、`.donations-hero`(donate.css:34)、`.tags-hero`(tags.css:45) | **新建** `PageHero` | 地基卡 |
| 2 | **小标题 SectionHead**（h2 + 右侧 meta + 可选 action） | 游戏 / 文化 / 随笔 / 赞助 | **4** | `.entities-section`/`__head`(entities.css:116/123)、`.talks-section`/`__head`(talks.css:140/147)、`.donations-section`/`__head`(donate.css:110/117) | **新建** `SectionHead` | 地基卡 |
| 3 | **空态 DataState(empty)** | 游戏 / 文化 / 随笔 / 赞助 | **4** | 4 份自绘：`entities-state--empty`(entities.css:616)、`talks-state--empty`(talks.css:275)、`donations-state--empty`(donate.css:220) + 文化复用 entities | **新建** `DataState` | 地基卡 |
| 4 | **错误态 DataState(error)**（Alert + mono 原因码） | 游戏 / 随笔 / 赞助 | **3** | `Alert`◆ + 各页 hint：entities.css:650、talks.css:309、donate.css:254 | **同上一个组件** | 地基卡 |
| 5 | **元信息 chip**（Icon + 文本，胶囊） | 游戏 / 文化 / 随笔 / 赞助 | **4** | `.entities-chip`(entities.css:92)、`.talks-chip`(talks.css:91)、`.donations-chip`(donate.css:87)；系列用 `.tags-meta` | **新建但不成组件**：作为 `PageHero` 的 `meta[]` 内部标记 | 地基卡（内含） |
| 6 | **列表卡壳**（纸面边界 + hover/focus 层级） | 游戏 / 文化 / 随笔 / 赞助 / 系列 | **5** | `UI/atom/Card.astro`（§5.6.5，10 处在用：Index/Popular、Friends、RelatedPosts、index 三页…） | **复用**（不改 atom，见 §5.2 D5 的反例） | 页卡 |
| 7 | **序号 01**（mono + tabular-nums） | 游戏 / 文化 / 系列 | **3** | `.game-card__index`(entities-b.css:266，fg-muted)、`.culture-card__index`(culture.css:70，fg-muted)、`.series-step__marker`(tags.css:454，fg-**link**) | **不做**（见 O3：每页 6 行 CSS < 一个组件 + 4 份文档） | 页卡 |
| 8 | 页壳（`width:100%` + `max-width: layout-content` + 纵向节奏 + `min-inline-size:0`） | 游戏 / 文化 / 随笔 / 赞助 / 系列 | 5 | 5 份复制，靠 `:has(> .content > .entities/.talks/.donations/.series-hub)` 选中 | **不做**（O1） | 页卡 |
| 9 | 分页 Pagination | — | **0** | 6 页都不分页（数据量小、系列零路由即零页） | **不做**（O4） | — |
| 10 | 骨架/加载态 Skeleton | — | **0** | 全静态构建，0 客户端取数 | **不做**（O5） | — |
| 11 | 话题/标签云 | 随笔 | 1 | `Tag`◆（DESIGN 明确「计数徽标 → 静态 neutral Tag」§5.6.3） | **复用** | 页卡 |
| 12 | 时间轴轨道 + 日期列 | 随笔 | 1 | `.talks-track/.talks-rail/.talks-entry__day`（8rem 列宽） | **不做**（O7） | 页卡 |
| 13 | 赞助位（收款二维码/名单） | 赞助 | 1 | `QrCard`◆/`DonatorsList`◆（component-inventory 里 status=pending） | **不做**（O6） | 页卡 |
| 14 | 文章列表卡 | 系列（+`/tags/<tag>/`） | 1 | `Article/TagsPostCard.astro`◆ | **复用** | 页卡 |
| 15 | 评论 | 随笔 / 赞助 | 2 | `WalineComment`◆（懒加载） | **复用，不动** | — |
| 16 | Alert / Icon / Link | 3 / 4 / 1 | — | `UI/atom/*`◆ | **复用** | — |

**分类汇总**：新建 3（PageHero、SectionHead、DataState）· 复用 5（Card、Tag、Alert、Icon、WalineComment/TagsPostCard）· 不做 8（页壳、序号、分页、骨架、话题云、时间轴、赞助位、以及「为单页扩 atom prop」）。

---

## 5. 与 DESIGN.md token 的偏差

### 5.1 逐页偏差表（间距 / 字号 / 颜色 / 圆角 / 阴影 / 栅格）

| 页 | 间距 | 字号阶梯 | 颜色 | 圆角 | 阴影 | 栅格 | 结论 |
|---|---|---|---|---|---|---|---|
| 游戏 | 全 `--space-*`，页容器 gap space-10 / padding-block space-6→16 | **h1 = `clamp(text-3xl, 4.5vw, text-4xl)`**（entities.css:70）→ §3.5.4 要求 h1 = `text-4xl` 定值 | 全 v1.1 语义键（0 hex）✓ | 卡 `radius-lg`（§3.7 与 §5.6.5 互相矛盾，见 D9） | 卡无阴影，hover 只换描边；与 Card atom hover=shadow-3 不一致 | `auto-fill minmax(min(100%,28rem),1fr)`（entities-b.css:35）→ 列数无断点契约 | 复用 PageHero 修字号；卡改用 Card |
| 文化 | 同上 | **`font-size: var(--space-6)` / `var(--space-8)`**（culture.css:144、243）→ 用间距 token 当字号，硬违规 | ✓ | 卡 `radius-lg`；stat 块 `radius-lg` | hover `--shadow-2`（culture.css:58）→ §3.8 卡片 hover 应为 `shadow-3` | `auto-fill 30rem`（entities.css:154）；**0 个窄屏断点** | 字号 2 处必修；hover 阴影必改 |
| 随笔 | 全 token ✓ | h1 clamp 4.5vw（talks.css:69） | ✓ | 卡 `radius-lg` | 无 | 时间轴 `grid-template-columns: 8rem minmax(0,1fr)`（talks.css:217）→ 8rem 不在 token 集 | clamp 由 PageHero 收口；8rem 留给页卡 |
| 赞助 | 全 token ✓ | h1 clamp 4.5vw（donate.css:65） | ✓ | 收尾块 `radius-xl`（donate.css:175）→ §3.7 的 xl 是弹窗/抽屉档，用在静态内容块属越档 | 无 | `auto-fit minmax(15rem,1fr)`（donate.css:159）→ 第三个 min 值 | 补 reduced-motion；收尾块降 `lg` |
| 系列 | 全 token ✓（页容器 gap space-8，比其余页小一档） | h1 clamp **4.4vw**（tags.css:69）→ 与其余 4 页 4.5vw 不同斜率 | ✓ | 依赖 TagsPostCard | 无 | 详情页 `flex column`（天然单列） | clamp 由 PageHero 收口；页容器 gap 是否统一到 space-10 由页卡定 |
| 移动页 | 随各页 | 随各页 | 随各页 | 随各页 | 随各页 | 只有 culture 无断点 | 见 §3.6 |

### 5.2 跨页共性偏差（每条都带可核对位置）

| # | 偏差 | 证据 | 与 DESIGN.md 的冲突 | 处置 |
|---|---|---|---|---|
| D1 | **h1 三个斜率**：4.5vw（4 页）/ 4.4vw（系列 + 归档）/ 4.6vw（首页） | `entities.css:70`、`talks.css:69`、`donate.css:65`、`tags.css:69`、`archives.css:58`、`home.css:66` | §3.5.4 h1 = `--text-4xl` 700/tight/tight；§3.5.2 只有 display 明确「不用 clamp」，§3.6 明确否决流体化 | **地基卡收口**：PageHero 内 ≥768 用 `text-4xl`、<768 用 `text-3xl`，走 `@media` 不用 `vw` |
| D2 | 用间距 token 当字号 | `culture.css:144` `font-size: var(--space-6)`；`:243` `var(--space-8)` | §3.6 规定 space 只用于 padding/margin/gap；§3.5.2 字号只能取 text 档 | 改 `--text-2xl` / `--text-3xl`（值恰好相等，纯语义修正，像素不变） |
| D3 | 文化页无任何 `max-width` 断点 | `grep '@media (max-width' culture.css` = 0（其余 5 份各 2–3 条） | §3.10 的 md(768) 是「单列断点」契约 | 文化页卡补齐 768/450；地基卡不承担 |
| D4 | 赞助页缺 `prefers-reduced-motion` | `donate.css` 0 处；entities/entities-b/culture/talks/tags 各 1 处 | §3.9 硬规则 3 | 赞助页卡补齐；若 DataState/Card 已内建归零，则页卡只需覆盖自有过渡 |
| D5 | 卡片 hover 两套语言 | culture `shadow-2`（culture.css:58）vs Card atom `shadow-3`（Card.astro:interactive） | §3.8「`shadow-3` = 卡片 hover」 | 统一到 Card atom（页卡迁移时自然修好） |
| D6 | 2px 顶边 | `entities-b.css:60`（device）、`culture.css:45`（culture card）`border-block-start: 2px solid border-strong` | §3.8 Border Ground Rule：抬升面 = **1px** `border-subtle` + 一级阴影 | 页卡改 1px；若坚持 2px 需登记 §6.2 例外表 |
| D7 | 栅格 min 值三套 + 一个非 token 列宽 | `30rem`（entities.css:154）、`28rem`（entities-b.css:35）、`15rem`（donate.css:159）、`8rem`（talks.css:217） | §3.10 只有断点、没有列数契约；§3.6 尺寸只能取阶梯 | **地基卡只写契约不写代码**：1 列 ≤768 / 2 列 769–1279 / 3 列 ≥1280（卡 ≥1280 用 3 列由页卡各自实现）；`8rem` 改 `--space-*` 组合或保留并登记 |
| D8 | 空态/错误态 4 份复制，且旧组件不可用 | 见 §4 第 3、4 行；`PageHeader.astro`/`EmptyState.astro` 用 `--color-title`(variables.css:73)、`--color-text`、`--color-muted`、`--content-width-max`，字号 `2rem`/`1.25rem`，`padding: 4rem`，emoji `📭` | tokens.json 无这些名字 → 只有 legacy 别名层提供；v1.1 阶梯无 2rem/4rem | **地基卡新建 DataState**；旧组件保留给仍在用的 `/albums/ /bangumi/ /douban/ /services/ /tags/<tag>/`，本轮不删不改 |
| D9 | 卡片圆角在文档内部自相矛盾 | §3.7 `radius-md`=按钮/卡片、`radius-lg`=大卡片/图片；§5.6.5 Card 规格写 `radius-lg` | 同一文档两种说法 | **地基卡先钉一条**：列表卡统一 `radius-lg`（与 §5.6.5 和 5 页现状一致），并在 §3.7 补一句「卡片 = lg」，不再让实现去猜 |
| D10 | 「01」两种颜色 | 游戏/文化 `fg-muted`；系列 `fg-link`（accent） | §5.4 状态词表没有「序号」角色 | 不做组件；页卡按「序号是装饰、不与链接抢色」统一为 `fg-muted`（系列页卡顺手改） |

**颜色层结论**：6 页样式表 **hex=0 / rgb()=0 / hsl()=0**（§10.C1），全部消费 v1.1 语义键，N1/N2 无违规。**本文件不新增任何 token**；若页卡实现时发现缺值，按 DESIGN.md §8.2 五步流程改 `tokens.json` + §3 表，不允许在页面里写死。

---

## 6. 地基卡最小必要范围

### 6.1 做（IN）——3 个组件

| 组件 | 层级 | 文件 | 复用页 | 为什么必须抽 |
|---|---|---|---|---|
| `PageHero` | molecule（组合 Icon） | `src/components/UI/molecule/PageHero.astro` | 5 | 4 套类名 + 每套 40–60 行 CSS；且它是 h1 字号契约（D1）的唯一落点 |
| `SectionHead` | atom（h2 + p + 可选 slot，不 import 组件） | `src/components/UI/atom/SectionHead.astro` | 4 | 3 套实现；承载 `aria-labelledby` 与「h1→h2 不跳级」契约（e2e 已断言） |
| `DataState` | molecule（组合 Icon + Alert） | `src/components/UI/molecule/DataState.astro` | 4（empty）/ 3（error） | 4 份复制；空态/错误态是**页面状态**，文案与原因码必须一处定义 |

**每组件固定交付物（门禁要求，缺一即红）**

1. 组件本体（`.astro`，scoped style，0 hex，尺寸只取 token）
2. 文档页 `src/pages/design/atoms/<slug>.astro`（molecule 也走 `/design/atoms/`，见 inventory slug 规则 `docs/component-inventory.json:13-20`）
3. 文档数据 `src/pages/design/_docs/data/<slug>.json`（七项：用途/何时不用、Props、Slots、States、a11y、token 白名单、示例 —— `verify-atom-docs.mjs` D2）
4. registry 条目 `src/pages/design/_docs/index.ts`
5. `docs/DESIGN.md` 新增 `§5.6.13–5.6.15` 三节规格 + `§5.3` 状态矩阵补 3 行 + `§4.5` 层表补 3 行
6. `docs/component-inventory.json`：`atom 10→11`、`molecule 2→4`、`total 47→50`，并同步 `scripts/gates/verify-component-inventory.mjs` 的 `FROZEN_COUNTS`
7. `blog2.0/docs/decision-log.md` 一条：P9 分母扩容（命名 + 层级 + 归属层）

> **必须先有第 7 项**。`verify-component-inventory.mjs:61` 的注释是原文：「冻结的分母：改这里 = 改 P9 的口径，必须走 decision-log」。没有这条决策，地基卡的 PR 一定红。

### 6.2 不做（OUT）——8 项，逐条给理由

| # | 不做 | 理由（可反驳，但请先读完） |
|---|---|---|
| O1 | 页壳（`PageShell` / `.page-stack`） | 5 页各 12–16 行，抽出来只能省 5×(4 行)；但落地要动 5 个路由文件的根元素 + 6 条 `:has()` 选择器，**已存在的 culture 6 张/平台基线会全红**（其余 4 页暂无基线，但会新增漂移面）。等 shell 重构（M9 双栏）再统一。 |
| O2 | 元信息 chip 独立成组件 | 4 页都在页头里，且都只是 `Icon + 文本`；放进 `PageHero` 的 `meta[]` 后无第二消费方。单独成 atom 要再付 4 份文档的成本。 |
| O3 | 序号 `Ordinal` | 3 页共 18 行 CSS。真正的问题是**颜色不一致（D10）**，统一颜色是页卡里一行的事，不需要一个组件 + 4 份文档。 |
| O4 | 分页 `Pagination` | **6 页 0 使用**。系列零路由即零页；随笔/赞助/文化/游戏都不分页。现有 molecule Pagination 也没有消费方变化。 |
| O5 | 骨架屏 `Skeleton` | 6 页全静态构建、0 客户端取数 → **没有加载态**。给不存在的状态造组件违反「不做假状态」。 |
| O6 | 赞助位（`QrCard` / `DonatorsList` 改造） | 只有赞助 1 页用。它们已存在且已在 inventory 登记（status=pending）；本轮只调版式，不动组件契约。 |
| O7 | 时间轴轨道 / 话题云 / 四段轮播 | 各 1 页。四段轮播（culture 移动稿）是页卡的新交互，属页面专属样式，**明令不进地基卡**。 |
| O8 | 改 `Card` atom 的 props | 只为一页的 4px 间隔（culture 卡 gap 16px vs atom 12px）就给 10 个消费方的 atom 加 prop，是「为单页扩公共接口」。**用 Card 默认 `space-3`**，culture 若要 16px 用卡内分组表达。 |

### 6.3 文件清单（地基卡实际要碰的东西）

**新建 9 个**：3 ×（组件 + 文档页 + 文档 JSON）

```
src/components/UI/molecule/PageHero.astro
src/pages/design/atoms/pagehero.astro
src/pages/design/_docs/data/pagehero.json
src/components/UI/atom/SectionHead.astro
src/pages/design/atoms/sectionhead.astro
src/pages/design/_docs/data/sectionhead.json
src/components/UI/molecule/DataState.astro
src/pages/design/atoms/datastate.astro
src/pages/design/_docs/data/datastate.json
```

**改 4 个**：`src/pages/design/_docs/index.ts`（registry）、`docs/DESIGN.md`（§4.5/§5.3/§5.6.13–15）、`docs/component-inventory.json` + `scripts/gates/verify-component-inventory.mjs`（分母）、`blog2.0/docs/decision-log.md`（决策）

**合计 13 个触点**（9 新 + 4 改），净新增约 380–450 行（含文档 JSON）。**超出 D-0149 的「≤4 源文件」**，属共享文件卡，需按 M6-1 先例申请例外（M6-1 = 10 个源文件，已批）。

### 6.4 预算与拆分

| 方案 | 内容 | 预估 | 备注 |
|---|---|---|---|
| **推荐：1 张 + 例外** | 3 组件 + 文档 + 分母决策，预算 **1.5 人日 / 3 个 worker session**（每个 25 min / 60 iter，D-0149/D-0152） | 1.5 人日 | 6 张页卡只需一个父，PM 依赖图最简 |
| 备选：拆 2 张 | 地基-A = PageHero + SectionHead（8 新文件）；地基-B = DataState（4 新文件）；**串行**（共用 `_docs/index.ts` 与 inventory） | 1.5 人日 | PM 要维护两个父；不省时间 |
| 备选：砍到 2 个 | 只做 PageHero + DataState（SectionHead 4 页各写 8 行） | 1 人日 | 会留 3 份 SectionHead 复制，违背本卡初衷，不建议 |

**验收（可机器判定）**

1. `node scripts/gates/verify-atom-docs.mjs` 退出码 0（D1–D7 全 PASS，含 3 份新 JSON 的七项字段与 token 可解析）
2. `node scripts/gates/verify-component-inventory.mjs` 退出码 0（counts 与实际文件一致）
3. `node scripts/gates/verify-component-docs.mjs` 退出码 0（不得因新增 UI 文件而红）
4. `node scripts/gates/check-tokens.mjs` 退出码 0（新增组件只消费既有 token，token 文件 0 改动）
5. 3 个文档页在 `/design/atoms/<slug>/` 可打开，light/dark 各一张截图，示例区非空
6. 3 个组件源码 `grep -cE '#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\('` = 0（N1）
7. 3 个组件源码 `grep -c 'px'` 只允许 1px/2px/断点数字（N3/N7）
8. **不新增 token**：`git diff packages/tokens/` 为空

### 6.5 可直接粘贴的卡 body

```md
## 目标
为 M8-6 的 6 张页卡提供 3 个共享结构件，其余视觉一律留在页卡内。

## 范围（做）
1. `UI/molecule/PageHero.astro`：页头（kicker + h1 + lede + meta chips + 可选分隔线），被 games/culture/talks/donate/series 5 页复用。
2. `UI/atom/SectionHead.astro`：分组小标题（h2 + meta + 可选 action），被 4 页复用。
3. `UI/molecule/DataState.astro`：`kind="empty" | "error"`，4 页空态 / 3 页错误态；error 态 = Alert(warning) + mono 原因码。
每个组件配套：`src/pages/design/atoms/<slug>.astro` 文档页、`_docs/data/<slug>.json` 七项数据、`_docs/index.ts` registry、`DESIGN.md §5.6.13–15`、`component-inventory.json` 与 `FROZEN_COUNTS`（atom 10→11 / molecule 2→4 / total 47→50）、decision-log 一条（P9 分母扩容）。

## 范围（不做，明确列表）
页壳、元信息 chip 独立组件、序号 Ordinal、Pagination、Skeleton、赞助位、时间轴/话题云/四段轮播、以及**为单页给 Card atom 加 prop**。理由见 `blog2.0/docs/26-m8-6-component-inventory.md` §6.2。

## 依赖
M8-1 完成（schema v2）后开工；不依赖 M8-0（音频已 BLOCKED，仅影响 M8-4）。

## 验收
见 26 号文档 §6.4 的 8 条；其中门禁 1–4 必须全绿，`git diff packages/tokens/` 必须为空。

## 预算
1.5 人日；worker 25 min / 60 iter，60% 时 WIP commit；本卡碰 13 个文件，属共享文件卡，按 M6-1 先例申请 D-0149 例外。
```

---

## 7. 地基卡内三个组件的规格要点

> 通用约束：JS **0 字节**；颜色只用 `--color-*` 语义键；尺寸只取 `--space-*` / `--text-*` / `--radius-*` / `--shadow-*`；`@media` 只允许 450/768/1024；`prefers-reduced-motion` 下过渡归零（§3.9 硬规则 3）。

### 7.1 `PageHero`（molecule，5 页）

| 项 | 规格 |
|---|---|
| **Props** | `kicker: string`（mono 大写，前面 48px accent 短尺，装饰）· `title: string`（h1）· `lede?: string` · `meta?: Array<{ icon?: string; label: string; quiet?: boolean }>`（`icon` 取自 `Icons/index.ts` 闭集；`quiet` = fg-muted 弱化档）· `divider?: boolean`（默认 `true`；**系列页传 `false`**，现状 tags-hero 无底部分隔线）· `id?: string`（h1 的 id，默认 `${slug}-title`，供 `aria-labelledby`） |
| **Slots** | `default`：页头右侧/下方的动作区（如随笔的「去来源看」、系列详情的「← 返回」）。**只允许放 Link/Button**，不放卡片 |
| **States** | default 一个，无 hover / focus / disabled。`lede` 空则不渲染该行（不留空 div）；`meta` 空则不渲染 chip 行；`kicker` 空则短尺一起不渲染（避免孤立横线） |
| **断点** | ≥1024：h1 `--text-4xl`(44) · 768–1023：`--text-4xl` 保持 · **≤768：h1 降 `--text-3xl`(32)**，lede 保持 `--text-base`（16px 不降，正文可读性优先）· ≤450：hero 底 padding `space-6`→`space-4`，chip 行 gap `space-3`→`space-2`，chip 允许换行（`flex-wrap`） |
| **空态/加载态** | 不适用：页头是构建期静态内容。**不提供** skeleton 变体 |
| **移动差异** | Stitch 无内容页页头移动稿。移动形态 = 同一结构降一档字号 + chip 换行；不做居中、不做副标题堆叠 |
| **token 白名单** | `--color-fg-heading` `--color-fg-muted` `--color-fg-default` `--color-accent-solid` `--color-border-subtle` `--color-bg-surface` `--color-border-subtle`；`--space-1/2/3/4/6/8`；`--text-xs/base/3xl/4xl`；`--font-serif/mono`；`--leading-tight/relaxed`；`--tracking-tight/wide`；`--radius-pill`；`--measure-prose` |
| **禁止** | h1 用 `clamp()` 或 `vw`（D1）· 背景图/渐变/光晕 · 居中变体 · 在组件内读数据（D4）· 传 hex |
| **页卡接入方式** | 删掉页内 `.entities-hero/.talks-hero/.donations-hero/.tags-hero` 及其子类，改为 `<PageHero …>`；页头所有 chip 改由 `meta[]` 传 |

### 7.2 `SectionHead`（atom，4 页）

| 项 | 规格 |
|---|---|
| **Props** | `title: string` · `meta?: string`（右侧说明，如「固定顺序」「最新在上」）· `id: string`（h2 的 id，**必填**：页面的 `<section aria-labelledby>` 依赖它）· `level?: 2 \| 3`（默认 2；系列详情用 3 时不得跳级）· `action?: slot`（右端链接，`Link variant="standalone"`） |
| **States** | default 一个。`meta` 与 `action` 同时存在时：`meta` 靠左贴标题、`action` 靠右 |
| **断点** | ≥768：一行两端对齐（`title` 左 / `meta`+`action` 右），底边 1px `border-subtle`，padding-block-end `space-3` · **≤768：改两行**（column，gap `space-2`），避免长 meta 在 375 挤压标题（现状三份实现都没折行，是要修的偏差） |
| **空态/加载态** | 不适用 |
| **移动差异** | 折行 + 底边线保留 |
| **token 白名单** | `--color-fg-heading` `--color-fg-muted` `--color-border-subtle` `--color-fg-link`；`--space-2/3/4`；`--text-2xl/xs/sm`；`--font-serif`；`--leading-tight` `--tracking-tight` |
| **禁止** | 自带 `<section>`（只出标题行，section 归页面）· 把 `meta` 做成 Tag 胶囊（现状是纯文本，胶囊留给筛选项）· 在组件里拼计数文案（i18n 由页面注入） |

### 7.3 `DataState`（molecule，4 页 empty / 3 页 error）

| 项 | 规格 |
|---|---|
| **Props** | `kind: "empty" \| "error"`（必填）· `title: string` · `message: string` · `icon?: string`（`kind="empty"` 时必填，取 Icons 闭集；`error` 时忽略，固定用 Alert 的 warning 图标）· `code?: string`（`kind="error"` 时渲染 mono 原因码行；页面传 adapter 的 `issue.code`）· `action?: slot`（如「去来源看」「重试」；error 态建议有） |
| **渲染** | `empty`：圆形 icon 底（`space-12` 直径，`bg-muted`，`radius-pill`）+ `<h2>`（`--text-xl` serif）+ `<p>`（`--text-sm` / `relaxed` / `--measure-prose`）<br>`error`：`<Alert tone="warning" title>` 包 message + 一行 `<p class="…__code">原因代码：{code}</p>`（mono / `--text-xs` / `fg-muted`） |
| **States** | 只有 empty / error 两态；**无 loading 变体**（6 页 0 客户端取数，O5）。`code` 缺省则不渲染该行（不写「unknown」占位） |
| **断点** | ≥768：纵向 padding `space-12`，icon `space-12` · ≤450：padding `space-8`，icon `space-10`，副文案仍 `--text-sm`（不降到 xs） |
| **移动差异** | 居中构图不变；不做全屏空态、不压 100vh（现状是块级，保持） |
| **a11y** | 静态空态**不加** `role="status"`（页面加载即存在，不该是 live region，与 Alert 的 `live="none"` 默认一致）；标题层级 h2（承接页面 h1，e2e 已断言不跳级）；icon 一律 `aria-hidden`；错误原因码是文本不是颜色（N5） |
| **token 白名单** | `--color-bg-muted` `--color-fg-heading` `--color-fg-default` `--color-fg-muted` `--color-border-subtle` `--color-status-warning-{bg,fg,border}`（经 Alert）；`--space-2/4/8/10/12`；`--text-xs/sm/xl`；`--font-serif/mono`；`--leading-tight/relaxed`；`--radius-pill`；`--measure-prose` |
| **禁止** | emoji（旧 EmptyState 的 `📭` 不再出现）· 在组件里做状态判定（`kind` 由页面按 adapter 的 `status` 传）· 一页两套空态文案（文案 props 化，i18n 在页面） |

---

## 8. 6 张页卡的分工边界（地基卡不做的，页卡做）

| 页卡 | 用到的共享件 | 页内必须自己做 | 明确不要做 |
|---|---|---|---|
| 游戏 | PageHero / SectionHead / DataState / Card | 卡内容（序号、平台、年份、五星、时长）、状态分组顺序、`entities-chip→meta[]` 迁移、hover 改 Card | 不改 `GameCard` 的数据契约；不动 `entities.css` 的通用 section 规则给别的页 |
| 文化 | PageHero / SectionHead / DataState / Card | `CultureCard` 布局、`dl` 统计行、`culture-note`、**补 768/450 断点**、修 `space→font-size` 两处、hover 改 `shadow-3` | 不改「缺实体不渲染」判据；不动 `entities.css` 通用类 |
| 随笔 | PageHero / SectionHead / DataState / Card | 时间轴轨道与日期列（8rem 列宽改 token）、`EssayItem` 版式、话题云用 Tag | 不把轨道抽成组件；不改 adapter 三态 |
| 赞助 | PageHero / SectionHead / DataState / Card | 收款方式网格、`QrCard`/`DonatorsList` 版式、五态文案、**补 reduced-motion**、收尾块 `radius-xl→lg` | 不改二维码解析与「不渲染空 `<img>`」两道闸 |
| 系列 | PageHero(divider=false) / DataState（本期不用）/ Card | `SeriesHub` 列表项、`SeriesPosts` 步骤序号（改 `fg-muted`）、**把 `.series-*` 从 `tags.css` 拆出到 `series.css`**（或在 `tags.css` 里显式标区） | 不改「零系列=零路由」；改 `tags.css` 前必须确认 `/tags/` 基线不漂 |
| 移动页 | 全部共享件的断点行为 | culture 四段 snap 轮播、5 页 390px 收口、触摸目标 ≥44（G6） | 不重做 home/article/albums 三张移动稿（属 M6-2/M6-3/M8-3） |

---

## 9. 风险与未决

| # | 风险 | 影响 | 缓解 |
|---|---|---|---|
| R1 | **P9 分母扩容没有 decision-log** | `verify-component-inventory` 直接红，地基卡 PR 不可合并 | 地基卡第一步先写决策（§6.3 第 7 项），再动代码 |
| R2 | **视觉基线**：`/culture/` 在 `pages.visual` 里有 6 张/平台 | 文化页任何视觉改动都要刷 12 个文件（macOS+Linux），且 Linux 基线须在官方镜像里生成（M6-6b 口径） | 文化页卡单独立项刷基线；地基卡本身不改任何页面，不触发基线 |
| R3 | **`tags.css` 被 `/tags/` 与 `/series/` 共用** | 系列页卡改样式会连带 `/tags/` 视觉与基线 | 系列页卡必须先拆文件（或加区段注释 + 只改 `.series-*`），并在卡内声明 |
| R4 | **旧别名层**：`src/styles/tokens.css`（`--color-text`→`--color-body`、`--content-width-max`→`--layout-wide`）与 `packages/tokens/variables.css` 仍在全局层生效 | 新旧两套色值并存（`--color-title #1a1714` vs `--color-fg-heading #1c1c18`），改页面时容易误用旧名 | 地基卡与新组件**只允许** v1.1 键；`verify-surface-tokens` 已经是门禁，页卡照旧跑 |
| R5 | 6 页 e2e 已断言的行为（`pages-c1-devices-games` / `pages-culture` / `pages-talks-donate` / `series`） | 迁移 Hero 时若改了 heading 层级或 `aria-labelledby`，e2e 会红 | 组件 specs 里已写死「h1→h2 不跳级」「`id` 必填」 |
| U1 | 未决：`radius` 语义（D9）是改文档还是改实现 | 影响 5 页卡片的圆角取值 | 本文建议改文档（§3.7 补「卡片 = lg」）；需 PO 或 design owner 确认后写进 decision-log |
| U2 | 未决：系列页容器 gap（`space-8`）是否与其余 4 页统一到 `space-10` | 纯视觉节奏，影响系列页基线 | 交给系列页卡判定，地基卡不预设 |
| U3 | 未决：是否给 games/talks/donate/series 新增 4×6=24 张视觉基线 | QA 范围与 CI 时长 | 由 QA 卡（`t_18d10646`）定口径，本文件只提供影响面 |

---

## 10. 附录：核查命令与证据

```bash
cd /Users/chowcong/Documents/WebSiteCode/zcblog-v2

# C1 6 份页面样式的颜色字面量（期望 hex=0；rgb/hsl 各 1 是文件头注释里那句
#    “本文件 0 hex / rgb() / hsl()”，用 grep -v '^\s*[*/]' 掉注释后应为 0）
for f in entities entities-b culture talks donate tags; do
  printf '%-12s hex=%s rgb=%s hsl=%s (去注释: %s/%s)\n' "$f" \
    "$(grep -oE '#[0-9a-fA-F]{3,8}\b' src/styles/pages/$f.css | wc -l | tr -d ' ')" \
    "$(grep -oE 'rgba?\(' src/styles/pages/$f.css | wc -l | tr -d ' ')" \
    "$(grep -oE 'hsla?\(' src/styles/pages/$f.css | wc -l | tr -d ' ')" \
    "$(grep -v '^\s*[*/]' src/styles/pages/$f.css | grep -oE 'rgba?\(' | wc -l | tr -d ' ')" \
    "$(grep -v '^\s*[*/]' src/styles/pages/$f.css | grep -oE 'hsla?\(' | wc -l | tr -d ' ')"
done

# C2 偏差定位
grep -n 'font-size: var(--space' src/styles/pages/culture.css
grep -rn  'clamp(var(--text' src/styles/pages/*.css
grep -c  'prefers-reduced-motion' src/styles/pages/donate.css
grep -n  'box-shadow: var(--shadow' src/styles/pages/culture.css src/styles/pages/tags.css
grep -n  'border-block-start: 2px' src/styles/pages/culture.css src/styles/pages/entities-b.css
grep -n  'grid-template-columns' src/styles/pages/{entities,entities-b,culture,talks,donate,tags}.css

# C3 Stitch 移动稿实测（只有 4 张）
ls /Users/chowcong/Documents/hermes-desktop-files/blog2.0/_design/stitch-v2/screens | grep mobile

# C4 视觉基线覆盖（7 页，含 culture，不含 games/talks/donate/series）
sed -n '/^const PAGES/,/] as const/p' e2e/pages.visual.spec.ts

# C5 组件分母（冻结值）
grep -n 'FROZEN_COUNTS' scripts/gates/verify-component-inventory.mjs
grep -n '"counts"' -A 8 docs/component-inventory.json | head -12

# C6 旧 EmptyState / PageHeader 消费的 v0.9 名字（不在 tokens.json）
grep -o 'var(--color-[a-z-]*)' src/components/UI/PageHeader.astro src/components/UI/EmptyState.astro | sort -u
grep -c -- '--color-title' packages/tokens/tokens.css   # 期望 0

# C7 6 页 import 了哪些组件
grep -n '^import' src/pages/games/index.astro src/pages/culture/index.astro \
  src/components/Pages/TalksContent.astro src/components/Pages/DonateContent.astro \
  src/components/Series/*.astro

# C8 6 页共消费多少个不同的 v1.1 颜色键（期望 23）
cat src/styles/pages/{entities,entities-b,culture,talks,donate,tags}.css \
  | grep -o 'var(--color-[a-z-]*)' | sort -u | wc -l
```

### 附：本文件出现的 token 全部可解析

`PageHero` / `SectionHead` / `DataState` 的 token 白名单共用到 **34 个键**（color 语义 11 · space 8 · text 7 · font 2 · leading 2 · tracking 2 · radius 1 · measure 1），全部存在于 `packages/tokens/tokens.json`（已用下面这条命令逐个核对，`missing=0 of 34`）。校验方式：把 §7 白名单里的 `--*` 名字逐个对 `tokens.json` 的 `semantic.light|dark` 与 `primitive` 求 grep，缺一即本文作废。

```bash
cd /Users/chowcong/Documents/WebSiteCode/zcblog-v2
miss=0
for t in color-fg-heading color-fg-muted color-fg-default color-accent-solid color-border-subtle \
         color-bg-surface color-fg-link color-bg-muted color-status-warning-bg color-status-warning-fg \
         color-status-warning-border space-1 space-2 space-3 space-4 space-6 space-8 space-10 space-12 \
         text-xs text-sm text-base text-xl text-2xl text-3xl text-4xl font-serif font-mono \
         leading-tight leading-relaxed tracking-tight tracking-wide radius-pill measure-prose; do
  grep -q -- "\"--$t\"" packages/tokens/tokens.json || { echo "MISSING: --$t"; miss=$((miss+1)); }
done
echo "missing=$miss of 34"
```

---

**变更记录**

| 版本 | 日期 | 内容 |
|---|---|---|
| v1.0 | 2026-11-09 | 首版：6 页实测 + 组件主表（16 行）+ 10 条偏差 + 地基卡范围（3 IN / 8 OUT）+ 3 组件规格 + 8 条验收 |
