# M2-2b · 首页视觉收尾证据

卡片：`t_c67107cc`（M2-2b，0.5 人日，不重开 M2-2 / D-0110 选项 A 的 8/4 结构）
代码仓：`~/Documents/WebSiteCode/zcblog-v2`（本地 commit，未 push）
截图：本目录 6 张，`home-light|dark-390|768|1440.png`（覆盖 M2-2 同名文件）

## 1. 近期光影：4 张缩略图统一「无 EXIF 条」

**根因（量出来的，不是猜的）**：相册原图是「4:3 画面 + 底部 223px 相机水印条」，
1920×1663（竖构图那张 1920×2778 同样带条，只是被 cover 裁掉了）。旧样式把方图
`object-fit: cover` 后：横构图按宽缩放 → 整张 1663px 全高入画，白条留在画面里；
竖构图按高缩放 → 白条正好被裁掉。于是「前 3 张有白条、第 4 张全幅」，4 张内容底边不齐。

**改法**：`.photo-frame` 方图 + `overflow: hidden`；`.photo-image` 图片框做成
`133.334% × 100%`（= 4:3 宽 × 方图高）居中、`object-fit: cover` + `object-position: center top`。
4:3 内容刚好铺满该框，白条落在框外被裁掉；裁切只发生在水平方向，竖直不溢出
（竖直溢出会让图片压到 figcaption 上，axe 会把说明文字判成 color-contrast incomplete —— 实测踩到过，已避开）。

**像素取证**（量缩略图底部 8–12px 条带的近白像素占比，`lum > 247` 计为白）：

| 位置 | 改前 | 改后 |
|---|---|---|
| 第 1 张（横构图） | 86.5% 近白，均值亮度 250.5 | 1.4% 近白，均值亮度 174.6 |
| 第 2 张 | 86.3% / 250.6 | 1.4% / 121.8 |
| 第 3 张 | 86.0% / 250.7 | 1.4% / 97.2 |
| 第 4 张（竖构图） | 0% / 142.1（本来就无白条） | 1.1% / 181.9 |

改前数据取自本目录旧 `home-light-1440.png`，改后取自新图（1440 light）。

**说明文字**：原来整段 alt（`深圳湾照片 2026-02-08 16:07:00`）塞进 176px 一格，
`overflow: 205/176` → 省略号落在时间戳中间（`2026-02-08 16:…`）。现在拆成
`地点`（可收缩、省略号）+ `<time>` 日期（`flex: none`、tabular-nums），
6 个视口/主题组合全部 `placeClipped=false / dateClipped=false`，显示为
`深圳湾 ⋯ 2026-02-08`。`alt` 仍保留含时分秒的完整描述。

## 2. 右栏卡片节奏

**根因**：`home.css` 里那句「侧栏卡片统一内边距 24px」从来没生效过。
`.home .home-side > .card > .card__body`（0,3,0）与 Card atom scoped 的
`.card--pad-none .card__body[data-astro-cid-*]`（0,3,0）打平，靠加载顺序输给了组件的
`padding: 0`。结果三张卡的内容全部贴到边框上：标题离卡片左边框 **1px**（像素实测），
分隔线/列表整行顶到圆角边上——「朋友连接」只有几行文字，看不出卡片边界，
所以评审时读成「直接落在纸底上」。`文化生活` 的标题/链接同理没有内缩，与另两块对不齐。

**改法**：选择器补 `.card--pad-none` 凑到 (0,5,0)。

**改后实测**（6 个视口×主题组合完全一致）：

| 卡片 | 内边距 | 标题左缩进 | 链接右缩进 | 标题字号/字体 | accent 下划线 |
|---|---|---|---|---|---|
| 近期热门 | 24px | 25px | 25px | 20px / Newsreader | 40px |
| 文化生活 | 24px | 25px | 25px | 20px / Newsreader | 40px |
| 朋友连接 | 24px | 25px | 25px | 20px / Newsreader | 40px |

（25 = 1px 边框 + 24px 内边距；像素实测「卡片左边框 → 标题首个深色像素列」：
改前 1px，改后 26.5 CSS px。）

**顺带修的一处回归**：内边距回来后，第 4 条友链标题空间变窄，父级 `.fri-title` 的
`text-overflow` 对 `inline-block` 子元素不生效 → 标题被硬裁半个字（`…在等` 吞掉 `人`）。
把省略号落到 `<a>` 自己的盒子上（`display: block` + `overflow: hidden`），
现在显示 `生日那三天，我终于承认自己在…`，且与时间戳无重叠（间距 8px）。

## 3. 门禁

| 门 | 结果 |
|---|---|
| `astro check` | **0 errors / 0 warnings**（241 文件，6 hints 为基线） |
| `astro build` | **420 page(s)** |
| `playwright test e2e/pages-home.spec.ts --retries=0` | **15 passed / 6 skipped**（skip = evidence 用例，需 `HOME_SHOTS=1`） |
| `node scripts/gates/verify-surface-tokens.mjs` | **PASS** `pages_hits=7(legacy frozen, new=0) new_hits=0 baseline=84/84` |
| `node scripts/gates/verify-component-inventory.mjs` | **PASS** `atoms=12 ui=23 page-organisms=11 layout=1 dup=0 total=47` |
| `node scripts/gates/check-tokens.mjs` | **10/10 PASS** |
| `node scripts/gates/verify-atoms.mjs` | **18/18 PASS** |
| `python3 scripts/gates/perf-budget.py dist` | **420 页 / 超预算 0 页**（page JS p95 27.5KB vs 门禁 30） |

页面级：axe `.home` 双主题 serious/critical **0**、incomplete **0**（整页 document 的 2 条
仍是共享 Header/Footer 存量，文件边界外 → M2-12/V-01）；Tab 52/52 可达、页面内容焦点环
颜色偏差 0；reduced-motion 7 探针 · 0 动画 · 0 位移；CLS 0.0000；6 组视口 0 横向溢出。

## 4. 与 M2-2 截图的差异

1. 四张缩略图不再有白色 EXIF 条，图片内容底边一致（M2-2 图里前 3 张带白条、第 4 张全幅）。
2. 缩略图下方说明从 `深圳湾照片 2026-02-08 16:…` 变为 `深圳湾  +  2026-02-08`，无截断。
3. 右栏三张卡内容统一内缩 24px，标题/accent/「查看全部」位置三者对齐
   （M2-2 图里内容贴边、卡片读起来像没有容器）。
4. 缩略图取景比之前更「近」：方图里只保留原图 4:3 画面的中间 75% 宽（去水印的必然结果）。
5. 第 4 条友链标题由硬裁改为省略号截断。

## 5. 边界与已知项

- 改动文件只有 2 个：`src/components/Index/Photos.astro`、`src/styles/pages/home.css`。
  未碰 `index.astro` / `en/index.astro` / `Posts.astro` / `Popular.astro` / `Talk.astro` /
  `src/components/UI/**` / `tokens.json` / `DESIGN.md` / `BaseLayout.astro` / 共享 `src/styles/**`。
  `e2e/pages-home.spec.ts` 一字未改。
- `文化生活` 右上角仍是「豆瓣」（来源标注），不是「查看全部」——该链接文案写在
  `src/pages/index.astro`（本卡文件边界外）。位置/字号/基线已与另两块完全一致；
  若要统一文案，需单独授权改 `index.astro` 一行。
- 6 张截图由 `HOME_SHOTS=1` 同逻辑重拍，但本机直连 `marxchou.com` 图床不稳
  （spec 直跑时单张缩略图偶发空白）。**最终落盘的 6 张（14:18）**改用「先本地缓存 4 张
  CDN 缩略图 → 用 `page.route` 把同名请求 fulfill 成本地字节」的同逻辑脚本重拍，
  6 组 `brokenImgs=0`；spec 侧的 `HOME_SHOTS=1` 通道本身仍可用，只是在直连不稳的本机
  需要预热图床。

## 6. 独立复核（本轮 run 31，2026-11-04 14:18）

工作树在 `cbeb19b`（仅注释）后为 clean；截图时间戳晚于最后一次视觉改动，
证据与 HEAD 视觉一致。复核用脚本离线注入 4 张 CDN 缩略图，逐像素/逐元素量测：

**照片（6 组视口×主题全一致）**
- 4 张均 `loaded=true`，natural 480×415 ×3 + 480×694 ×1（与「内容 4:3 + 221px 白条」吻合）。
- 取景框底部 8px / 1px 条带近白像素（`r,g,b > 247`）占比 **0.00%**；均值亮度 76.4–176.2
  （深色天空的那两张自然偏低），无白色 EXIF 条。
- 1440/768 单行四列：`frameBottom` 全部 2134.80 / 2263.19（同一行严格相等）；
  390 两列两行：行内 2553.91 / 2766.20 各自相等。
- 图片不溢出取景框（`imgBottom - frameBottom = 0`），与说明间距 8px（`imgBottom - captionTop = -8`）。
- `placeEllipsis=false`、`dateOverflowRight=0`，说明文本 4 张均为 `深圳湾` + `2026-02-08`。

**右栏卡片（6 组全一致）**
- 三卡 `background` 分别恒为 `rgb(255,255,255)`（light）/ `rgb(26,28,34)`（dark），
  `border` 恒为 `1px rgb(235,228,216)` / `1px rgb(42,46,56)`，圆角一致。
- `card__body padding = 24px`；标题距卡片左/上边缘 25px；右上链接距右边缘 25px；
  `section-header` 高度 42.8px、accent 装饰条 **40×2px**（light `rgb(200,75,49)` /
  dark `rgb(224,93,67)`）——三卡逐值相同。
- 「文化生活」内两个子面板的「查看全部」距卡片右边缘也是 25px，与外层链接基线一致。
- 卡间距：1440 为 24px，390/768 为 32px（断点值），三卡之间无残余 margin 抖动。
- 全 6 组 `scrollWidth - clientWidth = -15`（无横向溢出），`brokenImgs = 0`。

**门禁复跑（本轮）**
- `astro check` 0 errors / 0 warnings / 6 hints（241 文件）
- `astro build` **420 page(s)**
- `npx playwright test e2e/pages-home.spec.ts --retries=0` → **15 passed / 6 skipped**
  （skip = `evidence screenshots` 的 6 条，`HOME_SHOTS !== "1"` 时 `test.skip`；截图已单独产出）
- `verify-surface-tokens` PASS（`new_hits=0`，baseline 84/84）
- `verify-component-inventory` PASS（47；usage 快照漂移提示 tag/card 为存量，文件在边界外）
- axe 复跑：`.home` scope light/dark 均 `serious/critical=0 incomplete=0`；
  整页 document light `serious=0 + incomplete 2`、dark `serious=1 + incomplete 2`
  ——均为共享 Header/Footer 存量（边界外 → M2-12/V-01），与 M2-3 记录的基线相同。
- `git status --porcelain` 为空（测量脚本只落在 `~/.hermes/profiles/blog-fe/cache/scratch/`）。
