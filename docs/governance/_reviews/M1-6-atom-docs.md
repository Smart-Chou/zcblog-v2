# M1-6 · 12 份 atom 文档页（props/slots/states/a11y/示例）

- 日期：2026-11-04 · 门：M1 出口第 5 项 · 卡：`t_469dd831` · 实现：`blog-fe`
- 结论：**实现完成，待 `blog-pm` 复核**。12 份文档全部可访问，七项字段齐全，机器门禁与 e2e 全绿。
- 产物落点：代码仓 `~/Documents/WebSiteCode/zcblog-v2`；本文档只记录证据，不改 `DESIGN.md` / `decision-log.md`。

## 1. 实现方式：B（子页 + 索引），不是 A（单页文档区）

选择 B 的硬理由：

1. **A 会破坏 72 张像素基线。** `e2e/design-atoms.visual.spec.ts` 截的是每个 `[data-specimen]` 元素（12 × 2 主题 × 3 视口）。把文档表塞进 specimen 内部，元素高度必变 → 72 张基线全红，等于用「补文档」换掉 M1-5 刚接线的视觉门禁。
2. **A 与卡片的「不改 12 个 specimen 结构」冲突。** 文档区只能放在 specimen 之外；那就不是「每个 specimen 下方加表」，而是「页末堆 12 段文档」，单页会到 2 万像素、无法定位。
3. **B 与 M2 P4 的文档站同构。** 每个组件一个稳定 URL（`/design/atoms/<slug>/`），M2 P4 可以直接加导航/检索/教程，不需要把单页再拆一次。
4. **B 的增量最小。** `/design/atoms` 只在页末追加一个 12 条链接的索引区（`data-docs-index`），specimen 结构、样式、脚本一律未动；实测 72/72 像素基线仍绿。

页面结构（每页固定七节 + 两个附录）：

| # | section id | 内容 |
|---|---|---|
| 1 | `purpose` | 用途 / 何时不用（DESIGN.md §5.6 原文口径） |
| 2 | `props` | 名称 / 类型 / 默认 / 取值 / 说明 |
| 3 | `slots` | 名称 / 必需 / 说明 |
| 4 | `states` | 状态 / 触发 / 视觉 token / ARIA |
| 5 | `a11y` | 语义元素 / 键盘 / ARIA / 对比度数字（light+dark）/ 焦点环 / 指针目标 / reduced-motion + 补充 |
| 6 | `tokens` | 消费的 token 白名单（颜色 / 度量 / 其他），每个名字都能在 `tokens.json` 解析 |
| 7 | `example` | 真实组件实例（同一组件、同一 props，直接可 Tab / hover） |
| A | `sizes` | 尺寸表（DESIGN.md 原表） |
| B | `forbidden` | 本组件专属禁止项（DESIGN.md 原文） |

## 2. 文件清单

新增（22 个源码文件 + 2 个测试/门禁文件 + 1 个 CI 文件改动）：

```
src/pages/design/atoms/button.astro       … skeleton.astro        12 个文档页
src/pages/design/_docs/AtomDoc.astro      七节版式（0 JS）
src/pages/design/_docs/DemoFrame.astro    示例画框（只做布局，token 取色）
src/pages/design/_docs/DocTable.astro     表格渲染（rich() 转义 + token 代码样式）
src/pages/design/_docs/index.ts           12 份数据注册表 + bySlug()
src/pages/design/_docs/rich.ts            反引号 / token → <code>，其余转义
src/pages/design/_docs/types.ts           DocEntry 类型（七项字段）
src/pages/design/_docs/data/*.json        12 份文档数据（中文）
scripts/gates/verify-atom-docs.mjs        文档门禁 D1–D8
e2e/design-atom-docs.a11y.spec.ts         36 个用例：结构 + axe（light/dark）+ 390 溢出
.github/workflows/ci.yml                  test job 加 D1–D7；gates job 构建后跑 D8
```

修改（2 个，均为增量）：

```
src/pages/design/atoms.astro   +27 行：页末文档索引（12 条 Link），specimen 未动
.github/workflows/ci.yml       +9/-1：文档门禁接线（见 §5）
```

未改：12 个组件实现、`tokens.json` / `tokens.css`、`DESIGN.md`、任何生产页面、`/design/atoms` 的 12 个 specimen 结构与样式。

## 3. 验收证据（真实命令输出）

### 3.1 `astro check` — 0 error

```
$ corepack pnpm exec astro check
Result (242 files):
- 0 errors
- 0 warnings
- 6 hints
```

### 3.2 `astro build` — 420 页（基线 408 → +12）

```
$ corepack pnpm exec astro build
[build] 420 page(s) built in 1m 17s
[build] Complete!
```

`dist/design/atoms/<slug>/index.html` 12 个全部存在；`/design/atoms/index.html` 含 `data-docs-index`。

### 3.3 原有原子门禁 — 18/18

```
$ node scripts/gates/verify-atoms.mjs
P1–P10 PASS · A1–A8 PASS
结果：18/18 PASS · 0 FAIL
```

### 3.4 新文档门禁 — 8/8

```
$ node scripts/gates/verify-atom-docs.mjs --dist
PASS  D1  12 份文档数据都在        src/pages/design/_docs/data/*.json 找到 12/12
PASS  D2  七项字段齐全且非空
PASS  D3  12 个文档页都在且用真实组件  src/pages/design/atoms/*.astro 找到 12/12
PASS  D4  token 名都能在 tokens.json 解析  扫描 31 个文件 · 去重 token 79 个 · 未解析 0
PASS  D5  没有 hex / rgb() / hsl()        字面颜色命中 0
PASS  D6  没有 Tailwind / @apply / @theme 语法命中 0
PASS  D7  尺寸字面量只剩 1px / 2px        白名单外命中 0
PASS  D8  构建产物：7 个 section + 无空表  12 页均 sections=7/7、tables=5
8/8 PASS
```

D2 的逐组件计数（props/slots/states/对比度行/token 颜色+度量）：

```
button      props=9  slots=3 states=6 contrast=6 tokens=13+16
link        props=6  slots=2 states=4 contrast=4 tokens=6+10
tag         props=7  slots=2 states=4 contrast=8 tokens=23+13
input       props=15 slots=2 states=5 contrast=5 tokens=13+16
card        props=5  slots=4 states=3 contrast=4 tokens=7+16
icon        props=4  slots=1 states=1 contrast=2 tokens=0+4   （颜色：无，唯一例外，见 §5.6.6）
avatar      props=7  slots=1 states=1 contrast=2 tokens=3+15
divider     props=4  slots=1 states=1 contrast=2 tokens=2+5
breadcrumb  props=3  slots=1 states=3 contrast=3 tokens=4+10
pagination  props=10 slots=1 states=6 contrast=4 tokens=10+11
alert       props=7  slots=2 states=2 contrast=7 tokens=17+12
skeleton    props=6  slots=1 states=1 contrast=2 tokens=2+13
```

### 3.5 Playwright — 120 passed

```
$ corepack pnpm exec playwright test \
    e2e/design-atoms.a11y.spec.ts \
    e2e/design-atom-docs.a11y.spec.ts \
    e2e/design-atoms.visual.spec.ts --reporter=line --retries=0
120 passed (1.3m)
```

拆开看：

- `design-atoms.a11y.spec.ts`：**12 passed**（原有门禁，未改一个用例；新增 12 条索引链接后焦点元素 55 → 67，ring 全部可见）
- `design-atom-docs.a11y.spec.ts`：**36 passed**
  - 12 × 结构（7 个 section 都在 / 5 张表无空表 / 示例画框 ≥1 / 无内联脚本、无 hydration island）
  - 12 × axe light+dark（每条 `violations=0 serious=0 incomplete=0 contrast=0`）
  - 12 × 390px 无横向溢出
- `design-atoms.visual.spec.ts`：**72 passed**（macOS 1% 阈值，证明 `/design/atoms` 像素未动）

### 3.6 约束类

```
$ grep -rnE 'tailwind|@apply|@theme' src/pages/design src/components/UI
（0 行，exit 1）

$ corepack pnpm exec prettier --check .
All matched files use Prettier code style!
```

`git status --short`：

```
 M .github/workflows/ci.yml
 M src/pages/design/atoms.astro
?? e2e/design-atom-docs.a11y.spec.ts
?? scripts/gates/verify-atom-docs.mjs
?? src/pages/design/_docs/
?? src/pages/design/atoms/
```

无生产页面 / 组件 / token / DESIGN.md 改动。

### 3.7 真实 CI（push 后）

提交 `f00a70c` → run [41677155120](https://github.com/Smart-Chou/zcblog-v2/actions/runs/41677155120)，**conclusion = success**：

| job | 耗时 | 结果 |
|---|---|---|
| `test` | 50s | Lint / tsc / unit / `verify-atoms` **18/18** / `verify-atom-docs` **8/8** |
| `visual` | 2m23s | 两遍各 **72 passed**（Linux 基线未动） |
| `gates` | 5m40s | 构建 **420 page(s)** + `Atom docs gate (dist)` 全 PASS（D1–D8） |

摘录：

```
gates · Build            [build] 420 page(s) built in 4m 9s
gates · Atom docs gate   PASS  D1 12 份文档数据都在（12/12）
                         PASS  D2 七项字段齐全且非空
                         PASS  D3 12 个文档页都在且用真实组件（12/12）
                         PASS  D4 token 名都能在 tokens.json 解析
test  · Atom / token gates  18/18 PASS · 0 FAIL
                             8/8 PASS
visual                     72 passed (30.4s) → 72 passed (30.1s)
```

## 4. 内容口径

- 文档正文用**中文**，与 `DESIGN.md §5.6` 同一口径；specimen 页保持原有英文，两页各说各的，不混半截翻译。
- 对比度数字一律抄 `§5.6.13-B` 的实测值（light / dark 两列），没有重新测量、也没有四舍五入；`Alert` 的链接色收敛单独注明（D-0104，dark 4.33 → 8.90）。
- 文档写的是**已发货的实现**，与规格有偏差时以实现为准并标注：Icon 的 `focusable="false"` 由浏览器默认行为覆盖（DynamicIcon 不透传属性）、Breadcrumb 未 import Link（自渲染 `<a>`）、Input 的 `requiredLabel` 是实现新增的可见标记 prop、Alert 子树内 `--color-fg-link` 局部收敛 → 都写进了对应页的 a11y 备注。

## 5. CI 门禁接线

| job | 步骤 | 作用 |
|---|---|---|
| `test` | `verify-atoms.mjs` + `verify-atom-docs.mjs` | D1–D7，不需要构建 |
| `gates` | 构建后 `verify-atom-docs.mjs --dist` | D8：7 个 section + 无空表 |

新增 e2e 用例（36 个）**未**接入 CI：与现有 `design-atoms.a11y.spec.ts` 同等地位（本地/手动跑），因为 CI 的 e2e 需要 `astro preview` + 浏览器，当前只有 `visual` job 有容器。M2 P4 若要把 a11y 门禁搬进 CI，这两份 spec 可以一起接。

## 6. 残余风险 / 给复核者的注意点

1. **文档是手写数据，不是从 DESIGN.md 自动生成。** DESIGN.md 改动后 12 份 JSON 不会自动跟；`verify-atom-docs.mjs` 只能保证字段齐全、token 可解析、无字面颜色，不能保证「数字仍与 §5.6.13-B 一致」。M2 P4 可考虑把 §5.6 解析成数据源。
2. **文档页没有像素基线**，只有 axe / 结构 / 390 溢出三类断言。纯版式回归（字号、间距）目前靠人工看。
3. **`Alert` 的 light 对比度一行写「—（未单独测量）」**：D-0104 只给了 dark 的 4.33 → 8.90，没有 light 数；不编数字。
4. **站点级脚本仍在。** 每个页面（含文档页）都会被全局集成注入一个 `/_astro/page.*.js`（swup / page-lifecycle），这不是文档页新增的 JS；e2e 断言的是「无内联脚本、无 hydration island」（12/12 通过）。真要 0 字节，需要单独讨论站点集成，不属于本卡。
5. **`sitemap` 已排除 `/design/`**，文档页不会被搜索引擎收录（与 specimen 页一致）；页面 meta 也是 `noindex, nofollow`。

## 7. 给 M2 P4 的复用建议

- 版式（`AtomDoc.astro` + `DocTable.astro`）与数据（`_docs/data/*.json`）已经解耦，M2 加 locale 时只需要给数据加一层 `locale → DocEntry`，不用重写版式。
- 检索可直接索引 12 份 JSON 的 `name/cn/purpose/props[].name`。
- 若 M2 要把文档页放进主导航，记得同步改 `@astrojs/sitemap` 的 `filter` 与 `noindex`。
