# zcblog-v2 评审 · P0 先修清单

> 从 135 条发现中，按「风险 × 影响面 × 修复成本」筛出应先动手的项。P0 立即、P1 本轮、P2 批量治理、P3 择机清理。
> 每条给「为什么急」和「建议动作」。修复时每条开一张卡（卡粒度 = 一个路由/组件族 + 一条 e2e spec）。

---

## P0 — 安全（3 条，立即，建议同一张卡 + 一条 e2e 钉死）

| # | 位置 | 问题 | 为什么急 |
|---|---|---|---|
| 1 | `src/pages/redirect.astro:388-392,428-439` | **XSS**：无协议白名单，`javascript:` 目标点击即在本站源执行脚本 | 可被诱导点击触发任意脚本 |
| 2 | `src/pages/redirect.astro:296-304,428-436` | **开放重定向**：白名单正则未转义未锚定，恶意域名判「已验证」并自动跳转 | 钓鱼前置跳板 |
| 3 | `src/pages/unlock.astro:7,93` | 反斜杠 `/\evil.com` 绕过 `next` 校验，兑换成功后跳出站外 | 与 redirect 同类，一并收口 |

**建议动作**：抽一个统一的「用户可控 URL 校验」模块——协议白名单（仅 http/https）+ 主机名精确匹配（转义正则、`^...$` 锚定）+ 反斜杠/编码归一化后校验；黑名单同样转义锚定。三条共用，补一条 e2e 覆盖：`javascript:`、`evilmarxchou.com`、`github.com.evil.net`、`/\evil.com`、`eviltaobao.com`（误伤回归）。

---

## P1 — 用户可见故障（10 条，本轮）

| # | 位置 | 问题 | 建议动作 |
|---|---|---|---|
| 1 | `en/index.astro:70` | 英文首页渲染 `undefined Words` | 补 totalWords 计算并传入（对照 zh 侧 index.astro:62-65,89）；顺带把三份首页抽 locale 参数化，根除漂移 |
| 2 | `BangumiContent.astro:19` / `DoubanContent.astro:47` | /en/bangumi/、/en/douban/ 整页 lang=zh-CN + 中文导航 | 把 locale 传给 SectionPage/BaseLayout |
| 3 | `Header.astro:47` | 跨语言 SPA 换页后壳不更新（导航/页脚/BottomTabs 保留旧语言） | 换页后重挂壳，或壳内文案改为运行时按 locale 读取而非构建期写死 |
| 4 | `SitePlayerGate.astro:19-32` + `site-player.ts:483-487` | 播放器 SPA 直达永不挂载；冷启动音量 0（静音） | 门控改监听 swup 事件；音量读取先判原始值非 null |
| 5 | `ArchivesContent.astro:544` / `FriendsContent.astro:381` | SPA 进入热力图空白、复制按钮失效 | 脚本移入 main 作用域或标 `data-swup-ignore-script` + 幂等 guard |
| 6 | `SeoLinks.astro:54-55` | hreflang 指向不存在的英文页（404） | en 分支补存在性判断 |
| 7 | `Bangumi/Card.astro:36` + `DoubanCard.astro:41` | 英文页中文徽标 23 处 / `douban.status.` 空值泄漏 | 徽标改 t() + 补词典；status 空值走兜底而非原始 key |
| 8 | `TalksContent.astro:173` | 非法时间随笔崩整站构建 | formatDay 对非法时间判空兜底 |
| 9 | `Analytics.astro:52` **[需你确认]** | Umami data-domains 无生产域名 zcblog-v2.pages.dev | 确认统计是否被丢弃，若是补域名 |
| 10 | `MarkdownLayout.astro:292-294` 等 | chart/markmap/reveal/plantuml「注释说支持、实现已断」 | **决策**：真修（补 schema 键 + 门控）还是删文档/代码；不要留着「看似支持」 |

---

## P2 — 系统性治理（4 批，可并行拆卡）

**A. i18n 泄漏批处理**（同根因，一次扫干净）
- `date-utils.ts:29` 写死 zh_CN（连带 RelatedPosts、AlbumCard「张」）
- `nav.ts:84` / `Nav.astro` / `Header.astro:44` / `Footer.astro:23-40` / `BaseLayout.astro:117` skip-link / `MarkdownLayout.astro:205-210` 过期警告 / `RadioPageContent` note / `rehype-encrypted` 解锁 UI / `rehype-task-list-a11y` 兜底
- **建议**：建一个「无硬编码中文」的批量扫描，把这些落点一次性收进词典。

**B. SPA（swup）生命周期统一**
- `LanguageSwitcher.astro:333-346` 监听器叠加致 aria-expanded 翻转
- `MermaidRenderer.astro:50-51` 双跑
- `Header.astro:118-131` 模块无幂等 guard
- **建议**：定一条统一模式（`data-swup-ignore-script` + 幂等 guard + dispose 清理），逐组件套用。

**C. 门禁盲区扩展**（让这类问题以后能被 CI 抓到，而不是靠人肉评审）
- A7/A8 只扫 12 个 M1 组件 → 扩到全组件（或至少 organism/data-feature）
- P5 颜色棘轮抓不到命名颜色 `white`（Bangumi/Card:143）
- axe 五 tag 不含 best-practice；tablist 键盘、自动轮换暂停不在扫描内

**D. 契约矛盾裁决**（先决策再动手）
- `Alert.astro:10` atom import atom Button（component-api §8 vs DESIGN §5.6.11 矛盾）
- `Article/` 的 AnnotationLayer/QuoteSelection/PostShare 含 `<script>` 却判 molecule → 升 organism
- `SectionPage.astro:2` 反向 import layouts（D2）
- 66 处 `~/config` import（D4）——定豁免清单还是逐一改

---

## P3 — 清理（低优先，随缘顺手）

- 死代码：`TableOfContents.astro`、`AlbumsContent.astro`、`Sidebar.astro`/`Logo.astro`、404 en 分支、`hasIcon` 死导出、RelatedPosts grid variant
- 构建期 hex：`config/ui.ts`、`config/feature.ts`、`remark-code-blocks.ts`
- 契约/质量 nit：`PostCard` inline style、`PostCardImage` srcset 全同、500.astro 相对 import、`[hidden] !important` 等
- 加密安全加固：AAD 改用 slug、data-slug 不要暴露密码哈希前缀（`rehype-encrypted.ts:88-95`）

---

**建议节奏**：先开 P0 一张卡（3 条安全 + e2e），验收过再并开 P1 的 10 条（其中 #1 和 #2 是同源 i18n，可并）。P2 四批各一张卡交给 worker 并行，主线程写规格。P3 作为 backlog 常驻。
