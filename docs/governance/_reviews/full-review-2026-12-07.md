# zcblog-v2 full review · complete issue list

> 135 items, 8 areas. Severity: **Critical** (security/build crash/data corruption) · **High** (user-visible failure/permanent breakage) · **Medium** (i18n leakage/a11y/contract violation) · **Low** (dead code/comment mismatch/minor friction).
> Category: **A** correctness · **B** contract · **C** a11y · **D** quality. Items marked "[suspicious]" need manual review; the rest have source-code or `dist/` evidence.

---

## 1. UI core components

- **[High][A] SitePlayerGate.astro:19-32** — Player never mounts on SPA direct access to /radio/. Gate only checks `data-radio-open` on initial document load; cold visitor via swup from home to /radio/ never imports player chunk, CTA click no response. Measured home→nav→/radio/ then `.site-player`=0, chunk requests=0.
- **[High][A] site-player.ts:483-487** — Cold start volume set to 0. `Number(read(VOLUME_KEY))` converts null to 0, `Number(null)===0` passes validation, overriding default 72. Should check raw value non-null before Number.
- **[High][C] site-player.ts:303-308** — live region permanently hidden, screen reader receives no announcement. Created with `hidden=true` never removed for entire lifecycle.
- **[Medium][A] site-player.ts:601-621** — Re-mounts on SPA page change after close, "cannot close". dispose clears armed key but boot() doesn't check, any page change re-mounts.
- **[Med][D] site-player.ts:470-478,550-580** — dispose only removes DOM; document/window listener and ResizeObserver leak, re-attaching a new set every time.
- **[Med][B] DataState.astro:38** — hard-coded Chinese fallback for "reason code"; A8 blind spot (only scans 12 M1 components). Currently all call sites pass it, but missing it leaks Chinese on English pages.
- **[Med][B] SitePlayer.astro:89,178** — `:hover` is not in `@media(hover:hover)`, causing touch stickiness.
- **[Med][B] Alert.astro:10 [Suspicious]** — atom imports atom Button; contradiction between component-api.md §8 counter-example vs DESIGN §5.6.11 whitelist, requires manual adjudication.
- **[Low][A] Link.astro:49** — unconditional rendering of empty `link__icon` span, causing +4px inline trailing gap. Should modify `Astro.slots.has("icon-end")`.
- **[Low][C] Tag.astro:60,137-141** — non-link selected state lacks aria-current/aria-pressed, relying solely on color.
- **[Low][C] Avatar.astro:53** — alt is optional; missing silent alt="" causes non-decorative images to be flagged as decorative.
- **[Low][C] Alert.astro:21,65** — dismissible missing closeLabel renders an unnamed close button; TS does not use union types to enforce this.
- **[Low][D] DataState.astro:66** — hard-coded full-width colon, appears on English pages `Reason code：…`.
- **[Low][D] SitePlayer.astro:154** — LIVE font size drifts from §6.2 X6 registered value.
- **[Low][D] site-player.ts multiple places** — accessible names use Chinese full-width colons for concatenation, causing screen reader issues on English pages `Play：…`.

## 2. Article content rendering

- **[High][A] Toc.astro:132-133** — armed is placed before layout logic, causing mobile TOC highlight to fail for the entire session. `if (boot.armed) return` is before the `!hasLayout()` branch on line 155.
- **[High][A] AlbumCard.astro:31** — href hard-coded to `/albums/{id}/`, causing English album card to jump to Chinese details page (`/en/albums/{id}/` actually exists).
- **[Med][A] RelatedPosts.astro:49,68** — English articles show Chinese dates. Root cause: date-utils.ts:29 hard-coded zh_CN.
- **[Med][B] AnnotationLayer.astro:85 etc** — Article/ Judged molecule but contains `<script>` (AnnotationLayer/QuoteSelection/PostShare), should upgrade to organism and establish spec at §5.7; verify-atoms cannot catch.
- **[Med][B] PostCard.astro:50** — inline style hard-coded `color:red` + 10px/30px, bypassing tokens and scoped CSS, A7 does not cover.
- **[EN][B] AlbumCard.astro:51** — English gallery quantifier still Chinese "sheet".
- **[Medium][D] TableOfContents.astro:1-53** — Dead component (0 imports), has module-level IntersectionObserver `<script>` and hard-coded "Table of Contents".
- **[Medium][D] PostCardImage.astro:26-38** — External CDN URL passed to `<Image>`, srcset has 7 identical URLs (all width=1200), format/quality ignored.
- **[Low][A] Toc.astro:60-99 + MarkdownLayout.astro:265** — Without h2/h3, still outputs "Table of Contents" heading + empty nav, desktop/mobile criteria inconsistent.
- **[Low][C] PostCard.astro:51** — Pinned aria-label silently dropped by DynamicIcon.
- **[Low][C] AlbumCard.astro:41,54** — Cover alt same as h3, gallery name announced twice.
- **[Low][C] GalleryFilter.astro:21 [Suspect]** — group aria-label reuses first button label.
- **[Low][D] TagsPostCard.astro:13-15** — tags prop dead prop, currentSlug unused.
- **[Low][D] RelatedPosts.astro:44-80** — Dead code in grid variant; top comment still refers to grid as default layout.
- **[Low][B] PostCardImage/PostMeta/PostCopyright/PostShare** — Article/ (L2) import `~/config` violates D4; 66 instances of similar systemic debt found.
- **[Low][B] TagsPostCard.astro:39 [Suspicious]** — Chinese pages hard-coded to display English "Read More".

## 3. Layout and BaseHead

- **[High][A] Header.astro:47** — Shell does not update after page transitions in cross-language SPA. swup only replaces main, leaving Header/Footer/BottomTabs with old language DOM. Verified: / → /en/ shows English body but Chinese navigation.
- **[High][A] LanguageSwitcher.astro:333-346** — Inline script re-execution causes aria-expanded to flip-flop. Verified: first screen click → true, page 1 change → false, page 2 change → true; lacks `data-swup-ignore-script` and idempotent guard.
- **[High][A] SeoLinks.astro:54-55** — en branch unconditionally prepends /en, writing non-existent pages to hreflang. `/blog/2`→`/en/blog/2/` and `/tags/DOCKER`→`/en/tags/DOCKER/` both 404.
- **[High][C] BackToTop.astro:12** — Clickable div lacks role/tabindex/aria-label, making it inaccessible via keyboard; onPageReady import is unused.
- **[Medium][A] BottomTabs.astro:30-42** — locale is only used for copy; href remains Chinese route, causing English pages to link back to Chinese pages on tab navigation.
- **[Medium][A] OpenGraph.astro:28-32,51** — Non-article pages output article:* and build-time og:updated_time, changing on every build.
- **[Medium][A] OpenGraph.astro:41-44 + JsonLd.astro:47** — Pages without cover output empty og:image and `image:""`; 28 pages in dist.
- **[Medium][A] ToggleTheme.astro:124-127** — System theme changes are written to localStorage, locking the user; subsequent system theme switches are ignored.
- **[Medium][A] Robots.astro:16 + Favicon.astro:8** — favicon/sitemap uses site.url instead of SITE_URL; even when overridden, it still points to marxchou.com during build.
- **[Medium][A] Header.astro:42** — Brand link is hard-coded to `/`, redirecting other languages back to the Chinese homepage.
- **[Medium][A] MermaidRenderer.astro:50-51** — Top-level + onPageReady both run renderMermaid, executing m.run twice on the same node batch.
- **[Medium][B] SectionPage.astro:2** — Reverse import of `layouts/BaseLayout` (violates D2); DESIGN also notes it "looks more like a page template".
- **[Medium][B] BaseHead.astro:76-87** — `transition:none !important` overrides theme transition animations.
- **[Medium][B] BaseHead.astro:66-72 + ToggleTheme + Robots** — Hex colors (e.g., #fbf8f4) appear within components; gate does not cover this.
- **[Medium][B] BottomTabs.astro:125-144 + Footer + Nav** — Bulk px/rem literals found outside A7 scope.
- **[Medium][A] Analytics.astro:52 [Suspicious]** — Umami data-domains only include marxchou.com and mcc.im; statistics for production site zcblog-v2.pages.dev may be lost.
- **[Medium][D] Header.astro:118-131** — Inline module lacks idempotent guard, causing listener accumulation; comment "module cache won't re-run" is incorrect.
- **[Low][B] Scripts.astro:12 + KatexManager.astro:14** — mathjax/katex is bundled together for loading.
- **[Low][D] BaseHead.astro:62-63 + GlobalMeta.astro:16** — Comment claims inline critical CSS but contains 0 style tags; charset pushed to 1475 bytes, exceeding 1024 spec.
- **[Low][D] Sidebar.astro:18-25 + Logo.astro:14-20** — Sidebar/Logo dead code, collapse button has no handler.

## 4. Page-level components

- **[High][A] ArchivesContent.astro:544** — SPA /archives/ heatmap blank. `<script>` after BaseLayout, artifact outside main. Direct load heatmap children=3, swup entry=0.
- **[High][A] FriendsContent.astro:381** — SPA /friends/ copy buttons all fail (same root cause).
- **[High][A] TalksContent.astro:173** — Invalid time post breaks site build. `formatDay` throws RangeError on `new Date("")`, adapter spec retains ts=null entries.
- **[Medium][A] Index/Media.astro:44** — Homepage shows 3 meaningless 0.0 ratings (when rating=0).
- **[Medium][A] TagsIndexContent.astro:43** — Same-weight tag sorting depends on build machine locale (localeCompare without explicit locale); pitfalls.md §5.3 same root cause.
- **[Medium][D] AlbumsContent.astro:44** — Entire component unused and outdated.
- **[Medium][B] ServicesContent.astro:133** — `:hover` not in `@media(hover:hover)`.
- **[Medium][B] C/DeviceCard.astro:36** — Device contract field model/affiliateLink/disclosure text has no render outlet.
- **[Medium][C] Index/Talk.astro:102** — Posts auto-rotate every 6s without pause control (WCAG 2.2.2), axe doesn't test.
- **[Medium][C] C/MusicTrack.astro:84** — Preview buttons have identical accessible names, screen readers can't distinguish tracks.
- **[Medium][D] C/DeviceCard.astro:134 etc.** — C-layer cards duplicate external link blocks/rating bars, missing shared EntityLinks/EntityMeter.
- **[Low][A] TagsIndexContent.astro:153** — data-count negative for tags <12, 0 tags still render empty ul.
- **[Low][A] Index/HeroMasthead.astro:16** — 999,950–999,999 outputs 1000.0k instead of 1.0m.
- **[Low][C] C/TimelineItem.astro:86** — aria-label on p ineffective (namingProhibited).
- **[Low][D] TagPostsContent.astro:74** — Manual URL construction duplicates articleUrl en trailing slash rule.
- **[Low][D] Index/Talk.astro:8 etc.** — Static import fetch artifact directly .filter/.flatMap, shape drift breaks build, verify-data lacks shape validation.
- **[Low][D] C/ProjectCard.astro:36** — Project.metrics / Skill.percent data unused.
- **[Low][D] FriendsContent.astro:315 [Suspect]** — Copies placeholder string, inconsistent with display template.
- **[Low][A] ArchivesContent.astro:53 [Suspect]** — Year/month grouping uses local timezone vs heatmap UTC, negative timezones may misgroup.

## 5. Data feature components

- **[High][B] Bangumi/Card.astro:36** — Status badges hard-coded Chinese (getStatusText returns "Want to read/Read..."); dictionary missing bangumi.status.*; dist/en/bangumi verified 23 Chinese occurrences.
- **[High][A] Douban/DoubanCard.astro:41 + DoubanContent.astro:96** — Empty status renders raw key `douban.status.`; dist 2 badge instances.
- **[Medium][C] Bangumi/TabNav.astro:23 + DoubanContent.astro:66** — role=tablist lacks roving tabindex/arrow keys; nav overridden to tablist.
- **[Medium][C] Bangumi/FilterControls.astro:19** — Filter selected state invisible to assistive tech, pure color, no aria-pressed.
- **[Medium][B] Bangumi/Card.astro:143** — Named color `white` bypasses P5 color gate (HEX_RE/COLOR_FN_RE only catches hex/rgb/hsl).
- **[Med][B] Bangumi/Card.astro:124 etc** — Size literals (8px/4px/20px/0.7rem) all outside A7 range; similar at FilterControls/TabNav/BangumiSection/DoubanCard.
- **[Low][B] Radio/RadioPageContent.astro:135** — English page renders Chinese station.note (from config/radio.ts).
- **[Low][A] Bangumi/BangumiLoader.astro:36** — Default tab takes first category not first with data, empty category shows emptySection on first screen.
- **[Low][A] Culture/CultureHeatmap.astro:60 [Suspicious]** — year takes the latest value but countByDay is not filtered by year; cross-year data makes the summary inconsistent with the grid.
- **[Low][A] Douban/DoubanCard.astro:21** — rating is not clamped and tags have no fallback; dirty data throws RangeError/TypeError.
- **[Low][C] Douban/DoubanCard.astro:31** — star rating has no readable text; cover alt duplicates the h3 announcement.
- **[Low][D] Radio/RadioPageContent.astro:39** — copy/links hard-code Radio Paradise; adding a second station requires component changes.
- **[Low][D] Icons/icon-markup.ts:34** — hasIcon is a dead export; existence check uses truthiness (constructor/__proto__ misjudged).

## 6. Chinese page

- **[Critical][A] redirect.astro:296-304,428-436** — **Open redirect**: whitelist regex is neither escaped nor anchored; evilmarxchou.com, github.com.evil.net, and evilgithub.com all pass as "verified" and auto-redirect after 5 seconds.
- **[Critical][A] redirect.astro:388-392,428-439** — **XSS**: no protocol whitelist; `javascript:alert(document.domain)` parses successfully with an empty hostname, and clicking executes scripts in this site's origin (alert popup confirmed in testing).
- **[High][A] unlock.astro:7,93** — backslash bypasses next validation; `/\evil.com` passes validation and redirects off-site after successful redemption.
- **[Medium][A] redirect.astro:304,415-417** — blacklist is likewise neither escaped nor anchored; misses the bare domain taobao.com and falsely flags eviltaobao.com.
- **[Medium][A] unlock.astro:52-54 [Suspicious]** — production endpoint /api/pay is not in the repo (no functions/, no /api proxy); confirm whether an out-of-repo Worker handles it.
- **[Medium][A] 404.astro:30-33,79-84** — static build only has zh; the en branch is dead code, yet the comment claims "copy branches by locale".
- **[Medium][A] Index/Posts.astro:31 + Popular.astro:49 + Photos.astro:68** — template language homepage "View all" points to /en/*, while /ja/archives/ etc. actually exist.
- **[Low][A] ArchivesContent.astro:175-180 + TagsIndexContent.astro:51-54** — ja page switch links fall back to zh routes (some routes actually have ja versions).
- **[Low][A] [locale]/culture.astro:9,17** — ja page cards link to /en/*, inconsistent with hasLocaleRoute's zh fallback convention.
- **[Low][B] 500.astro:13** — og:image uses relative /cover.png.
- **[Low][B] 500.astro:3** — ../../ relatively imports packages/ui Button, inconsistent with the site's unified Button.
- **[Low][B] 500.astro:38-95 + [...custom].astro + BlogContent.astro:116** — page-level inline rem/px/vh literals.
- **[Low][C] redirect.astro:81-88 [Suspicious]** — role=dialog lacks aria-modal/focus containment.
- **[medium][D] index.astro + en/index.astro + [locale]/index.astro** — Three homepage markup copies duplicate about 80 lines.
- **[low][D] redirect.astro:30-34** — isEn branch is dead code; sitemap still references /en/redirect/.
- **[low][D] albums/[album].astro:53** — redirect branch is unreachable.
- **[low][D] atom.xml.ts:22-31** — feed updated uses pubDate and ignores upDate.
- **[Low][D] series/[...slug].astro:74** — publishedTime semantic error (passes latestDate instead of pubDate).
- **[Low][D] 500.astro:51** — Both gradient stops have the same color; background-clip:text renders a solid color.

## 7. English page

- **[High][A] en/index.astro:70** — Missing required totalWords; home page renders `undefined Words` (real user-visible bug; zh side computes it).
- **[High][A] BangumiContent.astro:19 + DoubanContent.astro:47** — locale not passed to SectionPage; /en/bangumi/ and /en/douban/ have full-page lang=zh-CN + Chinese nav.
- **[Medium][A] Header.astro:44** — header subtitle reads site.subtitle directly (Chinese); each en page shows "No answers here...".
- **[Medium][A] Footer.astro:23-40** — en footer stats label/aria-label in Chinese, stats scope site-wide but links to /en, count inconsistent with /en/archives/.
- **[Medium][A] Nav.astro:35-47 + nav.ts:22-33** — dropdown nav 7 hrefs lack dictionary mapping ("Projects/Skills/Devices/Games...").
- **[Medium][C] MarkdownLayout.astro:205-210** — Chinese "expiry warning" output on en article page, same file has unused isEn.
- **[Medium][D] en/friends/index.astro:22** — missing zh-side snapshot build-time warning, data source errors silent.
- **[Medium][D] en/services/index.astro:18** — direct import en.json bypasses t()/fallback.
- **[Medium][D] en/{blog,article,series,index,feeds}** — duplicates root page line-by-line, causing totalWords omission drift; suggest locale parameterization.
- **[Low][D] en/index.astro:44** — filterByLang instead of contentLocaleOf, type mismatch.
- **[Low][D] AlbumsContent.astro [Suspected]** — suspected dead code.
- **[Low][D] en/radio/index.astro:11** — hard-coded title/description, duplicates zh copy in two places.

## 8. Infrastructure layer

- **[High][A] remark-include.ts:62-66** — #L1-L10 line range parse fails (`parseInt("L10")=NaN`), include always empty; #L5 single line captures to file end.
- **[High][A] MarkdownLayout.astro:292-294** — chart/markmap/reveal three features permanently unavailable (reads frontmatter boolean keys,.strict() schema lacks these keys).
- **[High][A] remark-code-blocks.ts:78** — plantuml never effective (schema only accepts features:["plantuml"]).
- **[High][A] remark-encrypted.ts:55-81** — `:::encrypted{password="..."}` legacy syntax never read; build fails if ENCRYPTION_PASSWORD unset, if set silently uses default password.
- **[Medium][A] rehype-encrypted.ts:88-95** — encryption AAD is password hash prefix not slug, same password allows ciphertext transplant to pass GCM check; data-slug exposes unsalted SHA-256 first 32 bits.
- **[Medium][A] remark-asides.ts:170-176** — empty label aside (:::tip[]) throws TypeError crashing build.
- **[Medium][A] remark-include.ts:145-149** — include.md inserts as raw HTML, Markdown not parsed (no rehype-raw).
- **[Medium][B] config/ui.ts:154 + feature.ts:277** — config files write hex directly (#3498db, #000000).
- **[Medium][B] nav.ts:84** — non-Chinese page 7/17 nav falls back to Chinese.
- **[Medium][B] BaseLayout.astro:117** — ja/ko/fr/de/es/pt-BR/ru/zh-TW skip-link still Chinese.
- **[Medium][B] date-utils.ts:29** — date formatting hard-coded zh_CN, localeMap dead code.
- **[Medium][B] remark-code-blocks.ts:20-28** — build-time generates hex (PlantUML placeholder SVG, reveal background).
- **[Medium][C] rehype-encrypted.ts:362-363** — auto-decrypt then t.focus() steals focus.
- **[Medium][C] remark-asides.ts:181-193** — aside accessible name fixed English variant, author title aria-hidden.
- **[Low][B] rehype-encrypted.ts:131 etc.** — encrypted block unlock UI all hard-coded Chinese.
- **[Low][B] rehype-task-list-a11y.ts:24** — fallback aria-label "Task list item" is in Chinese.
- **[Low][B] remark-image-grid.ts:24-27** — output retains Tailwind-style class names such as grid-cols-1/gap-4/my-4.
- **[Low][C] remark-tabs.ts:103-133** — tabs lack full WAI-ARIA associations.
- **[Low][D] adjacent-posts.ts:18** — comment says foo.en but actual is foo-en; invalidate has no callers.
- **[Low][D] BaseLayout.astro:92 + MarkdownLayout.astro:107** — Preview gate variable name mismatch (PUBLIC_PREVIEW vs PREVIEW_BUILD, reads undefined import.meta.env.PREVIEW).
- **[Low][D] i18n.ts:107** — Comment "all 6" actually 10.
- **[Med][A] adjacent-posts.ts:39-40 [Suspect]** — Descending list prev gets newer article, PostNavigation semantics possibly reversed.
- **[Low][A] i18n.ts:188 [Suspect]** — hasLocaleRoute("/blog/") returns true but no /ja/blog/ route.
- **[Low][A] get-posts-with-meta.ts:64 + image-map.ts:13-33 + series.ts:67** — Path hard-coded.md / glob missing svg / localeCompare locale unspecified.

## 9. Styles spot-check

- **[Low][B] design/index.astro:458 [Suspect]** — `[hidden] display:none !important` defensive reset, overrides UA defaults not third-party, gray area.

---

**Stats**: Critical 2 · High 22 · Med 44 · Low 67; Correctness(A) 58 · Contract(B) 37 · a11y(C) 21 · Quality(D) 19. Cross-agent same root causes (localeCompare drift, tab no keyboard, douban.status. null leak, date-utils zh_CN etc) merged and all locations listed.
