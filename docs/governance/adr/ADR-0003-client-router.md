# ADR-0003 · 移除 ClientRouter（View Transitions）

- 状态：**建议接受**（2026-10-30）— 待 G4 实测过渡效果后定稿
- 门：G3
- 关联：A6 单页 JS ≤100KB、`06-performance-budget.md`

## 背景

实测：**每一页**都加载 `ClientRouter.astro...js`，278KB raw / **98.5KB gz**。这是全站 JS 的主体——其余所有脚本加起来 **5.9KB**。

它带来的是：跨页 View Transitions 动画、滚动位置恢复。（**不是**预取——`astro.config.mjs` 的 `prefetch` 是独立配置。）

**PSI 实验室数据（2026-10-30）三项实证**（`docs/_data/psi-20261030.md`）：

| 指标 | 值 | 含义 |
|---|---|---|
| 传输体积 | 99.0 KiB | 与 gz 测量一致 |
| **未使用代码** | **85.6 KiB（86.5%）** | Lighthouse 唯一建议就是删它 |
| **强制重排** | **109ms** | 它是全站唯一的重排来源 |
| 长任务 | 74ms | TBT 20ms 的主要贡献者 |

> 换句话说：**这 99KB 里有 86KB 从未被执行过**。它不是「用了但重」，是「下载了不用」。

## 备选

| 方案 | 每页 JS(gz) | 体验 | 风险 |
|---|---|---|---|
| **A. 保留（现状）** | ~100KB | 页面切换有过渡动画 | 首屏 JS 是文本博客的 10 倍于必要值 |
| B. 移除 | ~6KB | 普通 MPA 导航（浏览器原生） | **要改 36 处事件钩子**（见下） |
| C. 只在列表页启用 | 列表 ~100KB / 文章 ~6KB | 混合 | 两套导航行为，用户感知不一致 |

**移除的真实成本（实测，纠正初稿）**：

- `astro:page-load` **28 处**、`astro:after-swap` **8 处**，分布在 20+ 个文件（`Toc.astro`、`WalineComment.astro`、`MermaidRenderer.astro`、`chart-renderer.ts`、`ToggleTheme.astro`、`Donate.astro`、`Bangumi/TabNav.astro` 等）
- 初稿写「BaseHead 里一行组件，加回来即可」——**那是加回，不是移除**。移除要把这 36 处钩子改回普通 DOM 初始化（`DOMContentLoaded` / 直接执行）

**关于预取（纠正）**：初稿把「失去预取」列为 B 的代价——**不成立**。`astro.config.mjs` 里 `prefetch: { defaultStrategy: 'hover' }` 是独立于 ClientRouter 的原生预取，移除路由不影响它。

## 决策

**B：移除。** 理由：这是一个以文字为主的博客，**98.5KB gz 的 JS 换取页面切换动画**是负收益；移动端 4G 下 98.5KB 约等于 0.4–0.8s 的解析执行时间，而首屏内容本来 0 JS 就能读。

**状态**：`建议接受，G4 实测后定稿`。这是 G3 唯一「决策已下但未验证」的一条——如果 G4 发现 36 处钩子改动引入了回归，退回 C 方案（只在列表页启用）。

## 后果

- A6 的 100KB 预算将变得**几乎免费满足**（实际 ~2KB）
- 失去 View Transitions 的视觉连续性——这是有意的取舍，记进 `decision-log`
- `astro-vtbot` 集成需要一并评估是否还需要（它依赖 View Transitions）

## 验证方式（G4）

1. 移除后跑 A12/A13 抽样页，确认 TOC 锚点、评论加载、代码块折叠、图表渲染、主题切换仍工作（这 5 项正好覆盖 36 处钩子）
2. 用 `perf-budget.py` 复测：文章页 JS 应从 104.4KB 降到 <15KB
3. 人工过 3 个页面：首页 → 文章 → 返回列表，检查滚动位置行为（MPA 下浏览器默认恢复滚动，通常比 ClientRouter 更可靠）

## 可逆性

**中**。不是「一行加回来」——加回组件只要一行，但**移除**要改 36 处钩子；反过来再启用以恢复过渡动画时，那 36 处改回 `astro:page-load` 也要重做一遍。真正的可逆点是 git revert。
