# M2-3 · P-02 文章详情 — 验收证据

卡：`t_1f5246c1` · Owner `blog-fe` · 2026-11-04 · 计划 `19-m2-plan.md` §3 M2-3

## 1. 门禁（全部 exit 0）

| 命令 | 结果 |
|---|---|
| `node scripts/gates/check-tokens.mjs` | **10/10 PASS** |
| `node scripts/gates/verify-atoms.mjs` | **18/18 PASS** |
| `node scripts/gates/verify-surface-tokens.mjs` | **PASS** `pages_hits=7(legacy frozen, new=0)` `new_hits=0` `baseline=84/84` |
| `node scripts/gates/verify-component-inventory.mjs` | **PASS** `atoms=12 ui=23 page-organisms=11 layout=1 dup=0 total=47` |
| `npx astro check` | **0 errors / 0 warnings / 6 hints**（241 文件） |
| `npx astro build` | **420 page(s) built**，exit 0 |
| `python3 scripts/gates/perf-budget.py dist` | 扫描 420 页 · **超预算 0 页** |
| `npx playwright test e2e/design-atoms.visual.spec.ts` | **72 passed** |

`src/components/Article/**` 实测颜色字面量 **0 条**（`grep -c` 无命中，基线里也没有这些文件），本卡没有新增硬编码设计值。

## 2. 性能（P6 判据并列）

`perf-budget.py` 输出行：

```
类型         页数  HTML p95  JS p95    JS 最大     门禁     目标      差距
article    85     176.8    34.5     35.0     40    100   -65.5
list      286      64.7    25.3     26.0     28    100   -74.7
page       49      81.2    27.5     27.5     30    100   -72.5
```

**文章页 JS p95 = 34.5 KB，判据 ≤ 40 KB，余量 5.5 KB**（与 M1 基线 34.5 KB 持平，本卡 0 增长）。
HTML p95 176.8 KB < 门禁 215 KB。

## 3. e2e（`e2e/pages-article.spec.ts` + `e2e/article.spec.ts`）

- 带证据截图：`ARTICLE_SHOTS=1` → **33 passed, 1 skipped**（跳过项 = EN 路由，见 §6）
- 不带截图（常规 CI 口径）：**29 passed, 5 skipped**（4 条截图用例 + EN 路由）
- 要求 ≥12 passed ✅；`e2e/article.spec.ts` **原有 5 条用例一字未改**，只在文件末尾追加 4 条断言。

关键实测值（原样取自运行日志）：

```
[h1]      1 个 h1，32 个进大纲的标题，0 处跳级（另有 4 个 aria-hidden 的 aside 标题）
[cls]     article @1440 = 0.0031                       （判据 ≤0.05）
[motion]  探针 8 个，运行中动画 0，位移 0                （判据 0 / <0.5px）
[kbd]     visited=101/101 unreachable=[]                （Tab 顺序 = DOM 顺序）
[kbd]     页面内焦点环 samples=8 颜色偏差=0
[toc]     构建产物：29 个目录锚点，6 个可折叠一级项，0 个缺 id   （D-0082）
[toc]     no-js：29 个目录链接，点击 #准备工作 命中标题          （无 JS 仍可跳）
[toc]     点击 #前言 → 标题 top=117.0px（页头 72.0px）
[progress] scaleX: top=0 mid=0.538103                   （D-0089 节流策略未动）
[share]   关闭态请求 39 个，QR 相关 0
```

横向溢出：`light/dark × 390/768/1440` 六组合全过（`scrollWidth <= clientWidth + 1`）。

## 4. axe（wcag2a/aa + wcag21a/aa + wcag22aa）

```
[axe] light@1440 文章主体 .post: serious/critical=0 moderate=0 minor=0 incomplete=0
[axe] light@1440 目录 .toc:     serious/critical=0 moderate=0 minor=0 incomplete=0
[axe] dark@1440  文章主体 .post: serious/critical=0 moderate=0 minor=0 incomplete=0
[axe] dark@1440  目录 .toc:     serious/critical=0 moderate=0 minor=0 incomplete=0
[axe] light@1440 整页 document: serious/critical=0 moderate=0 minor=0 incomplete=2
[axe] dark@1440  整页 document: serious/critical=1 moderate=0 minor=0 incomplete=2
```

整页 document 的 3 条全部落在**共享 chrome**（页头/页脚），与 M2-2 首页同源存量：`color-contrast ×1`（dark）、`aria-prohibited-attr ×1`、`incomplete ×2`；文件边界外，转 M2-12 统一处理。

目录文字对比度实测（元素自带不透明底色，故可算）：二级项 light **4.87:1** / dark **6.32:1**，激活项 6.04:1 / 4.72:1，均 ≥ 4.5:1（AA）。

## 5. 截图（`docs/_reviews/M2-3-article/`，22 张）

| 组 | 文件 |
|---|---|
| 正文整页 | `article-{light,dark}-{390,1440}.png` |
| 分享 | `share-{light,dark}-{390,1440}.png` |
| 版权 | `license-{light,dark}-{390,1440}.png` |
| 相关 | `related-{light,dark}-{390,1440}.png` |
| 目录 | `toc-{light,dark}-1440.png` |
| 页头 | `masthead-{light,dark}-{390,1440}.png` |

## 6. 本轮修掉的问题（run 24 超时后的收口）

1. **真问题**：目录是滚动容器，边缘条目被裁 → axe 无法确定背景色 → `color-contrast incomplete ×5`。修法：`.toc-link` 显式给不透明底色（视觉不变，axe 可从元素自身取背景）。
2. **真问题**：版权协议链接的焦点环用了全局旧的 `--color-accent`（`rgb(194,65,59)`），不是 `--color-ring-focus`。修法：`.post` 内 `a/button/summary/[tabindex]:focus-visible` 收口到 `--color-ring-focus`。
3. 测试侧：`location.hash` 会把中文锚点百分号编码 → 比对前 `decodeURIComponent`。
4. 测试侧：可聚焦元素枚举漏了原生 `<summary>`（`<details>` 开关），导致 Tab 序号错位。
5. 测试侧：目录跳转判据从「绝对 160px」改为「在固定页头下方且 ≤ 页头 +160px」——tocbot 的 `scrollSmoothOffset` 是 -100px，原阈值与真实行为不符。

## 7. 已知偏差 / 边界说明

- **EN 路由无内容可验**：内容仓 89 篇文章全是中文（无 `lang: en`），`/en/article/*` 路由集合为空。EN 用例按「无内容」跳过并注明原因，中文页与 EN 路由共用同一版式文件（`MarkdownLayout` + `en/article` 路由仅 2 行差异）。加英文文章后该用例自动变真断言。
- **标题跳级检查**排除 `aria-hidden="true"` 的 `:::tip` `<h5>`：那是 markdown 扩展产物，不进文档大纲，不属于本页版式（文件边界外）。
- **无 JS 目录**用 Chromium `javaScriptEnabled: false` 验证：构建产物里 29 个锚点 + 标题，点击可命中目标标题。
- **chrome 焦点环**仍是旧 `--color-accent`（`rgb(194,65,59)`，6 个样本全在共享 Header/Footer）；`.post` / `.toc` 内偏差 0。转 M2-12。
- `docs/component-inventory.json` 的 usage 快照有漂移提示（`tag 3/13→4/14`、`card 6/15→7/16`），门禁 exit 0；该文件不在本卡边界，留给 M2-10 文档站一次性 `--update`。
