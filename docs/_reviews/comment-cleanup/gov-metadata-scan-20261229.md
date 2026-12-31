# 治理编号注释候选扫描（2026-12-29）

- 扫描 commit: `d58e38f2`（工作区有未提交改动，仅文档/规则）
- 口径: `.claude/skills/zcblog-orchestration/references/comment-cleanup.md`（D-0309 修订后）
- 范围: 480 个源码文件（`src/**`、`scripts/**`、`e2e/**`、`packages/**`、`theme-template/**`、`apps/**`，排除 `src/content/**`、`src/data/**`、`src/pages/design/**`、生成物）
- 匹配式: `D-xxxx` / `M<n>-<n>` / `F<n>` / `P-xx` / `N-x` / `O-xx` / `round-*` / `this card` / `本卡` / `plan.md` / `§<n>` / `acceptance` / `验收` / `PR #` / `issue #`
- 结果: 876 条候选，分布 303 个文件；初步分类 P1 纯元数据 64 / P2 含真实约束 812
- 锚点检查: `e2e/`、`scripts/gates/` 未发现逐字依赖这些注释文本的断言（仅同名的文件头标题重复，非断言）

## 按子系统统计

| 子系统 | 文件数 | 候选数 | P1 | P2 |
|---|---|---|---|---|
| apps | 4 | 14 | 2 | 12 |
| e2e | 51 | 187 | 21 | 166 |
| packages | 13 | 26 | 1 | 25 |
| scripts (non-gate) | 25 | 56 | 0 | 56 |
| scripts/gates | 15 | 82 | 1 | 81 |
| src (config/types/utils/content) | 18 | 70 | 4 | 66 |
| src/components | 95 | 189 | 10 | 179 |
| src/layouts | 2 | 22 | 0 | 22 |
| src/pages | 26 | 60 | 11 | 49 |
| src/scripts | 21 | 51 | 1 | 50 |
| src/styles | 33 | 119 | 13 | 106 |

## 全部候选（file:line · 分级 · 注释摘要）

### apps

| file:line | 分级 | 注释摘要 |
|---|---|---|
| `apps/demo/src/config/feature.ts:1` | P2 | Feature flag configuration (M3-6 example overlay: all external services are turned off, the example site can be built with zero configura... |
| `apps/demo/src/config/services.ts:1` | P2 | Service page configuration (M3-6 example overlay: service items are example content, contact info is example value) |
| `apps/demo/src/config/site.ts:1` | P2 | Website basic information configuration (M3-6 example overlay: isomorphic to theme `src/config/site.ts`, only values are changed) |
| `apps/demo/src/config/ui.ts:1` | P2 | UI related configuration (M3-6 Example overlay: navigation inherits theme default, social/friend links/essays/donation entries are replac... |
| `apps/demo/src/config/ui.ts:28` | P2 | * Friend link data slot (injection point, P-05): Site places its friend link JSON in `src/data/<dataFile>`. |
| `apps/demo/src/config/ui.ts:51` | P2 | * Donation payment methods (one from P-07 injection point). |
| `apps/demo/src/config/ui.ts:93` | P2 | C-1 (M2-7a): Projects / Skills pages. |
| `apps/demo/src/config/ui.ts:96` | P2 | C-1 (M2-7b): Devices / Games pages. |
| `apps/demo/src/config/ui.ts:99` | P1 | C-2 (M2-8a): Timeline. |
| `apps/demo/src/config/ui.ts:101` | P1 | C-2 (M2-8b): Music. |
| `apps/demo/src/config/ui.ts:103` | P2 | M8-4: Live radio (SitePlayer + /radio/ landing page). |
| `apps/demo/src/config/ui.ts:105` | P2 | C-2 (M2-9): Culture aggregation entry (Anime / Douban / Music). |
| `apps/demo/src/config/ui.ts:193` | P2 | * Essay page configuration (P-06): Only slot pointers and source entries, essay content is in site data files |
| `apps/demo/src/config/ui.ts:202` | P2 | * Donation page configuration (P-07): Ledger slot + payment method injection |

### e2e

| file:line | 分级 | 注释摘要 |
|---|---|---|
| `e2e/_support/static-server.ts:2` | P2 | * Minimal static file server for the state-level visual baselines (§7.2). |
| `e2e/annotations-article.spec.ts:6` | P2 | * M7-4b · Article body selection highlight + annotation toolbar |
| `e2e/annotations-hud.spec.ts:6` | P2 | * M7-4c · Annotation HUD (list / jump / delete) |
| `e2e/annotations.spec.ts:6` | P2 | * M7-4a · Annotation data layer + highlight rendering foundation |
| `e2e/article.spec.ts:47` | P2 | M2-3 (P-02) Append: This card only adds assertions; the 5 original test cases above remain unchanged. |
| `e2e/article.spec.ts:57` | P2 | Meta information still includes view count anchor (D-0090) |
| `e2e/comments-provider.spec.ts:4` | P2 | * N-2a / N-2b · Comment provider contract (`none` / `waline` / `twikoo`) |
| `e2e/comments-provider.spec.ts:10` | P2 | *  3. Same as `provider=twikoo` (N-2b), and **does not load twikoo.min.js** |
| `e2e/comments-provider.spec.ts:23` | P2 | * That means **only half actually runs in a single run**, the other half is `test.skip`. Both halves must run to pass acceptance: |
| `e2e/comments-provider.spec.ts:28` | P2 | *  so acceptance is manual: run twice on the card and paste both run counts. |
| `e2e/comments-provider.spec.ts:49` | P2 | Twikoo runtime (361 KB chunk, N-2b): must not appear in collapsed state |
| `e2e/design-atom-docs.a11y.spec.ts:6` | P2 | * a11y + structure gate for the 12 atom docs pages — M1-6. |
| `e2e/design-atoms.a11y.spec.ts:6` | P2 | * a11y gate for /design/atoms — M1-5. |
| `e2e/design-atoms.visual.spec.ts:4` | P2 | * Visual regression baseline for /design/atoms — DESIGN.md §5.6. |
| `e2e/design-atoms.visual.spec.ts:8` | P1 | * (path convention from DESIGN.md §5.6 / §5.2 "visual baseline"). |
| `e2e/design-atoms.visual.spec.ts:10` | P2 | * Rules encoded here (DESIGN.md §5.6.0 + M1-4 card): |
| `e2e/design-atoms.visual.spec.ts:17` | P1 | *    (macOS keeps M1-4's maxDiffPixelRatio 0.01; the Linux CI project demands maxDiffPixels 0) |
| `e2e/design-component-docs.a11y.spec.ts:6` | P2 | * a11y + structure gate for the 22 legacy UI docs pages — M2-10a (11 pages) + M2-10b (11 pages). |
| `e2e/design-component-docs.a11y.spec.ts:70` | P2 | * Example zone exception registry (corresponds to DESIGN.md §6.2 "only allow violations after registration, no silent violations"). |
| `e2e/design-component-docs.a11y.spec.ts:347` | P2 | ───────────────────── /design/ home page and 3 tutorials (M2-10b) ───────────────────── |
| `e2e/encrypted-unlock.spec.ts:9` | P2 | * M7-5b · encrypted text unlock modal (visual / a11y acceptance) |
| `e2e/export-audit.spec.ts:13` | P1 | * M2-12b · Exit audit (V-01 dark per-page / P-09 mobile / axe site-wide) |
| `e2e/export-audit.spec.ts:15` | P2 | * Criteria sources: `docs/governance/19-m2-plan.md` §3 M2-12 ②③, §4 exit mapping (V-01 / P-09 line), |
| `e2e/export-audit.spec.ts:16` | P2 | * `20-m2-resplit.md` §3 Card 14 acceptance: |
| `e2e/export-audit.spec.ts:27` | P2 | *  docs/_reviews/a11y-audit/audit-data/mobile.jsonl P-09 24 combos |
| `e2e/export-audit.spec.ts:148` | P2 | * P-09 mobile matrix: 4 page families (home / post / archive / aggregation). |
| `e2e/export-audit.spec.ts:160` | P2 | * Theme for full-site per-page scan. Default dark (V-01 is dark-mode acceptance); |
| `e2e/export-audit.spec.ts:162` | P2 | * light not in scope for this acceptance, only as attribution evidence. |
| `e2e/export-audit.spec.ts:356` | P2 | Denominator and redirect stub self-proof: report §2 588 = 586 pages + 2 meta refresh stubs, persisted by this line |
| `e2e/export-audit.spec.ts:462` | P2 | ───────────────────────── 2. P-09 Mobile matrix ───────────────────────── |
| `e2e/i18n.spec.ts:4` | P1 | * i18n e2e (M2-11a build · M2-11b closeout 8 gate template languages) |
| `e2e/i18n.spec.ts:14` | P2 | * M2-11b addendum: de / ru horizontal overflow assertions at 390 width (German long compounds and Cyrillic long words |
| `e2e/interactions.spec.ts:159` | P2 | ── Talk pause / resume (new on this card) ── |
| `e2e/lazy-load-toc.spec.ts:2` | P2 | * N-7 / M5-14 · Lazy loading regression (Toc highlight + share module) |
| `e2e/lazy-load-toc.spec.ts:51` | P2 | requested** (N-7 exit), while the old `scrollIntoViewIfNeeded()` was a no-op, and the old assertion |
| `e2e/lazy-load-toc.spec.ts:204` | P2 | *  b8803a0a (before N-7) 2 failed / 19 passed |
| `e2e/lazy-load-toc.spec.ts:205` | P2 | *  after N-7 4 failed / 17 passed ← extra failures are share @light/@dark |
| `e2e/lazy-load-toc.spec.ts:207` | P2 | *  And benefit disproportionate: `share.ts` body 13,645B / gzip **4,977B**, N-7 only patches |
| `e2e/lazy-load-toc.spec.ts:229` | P2 | Mechanism-based exit for N-7: tocbot (4.6KB gz) must disappear from the static graph and become a lazy-loaded chunk. |
| `e2e/lightbox-album.spec.ts:6` | P2 | * M8-3c · Album lightbox acceptance (complements the pages-albums basic lightbox test case) |
| `e2e/lightbox-album.spec.ts:8` | P2 | * Covers the four new items in this card: desktop/mobile layout, bottom thumbnail strip, keyboard image switching and focus trap, |
| `e2e/overlays.spec.ts:6` | P2 | * O-01 Overlay group acceptance (M2-5) — `19-m2-plan.md` §3.0 + \"closed state 0 nodes / 0 requests\". |
| `e2e/overlays.spec.ts:14` | P2 | *  determined by D-0053 (Pagefind on-demand) and lightbox semantics, printed individually in tests as evidence. |
| `e2e/overlays.spec.ts:16` | P2 | *  · axe only scans overlay subtree (document-level legacy debt is in shared Header/Footer, belongs to M2-12). |
| `e2e/overlays.spec.ts:143` | P2 | * Overlay's own resources (other noise from site prefetch / tracking / lazy images not part of this card's criteria) |
| `e2e/overlays.spec.ts:214` | P2 | * `incomplete` only records, does not fail — this is the policy text set by this project's M2-12 |
| `e2e/overlays.spec.ts:223` | P2 | * This is exactly the cause ① recorded in M2-12 §6.2: "content contains only non-text characters / content is too short to determine" — |
| `e2e/overlays.spec.ts:323` | P2 | Overlay must cover article page floating layers (TOC 90 / back-to-top 100) — M2-5 fixed after measured penetration |
| `e2e/pages-404.spec.ts:6` | P2 | * P-04 · 404 single-page visual acceptance (M6-5a · Stitch v2 · 404_2 desktop / 404_1 mobile) |
| `e2e/pages-404.spec.ts:8` | P1 | * Criteria (card §acceptance): |
| `e2e/pages-404.spec.ts:196` | P2 | (--color-fg-muted on --color-bg-canvas), belongs to M6-1 shared shell, |
| `e2e/pages-404.spec.ts:197` | P2 | not within this card's 3-file boundary — logged as legacy in report.md. |
| `e2e/pages-albums-detail-grid.spec.ts:6` | P2 | * M8-3b gallery detail grid (gallery second cut) |
| `e2e/pages-albums-detail-grid.spec.ts:8` | P1 | * Contract (`docs/governance/28-m8-card-split.md` §5.3 M8-3b): |
| `e2e/pages-albums-detail-grid.spec.ts:13` | P2 | *  3. **Zero layout shift** (core of this card): hold all image requests, measure layout; release, measure again — tile positions/sizes m... |
| `e2e/pages-albums-detail-grid.spec.ts:17` | P2 | *  5. Lightbox unaffected (must not regress before M8-3c takes over): click photo → Fancybox opens and main view is **original image**; |
| `e2e/pages-albums-grid.spec.ts:6` | P2 | * M8-3a Album index grid (initial album cut). |
| `e2e/pages-albums-grid.spec.ts:8` | P1 | * Contract (`docs/governance/28-m8-card-split.md` §5.3 M8-3a): |
| `e2e/pages-albums-grid.spec.ts:18` | P2 | * Images all routed to 1×1 PNG: image host is external domain, this card proves layout not whether image host is up today. |
| `e2e/pages-albums-grid.spec.ts:21` | P2 | * All images route to 1×1 PNG: the image host is an external domain; this card proves the layout, not whether the image host is online to... |
| `e2e/pages-albums-lightbox.spec.ts:6` | P2 | * M8-3c album lightbox (album third cut) |
| `e2e/pages-albums-lightbox.spec.ts:8` | P1 | * Contract (`docs/governance/28-m8-card-split.md` §5.3 M8-3c): |
| `e2e/pages-albums.spec.ts:8` | P1 | * C-2 gallery acceptance (M2-8c) |
| `e2e/pages-albums.spec.ts:10` | P1 | * Coverage (`19-m2-plan.md` §M2-8 page-level criteria + this card specifics): |
| `e2e/pages-albums.spec.ts:15` | P2 | *  5. **Direct image host URLs** (this card core): `img[src]` and `a[href]` both point at `pic-api.marxchou.com`; |
| `e2e/pages-albums.spec.ts:17` | P2 | *  6. **Three viewport column counts** (this card core): 390 → 1, 768 → 2, 1440 → 3; |
| `e2e/pages-albums.spec.ts:18` | P2 | *  Both list and detail pages assert `grid-template-columns` track count (from M8-3b detail page is also grid) |
| `e2e/pages-albums.spec.ts:19` | P2 | *  7. **Lightbox reuse** (this card core): click photo → Fancybox opens and shows **original image**; |
| `e2e/pages-albums.spec.ts:28` | P2 | * Having e2e actually download 12 original images is both flaky and pointless — this card aims to prove **address shape and count**, |
| `e2e/pages-albums.spec.ts:389` | P2 | M8-3b: Change detail page from multi-column masonry to a grid matching the index page's scale, |
| `e2e/pages-archives.spec.ts:27` | P2 | * P-03 / P-04 Archive · Tag · 404 Acceptance (M2-4) — `19-m2-plan.md` §3.0 8 page-level criteria. |
| `e2e/pages-archives.spec.ts:38` | P2 | *  8. New interactions in this card: tag map/timeline are pure static links, closed state generates no extra requests (see network assert... |
| `e2e/pages-archives.spec.ts:40` | P2 | * Specialized (evidence for this card): |
| `e2e/pages-archives.spec.ts:59` | P2 | * Decision: this card three-file diff empty → byte-for-byte identical to M1. |
| `e2e/pages-archives.spec.ts:664` | P2 | M6-1 receives 1140 (1440 viewport − 15px classic scrollbar − 2×24 gutter = 1077), |
| `e2e/pages-article.spec.ts:6` | P2 | * P-02 Article details acceptance (M2-3) — 8 page-level criteria for `19-m2-plan.md` §3.0 + article page special checks. |
| `e2e/pages-article.spec.ts:19` | P2 | * Specialized (evidence for this card): |
| `e2e/pages-article.spec.ts:20` | P2 | * · D-0082 TOC build-time render: read `dist/article/<slug>/index.html` directly, assert TOC nodes match anchors |
| `e2e/pages-article.spec.ts:22` | P2 | * · D-0089 reading progress: `.reading-progress` scaleX increases (0 → >0.1) on scroll |
| `e2e/pages-article.spec.ts:23` | P2 | * · D-0090 views: `.waline-pageview-count[data-path="/article/bitwarden/"]` exists |
| `e2e/pages-article.spec.ts:34` | P2 | * Same article in build artifacts (D-0082 static evidence) |
| `e2e/pages-article.spec.ts:726` | P2 | ───────────────────────── D-0082 · TOC build artifact ───────────────────────── |
| `e2e/pages-article.spec.ts:823` | P2 | ───────────────────── M6-3 · Mobile TOC Drawer (390) ───────────────────── |
| `e2e/pages-article.spec.ts:940` | P2 | ───────────────────────── D-0089 · Reading Progress ───────────────────────── |
| `e2e/pages-article.spec.ts:972` | P2 | ───────────────────────── D-0090 · View Count ───────────────────────── |
| `e2e/pages-bangumi.spec.ts:6` | P2 | * Bangumi status badge i18n (D-0211 P1 #7) |
| `e2e/pages-comments.spec.ts:6` | P2 | * M7-2a · Mobile comment drawer (≤640) acceptance |
| `e2e/pages-comments.spec.ts:27` | P2 | * M7-2b: desktop 1440 open-state evidence screenshot (written to docs/_reviews/comments-desktop/screens/ at `COMMENTS_DESKTOP_SHOTS=1`) |
| `e2e/pages-comments.spec.ts:457` | P2 | Desktop (1440) open state axe gate (M7-2b): |
| `e2e/pages-comments.spec.ts:458` | P2 | M7-2a puts Waline skin token and dead upload hidden only at ≤640; desktop inline comments therefore still have |
| `e2e/pages-comments.spec.ts:460` | P2 | M7-2b promotes same overlay to all breakpoints (only change color vars + hide dead entry), desktop also gated. |
| `e2e/pages-culture.spec.ts:8` | P2 | * C-2 Culture Aggregation Entry Acceptance (M2-9) |
| `e2e/pages-culture.spec.ts:10` | P2 | * Coverage (this card criteria + page-level common criteria): |
| `e2e/pages-culture.spec.ts:23` | P2 | * 10. **Conditional render** (core of this card): Real build `PUBLIC_CULTURE_OMIT=music` → Music entry entire card |
| `e2e/pages-culture.spec.ts:45` | P2 | * Legacy routes: this card only adds aggregation entry; no body migration, no 301. |
| `e2e/pages-culture.spec.ts:549` | P2 | * This section covers culture-page-specific criteria: acceptance-standard §2.2 P2-06 plus the |
| `e2e/pages-culture.spec.ts:550` | P2 | * newly added items in §3.4. Sections 1–11 above are legacy entry contracts, still valid after the redesign |
| `e2e/pages-culture.spec.ts:725` | P2 | Color steps 0–4 all present (5 legend items); per-cell aria-hidden omitted from M8-9 onward (HTML budget), |
| `e2e/pages-culture.spec.ts:747` | P2 | Page acceptance criteria: only ok / empty, no error branch (missing entity = whole card not rendered) |
| `e2e/pages-culture.spec.ts:766` | P2 | Top border: 2px → 1px border-subtle (M8-6-2 visual deviation fix) |
| `e2e/pages-devices-games.spec.ts:8` | P2 | * C-1 device/game acceptance (M2-7b) |
| `e2e/pages-devices-games.spec.ts:10` | P1 | * Coverage (`19-m2-plan.md` §M2-7 page-level criteria + this card specifics): |
| `e2e/pages-devices-games.spec.ts:113` | P2 | M8-6-1: Game data source consolidated to real empty set (`games.ts` left empty → status=empty). |
| `e2e/pages-devices-games.spec.ts:437` | P2 | M8-6-1: 4 sample entries removed, page goes live with **real empty state** (empty state is designed state, not a defect). |
| `e2e/pages-devices-games.spec.ts:498` | P2 | Rated: scale 5 steps, lit count = score, and has "M8-6" text (only count cells, screen reader cannot get) |
| `e2e/pages-devices-games.spec.ts:526` | P2 | `required: false` entries allowed 0 hits: M8-6-1 games page launches with real empty state, |
| `e2e/pages-devices-games.spec.ts:595` | P2 | ───────────────────────── 8.5 M8-6-1 games page specifics ───────────────────────── |
| `e2e/pages-devices-games.spec.ts:678` | P2 | M8-6-1: This page ∉ PAGES → V-06 uses evidence instead of gated baseline (acceptance criteria §4.2 / §2.1). |
| `e2e/pages-friends-apply.spec.ts:6` | P2 | * M8-5c · Friend link application modal (steps / copy / issue template) |
| `e2e/pages-friends-apply.spec.ts:356` | P2 | Third-party tracking on the page (umami / GTM) is unrelated to this card: it exists in the baseline, so focus only on |
| `e2e/pages-friends-visual.spec.ts:7` | P2 | * M8-5a · Visual alignment for links page (friend cards grid + circle articles list) |
| `e2e/pages-friends-visual.spec.ts:9` | P1 | * Criteria (acceptance for this card): |
| `e2e/pages-friends.spec.ts:7` | P2 | * P-05 friend links page acceptance (M2-6a) — `19-m2-plan.md` §3.0 8 page-level criteria + this card special items. |
| `e2e/pages-friends.spec.ts:19` | P2 | * Specialized (evidence for this card): |
| `e2e/pages-home.spec.ts:6` | P2 | * P-01 homepage acceptance (M2-2 / D-0110) — 8 page-level criteria for `19-m2-plan.md` §3.0. |
| `e2e/pages-home.spec.ts:366` | P2 | ·.home = page content delivered by this card → §3.0 strictly enforces serious/critical=0 and incomplete=0 |
| `e2e/pages-home.spec.ts:367` | P2 | · document = includes shared Header/Footer → only requires serious/critical=0 (chrome is out of scope for this card) |
| `e2e/pages-home.spec.ts:405` | P2 | Full page scan is for logging only: shared Header/Footer has 2 existing issues (outside this card's file scope, |
| `e2e/pages-home.spec.ts:406` | P2 | Belongs to M2-12 / V-01 dark per-page) — dark.pf-trigger-text 3.61:1, |
| `e2e/pages-home.spec.ts:528` | P2 | §3.0-5 color requirements apply only to page content delivered by this card; |
| `e2e/pages-home.spec.ts:529` | P2 | Header/Footer is shared chrome (global.css's --color-accent), owned by M2-12 / V-01. |
| `e2e/pages-home.spec.ts:687` | P2 | §3.0-8 only applies to pages with overlay / player / lightbox; home page lacks such interactions. |
| `e2e/pages-home.spec.ts:711` | P2 | (M6-2 first screenshot captured "Record technology and life"). Here stop instance and rewrite first sentence. |
| `e2e/pages-music.spec.ts:8` | P1 | * C-2 Music acceptance (M2-8b) |
| `e2e/pages-music.spec.ts:10` | P1 | * Coverage (`19-m2-plan.md` §M2-8 page-level criteria + this card specifics): |
| `e2e/pages-music.spec.ts:16` | P2 | * 6. **Closed state 0 requests** (core of this card): page in post-load window has neither player chunk nor audio requests, |
| `e2e/pages-music.spec.ts:33` | P2 | * platform must add `media-src` to CSP — that's M3 concern, this card doesn't touch CSP, only records boundary in data comments. |
| `e2e/pages-music.spec.ts:332` | P2 | ───────────────────────── 6. Closed state 0 requests (core of this card) ───────────────────────── |
| `e2e/pages-projects-skills.spec.ts:8` | P2 | * C-1 Project / Skills acceptance (M2-7a) |
| `e2e/pages-projects-skills.spec.ts:10` | P1 | * Coverage (`19-m2-plan.md` §M2-7 page-level criteria + this card specifics): |
| `e2e/pages-radio.spec.ts:6` | P2 | * M8-4 · Dogeared Radio / SitePlayer Acceptance (Deterministic Part) |
| `e2e/pages-radio.spec.ts:12` | P2 | *  and does not request player chunk, no media requests (spec §2.2 S0 'not hidden, but non-existent') |
| `e2e/pages-radio.spec.ts:183` | P2 | §4.2 A2/A3: Label is verb + radio name, not a toggle button |
| `e2e/pages-radio.spec.ts:187` | P2 | §4.2 A4: Only Mute button is a true toggle |
| `e2e/pages-radio.spec.ts:226` | P2 | * M8-4 follow-up · copy 10-locale (DESIGN §5.7.1 prohibits item 11 G1). |
| `e2e/pages-radio.spec.ts:309` | P2 | axe: dual-theme D-0194 = 0 (player content introduces no new violations) |
| `e2e/pages-radio.visual.spec.ts:4` | P2 | * Armed-visitor element baselines for the site-wide player — DESIGN.md §5.7.1. |
| `e2e/pages-radio.visual.spec.ts:45` | P2 | * ## Non-pixel assertions run alongside every shot (§5.3) |
| `e2e/pages-radio.visual.spec.ts:217` | P2 | §5.3.4 — the icon must not claim playback the audio element is not doing. `idle` and |
| `e2e/pages-redirect.spec.ts:6` | P2 | * P-RD · redirect guard single-page visual acceptance (M6-5b · Stitch v2 · redirect_guard_modal desktop / redirect_guard mobile) |
| `e2e/pages-redirect.spec.ts:8` | P1 | * Criteria (card §acceptance): |
| `e2e/pages-redirect.spec.ts:248` | P2 | axe scope = gate card `.rg`: contrast of shell header/footer and brand block share layer M6-1, |
| `e2e/pages-redirect.spec.ts:249` | P2 | not within the file boundary of this card (same scope as M6-5a). |
| `e2e/pages-states.visual.spec.ts:8` | P2 | * State-level visual baselines — M8-2 / §7.2. |
| `e2e/pages-states.visual.spec.ts:23` | P2 | * here to screenshot. §7.2 also lists `loading` and `filtered-empty`: both need code that lives |
| `e2e/pages-states.visual.spec.ts:24` | P2 | * on the unmerged `m8-wip-20261110` branch (decision-log D-0156 "pending"). Regenerating against |
| `e2e/pages-states.visual.spec.ts:193` | P2 | Both non-ok branches must keep the page header: §6 requires it for error, and an empty |
| `e2e/pages-tags.spec.ts:6` | P2 | * M6-4 · `/tags/` + `/tags/<tag>/` acceptance (archives_tags_1 right column + archives_tags_2 Matrix). |
| `e2e/pages-talks-donate.spec.ts:7` | P2 | * P-06 Essays / P-07 Kudos acceptance (M2-6b) |
| `e2e/pages-talks-donate.spec.ts:9` | P1 | * Coverage (page-level criteria for `19-m2-plan.md` §3.0 + card-specific): |
| `e2e/pages-talks-donate.spec.ts:543` | P2 | M8-6-4: The 4 placeholder names (Zhang San / Li Si / Wu Ten / Zheng Eleven) in the ledger have been cleared according to acceptance → def... |
| `e2e/pages-talks-donate.spec.ts:614` | P2 | ───────────────── 9c. M8-6-4 Sponsorship Page Structure Contract (P4-01...P4-06) ───────────────── |
| `e2e/pages-talks-donate.spec.ts:635` | P2 | M8-6-4 replaces header with PageHero: h1 semantic class appended via titleClass, id passed via id prop → |
| `e2e/pages-talks-donate.spec.ts:866` | P2 | ───────────────── 9d. M8-6-3 Essay Page Structure Contract (P3-01...P3-07) ───────────────── |
| `e2e/pages-talks-donate.spec.ts:882` | P2 | M8-6-3 Replace page header with PageHero: h1 semantic class appended via titleClass, id passed via id → |
| `e2e/pages-talks-donate.spec.ts:1168` | P2 | * Attribute assertions on artifact HTML must be **quote-agnostic** (QA §5.5-4): |
| `e2e/pages-talks-donate.spec.ts:1267` | P2 | Current fixture also empties ledger → status=empty, accounts=0 (QA §2.4 explicitly states this constraint) |
| `e2e/pages-talks-donate.spec.ts:1302` | P2 | M8-6-3 / M8-6-4 onward both pages require 375 evidence (QA §3.5 mobile minimum) |
| `e2e/pages-timeline.spec.ts:8` | P1 | * C-2 Timeline acceptance (M2-8a) |
| `e2e/pages-timeline.spec.ts:10` | P1 | * Coverage (`19-m2-plan.md` §M2-8 page-level criteria + this card specifics): |
| `e2e/pages-timeline.spec.ts:16` | P2 | *  6. **Sorting contract** (core of this card): year groups strictly descending; within same year dates descending; same day fallback to ... |
| `e2e/pages-timeline.spec.ts:241` | P2 | ───────────────────────── 6. Sorting Contract (core of this card) ───────────────────────── |
| `e2e/pages.visual.spec.ts:4` | P2 | * Page-level visual baselines — M5-11 (V-0). |
| `e2e/pages.visual.spec.ts:66` | P2 | M6-6a: the 404 shell is a user-visible page, so it gets the same baseline treatment. |
| `e2e/pages.visual.spec.ts:114` | P2 | * Empty since M6-3: the article page's long tables/wide code now scroll inside their own |
| `e2e/pages.visual.spec.ts:116` | P2 | * and viewport must therefore stay ≤ 1px. (M5-11 had frozen `article@375: 16` as a known |
| `e2e/pages.visual.spec.ts:117` | P2 | * responsive gap; M6-3 removed it instead of re-freezing it.) |
| `e2e/poster-assets.spec.ts:6` | P2 | * M7-3b-2 · Article vertical poster is **build-time static asset** (`/poster/<slug>.png`, 3:4 / 1200×1600). |
| `e2e/poster-assets.spec.ts:12` | P2 | *  no runtime rendering needed (share modal M7-3c consumes this URL directly); |
| `e2e/quote-card.spec.ts:6` | P2 | * M7-3d-1 · Quote card Canvas renderer + internal demo page |
| `e2e/quote-selection.spec.ts:6` | P2 | * M7-3d-2 · Article text selection → quote card overlay |
| `e2e/search.spec.ts:8` | P2 | M7-1a (2026-11-09): Added "spotlight visual + breakpoint + axe + evidence screenshots" four test groups. |
| `e2e/search.spec.ts:10` | P2 | Preserve as-is — this card only swaps the shell, Pagefind behavior untouched. |
| `e2e/search.spec.ts:53` | P2 | ───────── M2-5: Search spotlight wired into overlay base ───────── |
| `e2e/search.spec.ts:107` | P2 | ───────── M7-1a: spotlight visual (desktop command panel / mobile narrow version)───────── |
| `e2e/series.spec.ts:4` | P1 | * N-1a series page acceptance (M5-12 · D-0145) |
| `e2e/series.spec.ts:7` | P1 | *  (the local articles currently have 0 posts with `series`; series fixtures live in `e2e/fixtures/series/`, backfill falls under M5-13) |
| `e2e/series.spec.ts:16` | P2 | *  · M5-13 (N-1b) post page series navigation: `.series-nav` progress, current post in the series TOC, |
| `e2e/series.spec.ts:27` | P2 | * Three fixture article titles (match M5-13/*.md one-to-one) |
| `e2e/series.spec.ts:85` | P2 | Index header stats (M8-6-5 structure: PageHero meta = total posts, SectionHead meta = series count) |
| `e2e/series.spec.ts:215` | P2 | ──────────────── 5. Post page series nav (M5-13 · N-1b)─────────────── |
| `e2e/share-poster.spec.ts:6` | P2 | * M7-3c · Share overlay adds poster preview + download / short-link fallback |
| `e2e/share-poster.spec.ts:318` | P2 | Include evidence for short link fallback status line (this is the only "copy" artifact of this card) |
| `e2e/share.spec.ts:6` | P2 | * M7-3a · Share entry bar + WeChat QR code popup (visual shell change, behavior unchanged) |
| `e2e/share.spec.ts:281` | P2 | Post-reskin card structure (selection §4.17 shell: eyebrow / title / viewfinder / help / footnote) |
| `e2e/shortcuts.spec.ts:6` | P2 | * M7-5a acceptance: site-wide shortcuts cheatsheet dialog (`?` / Ctrl-Cmd + /). |
| `e2e/smoke.spec.ts:71` | P2 | D-0174 / D-0175: Online is zcblog-v2.pages.dev; if host isn't in this list, Umami script drops events on client. |

### packages

| file:line | 分级 | 注释摘要 |
|---|---|---|
| `packages/og-image/scripts/build.mjs:4` | P2 | Why build (M4-6 · F1): when `exports["."]` points to.ts source, bare Node `import` will error |
| `packages/og-image/src/index.ts:4` | P2 | * The sole runtime export is `createOgImageRoute(options)` (§3.3 frozen). |
| `packages/og-image/src/route.ts:4` | P2 | * Extracted from `src/integrations/og-image-route.ts` (M3-4). Difference from original **only in dependency direction**: |
| `packages/og-image/src/route.ts:6` | P2 | * All injected by theme via `options` (§3.3). Render tree, font size, spacing, cache headers preserved verbatim, |
| `packages/og-image/src/route.ts:37` | P2 | * `POSTER_LAYOUT` is a 3:4 variant of M7-3b: same template, same tree, only changing size/font size/spacing |
| `packages/og-image/src/route.ts:383` | P1 | is a no-op (output is byte-for-byte identical to pre-upgrade, see docs/_reviews/M4-9/report.md). |
| `packages/og-image/src/types.ts:4` | P2 | * Interface frozen according to `docs/governance/21-m3-plan.md` §3.3: |
| `packages/og-image/src/types.ts:39` | P2 | * Palette. Theme color must not be imported from the tokens package (dependency direction §3.4), |
| `packages/og-image/src/types.ts:77` | P2 | * Optional extension (M7-3b): when `true`, same template renders **3:4 portrait share poster 1200×1600** |
| `packages/og-image/test/poster.test.mjs:7` | P2 | * Note: `package.json`'s `test` script still `node --test test/smoke.test.mjs` (this card forbids changing |
| `packages/og-image/test/smoke.test.mjs:28` | P2 | ───────────────────────── Fixed Input (Identical to M4-3 Consumer Fixture) ───────────────────────── |
| `packages/og-image/test/smoke.test.mjs:49` | P2 | * - 2026-11-06 M4-3/M4-6 (satori 0.26.0): 49,283 B / `8e6c490e...` |
| `packages/og-image/test/smoke.test.mjs:50` | P2 | * - 2026-11-06 M4-9 (satori 0.63.2): 49,574 B / `6b9d8762...` |
| `packages/tokens/scripts/build-tokens.mjs:15` | P2 | * ── Output order (DESIGN.md §3.12.2, fixed, diff-readable)──────────────────── |
| `packages/tokens/scripts/build-tokens.mjs:57` | P2 | * Repo root. Default = package root up two levels (packages/tokens → repo root, planned §3.1 convention). |
| `packages/tokens/scripts/build-tokens.mjs:79` | P2 | * v1.0 allows only this one token to use responsive override (DESIGN.md §3.12.1 constraint 5) |
| `packages/tokens/scripts/build-tokens.mjs:174` | P2 | Wide breakpoints first, narrow after: narrow overrides wide (max-width semantics, consistent with §3.10). |
| `packages/tokens/scripts/build-tokens.mjs:180` | P2 | * Structure/schema validation (DESIGN.md §3.12.1 six constraints + §3.4 value syntax). |
| `packages/tokens/test/smoke.test.mjs:3` | P2 | * Package smoke tests (M4-6 · F6 / M4-2 F1) |
| `packages/tokens/variables.css:55` | P2 | /* M2-13a: text on accent background. Light (#c2413b) on paper white 5.1:1; dark accent is bright coral |
| `packages/tokens/variables.css:101` | P2 | /* M2-13a: badge text color. Status backgrounds are light (viz semantics), white text only 1.9–3.5:1; |
| `packages/ui/scripts/build.mjs:4` | P2 | Why build (M4-6 · F1): when `exports["."]` references `.ts` source, bare Node `import` throws |
| `packages/ui/src/Button.astro:32` | P2 | M2-13a: White text on dark accent (bright coral) is only 2.96:1; on-accent semantic = light paper white / dark ink. |
| `packages/ui/src/index.ts:4` | P2 | * M3 ships only two zero-dependency primitives (21-m3-plan.md §3.2): Badge (M3-3a), Button (M3-3b). |
| `packages/ui/test/smoke.test.mjs:3` | P2 | * Package smoke test (M4-6 · F6): locks down which files actually get published and the "bare Node cannot import" rule. |
| `packages/ui/test/smoke.test.mjs:136` | P2 | ───────────────────────── 5. Release Ready (M5-8)───────────────────────── |

### scripts (non-gate)

| file:line | 分级 | 注释摘要 |
|---|---|---|
| `scripts/copy-vendor-css.mjs:6` | P2 | * Why this step is needed (N-2b Twikoo): |
| `scripts/create-site.mjs:3` | P2 | * create-site.mjs — M3-6 site assembler (theme T + overlay O → a buildable site) |
| `scripts/create-site.mjs:5` | P2 | * Based on `docs/governance/21-m3-plan.md` §4.4 (minimal runnable directory tree) + §6.2 (P1 installable) + D-E ① |
| `scripts/create-site.mjs:19` | P2 | *  build fails if missing, so a copy is taken from repo root (divergence logged in this card comment) |
| `scripts/create-site.mjs:26` | P2 | * Summary line: `RESULT PASS  out=<dir> html=<n> …`, for card acceptance / CI grep. |
| `scripts/export-public.mjs:1516` | P2 | Remove acceptance item IDs (M-xx) and QA document section references during export |
| `scripts/generate-icons.js:472` | P2 | so the gate reports green without finishing — this is exactly the failure mode D-0186 recorded. |
| `scripts/normalize-frontmatter.mjs:7` | P2 | * v2 content schema is `.strict()` (D-0020); these keys are treated as unknown fields and cause build failure; |
| `scripts/normalize-frontmatter.mjs:8` | P2 | * but a few `true` are meaningful — dropping them equals "articles that should render mermaid silently stop rendering" (D-0045). |
| `scripts/normalize-frontmatter.mjs:68` | P2 | v1 single-value category: v2 collects `category` into schema from M8-7a onward (optional kebab slug). |
| `scripts/postbuild/collapse-html-whitespace.mjs:3` | P2 | * Build wrap-up: HTML whitespace collapsing (M2-11a). |
| `scripts/postbuild/collapse-html-whitespace.mjs:7` | P2 | * archives page grows linearly with posts; after this card (i18n switcher +4 languages) it's 106.1–106.3 KB, over the line. |
| `scripts/probe-radio-empty.mjs:3` | P2 | * probe-radio-empty.mjs — Build-time regression probe for "0 stations" (M8-4 / D-0172) |
| `scripts/release/build-packages.mjs:2` | P2 | Site build (M4-4) not in release chain: depends on the local articles in this repo, emits dist/ static site, |
| `scripts/release/build-packages.mjs:10` | P2 | and validates that every exports / main / types target actually exists on disk—once build is in place (M4-6), this automatically starts t... |
| `scripts/release/consumer-probe.mjs:2` | P2 | M5-6 · Consumer upgrade drill probe (single cell) |
| `scripts/release/lib.mjs:25` | P2 | Background: M4-8 decision D-0120 — M4 initial release only includes tokens + og-image, packages/ui remains private:true |
| `scripts/release/lib.mjs:27` | P2 | M5-8 (D-0139): PO authorized ui release, manifest expanded to three packages; initial release scope remains Badge/Button only. |
| `scripts/release/preflight.mjs:2` | P2 | M4-4 · Pre-publish check (read-only, no registry writes, no package content modifications) |
| `scripts/release/preflight.mjs:8` | P2 | Criteria sources: M4-1 (metadata/legal), M4-2 (tokens consumption), M4-3 (og-image consumption). |
| `scripts/release/preflight.mjs:62` | P2 | - Out of list + private:true → INFO (per D-0120, not publishing this stage, private allowed; no longer blocking); |
| `scripts/release/preflight.mjs:203` | P2 | ---------------------------------------------------------------- P4: publish prohibitions (M4-2/M4-3 findings) |
| `scripts/release/prepare-next-minor-fixture.mjs:2` | P2 | M5-6 · "next minor" upgrade preview package (local build, no registry entry) |
| `scripts/release/publish-dry-run.mjs:2` | P2 | M4-4 · dry-run evidence for publish commands (**never writes to registry**) |
| `scripts/release/publish-dry-run.mjs:8` | P2 | The real `changeset publish` requires npm login state and registry writes, which this card does not perform (see docs/release.md). |
| `scripts/release/publish-dry-run.mjs:55` | P2 | 2a) Direct publish --dry-run (M4-3 in the package directory. Note: it exits 0 without reporting EPRIVATE when private |
| `scripts/release/verify-changeset-loop.mjs:2` | P2 | M4-4 · changeset closed-loop verification (run in a temporary monorepo, **without touching the repo or registry**) |
| `scripts/release/verify-changeset-loop.mjs:8` | P2 | The private status in the real repo is determined by the publish manifest (lib.mjs's PUBLISH_DIRS, starting with the three packages from ... |
| `scripts/release/verify-changeset-loop.mjs:231` | P2 | Real repo private state must match publish manifest (M5-8 manifest is three packages) |
| `scripts/release/verify-consumer-matrix.mjs:2` | P2 | M5-6 · Consumer Compatibility Matrix Aggregator |
| `scripts/release/verify-guards.mjs:2` | P2 | M4-4 · Negative self-check: prove these gates actually fail (not just assertions that never trigger) |
| `scripts/release/verify-guards.mjs:117` | P2 | M5-8 (D-0139) onward the publish manifest is three packages; repo no longer has any "outside manifest" packages. In legacy cases |
| `scripts/release/verify-guards.mjs:118` | P2 | "outside manifest private → INFO + D-0120" and "outside manifest non-private → WARN suspected mistranslation" branches |
| `scripts/release/verify-guards.mjs:187` | P2 | M4 two-package scope (D-0120): used only as "outside manifest package" samples for negative cases, does not represent current publish scope. |
| `scripts/release/verify-guards.mjs:208` | P2 | ui has never appeared on registry (publishable from D-0139 onward), so keep it outside manifest + private, |
| `scripts/release/verify-guards.mjs:321` | P2 | ---- G4g off-manifest packs remain private → INFO + D-0120 (not FAIL, not silent) ---- |
| `scripts/release/verify-registry.mjs:2` | P2 | M5-5 · Post-release registry recheck (read-only; no registry writes, no npm credentials needed) |
| `scripts/release/verify-registry.mjs:15` | P2 | This is the M5-5 24h recheck command: everything on the registry is the source of truth, no local cache, no guessing. |
| `scripts/release/verify-registry.mjs:209` | P2 | ---- R9: Off-manifest packs must remain 404 (UI does not publish per D-0120) ---- |
| `scripts/release/verify-registry.mjs:227` | P2 | ---- R10: 0.0.0-stage placeholder read-only check (this card does not delete; unpublish requires PO approval) ---- |
| `scripts/release/verify-versions.mjs:2` | P2 | M4-4 · Version lockstep + tag consistency check (read-only) |
| `scripts/release/verify-workflow.mjs:2` | P2 | M4-4 · Release workflow contract check (parse YAML, do not execute workflow) |
| `scripts/report-data-freshness.mjs:369` | P2 | CI refreshes D-0181 on every commit, so failures can also show as "just now". Freshness ≠ fetch health. |
| `scripts/series/backfill-series.mjs:3` | P2 | * Series frontmatter backfill (M5-13 · N-1b) |
| `scripts/series/build-e2e-fixture.mjs:3` | P2 | * Series feature e2e fixed-content build (M5-12 · D-0145) |
| `scripts/series/build-e2e-fixture.mjs:6` | P2 | * (backfill belongs to M5-13), so the route doesn't exist in real builds; e2e assertions can never run. |
| `scripts/theme-sync.mjs:3` | P2 | * theme-sync.mjs — M3-5 Theme upgrade tool (T overwrite / O unchanged) |
| `scripts/theme-sync.mjs:5` | P2 | * Based on `docs/governance/21-m3-plan.md` §4.1 (T/O/X three path categories) + §6.2 (P3 upgradable / P10 customer zero). |
| `scripts/theme-sync.mjs:23` | P2 | *  5. `--overlay <dir>`: entire directory treated as site overlay (M3-6's `apps/demo`), |
| `scripts/verify-data.mjs:19` | P2 | * Data directory root (default `src/data`); acceptance injection three-state uses `VERIFY_DATA_ROOT` to point to fixture directory. |
| `scripts/verify-data.mjs:40` | P2 | * M8-5b: shape validated per adapter spec; snapshot only has "17 hours ago" relative strings, freshness by file mtime. |
| `scripts/verify-data.mjs:109` | P2 | * Friends snapshot shape validation (M8-5b), same caliber as `src/data/adapters/friends.ts` normalizeFriendsArticle: |
| `scripts/visual/build-state-baseline.mjs:3` | P2 | * Build the state-level variants that `e2e/pages-states.visual.spec.ts` screenshots (§7.2). |
| `scripts/visual/build-state-baseline.mjs:36` | P2 | * three pages have no loading branch. §7.2 also lists `filtered-empty`, which needs the filter |
| `scripts/visual/build-state-baseline.mjs:38` | P2 | * decision-log D-0156 "undecided"). When it lands, add the state to STATES below and regenerate — |
| `scripts/visual/build-state-baseline.mjs:64` | P2 | * `loading` is a §7.2 spec-only preview value that never landed on `main`; adding it here |

### scripts/gates

| file:line | 分级 | 注释摘要 |
|---|---|---|
| `scripts/gates/check-tokens.mjs:3` | P2 | * check-tokens.mjs — token contract gate (DESIGN.md §3.12.3 four machine gates + schema self-check) |
| `scripts/gates/check-tokens.mjs:14` | P2 | *  G-T3 table—code consistency DESIGN.md §3.4 52 --color-* rows = tokens.json semantic key set |
| `scripts/gates/check-tokens.mjs:16` | P2 | *  G-S1 palette value domain full 6-digit hex (§3.12.1 constrains 2) |
| `scripts/gates/check-tokens.mjs:45` | P2 | * Token source of truth and compiler are both in the `@marxchou/dogeared-tokens` package (from M3-2 onward); gate stays in the repo. |
| `scripts/gates/check-tokens.mjs:95` | P2 | * Extract DESIGN.md's §3.4 section (from `### 3.4` to before the next `### x`) |
| `scripts/gates/check-tokens.mjs:110` | P2 | * §3.4 table first column's `--color-*` key (doc is contract, DESIGN.md §3.12.3 parsing suggestion) |
| `scripts/gates/check-tokens.mjs:268` | P2 | `--check`: only run G-T1 (artifact byte-for-byte match), for card acceptance / quick regression |
| `scripts/gates/verify-atom-docs.mjs:3` | P2 | * verify-atom-docs.mjs — M1-6 component documentation gate |
| `scripts/gates/verify-atom-docs.mjs:5` | P2 | * Determine 16-m1-brief §5 item 5 (15 atom documentation pages: props/slots/states/a11y/example) |
| `scripts/gates/verify-atom-docs.mjs:6` | P2 | * Acceptance terms for M1-6 card. Pure node + repository files, no browser needed: |
| `scripts/gates/verify-atoms.mjs:3` | P2 | * verify-atoms.mjs — DESIGN.md §5.6 self-check gate (P1–P10) + component landing checks (A1–A8) |
| `scripts/gates/verify-atoms.mjs:10` | P1 | * Doc gate (DESIGN.md §5.6.13-C's P1–P10, all reproducible in repo, no worker scratch dependency): |
| `scripts/gates/verify-atoms.mjs:17` | P2 | *  P7 State words are §5.4 closed set (8 words) |
| `scripts/gates/verify-atoms.mjs:18` | P2 | *  P8 No Tailwind syntax (D-0100) |
| `scripts/gates/verify-atoms.mjs:22` | P2 | * Component gate (M1-3 12 landed components, also hard constraints of §5.6.0): |
| `scripts/gates/verify-atoms.mjs:25` | P2 | *  A3 0 Tailwind syntax in components (N1/D-0100) |
| `scripts/gates/verify-atoms.mjs:33` | P2 | *  - P2: Full grep yields 13 (§5.1 template also has a set of five fields); this script counts only §5.6.1–§5.6.12 → 12. |
| `scripts/gates/verify-atoms.mjs:92` | P2 | §5.6 right boundary must be "next ### subsection" or §6, whichever comes first: |
| `scripts/gates/verify-atoms.mjs:93` | P2 | M8-4 added §5.7 (organism spec family) after §5.6; if still only recognizing `## 6.`, |
| `scripts/gates/verify-atoms.mjs:94` | P2 | §5.7's 60px / rgb() would be attributed to §5.6, causing P3/P6 false positives. |
| `scripts/gates/verify-atoms.mjs:131` | P2 | * Extract token names. Expand `--space-2 / 3 / 4` per §5.6.13 compact notation convention, |
| `scripts/gates/verify-component-docs.mjs:3` | P2 | * verify-component-docs.mjs — legacy UI component doc gate (M2-10a) |
| `scripts/gates/verify-component-docs.mjs:5` | P2 | * Determine which half of the doc clauses for `docs/governance/19-m2-plan.md` §3 M2-10 fall within this card's scope: |
| `scripts/gates/verify-component-docs.mjs:6` | P2 | * 22 legacy UI components (`src/components/UI/*.astro`) each with a 7-chapter doc (M2-10a 11 + |
| `scripts/gates/verify-component-docs.mjs:7` | P2 | * M2-10b 11, criteria unchanged). |
| `scripts/gates/verify-component-docs.mjs:50` | P2 | * This card covers 22 items (11 from M2-10a + 11 from M2-10b). |
| `scripts/gates/verify-component-docs.mjs:79` | P2 | * 12 docs from M1-6 + 3 atom doc pages from M8-6-0 (count together on dist side, total 37 docs). |
| `scripts/gates/verify-component-docs.mjs:576` | P2 | 5 tables per page: Props / Slots / States / Contrast / Appendix A Dimensions (acceptance criteria for M2-10) |
| `scripts/gates/verify-component-docs.mjs:590` | P2 | 37 items = 22 legacy UI + 12 M1-6 atom + 3 M8-6-0 atom (atom pages are not written in this card, but must match in total) |
| `scripts/gates/verify-component-inventory.mjs:3` | P2 | * verify-component-inventory.mjs — M2-1 component list gate (denominator of P9) |
| `scripts/gates/verify-component-inventory.mjs:5` | P2 | * Determine the first two things of `docs/governance/19-m2-plan.md` §3 M2-1: |
| `scripts/gates/verify-component-inventory.mjs:22` | P2 | *  I8 design layer: every record must have design_layer / design_layer_basis (§4.2 four questions), |
| `scripts/gates/verify-component-inventory.mjs:61` | P2 | * 2026-11-04 M2-2 (D-0110): `Pages/HomeContent.astro` dissolved as pure template shell into |
| `scripts/gates/verify-component-inventory.mjs:63` | P2 | * 12 → 11, total 48 → 47. This is a **tightening** (denominator only decreases), per `19-m2-plan.md` |
| `scripts/gates/verify-component-inventory.mjs:64` | P2 | * §3 M2-2 "dissolve into route and delete file in card; §4.4 page-organism debt -1". |
| `scripts/gates/verify-component-inventory.mjs:69` | P2 | * N-2b (2026-11-20) ui 24 → 26, total 51 → 53, two new components: |
| `scripts/gates/verify-component-inventory.mjs:72` | P2 | *  · `UI/TwikooComment.astro` — Twikoo comment area implementation (N-2b) |
| `scripts/gates/verify-component-inventory.mjs:76` | P2 | * dead-code-inventory (2026-12-12, D-0250): delete 0-ref `Pages/AlbumsContent.astro`, |
| `scripts/gates/verify-component-inventory.mjs:95` | P2 | * Design layer (DESIGN §4.2 classification four questions), added 2026-12-07. |
| `scripts/gates/verify-component-inventory.mjs:765` | P2 | ───────────────────────── I8 Design Layer (§4.2 Four Questions) ───────────────────────── |
| `scripts/gates/verify-deploy-artifacts.mjs:3` | P2 | * M3-7 Three deployment artifact assertions (T paths, pure Node, no network, no deploy) |
| `scripts/gates/verify-deploy-artifacts.mjs:129` | P2 | · <link rel="sitemap"> currently hard-coded in layout component (src layer, outside this card boundary) |
| `scripts/gates/verify-deploy-artifacts.mjs:131` | P2 | Neither is affected by SITE_URL; see docs/deploy-matrix.md §7. |
| `scripts/gates/verify-doc-drift.mjs:3` | P2 | * verify-doc-drift.mjs — R-40: DESIGN.md §5.6 ↔ Component Doc Data Drift Gate |
| `scripts/gates/verify-doc-drift.mjs:5` | P2 | * Determine `docs/governance/19-m2-plan.md` §7.2 / §3 M2-1: |
| `scripts/gates/verify-doc-drift.mjs:6` | P2 | * Change DESIGN.md §5.6 (props / states / contrast) without syncing `_docs/data/*.json` → red; |
| `scripts/gates/verify-doc-drift.mjs:7` | P2 | * This card only validates **machine-decidable parts**: contrast numbers and token names; does not validate copy semantics (semantics via... |
| `scripts/gates/verify-doc-drift.mjs:10` | P2 | *  D1 spec parseable: each JSON's `spec` points to DESIGN.md's §5.6.N, and subsection titles match `name` |
| `scripts/gates/verify-doc-drift.mjs:12` | P2 | *  D3 contrast numbers: every light / dark number must be in §5.6.13-B table's measured column (incl. "≥" threshold values via threshold ... |
| `scripts/gates/verify-doc-drift.mjs:13` | P2 | *  "—"/"N/A" are explicit exemptions; values tagged with decision ID (D-XXXX) not booked in §5.6.13-B, listed separately as exemptions |
| `scripts/gates/verify-doc-drift.mjs:14` | P2 | *  D4 token names: JSON token allowlist must be findable in corresponding §5.6 subsection (supports `--space-1 / 3 / 4` |
| `scripts/gates/verify-doc-drift.mjs:45` | P2 | * These are M2-10 rewrite 23 documents while adding DESIGN.md work; this card border is not allowed to modify DESIGN.md. |
| `scripts/gates/verify-doc-drift.mjs:59` | P2 | * Mark the contrast row with decision number (value from decision-log, not in §5.6.13-B table). Freeze 1 row. |
| `scripts/gates/verify-doc-drift.mjs:63` | P2 | * Only in §5.6 body, not in §5.6.13-B table's measured values (6 measured 2026-11-04). |
| `scripts/gates/verify-doc-drift.mjs:64` | P2 | * Table is "rows actually referenced by spec"; body-supplemented rows only booked in body for now; M2-10 rewrites docs to complete table. |
| `scripts/gates/verify-entities.mjs:3` | P2 | * verify-entities.mjs — Presentation Layer Entity Contract Gate (M2-7a; M2-7b extended to devices / games) |
| `scripts/gates/verify-entities.mjs:21` | P2 | *  E7 freshness warning: meta or any entry > 180 days → WARN (**not fail**, rule 3 of 14 §7) |
| `scripts/gates/verify-entities.mjs:29` | P2 | * E8 why data-driven (M2-7a co-signed): old version hard-coded bad samples in two validators; new entity passed even if |
| `scripts/gates/verify-entities.mjs:51` | P2 | M8-1b: contract v2 is prerequisite for data contract v2; downgrade must make gate red first |
| `scripts/gates/verify-entities.mjs:534` | P2 | meta is required (Rule 4 of 14 §7 rules: attribution to person) |
| `scripts/gates/verify-i18n.mjs:3` | P2 | * verify-i18n.mjs — Executable criteria for i18n registry / fallback chain / routing capability (M2-11a build · M2-11b 10-gate closing) |
| `scripts/gates/verify-icon-sprite.mjs:3` | P2 | * verify-icon-sprite.mjs — icon sprite & manifest drift gate (M5-10 / N-3) |
| `scripts/gates/verify-og.mjs:3` | P2 | * Background: OG image rendering extracted from verify-og.mjs into M3-4 |
| `scripts/gates/verify-og.mjs:15` | P2 | *  O5 Package-internal `~/` alias imports = 0 (§3.3 "must-break coupling" criterion on package side) |
| `scripts/gates/verify-overlay.mjs:3` | P2 | * verify-overlay.mjs — M3-5 overlay gate contract (criteria + classifier) |
| `scripts/gates/verify-overlay.mjs:5` | P2 | * Turn the three path categories (T / O / X) in `docs/governance/21-m3-plan.md` §4.1 from docs into runnable criteria: |
| `scripts/gates/verify-overlay.mjs:33` | P2 | * Summary line fixed as `RESULT PASS  classified=N unclassified=0`, for CI / card acceptance grep. |
| `scripts/gates/verify-overlay.mjs:238` | P2 | * Site overlay must include 4 config files (§4.2: theme reads only the **values** of these 4 objects). |
| `scripts/gates/verify-package-boundary.mjs:3` | P2 | * verify-package-boundary.mjs — M3-1 package boundary gate |
| `scripts/gates/verify-package-boundary.mjs:5` | P2 | * Turn the four prohibitions (B1–B4) for `docs/governance/21-m3-plan.md` §3.4 from docs into runnable criteria, |
| `scripts/gates/verify-package-boundary.mjs:24` | P2 | * Summary line fixed as `RESULT PASS  packages=N violations=0`, for CI / card acceptance grep. |
| `scripts/gates/verify-package-boundary.mjs:43` | P2 | * Three packages: dir name → expected package.json name. M3 §3.1–§3.3 frozen. |
| `scripts/gates/verify-package-boundary.mjs:50` | P2 | * Publish manifest (D-0120 → D-0139): all three packages published from M5-8. |
| `scripts/gates/verify-package-boundary.mjs:54` | P2 | * B3 whitelist: dependency directions from §3.4 (tokens leaf zero deps; ui only astro as peer; |
| `scripts/gates/verify-package-boundary.mjs:250` | P2 | M4 publish stance (D-0120): tokens/og-image publishable, ui stays private. |
| `scripts/gates/verify-theme-readiness.mjs:5` | P2 | * Based on `docs/governance/21-m3-plan.md` §6.2 (exit item → executable criteria) + §6.4 (minor upgrade drill). |
| `scripts/gates/verify-theme-readiness.mjs:37` | P2 | * Require `git` / `node` / `python3`. P3 needs upgrade drill refs (see docs/upgrade.md §6). |
| `scripts/gates/verify-theme-readiness.mjs:40` | P2 | * Summary line is fixed as `RESULT PASS  p1=PASS p2=PASS p3=PASS p7=PASS p10=PASS` for card acceptance / CI to grep directly. |
| `scripts/gates/verify-theme-readiness.mjs:90` | P2 | * One copy string that must be included in the rehearsal branch (step 1 of §6.4: '1 component copy string'), used to assert that the cont... |
| `scripts/gates/verify-theme-readiness.mjs:469` | P2 | ③ Rollback criterion (§6.4 step 7): reset back to drill-from; working tree must be clean |
| `scripts/gates/verify-theme-readiness.mjs:634` | P2 | create-site rewrites name/description (§4.4) by design; byte-for-byte comparison is invalid. |
| `scripts/gates/verify-waline-entry.mjs:26` | P2 | * Summary line fixed as `RESULT PASS  files=N violations=0`, for CI / card acceptance grep. |

### src (config/types/utils/content)

| file:line | 分级 | 注释摘要 |
|---|---|---|
| `src/config/radio-flags.ts:6` | P2 | * Gate budget see `26-m8-4-player-spec.md` §6.3: ≤0.5KB gz. |
| `src/config/radio.ts:2` | P1 | * Radio data (M8-4 sole data source for SitePlayer). |
| `src/config/radio.ts:4` | P2 | * Spec requires "source must be data; hard-coded URL inside component is a violation" (26-m8-4-player-spec §1.4). |
| `src/config/radio.ts:8` | P2 | *  — spec §4.3 progress bar contract only holds for tracks with length. |
| `src/config/radio.ts:14` | P2 | * Throw `TypeError` on empty array, causing the entire site build to fail during the config module phase — D-0172. |
| `src/config/radio.ts:17` | P2 | * dataset unchanged, used only for acceptance and screenshots). Regression probe: `pnpm probe:radio-empty`. |
| `src/config/radio.ts:63` | P2 | Nightride FM removed (D-0170 / D-0169): no authorization text found for that station |
| `src/config/radio.ts:73` | P2 | * renders empty state. Never use `radioStations[0]!` here to erase this slot (D-0172). |
| `src/config/ui.ts:26` | P2 | * Friend link data slot (injection point, P-05): Site places its friend link JSON in `src/data/<dataFile>`. |
| `src/config/ui.ts:49` | P2 | * Donation payment methods (one from P-07 injection point). |
| `src/config/ui.ts:91` | P2 | C-1 (M2-7a): Projects / Skills pages. |
| `src/config/ui.ts:94` | P2 | C-1 (M2-7b): Devices / Games pages. |
| `src/config/ui.ts:97` | P1 | C-2 (M2-8a): Timeline. |
| `src/config/ui.ts:99` | P1 | C-2 (M2-8b): Music. |
| `src/config/ui.ts:101` | P2 | D-0163: Radio (site-level SitePlayer entry page). |
| `src/config/ui.ts:103` | P2 | C-2 (M2-9): Culture aggregation entry (Anime / Douban / Music). |
| `src/config/ui.ts:191` | P2 | * Essay page configuration (P-06): Only slot pointers and source entries, essay content is in site data files |
| `src/config/ui.ts:200` | P2 | * Donation page configuration (P-07): Ledger slot + payment method injection |
| `src/content.config.ts:2` | P2 | * Content model contract v7 (G2 finalized v4 → M5-12 adds `series` / `seriesOrder`, D-0145;) |
| `src/content.config.ts:3` | P2 | * M8-7a adds optional `category`, D-0162; v7 adds `features` enum value for `reveal`, D-0211 real fix, |
| `src/content.config.ts:4` | P2 | * compatibility addition, no backfill required; source: docs/governance/schema/article.schema.ts, D-0045) |
| `src/content.config.ts:13` | P2 | * Content directory can be overridden (M5-11): page-level visual baseline must run on **fixed content**, |
| `src/content.config.ts:29` | P2 | * Hard constraints only enforce "non-empty". The 60-character limit is a quality spec (SEO/OG truncation), delegated to lint — D-0035 |
| `src/content.config.ts:36` | P2 | * Writing "script is in place" here was wrong (similar to the "claims to exist" in D-0167). Currently, no one checks 60–160. |
| `src/content.config.ts:56` | P2 | * Series / Column (M5-12 · D-0145). **Values are URL slugs**, not display names: |
| `src/content.config.ts:74` | P2 | * then by pubDate ascending. Duplicate numbers won't break the build; pubDate fallback determines order (D-0145). |
| `src/content.config.ts:79` | P2 | * Category (M8-7a · D-0162). **Optional, hidden by default**; existing 85 articles are not backfilled. |
| `src/content.config.ts:103` | P2 | * Relative paths are **valid** (D-0029: V1 retains 22 instances, relying on build assertions for fallback; only newly added relative imag... |
| `src/integrations/og-image-route.ts:4` | P2 | * This file handles three theme-side responsibilities (21-m3-plan.md §3.3 "assembled by theme injecting options"): |
| `src/integrations/og-image-route.ts:20` | P2 | * OG image layout palette. The package must not depend on `@marxchou/dogeared-tokens` (§3.4); colors can only be injected as values. |
| `src/rehype-plugin/rehype-task-list-a11y.ts:2` | P2 | * rehype-task-list-a11y — add accessible name to Markdown task list checkboxes (M2-13b). |
| `src/remark-plugin/rehype-encrypted.ts:9` | P2 | * M7-5b (visual / a11y wrap-up): unlock entry changed from "inline form card in body" to |
| `src/types/entities.ts:2` | P2 | * Presentation-layer entity contract (M2-7a; M2-7b only adds devices / games) |
| `src/types/entities.ts:9` | P2 | * Three-state semantics (following the M2-6a/M2-6b adapter convention): |
| `src/types/entities.ts:23` | P2 | * v2 (M8-1a) is additive only: 17 optional fields for Project / Device / Skill + `EntityLink.kind?`, |
| `src/types/entities.ts:29` | P2 | * Data freshness threshold (days). Exceeding this triggers a warning, not a fail (14 §7 hard rule 3). |
| `src/types/entities.ts:35` | P2 | * ⚠️ M2-11a: Relaxed from `"zh" \| "en"` to **any UI language string**. Reason: entity page |
| `src/types/entities.ts:37` | P2 | * values; M2-11b expands to 10 (+ de / es / pt-BR / ru) similarly. Meanwhile, `pick()` and each |
| `src/types/entities.ts:257` | P2 | * Technical name / version / number (untranslated), e.g. `Astro`, `D-0098`. |
| `src/types/entities.ts:330` | P2 | * `owner` is Rule 4 of 14 §7 "assigned to person"; `source` explains data provenance (hand-written / imported / imported then manually ed... |
| `src/types/entities.ts:336` | P2 | * **Required** (M2-7b co-sign requirement): broken data must have someone who can be @-mentioned. |
| `src/types/entities.ts:357` | P2 | * v2 display cap; same source as docs/28 §2.1, changing here requires doc update (gate report quotes these numbers verbatim). |
| `src/types/entities.ts:902` | P2 | Attribution to person (14 §7 rule 4): M2-7b is mandatory; cannot rely on "just writing it down". |
| `src/types/entities.ts:1340` | P2 | * Only for acceptance/screenshots: `empty` / `error`. Other values ignored. |
| `src/utils/__tests__/i18n.test.ts:23` | P2 | M2-11a: registry expanded to 10 languages, fr/ja/zh-TW no longer falls back to zh (M2-11b adds 4 more) |
| `src/utils/__tests__/i18n.test.ts:116` | P2 | friends.* not in scope for this card translation (gate judged by "all critical keys translated + coverage reported") |
| `src/utils/__tests__/series.test.ts:17` | P2 | * Series data layer (M5-12 · D-0145). |
| `src/utils/fancybox.ts:9` | P2 | * Lazy-inject lightbox styles (D-0057) |
| `src/utils/fancybox.ts:25` | P2 | * Accessible name for lightbox trigger (M2-13b) |
| `src/utils/i18n.ts:13` | P2 | * i18n registry (M2-11a established · M2-11b consolidated 10 languages) |
| `src/utils/i18n.ts:35` | P2 | * keep them out of production artifacts, `dist` page count unchanged (this card does not change live page count). |
| `src/utils/i18n.ts:49` | P2 | * Route set built when I18N_LOCALES unset: identical to before this card was introduced. |
| `src/utils/i18n.ts:188` | P2 | * Five `[locale]` template routes created by this card: `/`, `/blog/N/`, `/archives/`, |
| `src/utils/nav.ts:2` | P2 | * Main navigation parsing (M6-1 / header inline navigation) |
| `src/utils/nav.ts:58` | P2 | * Parse navigation links for current language (M2-11a). |
| `src/utils/nav.ts:74` | P2 | also count /ja/blog/1/ as home highlight (M2-11a) |
| `src/utils/nav.ts:76` | P2 | M6-1 fix: old logic `/^\/[^/]*\/$/.test("/")` was **false** ("only 1 slash"), |
| `src/utils/nav.ts:78` | P2 | treated "Home" as current. Previously only showed as extra color highlight; M6-1 made navigation capsules so current page is |
| `src/utils/page-lifecycle.ts:4` | P2 | * Background (D-0070): ClientRouter era `astro:page-load` also fired on **first load**, |
| `src/utils/page-lifecycle.ts:13` | P2 | * Background 2 (D-0080): `@swup/astro` with `reloadScripts` enabled, **every page change will [affect] the page's |
| `src/utils/page-lifecycle.ts:42` | P2 | * Page-transition entrance animation (D-0084). |
| `src/utils/player-copy.ts:4` | P2 | * SitePlayer UI copy (server-side lookup, M8-4 / DESIGN §5.7.1 prohibition item 11). |
| `src/utils/player-copy.ts:8` | P2 | *  `docs/governance/decision-log.md`'s D-0172. |
| `src/utils/player-copy.ts:10` | P2 | *  import block, stuffing 10 dictionaries would blow the 4KB gz budget registered by §7), so copy |
| `src/utils/player-copy.ts:15` | P2 | * Key set matches item 9 of `docs/26-m8-4-player-spec.md` §7; `seek` currently has no consumers |
| `src/utils/series.ts:5` | P2 | * Data layer for series / columns (M5-12 · D-0145) |
| `src/utils/series.ts:118` | P2 | * Post page series context (M5-13 · N-1b): current post's series + its position in series + prev/next. |
| `src/utils/toc.ts:2` | P1 | * TOC tree (M6-3) |
| `src/utils/toc.ts:7` | P2 | * and get flagged as content error (M6-3 caught during review: clause 29 vs TOC card 11). |
| `src/utils/waline-pageview.ts:25` | P2 | otherwise SPA navigation won't re-execute the module and count stays at 0 (D-0090). |

### src/components

| file:line | 分级 | 注释摘要 |
|---|---|---|
| `src/components/Article/AnnotationHud.astro:3` | P2 | * M7-4c · Annotation HUD (list / jump / delete) |
| `src/components/Article/AnnotationLayer.astro:3` | P2 | * M7-4b · Article body selection highlight layer + annotation toolbar |
| `src/components/Article/AnnotationLayer.astro:17` | P2 | * (M7-4a finalized render state: only changes background color and an inner shadow, zero layout shift). This component does not rewrite it, |
| `src/components/Article/AnnotationLayer.astro:76` | P2 | M7-4c: annotation list HUD (entry hidden when no annotations, 0 requests) |
| `src/components/Article/Breadcrumb.astro:3` | P2 | * Article breadcrumb (M2-3 / P-02) |
| `src/components/Article/PostCopyright.astro:3` | P2 | * Copyright notice (M2-3 / P-02) |
| `src/components/Article/PostFooter.astro:42` | P2 | <!-- Styles moved to src/styles/pages/article.css (M2-3: article page's own page-level stylesheet) --> |
| `src/components/Article/PostFooter.astro:3` | P2 | * Article footer: tags + copyright (M2-3 / P-02) |
| `src/components/Article/PostMeta.astro:116` | P2 | <!-- Styles moved to src/styles/pages/article.css (M2-3: article page's own page-level stylesheet) --> |
| `src/components/Article/PostMeta.astro:3` | P2 | * Article meta (M2-3 / P-02) |
| `src/components/Article/PostMeta.astro:9` | P2 | * Behavior: view count placeholder remains `.waline-pageview-count[data-path]` — D-0090's |
| `src/components/Article/PostMeta.astro:87` | P2 | Writing 0 makes people think "no one has read this" (D-0090). |
| `src/components/Article/PostNavigation.astro:52` | P2 | <!-- Styles moved to src/styles/pages/article.css (M2-3: article page's own page-level stylesheet) --> |
| `src/components/Article/PostNavigation.astro:3` | P2 | * Previous / Next post (M2-3 / P-02). |
| `src/components/Article/PostShare.astro:310` | P2 | <!-- Style chain: article.css (legacy skeleton) → overlays.css (modal base) → share.css (M7-3a reskin). --> |
| `src/components/Article/PostShare.astro:8` | P2 | * M7-3a: share bar + WeChat QR modal visual reskin (selection §4.17 shell, no poster generation). |
| `src/components/Article/PostShare.astro:15` | P2 | * M7-3c: modal receives M7-3b-2 build-time poster `/poster/<slug>.png` (3:4 / 1200×1600). |
| `src/components/Article/PostShare.astro:26` | P2 | M2-5: share sheet skin ([data-overlay="share"] rules in overlays.css). |
| `src/components/Article/PostShare.astro:28` | P2 | M7-3a: bar + QR modal reskin styles (additive only, no changes to overlays.css / article.css). |
| `src/components/Article/PostShare.astro:107` | P2 | ── M7-3c: poster preview / download / short-link fallback (copy in component, no i18n dict expansion) ── |
| `src/components/Article/PostShare.astro:108` | P2 | * Build-time static assets (M7-3b-2); `<img>` has no src, share.ts writes it on modal open. |
| `src/components/Article/QuoteSelection.astro:3` | P2 | * M7-3d-2 · Article text selection → quote card overlay |
| `src/components/Article/RelatedPosts.astro:62` | P2 | <!-- Styles moved to src/styles/pages/article.css (M2-3: article page's own page-level stylesheet) --> |
| `src/components/Article/RelatedPosts.astro:3` | P2 | * Related posts (M2-3 / P-02, M6-3 consolidated to rail layout) |
| `src/components/Article/RelatedPosts.astro:5` | P2 | * Keep only rail layout (M6-3, 8/4 right rail): vertical entries in one card (date + small tag → title) |
| `src/components/Article/Toc.astro:3` | P1 | * TOC (M6-3 rework) |
| `src/components/Article/Toc.astro:5` | P2 | * Forms (selection.md §4.2): desktop = 8/4 sticky TOC card in right rail; mobile = right slide-out drawer |
| `src/components/Article/Toc.astro:9` | P2 | *  1. **Build-time render** (D-0082): full TOC written into HTML; tocbot only adds highlight/collapse enhancement. |
| `src/components/Article/Toc.astro:14` | P2 | *  (`pages-article.spec.ts` D-0082 assertions) all select elements by them. |
| `src/components/Article/Toc.astro:30` | P2 | M2-3: TOC box title and count present at build time (no longer rely on tocbot generation) |
| `src/components/Article/Toc.astro:103` | P2 | * N-7 · JS budget reclaim (M5-14) |
| `src/components/Bangumi/Card.astro:34` | P2 | * M2-13a: status background is light viz color, white text only 1.9–3.5:1. 5 known states changed to deep ink (4.7–9.3:1), |
| `src/components/Bangumi/Card.astro:125` | P2 | M2-13a inlines script, calling onPageReady inside inline script is ReferenceError, |
| `src/components/Bangumi/FilterControls.astro:111` | P2 | M2-13a: white text on dark accent (bright coral) only 2.96:1; on-accent is |
| `src/components/Bangumi/FilterControls.astro:123` | P2 | M2-13a: original opacity.7 on active (accent background) blends to pale pink, only 2.17:1; |
| `src/components/Bangumi/TabNav.astro:41` | P2 | <!-- tab logic see src/scripts/tab-nav.ts (D-0080) --> |
| `src/components/Bangumi/TabNav.astro:81` | P2 | M2-13a: opacity.7 mixes accent with background into dirty red (3.53:1). Change to solid muted, |
| `src/components/BaseHead/Analytics.astro:7` | P2 | * gtag deferred to "idle or first interaction" (D-0086). |
| `src/components/BaseHead/BaseHead.astro:35` | P2 | * M5-12: this page has no Chinese counterpart (English series page only, see SeoLinks) |
| `src/components/BaseHead/BaseHead.astro:37` | P2 | * M8-4 follow-up: decide `site-player-copy` data block language |
| `src/components/BaseHead/BaseHead.astro:168` | P2 | M8-4 follow-up: player UI copy (per page locale). Placed in head so swup's |
| `src/components/BaseHead/BaseHead.astro:171` | P2 | and the S0 "0-byte player" should not leave a `site-player-*` marker behind (D-0172). |
| `src/components/BaseHead/ContentSecurityPolicy.astro:7` | P2 | Twikoo (N-2b): only allow `connect-src`, **not `script-src`**. |
| `src/components/BaseHead/ContentSecurityPolicy.astro:35` | P2 | Its official stream-links page publishes URLs to third-party players (D-0170 PO approved A2). |
| `src/components/BaseHead/ContentSecurityPolicy.astro:37` | P2 | Note: this string only delivered via `<meta http-equiv>`, changing `_headers` ineffective (see m80-csp-media-src-20261112.md §1). |
| `src/components/BaseHead/ContentSecurityPolicy.astro:43` | P2 | * D-0197 (2026-11-20, PO approved) closed: this project does not support Giscus. |
| `src/components/BaseHead/ExternalResources.astro:16` | P2 | <!-- Self-hosted fonts (2026-10-03): original Google Fonts external links localized, @font-face see D-0053 --> |
| `src/components/BaseHead/Scripts.astro:24` | P2 | mermaid is no longer loaded synchronously here (S3 / D-0055): the 3.3MB CDN script would block parsing, |
| `src/components/BaseHead/SeoLinks.astro:15` | P2 | * M5-12: inverse toggle. `noEnAlternate` covers "Chinese pages without an English counterpart", |
| `src/components/BaseHead/SitePlayerCopy.astro:5` | P2 | * SitePlayer copy carrier (M8-4 later · DESIGN §5.7.1 prohibition #11 / G1). |
| `src/components/BaseHead/SitePlayerCopy.astro:13` | P2 | *  would directly blow the §7 registered "chunk ≤ 4KB gz" budget. So words fetched server-side, travel with HTML. |
| `src/components/Culture/CultureCard.astro:3` | P2 | * CultureCard — presentation layer (M2-9) a culture aggregation entry card |
| `src/components/Culture/CultureGrid.astro:3` | P2 | * CultureGrid — display layer (M2-9) culture entry list |
| `src/components/Culture/CultureHeatmap.astro:3` | P2 | * CultureHeatmap — display layer (M8-6-2) Douban intake heatmap |
| `src/components/Culture/CultureHeatmap.astro:162` | P2 | Cell attributes are kept as short as possible (M8-9, the 105KB HTML budget is the tightest): |
| `src/components/Culture/CultureItemCard.astro:3` | P2 | * CultureItemCard — presentation layer (M8-6-2) a single entry card on the cultural life track |
| `src/components/Culture/CultureRail.astro:3` | P2 | * CultureRail — display layer (M8-6-2) horizontal swipe rail for cultural life |
| `src/components/Display/AlbumGrid.astro:3` | P2 | * Album photo grid (M2-8c → M8-3b) |
| `src/components/Display/AlbumGrid.astro:12` | P2 | * M8-3b changes layout from "multi-column waterfall by intrinsic aspect ratio" to "aspect-ratio-locked 1/2/3-column grid": |
| `src/components/Display/DeviceCard.astro:3` | P2 | * DeviceCard — presentation layer (M2-7b) single device |
| `src/components/Display/GameCard.astro:3` | P2 | * GameCard — presentation layer (M2-7b; M8-6-1 visual rework) single game record |
| `src/components/Display/GameCard.astro:6` | P2 | * Shell reuses `UI/atom/Card.astro` (D-0149 one-page-one-main): **no props added to Card**, |
| `src/components/Display/MusicTrack.astro:3` | P2 | * MusicTrack — presentation layer (M2-8b) single work in playlist |
| `src/components/Display/ProjectCard.astro:3` | P2 | * ProjectCard — presentation layer (M2-7a) single project card |
| `src/components/Display/SkillGroup.astro:3` | P2 | * SkillGroup — display layer (M2-7a) a group of skills |
| `src/components/Display/TimelineItem.astro:3` | P2 | * TimelineItem — display layer (M2-8a) single timeline event |
| `src/components/Gallery/AlbumCard.astro:3` | P2 | * Gallery card (Gallery layer; M2-8c rework) |
| `src/components/Gallery/AlbumCard.astro:68` | P2 | Equal-height grid (M8-3a): gallery wall uses grid-auto-rows:1fr + stretch, cards fill row height; |
| `src/components/Gallery/AlbumCard.astro:82` | P2 | Equal-height cells (M8-3a): gallery wall uses grid-auto-rows:1fr + stretch; cards fill the row height; |
| `src/components/Gallery/GalleryFilter.astro:3` | P2 | * Album location filter (Gallery layer; M2-8c tightened) |
| `src/components/Gallery/GalleryFilter.astro:10` | P2 | * Two fixes for M2-8c (both based on testing, not aesthetic preference): |
| `src/components/Gallery/GalleryFilter.astro:63` | P2 | Filter bar (M8-3a): buttons must wrap on 375px instead of expanding page width. |
| `src/components/Index/Friends.astro:5` | P2 | * M2-2 (D-0110): up to 5 friend updates, wrapped in Card atom; list items still reuse FriendCard |
| `src/components/Index/Friends.astro:8` | P2 | * M8-5b: no longer static-import snapshot — static import on broken JSON syntax crashes **entire site build**, |
| `src/components/Index/Media.astro:5` | P2 | * M2-2 (D-0110): add level (default 2), sidebar uses 3 to avoid two same-level h2 |
| `src/components/Index/Photos.astro:5` | P2 | * M2-2 (D-0110): 4-col square grid (<768 two cols), pick latest 4 dated photos |
| `src/components/Index/Photos.astro:8` | P2 | * M2-2b (visual cleanup): |
| `src/components/Index/Popular.astro:5` | P2 | * M2-2 (D-0110): Card atom (padding unified by src/styles/pages/home.css sidebar rules) |
| `src/components/Index/Posts.astro:5` | P2 | * M2-2 (D-0110): featured large card + 4 list items; title level h3 (section h2 on page) |
| `src/components/Index/Talk.astro:5` | P2 | * M2-2 (D-0110): wrap section-header (title injected by page), card styles in pages/home.css |
| `src/components/Index/Talk.astro:6` | P2 | * reduced-motion: render only first item, no rotation start (§3.0-6) |
| `src/components/Index/Talk.astro:38` | P2 | * M6-2: First entry rendered during build — card no longer depends on ticker script for content |
| `src/components/Layout/BackToTop.astro:30` | P2 | <!-- Styles moved to src/styles/article.css (D-0085: merged into global stylesheet to avoid duplicate CSS on article pages). --> |
| `src/components/Layout/BottomTabs.astro:3` | P2 | * BottomTabs — bottom main navigation for ≤640 (M8-6-6). |
| `src/components/Layout/BottomTabs.astro:8` | P2 | * Three hard constraints (phase a-1 / acceptance criteria §3.4): |
| `src/components/Layout/Footer.astro:18` | P2 | D-0224 decision ②: Statistics use "current language" scope, matching /en/archives/ numbers. |
| `src/components/Layout/Footer.astro:178` | P2 | M6-1: footer same width as shell (1140), same 24px margin; three sections (stats / tech stack / ICP). |
| `src/components/Layout/Header.astro:27` | P2 | * M6-1: avatar group. Checklist (`selection.md` §9.2 #8) requires header right side to have "theme / language / avatar" group. |
| `src/components/Layout/Header.astro:140` | P2 | Full-width sticky shell (M6-1): translucent canvas + backdrop blur + 1px bottom border. |
| `src/components/Layout/LanguageSwitcher.astro:21` | P2 | * Language switcher (M2-11a) |
| `src/components/Layout/LanguageSwitcher.astro:39` | P2 | * Series page (M5-12): `/series/`, `/series/<slug>/` are **dynamically generated by content**, |
| `src/components/Layout/LanguageSwitcher.astro:88` | P2 | Series page: determine "whether the other side actually has this page" via build-time collection (M5-12) |
| `src/components/Layout/LanguageSwitcher.astro:267` | P2 | * follows). M2-11a: hreflang no longer 1:1 with locale code (zh-TW -> zh-Hant-TW), |
| `src/components/Layout/LanguageSwitcher.astro:271` | P2 | * M2-11b (10 languages): data-hreflang **output only when different from locale code** |
| `src/components/Layout/MermaidRenderer.astro:4` | P2 | D-0055: no longer rely on Scripts.astro sync-loading CDN (3.3MB blocking parse), switch to on-demand dynamic load: |
| `src/components/Layout/Nav.astro:44` | P2 | M2-5: overlay entries (keyboard cheatsheet / gesture cheatsheet). The gesture entry only appears at the mobile breakpoint |
| `src/components/Layout/Nav.astro:88` | P2 | M6-1: "/" must be explicitly treated as single segment, otherwise startsWith("/") lights up every page. |
| `src/components/Layout/Nav.astro:157` | P2 | M2-5: Keyboard shortcut cheatsheet / gesture cheatsheet entry — see end-of-file is:inline script. |
| `src/components/Layout/Nav.astro:179` | P2 | M2-5: keyboard / gesture quick-access entry. |
| `src/components/Layout/Nav.astro:224` | P2 | M6-1: hamburger button collapses into pill capsule, same height as search trigger / tool group (--shell-control-h). |
| `src/components/Layout/ShortcutHelp.astro:3` | P2 | * M7-5a: site-wide keyboard / gesture quick-access (dialog mode). |
| `src/components/Layout/ShortcutHelp.astro:5` | P2 | * coexists with M2-5 "quick-access sheet" (overlay-sheets.ts, entry in navigation menu): |
| `src/components/Layout/ShortcutHelp.astro:13` | P2 | * reuse overlays.css's `.ovl__*` primitives (panel / title / close key / keycap), this card adds no overlay base styles. |
| `src/components/Pages/ArchivesContent.astro:3` | P2 | * P-03 · archive page (M6-4 / marx_s_blog_archives_tags_1 + archives_tags_2). |
| `src/components/Pages/ArchivesContent.astro:46` | P2 | only count / display current language articles (bilingual full 2026-10; M2-11a: new language no body → fallback zh articles). |
| `src/components/Pages/BlogContent.astro:43` | P2 | pagination prefix follows language (M2-11a: /ja/blog/2/ can't send prev/next back to /blog/N/). |
| `src/components/Pages/DonateContent.astro:3` | P1 | * P-07 · donate page (M2-6b v1; M8-6-4 visual redesign = `donate_supporters_2` desktop / `donate_supporters_1` mobile) |
| `src/components/Pages/DonateContent.astro:5` | P1 | * Structure (M8-6-4): |
| `src/components/Pages/DonateContent.astro:95` | P2 | * eliminating any path to "writing 0" or copying mockup numbers (see docs/27 §5.6). |
| `src/components/Pages/DoubanContent.astro:124` | P2 | <!-- Tab logic see src/scripts/tab-nav.ts (D-0080: inline modules are not executed during SPA page transitions) --> |
| `src/components/Pages/DoubanContent.astro:173` | P2 | M2-13a: opacity.7 mixes accent with background into dirty red (3.53:1). Change to solid muted, |
| `src/components/Pages/FriendsContent.astro:3` | P2 | * P-05 · Friends Page (M2-6a) |
| `src/components/Pages/FriendsContent.astro:5` | P1 | * Structure (follows M2-2/M2-4 editorial layout: mono kicker + serif heading + accent short rule): |
| `src/components/Pages/FriendsContent.astro:36` | P2 | * Friends articles (build-time snapshot normalized artifact). M8-5a: empty array = snapshot missing/empty/all entries invalid |
| `src/components/Pages/FriendsContent.astro:354` | P2 | M8-5c: apply dialog (native dialog, hidden when closed; trigger = "Apply via GitHub" in the card above) |
| `src/components/Pages/TagPostsContent.astro:3` | P1 | * P-03 · Tag detail (M2-4 build, M6-4 reskin) |
| `src/components/Pages/TagsIndexContent.astro:3` | P1 | * P-03 · Tag index (M6-4 / marx_s_blog_archives_tags_1 sidebar + archives_tags_2 Matrix) |
| `src/components/Pages/TagsIndexContent.astro:31` | P2 | Count only current-language articles (bilingual completion, 2026-10; M2-11a: new language falls back to zh articles) |
| `src/components/Pages/TalksContent.astro:3` | P1 | * P-06 · Notes page (M2-6b v1; M8-6-3 visual redo = `talks_blinko_1` desktop / `talks_blinko_2` mobile) |
| `src/components/Pages/TalksContent.astro:5` | P1 | * Structure (M8-6-3): |
| `src/components/Series/SeriesHub.astro:3` | P2 | * Series index page body (M5-12 · N-1a · D-0145; M8-6-5 visual redo) |
| `src/components/Series/SeriesHub.astro:9` | P2 | * Structure (M8-6-5): header = `PageHero` (`divider={false}`, isomorphic to old `.tags-hero`); |
| `src/components/Series/SeriesNav.astro:3` | P2 | * Post page series navigation (M5-13 · N-1b) |
| `src/components/Series/SeriesNav.astro:12` | P2 | *  component writes no "empty-state" branch — if no series, it shouldn't appear in HTML (N-1 acceptance 1). |
| `src/components/Series/SeriesPosts.astro:3` | P2 | * Single series TOC page body (M5-12 · N-1a · D-0145) |
| `src/components/UI/Archive.astro:3` | P2 | * Archive — a post in the archive timeline (M2-4 built, M6-4 reskinned) |
| `src/components/UI/Archive.astro:11` | P2 | * (`scripts/gates/perf-budget.py`; D-0052 ratchet only allows lowering, not raising). So timeline keeps |
| `src/components/UI/Archive.astro:15` | P2 | * `.archives` scope), consistent with existing M2-4 convention. |
| `src/components/UI/Author.astro:67` | P2 | <!-- Styles moved to src/styles/article.css (D-0085: merged into global stylesheet to avoid duplicate CSS on article pages). --> |
| `src/components/UI/Button.astro:32` | P2 | M2-13a: White text on dark accent (bright coral) is only 2.96:1; on-accent semantic = light paper white / dark ink. |
| `src/components/UI/Card.astro:16` | P2 | * Surface language (M6-1, optional). Default omitted = byte-for-byte identical output to before M6-1. |
| `src/components/UI/Card.astro:21` | P2 | * Flush grid (M6-1, optional): remove radius/shadow, image fills cell (gallery 3-col flush use). |
| `src/components/UI/Comments.astro:3` | P2 | * Comment routing component (N-2b). |
| `src/components/UI/Comments.astro:12` | P2 | * (N-2a already hit this snag, O7 gate caught it). So we read the constant from `src/config`, not env. |
| `src/components/UI/Donate.astro:28` | P2 | <!-- Styles moved to src/styles/article.css (D-0085: merged into global stylesheet to avoid duplicate CSS on article pages). --> |
| `src/components/UI/DonatorsList.astro:3` | P2 | * DonatorsList — Donors list (P-07 · M2-6b) |
| `src/components/UI/EssayItem.astro:3` | P2 | * EssayItem — Essay card (P-06 · M2-6b) |
| `src/components/UI/FriendApply.astro:3` | P2 | * Friend-link application dialog (M8-5c) |
| `src/components/UI/FriendApply.astro:133` | P2 | * Behavior loaded on demand (M8-9): `overlay-sheets` is the "cheatsheet + friend-link application" shared on-demand subtree, |
| `src/components/UI/FriendCard.astro:3` | P2 | * FriendCard — Friend Circle article entry card (P-05 / M8-5a) |
| `src/components/UI/FriendCard.astro:7` | P2 | *  output is identical to M2-2, and home page visual baseline is unaffected). |
| `src/components/UI/FriendPill.astro:3` | P2 | * FriendPill — site card for the friend links page (part of the design system from P-05 onward) |
| `src/components/UI/FriendPill.astro:26` | P2 | * M8-5a: Avatars allowed only from "local site / data: URI" — external avatars (avatars.githubusercontent.com |
| `src/components/UI/FriendPill.astro:144` | P2 | M8-5a: Initial is visible text, must meet 4.5:1 — --color-fg-muted on bg-muted only |
| `src/components/UI/Hitokoto.astro:74` | P2 | M2-13a: Original color is light-surface warm gray; on dark surface (canvas / doc site panel) only 3.0–3.1:1. |
| `src/components/UI/PageHeader.astro:62` | P2 | M2-13a: Originally --color-text + opacity.6, blends on dark surface to 0x82807c gray = 4.32:1 (short 0.18). |
| `src/components/UI/QrCard.astro:3` | P2 | * QrCard — a payment method (P-07 · M2-6b) |
| `src/components/UI/QrCard.astro:5` | P2 | * Contract (core criteria for this card): |
| `src/components/UI/Search.astro:7` | P2 | M2-5: overlay base styles (shared by search / share / cheatsheet / lightbox / redirect guard) |
| `src/components/UI/Search.astro:17` | P2 | M7-1a: status chip and footer keycap copy. The i18n data files are outside this card's file boundary; |
| `src/components/UI/Search.astro:96` | P2 | Load the Pagefind Component UI module on demand (S3 / D-0053) |
| `src/components/UI/Search.astro:113` | P2 | M2-5: overlay base shares the same warm-up timing as pagefind (hover / ⌘K / tap), |
| `src/components/UI/Search.astro:235` | P2 | Static first-screen placeholder (D-0066 / D-0071). |
| `src/components/UI/Search.astro:260` | P2 | M7-1a: icon block + bare input + index status; all three parts are pulled into .pf-modal-header-content by pagefind |
| `src/components/UI/Search.astro:290` | P2 | * M2-5: overlay base loads on demand (closed state = 0 requests / 0 initialization). |
| `src/components/UI/Search.astro:332` | P2 | ⚠️ The first-screen static placeholder must be moved along (D-0071): this handler creates a new, |
| `src/components/UI/TwikooComment.astro:3` | P2 | * Twikoo comment area (N-2b). |
| `src/components/UI/TypewriterText.astro:19` | P2 | First sentence rendered at build time, don't leave to JS (D-0087): |
| `src/components/UI/WalineComment.astro:12` | P2 | <!-- Style baseline in src/styles/article.css (D-0085); M7-2a mobile drawer shell in src/styles/comments.css --> |
| `src/components/UI/WalineComment.astro:18` | P2 | M7-2a: mobile (≤640) bottom drawer, desktop (≥641) entire shell |
| `src/components/UI/WalineComment.astro:102` | P2 | Config fetched here (M8-9): `~/config` static import would drag entire site config |
| `src/components/UI/WalineComment.astro:181` | P2 | ── M7-2a: Mobile comment drawer (≤640). Desktop uses original inline expansion; behavior remains unchanged ── |
| `src/components/UI/atom/Alert.astro:3` | P2 | * Alert — DESIGN.md §5.6.11 (atom) |
| `src/components/UI/atom/Alert.astro:98` | P2 | * a11y fix (M1-5): --color-fg-link on tone background has only 4.32:1 contrast in dark mode |
| `src/components/UI/atom/Alert.astro:99` | P2 | * (success-bg #1b261f / fg-link #e05d43), which is below 4.5; §5.6.13-B does not cover this color pair. |
| `src/components/UI/atom/Avatar.astro:3` | P2 | * Avatar — DESIGN.md §5.6.7 (atom) |
| `src/components/UI/atom/Button.astro:3` | P2 | * Button — DESIGN.md §5.6.1 (atom) |
| `src/components/UI/atom/Card.astro:3` | P2 | * Card — DESIGN.md §5.6.5 (atom) |
| `src/components/UI/atom/Divider.astro:3` | P2 | * Divider — DESIGN.md §5.6.8 (atom) |
| `src/components/UI/atom/Icon.astro:3` | P2 | * Icon — DESIGN.md §5.6.6 (atom) |
| `src/components/UI/atom/Input.astro:3` | P2 | * Input — DESIGN.md §5.6.4 (atom) |
| `src/components/UI/atom/Link.astro:3` | P2 | * Link — DESIGN.md §5.6.2 (atom) |
| `src/components/UI/atom/SectionHead.astro:3` | P2 | * SectionHead — DESIGN.md §5.6.14 (atom, M8-6-0) |
| `src/components/UI/atom/Skeleton.astro:3` | P2 | * Skeleton — DESIGN.md §5.6.12 (atom) |
| `src/components/UI/atom/Tag.astro:3` | P2 | * Tag — DESIGN.md §5.6.3 (atom) |
| `src/components/UI/molecule/Breadcrumb.astro:3` | P2 | * Breadcrumb — DESIGN.md §5.6.9 (molecule) |
| `src/components/UI/molecule/DataState.astro:3` | P2 | * DataState — DESIGN.md §5.6.15 (molecule, M8-6-0) |
| `src/components/UI/molecule/DataState.astro:134` | P1 | (D-0196, all axe-core measured values) |
| `src/components/UI/molecule/PageHero.astro:3` | P2 | * PageHero — DESIGN.md §5.6.13 (molecule, M8-6-0) |
| `src/components/UI/molecule/PageHero.astro:12` | P2 | * h1 forbids clamp() / vw (D-0149 / D1). |
| `src/components/UI/molecule/Pagination.astro:3` | P2 | * Pagination — DESIGN.md §5.6.10 (molecule) |
| `src/components/UI/organism/SitePlayer.astro:3` | P2 | * SitePlayer — site-level floating player (M8-4, implemented per `26-m8-4-player-spec.md`). |
| `src/components/UI/organism/SitePlayer.astro:7` | P2 | *  - **arm-on-play**: before visitor presses play, zero nodes site-wide (spec §2.2 S0: not hidden, but non-existent); |
| `src/components/UI/organism/SitePlayer.astro:9` | P2 | *  - Play/pause **toggles by name**, not `aria-pressed` (§4.2); `aria-pressed` only for mute key. |
| `src/components/UI/organism/SitePlayer.astro:13` | P2 | * Thus a "page without a player" has no shell at all; visuals and baseline remain unchanged (§3.3 hard requirement). |
| `src/components/UI/organism/SitePlayer.astro:26` | P2 | SitePlayer · Site-level floating player (M8-4) |
| `src/components/UI/organism/SitePlayer.astro:229` | P1 | * Avoidance (spec §3.3 V1–V3). |
| `src/components/UI/organism/SitePlayer.astro:262` | P2 | BottomTabs occupies 60px at ≤640 (M8-6-6); the player must sit above it with breathing room |
| `src/components/UI/organism/SitePlayerGate.astro:3` | P2 | * SitePlayerGate — player gate script (M8-4 · spec §6.3: ≤0.5KB gz) |

### src/layouts

| file:line | 分级 | 注释摘要 |
|---|---|---|
| `src/layouts/BaseLayout.astro:8` | P2 | Page-level styles are consolidated into the global style chain (D-0083 / D-0085): |
| `src/layouts/BaseLayout.astro:43` | P2 | * M5-12: This page has no Chinese copy (English series page only, see BaseHead/SeoLinks) |
| `src/layouts/BaseLayout.astro:47` | P2 | * M6-1: Shell columns. `auto` (default) = wrapper only when `template="doc"` exists or `columns` is explicitly passed; |
| `src/layouts/BaseLayout.astro:49` | P2 | * For direct use by pages refactored for M6-2; pages without props output byte-for-byte unchanged. |
| `src/layouts/BaseLayout.astro:84` | P2 | * `<html lang>` sourced only from i18n registry (M2-11a): previously was `locale === "en" ? "en" : "zh-CN"`, |
| `src/layouts/BaseLayout.astro:149` | P2 | M8-6-6: Bottom main navigation for ≤640. Defaults to display:none, controlled purely by CSS breakpoints, safe without JS. |
| `src/layouts/BaseLayout.astro:154` | P2 | M8-4: site-level floating player. Mounted outside #app (outside main), so swup does not destroy it on navigation → |
| `src/layouts/BaseLayout.astro:161` | P2 | M7-5a: Global keyboard shortcut cheat sheet (`?` / Ctrl-Cmd + /). When disabled = display:none, zero layout impact and zero requests. |
| `src/layouts/BaseLayout.astro:169` | P2 | Article view count: Persistent module + on-demand dynamic import (D-0090; module does not re-execute after SPA navigation). |
| `src/layouts/BaseLayout.astro:171` | P2 | Reading progress bar (D-0089): Persistent listener; SPA navigation replaces the element, not the listener. |
| `src/layouts/BaseLayout.astro:188` | P2 | The player on `/radio/` pages is handled by BaseLayout's SitePlayer (M8-4): |
| `src/layouts/BaseLayout.astro:195` | P2 | M6-1: shell container. Width follows 1140 (`--layout-content-wide`), margin 24; |
| `src/layouts/BaseLayout.astro:213` | P2 | Optional 12-column grid: Main 8 / Sidebar 4 (use columns="8-4" directly from M6-2) |
| `src/layouts/MarkdownLayout.astro:301` | P2 | <!-- Styles moved to src/styles/article.css (D-0085: merged into global stylesheet to avoid duplicate CSS on article pages). --> |
| `src/layouts/MarkdownLayout.astro:7` | P2 | Lightbox styles are injected on demand (see src/utils/fancybox.ts / D-0057) |
| `src/layouts/MarkdownLayout.astro:78` | P2 | * All 89 articles have been migrated, so we no longer fallback to old mathjax/mermaid boolean keys (D-0045). |
| `src/layouts/MarkdownLayout.astro:98` | P2 | * Series context (M5-13 · N-1b): Only articles with `series` trigger aggregation — articles without a series |
| `src/layouts/MarkdownLayout.astro:133` | P2 | * M6-3: Two derivatives of 8/4 layout. |
| `src/layouts/MarkdownLayout.astro:255` | P2 | M6-3: Related reading moved to end of body, switched to vertical list items (toc draft right column card layout) |
| `src/layouts/MarkdownLayout.astro:259` | P2 | M6-3: Comments only repositioned (bottom of main column, consistent with toc draft), interaction still owned by M7-2 |
| `src/layouts/MarkdownLayout.astro:286` | P2 | M7-3d-2: Select body text → quote card overlay (script and renderer both lazy-loaded) |
| `src/layouts/MarkdownLayout.astro:293` | P2 | M7-4b: Body selection highlight + annotation toolbar (zero requests when no annotations or no selection) |

### src/pages

| file:line | 分级 | 注释摘要 |
|---|---|---|
| `src/pages/404.astro:3` | P1 | * P-04 · 404 (M6-5a · Stitch v2) |
| `src/pages/404.astro:5` | P2 | * Selection (selection.md §4.16): **Not either/or**. 404_2 and 404_1 share same narrative (beacon lost + |
| `src/pages/[...custom].astro:56` | P2 | M2-13a: body links distinguished by color only (link-in-text-block 2.32:1 < 3:1 requirement). |
| `src/pages/[locale]/archives.astro:3` | P1 | * P-03 archive ([locale] template route, M2-11a) |
| `src/pages/[locale]/blog/[page].astro:3` | P2 | * P-02 list pagination ([locale] template route, M2-11a) |
| `src/pages/[locale]/blog/[page].astro:8` | P2 | * copying 20 lines of selection logic means three places will eventually drift (the other side of this card's "route conflict" risk). |
| `src/pages/[locale]/culture.astro:3` | P2 | * C-2 culture aggregate ([locale] template route, M2-11a) |
| `src/pages/[locale]/index.astro:3` | P1 | * P-01 home ([locale] template route, M2-11a) |
| `src/pages/[locale]/tags.astro:3` | P1 | * P-03 tag index ([locale] template route, M2-11a) |
| `src/pages/albums/[album].astro:3` | P2 | * C-2 gallery detail (M2-8c, Chinese route) |
| `src/pages/albums/index.astro:3` | P2 | * C-2 gallery list (M2-8c, Chinese route) |
| `src/pages/albums/index.astro:9` | P2 | * Thumbnail/original separation not on this page (only cover thumbnails here); detail page is this card's main arena. |
| `src/pages/albums/index.astro:11` | P2 | * Build-time `PUBLIC_ALBUMS_STATE=empty\|error` can preview the other two states (acceptance/screenshots, no data mutation). |
| `src/pages/archives/index.astro:3` | P2 | * P-03 Archive (Chinese) |
| `src/pages/archives/index.astro:4` | P2 | * M2-4: Styles in src/styles/pages/archives.css, visual values from tokens.css. |
| `src/pages/culture/index.astro:3` | P2 | * C-2 cultural aggregation (M2-9, Chinese routing) |
| `src/pages/culture/index.astro:9` | P2 | * Three criteria (core of this card, e2e assertions): |
| `src/pages/culture/index.astro:20` | P2 | * Build-time flags (for acceptance and screenshots only, does not modify data): |
| `src/pages/culture/index.astro:238` | P2 | ───────────────────── 7. Culture & Life Tracks (M8-6-2) ─────────── |
| `src/pages/culture/index.astro:395` | P2 | ───────────────────── 8. Douban Activity Heatmap (M8-6-2) ─────────── |
| `src/pages/devices/index.astro:3` | P1 | * C-1 Device (M2-7b, Chinese-language route) |
| `src/pages/devices/index.astro:7` | P2 | * Build-time `PUBLIC_DEVICES_STATE=empty\|error` can preview the other two states (acceptance/screenshots, no data mutation). |
| `src/pages/donate/index.astro:3` | P2 | * P-07 Appreciation (Chinese route) |
| `src/pages/donate/index.astro:4` | P2 | * M2-6b: All page visuals go through src/styles/pages/donate.css + tokens.css; |
| `src/pages/donate/index.astro:13` | P2 | * `PUBLIC_DONATE_STATE=empty\|error\|no-accounts` preview/acceptance for three other states. |
| `src/pages/friends/index.astro:3` | P2 | * P-05 Friend links (Chinese route) |
| `src/pages/friends/index.astro:4` | P2 | * M2-6a: Page visuals all go through src/styles/pages/friends.css + tokens.css; this file only does "data retrieval + handing over to com... |
| `src/pages/friends/index.astro:9` | P2 | *  M8-5b: this page only consumes `loadSnapshotArticles()` — shape validation, expiry check, last-known-good, |
| `src/pages/games/index.astro:3` | P1 | * C-1 games (M2-7b; M8-6-1 visual redesign = desktop `gaming_hub_2` / mobile `gaming_hub_1`) |
| `src/pages/games/index.astro:5` | P1 | * Structure (M8-6-1): |
| `src/pages/games/index.astro:17` | P2 | * Build-time preview of other two states via `PUBLIC_GAMES_STATE=empty\|error` (acceptance/screenshots, no data file changes). |
| `src/pages/index.astro:3` | P2 | * P-01 homepage (canonical) |
| `src/pages/index.astro:5` | P2 | * M2-2 / D-0110: marx_s_blog_2 8/4 two-column layout (desktop), mobile single column. |
| `src/pages/index.astro:11` | P2 | Loaded only on this page, not BaseLayout (M2-11 unified global injection). |
| `src/pages/index.astro:49` | P2 | Only count/display current language articles (bilingual completion, 2026-10; M2-11a: new language no body → fallback zh) |
| `src/pages/music/index.astro:3` | P1 | * C-2 music (M2-8b, Chinese route) |
| `src/pages/music/index.astro:16` | P2 | * Build-time `PUBLIC_MUSIC_STATE=empty\|error` can preview the other two states (acceptance/screenshots, no data mutation). |
| `src/pages/poster/[...slug].png.ts:4` | P2 | * M7-3b-1 Added `poster?: boolean` to the package (same Satori template sliced 3:4); this file wires it to the site: |
| `src/pages/poster/[...slug].png.ts:10` | P2 | * satori/sharp stays on the Node side; browser bundle imports nothing; share modal (M7-3c) only needs |
| `src/pages/projects/index.astro:3` | P1 | * C-1 project (M2-7a, Chinese routes) |
| `src/pages/projects/index.astro:7` | P2 | * Build-time `PUBLIC_PROJECTS_STATE=empty\|error` can preview the other two states (acceptance/screenshots, no data mutation). |
| `src/pages/redirect.astro:3` | P2 | * P-RD · Navigation guard (M6-5b · Stitch v2 · redirect_guard_modal desktop / redirect_guard mobile) |
| `src/pages/redirect.astro:5` | P2 | * Selection (selection.md §4.25): **swap shell only, protocol unchanged**. |
| `src/pages/redirect.astro:19` | P2 | * That changes security policy, beyond this card's scope → logged as a pending item in report.md. |
| `src/pages/redirect.astro:27` | P2 | M2-5: overlay base (navigation guard in this base is a "page-level rectangle": only carries the [data-overlay] marker) |
| `src/pages/redirect.astro:46` | P2 | UI strings added in this card (i18n data files are outside the 3-file boundary; copy is colocated in the page) |
| `src/pages/redirect.astro:259` | P2 | ── contract (M6-5b unchanged)────────────────────────────────────────── |
| `src/pages/redirect.astro:475` | P2 | Existing anti-debug behavior, keep as-is (not in scope of this card) |
| `src/pages/series/[...slug].astro:3` | P2 | * P-05 series (Chinese) · `/series/` + `/series/<slug>/` — M5-12 · N-1a · D-0145 |
| `src/pages/series/[...slug].astro:8` | P2 | * return `[]` inside `getStaticPaths` — zero series = zero routes, this is acceptance 1's implementation. |
| `src/pages/skills/index.astro:3` | P1 | * C-1 skill (M2-7a, Chinese route) |
| `src/pages/tags/[tag].astro:3` | P2 | * P-03 tag detail (Chinese) |
| `src/pages/tags/[tag].astro:4` | P2 | * M2-4: styles in src/styles/pages/tags.css. Pagination URL rule unchanged (G2 contract). |
| `src/pages/tags/index.astro:3` | P2 | * P-03 tag index (Chinese) |
| `src/pages/tags/index.astro:4` | P2 | * M2-4: styles in src/styles/pages/tags.css (shared with tag detail page). |
| `src/pages/talks/index.astro:3` | P2 | * P-06 notes (Chinese route) |
| `src/pages/talks/index.astro:4` | P2 | * M2-6b: Page visuals all go through src/styles/pages/talks.css + tokens.css; this file only does "data retrieval + handing over to compo... |
| `src/pages/talks/index.astro:8` | P2 | * Build-time preview of other two states via `PUBLIC_TALKS_STATE=empty\|error` (acceptance/screenshots, no data file changes). |
| `src/pages/timeline/index.astro:3` | P1 | * C-2 timeline (M2-8a, Chinese route) |
| `src/pages/timeline/index.astro:9` | P2 | * Build-time `PUBLIC_TIMELINE_STATE=empty\|error` can preview the other two states (acceptance/screenshots, no data mutation). |

### src/scripts

| file:line | 分级 | 注释摘要 |
|---|---|---|
| `src/scripts/anchor-scroll.ts:2` | P2 | * Unified offset for anchor jumps (D-0075). |
| `src/scripts/annotation-hud.ts:2` | P2 | * M7-4c · Annotation HUD (list / jump / delete) behavior |
| `src/scripts/annotation-layer.ts:2` | P2 | * M7-4b · Article selection highlight + annotation toolbar (behavior) |
| `src/scripts/annotation-layer.ts:126` | P2 | * It doesn't guard against empty ranges — all read sites go through here uniformly (pageerror for H-13 / M7-4c). |
| `src/scripts/annotations.ts:2` | P2 | * Annotation data layer (M7-4a) |
| `src/scripts/annotations.ts:4` | P2 | * Only handles "data", not DOM: where the selection comes from and how mark is rendered are both M7-4b's responsibility. What this gives is |
| `src/scripts/annotations.ts:10` | P2 | *  — bad data left on disk only makes M7-4b fail with it every time. |
| `src/scripts/annotations.ts:29` | P2 | * Versioned key: `…:v1`. M7-4b only recognizes this one; stop reading bare keys without a version. |
| `src/scripts/annotations.ts:32` | P2 | * Historically seen unversioned/old-version keys are cleaned on first read (acceptance: "old versions safely ignored and cleaned"). |
| `src/scripts/annotations.ts:447` | P2 | * Page-level singleton. M7-4b directly `getAnnotationStore()`; do not new another one. |
| `src/scripts/comment-drawer.ts:2` | P2 | * M7-2a: interaction layer for sliding comment drawer. |
| `src/scripts/fancybox-album.ts:2` | P2 | * Gallery lightbox (M8-3c · third cut) |
| `src/scripts/fancybox-album.ts:14` | P2 | * Implementation locations for four acceptance points: |
| `src/scripts/fancybox-album.ts:54` | P2 | * Inject lightbox styles on demand (D-0057): uses the same CSS as utils/fancybox.ts, inserted once per href. |
| `src/scripts/fancybox-handler.ts:4` | P2 | * M2-5: lightbox must also receive the open-state marker of the overlay base `[data-overlay="lightbox"]` |
| `src/scripts/music-player.ts:2` | P2 | * Music page player (M2-8b) — the lazy-loaded half |
| `src/scripts/music-player.ts:7` | P2 | * Three hard constraints (matching 14 §6 "zero requests when closed"): |
| `src/scripts/overlay-sheets.ts:2` | P2 | * Cheat Sheet (Shortcuts / Gestures) — overlay base's **on-demand subtree** (M2-5 · O-01) |
| `src/scripts/overlay-sheets.ts:79` | P2 | ───────────────── Friend link application dialog (M8-5c) ───────────────── |
| `src/scripts/overlay.ts:2` | P2 | * Unified overlay base (M2-5 · O-01) |
| `src/scripts/pageview.ts:2` | P2 | * Article pageviews (Waline pageview) resident init (D-0090). |
| `src/scripts/pageview.ts:11` | P2 | * Fix follows D-0080 conclusion: move "per-page init" into BaseLayout resident module, |
| `src/scripts/pwa-register.ts:2` | P2 | * Register Service Worker (D-0068). |
| `src/scripts/quote-card.ts:2` | P2 | * Quote Card Canvas Renderer (M7-3d-1) |
| `src/scripts/quote-card.ts:14` | P2 | * Typography principles (the implementation of acceptance criterion 1: "no clipping, no overflow"): |
| `src/scripts/quote-selection.ts:2` | P2 | * M7-3d-2 · Article text selection → quote card overlay (behavior) |
| `src/scripts/reading-progress.ts:2` | P2 | * Reading progress bar (D-0089). |
| `src/scripts/reading-progress.ts:14` | P2 | * Use resident module + event delegation (D-0080); SPA navigation swaps elements, not listeners. |
| `src/scripts/share.ts:9` | P2 | * M2-5: WeChat overlay plugged into overlay base ([data-overlay="share"] / focus return / Tab trap / scrim). |
| `src/scripts/share.ts:44` | P2 | * M7-3c: Poster preview lazy-loaded. |
| `src/scripts/share.ts:177` | P2 | * M7-3c: "Copy short link". |
| `src/scripts/share.ts:179` | P2 | * This site has no short-link service (this card explicitly uses no third-party services), so **do not fabricate short links**: what gets... |
| `src/scripts/share.ts:287` | P2 | M2-5: Shortcut cheatsheet dialog interaction layer. |
| `src/scripts/shortcuts.ts:2` | P2 | * M7-5a: interaction layer for the keyboard shortcut quick-reference dialog. |
| `src/scripts/shortcuts.ts:7` | P2 | * M2-5, close broadcast `[data-overlay="shortcuts"]`, focus restore all handled by base; dialog native provides |
| `src/scripts/site-player.ts:2` | P2 | * SitePlayer (M8-4 site-level floating player) · Runtime |
| `src/scripts/site-player.ts:6` | P2 | *  - No progress bar rendered (spec §4.3 progress bar contract does not hold for infinite streams; painting a bar stuck at 0 is a false s... |
| `src/scripts/site-player.ts:11` | P2 | *  re-runs the module on every page transition, resetting module-level `let instance` (spec §1.2). |
| `src/scripts/site-player.ts:33` | P1 | * UI copy (M8-4 follow-up / DESIGN §5.7.1 prohibits clause 11 G1). |
| `src/scripts/site-player.ts:38` | P2 | * Why not import dictionary: this module is a lazy-loaded chunk; 10 dictionaries would blow the §7 4KB gz budget. |
| `src/scripts/site-player.ts:166` | P2 | * Volume is read-only on iOS — use feature detection, not UA sniffing (spec §2.3). |
| `src/scripts/site-player.ts:247` | P2 | "the collapse button's hint text" does not exist at all before expansion (M8-4's later i18n assertion catches exactly this). |
| `src/scripts/site-player.ts:405` | P2 | Not backed by a "data is always non-empty" guarantee (D-0172). |
| `src/scripts/site-player.ts:440` | P2 | Collapsed state does not render the volume slider (spec §2.3: "do not render"). |
| `src/scripts/site-player.ts:456` | P2 | §4.2: Name flip, no aria-pressed |
| `src/scripts/site-player.ts:544` | P2 | spec §4.2 A4: Mute key is a true toggle – label remains constant, aria-pressed toggles. |
| `src/scripts/site-player.ts:578` | P2 | Only one audio source site-wide (spec §6.2 item 12: must not play at the same time as the in-page player on /music/). |
| `src/scripts/tab-nav.ts:4` | P2 | * Why not put it in the component (D-0080): |
| `src/scripts/tabs-lazy.ts:2` | P2 | * Tabs renderer's on-demand bootstrap (M8-9). |
| `src/scripts/toc-highlight.ts:2` | P2 | * TOC highlight (N-7 / M5-14) |
| `src/scripts/toc-highlight.ts:78` | P2 | M6-3 TOC now uses CSS sticky (no longer script-calculated fixed/absolute bottom-stick): |

### src/styles

| file:line | 分级 | 注释摘要 |
|---|---|---|
| `src/styles/article.css:2` | P2 | * Post page component styles consolidated into global stylesheet (D-0085). |
| `src/styles/article.css:38` | P2 | * Reading progress bar (D-0089) |
| `src/styles/article.css:503` | P2 | /* div→button: strip UA default styling, preserve the original div look (D-0149 visually intentional) */ |
| `src/styles/base.css:6` | P2 | Shell aliases -- semantic tokens first, legacy names as fallback (M6-1) |
| `src/styles/base.css:10` | P2 | Semantic layer present -> use D-0148 frozen palette; semantic layer absent -> fall back to variables.css legacy values, |
| `src/styles/base.css:11` | P2 | no "transparent canvas / invisible text". M6-1 boundary must not modify `src/pages/**` |
| `src/styles/base.css:46` | P2 | /* M6-3: shell muted text on the dark translucent header is only 4.24:1 (#8c867a on #22252c), |
| `src/styles/base.css:143` | P2 | /* M6-1: Header and body share 1140 outer frame + 24 padding (design max-w-[1140px] px-gutter), |
| `src/styles/base.css:157` | P2 | /* Section rhythm (M6-1): Adjacent sections default to 48px beat. |
| `src/styles/base.css:179` | P2 | M6-1: Mobile horizontal padding **keeps legacy values** (<=768 12px / <=450 10px). |
| `src/styles/base.css:181` | P2 | 16px (wide tables, M6-3 page card); widening padding pushes to 21px, visual gate fails. |
| `src/styles/base.css:182` | P2 | Table line break fix is outside the M6-1 10-file boundary, so only vertical rhythm is tightened here. */ |
| `src/styles/base.css:217` | P2 | /* Page transition animation (D-0084) — opacity only, no transform: |
| `src/styles/comments.css:2` | P2 | Comments — M7-2a · Mobile comment drawer (≤640) |
| `src/styles/comments.css:4` | P2 | One DOM, two breakpoints (same implementation as M6-3 TOC drawer): |
| `src/styles/comments.css:34` | P2 | Waline skin: all breakpoints (M7-2b) |
| `src/styles/comments.css:36` | P2 | M7-2a only reskinned mobile drawer; desktop inline comments still Waline default #27ae60 green + |
| `src/styles/components.css:4` | P2 | M6-1: unify atomic surface language to `--shell-*` (semantic tokens first, |
| `src/styles/components.css:191` | P2 | /* M6-4: in dark mode #f0745b on accent-subtle #3d2f31 is only 4.45:1 (axe short by 0.05). |
| `src/styles/fancybox-overrides.css:83` | P2 | * M8-3c · Album lightbox (desktop large image + bottom thumbnail strip / mobile full-screen sheet) |
| `src/styles/fancybox-overrides.css:89` | P2 | * (D-0057 injected on demand), always after this file — it loses at equal specificity. The prefix is for |
| `src/styles/global.css:24` | P2 | M2-13a: diff inserted line highlight bg (#254025) with #8b949e is only 3.71:1 — brighten to #b0b4bb (5.49:1) |
| `src/styles/heatmap.css:33` | P2 | /* M6-4: The month row must not hard-code 53 columns — mobile renders only 26 weeks (the <768 window in heatmap.ts); |
| `src/styles/home.css:654` | P2 | /* Translate only, no opacity (D-0094). |
| `src/styles/pages/404.css:2` | P1 | P-04 · 404 (M6-5a · Stitch v2 · marx_s_blog_404_2 + 404_1) |
| `src/styles/pages/404.css:4` | P2 | One narrative, two breakpoints (selection.md §4.16): |
| `src/styles/pages/404.css:7` | P2 | Visual language carries over M6-1/M6-4: white card + 1px --color-border-subtle + --shadow-1; |
| `src/styles/pages/404.css:21` | P2 | /* `.main` already has a 1140px outer frame + 24px padding (M6-1 base.css): 404 no longer applies a second width cap, |
| `src/styles/pages/albums.css:2` | P1 | C-2 · Gallery (M2-8c) |
| `src/styles/pages/albums.css:11` | P2 | - Detail page photo grid uses CSS grid (M8-3b): tile aspect ratio locked to 4/3, images cover-cropped. |
| `src/styles/pages/albums.css:16` | P2 | - This file handles layout only: lightbox styles are injected on demand by fancybox (D-0057). |
| `src/styles/pages/albums.css:24` | P2 | /* Column count is a breakpoint contract (M8-3a): < 768 → 1 col · 768 → 2 cols · ≥ 1280 → 3 cols. |
| `src/styles/pages/albums.css:213` | P2 | Column count matches the index page (M8-3b): < 768 → 1 col · 768 → 2 cols · ≥ 1280 → 3 cols, |
| `src/styles/pages/albums.css:268` | P2 | Index and detail pages share the same criterion (M8-3a / M8-3b): |
| `src/styles/pages/annotations.css:2` | P2 | * Annotation highlight (M7-4a) |
| `src/styles/pages/annotations.css:43` | P2 | /* Keyboard-accessible annotation (from M7-4b onward, mark has tabindex): focus ring uses the global ring token. */ |
| `src/styles/pages/archives.css:2` | P1 | P-03 · Archive (M6-4 / marx_s_blog_archives_tags_1 + archives_tags_2) |
| `src/styles/pages/archives.css:5` | P2 | Visual language carries over M6-1/M6-2: white card + 1px --color-border-subtle + --shadow-1; |
| `src/styles/pages/archives.css:12` | P2 | - Heatmap structure and height placeholder are still owned by src/styles/heatmap.css (min-height 144/130 on D-0093): |
| `src/styles/pages/archives.css:17` | P2 | /* `.main` is already 1140 outer frame + 24 padding (M6-1 base.css), archive no longer double-constrains width, |
| `src/styles/pages/archives.css:259` | P2 | /* Timeline title: red-clay vertical bar (M6-2 section-label language) */ |
| `src/styles/pages/archives.css:437` | P2 | /* Touch target ≥44px (acceptance hard metric) */ |
| `src/styles/pages/archives.css:857` | P2 | /* 8/4 → single column; mobile capsule enters (seamless with M6-1 shell breakpoint 1024) */ |
| `src/styles/pages/archives.css:959` | P2 | This page bumps badge text to accent-300 (5.37:1), leaves M6-1 shared atom untouched. */ |
| `src/styles/pages/article.css:2` | P2 | P-02 · Article detail (M2-3 / P-02) |
| `src/styles/pages/article.css:7` | P2 | - `.reading-progress` D-0089 progress bar, ~ / scripts/reading-progress picks element by it |
| `src/styles/pages/article.css:8` | P2 | - `.waline-pageview-count[data-path]` D-0090 view count backfill |
| `src/styles/pages/article.css:13` | P2 | D-0082 build-time TOC + tocbot takeover |
| `src/styles/pages/article.css:30` | P2 | /* ── 8/4 Typography (M6-3, selection §4.2 `marx_s_blog_toc`) ────── */ |
| `src/styles/pages/article.css:213` | P2 | /* M6-3: main column is no longer a paper card (`toc` body sits directly on canvas), |
| `src/styles/pages/article.css:226` | P2 | /* ── Mobile TOC Entry (M6-3) ───────────────────────────────── */ |
| `src/styles/pages/article.css:277` | P2 | /* ── Comments (M6-3 only moves position: bottom of main column; interaction still owned by M7-2) ───────── */ |
| `src/styles/pages/article.css:531` | P2 | /* ── Series Nav (M5-13 · N-1b)───────────────────────────────── */ |
| `src/styles/pages/article.css:901` | P2 | /* ── TOC (D-0082: build-time structure + tocbot enhancement) ─────────────── */ |
| `src/styles/pages/article.css:903` | P2 | /* M6-3: TOC changed from "fixed floating on viewport right" to 8/4 card inside right column; |
| `src/styles/pages/article.css:1036` | P2 | /* ── TOC drawer (M6-3): Desktop = normal block, Mobile = slide out from right ─────── */ |
| `src/styles/pages/article.css:1228` | P2 | Elements inside `.post` / `.toc` all switch to --color-ring-focus (§3.0-5 criteria). */ |
| `src/styles/pages/article.css:1245` | P2 | /* Reading progress (D-0089; throttle strategy in JS, don't touch here). |
| `src/styles/pages/article.css:1516` | P2 | /* ── Reduced motion (§3.0-6): only disables animation, doesn't hide content ─────────────── */ |
| `src/styles/pages/culture.css:2` | P2 | C-2 · Culture Aggregation (M2-9) |
| `src/styles/pages/culture.css:250` | P2 | /* ── Cultural life four-track (M8-6-2) ─────────────────────────────── */ |
| `src/styles/pages/culture.css:500` | P2 | /* ── Douban entry heatmap (M8-6-2) ─────────────────────────────── */ |
| `src/styles/pages/donate.css:2` | P1 | P-07 · Donations (M2-6b initial version; M8-6-4 visual redesign = donate_supporters_2) |
| `src/styles/pages/encrypted.css:2` | P2 | * Encrypted text unlock (M7-5b) |
| `src/styles/pages/entities-b.css:2` | P1 | C-1 · Device / Game (M2-7b) |
| `src/styles/pages/entities-b.css:9` | P1 | Layout (since M8-6-1, only devices remain; `.game-*` from the game page has been migrated into `pages/games.css`): |
| `src/styles/pages/entities.css:2` | P2 | C-1 · Project / Skill (M2-7a) |
| `src/styles/pages/entities.css:102` | P2 | use default foreground color; hierarchy is managed via font size and weight (same criteria as P-06/P-07). */ |
| `src/styles/pages/friends.css:2` | P1 | P-05 · Friends (M2-6a) |
| `src/styles/pages/friends.css:181` | P2 | /* ── Friends Articles (M8-5a) ────────────────────────────────────── */ |
| `src/styles/pages/friends.css:563` | P2 | /* M8-5c: dark fg-muted on bg-canvas only 3.49:1, apply entry is <a> text → default foreground color. */ |
| `src/styles/pages/friends.css:663` | P2 | /* ── Friends Apply Modal (M8-5c) ───────────────────────────────────── |
| `src/styles/pages/games.css:2` | P1 | C-1 · game page (M8-6-1: desktop `gaming_hub_2` / mobile `gaming_hub_1`) |
| `src/styles/pages/games.css:313` | P2 | /* Topology is showpiece, not content: ≤767 entire block not rendered (selection.md §4.10). */ |
| `src/styles/pages/home.css:2` | P1 | P-01 · Home (M6-2 / marx_s_blog_2 + marx_s_blog_mobile_home) |
| `src/styles/pages/home.css:4` | P2 | Layout: 1140 shell with 8/4 two-column (desktop), single-column (mobile, D-0110). |
| `src/styles/pages/home.css:5` | P2 | Visual language (on top of M6-1 base): |
| `src/styles/pages/home.css:15` | P2 | - reduced-motion: only disables animations and transitions, does not hide content (§3.0-6). |
| `src/styles/pages/home.css:18` | P2 | /* `.main` is already 1140 outer frame + 24 padding (M6-1 base.css), home page no longer re-constrains width, |
| `src/styles/pages/home.css:126` | P2 | /* Typewriter slogan (keep TypewriterText, LCP copy arrives with HTML, see D-0087) */ |
| `src/styles/pages/home.css:291` | P2 | /* Mobile order follows marx_s_blog_mobile_home: Posts → Notes → Photos (D-0110) */ |
| `src/styles/pages/home.css:616` | P2 | M2-2b once used "image frame stretched to 133.334% width + left offset -66.667%" to simulate cropping: |
| `src/styles/pages/home.css:619` | P2 | `img right=770 > 768`. M6-2 rewritten to native syntax with the same cropping semantics: |
| `src/styles/pages/home.css:1169` | P2 | /* ── Focus ring: page content unified to design system token (§3.0-5) ──────── */ |
| `src/styles/pages/home.css:1175` | P2 | /* ── reduced-motion: 0 animation / 0 transition (§3.0-6) ────────────── */ |
| `src/styles/pages/home.css:1186` | P2 | /* TypewriterText component has built-in cursor blink animation; component not within this card boundary, disabled at page level here */ |
| `src/styles/pages/music.css:2` | P1 | C-2 · Music (M2-8b) |
| `src/styles/pages/music.css:223` | P2 | /* §3.8 Border Ground Rule paper edge: decorative 1px, only responsible for "this is an elevated surface", |
| `src/styles/pages/overlays.css:2` | P2 | M2-5 · O-01 overlay base (search / share / redirect guard / shortcuts / gestures / lightbox) |
| `src/styles/pages/overlays.css:17` | P2 | tokens' --z-modal = 50 is below them (overlay penetrated by TOC card, verified on M2-5), |
| `src/styles/pages/overlays.css:18` | P2 | tokens.json not in this card boundary; use literal here as fallback, z-axis closure left to M2-12. */ |
| `src/styles/pages/series.css:2` | P2 | P-05 · Series (`/series/` + `/series/<slug>/`) |
| `src/styles/pages/series.css:4` | P2 | M8-6-5 Phase a: This file copies `.series-*` rules verbatim from `tags.css`. |
| `src/styles/pages/series.css:7` | P2 | `/tags/` visual 0 diff is the acceptance criterion for this phase). |
| `src/styles/pages/series.css:37` | P2 | /* ── Series Index (M5-12 → M8-6-5 Card Grid)────────────────────── */ |
| `src/styles/pages/series.css:111` | P2 | /* ── Series TOC (M5-12): Number + Card ───────────────────────── */ |
| `src/styles/pages/share.css:2` | P2 | M7-3a · Share Bar + WeChat QR Modal (selection §4.17 shell) |
| `src/styles/pages/share.css:150` | P2 | /* ── WeChat QR modal: desktop centered card (selection §4.17's modal base) ──── */ |
| `src/styles/pages/share.css:163` | P2 | /* M7-3c: two columns (left poster preview + right QR/platform/actions); single column narrow card when no poster. */ |
| `src/styles/pages/share.css:572` | P2 | /* M7-3c: sheet single column — poster → download/short-link → platform → QR code/hint → footnote |
| `src/styles/pages/tags.css:2` | P1 | P-03 · Tag (M2-4 / M6-4) |
| `src/styles/pages/tags.css:6` | P2 | - `.tags-hub` Tag index (M6-4: reflow archive sidebar tag cloud into full page — |
| `src/styles/pages/tags.css:10` | P2 | Series (P-05) `.series-*` moved to `series.css` in M8-6-5 — previously lived here, |
| `src/styles/pages/tags.css:354` | P2 | same root as M2-3 TOC scroll clipping). Tag page has limited cards (≤37), disable render skip to make contrast testable. */ |
| `src/styles/pages/tags.css:429` | P2 | Raise to accent-300 (5.37:1); only for tag page, does not change M6-1 shared atom. */ |
| `src/styles/pages/talks.css:2` | P1 | P-06 · Essays (M2-6b v1; M8-6-3 visual redo talks_blinko_1 / _2) |
| `src/styles/pages/talks.css:10` | P2 | Breakpoints allowed: 450 / 768 / 1024 only (DESIGN.md §5.6; mobile-first, two-column upgrade at 1024). |
| `src/styles/pages/talks.css:213` | P2 | /* External link hit area: desktop 32, mobile ≥44 (acceptance "external link hit area ≥44" only for 375/390) */ |
| `src/styles/pages/timeline.css:2` | P1 | C-2 · Timeline (M2-8a) |
| `src/styles/redirect.css:2` | P2 | P-RD · Navigation guard (M6-5b · Stitch v2 · redirect_guard_modal + redirect_guard) |
| `src/styles/redirect.css:4` | P2 | One DOM, two breakpoints (selection.md §4.25): |
| `src/styles/redirect.css:16` | P2 | /* `.main` already has a 1140 outer frame + 24 padding (M6-1 base.css); the guard card caps its own width, |
| `src/styles/redirect.css:78` | P2 | Earlier it was an infinite-loop breathing animation, but M2-5's overlays.spec will, inside the `[data-overlay]` subtree, |
| `src/styles/remark-aside.css:123` | P2 | /* M2-13a: aside body links use global a accent, insufficient on both theme tints: |
| `src/styles/search-global.css:2` | P2 | Pagefind Component UI — Search spotlight (M7-1a) |
| `src/styles/search-global.css:50` | P2 | (higher specificity than here); this card only changes colors, not its geometry in the header */ |
| `src/styles/search-global.css:677` | P2 | First-screen placeholder (D-0066 / D-0071) — static trigger before upgrade |
| `src/styles/toc.css:8` | P2 | /* M6-3: Positioning is handled by page styles — on desktop, it is a card in the 8/4 right sidebar (sticky via `.post-rail__sticky` |
| `src/styles/tokens/tokens.css:261` | P2 | /* ---------- responsive (§3.10 upper-bound semantics: width <= Npx means max-width: Npx) ---------- */ |
