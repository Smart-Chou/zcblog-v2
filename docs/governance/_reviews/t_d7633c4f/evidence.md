# t_d7633c4f · `/music/` 页内播放器在 `bg-raised` 上的深色对比度收口

日期：2026-11-10 · 执行：blog-fe · 提交：`46335c2`（本地 main，未 push）

---

## 1. 改了什么（只动颜色，不动结构 / 间距 / 字号）

| 位置 | 属性 | 改前 | 改后 | 依据 |
|---|---|---|---|---|
| `.music-player__label` | `color` | `--color-fg-muted` (4.87 / **4.02**) | `--color-fg-subtle` (4.87 / **5.39**) | 1.4.3 文本 ≥4.5 |
| `.music-player__body` | `border` | `--color-border-default` (3.19 / **2.59**) | `--color-border-subtle` (1.26 / 1.07) | §3.8 装饰性纸边（登记豁免），D-0158 |
| `.music-player__close` | `border` | `--color-border-default` (3.19 / **2.59**) | `--color-border-strong` (4.87 / **4.02**) | 1.4.11 控件边界 ≥3.0 |

（表格里 "light / dark"。探针口径 = `scripts/probe-player-contrast.py`，DESIGN 附录 C 同款。）

**两种边界的选择都写清是哪一种：**

- `.music-player__body` 的面板外框 = **装饰性 hairline**（§3.8 Border Ground Rule 的「纸边」）。
  它只回答「这是一张纸」，不承担「识别控件」职责，所以落到 `border-subtle` 并登记豁免
  （1.26 / 1.07，不设 3:1）。原来的 `border-default` 是错的档：那个 token 的职责是
  「识别控件」（canvas 上 3.04 / 3.32），放在 `bg-raised` 上反而只有 2.59，连自己的契约都不到。
- `.music-player__close` 的胶囊描边 = **真控件边界**。按钮自身底色是 `bg-surface`，
  与卡片 `bg-raised` 只差 **1.17**，描边是它唯一「我按得动」的线索 → 必须 ≥3:1，用 `border-strong`。

D-0158（blog-pm，2026-11-10）把这条升成系统规则：`bg-raised` 上次级文本一律 `fg-subtle`、
控件边界一律 `border-strong`。本卡的就地修补与之完全一致，无返工。

## 2. 扫面板才暴露的三处既有缺陷（同批修掉）

原有用例只在**关闭态**跑 axe —— 那时页面上还没有 `.music-player__body` 这个节点，
所以下面三条从来没被扫到过（这就是 4.02 / 2.59 能活到今天的机制）：

| 位置 | 症状 | 处理 | 改后数值 |
|---|---|---|---|
| `.music-player__link` | 1.4.1：行内链接只靠颜色区分（DESIGN §Link 明确要求「常驻下划线」） | 下划线改常驻，不再等 hover | — |
| `.music-player__link` | 1.4.3：`fg-link`(accent-400) 在 `bg-raised` 上 dark **4.02** | 正文色 + 强调色下划线（系统没有「raised 上的链接文字」一档，上一档 accent-300 被 `fg-link-hover` 占着） | 9.39 / **8.27** |
| `.music-player[data-music-player-state="error"] .music-player__label` | 错误态底换成 `status-danger-bg`，`fg-subtle` 的浅色档只有 **3.86** | 错误态标签回到 `fg-default` | **7.44** / 9.15 |

> 第二项留给 token 侧的判断：要不要新增 `link-on-raised` 一档，见 t_72873bbc。
> 本卡不碰 `tokens.json` / `DESIGN.md`。

## 3. 验证（实跑，可复现）

### 3.1 探针（新增 D / D2 两节，读 `music.css` 实际消费的 token）

```
$ python3 scripts/probe-player-contrast.py <repo>/src/styles/tokens/tokens.json
D · 落地校验（/music/ 页内播放器 music.css）
| .music-player__label            | color  | fg-subtle     | bg-raised | 4.87 | 5.39 | ≥4.5 | PASS |
| .music-player__close            | border | border-strong | bg-raised | 4.87 | 4.02 | ≥3.0 | PASS |
| .music-player__notice           | color  | fg-default    | bg-raised | 9.39 | 8.27 | ≥4.5 | PASS |
| .music-player__link             | color  | fg-default    | bg-raised | 9.39 | 8.27 | ≥4.5 | PASS |
| .music-player__body             | border | border-subtle | bg-raised | 1.26 | 1.07 |  —   | INFO 豁免 |
| .music-player[...="error"] __label | color | fg-default   | status-danger-bg | 7.44 | 9.15 | ≥4.5 | PASS |

D2 · 禁用组合（出现即 FAIL）
| __body  | border | border-default | OK（现为 border-subtle） |
| __label | color  | fg-muted       | OK（现为 fg-subtle）     |
| __link  | color  | fg-link        | OK（现为 fg-default）    |
| error __label | color | fg-subtle   | OK（现为 fg-default）    |

FAIL 行数 = 0   （exit 0）
```

**为什么加了 D 节**：A/B/C 三节读的是 `tokens.json`，改组件不会让 B 表里
`fg-muted / bg-raised` 的 ⚠ 消失——那是 token 侧的账（t_72873bbc）。卡片验收要的是
「代码不再消费这两组组合」，所以 D 节直接解析 CSS 的声明并复算。
负向验证：把两处改回去的临时 CSS 跑一遍 → `FAIL 行数 = 5, exit 1`（检查不是空转）。

### 3.2 axe（新增面板用例）

`e2e/pages-music.spec.ts` 新增 `5b`：无源态 + 错误态 × light/dark 各扫一次
（作用域 `[data-music-player-mount]`，`violations` 与 `incomplete` 都必须为空）。

```
$ playwright test e2e/pages-music.spec.ts -g "axe music"
4 passed   # axe music light / dark（关闭态，原有）+ axe music player panel light / dark（新增）
[axe] player panel light: no-source + error 均 0 violations / 0 incomplete
[axe] player panel dark:  no-source + error 均 0 violations / 0 incomplete
```

`incomplete` 也断言为空 —— axe 判不出颜色的行（例如渐变底）不会静默混过去。

### 3.3 行为回归

`关闭态 0 请求` / `点『试听』才加载 chunk + Esc 归还焦点` / `有源条目 1 次音频请求` /
`overflow` / `契约` / `h1` / `证据截图` 全部通过，唯一一次红是
`关闭后不该再产生请求`（`requests.length` 51 → 54）。独立脚本复现后确认那 3 个请求是
`/rss.xml`、`/sitemap-0.xml` 的**页面级** fetch（与播放器无关，2/3 次复现会晚到），
单跑该用例必过 —— 属既有 flaky 断言，不是颜色改动的后果。

`空数据可构建` 用例在同一轮里失败：`dist/.prerender/assets/*.js` 被**并发兄弟卡的 astro build**
覆盖（同一工作树多卡同跑）。与本卡改动无关，已在卡里记为共享工作树的竞争问题。

### 3.4 gates

`verify-atoms` / `verify-component-inventory` / `verify-doc-drift` / `verify-surface-tokens` /
`verify-entities` / `verify-package-boundary` / `verify-overlay` / `verify-icon-sprite` → **8/8 OK**。

两个非本卡的红：

- `verify-atom-docs`：缺 `dist/design/atoms/skeleton/index.html` —— 共享 `dist/` 正在被兄弟卡重建，产物不齐。
- `check-tokens`：`DESIGN.md` 快照 md5 过期（真源刚被 D-0158 改过，仓库快照未重同步）—— token 侧的事。

### 3.5 视觉 diff

面板元素截图（1440 宽 @2x，2186×322），改前 vs 改后逐像素比对（阈值 ±2/通道）：

| 主题 | 差异像素 | 占比 |
|---|---|---|
| light 无源态 | 12 447 / 703 892 | **1.768 %** |
| dark 无源态 | 13 484 / 703 892 | **1.916 %** |

差异集中在：卡片外框 1px、关闭按钮胶囊描边、`正在播放` 标签、链接下划线。
布局零位移（字号 / 间距 / 结构未动，`:3600` 行内高度不变）。
light 下的 `fg-muted → fg-subtle` **零视觉变化**（同值 `paper-600`），light 的 diff 全部来自两处边框 + 下划线。

截图（同目录）：

- `panel-light-before.png` / `panel-dark-before.png` —— 改前
- `final-panel-light-nosource.png` / `final-panel-dark-nosource.png` —— 改后
- `final-panel-light-error.png` / `final-panel-dark-error.png` —— 改后错误态

**已知的视觉取舍**：深色下卡片外框从 `border-default`(#616876, 2.59) 降到 `border-subtle`(#2a2e38, 1.07)，
纸边几乎只剩「表面亮度差 + 圆角」在交代层级（`bg-raised` vs `bg-canvas` = 1.28）。
这是 §3.8 / §3.14.4 已经登记的取舍：装饰性 1px 不设门槛，抬升感在深色由
`border + 亮度差` 表达。若设计要求「深色下浮层要有可见描边」，那需要一个新的
「decorative border for raised」档，属于 token 侧决策（t_72873bbc），不在本卡。

## 4. 没做什么

- 不改 `tokens.json` / `DESIGN.md`（token 侧 = t_72873bbc）。
- 不改错误态的 `--color-status-danger-border`（装饰性，1.5–2.1 属登记豁免）。
- 不改可见结构、间距、字号、DOM、JS。
- 不 push（PO 边界），只 commit 到本地 main：`46335c2`。
