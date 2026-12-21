# 28 · M8 拆卡与契约清单（M8-0 出口）

> 卡：`t_8b1853ff`（blog-platform）｜日期：2026-11-10｜状态：**v1.0 可执行**
> 上游：`25-stitch-v2-plan.md` §4–§6 / §M8 表；决策 `D-0149`（粒度）、`D-0152`（不确定性限时）、`D-0153`（M8-4 门禁 BLOCKED）、`D-0154` / `D-0156`（M8-6 冻结）、`D-0160`（本卡结论）
> 本文只做**契约 + 拆卡 + 基线范围**；不写实现代码，不改 `zcblog-v2` 源码 / schema / tokens / CI。

---

## 0. 一页结论

1. **M8 叶卡 = 20 张**：M8-1 ×3、M8-3 ×3、M8-5 ×3、M8-6 ×7（已由 D-0154 冻结，本文只登记不重拆）、M8-7 ×4；**M8-2 = 0 张新卡**（3 页卡已 done）；**M8-4 = 0 张新卡**（门禁 BLOCKED，不画壳）。
2. **数据契约 v2 收窄为 17 个加法字段 + 2 处减法裁决**：Project 4（`category/featured/coverImage/metrics`）、Device 7（`model/image/rating/affiliateLink/affiliateDisclosure/specPairs/featured`）、Skill 6（`percent/years/icon/highlight/relatedProjects/relatedArticles`），另加 `EntityLink.kind?`（共 18 个键，详表见 §2.1）；并明确**不加** `Device.yearPurchased`（与既有 `since` 重复）、**不换** `links` 形状（只加 `kind?`）。→ 结论：plan §4 的表按字面实现会制造两套形状，本卡先裁决掉。
3. **`ENTITY_CONTRACT_VERSION` 1 → 2**；真实数据 `dropped=0` 是**硬断言**（§2.3）。
4. **M8-4 前置不满足**：仓库内外 0 个音频文件、`music.ts` 4 条无 `audio` 字段、无授权（D-0153）；`default-src 'self'` 已覆盖 `media-src`，**同源播放不需要改 CSP**、跨源必须 PO 批准精确 origin。M8-4 保持 BLOCKED。
5. **视觉基线增量 = 3 页 × 6 张 × 2 平台 = 36 张**（`/devices/` `/skills/` `/friends/`），CI `pages.visual` 42 → 60 条需同批改；`/categories/` 无内容不产基线。
6. **M8 计价 16.5–18.5 人日**（vs plan 19–21），差额全部有出处（§7），不是压缩验收。

---

## 1. 事实基线（本卡实查，非引用推测）

| # | 事实 | 证据 |
|---|---|---|
| F1 | M8-2 三页已实现并 done（后技能页在 `main` 被 revert，WIP 在分支 `m8-wip-20261110`） | 卡 `t_bedb46d0` / `t_ac163da2` / `t_0edb8cfb` done；`git log` 的 `ad463a1` + `ef53ce2` |
| F2 | M8-2 **未动** `src/types/entities.ts` / `verify-entities.mjs` | `git diff --name-only main..m8-wip-20261110 \| grep entities.ts` = 空 |
| F3 | 现行契约 `ENTITY_CONTRACT_VERSION = 1`；Project/Device/Skill 字段集见 §2.0 | `src/types/entities.ts:22` |
| F4 | `verify-entities.mjs` 现有 E1–E8；spec 有 `requiredFields` / `sample()` / `negatives()`，**无** `optionalFields` | `scripts/gates/verify-entities.mjs:1-30`、`entities.ts:717` |
| F5 | M8-5 的 platform 半已建成：`scripts/fetch-friends.mjs` 抓 RSSHub、失败 `保留旧数据`（last-known-good 已实现）；`.github/ISSUE_TEMPLATE/friend-link.yml` + `.github/workflows/friend-link.yml` 已在 | 脚本 tail 的 `catch → 保留旧数据`；`.github/` 实列 |
| F6 | M8-3 现状：索引 `albums/index.astro` 用 `Gallery/AlbumCard.astro` + `GalleryFilter`；详情 `albums/[album].astro` 用 `C/AlbumGrid.astro`，灯箱复用 BaseLayout 常驻 `~/scripts/fancybox-album` + `~/utils/fancybox.ts`（页面 0 行灯箱代码） | 两页头注释 + import 实查 |
| F7 | M8-7 前置为 **0**：`src/content.config.ts` 是内容契约 v5，**无 `category`**；无 `/categories/` 路由 | `grep category src/content.config.ts` = 空 |
| F8 | M8-4：`t_e04840df` / `t_5f6ee1ca` / `t_dc2f7a8b` 三张 todo、门禁卡 `t_9079ba85` blocked | sqlite 实查 |
| F9 | M6 出口视觉矩阵 = 7 路由（home / article / archives / 404 / albums / culture / projects）× 3 视口 × 2 主题 = 42 | `D-0151` |

---

## 2. M8 数据契约 v2（M8-1 的输入）

### 2.0 现行字段集（v1，逐字来自 `src/types/entities.ts`）

- `Project`：`id / title / summary / status(active|maintained|archived) / started / ended? / role? / stack[] / highlights?[] / links?: EntityLink[] / updated`，`EntityLink = { label, href }`
- `Device`：`id / name / category(6 闭集) / status(in-use|backup|retired) / specs[] / note / since? / until? / links? / updated`
- `Skill`：`name / level(exploring|working|solid|deep) / since? / note?`（在 `SkillGroup.items[]` 内）

### 2.1 加法字段终表（只加可选；缺省 = 走旧版布局）

| 实体 | 字段 | 形状 / 约束 | 缺省行为 |
|---|---|---|---|
| Project | `category?` | ASCII kebab slug `^[a-z0-9]+(-[a-z0-9]+)*$`，≤24，**开放集合**（内容分类，闭集每加一项目就要改类型） | 不渲染分类 chip；不影响筛选（K2 零计数不渲染） |
| Project | `featured?` | `boolean` | `false`；同一列表 `featured=true` > 3 条 → **WARN**（不 fail） |
| Project | `coverImage?` | 站内 `/images/projects/<slug>.<ext>` 或 `https://` 绝对地址；禁 `data:` / 相对路径 | 走 v1 无封面版式 |
| Project | `metrics?` | `{ label: LocalizedText; value: string; unit?: string }[]`，≤6 条，`value` ≤12 字符 | KPI 块回落到「状态 / 栈数 / 起始年」派生值（现状 M8-2 已如此） |
| Device | `model?` | `string` ≤48 | 用 `name` |
| Device | `image?` | 同 `coverImage` 规则 | 无图版式 |
| Device | `rating?` | `number` 1–5，允许 0.5 步进 | 不显示评分 |
| Device | `affiliateLink?` | `https://` 绝对地址；**跨字段**：存在则 `affiliateDisclosure?` 必须存在 | 不渲染 |
| Device | `affiliateDisclosure?` | `LocalizedText`（页面必须可见，合规） | — |
| Device | `specPairs?` | `{ label: string; value: string }[]` ≤8 | `specs[]` 继续渲染；二者并存 → **WARN**「重复维护」 |
| Device | `featured?` | `boolean` | `false` |
| Skill | `percent?` | `number` 0–100（**展示辅助，不替代 `level` 四档**） | 不显示进度条 |
| Skill | `years?` | `number` 0–60 | 回落 `since` 推算（页面现算，不落字段） |
| Skill | `icon?` | 必须命中现有 icon sprite id | 不显示图标 |
| Skill | `highlight?` | `boolean` | `false` |
| Skill | `relatedProjects?` | `string[]`，元素必须是真实 `Project.id` | 不渲染关联 |
| Skill | `relatedArticles?` | `string[]`，元素必须是文章 slug；内容仓不可用时降级 WARN | 不渲染关联 |

**两处减法裁决（写进 D-0160，免得实现卡再争）**

1. **不加 `Device.yearPurchased`**：`since` 就是「上手年月 `YYYY-MM`」，年份 `since.slice(0,4)` 可现算。加字段 = 双源，迟早不一致。
2. **`links` 不换形状**：plan §4 写的 `links.github/demo/docs` 是新稿示例的对象形状；现行是 `links: EntityLink[]`（M8-2 三页与 e2e 已在用）。v2 只加 `EntityLink.kind?: "github" | "demo" | "docs" | "other"`，**不引入第二个 links 形状**。

### 2.2 不做

- 不整体替换成 `marx_s_blog_json.md` 的示例 JSON（D-0147 已否）。
- 不把 `SkillLevel` 四档换成百分比；`percent` 只做展示辅助。
- 不改 `Album`（照片路径即数据，`getPicImageUrl` 现算）与 `MusicTrack`（`audio` 门禁只收 http(s) 绝对地址，见 D-0153 A 路线）。

### 2.3 `verify-entities` 升级点（M8-1b 的验收清单）

| 项 | 内容 | 判据 |
|---|---|---|
| E2b | 可选字段 **present-only 校验**：值存在才校验类型/范围/正则；缺省不报错 | 删掉任一可选字段 → 仍 PASS |
| E2c | `ENTITY_CONTRACT_VERSION === 2` 断言；`--json` 汇总里带 `contractVersion` | 版本不符 = FAIL |
| E9 | **可选字段负向自检**（新增 `spec.optionalFields`，与 `requiredFields` 对称）：自动生成「类型错 / 枚举越界 / 正则不匹配 / 数值越界 / 跨字段矛盾（affiliateLink 无 disclosure、specPairs 与 specs 同时缺）」坏样例，每条必须被判 stale | 漏拦一条 = FAIL；样例由门禁生成，不硬编码 |
| E10 | **参照完整性**：`Skill.relatedProjects ⊂ projects.id`（FAIL）；`relatedArticles` 在文章内容可用时校验，不可用 WARN | 悬空 id = FAIL |
| E11 | **`dropped = 0` 硬断言**：真实数据三实体逐条 `dropped === 0` 进 `--json` 与报告头 | 任一 > 0 = FAIL |
| E7 保持 | 新鲜度 180 天只 WARN（14 §7 规则 3），不因 v2 升级变 FAIL | 不变 |

> 一次性迁移 **不需要**：全部可选，旧条目原样通过；新字段由 M8-1c 按真实内容回填（不造假数据）。

---

## 3. M8 视觉基线范围（避免收口才发现要重刷）

**平台**：macOS（本机 arm64）与 Linux（官方 Playwright 镜像）**各自生成、不互相冒充**；同平台 `maxDiffPixels: 0`（plan §6）。

**矩阵**：沿用 M6 的 `页 × 3 视口（375 / 768 / 1280）× 2 主题`。

| 页面 | 基线状态 | M8 增量 |
|---|---|---|
| `/`、`/article/<slug>/`、`/archives/`、`/404/`、`/albums/`、`/culture/`、`/projects/` | **已在** M6 42 张内 | 仅当 M8 改动触发像素变化时重刷（M8-3 改 albums → 必须重刷 albums 6 张） |
| `/devices/`、`/skills/` | **未入**（M6 出口未列；M8-2 三页只做了页面级证据） | +6 张/平台（3 视口 × 2 主题） |
| `/friends/` | **未入** | +6 张/平台 |
| `/categories/`、`/categories/<slug>/` | **无内容不生成**（`category?` 全缺省） | 0 张；若回填了分类则 +6/平台，随该页卡带 |
| `/music/`、`/games/`、`/talks/`、`/donate/`、`/series/` | **不入** M8 矩阵（QA `M8-6/acceptance-standard.md` §4.1：games/talks/donate/series 只做最低限度检查） | 0 张 |

**合计**：+18 张/平台、+36 张两平台；`pages.visual` **42 → 60**（`ci.yml` 里 42 的 5 处硬编码同批改，D-0151 先例）。
**原子**：`/design/components/*` 的 atoms 72 张不动（M8 不加核心 atom，M8-6 的 3 个组件是 C 层）。

---

## 4. M8-4 前置裁决：**BLOCKED**（不变）

- 音频源 = **0**（仓内/`dist/`/`~/Documents/WebSiteCode`/`~/Desktop/工作` 无 mp3/m4a/ogg/flac/wav）；`music.ts` 4 条均无 `audio`，文件头写明 M2 边界「不自托管音频、不接 Meting」。
- 授权 = **0**（许嵩商业录音，无授权文本）。
- CSP 实测：同源 `/__m80-probe.wav` → `loadedmetadata`、0 条 `securitypolicyviolation`；跨源 → `error 4` + `media-src` violation，控制台明示 `media-src` 回落 `default-src`。CSP 只以 **meta** 存在（`src/components/BaseHead/ContentSecurityPolicy.astro`），`public/_headers` 无 CSP。
- **结论**：A 路线（同源自托管）零 CSP 改动，只差 PO 给授权文件；B 路线（跨域）需 PO 批准精确 origin。在此之前 M8-4 **不建叶卡、不写壳**（「无源安全隐藏」壳已由 D-0153 否决）。已有三张卡 `t_e04840df` / `t_5f6ee1ca` / `t_dc2f7a8b` 保持 todo 不派工。

---

## 5. 叶卡清单（20 张）

> 每张：**≤4 源文件 / ≤300 行 / 单 session 30 min**；`max_runtime_seconds=1800`；60% WIP commit，超时 `kanban_block(transient)`（D-0149 / D-0152）。验证分道：worker 只跑 targeted build + 本卡 spec + 本卡截图；`gates:all`、双平台基线、全量 perf 由 operator/CI 批次末尾跑。

### 5.1 M8-1 实体 schema v2（platform，3 张，串行；合计 **1.0 人日**）

| 卡 | 内容 | 源文件 | 验收 | 预算 |
|---|---|---|---|---|
| **M8-1a** | 契约 v2 类型 + `validate` 扩展（present-only） | `src/types/entities.ts` | `ENTITY_CONTRACT_VERSION=2`；§2.1 字段全部可选；`type-check` 绿；现有数据 `gates:entities` 全 PASS | 0.25 |
| **M8-1b** | 门禁升级 E2b/E2c/E9/E10/E11 | `scripts/gates/verify-entities.mjs`、`src/types/entities.ts`（`spec.optionalFields`） | §2.3 六项逐条可复跑；负向样例由门禁生成；`--json` 含 `contractVersion` 与逐实体 `dropped` | 0.25 |
| **M8-1c** | 真实数据回填 + 契约文档 | `src/data/entities/{projects,devices,skills}.ts`、`blog2.0/docs/schema/entities-v2.md` | 只用真实内容（不造数据）；回填后 `dropped=0`；每实体至少 1 条用上新字段并出现在页面上 | 0.5 |

依赖：1a → 1b → 1c 严格串行（同文件）。
**与 M8-2 的关系**：M8-2 三页 done 且未消费新字段（F2），因此 **M8-1 不在任何已完成页卡的返工路径上**；它的真实消费方是 M8-5（`relatedProjects`）/ M8-6（页卡按需）/ M8-7。**口径变更**：M8-1 从「M8-2 的前置」降为「并行可选地基地」——M8-1 未完成不阻塞 M8-6（与 D-0154 一致）。

### 5.2 M8-2 项目 / 设备 / 技能页（**0 张新卡**）

3 张页卡 done（`t_bedb46d0` / `t_ac163da2` / `t_0edb8cfb`）。遗留两张**已存在**的收口卡不动、不重开：`t_51851975`（blog-qa，设备页 C-1 契约红）、`t_9164a86f`（blog-fe，playwright preview `--force` 假红 + 状态级像素基线）。里程碑占位 `t_f82ac920` 待 operator 关闭。

### 5.3 M8-3 相册 / 灯箱升级（fe，3 张；合计 **1.5 人日**）

| 卡 | 内容 | 源文件 | 验收 | 预算 |
|---|---|---|---|---|
| **M8-3a** | 相册索引网格：桌面 3 列 / 移动 1 列（不做瀑布流，见风险 R3） | `src/styles/pages/albums.css`、`src/components/Gallery/AlbumCard.astro`、`src/components/Gallery/GalleryFilter.astro` | 375/768/1280 × 2 主题截图；筛选/空态不回退；`albums` 6 张基线重刷 | 0.5 |
| **M8-3b** | 相册详情网格 3 列 + 移动单列，图片比例锁 | `src/components/C/AlbumGrid.astro`、`src/styles/pages/albums.css` | 与索引同一栅格口径；0 布局偏移；本页 e2e 1 条 | 0.5 |
| **M8-3c** | 灯箱：缩略图导航条 + 相邻张预加载（**不改 fancybox 库**） | `src/utils/fancybox.ts`、`src/scripts/fancybox-album.ts`、`src/styles/pages/overlays.css` | 键盘 ←/→/Esc 可达；预加载只预取 ±1 且 ≤2 张并发；关闭即释放 | 0.5 |

依赖：3a → 3b → 3c（`albums.css` 同文件串行）。M8-3 **不依赖 M8-1**（Album 契约不动）。

### 5.4 M8-4 全局悬浮播放器（**0 张新卡**）

见 §4。占位 `t_b32701ae` 保持 todo；解除条件 = PO 提供授权音频（A）或批准跨域 origin（B）。

### 5.5 M8-5 友链 RSS + GitHub 申请（fe + platform，3 张；合计 **1.5 人日**）

> platform 半**已建成**（F5），本里程碑只剩前端与校验收口；因此从 3 人日降到 1.5（§7 计账）。

| 卡 | 内容 | 源文件 | 验收 | 预算 |
|---|---|---|---|---|
| **M8-5a** | 友链页视觉：朋友卡片栅格 + 友圈文章列表 | `src/pages/friends/index.astro`、`src/styles/pages/friends.css`、`src/components/UI/FriendCard.astro` | 12/13 断点不变；空态/失败态；`/friends/` 6 张新基线 | 0.5 |
| **M8-5b** | 快照渲染 + 失败态收口（复用现有 `friends-articles.json`，**不新增抓取**） | `src/pages/friends/index.astro`、`src/data/adapters/friends.ts`、`scripts/verify-data.mjs` | 快照缺失/过期 → 保留 last-known-good 且不渲染空壳；`verify-data` 增形状+新鲜度校验；0 浏览器直连第三方 | 0.5 |
| **M8-5c** | 申请弹层：步骤 + 复制 + 打开 issue 模板（**前端不持 token、不自动合并**） | 新建 `src/components/UI/FriendApply.astro`、`src/styles/pages/friends.css`、`src/scripts/overlay-sheets.ts` | 原生 dialog 语义；Esc/焦点回填；复制失败有文案；链接到 `.github/ISSUE_TEMPLATE/friend-link.yml` | 0.5 |

依赖：5a → 5b / 5c 可并行（不同文件，需独立工作目录）。

### 5.6 M8-6 六页 + 移动（**7 张，已冻结，不重拆**）

按 `27-m8-6-card-split.md` + `D-0154` / `D-0156`：`M8-6-0` 地基（1.5）+ 游戏 1.25 / 文化 1.5 / 随笔 1.0 / 赞助 0.75 / 系列 0.75 / 移动页 1.0 = **7.75 人日**；批一 4.0 用满原预算，批二 3.75 需 PO 追加。**本卡不创建这 7 张**（operator 按 27 号 §5.3 建卡）；占位 `t_3e96f36a` 由 operator 关闭。

### 5.7 M8-7 categories 分类（platform + fe，4 张；合计 **1.75 人日**）

| 卡 | 内容 | 源文件 | 验收 | 预算 |
|---|---|---|---|---|
| **M8-7a** | 内容契约 v6：`category?` | `src/content.config.ts`、`scripts/lint-frontmatter.mjs` | 复用 `series` 的 kebab 正则（≤24）；缺省文章完全不受影响；lint 只在存在时校验 | 0.5 |
| **M8-7b** | `/categories/` 索引（zh + en） | `src/pages/categories/index.astro`、`src/pages/en/categories/index.astro`、`src/styles/pages/tags.css` | 0 分类 → **不生成路由**（构建期判断）；>0 则按计数排序；空态不渲染壳 | 0.5 |
| **M8-7c** | `/categories/<slug>/` 单页 + sitemap | `src/pages/categories/[category].astro`、`src/pages/en/categories/[category].astro`、`src/utils/sitemap.ts`（或等价） | 未知 slug → 404；文章卡复用现有列表组件；sitemap 只收真实分类 | 0.5 |
| **M8-7d** | 入口与徽章：导航可选入口 + 文章页分类徽章 | `src/config/ui.ts`、`src/components/Article/*`（徽章位置按 DESIGN 现有 badge 组件）、`packages/ui` 消费位不改 | 无分类时不渲染徽章；`aria-current` 正确；e2e 一条 | 0.25 |

依赖：7a → 7b/7c → 7d。**M8-7 是可选卡**：`category?` 全缺省时等于 M8 未做该项，出口按「未启用」记。

---

## 6. 占位卡替换关系

| 占位卡 | 处理 |
|---|---|
| `t_c166bd51`（M8-1） | 保留为父（M8-1a/b/c 挂它；M8-6 地基也挂它，D-0154） |
| `t_f82ac920`（M8-2） | operator 关闭（3 页卡已 done） |
| `t_1971e0f8`（M8-3） | operator 关闭，替代 = M8-3a/b/c |
| `t_b32701ae`（M8-4） | **保留 todo**（blocked 门禁，§4） |
| `t_58ba8fe6`（M8-5） | operator 关闭，替代 = M8-5a/b/c |
| `t_3e96f36a`（M8-6） | operator 关闭，替代 = 27 号文档的 7 张（D-0154 已记录） |
| `t_1641cae3`（M8-7） | operator 关闭，替代 = M8-7a/b/c/d |
| `t_9079ba85`（M8-0 音频门禁） | 保持 blocked，解除条件见 D-0153 |

---

## 7. 预算与差额（诚实计账）

| 里程碑 | plan | 本卡 | 差 | 出处 |
|---|---:|---:|---:|---|
| M8-1 | 2.0 | 1.0 | −1.0 | 加法契约（7 个字段 + 1 个 `kind?`）是机械活；原估按「整体替换 schema」 |
| M8-2 | 5.0 | 0（已交付） | — | 3 页卡 done；返工风险留在两张既有收口卡 |
| M8-3 | 2.0 | 1.5 | −0.5 | 灯箱复用 fancybox（页面 0 行灯箱代码），不重写库 |
| M8-4 | 3–5 | 0（BLOCKED） | — | 无音频源，D-0153 |
| M8-5 | 3.0 | 1.5 | −1.5 | platform 半已建成（F5），只剩前端 + 校验 |
| M8-6 | 4.0 | 7.75 | +3.75 | FE 实测 62 h；批二需 PO 追加（D-0154） |
| M8-7 | 2.0 | 1.75 | −0.25 | 索引/单页复用现有列表组件 |
| **合计（不含 M8-4）** | **19–21** | **13.5**，含 M8-4 上界 **16.5–18.5** | | |

> 差额不靠压缩验收：M8-3 的 6 张 albums 基线、M8-5 的 6 张 `/friends/` 基线、M8-7 的门禁接线都**留在叶卡内**；operator 收口与全量基线按 D-0149 记在账外。

---

## 8. 风险 / 未决

- **R1 · `/categories/` 内容依赖**：`category?` 全缺省时该里程碑等于未启用，必须由 PO 决定是否回填 85 篇文章。未回填 → M8-7 只交付契约与「不生成」行为。
- **R2 · M8-2 分支未合**：技能页在 `main` 被 revert（`ef53ce2`），WIP 在 `m8-wip-20261110`；`main` 现在的三页不是 M8-2 的最终形态。合入与否影响 M8-6 地基卡复用与 `/devices/` `/skills/` 基线（§3 已按「未入」计）。**这是 M8 收口前必须由 operator 决定的一件事**。
- **R3 · 移动瀑布流**：plan §M8-3 写「移动瀑布流」，本卡落地为**移动单列**（`grid` 单列 + 比例锁），理由：瀑布流需要 JS 排版或 `column-*` 断行，会与「列表页 JS ≤28KB」和视觉基线稳定性冲突。若要真瀑布流，需 PO 在 M8-3a 前追加决定。
- **R4 · `relatedArticles` 参照**：文章在私有内容仓，门禁只能 WARN，不能 FAIL——已在 §2.3 明示，不要当成漏做。
- **R5 · 基线扩容的 CI 代价**：42 → 60 会让 `pages.visual` 每跑多 18 张/平台（约 +40% 时长）。若 CI 时长逼近上限，D-0149 的「批次末尾跑」仍适用，不得改成抽样。
