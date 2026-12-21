# M2-2 · P-01 首页定稿 — PO 选版材料（人工 gate）

> 卡：`t_d8abb8a1` · 执行：`blog-fe` · 2026-11-04
> 计划：`19-m2-plan.md` §3 M2-2（「3 套版式选 1」）
> 状态：**PO 已选 A（2026-11-04），M2-2 开工**

---

## 1. 先说一个口径问题：Stitch 里只有 1 套首页

计划的「3 套首页里选 1 套」在基线目录里**不成立**。逐份核 `_design/stitch-baseline/*/code.html` 的 h1–h3 与区块：

| 目录 | 实际页面 | 判定 | 依据（code.html 标题层级） |
|---|---|---|---|
| `marx_s_blog_1` | **文章详情页**（暗色长文 + TOC 侧栏） | ❌ 不是首页 | 为什么把博客当产品养 / 零 CSS 依赖的架构抉择 / 批次开发工作流模型… |
| `marx_s_blog_2` | **首页**（浅色双栏） | ✅ 唯一首页 screen | 最近文章 / 近期光影 / 近期热门 / 文化生活 / 朋友连接 |
| `marx_s_blog_3` | **书影音聚合页**（`/culture/`） | ❌ 不是首页 | 连载追更中 / 文化生活打卡热力图 / 保持同频… |
| `marx_s_blog_mobile_home` | **移动端首页** | ✅ 同一版式的移动断点 | 最近文章 / 最新随笔 / 近期快门 + 底栏 |

交叉验证：34 个 screen 里含「最近文章」区块的只有 `marx_s_blog_2` 与 `marx_s_blog_mobile_home` 两份；`17-stitch-baseline.md` §1 也把 `marx_s_blog_2` 标为「（首页）」。

→ 这与 M2-1 遇到的情况同类（计划里的计数与实测不符，见 `t_1d4d4d4d` 的 measurement_corrections）。**M2-2 的选版无法在 3 套里做，只能在「Stitch 首页版式」与「现站单栏顺序」之间做**。

对照图：`po-pick-candidates.png`（4 联，标签即为上表判定）。

---

## 2. 两个现实选项

### 选项 A（推荐）— 采用 `marx_s_blog_2` 的双栏版式

桌面 `lg` 断点 8/4 两栏，移动单栏：

```
[ Hero：站点标题(h1) + tagline + 统计 + 作者卡 + 快捷入口 ]   ← 现 HeroMasthead + Author 合成一块
┌──────────────────────── 8 栏 ─────────────┐┌──── 4 栏 ────┐
│ 最近文章（1 featured 大卡 + 竖排列表）      ││ 近期热门 TOP5 │
│ 近期光影（4 列照片网格）                    ││ 文化生活(书影) │
│ 最新随笔（Blinko）                          ││ 朋友连接      │
└───────────────────────────────────────────┘└──────────────┘
```

- 依据：`marx_s_blog_2` 的 `lg:col-span-8` / `lg:col-span-4`；Talk 的位置取 `mobile_home`（hero → 文章 → 随笔 → 照片）。
- 不新增 section 类型：现有版面全覆盖（`Index/` 7 个组件 + `TypewriterText` + `Author`），只是重排 + 分栏。
- 代价：桌面信息密度上升，首屏要放 featured 大卡（LCP 元素），D-0095 的 3.2s 门禁要盯。

### 选项 B — 保持现站单栏顺序，只做 token / atom 化

`Hero → Typewriter → Author → Talk → Posts → Popular → Friends → Photos → Media×2` 顺序不动，只把硬编码值换成 token、把卡片换成 M1 atoms。

- 依据：不引入版式变更，回归风险最低；`verify-surface-tokens` 的页面命中数不变。
- 代价：等于放弃 P-01 的「定稿」含义；首页与 Stitch 基线脱钩，M2-3/M2-4 的版式节奏没有统一样本可抄。

### 选项 C — 你指定别的 screen

若你认为首页应该是 `marx_s_blog_3`（culture 聚合）或别的组合，请指出来源目录；这会同时修改 `18-stitch-coverage.md` §1 的页面映射（该文件不在本卡边界，需另开卡）。**「拼第 4 套」在本卡明确不做。**

---

## 3. 两个选项共同的约束（已定，不需你决策）

- 不做第 4 套版式；不新增 Stitch 之外的 section 类型。
- 不动 `BaseHead` / SEO meta、不动 `BaseLayout`、不动 swup 配置（D-0084 / D-0092）。
- `HomeContent.astro` 只做「取数 + 传给 section」的模板壳 → 消解进 `src/pages/index.astro` 并在卡内删除（page-organism 债 -1）。
- Stitch 首页顶部那条「AI NOTICE」横幅**不在本卡范围**（属于站点级 layout，`BaseLayout` 禁改）。
- 新增样式只落 `src/styles/pages/home.css`，不改 `src/styles/home.css` 等共享文件。
- 页面级验收按 §3.0 八条跑（路由/单 h1/六组合无溢出/axe 双主题/键盘焦点环/reduced-motion/CLS ≤0.05/关闭态 0 请求），≥12 条 e2e。

---

## 4. 签字区

> **一句话结论**（填完即视为签署，`blog-fe` 据此写入 `decision-log.md`）：
>
> 选版：☑ A `marx_s_blog_2` 8/4 双栏　☐ B 现站单栏
>
> 结论：采用 A，桌面 8/4 双栏（左：最近文章 / 近期光影 / 最新随笔；右：近期热门 / 文化生活 / 朋友连接），移动单栏；不拼第 4 套。
>
> PO：用户（对话确认）　日期：2026-11-04
>
> 记录：`decision-log.md` **D-0110**（D-0109 已被 M2-1 实测订正占用）。
