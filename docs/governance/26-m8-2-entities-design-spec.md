# 26 · M8-2 项目 / 设备 / 技能 三页设计规格

> **状态**：v1.0 冻结候选　**Owner**：`blog-design`　**日期**：2026-11-09
> **输入**：`25-stitch-v2-plan.md` §2.2 / §7、`DESIGN.md` v1.1（真源 `src/styles/tokens/tokens.json`）、现有实现（`src/pages/{projects,devices,skills}/index.astro`、`src/types/entities.ts`、`src/components/C/*`、`src/styles/pages/entities*.css`）
> **消费方**：`t_bedb46d0`（项目页）/ `t_ac163da2`（设备页）/ `t_0edb8cfb`（技能页），均由 `blog-fe` 实现
> **本文件只写契约**：不改代码、不新增业务功能、不引入 mock 数据。实现卡片按本文件逐格填，规格缺口回本卡提问，不许自造样式。

---

## 0. 一页纸结论

1. **一个骨架，三页复用**：`hero → KPI(4) → 筛选(1) → 列表 → 末页标记`。三页的差异只在「第二组筛选叫什么」和「列表是卡片还是分组行」。
2. **每页 1 个主方案（桌面）+ 1 个移动版**；断点只在 **768 / 1024 / 1280** 三处切换（DESIGN §3.10 闭集），不覆盖 53 个 screen 的其余变体。
3. **0 新增 token**。所有颜色 / 字号 / 间距 / 圆角 / 阴影 / 时长都回指 `tokens.json` 已登记的键；栅格列数、`1px` 边框、`2px` 焦点环、断点字面量属 §5.6.0 G3 的既有白名单。**因此 `DESIGN.md` 本轮不需要改**（若实现阶段确需新键，先按 **DESIGN.md §8.2** 登记，不得就地写裸值）。
4. **不改数据链路**：筛选是对已渲染 DOM 的纯客户端过滤（`hidden` 属性），不发请求、不做 mock 回退；空态 / 错误态仍由 `normalizeCollection()` 的 `ok|empty|error` 真实返回触发。
5. **复用 M8-6 地基件，只新增 8 个 C 层页面组件**：页头用 `PageHero`、区块头用 `SectionHead`、空/错态用 `DataState`、卡片壳用 `Card`（`26-m8-6-component-inventory.md` §6–§7）；本轮新增的 `KpiRow/KpiTile/FilterBar/FilterChip/StatusPill/SkillGroupPanel/SkillRow/SkillMeter` 全部落在 `src/components/C/`，不进 12 个核心 atom 的分母。末页标记与骨架屏**不抽组件**（页面内联，理由见 §5.0）。
6. **五条冻结决策**（PO 若要改，走变更流程，不在实现卡里改）：

| # | 决策 | 理由 |
|---|---|---|
| K1 | 日期只显示**绝对日期**（`YYYY-MM-DD`），去掉「N 天前」 | 相对日期每天变，视觉基线永远漂；且「6 天前」对读者没有信息增量，`data-stale` 才是要看的信号 |
| K2 | **零计数的筛选项不渲染**（除「全部」） | 项目页现在没有「已归档」、设备页没有「备用/退役」；渲染一个点了必然无结果的选项是把读者导向死路 |
| K3 | **不做分页、不做加载更多**，全部条目静态渲染 | 真实数据量 5 / 5 / 19；全量渲染对 SEO 与 0-JS 最友好；列表页 JS 预算 ≤28KB 不该花在这里。末页态用「已全部显示」标记表达，分页末页规格登记备用（§5.8.4） |
| K4 | **容器维持现行 1140 外壳**（`.main`），不拉 1200 | 改 `.main` 是全站行为，不属于三页视觉重做；`entities.css` 里那句 `max-width: var(--layout-content)` 实际被父级 1140 截断，属于现状噪声，本轮按真实内宽设计 |
| K5 | 筛选**不写 URL、不存 localStorage** | 无分享/回访语义，避免与 swup 历史栈、SSR 输出打架；刷新回到「全部」是显式行为 |

**交付索引**：三页设计规格 §2–§4 · 组件规格表 §5 · 空态/边界态清单 §6 · 视觉基线采集范围 §7 · 验收与自检 §8 · token 回指 附录 A · 裸值白名单 附录 B · 对比度补测 附录 C · 未决项 附录 D。

---

## 1. 共同基础（三页共用，页级规格只写差异）

### 1.1 页面骨架

```
<article class="entities entities--projects" data-entity="projects" data-projects-status="ok|empty|error|loading">
  <header class="entity-hero">            ← 1.4 / PageHero
  <section class="entity-kpi">            ← 1.5 / KpiRow（4 块）
  <section class="entity-filter">         ← 1.6 / FilterBar
  <section class="entity-list">           ← 1.7 / 卡片族或分组行
  <footer  class="entity-list__end">      ← 1.7.4 / 内联标记
</article>
```

- **根元素保留 `.entities` + `.entities--<page>`**：现有 e2e（`e2e/pages-c1-projects-skills.spec.ts`、`pages-c1-devices-games.spec.ts`）用它们定位页面主体，`entities.css` 的 `:has(> .content > .entities)` 也依赖它；只追加 `data-entity`，并沿用现有 `data-<page>-status` / `data-<page>-total`（加载态复用同一属性，值为 `loading`）。改类名 = 改测试，不属视觉范围。

- 语义容器：`<article aria-labelledby="<page>-title">`，页内**恰好 1 个 `<h1>`**，`h2` 用于区块 / 分组，`h3` 用于卡片或技能行，不跳级。
- 列表一律 `<ol>` / `<ul>`（`role="list"` 显式写回，防 Safari 丢语义），**不用表格**：内容异构（标题、摘要、标签、链接），表格语义会强迫读屏用户按不存在的列模型理解。
- 页面外壳宽度沿用 `.main`（1140）；页面内宽 = 1140 − 2 × `--space-6` = 1092。移动端横向内边距沿用外壳的 ≤768 / ≤450 规则（现状，**本卡不动** `base.css`）。

### 1.2 栅格与断点

**列数只在两个断点变**：1024 以下降到 8 列，768 以下降到 4 列。列宽由 `minmax(0, 1fr)` 均分，**沟槽用 token**，不写死列宽。

| 视口 | 栅格 | 沟槽 | 容器 | 典型 span |
|---|---|---|---|---|
| ≥ 1280 | 12 列 | `--space-6` | 1092 | KPI 3 / 卡片 6 / 分组面板 6 / 其余 12 |
| 1024 – 1279 | 12 列 | `--space-6` | 1092 | 同上（技能分组面板降为 12） |
| 769 – 1023 | 8 列 | `--space-4` | 全宽 − 外壳内边距 | KPI 4（每行 2 块）/ 列表 8 |
| ≤ 768 | 4 列 | `--space-3` | 全宽 − 外壳内边距 | KPI 2（每行 2 块）/ 列表 4 |

- `@media` 里写字面量 `768px` / `1024px` / `1280px`，只用这三个（DESIGN §3.10，出现第 4 个数字即违规 N7）。
- 断点是**上限语义**：`@media (width < 768px)` 表示「到 768 为止单列」。新代码用 range 语法。
- 12 列不是必须用 `grid-template-columns: repeat(12, …)` 实现；**允许用 2 列 / 1 列实现**，但落点必须与上表 span 对齐（卡片永远两两等宽，不允许 40/60 这类非栅格比例）。

### 1.3 垂直节奏（全部 token）

| 位置 | 桌面 | ≤768 |
|---|---|---|
| 页面顶部 → hero | `--space-6` | `--space-4` |
| hero → KPI | `--space-8` | `--space-6` |
| KPI → 筛选区 | `--space-8` | `--space-6` |
| 筛选区 → 区块头 | `--space-6` | `--space-4` |
| 区块头 → 列表 | `--space-4` | `--space-3` |
| 卡片之间 | `--space-6` | `--space-4` |
| 分组之间（设备 / 技能） | `--space-12` | `--space-8` |
| 列表 → 末页标记 | `--space-8` | `--space-6` |
| 页面底部留白 | `--space-16` | `--space-12` |

### 1.4 页头（复用 `PageHero`）

**组件来源**：`UI/molecule/PageHero.astro`（M8-6 地基卡，规格见 `26-m8-6-component-inventory.md` §7.1）。三页**不另写页头**；下表只说明三页给它的取值，以及「数字不进页头」这一条差异。

- `kicker` / `title` / `lede` 由页面 `copy` 传入；`meta` **传空数组**（数字由 KPI 区承担，同一组数字不出现两次）；`divider` 用默认 `true`。
- 若地基卡尚未落地：三页按同一 token 规格内联实现页头，**不新造第二套页头类名**；地基卡合并后替换为 `<PageHero>`（替换时 e2e 的 `h1` / `aria-labelledby` 断言必须保持不变）。

结构：`kicker（mono 眉标 + 前置短尺）→ h1 → lede → 底部分隔线`，`gap: --space-3`，`padding-block-end: --space-6`，底边 `1px solid --color-border-subtle`。

| 元素 | 排版角色 | token（颜色 / 度量） | 说明 |
|---|---|---|---|
| kicker | label（`--font-mono`、`--text-xs`、600、`--tracking-wide`、大写） | `--color-fg-muted`；短尺 `--space-8` 宽、`1px` 高、`--color-accent-solid` | 短尺 `aria-hidden`，与文字 `gap: --space-3` |
| h1 | h1（`--font-serif`、`--text-4xl`、700、`--leading-tight`、`--tracking-tight`） | `--color-fg-heading` | ≤768 降一档到 `--text-3xl`（与 PageHero 断点一致） |
| lede | body（`--font-sans`、`--text-base`、400、`--leading-relaxed`） | `--color-fg-default`；`max-inline-size: --measure-prose` | **不截断**（原文是页面定位，截断就没有意义）；行宽由 `--measure-prose` 约束 |

- 页头**不放 KPI chips**（现状的 `entities-chip` 行整体迁入 1.5 的 KPI 区）。
- `kicker` / `lede` 文案由页面 `copy` 提供（zh/en 双语），组件不写自然语言（DESIGN §5.6.0 G1）。

### 1.5 KPI 区（`KpiRow` + `KpiTile`）

**结构**：`<dl class="entity-kpi">`，每块 `<div><dt>标签</dt><dd>值</dd></div>`。`<dl>` 让读屏把「5 / 个项目」读成一对，而不是两段散字。

| 项 | 规格 |
|---|---|
| 列数 | ≥1024：4 列（12 栅格各占 3）；769–1023：2 × 2（8 栅格各占 4）；≤768：2 × 2（4 栅格各占 2） |
| 沟槽 | `--space-4`（≥1024）/ `--space-3`（≤1023） |
| 单块 | `background: --color-bg-surface`；`border: 1px --color-border-subtle`；`radius: --radius-lg`；`padding: --space-5`；内部 `gap: --space-2` |
| 标签 `dt` | `--font-sans`、`--text-xs`、`--font-weight-semibold`、`--leading-normal`、`--tracking-normal`（**中文不做全大写、不撑字距**）、`--color-fg-muted` |
| 值 `dd` | `--font-serif`、`--text-2xl`、`--font-weight-semibold`、`--leading-tight`、`--tracking-tight`、`--color-fg-heading`、`font-variant-numeric: tabular-nums` |
| 单位 | 与值同基线，`--text-sm`、`--font-weight-regular`、`--color-fg-muted`，`gap: --space-1` |
| 图标 | `Icon size="sm"`（`--space-5`），`aria-hidden`，颜色随 `dt` 的 `--color-fg-muted`（Icon 本身不吃色 token） |
| 状态 | 只有 `default` 与 `stale` 两种；**KPI 块不可点、不可聚焦**（点击筛选会让「读数」和「控件」两种语义混在一起） |
| `stale` | `feed.stale === true` 时，值下方加文字徽标「数据需更新」：`--text-xs` / 600 / `--color-status-warning-fg` / `--color-status-warning-bg` / `1px --color-status-warning-border` / `--radius-xs` / `padding: --space-1 --space-2`。**不带天数**（见 K1） |
| 空态 | `status !== "ok"` 时**整块不渲染**（原因不是「数字为 0」，而是数据本身不可用） |
| 数量 | **固定 4 块**：不因某一项为 0 / 缺失而少渲染（少渲染会让 4 列栅格留下空洞，读者会以为布局坏了）；缺失日期显示 `—` |

KPI 值映射见各页 §2.4 / §3.4 / §4.4。计数 ≥ 1000 时用 `Intl.NumberFormat(locale)` 千分位（`1,234`），不缩写、不省略。

> 线框图把「标签 / 值」画在同一行是为了省纸；**实际排版是标签在上、值在下**（`dt` → `dd`），不要按线框图做横向排列。

### 1.6 筛选区（`FilterBar`）

#### 1.6.1 交互模型

- 每组 = **单一选择 + 「全部」默认**；跨组是 **AND**；组内多选（仅项目页「技术」）是 **OR**（命中任一技术即显示）。
- 过滤只改 `hidden` 属性 + `aria-pressed`，**不重排、不重取数、不改 URL**。
- 选项集合在运行时**不变**：只切 `selected`，不新增/删除按钮 —— 这样焦点永远不会因为过滤而丢失。
- 组内计数是**该组选项的静态总数**，不随其它组联动（联动计数需要遍历两遍并解释「0」的含义，收益低）。

#### 1.6.2 形态与尺寸

| 部位 | 桌面（≥1024） | 移动（≤768） |
|---|---|---|
| 容器 | 单行 flex-wrap，`gap: --space-2 --space-4`；`padding-block: --space-3`；`border-block-end: 1px --color-border-subtle`；`background: --color-bg-canvas` | 折叠为 `<details>`：`<summary>` 一行，展开后同桌面 flex-wrap |
| 吸顶 | `position: sticky`；`inset-block-start: --layout-header-height`；`z-index: --z-sticky` | **不吸顶**（面板展开后高度不可控，会吃掉半屏） |
| `<summary>` | — | `min-block-size: --space-11`；`padding-inline: --space-4`；`border: 1px --color-border-default`；`radius: --radius-md`；`--text-sm` / 500 / `--color-fg-default`；展开时 `aria-expanded` 由原生 `<details>` 提供 |
| 展开面板 | — | `margin-block-start: --space-3`；`padding: --space-4`；`background: --color-bg-surface`；`border: 1px --color-border-subtle`；`radius: --radius-lg`；`max-block-size: calc(var(--layout-content) / 3)`；`overflow: auto` |
| 组标题 | `--text-xs` / 600 / `--color-fg-muted`，后接组控件 | 同左，换行独占一行 |
| 结果计数 | `--text-sm` / `--color-fg-muted` / `tabular-nums`，`aria-live="polite"` + `aria-atomic="true"` | 与 `<summary>` 同一行右侧 |
| 清除 | `Button variant="ghost" size="sm"`；无筛选时 `disabled`（保持占位，避免布局跳动） | 面板底部，`size="md"` |

**769–1023（平板）单独一档**：保持单行 flex-wrap、**不吸顶**、chip 高 `--space-11`（触摸目标），不折叠 `<details>` —— 8 列栅格下 chip 行仍放得下，折叠反而多一次点击。

#### 1.6.3 状态矩阵

| 状态 | 触发 | 视觉（token） | ARIA |
|---|---|---|---|
| default | 无筛选 | 未选 chip：透明底 + `1px --color-border-default` + `--color-fg-default`；计数 `--color-fg-muted` | `aria-pressed="false"`；容器 `role="group"` + `aria-label` |
| hover | 指针悬停（仅 `@media (hover: hover)`） | `--color-bg-hover` + `--color-border-strong` | 无 |
| active | 按下 | 同 hover；不位移（筛选是即时切换，不需要按压反馈） | 无 |
| focus-visible | 键盘聚焦 | `outline: 2px solid --color-ring-focus; outline-offset: 2px` | 原生 |
| selected | `aria-pressed="true"` | `--color-bg-selected` + `1px --color-border-accent` + `--color-fg-default`；**另加 `Icon name="tabler:check" size="xs"`**（第二通道） | `aria-pressed="true"` |
| disabled | **不适用**：`status !== "ok"` 时筛选区整块不渲染（§1.8.1 / §1.8.3）；零计数选项不渲染（K2）。不存在「看得见但点不动」的 chip | — | — |
| filtered | 有任一筛选生效 | 计数文案变为「N / M」，清除按钮启用；`<summary>` 上出现生效数徽标 | 计数区 `aria-live` 播报 |
| no-results | 过滤后可见条目为 0 | 列表区换成「筛选无结果」空态（§1.8.4） | `aria-live` 播报「无匹配」 |

- chip 尺寸：`min-block-size: --space-9`（≥1024）/ `--space-11`（≤1023，触摸目标）；`padding-inline: --space-4`；`radius: --radius-pill`；`gap: --space-2`；`--text-sm` / 500。
- 计数与标签之间 `gap: --space-2`，计数 `--text-xs` / 400 / `tabular-nums`。
- 零计数选项按 K2 不渲染；「全部」始终渲染并显示总数。

#### 1.6.4 DOM 契约（实现与 e2e 共用）

```html
<section class="entity-filter" data-entity-filter aria-labelledby="…">
  <div role="group" aria-label="状态" data-filter-group="status" data-filter-attr="data-status" data-filter-kind="single">
    <button type="button" data-filter-value="all" aria-pressed="true">全部 <span>5</span></button>
    <button type="button" data-filter-value="active" aria-pressed="false">进行中 <span>3</span></button>
  </div>
  <p class="entity-filter__count" aria-live="polite" aria-atomic="true">5 个项目</p>
  <button type="button" class="entity-filter__clear" disabled>清除筛选</button>
</section>
<li data-entity-item data-status="active" data-stack="Astro|TypeScript">…</li>
```

命中规则：条目对**每个**启用的组都要匹配（`all` 恒真）；`kind="multi"` 时 `attr.split("|")` 与选中集合取交集非空即真。

#### 1.6.5 JS 契约（`src/scripts/entity-filter.ts`，新增 1 个模块）

- 事件委托 + `onPageReady` + `AbortController`（沿用 `src/utils/page-lifecycle` 的既有写法）；swup 换页后重复执行安全。
- 只做四件事：切 `aria-pressed`；切条目 `hidden`；隐藏空分组；更新计数、清除按钮、`<summary>` 徽标。
- **不做**：请求、动画、debounce、URL 同步、localStorage、排序。
- 预算：本模块 ≤ 3KB min（三页共用一个文件），列表页 JS 仍须 ≤ 28KB。
- **渐进增强**：页面模板里放 `<noscript><style>.entity-filter{display:none}</style></noscript>`，无 JS 时筛选区整体不存在，列表仍是完整的真实数据（不是降级数据）。

### 1.7 列表族

#### 1.7.1 卡片（项目 / 设备）

- 卡片是 `<article>`，**本身不可聚焦**；可聚焦元素只有卡内链接。卡片不给 `tabindex`、不加 `role="link"`（不要伪造整卡可点）。
- hover 只改 `border-color` 与 `box-shadow`（`--duration-fast` / `--ease-standard`），**不做位移**；`prefers-reduced-motion: reduce` 下 `transition: none`。
- 长文本规则（三页通用）：
  - 标题：最多 2 行（`line-clamp: 2`）；`overflow-wrap: anywhere` 防长英文/URL 撑破；
  - 摘要 / 说明：最多 3 行（项目、设备）；技能备注最多 2 行；
  - meta 行（周期、角色、分类、时间跨度）：最多 1 行，超长省略号；
  - 技术栈 / 规格 chip：**不截断**，允许换行（截断技术名等于说谎）。
- 截断只用于「补充信息」，**不允许**截断标题以外的主要标识（设备名最多 2 行，超过也不许省略号 —— 设备名是唯一标识，宁可换行）。

#### 1.7.2 分组（设备 / 技能）

- 组 = `<section aria-labelledby>`；组头 = `<h2>` + 右对齐计数（`--text-sm` / `--color-fg-muted` / `tabular-nums`）。
- 组头与列表之间 `--space-4`；组头底部 `1px --color-border-subtle` + `padding-block-end: --space-3`。
- 组内条目为 0（筛选后）→ **整组不渲染**，不出现空标题。
- 组顺序由数据层的既有常量决定（设备 `DEVICE_CATEGORY_ORDER`、技能按 `updated` 倒序），UI **不提供排序控件**；排序说明以 `section__meta` 静态文案表达（e.g.「按开始时间倒序」）。

#### 1.7.3 密度档（数据超限保护）

- 触发：可见条目 ≥ **24**（当前三页真实数据 5 / 5 / 19，**今天不会触发**）。
- 表现：卡片间距 `--space-6 → --space-4`；摘要 clamp 3 → 2；分组间距 `--space-12 → --space-8`；**不改 Card 的内边距**（Card props 不扩，M8-6 O8）；KPI 不变。
- 目的：数据增长后页面不变成无限长的单列；**不做虚拟滚动、不做分页**（K3）。

#### 1.7.4 末页标记（内联）

- 结构：`<footer>`，顶部 `1px --color-border-subtle`，`padding-block-start: --space-6`，居中，`--text-xs` / `--color-fg-muted` / `font-variant-numeric: tabular-nums`。
- 本轮唯一变体 `complete`：`共 N 个项目 · 已全部显示` / `共 N 台设备 · 已全部显示` / `共 N 个领域 · M 项技能 · 已全部显示`。
- `status !== "ok"` 时不渲染（空态已经有自己的说明句，不叠加）。

### 1.8 四类状态（统一规格，每页只写差异）

#### 1.8.1 无数据（`status === "empty"`）

| 项 | 规格 |
|---|---|
| 触发 | `normalizeCollection()` 返回 `empty`（`source-empty` / `forced-empty`）；路由仍 200 |
| 保留 | 页头；区块头（`SectionHead`：标题 + 「0 个……」计数） |
| 不渲染 | KPI 区、筛选区、末页标记 |
| 块 | **复用 `DataState kind="empty"`**（M8-6 §7.3）：`icon` + `title` + `message` + `action`（本态不传 action） |
| 页面只决定 | 图标（`tabler:folders` / `tabler:devices` / `tabler:tool`）与复制文案；**尺寸、圆、标题层级、token 全由 DataState 负责**（icon 圆 `--space-12`、标题 `<h2>` `--text-xl`） |
| ARIA | 静态空态**不加** `role="status"`（页面加载即存在，不是 live region —— 与 DataState 规格一致）；图标 `aria-hidden`；`data-<page>-empty="<code>"` 留在容器上 |

#### 1.8.2 加载中（仅预览态，非运行时）

- 静态构建的这三页**没有运行时加载**。骨架只由构建期预览开关 `PUBLIC_<PAGE>_STATE=loading` 触发：页面在调用 `normalizeCollection()` **之前**读这个 env，命中即直接渲染骨架分支 —— **不进入数据归一化、不伪造条目、不改 `EntityStatus` 契约**。
- 结构：**复用现成的 `Skeleton` atom**（`UI/atom/Skeleton.astro`，DESIGN §5.6.12，M1-6 已有文档页）：KPI 4 个 `variant="block"`、筛选条 1 个 `variant="text"`、卡片 2 个 `variant="block"`；`loadingLabel` 传 i18n 文案（必填）。
- 为什么不新造骨架组件：`Skeleton` 已在 atom 层且自带 `role="status"` + `aria-busy` + 形状 `aria-hidden`；本轮只是把它接进预览分支，**不改它的 props**（M8-6 O5 说的是「不要为静态页造新组件」，不是「已有组件不能用」）。
- 视觉：块底 `--color-bg-muted`，`--radius-md`；shimmer `animation: entity-shimmer calc(var(--duration-slower) * 3) var(--ease-linear) infinite`（骨架是 DESIGN §3.9 唯一允许的无限动画）；`prefers-reduced-motion: reduce` 下停在同一底色。
- ARIA：容器 `aria-busy="true"`；`<p class="sr-only">正在加载……</p>` 放在 `role="status"` 容器里；**不播报进度百分比**。
- 明示：该状态只用于 e2e / 视觉基线，**页面不会在浏览器里假装加载**。

#### 1.8.3 加载失败（`status === "error"`）

| 项 | 规格 |
|---|---|
| 触发 | `source-missing` / `source-invalid`（构造期也会被门禁拦，预览用 `forced-error`） |
| 块 | 页头 + 区块头保留；**复用 `DataState kind="error"`**（M8-6 §7.3）：`title` / `message` / `code` / `action` |
| 原因行 | 由 DataState 渲染 `原因代码：<issue.code>`（mono / `--text-xs` / `--color-fg-muted`）；**只显示代码，不显示堆栈** |
| 重试 | DataState 的 `action` slot 放 `Link`（inline 变体）指向本页路径，文案「重新加载本页」；**不用 Button + JS**：静态页的「重试」本质是一次导航，0 JS 更诚实 |
| 页脚句 | 「页面其余部分不受影响」放在 `message` 里 —— 错误态不许把整页变白 |
| ARIA | Alert 自带 `role="alert"`；容器 `data-<page>-error="<code>"` |
| 不渲染 | KPI、筛选、末页标记 |

#### 1.8.4 边界态

| 编号 | 边界 | 规格 |
|---|---|---|
| B-1 | 超长标题 / 摘要 / 备注 | 见 1.7.1 的 clamp 与 `overflow-wrap`；**不缩小字号**（字号是契约，截断是内容策略） |
| B-2 | 极端计数（≥ 1000） | 千分位；`tabular-nums`；不缩写；KPI 块宽度由栅格决定，不允许被数字撑开 |
| B-3 | 空分组 / 筛选后空分组 | 整组不渲染；不出现只有标题的空区块 |
| B-4 | 未知枚举值（防御） | 契约层仍会丢弃并使门禁 FAIL；**渲染层**对未知 `status` / `category` 用中性徽标（透明底 + `1px --color-border-default` + `--color-fg-muted` + 文案「未知」），保留 `data-*` 原值，不抛错 |
| B-5 | 末页 | 见 1.7.4；分页末页规格登记在 §5.8.4（本轮不渲染） |
| B-6 | 数据超限（≥24） | 见 1.7.3 密度档 |
| B-7 | 筛选无结果 | `DataState kind="empty"` + 筛选形态（图标 `tabler:focus-centered`；标题「没有匹配的……」；正文一行建议；`action` 放 `Button variant="ghost" size="md"`「清除筛选」）。**与 B-1 的数据空态文案必须不同**（一个说数据没有，一个说筛选太窄） |
| B-8 | 部分条目被丢弃（`dropped > 0` 且 `status === "ok"`） | 列表上方一行 notice：`--text-sm` / `--color-status-warning-fg` / `Icon name="tabler:alert-triangle" size="xs"`；文案沿用现状「有 N 条数据未通过校验，未在下方列出。」；`data-<page>-dropped` |

### 1.9 a11y 基线（三页通用）

| 项 | 规定 |
|---|---|
| 焦点环 | `outline: 2px solid --color-ring-focus; outline-offset: 2px`（G4），**不用 box-shadow 造环** |
| 焦点顺序 | skip-link → 页头导航 → 筛选区（`<summary>` → 各组 chip 从左到右 → 清除）→ 列表（按 DOM 顺序，逐卡的链接）→ 末页 → 全站页脚 |
| 指针目标 | 筛选 chip / 清除 / 重试 ≥ `--space-11`（≤1023）/ `--space-9`（桌面，指针）；卡内链接用 padding 扩到 ≥ `--space-6` |
| 状态第二通道 | 选中 = `aria-pressed` + check 图标；状态徽标 = 文字 + 圆点；分档 = 文字 + 刻度；禁用的清除按钮 = `disabled` + 对比度降级 |
| 吸顶遮挡 | chip 与卡内链接加 `scroll-margin-block-start: calc(var(--layout-header-height) + var(--space-12))`，键盘聚焦不被吸顶条盖住 |
| 动效 | 只允许 `border-color` / `box-shadow` / `background-color` / `color` 过渡；`prefers-reduced-motion` 全关 |
| 对比度 | 只用 DESIGN §3.4.7 已实测的对色对，见附录 A.3；新增对色 = 先补测，不许「看起来够黑」 |

**焦点顺序的例外**：KPI 不可聚焦、卡片不可聚焦、末页标记不可聚焦（纯信息）。

---

## 2. 项目页 `/projects/`

### 2.1 桌面主方案（≥ 1024）

```
┌ .main 1140（内宽 1092）────────────────────────────────────────────┐
│ ── 项目 · 施工记录                                                 │
│ 项目                                                              │
│ 做过并在维护的东西：围绕设计系统重写的博客、跑日常工作的 Agent 底座，  │
│ 以及撑住它们的那几台机器。                                          │
│ ───────────────────────────────────────────────────────────────── │
│ ┌ 5 个项目 ┐┌ 3 个进行中 ┐┌ N 项技术 ┐┌ 数据更新 2026-11-02 ┐      │
│ └──────────┘└────────────┘└──────────┘└────────────────────┘      │
│ ┌ 吸顶筛选条 ────────────────────────────────────────────────┐    │
│ │ 状态：全部 5 · 进行中 3 · 维护中 2            5 个项目  清除筛选 │    │
│ │ 技术：Astro TypeScript …（多选，可换行）                      │    │
│ └────────────────────────────────────────────────────────────┘    │
│ 全部项目                                            按开始时间倒序   │
│ ┌ 卡片（6 列）───────────┐┌ 卡片（6 列）───────────┐                │
│ └────────────────────────┘└────────────────────────┘                │
│ ┌ 收尾卡（12 列，内部 2 列）──────────────────────────────────┐     │
│ └────────────────────────────────────────────────────────────┘     │
│ ───────────── 共 5 个项目 · 已全部显示 ─────────────                │
└───────────────────────────────────────────────────────────────────┘
```

- 区块头 `h2`「全部项目」+ 右对齐 `--text-sm`「按开始时间倒序」。
- 卡片两两成行；**奇数收尾卡**跨满 12 列并在内部切成左右两栏（沿用现状 `.project-grid__item:last-child:nth-child(odd)` 的编辑式处理，保留）；只有 1 个项目时同样跨满并内部两栏，避免半屏空白。
- 奇数收尾卡的内部两栏：左栏 = 序号 + 标题 + meta + 状态 + 摘要；右栏 = 要点 + 技术栈 + 链接。`gap: --space-8`。

### 2.2 移动版（≤ 768）

```
项目 · 施工记录
项目
lede（最多 3 行）
─────────────────
┌ 5 个项目 ┐┌ 3 个进行中 ┐
└──────────┘└────────────┘
┌ N 项技术 ┐┌ 2026-11-02 ┐
└──────────┘└────────────┘
┌ 筛选 (1) ▾ ────────────┐  5 个项目
└────────────────────────┘
全部项目
[卡片 x5，单列]
──────── 共 5 个项目 · 已全部显示 ────────
```

- KPI 2 × 2；标签在值上方（同桌面）。
- 筛选区折叠为 `<details>`；`(1)` 为生效筛选组数；计数在 summary 行右侧（`aria-live`）。
- 卡片 `padding: --space-5`，摘要 clamp 3，链接换行后 `gap: --space-3`。
- 收尾卡的「内部两栏」在 ≤768 关闭，退化为普通单栏卡片。

### 2.3 断点切换行为

| 断点 | KPI | 筛选 | 列表 | 卡片内边距 | 收尾卡 |
|---|---|---|---|---|---|
| ≥1280 | 4 × 1 行 | 单行吸顶 | 2 列 | `--space-6` | 跨 12 + 内部 2 栏 |
| 1024–1279 | 4 × 1 行 | 单行吸顶 | 2 列 | `--space-6` | 跨 12 + 内部 2 栏 |
| 769–1023 | 2 × 2 | 单行不吸顶（允许换行） | 1 列 | `--space-6`（Card pad-md，不随断点变） | 普通卡（不跨栏） |
| ≤768 | 2 × 2 | 折叠 `<details>` | 1 列 | `--space-6`（同上） | 普通卡 |

### 2.4 KPI 数据映射（全部来自真实数据）

| # | 标签 | 值来源 | 单位 | 图标（闭集内） | 备注 |
|---|---|---|---|---|---|
| 1 | 项目 | `items.length` | 个 | `tabler:folders` | 排序后的真实条数 |
| 2 | 进行中 | `status === "active"` 计数 | 个 | `tabler:bolt` | 为 0 时**仍显示 0**（这是有效信息：没有在做的项目） |
| 3 | 技术 | `new Set(stack.flat())` 去重数 | 项 | `tabler:stack-2` | 0 显示 0（四块固定） |
| 4 | 数据更新 | `feed.updated`（绝对日期） | — | `tabler:clock` | `feed.stale` → 加「数据需更新」徽标；`updated` 为空显示 `—` |

- 现状的 `formatUpdated()`（输出「… · N 天前」）**不再用于可见文案**；页面改用 `feed.updated` 原值 + `feed.stale`（K1）。函数本身保留给需要相对时间的其它页面。

### 2.5 筛选区

| 组 | 类型 | 选项（按数据生成，零计数不渲染） | 过滤属性 |
|---|---|---|---|
| 状态 | 单选 | 全部 / 进行中 / 维护中 / 已归档 | `data-status` |
| 技术 | 多选（OR） | 由 5 个项目的 `stack` 去重生成；按出现次数降序，同频按字母序 | `data-stack`（`|` 分隔） |

- 现状数据：状态 = 进行中 3 / 维护中 2 / 已归档 0（按 K2「已归档」**不渲染**，数据补上归档项目后自动出现）。
- 技术选项可能 15–20 项：桌面允许换行成 2 行；≤1023 收进 `<details>` 面板并在面板内滚动，**不做横向滚动条**（横向滚动在触控板上是事故）。
- 结果文案：无筛选 `5 个项目`；有筛选 `3 / 5 个项目`；无结果 `无匹配`。
- 控件形态、尺寸、状态矩阵见 §1.6.2 / §1.6.3；本页只决定「选项从哪来」与「AND / OR」。
- 清除按钮：无筛选 `disabled`；有筛选可点，点击后所有组回到「全部」。

### 2.6 卡片族（`ProjectCard` v2）

结构：`序号 → 标题 / 周期·角色 / 状态徽标 → 摘要 → 要点 → 技术栈 → 链接`。

| 部位 | 规格 | token |
|---|---|---|
| 容器 | `Card variant="interactive" padding="md"`（surface / subtle 边框 / `--radius-lg` / `--space-6` / `gap: --space-3`）；内部 `gap: --space-3` | `Card`（DESIGN §5.6.5） |
| head | 3 列 `auto minmax(0,1fr) auto`，`gap: --space-3`，`align-items: start` | — |
| 序号 | 两位数字（`01`），`--font-mono`、`--text-xs`、`--color-fg-subtle`，`aria-hidden` | — |
| 标题 | 最多 2 行；`--font-serif`、`--text-lg`、600、`--leading-snug`、`--tracking-tight` | `--color-fg-heading` |
| meta | 周期 `·` 角色，单行省略；`--text-sm`、`--leading-normal` | `--color-fg-muted` |
| 状态徽标 | 见 §5.5：进行中 → `success`；维护中 → `info`；已归档 → `neutral` | status tokens |
| 摘要 | `--text-sm`、`--leading-relaxed`；clamp 3（密度档 2） | `--color-fg-default` |
| 要点 | `<ul>`，`li::marker { color: --color-accent-solid }`；最多显示 3 条（数据里就是 3 条，不额外裁剪） | `--text-sm` / `--color-fg-default` |
| 技术栈 | `Tag tone="neutral" size="sm"`，换行，`gap: --space-1` | Tag 自带 token |
| 链接 | `Link` inline，`--text-sm` / 500 / `--color-fg-link`；外链 `target="_blank" rel="noopener noreferrer"` + `Icon tabler:arrow-up-right size="xs"`；`gap: --space-4` | `--color-fg-link` |
| hover | `border-color: --color-border-default` + `--shadow-3`；`--duration-fast` / `--ease-standard` | — |
| 密度档 | `padding: --space-5`；`gap: --space-2`；摘要 clamp 2 | — |

**禁止**：整卡 `tabindex` / `role="link"`、hover 位移、给标题加渐变/下划线、徽标只给颜色不给文字。

### 2.7 四类状态

| 类 | 触发 | 渲染 | 不渲染 | 验收选择器 |
|---|---|---|---|---|
| 无数据 | `PUBLIC_PROJECTS_STATE=empty` / 真实 `source-empty` | 页头 + 区块头 + `DataState kind="empty"`（图标 `tabler:folders`，标题「还没有项目」） | KPI / 筛选 / 末页 | `[data-projects-status="empty"]` + `[data-projects-empty]` |
| 加载中 | `PUBLIC_PROJECTS_STATE=loading` | 页头 + 4 骨架块 + 筛选骨架 + 2 卡片骨架；`aria-busy="true"` | 真实条目 / 计数 | `[data-projects-status="loading"]` + `[aria-busy="true"]` |
| 失败 | `PUBLIC_PROJECTS_STATE=error` / 真实 `source-invalid` | 页头 + 区块头 + `DataState kind="error"`（Alert + 原因代码 + 「重新加载本页」链接） | KPI / 筛选 / 列表 / 末页 | `[data-projects-status="error"]` + `[data-projects-error]` |
| 边界 B-1 | 超长标题/摘要 | 标题 2 行、摘要 3 行、meta 1 行、stack 换行 | — | 无横向溢出（e2e 断言） |
| 边界 B-2 | 计数 ≥ 1000 | 千分位，不撑破 KPI 块 | — | 文本匹配 `1,234` |
| 边界 B-3 | — | 项目页无分组，不适用 | — | — |
| 边界 B-4 | 未知 status | 中性徽标「未知」，`data-status` 保留原值 | — | 徽标文本 = 未知 |
| 边界 B-5 | 末页 | `共 N 个项目 · 已全部显示` | — | `.entity-list__end` 文本 |
| 边界 B-6 | ≥24 条 | 密度档 | — | `[data-density="compact"]` |
| 边界 B-7 | 筛选无结果 | 「没有匹配的项目」+ 清除筛选按钮 | 末页标记 | `[data-empty="filtered"]` |
| 边界 B-8 | `dropped > 0` | 列表上方 notice | — | `[data-projects-dropped]` |

### 2.8 a11y 与焦点顺序

`skip-link → 页头导航 → 语言/主题 → 状态组（全部 / 进行中 / 维护中，零计数选项不渲染）→ 技术组（多选）→ 清除 → 5 张卡（按视觉顺序，每卡内 1–2 个外链）→ 末页 → 页脚`。

- 只有 1 个 `<h1>`；区块 `h2`；卡片标题 `h3`。
- 卡内序号是装饰（`aria-hidden`），不参与名称计算。
- 状态徽标读作「进行中」，不是「绿点」。

### 2.9 与现状的差异（实现必须改的）

- 页头的 `entities-chip` 元信息行 → 移除，数字迁入 KPI 区（同一组数字不出现两次）。
- 页头 / 区块头 / 空错态 / 卡片壳改用共享件：`PageHero` / `SectionHead` / `DataState` / `Card`（M8-6）；页内只保留卡片**内部**排版。
- 卡片内部样式仍在 `src/styles/pages/entities.css`（C 层卡片不带 `<style>`，沿用现状约定）；**不再自带边框/圆角/阴影**（交给 Card）。
- 收尾卡的 `:last-child:nth-child(odd)` 规则**保留**，但只在 ≥1024 生效；≤1023 时按普通卡处理。
- 新增筛选区 → 新增 `entity-filter` 样式块 + 1 个共享 JS 模块；列表页 JS 预算 ≤28KB。

---

## 3. 设备页 `/devices/`

### 3.1 桌面主方案（≥ 1024）

```
┌ ── 设备 · 装备台 ──────────────────────────────────────────────┐
│ 设备                                                          │
│ 这个站点从哪几台机器上写出来、跑起来……                          │
│ ───────────────────────────────────────────────────────────── │
│ ┌ 5 台设备 ┐┌ 5 台在用 ┐┌ N 项规格 ┐┌ 数据更新 2026-11-04 ┐    │
│ ┌ 吸顶筛选条 ────────────────────────────────────────────┐    │
│ │ 类别：全部 5 · 计算机 4 · 网络 1        5 台设备  清除筛选 │    │
│ │ 状态：全部 5 · 在用 5                                    │    │
│ └────────────────────────────────────────────────────────┘    │
│ 计算机                                             4 台设备      │
│ ┌ 卡片（6 列）───────────┐┌ 卡片（6 列）───────────┐            │
│ └────────────────────────┘└────────────────────────┘            │
│ 网络                                               1 台设备      │
│ ┌ 卡片（6 列）───────────┐                                      │
│ └────────────────────────┘                                      │
│ ───────────── 共 5 台设备 · 已全部显示 ─────────────             │
└───────────────────────────────────────────────────────────────┘
```

- 组头 `h2` = 类别名（`deviceCategoryLabel()`），右侧计数；组顺序 = `DEVICE_CATEGORY_ORDER`（既有常量），不提供排序控件。
- **2 列，不用 3 列**：卡片含「名称 + 分类·跨度 + 状态 + 最多 5 项规格 + 2–3 行说明 + 链接」，3 列下每列约 1/3 宽会让规格与说明反复折行。单卡组（如「网络」）只占 1 列（跨栏会让它看起来像重点设备）。
- 空组不渲染（K2 同源规则）。

### 3.2 移动版（≤ 768）

```
设备 · 装备台
设备
lede
──────────────
[5 台设备][5 台在用]
[N 项规格][2026-11-04]
[筛选 (1) ▾]        5 台设备
计算机                4 台设备
[卡片]
[卡片]
[卡片]
[卡片]
网络                  1 台设备
[卡片]
──── 共 5 台设备 · 已全部显示 ────
```

- 单列；组头之间 `--space-8`。
- 规格 chip 允许 2 列（`grid-template-columns: repeat(2, minmax(0,1fr))`），超长规格换行不截断。

### 3.3 断点切换行为

| 断点 | KPI | 筛选 | 列表 | 组间距 | 卡片 |
|---|---|---|---|---|---|
| ≥1280 | 4 × 1 行 | 单行吸顶 | 2 列 | `--space-12` | 桌面规格 |
| 1024–1279 | 4 × 1 行 | 单行吸顶 | 2 列 | `--space-12` | 桌面规格 |
| 769–1023 | 2 × 2 | 单行不吸顶 | 1 列 | `--space-8` | `Card padding="md"` |
| ≤768 | 2 × 2 | 折叠 `<details>` | 1 列 | `--space-8` | `Card padding="md"`，规格 2 列 |

### 3.4 KPI 数据映射

| # | 标签 | 值来源 | 单位 | 图标 | 备注 |
|---|---|---|---|---|---|
| 1 | 设备 | `items.length` | 台 | `tabler:devices` | — |
| 2 | 在用 | `status === "in-use"` | 台 | `tabler:bolt` | 0 也显示 |
| 3 | 规格 | `new Set(specs.flat())` 去重数 | 项 | `tabler:cpu` | 0 显示 0（四块固定） |
| 4 | 数据更新 | `feed.updated` | — | `tabler:clock` | stale → 徽标；空值显示 `—` |

### 3.5 筛选区

| 组 | 类型 | 选项 | 过滤属性 |
|---|---|---|---|
| 类别 | 单选 | 全部 / 计算机 / 显示 / 网络 / 音频 / 外设 / 其他（**只渲染有数据的类别**；顺序同 `DEVICE_CATEGORY_ORDER`） | `data-category` |
| 状态 | 单选 | 全部 / 在用 / 备用 / 退役（零计数不渲染） | `data-status` |

- 现状：类别 = 计算机 4 / 网络 1；状态 = 在用 5；因此今天只出现 2 个类别选项、1 个状态选项（按 K2）。
- 跨组 AND：选「计算机 + 在用」→ 只显示计算机组里在用的卡；「网络」组整组消失。
- 组头计数在筛选下**仍显示组内总数**（不改成 `x / y`），因为组内只有一种类别，数字变化会让组头语义变成「筛选结果」——设备页的组头是「导航」不是「计数」。**技能页例外**（见 4.5）。
- 控件形态与状态见 §1.6.2 / §1.6.3。

### 3.6 卡片族（`DeviceCard` v2）

| 部位 | 规格 | token |
|---|---|---|
| 容器 | 同 ProjectCard：`Card variant="interactive" padding="md"` | `Card`（DESIGN §5.6.5） |
| head | 3 列 `auto minmax(0,1fr) auto` | — |
| 序号 | `--font-mono` / `--text-xs` / `--color-fg-subtle` / `aria-hidden` | — |
| 名称 | **sans**（技术名不衬线）、`--text-lg` / 600 / `--leading-snug`；最多 2 行，**不省略**；`overflow-wrap: anywhere` | `--color-fg-heading` |
| meta | 类别 `·` 时间跨度；`--text-sm` / `--color-fg-muted`；跨度缺省时只显示类别（不写「至今」以外的猜测） | — |
| 状态徽标 | 在用 → `success`；备用 → `info`；退役 → `neutral`；未知 → `neutral`「未知」 | status tokens |
| 规格 | `<ul>` 2 列网格（`gap: --space-1 --space-3`）；每项 chip：`--color-bg-sunken` / `--radius-xs` / `padding: --space-1 --space-2` / `--font-mono` / `--text-xs` / `--color-fg-code`；空数组时不渲染 `<ul>` | — |
| 说明 | `--text-sm` / `--leading-relaxed` / clamp 3 | `--color-fg-default` |
| 链接 | 同 ProjectCard | `--color-fg-link` |
| hover | 同 ProjectCard | — |

**禁止**：规格用逗号连成一行（扫读成本高）、名称用衬线（型号不是标题）、状态只给圆点。

### 3.7 四类状态

| 类 | 触发 | 渲染 | 验收选择器 |
|---|---|---|---|
| 无数据 | `PUBLIC_DEVICES_STATE=empty` | 页头 + 区块头 + `DataState kind="empty"`（图标 `tabler:devices`，标题「还没有设备记录」） | `[data-devices-status="empty"]` + `[data-devices-empty]` |
| 加载中 | `PUBLIC_DEVICES_STATE=loading` | 4 骨架块 + 筛选骨架 + 2 卡片骨架；`aria-busy` | `[data-devices-status="loading"]` |
| 失败 | `PUBLIC_DEVICES_STATE=error` | `DataState kind="error"`（Alert + 原因 + 重试链接） | `[data-devices-error]` |
| 边界 B-1 | 超长设备名 | 2 行、不省略、`overflow-wrap: anywhere` | 无横向溢出 |
| 边界 B-2 | 规格项数很多（> 8） | chip 网格自动增行，不截断；卡片随之变高，同行卡片等高（grid stretch） | — |
| 边界 B-3 | 空分组（某类别 0 台） | 组不渲染 | 组数 = `data-devices-groups` |
| 边界 B-4 | 未知 category / status | 中性徽标 + 原始 `data-*` 保留；分类名回退「其他」 | 徽标文本 |
| 边界 B-5 | 末页 | `共 N 台设备 · 已全部显示` | `.entity-list__end` |
| 边界 B-6 | ≥24 台 | 密度档 | `[data-density="compact"]` |
| 边界 B-7 | 筛选无结果 | 「没有匹配的设备」+ 清除筛选 | `[data-empty="filtered"]` |
| 边界 B-8 | `dropped > 0` | notice 行 | `[data-devices-dropped]` |

### 3.8 a11y 与焦点顺序

`skip-link → 页头导航 → 类别组 → 状态组 → 清除 → 分组内卡片（按组顺序、组内视觉顺序）→ 末页 → 页脚`。

- 组容器 `role="group"` + `aria-label`（「类别」「状态」），不把 chip 组做成 `tablist`（没有面板语义，`aria-pressed` 更准确）。
- 每个 `<section>` 有 `aria-labelledby` 指向自己的 `h2`。
- 状态徽标读作文字；`data-device-status` 仅供实现与 e2e，不参与可访问名称。

### 3.9 与现状的差异（实现必须改的）

- `entities-b.css` 里的 `.device-grid__item:only-child { grid-column: 1 / -1 }` **删除**：单卡组只占 1 列（§3.1）。
- 网格列宽从 `minmax(min(100%, 28rem), 1fr)` 改为 2 列 / 1 列（不再写 rem 字面量）。
- 页头 `entities-chip` 行移除；KPI 迁入 §1.5；页头 / 区块头 / 空错态 / 卡片壳改用 `PageHero` / `SectionHead` / `DataState` / `Card`。
- 规格从「一行 chip 串」改为 2 列网格（§3.6），卡片高度允许随规格条数增长。
- 未知 `status` / `category` 加中性兜底（B-4），契约层与门禁不变。

---

## 4. 技能页 `/skills/`

### 4.1 桌面主方案（≥ 1280）

```
┌ ── 技能 · 能力地图 ─────────────────────────────────────────────┐
│ 技能                                                          │
│ 按「解决哪类问题」分组……                                        │
│ ───────────────────────────────────────────────────────────── │
│ ┌ 4 个领域 ┐┌ 19 项技能 ┐┌ 2 项深耕 ┐┌ 数据更新 2026-11-01 ┐     │
│ ┌ 吸顶筛选条 ─────────────────────────────────────────────┐    │
│ │ 领域：全部 4 · 前端与设计系统 5 · 自动化与后端 5 …  19 项技能  清除筛选 │
│ │ 等级：全部 19 · 探索中 1 · 常用 6 · 熟练 10 · 深耕 2       │    │
│ │ 刻度说明：▮▯▯▯ 探索中   ▮▮▯▯ 常用   ▮▮▮▯ 熟练   ▮▮▮▮ 深耕   │    │
│ └─────────────────────────────────────────────────────────┘    │
│ ┌ 分组面板（6 列）──────┐┌ 分组面板（6 列）──────┐              │
│ │ 01 前端与设计系统 5 项 ││ 02 自动化与后端 5 项  │              │
│ │ 名称        熟练 ▮▮▮▯ ││ …                     │              │
│ │ 备注…                 ││                       │              │
│ └───────────────────────┘└───────────────────────┘              │
│ ┌ 分组面板（6 列）──────┐┌ 分组面板（6 列）──────┐              │
│ │ 03 基础设施 5 项      ││ 04 协作与流程 4 项    │              │
│ └───────────────────────┘└───────────────────────┘              │
│ ─────── 共 4 个领域 · 19 项技能 · 已全部显示 ───────             │
└───────────────────────────────────────────────────────────────┘
```

- 分组面板 2 列（≥1280）；1024–1279 降为单列（面板内容行较长，1/2 宽会把「名称 + 等级 + 刻度」挤成两行）。
- 刻度说明（legend）放在筛选条内部最后一行：4 组「刻度 + 文字」，`--text-xs` / `--color-fg-muted`，`gap: --space-4`；≤768 换行成 2 × 2。
- 分组顺序：按组 `updated` 倒序（现状），UI 不提供排序控件。

### 4.2 移动版（≤ 768）

```
技能 · 能力地图
技能
lede
──────────────
[4 个领域][19 项技能]
[2 项深耕][2026-11-01]
[筛选 (1) ▾]      19 项技能
▮▯▯▯ 探索中   ▮▮▯▯ 常用
▮▮▮▯ 熟练     ▮▮▮▮ 深耕
01 前端与设计系统        5 项
名称            熟练 ▮▮▮▯
2024 · 备注（2 行）
────────────────────
02 自动化与后端          5 项
…
──── 共 4 个领域 · 19 项技能 · 已全部显示 ────
```

- 单列；组头下的技能行用 `border-block-start: 1px --color-border-subtle` 分隔，首行无边框。
- 行内布局：`名称（1fr）｜等级文字（auto）｜刻度（auto）`；备注另起一行，`--text-sm` / clamp 2。
- 等级文字在 ≤450 时可隐藏（只留刻度）？**不允许**：等级必须始终有文字（N5），刻度是装饰。

### 4.3 断点切换行为

| 断点 | KPI | 筛选 | 分组面板 | 技能行 | legend |
|---|---|---|---|---|---|
| ≥1280 | 4 × 1 行 | 单行吸顶 | 2 列 | 3 列网格（名称/等级/刻度） | 1 行 4 组 |
| 1024–1279 | 4 × 1 行 | 单行吸顶 | 1 列 | 同上 | 1 行 4 组 |
| 769–1023 | 2 × 2 | 单行不吸顶 | 1 列 | 名称 + 等级/刻度同列换行 | 2 × 2 |
| ≤768 | 2 × 2 | 折叠 `<details>` | 1 列 | 同上 | 2 × 2 |

### 4.4 KPI 数据映射

| # | 标签 | 值来源 | 单位 | 图标 | 备注 |
|---|---|---|---|---|---|
| 1 | 领域 | `items.length`（组数） | 个 | `tabler:tags` | 现状 `tabler:categories` **不在 sprite 闭集**，会渲染 `?`，本卡一并修掉 |
| 2 | 技能 | 各组 `items.length` 之和 | 项 | `tabler:tool` | — |
| 3 | 深耕 | `level === "deep"` 计数 | 项 | `tabler:brain` | 0 也显示（「没有深耕项」是事实） |
| 4 | 数据更新 | `feed.updated` | — | `tabler:clock` | stale → 徽标；空值显示 `—` |

### 4.5 筛选区

| 组 | 类型 | 选项 | 过滤属性 |
|---|---|---|---|
| 领域 | 单选 | 全部 + 各组标题（零计数不渲染；组数 ≥ 1 时全部） | `data-group-id` |
| 等级 | 单选 | 全部 / 探索中 / 常用 / 熟练 / 深耕（零计数不渲染） | `data-level` |

- 组头计数：无筛选 `5 项`；有筛选 `3 / 5 项`（技能页的组头是「本组还剩多少」，与设备页不同 —— 因为技能组的成员是同一类内容，读者在筛等级时确实需要知道每组剩多少）。
- 「全部」计数 = 全部技能数（19）。
- 跨组 AND；**领域与等级可以同时生效**。
- 控件形态与状态见 §1.6.2 / §1.6.3；本页唯一差异是**组头计数会随筛选变化**（`3 / 5 项`）。

### 4.6 分组面板与技能行

| 部位 | 规格 | token |
|---|---|---|
| 面板 | `Card variant="flat" padding="md"`（surface / `1px` subtle / `--radius-lg` / `--space-6`） | `Card`（DESIGN §5.6.5） |
| 组头 | `auto minmax(0,1fr) auto`；序号 mono `--text-xs` `--color-fg-subtle`；标题 `--font-serif` `--text-xl` 600 `--leading-tight`；说明 `--text-sm` `--color-fg-muted` clamp 2；计数 `--text-sm` `--color-fg-muted` `tabular-nums` | — |
| 行 | `grid-template-columns: minmax(0,1fr) auto auto`；`gap: --space-3`；`padding-block: --space-3`；行间 `1px --color-border-subtle`（首行无） | — |
| 名称 | sans `--text-base` 600 / `--color-fg-default`；`overflow-wrap: anywhere` | — |
| 等级 | `--text-xs` 600 / `--color-fg-muted`；不单独上色（等级不是状态） | — |
| 刻度 | `SkillMeter`：4 段，每段 `inline-size: --space-5`、`block-size: --space-1`、`--radius-pill`、`gap: --space-1`；亮段 `--color-accent-solid`，暗段 `--color-border-subtle`；`aria-hidden` | — |
| 备注 | `--text-sm` / `--leading-normal` / `--color-fg-muted` clamp 2；`since` 前置 `--font-mono` / `--text-xs` / `--color-fg-subtle` + `·` | — |
| hover | **无**（行不可点；给不可点的行加 hover 是欺骗） | — |

### 4.7 四类状态

| 类 | 触发 | 渲染 | 验收选择器 |
|---|---|---|---|
| 无数据 | `PUBLIC_SKILLS_STATE=empty` | 页头 + 区块头 + `DataState kind="empty"`（图标 `tabler:tool`，标题「还没有技能条目」） | `[data-skills-status="empty"]` |
| 加载中 | `PUBLIC_SKILLS_STATE=loading` | 4 骨架块 + 筛选骨架 + 2 面板骨架 | `[data-skills-status="loading"]` |
| 失败 | `PUBLIC_SKILLS_STATE=error` | `DataState kind="error"`（Alert + 原因 + 重试链接） | `[data-skills-error]` |
| 边界 B-1 | 超长技能名 / 备注 | 名称 2 行、备注 2 行；刻度与等级始终与名称首行对齐（`align-items: baseline`） | 无横向溢出 |
| 边界 B-2 | 单组技能很多（> 12） | 面板自然增高；2 列面板同行等高（grid stretch），不留断裂背景 | — |
| 边界 B-3 | 空分类 / 筛选后空组 | 面板不渲染 | 面板数 = `data-skills-groups` 的可见子集 |
| 边界 B-4 | 未知 level | 文字「未知」+ 刻度 0 段；不抛错 | 文本 |
| 边界 B-5 | 末页 | `共 N 个领域 · M 项技能 · 已全部显示` | `.entity-list__end` |
| 边界 B-6 | ≥24 项 | 密度档（行 `padding-block: --space-2`） | `[data-density="compact"]` |
| 边界 B-7 | 筛选无结果 | 「没有匹配的技能」+ 清除筛选 | `[data-empty="filtered"]` |
| 边界 B-8 | `dropped > 0` | notice 行 | `[data-skills-dropped]` |

### 4.8 a11y 与焦点顺序

`skip-link → 页头导航 → 领域组 → 等级组 → 清除 → 面板 1 行（无链接则跳过整组）→ 面板 2 … → 末页 → 页脚`。

- 技能行**不可聚焦**（没有链接、没有展开）→ 面板内可能完全没有可聚焦元素，这是允许的（Tab 直接跳到下一个面板/页脚）。
- 等级与刻度：文字是语义，刻度 `aria-hidden`；读屏只念「熟练」，不念「四个方块」。
- 组头 `h2`、行内名称 `h3`（与 DESIGN 的 h1→h2→h3 层级一致）。

### 4.9 与现状的差异（实现必须改的）

- 页头 `tabler:categories` **不在 sprite 闭集**（`src/components/Icons/sprite.ts`），今天渲染成 `?`；改用 `tabler:tags`。
- `entities-chip` 元信息行移除；KPI 迁入 §1.5；「分档怎么读」legend 移入筛选区；页头 / 区块头 / 空错态 / 面板壳改用 `PageHero` / `SectionHead` / `DataState` / `Card`。
- `SkillGroup.astro` → `SkillGroupPanel`：组头保留，技能行拆成 `SkillRow`（行内 3 列 + 备注行），不再用「刻度条是唯一等级线索」的排法。
- `.skill-groups` 从单列改为 ≥1280 两列面板网格；面板内行间距用 `--space-3`。
- 筛选选项由数据生成（等级 4 档固定，领域按组生成），零计数不渲染。

---

## 5. 组件规格表

### 5.0 跨卡对齐（先读：为什么不从零造组件）

同期 `26-m8-6-component-inventory.md` 的盘点结论要求为 M8 内容页抽 3 个共享件（`PageHero` / `SectionHead` / `DataState`，地基卡**尚未落地**），并把「页壳 / 序号 / Pagination / 新造 Skeleton / 卡片 props 扩展」明确判为不做。**本规格与它对齐，不自造第二套**：

| 需求 | 采用 | 来源 | 本规格的差异 |
|---|---|---|---|
| 页头（kicker/h1/lede/分隔线） | `PageHero` | M8-6 §7.1（`UI/molecule`） | `meta` 传空（数字由 KPI 承担） |
| 区块头（h2 + 右侧说明） | `SectionHead` | M8-6 §7.2（`UI/atom`） | `meta` 传计数字符串（i18n 由页面拼） |
| 空态 / 错误态 | `DataState`（`kind="empty" \| "error"`） | M8-6 §7.3（`UI/molecule`） | 筛选无结果 = `kind="empty"` + 自定义 icon/copy + `action` 放「清除筛选」 |
| 卡片壳 | `Card variant="interactive" padding="md"` | DESIGN §5.6.5（`UI/atom`，已在用） | 卡片只写**内部**排版；边框/圆角/阴影/hover/focus-within/reduced-motion 全由 Card 负责 |
| 加载中骨架 | `Skeleton`（atom，已有） | DESIGN §5.6.12 / `UI/atom/Skeleton.astro` | 只接进预览分支，不改 props |
| 分页 | 不启用 | 与 M8-6 O4 一致 | 末页用内联标记（§1.7.4），Pagination 仅登记 |

由此，**本轮真正新增的只有 8 个 C 层页面组件**（`KpiRow`、`KpiTile`、`FilterBar`、`FilterChip`、`StatusPill`、`SkillGroupPanel`、`SkillRow`、`SkillMeter`）。C 层是既有的「页面展示组件」归属层（`src/components/C/`：ProjectCard / DeviceCard / SkillGroup 已在此），**不进 12 个核心 atom 的分母**，因此不触发 `verify-component-inventory` 的 P9 扩容决策。

**依赖顺序**：三张实现卡依赖 M8-6 地基卡（`PageHero` / `SectionHead` / `DataState`）落地。若地基卡未合并且必须并行：页头按 §1.4 的内联规格实现、区块头用现有 `entities-section__head`、空/错态沿用现有标记，**不新建第二套组件文件**；地基卡合并后统一替换（替换只改引用，不改版式）。

### 5.1 总表

**A. 复用（不自造）**

| 组件 | 层级 | 用在 | 本规格怎么用 | a11y 已由组件负责 |
|---|---|---|---|---|
| `PageHero` | molecule | 三页页头 | 传 kicker/title/lede；`meta=[]`；`divider` 默认 | 单一 `h1`、短尺 `aria-hidden`、`id` 供 `aria-labelledby` |
| `SectionHead` | atom | 三页区块头 / 设备与技能组头 | `title` + `meta`（计数）+ `id` | `h2` 不跳级、`id` 必填、≤768 折行 |
| `DataState` | molecule | 三页空态 / 错误态 / 筛选无结果 | empty：icon+title+message；error：title+message+code+action | 静态空态无 `role=status`；error 走 Alert `role=alert` |
| `Card` | atom | 项目卡 / 设备卡 / 技能面板外壳 | `variant="interactive"`（项目/设备）或 `flat`（技能面板）、`padding="md"` | `focus-within` 焦点环、hover 仅 `hover:hover`、reduced-motion |
| `Button` / `Link` / `Tag` / `Alert` / `Icon` | atom/molecule | 清除筛选、重试、技术栈、错误提示、图标 | 按各自规格，不扩 props | 各自规格 |

**B. 新增（C 层，`src/components/C/`）**

| 组件 | 层级 | Props（关键） | 状态 | 尺寸 / token 要点 | a11y 要点 |
|---|---|---|---|---|---|
| `KpiRow` | molecule | `items: KpiTile[]` | default（`status!=="ok"` 时整块不渲染） | 4/2 列；gap `--space-4`/`--space-3` | `<dl>` 语义；不可聚焦 |
| `KpiTile` | atom | `label`、`value`、`unit?`、`icon?`、`stale?` | default / stale | surface + `--radius-lg` + `--space-5`；值 `--text-2xl` | `dt`/`dd` 成对；徽标带文字 |
| `FilterBar` | organism | `groups`、`result`、`clearLabel`、`collapsedLabel` | default / filtered / no-results / collapsed / expanded | 吸顶 ≥1024；面板 `max-block-size: calc(--layout-content / 3)` | `role="group"`；`aria-live`；`<details>` |
| `FilterChip` | atom | `label`、`value`、`count?`、`selected` | default / hover / focus-visible / selected | 高 `--space-9`（桌面）/`--space-11`（≤1023）；`--radius-pill` | `aria-pressed`；check 图标第二通道 |
| `StatusPill` | atom | `label`、`tone: success\|info\|neutral\|warning` | 静态 4 tone | `--radius-pill`；高 `--space-6`；`--text-xs` | 文字即语义；`data-*` 不参与名称 |
| `SkillMeter` | atom | `value (1–4)`、`max=4` | 静态 | 段 `--space-5` × `--space-1`；gap `--space-1` | `aria-hidden`；文字另给 |
| `SkillGroupPanel` | organism | `group`、`index`、`locale`、`visibleCount?` | default / filtered / empty（不渲染） | Card 壳 + `--space-6`；组头 `--text-xl` | `<section aria-labelledby>`；`h2`/`h3` 不跳级 |
| `SkillRow` | molecule | `skill`、`locale` | default / long-text | 行 `padding-block: --space-3`；3 列网格 | 不可聚焦；等级有文字 |

**C. 页面内联（明确不抽组件）**

| 件 | 原因 |
|---|---|
| 末页标记（`共 N 个项目 · 已全部显示`） | 3 处各 6 行 CSS，抽组件要付 Props/States/a11y 三份文档的成本；文案还要 i18n（M8-6 O3/O4 同判据） |
| 密度档 `data-density="compact"` | 是页面容器上的属性，不是组件 |

**修改既有组件**：`ProjectCard` / `DeviceCard` / `SkillGroup`（→`SkillGroupPanel`）只改**内部排版**与外壳改用 `Card`；`props` 不新增（`dense` 用容器 `data-density` 驱动样式，不改接口）。

C 层组件的 `Props` 命名遵守 DESIGN §5.5：`variant` 管形状、`tone` 管颜色、`size` 管尺度，状态用原生属性。

- 若 PO 认为其中某个 C 层组件应升级为系统 atom（例如 `StatusPill`），另开 M9 卡：补 Props/States/a11y 文档 + 更新 `component-inventory.json` + 让它出现在 `/design/atoms/`，并先落 P9 分母决策。

### 5.2 `FilterBar`

**Props**

| 名称 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `groups` | `{ id, label, kind: "single"|"multi", attr: string, options: { value, label, count }[] }[]` | — | 选项由页面从真实数据生成；`count = 0` 的选项**不进数组** |
| `result` | `{ visible: number, total: number, unit: string }` | — | 计数文案由页面拼好，组件不写自然语言 |
| `clearLabel` / `collapsedLabel` | `string` | — | i18n 由页面注入 |

**States**：default / filtered / no-results / collapsed / expanded（矩阵见 §1.6.3）。`disabled` 不适用 —— 数据不可用时整个筛选区不渲染。

**消费 token（白名单）**：`--color-bg-canvas`、`--color-bg-surface`、`--color-bg-hover`、`--color-bg-selected`、`--color-fg-default`、`--color-fg-muted`、`--color-border-subtle`、`--color-border-default`、`--color-border-strong`、`--color-border-accent`、`--color-ring-focus`、`--space-1…6`、`--space-9`、`--space-11`、`--radius-xs/md/lg/pill`、`--text-xs/sm`、`--leading-none/normal`、`--font-weight-medium/semibold`、`--z-sticky`、`--layout-header-height`、`--layout-content`、`--duration-fast`、`--ease-standard`。

**禁止**：横向滚动容器、自定义下拉（native `<select>` 也不行 —— 选项带计数与多选，原生控件做不到且样式不可控）、筛选时重排条目、把 chip 做成 `<a href>`（不产生 URL）。

### 5.3 `FilterChip`

| 状态 | 视觉 | ARIA |
|---|---|---|
| default | 透明底 / `1px --color-border-default` / `--color-fg-default` | `aria-pressed="false"` |
| hover（`hover:hover`） | `--color-bg-hover` + `--color-border-strong` | — |
| active | 同 hover（不位移） | — |
| focus-visible | 2px `--color-ring-focus` + offset 2px | — |
| selected | `--color-bg-selected` + `1px --color-border-accent` + check 图标 | `aria-pressed="true"` |

- 计数 `<span>`：`--text-xs` / `tabular-nums` / `--color-fg-muted`（选中时 `--color-fg-default`，因为 `fg-muted` 在 `bg-selected` 上 light 只有 4.11，见附录 C）。
- 指针目标：桌面 `min-block-size: --space-9`；≤1023 `--space-11`。
- **`disabled` 不适用**（零计数选项不渲染；数据不可用时整块筛选区不渲染）。
- 禁止：只用底色表达选中、无 `type="button"`、`aria-pressed` 与视觉不同步。

### 5.4 `KpiTile` / `KpiRow`

- Props：`label`、`value`（number|string）、`unit?`、`icon?`（闭集名）、`stale?`、`hint?`（`<dd>` 后的补充，暂不使用）。
- 状态：default / stale。**没有 hover / focus / disabled**（不可交互）。
- 尺寸：见 §1.5；值 `--text-2xl`、标签 `--text-xs`。
- a11y：`<dl>` → `<div>` → `<dt>`/`<dd>`；图标 `aria-hidden`；`stale` 徽标是文字，读屏可读。
- 禁止：把 KPI 做成按钮、把 0 值隐藏（第 2/3 类除外，见各页映射）、用 `--text-display`。

### 5.5 `StatusPill`

| tone | 场景 | 颜色 | 边框 |
|---|---|---|---|
| `success` | 项目进行中 / 设备在用 | `--color-status-success-fg` on `--color-status-success-bg` | `--color-status-success-border` |
| `info` | 项目维护中 / 设备备用 | `--color-status-info-fg` on `--color-status-info-bg` | `--color-status-info-border` |
| `neutral` | 已归档 / 退役 / 未知 | `--color-fg-muted` on 透明 | `--color-border-default` |
| `warning` | 预留（数据过期等） | `--color-status-warning-fg` on `--color-status-warning-bg` | `--color-status-warning-border` |

- 结构：`<span class="status-pill" data-tone>` + 圆点（`--space-1` 见方，`--radius-pill`，`background: currentColor`）+ 文案；`--text-xs` / 600 / `--leading-none` / `padding: --space-1 --space-3` / `--radius-pill`。
- a11y：文字必须在 DOM 里；圆点 `aria-hidden`。禁止只给颜色。

### 5.6 `SkillMeter` / `SkillRow`

- `SkillMeter`：4 段；`value` 决定亮段数；`aria-hidden="true"`；不接收颜色 props（亮段固定 `--color-accent-solid`，暗段固定 `--color-border-subtle`）。
- `SkillRow`：网格 3 列；名称 `--text-base` 600；等级文字 `--text-xs` 600；备注 `--text-sm`；`since` mono `--text-xs`。
- 状态：default / long-text（clamp 生效）。无 hover（行不可点）。
- 禁止：百分比、进度条动画、按等级换颜色的整行底色。

### 5.7 卡片三件

| 组件 | 关键差异 | 不可省略的内容 | 可以裁掉的内容 |
|---|---|---|---|
| `ProjectCard` | 序列号 + 状态 + 周期/角色 | 标题、状态、摘要、技术栈 | 要点条数（数据驱动，最多 3 条）、角色（缺省不渲染） |
| `DeviceCard` | 序列号 + 状态 + 分类/跨度 | 名称、状态、规格、说明 | 跨度（缺省只显示分类）、链接（可为空） |
| `SkillGroupPanel` | 组标题 + 组计数 + 行列表 | 组标题、技能名称、等级文字 | 组说明、备注、`since`（都可空） |

共同禁令：整卡可点、卡片 hover 位移、卡片内嵌 `<button>`、用 `--shadow-*` 表达层级以外的装饰。

**外壳统一用 `Card`**（DESIGN §5.6.5 / M8-6 §6.1）：`ProjectCard` / `DeviceCard` 用 `variant="interactive" padding="md"`（hover = border-default + shadow-3、focus-within 焦点环、reduced-motion 全由 Card 负责）；`SkillGroupPanel` 用 `variant="flat" padding="md"`。三者都**不再自带边框/圆角/阴影/内边距**，只写内部网格与排版。

### 5.8 状态件（全部复用 `DataState` + 页面内联）

#### 5.8.1 空态（`DataState kind="empty"`）

`variant="data"`（数据为空）：`icon` = `tabler:folders|devices|tool`，`title`/`message` 由页面 `copy` 给，**不传 `action`**。
`variant="filtered"`（筛选无结果）：同一个 `kind="empty"`，`icon` = `tabler:focus-centered`，`title` = 「没有匹配的……」，`message` = 一行操作建议，`action` slot 放 `Button variant="ghost" size="md"`「清除筛选」。
尺寸、圆、标题层级、`role` 语义全部由 `DataState`（M8-6 §7.3）负责：icon 圆 `--space-12`、标题 `<h2>` `--text-xl`、**静态空态不加 `role="status"`**。
**禁止**：在页面里再写一份空态 CSS；两套空态共用 `DataState`，只用 props 区分。

#### 5.8.2 加载骨架（复用 `Skeleton` atom）

预览分支里：KPI 4 × `Skeleton variant="block"`、筛选条 1 × `Skeleton variant="text"`、卡片 2 × `Skeleton variant="block"`；每块传 `loadingLabel`（i18n，文案如「正在加载项目」）。
组件自带 `role="status"` + `aria-busy="true"` + `aria-live="polite"`，形状 `aria-hidden`；**不加 spinner、不写进度百分比、不写假数据文本**。
`Skeleton` 的块高由父容器决定（不传 `ratio`）：KPI 块 `block-size: --space-14`、卡片块 `block-size: --space-24`。

#### 5.8.3 错误态（`DataState kind="error"`）

`title`（「……读取失败」）+ `message`（「页面其余部分不受影响」）+ `code`（`issue.code`，DataState 渲染成 mono 原因行）+ `action` slot 的 `Link`「重新加载本页」。
**禁止**：把错误渲染成空态（两者语义不同）、把堆栈打进页面、用 `danger` 红 —— 数据文件坏了不是用户的错，`warning` 更准确。

#### 5.8.4 末页标记（页面内联，不做组件）

| 变体 | 结构 | 本轮 |
|---|---|---|
| `complete` | 仅文案：`共 N 个项目 · 已全部显示` | **启用** |
| `partial` | 文案 + 「还有 N 项未显示」（数据超限且实现选择折叠时） | 不启用（K3） |
| `paginated` | `Pagination`（§5.6.10）+ `第 x / y 页`；`current === total` 时「下一页」渲染为 `<span aria-disabled="true">`，不渲染死链 | 不启用，**规格登记**：未来若启用静态分页（`/projects/page/2/`），末页态由 `Pagination` 自带的边界规则表达，不再新增视觉 |

---

## 6. 空态 / 边界态清单（总表，实现与验收共用）

| 页面 | 状态 | 触发（真实） | DOM 契约 | 视觉落点 | 验收 |
|---|---|---|---|---|---|
| 全部 | 无数据 | `status=empty` | `[data-<page>-status="empty"]`、`[data-<page>-empty]` | §1.8.1 | e2e：区块头 + 空态可见；KPI/筛选不在 DOM |
| 全部 | 加载中 | `PUBLIC_<PAGE>_STATE=loading` | `[data-<page>-status="loading"]`、`[aria-busy="true"]` | §1.8.2 | e2e：骨架数量；`aria-busy`；无真实条目 |
| 全部 | 失败 | `status=error` | `[data-<page>-status="error"]`、`[data-<page>-error="code"]` | §1.8.3 | e2e：`role="alert"`；原因代码；重试链接 200 |
| 全部 | 部分丢弃 | `dropped>0 && status=ok` | `[data-<page>-dropped]` | §1.8.4 B-8 | e2e：notice 文本含数字 |
| 全部 | 筛选无结果 | 过滤后可见 0 | `[data-empty="filtered"]` | §1.8.4 B-7 | e2e：清除后恢复全量 |
| 全部 | 末页 | `status=ok` | `.entity-list__end` | §1.7.4 | e2e：文本含总数 |
| 全部 | 数据超限 | 可见 ≥24 | `[data-density="compact"]` | §1.7.3 | 单测/构造数据（不写真数据） |
| 项目 | 超长标题 | 长 `title` | — | 2 行 clamp | 无横向溢出 |
| 项目 | 极端计数 | ≥1000 | — | 千分位 | 文本匹配 |
| 设备 | 超长设备名 | 长 `name` | — | 2 行不省略 | 无横向溢出 |
| 设备 | 未知状态 | 未知枚举 | `data-status` 原值 | neutral「未知」 | 文本 |
| 设备 | 空类别 | 组内 0 条 | 组不渲染 | — | 组数断言 |
| 技能 | 超长备注 | 长 `note` | — | 2 行 clamp | 无横向溢出 |
| 技能 | 空分组 | `items: []` | 面板不渲染 | — | 面板数断言 |
| 技能 | 等级全筛掉 | 过滤后空组 | 面板不渲染 + filtered 空态 | §1.8.4 B-7 | e2e |
| 全部 | 分页末页 | — | `Pagination` 末页 | §5.8.4 | 规格登记，本轮不渲染 |

**四类状态的判定口径**：`无数据` 与 `筛选无结果` 必须是**两套文案、两个测试**；`加载中` 只能是预览态（页面不得运行时假装加载）；`失败` 必须保留页头并且不把原因代码藏起来。

---

## 7. 视觉回归基线采集范围

### 7.1 页面级（扩展现有 `e2e/pages.visual.spec.ts`）

| 页面 | 主题 | 视口 | 张数 |
|---|---|---|---|
| `/projects/`、`/devices/`、`/skills/` | light + dark | 375 / 768 / 1280 | 3 × 2 × 3 = **18** |

- 现有 7 页 × 6 = 42 → 加上三页 = **60 张 / 平台**（`pages` 与 `pages-linux` 各 60，共 120）。
- 平台：macOS 生成、Linux CI 校验；**不互相冒充**；阈值沿用 `playwright.config.ts`（macOS `maxDiffPixelRatio: 0.001`，Linux `maxDiffPixels: 0`）。
- 生成命令（本地）：
  `pnpm visual:build:pages && pnpm exec playwright test e2e/pages.visual.spec.ts --update-snapshots --project=chromium-pages`
- `ci.yml` 有 **3 处硬编码 42** 必须同批改：job 名 `visual (atoms 72 + pages 42 …)`、两处 `grep -qE "^ +42 passed"`（pass 1/2 与 2/2）。只改页面不改断言 = CI 必然红。

### 7.2 状态级（新增 `e2e/pages.entities-states.visual.spec.ts`）

| 状态 | 页面 | 视口 | 主题 | 张数 |
|---|---|---|---|---|
| empty / error / loading | projects / devices / skills | 1280 | light | 9 |
| empty / error / loading | projects / devices / skills | 375 | light | 9 |
| filtered-empty | projects / devices / skills | 1280 + 375 | light | 6 |

合计 **24 张 / 平台**（状态版式与主题正交，dark 由 DESIGN §3.4.7 的对色表 + axe 覆盖，不为每个状态再出一份暗色基线；若后续发现暗色专属问题再加）。

- 状态由构建期 `PUBLIC_<PAGE>_STATE` 驱动（空态 / 错误态沿用现状；`loading` 为本规格新增的**预览值**，见 §1.8.2）。
- 状态基线同样只从 fixtures 构建，不连私有内容仓。

### 7.3 必须入基线的断点与主题（按改动范围）

| 页面 | 断点 | 主题 | 理由 |
|---|---|---|---|
| 三页 | 375（移动） | light + dark | 折叠筛选、单列、44px 目标都在这里暴露 |
| 三页 | 768（断点边界） | light + dark | 4 列 → 单列切换的真正边界（`width < 768`） |
| 三页 | 1280（桌面） | light + dark | 2 列 / 吸顶筛选的稳态 |

- **不入基线**：1440 / 1024（与 1280 同栅格，视觉差只来自容器留白，用 e2e 断言宽度即可）；`/en/` 变体（用溢出 + 文本断行断言，避免为每个 locale 翻倍）；筛选展开态 / hover / focus（用 e2e 证据截图，不进像素门禁）。

### 7.4 确定性规则（不满足就等于基线白做）

1. **可见文案里不许有相对时间**（K1）：`formatUpdated()` 的「N 天前」不进页面；否则基线每天漂。
2. 实体数据来自仓内 `src/data/entities/*.ts`（不像文章那样会随私有仓增长），因此三页可进页面级基线；数据改动必须同 PR 更新基线并在变更说明里写「数据变更」。
3. 第三方请求继续用 `pages.visual.spec.ts` 的 stub（图片 1×1 SVG、其余 abort）。
4. `deviceScaleFactor: 1`、`reducedMotion: "reduce"`、`animations: "disabled"`、`caret: "hide"`。
5. `MAX_SHOT_HEIGHT`（3600）沿用；三页高度都远低于上限，不额外裁剪。
6. 吸顶筛选条在 `fullPage` 截图里可能出现在第二屏顶端 —— 属已知合成产物，**不接受**用 `position: static` 规避（那会改变真实布局）；判断 diff 时先看该条是否整体位移。

### 7.5 状态基线的前提（必须先做的 3 件事）

1. 三页模板接 `PUBLIC_<PAGE>_STATE=loading` 分支（§1.8.2），否则 loading 态无基线可采。
2. 页面级 visual spec 的 `PAGES` 增加三项；`scripts/visual/build-pages-baseline.mjs` 无需改（实体数据不在 `CONTENT_ARTICLE_BASE` 里）。
3. `playwright.config.ts` 的 projects 与 `ci.yml` 的 3 处计数同步（见 §7.1）；状态 spec 建议与页面 spec 同 job、只跑一遍（版式稳定，不需要 2 遍稳定性验证）。

---

## 8. 验收与自检

### 8.1 本规格自身的验收（`blog-design` → `blog-pm`）

| # | 判据 | 检查方式 |
|---|---|---|
| A1 | 三页均有桌面主方案 + 移动版，且写明断点切换 | §2.1–2.3、§3.1–3.3、§4.1–4.3 齐全；§1.2 断点表与各页表一致 |
| A2 | 每页四类状态齐全，可直接实现 | §6 总表每页 ≥4 行；DOM 契约 + 触发 + 视觉 + 验收四列无空格 |
| A3 | 颜色 / 字号 / 间距全部回指已登记 token，无裸值 | 附录 B 的 grep 检查；正文只出现 token 名、`1px`/`2px`、断点字面量 |
| A4 | 不改真实数据链路、无 mock 回退 | §0-4、§1.8.2、§1.6.5：筛选只切 `hidden`；loading 不进归一化；无 fetch |
| A5 | 不新增业务功能 | 无排序控件、无 URL 状态、无分页、无新字段；技能不用 `percent`（M8-1 的可选字段本轮只做展示辅助，不读） |
| A6 | 每页写明「与现状的差异」 | §2.9 / §3.9 / §4.9：必须删的旧规则、必须改的图标、必须迁走的 chips 都点名 |
| A7 | 与 M8-6 地基件不冲突 | §5.0：PageHero / SectionHead / DataState / Card / Skeleton 全部复用；新增仅 8 个 C 层组件；不启用 Pagination |

### 8.2 实现卡的验收（`blog-fe`，本规格给出判据）

- `gates:all` 8/8、`pnpm type-check`、`build:ci` 页数不回退。
- 页面 e2e：三页各自覆盖 `路由 200 / 单 h1 / 无横向溢出（390·768·1440，双主题）/ axe serious=0（含筛选展开态）/ 筛选（单选、多选、组合、清除、无结果）/ 三态（empty·error·loading）/ 末页标记`。
- 视觉：`pages.visual` 60 passed 两遍（本地 + Linux CI）；状态基线 24 passed。
- 性能：三页 JS 增量 ≤ 3KB（筛选模块）；列表页 JS ≤ 28KB；无新增第三方请求。
- 组件落位：新增组件在 `src/components/C/`（§5.1）——`verify-component-inventory` 只扫 `src/components/UI/**` 与 `src/components/Pages/**`，所以不会因本轮新增而红；一旦有人把组件放进 `src/components/UI/**`，必须先 `node scripts/gates/verify-component-inventory.mjs --update` 并补对应文档。
- 对比度：不新增对色对；若新增，先在附录 A.3 补测再实现。

### 8.3 裸值审计命令（实现完成后由 `blog-qa` 跑）

```bash
# 1. 颜色裸值（这三页相关文件必须 0 命中）
grep -nE '#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(' \
  src/styles/pages/entities.css src/styles/pages/entities-b.css \
  src/components/C/*.astro

# 2. 尺寸裸值（白名单：0 / 1px / 2px / 768|1024|1280px 断点 / 百分比 / vh）
grep -nE '[0-9]+(\.[0-9]+)?(px|rem|em)' <改动的 css/astro 文件> | grep -vE '(^|\W)(0|1px|2px)\b|(768|1024|1280)px'

# 3. token 门禁
node scripts/gates/check-tokens.mjs
pnpm gates:all
```

允许的字面量清单见附录 B。**`line-clamp: 2|3`、`repeat(12|8|4, …)` 是计数不是长度，允许。**

---

## 附录 A · token 回指表（只读参考值，实现在代码里只写 token 名）

### A.1 度量

| token | 登记值 | 本规格用在哪 |
|---|---|---|
| `--space-1` | 4px | chip 内 gap、圆点、meter 段间距 |
| `--space-2` | 8px | KPI 内 gap、chip 内 gap |
| `--space-3` | 12px | hero gap、卡片内 gap、行 padding |
| `--space-4` | 16px | KPI 栅格沟、区块头→列表 |
| `--space-5` | 20px | KPI 内边距、筛选面板内边距 |
| `--space-6` | 24px | 卡片内边距（Card pad-md）、桌面栅格沟、筛选面板内边距、末页上边距 |
| `--space-8` | 32px | 区块间距 |
| `--space-9` | 36px | chip 桌面最小高度、骨架条高度 |
| `--space-11` | 44px | 触摸态 chip / 清除按钮最小高度 |
| `--space-12` | 48px | 分组间距、聚焦滚动余量、DataState 空态内边距（组件内部） |
| `--space-14` | 56px | KPI 骨架块高度 |
| `--space-16` | 64px | 页面底部留白、区块间大留白 |
| `--space-24` | 96px | 卡片骨架高度 |
| `--layout-article` | 780px | DataState 空态行宽（组件内部）、错误信息行宽 |
| `--layout-content` | 1200px | 面板最大高度推导（÷3） |
| `--layout-header-height` | 64px | 吸顶偏移、滚动余量 |
| `--measure-prose` | 68ch | lede 行宽 |
| `--radius-xs` | 4px | 规格 chip、stale 徽标 |
| `--radius-md` | 8px | 骨架块、折叠 summary |
| `--radius-lg` | 12px | 卡片、面板、筛选面板 |
| `--radius-pill` | 9999px | chip、徽标、meter 段、空态图标圆 |
| `--text-xs` | 12px | kicker、标签、计数、原因码 |
| `--text-sm` | 14px | meta、摘要、chip、说明 |
| `--text-base` | 16px | lede、技能名 |
| `--text-lg` | 18px | 卡片标题、空态标题 |
| `--text-xl` | 20px | 分组标题 |
| `--text-2xl` | 24px | KPI 值 |
| `--text-3xl` | 32px | 移动 h1 |
| `--text-4xl` | 44px | 桌面 h1 |
| `--leading-none` | 1 | 徽标 |
| `--leading-tight` | 1.25 | 标题、KPI 值 |
| `--leading-snug` | 1.4 | 卡片标题 |
| `--leading-normal` | 1.65 | meta、标签、chip |
| `--leading-relaxed` | 1.8 | lede、摘要、说明 |
| `--tracking-tight` | -0.02em | h1、KPI 值 |
| `--tracking-normal` | 0 | 正文、KPI 标签 |
| `--tracking-wide` | 0.05em | kicker |
| `--shadow-3` | 卡片 hover | 仅 hover |
| `--duration-fast` | 150ms | hover / focus 过渡 |
| `--duration-slower` | 500ms | 骨架 shimmer 周期基数（×3） |
| `--ease-standard` | cubic-bezier | 默认过渡 |
| `--ease-linear` | linear | 骨架 shimmer |
| `--z-sticky` | 20 | 吸顶筛选条 |

### A.2 颜色（只用这些，且只用在这些场景）

| token | 用在 |
|---|---|
| `--color-bg-canvas` | 页面底、吸顶筛选条底 |
| `--color-bg-surface` | KPI 块、卡片、面板、折叠面板 |
| `--color-bg-sunken` | 设备规格 chip |
| `--color-bg-muted` | 空态图标圆（经 DataState）、骨架块、密度档底纹（如需） |
| `--color-bg-hover` | chip / 行 hover（`hover:hover`） |
| `--color-bg-selected` | 选中 chip |
| `--color-fg-heading` | h1、卡片标题、KPI 值 |
| `--color-fg-default` | 正文、摘要、chip 文字 |
| `--color-fg-muted` | meta、标签、计数、空态正文、原因码 |
| `--color-fg-subtle` | 序号、`since` |
| `--color-fg-link` | 卡片链接、重试链接 |
| `--color-border-subtle` | 卡片、面板、分隔线（装饰） |
| `--color-border-default` | chip 边界、中性徽标、折叠 summary（承担 3:1） |
| `--color-border-strong` | chip hover |
| `--color-border-accent` | 选中 chip 边界 |
| `--color-accent-solid` | kicker 短尺、要点 marker、meter 亮段 |
| `--color-ring-focus` | 焦点环 |
| `--color-status-success-{fg,bg,border}` | 进行中 / 在用徽标 |
| `--color-status-info-{fg,bg,border}` | 维护中 / 备用徽标 |
| `--color-status-warning-{fg,bg,border}` | 数据需更新徽标、错误态 Alert、dropped notice |
| `--color-status-danger-*` | **本轮不用**（数据坏了不是用户的错） |

### A.3 使用的对色对（全部来自 DESIGN §3.4.7，已实测）

| 对色 | light | dark | 门槛 | 出处 |
|---|---|---|---|---|
| `fg-default` / `bg-surface` | 9.39 | 9.69 | ≥4.5 ✓ | §3.4.7 |
| `fg-default` / `bg-canvas` | 8.95 | 10.57 | ≥4.5 ✓ | §3.4.7 |
| `fg-heading` / `bg-surface` | 17.09 | 14.57 | ≥4.5 ✓ | 附录 C 补测（KPI 值 / 卡片标题） |
| `fg-heading` / `bg-canvas` | 16.29 | 15.89 | ≥4.5 ✓ | §3.4.7 |
| `fg-muted` / `bg-surface` | 4.87 | 4.71 | ≥4.5 ✓ | §3.4.7 |
| `fg-muted` / `bg-canvas` | 4.64 | 5.14 | ≥4.5 ✓ | §3.4.7 |
| `fg-default` / `bg-hover` | 8.49 | 8.73 | ≥4.5 ✓ | 附录 C（chip hover） |
| `fg-default` / `bg-selected` | 7.93 | 9.39 | ≥4.5 ✓ | 附录 C（选中 chip 及计数） |
| `fg-link` / `bg-surface` | 8.42 | 4.72 | ≥4.5 ✓ | §3.4.7 |
| `fg-link` / `bg-canvas` | 8.02 | 5.15 | ≥4.5 ✓ | 附录 C |
| `fg-code` / `bg-sunken` | 8.49 | 8.73 | ≥4.5 ✓ | §3.4.7（设备规格 chip） |
| `fg-default` / `bg-muted` | 8.05 | 8.94 | ≥4.5 ✓ | 附录 C（空态图标、密度档上的文字） |
| `border-default` / `bg-canvas` | 3.04 | 3.32 | ≥3.0 ✓ | §3.4.7 |
| `border-default` / `bg-surface` | 3.19 | 3.04 | ≥3.0 ✓ | §3.4.7 |
| `border-strong` / `bg-surface` | 4.87 | 4.71 | ≥3.0 ✓ | 附录 C（chip hover 边界） |
| `ring-focus` / `bg-canvas` | 6.43 | 5.15 | ≥3.0 ✓ | §3.4.7 |
| `status-success-fg` / `status-success-bg` | 4.60 | 5.62 | ≥4.5 ✓ | §3.4.7 |
| `status-info-fg` / `status-info-bg` | 8.49 | 8.73 | ≥4.5 ✓ | §3.4.7 |
| `status-warning-fg` / `status-warning-bg` | 4.58 | 4.97 | ≥4.5 ✓ | §3.4.7 |

**禁止对色（本次实算 FAIL，写进规格是为了不再试）**

| 对色 | light | dark | 结论 |
|---|---|---|---|
| `fg-muted` / `bg-selected` | 4.11 | 4.56 | **light FAIL**：选中 chip 的计数必须用 `--color-fg-default` |
| `fg-muted` / `bg-muted` | 4.18 | 4.34 | **双 FAIL**：`bg-muted` 上只放装饰图形或 `fg-default` 文字 |
| `fg-muted` / `bg-sunken` | 4.41 | 4.24 | **双 FAIL**：`bg-sunken` 上的文字用 `--color-fg-code`（8.49 / 8.73） |

- 空态图标在 `bg-muted` 圆上：用 `--color-fg-default`（8.05 / 8.94）；图标本身仍是 `aria-hidden` 装饰。
- 未在附录 A.3 出现的对色 = 先补测（附录 C 脚本）再实现，不许「看起来够黑」。

---

## 附录 B · 裸值白名单（实现时唯一允许的字面量）

| 类别 | 允许值 | 依据 |
|---|---|---|
| 长度 | `0` | G3 |
| 边框 | `1px` | G3 / Border Ground Rule |
| 焦点环宽度 | `2px` | G4 |
| 断点 | `768px` / `1024px` / `1280px` | §3.10 闭集 |
| 百分比 / 视口 | `100%`、`auto`、`100vh`（如需要） | G3 |
| 栅格列数 | `repeat(12 …)` / `repeat(8 …)` / `repeat(4 …)` / `repeat(2 …)` | 计数不是长度 |
| 行数 | `line-clamp: 2` / `3` | 计数不是长度 |
| 透明度 | `0` / `1`（用于 `opacity`） | G3 |
| 图标名 | `src/components/Icons/sprite.ts` 闭集 | Icon §5.6.6 |

**不在此表里的任何 px / rem / em / hex / rgb / hsl = 违规**，按 §6.1 N1/N3 判。

> 现状里已经存在、本卡**不修**的例外：外壳 `.main` 的移动端内边距（12 / 10）在 `base.css`，属 M6-1 的既有冻结值；设备/项目卡片的 `minmax(min(100%, 28rem|30rem))` 会被本规格的 2 列实现替换掉，不再保留。

---

## 附录 C · 页面级对比度补测（本次实跑，可复现）

DESIGN.md §3.4.7 的 25 行只覆盖「token 表内的通用对色」；本规格用到了 6 组表外对色（KPI 值、chip hover/selected、设备规格 chip、空态图标），按 §3.4.7 的规矩**先补测再写进规格**。

**结论（light / dark）**

| 对色 | light | dark | 判定 |
|---|---|---|---|
| `fg-heading` / `bg-surface` | 17.09 | 14.57 | PASS（≥4.5） |
| `fg-default` / `bg-hover` | 8.49 | 8.73 | PASS |
| `fg-default` / `bg-selected` | 7.93 | 9.39 | PASS |
| `fg-link` / `bg-canvas` | 8.02 | 5.15 | PASS |
| `fg-default` / `bg-muted` | 8.05 | 8.94 | PASS |
| `border-strong` / `bg-surface` | 4.87 | 4.71 | PASS（≥3.0） |
| `fg-muted` / `bg-selected` | 4.11 | 4.56 | **FAIL（light）** |
| `fg-muted` / `bg-muted` | 4.18 | 4.34 | **FAIL（双）** |
| `fg-muted` / `bg-sunken` | 4.41 | 4.24 | **FAIL（双）** |

复跑（在 `zcblog-v2` 根目录，读 `src/styles/tokens/tokens.json`，与 DESIGN 附录 C 同一套 oklab 算法；本仓库目前还没有 `scripts/gates/design-tokens-check.py`，所以脚本内联在此）：

```python
#!/usr/bin/env python3
import json, math, re, sys
TOK = sys.argv[1] if len(sys.argv) > 1 else "src/styles/tokens/tokens.json"

def srgb_to_linear(c): return c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
def linear_to_srgb(c):
    c = max(0.0, min(1.0, c)); return 12.92*c if c <= 0.0031308 else 1.055*(c**(1/2.4))-0.055
def rgb01(h):
    h = h.lstrip("#"); return tuple(int(h[i:i+2], 16)/255 for i in (0, 2, 4))
def to_hex(rgb): return "#%02x%02x%02x" % tuple(int(round(max(0, min(1, c))*255)) for c in rgb)
def lum(rgb):
    r, g, b = (srgb_to_linear(c) for c in rgb); return 0.2126*r+0.7152*g+0.0722*b
def ratio(a, b):
    la, lb = lum(a), lum(b); return (max(la, lb)+0.05)/(min(la, lb)+0.05)
M1=[(0.4122214708,0.5363325363,0.0514459929),(0.2119034982,0.6806995451,0.1073969566),(0.0883024619,0.2817188376,0.6299787005)]
M2=[(0.2104542553,0.7936177850,-0.0040720468),(1.9779984951,-2.4285922050,0.4505937099),(0.0259040371,0.7827717662,-0.8086757660)]
M1i=[(4.0767416621,-3.3077115913,0.2309699292),(-1.2684380046,2.6097574011,-0.3413193965),(-0.0041960863,-0.7034186147,1.7076147010)]
M2i=[(1.0,0.3963377774,0.2158037573),(1.0,-0.1055613458,-0.0638541728),(1.0,-0.0894841775,-1.2914855480)]
def mul(m, v): return tuple(sum(m[i][j]*v[j] for j in range(3)) for i in range(3))
def to_oklab(h):
    lms = mul(M1, [srgb_to_linear(c) for c in rgb01(h)])
    return mul(M2, [math.copysign(abs(x)**(1/3), x) for x in lms])
def to_rgb(lab):
    lms = [x**3 for x in mul(M2i, lab)]
    return tuple(linear_to_srgb(sum(M1i[i][j]*lms[j] for j in range(3))) for i in range(3))
def mix(a, pct, b):
    la, lb = to_oklab(a), to_oklab(b)
    return to_hex(to_rgb(tuple(la[i]*pct+lb[i]*(1-pct) for i in range(3))))
doc = json.load(open(TOK, encoding="utf-8")); pal, sem = doc["palette"], doc["semantic"]
def hex_of(ref):
    for hue in sorted(pal, key=len, reverse=True):
        if ref.startswith(hue+"-"): return pal[hue][ref[len(hue)+1:]]
    raise KeyError(ref)
VAR = re.compile(r"^var\(--palette-([a-z]+-[a-z0-9-]+)\)$")
MIX = re.compile(r"^color-mix\(in oklab, var\(--palette-([a-z]+-[a-z0-9-]+)\) ([\d.]+)%, var\(--palette-([a-z]+-[a-z0-9-]+)\)\)$")
HEX = re.compile(r"^#([0-9a-f]{6})([0-9a-f]{2})?$")
RGBA = re.compile(r"^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$")
def resolve(v):
    if (m := VAR.match(v)): return rgb01(hex_of(m.group(1)))+(1.0,)
    if (m := MIX.match(v)): return rgb01(mix(hex_of(m.group(1)), float(m.group(2))/100, hex_of(m.group(3))))+(1.0,)
    if (m := HEX.match(v)):
        return rgb01("#"+m.group(1))+(int(m.group(2), 16)/255 if m.group(2) else 1.0,)
    if (m := RGBA.match(v)):
        return (float(m.group(1))/255, float(m.group(2))/255, float(m.group(3))/255, float(m.group(4) or 1))
    raise ValueError(v)
def over(fg, bg):
    a = fg[3]; return tuple(fg[i]*a+bg[i]*(1-a) for i in range(3))
def pair(theme, fg, bg):
    fr, br = resolve(sem[theme][fg]), resolve(sem[theme][bg])
    return ratio(over(fr, br[:3]), br[:3])
PAIRS = [("--color-fg-heading","--color-bg-surface"),("--color-fg-default","--color-bg-hover"),
         ("--color-fg-default","--color-bg-selected"),("--color-fg-link","--color-bg-canvas"),
         ("--color-fg-default","--color-bg-muted"),("--color-border-strong","--color-bg-surface"),
         ("--color-fg-muted","--color-bg-selected"),("--color-fg-muted","--color-bg-muted"),
         ("--color-fg-muted","--color-bg-sunken")]
for fg, bg in PAIRS:
    l, d = pair("light", fg, bg), pair("dark", fg, bg)
    th = 4.5 if "fg-" in fg else 3.0
    print(f"{fg[8:]:28s} {bg[8:]:18s} {l:5.2f} {d:5.2f} th={th} {'PASS' if l>=th and d>=th else 'FAIL'}")
```

> 补测结果只进本规格；**不改 DESIGN.md §3.4.7 的 25 行**（那是 token 级通用证据，页面级对色写到页面规格里，避免两处数字各自漂）。

---

## 附录 D · 未决项与建议 decision-log

| # | 事项 | 本规格的处理 | 建议 |
|---|---|---|---|
| O-1 | 容器 1140 还是 1200 | 冻结 1140（K4） | 若 PO 要 1200：单独立卡改 `base.css` + 全站视觉基线重出，不在 M8-2 |
| O-2 | 去掉「N 天前」相对日期 | 冻结为绝对日期（K1） | 落一条 decision：`formatUpdated()` 不在实体页可见文案使用 |
| O-3 | 零计数筛选项 | 不渲染（K2） | 落一条 decision；数据增长后自动出现，不需要改代码 |
| O-4 | 分页 / 加载更多 | 不做（K3），末页用标记表达 | 数据量 > 24 时先看密度档是否够；需要分页再单独立卡 |
| O-5 | 筛选状态是否进 URL | 不进（K5） | 若日后要分享筛选结果，另做 query 解析卡 |
| O-6 | 设备页 3 列 | 不做（2 列） | 1440 宽屏若要 3 列，需先测说明文本折行成本 |

**签名**：`blog-design` 2026-11-09 · 待 `blog-pm` 按 §8.1 判定后转 `blog-fe` 三张实现卡。
