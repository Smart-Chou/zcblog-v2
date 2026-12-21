# M2-6b · P-06 随笔 / P-07 赞赏 验收包

> 卡号：`t_776bd105`（M2-6b）· 父卡 M2-6a（P-05 友链）
> 结论：两页接入「产品内置页 + 数据适配器」链路，三态齐备，7 道门禁全绿。
> 证据目录：本 README 同级的 6 张截图（`talks-*` / `donate-*`）。

---

## 1. 做了什么

| 层 | 文件 | 说明 |
| --- | --- | --- |
| 数据 | `src/data/adapters/talks.ts`（新） | Blinko / memos 三形状归一化：站点形状（`datetime`+`content`+`images`）、API 原样（`createdAt`+`attachments[].url`）、包裹（`{items|data|notes|talks}`）。永不抛异常；时间倒序、不可解析时间沉底；`#话题` 抽出并从正文剔除；id 稳定（数据源 id 或 djb2 哈希）。 |
| 数据 | `src/data/adapters/donate.ts`（新） | 两类输入：账本槽位（`donators.json`）+ 收款方式注入（`donatePage.accounts`）。收款方式只保留「有二维码 或 有 http(s) 链接」的条目——空串二维码、无目标空壳在 adapter 就被丢掉。 |
| 测试 | `src/data/adapters/talks.test.ts`、`donate.test.ts`（新） | 25 例（13 + 12）：三态、脏数据不抛、id 稳定与去重、时间沉底、`¥`/斜杠日期归一、**「没有码图就不产生方式」**。 |
| 配置 | `src/config/ui.ts`（+注入点） | `talksPage { dataFile, sourceUrl, sourceName }`、`donatePage { dataFile, accounts[] }`。只有槽位指针与收款方式描述，没有页面文案；`config/feature.ts`、`donators.json` 保持不动。 |
| 组件 | `Pages/TalksContent.astro`、`Pages/DonateContent.astro` | 重新编排为 hero / 时间线 / 话题、hero / 支持方式 / 名单 / 致谢；三态都在组件内，`feed` 缺省时也不炸。 |
| 组件 | `UI/EssayItem.astro`、`UI/DonatorsList.astro`、`UI/QrCard.astro` | 旧版重置为设计系统：0 颜色字面量、尺寸全 token、焦点环 2px、日期不再「hover 才可见」、没有码图不渲染图像。 |
| 样式 | `src/styles/pages/talks.css`、`donate.css`（新） | 编辑式版面语言（mono kicker + 衬线标题 + accent 短尺 + 日期轨道）。0 hex/rgb/hsl，px 仅 1px 与断点。 |
| 路由 | `src/pages/{,en/}talks/index.astro`、`src/pages/{,en/}donate/index.astro` | 只做「取数 + 解析二维码资源 + 交给组件」 |
| 门禁 | `e2e/pages-talks-donate.spec.ts`（新） | 25 例：路由 / h1 层级 / 溢出 / axe / 键盘焦点环 / reduced-motion / CLS / 两页契约 / 图标闭集 / 空错态真实构建 / 6 张截图 |

URL 未改：`/talks/`、`/en/talks/`、`/donate/`、`/en/donate/`。

## 2. 三态怎么验的（不是 mock）

`PUBLIC_TALKS_STATE=empty|error`、`PUBLIC_DONATE_STATE=empty|error` 只切页面状态、不改数据文件；
e2e 用同一条 `astro build` 链产出到 `test-results/m26b-*`，再读产物 HTML 断言：

| 状态 | 断言 |
| --- | --- |
| talks empty | `data-talks-status="empty"`、0 张 `.essay-card`、`[data-talks-empty]`、无话题云、h1 在、zh/en 双路由 |
| talks error | `data-talks-status="error"`、`alert--warning`、原因代码、不渲染空态块 |
| donate empty | `data-donate-status="empty"`、`data-donate-accounts="0"`、**无 `.donations-methods`、无 `src=""`**、致谢段仍在 |
| donate error | 同上 + `[data-donate-error]` + 原因代码；收款方式区不受影响 |

「删掉站点数据 → 仍 200」由此等价可验；页面不依赖构建期数据存在。

## 3. 验收数据

| 项 | 结果 |
| --- | --- |
| `check-tokens` | 10/10 PASS |
| `verify-atoms` | 18/18 PASS |
| `verify-surface-tokens` | PASS · 组件颜色字面量 61 → **47**（EssayItem 1 / DonatorsList 10 / DonateContent 3 条被 token 化后整文件清零） |
| `vitest`（talks + donate） | **25 passed** |
| `astro check` | 0 errors / 0 warnings / 6 hints |
| `astro build` | 420 页 |
| `playwright`（本卡 spec） | 25 passed |
| `perf-budget` | 0 页超预算；page 类 p95 HTML 80.2KB（门禁 105）/ JS 29.3KB（门禁 30） |
| `design-atoms.visual` | 72 passed（无回归） |
| axe（页面主体） | light serious=0 incomplete=0；dark serious=0 incomplete=0 |
| axe（整页，仅记录） | dark serious=1（共享 Header/Footer 存量，→ M2-12）、incomplete=2 |
| CLS | `/talks/` 0.0000@1440 · 0.0000@390；`/donate/` 0.0000@1440 · 0.0000@390 |
| 键盘 | talks 壳内 9 个可聚焦、donate 1 个，焦点环均 ≥2px 且 = `--color-ring-focus` |
| reduced-motion | 两页 0 运行中动画、位移 0 |

体积（gzip）：`/talks/` HTML 16.7KB、页级 CSS 1.76KB；`/donate/` HTML 16.3KB、页级 CSS 1.63KB；
共享 `tokens.css` 2.09KB + `BaseLayout.css` 23.3KB（本卡未新增 JS chunk）。

## 4. 证据截图

| 文件 | 主题 / 宽度 |
| --- | --- |
| `talks-light-1440.png` / `talks-dark-1440.png` / `talks-light-390.png` | 随笔 |
| `donate-light-1440.png` / `donate-dark-1440.png` / `donate-light-390.png` | 赞赏 |

> 随笔配图在本机截图里是空占位：图源 `memos.marxchou.com` 在本机网络不可达（curl HEAD 15s 超时），
> 与页面无关。产物里 `<img>` 的 `src/width/height/alt` 齐全（e2e 已断言），外网环境下正常加载。

## 5. 卡内决策

1. **轨道的线用真实元素画，不用 `::before`**：axe 遇到绝对定位伪元素会判定「背景色无法确定」，
   把整条时间线的对比度检查降级成 `incomplete`（实测 40+ 节点）。改用 `<span class="talks-rail">`。
2. **对比度只在过渡落定后量**：主题切换会触发 `color` / `background-color` 过渡（最长 350ms），
   `getComputedStyle` 在过渡中返回插值中间色，axe 会按中间色算对比度 → 假红（实测 2.89 / 1.5）。
   e2e 在切主题后等 420ms，并在 axe 期间注入 `transition:none`。
3. **收款方式是注入点，不是数据**：`donatePage.accounts` 描述「id/图标/二维码文件名/链接」，
   二维码由页面用 `astro:assets` 解析；**空数组 = 一种都不渲染**，缺省不会产生空 `<img>`。
4. **没有头像不用首字**：1 个字符的文本会让 axe 的对比度检查同样降级为 `incomplete`；
   改用闭集图标 `tabler:user-circle`（也让「郑十一」不会显示成「郑十」）。
5. **话题计数带单位**（`5 次` / `5×`）：同上，纯数字单字符会触发 axe 的「内容太短」降级。
6. **图标必须来自闭集**：`Icons/index.ts` 里没有的名字会渲染成 `?` 兜底；新增 e2e 用例
   断言两页壳内 0 个 `?`（本卡就踩到 `tabler:message-2` / `tabler:hash` 不存在）。
7. **`data-*` 状态属性**：`data-talks-status/total`、`data-donate-status/total/accounts/enabled`，
   让 e2e 与运维都能从产物直接读状态，不必解析文案。

## 6. 边界与偏差

- 改动 **17 个源文件** + `docs/surface-token-baseline.json`（门禁产物：61 → 47，只减不增）。
  卡内「10 个源文件」的预算与本卡「文件边界」列出的 17 个文件自相矛盾——按边界清单执行，
  没有越界到 `FriendsContent` / `friends.ts` / `atom/**` / `scripts/fetch-*` / `tokens.json` / `DESIGN.md` /
  `config/feature.ts` / `data/i18n` / `UI/Donate.astro`（已用 `git diff --name-only` 逐项核对）。
- 测试放在 `src/data/adapters/{talks,donate}.test.ts`，而不是边界里写的 `__tests__/` 子目录：
  验收命令给的路径就是前者（与 M2-6a 同一取舍）。
- e2e 单次构建实测 40~150s（机器忙时更久），4 个 fixture 态让本 spec 单跑 4~8 分钟；
  超时设为 420s/用例、600s/构建，避免假红。

## 7. 不做的 / 交给后续

- 不迁移 Blinko 抓取脚本（`scripts/fetch-*` 未动）——抓取仍是站点侧的事，页面只吃槽位产物。
- 不做真实账本数据（`donators.json` 原样）。
- `--color-fg-muted` 在 `bg-muted` / `bg-sunken` 上的对比度（4.0~4.4）仍是 token 级问题 → M2-12；
  本卡在页面层用小字改 `--color-fg-default` 规避，未改 tokens。
- 共享 Header/Footer 的整页级 axe 存量（dark serious=1）→ M2-12。
