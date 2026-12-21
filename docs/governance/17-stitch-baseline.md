# 17 · Stitch 视觉基线审计（M1 输入）

> 来源：`/Users/chowcong/Downloads/stitch_blog_ui_ux_redesign`（已复制到 `blog2.0/_design/stitch-baseline/`）
> 产出：33 个 screen（桌面页 / 移动页 / modal-sheet / 设计规范页）+ `marx_s_blog_vanilla_css_v1.2.0.md`
> 结论：**作为 M1 的视觉基本线（v1.1）**；不按它的 vanilla CSS 架构重写代码。

---

## 1. 清单

| 类别 | 代表 screen | 用途 |
|---|---|---|
| 桌面页 | `marx_s_blog_2`（首页）、`marx_s_blog_archives_tags_1`、`marx_s_blog_albums`、`marx_s_blog_friends_rss_hub_1`、`marx_s_blog_talks_blinko_1` | 布局、卡片、导航、侧栏 |
| 移动页 | `marx_s_blog_mobile_home`、`mobile_article_detail`、`mobile_albums_gallery`、`mobile_culture_hub` | 单列、底栏、触控尺寸 |
| 状态页 | `marx_s_blog_404_2`、`marx_s_blog_dark_mode` | CLI 终端、深浅色规范 |
| 弹层 | `fancybox`、`pagefind_k_spotlight_1`、`share_satori_poster_modal`、`encrypted_post_unlock_modal/sheet`、`github_friend_link_*` | M2 的 modal/sheet 组件 |
| 规范 | `marx_s_blog_vanilla_css_v1.2.0.md` | token 表、组件 CSS、双主题、零 FOUC |

M1 只取前三类；弹层留到 M2（加密解锁延到付费功能立项，见 D-0101），不进入 12 atoms。

---

## 2. 视觉读取

**Craft Editorial Indie**：暖纸底、松烟墨字、赤陶强调、Newsreader 衬线标题、DM Sans 正文、JetBrains Mono 技术元数据；1px 微边框 + 轻阴影；留白充分；不用纯黑纯白。

关键值：

| 维度 | Stitch | 现站 v1.0 |
|---|---|---|
| 页面底（浅） | `#FDF9F2` | `#FBF8F4` |
| 卡片（浅） | `#FFFFFF` | `#FFFCF8` |
| 次级面（浅） | `#F7F3EC` | `#F3EEE7` |
| 页面底（深） | `#121316` | `#1C1917` |
| 卡片（深） | `#1A1C22` | `#262220` |
| 强调（浅/深） | `#C84B31` / `#E05D43` | `#C2413B` / `#E8736A` |
| 标题字体 | Newsreader | DM Serif Display |
| 字号 | 12–56（9 档） | 12–36（8 档） |
| 容器 / 文章 | 1200 / 780 | 1440 / 860 |
| 圆角 | 4/6/8/12/16/9999 | 2/4/8/12/9999 |
| 代码底 | `#F7F3EC` / `#22252C` | `#ECE4D9` / `#403930` |

---

## 3. 采纳 / 不采纳

### 采纳

1. **Palette 与双主题**：Warm Paper / Obsidian Night，含赤陶夜间提亮。
2. **字体角色**：Newsreader（标题）/ DM Sans（正文）/ JetBrains Mono（代码、元数据）。
3. **字号阶梯**：补 44/56，3xl 32，4xl 44。
4. **圆角与阴影**：4–16px；四档暖灰阴影。
5. **容器**：1200 页面 / 780 文章；3 列画廊 24px gap。
6. **组件模式**：卡片 1px 边框 + 轻阴影；胶囊标签；双栏 280px 粘性侧栏；移动底栏 4 项；404 CLI 终端。
7. **零 FOUC**：内联主题判断 + `data-theme` + CSS variables。
8. **原生 CSS 架构**：移除 Tailwind，保留 Astro + CSS variables + `src/styles/` 分模块；token 仍编译成 `tokens.css`。静态审计显示现仓 `@apply` 为 0、无 Tailwind 工具类，因此这是清理而不是 400 页重写。

### 不采纳

1. **Tailwind CDN 原型**：`code.html` 是 Stitch 的 CDN 单页，不直接进仓库；只取视觉值。
2. **个人化内容**：Stitch 的示例文案、头像、照片、友链、统计数字不复制；只借结构。
3. **33 个 screen 全做**：M1 只做 12 atoms + 核心页面模式；弹层、分享海报、加密解锁留到 M2/M3。
4. **Stitch 的对比度声明**：手册里的 AAA 数字不能直接信；新值必须用脚本重算（尤其深色按钮白字）。

---

## 4. 与 `docs/DESIGN.md` v1.0 的冲突

现有 v1.0 是「**零漂移**」契约：18 个 neutral 值全部来自现站，M1 不换皮肤。Stitch 是**视觉刷新**，两者不能同时成立。

处理：

1. 保留 v1.0 的**结构**：语义 token 名称（`--color-bg-canvas` 等）、52 键集合、组件层级、四道 token 门禁、验收清单。
2. 新增 **v1.1 Stitch delta**：只替换值（palette / font / scale / radius / container / shadow），不重命名 key。
3. 冲突处以 v1.1 为准；v1.0 的对比度证据表标记「v1.0 旧值，v1.1 重算」。
4. `tokens.json` 用 Stitch 值；`tokens.css` 仍由 M1-2 生成。
5. 不把 `.claude/DESIGN.md` 当第二真源；它仍是 v1 皮肤存档。

---

## 5. 影响面

| 层 | 影响 |
|---|---|
| Token | palette/语义值、字体、字号、圆角、容器、阴影 |
| 组件 | 12 atoms 的视觉基线；卡片/按钮/标签/输入全部按新 radius/padding |
| 页面 | 首页、文章、相册、归档、404 的布局与字体；M1 只做实验页，不改生产页 |
| 性能 | Newsreader 字体文件增加；需子集化并量 LCP；CSS 体积变化小 |
| 测试 | 视觉基线按 3 视口 × light/dark 重建；旧截图全部失效 |
| 文档 | DESIGN.md v1.1、tokens.json、M1-3 组件规格 |

---

## 6. M1 开工顺序

1. **M1-1b（本文件）**：Stitch 审计 + v1.1 delta；由 `blog-design` 在现有 DESIGN.md 上加一节，不重写全文。
2. **M1-2**：`tokens.json` 用 Stitch 值；`build-tokens.mjs` 生成 `tokens.css`；跑对比度脚本，修正不达标的组合。
3. **M1-3**：12 atoms 按新 token 实现；`/design/atoms` 实验页。
4. **M1-4**：视觉基线 3 视口 × 双主题；旧基线作废。
5. **M1-5**：a11y/性能/视觉门禁 + PO 视觉签字。

---

## 7. 待定

1. Newsreader 自托管子集（latin/latin-ext）与中文回退；LCP 预算。
2. 容器从 1440/860 收到 1200/780 的全站回归范围；M1 只影响实验页，M2 才动生产页。
3. 移动底栏 4 项与现有顶部菜单的合并；避免双导航。
4. 主题 localStorage key：`zcblog-theme`（新）或 `marx-theme`（迁移）。
5. 深色主按钮文字：`#FFFFFF` 在 `#E05D43` 上可能 <4.5；若不足，改用 `#121316`（需脚本验证）。
