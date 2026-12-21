# 13 · 包边界审计（package audit 草案 v0.1）

> 依据：判定四问，对 zcblog-v2 现有组件与脚本逐项打分。
> 结论先行：**现在不拆包。** 先修跨层违规、建 workspace 骨架，再按“落地驱动”把纯原语迁进 `ui` 包；发布等第二个消费者出现。

---

## 1. 判定四问

一个模块只有四问全过，才值得成为一个独立 npm 包：

1. **有第二个消费者吗？**（demo 站、另一个站、别人的站；当前只有本站 → 全为 △）
2. **接口能稳定吗？**（输入输出不依赖本站 `config` / `data` / `content`）
3. **能独立测试吗？**（不 import 站点代码、不需要密钥/网络就能跑）
4. **生命周期独立吗？**（升级/换源频率与主题不同）

过不了的，先做**仓库内部模块**（边界 + 测试，但无发布成本）。

---

## 2. 关键发现：三处跨层耦合（拆包前先修）

先纠正一个措辞：这些不是“违反现有规则”——你仓库还没有原子分层规则；它们是**相对于拟引入的原子分层规则**的违规。按严重度排序：

| 文件 | 实际引用 | 问题 | 严重度 |
|---|---|---|---|
| `UI/Heatmap.astro:20` | `import { registerHeatmap } from "~/scripts/heatmap"` | UI 组件在客户端 `<script>` 里直接注册浏览器行为（DOM/事件/持久化），违反“原子/分子不拥有浏览器状态”的规则；行为与渲染混在一个组件里 | **高**（行为归属错层） |
| `UI/Search.astro:265-266` | `import "…/../../scripts/search-template.js"`（实际解析到 `src/scripts/search-template.js`，不是仓库根 `scripts/`） | 跨层相对引用（应走 `~/` 别名），且 UI 组件直接依赖独立客户端脚本；模板与组件内聚性差 | **中**（先改别名，再决定下沉） |
| `Article/PostCard.astro:3` | `import PostLayout from "~/layouts/PostLayout.astro"` | 组件层反向依赖 `layouts/` 目录；但 `PostLayout` 其实只是一个 `<div class="post-card content-box">` 包装器，命名让人误以为是页面骨架 | **低**（下沉包装器即可） |

修法（按顺序）：

1. **Heatmap**：组件只负责渲染 `data-posts`；`registerHeatmap` 的调用移到页面/布局的 client 脚本，或把 Heatmap 提升为 organism（允许拥有行为）。
2. **Search**：先改成 `~/scripts/search-template`；再把模板移进 `src/components/UI/search/` 或 `src/utils/`，让组件与模板同层。
3. **PostCard**：把 `PostLayout` 的 div 包装器下沉为 `UI/PostCardShell.astro`（或直接内联），`layouts/` 只留页面骨架。

**修复状态（2026-11-02，已执行）**：

- `Heatmap`：组件只渲染；`registerHeatmap()` 移到 `Pages/ArchivesContent.astro` 的 client script。
- `Search`：`src/scripts/search-template.js` 移到 `src/utils/search-template.js`，导入改为 `~/utils/search-template.js`。
- `PostCard` / `TagsPostCard`：改用 `UI/PostCardShell.astro`；`layouts/PostLayout.astro` 保留为兼容壳（内部转调 PostCardShell）。
- 验证：`astro build` 407 页通过；Playwright 实测 `/archives/` 热力图渲染（3 个子节点、21KB DOM）、`/blog/1/` 9 张卡片均带 `post-card content-box`、搜索弹窗可打开；控制台 0 error、0 failed request。
- 顺带：修掉 `astro check` 的 4 个既有类型错误（Toc 闭包窄化 ×2、FilterControls `img.src` ×1、Posts 与 content schema 类型漂移 ×1），现 **0 error / 6 hints**。

---

## 3. UI 组件矩阵（`src/components/UI`）

判定符号：✅ 拆（内部 ui 包） · 🔧 解耦后再拆 · ⛔ 留主题（数据/配置绑定） · ❓ 太小/待定

| 组件 | 依赖形态 | Q2 接口 | Q3 测试 | Q4 生命周期 | 判定 |
|---|---|---|---|---|---|
| Badge | 零依赖 | ✅ | ✅ | ✅ | ✅ |
| Button | 零依赖 | ✅ | ✅ | ✅ | ✅ |
| EmptyState | 零依赖 | ✅ | ✅ | ✅ | ✅ |
| PageHeader | 零依赖 | ✅ | ✅ | ✅ | ✅ |
| TypewriterText | 零依赖 | ✅ | ✅ | ✅ | ✅ |
| Card | astro / assets | ✅ | ✅ | ✅ | ✅ |
| Archive | 零依赖 | ✅ | ✅ | ✅ | ✅ |
| Pagination | Icons/DynamicIcon | ✅ | ✅ | ✅ | ✅ |
| QrCard | Icons + assets | ✅ | ✅ | ✅ | ✅ |
| CardGrid | Card + image-map | ✅ | ✅ | ✅ | ✅ |
| FriendPill | assets | ✅ | ✅ | ✅ | ✅ |
| DonatorsList | Icons + assets | ✅ | ✅ | ✅ | ✅ |
| Author | assets + Icons + `~/config` | ✗ | ✗ | ✅ | 🔧（去 config） |
| Notice | `~/config` + i18n | ✗ | △ | ✅ | 🔧（config 改 props） |
| Watermark | `~/config` | ✗ | ✅ | ✅ | 🔧（config 改 props） |
| WalineComment | `~/config` + `@waline/client` | ✗ | △ | ✅ | 🔧（进 comments 包） |
| Search | scripts + i18n + lifecycle | ✗ | ✗ | ✅ | 🔧（先修跨层，进 search 包） |
| Heatmap | `~/scripts/heatmap` | ✗ | ✗ | △ | 🔧（先修跨层） |
| Donate | `~/config` + i18n | ✗ | ✗ | △ | ⛔（支付/二维码，站点专属） |
| EssayItem | image-map | ✅ | △ | △ | ⛔（说说数据实体） |
| FriendCard | image-map | ✅ | △ | △ | ⛔（友链数据实体） |
| Hitokoto | page-lifecycle | △ | ✗ | △ | ⛔（一言，站点专属） |
| ServiceCard | Badge + `~/config/services` | ✗ | △ | △ | ⛔（服务数据实体） |

> **D-0101 补充**：友链 / 随笔 / 赞助作为**产品内置页**，页面布局与空态进主题；但 `Donate` 的支付账号/二维码、`FriendCard`/`EssayItem` 的数据仍由站点 config 或数据适配器注入，不把 marxchou 的私有数据打进通用包。`Donate` 仍不拆为通用 UI 包，页面由主题提供。

---

## 4. 脚本矩阵（`scripts/`）

| 脚本 | Q2 接口 | Q3 测试 | Q4 生命周期 | 判定 |
|---|---|---|---|---|
| fetch-bangumi / douban / talks / friends / popular / site-stats | △（绑 API 与密钥） | ✗（需网络/密钥） | ✅ | 🔧（connector 包，凭据移到 env） |
| normalize-frontmatter | △（绑本站 schema） | ✅ | ✅ | 🔧（半通用，可拆但先留着） |
| pagefind | ✅ | △ | ✅ | 🔧（并入 search 包） |
| indexnow-submit | ✅ | ✅ | ✅ | ✅（通用 SEO CLI，但太小，可后置） |
| new-post | △（站点 scaffold） | △ | ✅ | ⛔（并入未来内容 CLI） |
| compute-sri | ✅ | ✅ | ✅ | ❓（通用但太碎，先留内部） |
| generate-icons | ✗ | △ | △ | ⛔（站点专属） |
| verify-build / verify-data / gates | ✗ | ✅ | ✅ | ⛔（QA 工具，归属测试岗，不是功能包） |
| snapshot-theme | ✗ | △ | △ | ⛔（站点专属） |
| link-check / check-personalization | ✗ | ✅ | △ | ⛔（站点专属巡检） |

---

## 5. 目标包草图（内部 workspace，先不发布）

```
packages/
  tokens/     # 设计 token（CSS 变量，当前散落在 styles/ 里，需先归集）
  ui/         # 12 个 ✅ 原语 + 后续原子（Button/Card/Badge/Pagination/QrCard/...）
  comments/   # Waline 封装（🔧 解耦 config 后）
  search/     # Pagefind 胶水 + Search 组件（先修跨层）
  og-image/   # satori OG 生成（src/integrations/og-image.ts，本审计唯一“别人真会用”的）
  connectors/ # bangumi/douban/talks/friends 等（凭据 env 化后）
  theme/      # 主题本体（最后）
apps/
  blog/       # 本站（唯一消费者）
  demo/       # 空站夹具，跑包模式冒烟
```

**本审计的结论里，`og-image` 是最接近“第二消费者”的包**——OG 图生成是通用需求、接口干净、无数据耦合，适合第一个抽出来验证整个 workspace 流程。

---

## 6. 行动顺序

1. **修三处跨层耦合**（§2，按严重度）：Heatmap 行为下沉 → Search 模板同层 → PostCard 包装器下沉。这是拆包的前置门槛，但不是“必须一次做完”的阻塞项。
2. **建 pnpm workspace**：空包骨架 + `apps/blog` + `apps/demo`，先把 `og-image` 抽进去当试点，验证 monorepo 流程（版本、CI、双模式冒烟）。
3. **归集 tokens**：把 styles 里散落的 CSS 变量收敛成 `packages/tokens`，UI 包依赖它。
4. **落地驱动迁移**：12 个 ✅ 原语逐个迁进 `ui`，迁移一个、网页用一个、补一个测试，不批量搬。
5. **发布**：等 demo 站（第二个消费者）跑通包模式，再谈 npm 公开；在此之前全部 `private: true`。

---

## 7. 归属

- 本文件 owner：**平台岗**（schema / 连接器 / 打包）。
- 修改需在 `decision-log.md` 记一条（建议 D-0099：包边界与 monorepo 结构）。
- 跨层违规清单（§2）同步给前端岗，作为 M1 原子化重构的第一批任务。
