# 风险登记册（Risk Register）

**规则**：每次门评审更新一次。风险只有三种命运：缓解 / 接受 / 关闭。永远不删行。
**判定口径**：每条必须有「触发条件」——没有触发条件的风险无法在门上判断是否已降到可接受。

| ID | 风险 | 概率 | 影响 | 触发条件（看到什么就说明它在发生） | 缓解 / 处置 | 责任人（角色） | 复审 |
|---|---|---|---|---|---|---|---|
| R-01 | 范围膨胀导致七道门走不完 | 高 | 学习目标落空 | 某门超过 1 周仍在扩范围 | 每门时间盒；超时砍范围不砍质量；不做清单常驻 | PM | 每门 |
| R-02 | 迁移丢流量 | **低**（D-0011 后降级） | 不可逆 | **A4 清单 399 条里任一条 HTTP 非 200**（含 272 个 tag 页、11 条分页、3 个静态页与 5 个 /en 镜像——它们都不在 sitemap 里，只看 sitemap 会漏） | V1 URL 全等，301 空表；按 `docs/_data/url-manifest.txt` 逐条核对 | SRE | G4/G5 |
| R-03 | 双跑期维护疲劳，项目烂尾 | 高 | 项目失败 | 连续 2 周无产出 / 同时改两个仓 | 双跑硬上限 6 周，到期二选一：切或终止 | PM | 每周 |
| R-04 | 学习目标与交付目标互相拖累 | 中 | 两头不讨好 | 为「练手」产物牺牲交付进度 | 章程 §5 冲突裁决顺序 | PM | 每门 |
| R-05 | 付费内容与静态构建冲突 | 中 | 功能不可实现 | 付费正文出现在 HTML 里 | V1 不含付费；合并前先做「构建期不渲染正文」方案 | 架构 | G3 |
| R-06 | ~~构建依赖 7 个外部抓取脚本~~ **见第 26 行的 G3 复审版** | — | — | — | 已合并到下方 R-06 | 架构 | 关闭 |
| R-07 | 内容 schema 变更导致全量重写 frontmatter | **高**（已发生） | 大量机械工作 | 迁移脚本 dry-run 改动数 **> 50%（即 >43 篇）** | 实况表先行；硬约束分层；A11 兜底 | 内容架构 | 已缓解 |
| R-08 | 双语内容策略不清导致 hreflang 返工 | 低（D-0007 后） | 中 | 出现 `-en` 与 `.en` 混用 | 机制不动；翻译单独计价 | 架构 | G2 |
| R-09 | Waline 评论迁移丢失 | 低 | 读者信任 | 切换后文章评论为空 | 切换前导出快照并验证恢复 | SRE | G5 |
| R-10 | 单人评审自我确认（走过场） | 高 | 制度失效 | 评审给 PASS 但说不出「最可能拒的理由」 | 评审换会话；红队必须报 blocking | QA | 每门 |
| **R-11** | **schema 契约与存量不兼容 → 二次迁移**（红队 B-01 已实证：57 篇空封面、12 篇描述过短、5 篇 summary 超限） | 中 | 重复 **78** 篇工作量 | `astro build` 报 schema 校验错误 | 硬约束分层（只保证不炸）+ 软规范走 lint；A11 作为门禁 | 内容架构 | G2 |
| **R-12** | **默认值语义回退**：旧 schema 里 tabs/fancybox 默认 true，新 `features[]` 默认空 = 静默关闭 | 中 | 全站功能静默消失 | 文章页代码块折叠 / tabs 不再出现 | tabs/fancybox/reveal 改为站点级配置并保持原值；A13 抽样验证 | 架构 | G4 |
| **R-13** | **基线漂移**：工作树在 `feature/paid-reading`，`dist/` 含付费 demo 且已进 feed | 中 | 等价性判据失效 | A4/A5 对照集里出现 `/article/paid-demo-local/` | 基线锁生产域名；生产 sitemap 快照入库 | SRE | G2 |
| **R-14** | **tag 页进入站内搜索索引**：272 个 tag 页**全部 noindex**（现站如此，非本次改动），但 Pagefind 仍会把它们建索引 | 中 | 搜索结果质量差 | 搜索「部署」时结果里出现单篇 tag 页 | Pagefind 排除 tag 页，或只索引 ≥3 篇的 29 个 | 架构 | G4 |
| **R-15** | ~~`kind` 人工标注质量~~ | — | — | **已关闭**：字段在 G2 被移除（D-0028） | — | 内容架构 | 关闭 |
| **R-16** | **迁移脚本破坏 frontmatter 格式**：YAML 重排导致 diff 爆炸，无法 review | 中 | 迁移不可审计 | 单篇 diff 行数 > 20 行 | 只改必要键、保留原顺序与引号风格；dry-run + 抽样 10 篇 | 内容架构 | G2 |
| **R-17** | **生产站不可达**导致 A4/A5 无法执行 | 低 | 判据不可验证 | 抓 sitemap 失败 | 快照已入库（`prod-sitemap-20261030.xml`）；A4 对现站用串行探活（见 R-19） | SRE | 已完成 |
| **R-18** | **内容副本过期**：CI 把文章与资产**都**覆盖式拷进代码仓；本地 `src/content/article/` 与 `src/assets/` 若不同步，构建看到的是旧内容 | 中 | 调试白费 / 迁移跑错对象 | 本地构建篇数与内容仓 `ls *.md` 不一致；或图片版本与内容仓不符 | 迁移只对**内容仓**执行；G3 评估单源 loader 或加同步脚本 + 篇数断言 | 内容架构 | G3 |
| **R-06** | **上游抓取挂掉导致发布挂**（7 个外部源） | 中 | 中 | `pnpm build` 里 `fetch:all \|\| true` 掩盖失败 | **ADR-0007：V1 只加 `fetchedAt` 时效检查，解耦推到 V2**（原登记「G3 落盘 JSON 只读」，已降级——见 D-0038） | SRE | G3 已复审 |
| **R-19** | **A4 探活误报**：现站对突发并发敏感——24 并发时 399 条里 125 条超时，同批 URL 串行 + 间隔 1s 复测 5/5 全部 200；单页真实耗时 3–26s。若把网络错误当 HTTP 失败，门禁会被限流判红 | 高 | 门禁不可信 / 临场改判据 | 探活输出里 `[网络]` 项 > 0 而 `[HTTP]` 为 0；且降并发不降间隔时错误数不收敛 | 新站用高并发；现站用串行（并发 1–2 + 间隔 ≥1s + 超时 90s）；判定只看 `[HTTP]`。证据见 `docs/_data/probe-20261030.md` | SRE | G4/G5 |
| **R-20** | **性能预算无法达成**：**真实用户已不达标**——桌面 CrUX p75 LCP **3.1s**（CWV 未通过）、TTFB **1.5s**；实验室移动 LCP 2.3s vs 预算 2.0s；文章页 JS 104.4KB vs 15KB（**2026-10-31 机房复测：v2 移动 5 页 2.36–3.47s，仍超 2.0s 目标；门禁已按实测重定，见 D-0077**） | **已发生** | M2「比现在更快」落空 + SEO 受影响 | CrUX 连续两个窗口仍「未通过」 | **先修 TTFB（缓存策略）**——这是唯一能改变 CWV 结论的动作；其余（ClientRouter / pagefind / umami）只改善实验室数字 | 架构 | G4 复审 |
| **R-21** | **PWA 与 hash 资源的冲突**：SW 预缓存 414 个 HTML（清单 25.2MB，HTML 占 23.8MB），旧 HTML 引用已删除的 hash 资源 → 404 | 中 | 随机白屏/资源 404 | 用户报告「样式丢失」或 CI 后集中出现 404 | G4 改 SW 策略（HTML 走 NetworkFirst，预缓存压到 ≤6MB） | 架构 | G4 |
| **R-22** | **性能数字不可比**：PSI（LH13.6/CPU 1.2x）与本地（LH12/CPU 4x）差出 2 倍；PSI API 会 429、页面会「无法解析」；直连 IP 被 CF 限速（同页 1.0s→34.7s→90s 超时） | 高 | 门禁数字互相矛盾、无法验收 M2 | 同一指标出现两个差 >1.5 倍的值且说不清来源 | 测量协议见 `docs/_data/psi-20261030.md` §9：同比较同工具同版本同路径；必须走 socks5；PSI 只作参考 | 架构 | G4 起长期 |
| **R-23** | ~~**mermaid 走外部 CDN 且是阻塞脚本**~~ **（2026-10-30 已缓解：改为按需异步，D-0055；CDN 本身仍慢）**：3.3MB（`cdn.bootcdn.net/mermaid/10.9.0/mermaid.min.js`），本机实测单资源 **26,027ms**，期间整页 `readyState=loading` | 中（3 篇文章；CDN 正常时约 1–2s） | 带图文章首屏被拖垮，PSI 直接掉分 | 生产环境该资源 >3s | 改成 `transition` 之外的动态 `import()`，或换自托管 + 按需加载；至少加 `defer` 与超时降级 | 性能 | G4 复测 |
| **R-24** | **swup 运行时未覆盖测试**：只有本地静态服务 + 单次点击验证，未覆盖 Waline 评论区、pagefind 弹窗、markdown 图表页的换页重入 | 中 | 换页后局部功能静默失效 | 线上抽查 5 类页面换页异常 | 上线前用真实 Chrome 逐类点检：文章（含 mermaid/katex）、列表、标签、豆瓣、评论展开 | 质量 | G5 前 |

## R-25 · 文章封面图走 cdn-cgi 变换，冷取 4s
- 等级：中 · 状态：待评估
- 现象：文章页 LCP 元素是封面图，`https://marxchou.com/cdn-cgi/image/width=1200,...`，Lighthouse 记录 Load Time **4060ms**（90KB，format=auto）
- 影响：85 篇文章页的 LCP 由这张图决定；CF 图片变换首取偏慢，命中缓存后应好转，但没有证据
- 待做：发布后看 `cf-cache-status` 与 CrUX；若持续慢，改为构建期本地生成多尺寸图（Astro `<Image>` 本地处理）或预热

## R-26 · PWA 是死代码：`sw.js` 每次部署都上传，但从未注册
- 等级：低（已从「高」降级）· 状态：**核查后重定义**，2026-10-30
- ⚠️ 更正：本条最早写成「PWA 预缓存 HTML 导致访客看到无样式页面」，**这个归因是错的**。
  在所有部署上检查 `navigator.serviceWorker.getRegistrations()`，只有 Partytown 的沙箱 worker；
  `caches` 为空；HTML 里唯一的 `serviceWorker.register` 属于 Partytown。PWA 的 `sw.js` 从未被加载
  （Astro 不执行 `transformIndexHtml`，`registerSW.js` 没被注入）。
- 真实症状（无样式页面）由 **D-0063**（`:root` 块跑到 `@import` 之前导致整条样式链失效）解释。
- 现存问题只剩：每次部署多传一个 40KB 的 `sw.js`，且「离线可用」这个承诺是假的。
- 原记录的失效机制仍然成立（若将来真接上 PWA）：
- 现象（2026-10-30 实际发生）：预览站部署后打开，页面完全没有样式
- 根因链：
  1. `vite-plugin-pwa` 的 `globPatterns` 含 `**/*.html` → 预缓存 **408 个 HTML 页面 + 全部 hashed JS/CSS**
  2. 重新部署后资源 hash 全变，旧部署的文件不再提供
  3. 已注册的 SW 仍从 precache 返回**旧 HTML**，它引用的 CSS 已 404 → 无样式
  4. 更糟的是把 `sw.js` 删掉：浏览器永远等不到 SW 更新，卡死在旧缓存里
- 预览站修法（已落地）：`PREVIEW_BUILD=1` 时不加载 PWA 插件，同时写一个 **470B 自毁 sw.js**（activate 时清空全部 cache → 注销自己 → 重载所有窗口），旧 SW 在首次访问时自愈
- 生产站待办：切流前二选一 —— ① HTML 不预缓存（`globPatterns` 去掉 `**/*.html`，HTML 走 network）；② 保留 `cleanupOutdated` 并接受「发版后有短暂窗口」。**不做处理就切流，等于每次发版都可能有人看到裸页面**

## R-27 · 桌面端列表页 CLS 0.10–0.11（移动端只有 0–0.02）
- 等级：中 · 状态：**新登记**，2026-10-31（机房 Lighthouse 12 桌面预设，D-0077 同批数据）
- 现象：`/blog/2/` 0.11、`/tags/DOCKER/` 0.10、`/archives/` 0.10（`/` 与文章页为 0）；
  位移节点是 **`<main>` 整体**下移，说明变化发生在它上方——头部/字体回流，而不是内容区懒加载。
- 对照：v1 生产站 `/archives/` 移动端 CLS 0.17（同类问题，且更差）。
- 影响：A7 门禁是移动预设，不含这条；但桌面访客的 CWV CLS 会掉出「良好」（>0.1 即需改进）。
- 待做：用 LH 的 `layout-shifts` 时间轴对齐「字体加载完成 / 搜索占位替换为真身 / 头部高度变化」三个时点，
  优先怀疑自定义字体的 `font-display` 与 `size-adjust`；修完复测桌面三页 CLS ≤0.05。

## R-28 · 本机到 marxchou.com 的 Cloudflare 链路不稳定（生产站几乎不可测）
- 等级：高（影响 G5 切流判断与日常验收）· 状态：**已发生**，2026-10-31 22:30 起
- 现象：本机直连 `https://marxchou.com/` 连续 3 次 curl：**2 次 30s 超时且只收到 57KB/0 字节**，
  1 次 total 7.0s；`cf-cache-status: HIT` 时也能 29s 不出字节。同一时刻预览站直连 TTFB 0.2–0.6s、
  机房测生产站 TTFB 273ms → **不是站点问题，是这条网络到该 CF 边缘的路径**。
- 影响：① 本机无法给生产站做 Lighthouse（NO_FCP）；② 若访客网络同类，切流后「更快」的承诺会被网络抵消。
- 待做：在 CF 侧看该 zone 的 `cf-ray` 边缘节点与回源；问一下是否有 Bot Fight / 速率限制规则被触发；
  用另一条独立线路（手机 4G）复测生产站，确认是区域性问题还是全域。

## R-29 · 移动端搜索「要点两次」（D-0079，已修）
- 等级：中 → 已关闭 · 状态：**2026-10-31 修复**（`17fa7fed` / `cb371fd`）
- 根因：触摸手势进行中加载 pagefind 模块，组件升级把触发器内部 `<button>` 换掉，click 落在已摘除节点。
- 修法：悬停预加载只对鼠标；capture 阶段 `pointerdown` 接管并 `openModal()`；`click` 只做兜底。
- 注意：**快捷键仍是平台化的 `mod+k`**（Mac ⌘K、其它 Ctrl+K）——一次把 `ctrl+k` 写死的改动已回退（D-0078）。

## R-30 · 还有多少「内联 module 脚本」在 SPA 下不执行（D-0080 的同类）
- 等级：中 · 状态：**部分修复**（2026-10-31：豆瓣 / 番组两个已经迁到 `src/scripts/tab-nav.ts`）
- 机制：组件 `<script type="module">` 被 Astro 内联进 head，swup 的 head 插件只搬
  `link[rel=stylesheet] / script[src] / style`，内联 module 换页时既不插入也不执行。
  症状统一是「直开正常，从别的页面点进来就失灵」，控制台无报错。
- 待做：`grep -rn '<script>' src/components` 逐个过一遍，凡是被内联成 module 且**依赖执行时初始化**的组件，
  都改成「BaseLayout 常驻模块 + 事件委托」，或显式 `import` 一个 `src/scripts/*.ts`。
  另：`reloadScripts` 与这套做法有重叠，长期看应改 `reloadScripts: false` 并统一走委托，作为 V2 技术债。


## R-31 · 文章页 CSS 预算已贴线：39.7 / 40KB
- 等级：低 · 状态：**开放**（2026-11-01 复测 A6）
- 数据（机房 LH 15 次，`network-requests.transferSize` 中位）：CSS home 27.4 / blog2 27.4 / tag 27.4 /
  archives 27.4 / **文章页 39.7**；JS 30.3 / 33.9 / 32.3 / 30.3 / **85.8**（门禁 JS ≤100KB，D-0037）。
- 原因：D-0085 把 11 个文章组件的样式并进全局表后，全站唯一 CSS 26KB gz；文章页再加按需的
  `ec.<hash>.css`（expressive-code，约 14KB）——两项相加几乎顶满 40KB。
- 影响：**再往全局表里加一点样式，文章页就会破门禁**，而破的时候看起来像「随机」。
- 处置建议：V1 不动（仍在门禁内）。V2 若要给文章页加样式，先决定是抬门禁（40 → 44，写进 D-0077 表）
  还是把 `ec.*.css` 里的阴影/边框等非关键部分裁掉。别默默加。

## R-32 · 内容仓字段归一化是「构建期行为」
- 等级：中 · 状态：**开放**（2026-11-01 引入，D-0097）
- 事实：内容仓 `Smart-Chou/zcblog-articles` 里 78/86 篇仍是 v1 布尔键（`mermaid/mathjax/katex/plantuml/chart/markmap`），
  v4 schema 是 `.strict()`。CI 在**拷贝产物**上跑 `scripts/normalize-frontmatter.mjs` 把它们翻译成 `features: [...]`，
  内容仓本身一个字没动。
- 两个失败模式：
  1. **绕过流水线直接构建** → `InvalidContentEntryDataError: Unrecognized keys`，构建直接失败（吵，但安全）；
  2. **有人以为内容仓已迁移，删掉归一化那步** → 构建成功但特性静默消失（安静，危险，同 D-0045）。
- 兜底：CI 的 A13 抽样（3 篇 feature 文章必须有渲染标记）能抓住第 2 种。
- 消解路径：V2 做一次真正的内容仓迁移（改 78 篇 frontmatter），然后把脚本降级成一次性工具。


## R-33 · 产品化范围膨胀（64 atoms + 10 locale + C 层）
- 等级：高 · 状态：**开放**（2026-11-02，M0 立项，D-0099）
- 触发条件：M2 超过 4 周仍在扩范围；或同一时间并行 ≥3 张实现卡。
- 影响：M2 烂尾，M3/M4 顺延，客户零被拖住。
- 处置：WIP=1；「目录完整」不等于「每页都用」；超时砍范围不砍门禁；M4 可后置。
- 责任人：PM · 复审：M1/M2 门。

## R-34 · 设计系统把性能预算压爆
- 等级：高 · 状态：**开放**（2026-11-02）
- 触发条件：CI 中文章页 JS gzip p95 > 40KB，或文章页 CSS > 40KB，或新增运行时依赖 > 0。
- 影响：产品核心卖点「快」消失；M2 指标 P6 失败。
- 处置：预算进 CI；不引入 Svelte 5；每个 atom 记录 JS 体积；超预算先裁功能不加门禁。
- 责任人：架构 / QA · 复审：每张 M1/M2 卡。

## R-35 · 双仓分叉（zcblog-v2 vs zcblog）
- 等级：高 · 状态：**开放**（2026-11-02）
- 触发条件：`zcblog` 的 main 出现 `zcblog-v2` 没有的提交，或生产文件与产品发布版不一致。
- 影响：生产与主线漂移；回滚/升级都不可信。
- 处置：产品主线唯一；生产只 cherry-pick 发布提交；每周 diff 一次；CI 同口径。
- 责任人：运维 / 平台 · 复审：每周。

## R-36 · 三部署目标配置漂移
- 等级：中 · 状态：**开放**（2026-11-02，D-0099 新增 Vercel）
- 触发条件：GitHub Pages / Cloudflare Pages / Vercel 任一目标构建失败，或同一路径缓存头/重写规则不一致。
- 影响：产品宣称支持三目标，但用户按文档部署失败。
- 处置：共用一套构建产物；平台差异只在适配层；CI 三目标矩阵；文档给三套最小配置。
- 责任人：运维 · 复审：M3。

## R-37 · AI agent 越权或漏检
- 等级：中 · 状态：**开放**（2026-11-02）
- 触发条件：实现 bot 改了职责外目录；或 QA 在实现者「已测」的改动里发现 blocking。
- 影响：返工、生产事故、角色契约失效。
- 处置：目录所有权写进 skill 红线；QA 只读；高风险交叉评审；Hermes 门禁重跑命令。
- 责任人：PM / QA · 复审：每张卡。

## R-38 · 借鉴项目的许可/署名缺口
- 等级：中 · 状态：**开放**（2026-11-02）
- 触发条件：仓库出现 Shirone 的皮肤/文案/示例资产，或 MIT 代码无版权声明。
- 影响：法律与声誉风险。
- 处置：代码 MIT 保留声明；NOTICE 列借鉴项；只借机制不复制资产；公开文档致谢。
- 责任人：PM / 平台 · 复审：M2/M4。

## R-39 · M2 页面模式范围膨胀（Stitch 全量页面）
- 等级：高 · 状态：**开放**（2026-11-02，D-0101）
- 触发条件：M2 同时开 P-01–P-08 + O-01 超过 3 张实现卡；或第 4 周仍有页面没进 QA；或 `/culture/` 路由与旧 `/bangumi`/`/douban` 重定向未定。
- 影响：M2 4 周时间盒被页面改版吃掉，组件库/文档/i18n 被压缩，M3 顺延。
- 处置：WIP=1；P0 先做 P-01–P-04，P1 做 P-05–P-08 + O-01；P-09 移动、V-01 暗色逐页可后置；超时砍范围不砍门禁；`/culture/` 先做页面不急着删旧路由。
- 责任人：PM · 复审：M2 门。

## R-40 · Atom 文档与 DESIGN.md 漂移（M2 P4 前）
- 等级：中 / 开放 · 触发：修改 `DESIGN.md` §5.6 的 props/states/对比度，但未同步 `src/pages/design/_docs/data/*.json`
- 影响：文档页显示旧值；`verify-atom-docs` 只校验字段齐全、token 可解析、无字面颜色，不校验对比度数字与 §5.6.13-B 一致
- 处置：M2 P4 把 §5.6 解析成数据源或加“文档对比度 ↔ §5.6.13-B”校验；在此之前改 §5.6 必须同时改 12 份 JSON
- 证据：`_reviews/M1-6-atom-docs.md` §6

## R-41 · 文档页 e2e 未进 CI
- 等级：低 / **已处置**（2026-11-07，M5-7a 复核 + D-0137）· 触发：只改 `e2e/design-atom-docs.a11y.spec.ts` 或文档页布局
- 影响：CI 的 test job 只跑 D1–D7，gates job 只跑 D8；36 条 docs a11y 用例需手动跑
- 处置：**M2-1（`f0cedfe`）已并入 `ci.yml` 的 `visual` job**（Playwright 1.63.0-noble 镜像 + 同 job 的 dist），
  M5-7a 复核发现两处真问题并补齐：① 原 step 只是 `echo "…36 passed + atoms 12 passed"`，而 Playwright 对
  **skip 的用例仍返回 0**，用例被静默裁掉也照绿；现改为 `tee` 落 log + `grep "^ +48 passed"` 硬断言
  （docs 36 + atoms 12）。② 触发路径/超时写死为证据：`push`/`pull_request` → `main,theme`、`workflow_dispatch`；
  step 实测 14s，所在 job `timeout-minutes: 20`。
- 证据：`_reviews/M5-7a/report.md` §2（旧 run 42246582062 visual job 36 条逐条 ✓ + 新 run 用例数断言）；
  本地 `48 passed (37.6s)`。

## R-42 · 首页视觉收尾与 DESIGN/inventory 计数漂移
- 等级：低-中 / 开放 · 触发：M2-2 首页截图评审、M2-10 文档站同步
- 表现：
  1. `近期光影` 4 张缩略图中前 3 张有白色 EXIF 条、第 4 张全幅，图片内容底边不齐；说明文字在时间戳中间被截断，EXIF 镜头文本右侧被裁。
  2. 右栏 `朋友连接` 没有像 `近期热门` / `文化生活` 那样的白卡容器，卡片节奏不一致（需确认是设计意图还是遗漏）。
  3. `DESIGN.md` 的 page-organism 计数仍是 12，inventory 已按 HomeContent 删除收紧到 11。
- 处置：M2-3 完成后由 `M2-2b` 做 0.5 人日视觉收尾（不改 8/4 结构/不加 section）；M2-10 同步 DESIGN 计数。
- 证据：`_reviews/M2-2-home/home-light-1440.png` 及 M2-2 评论 §5。

## R-43 · 格式债在 CI 前段失败会遮蔽后续全部门禁
- 等级：中 / **已处置**（2026-11-04，D-0113）· 触发：worker 用 write_file/patch 直接写 `.astro`/`.ts`，没跑 `prettier -w`
- 表现：`ci.yml` 的 `test` job 是顺序执行 `Lint → type-check → unit → Atom 门禁 → Inventory 门禁`。
  `Lint`（`prettier --check .`）红一次，后面四步全部 `skipped` —— 门禁事实上停摆，而 GitHub
  的 job 结论只看「有没有失败」，被 skip 的步骤既不报红也不报警。`83d6e86`…`be187a0` 连红 5 个
  commit，期间 M2-6a/6b、7a/7b 的四道门禁一次都没在 CI 里真跑过。
- 根因：仓库没有 pre-commit hook（无 husky/lint-staged），`format:check` 只在 CI 里跑；
  worker 每卡收尾只跑「门禁束」里的 node 脚本，不跑 prettier。
- 处置：① `docs/19-m2-plan.md` §6 把 `prettier --check .` 固定为每卡门禁束第一条；
  ② `be187a0` 已把三条契约门禁拆成独立 `contract` job，不再被 Lint 遮蔽；
  ③ 台账兜底：CI 里任何一步 `skipped` 视为「未跑」，不能当 PASS 结账。
- 遗留：`test` job 内部的 type-check/unit/Atom/Inventory 仍是串行，Lint 再红一次仍会挡住它们
  （是否改成多 job 并行，留给 M2-12 出口门禁评估）。
- 证据：卡 `t_f9580cb1`；`prettier --check .` 修复后 exit 0（37 tracked + 1 未跟踪）。


## R-44 · 列表页 JS 预算余量归零
- 等级：中 / **已处置**（2026-11-07，M5-7a / D-0137）· 触发：任何新增公共 chunk 的代码（含 i18n 文案、灯箱、分享）
- 表现：M2-13b 收口后 list JS p95 = **27.3KB / 28KB**，`/blog/1/` 余量 0.0KB；再 +0.1KB 即超预算。
- 处置：M5-7a 把 `src/scripts/redirect-handler.ts` 从配置桶文件 `~/config` 改为直连 `~/config/feature`：
  桶文件的 `import * as …` + `export const {site, author, …} = siteConfig` 会把全站站点文案
  （title/description/keywords、tagsPage、archivesPage、imageService…）与 `config` 打进同一个
  3.89KB gz chunk，而客户端只需要 `redirect` / `redirectIncludeClass` / `redirectExcludeClass` 三个值。
  改后该 chunk 变 1.05KB gz（`feature.*.js`）。list JS p95 **27.3 → 24.5KB**，最大页 28.0 → 25.2KB，
  page p95 27.3 → 24.5KB；**预算值未动**（28KB），棘轮收紧候选 26KB 留给预算专项。
  未采用的两条路：动态 `import()` redirect-handler（只把 2KB 挪出度量口径，浏览器照样下载，
  属自欺）；把两个 class 名单挪成 `<html data-*>`（多一条「删属性即静默失效」的隐藏契约，
  为 1KB 不值）。
- 副作用：article JS p95 38.2 → 38.5KB（+0.3，少数文章页同时拉桶文件 chunk 与新拆出的 feature
  chunk），仍 < 40KB 门禁。
- 证据：`_reviews/M5-7a/report.md` §1 + `perf-after.json` / `perf-baseline.json`；`perf-budget.py dist` 0 页超支。

## R-45 · `verify-component-inventory` I7b known-red
- 等级：低 / **已处置**（2026-11-05，D-0115）· 触发：运行 inventory 门禁
- 表现：`albumscontent` 0 引用，I7b 曾 FAIL；M2-11b 已记录，非 M2-13 引入。
- 处置：I7b 与 I4 规则矛盾（page-organism 必须 `status=debt`、0 引用又必须 `dead`）已修正——I7b 只对 UI/layout 判红，page-organism 债清单允许暂未接线；`verify-component-inventory` 8/8 PASS。`albumscontent` 是否删除仍可进 M3 清理卡，但不再挡 CI。
- 证据：`scripts/gates/verify-component-inventory.mjs` I7b 分支；`_reviews/M2-13b/report.md` §4。

## R-46 · 全站 axe 审计未接 CI
- 等级：低 / **已处置**（2026-11-05，D-0115）· 触发：新增页面/组件或改共享 Header/Footer
- 表现：`export-audit.spec.ts` 全量 586 页约 15 分钟且需 `I18N_LOCALES=all`，曾未进 CI；新增 serious 违规只能靠人工跑。
- 处置：已接两层——`a11y-pr.yml` 每个 PR 跑 11 代表路由（约 3–4 分钟，required）；`a11y-nightly.yml` 每天 HKT 03:00 全量 strict（约 15–20 分钟）。PR 烟测不是全量，长尾由 nightly 兜底（最坏 24h）。nightly 未接 Lark/Issue 自动通知，先依赖 GitHub 失败通知。
- 证据：`_reviews/M2-12/a11y-ci.md` CI 实跑证据表（run 41990663519 / 41990680450 均 success）。

## R-47 · `theme-sync` 路径清单漂移
- 等级：**高** / **已处置**（2026-11-07，M5-7b，D-0138）· 触发：`verify-overlay` 报 `unclassified>0`
- 表现：新增文件未分类，升级时被静默保留或覆盖，P3/P10 失效。
- 处置：`verify-overlay.mjs` 在 `ci.yml`；`unclassified>0` 即红，且**CLI 没有绕过参数**——只接受 `--report` / `--root <dir>`，`--force` / `--skip` / `--allow-unclassified` 一律 exit 2（原先静默忽略，容易被当成通行证）；清单变更必须追加 `changeLog`（`D-NNNN` + 日期 + 说明，格式错即 O0 红）并在 `blog2.0/docs/decision-log.md` 落一条 decision。清单仍是唯一真值：`theme-sync` / `create-site` 都 import 门禁的分类器（O5 反向核对计数）。
- 证据：`gates:all` PASS `classified=1141 unclassified=0`；负向探针（7 条 changeLog 非法组合 + `--force` / `--allow-unclassified` 均 exit 2）见 `zcblog-v2/docs/_reviews/M5-7b/report.md` §3。

## R-48 · 包抽取改变构建产物
- 等级：中 / 开放（M3-2–M3-4） · 触发：视觉基线 diff 或 `perf-budget` p95 上升
- 表现：CSS 顺序、chunk 归属变化导致视觉/性能漂移。
- 缓解：每卡跑视觉基线 + `perf-budget`；把「产物字节等价」作为验收附证；不为了拆包改样式。
- 证据：`21-m3-plan.md` §8.2；`e2e/export-audit.spec.ts`、`scripts/gates/perf-budget.py`。

## R-49 · 三目标矩阵把 CI 时间推过阈值
- 等级：中 / 开放（M3-7） · 触发：PR 反馈 > 15 分钟
- 缓解：矩阵独立 workflow + `paths` 过滤（`src/**`、`packages/**`、`astro.config.mjs`、`deploy/**`）；不在主 CI 里串行跑三次。
- 证据：`21-m3-plan.md` §5.3/§8.2。

## R-50 · demo 站与主站配置漂移
- 等级：中 / **已处置**（2026-11-07，M5-7b，D-0138）· 触发：`create-site --build` 失败或 overlay 字段缺失
- 表现：示例站与主题/CI 各跑一套判据，本地绿而 CI 红（或反之）；产物里漏出主站身份串。
- 处置：① 身份串扫描从 `demo.yml` 的内联 grep 收进 `scripts/check-personalization.mjs --mode=dist`，CI 与本地调**同一条命令**（产物 + overlay 源目录各扫一次，说明文字里也不能出现身份串）；② 本地复跑按 CI 逐条对齐：`create-site --build --install` → `verify-deploy-artifacts --target cloudflare` → 身份扫描，写进 `apps/demo/README.md`；③ demo workflow 的 `paths` 补 `scripts/check-personalization.mjs`，免得判据改了不触发；④ 部署侧核对 `wrangler pages deployment list` 的 source commit 与 HEAD，抽样比对线上 HTML 与本地 `dist`（只差 build 时间戳）。
- 证据：`_reviews/M5-7b/report.md` §4/§5。

## R-51 · P1/P3 的 30 分钟判据受本机条件影响
- 等级：中 / 开放（M3-8） · 触发：演练计时落在 25–30 分钟
- 缓解：计时口径固定 `rm -rf node_modules && time …`；字体预置；同机同条件连测两次取较好值；报告写明环境。
- 证据：`21-m3-plan.md` §6.2/§8.2。

## R-52 · 新包首发卡在 Trusted Publisher 的引导顺序（ui 已上膛未发）
- 等级：**高** / **开放**（2026-11-07，M5-8，D-0139） · 触发：推 `v*` tag 或 `release.yml --mode=publish`
- 表现：`packages/ui` 已翻成 `private:false`（`preflight --mode=publish` 实测 plan = `[[ui@2.1.2]]`），但
  ① 真发布还没有 PO 批准；② npm **只允许给已存在的包**登记 Trusted Publisher，而 OIDC 首发又必须先有
  Trusted Publisher → ui 的第一个版本无法用 OIDC 发出（`ENEEDAUTH`/404）。在这个状态下推 `v2.1.2` tag
  会让发布 run 变红，且 48h 内没完成首次成功发布的话新配置会过期作废。
- 缓解：首发按 `zcblog-v2/docs/release.md` §13 的引导流程走（推荐路径 A：`0.0.0-stage` 占位 →
  登记 Trusted Publisher → OIDC 发 `2.1.2` → 72h 内清占位；路径 B 为直接 token 首发、首发无 provenance）。
  两条都需要 PO 批准 + 一条有效 npm 登录态（本地 granular token 已 401）。**引导完成前不要推 `v2.1.2` tag**。
- 证据：`_reviews/M5-8/report.md` §5；`docs/release.md` §13。
