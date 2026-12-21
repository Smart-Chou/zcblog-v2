# 16 · M1 Brief：设计系统骨架

> 状态：M1 开工说明 · 2026-11-02
> 上游：`12-product-charter.md`（M0 PASS）、`04-architecture.md`、`06-performance-budget.md`、`13-package-boundaries.md`
> 原则：**M1 只做骨架，不做全站改版**。目标是让后面的 64 atoms、C 层页面、i18n 有统一的 token 和组件契约可依。

---

## 1. 目标

用 3 周建立一套**可编译、可检查、可回归**的设计系统骨架：

1. `DESIGN.md` 成为设计唯一真源（视觉叙事 + token + 组件规则 + 禁止项）。
2. Token 从 JSON 编译到 CSS variables，支持 light/dark，组件不再硬编码颜色/间距/圆角。
3. 12 个核心 atom 落地，带 props/slots/states/a11y 说明。
4. 一个设计实验页 `/design/atoms` 展示全部 atom 的所有状态。
5. Playwright 视觉基线 + axe 可访问性检查进入门禁。

**不做**：64 atoms 全量、页面改版、C 层展示页、10 locale、npm 打包。

---

## 2. 输入与约束

| 输入 | 用途 |
|---|---|
| `docs/04-architecture.md` | 分层与依赖方向 |
| `docs/06-performance-budget.md` | JS/CSS/LCP/CLS 预算 |
| `docs/13-package-boundaries.md` | 组件层级与包边界 |
| `docs/14-feature-parity.md` | M3E / 组件范围 |
| 现有 `src/styles/`、`src/components/UI/` | 现状与可复用件 |
| `_design/stitch-baseline/`（Stitch 33 screens + CSS manual v1.2.0） | **M1 视觉基本线**；palette / Newsreader / 1200·780 / 4–16px radius |
| Shirone 的 `DESIGN.md` / `atomic-structure.md` | 只借机制，不复制皮肤/文案 |

约束：

- Astro + 原生 CSS（CSS variables + `src/styles/` 分模块）；**不使用 Tailwind**；不引入 Svelte 5。
- 不新增运行时依赖；视觉回归用已有 Playwright。
- 文章页 JS gzip p95 保持 ≤ 40KB。
- 所有组件只消费语义 token，不直接写 palette/hex。
- 设计判断最终由 PO（用户）拍板；`blog-design` 给方案与证据。

---

## 3. 交付物

### 3.1 `DESIGN.md`（v1.0）

至少包含：

1. **视觉叙事**：这套设计是什么气质、服务什么内容、拒绝什么（二次元皮肤、玻璃拟态堆叠、无意义渐变）。
2. **原则**：内容优先、克制、可读性 > 装饰、深浅一致、动效服务于理解。
3. **Token 表**：颜色、字体、字号、行高、字重、间距、圆角、阴影、动效、断点、层级。
4. **组件层级**：atom → molecule → organism → page；允许的依赖方向。
5. **组件规格模板**：用途、props、slots、states、a11y、使用 token、禁止项。
6. **禁止项**：硬编码颜色、随意圆角、无标签图标按钮、只靠颜色表达状态、无限动画。
7. **变更流程**：token 改动 → 影响组件清单 → 截图基线 → QA。

### 3.2 Token schema

目录建议：

```
src/styles/tokens/
├── tokens.json          # 单一真源（palette + semantic）
├── build-tokens.mjs     # JSON → CSS variables
└── tokens.css           # 生成物，不手改
```

命名约定：

- 原始 palette：`--palette-neutral-900`、`--palette-accent-500`（只允许 tokens.css 使用）。
- 语义 token：`--color-bg-canvas`、`--color-fg-default`、`--color-border-subtle`、`--color-accent-solid`。
- 尺寸：`--space-1` … `--space-12`（4px 基准）、`--radius-sm/md/lg`、`--shadow-1/2`。
- 字体：`--font-sans`、`--font-serif`、`--text-xs/sm/base/lg/xl/2xl`、`--leading-tight/normal/relaxed`。
- 动效：`--duration-fast/base/slow`、`--ease-standard/emphasized`。
- 断点：`--bp-sm/md/lg/xl`（CSS 里仍用 media query，token 只做文档与 JS 读取）。

规则：

- 组件只能用语义 token；palette 只在 tokens.css 里出现。
- 深浅色通过 `[data-theme="dark"]` 覆盖语义 token，不复制组件样式。
- 生成物 `tokens.css` 进 git；构建时校验「tokens.json 改过但 tokens.css 没更新」即失败。

### 3.3 12 个核心 atom

| # | Atom | 最小规格 |
|---|---|---|
| 1 | Button | primary / secondary / ghost / danger；sm/md/lg；hover/active/disabled/loading；`aria-busy`；焦点环 |
| 2 | Link | inline / nav / external；focus-visible；外链标识不只靠颜色 |
| 3 | Tag | 静态/可移除；selected 状态；键盘可操作（可移除时） |
| 4 | Input | text/email/search；label、hint、error；disabled/readonly；错误用 `aria-describedby` |
| 5 | Card | header/body/footer slots；interactive 变体；整卡可点时键盘可达 |
| 6 | Icon | size/tone；装饰性默认 `aria-hidden`；有语义时必须给 label |
| 7 | Avatar | 图片/首字母回退；尺寸；alt 规则 |
| 8 | Divider | horizontal/vertical；装饰性 `role="presentation"` |
| 9 | Breadcrumb | `nav aria-label`；当前页 `aria-current="page"`；分隔符装饰化 |
| 10 | Pagination | prev/next/page；当前页 `aria-current`；disabled 状态 |
| 11 | Alert / Callout | info/success/warning/danger；`role="status"` 或 `alert`；不自动消失 |
| 12 | Skeleton | text/block/circle；`aria-hidden`；reduced-motion 下不闪 |

每个 atom 必须有：

- `.astro` 实现 + 类型化 props；
- 设计实验页示例（全部状态）；
- 文档段落（用途 / props / slots / states / a11y / 使用 token / 禁止项）；
- 至少一个视觉基线截图；
- 无客户端 JS（除非交互必需，如可移除 Tag）。

### 3.4 设计实验页

- 路由：`/design/atoms`（仅预览/开发构建；生产可 `noindex`）。
- 内容：12 atoms × 全部状态 × light/dark × 桌面/移动。
- 用途：视觉回归的稳定 fixture；评审时一页看全。
- 不放进主导航；不参与 sitemap。

### 3.5 视觉回归基线

- Playwright `toHaveScreenshot`。
- 视口：390×844、768×1024、1440×900。
- 主题：light + dark；动效：`prefers-reduced-motion: reduce`。
- 动态内容（时间、随机）用 mask；字体加载完成后再截图。
- 基线目录：`e2e/__screenshots__/design-atoms/`。
- 更新基线必须 `--update-snapshots` + 人工看 diff，不能 CI 自动更新。

### 3.6 a11y 与性能门禁

- `@axe-core/playwright` 扫描 `/design/atoms`：0 critical / 0 serious。
- 键盘走查：Tab 顺序、焦点可见、Esc 关闭（如有弹层）。
- 对比度：正文 ≥ 4.5:1，大字 ≥ 3:1。
- `prefers-reduced-motion` 下无位移动画。
- 新增 JS：每个 atom 默认 0；有交互的 atom 单独记录 gzip 体积。
- 文章页 JS p95 仍 ≤ 40KB。

---

## 4. 卡片拆分（`blog2` 板）

| 卡 | 标题 | Owner | 依赖 | 交付 |
|---|---|---|---|---|
| M1-1 | DESIGN.md + token schema | `blog-design` | — | DESIGN.md v1.0、tokens.json 草案 |
| M1-2 | token 编译 + 深浅色 | `blog-design` / `blog-platform` | M1-1 | build-tokens.mjs、tokens.css、校验脚本 |
| M1-3 | 12 atoms 实现 + `/design/atoms` | `blog-fe` | M1-2 | 12 个 .astro + 实验页 |
| M1-4 | atom 文档 + 视觉基线 | `blog-fe` / `blog-design` | M1-3 | 文档页、截图基线 |
| M1-5 | a11y/性能/视觉门禁 + M1 评审 | `blog-qa` | M1-4 | PASS/REQUEST_CHANGES/ABORT + 证据 |

规则：

- 实现者 ≠ 验收者；M1-5 只读源码。
- 每张卡带「影响目录 / 验收命令 / 回滚点」。
- token 改动跨卡时，先改 M1-1 的 schema，再改组件，不允许组件里先写死再回填。

---

## 5. 出口判据（M1 PASS）— 状态 2026-11-03

- [x] `DESIGN.md` 落盘并升 v1.1.0，含 token 表、组件规则、禁止项、变更流程。
- [x] `tokens.json` → `tokens.css` 可重复构建；G-T1/G-T3 通过（10/10）。
- [x] 12 个 atom 全部实现，`/design/atoms` 展示全部状态（408 页构建通过）。
- [x] `src/components/` 内硬编码颜色/间距/圆角 = 0（verify-atoms A2/A7，18/18）。
- [x] 12 个 atom 文档页完成（props/slots/states/a11y/示例）→ `t_469dd831`（M1-6，commit `f00a70c`）
- [x] 视觉基线覆盖 3 视口 × light/dark（72 张，D-0104 接受 local-only）。
- [x] axe 0 critical / 0 serious；键盘走查通过（55/55）。
- [x] 文章页 JS p95 34.5KB gz ≤ 40KB；新增运行时依赖 0。
- [x] PO 对视觉方向签字（D-0104）；QA 出 PASS（`_reviews/M1-5-gate.md`）。

> **M1 状态：✅ PASS（2026-11-03）。** 9/9 出口判据达标；第 5 项由 `t_469dd831` 补齐，PM reviewer worker 两次崩溃后由编排者独立复核 PASS（D-0107）。

---

## 6. 开放问题（M1 内解决）

1. 正文字体最终选型：Newsreader（Stitch 基线）自托管子集 vs 现有 DM Serif Display；必须量 LCP 与 CLS。
2. 强调色：M3E 的 accent 是否沿用，还是一套更克制的单色 + 一个强调色。
3. 深色模式默认跟随系统还是默认浅色。
4. Atom 的 props 命名约定（`variant` / `tone` / `size` 的统一语义）。
5. `/design/atoms` 是否随生产构建发布（建议发布但 `noindex`，方便线上验收）。
