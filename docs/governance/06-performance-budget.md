# 06 · 性能预算（G3）

- 门：G3
- 判据脚本：`scripts/perf-budget.py`（读 `dist/`，无需网络与浏览器）
- 基线快照：`docs/_data/perf-baseline-20261030.json`

---

## 1. 实测基线（**来源必须写清，否则数字会骗人**）

| 项 | 值 |
|---|---|
| 构建 | `feature/paid-reading` 分支，**本机 8 核**，**跳过 `fetch:all`**（直接 `astro build`） |
| 产物 | 411 个 `index.html` / 414 个 HTML / 90MB |
| 快照 | `docs/_data/perf-baseline-20261030.json` + `build-baseline-20261030.txt` |

> ⚠️ 三个口径都与生产不同：分支不同（含付费 demo）、并发不同（CI 是 `BUILD_CONCURRENCY=1`）、跳过了抓取。
> **真实 CI 的 Build 步骤实测 135s / 136s / 73s / 136s**（四次 schedule 部署），不是 62.97s。
> 初稿把 62.97s 标成「当前 main 构建 ≤120s ✅」——这条被自己的 CI 记录推翻（红队 G3-round1 B-02）。

| 页面类型 | 页数 | HTML 中位 | HTML 最大 | JS(gz) 中位 | CSS(gz) 中位 |
|---|---|---|---|---|---|
| 文章页 | 86 | **116.3KB** | 212KB | **104.4KB** | 41.8KB |
| 列表/标签/分页 | 288 | 38.1KB | — | **99.7KB** | 33.7KB |
| 其它页面 | 37 | 50.4KB | — | **99.7KB** | 33.7KB |

### 1.5 实验室数据（**移动与桌面分开**，2026-10-30）

完整拆解：**`docs/_data/psi-20261030.md`**（含测量协议 §9）；PSI 原页文本：`psi-desktop-rawtext-20261030.txt`

| 指标 | 移动 lab（PSI 13.6 / Slow 4G / CPU 1.2x） | 桌面 lab（PSI 13.6 / 无节流） | **桌面现场（CrUX p75，28 天）** |
|---|---|---|---|
| Performance | 95 | **100** | **CWV 未通过** |
| FCP | 1.7s | 0.3s | 2.3s |
| **LCP** | 2.3s | **0.6s** | **3.1s ❌**（阈值 2.5）|
| TBT / INP | 20ms | 0ms | INP 69ms ✅ |
| CLS | 0.006 | 0.002 | 0.04 ✅ |
| SI | 4.6s | 0.9s | — |
| **TTFB** | 0ms（CDN 命中） | 610ms | **1.5s ❌**（仅 45% 良好）|

> **三个数字讲三件事**：
> ① 移动 lab 2.3s——前端渲染阻塞（可优化，G4 有清单）
> ② 桌面 lab 0.6s + 100 分——**不代表用户**，因为 lab 无节流、单页冷启
> ③ **桌面现场 3.1s 且 CWV 未通过**——这才是真实用户看到的；入口是 **TTFB 1.5s**

### 1.6 三条铁律（血的教训，见 `psi-20261030.md` §9）

1. **PSI 不可靠**：API 现在 429（匿名日配额耗尽），页面连 `example.com` 都「无法解析」→ **只能作外部参考，不能做门禁**
2. **同一比较内只用同一套条件**：LH13.6 的 1.2x CPU 与 LH12 的 4x CPU 差出 2 倍，跨版本数字不能混用
3. **必须走代理测**：我们的直连 IP 被 CF 限速（同一页连续请求 1.0s → 34.7s → 90s 超时），直连跑 Lighthouse 会 `NO_FCP`

**JS 构成**（文章页 9 个文件，共 104.4KB gz）：

| 文件 | gz | 占比 |
|---|---|---|
| `ClientRouter...js` | **98.5KB** | **94%** |
| waline 入口 | 2.2KB | 2% |
| pagefind / ec / toc / donate / base | ~3.7KB | 4% |

> 另有 **25KB 内联 `<script>`**（中位）——它算进 HTML 预算、不算进 JS 预算，看 JS 数字时要记得 HTML 里还埋着这些。

> 一句话：**全站 JS 预算里 94% 花在页面切换动画上**（ADR-0003）。

---

## 2. 预算（G4 必须达成）

| 指标 | 预算 | 当前 | 差距 |
|---|---|---|---|
| **文章页 JS（gz）** | **≤ 15KB** | 104.4KB | 移除 ClientRouter 后残差 5.9KB，15KB 留 2.5 倍余量给 Waline/pagefind 的懒加载入口 |
| 列表页 JS（gz） | ≤ 15KB | 99.7KB | 同上 |
| 文章页 HTML（raw） | **≤ 100KB** | 116.3KB（中位）/**212.2KB**（最大，`article/expressive-code/`） | 需减 16KB+，**手段见 §3（必做）**；最差页要减 112KB |
| 列表页 HTML（raw） | ≤ 60KB | 38.1KB | ✅ 已达标 |
| 其它页面 HTML（raw） | ≤ 90KB | 50.4KB | ✅ 已达标 |
| CSS（gz） | ≤ 45KB | 41.8KB | ✅ 已达标（接近上限） |
| **LCP（移动，Slow 4G）** | **≤ 2.0s** | **2.3s**（PSI lab） | **必须减 0.3s**：渲染延迟 1.3s 是大头 |
| **LCP（桌面，无节流）** | **≤ 1.0s** | **0.6s**（PSI lab） | ✅ 已达 |
| **LCP（桌面，现场 p75）** | **≤ 2.5s**（CWV 线） | **3.1s** | **❌ 未通过**，超 0.6s |
| **TTFB（现场 p75）** | **≤ 0.8s** | **1.5s** | **❌ 仅 45% 请求达标** |
| INP（现场 p75） | ≤ 200ms | 69ms | ✅ |
| CLS（现场 p75 / lab） | < 0.1 | 0.04 / 0.006 / 0.002 | ✅ |
| Performance 分（移动 / 桌面 lab） | ≥95 / ≥90 | 95 / 100 | ✅ |
| 首屏关键 CSS | ≤ 25KB | 42.1KB（4 个阻塞文件） | 内联关键 CSS，其余异步 |
| 构建时长（**本机**） | ≤ 120s | 62.97s | ✅ |
| 构建时长（**CI**） | ≤ 180s | **135–136s** | ✅（余量 44s，不是初稿写的「62.97s 达标」）|
| **首访预缓存（SW install 拉取量）** | **≤ 6MB** | **25.2MB**（478 条清单，含 414 个 HTML / 23.8MB） | 策略改为 HTML 走 NetworkFirst + 只缓存离线壳 |
| 预缓存条目数 | ≤ 80 | 478 | 同上 |

### 2.1 A6 的正式定义（2026-10-30 重定 · D-0051）

A6 原文「单页 JS ≤100KB」保留为**目标线**；G4 之前的「15KB」作废——它是按漏算 vendor 的口径定的。

**口径（必须一致，否则数字无意义）**
1. 单位：gzip 后字节，构建产物直接量
2. 范围：从 HTML 里的 `<script src>` 出发，**递归跟随静态 `import`**；动态 `import()` 属懒加载，不计入
3. 不含：外链 CDN（mermaid 3.3MB 单列 R-23）、Service Worker 预缓存清单

**两级预算**

| 类型 | 门禁（CI 必红） | 目标（G5 前） | 当前 p95 | 状态 |
|---|---|---|---|---|
| article | **40KB** | 100KB | **38.5KB** | ✅ 达标（余量 1.5KB）|
| list | **28KB** | 100KB | **24.5KB** | ✅ 达标（余量 3.5KB / 12.5%）|
| page | **30KB** | 100KB | **24.5KB** | ✅ 达标（余量 5.5KB）|

门禁取「当前 p95 + 25% 余量」：作用是**防回归**。**预算是棘轮——只许往下调**；2026-10-30 一天内从 128/122/122 收到 40/28/30。

> **2026-11-07（M5-7a / D-0137）R-44 收口**：list p95 从 **27.3KB（余量 0.0KB）降到 24.5KB**，
> 最大页 `/blog/1/` 28.0 → 25.2KB。做法不是调预算，而是把 `redirect-handler` 从配置桶文件
> （`~/config`，会把全站站点文案打成 3.89KB gz 的 chunk）改成直连 `~/config/feature`
> （1.05KB gz）——客户端只需要 `redirect` / `redirectIncludeClass` / `redirectExcludeClass` 三个值。
> 746 页全扫、0 页超支；article 38.2 → 38.5KB 是同一拆分带来的 +0.3KB（少数文章页同时拉
> 桶文件与 feature chunk），仍远在 40KB 内。门禁值本轮**不动**，棘轮收紧（候选 26KB）留给预算专项。

### 2.2 121.6KB 是什么（按包实测，2026-10-30）

用 `manualChunks` 探针把 vendor 逐包拆开量（探针已回滚，仅用于取证）：

| 包 | gz | 谁在用 | 能不能懒 |
|---|---|---|---|
| `@fancyapps/ui` | **37.9** | 图片灯箱 | ✅ 点击图片时再加载 |
| `@vue/*`（core 16.5 + reactivity 8.1 + dom 4.4） | **29.0** | **Waline 评论**（`waline` chunk 静态 import 了它） | ✅ 评论区进入视口再加载 |
| `marked` | 13.3 | Waline 的评论渲染 | ✅ 同上 |
| swup 全家 | 16.7 | 站内导航（a11y 9.6 / astro 2.5 / scroll 2.4 / head 1.3 / fade 0.9） | ❌ 首屏就要 |
| `webc-site-math` | 4.6 | 公式渲染 | ✅ |
| `tocbot` | 4.0 | 目录 | ✅ |
| `recaptcha-v3` | 2.3 | 评论防刷 | ✅ |
| `astro` 运行时 + 入口/组件脚本 | ~12 | — | ❌ |

**结论**：首屏 121.6KB 里，**约 90KB 属于「文章页根本不需要立刻执行」的东西**——评论系统的 Vue（29）、灯箱（37.9）、评论渲染器（13.3）、公式（4.6）、目录（4）。这不是「博客该有多少 JS」的问题，是**加载时机**的问题。

### 2.3 达标路径（S3 收尾项，按 KB 收益排序）

~~下表是原计划的四条路径~~——**已被实际解替代**：

| # | 动作 | 结果 |
|---|---|---|
| ✅ | **去掉 `manualChunks` 的 `return "vendor"` 兜底** | 121.6 → **32.1KB**（−89.5），一步到位 |
| ⏸ | Waline/Vue、fancybox 改成懒加载 | 代码**本来就是** `await import()`，不需要改 |
| ⏸ | 关 `swup accessibility`（−9.6） | 仍可做，但与主因无关 |
| ⏸ | tocbot / math 按需 | 同上 |

**根因**：`manualChunks` 把所有 `node_modules` 一律塞进同一个 `vendor` chunk。懒加载专用的包（fancybox / Vue / marked / recaptcha）一旦和首屏包落在同一 chunk，Rollup 就只能让首屏整块加载——**动态 `import()` 被自己的分包策略抵消了**。去掉兜底后交给 Rollup 自动切分，首屏只剩 24 个 chunk 里真正需要的那几个。

原文保留记录：

| # | 动作 | 预计 −KB | 风险 |
|---|---|---|---|
| 1 | Waline 组件（含 Vue/marked）改为进入视口才 `import()` | −42.3 | 评论展开延迟 |
| 2 | fancybox 改为首次点击图片时 `import()` | −37.9 | 首次点击多一次请求 |
| 3 | 关 `swup accessibility`（本站已有 skip-link） | −9.6 | 换页时读屏播报丢失 |
| 4 | tocbot / webc-site-math 按需 | −8.6 | 目录/公式闪一下 |

> 这些是**包体积上限**，实际收益以改完重建后的 `perf-budget.py` 为准；不接受「估着算达标」。

`perf-budget.py` 里对应 `BUDGET`（门禁）与 `TARGET`（目标）两张表；门禁超支即非零退出，目标只报告差距。

---

## 3. 文章页 HTML 116KB 的构成（为什么大）

抽 `beszel-server-monitoring-guide`（**195.7KB**）拆解：

| 成分 | 量 | 说明 |
|---|---|---|
| 内联 `<svg>` | **44 个** | 图标以内联形式进 HTML（每个 1–3KB）|
| 内联 `<style>` | **2 块 / 6.0KB** | 关键 CSS |
| `<script>` 标签 | **29 个**（其中 12 个带 src，17 个内联） | JSON-LD、配置、以及各组件的小段脚本 |
| 正文 `<p>` | 62 段 | 内容本身，不可压（注：`t.count('<p')` 会连 `<pre>/<path>/<picture>` 一起数出 155，别用那个口径）|

**减重方向（G4 必做，不是选做）**：图标改为 `<use href="/icons.svg#id">` 或构建期 sprite；预计省 30–50KB/页，这是把 195.7KB 压到 100KB 以内的**唯一有效手段**。

---

## 4. 数据来源与已知缺口

- **产物侧（有）**：`perf-budget.py` 全量扫 411 页，确定性、可做硬门禁
- **实验室侧（有）**：PSI 移动端 Slow 4G，LCP 2.3s / CLS 0.006 / TBT 20ms（见 §1.5）
- **现场侧（无）**：CrUX 对该页「流量不足」，拿不到真实用户分布

**仍需补的**：
1. 本机打不通 PSI（`www.googleapis.com` TLS 握手失败），**无法在 G4 自动复测**→ 要么在 CI（海外网络）跑 Lighthouse，要么手工贴 PSI
2. 切换后要盯 28 天 CrUX，确认实验室数据与现场一致

> 结论：实验室数据已经够做 G4 的优化目标（LCP 2.3 → 2.0），**但这不等于「真实用户体感达标」**。

---

## 5. 预算怎么变成门禁

```bash
# G4 CI 里的一步（脚本需先拷进代码仓：cp ../blog2.0/scripts/perf-budget.py scripts/）
pnpm exec astro build
python3 scripts/perf-budget.py dist --json perf.json   # 超支或引用缺失即 fail
node scripts/pagefind.mjs
```

> ⚠️ 脚本目前住在 `blog2.0/scripts/`，而 CI 只 checkout 代码仓——G4 要把它**拷进 `zcblog/scripts/`**（或做成 git submodule），否则 CI 里那条路径不存在。初稿写的 `../blog2.0/scripts/...` 在 CI 上必然失败（红队 G3-round1 I-03）。

三个数字（JS / HTML / CSS）都是**确定性产物属性**，不依赖网络，适合做硬门禁。
「引用缺失」也算失败——资源越坏、数字越小，这类门禁必须双向检查。
LCP/CLS/INP 依赖真实设备与网络，只做**观察项**，不进硬门禁——否则会变成「CI 红了但没人知道为什么」。

---


> **口径说明**：JS 数字一律按 §2.1 的口径（跟随静态 import 链）。D-0050 修正的是脚本算法，D-0051 重定的是预算本身。

## 6. G4 优化清单（**按端 + 按现场/实验室拆开**）

### 6.0 现场优先（CrUX 未通过，唯一影响真实用户的项）

| # | 动作 | 依据 |
|---|---|---|
| **0** | **让 Cloudflare 缓存 HTML** | 实测响应头：`cf-cache-status: **DYNAMIC**` —— **CF 根本没缓存 HTML**，每个请求都回源 GitHub Pages（lab 610ms，现场 p75 1.5s）。这就是 CWV 未通过的直接原因 |

**具体做法（G4 第一步）**：

1. CF → Cache Rules 新建：`(http.response.content_type.media_type eq "text/html")` → **Eligible for cache**，Edge TTL 1–4h，Browser TTL 沿用
2. 部署后调 CF API 按 URL purge（或给 `deploy.yml` 加一步 purge），避免读到旧 HTML
3. 复测 `cf-cache-status` 应从 `DYNAMIC` 变 `HIT`，CrUX TTFB 28 天窗口内应下降

> 效果上限：TTFB 1.5s → 约 0.1–0.3s，LCP 3.1s 有望回到 2.5s 内。
> **这一条比 1–12 加起来都重要**——其余全是实验室维度，做完也不一定让 CWV 变绿。

### 6.1 两端共同（实验室维度，纯收益）

| # | 动作 | 预估收益 | 依据 |
|---|---|---|---|
| 1 | **移除 ClientRouter** + 改 36 处钩子 | 两端 -86KB JS、-109ms 重排 | 未使用代码 85.6KiB（86.5%）|
| 2 | **图片响应式**：`srcset` + 多尺寸 | 封面单图 -309KB；桌面相册合计 -480KB | `blog-as-a-product.png` 2829×1600 显示 305×171 |
| 3 | **现代图片格式**（PNG→AVIF/WebP） | 桌面 -164KB | LH `modern-image-formats` |
| 4 | **图标改 sprite** | 文章页 HTML -30~50KB | 44 个内联 SVG |

### 6.2 移动端专项

| # | 动作 | 预估收益 | 依据 |
|---|---|---|---|
| 5 | **umami 计数懒加载**（idle 或滚动到页脚） | 关键路径 **-8.2s** | PSI 最长项 |
| 6 | **pagefind 按需加载**（CSS 不阻塞、JS 打开搜索时注入） | 每页 -48KB、render-blocking -180ms 的一半 | pagefind CSS 8.1 + JS 40 |
| 7 | **字体缓存改 1y immutable** | 重复访问 -47KB | PSI cache lifetimes（现 4h）|
| 8 | 关键 CSS 内联、非关键异步 | -180ms | 4 个阻塞文件 42.1KB |

### 6.3 桌面端专项 / 小项

| # | 动作 | 预估收益 | 依据 |
|---|---|---|---|
| 9 | 源站 TTFB 610ms | 不解决（GH Pages）；G5 评估 CF Pages | LH `server-response-time` |
| 10 | 删除无用 preconnect（pic-api / bootcdn） | 微小 | PSI 标 Unused |
| 11 | 修 `aria-hidden` 导航里的可聚焦元素 | 无障碍 + Agentic | PSI Agentic 失败项 |
| 12 | `.loading-intro__rule` 非合成动画 | 微小 | PSI 非合成动画 |

> 1–4 两端通吃；5–8 只影响移动端（桌面无 render-blocking、TBT 已是 0）；9–12 是边角。
> **先做 1–6**，它们覆盖了两端最大的三笔账。

### 复测方式（**必须按协议来，否则数字没法比**）

```bash
# 桌面端
npx lighthouse@12 https://marxchou.com/ --preset=desktop \
  --only-categories=performance --output=json --output-path=./lh-desktop.json \
  --max-wait-for-load=150000 --quiet \
  --chrome-flags="--headless=new --no-first-run --proxy-server=socks5://127.0.0.1:10808"

# 移动端（同一把尺子：LH12 + 默认 4x CPU；注意它比 PSI 的 1.2x 悲观约 2 倍）
npx lighthouse@12 https://marxchou.com/ \
  --only-categories=performance --output=json --output-path=./lh-mobile.json \
  --max-wait-for-load=150000 --quiet \
  --chrome-flags="--headless=new --no-first-run --proxy-server=socks5://127.0.0.1:10808"
```

三条硬规则：

1. **必须带 `--proxy-server`**：直连 IP 会被 CF 限速（实测同一页 1.0s → 34.7s → 90s 超时）
2. **必须带 `--max-wait-for-load=150000`**：否则本站冷启直接 `NO_FCP`
3. **PSI 只作外部参考**：它的 API 会 429（匿名日配额），页面连 `example.com` 都「无法解析」——不能当门禁

判据优先级：**LCP（门禁见 D-0077 / 首页经 D-0095 调整为 3.2：移动 5 页 3.2/3.8/3.8/3.2/2.8s；目标值移动 ≤2.0s、桌面 ≤1.0s）** > Performance（95 / 90）> 其它。

**测量地点也是口径的一部分（D-0077）**：A7 数字必须来自机房线路（hostdzire）的 Lighthouse 12 移动预设；
本机直连生产站会出现 HTML 传一半中断（实测 3 次 curl 有 2 次 30s 超时），代理链路又把每张图拖到 1.4s+，
两者都不能当基线。
