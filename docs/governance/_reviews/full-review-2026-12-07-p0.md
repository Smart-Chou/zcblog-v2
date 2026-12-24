# zcblog-v2 review · P0 fix-first checklist

> From 135 findings, filtered by 'risk × impact × fix cost' to identify items to tackle first. P0 immediate, P1 this round, P2 batch remediation, P3 opportunistic cleanup.
> Each item includes 'why urgent' and 'suggested action'. When fixing, open one card per item (card granularity = one route/component family + one e2e spec).

---

## P0 — Security (3 items, immediate, suggest same card + one e2e to lock down)

| # | Location | Issue | Why urgent |
|---|---|---|---|
| 1 | `src/pages/redirect.astro:388-392,428-439` | **XSS**: no protocol allowlist, `javascript:` target click executes script in same-site origin | Can be tricked into clicking to trigger arbitrary script |
| 2 | `src/pages/redirect.astro:296-304,428-436` | **Open redirect**: allowlist regex not escaped or anchored, malicious domain deemed 'verified' and auto-redirects | Phishing precursor hop |
| 3 | `src/pages/unlock.astro:7,93` | Backslash `/\evil.com` bypasses `next` validation, redirects off-site after successful exchange | Same class as redirect, close together |

**Suggested action**: extract a unified 'user-controlled URL validation' module — protocol allowlist (only http/https) + exact hostname match (escape regex, `^...$` anchor) + validate after backslash/encoding normalization; blocklist likewise escaped and anchored. All three share, add one e2e covering: `javascript:`, `evilmarxchou.com`, `github.com.evil.net`, `/\evil.com`, `eviltaobao.com` (false-positive regression).

---

## P1 — User-visible failures (10 items, this round)

| # | Location | Issue | Suggested action |
|---|---|---|---|
| 1 | `en/index.astro:70` | English homepage renders `undefined Words` | Add totalWords calculation and pass it in (compare zh side index.astro:62-65,89); also parameterize the three homepages with locale to eliminate drift |
| 2 | `BangumiContent.astro:19` / `DoubanContent.astro:47` | /en/bangumi/, /en/douban/ entire page lang=zh-CN + Chinese navigation | Pass locale to SectionPage/BaseLayout |
| 3 | `Header.astro:47` | Cross-language SPA navigation doesn't update shell (nav/footer/BottomTabs retain old language) | Re-mount shell on page change, or make shell copy read locale at runtime instead of hard-coded at build time |
| 4 | `SitePlayerGate.astro:19-32` + `site-player.ts:483-487` | Player SPA direct access never mounts; cold start volume 0 (muted) | Gate change to listen to swup events; volume read checks raw value non-null first |
| 5 | `ArchivesContent.astro:544` / `FriendsContent.astro:381` | SPA entry heatmap blank, copy button broken | Move script into main scope or mark `data-swup-ignore-script` + idempotent guard |
| 6 | `SeoLinks.astro:54-55` | hreflang points to non-existent English page (404) | Add existence check to en branch |
| 7 | `Bangumi/Card.astro:36` + `DoubanCard.astro:41` | Chinese badge on English page in 23 places / `douban.status.` null leak | Badge fix: t() + dictionary update; status null values use fallback instead of raw key |
| 8 | `TalksContent.astro:173` | Invalid date in essay breaks entire site build | formatDay adds null fallback for invalid dates |
| 9 | `Analytics.astro:52` **[Needs your confirmation]** | Umami data-domains lacks production domain zcblog-v2.pages.dev | Confirm if analytics are discarded; if so, add domain |
| 10 | `MarkdownLayout.astro:292-294` etc. | chart/markmap/reveal/plantuml "Docs claim support, implementation broken" | **Decision**: Truly fix (add schema key + gate) or remove docs/code; avoid leaving "seemingly supported" features |

---

## P2 — Systematic governance (4 batches, parallelizable)

**A. i18n leak batch fix** (same root cause, clean in one pass)
- `date-utils.ts:29` hard-coded zh_CN (including RelatedPosts, AlbumCard "Zhang")
- `nav.ts:84` / `Nav.astro` / `Header.astro:44` / `Footer.astro:23-40` / `BaseLayout.astro:117` skip-link / `MarkdownLayout.astro:205-210` expiration warning / `RadioPageContent` note / `rehype-encrypted` unlock UI / `rehype-task-list-a11y` fallback
- **Suggestion**: Create "no hard-coded Chinese" batch scanner to pull these into the dictionary at once.

**B. SPA (swup) lifecycle unification**
- `LanguageSwitcher.astro:333-346` listener stacking causes aria-expanded toggle
- `MermaidRenderer.astro:50-51` double execution
- `Header.astro:118-131` module lacks idempotent guard
- **Suggestion**: Define unified pattern (`data-swup-ignore-script` + idempotent guard + dispose cleanup), apply per component.

**C. Gate blind spot expansion** (enable CI to catch these instead of manual reviews)
- A7/A8 scans only 12 M1 components → expand to all (or at least organism/data-feature)
- P5 color ratchet misses named colors `white` (Bangumi/Card:143)
- axe excludes best-practice; tablist keyboard, auto-rotation pause not scanned

**D. Contract conflict adjudication** (decide before acting)
- `Alert.astro:10` atom imports atom Button (component-api §8 vs DESIGN §5.6.11 conflict)
- `Article/`'s AnnotationLayer/QuoteSelection/PostShare contains `<script>` but classified molecule → promote to organism
- `SectionPage.astro:2` reverse imports layouts (D2)
- 66 `~/config` imports (D4) — define exemption list or fix one by one

---

## P3 — cleanup (low priority, opportunistic)

- Dead code: `TableOfContents.astro`, `AlbumsContent.astro`, `Sidebar.astro`/`Logo.astro`, 404 en branch, `hasIcon` dead export, RelatedPosts grid variant
- Build-time hex: `config/ui.ts`, `config/feature.ts`, `remark-code-blocks.ts`
- Contract/quality nits: `PostCard` inline style, `PostCardImage` srcset all same, 500.astro relative import, `[hidden] !important` etc.
- Crypto hardening: AAD use slug, data-slug must not expose password hash prefix (`rehype-encrypted.ts:88-95`)

---

**Suggested cadence**: First open one card for P0 (3 security items + e2e); after acceptance passes, open the 10 items for P1 in parallel (#1 and #2 share the same i18n source; combine them). P2: four batches, one card each, run in parallel by worker; main thread writes the spec. P3 stays in the backlog.
