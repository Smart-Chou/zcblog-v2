# 26 · M8-4 全局悬浮播放器：组件规格与 a11y 控件清单

> **卡**：`t_d85dd55a`（父 `t_b32701ae` = M8-4 里程碑占位）
> **状态**：规格（**不含实现代码**）· **Owner**：`blog-design` · **规格版本**：1.0
> **上游**：`25-stitch-v2-plan.md` §M8-4；决策 `D-0153`（M8-0 = BLOCKED）
> **下游**：`t_e04840df`（实现，挂在 blocked）、`t_5f6ee1ca`（QA 验收）、`t_dc2f7a8b`（CSP diff，前提需修正，见 §7）

---

## 0. 这份文档怎么用，以及它不做什么

**它做什么**：在**没有音频源**的前提下，把播放器的形态、状态、避让、可访问性契约先钉死，让实现卡拿到手就能写，不需要再问设计。

**它不做什么**：

1. **不写实现代码**——没有 `.astro` 片段、没有 JS、没有 CSS 规则。§1 的 DOM 骨架是**语义契约**（元素/角色/属性顺序），不是可以直接复制的代码。
2. **不预设音频源、不预设已批准的 CSP**。所有跨域假设都集中登记在 §7，逐条标「待 M8-0 复审」。
3. **不改 `DESIGN.md` 与 `tokens.json`**。原因写在 §0.2，不是偷懒。

### 0.1 已核实的前提（全部实查，非推断）

| # | 事实 | 出处 |
|---|---|---|
| P1 | M8-0 判定 **BLOCKED**：仓库内外无任何音频文件；`music.ts` 四条作品均无 `audio` 字段 | `decision-log.md` D-0153 |
| P2 | `default-src 'self'` **已覆盖 `media-src`**：同源音频能播、跨源必被拦（实测 error 4 + `securitypolicyviolation`） | D-0153 第 3 条 + `_data/m80-csp-media-probe-20261109.md` |
| P3 | CSP 只以 **meta** 形式逐页渲染，`public/_headers` 里没有 CSP | `src/components/BaseHead/ContentSecurityPolicy.astro:41-42` |
| P4 | swup 只替换 `main`：`containers: ["main"]` | `astro.config.mjs:322` |
| P5 | `reloadScripts: true`：**每次换页会重跑页面脚本，模块作用域被重置** | `astro.config.mjs:337`；`src/utils/page-lifecycle.ts` 的 D-0080 注释 |
| P6 | `accessibility: true`：@swup/a11y-plugin 5.2.1 已在用，它自己播报 `Navigated to: {title}` 并把焦点重置到 `body` | `astro.config.mjs:327`；`node_modules/.pnpm/@swup+a11y-plugin@5.2.1*/README.md` |
| P7 | `viewport-fit=cover` 已声明 → `env(safe-area-inset-*)` 在 iOS 上有效（非 0） | `src/components/BaseHead/GlobalMeta.astro:17` |
| P8 | `music.ts` 的 `audio` 门禁**只收 http(s) 绝对地址**，同源也必须写 `https://marxchou.com/audio/<slug>.mp3` | `src/types/entities.ts:659-663`；D-0153 A 路线 |
| P9 | `/music/` 页已有一个**页内**播放器（点击后建 DOM、懒加载、关闭即断流） | `src/scripts/music-player.ts`、`src/styles/pages/music.css:203-330` |
| P10 | 回到顶部按钮现在是 `position: fixed; bottom: 40px; right: 30px; z-index: 100`（字面量） | `src/styles/article.css:502-506` |

### 0.2 为什么规格落在本文而不是 `DESIGN.md` 的 §5.7

`DESIGN.md` §8.1 把「**新增组件规格**」判为 **minor**（1.x.0），而 §3.12.1 要求 `DESIGN.md` 与 `tokens.json` **同版本号**；`tokens.json` 的签字方是 `blog-platform`（§8.1 表格）。`blog-design` 单方面把 DESIGN 提到 1.2.0，等于让两个版本的契约文件互相指向对方——而且 zcblog-v2 里 `docs/DESIGN.md` 是逐字节快照（`docs/DESIGN.vendor.json` 记着 md5/行数，`scripts/gates/check-tokens.mjs` 的 G-S6 会比对），改真源会让快照过期并打警告。

所以本文按 `DESIGN.md` §5.1 模板的字段顺序写全（Props / Slots / States / 可访问性 / 消费的 token / 尺寸 / 禁止 / 依赖 / 视觉基线），**合并进 §5.7 + DESIGN 升 1.2.0 + `tokens.json` 同步升版 + 快照重同步**这四件事留给 M8-0 复审时由正确的人一起做（§7 第 8 项）。在此之前，本文是这份组件的唯一契约。

> 为什么现在不写 `decision-log`：§8.6 的六类必须记录的事项（palette / semantic role / 断点 / **新增** z-index 层级 / 对比度门槛 / §7 预算）里，本规格只碰了「用完已有的 `--z-overlay`」和「申请一条预算例外」——前者不是新增层级，后者还在 §7 第 7 项等批。§8.6 原文也写明「新增组件规格」不需要单独决策记录，有卡 + 证据即可（本卡两样都有：卡 + §8 探针）。

---

## 1. 组件解剖

### 1.1 归属

| 项 | 值 | 依据 |
|---|---|---|
| 名称 | `SitePlayer`（站点级悬浮播放器） | 与页内的 `music-player.ts` 区分，后者不重命名 |
| **层级** | **L3 organism** | 有行为、有生命周期、跨页存活（§4.3「跨组件 / 跨页」格）；不是 molecule（它有状态与副作用） |
| 目标路径 | `src/components/UI/organism/SitePlayer.astro` + `src/scripts/site-player.ts` | §4.1（`organism/` 目录当前不存在，本卡新开；**不要**建小写 `ui/`，§4.1 已有告警） |
| import 白名单 | 自身状态机 + `~/utils/page-lifecycle`（`onPageReady`）+ `Icons/*` | 不 import 任何 L1/L2 组件：播放器是自成一体的通信单元，复用 Button 会把「44×44 实底圆键 + 24×24 图标键」两套尺寸拧在一起 |
| 数据依赖 | 页面内的 `[data-audio-track]` 标记（§1.4） | 由 props/数据注入，L3 不 import `~/content`（D4） |

> 为什么不是 atom/molecule：它持有「音频元素 + 播放状态 + 跨页 singleton」，属于 §4.3 的「跨组件 / 跨页」格，只能是 organism。

### 1.2 为什么它必须在 swup 的 `main` 之外

三条都已核实：

1. `astro.config.mjs:322` 的 `containers: ["main"]` → 换页只替换 `<main id="main-content">`（`BaseLayout.astro:135 / :142`）。
2. 挂载点选在 `#app` 与 `<Watermark />` **之后**（`BaseLayout.astro:151` 之后），即 `main` 之外 → **节点身份不随换页变化**。
3. 但 `reloadScripts: true`（`astro.config.mjs:337`）会让脚本每次换页重跑、**模块作用域被重置**。所以「单例」不能只放在模块作用域：

> **硬要求**：单例守卫必须落在 **DOM 上**（根节点的 `data-player-bound`）或 `window.__sitePlayer`，不能只靠模块级 `let instance`。仓库里 `src/scripts/music-player.ts:233` 与 `page-lifecycle.ts` 的 D-0080 注释都踩过这一条。

**渲染方式**：根节点由脚本创建（有数据才建），**不做 SSR 输出**。理由：无 JS / 无数据时必须「整块不渲染」（§2 的 S0），SSR 一个空壳再靠 CSS 隐藏正是任务明令禁止的做法；这也是 `/music/` 页内播放器的既有做法（`music-player.ts` 头注释第 1 条硬约束）。

### 1.3 DOM 骨架（语义契约）

```
aside.site-player                      ← data-state = idle | expanded | error
│   aria-label = {copy.player}         ← 不给 aside 加 role；aside = complementary 地标
├── audio.site-player__media            ← 无 controls、preload="none"、无 autoplay、aria-hidden 不需要
├── div.site-player__row--head
│   ├── button.site-player__play        ← 44×44；aria-label 随状态变化（§4.2）
│   ├── button.site-player__toggle    ← 曲目名 + 艺人名；aria-expanded + aria-controls
│   ├── button.site-player__mute      ← 24×24；aria-pressed（真 toggle）
│   └── button.site-player__close     ← 24×24；aria-label = {copy.close}
├── div.site-player__body               ← hidden 时整段不可聚焦（§4.6）
│   ├── input[type=range].site-player__seek   ← aria-label + aria-valuetext；min/max/value/step=any
│   └── span.site-player__time          ← 可见文本；aria-hidden="true"（值语义在 slider 上）
├── div.site-player__volume             ← 只在「宽 > 768」且 volume 可写时存在
│   ├── svg（aria-hidden）              ← 静态音量图标，无交互
│   └── input[type=range].site-player__volume-range
└── p.site-player__status               ← role="status" aria-live="polite" aria-atomic="true"
                                           常驻单节点，只写状态转移文本（§4.7）
```

**六个控件与职责**（任务要求的 anatomy，一一对应）：

| # | 控件 | 元素 | 何时存在 | 备注 |
|---|---|---|---|---|
| 1 | 容器 | `aside` | 有数据 | `position: fixed`，`--z-overlay` |
| 2 | 播放/暂停 | `button` 44×44 | 一直 | 名称随状态变，**不用** `aria-pressed`（§4.2） |
| 3 | 进度 | `input[type=range]` | 展开态 | `aria-valuetext` = `0:42 / 3:45` |
| 4 | 音量 | 静音 `button` + `range` | 静音一直在；`range` 条件渲染（§2.2 注） | iOS 上 `volume` 只读 → 只留静音 |
| 4b | 折叠/展开 | `button`（曲目名区） | 一直 | `aria-expanded` / `aria-controls` |
| 5 | 曲目名 | 曲目名按钮内的文本 + 艺人名 | 一直 | 不是标题元素（不插进标题大纲） |
| 6 | 关闭 | `button` 24×24 | 一直 | 停止播放 + 断流 + 卸载 |

### 1.4 数据契约（不预设源，只定形状）

页面在 `<main>` 内输出一个**隐藏标记**，播放器在每次 `onPageReady` 后读它：

| 属性 | 必需 | 含义 |
|---|---|---|
| `data-audio-track` | 是 | 存在即「本页有音频」 |
| `data-audio-src` | 是 | 音频 URL。**只接受 http(s) 绝对地址**（与 `entities.ts:659` 的门禁一致），同源也要写全 origin |
| `data-audio-title` | 是 | 曲目名（i18n 由页面给，组件不写死文案，G1） |
| `data-audio-artist` | 否 | 艺人名；缺省则折叠态只剩曲目名 |

规则：

1. **没有标记 = 没有音频 = 0 个播放器节点**（不是空壳 + `hidden`）。
2. 源必须是数据，**任何组件内硬编码 URL 都是违规**（本卡验收第 4 条）。
3. 同源 / 跨域**不由组件判断后网开一面**：组件只负责在 `error` 时进降级态；能不能播由 CSP 决定（§7 第 1、2 项）。
4. 换页到另一页：标记来自新页面的 `main`，读不到 → `dispose()`（停播 + 移除 `src` + `load()` + 摘节点，照抄 `music-player.ts` 的「关闭时零请求」三条）。

---

## 2. 状态矩阵

### 2.1 状态矩阵（S0–S5 + `ended` 子态）

| # | 状态 | 触发 | 节点 | 视觉（token） | ARIA | 数据条件 |
|---|---|---|---|---|---|---|
| **S0** | 无数据 | 页面无 `[data-audio-track]` | **不存在** | — | — | `audio` 缺失 |
| **S1** | idle | 有数据、从未播放 | 折叠 pill | `--space-11` 高、`--radius-pill`、`--color-bg-raised` + 1px `--color-border-strong` + `--shadow-4` | 播放键名 `{play}：{title}`；折叠按钮 `aria-expanded="false"` | 有源 |
| **S2** | playing | `play` 事件 | 展开卡 | 卡片：`--radius-lg`、`--color-bg-raised` + 1px `--color-border-subtle` + `--shadow-4`；填充 `--color-accent-solid` | 播放键名 `{pause}：{title}`；live 播报 `{playing}：{title}` | 有源、`readyState ≥ 2` |
| **S3** | paused | `pause` 事件（非 `ended`） | 展开卡 | 同 S2，进度保留 | 播放键名回 `{play}：{title}`；live 播报 `{paused}` | — |
| **S3b** | ended | `ended` 事件 | 展开卡 | 进度回 0、播放键回「播放」 | live 播报 `{ended}`；**不自动重播** | — |
| **S4** | loading | `loadstart` / `waiting` | 展开卡 | 播放键换成 spinner（尺寸 `var(--space-3)`，`animation: spin` 属 §3.9 允许的两种 infinite 之一），**按钮尺寸不变**（防抖） | 播放键 `aria-busy="true"`；live **不**播报 | — |
| **S5** | error | `error` 事件 / `readyState` 永不达标 | **折叠成 `var(--space-11)` 高的错误 pill** | `--color-status-danger-bg` + 1px `--color-status-danger-border` + 文案 `--color-status-danger-fg`（8.19 / 5.63） | live 播报 `{error}` 一次；可重试 / 可关闭 | 源不可达或被 CSP 拦 |

> **`data-state` 只有三个值**：`idle` / `expanded` / `error`。上表 S2 / S3 / S3b / S4 全部映射到 `data-state="expanded"`，它们的区别用 `data-playing`、`data-busy` 这两个**只供断言**的属性表达。为什么这么分：`data-state` 是布局契约（§3.3 的 `--player-block-size` 只认三种高度），把 5 个状态全塞进去会让 CSS 与状态机互相绑架。

### 2.2 三条最容易写错的地方

1. **S0 不是「隐藏」**：`display:none`、`visibility:hidden`、`opacity:0` 全部不合格。判定用 `document.querySelector(".site-player") === null` + 网络面板 0 条 `media` 请求（任务验收原文）。
2. **S5 的取舍（本规格的选择）**：**不整块移除，降级成错误 pill**。
   - 理由：错误只会在**用户点了播放之后**发生；此时把控件整块抽走，等于「点了按钮，按钮消失」，读屏用户得不到任何解释（N5 的延伸：状态必须有第二个通道，而「消失」是零通道）。
   - 代价：pill 会占着右下角，直到用户关闭或换页。接受——它只有 `var(--space-11)` 高、有明确文案与两个出口。
   - 备选（否决）：自动重试 ×2 —— 无源时就是反复失败，且会打出无意义请求。
3. **S4 没有超时**：不设「N 秒判失败」的魔法常数。`stalled` 可能永远不结束，浏览器自己的缓冲 UI 已经在表达「在等」；真失败一定会走 `error`。宁可 spinner 多转一会，也不引入一个无法从设计侧证明的阈值。

### 2.3 状态 × 断点的存在性（谁在什么尺寸下存在）

| 元素 | ≤ 768（移动） | > 768（桌面） | 依据 |
|---|---|---|---|
| 播放 / 折叠 / 静音 / 关闭 | ✓ | ✓ | 核心控件 |
| 进度 + 时间 | ✓ | ✓ | 拖动需要宽度，移动端整条 bar 最宽 |
| 音量滑杆 | **不渲染** | ✓（且 `volume` 可写时） | iOS `HTMLMediaElement.volume` 只读；手机上硬件键是既有心智模型。**判定用能力检测**（设 0.5 后读回是否为 0.5），不做 UA 嗅探 |
| 艺人名 | ✓ | ✓ | 移动端也有 211 的可用宽度（§3.2 算式） |

> 「不渲染」= 从 DOM 移除或用 `hidden` 属性使其离开可访问树。**禁止**用 `display:none` 留下一个仍能被 Tab 到的滑杆。

---

## 3. 布局与避让

### 3.1 定位与层级

| 项 | 值（全部为 token 表达式） |
|---|---|
| 定位 | `position: fixed` |
| 桌面 `inset-inline-end` | `var(--space-4)`（16） |
| 桌面 `inset-block-end` | `calc(env(safe-area-inset-bottom, 0px) + var(--space-4))` |
| 移动 `inset-inline`（左右同时） | `var(--space-3)`（12） |
| 移动 `inset-block-end` | `calc(env(safe-area-inset-bottom, 0px) + var(--space-3))` |
| **z-index** | `var(--z-overlay)`（30） |

**z-index 的选择理由（可判定）**：必须在 `--z-sticky`(20，导航/TOC/回到顶部) 之上，必须被 `--z-modal`(50，`<dialog>`/搜索) 与 `--z-toast`(60) 盖住。30 是唯一同时满足的档；`--z-dropdown`(10) 太低、`--z-modal`(50) 太高。

> 语义扩写（不是新增层级，闭集不变）：`--z-overlay` 现有注释是「遮罩、进度条」，本组件是第三个消费方——「压在其他内容上、但不拦截整页交互的常驻浮层」。合并进 DESIGN §3.11 时把这句话补进该行（§7 第 6 项）。

### 3.2 尺寸（每一格都能算回 token）

| 部件 | 折叠 pill | 展开卡（> 768） | 展开 bar（≤ 768） |
|---|---|---|---|
| inline-size | `max-content`，上限 `var(--layout-sidebar)`（280） | `min(var(--layout-sidebar), calc(100vw - var(--space-8)))` | 视口 − `2 × var(--space-3)` |
| 内边距 | `0 var(--space-2)`（竖向不留，44 全给控件） | `var(--space-3)` | `var(--space-3)` |
| 行间距 | — | `var(--space-2)` | `var(--space-2)` |
| block-size | `var(--space-11)`（44） | `calc(2×space-3 + space-11 + 2×space-2 + 2×space-6)` = **132** | `calc(2×space-3 + space-11 + space-2 + space-6)` = **100** |
| 圆角 | `var(--radius-pill)` | `var(--radius-lg)`（12） | `var(--radius-lg)` |
| 边框 | 1px `var(--color-border-strong)` | 1px `var(--color-border-subtle)` | 同桌面 |
| 阴影 | `var(--shadow-4)` | `var(--shadow-4)` | `var(--shadow-4)` |

**为什么 pill 用 `border-strong`、卡片用 `border-subtle`**：pill 本身**就是一个控件**（整块可点），它的边界要承担「这是控件」的 3:1（探针实测 4.87 / 4.02 PASS）；卡片的边界只是「纸的边」（§3.8 Border Ground Rule 明写：抬升表面 = 1px `border-subtle` + 一级阴影），控件职责下放到里面的每个按钮。

**行内构成**（用 token 算出的可用宽度，不是目测）：

- 折叠 pill：`280 − 2×space-2(16) − space-11(44) − 3×space-2(24) − 2×space-6(48)` → 曲目名可用 **148**。
- 展开卡 row1：`280 − 2×space-3(24) − space-11(44) − 3×space-2(24) − 2×space-6(48)` → 曲目名可用 **140**。
- 移动 375 视口：`375 − 2×space-3(24, 外) − 2×space-3(24, 内) − space-11(44) − 3×space-2(24) − 2×space-6(48)` → 曲目名可用 **211**。

> 140–148 只够「两行截断」的短标题（曲目名 + 艺人名各一行，`text-overflow: ellipsis`）。本段与上表里的数值都是**算式结果**（用来验证「够不够」），不是可以写进样式的字面量。这是**有意的克制**：完整的曲目信息在 `/music/` 页与页面本身，悬浮层只负责「现在在放什么」。

### 3.3 三条避让不能破

| # | 不变量 | 判据（QA 可执行） |
|---|---|---|
| V1 | **不遮挡回到顶部按钮**：两个矩形不相交，间距 ≥ `var(--space-3)` | `getBoundingClientRect()` 求交 + 间距比对，6 个状态 × 3 视口 |
| V2 | **不遮挡导航**：与 Header 矩形不相交 | 同上（top 区 vs bottom 区，理论上不可能相交，仍要断言，防止未来改定位） |
| V3 | **正文末行可读**：滚到文档底部时，最后一行正文/页脚与播放器不相交 | `scrollTo(0, scrollHeight)` 后取最后一个 `p` 的 rect 与 player 比 |

**参考机制（示意，不是交付代码；只要能满足不变量，选择器与机制都可替换）**：

```css
/* 播放器自有 scoped <style> 内，用 :global() 一条，不改全局样式表（N12） */
body:has(.site-player)                { --player-block-size: 0px; }
body:has(.site-player[data-state="idle"])     { --player-block-size: var(--space-11); }
body:has(.site-player[data-state="expanded"]) { --player-block-size: calc(var(--space-11) + 2*var(--space-3) + 2*var(--space-2) + 2*var(--space-6)); }
@media (width <= 768px) {
  body:has(.site-player[data-state="expanded"]) { --player-block-size: calc(var(--space-11) + 2*var(--space-3) + var(--space-2) + var(--space-6)); }
}
body:has(.site-player) #back-to-top {
  inset-block-end: calc(env(safe-area-inset-bottom, 0px) + var(--space-4) + var(--space-3) + var(--player-block-size));
  inset-inline-end: var(--space-4);
  z-index: var(--z-sticky);
}
body:has(.site-player) #app { padding-block-end: calc(var(--player-block-size) + env(safe-area-inset-bottom, 0px) + var(--space-4) + var(--space-3)); }
```

要点：

1. `--player-block-size` 是**组件局部变量**，不是设计 token，不进 `tokens.json`；它的每个值都是 token 相加（132 = 44+24+16+48，100 = 44+24+8+24）。
2. 回到顶部按钮**只在播放器存在时**被抬高 → 无播放器的 400+ 页视觉零变化（这一点是硬要求：本卡不是来改全站视觉的）。
3. `#back-to-top` 原本的 `bottom: 40px; right: 30px; z-index: 100` 是**已登记漂移**（X2/N8）；本规格只在「播放器存在」时覆盖它，并把由此引入的收敛要求记进 §7 第 6 项。**不顺手改它的基础值**（否则基线全红）。
4. `#app` 的 `padding-block-end` 是 V3 的实现手段：悬浮层必然会盖住视口中部的内容，能保证的是「**滚到底时最后一行不被压住**」。这是可以写断言的诚实承诺，而「浮动层永不遮住任何正文」是做不到的假承诺。
5. `:has()` 在 2026 年的目标浏览器里可用；若某天要支持更老的引擎，退路是「播放器自己不信 `:has()`，改为由脚本写 `document.body.dataset.player = state`」——**不变量不变，机制可换**。

### 3.4 运动

| 交互 | 属性 | token | reduced-motion |
|---|---|---|---|
| 展开/折叠 | 只做 `opacity` 淡入（**不做高度、不做位移**） | `--duration-fast` + `--ease-standard` | 时长归 0（瞬时切换） |
| hover / focus | `background-color`、`border-color`、`color` | `--duration-fast` | 不变（颜色过渡不属位移动画） |
| 进度填充 | 直接设 `inline-size`，**无过渡** | — | 同左 |
| spinner | `transform: rotate` + `infinite`（§3.9 允许的两处之一） | `--duration-slower` + `--ease-linear` | 换成静态「加载中」文案，不转 |

**禁止**：`height`/`block-size` 过渡（不在 §3.9 白名单）、任何 `translate`（§3.9 硬规则 3）、`backdrop-filter`（DESIGN §7「设计侧的三条自觉」第 1 条只给了导航壳）。

---

## 4. a11y 契约

### 4.1 role 与地标

- 根元素用 `aside`（隐含 `complementary`）+ `aria-label={copy.player}`。**不加 `role="region"`**：播放器是页面的附属内容，不是需要被地标列表强调的主区。
- 它**不在 `main` 内**（§1.2），因此换页不会把它当内容重读。
- DOM 位置：`#app` 与 `<Watermark />` 之后 → Tab 顺序里排在页脚之后。取舍：不打断阅读顺序；代价是想操作要按很多次 Tab——补偿是 `Esc` 与折叠态（§4.4）。

### 4.2 播放/暂停：名称 vs `aria-pressed`（本规格的判定）

| 方案 | 可读名称 | `aria-pressed` | 读屏听到 | 判定 |
|---|---|---|---|---|
| **A（采用）** | 随状态变：`{play}：{title}` / `{pause}：{title}` | **不使用** | 「暂停：夜曲，按钮」 | **通过** |
| B（否决） | 固定 `{play}` | `true` = 正在播放 | 「播放，切换按钮，已按下」 | 否决 |

否决 B 的理由（不是口味）：

1. WAI-ARIA APG 对 toggle button 的定义是「**按下状态在两次激活之间保持**」；播放/暂停改变的是「元素在做什么」，不是「这个按钮被选中了」。
2. B 会让「暂停」这个动词消失：读屏用户听到「播放，已按下」，最自然的解读是「这个按钮已经点过了、现在点不动」——正好是反的。
3. `aria-pressed` 在本组件里只留给**真正的 toggle**：静音键（`{mute}` 恒定，`aria-pressed` 翻转）。这样「什么时候用 aria-pressed」在实现侧只有一条规则，不需要判断。

> 判据（QA）：`document.querySelector("[data-player-play]").hasAttribute("aria-pressed") === false`，且播放后 `getByRole("button", { name: "暂停：<title>" })` 命中。

### 4.3 进度条

- 原生 `input[type="range"]`，`min="0"`、`max={duration}`（秒，`duration` 未知时**整条 `disabled`**，不用 `max=0` 假装可拖）、`value={currentTime}`、`step="any"`。
- 必需属性：`aria-label={copy.seek}`、`aria-valuetext="{m:ss} / {m:ss}"`（读屏念「0:42 / 3:45」，不是「42」）。
- `aria-valuenow` 由原生 `value` 提供（**自定义 `role="slider"` 路线必须手写 `aria-valuenow/min/max` 三项**，本规格推荐原生控件，白拿键盘语义）。
- 可见时间文本 `aria-hidden="true"`：值语义只在滑杆上，避免同一信息被念两遍。
- **`timeupdate`（约 4Hz）永远不写 live region**。

### 4.4 键盘

| 键 | 焦点在 | 行为 |
|---|---|---|
| `Tab` / `Shift+Tab` | — | 依次：播放 → 曲目名（折叠/展开）→ 静音 → 关闭 → 进度 → 音量；**只用原生焦点顺序，不写 `tabindex` 正数** |
| `Enter` / `Space` | 任一 `button` | 原生激活 |
| `←` / `→` | 进度 | `∓5s`；`Home` / `End` = 开头 / 结尾 |
| `←` / `→` | 音量 | `∓5%` |
| `Esc` | 播放器任意控件 | **折叠到 pill**（不关闭、不停播）。关闭只有显式的「关闭」按钮 |
| `Esc` | 已折叠 pill | 无操作（不抢页面的 Esc） |

`5s` / `5%` 是**行为常量，不是视觉 token**（§3.6 只管间距）。写在这里是为了可判定；若实现换成 10s，必须同时改本节。

### 4.5 焦点环与指针目标

- 全部可聚焦元素：`outline: 2px solid var(--color-ring-focus); outline-offset: 2px`（G4，成对出现；**不用 `box-shadow` 造环**）。
- 环落在卡片底上：**6.75 / 4.02**（≥3:1 PASS，§8 探针 A 表）。
- 指针目标：播放键 44×44（`--space-11`，主操作）；折叠/静音/关闭 24（`--space-6`）×44（行高）；进度与音量滑杆 24 高（`--space-6`），可见轨 4（`--space-1`）、拇指 16（`--space-4`）。

### 4.6 展开/折叠与 `hidden`

- 折叠/展开按钮：固定 DOM，只切 `data-state` + 被控区 `hidden`，**不销毁控件**（销毁会让焦点掉到 `body`，键盘用户找不回来）。
- 被 `hidden` 的区域不可聚焦（原生行为）；**必须**补一条 `[hidden]{display:none}`，否则组件自己写的 `display:flex` 会覆盖 UA 的 `display:none`（这是本组件最容易出的 a11y bug）。
- `aria-controls` 指向被控区的 `id`；折叠时焦点留在折叠按钮上。

### 4.7 屏幕阅读器播报策略（swup 换页不重复）

**事实**：`accessibility: true` → @swup/a11y-plugin 5.2.1 已经在每次换页播报 `Navigated to: {title}` 并把焦点重置到 `body`（P6）。因此：

| # | 规则 | 为什么 |
|---|---|---|
| R1 | 播放器**不播报页面标题**，不在 `astro:page-load` / 换页回调里写 live region | 会与 @swup/a11y-plugin 的换页播报（P6）叠成两句 |
| R2 | live region 是**常驻单节点**（在 `main` 外），换页不重建 | DOM 插入才会触发播报；节点稳定 = 换页静默 |
| R3 | 只写**状态转移**文本：`{playing}：{title}` / `{paused}` / `{ended}` / `{error}` | `timeupdate` 写进去 = 每 250ms 一句，页面无法使用 |
| R4 | 写入前比较现有文本，**相同则不写** | 重复 `play` 事件、`waiting→playing` 抖动会二次播报 |
| R5 | 不用 `role="alert"` / `aria-live="assertive"` | 播放是用户主动发起的，不该打断当前朗读；参考 §5.6.11 的同类判断 |
| R6 | 换页到无音频页面 → `dispose()`，**不播报「播放器已关闭」** | 那会被紧随其后的换页播报抢掉，且属噪音 |
| R7 | `aria-busy="true"` 只在 loading 态挂播放键上，退出 loading 立刻摘除（不设时长） | 长 `busy` 会让读屏暂缓朗读 |

> 若 PO 要中文换页播报（插件默认英文），属全站 a11y 配置（`announcements.visit`），**不在本卡范围**。

### 4.8 可判定清单（QA 逐条 PASS / FAIL）

| # | 判据 | 方法 | 通过标准 |
|---|---|---|---|
| A1 | 无数据页面 0 节点、0 音频请求 | DOM 查询 + 网络面板 | `.site-player` 计数 0；无 `media` 请求 |
| A2 | 播放键名称随状态翻转 | `getByRole("button", { name })` | 先后命中 `{play}：{title}` / `{pause}：{title}` |
| A3 | 播放键**无** `aria-pressed` | `hasAttribute` | false |
| A4 | 静音键 `aria-pressed` 翻转、名称不变 | 属性快照 ×2 | `false→true`，`aria-label` 相同 |
| A5 | 进度条四项语义齐 | 读 `role`/`aria-valuemin`/`aria-valuemax`/`aria-valuenow`/`aria-valuetext` | 全非空；`valuetext` 匹配 `^\d+:\d{2} / \d+:\d{2}$` |
| A6 | 键盘全可达 + 焦点环可见 | Tab 序列 + `getComputedStyle(outline)` | 桌面 6 个 / 移动 5 个控件依次获得焦点；`outline-width == 2px`、`outline-color` = ring-focus |
| A7 | `←/→` 在进度上 ±5s | 键盘脚本 | `currentTime` 变化在 4.5–5.5s |
| A8 | `Esc` 折叠且不停播 | 键盘 + `paused` 状态 | `data-state=idle` 且 `audio.paused === false` |
| A9 | reduced-motion 无位移、无过渡 | `emulateMedia({reducedMotion:"reduce"})` + `getComputedStyle` | `transition-duration == 0s`；无 `transform` 变化 |
| A10 | 换页不重复播报 | 监听 live region 的 `MutationObserver` + 换 3 页 | 播放器 live region 在整个过程中 `mutations == 0`（除媒体事件） |
| A11 | 换页不抢焦点 | 换页后 `document.activeElement` | `=== body`（插件行为），不是播放器内任何元素 |
| A12 | 图标按钮全有名称 | axe `button-name` | 0 violation |
| A13 | 状态不只靠颜色 | 人工 + axe `color-contrast` | 播放/暂停图标形状不同；错误态有图标 + 文案；axe 0 serious |
| A14 | 无自动播放 | DOM 属性 + 事件 | `<audio autoplay>` 不存在；首屏无 `play()` 调用 |
| A15 | 指针目标尺寸 | `getBoundingClientRect` | 所有按钮 ≥24×24；播放键 = 44×44 |
| A16 | 音量滑杆在不可写设备上不存在于可访问树 | 能力检测注入 + `hidden`/DOM 计数 | 滑杆节点数 0 或带 `hidden` |
| A17 | 触屏命中不靠 hover | `@media (hover:hover)` 检查样式表 | 所有 hover 规则都在该媒体查询内 |
| A18 | 文本对比度 | 见 §8 探针 A 表 | 0 FAIL |

---

## 5. 视觉回归基线

### 5.1 矩阵（3 视口 × 2 主题 × 5 状态）

| 视口（沿用 `pages.visual` 的三档，375/768/1280） | 主题 | 状态 | 断言重点 |
|---|---|---|---|
| 375（移动，安全区项见 §5.4） | light / dark | `hidden`（S0 无数据）、`idle`、`playing`、`paused`、`error` | 底部 bar 为移动高度（§3.2 算式 100）、左右 `var(--space-3)`、pill 不遮回到顶部 |
| 768（断点边界） | light / dark | 同上 | 边界两侧形态切换（≤768 是 bar、>768 是卡）：**768 读作移动** |
| 1280（桌面） | light / dark | 同上 | 卡宽 `var(--layout-sidebar)`、右下 `var(--space-4)`、三行（§3.2 算式 132） |

- **必测三态**（任务原文）：`hidden` / `idle` / `playing`。`paused` / `error` 一并纳入（成本几乎为零，且它们是 §2 契约的一部分）。
- 主题用 `pages.visual` 既有手法钉死（`data-theme` + `html.dark` 双写，只写 `data-theme` 不触发 `html.dark` 规则——`pages.visual.spec.ts:104-110` 已有注释）。

### 5.2 文件命名与产出

| 层级 | 路径 | 说明 |
|---|---|---|
| 元素级（形态稳定） | `e2e/__screenshots__/design-organism/site-player-<state>-<theme>-<width>.png` | 对播放器包围盒截图（`clip` 到 root rect），**只截元素**，避免页面噪声；视口用 `design-atoms` 的 390/768/1440 三档 |
| 页面级（遮挡检查） | `e2e/__screenshots__/pages{,-linux}/<page>-player-<state>-<theme>-<width>.png` | 沿用 `pages.visual` 的 375/768/1280 与 macOS + `-linux` 双基线惯例 |

两套都要，因为它们是两种断言：元素级证明**它自己长得对**，页面级证明**它没有压住别人**。截图时把 `currentTime` 固定在 30s、`duration` 用 fixture 常量，避免进度像素抖动造成假红；`error` 态用**同源 404 路径**的 fixture 触发（不需要跨域、不碰 CSP）。

### 5.3 非像素断言（必须与截图同跑）

1. V1 / V2 / V3（§3.3）三个矩形不变量。
2. 横向溢出 ≤ 1px（沿用 `pages.visual.spec.ts` 的既有断言，含 `KNOWN_OVERFLOW` 机制）。
3. axe：`color-contrast`、`button-name`、`aria-allowed-attr`、`aria-valid-attr-value` 全 0。
4. `data-state` 与 `<audio>.paused` 一致（防「图标说在播、音频已停」）。

### 5.4 只能手工验的两项（写清楚，别假装自动化）

| 项 | 为什么不能自动化 | 怎么验 |
|---|---|---|
| iOS Safari 底部安全区 | `env(safe-area-inset-bottom)` 只在真机（刘海/灵动岛 + `viewport-fit=cover`）非 0；Chromium 桌面恒为 0 | 真机竖屏：bar 底边 = 安全区之上 `var(--space-3)`，且不被 Home 指示条压住 |
| VoiceOver / TalkBack 播报 | 无可靠的自动化读屏断言 | 逐条走 §4.8 的 A2/A4/A5/A10/A11/A13 |

---

## 6. token 白名单 / 禁止 / 依赖 / 预算

### 6.1 消费的 token（白名单，超出即违规）

- **颜色**：`--color-bg-raised`、`--color-bg-muted`、`--color-border-subtle`、`--color-border-strong`、`--color-fg-heading`、`--color-fg-default`、`--color-fg-subtle`、`--color-accent-solid`、`--color-accent-solid-hover`、`--color-fg-on-accent`、`--color-ring-focus`、`--color-overlay-hover`、`--color-status-danger-{fg,bg,border}`
- **度量**：`--space-1 / 2 / 3 / 4 / 6 / 8 / 11`、`--radius-lg`、`--radius-pill`、`--shadow-4`、`--layout-sidebar`、`--text-xs`、`--text-sm`、`--font-sans`、`--font-mono`、`--font-weight-medium`、`--leading-snug`、`--tracking-wide`
- **动效**：`--duration-fast`、`--duration-slower`、`--ease-standard`、`--ease-linear`
- **层级**：`--z-overlay`、`--z-sticky`
- **断点**：`--bp-md`（= 768，`@media` 内写 `768px` 字面量，§3.10 规则 2）

**字面量白名单**（G3）：`0`、`1px`（hairline/边框）、`2px`（焦点环）、百分比、`auto`、`env(safe-area-inset-bottom, 0px)`。除这些之外出现 px/rem = 违规。

### 6.2 本组件专属禁止

1. 无数据时渲染空壳、用 CSS 隐藏代替不渲染。
2. `autoplay`、无用户手势的 `play()`。
3. `role="alert"` / `assertive`；`timeupdate` 写入 live region。
4. 播放/暂停用 `aria-pressed`（§4.2）。
5. `backdrop-filter`、毛玻璃、渐变。
6. 滚动字幕 / marquee / 长标题跑马灯（§3.9 + reduced-motion）。
7. 图标按钮无 `aria-label`；✕ 只有图标没有名称（N4）。
8. 任何 hex / `rgb()` / 颜色名 / `z-index` 字面量 / `[data-theme]` 判断（N1、N2、N8、N9）。
9. 第三方音频库（`howler` / `plyr` / `media-chrome` …）——任务约束 + §7「新增运行时依赖 = 0」。
10. 把悬浮播放器扩成音乐平台：播放列表、歌词、分享、歌单切换。**M8-4 的边界是「一个曲目 + 六个控件」。**
11. 组件内写死文案（G1）或硬编码 URL（§1.4）。
12. 在 `/music/` 页与页内播放器**同时出声**（§7 第 5 项是待定项，实现前必须二选一）。

### 6.3 依赖与预算

| 项 | 值 |
|---|---|
| 依赖 | `~/utils/page-lifecycle`（`onPageReady`）、`Icons/*`；**无第三方** |
| JS | 门控脚本（判断 `[data-audio-track]`）**≤ 0.5KB gz**；播放器 chunk（动态 `import()`）**≤ 4KB gz**；无数据的页面**只有门控** |
| 新增字体 | 0 |
| 新增全局样式表规则 | 0（全部在组件 scoped `<style>`；跨组件接触用 `:global()`，N12） |
| 预算登记 | §7「每个新组件默认 0 字节」→ 本组件是**例外**，需在 M8-0 复审时登记进 `DESIGN.md` §7 与 §6.2（§7 第 7 项） |

---

## 7. 待 M8-0 复审的未决项（**任何一条未定，不得进入实现**）

| # | 未决项 | 现状 | 对本规格的影响 | 需谁定 |
|---|---|---|---|---|
| 1 | **音频源与授权** | D-0153：0 个源、无授权 → BLOCKED | 决定 `data-audio-src` 的 origin；无源时本规格整体休眠（0 节点） | PO |
| 2 | **同源 vs 跨域** | 同源零 CSP 改动（P2）；跨域必被拦 | 跨域路线会让 `t_dc2f7a8b` 的 `media-src` 变更成为硬前置；**本规格不为跨域做任何假设** | PO |
| 3 | **CSP 落点** | 只在 meta 组件（P3），`_headers` 无 CSP | `t_dc2f7a8b` 卡里写的「Cloudflare Pages `_headers`」与实际不符，需按 D-0153 第 4 条修正 | blog-ops / PO |
| 4 | **数据入口** | 建议「页面级 `[data-audio-track]`，默认全站不渲染」 | 若改成「全站单曲（config）」，则每个页面都会渲染 pill，§3.3 的 V3 与 §5 的基线矩阵要重做 | blog-platform |
| 5 | **与 `/music/` 页内播放器的关系** | 页内播放器已存在且是懒加载（P9） | 二选一：① `/music/` 页不挂悬浮播放器（推荐，零双声风险）；② 退役页内播放器（改动面更大） | blog-design + blog-platform |
| 6 | **z-index / 回到顶部的收敛** | `#back-to-top` 是 `100` 字面量（P10，X2/N8 漂移） | 本规格只覆盖「播放器存在」时；是否顺手把它的基础值收敛到 `--z-sticky` 需单独决定（会动基线） | blog-design（M8-4 实现卡前） |
| 7 | **JS 预算例外** | §7 默认「每个新组件 0 字节」 | 需在 §7 / §6.2 登记「播放器例外：门控 ≤0.5KB + chunk ≤4KB」 | blog-design + PO |
| 8 | **规格并入 DESIGN §5.7** | 本文独立存在（§0.2） | 合并 = DESIGN 升 1.2.0 + `tokens.json` 同步升版（同一 PR） | blog-platform + blog-pm |
| 9 | **文案 i18n 键** | 站点 10 locale（§1.2） | 需要 `copy` 的 **13 个键**：`player` / `play` / `pause` / `seek` / `volume` / `mute` / `close` / `collapse` / `expand` / `error` / `playing` / `paused` / `ended` | blog-platform |
| 10 | **`DESIGN.md` §3.4.7 的 accent 行与 `tokens.json` 漂移 + `bg-raised` 深色承载能力** | 见 §8.2；已开决策卡 `t_72873bbc`（blog-pm） | 本文数值一律以附录 C 口径实跑为准，不受该漂移影响；`bg-raised` 深色下只能用 `fg-subtle` / `border-strong` 的结论需并入 DESIGN §3.8/§3.4.7 | blog-pm（决策）→ blog-design（落文） |

---

## 8. 证据

### 8.1 对比度（真跑，可复跑）

```
python3 scripts/probe-player-contrast.py ../../WebSiteCode/zcblog-v2/src/styles/tokens/tokens.json
```

**A · 本规格消费的组合**（契约行；0 FAIL）

| 组合 | light | dark | 门槛 | 判定 | 用途 |
|---|---|---|---|---|---|
| fg-heading / bg-raised | 17.09 | 12.42 | ≥4.5 | PASS | 曲目名 |
| fg-default / bg-raised | 9.39 | 8.27 | ≥4.5 | PASS | 正文级图标 / 时间文本 |
| fg-subtle / bg-raised | 4.87 | 5.39 | ≥4.5 | PASS | 艺人名 / 时长 / 音量标签 |
| ring-focus / bg-raised | 6.75 | 4.02 | ≥3.0 | PASS | 焦点环落卡片底 |
| border-strong / bg-raised | 4.87 | 4.02 | ≥3.0 | PASS | 折叠 pill 的控件边界 |
| accent-solid / bg-raised | 6.75 | 4.02 | ≥3.0 | PASS | 进度/音量填充、播放键实底 |
| fg-on-accent / accent-solid | 6.75 | 5.15 | ≥4.5 | PASS | 播放键图标 |
| status-danger-fg / status-danger-bg | 8.19 | 5.63 | ≥4.5 | PASS | 失败态文案 |
| border-subtle / bg-raised | 1.26 | 1.07 | — | INFO | 卡片 hairline（装饰性，§3.8 Border Ground Rule） |

**B · 为什么是这几档（选择依据，不是契约）**

| 文本 | bg-raised | bg-surface | bg-muted | bg-sunken |
|---|---|---|---|---|
| fg-heading | 17.09 / 12.42 | 17.09 / 14.57 | 14.66 / 13.44 | 15.45 / 13.12 |
| fg-default | 9.39 / 8.27 | 9.39 / 9.69 | 8.05 / 8.94 | 8.49 / 8.73 |
| fg-muted | 4.87 / **4.02 ⚠** | 4.87 / 4.71 | **4.18 ⚠** / 4.34 | 4.41 / 4.24 |
| fg-subtle | 4.87 / 5.39 | 4.87 / 6.32 | **4.18 ⚠** / 5.83 | 4.41 / 5.69 |

| 边框 | bg-raised | bg-surface | bg-muted | bg-sunken |
|---|---|---|---|---|
| border-default | 3.19 / **2.59 ⚠** | 3.19 / 3.04 | **2.74 ⚠** / 2.81 | 2.88 / 2.74 |
| border-strong | 4.87 / 4.02 | 4.87 / 4.71 | 4.18 / 4.34 | 4.41 / 4.24 |

这就是 §6.1 里「次级文本用 `fg-subtle` 而不是 `fg-muted`」「控件边界用 `border-strong` 而不是 `border-default`」的全部理由：**在 `bg-raised` 上，`fg-muted` 与 `border-default` 在深色下都不过线**。现有 `/music/` 页内播放器用的正是这两个（`music.css:218-231`），属既有缺陷——已开卡 `t_d7633c4f`（blog-fe）修它；token 侧的契约问题在 `t_72873bbc`（blog-pm）。新组件**不得重复**这个组合。

### 8.2 与 `DESIGN.md` §3.4.7 的口径差异（必须说清）

`DESIGN.md` §3.4.7 表的 accent 相关行（`fg-link`、`fg-on-accent`、`ring-focus`、`status-danger-*`）与当前 `tokens.json` 实算**曾不一致**（例：表里 `fg-on-accent / accent-solid` 写 4.66，实跑 6.75）。原因是这些行是按旧品牌红算的，而 §3.3.3 / §1.4 与 `tokens.json` 已是 `accent-500 = #a6331b`（D-0148）——表没有跟着重算。**该漂移已于 2026-11-10 修正**：t_78e662c8 按附录 C 重算 §3.4.7 九行（D-0157），同一批过期数字在 §3.14.4 与 §5.6.x 的传播面由 t_03abe89d 清扫；本节保留为当时的记录。

本规格的处理：**全部数值以附录 C 口径的实跑为准**（探针输出可复现），并把该漂移登记为 §7 第 10 项。这不会改变任何设计结论——本文消费的组合两种口径下都 PASS。

### 8.3 规格自检（对任务验收四条）

| 验收条件 | 落点 | 判定 |
|---|---|---|
| 含 5 项（解剖 / 状态矩阵 / 布局避让 / a11y / 视觉基线） | §1 / §2 / §3 / §4 / §5 | PASS |
| 每个视觉值可追溯到 DESIGN/token | §3.1–3.2、§3.4、§4.5、§6.1 全部 token 表达式；仅白名单字面量（`0/1px/2px/%/auto`） | PASS |
| a11y 清单可逐条判定 | §4.8 A1–A18（每行带方法与通过标准） | PASS |
| 不含依赖未批准前提的硬编码 | §1.4 无源；§2.2 S5 已给取舍；§7 十条未决项逐条标注；无 URL、无 CSP 断言、无 origin | PASS |

**没有做的事**（避免下游误读）：没有改 `DESIGN.md`、没有改 `tokens.json`、没有改 `src/`、没有产出任何实现片段、没有为播放器挑选音频源。

---

## 9. 与现有实现的关系（实现卡的第一份差异清单）

| 本规格 | 现有最接近的实现 | 差异（实现时必须改的） |
|---|---|---|
| `SitePlayer`（organism，全局悬浮） | `scripts/music-player.ts`（页内、点击后建 DOM） | 新建组件；**不复用**页内播放器的 DOM 结构（它没有进度/音量/折叠语义），只复用三条「关闭即断流」的约定 |
| 播放/暂停单键 + 名称翻转 | 页内只有浏览器原生 `<audio controls>` | 自建控件（原生 controls 无法满足 §4 的 token 与播报契约） |
| 进度/音量 | 无（交给原生 controls） | 新建；`aria-valuetext` 必须在 |
| 无数据不渲染 | 页内 `audio` 缺失时不建 `<audio>` | 同思路，上移到「整块不建」 |
| 折叠 pill | 页内是「关闭即卸载」 | 悬浮层需要折叠而非卸载（保留播放） |
| `z-index: var(--z-overlay)` | `#back-to-top` 是 `z-index: 100` | 需要 §3.3 的覆盖规则 + §7 第 6 项 |
| 状态色失败态 | `music.css:326-329` 用 `status-danger-border/bg` | 一致；信息用 `status-danger-fg`（8.19 / 5.63） |
