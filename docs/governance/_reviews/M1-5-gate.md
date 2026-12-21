# M1-5 门禁验收 · a11y + atom gates + 视觉/性能

- 日期：2026-11-03 · 执行/评审：`blog-qa` · 卡：`t_a4275cb0`（父卡 `t_ea720a8a` / M1-4）
- 被验对象（钉住）：`docs/DESIGN.md` **2622 行 / md5 `d681e87164ff6cdc9b9905167b1b8448`**；`src/styles/tokens/tokens.json` **339 行 / md5 `1550e00d4051815165353da25386b26b` / 132 个键**；12 个组件（10 atom + 2 molecule）
- 工具版本：Playwright **1.63.0** · axe-core **4.14.0**（已在 devDependencies，未新增依赖）· Node v26.0.0（CI 为 Node 24）
- **结论：实现与门禁 PASS；视觉门禁 = `local-only`，CI 未接线；PO 视觉签字待办（本报告不代签）**

| # | 验收项 | 结论 | 一句话证据 |
|---|---|---|---|
| 1 | `astro check` | **PASS** | 0 errors / 0 warnings / 6 hints（224 files） |
| 2 | `astro build` ≥ 408 页 | **PASS** | `408 page(s) built in 42.73s` |
| 3 | `check-tokens.mjs` 10/10 | **PASS** | `10/10 PASS · 0 FAIL`，exit 0 |
| 4 | 新增 atom/token 门禁 exit 0 | **PASS** | `verify-atoms.mjs` 18/18 PASS；负向测试 12 处注入全部 FAIL |
| 5 | axe 无 serious/critical | **PASS** | 6 组合 × 0 violations / 0 incomplete；moderate 0 |
| 6 | 键盘可达 + 焦点环可见 | **PASS** | 55 个可聚焦元素按 DOM 顺序全到，环 `2px solid var(--color-ring-focus)` |
| 7 | reduced-motion 无位移/闪烁 | **PASS** | running=0 / animated=0 / transitioning=0；`:active` 位移 < 0.5px |
| 8 | 视觉门禁 | **LOCAL-ONLY** | 72/72 本地通过；**CI 未接线，不冒充 CI 级通过** |
| 9 | 性能回归 | **PASS** | 文章页 JS p95 **34.5KB gz**（预算 40）；12 组件 0 JS |

---

## 1. a11y 门禁

### 1.1 命令

```bash
# 预览构建（playwright.config webServer = pnpm exec astro preview --port 4321）
npx playwright test e2e/design-atoms.a11y.spec.ts
```

用例 = light/dark × {390,768,1440} 共 6 条 axe 用例 + 键盘 3 条 + reduced-motion 1 条 + 12 specimen 存在性 1 条 = **12 passed (13.0s)**。

axe 配置：`runOnly: wcag2a/wcag2aa/wcag21a/wcag21aa/wcag22aa`，同时收 `violations` **和 `incomplete`**。
收 `incomplete` 的原因：axe 对「算不出来的对比度」不报 violation；把 incomplete 丢掉，等于让一个算不出的色对看起来像通过（本轮真实踩到过：主题切换的 150ms color transition 会让 `getComputedStyle` 读到过渡中间值）。

### 1.2 结果

```
[axe] light@390:  serious/critical=0 moderate=0 minor=0 incomplete=0 (contrast=0)
[axe] dark@390:   serious/critical=0 moderate=0 minor=0 incomplete=0 (contrast=0)
[axe] light@768:  serious/critical=0 moderate=0 minor=0 incomplete=0 (contrast=0)
[axe] dark@768:   serious/critical=0 moderate=0 minor=0 incomplete=0 (contrast=0)
[axe] light@1440: serious/critical=0 moderate=0 minor=0 incomplete=0 (contrast=0)
[axe] dark@1440:  serious/critical=0 moderate=0 minor=0 incomplete=0 (contrast=0)
```

**moderate：0**（无需要判定接受/拒绝的条目）。

### 1.3 本轮修掉的 1 个 serious（唯一的组件改动）

首次跑 axe 时 dark 三档全部报 `color-contrast`，2 个节点：

```
.alert__actions > div > .button--sm.button--secondary.button   # "Action"
div > .link--inline.link[href$="atoms/"]                       # "Details"
→ insufficient contrast 4.32 (foreground #e05d43, background #1b261f), expected 4.5
```

- **根因**：Alert 的 tone 底色是 `--color-status-success-bg`（dark `#1b261f`），放在 actions 里的 secondary Button 与 inline Link 都用 `--color-fg-link`（dark `#e05d43`）。`fg-link` 对 `bg-surface`（4.72）与 `bg-canvas`（5.15）都达标，但对 `status-*-bg` 只有 **4.33**——§5.6.13-B 的 37 行对比度表没有覆盖这个色对。§5.6.11 的 slots 表明确写着 `actions` 放「Button/Link」，`default` 允许富文本链接，所以这不是 fixture 乱用，是设计层的色对缺口。
- **修法**（`src/components/UI/atom/Alert.astro`，+8 行）：在 `.alert` 上把链接色收敛到 tone 安全的字色，利用自定义属性的继承覆盖子树里的两个组件，不需要 `:global` 去够子组件的内部类名：

```css
.alert {
    /* fg-link on status-*-bg is 4.32:1 in dark; Alert 子树内改用 fg-default */
    --color-fg-link: var(--color-fg-default);
}
```

- **修复后对比度**：dark `#c8c3b8` / `#1b261f` = **8.90**（修复前 4.33）。
- **破坏面**：只改字色，几何、下划线、描边、间距不变；可交互的第二通道仍是下划线与边框（G7）。`src/` 内除 `/design/atoms` 外**没有任何页面使用 `atom/Alert`**（`grep -rn "atom/Alert" src` 只命中该页），生产零影响。
- **视觉影响**：6 张 alert 基线重生成；逐像素比对 M1-4 基线：**623–647 px 变化 / 0.054%–0.139%**（light 0.054–0.135%，dark 0.056–0.139%，maxChannelDelta 89/118）。变化仅限 "Action" 按钮与 "Details" 链接的文字。

### 1.4 键盘走查（真实按键，不是静态检查）

```
[kbd] 55 focusable elements, ring samples=14
```

- 55 个可聚焦元素（含 readonly input；排除 disabled）逐个 `Tab`，记录 `data-kbd` 序号，与 DOM 顺序**完全一致**（`toEqual`）。
- 每个焦点元素都检查自身或 `.field__control`（Input 的 `:focus-within` 环是设计允许的等价替代）：`outline-style: solid`、`outline-width ≥ 2px`、`outline-color` 等于计算后的 `--color-ring-focus`（不是 UA 默认黑环）。
- Enter / Space / Esc：
  - `#theme-toggle`：Space → `aria-pressed` false→true；Enter → true→false；
  - 站内 Link + Enter → 真实导航（页面重载后 12 个 specimen 仍在）；
  - Input 输入 `query` → value 正确；Esc 后页面不崩；
  - disabled 按钮不可 Tab 到（Tab 序列里无 disabled）。
- `aria-current` **7 处**（Link current、Breadcrumb 末项、Pagination 当前页）；`aria-label` **25 处**（icon-only Button "Search"、Tag remove、Pagination prev/next…）；`aria-busy` **12 处**（4 个 loading Button + 8 个 Skeleton，全为 `"true"`，Skeleton 带 `role="status"`）。无「icon-only 且无 aria-label」的按钮。

### 1.5 reduced motion

`prefers-reduced-motion: reduce` 下：页面内 `document.getAnimations()` 运行中动画 **0**；`[data-specimen] *` 里 `animation-name ≠ none` 且 duration > 0 的元素 **0**；`transition-duration > 0` 的元素 **0**；按住按钮测 `:active` 的 `translateY(1px)`，矩形 y 位移 **< 0.5px**。Skeleton 微光与 Button spinner 的 `animation: none` 均生效。

---

## 2. 持久化 atom / token 门禁

### 2.1 新增脚本

`scripts/gates/verify-atoms.mjs`（纯 Node，零依赖，不读 worker scratch）：

| 组 | 检查 | 结果 |
|---|---|---|
| P1 | §5.6.1–§5.6.12 十二个小节齐全 | PASS |
| P2 | 五个字段（Props/Slots/States/可访问性/消费的 token）各 12 次 | PASS（Props=12 · Slots=12 · States=12 · 可访问性=12 · 消费的 token=12） |
| P3 | §5.6 无字面颜色 | PASS（0） |
| P4 | §5.6 无 palette 引用 | PASS（原始命中 2 = 规则原文；实际引用 0） |
| P5 | 本节 token 都来自 `tokens.json` | PASS（57 个 token，差集 0） |
| P6 | 尺寸字面量只剩 1px / 2px | PASS（1px×14 · 2px×6） |
| P7 | 状态词 ⊆ §5.4 八词闭集 | PASS（8 个词：active/default/disabled/focus-visible/hover/invalid/loading/selected） |
| P8 | 无 Tailwind 语法 | PASS（src/components + src/styles，0） |
| P9 | 无反引号 utility 类名 | PASS（0） |
| P10 | 每组件「非禁止段 token − 白名单」= ∅ | PASS（12/12，超出 0） |
| A1 | 12 个组件文件都在 | PASS（10 atom + 2 molecule） |
| A2 | 组件 0 字面颜色（N1） | PASS（命中 0；注释行豁免） |
| A3 | 组件 0 Tailwind 语法 | PASS（0） |
| A4 | 组件引用的 `--token` 都存在 | PASS（132 键，0 缺失） |
| A5 | 组件 0 JS（G8） | PASS（`<script>` / `client:*` 命中 0） |
| A6 | 交互组件统一焦点环（G4） | PASS（Button/Link/Tag/Input/Pagination） |
| A7 | 组件尺寸字面量白名单（G3） | PASS（0 处越界） |
| A8 | 组件无硬编码自然语言（G1） | PASS（0） |

```
结果：18/18 PASS · 0 FAIL        EXIT=0
```

### 2.2 脚本没有照抄 DESIGN.md 的三条 shell 单行命令（doc bug 登记）

| 门禁 | 文档命令的实际结果 | 脚本口径 | 判定 |
|---|---|---|---|
| P2 | 整篇 `grep -c "^\*\*Props"` = **13**（§5.1 模板也有一组五字段） | 只数 §5.6.1–§5.6.12 → **12** | 文档命令写错范围，契约本身是 12 |
| P4 | 整篇 `grep -c -- '--palette-'` = **2**，两行都是「禁止 palette」的规则原文（G2 行 + P4 自查行） | 排除规则原文，同时打印 raw=2 / 实际引用=0 | 文档命令会把自己的禁令判成违规 |
| P9 | 若按「`bg-`/`text-` 前缀」粗扫，`fg-link`/`bg-surface` 这类色对简写会误报 34 条 | 只认 Tailwind 取值形态（数字 / T 恤码 / 颜色-数字 / 分数） | 反例：34 → 0 |

这三条**没有改 DESIGN.md**（卡上「不做」项），只写进报告与脚本头注释；P2/P4 的 raw 计数在输出里保留，便于审计。

### 2.3 门禁不是空转：负向测试

在 scratch 里复制一份仓库结构，注入 12 类违规后跑同一脚本：`P2 P3 P4 P6 P7 P8 P9 P10 A2 A4 A5 A6 A7` 全部翻红，`exit code 1`，`missing FAIL: []`。

```
FAIL  P2  **Slots** 出现 11 次，期望 12
FAIL  P3  §5.6 内 hex/rgb()/hsl() 命中 1
FAIL  P4  --palette- 实际引用 1
FAIL  P5  tokens.json 里没有：--palette-paper-800
FAIL  P6  白名单外的尺寸字面量：12px
FAIL  P7  状态词不在 §5.4 闭集：pressed
FAIL  P8  src/styles/bad.css:1: .x { @apply gap-4; }
FAIL  P9  gap-4
FAIL  P10 Button 用了白名单外 token：--color-bg-selected
FAIL  A2  Card.astro:60: color: #123456;
FAIL  A4  --color-not-a-token（Avatar.astro）
FAIL  A5  Icon.astro:2: <script>void 0;</script>
FAIL  A6  Button 没有 :focus-visible / :focus-within 规则
FAIL  A7  Divider.astro:35: 13px
```

### 2.4 CI 接线（只接了 node 门禁）

`.github/workflows/ci.yml` 的 `test` job 增加一步（与本地同一条命令，不需要构建/浏览器）：

```yaml
- name: Atom / token gates (§5.6.13)
  run: node scripts/gates/verify-atoms.mjs
```

`package.json` 增加 `"gates:atoms": "node scripts/gates/verify-atoms.mjs"`。

**两个必须说清的前提**：

1. **本轮没有 push**，GitHub Actions 上未观察到这次运行的绿/红；命令与本地完全相同（纯文件 + Node，24/26 均可）。
2. `docs/DESIGN.md` 与 `scripts/gates/verify-atoms.mjs` 目前都还是 **untracked**（`git status` → `?? docs/`、`?? scripts/gates/verify-atoms.mjs`）。M1 合并时必须把 `docs/` 一起提交，否则这一步会红——这是有意的：门禁不能对「契约文件缺失」放行。若合并流程决定先不提 `docs/`，请把这一步暂时摘掉，而不是让脚本在没有 DESIGN.md 时静默跳过。

---

## 3. 视觉门禁策略（本轮最重要的一条结论）

> **visual gate = local-only，CI 未接线。不得声称「CI 已过」。**

### 3.1 现状与证据

| 项 | 事实 |
|---|---|
| 基线 | `e2e/__screenshots__/design-atoms/*.png`，**72 张**（12 × 2 主题 × 3 视口），2.2 MB |
| 本机运行 | `npx playwright test e2e/design-atoms.visual.spec.ts` → **72 passed (1.0m)**，exit 0 |
| 基线平台 | macOS。fixture 没有 `@font-face`，字体走系统栈（Georgia / -apple-system vs Linux DejaVu） |
| CI 是否有 Playwright job | **没有**。`ci.yml` 只有 lint/type-check/unit/build/verify-build/perf；`deploy.yml` 也不跑 Playwright |
| 本轮是否在 Linux 生成基线 | **没有**。本机 Docker daemon 未运行（`/Users/chowcong/.docker/run/docker.sock` 不存在），本轮也没有可用的 Linux runner |
| 阈值 | 仍是 M1-4 的 `maxDiffPixelRatio: 0.01`，**未抬高、未跳过任何 specimen** |

### 3.2 为什么不能直接把 macOS 基线接进 CI

字体度量差异会让 72 张全部 diff；把阈值抬高或跳过 specimen 是卡上明令禁止的「假过」。因此本轮选择**如实降级**：本地基线保留为本地参考，CI 不接线，报告明确标注 local-only。

### 3.3 顺带发现：1% 阈值对「小面积文字改色」偏松

本轮 a11y 修复把 alert 里 1 个按钮 + 1 个链接的文字从 `#e05d43` 改成 `#c8c3b8`，逐像素只变 **0.054%–0.139%**，所以视觉用例在**不改基线**的情况下仍然 72/72 通过。这不是放水（几何没变），但说明 `maxDiffPixelRatio: 0.01` 抓不到小面积文字颜色回归。建议在接 Linux 基线的那张卡里把阈值收紧到 `maxDiffPixels: 0` 或 `maxDiffPixelRatio: 0.001`（M1-4 已验证同机重渲染 0 像素差，技术上允许）。**本轮不动阈值**。

### 3.4 要把视觉门禁升级成 CI 级，需要做的四步（未执行）

1. 用与 `@playwright/test` 同版本的官方镜像（如 `mcr.microsoft.com/playwright:v1.63.0-noble`，拉取前先 `docker manifest inspect` 确认 tag 存在）构建：`corepack pnpm i --frozen-lockfile && corepack pnpm exec astro build`。
2. 在**同一镜像**里 `playwright test e2e/design-atoms.visual.spec.ts --update-snapshots` 生成 72 张 Linux 基线，存到**独立目录**（例如新增 `linux` project，`snapshotPathTemplate` 指向 `e2e/__screenshots__/design-atoms-linux/{arg}`）；macOS 基线继续留在原目录。
3. CI 加一个跑同一镜像的 job，跑**不带** `--update-snapshots` 的 `playwright test`；同 job 连跑两次 72/72 才算稳定。
4. 负向验证：改一个 token 值必须让 job 变红，否则等于没接。

在完成这四步之前，本节一律表述为 **local-only**。

---

## 4. 性能回归

| 项 | 数字 | 判据 |
|---|---|---|
| 12 个 atom 的 JS | **0 字节** | `verify-atoms.mjs` A5：12 个组件 0 个 `<script>` / `client:*` |
| `/design/atoms` HTML | **47,057 B** raw | `dist/design/atoms/index.html` |
| `/design/atoms` CSS | **34,680 B raw / 5,572 B gzip** | `dist/assets/atoms@_@astro.D3KOmtyK.css` |
| `/design/atoms` JS | **16,899 B gzip**（`page.DgdtAvVB.js`，swup 客户端，`@swup/astro` 对**所有页面**注入）+ **616 B** 页内主题切换 fixture | 不是 12 个组件带的 JS；组件 0 JS 已由 A5 证明 |
| 文章页 JS 预算 | p95 **34.5KB gz** / max **35.0KB gz**，门禁 40KB | `python3 scripts/gates/perf-budget.py dist` |
| 列表页 / 普通页 JS | 25.3 / 27.5KB gz（门禁 28 / 30） | 同上，**408 页 0 页超预算** |
| 构建页数 | **408** | `astro build` |

说明：`/design/atoms` 的 16.9KB gz swup JS 是集成层全站注入，不是本次 12 个组件引入；要把它从设计页摘掉得改 `astro.config.mjs` 的注入条件，会动到生产全站，超出本卡「不改生产页面」的范围，**登记不修**。

---

## 5. 变更清单与破坏面

| 文件 | 变更 | 破坏面 |
|---|---|---|
| `scripts/gates/verify-atoms.mjs` | 新增，P1–P10 + A1–A8 | 无（只读） |
| `e2e/design-atoms.a11y.spec.ts` | 新增，12 条用例（axe/键盘/aria/reduced-motion） | 无（只读） |
| `src/components/UI/atom/Alert.astro` | +8 行：`.alert` 内 `--color-fg-link: var(--color-fg-default)` | 仅 Alert 内含 Link/Button 时的字色；生产无使用点 |
| `e2e/__screenshots__/design-atoms/alert-*.png` | 6 张重生成 | 仅上述字色，623–647 px/张 |
| `package.json` | +`gates:atoms` 脚本 | 无 |
| `.github/workflows/ci.yml` | `test` job +1 步 | 纯 node 门禁；未在 GitHub 上观察到运行 |

未改：`DESIGN.md`、`tokens.json`、`tokens.css`、生产页面、视觉阈值、Playwright 版本、运行时依赖（axe-core 已在 devDependencies，未加 `@axe-core/playwright`）。

---

## 6. 复跑命令（逐条可复制；本机 `pnpm` 不在 PATH 时把 `npx` 换成 `corepack pnpm exec`）

```bash
node scripts/gates/verify-atoms.mjs          # 18/18 PASS, exit 0
node scripts/gates/check-tokens.mjs          # 10/10 PASS, exit 0
npx astro check                              # 0 errors
npx astro build                              # 408 page(s)
npx playwright test e2e/design-atoms.a11y.spec.ts     # 12 passed
npx playwright test e2e/design-atoms.visual.spec.ts   # 72 passed（仅 macOS 有效）
python3 scripts/gates/perf-budget.py dist    # 408 页，0 页超预算
npx tsc --noEmit                             # exit 0
npx prettier --check scripts/gates/verify-atoms.mjs e2e/design-atoms.a11y.spec.ts
```

注：本机 `pnpm` 未在 PATH，Playwright 的 `webServer` 需要 `pnpm exec astro preview`；本次用 corepack shim（`corepack pnpm`）跑通，未改仓库配置。

---

## 7. 待 PO 视觉签字（本报告不代签）

签字对象只有一处**视觉变化**：`alert-{light,dark}-{390,768,1440}.png` 六张里，"Action" 按钮与 "Details" 链接的文字颜色。

| 主题 | 修复前（fg-link） | 修复后（fg-default） | 对 tone 底对比度 |
|---|---|---|---|
| light | `#c84b31` | `#58413c` | 修复前 axe 未报 violation；修复后字色更深（不降级） |
| dark | `#e05d43` | `#c8c3b8` | **4.33 → 8.90**（axe 实测 4.32） |

请 PO 确认：**为了达到「axe 无 serious」的验收线，接受 Alert 内链接/次级按钮改为 `fg-default` 字色**（几何、下划线、描边不变）。若 PO 不接受这个视觉，替代路径只有两条，都需要改设计而不是改门禁：① 允许 `fg-link` 对 `status-*-bg` 走豁免（但验收要求无 serious，做不到）；② 新增一个 tone-safe 的链接色 token（要改 `tokens.json` / `DESIGN.md`，本卡禁止）。

签字的另一层含义：**视觉门禁本轮是 local-only**，PO 若要求 CI 级视觉门禁，需要另开卡按 §3.4 的步骤在 Linux 镜像重生成 72 张基线并接线。

---

## 8. 结论

- 机器可判的门禁全部 PASS：`astro check` 0 error、`astro build` 408 页、`check-tokens` 10/10、`verify-atoms` 18/18、axe 6 组合 0 serious/critical/0 moderate/0 incomplete、键盘 55/55 可达、reduced-motion 0 位移、文章页 JS 34.5KB gz < 40KB。
- 唯一门禁外的事实：**视觉门禁是 local-only，CI 未接线**；本轮不把 macOS 基线当 CI 门禁，也不抬高阈值。
- 一个真 a11y 缺陷（Alert tone 底色上的 `fg-link` 4.33:1）已修，破坏面已量化（6 张基线，0.054–0.139% 像素），等 PO 视觉签字。

---

## 9. PO 视觉签字记录（2026-11-03 23:42）与收尾复核（23:45）

**PO 决定（`docs/decision-log.md` D-0104 · M1-5）：**

1. ✅ 接受 `Alert` 内链接/次级按钮字色 `fg-link → fg-default`（dark 对 tone 底 4.33 → 8.90；几何/下划线/描边不变；6 张 alert 基线像素变化 0.054%–0.139%）。
2. ✅ 接受本轮视觉门禁为 **local-only，CI 未接线**；不把 macOS 基线当 CI 门禁，不抬高阈值、不跳过 specimen。
3. CI 级视觉门禁另开独立卡（`t_9d4f9b9e`：Linux 镜像重建 72 张基线 + 收紧阈值 + 负向验证）。

**被签字的报告版本**：276 行 / md5 `330a3f005a0152e7a2f157c5db35d17f`（即本文件 §1–§8）。§9 为签字后追加的记录，不改动被签字内容。

**收尾复跑（2026-11-03 23:44–23:45，工作树与签字时一致：`find src e2e -newer dist/index.html` 为空）：**

| 命令 | 输出 |
|---|---|
| `node scripts/gates/check-tokens.mjs` | 10/10 PASS · exit 0 |
| `node scripts/gates/verify-atoms.mjs` | 18/18 PASS（P1–P10 + A1–A8）· exit 0 |
| `npx playwright test e2e/design-atoms.a11y.spec.ts` | **12 passed (18.4s)** · axe 6 组合 `serious/critical=0 moderate=0 minor=0 incomplete=0` · `[kbd] 55 focusable elements, ring samples=14` · `[aria] current=7 label=25 busy=12` · `[motion] running=0 animated=0 transitioning=0` |
| `npx playwright test e2e/design-atoms.visual.spec.ts` | **72 passed (55.8s)** — macOS 本地基线，非 CI |
| `python3 scripts/gates/perf-budget.py dist` | 408 页 / 超预算 0 页；article JS p95 **34.5**、max **35.0**（门禁 40）；list 25.3；page 27.5 |

**结论**：M1-5 按 PO 签字收尾。机器门禁全部 PASS；视觉门禁状态维持 **local-only / CI 未接线**（与 D-0104 一致）。CI 级视觉门禁由 `t_9d4f9b9e` 承接。

**遗留观察（不在本卡范围内，未修改）**：

- `decision-log.md` 里 D-0104 出现两次（M1-1 复评、M1-5 签字），决策编号冲突，需 PO/PM 在下次追加时更正（日志只增不改，本卡不动）。
- 上述 D-0104 的「参考」行引用的是早期报告 md5 `e7273907…`（§2.4/§6 补丁前的旧值），定稿为 `330a3f00…`。

---

## 10. 状态更新：视觉门禁已升级为 CI 级（2026-11-03 · 卡 `t_9d4f9b9e`）

本节只追加状态，不改动 §1–§9（被签字内容仍为 md5 `330a3f00…` 的版本）。

- **作废两条表述**：§3 的「visual gate = local-only，CI 未接线」、§8 的「视觉门禁是 local-only」、§9 第 2 条的 local-only 结论——**自本条起不再成立**。
- **新事实**：`e2e/__screenshots__/design-atoms-linux/` 72 张 Linux 基线入库（在 `mcr.microsoft.com/playwright:v1.63.0-noble` 内生成）；`ci.yml` 新增 `visual` job，同镜像、不带 `--update-snapshots`、`--retries=0`、连跑两遍。真实 CI run [41671558318](https://github.com/Smart-Chou/zcblog-v2/actions/runs/41671558318) → `72 passed (29.2s)` + `72 passed (28.2s)`。
- **阈值**：Linux project 收紧到 `maxDiffPixels 0`；**macOS project 判定未动**（`maxDiffPixelRatio 0.01`，本地重建 408 页后仍 `72 passed`）。§3.3 里「1% 阈值抓不到 0.054%–0.139% 的文字改色」的问题在 CI 侧已消除（面积容忍为 0）。
- **负向验证**：探针分支 `probe/visual-gate-negative` 把 `palette.accent.500` 改成 `#2563eb`（`check-tokens` 仍 10/10）→ run [41672633774](https://github.com/Smart-Chou/zcblog-v2/actions/runs/41672633774) 的 `visual` job **15 failed / 57 passed**、job 红；恢复即绿。
- **对 §6 的一处纠正**：当时记录"本机 pnpm 不在 PATH，webServer 需要 `pnpm exec astro preview`"；现已把 webServer 改成 `./node_modules/.bin/astro preview --force`，不再依赖 PATH，也避免 `.astro/preview.json` 残留 pid 造成的假红。
- **待 PO/PM**：D-0104 第 2 条（接受 local-only）实质被本卡推翻，建议在 decision-log 追加一条新决策记录（日志只增不改，本卡不代写）。
- **细节**：`docs/_reviews/M1-5b-visual-ci.md`（阈值灵敏度实测边界、复现步骤、升级 Playwright 时镜像 tag 必须同版本）。

