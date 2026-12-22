# CI 门禁（ci-gates）

> 本文管：`scripts/gates/` 下 **20 个门禁脚本 + 1 个盘点工具**各自的判据、红意味着什么、怎么修，以及它们在 CI 里跑在哪一步、哪些阻断部署。
> **必读时机**：门禁红了、要加一个新门禁、要判断「这条能不能只跑本地」、或要解释「为什么 CI 绿了线上还是坏的」。
> 与 `rules/project-rules.md` §7（提交前最小集）分工：那边说「什么时候跑哪条」，这边说「每条到底在查什么」。逐条判据的实现以脚本源码为准——本文写的是**读源码后的结论**。
> **门禁的结论只看 exit code 与末尾汇总行**（`RESULT PASS …` / `结果：N/N PASS`），不看日志里有没有 FAIL 字样。用 `| tail` 会吞掉退出码，请 `node …; echo exit=$?`。

---

## 1. 名单（2026-12-17 实测）

| # | 脚本 | 层 | 项数 | 现状 |
|---|---|---|---|---|
| 1 | `check-tokens.mjs` | 源码 | 10 | **10/10 PASS** |
| 2 | `verify-atoms.mjs` | 源码 | 18（P1–P10 + A1–A8） | **18/18 PASS** |
| 3 | `verify-atom-docs.mjs` | 源码（`--dist` 加 D8） | 8 | **8/8 PASS** |
| 4 | `verify-component-docs.mjs` | 源码（`--dist` 加 D8） | 10 | **10/10 PASS**（37 份文档 = 22 UI + 15 atom） |
| 5 | `verify-component-inventory.mjs` | 源码 + git | 8（I1–I8） | PASS `page-organism=10 total=51` |
| 6 | `verify-doc-drift.mjs` | 源码 | 4（D1–D4） | PASS `mismatch=0` |
| 7 | `verify-surface-tokens.mjs` | 源码 | 9（P1–P3 + C1–C3 + X1–X3） | PASS `components_colors=34/84` |
| 8 | `verify-entities.mjs` | 源码 | 14（E1–E11） | **14/14 PASS** |
| 9 | `verify-i18n.mjs` | 源码（`VERIFY_I18N_DIST=1` 加 I9/I10） | 8+2 | **8/8 PASS**（10 locale / 300 键） |
| 10 | `verify-icon-sprite.mjs` | 生成物 | 9（S1–S8） | **9/9 PASS**（引用 58 个） |
| 11 | `verify-package-boundary.mjs` | 源码 + 包 | 5（W0 + B1–B4） | PASS `packages=3 violations=0` |
| 12 | `verify-overlay.mjs` | git + 清单 | 8（O0–O7） | **PASS** `unclassified=0` |
| 13 | `verify-og.mjs` | dist + 行为探针 | 7（O1–O7） | 5/7：O6/O7 因探针模块加载失败而红 |
| 14 | `verify-deploy-artifacts.mjs` | dist | 8 组（A0–A7） | PASS `stubs=276/276` |
| 15 | `verify-theme-readiness.mjs` | 装配 + 真实安装 | 5（P1/P2/P3/P7/P10） | 未在本机跑（需 `pnpm`/`git`，单项墙钟 ≤30:00） |
| 16 | `check-content-contract.py` | 内容（A2b） | 25 个允许键 | PASS（87 篇 0 未知键） |
| 17 | `check-legacy-keys.py` | 内容（A2） | 14 个旧键 | PASS（87 篇 0 遗留键） |
| 18 | `check-relative-assets.py` | 内容（A3） | 1 类判据 | PASS（22/22 可解析） |
| 19 | `perf-budget.py` | dist | 3 个页面类型 | PASS（766 页 0 超支） |
| 20 | `verify-waline-entry.mjs` | 源码 | 3 类（入口 / 标识符 / CDN） | **PASS** `files=513 violations=0` |
| — | `content_inventory.py` | **工具，不是门禁** | — | 供 A2/A3 复用的 frontmatter 解析器 |

`content_inventory.py` 是 G1 的内容盘点工具（`python3 scripts/gates/content_inventory.py <content-dir> [--json out.json]`），退出码不表达契约；A2/A3 通过 `import parse_frontmatter` 复用它。不要把它当第六道内容门禁。

## 2. `pnpm gates:all` 恰好包含 12 个

`verify-atoms` → `verify-atom-docs` → `verify-component-inventory` → `verify-doc-drift` → `check-tokens` → `verify-surface-tokens` → `verify-entities` → `verify-package-boundary` → `icons:check` → `verify-icon-sprite` → `verify-overlay` → `verify-waline-entry`。全是串行 `&&`，任一红即停。

**顺序与 `package.json` 的 `gates:all` 一致**：`verify-overlay` 靠后来自 D-0191 的排序（图标门禁前移、清单层收尾），`verify-waline-entry` 追加在链尾；`verify-overlay` 曾因 2 个 licenses 未分类长期 FAIL（见 §5.1），根因已由 D-0193 修掉，当前 `RESULT PASS unclassified=0`。<!-- D-0191 · D-0193 -->

**不在这 12 个里的**：`verify-component-docs`、`verify-i18n`、`verify-og`、`verify-deploy-artifacts`、`verify-theme-readiness`、三道内容门禁、`perf-budget`。所以「`gates:all` 绿」≠「全部门禁绿」——内容与 dist 层要另外跑。

## 3. 逐门判据

### 3.1 `check-tokens.mjs` — token 契约（10 道）

| 项 | 查什么 | 红 = | 修 |
|---|---|---|---|
| G-T1 | `build-tokens.mjs --check` 重新生成与 `tokens.css` 逐字节相同 | 手改了生成物，或改 JSON 没重编 | 跑 `node packages/tokens/scripts/build-tokens.mjs`，别手改 `tokens.css` |
| G-T2 | `semantic.light` / `dark` 键集合相等 | 加语义色只加了一侧 | 两侧同加，深色值必须实测对比度 |
| G-T3 | `DESIGN §3.4` 的 `--color-*` 行 = `tokens.json` semantic 键集合 | 文档与 JSON 两套口径 | 改文档或改 JSON，二者同源 |
| G-T4 | `src/components`、`src/pages`、`src/styles/*.css` 里 `--palette-` 出现 0 次 | 绕过语义层直接用原始色 | 换成 `--color-*`；palette 只在 `tokens.css` |
| G-S1 | palette 值域全 6 位 hex | 写了 alpha / 简写 / 命名色 | alpha 只允许出现在 semantic 的三个叠层字面量 |
| G-S2 | primitive 键名均以 `--` 开头 | 写了不带前缀的键 | 键名 = CSS 变量名 |
| G-S3 | semantic 值只引用 palette 且引用真实存在 | 引用了不存在的 palette 档 / 引用了别的 `--color-*` | 语义值只能引 palette 或 color-mix |
| G-S4 | responsive 键只允许 `base` / `max-<bp>`，且只有 `--layout-header-height` | 新开 responsive token | 断点用 `--bp-*` 媒体查询，不要 responsive token |
| G-S5 | 生成物每条 `--x:` 的出现次数与 JSON 期望完全相等 | 有重复声明 / 漏声明 | 查 JSON 是否有同键两处 |
| G-S6 | `designDoc` 指针可解析（`docs/DESIGN.md` 为唯一真源） | `docs/DESIGN.md` 不存在或不可解析 | 补回 `docs/DESIGN.md`，或修 `tokens.json.designDoc` |

**红的意义**：token 是唯一的颜色/尺寸真源，这一门红说明「代码与契约已经分叉」，不是格式问题。

本门只判 `--palette-` 泄漏、生成物一致性与文档指针；字面 hex / rgb() / 命名色 / 尺寸 / 无单位 `line-height` 由 §3.5 的 `verify-surface-tokens.mjs` 判，两类失败信息不混。

### 3.2 `verify-atoms.mjs` — DESIGN §5.6 自检（18 项）

文档侧 P1–P10：12 个小节都在 / 五个字段各 12 次 / 本节无字面颜色 / 无 palette / token 名都来自 `tokens.json` / 尺寸只剩 `1px`·`2px` / 状态词在 §5.4 八词闭集内 / 无 Tailwind / 无 utility 类名 / 白名单自洽。<!-- DESIGN §5.6.13-C -->

组件侧 A1–A8：12 个组件文件都在 / 0 字面颜色 / 0 Tailwind / token 都存在 / **0 JS（`<script>`、`client:*` 各 0）** / **交互组件统一焦点环（`outline: 2px solid var(--color-ring-focus)`）** / 尺寸字面量白名单 / 无硬编码中文。

**修法**：渲染侧问题改组件源码；P 系列问题改 `DESIGN §5.6` 或该组件白名单，二者必须同时改。别为了让 P10 变绿而扩大白名单——白名单即契约。
**已知覆盖边界**：`SPECS` 只枚举 M1 的 12 个，`§5.6.13–15`（PageHero/SectionHead/DataState）不受这套扫描。<!-- DESIGN §5.6.13 末段 · D-0168 第 5 项 -->

### 3.3 文档三件套

- `verify-atom-docs.mjs`（8 项）：15 份数据都在 / 七项字段非空 / 15 个页面都在且用 `<AtomDoc>`+`<DemoFrame>` / token 可解析 / 文档层 0 字面色 / 0 Tailwind / px 只 `0·1px·2px` /（`--dist`）7 section 无空表。**红 = 文档与组件不同批交付**。
- `verify-component-docs.mjs`（10 项，D0–D9）：22 个 legacy UI 各一份七章节文档，外加 registry 可解析（D0）、示例区有画框（D8）、与 `docs/component-inventory.json` 对账（D9）。**D5 的特殊口径**：数据 JSON 里的字面值与尺寸必须能在组件源码逐字找到——legacy 组件本来就有硬编码值，文档只能引用、不许发明。
- `verify-doc-drift.mjs`（4 项，D1–D4）：改了 `DESIGN §5.6` 的 props/states/对比度却没同步 `_docs/data/*.json` 即红；只校验可机器判定的部分（对比度数字、token 名），文案语义靠评审。已知缺口冻结在 `FROZEN_TOKEN_GAPS`，**新增缺口即红**。

### 3.4 `verify-component-inventory.mjs` — P9 的分母（I1–I8）

I1 registry ↔ 15 份 data 一一对应；I2 atoms 记录与 `data.source` 一致；I3 `src/components/UI/*.astro` 26 个文件都在清单（25 `ui` + 1 个 `layout` 壳 `PostCardShell`）；I4 `src/components/Pages/*.astro` 每个文件都必须登记（`status=debt`，不写文档）；I5 slug 全局唯一、与 atom 同名必须 `ui-` 前缀；I6 **三方一致**（`FROZEN_COUNTS` = 清单自报 = 源码实测，当前 `page-organism=10 / total=51`）；I7 `usage_count` 是快照，0 引用且非 `dead` 即红（过期只告警）；I8 每条记录必须有 `design_layer` / `design_layer_basis`（DESIGN §4.2 四问），新增 `UI/*.astro` / `Pages/*.astro` 未在 `DESIGN_LAYERS` 归层即红。

**修法**：加组件就同批改清单与 `FROZEN_COUNTS`；清理死组件要显式标 `status: dead`，不能靠删记录；`usage` 漂移跑 `--update` 重写；新文件先在 `DESIGN_LAYERS` 补归层与判据。<!-- D-0168 第 3 项 -->

### 3.5 `verify-surface-tokens.mjs` — P5 棘轮（五 scope 分账）

- **五个 scope**：`pages`（`src/pages/**`）、`components`（`src/components/**`，排除 atom/molecule）、`config`（`src/config/**`）、`remark-plugin`（`src/remark-plugin/**`）、`theme-template`（`theme-template/src/**`）。每个 scope 的 `literals` 都出现八个键：`px` / `rem` / `em` / `vh` / `vw` / `line-height` / `colors` / `named-colors`；没有命中写 `[]`，计数从数组长度派生。
- **判据**：所有条目写在 `docs/surface-token-baseline.json` 的 `scopes.<scope>.literals`，**只减不增**；`--update` 逐 scope、逐键比较，任一键变长即拒绝。`frozen_total=84` 是 v1 组件颜色历史上限（`FROZEN_COMPONENT_TOTAL`，不参与长度求和）；pages 不再有总数常量。Tailwind / `@apply` / `@theme` 在 pages 与 components 中恒为 0。
- **当前实测（2026-12-12）**：`pages` px=2 rem=40 em=7 vh=1 vw=0 line-height=3 colors=0 named-colors=0；`components` px=156 rem=95 em=22 vh=0 vw=2 line-height=15 colors=34 named-colors=4；`config` colors=4 named-colors=1；`remark-plugin` px=3 rem=1 colors=2；`theme-template` colors=4。`components` 的 px 比扩范围基准 158 少 2，是 F-09a 把 `44px` 换成 `var(--space-11)` 的结果。
- **排除口径**：`@media` 行与整行注释（`//` / `/*` / `*` / `<!--` 开头）整行跳过，但**只作用于长度键**——`colors` / `named-colors` 在 `isCommentLine` 的 return 之前采集（`verify-surface-tokens.mjs:212-220` 早于 `:223`），注释行里的 hex / `rgb()` / 命名色仍计入。当前基线 34 条 colors 与 4 条 named-colors 中 0 条落在注释行，数值不受影响；日后若「剥注释」，颜色棘轮会同时被放开。`var()` / `calc()` 内按括号配平的位置排除（不整行跳过）；`src/components/Icons/{index,sprite,icon-markup}.ts` 只排除长度，颜色仍扫。px 白名单按绝对值 `0/1/2`（`-1px` / `-2px` 放过，`-4px` 计入），rem/em/vh/vw 只放过数值零。
- **`line-height` 两种桶**：`line-height: 14px` 进 `px` 桶；无单位 `line-height: 1.4` 进 `line-height` 桶。后者 `= 1` 不算、`= 0` 算（`PostCard.astro:102`）、`var(...)` 不算。
- **口径登记**：`config` / `remark-plugin` / `theme-template` 三个 scope 的颜色字面量只认 `style:` / `style=` 引号内的声明位置；`src/config/feature.ts` 的对象字段 `color: "#000000"` 与 `src/remark-plugin/remark-code-blocks.ts` 的 SVG `fill` / `stroke` **不在扫描面内**，登记为已知缺口。px/长度正则是文本匹配，components 里有 9 条 / 6 行非 CSS 上下文假阳性（`PostCardImage.astro:42` 的 `768px` / `860px` / `100vw`、`Toc.astro:202`、`Talk.astro:146`、`TwikooComment.astro:274`、`WalineComment.astro:184`、`BackToTop.astro:15` 的 `2rem` ×2）；块注释内不以 `*` 开头的续行仍被计入，另有 8 条 px（`AnnotationHud.astro:121`、`CultureHeatmap.astro:94`、`Header.astro:290` ×2、`Header.astro:428`、`SectionPage.astro:79`、`Hitokoto.astro:37` ×2），按整行注释的字面判法属预期。两类别合计 17 条 / 12 行，已含在基线内；要治需另开按 CSS 声明位置解析的卡。
- **冻结流程（D-0247，2026-12-12 起）**：一次性 `--update` 冻结存量，之后沿用「只减不增」；不采用只对 diff 报新违规。卡内 finding 直接点名的违规必须当场修掉，不许写进 baseline。`src/styles/**` 仍按 D-0200 排除。冻结前逐项人工确认 intentional（D-0173）。

### 3.6 `verify-entities.mjs` — 展示层实体契约（E1–E11）

数据文件存在且导出数组 + `meta` / schema 通过 / 可选字段 present-only / `ENTITY_CONTRACT_VERSION` 等于期望值 / id 唯一 / zh+en 路由都在 / 导航入口在 / 空数组可构建 / 180 天新鲜度 WARN（**不 fail**）/ 负向自检（数据驱动 + 值级坏样例）/ 参照完整性 / **真实数据 `dropped = 0` 硬断言**。

设计取舍：**运行时宽容、CI 严格**，共用同一份校验器——不要为让门禁变绿而在页面里吞异常，也不要为让页面能跑而放宽校验器。`--json` 会把 `SUMMARY {...}` 打在最后一行供 CI 归档。

### 3.7 `verify-i18n.mjs` — 注册表 / 回退链 / 路由（I1–I10）

I1 registry ↔ 词典双向一致 / I2 `astro.config.mjs` 的 i18n 段与 registry 一致 / I3 词典形状（键 ⊆ zh 基准、叶子是字符串、空串只在 zh 也为空时）/ **I4 路由关键键 100% 直译** / I5 任何键在任何语言下都能取到值 / I6 覆盖率 ≥45% 棘轮 / I7 5 个 `[locale]` 模板路由存在且不与静态语言目录撞名 / I8 `I18N_LOCALES` 开关语义 / I9·I10（`VERIFY_I18N_DIST=1`）dist 里 8 语言路由落盘、且产物无原始 key。
**为什么跑真代码**：它把 `src/utils/i18n.ts` 复制成临时模块后真 import，纯正则扫描会在「改了逻辑但文本一样」时假绿。
**现状**：10 locale / 300 基准键；zh、en 100%，其余 59.3%（178/300）。加文案只加 zh+en 不会红，但 I4 的 164 个路由键必须直译。

### 3.8 `verify-icon-sprite.mjs` — sprite 与清单漂移（S1–S8）

`sprite` 文件存在且是 `<svg>`+`<g id>` / `SPRITE_VERSION` = sprite 的 sha256 前 8 位 / 清单每个图标在 sprite 里有同名 `<g>` / sprite 每个 `<g>` 在清单里查得到 / id 唯一不含 `:` / `ICON_INLINE_ONLY` 不在 sprite 里 / `_headers` 有 `/icons.svg` immutable / **S8 源码引用的图标都在清单里**。
**红 = 忘了跑 `node scripts/generate-icons.js`**，症状是线上缺图或缓存不失效，而构建不报错。S8 是补上「清单↔sprite 两侧都查、中间源码引用无人查」的缺口后加的。<!-- D-0173 -->

### 3.8b `icons:check` — 生成物是否跟得上 `@iconify-json`

`node scripts/generate-icons.js --check`：按当前 `node_modules` 里的 iconify 数据**重新渲染一遍**，三个生成物（`public/icons.svg` / `Icons/index.ts` / `Icons/sprite.ts`）必须与磁盘逐字节相同。任何不等 = 生成物过期。

**为什么 S1–S8 不够**：S1–S8 查的是「清单 ↔ sprite ↔ 源码」三方**内部**一致性；三者可以一起过期，内部依然自洽。`icons:check` 引入的是与**外部数据源**（`@iconify-json/*` 的实际版本）的一致性。

**为什么这个洞特别隐蔽**：`ci.yml` 的 visual job 跑 `scripts/visual/build-pages-baseline.mjs`，它直接 spawn `astro build`，**绕过 `pnpm build` 的 `fetch:all`**。所以只升 iconify 不重跑生成器时，CI 拿旧图标比旧基线 → 绿；而部署会重跑 `fetch:all` 出新的 → 线上是新图形。**门禁与线上静默分叉**，批次 1（`755b4b63`）就这么漏过一次。

**红 = 跑 `pnpm run icons` 然后提交那三个文件**。判据与四种失效场景实测见 D-0191。<!-- package.json scripts.icons:check · PR #16 -->

### 3.9 `verify-package-boundary.mjs` — 包边界（W0 + B1–B4）

W0 workspace 声明 + 三包 manifest/版本 lockstep + 发布状态合规（`tokens`/`og-image` 可发布、`ui` 仍 private）；B1 包内 `~/` 别名 = 0；B2 包内站点身份串 = 0（唯一豁免：包自身 npm name）；B3 依赖 ⊆ 白名单且站内互引必须 `workspace:*`；B4 站点私有数据（`src/data`、`src/config`、`src/assets/qr`、`public/assets/note` 抽样）不进包。
**红 = 主题已经偷偷依赖站点**，这是「能不能交给第二个客户」的判据。

### 3.9b `verify-waline-entry.mjs` — @waline/client 入口禁用（3 类判据）

- **扫描面**：`src/**`、`e2e/**`、`scripts/**`（排除本脚本自身）、`packages/**`、`theme-template/**`、`apps/**` 与根 `astro.config.mjs`；扩展名 `.astro` / `.ts` / `.tsx` / `.js` / `.mjs` / `.cjs` / `.html`，跳过 `node_modules` / `dist` / 缓存目录；不扫 dist 产物（`waline.*.js` 由 `slim.js` 自带组件代码，不属本门禁判据）。
- **入口白名单**：模块说明符（先剥 `?query` / `#hash`）只允许 `@waline/client`、`@waline/client/pageview`、`@waline/client/waline.css`、`@waline/client/waline-meta.css`、`@waline/client/style`、`@waline/client/meta`；其余 `@waline/client/...` 子路径（含 `/full`、`/component`、`/comment`、`/dist/*`）一律 FAIL。`@waline/client@3.17.0` 的默认入口 `.` 指向 `dist/slim.js` 且导出列表 / 最新评论组件，只拦 `/full` 会漏默认入口。
- **禁用标识符**：`UserList`、`RecentComments`、`userList`、`recentComments` 在扫描文件中出现即 FAIL，覆盖 `Waline.X` 属性访问与 `waline["X"]` 下标访问。
- **CDN 脚本**：`.astro` / `.html` 中出现 `<script ... src="...waline...js">` 即 FAIL。
- **负向测试**：`--root <dir>` 对临时副本运行；退出码 `0` / `1`，汇总行 `RESULT PASS  files=N violations=0`。

### 3.10 `verify-overlay.mjs` — T/O/X 契约（O0–O7）

O0 清单自洽（`manifestVersion`/`theme`/`classes`/`anchors` 齐、`theme.version` 与根 `package.json` lockstep、`changeLog` 每条是 `D-NNNN` + 合法日期 + 非空说明）；**O1 `git ls-files` 每个文件恰好命中一类，`unclassified=0`**；O2 不得同时命中两类；O3 T/O 每条规则至少命中 1 个 tracked 文件（死规则即红，`reserved` 允许 0 命中）；O4 anchors 存在且分类符合声明；O5 `theme-sync --list` 与门禁同口径；O6 七个合成探针落对类；O7 `apps/<site>/` overlay 字段完整。
**最常见的红**：新增了顶层文件/目录但没在 `site.manifest.json` 加规则（先 `git add` 才会被扫到）。**修法**：给新目录在清单里落一条规则，再跑 `--report` 看分类分布。**T 还是 X 有硬判据，别猜**：T（theme）会被 `theme-sync --apply` 覆盖并随主题包分发，只给「主题代码与主题工具链」；X（exclude）是「构建产物、缓存、评审档案、**Agent 上下文**」，AI 工具目录（`.claude/**`、`.agents/**`）一律 X。落进 T 的后果是下游站点执行 theme-sync 时被覆盖。`AGENTS.md`、`rules/**` 是给人读的治理文档 → T；`.agents/skills/**` 是 Agent 上下文 → X。<!-- D-0144 · D-0183 -->

### 3.11 dist 层三门

- `verify-og.mjs [dist]`：`dist/og/*.png` 数 = 文章页数；slug 双向一致；每张是真 PNG 1200×630（读 IHDR）；每页 `og:image` 指向自己的图；包内 `~/` = 0；O6 字体契约探针（本地字体能出图 / 指错文件必须抛错不静默降级）；O7 未知 slug → 404。**O6/O7 需要把包内 TS 复制到 `.astro/og-probe` 再 import**，该目录为空就报「探针模块加载失败」——那是探针自身故障，不是图坏了。<!-- verify-og.mjs prepareProbeModule -->
- `verify-deploy-artifacts.mjs <dist> [--target gh-pages|cloudflare|vercel] [--expect-site URL]`：规范域名注入、`/tag/:tag → /tags/:tag/` 三目标各自能力、两套平台跳转配置与构建期桩互为镜像（单跳、不链式）、缓存头、**root-only 部署（产物不得有 `<base href>`）**。汇总 `stubs=N/N`。它在 `demo.yml` 与 `deploy-matrix.sh` 里是阻断项。
- `perf-budget.py <dist>`：按 article/list/page 统计 HTML 原文与 JS/CSS gzip，与 `BUDGET` 比；`TARGET` 只报告不阻断；`--scale`/`PERF_BUDGET_SCALE` 只为负向验证存在。退出码 `0` 全在预算内 / `1` 超支 / `2` 用法或 dist 缺失。**预算是棘轮，只许往下调**。<!-- D-0051 · D-0052 -->

### 3.12 内容三道（详见 `rules/content-contract.md`）

- `check-content-contract.py`（**A2b 未知键**）：允许键 = `content.config.ts` 的 18 个 schema 键 ∪ `normalize-frontmatter.mjs` 消费的 7 个 = 25；两份清单都从源文件解析，不手抄。退出码 `0` 全认识 / `1` 有未知键（部署必须中断）/ `2` 门禁自身故障（含**空内容目录**）。**必须在 normalize 之前跑**，否则 v1 旧键已被删掉、看不见。<!-- D-0166 · D-0167 · D-0179 -->
- `check-legacy-keys.py`（A2 已知旧键）：`LEGACY` 手抄清单（`mermaid mathjax katex plantuml chart markmap tabs fancybox reveal paid type palette rendering references`），只查有 `pubDate` 的真实文章。退出码 `0`/`1`。它是 A2b 的前身，**对没见过的新字段天生失明**——别把它当契约门禁。
- `check-relative-assets.py`（A3 相对图）：三种形态（Markdown `![]()`、HTML `<img src>`、frontmatter `image.url`）都查，非 `http(s)://`、非 `/` 开头、非 `#`/`data:` 即命中；`--verify <code-repo>` 解析能否找到文件；`--expect 22` 锁处数。退出码 `0`/`1`。

### 3.13 `verify-theme-readiness.mjs` — 主题出口五项（重活）

`--all` 或指定 `P1 P7`；P1 可安装（装配 + 真实 `pnpm install --frozen-lockfile` + `astro build`，墙钟 ≤30:00）、P2 可配置（改 overlay 标题/域名后主题 0 文件变化）、P3 可升级（dry-run 计数 + 真实 apply + 回滚）、P7 质量（clean clone 0 文章构建 + 四道门禁）、P10 客户零（装配产物每个 T 文件与发布 tag 的 blob 逐字节相同）。退出码 `0`/`1`/`2`（参数错），汇总行 `RESULT PASS  p1=PASS …`。
**只在发布/里程碑前跑**：它要联网装依赖、要 `git`、要 drill refs（`docs/upgrade.md §6`），不适合每次提交。

## 4. CI 里各门的位置

`.github/workflows/ci.yml` 四个 job：

| job | 步骤里的门禁 |
|---|---|
| `test` | `pnpm lint` → `type-check` → `test:unit` → `test:roles` → `verify-atoms` + `verify-atom-docs` → `verify-component-inventory` + `verify-doc-drift` |
| `contract` | `check-tokens` → `verify-surface-tokens` → `verify-package-boundary` → `verify-waline-entry` → `verify-entities --json` → `verify-overlay` → `verify-icon-sprite` + `generate-icons.js --check` |
| `visual` | 视觉基线四套（atoms 72 / pages 42 / states 36 / player 12，各连跑两遍）+ docs a11y + component docs a11y 82 + pages-radio e2e 19 + SPA/UI e2e 7 spec（failed 为 0、passed 非零、skipped 为 16）+ 演示页 e2e `annotations` + `quote-card` 29（21 passed / 8 skipped，annotations 14/4、quote-card 7/4）+ 相册 e2e 4 spec 37（36 passed / 1 skipped：lightbox-album 8、pages-albums-detail-grid 7、pages-albums-grid 9、pages-albums-lightbox 13）+ 友链视觉/申请 + shortcuts 3 spec 37（37 passed：pages-friends-visual 14、pages-friends-apply 12、shortcuts 11）+ friends + talks-donate 2 spec 59（59 passed：pages-friends 20、pages-talks-donate 39） |
| `gates` | 真实内容构建 → `verify-build.mjs` → `verify-atom-docs --dist` → `check-legacy-keys` + `check-relative-assets --expect 22` → `perf-budget` |

其余 workflow：`deploy.yml` 里 **`check-content-contract.py` 在最前（normalize 之前）**，之后 `check-tokens` → `verify-surface-tokens` → `verify-entities` → build → `verify-build.mjs` → A2/A3 → `perf-budget` → lint → **内容级 e2e（显式列 26 spec / 439 用例，依赖真实文章与完整 `dist/`，`--retries=0`；另有 `spa-singletons` 独立 step（2 用例））** → `wrangler pages deploy`，`build-and-deploy` 全绿才发版；`perf.yml` 单独跑 `perf-budget`（阈值同一份 `BUDGET`）；`demo.yml` 与 `deploy-matrix.yml`/`deploy-matrix.sh` 跑 `verify-deploy-artifacts`；`release.yml` 跑 `pnpm gates:all`；`a11y-pr.yml`/`a11y-nightly.yml` 跑 `export-audit.spec.ts`（axe strict）。<!-- 各 workflow 实测 -->

**为什么内容级 e2e 只挂 deploy**：`ci.yml` 的 `visual` job 跑在 fixture（6 篇）上，`dist/article/` 只有 6 篇，而 `pages-article` / `overlays` / `quote-selection` 等 spec 依赖真实文章 slug；`gates` job 虽然也 checkout 私有内容仓并构建真实内容，但不跑这 26 个 spec。deploy 因此是**唯一在完整内容构建上跑这批 e2e** 的地方。它必须在部署**之前**跑：坏产物推上 pages.dev 就已经是「已发布」。

**没接任何 workflow 的门禁**：`verify-i18n`、`verify-og`、`verify-component-docs`、`verify-theme-readiness`（只有 npm script）。它们目前是「本地/里程碑手动门禁」，不要声称它们挡住了 CI。<!-- grep .github/workflows + package.json -->

## 5. 哪些是阻断性的

- **阻断部署**（`deploy.yml` 的 `build-and-deploy` job 任一红即中断，不许注释、不许加 `|| true`；并行的 `e2e-series` 是独立 job、无 `needs`，红了不挡部署）：A2b 内容契约、token 契约、P5 棘轮、实体契约、build、`verify-build.mjs`、A2、A3、性能预算、lint、内容级 e2e（26 spec + spa-singletons 2）。只有两个 `fetch:*` 步骤被显式容忍。<!-- D-0175 -->
- **阻断合并**（PR 上红）：`test` / `contract` / `visual` / `gates` **四个 job 的全部步骤**（`gates` job 要 checkout 私有内容仓，需要 `ARTICLES_PAT`）。
- **只报告不阻断**：`report-data-freshness.mjs`（数据新鲜度）、实体 E7 的 180 天 WARN、inventory 的过期快照告警、`perf-budget` 的 `TARGET` 列。
- **里程碑门禁**：`verify-theme-readiness` 五项。

### 5.1 加门禁前必须先确认「它真的会跑」

`pnpm gates:all` 是 `&&` 链，**一个长期 FAIL 的检查会静默吞掉它后面的一切**。
2026-11-15 实测：`verify-overlay.mjs` 因 2 个 licenses 文件未分类 FAIL，排在它
后面的 `verify-icon-sprite.mjs`（S1–S8）**从未执行过**，而单跑是 9/9 PASS。

同时，`ci.yml` 是**手写步骤列表**，与 `package.json` 的 scripts 是两套独立
事实源 —— 同一个脚本可能本地在跑、CI 却没写。当时 `verify-overlay.mjs` 与
`verify-icon-sprite.mjs` 在两条路径上都是空的。

所以新增门禁时：

1. 不要无脑追加到 `gates:all` 末尾，先确认链上没有已知失败点；有的话**修根因**（`verify-overlay` 就是这么修的，D-0193），修不了才临时挪到最后一步。
2. 本地加完必须看**输出里有没有这个检查的判据行**，不能只看 exit code（exit 0 可能因为被短路而根本没跑）。
3. CI 侧要单独加步骤，`ci.yml` 不会跟着 `package.json` 自动变。
4. 已知长期红的检查用 `continue-on-error: true` 让它**可见但不阻断**，不要靠短路；根因修掉后立刻撤掉这个标记（D-0193 就是这么做的）。

### 5.2 分支保护的必需检查不能来自带 `paths` 过滤的 workflow

`gh-pages` / `cloudflare` / `vercel`（`deploy-matrix.yml`）与
`assemble + build + verify`（`demo.yml`）都是 main 的必需检查。

历史上这两个 workflow 的 `pull_request` 都带 `paths` 过滤，于是**任何不碰那些
glob 的 PR 都拿不到这四个 check-run**，卡死在 `BLOCKED`。踩过三次：纯文档 PR
（D-0192 补 `rules/**` `docs/**` `AGENTS.md` `.agents/**`）、纯 e2e PR
（D-0194 补 `e2e/**`）、以及每次新增顶层目录。

**判据不是「再补几个 glob」，而是**：一个 workflow 若要提供必需检查，它的
`paths` 必须覆盖**全部**可能的改动面 —— 那等于不用 `paths`。反过来说，
`paths` 过滤与「必需检查」本就不该共存于同一个 workflow。

**已按此判据重构（D-0196）**：两个 workflow 的 `pull_request` 触发器**整体去掉
`paths`**，`push(main)` 保留（那时 `deploy.yml` 在跑全套，重复构建没收益）。
实测代价：`deploy-matrix` 三个 job 并行 ≈ 3 分钟，`demo` ≈ 1 分钟，由
`concurrency.cancel-in-progress` 兜住并发（`ci.yml` 在 `main` 上不取消并发，其它 ref（`theme`、PR）保持取消）。

为什么不抽一个「只报状态的轻量 workflow」：那会造出一个**不跑真实构建却报绿**
的空检查，正是 §5.1「检查命令报绿 ≠ 东西被检查了」要禁的东西。要就真跑，不要
就从必需列表里移除 —— 没有中间态。

新增顶层目录时**不再需要**同步两个 workflow 的 paths。

<!-- D-0191 · 实测 CI job log 132521551699 · 重构于 D-0196 -->

## 6. 红了先做这五件事

1. **看 exit code，不看日志末尾**：管道会吞状态；`RESULT FAIL` 之后紧跟 `exit=0` 的现场是假的。
2. **确认你跑的是同一条命令**：CI 用 `node scripts/gates/<脚本名>.mjs`，本地别加包装，也别只跑 `pnpm gates:all` 就以为覆盖了内容层。
3. **区分「门禁抓对了」与「门禁自己坏了」**：A2b 的退出码 `2`、`verify-og` 的探针加载失败、`verify-overlay` 的 `unclassified` 都属于「先修门禁/清单，不是先改业务」。
4. **别为了让门禁变绿而放宽判据**：`FROZEN_COUNTS`、`FROZEN_COMPONENT_TOTAL`、`scopes.pages.literals.px`、`FROZEN_TOKEN_GAPS` 都是棘轮；动它们等于改契约，必须走 review 并在 `decision-log.md` 记账。
5. **`webServer` 起不来时先看 node 版本**：任何 e2e / 视觉用例报
   `Error: Process from config.webServer was not able to start. Exit code: 1`，
   真实原因写在 `[WebServer]` 前缀的行里，通常是：

       [WebServer] Node.js v22.23.1 is not supported by Astro!
       [WebServer] Please upgrade Node.js to a supported version: ">=22.23.4"

   **根因已修（2026-11-15）**：`~/.hermes/node` 原本是 v22.23.1（差一个补丁号），
   而 gateway 的 `EnvironmentVariables.PATH` 里它排在 `node-26.12.1` **之前**，
   于是所有 gateway 派生的子进程都命中 22.23.1 → 一条用例都不跑就整轮假红。
   已把 `~/.hermes/node` 换成 **v26.12.1**（官方 x64 包，SHA256 校验，
   并补回旧包额外带的 `corepack` 与 `etc/npmrc`）。`~/.local/bin/node` 是它的
   符号链接，一并跟随。

   **不要再靠 `export PATH="/usr/local/bin:$PATH"` 绕过** —— 那只是让交互 shell
   躲开，gateway / cron / 子代理仍会踩。判据是 `node -v` 必须 ≥22.23.4，
   而 `~/.hermes/node` 与 gateway PATH 的顺序都要核对。

   <!-- D-0195 · 2026-11-15 三次后台回归全部因此失败，已升级至 v26.12.1 -->
