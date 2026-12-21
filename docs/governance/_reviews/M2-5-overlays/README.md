# M2-5 · O-01 Overlay 组 验收记录

commit `83d6e86` · 2026-11-04 · 卡 `t_3548e4a5`

## 1. 关闭态（0 节点 / 0 请求 / 0 初始化）

| 页面 | `[data-overlay]` 数 | 关闭态 overlay 资源请求 |
| --- | --- | --- |
| `/`（首页） | 0 | 0 |
| `/article/blog-as-a-product/` | 0 | 0 |
| `/redirect/?url=bbb`（无效目标） | 0 | 0 |

判据：`e2e/overlays.spec.ts`「关闭态：首页 / 文章 / 守卫三类页均 0 个 [data-overlay]，且不下载 overlay 基座」。
基座本身按需 `import()`，从没点过任何 overlay 的页面连 `overlay.*.js` 都不请求。

## 2. 打开态资源清单（open 与关前后对比）

| overlay | 打开时新增 overlay 相关资源 |
| --- | --- |
| search（Pagefind） | `overlay.js` + `pagefind.js` + `pagefind-worker.js` + `pagefind-component-ui.js/.css`（内容模块，D-0053 既定成本） |
| share | `overlay.js` |
| lightbox | `overlay.js`（原图由 Fancybox 自身按需拉） |
| shortcuts | `overlay.js` + `overlay-sheets.js` |
| gestures | `overlay.js` + `overlay-sheets.js` |
| redirect | 0（页级矩形，构建期即静态） |

关闭后 600ms 静默窗口内 overlay 资源增量 = 0（逐 overlay × 双主题各测一次）。

## 3. axe（6 overlay × 2 主题，scope = overlay 子树）

```
search    @light serious=0 incomplete=0     search    @dark serious=0 incomplete=0
share     @light serious=0 incomplete=0     share     @dark serious=0 incomplete=0
lightbox  @light serious=0 incomplete=0     lightbox  @dark serious=0 incomplete=0
shortcuts @light serious=0 incomplete=0     shortcuts @dark serious=0 incomplete=0
gestures  @light serious=0 incomplete=0     gestures  @dark serious=0 incomplete=0
redirect  @light serious=0 incomplete=0     redirect  @dark serious=0 incomplete=0
```

tags: wcag2a/aa · wcag21a/aa · wcag22aa。document 级存量债（共享 Header/Footer）不属本卡，归 M2-12。

## 4. 体积

| 产物 | gz |
| --- | --- |
| `overlay.[hash].js`（基座，按需） | 1487 B（<2KB 预算 ✅） |
| `overlay-sheets.[hash].js`（速查面板，二次按需） | 1153 B |
| `src/styles/pages/overlays.css` | 2676 B（0 颜色字面量） |

文章页 JS p95：M1 基线 34.5KB → **37.9KB（+3.4KB）**。理由：`Search.astro` / `PostShare.astro` 的
模块脚本因为含 `import()`，Astro 无法再内联，必须外置成独立文件（1.64KB + 1.69KB gz ≈ +3.3KB）——
这是「overlay 基座按需加载」的直接代价，字节并没有变多（同一段代码从 HTML 内联挪到独立 chunk），
换来的是 420 页里没有任何一页首屏加载 overlay 基座。list 页 JS 27.0KB（门禁 28）、page 29.1KB（门禁 30）、
404 页与 /design/atoms 不计入首屏 overlay 成本。perf-budget：420 页 0 超预算。

## 5. 交互

- `mod+k` 开搜索（热身钩子，模块未加载也能开）、Esc 关、焦点回到 `pagefind-modal-trigger button`。
- `?` 开快捷键速查；Esc 关后焦点回到 `#nav-menu-btn`；Tab 连按 6 次不逃出遮罩（手写 trap，13 行）。
- 手势入口：1440 隐藏、390 可见（`.nav-dropdown-extra--gesture`）。
- reduced-motion：`getAnimations().filter(running) = 0`（速查表 / 搜索各测一次）。
- 层级：遮罩 z-index 1100，盖过目录 90 / 回到顶部 100 / 阅读进度 1000（实测穿透后修的，e2e 用
  `elementFromPoint` 兜回归）。`tokens.json` 不在本卡边界，z 轴收口留给 M2-12。

## 6. 门禁

```
check-tokens       10/10 PASS
verify-atoms       18/18 PASS
verify-surface     PASS  pages_hits=7(legacy frozen, new=0) baseline=74/84
astro check        0 errors / 0 warnings / 6 hints
astro build        420 page(s)
perf-budget        0 页超预算
e2e                29 passed（overlays + search）
design-atoms.visual 72 passed
package.json       dependencies 0 变化（无 diff）
```
