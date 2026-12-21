# 21 · M3 拆解与开工计划（双仓产品化，范围冻结）

> **状态**：v1.0 · 2026-11-05 · 门：M3-0（只做拆解，不写产品代码、不建卡）
> **上游**：`12-product-charter.md` §M3 / P1–P3 / P7 / P10 / P12；`13-package-boundaries.md`；D-0100 / D-0107 / D-0112–D-0115；`risks.md` R-44/R-45/R-46
> **基线**：`zcblog-v2` `main` @ `20ecd43`（M2 全部改动已合入，生产仓未同步）
> **执行看板**：`blog2`（本计划不建卡；§7 卡表是建卡输入）
> **时间盒**：3 周 ≈ 15 工作日；卡预算合计 **15 人日**（人日:工作日 = 1:1，**零返工余量**，超盒按 §2.4 砍）

---

## 0. 结论先行

1. **今天的起点不是「已经有一个能装的主题」，而是「一个能构建的站点 + 一个不能构建的 overlay 目录」。** `theme-template/` 只有 40 个文件、**0 个组件、0 条路由、0 个 `astro.config.mjs`**，所以 P1（template → 本地可构建 ≤30 分钟）**当前不成立**，这条要在 M3 内从零做出，不是「润色一下」。
2. **`pnpm-workspace.yaml` 里没有 `packages:` 字段**（只有 `allowBuilds` / `overrides` / `minimumReleaseAgeExclude`）——仓库是单包，`@marxchou/zcblog@2.0.0` 私有，`packageManager: pnpm@12.10.1`，锁文件 468KB。M3 第一步是**加 workspace 成员，不动站点目录结构**（把站点搬进 `apps/blog` 会动 998 个跟踪文件里的绝大多数，任何单卡都不可能 ≤10 文件）。
3. **三部署目标今天不是「同一产物 + 配置差异」，而是「三个不同的事实来源」**：`/tag/:tag → /tags/:tag/` 的 301 只写在 `vercel.json`（GH Pages / CF Pages 没有）；`public/_headers` 只对 CF 生效；`deploy.yml` 从 S6 起已降级为 `workflow_dispatch` 手动。且**全仓 0 处 `import.meta.env.BASE_URL`、50 处写死 `href="/…"`、4 处 CSS `url("/…")`** → 子路径部署今天不支持。
4. **9 张卡，不是 12 张**（章程 5 条 → 9 个可独立验收的切片）。串行链 `M3-1 → M3-2 → M3-3a → M3-3b → M3-4 → M3-5 → M3-6 → M3-7 → M3-8`，两处可并行点（§2.3）。每卡 ≤2 人日 / ≤10 源文件 / 一个子系统 / 一条验证命令。
5. **`packages/ui` 在 M3 只装 2 个零依赖原语（Badge、Button），拆成两张卡（3a/3b），不是 12 个。** 理由：迁一个 ✅ 原语的下游改动是 1 个代码引用 + 1 个文档页 + 1 个 docs JSON 路径，2 个原语 + 1 个包壳已经是 13 个文件——合成一卡就超 ≤10 文件；12 个一起搬 = 60+ 文件，必然重演 D-0112 的 150 轮撞墙。M3 要证明的是「包能装、门禁能红」，不是「原语搬完」。
6. **需要 PO 拍板的有 5 个点**（§8.1）：ui 包范围、示例站形态、三目标是否 required、子路径支持、`theme-template` 与 `snapshot-theme.mjs` 的角色。每个都给了推荐项，且**不含生产发布/密钥类决定**。

---

## 1. 现状审计（全部为本次实测，非估算）

### 1.1 仓库顶层（`git ls-files` 998 个跟踪文件 / 34 个顶层条目）

| 顶层 | 跟踪文件 | 角色 | 本次实测事实 |
|---|---:|---|---|
| `src/` | 466 | 主题 + 站点混装 | 见 §1.2；站点私有内容与主题代码在同一棵树里，仅靠 `.gitignore` 区分 |
| `scripts/` | 33 | 抓取 + 门禁 + 构建收尾 | `scripts/gates/` 14 个门禁脚本（含 `perf-budget.py`、`check-tokens.mjs`） |
| `e2e/` | 168 | 24 个 spec + 144 张截图基线 | 基线占 86%；`e2e/__screenshots__/design-atoms{,-linux}/` |
| `theme-template/` | 40 | 期望是「主题模板」 | **实为 overlay 目录**：0 组件 / 0 路由 / 无 `astro.config.mjs` → 不能独立构建（§1.4） |
| `docs/` | 51 | 设计文档 + 出口证据 | `DESIGN.md`（179KB）+ `DESIGN.vendor.json` + `component-inventory.json` + `surface-token-baseline.json` + `_reviews/**` |
| `public/` | 213 | 静态资源 + 平台配置 | 193 是站内笔记图（`public/assets/note/`），10 是豆瓣封面，主题资源只有 4 个字体 + favicon + `_headers` |
| `.github/workflows/` | 6 个 workflow | CI | `ci.yml` / `perf.yml` / `a11y-pr.yml` / `a11y-nightly.yml` / `deploy.yml` / `friend-link.yml` |
| 根配置 | 17 | 构建契约 | `package.json` / `astro.config.mjs`（22KB）/ `pnpm-workspace.yaml` / `pnpm-lock.yaml`(468KB) / `vercel.json` / `tsconfig.json` / `playwright.config.ts` / `vitest.config.ts` |

**顶层结构对包化的直接含义**：主题与站点是同一棵树，没有物理边界。M3 若不先立「哪条路径归谁」的机器判据，任何一次升级都会变成人工 diff——这正是 P3/P10 要防的。

### 1.2 `src/` 目录职责（466 跟踪文件 / 21.6K 行 `.astro` + 12.3K 行 `.ts` + 11.7K 行 CSS）

| 目录 | 跟踪文件 | 职责 | 与「包」的关系 |
|---|---:|---|---|
| `components/` | 111 | 13 组：`UI` 24（23 ui + `PostCardShell`）、`Article` 12、`BaseHead` 14、`Layout` 11、`Pages` 11、`Index` 7、`C` 7、`Bangumi` 5、`Culture` 2、`Gallery` 2、`Douban` 1、`Content` 1、`Icons` 1 | `packages/ui` 的唯一来源；`~/config` 引用 38 个文件（UI 里 6 个：Notice/Donate/Author/ServiceCard/WalineComment/Watermark） |
| `pages/` | 141 | 95 个 `.astro` 路由 + `/design/` 文档站数据（`_docs/data/components/*.json` 23 份） | 文档站属主题；页面属主题 |
| `styles/` | 40 | 22 个顶层 CSS + `pages/` 15 + `tokens/` 3 | `tokens/` 是 `packages/tokens` 的唯一来源（§3.1） |
| `utils/` | 30 | i18n、post-meta、image-map、`search-template.js` 等 | 混合：i18n/文章查询属主题，`image-map` 绑站点资源 |
| `data/` | 33 | 10 个 JSON + `entities/` 7 + `adapters/` 6 + `i18n/` 10 | **overlay**（`i18n/` 除外，词典属主题） |
| `scripts/` | 23 | 浏览器行为（overlay/heatmap/share/fancybox…） | 主题 |
| `integrations/` | 4 | og-image(18+235 行)、pagefind(87)、redirect(111) | `og-image` 是 `packages/og-image` 的来源 |
| `remark-plugin/` + `rehype-plugin/` | 15 | Markdown 增强（13 + 2） | 主题 |
| `layouts/` | 3 | `BaseLayout`(180) / `MarkdownLayout`(213) / `PostLayout`(7 兼容壳) | 主题 |
| `config/` | 5 | `site/feature/ui/services/index` | **overlay**（`index.ts` 是主题 glue） |
| `content/` | 3 跟踪（实际 92 本地） | 89 篇文章（gitignored，来自 `zcblog-articles`）+ 3 法务页 | **overlay** |
| `assets/` | 52 跟踪（实际 174 本地） | 文章插图；主题默认只有 `logo.svg`/`logo.webp`/`404.svg`/`qr/*` | 混合，需按清单切 |
| `schemas/` `types/` `env.d.ts` `content.config.ts` | 8 | 内容契约 v4 | 主题 |

### 1.3 `pnpm-workspace.yaml` 现状（原文结构）

有三段：`allowBuilds`（esbuild/sharp）、`minimumReleaseAgeExclude`（expressive-code 0.44.0 ×7）、`overrides`（yaml/source-map-js/postcss-selector-parser/katex/http-cache-semantics）。

**没有 `packages:` 字段** → pnpm 视仓库为单包；`packages/` 目录**不存在**（`git ls-files packages` = 0）。`.npmrc` 只有 `minimum-release-age=0` + 两个 `onlyBuiltDependencies`。

验证命令：

```bash
grep -c '^packages:' pnpm-workspace.yaml   # 期望 0（当前 0）
ls -d packages 2>/dev/null || echo "no packages/"
```

### 1.4 `theme-template/` 与主站的重叠（40 文件逐项比对）

| 类别 | 文件数 | 实测结论 |
|---|---:|---|
| `src/config/*.ts` | 4 | **与主站同名不同值**：`umamiBaseUrl`/`umamiId` 为空、`paypalUrl` 为空（主站是 `https://paypal.me/…` / `https://umami.marxchou.com`）→ 已脱敏，可作 overlay 基线 |
| `src/data/*.json` | 10 | **全部为占位**（3B–266B，主站同名文件是完整数据）→ 可作示例数据 |
| `src/content/` | 4 | 1 篇 getting-started + 3 法务页 → 可作示例内容 |
| `src/assets/` | 9 | logo/404/qr 占位图 → 与主站主题默认资源重复 |
| `public/` | 4 | favicon/logo/cover → 与主站重复 |
| `.github/workflows/deploy.yml` | 1 | GM Pages 部署模板（与主站 `deploy.yml` 不同：主站是手动触发 + 私有内容仓 checkout） |
| `README.md` + `docs/design-guide.md` + `screenshots/` | 10 | 主题 README（`dogeared` 命名）+ 8 张截图 |
| **`astro.config.mjs` / `src/pages` / `src/components` / `src/styles` / `tsconfig.json`** | **0** | **缺失** → P1 今天不成立 |

`theme-template/package.json` 仍是 `dogeared@1.0.0`，依赖里还有 `tailwindcss@^4.3.3` + `@tailwindcss/vite@^4.3.3`（与 D-0100「移除 Tailwind」冲突），且脚本引用的 `scripts/*.mjs` 在模板目录里**一个都不存在**（`scripts` 只有主站根有）。

生成机制：`scripts/snapshot-theme.mjs`（9.9KB，三步：复制树 → 套 `theme-template/` 覆盖 → 品牌串替换 + 去个人化门禁）。这是**单向快照**（个人仓 → 主题仓），不是「站点消费主题」。M3 要的是后者。

验证命令：

```bash
test -f theme-template/astro.config.mjs; echo "astro.config 存在? $?"        # 1 = 不存在
ls theme-template/src/pages 2>/dev/null | wc -l                              # 0
grep -c tailwindcss theme-template/package.json                              # 2（应为 0）
```

### 1.5 三个部署目标现有配置

| 目标 | 现有配置 | 构建命令 | base | 产物 | 缓存/headers | 缺口 |
|---|---|---|---|---|---|---|
| **GitHub Pages**（marxchou.com 生产） | `.github/workflows/deploy.yml`（S6 起**仅 `workflow_dispatch`**）+ `theme-template/.github/workflows/deploy.yml`（模板用） | `pnpm build`（含 7 个抓取脚本 `|| true`） | 无（自定义域根路径） | `dist` → `upload-pages-artifact` | GH Pages 不支持自定义 header | 无 301 能力；生产 workflow 已停用 |
| **Cloudflare Pages**（预览/备选） | `package.json` `preview:deploy`（`wrangler pages deploy dist --project-name=zcblog-v2`）+ `public/_headers`（3 条规则：`/assets/*`、`/_astro/*` immutable 1y；`*.html` must-revalidate） | 同上 | 无 | `dist` | `_headers` 生效；**无 `public/_redirects`** | 301 缺位 |
| **Vercel** | `vercel.json`（`NODE_OPTIONS` 4GB + 4 条 `/tag/:tag` 301） | Vercel 自动检测 Astro（无显式 buildCommand） | 无 | `dist` | 无 headers 配置 | 301 只在 Vercel 有；构建环境靠 `vercel.json` 独有环境变量 |

跨目标差异（今天）：

- **301 只在一个平台**：`/tag/:tag`、`/en/tag/:tag` 的 301 在 `vercel.json`；GH Pages 无 301 能力，CF Pages 缺 `_redirects`。
- **`astro.config.mjs` 的 `redirects` 只有 2 条**（`/blog → /blog/1/`、`/en/blog → /en/blog/1/`），产生 meta-refresh 桩（M2 审计记 2 个），不是 301。
- **子路径不支持**：`grep -rn "import.meta.env.BASE_URL" src astro.config.mjs` → **0**；`href="/…"` 硬编码 **50 处**；CSS `url("/…")` **4 处**。GH Pages 项目站（`user.github.io/repo/`）今天必然 404。

### 1.6 构建产物体积 / 页数（本机本次构建，`npx astro build`）

| 指标 | 实测 | 说明 |
|---|---|---|
| 构建墙钟 | **73.77s**（astro 阶段 `474 page(s) built in 1m 8s`） | `BUILD_CONCURRENCY` 未设 = CPU 核数；CI 设 1 |
| HTML 文件 | **476**（474 页 + 2 个 meta-refresh 桩） | `I18N_LOCALES` 未设 = zh+en；`I18N_LOCALES=all` 为 586 页（M2 出口口径） |
| `dist` 体积 / 文件数 | **85MB / 1171** | `assets` 46M（图片）、`tags` 13M、`article` 10M、`og` 6.2M、`en` 2.0M、`pagefind` 1.9M、`design` 1.1M |
| JS | 39 个文件 / **996KB** raw | gzip p95：article 38.2KB、list 27.3KB、page 28.0KB（M2-13b 实测，list 余量 0.0KB = R-44） |
| CSS | 26 个文件 / **460KB** raw | gzip p95 31.8 / 25.9 / 27.8KB |
| OG 图 | **85** 张 PNG | 89 篇文章 − 4 draft |
| 超过 100KB 的 HTML | 76 页 | 预算见 `perf-budget.py` |

**包化相关的两个数字**：`dist` 85MB 里只有 460KB CSS + 996KB JS 是「主题产物」，其余 84MB 是**站点内容**（图片/文章/OG）——这从体积上证明「主题包 ≠ 站点产物」，也说明 `packages/*` 不会显著改变构建产物，M3 的验收必须看「产物字节等价」而不是「体积下降」。

### 1.7 三处跨层耦合的修复状态（`13` §2 复核，2026-11-05）

| 项 | 计划修法 | 当前实测 | 状态 |
|---|---|---|---|
| Heatmap 行为错层 | `registerHeatmap` 移到页面 client script | `grep registerHeatmap src/components/UI/Heatmap.astro` → 无命中 | ✅ 已修 |
| Search 跨层相对引用 | 改 `~/utils/search-template.js` | `Search.astro:269-270` 用 `~/utils/search-template.js` | ✅ 已修 |
| PostCard 反向依赖 layout | 下沉 `PostCardShell` | `PostCard.astro:3` → `~/components/UI/PostCardShell.astro`；`PostLayout.astro` 7 行兼容壳 | ✅ 已修 |

→ `13` §6 的「先修三处耦合」**已完成**，M3 不再为它开卡。

### 1.8 起点判定（P1–P3 / P7 / P10）

| 指标 | 今天 | 判定依据 |
|---|---|---|
| P1 可安装（≤30 min 出可构建站点） | **不成立** | `theme-template/` 无 config/pages/components/styles（§1.4） |
| P2 可配置（新站只改配置/内容） | **部分**：`src/config/` 4 文件已可覆盖，但无第二个消费者可证 | 只有 marxchou.com 一个站；`apps/demo` 不存在 |
| P3 可升级（跨 minor ≤30 min 无手工 diff） | **不成立** | 无版本边界（`package.json` 2.0.0 单包）；`snapshot-theme.mjs` 是整树复制，升级=重新快照 |
| P7 质量（clean clone `install+build+gates`） | **不成立** | clean clone 无 `src/content/article/`（gitignored），`build` 靠 7 个抓取脚本 `|| true` 兜；文章为 0 时构建能否通过**待验证**：`git clone --depth 1 <repo> /tmp/cc && cd /tmp/cc && pnpm i --frozen-lockfile && pnpm build:ci` |
| P10 客户零（marxchou.com 用产品版，无私有 fork） | **不成立** | 站点与主题同树；生产仓 `Smart-Chou/zcblog` 尚未同步 M2（本卡背景明写） |

---

## 2. M3 范围冻结

### 2.1 章程 §M3 五条 → 9 张卡

| 章程条目 | 落成卡 | 说明 |
|---|---|---|
| ① pnpm workspace：`packages/tokens`、`packages/ui`、`packages/og-image`（内部包） | **M3-1**（骨架 + 边界门禁）、**M3-2**（tokens）、**M3-3a**（ui：Badge）、**M3-3b**（ui：Button）、**M3-4**（og-image） | 骨架与三个包分五卡：一次建三包并各装内容必然超 10 文件；ui 的一个原语 = 4–6 个文件，两个原语必须拆两卡 |
| ② Packaging contract | **M3-1**（判据脚本）+ §3 本文（契约正文） | 契约写成可运行门禁，不写成 README |
| ③ 内容 overlay：内容与代码分离、配置覆盖不 fork | **M3-5**（overlay 契约 + `theme-sync`） | 以「路径清单 + 同步工具」实现，不做 998 文件的物理搬家 |
| ④ 示例站 + 升级指南 + changelog | **M3-6**（`apps/demo` + `create-site`）、**M3-8**（`docs/upgrade.md` + `CHANGELOG.md` + 演练） | 示例站先能装，指南才有对象 |
| ⑤ 部署适配：三目标配置 + CI 至少构建三目标 | **M3-7** | 一条 `scripts/deploy-matrix.sh` 三目标构建 + 产物断言 |

### 2.2 不做（M3 明确排除）

| # | 不做 | 去处 / 依据 |
|---|---|---|
| 1 | 公开发布 npm、Changesets、release workflow | M4；章程 §M3「不做」+ §M4 |
| 2 | 把站点搬进 `apps/blog`（根目录继续承载站点） | 会动 998 文件中的绝大多数，任何单卡都超 10 文件；M4 发布时按包消费者再切 |
| 3 | 12 个 ✅ 原语一次搬完 | §0-5；迁移一批必然重演 D-0112 |
| 4 | `🔧` 六组件（Author/Notice/Watermark/WalineComment/Search/Heatmap）去 config 化 | M4；`13` §3 判定为「解耦后再拆」 |
| 5 | `⛔` 五组件（Donate/EssayItem/FriendCard/Hitokoto/ServiceCard）进包 | 站点数据/配置绑定，永远留主题（D-0101 补充条款） |
| 6 | 子路径（`user.github.io/repo/`）部署支持 | 需 50 处硬编码 href 改造，M3 只做根路径 + 文档化（PO 决策 D-D） |
| 7 | 生产站切换（`Smart-Chou/zcblog` 同步 v2） | 生产发布属 PO；本计划只保证「同一主题 tag + 不同 overlay」可构建 |
| 8 | 新增页面/组件/locale/门禁阈值 | 章程 §M3 未列；变动走 decision-log |
| 9 | 换 UI 框架 / Tailwind / Svelte 5 | 章程 §7-3、D-0100 |
| 10 | 修 R-44（list JS 余量 0） | 独立卡，不在 M3 九卡内；M3 卡内的任何公共 chunk 新增都会被 `perf-budget.py` 直接判红（这是特性，不是障碍） |

### 2.3 串行链、并行点、粒度规则

```
M3-1 ──► M3-2 ──► M3-3a ──► M3-3b ──► M3-4 ──► M3-5 ──► M3-6 ──► M3-7 ──► M3-8
          │
          └──────────────────────► (M3-4 可在 M3-3a 之前跑：og-image 不依赖 ui)
```

| 并行点 | 条件 | 说明 |
|---|---|---|
| P-a：M3-3a ∥ M3-4 | M3-2 完成 | tokens 就绪后，ui 切片与 og-image 互不引用（契约禁止 `og-image → tokens`） |
| P-b：M3-7 ∥ M3-6 | M3-5 完成 | 部署矩阵只需「同一产物 + 环境变量」，不依赖 demo 站；但 demo 站是三目标里的第二个站点证据，串行更省沟通成本 |

**粒度规则（每卡强制，沿用 D-0112）**：≤2 人日 / ≤10 源文件 / 一个子系统 / **一条**验证命令 / 60% 轮次前 commit WIP、85% 前 commit + 交接评论。超任一条先拆卡。

「一条验证命令」的口径：卡表「验收命令」列是**该卡的唯一判据**；§6.1 的标准门禁束是横切基线，不算卡的验收命令。

### 2.4 砍范围顺序（超盒时按序执行，不跳砍）

| 顺序 | 砍什么 | 影响 | 谁签 |
|---|---|---|---|
| 1 | M3-7 的三目标矩阵 → 只留 GH Pages + CF Pages | P12 记 2/3，Vercel 只留 `vercel.json` 文档 | `blog-pm` 记录 |
| 2 | M3-6 的 demo 示例内容 → 只留 1 篇图文，去掉 albums/friends 数据 | P1 计时可测，示例丰富度下降 | `blog-pm` 记录 |
| 3 | 砍 M3-3b（Button 进包） | P2「组件可被第二消费者引用」证据缩到 1 个原语（Badge） | `blog-pm` 记录 |
| 4 | M3-4 og-image 包 → 保持 `src/integrations/` 原位，只加接口文档 | P10 少一个包证据；`13` §5 的「最接近第二消费者」判断失效 | PO 签字（章程点名三包） |
| 5 | M3-8 的升级演练 → 只跑 dry-run，不做真实 apply | P3 从「演练通过」降为「工具可用」 | PO 签字（出口项） |

**永不砍**：M3-1 的边界门禁、M3-2 的 tokens 包（`check-tokens` 必须仍然 10/10）、M3-5 的 overlay 清单、§6.1 的全部门禁束、`perf-budget` 与 axe 不得放宽。

---

## 3. Packaging contract 草案

### 3.1 `packages/tokens`（✅ 全量进包）

| 进包 | 源（今天位置） | 大小 | 导出 |
|---|---|---|---|
| `tokens.json` | `src/styles/tokens/tokens.json` | 18,214B | `./tokens.json` |
| `variables.css`（原语/调色板真源） | `src/styles/variables.css` | 6,802B | `./variables.css` |
| `tokens.css`（生成物，提交入库） | `src/styles/tokens/tokens.css` | 11,380B | `./tokens.css` |
| `build-tokens.mjs` + `--check` | `src/styles/tokens/build-tokens.mjs` | 23,727B | `./scripts/build-tokens.mjs`（bin） |

**不进包**：`DESIGN.md`（179KB 设计文档，属仓库 `docs/`）、`check-tokens.mjs`（门禁属仓库）

**契约要点**：
- `tokens.css` 由 `tokens.json` 生成，**逐字节比对**（G-T1）。包搬走但门禁不动：`check-tokens.mjs` 的路径改成包内路径，仍是 10/10。
- `build-tokens.mjs` 的 `designDoc` 解析从「仓库根向上三级」变为「包根向上两级 + `TOKENS_DESIGN_DOC` 覆盖」；这是本卡最容易红的点（`docs/DESIGN.md` 不在包内）。
- 包**零运行时依赖**（纯 CSS + Node 脚本），不引 `astro`/`vite` 作为 dependency。

### 3.2 `packages/ui`（M3 只装 2 个 ✅ 原语）

按 `13` §3 判定：

| 判定 | 组件（23 个 UI 分母） | M3 处置 |
|---|---|---|
| ✅ 可进（12） | Badge、Button、EmptyState、PageHeader、TypewriterText、Card、Archive、Pagination、QrCard、CardGrid、FriendPill、DonatorsList | **只搬 Badge、Button**（零依赖、下游各 2 处）；其余 10 个 M4 |
| 🔧 解耦后再拆（6） | Author、Notice、Watermark、WalineComment、Search、Heatmap | 留主题；M3 契约规定「import `~/config` 的组件不得进 `ui`」 |
| ⛔ 留主题（5） | Donate、EssayItem、FriendCard、Hitokoto、ServiceCard | 永留主题（站点数据/支付/配置绑定） |

**为什么先搬 Badge、Button**：两者零依赖（不 import `~/config`、`~/data`、`~/assets`、`./Icons`），下游各 1 个代码引用（`ServiceCard.astro`、`500.astro`）+ 1 个文档页；从 ✅ 12 个里挑它们是因为**下游改动最少**，能把「包 seam」与「迁移量」解耦验证。`Card`/`CardGrid`/`Pagination`/`QrCard` 依赖 `assets`/`Icons`，需要先定「图标与图片以 props 注入」的规则，属 M4。

### 3.3 `packages/og-image`（✅ 进包，`:唯一有第二消费者潜力」）

| 进包 | 源 | 行数 |
|---|---|---|
| `og-image.ts`（Astro integration 注册 `/og/[...og].png`） | `src/integrations/og-image.ts` | 18 |
| `og-image-route.ts` → 改为 **route factory** | `src/integrations/og-image-route.ts` | 235 |

**接口（M3 冻结）**：

```ts
createOgImageRoute(options: {
  posts: Array<{ slug: string; title: string; tags: string[]; pubDate: Date }>;
  site: { title: string; author: string; url: string };
  theme: { background: string; foreground: string; accent: string };  // 不接受 token import
  fonts?: { regular: string; bold: string };                            // URL 或本地路径
}): APIRoute
```

**必须切断的耦合**（今天两处）：`import { site } from "~/config"`、`import { getAllArticles } from "~/utils/article-stats"`。切断方式：由主题侧（`src/integrations/og-image.ts`）组装 options 注入；包内 `grep -c "~/"` 必须为 0。

### 3.4 包之间与包对主题的依赖方向

```
packages/tokens   （叶：零依赖，只出 CSS/JSON）
      ▲
      │ 允许（只读 CSS 变量，不 import JS）
packages/ui       （只依赖 astro 作为 peer）
      
packages/og-image （不得依赖 tokens、不得依赖 ui；主题色以 options 传入）
      ▲
      │
主题（src/**）→ 允许 import 三个包
站点 overlay（src/config、src/data、src/content、src/assets）→ 主题读取，包禁止读取
```

**四条禁令（进 `verify-package-boundary.mjs`）**：

| # | 禁令 | 判据 | 违反后果 |
|---|---|---|---|
| B1 | 包内不得出现 `~/` 别名 import | `grep -rn 'from "~/' packages/` → 0 | FAIL |
| B2 | 包内不得出现站点身份串 | `grep -rniE -e marxchou -e mcc.im -e zcily -e 73b29141 packages/` → 0 | FAIL |
| B3 | 包不得声明未在白名单的 dependency | 每包 `package.json` 的依赖 ⊆ 契约表 | FAIL |
| B4 | 站点私有数据不得进包 | `packages/` 下不得出现 `src/data`、`src/config`、`public/assets/note` 的任何文件内容（按 sha256 抽样比对 10 个已知文件） | FAIL |

### 3.5 版本规则

| 规则 | 内容 |
|---|---|
| 版本号 | 三包 `version` 与主题 `package.json` **lockstep**（同一 minor 一起 bump），避免「包版本矩阵」；`private: true` 全部保持 |
| 协议 | 站内引用一律 `workspace:*`，**禁止** `^2.0.0` 这类自身包版本范围 |
| 破坏性变更 | 包内 breaking = 主题 **minor** bump + `CHANGELOG.md` 顶部「Breaking」段；minor 内不得 breaking |
| 锁文件 | `pnpm-lock.yaml` 入库，CI 一律 `--frozen-lockfile` |
| 发布 | M3 不发布；M4 起 `tokens`/`og-image` 优先（章程 §M4） |

### 3.6 禁止事项（契约正文，逐条对应上表判据）

1. **不发布 npm**（`private: true` 三包 + 无 `publishConfig`）——判据：`grep -c '"publishConfig"' packages/*/package.json` = 0。
2. **不复制站点私有数据**（`src/data/*.json`、`src/assets/qr/*`、`public/assets/note/*`、umami id、paypal 链接）。
3. **不把 `~/config` 带进包**（B1/B2/B4）。
4. **不引 Tailwind / Svelte 5 / 新框架**（章程 §7-3）。
5. **不在包内读 `process.env` 之外的运行期外部服务**（og-image 的字体 CDN 下载须可被 `fonts` 覆盖；下载失败必须给出明确错误而不是静默降级）。

---

## 4. content overlay 设计

### 4.1 三类路径（升级时「谁动谁不动」的唯一依据）

| 类 | 含义 | 升级行为 | 今天对应路径（实测文件数） |
|---|---|---|---|
| **T · theme** | 主题代码，升级时整体替换 | `theme-sync` 覆盖 | `src/components/` 111、`src/layouts/` 3、`src/pages/` 141、`src/styles/` 40（含 tokens 迁出后剩余）、`src/utils/` 30、`src/scripts/` 23、`src/integrations/` 4、`src/remark-plugin/` 13、`src/rehype-plugin/` 2、`src/schemas/` 1、`src/types/` 3、`src/content.config.ts`、`src/env.d.ts`、`src/data/i18n/` 10、`packages/**`、`scripts/gates/**`、`e2e/**` 168、`astro.config.mjs`、`tsconfig.json`、`playwright.config.ts`、`vitest.config.ts`、`theme-template/**` 40、`docs/{DESIGN.md,DESIGN.vendor.json,component-inventory.json,surface-token-baseline.json}`、`.github/workflows/**`（除站点专属）、`public/{fonts/**,favicon.*,logo.webp,assets/rss/**}` |
| **O · overlay** | 站点身份/内容/数据/资产，升级**永不触碰** | 保持 | `src/config/{site,feature,ui,services}.ts`（4）、`src/content/**`（3 跟踪 / 92 本地）、`src/data/**` 除 `i18n/`（23）、`src/assets/**`（52 跟踪，含 `logo.svg`/`404.svg`/`qr/*` 主题默认值）、`public/assets/note/**` 193、`public/images/**` 10、`public/cover.png`、`public/a9c7…txt`、`.env`、`deploy/**`、`CHANGELOG.md`（站点侧发布记录） |
| **X · 排除** | 构建/缓存/评审档案，不入任一清单 | 不动 | `dist/`、`node_modules/`、`.astro/`、`.vite-cache/`、`playwright-report/`、`test-results/`、`docs/_reviews/**`（项目证据，不随主题分发） |

**估算总账**：T ≈ 690 / O ≈ 300 / X ≈ 8（`git ls-files` 998；差额由 M3-5 门禁首次运行输出为准——`node scripts/gates/verify-overlay.mjs --report` 必须打印 `classified=998 unclassified=0`）。

### 4.2 配置覆盖而非 fork 的机制

| 层 | 机制 | 反例（禁止） |
|---|---|---|
| 站点配置 | 主题只读 `src/config/index.ts` 导出的 4 个对象；overlay 只换 `src/config/*.ts` 的**值**，不改 `interface` | 复制一份 `SiteConfig` 类型进站点 |
| 内容 | `src/content/article/**` 由站点自己的内容仓（`zcblog-articles`）灌入；主题不出现任何文章 | 主题里内置示例文章被站点继承 |
| 数据 | `src/data/adapters/*.ts` 定义数据形状 + 空态；`src/data/*.json` 是站点数据 | 主题内写死友链/相册 |
| 样式 | 站点只允许 `src/styles/site.css`（新增，主题不覆盖）+ CSS 变量覆盖；**禁止**改主题 CSS 文件 | 直接改 `src/styles/article.css` 造成升级冲突 |
| 部署 | `deploy/<platform>/` 存平台配置（`vercel.json`、`_headers`、`_redirects` 的站点版） | 把账号 ID/域名写进主题文件 |

> 「覆盖」而非「fork」的可测判据：升级前后 `git diff --stat -- $(T 路径) $(O 路径)` 中 **O 侧必须 0 文件**，T 侧允许任意。M3-5 的 `theme-sync --dry-run` 直接打印这两组计数。

### 4.3 升级时用户改哪些文件

| 用户要改的（O） | 用户不要改的（T） |
|---|---|
| `src/config/site.ts`（站点名/域名/备案）、`feature.ts`（评论/统计/公告开关）、`ui.ts`（导航/社交/页脚）、`services.ts` | `src/components/**`、`src/layouts/**`、`src/pages/**` |
| `src/content/**`（文章、法务页） | `src/styles/**`（除新建 `site.css`） |
| `src/data/**`（友链、相册、豆瓣、说说的数据）+ `adapters/` 里的**实现**（形状归主题） | `src/utils/**`、`src/scripts/**`、`src/integrations/**` |
| `src/assets/**`、`public/{assets/note,images,cover.png}` | `packages/**`、`scripts/gates/**`、`e2e/**` |
| `deploy/**`、`.env` | `astro.config.mjs`、`tsconfig.json`、`.github/workflows/**` |

### 4.4 最小可运行目录树（P1 的目标形态）

```
zcblog-demo/                         # create-site.mjs 产出（M3-6）
├── astro.config.mjs                 # T：从主题复制
├── package.json                     # T：name/version 由 overlay 覆盖，依赖指向主题 tag
├── pnpm-lock.yaml                   # T：随主题
├── src/
│   ├── components/  layouts/  pages/  utils/  scripts/  integrations/
│   │                                # T：整目录来自主题
│   ├── config/                      # O：demo 的 4 个配置文件
│   │   ├── site.ts                  #    title/url/author 为 demo 值
│   │   ├── feature.ts  ui.ts  services.ts
│   ├── content/
│   │   ├── article/hello-world.md   # O：1 篇示例（含 frontmatter 契约 v4 全部必填）
│   │   └── pages/{cookies,copyright,privacy-policy}.md  # T：主题默认法务页
│   ├── data/                        # O：占位 JSON（3B–266B，与 theme-template 同源）
│   ├── assets/{logo.svg,logo.webp,404.svg,qr/*}         # T：主题默认资源
│   └── styles/                      # T：主题样式（demo 不新增 site.css）
├── public/{favicon.*,fonts,rss}     # T
└── deploy/                          # O：3 个平台的配置（M3-7 产物）
```

运行：`pnpm install && pnpm build:ci` → 期望 **≥ 8 页**（首页/文章/归档/标签/404/法务×3），0 console error。

---

## 5. 三部署矩阵

### 5.1 矩阵（M3 冻结口径）

| 项 | GitHub Pages | Cloudflare Pages | Vercel |
|---|---|---|---|
| 构建命令 | `pnpm build:ci`（`astro build` + `collapse-html-whitespace`） | 同左 | 同左（显式 `buildCommand`，不靠自动检测） |
| 环境差异 | `SITE_URL`（自定义域或 `*.github.io`） | 同左 + `_headers` 生效 | 同左 + `vercel.json` |
| base path | `/`（根域） | `/` | `/` |
| 产物目录 | `dist` | `dist` | `dist` |
| 平台配置入口 | `.github/workflows/deploy.yml`（`upload-pages-artifact` + `deploy-pages`） | `wrangler pages deploy dist --project-name=<site>` + `public/_headers` + `public/_redirects` | `vercel.json`（`redirects` / `headers` / `build.env`） |
| 缓存能力 | **无**（GH Pages 不支持自定义 header） | 强（`_headers`：`/assets/*`、`/_astro/*` immutable 1y，HTML must-revalidate） | 中（`vercel.json` `headers`，M3 只写 HTML must-revalidate） |
| 301 能力 | 无（只能 meta-refresh 桩） | `_redirects`（M3 新增） | `vercel.json` `redirects`（已有 4 条） |
| 密钥需求 | `ARTICLES_PAT`（私有内容仓） | `CLOUDFLARE_API_TOKEN` | Vercel 项目绑定（不入仓） |
| M3 是否部署 | 否（保持 `workflow_dispatch`） | 否（保持本地 `preview:deploy`） | 否 |

### 5.2 差异归层：适配层 vs 必须文档化

| 差异 | 归层 | 做法 | 判据 |
|---|---|---|---|
| 301（`/tag/:tag` → `/tags/:tag/`） | **适配层** | `vercel.json` 保留；新增 `public/_redirects`（CF）；GH Pages 用 `astro.config.redirects` 生成 meta-refresh 桩 | `verify-deploy-artifacts.mjs`：三目标 `dist` 里 `tag/*/index.html` 均存在且 `dist/_redirects` 存在 |
| 缓存 header | **适配层** | `public/_headers`（CF）+ `vercel.json headers`（Vercel）；GH Pages 文档声明「无」 | `dist/_headers` 存在（CF 断言） |
| 平台构建环境变量（`NODE_OPTIONS` 4GB） | **适配层** | 保留在 `vercel.json`；CI 里统一 `NODE_OPTIONS=--max-old-space-size=4096` | `grep NODE_OPTIONS scripts/deploy-matrix.sh` 命中 |
| 私有内容仓 checkout | **适配层**（CI） | 三目标 CI 用同一 `checkout + cp` 步骤；平台侧部署不重复 | `deploy-matrix.sh` 单点实现 |
| **子路径部署不支持** | **必须文档化** | `docs/deploy-matrix.md` 明写「root-only；50 处 `href="/"` + 4 处 CSS `url("/")` 未走 `BASE_URL`」+ 验证命令 | `grep -rc 'import.meta.env.BASE_URL' src` = 0 |
| GH Pages 无 301 / 无 header | **必须文档化** | 同上，写明「meta-refresh 桩的 SEO 语义弱于 301」 | 文档小节存在 + 桩文件断言 |
| Waline 仍在 Vercel | **必须文档化** | 章程 §7-8；评论是运行时跨域，与静态产物无关 | 文档小节存在 |

### 5.3 CI 如何至少构建三目标

单点实现：`scripts/deploy-matrix.sh`（M3-7 新增，≈30 行）

```bash
#!/usr/bin/env bash
# 三目标：同一份源码，三套环境变量，三次构建 + 产物断言
set -euo pipefail
for target in gh-pages cloudflare vercel; do
  case "$target" in
    gh-pages)   SITE_URL="https://${GH_PAGES_HOST:-example.github.io}" ;;
    cloudflare) SITE_URL="https://${CF_PAGES_HOST:-example.pages.dev}" ;;
    vercel)     SITE_URL="https://${VERCEL_HOST:-example.vercel.app}" ;;
  esac
  SITE_URL="$SITE_URL" NODE_OPTIONS=--max-old-space-size=4096 \
    pnpm build:ci
  node scripts/gates/verify-deploy-artifacts.mjs dist --target "$target"
done
```

`.github/workflows/deploy-matrix.yml`：`matrix.target: [gh-pages, cloudflare, vercel]`，三个 job 各自跑上面一段；**不部署**，只构建 + 断言。成本：3 × 75s ≈ 4 分钟（本机实测单次 73.77s）。

---

## 6. 验收与演练

### 6.1 标准门禁束（每卡必跑，横切基线，沿用 `19-m2-plan.md` §6）

```bash
node_modules/.bin/prettier --check .            # 第一条，必须真跑（D-0113）
node scripts/gates/check-tokens.mjs             # 10/10
node scripts/gates/verify-atoms.mjs             # 18/18
node scripts/gates/verify-surface-tokens.mjs    # pages 0；components 0 新增
npx astro check                                 # 0 errors
npx astro build                                 # exit 0（476 HTML）
python3 scripts/gates/perf-budget.py dist       # 0 页超预算
```

新增（M3-1 起）：`node scripts/gates/verify-package-boundary.mjs`；M3-5 起：`node scripts/gates/verify-overlay.mjs`。

### 6.2 M3 出口项 → 可执行判据

| 出口 | 判据 | 命令 | 期望 |
|---|---|---|---|
| **P1 可安装** | 从主题 tag + demo overlay 装配到 `build` 完成 ≤30 分钟 | `time node scripts/create-site.mjs --overlay apps/demo --out /tmp/zcd --build` | `real ≤ 30:00`，`dist` HTML ≥ 8 |
| **P2 可配置** | 改 demo 的 `site.ts` 标题/域名后，**0 个主题文件变化** | `test -z "$(git status --porcelain -- src/components packages)"` + `grep -c "<新标题>" /tmp/zcd/dist/index.html` | 前者 exit 0，后者 `≥1` |
| **P3 可升级** | 跨一个 minor 升级 ≤30 分钟、`overlay` 侧 0 文件变更 | `node scripts/theme-sync.mjs --from v2.0.0 --to v2.1.0 --dry-run --overlay apps/demo` | 打印 `overlay_changed=0 theme_changed>0`，`time` ≤30:00 |
| **P7 质量** | clean clone `install + build + 全部门禁` 全绿 | `git clone <repo> /tmp/cc && cd /tmp/cc && pnpm i --frozen-lockfile && pnpm build:ci && node scripts/gates/verify-overlay.mjs && node scripts/gates/verify-package-boundary.mjs && node scripts/gates/check-tokens.mjs && python3 scripts/gates/perf-budget.py dist` | 全 exit 0 |
| **P10 客户零** | 站点只改 overlay；主题文件与 tag 逐字节相同 | `git diff --name-only v2.1.0..HEAD -- $(node scripts/theme-sync.mjs --list theme)` | 输出 `0` 行 |

### 6.3 clean clone 构建（P7 演练）

```bash
rm -rf /tmp/cc && git clone --depth 1 file://"$PWD" /tmp/cc && cd /tmp/cc
pnpm install --frozen-lockfile
pnpm build:ci                      # 无文章时也必须 exit 0（0 篇 → 列表页空态）
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-overlay.mjs
node scripts/gates/verify-package-boundary.mjs
python3 scripts/gates/perf-budget.py dist
```

前置事实：`src/content/article/` 在 `.gitignore` 里，clean clone **0 篇文章**。M3-8 必须证明「0 篇也能构建」；今天的 `pnpm build` 靠 7 个抓取脚本 `|| true` 兜底，`build:ci` 直连 `astro build`，0 篇文章是否通过**待验证**（本条命令即验证）。

### 6.4 minor 升级演练（M3-8 执行，一次真实 apply）

| 步 | 命令 | 期望 |
|---|---|---|
| 0 · 打回滚点 | `git tag drill/pre-upgrade && git rev-parse drill/pre-upgrade` | 输出 sha |
| 1 · 造一个 minor | `git checkout -b drill/v2.1.0 && <theme 侧改 1 个 token + 1 个组件文案> && git commit -m "drill: v2.1.0"` | 1 commit，改动全在 T |
| 2 · 预览 diff | `node scripts/theme-sync.mjs --from v2.0.0 --to drill/v2.1.0 --dry-run` | `theme_changed=N overlay_changed=0`；列出每个 T 文件 |
| 3 · 应用 | `time node scripts/theme-sync.mjs --from v2.0.0 --to drill/v2.1.0 --apply` | `real ≤ 30:00` |
| 4 · 构建 + 门禁 | `pnpm install --frozen-lockfile && pnpm build:ci && node scripts/gates/check-tokens.mjs && python3 scripts/gates/perf-budget.py dist` | 全 exit 0；HTML 数不变（476） |
| 5 · 断言 overlay 未动 | `git diff --stat -- src/config src/content src/data src/assets public/assets/note public/images` | **0 行输出** |
| 6 · 文案生效 | `grep -c "<新文案>" dist/index.html` | ≥1 |
| 7 · 回滚 | `git reset --hard drill/pre-upgrade && git clean -fd src packages` | 回到 sha；可选 `git tag -d drill/pre-upgrade` |

**期望 diff**：只在 T 侧（`src/components`、`src/styles`、`packages/tokens`）；**回滚点**：`drill/pre-upgrade`（步 0）+ `pnpm-lock.yaml` 由 `git reset` 一并恢复。

---

## 7. 卡表

> 依赖列可直接落成 `parents`（`M3-x` 即该卡 id 的占位）；**本计划不建卡**。

| 序号 | 标题 | owner | 依赖 | 文件边界 | 验收命令 | 预算(人日/文件数) | 风险 |
|---|---|---|---|---|---|---|---|
| M3-1 | workspace 骨架 + 包边界门禁 | `blog-platform` | — | `pnpm-workspace.yaml`、`packages/{tokens,ui,og-image}/package.json`、`scripts/gates/verify-package-boundary.mjs`、`docs/package-boundary.md`、根 `package.json`、`pnpm-lock.yaml`、`.github/workflows/ci.yml` | `node scripts/gates/verify-package-boundary.mjs` → `packages=3 violations=0` | 1.5 / 8 | 中：`pnpm install` 改锁文件可能与在途分支冲突；须独占窗口 |
| M3-2 | `packages/tokens` 抽取 + G-T1 迁移 | `blog-platform` | M3-1 | `packages/tokens/{package.json,tokens.json,variables.css,tokens.css,scripts/build-tokens.mjs}`、`scripts/gates/check-tokens.mjs`、`src/styles/global.css`、`src/styles/tokens/`（删除） | `node scripts/gates/check-tokens.mjs` → 10/10 且 `--check` 逐字节一致 | 2 / 8 | **高**：`build-tokens.mjs` 的 `designDoc` 仓库根解析（向上三级→包内两级）错则 G-T1 立刻红 |
| M3-3a | `packages/ui` 首个原语（Badge）+ 包壳 | `blog-fe` | M3-2 | `packages/ui/{package.json,src/index.ts,src/Badge.astro}`、`src/components/UI/Badge.astro`（删除）、`src/components/UI/ServiceCard.astro`、`src/pages/design/components/badge.astro`、`src/pages/design/_docs/data/components/badge.json` | `node scripts/gates/verify-atoms.mjs` → 18/18 | 1.5 / 7 | 中：文档站 `verify-doc-drift` 若校验 `source` 路径，docs JSON 必须同步（见 V-2） |
| M3-3b | `packages/ui` 第二个原语（Button） | `blog-fe` | M3-3a | `packages/ui/src/{Button.astro,index.ts}`、`src/components/UI/Button.astro`（删除）、`src/pages/500.astro`、`src/pages/design/components/ui-button.astro`、`src/pages/design/_docs/data/components/ui-button.json` | `node scripts/gates/verify-surface-tokens.mjs` → PASS 且 `node scripts/gates/verify-atoms.mjs` 18/18 | 0.5 / 6 | 低：与 3a 同型，主要风险是 `index.ts` 二次编辑冲突 |
| M3-4 | `packages/og-image` 抽取（route factory） | `blog-platform` | M3-2（可 ∥ M3-3a） | `packages/og-image/{package.json,src/index.ts,src/route.ts,src/types.ts}`、`src/integrations/{og-image.ts,og-image-route.ts}`、`scripts/gates/verify-og.mjs`、`astro.config.mjs` | `node scripts/gates/verify-og.mjs dist` → `png==article_pages`（85/85） | 1.5 / 7 | 中：字体 CDN 下载在网络受限 CI 会挂；须 `fonts` 可覆盖 + 明确报错 |
| M3-5 | overlay 契约 + `theme-sync` 升级工具 | `blog-platform` | M3-4 | `site.manifest.json`、`scripts/theme-sync.mjs`、`scripts/gates/verify-overlay.mjs`、`docs/overlay-contract.md`、`theme-template/README.md`、根 `package.json` | `node scripts/gates/verify-overlay.mjs --report` → `classified=998 unclassified=0` | 2 / 6 | 中：998 文件分类边界（`public/` 混合、`docs/_reviews` 归档）易漏判 |
| M3-6 | 示例站 `apps/demo` + `create-site` 装配器 | `blog-fe` | M3-5 | `apps/demo/src/config/*.ts`（4）、`apps/demo/src/content/article/hello-world.md`、`apps/demo/src/data/*.json`（1）、`apps/demo/README.md`、`scripts/create-site.mjs` | `node scripts/create-site.mjs --overlay apps/demo --out /tmp/zcd --build` → exit 0 且 HTML ≥8 | 2 / 9 | **高**：`astro.config.mjs` 里 `siteCfg.url` 硬编码链路，demo 域名注入不顺会连锁改配置 |
| M3-7 | 三部署适配层 + CI 三目标矩阵 | `blog-ops` | M3-6 | `scripts/deploy-matrix.sh`、`scripts/gates/verify-deploy-artifacts.mjs`、`.github/workflows/deploy-matrix.yml`、`public/_redirects`、`vercel.json`、`astro.config.mjs`、`docs/deploy-matrix.md` | `bash scripts/deploy-matrix.sh` → 3/3 target PASS | 2 / 7 | 中：`public/_redirects` 与 `astro.config.redirects` 语义重叠，顺序错会双跳 |
| M3-8 | 升级指南 + CHANGELOG + 出口演练门禁 | `blog-pm` | M3-7 | `docs/upgrade.md`、`CHANGELOG.md`、`scripts/gates/verify-m3-exit.mjs`、根 `package.json`、`docs/_reviews/M3-exit/report.md` | `node scripts/gates/verify-m3-exit.mjs --all` → P1–P3/P7/P10 五项全 PASS | 2 / 5 | **高**：P1/P3 是时间判据，超 30 分钟即失败；须在同机同条件计时 |

合计：**15 人日 / 63 文件上限**（9 卡：8+8+7+6+7+6+9+7+5；人日 1.5+2+1.5+0.5+1.5+2+2+2+2）。卡数 9 ≤ 9（上限）；§2.4 给出超盒砍法。人日合计 = 时间盒 15 工作日，**没有返工余量**：任一张重卡返工 2 轮即触发 §2.4。

### 7.1 每卡不做什么（防范围蔓延）

| 卡 | 明确不做 |
|---|---|
| M3-1 | 不搬任何组件/样式；不改站点目录结构；不建 `apps/` |
| M3-2 | 不改 token 数值（改值 = 视觉变更，另开卡）；不动 `DESIGN.md` |
| M3-3a | 不搬第 2 个原语（Button 归 3b）；不改组件视觉/API；不动 `🔧` 六组件 |
| M3-3b | 不新增原语；不改 Button 视觉；不动 `500.astro` 的页面结构（只改 import） |
| M3-4 | 不改 OG 图版式；不动 `pagefind`/`redirect` 集成 |
| M3-5 | 不物理移动 998 个文件；不改任何 O 路径内容 |
| M3-6 | 不做第三站点；不写新组件；demo 不引入 `src/styles/site.css` 之外的样式 |
| M3-7 | 不实际部署（不碰密钥）；不改 CF/Vercel 项目设置 |
| M3-8 | 不改门禁阈值；不放宽 `perf-budget`；不写生产发布流程 |

---

## 8. 风险与决策点

### 8.1 需要 PO 拍板的 5 个点

| # | 问题 | 选项 | **推荐** | 理由 |
|---|---|---|---|---|
| **D-A** | `packages/ui` 在 M3 拆多大？ | ① 2 个原语，拆 M3-3a/3b（现方案）② 6 个原语（+EmptyState/PageHeader/TypewriterText/Archive，需再拆 2 卡）③ 12 个 ✅ 全搬（需再拆 5 卡） | **①** | ②③ 的下游改动是 18–60 个文件、卡数 +2～+5，等于把「验证 seam」变成「大迁移」，直接撞 D-0112 的教训（4–5 人日卡必超 150 轮）。P2 的证据只需要「第二个站引用到包里的组件」，2 个足够证明包壳可复用；规模留给 M4 按消费者驱动 |
| **D-B** | 示例站是独立仓还是同仓目录？ | ① `apps/demo`（同仓 + 装配脚本）② 独立仓 `zcblog-demo` ③ 不做示例站，只做 overlay 文档 | **①** | 独立仓要第二套 CI/凭据/同步纪律（R-03 双跑疲劳，硬上限 6 周）；M3 只有 3 周。同仓目录同样能证明「第二个消费者」，M4 发布 npm 时再抽独立仓（章程 §M4 已如此安排） |
| **D-C** | 三目标是否都进 required CI？ | ① 三目标都构建、**required**，仅 GH Pages 产出 artifact ② 三目标构建但 CF/Vercel `continue-on-error` ③ 只 required GH Pages，另两个 nightly | **①** | 三次构建 ≈ 4 分钟（实测 73.77s/次），换来 P12「3/3」可验证；②的 `continue-on-error` 会让红变绿（D-0113 的 skipped=通过 教训）；③ 让 P12 失去 PR 级保护 |
| **D-D** | 是否支持子路径部署（`user.github.io/repo/`）？ | ① M3 只支持根路径，文档化限制 ② M3 内改造 `BASE_URL`（50 处 href + 4 处 CSS url） | **①** | ② 是 54 处改动 + 全站回归（构建/axe/视觉基线），单卡做不完；且章程 §7-8 的三目标里，GH Pages 生产走自定义域、CF/Vercel 都是根域——子路径不是任何真实目标的前置条件 |
| **D-E** | `theme-template/` 与 `snapshot-theme.mjs` 的角色 | ① `theme-template` 降级为「示例 overlay 基线」，`snapshot-theme.mjs` 由 `create-site.mjs` 取代 ② 保留双轨（快照 + 装配） ③ 删除 `theme-template/`，demo 全量手写 | **①** | 双轨意味着两套「什么算主题」的定义，P3/P10 会互相打架；删除则丢掉已脱敏的 40 个 overlay 文件（配置/占位数据/截图），重写成本更高。① 让 `theme-template` 的 40 文件直接成为 `apps/demo` 的起点 |

> 以下**不由本计划决定**：生产站切换时间（`Smart-Chou/zcblog` 同步 v2）、`ARTICLES_PAT` / `CLOUDFLARE_API_TOKEN` 的轮换与注入、Vercel/CF 项目设置、是否在 M4 发布 npm。

### 8.2 风险登记（建议新增 R-47 – R-51，本卡不改 `risks.md`）

| # | 风险 | 等级 | 触发信号 | 缓解 |
|---|---|---|---|---|
| R-47 | `theme-sync` 的路径清单漂移（新增文件未分类，升级时被静默留下/覆盖） | **高** | `verify-overlay.mjs` 报 `unclassified>0` | 门禁进 `ci.yml`；未分类即红，不允许 `--force` 通行 |
| R-48 | 包抽取改变构建产物（CSS 顺序、chunk 归属）导致视觉/性能基线漂移 | 中 | 72 张视觉基线 diff；`perf-budget` 任一类 p95 上升 | M3-2/M3-3a/M3-3b 卡内必跑视觉基线 + `perf-budget`；产物字节等价作为验收附证 |
| R-49 | 三目标矩阵把 CI 时间推过阈值（单次 75s × 3 + 现有 jobs） | 中 | PR 反馈 > 15 分钟 | 矩阵 job 独立 workflow + `paths` 过滤（仅 `src/**`、`packages/**`、`astro.config.mjs`、`deploy/**` 变更时跑） |
| R-50 | demo 站与主站配置漂移（overlay 结构与主题期望不同步） | 中 | `create-site --build` 失败或 `verify-overlay` 报 demo overlay 缺字段 | demo overlay 由 `theme-template` 派生（D-E 推荐①）；M3-6 卡内加「overlay 字段完整性」断言 |
| R-51 | P1/P3 的 30 分钟判据受本机条件影响（缓存/网络/字体下载） | 中 | 演练计时 25–30 分钟区间 | 计时口径固定：`rm -rf node_modules && time …`，字体预置在 `apps/demo`，同机同条件连测两次取较好值 |

### 8.3 已知待验证项（每条给命令，不做猜测）

| # | 待验证 | 命令 |
|---|---|---|
| V-1 | 0 篇文章时 `build:ci` 是否 exit 0 | `git clone --depth 1 file://"$PWD" /tmp/cc && cd /tmp/cc && pnpm i --frozen-lockfile && pnpm build:ci; echo $?` |
| V-2 | `verify-doc-drift` / `verify-component-docs` 是否校验组件 `source` 路径（决定 M3-3a/3b 是否必须同步 docs JSON） | `grep -n "source" scripts/gates/verify-doc-drift.mjs scripts/gates/verify-component-docs.mjs` |
| V-3 | `dist` 中 `tag/*` 重定向桩是否已存在（决定 M3-7 的 `_redirects` 是否需要新桩） | `ls -d dist/tag 2>/dev/null; ls dist/tags 2>/dev/null` |
| V-4 | `theme-template/src/data/*.json` 是否真的全为占位（3B–266B）且无私有串 | `grep -rn -e marxchou -e mcc.im theme-template/src` → 0 命中 |
| V-5 | `packages/*` 加入 workspace 后 `pnpm install` 是否改动 lockfile 之外的文件 | `git status --porcelain`（M3-1 卡内执行，期望只 `pnpm-lock.yaml`） |

---

## 9. 建议先开哪张卡 + 为什么

**先开 M3-1（workspace 骨架 + 包边界门禁）**，理由三条：

1. **它是唯一没有前置依赖的卡**，且不碰任何组件/样式/配置——失败代价最小（最坏情况 `git checkout pnpm-workspace.yaml pnpm-lock.yaml` 回滚，站点零影响）。
2. **它把「什么能进包」从文档辩论变成可运行判据。** 后面 8 张卡的所有争议（ui 装几个、og-image 能不能引 config、overlay 边界在哪）都会在 `verify-package-boundary.mjs` 的 4 条禁令里被一句话裁决；没有它，M3-3a 一定会出现「顺手把 Author 也搬进去」的蔓延（`13` §3 的 🔧 六组件就是诱因）。
3. **它顺带解决 §1.3 的起点问题**：`packages:` 字段一旦加上，`packages/tokens`、`packages/ui`、`packages/og-image` 三个空壳就位，M3-2/M3-3a/M3-4 可并行（P-a），三周盒才有余量。

**次开 M3-5 的清单工作可以提前做，但不建议提前开工**：overlay 清单依赖 M3-2–M3-4 确定的包边界，提前分类会把「主题路径」写错，返工成本高于等待。

---

## 10. 变更控制与引用

- 本计划冻结后，**增加范围**（新包、新原语、新部署目标、新门禁阈值）须先追加 `decision-log.md` 一条（建议编号 **D-0116 · M3 范围冻结**），写清「服务哪个出口」，再改 §2 总表与看板。
- **减少范围**按 §2.4 顺序执行，不跳砍。
- 每卡交接的证据四件套：`git diff --stat`（边界证明）+ 验收命令输出 + 产物/截图 + 回滚命令；缺一退回。
- 本卡不改 `risks.md` / `decision-log.md` / 任何产品代码；§8.2 / §8.1 的建议登记项由 M3-1 开工时或 PO 拍板后补录。

**引用清单**：`12-product-charter.md` §5/§M3/§7-8；`13-package-boundaries.md` §1–§6；`19-m2-plan.md` §1.3/§6/§8.2；`20-m2-resplit.md` §2；`decision-log.md` D-0100/D-0107/D-0112–D-0115；`risks.md` R-44/R-45/R-46；`docs/_reviews/M2-12/audit.md`、`M2-12/a11y-ci.md`、`M2-13b/report.md`。
