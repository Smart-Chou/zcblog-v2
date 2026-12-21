# zcblog-v2 全量评审 · 完整问题清单

> 135 条，8 个片区。严重度：**严重**（安全/构建崩溃/数据损坏）· **高**（用户可见故障/永久失效）· **中**（i18n 泄漏/a11y/契约违反）· **低**（死代码/注释不符/微小摩擦）。
> 类别：**A** 正确性 · **B** 契约 · **C** a11y · **D** 质量。标注「[可疑]」需人工复核，其余有源码或 `dist/` 实证。

---

## 1. UI 核心组件

- **[高][A] SitePlayerGate.astro:19-32** — SPA 直达 /radio/ 时播放器永不挂载。门控只在首次文档加载判 `data-radio-open`，冷访客经 swup 从首页进 /radio/ 时播放器 chunk 永不 import，点 CTA 没反应。实测首页→导航→/radio/ 后 `.site-player`=0、chunk 请求=0。
- **[高][A] site-player.ts:483-487** — 冷启动音量被置 0。`Number(read(VOLUME_KEY))` 把 null 转 0，`Number(null)===0` 通过校验，覆盖默认 72。应先判原始值非 null 再 Number。
- **[高][C] site-player.ts:303-308** — live region 永久 hidden，读屏收不到播报。创建即 `hidden=true` 全生命周期不解除。
- **[中][A] site-player.ts:601-621** — 关闭后 SPA 换页仍重新挂载，「关不掉」。dispose 清 armed key，但 boot() 不检查，任何换页都重新 mount。
- **[中][D] site-player.ts:470-478,550-580** — dispose 只摘 DOM，document/window 监听器与 ResizeObserver 泄漏，每次重挂叠一套。
- **[中][B] DataState.astro:38** — 硬编码中文兜底「原因代码」，A8 盲区（只扫 12 个 M1 组件）。当前调用点都传了，漏传时英文页泄中文。
- **[中][B] SitePlayer.astro:89,178** — `:hover` 不在 `@media(hover:hover)`，触屏粘滞。
- **[中][B] Alert.astro:10 [可疑]** — atom import atom Button；component-api.md §8 反例 vs DESIGN §5.6.11 白名单矛盾，需人工裁决。
- **[低][A] Link.astro:49** — 无条件渲染空 `link__icon` span，inline 尾部 +4px 空隙。应改 `Astro.slots.has("icon-end")`。
- **[低][C] Tag.astro:60,137-141** — 非链接 selected 无 aria-current/aria-pressed，状态仅靠颜色。
- **[低][C] Avatar.astro:53** — alt 可选，漏传静默 alt=""，非装饰被判装饰图。
- **[低][C] Alert.astro:21,65** — dismissible 漏传 closeLabel 渲染无名关闭按钮，TS 未用联合类型强制。
- **[低][D] DataState.astro:66** — 硬编码全角冒号，英文页 `Reason code：…`。
- **[低][D] SitePlayer.astro:154** — LIVE 字号与 §6.2 X6 登记值漂移。
- **[低][D] site-player.ts 多处** — 可访问名用中文全角冒号拼接，英文页读屏 `Play：…`。

## 2. 文章内容渲染

- **[高][A] Toc.astro:132-133** — armed 在布局判断前置位，移动端目录高亮整会话失效。`if (boot.armed) return` 在第 155 行 `!hasLayout()` 分支前。
- **[高][A] AlbumCard.astro:31** — href 硬编码 `/albums/{id}/`，英文相册卡跳中文详情页（`/en/albums/{id}/` 实际存在）。
- **[中][A] RelatedPosts.astro:49,68** — 英文文章相关文章显示中文日期。根因 date-utils.ts:29 写死 zh_CN。
- **[中][B] AnnotationLayer.astro:85 等** — Article/ 判 molecule 却含 `<script>`（AnnotationLayer/QuoteSelection/PostShare），应升 organism 并在 §5.7 立规格；verify-atoms 抓不到。
- **[中][B] PostCard.astro:50** — inline style 写死 `color:red` + 10px/30px，绕过 token 和 scoped CSS，A7 不覆盖。
- **[中][B] AlbumCard.astro:51** — 英文相册量词仍中文「张」。
- **[中][D] TableOfContents.astro:1-53** — 死组件（0 import），含模块顶层 IntersectionObserver `<script>` 且硬编码「目录」。
- **[中][D] PostCardImage.astro:26-38** — 外部 CDN URL 交给 `<Image>`，srcset 7 条 URL 相同（都 width=1200），format/quality 被忽略。
- **[低][A] Toc.astro:60-99 + MarkdownLayout.astro:265** — 无 h2/h3 仍输出「目录」标题 + 空 nav，桌面/移动口径不一致。
- **[低][C] PostCard.astro:51** — 置顶 aria-label 被 DynamicIcon 静默丢弃。
- **[低][C] AlbumCard.astro:41,54** — 封面 alt 与 h3 同值，相册名重复播报。
- **[低][C] GalleryFilter.astro:21 [可疑]** — group aria-label 复用首按钮文案。
- **[低][D] TagsPostCard.astro:13-15** — tags prop 死 prop，currentSlug 未用。
- **[低][D] RelatedPosts.astro:44-80** — grid variant 死代码，顶部注释仍称 grid 是默认版式。
- **[低][B] PostCardImage/PostMeta/PostCopyright/PostShare** — Article/（L2）import `~/config`，D4 违规；全仓 66 处同类系统性债。
- **[低][B] TagsPostCard.astro:39 [可疑]** — 中文页固定显示英文 Read More。

## 3. Layout 与 BaseHead

- **[高][A] Header.astro:47** — 跨语种 SPA 换页后壳不更新。swup 只换 main，Header/Footer/BottomTabs 保留旧语言 DOM。实测 / → /en/ 后正文英文但导航仍中文。
- **[高][A] LanguageSwitcher.astro:333-346** — 内联脚本重跑致 aria-expanded 奇偶翻转。实测首屏 click→true、换 1 页→false、换 2 页→true；无 `data-swup-ignore-script` 也无幂等 guard。
- **[高][A] SeoLinks.astro:54-55** — en 分支无条件拼 /en，把不存在页写进 hreflang。`/blog/2`→`/en/blog/2/`、`/tags/DOCKER`→`/en/tags/DOCKER/` 均 404。
- **[高][C] BackToTop.astro:12** — 可点击 div 无 role/tabindex/aria-label，键盘无法触发；onPageReady import 也未使用。
- **[中][A] BottomTabs.astro:30-42** — locale 只用于文案，href 恒中文路由，英文页点 tab 回中文页。
- **[中][A] OpenGraph.astro:28-32,51** — 非文章页也输出 article:* 与构建时刻 og:updated_time，每次 build 都变。
- **[中][A] OpenGraph.astro:41-44 + JsonLd.astro:47** — 无封面页输出空 og:image 与 `image:""`，dist 28 页。
- **[中][A] ToggleTheme.astro:124-127** — 系统主题变化写 localStorage 钉死用户，后续系统切换不再跟随。
- **[中][A] Robots.astro:16 + Favicon.astro:8** — favicon/sitemap 用 site.url 非 SITE_URL，覆盖构建时仍指 marxchou.com。
- **[中][A] Header.astro:42** — 品牌链接写死 `/`，其它语言回中文首页。
- **[中][A] MermaidRenderer.astro:50-51** — 顶层 + onPageReady 双跑 renderMermaid，同批节点执行两次 m.run。
- **[中][B] SectionPage.astro:2** — 反向 import `layouts/BaseLayout`（D2 违规），DESIGN 也注「更像 page 模板」。
- **[中][B] BaseHead.astro:76-87** — `transition:none !important` 压过主题切换动画。
- **[中][B] BaseHead.astro:66-72 + ToggleTheme + Robots** — 组件内出现 hex 颜色（#fbf8f4 等），门禁不覆盖。
- **[中][B] BottomTabs.astro:125-144 + Footer + Nav** — 成片 px/rem 字面量，不在 A7 范围。
- **[中][A] Analytics.astro:52 [可疑]** — Umami data-domains 只有 marxchou.com,mcc.im，生产站 zcblog-v2.pages.dev 统计可能全丢。
- **[中][D] Header.astro:118-131** — 内联 module 无幂等 guard，监听器叠加；注释「模块缓存不会重跑」不成立。
- **[低][B] Scripts.astro:12 + KatexManager.astro:14** — mathjax/katex 绑在一起加载。
- **[低][D] BaseHead.astro:62-63 + GlobalMeta.astro:16** — 注释称内联关键 CSS 但 0 个 style；charset 推到 1475 字节超 1024 规范。
- **[低][D] Sidebar.astro:18-25 + Logo.astro:14-20** — Sidebar/Logo 死代码，折叠按钮无 handler。

## 4. 页面级组件

- **[高][A] ArchivesContent.astro:544** — SPA 进入 /archives/ 热力图整块空白。`<script>` 在 BaseLayout 后、产物落 main 外。实测直接加载 heatmap children=3，swup 进入=0。
- **[高][A] FriendsContent.astro:381** — SPA 进入 /friends/ 复制按钮全失效（同一根因）。
- **[高][A] TalksContent.astro:173** — 非法时间随笔崩整站构建。`formatDay` 对 `new Date("")` 抛 RangeError，adapter 明确「ts=null 条目仍保留」。
- **[中][A] Index/Media.astro:44** — 首页 3 个无意义 0.0 评分（rating=0 时）。
- **[中][A] TagsIndexContent.astro:43** — 同权重标签排序依赖构建机 locale（localeCompare 未指定 locale）；pitfalls.md §5.3 已记录同根因。
- **[中][D] AlbumsContent.astro:44** — 整个组件 0 引用且实现过时。
- **[中][B] ServicesContent.astro:133** — `:hover` 不在 `@media(hover:hover)`。
- **[中][B] C/DeviceCard.astro:36** — Device 契约字段 model/affiliateLink/披露文案无渲染出口。
- **[中][C] Index/Talk.astro:102** — 随笔每 6s 自动轮换无暂停控件（WCAG 2.2.2），axe 不测。
- **[中][C] C/MusicTrack.astro:84** — 试听按钮可访问名相同，读屏无法区分曲目。
- **[中][D] C/DeviceCard.astro:134 等** — C 层卡片重复外链块/评分刻度条，缺公共 EntityLinks/EntityMeter。
- **[低][A] TagsIndexContent.astro:153** — 标签<12 时 data-count 为负，0 标签仍渲染空 ul。
- **[低][A] Index/HeroMasthead.astro:16** — 999,950–999,999 输出 1000.0k 而非 1.0m。
- **[低][C] C/TimelineItem.astro:86** — p 上的 aria-label 不生效（namingProhibited）。
- **[低][D] TagPostsContent.astro:74** — 手工拼 URL，重复 articleUrl 的 en 去尾规则。
- **[低][D] Index/Talk.astro:8 等** — 静态 import fetch 产物直接 .filter/.flatMap，形状漂移崩构建，verify-data 无 shape 校验。
- **[低][D] C/ProjectCard.astro:36** — Project.metrics / Skill.percent 有数据无消费。
- **[低][D] FriendsContent.astro:315 [可疑]** — 复制的是占位串，与展示模板不一致。
- **[低][A] ArchivesContent.astro:53 [可疑]** — 年/月分组本地时区 vs 热力图 UTC，负时区可能错分。

## 5. 数据特性组件

- **[高][B] Bangumi/Card.astro:36** — 状态徽标硬编码中文（getStatusText 返回「想读/看过…」），词典无 bangumi.status.*；dist/en/bangumi 实测 23 处中文。
- **[高][A] Douban/DoubanCard.astro:41 + DoubanContent.astro:96** — 空 status 渲染原始 key `douban.status.`；dist 实测 2 处角标。
- **[中][C] Bangumi/TabNav.astro:23 + DoubanContent.astro:66** — role=tablist 无 roving tabindex/方向键；nav 被覆盖成 tablist。
- **[中][C] Bangumi/FilterControls.astro:19** — 筛选选中态对辅助技术不可见，纯颜色，无 aria-pressed。
- **[中][B] Bangumi/Card.astro:143** — 命名颜色 `white` 绕过 P5 颜色门禁（HEX_RE/COLOR_FN_RE 只抓 hex/rgb/hsl）。
- **[中][B] Bangumi/Card.astro:124 等** — 尺寸字面量（8px/4px/20px/0.7rem）全在 A7 范围外；同类见 FilterControls/TabNav/BangumiSection/DoubanCard。
- **[低][B] Radio/RadioPageContent.astro:135** — 英文页渲染中文 station.note（来自 config/radio.ts）。
- **[低][A] Bangumi/BangumiLoader.astro:36** — 默认 tab 取第一个分类而非第一个有数据的，空分类首屏显示 emptySection。
- **[低][A] Culture/CultureHeatmap.astro:60 [可疑]** — year 取最新但 countByDay 未按年过滤，跨年数据使摘要与网格不一致。
- **[低][A] Douban/DoubanCard.astro:21** — rating 未 clamp、tags 未兜底，脏数据抛 RangeError/TypeError。
- **[低][C] Douban/DoubanCard.astro:31** — 星级无可读文本，封面 alt 与 h3 重复播报。
- **[低][D] Radio/RadioPageContent.astro:39** — 文案/链接写死 Radio Paradise，加第二个台需改组件。
- **[低][D] Icons/icon-markup.ts:34** — hasIcon 死导出，存在性判断用真值（constructor/__proto__ 误判）。

## 6. 中文页面

- **[严重][A] redirect.astro:296-304,428-436** — **开放重定向**：白名单正则未转义未锚定，evilmarxchou.com、github.com.evil.net、evilgithub.com 均判「已验证」并 5 秒自动跳转。
- **[严重][A] redirect.astro:388-392,428-439** — **XSS**：无协议白名单，`javascript:alert(document.domain)` 解析成功且 hostname 为空，点击在本站源执行脚本（实测弹窗）。
- **[高][A] unlock.astro:7,93** — 反斜杠绕过 next 校验，`/\evil.com` 通过校验，兑换成功后跳到站外。
- **[中][A] redirect.astro:304,415-417** — 黑名单同样未转义未锚定，漏裸域名 taobao.com、误伤 eviltaobao.com。
- **[中][A] unlock.astro:52-54 [可疑]** — 生产端点 /api/pay 不在仓库（无 functions/、无 /api 代理），需确认是否仓外 Worker 承接。
- **[中][A] 404.astro:30-33,79-84** — 静态构建只有 zh，en 分支死代码；注释却称「文案按 locale 分支」。
- **[中][A] Index/Posts.astro:31 + Popular.astro:49 + Photos.astro:68** — 模板语言首页「查看全部」指向 /en/*，而 /ja/archives/ 等实际存在。
- **[低][A] ArchivesContent.astro:175-180 + TagsIndexContent.astro:51-54** — ja 页切换链接回落 zh 路由（部分路由实际有 ja 版本）。
- **[低][A] [locale]/culture.astro:9,17** — ja 页卡片链到 /en/*，与 hasLocaleRoute 回退 zh 口径不一致。
- **[低][B] 500.astro:13** — og:image 用相对 /cover.png。
- **[低][B] 500.astro:3** — ../../ 相对 import packages/ui Button，与站点统一 Button 不一致。
- **[低][B] 500.astro:38-95 + [...custom].astro + BlogContent.astro:116** — 页面级内联 rem/px/vh 字面量。
- **[低][C] redirect.astro:81-88 [可疑]** — role=dialog 无 aria-modal/焦点约束。
- **[中][D] index.astro + en/index.astro + [locale]/index.astro** — 三份首页 markup 约 80 行重复。
- **[低][D] redirect.astro:30-34** — isEn 分支死代码，sitemap 仍引用 /en/redirect/。
- **[低][D] albums/[album].astro:53** — redirect 分支不可达。
- **[低][D] atom.xml.ts:22-31** — feed updated 取 pubDate 忽略 upDate。
- **[低][D] series/[...slug].astro:74** — publishedTime 语义错误（传 latestDate 而非 pubDate）。
- **[低][D] 500.astro:51** — 渐变两 stop 同色，background-clip:text 是纯色。

## 7. 英文页面

- **[高][A] en/index.astro:70** — 漏传必填 totalWords，首页渲染 `undefined Words`（真实可见 bug，zh 侧有计算）。
- **[高][A] BangumiContent.astro:19 + DoubanContent.astro:47** — 未传 locale 给 SectionPage，/en/bangumi/、/en/douban/ 整页 lang=zh-CN + 中文导航。
- **[中][A] Header.astro:44** — 页头副标题直接读 site.subtitle（中文），每个 en 页显示「这里没有答案…」。
- **[中][A] Footer.astro:23-40** — en 页脚统计标签/aria-label 中文，统计口径全站却走 /en 链接，与 /en/archives/ 数量不一致。
- **[中][A] Nav.astro:35-47 + nav.ts:22-33** — 下拉导航 7 个 href 无词典映射（「项目/技能/设备/游戏…」）。
- **[中][C] MarkdownLayout.astro:205-210** — 中文「过期警告」在 en 文章页输出，同文件已有 isEn 未用。
- **[中][D] en/friends/index.astro:22** — 缺 zh 侧的 snapshot 构建期告警，数据源异常时静默。
- **[中][D] en/services/index.astro:18** — 直接 import en.json 绕过 t()/fallback。
- **[中][D] en/{blog,article,series,index,feeds}** — 与根页面逐行重复，已导致 totalWords 漏传漂移；建议 locale 参数化。
- **[低][D] en/index.astro:44** — filterByLang 而非 contentLocaleOf，类型不一致。
- **[低][D] AlbumsContent.astro [可疑]** — 疑似死代码。
- **[低][D] en/radio/index.astro:11** — 硬编码 title/description，与 zh 两处文案。

## 8. 基础设施层

- **[高][A] remark-include.ts:62-66** — #L1-L10 行范围解析失败（`parseInt("L10")=NaN`），include 恒空；#L5 单行取到文件末尾。
- **[高][A] MarkdownLayout.astro:292-294** — chart/markmap/reveal 三 feature 永久不可用（读 frontmatter 布尔键，.strict() schema 无这些键）。
- **[高][A] remark-code-blocks.ts:78** — plantuml 永不生效（schema 只接受 features:["plantuml"]）。
- **[高][A] remark-encrypted.ts:55-81** — `:::encrypted{password="..."}` 旧语法从未被读取；未设 ENCRYPTION_PASSWORD 时构建失败，设了则静默用默认密码。
- **[中][A] rehype-encrypted.ts:88-95** — 加密 AAD 是密码哈希前缀而非 slug，同密码搬运密文可过 GCM 校验；data-slug 暴露未加盐 SHA-256 前 32 位。
- **[中][A] remark-asides.ts:170-176** — 空 label aside（:::tip[]）抛 TypeError 崩构建。
- **[中][A] remark-include.ts:145-149** — include .md 按 html 原样插入，Markdown 不解析（无 rehype-raw）。
- **[中][B] config/ui.ts:154 + feature.ts:277** — 配置文件直接写 hex（#3498db、#000000）。
- **[中][B] nav.ts:84** — 非中文页 7/17 导航回退中文。
- **[中][B] BaseLayout.astro:117** — ja/ko/fr/de/es/pt-BR/ru/zh-TW skip-link 仍中文。
- **[中][B] date-utils.ts:29** — 日期格式化写死 zh_CN，localeMap 死代码。
- **[中][B] remark-code-blocks.ts:20-28** — 构建期生成 hex（PlantUML 占位 SVG、reveal 背景）。
- **[中][C] rehype-encrypted.ts:362-363** — 自动解密后 t.focus() 抢焦点。
- **[中][C] remark-asides.ts:181-193** — aside 可访问名固定英文变体名，作者标题被 aria-hidden。
- **[低][B] rehype-encrypted.ts:131 等** — 加密块解锁 UI 全硬编码中文。
- **[低][B] rehype-task-list-a11y.ts:24** — 兜底 aria-label「任务列表项」中文。
- **[低][B] remark-image-grid.ts:24-27** — 输出 grid-cols-1/gap-4/my-4 等 Tailwind 风格类名残留。
- **[低][C] remark-tabs.ts:103-133** — tabs 未实现完整 WAI-ARIA 关联。
- **[低][D] adjacent-posts.ts:18** — 注释 foo.en 实际 foo-en，invalidate 无调用方。
- **[低][D] BaseLayout.astro:92 + MarkdownLayout.astro:107** — 预览门控变量名不符（PUBLIC_PREVIEW vs PREVIEW_BUILD，读未定义 import.meta.env.PREVIEW）。
- **[低][D] i18n.ts:107** — 注释「全部 6 个」实际 10 个。
- **[中][A] adjacent-posts.ts:39-40 [可疑]** — 降序列表 prev 取到更新的一篇，PostNavigation 语义可能反向。
- **[低][A] i18n.ts:188 [可疑]** — hasLocaleRoute("/blog/") 返回 true 但无 /ja/blog/ 路由。
- **[低][A] get-posts-with-meta.ts:64 + image-map.ts:13-33 + series.ts:67** — 路径写死 .md / glob 不含 svg / localeCompare 未指定 locale。

## 9. styles 抽查

- **[低][B] design/index.astro:458 [可疑]** — `[hidden] display:none !important` 防御式重置，覆盖 UA 默认而非第三方，灰色地带。

---

**统计**：严重 2 · 高 22 · 中 44 · 低 67；正确性(A) 58 · 契约(B) 37 · a11y(C) 21 · 质量(D) 19。跨 agent 同根因（localeCompare 漂移、tab 无键盘、douban.status. 空值泄漏、date-utils zh_CN 等）已合并并列出所有落点。
