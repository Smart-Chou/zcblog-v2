# 25 · Stitch v2 视觉改版与功能补齐计划（v0.1 草案）

> **输入**：Google Stitch 新稿 `~/Downloads/stitch_blog_ui_ux_redesign/`（53 个 `screen.png` + 53 份 `code.html` + `craft_editorial_indie/DESIGN.md` + `marx_s_blog_json.md` + `marx_s_blog_vanilla_css_v1.2.0.md`）
> **代码基线**：`zcblog-v2` `main` @ `d36f3e8`；M5 已完成（M5-8a 仍等 npm 封禁解除）
> **状态**：**只做计划，不改代码、不建卡**。先解决 §8 的选择题，再拆实施卡。
> **原则**：53 张图不是 53 个页面；按页面模式 / 弹层组拆，不按 screen 文件拆。生产站仍不切换（D-0125）。

---

## 0. 先看结论

1. 53 张 screen 归并为 **26 个页面/弹层目标**：约 17 个已有路由或组件，9 个是新增状态/能力。大部分工作是**视觉重构和交互补齐**，不是从零建站。
2. 新稿与现有设计契约有 **3 处硬冲突**（底色、强调色、内容宽度）。不先拍板，直接开工会让全站 token、对比度和 M5-11 视觉基线一起返工。
3. 真正的新功能集中在阅读层：**分享海报、金句卡、划线批注、阅读 HUD、手势/键盘速查、TOC 抽屉、评论抽屉、全局悬浮播放器、友链 RSS 聚合、GitHub 友链申请弹层**。
4. Shirone 的“功能数量”大部分已经补齐；真正还剩的实质缺口是 **categories 分类页、单/双栏可配置、背景/纹理偏好、HCT 动态取色、评论 provider 抽象**。其中 HCT 与多评论 provider 不建议进第一版。
5. 推荐分三期：**M6 视觉地基与核心页 → M7 阅读体验与弹层 → M8 内容页、数据契约与 Shirone parity**。M6+M7 约 **28–29 人日**；再加 M8 的内容页与数据契约约 **48–50 人日**；HCT、双栏、纹理、多评论 provider 另加约 **9–12 人日**。按现有 WIP=1 节奏约 8–10 周（并行 QA 可压缩）。

---

## 1. 输入拆解

### 1.1 设计稿分组

| 组 | 代表 screen | 页面目标 |
|---|---|---|
| 首页 | `marx_s_blog_2`、`mobile_home` | `/` |
| 文章详情 | `marx_s_blog_1`、`mobile_article_detail`、`toc`、`slide_over_toc_sheet` | `/article/*` |
| 归档 / 标签 | `archives_tags_1/2` | `/archives/`、`/tags/` |
| 相册 / 灯箱 | `albums`、`mobile_albums_gallery`、`fancybox` | `/albums/` |
| 书影音 | `marx_s_blog_3`、`mobile_culture_hub` | `/culture/` |
| 项目 | `projects_showcase_1/2` | `/projects/` |
| 技能 | `skills_matrix`、`skills_tech_stack_matrix` | `/skills/` |
| 设备 | `devices_gear_setup_1/2` | `/devices/` |
| 游戏 | `gaming_hub_1/2` | `/games/` |
| 音乐 | `floating_music_player_1/2/3` | `/music/` + 全站悬浮播放器 |
| 友链 | `friends_rss_hub_1/2`、`github_friend_link_*` | `/friends/` |
| 随笔 | `talks_blinko_1/2` | `/talks/` |
| 赞助 | `donate_supporters_1/2` | `/donate/` |
| 系列 | `series_collections_1/2` | `/series/`、`/series/<slug>/` |
| 404 | `404_1/2` | `/404` |
| 分享 / 海报 | `article_share_satori_poster_modal`、`share_satori_sheet` | 文章页弹层 |
| 金句卡 | `quote_card_drawer` | 文章页抽屉 |
| 划线批注 | `highlight_annotation` | 文章页阅读模式 |
| 阅读手势 / HUD | `reading_gestures_hud`、`gesture_cheatsheet_sheet` | 移动文章页 |
| 键盘速查 | `keyboard_cheatsheet_modal` | 全站弹层 |
| 搜索 | `pagefind_k_spotlight_1/2` | 全站搜索 |
| 评论 | `waline_comments_drawer` | 文章页抽屉 |
| 加密解锁 | `encrypted_post_unlock_modal/sheet` | 文章内加密块 |
| 跳转守卫 | `redirect_guard`、`redirect_guard_modal` | `/redirect/` + 外链拦截 |
| 暗色规范 | `dark_mode` | 全站 token 对照 |

### 1.2 设计值冲突（必须先解决）

| 项 | 新 `DESIGN.md` | `vanilla_css_v1.2.0.md` / 现行 token | 影响 |
|---|---|---|---|
| 页面底色 | `#FBF7F0`（正文叙述） | `#FDF9F2`（token 值） | 全站底色、视觉基线、对比度 |
| 主强调色 | `#A6331B` / `primary-container #C84B31` | `#C84B31`；暗色 `#E05D43` | 按钮、链接、标签、焦点环 |
| 内容宽度 | 文章 880 / 仪表盘 1140 | 文章 780 / 容器 1200 | 阅读行长、首页栅格、所有截图 |
| 字体 | Newsreader + DM Sans + JetBrains Mono | 已是同一组 | 无冲突，仅需确认字体子集 |

**建议**：把 `#FDF9F2` / `#C84B31` / `780` 视为**现行品牌值**，新稿的 `#A6331B` / `#FBF7F0` / `880` 作为 A/B 实验值；先做一页 token 对照截图，PO 选定后再全站铺开。不要在同一个 PR 里边改颜色边改布局。

---

## 2. 现状与差距

### 2.1 已有，不重做

- 设计 token / tokens.css / 原生 CSS 分层；Newsreader + DM Sans + JetBrains Mono
- Astro + swup 导航、Pagefind 搜索、RSS / sitemap、暗色模式
- 文章 TOC（当前是页内目录，不是抽屉）、相关文章、分享链接与微信二维码、版权、面包屑
- 加密文章块（当前是内联表单，不是 modal/sheet）
- Fancybox 灯箱（当前已有，缺缩略图导航条与相邻预加载）
- `/archives/` 创作热力图 + 年份归档、`/tags/` 标签云与标签详情
- `/projects/`、`/skills/`、`/devices/`、`/games/`、`/timeline/`、`/music/`、`/culture/`、`/friends/`、`/talks/`、`/donate/`、`/series/` 路由与数据文件
- Waline 评论（懒加载）、公告、热门、作者卡、Umami 统计
- 10 个 UI locale 的模板路由；正文仍按 zh/en 内容双语管理（这是产品边界，不是缺口）

### 2.2 需要重构外观，不新增业务

| 目标 | 现状 | 新稿要求 |
|---|---|---|
| 首页 | 单栏 editorial + 最近文章 / 照片 / 随笔 / 热门 / 友链 | 双栏编辑台 + 作者状态 + Memos / Media widgets + 更明确的区块层级 |
| 文章详情 | 页内 TOC、分享链接、Waline 折叠 | 更宽的阅读版式、抽屉式 TOC / 评论、阅读 HUD、海报入口 |
| 归档 / 标签 | 热力图 + 年份 + 标签云 | 保留数据，重做 KPI 行、标签图谱、双栏时间轴 |
| 相册 | 网格 + Fancybox | 3 列 flush 网格、移动瀑布流、缩略图导航、相邻图预加载 |
| 项目 / 设备 / 技能 / 游戏 / 文化 / 随笔 / 赞助 / 系列 | 已有页面和真实数据 | 重做卡片、KPI、筛选、空态与移动布局 |
| 404 / 跳转 | 现有 404 与 `/redirect/` 页面 | 两套 404 叙事、外链守卫 modal |

### 2.3 真正的新增能力

| 能力 | 设计稿 | 当前 | 建议优先级 |
|---|---|---|---|
| 分享海报（Satori） | `article_share_satori_poster_modal` / `share_satori_sheet` | 仅平台链接 + 微信二维码 | P0 |
| 金句卡 | `quote_card_drawer` | 无 | P1 |
| 划线批注 / 精读模式 | `highlight_annotation` | 无 | P1（先本地） |
| 阅读 HUD / 手势 | `reading_gestures_hud`、`gesture_cheatsheet_sheet` | 无 | P1 |
| 键盘速查 | `keyboard_cheatsheet_modal` | 无 | P1 |
| TOC 抽屉 | `slide_over_toc_sheet` | 页内 TOC | P1 |
| 评论抽屉 | `waline_comments_drawer` | 页内折叠 | P1 |
| 友链 RSS 聚合 | `friends_rss_hub_1/2` | 友链卡片，无聚合 | P1 |
| GitHub 友链申请弹层 | `github_friend_link_*` | 外链 issue 模板 | P1 |
| 全局悬浮音乐播放器 | `floating_music_player_1/2/3` | `/music/` 页内播放器，无音频源 | P2（依赖音频与 CSP） |
| 搜索 spotlight 2 版 | `pagefind_k_spotlight_1/2` | 已有 Pagefind 弹层 | P1（只做视觉/键盘） |
| 外链跳转守卫 | `redirect_guard_modal` | `/redirect/` 页面 | P1 |
| 加密解锁 modal/sheet | `encrypted_post_unlock_*` | 内联表单 | P1（壳层重做） |
| 移动端专属版式 | 4 个 mobile screen | 响应式已存在 | P1（逐页验收） |

### 2.4 Shirone parity 剩余缺口

| Shirone 能力 | 现状 | 结论 |
|---|---|---|
| 动态 HCT 调色 / 访客显示偏好 | 无；只有亮/暗 | P2，先不做；会把 CSS 变量与视觉基线全部复杂化 |
| 单栏 / 双栏可配置 | 单栏 + 可选文档侧栏 | P2；需要 BaseLayout 结构改造 |
| banner / solid 背景 / 纹理 | 无 | P2；可作为主题配置，先不做 |
| categories 分类页 | 只有 tags；内容 schema 无 category | P1；新增**可选** `category`，不破坏 400+ 篇文章 |
| 评论多 provider（Twikoo / Giscus） | 仅 Waline | P2；用户当前只用 Waline，抽象收益低 |
| 10 语言 | UI 模板已有；正文 zh/en | 已满足产品边界，不做机器翻译 |
| MDX / 数学 / Mermaid / callout / 增强代码 / 图库 | 已有 | 不重做 |
| 加密 / 系列 / 相册 / 搜索 / RSS | 已有 | 只重做外观与交互 |
| npm 包模式 / AI skills | 有包与文档，非完整主题 npm | 不在本轮范围；产品化另立里程碑 |

---

## 3. 里程碑与卡链（建议）

> 以下只是计划，**尚未创建看板卡**。每张卡按 **一个路由/组件族 = 一张卡** 的垂直切片拆分：源文件 ≤4 个、净新增 ≤300 行、一条 e2e spec；共享文件先做“地基卡”，叶卡再并行。worker 只跑 targeted build + 本卡 spec + 截图，全量门禁/双平台基线由 operator/CI 批量跑（D-0149）。

### M6 · 视觉地基与核心页（约 14–15 人日）

| 卡 | 内容 | Owner | 预算 | 依赖 | 出口 |
|---|---|---|---:|---|---|
| **M6-0** | 设计契约对齐与方案选型 | blog-design / PO | 0.5 | 本文件 | 选定 token 值、每页主方案、移动版；产出 `25a-design-contract.md` |
| **M6-1** | token / 字体 / 卡片 / 外壳 / 浮动导航 | blog-fe | 3 | M6-0 | 全站 shell 与 atoms 视觉升级；亮暗 token 对比度全 PASS |
| **M6-2** | 首页编辑台 | blog-fe | 2.5 | M6-1 | 桌面 + 移动；6 区块不空壳；JS +0 |
| **M6-3** | 文章详情 + TOC 抽屉 | blog-fe | 3 | M6-1 | 正文、TOC、相关、版权、移动版；无 JS 可读 |
| **M6-4** | 归档 / 标签图谱 | blog-fe | 2 | M6-1 | 热力图/年份/标签云保留数据；移动折叠正确 |
| **M6-5a** | 404 单页视觉（404_1/404_2 二选一） | blog-fe | 0.5 | M6-1 | `/404.html` 无 JS；1440/1024/390 截图；≤3 源文件（D-0149） |
| **M6-5b** | 跳转守卫单页视觉 | blog-fe | 0.5 | M6-5a（仅串行排序） | `/redirect/` 协议不变；倒计时/黑名单/降级路径通过；≤3 源文件 |
| **M6-6a** | 核心页视觉基线（macOS） | blog-qa | 0.5 | M6-2–M6-5b | home / article / archives / 404 各 2 主题 × 3 视口 |
| **M6-6b** | 404 Linux 基线 + CI visual 42 条 | blog-qa | 0.5 | M6-6a | 官方镜像 6 张；`pages.visual` 42 passed 两遍；`ci.yml` 36→42（D-0150 同批） |
| **M6-6c** | 内容页视觉基线（albums / culture / projects） | blog-qa | 0.5 | M6-2–M6-5b | 仅在对应页面有视觉改动时建卡；当前 18 张基线仍逐像素通过，暂不重刷 |

**M6 出口**：核心页 + `/404/` 视觉验收通过；`pages.visual` 矩阵为 7 页 × 2 主题 × 3 视口 = 42 张/平台；性能与 a11y 不回退。

### M7 · 阅读体验与弹层（约 14 人日）

| 卡 | 内容 | Owner | 预算 | 依赖 | 出口 |
|---|---|---|---:|---|---|
| **M7-1a** | 搜索 spotlight 视觉（Pagefind 行为保持） | blog-fe | 0.5 | M6 出口 | 桌面命令面板 / 移动窄版；首次交互加载；≤4 源文件（D-0149） |
| **M7-1b** | 搜索键盘/结果分组增强（仅当 1a 验收发现缺口） | blog-fe | 0.25 | M7-1a | ↑↓/Enter/Esc；结果标题可读；不另起弹层 |
| **M7-2a** | 移动评论抽屉（桌面保持内联） | blog-fe | 0.5 | M6-3 | Waline 懒加载；打开才请求；关闭恢复滚动；≤3 源文件 |
| **M7-2b** | 桌面 Waline 皮肤 a11y 收口（9 serious） | blog-fe | 0.5 | M7-2a | 全断点 token 覆盖 + 死上传隐藏；不碰抽屉结构 |
| **M7-3a** | 分享入口 + 微信 QR 弹层视觉（不接海报生成） | blog-fe | 0.5 | M6-3 | 保留 share.ts 行为；≤3 源文件；30 min 硬上限 |
| **M7-3b-1** | og-image 包 3:4 海报渲染变体（不接 UI） | blog-platform | 0.5 | M7-3a | 1200×1600；默认 OG 1200×630 不变；不发布 |
| **M7-3b-2** | 文章海报静态资产 + 构建接入 | blog-platform | 0.5 | M7-3b-1 | 生成每篇海报；不改浏览器 JS |
| **M7-3c** | 海报预览/下载 + 短链降级 | blog-fe | 0.5 | M7-3b-2 | 弹层接入生成图；复制失败有文案 |
| **M7-3d-1** | 金句卡 Canvas 渲染器 + 内部演示页（不接文章） | blog-fe | 0.5 | M7-3a | 1080×1440；分词断行；0 外部请求；3 源文件；30 min 硬上限 |
| **M7-3d-2** | 文章选中文字 → 金句卡弹层 | blog-fe | 0.5 | M7-3d-1 | 选区工具条 + dialog/sheet；动态加载渲染器；4 源文件；30 min 硬上限 |
| **M7-4a** | 批注数据层 + 高亮渲染基础（不接文章） | blog-fe | 0.5 | M7-3d-2 | 版本化 localStorage；偏移/重叠/损坏数据；演示页；4 源文件 |
| **M7-4b** | 文章选区高亮 + 批注工具条 | blog-fe | 0.5 | M7-4a | 选中→高亮→刷新恢复；不改文本；文章 JS ≤40 KB |
| **M7-4c** | 批注 HUD 列表 + 跳转/删除 | blog-fe | 0.5 | M7-4b | 桌面浮层/移动抽屉；删除同步；焦点回填 |
| **M7-5a** | 全站快捷键速查 dialog（? / Ctrl+/） | blog-fe | 0.5 | M7-4c | dialog 语义；输入框不抢键；reduced-motion；4 源文件 |
| **M7-5b** | 加密文本解锁 modal 视觉/a11y 收口 | blog-fe | 0.5 | M7-5a | 先探查现有 AES；无入口则 block，不新造 crypto |

**M7 出口**：所有新弹层关闭时零请求、零 DOM、零布局偏移；文章 JS 不突破 40KB；`dialog` 键盘与 reduced-motion 全过。

### M8 · 内容页、数据契约与 Shirone parity（约 19–21 人日）

| 卡 | 内容 | Owner | 预算 | 依赖 | 出口 |
|---|---|---|---:|---|---|
| **M8-0** | M8 契约对齐 + 拆卡（前置，不写视觉代码） | blog-platform | 0.5 | M7 出口 | 叶卡 ≤4 源文件/≤300 行/30 min；音频/CSP 前置确认 |
| **M8-1** | 实体 schema v2 + 迁移 | blog-platform | 2 | M8-0 | projects/devices/skills 增加可选字段；旧数据 0 丢失；门禁升级 |
| **M8-2** | 项目 / 设备 / 技能页 | blog-fe | 5 | M8-1 | 3 页重做；KPI、筛选、空态；真实数据不回退 |
| **M8-3** | 相册 / 灯箱升级 | blog-fe | 2 | M6-1 | 3 列 / 移动瀑布流；缩略图导航；相邻预加载 |
| **M8-4** | 全局悬浮音乐播放器 | blog-fe | 3–5 | 音频源 + CSP 批准 | 播放器在 `main` 外，swup 不中断；无源时整块隐藏 |
| **M8-5** | 友链 RSS + GitHub 申请 | blog-fe / platform | 3 | M8-1 | 构建期 RSS 快照、失败保留 last-known-good；申请走 issue 模板 |
| **M8-6** | 游戏 / 文化 / 随笔 / 赞助 / 系列 / 移动页 | blog-fe | 4 | M8-1 | 6 页视觉重做；移动 4 页验收 |
| **M8-7** | categories 分类（可选） | blog-platform | 2 | M8-1 | `category?` 可选字段；`/categories/` 有内容才生成 |

**M8 出口**：C 层 11 页视觉统一；数据契约 v2 门禁 PASS；demo 118 页不回归；新页面全部有 e2e/截图证据。

**M8 拆卡记录（M8-0 出口 · D-0160 · 详见 `28-m8-card-split.md`）**

- **叶卡 20 张**：M8-1 ×3（契约类型 / 门禁 E9–E11 / 真实回填）、M8-3 ×3（索引网格 / 详情网格 / 灯箱导航）、M8-5 ×3（友链页 / 快照渲染 / 申请弹层）、M8-6 ×7（D-0154 冻结，不重拆）、M8-7 ×4（`category?` / 索引 / 单页 / 徽章）。
- **M8-2 = 0 张新卡**（`t_bedb46d0` / `t_ac163da2` / `t_0edb8cfb` 已 done）；**M8-4 = 0 张新卡**（音频源=0、授权=0，D-0153 仍 BLOCKED；`default-src 'self'` 已覆盖 `media-src`，同源零 CSP 改动）。
- **数据契约 v2 = 只加可选字段**（Project 4 / Device 7 / Skill 6 + `EntityLink.kind?`，共 18 个键），两处减法：不加 `Device.yearPurchased`（与 `since` 重复）、不换 `links` 形状；`ENTITY_CONTRACT_VERSION` 1 → 2，旧数据 `dropped=0` 为硬断言。
- **M8 计价 16.5–18.5 人日**（M8-4 计 0）：M8-1 −1.0、M8-3 −0.5、M8-5 −1.5（platform 半已建成）、M8-7 −0.25、M8-6 +3.75（需 PO 追加批二）。
- **视觉基线增量 +18 张/平台**（`/devices/` `/skills/` `/friends/`），`pages.visual` 42 → 60，`ci.yml` 同批改；`/categories/` 无内容不产基线；`/music/` `/games/` `/talks/` `/donate/` `/series/` 不入矩阵。
- **收口前需 operator 决定**：`m8-wip-20261110` 分支是否合入 `main`（技能页已在 `main` 被 revert，三页现状 ≠ M8-2 最终形态）。

### M9 · 后续 parity（不进第一版也可）

| 项 | 预算 | 建议 |
|---|---:|---|
| 双栏 / banner / 纹理偏好 | 4 | 等 M8 稳定后再做 |
| HCT 动态取色 | 5–6 | 不建议第一版；会把 token 和视觉基线复杂度翻倍 |
| Twikoo / Giscus provider | 2–3 | 当前只用 Waline，除非要做通用主题 |
| 生产切换 | 需 PO 单独批准 | 仍按 D-0125 不切换 |

---

## 4. 数据契约方案（关键）

新稿的 `marx_s_blog_json.md` 是**富展示 schema 示例**，但现站已有真实 typed 数据、双语字段和门禁。建议**加法迁移**，不整体替换：

| 实体 | 现有 | 新增可选字段 | 迁移策略 |
|---|---|---|---|
| Project | `id/title/summary/status/started/stack/highlights/links/updated` | `category?`、`featured?`、`coverImage?`、`metrics?`、`links.github/demo/docs` | 现有条目保留；缺字段走旧版布局；新条目可用新字段 |
| Device | `id/name/category/status/specs[]/note/since/until/links/updated` | `model?`、`rating?`、`yearPurchased?`、`image?`、`affiliateLink?`、`featured?`、`specPairs?` | `specs[]` 保持兼容；`specPairs` 用于新键值表 |
| Skill | `name/level(四档)/since/note` | `percent?`、`years?`、`icon?`、`highlight?`、`relatedProjects?`、`relatedArticles?` | 四档不换成百分比；percent 仅作为展示辅助 |

- `ENTITY_CONTRACT_VERSION` 1 → 2；`scripts/gates/verify-entities.mjs` 同步；
- 旧数据全部通过；新增字段不填不报错；`dropped` 仍为 0；
- 若 PO 坚持采用 JSON 示例的字段名/结构，另开一次性迁移卡 + 映射层，不在视觉卡里做；
- 所有外部数据（RSS/音乐）都走“构建期快照 + 失败保留 last-known-good”，不在浏览器直连第三方。

---

## 5. 技术边界（先定，避免返工）

1. **分享海报**：复用 `@marxchou/dogeared-og-image` / Satori，在构建期生成；浏览器只加载生成好的图片。不要把 Satori 打进客户端 bundle。
2. **金句卡**：用户选中的文字是动态的，走 Canvas 2D 本地绘制；不依赖服务端，不新增第三方海报服务。
3. **划线批注**：第一版本地 `localStorage`（按文章 slug + 文本 fingerprint），支持导出 JSON；不做公开“精读流”，避免引入新的后端和审核面。
4. **TOC / 评论 / 搜索**：优先原生 `<dialog>` + 渐进增强；关闭时零请求；Waline 仍只在打开评论时加载。
5. **音乐播放器**：`<audio>` 放在 `BaseLayout`、swup `main` 容器之外，换页不断播；无 `audio` 数据时整个播放器不渲染。当前 CSP `default-src 'self'` 没有 `media-src`，接跨域音频前必须单独批准 CSP 变更。
6. **友链 RSS**：构建期抓取，写入 `src/data/friends-rss.json`，超时/失败使用上次快照；只渲染纯文本摘要，渲染前 sanitize。
7. **GitHub 友链申请**：弹层只做步骤与复制/打开 issue 模板；不在前端持有 GitHub token，不做自动合并。
8. **加密解锁**：复用现有 `remark-encrypted` / AES 逻辑，只换成 modal/sheet 壳；不把密码写进 URL、localStorage 或日志。

---

## 6. 质量门

- **视觉**：沿用 M5-11 的 6 页基线并扩到核心页 + 文章 + 4 个移动页；macOS 与 Linux 各自生成，不互相冒充；`maxDiffPixels: 0`（同平台）。
- **性能**：文章 JS ≤ 40KB、列表 ≤ 28KB、HTML p95 ≤ 150KB（以当前门禁为准）；新交互按需 `import()`；关闭态 0 请求。
- **a11y**：dialog 焦点陷阱/恢复、Esc、键盘可达、`aria-current`、reduced-motion；axe 0 critical/serious。
- **e2e**：每张卡至少一条真实浏览器路径；分享/评论/TOC 必须测“首页 → swup 进文章”和直接打开两种入口。
- **数据**：`gates:all`、`type-check`、`verify-entities`、demo 118 页装配全绿。
- **发布**：只发 demo / preview，生产站不切换；任何 registry/生产写操作仍需 PO 单独签字。

---

## 7. 明确不做 / 后置

- 不实现 53 个 screen 的所有变体；每页选 1 个主方案 + 移动版，其余作为设计参考。
- 不做 10 语言正文机器翻译；只保留现有 zh/en 内容与 10 locale UI 模板。
- 不做公开批注社区、评论审核后台、GitHub 自动合并服务。
- 不把 HCT 动态取色、双栏、纹理放进第一版；它们会改变 token 与全站布局，等 M8 稳定后单独立项。
- 不把 `/music/` 变成音乐平台；没有合法音频源与 CSP 批准前只做播放器壳。
- 不切换 `marxchou.com` 生产站（D-0125）。

---

## 8. 需要 PO 拍板的 6 件事（按推荐默认）

1. **设计值**：保留现行 `#FDF9F2` / `#C84B31` / 780 文章宽，还是采用新稿 `#A6331B` / `#FBF7F0` / 880？  
   **推荐**：保留现行品牌值，新稿只取布局与组件；先做一页 A/B 截图再决定。
2. **多方案**：每页选 1 个主方案（推荐），还是桌面/移动都按两套都上？
3. **数据 schema**：按 §4 做**加法字段**（推荐），还是整体替换成 `marx_s_blog_json.md` 的 JSON 结构？
4. **批注**：第一版本地保存（推荐），还是必须做公开精读流（需要后端与审核）？
5. **音乐**：先做“无音频源也安全隐藏”的播放器壳（推荐），还是等有音频源/CSP 批准后再做？
6. **Shirone parity**：第一版是否只做 categories，把 HCT / 双栏 / 纹理 / 多评论 provider 放到 M9？

---

## 9. 批准后的第一步

1. 把本文件 §8 的选择写成 decision-log（建议 D-0147 起）；
2. 建 **M6-0 设计契约对齐** 一张卡，不直接建 20 张；
3. 把 Stitch 设计稿复制到 `blog2.0/_design/stitch-v2/`（18MB，含 53 screen + code.html + 3 份规范），作为后续卡片的冻结输入；
4. M6-0 产出每页主方案截图对照 + token 对照页，PO 看过“气质对不对”后再开 M6-1。
