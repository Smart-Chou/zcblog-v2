# t_72873bbc · DESIGN §3.4.7 口径与 bg-raised 契约的证据包

**日期**：2026-11-10 · **执行**：blog-pm · **结论见** `docs/decision-log.md` D-0154 / D-0155
**真源**：`docs/DESIGN.md` v1.1.0（md5 `2e7801576cddbc446db999fda8befcf3`）、`zcblog-v2/src/styles/tokens/tokens.json`（version 1.1.0）

---

## 0. 三个可复跑的脚本

| 脚本 | 层 | 读什么 | 用途 |
|---|---|---|---|
| `scripts/probe-player-contrast.py`（M8-4 已有） | token | `tokens.json` | 播放器那 9 组契约行 |
| `scripts/probe-surface-matrix.py`（本卡新增） | token | `tokens.json` | **表面 × 文本/边框全矩阵**（6 表面 × 4 文本 × 4 边框 × 2 主题） |
| `scripts/probe-surface-contrast-rendered.mjs`（本卡新增） | 渲染 | 真实 DOM 的 computed style | 把失败项**归属到语义表面**，抓「组件用错地方」 |

```bash
# token 层
python3 scripts/probe-player-contrast.py ../../WebSiteCode/zcblog-v2/src/styles/tokens/tokens.json
python3 scripts/probe-surface-matrix.py   ../../WebSiteCode/zcblog-v2/src/styles/tokens/tokens.json

# 渲染层（cwd = zcblog-v2；先起静态服务）
(cd ../../WebSiteCode/zcblog-v2/dist && python3 -m http.server 8799 --bind 127.0.0.1 &)
node scripts/probe-surface-contrast-rendered.mjs http://127.0.0.1:8799 \
     /music/ /friends/ /design/components/quote-card/ /design/atoms/input/ \
     --json docs/_reviews/t_72873bbc/rendered-census.json
```

渲染脚本有三个必须知道的坑（都已写进脚本头注释）：切主题后**必须掐掉 CSS transition** 再读（否则读到插值中间色，本卡初版就因此得到过一组假数据）；自定义属性用 `getComputedStyle` 读到的是**未解析的 `var()` 表达式**，要用探针元素解析；`[disabled]` 命中 WCAG 1.4.3 豁免，不能计 FAIL。

---

## 1. 发现 1 · §3.4.7 不是 4 行过期，是 **9 行**

方法：把 §3.4.7 表里的 25 行**逐行解析**（不是抽样），与 DESIGN.md 附录 C 脚本的实跑输出逐行比对。

| 场景 | 表里写的 | 附录 C 实跑 | Δlight |
|---|---|---|---|
| `fg-link / bg-canvas` | 5.76 / 5.15 | **8.02** / 5.15 | +2.26 |
| `fg-link / bg-surface` | 6.04 / 4.72 | **8.42** / 4.72 | +2.38 |
| `fg-code-accent / bg-sunken` | 6.83 / 5.37 | **9.35** / 5.37 | +2.52 |
| `fg-on-accent / accent-solid` | 4.66 / 5.15 | **6.75** / 5.15 | +2.09 |
| `fg-on-accent / accent-solid-hover` | 6.04 / 6.51 | **8.42** / 6.51 | +2.38 |
| `fg-default / bg-selected` | 8.09 / 9.39 | **7.93** / 9.39 | −0.16 |
| `ring-focus / bg-canvas` | 4.44 / 5.15 | **6.43** / 5.15 | +1.99 |
| `status-danger-fg / status-danger-bg` | 6.21 / 5.63 | **8.19** / 5.63 | +1.98 |
| `status-danger-solid / bg-canvas` | 4.44 / 5.15 | **6.43** / 5.15 | +1.99 |

**其余 16 行一致**；25 行全部仍 PASS（无一行变 FAIL）。所有差异都只在 light —— dark 不动，与 D-0148「dark 不变」一致。

### 1.1 归因：旧品牌红 ramp，不是口径分歧

| 证据 | 结果 |
|---|---|
| 用旧 `accent-500 = #C84B31` 算 `fg-on-accent/accent-solid` | 4.66 —— 与表里**逐位相同** |
| 同上算 `ring-focus/bg-canvas`、`status-danger-solid/bg-canvas` | 4.44 —— 与表里**逐位相同** |
| 旧 `accent-600` 要得到 `fg-link/bg-canvas = 5.76`，需 L≈0.1237 | `#B03F27`→5.58、`#A93C24`→5.96，旧 ramp 就落在这一带 |
| 口径差（oklab 真插值 vs 附录 B 声明的 sRGB 线性近似） | `bg-selected` 新值 7.93 vs 7.90，**差 0.03**；用旧 accent 走 oklab 得 **8.09**（= 表里值） |

结论：**9 行全部是 D-0148 换 accent 后没重算表**，不是 ratio 口径分歧。口径差比表格偏差小一个量级，不足以解释任何一行。
D-0148 正文自己写着新值（「accent 对纸底 4.44 → 6.43；链接 5.76 → 8.02；白字 4.66 → 6.75」），但落盘范围只写了「§3.4 同步 accent 表与示例」——§3.4.7 在同步时被漏掉。

### 1.2 为什么没人发现：**没有任何门禁比对这 25 个数字**

| 门禁 | 实际判据 | 对这 9 行 |
|---|---|---|
| G-T1 生成物一致 | `tokens.css` 与 JSON 逐字节 | 不涉及 |
| G-T2 深浅键对齐 | light/dark 键集合 | 不涉及 |
| G-T3 表—码一致 | §3.4 表首列 `--color-*` 键集合 = JSON semantic 键集合 | **只认键名，不认数值** |
| G-S6 快照 md5 | 快照 = 真源 md5 | 只保证「搬得一致」，不保证「搬得对」 |

`docs/DESIGN.vendor.json` 里 `resyncWhen` 明写「只改数值不需要重同步——G-T3 只认键名，不认数值」。也就是说 §3.4.7 这 25 行从落地起就**只能靠人肉重跑**，所以 D-0148 一改 accent 就静默过期。建议补一道数值门禁（见 `patch-spec.md` §4）。

---

## 2. 发现 2 · `bg-raised` 深色承载 `fg-muted` / `border-default` 不达标（且矩阵缺结论）

### 2.1 token 层全矩阵（`probe-surface-matrix.py`，门槛 4.5 / 3.0）

| 文本 | bg-canvas | bg-surface | **bg-raised** | bg-hover | bg-sunken | bg-muted |
|---|---|---|---|---|---|---|
| fg-heading | 16.29/15.89 | 17.09/14.57 | 17.09/12.42 | 15.45/13.12 | 15.45/13.12 | 14.66/13.44 |
| fg-default | 8.95/10.57 | 9.39/9.69 | 9.39/8.27 | 8.49/8.73 | 8.49/8.73 | 8.05/8.94 |
| fg-muted | 4.64/5.14 | 4.87/4.71 | **4.87/4.02 ⚠** | 4.41/4.24 ⚠ | 4.41/4.24 ⚠ | 4.18/4.34 ⚠ |
| fg-subtle | 4.64/6.89 | 4.87/6.32 | 4.87/5.39 | 4.41/5.69 ⚠ | 4.41/5.69 ⚠ | 4.18/5.83 ⚠ |

| 边框 | bg-canvas | bg-surface | **bg-raised** | bg-hover | bg-sunken | bg-muted |
|---|---|---|---|---|---|---|
| border-subtle | 1.20/1.37 ⚠ | 1.26/1.25 ⚠ | 1.26/1.07 ⚠ | 1.14/1.13 ⚠ | 1.14/1.13 ⚠ | 1.08/1.16 ⚠ |
| border-default | 3.04/3.32 | 3.19/3.04 | **3.19/2.59 ⚠** | 2.88/2.74 ⚠ | 2.88/2.74 ⚠ | 2.74/2.81 ⚠ |
| border-strong | 4.64/5.14 | 4.87/4.71 | 4.87/4.02 | 4.41/4.24 | 4.41/4.24 | 4.18/4.34 |
| border-accent | 6.43/5.15 | 6.75/4.72 | 6.75/4.02 | 6.10/4.25 | 6.10/4.25 | 5.79/4.35 |

**合法档位（两主题都过线）**

- `fg-heading` / `fg-default`：6 个表面全可用。
- `fg-muted`：**只有 bg-canvas / bg-surface**（4 个表面不合格）。
- `fg-subtle`：bg-canvas / bg-surface / **bg-raised**（light 与 fg-muted 同值，所以 light 零视觉变化）；bg-hover / bg-sunken / bg-muted 在 **light** 不合格（4.41 / 4.41 / 4.18）。
- `border-default`：**只有 bg-canvas / bg-surface**。
- `border-strong`：6 个表面全可用（最差 4.02）。
- `border-subtle`：**一个都不能承担 3:1**（那是装饰性的定义，见 §3.4.3）。

### 2.2 渲染层实测（真实 Chromium，4 页 × 2 主题）

结果落在 `docs/_reviews/t_72873bbc/rendered-census.json`。与本卡直接相关的两条：

| 页面 | 主题 | 元素 | 边框色 | 归属表面 | 比值 | 门槛 |
|---|---|---|---|---|---|---|
| `/design/components/quote-card/` | dark | `div.stage__controls > a.btn` | `rgb(97,104,118)` = ink-450 | **bg-raised** | **2.59** | 3.0 |
| `/friends/` | dark | `a.friend-card` | `rgb(42,46,56)` = border-subtle | bg-raised | 1.07 | 3.0（装饰性，豁免） |

`2.59` 与 token 层 `border-default / bg-raised` 的 dark 值**逐位相同**，说明该组件正是把 `border-default` 放在浮层上。
渲染普查同时给出：**这 4 页**文本层 dark **0 FAIL**（说明 light 值都已随主题翻转，之前那次 11 条 FAIL 是读到 CSS transition 中间色的假数据）；light 有 4 处 4.41（`fg-muted` 落在 `bg-hover` 上：`/music/` 与 `/friends/` 各两处，导航搜索触发器与菜单标签）。

> 这里要诚实标注一处口径争议：15 处「控件边框 = border-subtle（1.07–1.26）」是否算 WCAG 1.4.11 违规取决于该边界是否「识别控件所必需」——带文字标签的按钮可以主张不是。本卡只把它记为**同一类问题的第二面**（边界职责 vs 表面），不在结论里当违规计数。

### 2.3 影响面（静态普查，块级：同一 CSS 块内同时出现表面与文本/边框）

`bg-raised` 的同块消费者只有 3 处：

| 位置 | 选择器 | 同块用到的 | 判定 |
|---|---|---|---|
| `src/styles/pages/music.css:218` | `.music-player__body` | `border-subtle` + 子级 `fg-muted`→已被 blog-fe 改为 `fg-subtle`（同文件 250 行注释） | 已就地修 |
| `src/components/UI/FriendPill.astro:74` | `.friend-card` | `border-subtle`（装饰性） | 合规 |
| `src/pages/design/components/quote-card.astro:313` | `.btn` | `border-default` | **dark 2.59 FAIL**（渲染实测同值） |

`bg-muted` / `bg-sunken` 上承担 3:1 的 `border-default` 还有 6 处同块命中：`.alert--neutral`（Alert，2.74/2.81 双主题不合格）、`.donations-state`、`.entities-state`、`.friends-state`、`.talks-state`、`.ovl__kbd`。

### 2.4 为什么不能选 B（改 `ink-800`）

dark 的 `bg-raised` 已比 `bg-surface`（ink-875）**亮一档**，这是 §3.8 Dark Elevation Rule 唯一可用的层级手段（深色下阴影不可见）。把 `ink-800` 压到能承载 `fg-muted`（需 L ≤ 0.0145，即比 ink-875 还暗）等于让「浮层」比「卡片」更暗，层级反转；同时 `bg-raised` 是 52 键之一，属 major，全部 dark 基线重出。
`fg-muted` 侧下调也不是 token 层能解的：dark 要把 ink-300 提到 `#958F83` 才够（L 0.2403→0.2753），那已经超出「同一档」的语义。

---

## 3. 顺带发现（都是文档层，非本次决策）

1. `§3.13` 迁移行 `--color-text-secondary → --color-fg-muted` 写着「`#78716c` → `#635d59`」，而 `§3.3.1` 与 `tokens.json` 的 `paper-600` 都是 **`#866b66`**。旧的箭头值没跟着 palette 更新。
2. `§3.12.1` 的结构示例里 `"accent": { "300", "500", "700" }` 少了 400/600（实际 5 档），且没有 `/* … */` 省略号。
3. `/music/` 页 `.music-track__link` 一类元素仍靠 legacy 变量取色；`tokens.css` 与 `tokens.json` 的 palette/semantic 实测一致（本卡跑过逐键比对，0 漂移），但页面 CSS 的迁移度不齐 —— 这是 M2 的既有边界，不在本卡范围。

---

## 4. 复跑与自检

- 三个脚本均为 stdlib / 已装依赖，无网络。
- 25 行比对脚本（临时）逻辑：正则解析 `§3.4.7` 表 → 跑附录 C → 逐行比 Δ；表内 25 行、实跑 25 行、不一致 9 行，与本文一致。
- 渲染普查初版有假数据（CSS transition 未掐），已修正并重跑；修正前后 `/friends/` dark 文本 FAIL 从 11 变为 0 —— 这条差异本身是「读中间色会造假」的实证，写在这里防止下一个人再踩。
