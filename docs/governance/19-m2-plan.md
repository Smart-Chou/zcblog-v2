# 19 · M2 拆解与开工计划（范围冻结）

> **状态**：v1.0 · 冻结 2026-11-04 · 作者：`blog-pm`（卡 `t_b46a12ed`）
> **⚠️ 已被 `20-m2-resplit.md` 局部替代（D-0112，2026-11-04）**：M2-6–M2-12 已按子系统重排为 14 张卡；本文件保留为 M2-0–M2-5 与原始范围记录，卡粒度/id 以 `20` 为准。
> **上游**：`12-product-charter.md` §6 M2 / §5 P4–P6·P8·P9 / §9 风险；`18-stitch-coverage.md` §5；`13-package-boundaries.md`；`14-feature-parity.md`；`decision-log.md` D-0101 / D-0107；`_reviews/M1-5-gate.md`、`_reviews/M1-6-atom-docs.md`
> **下游**：看板 `blog2` 的 12 张 M2 卡（§10 有 id 对照）。执行期只允许按 §9 变更。
> **一句话**：M2 = **11 张实现卡 + 1 张出口门禁卡**，WIP=1 串行；先闭合阅读路径（P-01–P-04 + O-01），再做模块页与 C 层，最后文档站 / i18n / 性能门禁收口。

---

## 0. 结论先行

1. **12 张卡，不是 20+。** 33 个 Stitch screen 归并后是 11 个页面目标（`18` §1），本计划按「页面模式 + 数据形态」拆，不按 screen 文件拆；P-05–P-07 三页共用一套「产品内置页 + 数据适配器」模式，合并成一张卡；C 层按数据形态分两卡（静态实体 / 时间序列 + 媒体）。
2. **顺序与章程建议有两处调整**，理由写在 §3 各卡「依赖」列：
   - O-01 不与 P-01–P-04 并列，排在 P0 批之后：分享 sheet 挂在文章页、搜索挂在页面壳上，先把宿主页定下来。
   - C 层排在 P-08 之前：`/culture/` 是聚合入口，音乐/时间线路由不存在时做聚合页只会产生死链。
3. **三个口径必须先冻结**（已写入 D-0108）：
   - 「64 atoms」在 M1 没有落盘清单（D8 未交付）。M2 改为**从现有源码反推清单**，P9 判据 = 清单内 100% 有文档 + 依赖禁令 0 违规，**不以 64 为 KPI**（与 `14` §3-3 一致）。
   - P8 的「10 locale 构建」= **骨架 5 路由 × 10 locale + fallback 构建通过**，不是 10 套全站页面（全量人工翻译不在 M2，见 §6）。
   - P6 的 LCP 2.0s 是**绝对目标**，不作 CI 红门禁；CI 用 D-0077 的分页阈值（3.2/3.8/3.8/3.2/2.8s），2.0s 记为 gap。
4. **最大范围风险不是「卡多」**，而是 12 张卡里有 9 张会碰同一批共享文件（`src/styles/`、`src/config/ui.ts`、`BaseLayout`、`package.json`、`ci.yml`）。§7 给文件所有权矩阵与越界判据。

---

## 1. 冻结边界

### 1.1 做

- 12 张卡，覆盖：P-01–P-08、O-01、C 层 7 页、23 个 UI 组件文档、3 篇教程、10 locale 骨架、性能 CI、M2 出口审计。
- 每张卡 ≤5 人日；串行依赖（§2），同一时间只有一张 `running`。
- 所有卡共用 §3.0 的页面级验收定义与 §6 的标准门禁束。

### 1.2 不做（本阶段明确排除）

| # | 不做 | 原因 / 去处 |
|---|---|---|
| 1 | npm 发布、Changesets、包拆分 | M4；`13` §1 判定四问未过 |
| 2 | 付费阅读 / 加密解锁 modal | 等付费功能立项（D-0101-2）；`feature/paid-reading` 分支继续不合并 |
| 3 | Svelte 5 / 任何新 UI 框架 | 章程 §7-3；40KB JS 预算 |
| 4 | 把 64 atoms 当 KPI、为凑数写空组件 | `14` §3-3；P9 改为「实测清单 100% 文档化」 |
| 5 | 10 locale 全量人工翻译 | 只做骨架 + zh/en 人工；其余 best-effort + fallback |
| 6 | 重做 M1-6 的 12 份 atom 文档 / `/design/atoms/` | 直接复用；只允许增量修，不重开 |
| 7 | 新页面类型（Stitch 之外的版式实验） | R-39；P-01 只从现有 3 套里选 1 |
| 8 | 旧路由 301 / 删除 `/bangumi`、`/douban` | D-0101-3：先保留，M3 定重定向 |
| 9 | `Pages/*Content` 全量消解 | 只消解本计划触碰的 5 个 P0 页面（§3.2），其余登记 M3 债 |

### 1.3 文件所有权矩阵（防 R-39 的第二层）

| 共享面 | 唯一 owner | 规则 |
|---|---|---|
| `src/styles/` 共享文件（`reset/base/typography/layout/*`） | M2-1 | 其余卡**只新增** `src/styles/pages/<slug>.css`，不改共享文件 |
| `src/layouts/BaseLayout.astro` | M2-11（i18n） | 其余卡不改；页面 meta 走 props |
| `src/config/ui.ts` 导航 | 按卡追加 | 每卡只追加自己的条目，不重排他人条目 |
| `src/pages/design/_docs/**` | M2-1 / M2-10 | M1-6 的 12 份 JSON 不改结构 |
| `astro.config.mjs` | M2-10（sitemap）/ M2-11（i18n） | 串行，禁止同卡跨改 |
| `package.json` / `.github/workflows/ci.yml` | M2-1 / M2-12 | 串行 |
| `tokens.json` / `DESIGN.md` | **无人** | M2 内禁止修改；要改走 D-0108 之后的独立决策 |

> 越界判据：卡完成时 `git diff --name-only` 必须全部落在卡片的「文件边界」内；越界一律 `REQUEST_CHANGES`，不讨论「顺手改的」。

---

## 2. 12 卡总表与依赖图

### 2.1 总表

| # | 卡 | 目标一句话 | owner | 人日 | 语义依赖 | 高风险 | 出口 |
|---|---|---|---|---|---:|---|---|---|
| M2-1 | 组件清单与门禁基座 | 把「完成」的分母变成可测清单；R-40/R-41 收口；P5 棘轮（页面 0 + 组件只减不增） | `blog-platform` | 3 | M1 PASS | 否 | P4/P5/P9 |
| M2-2 | P-01 首页定稿 | 3 套版式选 1（PO 签），移动断点，0 硬编码 | `blog-fe` | 3 | M2-1 + PO 选版 | **是** | P-01 |
| M2-3 | P-02 文章详情 | TOC/分享/版权/相关收敛，行为不回归 | `blog-fe` | 2 | M2-2 | 中 | P-02 |
| M2-4 | P-03 归档/标签/404 | 归档+图谱+404 三页统一，CLS 不回归 | `blog-fe` | 3 | M2-2 | 中 | P-03/P-04 |
| M2-5 | O-01 Overlay 组 | 搜索/分享/跳转守卫/快捷键/手势/灯箱；关闭=0 DOM/0 请求 | `blog-fe` | 4 | M2-3 | **是** | O-01 |
| M2-6 | P-05–P-07 友链/随笔/赞助 | 三页产品内置化，数据走适配器，空态/错误态齐 | `blog-fe` | 4 | M2-2 | 中 | P-05/06/07 |
| M2-7 | C-1 项目/技能/设备/游戏 | 4 个新展示页 + 类型化数据契约 | `blog-fe`（schema 会签 `blog-platform`） | 5 | M2-2 | 中 | M2 范围 |
| M2-8 | C-2 时间线/音乐/相册 | 时间序列 + 媒体页，播放器按需加载 | `blog-fe` | 4 | M2-7 | **是** | M2 范围 |
| M2-9 | P-08 `/culture/` 聚合 | Bangumi/豆瓣/音乐统一入口，旧路由保留 | `blog-fe` | 3 | M2-8 | 低-中 | P-08 |
| M2-10 | P4 文档站 | 23 个 UI 组件文档 + 3 教程 + 索引；复用 12 份 atom 文档 | `blog-pm` | 5 | 全部组件卡 | 中 | P4 |
| M2-11 | i18n 10 locale 骨架 | 10 locale 注册 + fallback + 5 模板路由构建 | `blog-platform` | 3 | M2-10 | **是** | P8 |
| M2-12 | M2 出口门禁 | 性能 CI + V-01 暗色逐页 + P-09 移动 + 出口审计 | `blog-qa` | 4 | M2-11 | 中 | P6/V-01/P-09 |

合计 **43 人日（人类等价）**。按 agent 串行（轻卡 0.5–1 天、重卡 1.5–2 天墙钟）约 **15–19 个工作日**，落在 4 周盒内；超时信号与砍范围顺序见 §8。

### 2.2 依赖图

**执行链（= 看板 `parents`，把 WIP=1 变成机器约束）**

```
M2-0 t_b46a12ed
  └─ M2-1 → M2-2 → M2-3 → M2-4 → M2-5 → M2-6 → M2-7 → M2-8 → M2-9 → M2-10 → M2-11 → M2-12
```

**语义依赖（真正的内容依赖，用来解释为什么这么排）**

```
M1 PASS (D-0107)
  │
M2-1 基座 ────────────────────────────────────────────────┐（所有卡的公共门禁）
  │                                                       │
M2-2 P-01 首页 (PO 选版式)                                 │
  ├─ M2-3 P-02 文章 ── M2-5 O-01 Overlay                 │
  ├─ M2-4 P-03 归档/标签/404                              │
  ├─ M2-6 P-05–P-07 三页                                  │
  └─ M2-7 C-1 ── M2-8 C-2 ── M2-9 P-08 /culture/          │
                                                          │
M2-2…M2-9 全部定稿 ── M2-10 文档站 ───────────────────────┘
                                └─ M2-11 i18n
                                      └─ M2-12 出口门禁
```

**为什么串行，不并行**：章程 §7-1 与 R-39 都要求 WIP=1；更实际的理由是 §1.3 的共享面——`src/styles/pages/*` 可以并行，但 `BaseLayout`、导航、docs registry、CI 不能。串行链把「谁先改共享文件」这个问题从流程里删掉。

**为什么不是每页一张卡**：P-05/P-06/P-07 是同一个模式（内置页 + 数据适配器 + 空态），拆三张会重复三次评审；C 层按数据形态拆两张（静态实体 vs 时间序列/媒体），比按 7 个页面拆更省。

---

## 3. 每卡规格

### 3.0 页面级验收定义（P-01–P-08 / O-01 通用）

每张页面卡的 e2e（Playwright）必须覆盖下面 8 条；缺一条不算 PASS：

1. 路由 200（en 版本同步）；`404.astro` 走 404 路由断言。
2. 页面恰好 1 个 `<h1>`；标题层级不跳级。
3. `light` / `dark` × `390 / 768 / 1440` 六组合：无横向溢出（`scrollWidth <= clientWidth + 1`）。
4. axe（wcag2a/aa + wcag21a/aa + wcag22aa）：`serious=0 critical=0 incomplete=0`，light 与 dark 各跑一次。
5. 键盘：Tab 顺序与 DOM 一致；每个可聚焦元素焦点环 `outline-width ≥ 2px` 且颜色 = `--color-ring-focus`。
6. `prefers-reduced-motion: reduce` 下运行中动画 0、位移 < 0.5px。
7. 页面级 CLS：`PerformanceObserver` 收 `layout-shift`，load 后 2s 内累计 ≤ 0.05（文章/归档/首页）。
8. 该页新增/修改的交互，关闭态 0 DOM 节点、0 额外网络请求（overlay / 播放器 / 灯箱）。

页面卡的命令模板（把 `<spec>` 换成卡内文件名）：

```bash
node scripts/gates/check-tokens.mjs            # 10/10
node scripts/gates/verify-atoms.mjs            # 18/18
node scripts/gates/verify-surface-tokens.mjs   # pages 0 命中；components 0 新增（M2-1 起可用）
npx astro check                                 # 0 errors
npx astro build                                 # exit 0
npx playwright test e2e/<spec>.ts               # 本卡新增/扩展用例
python3 scripts/gates/perf-budget.py dist       # 0 页超预算
npx playwright test e2e/design-atoms.visual.spec.ts  # 72 passed（未触碰 atom）
```

---

### M2-1 · 组件清单与门禁基座

| 项 | 值 |
|---|---|
| 目标 | ① 从源码反推组件清单（12 atoms + 23 legacy UI + page-organism 债），冻结 P9 的分母；② 加 DESIGN.md↔文档漂移门禁（R-40）；③ docs a11y 进 CI（R-41）；④ 把 P5「0 硬编码」变成**棘轮**：`src/pages/**` 严格 0，`src/components/**`（非 atom）只减不增 |
| Owner | `blog-platform`（层级归类由 `blog-design` 会签） |
| 依赖 | M1 整体 PASS（D-0107） |
| 人日 | 3 |
| 高风险 | 否（纯工具/CI；不改任何页面与组件） |

**文件边界**

- 新增 `scripts/gates/verify-component-inventory.mjs`
- 新增 `scripts/gates/verify-doc-drift.mjs`
- 新增 `scripts/gates/verify-surface-tokens.mjs`（两级判据，见下）
- 新增 `docs/surface-token-baseline.json`（存量字面量基线，只减不增）
- 新增 `docs/component-inventory.json`（生成物，入库）
- 改 `src/pages/design/_docs/index.ts`、`src/pages/design/_docs/types.ts`（registry 支持 `kind: atom|molecule|ui` 与 slug 冲突规则；**12 条 atom 记录不动**）
- 改 `package.json`（`gates:inventory` / `gates:drift` / `gates:surfaces`）
- 改 `.github/workflows/ci.yml`（`test` job 加 2 个 node 门禁；`visual` job 加 docs a11y 两步）
- **不碰**：`src/components/**`、`src/pages/**`（`design/_docs` 除外）、`DESIGN.md`、`tokens.json`、`src/styles/**`

**验收命令**

```bash
node scripts/gates/verify-component-inventory.mjs   # exit 0：12 atoms、23 UI、page-organism=12、重复 slug=0
node scripts/gates/verify-doc-drift.mjs             # exit 0：0 处对比度数字与 DESIGN.md §5.6.13-B 不一致
node scripts/gates/verify-surface-tokens.mjs        # exit 0：pages 内 hex/rgb()/hsl()/Tailwind/白名单外 px=0；components 非 atom 无新增（基线只减不增）
node scripts/gates/verify-atom-docs.mjs             # 8/8
node scripts/gates/verify-atoms.mjs                 # 18/18
node scripts/gates/check-tokens.mjs                 # 10/10
npx astro build                                     # exit 0
npx playwright test e2e/design-atom-docs.a11y.spec.ts e2e/design-atoms.a11y.spec.ts  # 48 passed
```

**`verify-surface-tokens` 的两级判据（先量再定，不许凭空写 0）**

| 范围 | 判据 | 现值（2026-11-04 实测） |
|---|---|---|
| `src/pages/**` | hex / `rgb()` / `hsl()` = 0；Tailwind 语法 = 0；px 白名单（1px/2px/媒体断点）= 0 越界 | 0 / 0 / 0（已满足，锁死） |
| `src/components/**`（atom 之外） | 命中必须在 `docs/surface-token-baseline.json`；**新增一条即 fail**；卡内触碰的文件必须把该文件的基线清零 | 13 个文件、80 条颜色字面量（30 条 6 位 hex + 40 条 `rgb()/hsl()` + 10 条 3 位 hex；存量债，只减不增） |
| `src/components/UI/{atom,molecule}` | 已有 `verify-atoms` A2/A7 判据，不重复 | 0（M1-5） |

> px 在非 atom 组件里有 344 处，M2 不做全量迁移（那是独立 epic）；本门禁对组件 px 只统计 warning，不 fail。P5 的 M2 口径 = 「页面 0 硬编码 + 组件不新增 + 触碰即清零」，全量清零登记 M3。

**证据要求**

1. 上列命令的完整 stdout（不是「跑过了」）。
2. `docs/component-inventory.json` 的 diff：23 条 legacy 组件每条含 `{slug, file, layer, usage_count, doc_url, status}`；3 个同名冲突（`button/card/pagination`）的 slug 规则写明：legacy 用 `ui-button` / `ui-card` / `ui-pagination`，atom 保持 `button` / `card` / `pagination`。
3. `docs/surface-token-baseline.json` 的 diff：13 个文件 80 条存量逐一登记（file + value + 类型）；基线只能变短，变长即 fail。
4. 三条新门禁的**负向测试**（各一个临时探针分支/临时副本，跑完删除）：页面里写入 `#123456` → surface 红；文档 JSON 改一个对比度数字 → drift 红；删一条 registry → inventory 红。
5. CI run URL：`visual` job 内出现 `Docs a11y · atom docs 36 passed + atoms 12 passed`。

**不做**

- 不写任何组件文档（23 份在 M2-10）。
- 不改 `verify-atoms.mjs` 的 18 项判据（只做新增脚本；避免 M1 门禁口径变化）。
- 不把 page-organism 消解（只统计；消解范围见 §1.2 第 9 条：只做本计划触碰的 P0 页面）。

---

### M2-2 · P-01 首页定稿

| 项 | 值 |
|---|---|
| 目标 | 从 Stitch 3 套首页里选 1 套作为正式版（PO 签字），用 M1 的 atoms 组成；桌面 3 视口 + 移动断点；0 硬编码设计值 |
| Owner | `blog-fe`（`blog-design` 出任视觉评审） |
| 依赖 | M2-1；**PO 选版式 = 人工 gate，未签不得开工** |
| 人日 | 3 |
| 高风险 | **是** —— 视觉身份决策 + 首页是 LCP 主战场（D-0095 首页门禁 3.2s） |

**文件边界**

- `src/pages/index.astro`、`src/pages/en/index.astro`
- `src/components/Pages/HomeContent.astro`（若已退化为纯模板壳 → 消解进路由并在卡内删除该文件；`§4.4` 的 page-organism 债 -1）
- `src/components/Index/{HeroMasthead,Posts,Popular,Photos,Talk,Friends,Media}.astro`
- 新增 `src/styles/pages/home.css`
- 新增 `e2e/pages-home.spec.ts`
- **不改**：`src/components/UI/atom/**`、`src/components/UI/molecule/**`、`tokens.json`、`DESIGN.md`、`BaseLayout`

**验收命令**

```bash
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-atoms.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx astro build
npx playwright test e2e/pages-home.spec.ts            # ≥12 passed（§3.0 的 8 条 × 主题/视口）
python3 scripts/gates/perf-budget.py dist
npx playwright test e2e/design-atoms.visual.spec.ts   # 72 passed
```

**证据要求**

- PO 选版记录（截图三选一 + 一句话结论）写进 `decision-log.md`（新编号），并贴在本卡评论。
- 6 张截图（light/dark × 390/768/1440）存 `docs/_reviews/M2-2-home/`。
- e2e 输出的 `axe serious=0 / incomplete=0`、`overflow=0`、`focus ring ok` 三段原样贴出。
- `perf-budget.py` 的首页 JS/CSS 数字与 M1 基线（文章页 p95 34.5KB）对照。

**不做**

- 不新增 Stitch 之外的 section 类型（3 套里选，不拼第 4 套）。
- 不改首页的 SEO/meta 结构（`BaseHead` 不动）。
- 不动 swup 换页配置（D-0084 / D-0092 的回退边界）。

---

### M2-3 · P-02 文章详情

| 项 | 值 |
|---|---|
| 目标 | 文章页统一到设计系统；TOC / 分享 / 版权 / 相关 / 阅读进度行为保持；不回归 D-0082（TOC 构建期渲染）、D-0089（进度条）、D-0090（浏览量） |
| Owner | `blog-fe` |
| 依赖 | M2-2（页面壳与 section 节奏） |
| 人日 | 2 |
| 高风险 | 中 —— 行为面最大，历史事故最多（D-0070–D-0092 里有 9 条在文章页） |

**文件边界**

- `src/pages/article/[...article].astro`、`src/pages/en/article/[...article].astro`
- `src/layouts/MarkdownLayout.astro`（仅版式；不改 `BaseLayout`）
- `src/components/Article/*.astro`（12 个）
- `src/components/Content/TableOfContents.astro`
- 新增 `src/styles/pages/article.css`
- 扩展 `e2e/article.spec.ts` + 新增 `e2e/pages-article.spec.ts`
- **不改**：`src/utils/**`（除卡内说明的纯样式函数）、`tokens.json`、`DESIGN.md`

**验收命令**

```bash
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-atoms.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx astro build
npx playwright test e2e/pages-article.spec.ts e2e/article.spec.ts   # ≥12 passed
python3 scripts/gates/perf-budget.py dist                            # 文章页 p95 ≤40KB
npx playwright test e2e/design-atoms.visual.spec.ts
```

**证据要求**

- 文章页 JS p95 数字（`perf-budget.py` 输出行）与 40KB 判据并列。
- TOC 在无 JS 下仍渲染（构建产物 grep `toc` 节点）+ e2e 断言目录链接可跳。
- 分享/版权/相关三块在 390/1440、light/dark 的截图。
- 回归对照：`e2e/article.spec.ts` 原有用例一条不改（只许加，不许删/改断言）。

**不做**

- 不做加密解锁（D-0101-2）。
- 不引入新的 Markdown 扩展语法（`14` B15 属 M3）。
- 不改阅读进度的节流策略（D-0089 已定）。

---

### M2-4 · P-03 归档 / 标签 / 404

| 项 | 值 |
|---|---|
| 目标 | 归档（时间轴 + 热力图）、标签索引（图谱）、tag 详情、404 四页统一；`/archives/` CLS 保持 D-0093 的 0 附近 |
| Owner | `blog-fe` |
| 依赖 | M2-2 |
| 人日 | 3 |
| 高风险 | 中 —— 热力图 21KB DOM、CLS 历史事故（D-0093） |

**文件边界**

- `src/pages/archives/index.astro`、`src/pages/tags/index.astro`、`src/pages/tags/[tag].astro`、`src/pages/404.astro`
- en 对应四个路由
- `src/components/Pages/{ArchivesContent,TagsIndexContent,TagPostsContent}.astro`
- `src/components/UI/{Archive,Heatmap}.astro`
- 新增 `src/styles/pages/{archives,tags,404}.css`
- 新增 `e2e/pages-archives.spec.ts`
- **不改**：`src/utils/**` 的分页/热力图数据源（只做渲染层）

**验收命令**

```bash
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-atoms.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx astro build
npx playwright test e2e/pages-archives.spec.ts      # ≥12 passed，含 CLS ≤0.05
python3 scripts/gates/perf-budget.py dist           # 列表页 ≤28KB
npx playwright test e2e/design-atoms.visual.spec.ts
```

**证据要求**

- `/archives/` 的 CLS 数字（e2e `PerformanceObserver` 输出）与 D-0093 的 0.168→0 历史对照。
- 热力图 DOM 节点数（M1 基线 3 子节点、21KB DOM）不恶化。
- 标签图谱在 390 宽度的溢出断言 + 截图。
- 404 两套版式（终端版/编辑版）二选一的记录（卡内决策，不上升 PO）。

**不做**

- 不改 `/tags/[tag]` 的分页 URL 规则（G2 契约）。
- 不合并标签图谱与归档为同一路由（`18` 明确 P-03 是两页）。

---

### M2-5 · O-01 Overlay 组

| 项 | 值 |
|---|---|
| 目标 | 搜索 spotlight（Pagefind）/ 分享 sheet / 跳转守卫 / 快捷键速查 / 手势速查 / 灯箱 六件套统一到一套 overlay 基座；**关闭态 = 0 节点 / 0 请求 / 0 初始化** |
| Owner | `blog-fe` |
| 依赖 | M2-3（分享与文章页） |
| 人日 | 4 |
| 高风险 | **是** —— swup 生命周期是历史雷区（D-0070/D-0071/D-0079/D-0080/D-0084/D-0092）；且这是唯一会新增客户端行为的一批 |

**文件边界**

- `src/components/UI/Search.astro`
- `src/components/Article/PostShare.astro`
- `src/pages/redirect.astro`
- `src/components/Layout/{Header,Nav}.astro`（仅键盘/手势入口）
- `src/components/Gallery/*`（灯箱复用 Fancybox）
- `src/scripts/**`（overlay 行为；若新增必须 <2KB gz 并记录）
- 新增 `src/styles/pages/overlays.css`
- 新增 `e2e/overlays.spec.ts`；扩展 `e2e/search.spec.ts`
- **不改**：`package.json` 的 `dependencies`（只允许 devDependencies）、`astro.config.mjs` 的 swup 段

**验收命令**

```bash
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-atoms.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx astro build
npx playwright test e2e/overlays.spec.ts e2e/search.spec.ts   # ≥20 passed
python3 scripts/gates/perf-budget.py dist                      # 全站 0 页超预算
npx playwright test e2e/design-atoms.visual.spec.ts
git diff --name-only package.json | xargs -r git diff -- package.json   # dependencies 段 0 变化
```

**证据要求**

- 每个 overlay 的「关闭态」证据：`document.querySelectorAll('[data-overlay]').length === 0` + `performance.getEntriesByType('resource')` 关闭前后差 0。
- 6 个 overlay × 2 主题 × axe：`serious=0 incomplete=0`（12 次）。
- 键盘：`mod+k` 开搜索、Esc 关、焦点返回触发元素；Tab 在遮罩内循环；手势速查只在移动断点出现。
- 文章页 JS p95 与 M1 基线（34.5KB）对照，涨幅必须 ≤2KB，否则说明理由。

**不做**

- 不做加密解锁（D-0101-2）。
- 不引入 focus-trap 库（手写 ≤40 行，或复用现有实现）。
- 不改 Pagefind 索引范围（只改弹层外观/交互）。

---

### M2-6 · P-05–P-07 友链 / 随笔 / 赞助

| 项 | 值 |
|---|---|
| 目标 | 三页产品内置化：布局 / 空态 / 错误态 / a11y 进主题；友链数据、Blinko 数据、赞助账号二维码由适配器注入，不写死 |
| Owner | `blog-fe` |
| 依赖 | M2-2 |
| 人日 | 4 |
| 高风险 | 中偏上 —— 三页一张卡，范围最大；卡内按 P-05→P-06→P-07 分批，超时先交 P-05/P-06 |

**文件边界**

- `src/pages/{friends,talks,donate}/index.astro` + en 三个
- `src/components/Pages/{FriendsContent,TalksContent,DonateContent}.astro`
- `src/components/UI/{FriendCard,FriendPill,EssayItem,Donate,DonatorsList,QrCard}.astro`
- 新增 `src/data/adapters/{friends,talks,donate}.ts`（typed + 默认空数据 + 错误兜底）
- `src/config/{ui,site}.ts`（只加注入点，不填 marxchou 私有数据）
- 新增 `src/data/adapters/__tests__/*.test.ts`（空态/错误态/正常态三 fixture）
- 新增 `src/styles/pages/modules.css`
- 新增 `e2e/pages-modules.spec.ts`
- **不改**：`src/components/UI/atom/**`

**验收命令**

```bash
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-atoms.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx vitest run src/data/adapters                 # 9 passed（3 页 × 3 态）
npx astro build
npx playwright test e2e/pages-modules.spec.ts    # ≥15 passed（3 路由 × 2 主题 × 390/1440 + 空态）
python3 scripts/gates/perf-budget.py dist
npx playwright test e2e/design-atoms.visual.spec.ts
```

**证据要求**

- 三个适配器的类型定义 + 默认空数据（`[]`）截图/代码片段；证明**删掉站点 config 也能构建**（空态页仍 200）。
- 空态 / 错误态 / 正常态各一张截图（3 页 × 3 态 = 9 张）。
- `grep -rn "marxchou" src/data/adapters src/components/Pages` = 0（私有数据没进包）。
- 赞助页的二维码/账号只有在 config 注入时才渲染（e2e 断言缺省时不出现空 `<img>`）。

**不做**

- 不迁移 Blinko/友链的抓取脚本（`scripts/fetch-*` 不动，M3 connector）。
- 不做赞助账本的真实数据（只做渲染与空态）。
- 不改三页的 URL（G2 契约）。

---

### M2-7 · C-1 项目 / 技能 / 设备 / 游戏

| 项 | 值 |
|---|---|
| 目标 | 4 个新展示页 + 类型化数据契约（`14` §7）；空数据可构建；数据新鲜度 warning |
| Owner | `blog-fe`；`src/data/entities/**` 的 schema 需 `blog-platform` 会签 |
| 依赖 | M2-2（页面壳 + atom 复用） |
| 人日 | 5 |
| 高风险 | 中 —— 4 页 + 1 套 schema 压在一张卡 |

**文件边界**

- 新增 `src/data/entities/{projects,skills,devices,games}.ts`
- 新增 `src/types/entities.ts`
- 新增 `src/components/C/{ProjectCard,SkillGroup,DeviceCard,GameCard}.astro`
- 新增 `src/pages/{projects,skills,devices,games}/index.astro` + en
- 新增 `scripts/gates/verify-entities.mjs`
- `src/config/ui.ts`（只追加 4 个导航项）
- 新增 `src/styles/pages/entities.css`
- 新增 `e2e/pages-c1.spec.ts`
- **不改**：`src/content.config.ts`（C 层不走 content collection）

**验收命令**

```bash
node scripts/gates/verify-entities.mjs            # exit 0：4 实体 schema + 必填 + 日期新鲜度 warning
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx astro build
for r in projects skills devices games; do test -f "dist/$r/index.html" || { echo "missing /$r/"; exit 1; }; done
npx playwright test e2e/pages-c1.spec.ts          # ≥16 passed（4 路由 × 2 主题 × 2 视口）
python3 scripts/gates/perf-budget.py dist
npx playwright test e2e/design-atoms.visual.spec.ts
```

**证据要求**

- `verify-entities.mjs` 的输出：每个实体条目数、必填字段缺失 0、"最后更新"超 180 天的 warning 列表（warning 不 fail）。
- 4 条新路由的 `dist/` 存在性输出。
- 空数据构建证据：把 4 个数据文件临时置空（`[]`）仍能 `astro build` + 4 页 200（空态）。
- 导航截图（4 个新入口在桌面/移动断点不换行溢出）。

**不做**

- 不接 Steam / GitHub API 导入（M3）。
- 不做详情页（`/projects/<slug>` 属 M3；M2 只做索引页 + 卡片）。
- 不改 404 / 归档的既有逻辑。

---

### M2-8 · C-2 时间线 / 音乐 / 相册

| 项 | 值 |
|---|---|
| 目标 | 时间线（年分组 + 排序）、音乐（静态歌单，播放器按需加载，关闭 0 请求）、相册（瀑布流 + 灯箱复用） |
| Owner | `blog-fe` |
| 依赖 | M2-7（实体 schema 约定） |
| 人日 | 4 |
| 高风险 | **是** —— 媒体资源与图片管线；第三方播放器的请求预算 |

**文件边界**

- 新增 `src/data/entities/{timeline,music,albums}.ts`
- 新增 `src/pages/{timeline,music}/index.astro` + en；改造 `src/pages/albums/index.astro`、`src/pages/albums/[album].astro` + en
- `src/components/Gallery/*`（瀑布流/灯箱）
- 新增 `src/components/C/{TimelineItem,MusicTrack,AlbumGrid}.astro`
- `src/config/ui.ts`（只追加 2 个导航项）
- 新增 `src/styles/pages/media.css`
- 新增 `e2e/pages-c2.spec.ts`
- **不改**：`tokens.json`、`BaseLayout`、`astro.config.mjs` 的图片配置

**验收命令**

```bash
node scripts/gates/verify-entities.mjs
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx astro build
for r in timeline music albums; do test -f "dist/$r/index.html" || { echo "missing /$r/"; exit 1; }; done
npx playwright test e2e/pages-c2.spec.ts          # ≥14 passed，含「播放器关闭=0 请求」
python3 scripts/gates/perf-budget.py dist
npx playwright test e2e/design-atoms.visual.spec.ts
```

**证据要求**

- 播放器关闭态的网络证据：`performance.getEntriesByType('resource')` 不含音频域名；点击播放后才出现（前后对比清单）。
- 时间线排序证据：e2e 断言年份降序、同年按日期降序。
- 相册瀑布流在 390/768/1440 的列数断言 + 灯箱打开/关闭焦点返回。
- 图片：构建期缩略图数量与原始图数量对照（不得把原图直接塞进列表页）。

**不做**

- 不接 Meting / 网易云 API（M3 connector）；歌单是本地静态 + 可选外链。
- 不做音频转码/自托管流媒体。
- 不改 Fancybox 版本（`@fancyapps/ui` 不动）。

---

### M2-9 · P-08 `/culture/` 聚合页

| 项 | 值 |
|---|---|
| 目标 | 新增 `/culture/` 聚合入口，统一 Bangumi / 豆瓣 / 音乐；**只链接已存在的路由**；旧 `/bangumi/`、`/douban/` 保留（不 301） |
| Owner | `blog-fe` |
| 依赖 | M2-8（音乐路由存在才可链接） |
| 人日 | 3 |
| 高风险 | 低-中 —— 新路由但逻辑薄；风险在死链 |

**文件边界**

- 新增 `src/pages/culture/index.astro` + `src/pages/en/culture/index.astro`
- 新增 `src/components/Culture/{CultureCard,CultureGrid}.astro`
- `src/config/ui.ts`（只追加 1 个导航项）
- 新增 `src/styles/pages/culture.css`
- 新增 `e2e/pages-culture.spec.ts`
- **不改**：`src/pages/{bangumi,douban}/**`、`redirects.csv`（M3 才定 301）

**验收命令**

```bash
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-surface-tokens.mjs
npx astro check
npx astro build
test -f dist/culture/index.html && test -f dist/en/culture/index.html
npx playwright test e2e/pages-culture.spec.ts     # ≥8 passed，含旧路由仍 200
python3 scripts/gates/perf-budget.py dist
```

**证据要求**

- 入口条件渲染证据：临时移除 `src/data/entities/music.ts` → 音乐入口不渲染、页面仍 200、无 `href="/music/"`（e2e 断言 + grep dist）。
- 旧路由 200 断言（`/bangumi/`、`/douban/`、`/en/bangumi/`）。
- 390/1440 × light/dark 截图。

**不做**

- 不做 301 重定向（D-0101-3）。
- 不合并三个子页的内容到聚合页（聚合页只做入口 + 摘要）。
- 不加新数据源。

---

### M2-10 · P4 文档站（23 组件文档 + 3 教程）

| 项 | 值 |
|---|---|
| 目标 | 23 个 legacy UI 组件文档（props/slots/states/a11y/示例）+ 3 篇教程 + 文档索引；**复用 M1-6 的 12 份 atom 文档与版式，不重做** |
| Owner | `blog-pm`（M1-6 同一 owner，保持口径）；`blog-fe` 只做版式支持 |
| 依赖 | M2-2–M2-9（文档必须描述已发货实现） |
| 人日 | 5 |
| 高风险 | 中 —— 体量（23 页）与 R-40 漂移面 |

**文件边界**

- 新增 `src/pages/design/components/<slug>.astro` ×23
- 新增 `src/pages/design/_docs/data/*.json` ×23（沿用 M1-6 的 7+2 结构）
- 新增 `src/pages/design/_docs/ComponentDoc.astro`（复用 `AtomDoc.astro` 的版式，不复制）
- 新增 `src/pages/design/index.astro`（文档首页：35 个组件 + 3 教程的索引与筛选）
- 新增 `src/pages/design/guides/{getting-started,writing-content,deploy}.astro`
- 新增 `scripts/gates/verify-component-docs.mjs`（D1–D8 的 23+12 版）
- 新增 `e2e/design-component-docs.a11y.spec.ts`
- 改 `astro.config.mjs`（sitemap filter 继续排除 `/design/`；如已排除则不动）
- **不改**：`src/pages/design/atoms/*` 的 12 页、`_docs/data/*.json` 的 12 份、`DESIGN.md`、`tokens.json`

**验收命令**

```bash
node scripts/gates/verify-component-docs.mjs --dist   # exit 0：35 份文档、7 section、5 表、token 全解析
node scripts/gates/verify-doc-drift.mjs               # 0 mismatch（R-40）
node scripts/gates/verify-atom-docs.mjs               # 8/8（12 份 M1 文档未回归）
npx astro check
npx astro build
npx playwright test e2e/design-component-docs.a11y.spec.ts e2e/design-atom-docs.a11y.spec.ts  # ≥105 passed
```

**证据要求**

- `verify-component-docs --dist` 的逐组件计数表（props/slots/states/对比度行/token 数），23 行全列。
- 每个组件的「当前引用点数量」由 `verify-component-inventory.mjs` 提供，写进文档页头（证明不是为废弃组件编文档）。
- 3 篇教程的目录/命令逐条跑过（`getting-started` 里的命令在 clean 环境可执行；`deploy` 与实际 deploy.yml 一致）。
- docs a11y 已进 CI（M2-1 接的线），CI run 里 105 passed。
- R-40 负向：改 `DESIGN.md` 一个对比度数字 → drift 红（临时副本验证）。

**不做**

- 不重做 12 份 atom 文档（只允许提 REQUEST_CHANGES 修单点）。
- 不做文档站的搜索服务端（索引页用静态筛选，0 新依赖）。
- 不写 npm 安装教程（M4 才有包）。

---

### M2-11 · i18n 10 locale 骨架

| 项 | 值 |
|---|---|
| 目标 | 10 locale 注册 + fallback zh-CN + 5 模板路由构建通过；zh/en 人工维护；其余 best-effort；缺失 key 不破版 |
| Owner | `blog-platform` |
| 依赖 | M2-10（文案定稿，避免翻两遍） |
| 人日 | 3 |
| 高风险 | **是** —— 路由冲突（`[locale]` vs `en/`）、构建页数膨胀、fallback 正确性 |

**文件边界**

- `src/utils/i18n.ts`（registry + fallback chain + `I18N_LOCALES` 开关）
- 新增 `src/data/i18n/{zh-TW,ja,ko,fr,de,es,pt-BR,ru}.json`
- 新增 `src/pages/[locale]/{index,archives,tags,culture}.astro` + `src/pages/[locale]/blog/[page].astro`（5 模板）
- `astro.config.mjs`（i18n 段）
- `src/components/Layout/LanguageSwitcher.astro`
- 新增 `scripts/gates/verify-i18n.mjs`
- 扩展 `e2e/i18n.spec.ts`
- **不改**：`src/pages/en/**`（en 仍是静态路由，优先生效）

**验收命令**

```bash
node scripts/gates/verify-i18n.mjs                 # exit 0：10 locale 注册、zh/en 键 100% 对齐、fallback 可解析、dist 0 原始 key
I18N_LOCALES=all npx astro build                   # exit 0，且新增 40 页（8 locale × 5 模板）
for l in zh-TW ja ko fr de es pt-BR ru; do test -f "dist/$l/index.html" || { echo "missing $l"; exit 1; }; done
npx playwright test e2e/i18n.spec.ts               # ≥24 passed（8 locale × lang/fallback/390 溢出）
python3 scripts/gates/perf-budget.py dist
```

**证据要求**

- `verify-i18n.mjs` 输出：每个 locale 的 key 数、缺失 key 数（非 zh/en 允许 >0，但必须全部 fallback 到 zh 且有计数）、`dist` 内 `data-i18n-missing` 0。
- `en/` 与 `[locale]/en` 不冲突的证据：构建产物里 `/en/` 来自静态路由（含 en 专有内容），`[locale]` 的 `getStaticPaths` 排除 zh/en（代码 + 产物双证）。
- 长词语言（de/ru）在 390 宽度的溢出断言 + 截图（语言切换器不换行）。
- 构建页数：`I18N_LOCALES=all` 与默认构建的页数差 = 40。

**不做**

- 不做完整 10 套全站页面（骨架 5 模板）。
- 不做翻译管理平台/CI 翻译同步。
- 不改 zh/en 现有文案（只抽出 key）。

---

### M2-12 · M2 出口门禁（性能 CI + V-01 + P-09）

| 项 | 值 |
|---|---|
| 目标 | ① P6 性能进 CI（硬门禁）；② V-01 暗色逐页像素基线（**可后置**）；③ P-09 移动 4 页矩阵（**可后置**）；④ M2 出口审计报告 |
| Owner | `blog-qa` |
| 依赖 | M2-11（全部页面与文案定稿） |
| 人日 | 4（其中 ①2 天、②1 天、③1 天） |
| 高风险 | 中 —— Lighthouse 在 CI runner 上抖动；首跑可能达不到阈值 |

**交付顺序（卡内硬约束）**：① → ② → ③ → ④。时间不够时按 §8 砍 ③ 再砍 ②，**① 不可砍**。

**文件边界**

- `.github/workflows/ci.yml`（新增 `lhci` job）
- 新增 `lighthouserc.json`
- `package.json`（`@lhci/cli` 进 devDependencies）
- 新增 `e2e/pages-visual.spec.ts` + `e2e/__screenshots__/pages-linux/`（Linux 镜像内生成）
- 新增 `e2e/mobile.spec.ts`
- 新增 `docs/_reviews/M2-exit.md`
- `decision-log.md`（M2 出口决策）

**验收命令**

```bash
# ① 性能门禁
npx lhci autorun --config=lighthouserc.json        # 5 URL，LCP/CLS/TBT/Perf 全绿，连跑 2 次
# ② 暗色逐页（可后置）
npx playwright test e2e/pages-visual.spec.ts       # 基线数 = 页面数 × 2 主题 × 3 视口，连跑 2 次
# ③ 移动矩阵（可后置）
npx playwright test e2e/mobile.spec.ts             # 24 passed（4 页 × 2 主题 × 3 视口）
# ④ 全量回归
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-atoms.mjs
node scripts/gates/verify-surface-tokens.mjs
node scripts/gates/verify-component-inventory.mjs
node scripts/gates/verify-doc-drift.mjs
node scripts/gates/verify-component-docs.mjs --dist
node scripts/gates/verify-i18n.mjs
npx astro check
npx astro build
python3 scripts/gates/perf-budget.py dist
```

**证据要求**

- `lighthouserc.json` 的阈值来源：先跑 5 次取中位，按 D-0077 的「实测 ×1.15」写入；**不得低于** D-0077 的分页上限（3.2/3.8/3.8/3.2/2.8s）；CLS ≤0.05、TBT ≤250ms、Perf ≥90。
- 负向验证：探针分支给首页注入 200KB 阻塞脚本 → `lhci` job 必须红；恢复即绿。
- 2.0s 绝对目标的 gap 报告：当前首页机房实测 2.83s（D-0095），逐页差距与「唯一没动的一刀」（内联首屏关键 CSS）写进 `M2-exit.md`，不偷偷放宽。
- V-01/P-09 若被砍：在 `M2-exit.md` 里写明「已后置 + 保留的替代断言（每页 dark axe / 390 溢出）」，不许无记录消失。

**不做**

- 不改 `perf-budget.py` 的 JS 预算（棘轮只许往下）。
- 不为通过而抬 Lighthouse 阈值（超过 ×1.15 需 PO 签字并写 decision-log）。
- 不做线上 PSI/CrUX 现场数据门禁（只做 lab 基线）。

---

## 4. 出口映射

| 章程出口 | 判据 | 承载卡 | 证据 |
|---|---|---|---|
| **P4** 文档 100% | 组件清单内每个导出组件有 props/slots/states/a11y/示例；3 篇教程 | M2-1（分母）+ M2-10（23 份）+ M1-6（12 份复用） | `verify-component-docs --dist` 35/35；`verify-doc-drift` 0 |
| **P5** 0 硬编码 | `src/pages` 严格 0；`src/components`（非 atom）不新增、触碰即清零 | 每卡跑 M2-1 的 `verify-surface-tokens` | 每卡输出 0 新增；基线逐卡变短；M2-12 复跑 |
| **P6** 性能 | 文章页 JS p95 ≤40KB（硬）；LCP 按 D-0077 分页阈值；CLS ≤0.05 | 每卡 `perf-budget` + M2-12 的 `lhci` | CI `lhci` job 绿 + 2.0s gap 报告 |
| **P8** i18n | 10 locale 注册；5 模板 × 10 locale 构建；fallback 不破版 | M2-11 | `verify-i18n` 0 原始 key；`I18N_LOCALES=all` 构建 +40 页 |
| **P9** 原子库 | 实测清单 100% 有文档；依赖禁令 0 违规 | M2-1（清单）+ M2-10（UI 文档）+ `verify-atoms` 18/18 | inventory JSON + 18/18 |
| **P-01** 首页 | §3.0 八条 + PO 签 | M2-2 | e2e ≥12 + 6 截图 + PO 记录 |
| **P-02** 文章 | §3.0 + 行为不回归 | M2-3 | e2e ≥12 + JS p95 |
| **P-03** 归档/标签 | §3.0 + CLS | M2-4 | e2e ≥12 + CLS 输出 |
| **P-04** 404 | §3.0 | M2-4 | e2e 404 断言 |
| **P-05/06/07** | §3.0 + 空态/错误态 | M2-6 | vitest 9 + e2e ≥15 |
| **P-08** `/culture/` | §3.0 + 旧路由 200 + 无死链 | M2-9 | e2e ≥8 + 条件渲染证据 |
| **O-01** Overlay | §3.0 + 关闭态 0/0 | M2-5 | e2e ≥20 + 网络清单 |
| **V-01** 暗色逐页 | 生产页 light/dark 像素基线 | M2-12② | **可后置**；后置时保留 dark axe |
| **P-09** 移动 | 4 页 × 2 主题 × 3 视口 | M2-12③ | **可后置**；后置时保留每页 390 断言 |

> 「可后置」= 允许在 4 周盒内不交付，但必须在 `M2-exit.md` 记录，且替代断言不得缺。D-0101 的「超时砍 P2 不砍门禁」即此意。

---

## 5. 复用 M1-6（不重做）

| M1-6 产物 | M2 怎么用 | 谁用 |
|---|---|---|
| `src/pages/design/atoms/<slug>.astro` ×12 | 原样保留；M2-10 的 `ComponentDoc.astro` 复用其版式 | M2-10 |
| `src/pages/design/_docs/data/*.json` ×12 | 不改结构；M2-1 的 drift gate 只读不写 | M2-1 |
| `src/pages/design/_docs/{AtomDoc,DocTable,DemoFrame,rich,types}.astro/ts` | 23 份 UI 文档复用；只加 `kind`/`ComponentDoc` 包装 | M2-10 |
| `scripts/gates/verify-atom-docs.mjs`（D1–D8） | M2-10 扩成 `verify-component-docs.mjs`（35 份），原脚本保留 | M2-10 |
| `e2e/design-atom-docs.a11y.spec.ts`（36 用例） | M2-1 接进 CI；M2-10 扩到 105 | M2-1 / M2-10 |
| `/design/atoms` 索引页的 `data-docs-index` | M2-10 的 `/design/` 首页吸收，不删原索引 | M2-10 |

**三个不许**：不许重写 12 份 JSON；不许改 12 个 specimen 结构（72 张基线会红）；不许把 `/design/atoms` 当文档站交付。

---

## 6. 每卡标准门禁束

所有卡完成前必须跑（缺一项 = 未完成）：

```bash
node_modules/.bin/prettier --check .            # 0 未格式化文件（第一条，见下）
node scripts/gates/check-tokens.mjs            # 10/10
node scripts/gates/verify-atoms.mjs            # 18/18
node scripts/gates/verify-surface-tokens.mjs   # pages 0 命中；components 0 新增（M2-1 起）
npx astro check                                 # 0 errors
npx astro build                                 # exit 0
python3 scripts/gates/perf-budget.py dist       # 0 页超预算
```

**format 必须放第一条，且必须真的跑**（D-0113）：CI 的 `test` job 是
`Lint → type-check → unit → Atom 门禁 → Inventory 门禁` 的顺序执行，Lint 红一次，
后面四步全部 `skipped`——门禁等于停摆，而且「跳过」在 PR 列表里长得像「通过」。
M2-5 到 M2-7b 之间攒了 38 个未格式化文件（手工 write_file/patch 直接写 `.astro`/`.ts`/`.tsx`
不经过编辑器保存钩子），连红 5 个 commit。

本机没有 `pnpm` 在 PATH 时，用 `node_modules/.bin/prettier -w <自己的文件路径>`；
`pnpm run lint` 会再嵌套 `pnpm run format:check`，容易 127。**只 format 自己的文件**，
别 `prettier -w .`（会把别人的在途文件一起改，污染 diff 边界，见 R-39）。

注意：`src/styles/tokens/tokens.css` 在 `.prettierignore` 里（生成物，G-T1 逐字节比对），
`prettier -w .` 不会碰它，也不需要为它补 format。

外加：

- 页面卡：§3.0 的 e2e + `design-atoms.visual` 72 passed。
- 文档卡：`verify-component-docs --dist` + `verify-doc-drift`。
- i18n 卡：`verify-i18n` + `I18N_LOCALES=all` 构建。
- 门禁卡：`lhci` + 全量复跑。

---

## 7. 风险与 gate

### 7.1 R-39 · 范围膨胀

| 项 | 内容 |
|---|---|
| 触发条件 | ① 同一天有 >1 张 M2 卡 `running`；② 任一卡 `git diff` 越出文件边界；③ 同时开 P-01–P-08 + O-01 超过 3 张实现卡（`risks.md` 原文口径）；④ 第 4 周仍有 P-01–P-08 未进 QA；⑤ 任一卡新增了 Stitch 之外的第 4 套版式 |
| 检查项 | 每卡完成评论必须贴 `git diff --name-only`；越界即 `REQUEST_CHANGES`，不进入 review |
| 处置 | 立即停卡；按 §8 砍范围；重排后剩余卡保持 `todo`，不提前 `ready` |
| 责任人 | `blog-pm`（每卡验收时检查） |

### 7.2 R-40 · 文档漂移

| 项 | 内容 |
|---|---|
| 触发条件 | 改 `DESIGN.md` §5.6（props/states/对比度）而未同步 `_docs/data/*.json`；或 M2-10 写的数字与 §5.6.13-B 不一致 |
| 检查项 | 每卡跑 `node scripts/gates/verify-doc-drift.mjs`；M2-10 的 23 份文档逐页跑 |
| 处置 | drift gate 红 = 卡不可完成；修 DESIGN.md 或改 JSON，二选一并在卡内记录 |
| 残余 | drift gate 只校验对比度数字与 token 名，不校验文案语义；语义漂移靠 M2-10 的「以实现为准」口径 + 评审 |

### 7.3 R-41 · docs e2e 未进 CI

| 项 | 内容 |
|---|---|
| 触发条件 | 只改 `e2e/design-*.spec.ts` 或文档页版式，CI 不跑 |
| 检查项 | M2-1 完成后，CI `visual` job 必须出现 `Docs a11y` 步骤且 48 passed；M2-10 后 105 passed |
| 处置 | 未接线的卡不算完成；不允许「本地跑过」代替 CI 绿 |
| 责任 | `blog-platform`（接线）/ `blog-qa`（验收） |

### 7.4 其他登记项

- 构建页数随 i18n 增长，`verify-build.mjs` 的 `EXPECT_ARTICLES` 不适用于 M2 卡（只对比路由存在性）。
- 视觉基线平台：Linux 基线只在 CI 镜像内生成；页面卡不生成像素基线（V-01 统一在 M2-12②）。
- `docs/` 与 `blog2.0/docs` 是两份：代码仓 `docs/DESIGN.md` 是 drift gate 的输入，真源在 `blog2.0/docs/DESIGN.md`；2026-11-04 实测两份 md5 都是 `d681e87164ff6cdc9b9905167b1b8448`（`check-tokens` G-S6 也钉这个值）。M2 不引入同步机制，但改 DESIGN.md 的卡必须先做一次 `md5` 比对，不一致直接 block。

---

## 8. 工期账与砍范围顺序

### 8.1 账

| 项 | 数 |
|---|---|
| 12 卡人日合计 | **43 人日**（人类等价） |
| agent 串行墙钟 | 轻卡 0.5–1 天、重卡 1.5–2 天 → **15–19 个工作日** |
| 章程时间盒 | 4 周 ≈ 20 个工作日 |
| 结论 | 盒内可完成，但**没有返工余量**：任一张重卡返工 2 轮就超盒 |

**超盒信号**（出现任一即启动 §8.2）：① P-01 或 O-01 返工 >2 轮；② M2-7/M2-8/M2-10 任一墙钟 >2 天；③ 第 12 个工作日时 M2-9 仍未开工；④ CI 新增 job 连续 3 次红。

### 8.2 砍范围顺序（从先砍到后砍）

| 顺序 | 砍什么 | 影响 | 谁签 |
|---|---|---|---|
| 1 | M2-12③ P-09 移动矩阵 | 移动端只保留每页 390 断言 | `blog-qa` 记录 |
| 2 | M2-12② V-01 暗色像素基线 | 暗色只保留 axe，无像素回归 | `blog-qa` 记录 |
| 3 | M2-8 整卡（时间线/音乐/相册） | C 层少 3 页；P-08 的音乐入口条件隐藏 | PO 签字（章程列了 C 层） |
| 4 | M2-7 砍到项目/技能两页 | 设备/游戏后置 M3 | PO 签字 |
| 5 | M2-10 的 3 篇教程 → 只留《开始》 | P4 的教程项缩水，组件文档不砍 | `blog-pm` 记录 |
| 6 | M2-7 整卡 | C 层全后置 | PO 签字 |

**永不砍**：P-01–P-08 + O-01 的页面级验收；23 份 UI 组件文档；10 locale 骨架；性能 CI（①）；`check-tokens` / `verify-atoms` / `verify-surface-tokens` / `verify-doc-drift` / `verify-i18n` / `perf-budget` / axe 0 serious。

---

## 9. 变更控制

- 本计划冻结后，任何**增加**范围（新页面、新组件、新 locale、新门禁阈值）必须先追加 `decision-log.md` 一条，写清「服务于哪个出口」，再改 §2 总表与看板。
- 任何**减少**范围按 §8.2 的顺序执行，不允许跳砍（例如先砍教程再砍 V-01）。
- 每张卡完成时 `blog-pm` 检查：证据四件套（diff + 命令输出 + 截图/产物 + 回滚点）齐全，缺一退回。
- 决策记录：**D-0108 · M2 范围冻结**（见 §9.1）。

### 9.1 D-0108 摘要（完整条目写入 `decision-log.md`）

1. 「64 atoms」改为**实测清单**：`docs/component-inventory.json` 是唯一分母；P9 = 清单 100% 文档化 + 依赖禁令 0 违规；不再追 64 这个数字。
2. P8 = **10 locale 注册 + 5 模板路由构建 + fallback**，不是 10 套全站；全量人工翻译不进 M2。
3. 23 个 legacy UI 组件的文档 URL 规则：`/design/components/<slug>/`；与 M1 atom 同名的 3 个用 `ui-button` / `ui-card` / `ui-pagination`，M3 合并后加 301。
4. C 层实体的数据在 M2 放 `src/data/entities/*.ts`（typed），M3 迁内容仓 overlay；M2 不做详情页。
5. P6 的 LCP 2.0s 是目标不是门禁；CI 用 D-0077 分页阈值；2.0s 差距写进 `M2-exit.md`。
6. P5 在 M2 的口径是**棘轮**：`src/pages` 严格 0；`src/components`（非 atom）不新增、被本计划触碰的文件清零；全量清零（含 344 处 px）登记 M3。理由是 M1 的 P5 判定只覆盖 12 个 atom（verify-atoms A2/A7），全站存量债不在 M2 的 4 周盒里。
7. M2 两级出口：**M2-core**（P4/P6/P8/P9 + P-01–P-08 + O-01）与 **M2-full**（+ C 层 7 页 + V-01 + P-09 + 3 教程）；默认按 full 排卡，超盒按 §8.2 退到 core。

---

## 10. 看板卡对照表

| # | 卡标题 | 卡 id | 依赖（parents） |
|---|---|---|---|
| M2-1 | 组件清单与门禁基座 | `t_1d4d4d4d` | M2-0（本卡 `t_b46a12ed`） |
| M2-2 | P-01 首页定稿 | `t_d8abb8a1` | `t_1d4d4d4d` |
| M2-3 | P-02 文章详情 | `t_1f5246c1` | `t_d8abb8a1` |
| M2-4 | P-03 归档/标签/404 | `t_af3077e2` | `t_1f5246c1` |
| M2-5 | O-01 Overlay 组 | `t_3548e4a5` | `t_af3077e2` |
| M2-6 | P-05–P-07 三页 | `t_b2ed7ec0` | `t_3548e4a5` |
| M2-7 | C-1 项目/技能/设备/游戏 | `t_44ab039f` | `t_b2ed7ec0` |
| M2-8 | C-2 时间线/音乐/相册 | `t_1577776e` | `t_44ab039f` |
| M2-9 | P-08 `/culture/` | `t_f3ea8874` | `t_1577776e` |
| M2-10 | P4 文档站 | `t_7c791297` | `t_f3ea8874` |
| M2-11 | i18n 10 locale 骨架 | `t_f430dc56` | `t_7c791297` |
| M2-12 | M2 出口门禁 | `t_25f81fe8` | `t_f430dc56` |

> 串行链 = 执行序；语义依赖见 §2.1 与每卡「依赖」行。串行链的目的不是表达全部依赖，而是把 WIP=1 变成机器约束（前一张 `done` 之前，后一张不会 `ready`）。

---

## 11. 参考

`12-product-charter.md` · `13-package-boundaries.md` · `14-feature-parity.md` · `18-stitch-coverage.md` · `decision-log.md`（D-0101/D-0107/D-0108）· `risks.md`（R-39/R-40/R-41）· `_reviews/M1-5-gate.md` · `_reviews/M1-6-atom-docs.md`
