# 25 · Stitch v2 visual revamp and feature completion plan (v0.1 draft)

> **Input**: Google Stitch new draft `~/Downloads/stitch_blog_ui_ux_redesign/` (53 `screen.png` + 53 `code.html` + `craft_editorial_indie/DESIGN.md` + `marx_s_blog_json.md` + `marx_s_blog_vanilla_css_v1.2.0.md`)
> **Code baseline**: `zcblog-v2` `main` @ `d36f3e8`; M5 done (M5-8a still waiting for npm ban lift)
> **Status**: **Plan only, no code changes, no new cards**. Resolve §8 multiple-choice first, then split implementation cards.
> **Principle**: 53 images ≠ 53 pages; split by page pattern / overlay group, not by screen file. Production site still not switching (D-0125).

---

## 0. Conclusion first

1. 53 screens consolidate into **26 page/overlay targets**: ~17 existing routes or components; 9 new states/capabilities. Most work is **visual refactoring and interaction gap-filling**, not building the site from scratch.
2. The new draft and the existing design contract have **3 hard conflicts** (background color, accent color, content width). Without sign-off first, starting work will force rework across site-wide tokens, contrast, and the M5-11 visual baseline.
3. Genuinely new features focus on the reading layer: **share poster, quote card, highlight annotations, reading HUD, gesture/keyboard quick reference, TOC drawer, comment drawer, global floating player, blogroll RSS aggregation, GitHub blogroll request overlay**.
4. Most of Shirone's "feature count" is already covered; the substantive gaps that actually remain are **categories category pages, configurable single/dual-column layout, background/texture preferences, HCT dynamic color extraction, comment provider abstraction**. HCT and multiple comment providers are not recommended for v1.
5. Recommended in three phases: **M6 visual foundation and core pages → M7 reading experience and overlays → M8 content pages, data contract, and Shirone parity**. M6+M7 about **28–29 person-days**; plus the content pages and data contract in M8, about **48–50 person-days**; HCT, dual-column, texture, and multiple comment providers add roughly another **9–12 person-days**. At the current WIP=1 cadence, about 8–10 weeks (parallel QA can compress it).

---

## 1. Input breakdown

### 1.1 Design mockup grouping

| Group | Representative screens | Page goals |
|---|---|---|
| Homepage | `marx_s_blog_2`、`mobile_home` | `/` |
| Article detail | `marx_s_blog_1`、`mobile_article_detail`、`toc`、`slide_over_toc_sheet` | `/article/*` |
| Archive / Tags | `archives_tags_1/2` | `/archives/`、`/tags/` |
| Gallery / Lightbox | `albums`、`mobile_albums_gallery`、`fancybox` | `/albums/` |
| Books, Movies & Music | `marx_s_blog_3`、`mobile_culture_hub` | `/culture/` |
| Projects | `projects_showcase_1/2` | `/projects/` |
| Skill | `skills_matrix`、`skills_tech_stack_matrix` | `/skills/` |
| Devices | `devices_gear_setup_1/2` | `/devices/` |
| Games | `gaming_hub_1/2` | `/games/` |
| Music | `floating_music_player_1/2/3` | `/music/` + site-wide floating player |
| Blogroll | `friends_rss_hub_1/2`、`github_friend_link_*` | `/friends/` |
| Essays | `talks_blinko_1/2` | `/talks/` |
| Sponsorship | `donate_supporters_1/2` | `/donate/` |
| Series | `series_collections_1/2` | `/series/`、`/series/<slug>/` |
| 404 | `404_1/2` | `/404` |
| Share / poster | `article_share_satori_poster_modal`、`share_satori_sheet` | Post page overlay |
| Quote card | `quote_card_drawer` | Post page drawer |
| Highlight annotations | `highlight_annotation` | Post page reading mode |
| Reading gestures / HUD | `reading_gestures_hud`、`gesture_cheatsheet_sheet` | Mobile post page |
| Keyboard cheat sheet | `keyboard_cheatsheet_modal` | Site-wide overlay |
| Search | `pagefind_k_spotlight_1/2` | Site-wide search |
| Comments | `waline_comments_drawer` | Post page drawer |
| Encrypted unlock | `encrypted_post_unlock_modal/sheet` | In-post encrypted blocks |
| Navigation Guard | `redirect_guard`、`redirect_guard_modal` | `/redirect/` + external link interception |
| Dark mode spec | `dark_mode` | Site-wide token comparison |

### 1.2 design value conflicts (must resolve first)

| Item | New `DESIGN.md` | `vanilla_css_v1.2.0.md` / current tokens | Impact |
|---|---|---|---|
| Page background | `#FBF7F0` (prose narrative) | `#FDF9F2` (token values) | Site-wide background, visual baseline, contrast |
| Primary accent color | `#A6331B` / `primary-container #C84B31` | `#C84B31`; dark `#E05D43` | Buttons, links, tags, focus rings |
| Content width | Article 880 / dashboard 1140 | Article 780 / container 1200 | Reading line length, homepage grid, all screenshots |
| font | Newsreader + DM Sans + JetBrains Mono | Already the same set | No conflict; only need to confirm the font subset |

**Recommendation**: treat `#FDF9F2` / `#C84B31` / `780` as **current brand values**, and `#A6331B` / `#FBF7F0` / `880` from the new draft as A/B experimental values; start with a one-page token comparison screenshot, then roll out site-wide after PO selects. Don't mix color and layout changes in the same PR.

---

## 2. Current state and gaps

### 2.1 Already exists; no rework

- Design tokens / tokens.css / native CSS layers; Newsreader + DM Sans + JetBrains Mono
- Astro + swup navigation, Pagefind search, RSS / sitemap, dark mode
- Article TOC (currently in-page, not a drawer), related articles, share links and WeChat QR code, copyright, breadcrumbs
- Encrypted post block (currently an inline form, not modal/sheet)
- Fancybox lightbox (already present; missing thumbnail nav bar and adjacent preloading)
- `/archives/` creation heatmap + year archive, `/tags/` tag cloud and tag details
- `/projects/`, `/skills/`, `/devices/`, `/games/`, `/timeline/`, `/music/`, `/culture/`, `/friends/`, `/talks/`, `/donate/`, `/series/` routes and data files
- Waline comments (lazy-loaded), announcements, popular posts, author card, Umami analytics
- Template routes for 10 UI locales; body content remains bilingual via zh/en content management (this is a product boundary, not a gap)

### 2.2 requires a visual refactor, no new functionality

| Goal | Current | New draft requirements |
|---|---|---|
| Homepage | Single-column editorial + Recent posts / Photos / Essays / Popular / Blogroll | Two-column editorial desk + Author status + Memos / Media widgets + Clearer section hierarchy |
| Article detail | In-page TOC, share links, collapsible Waline | Wider reading layout, drawer TOC / comments, reading HUD, poster entry point |
| Archive / Tags | Heatmap + year + tag cloud | Preserve data; rebuild KPI row, tag graph, two-column timeline |
| Album | Grid + Fancybox | 3-column flush grid, mobile masonry, thumbnail navigation, adjacent image preloading |
| Projects / Devices / Skills / Games / Culture / Essays / Sponsorship / Series | Existing pages and real data | Redo cards, KPIs, filters, empty state, and mobile layout |
| 404 / Redirects | Existing 404 and `/redirect/` pages | Two 404 narratives, external-link guard modal |

### 2.3 Genuinely new capabilities

| Capability | Design files | Current | Recommended priority |
|---|---|---|---|
| Share poster (Satori) | `article_share_satori_poster_modal` / `share_satori_sheet` | Only platform links + WeChat QR code | P0 |
| Quote card | `quote_card_drawer` | none | P1 |
| Highlights and annotations / close-reading mode | `highlight_annotation` | none | P1 (local first) |
| Reading HUD / gestures | `reading_gestures_hud`、`gesture_cheatsheet_sheet` | none | P1 |
| Keyboard cheat sheet | `keyboard_cheatsheet_modal` | none | P1 |
| TOC drawer | `slide_over_toc_sheet` | In-page TOC | P1 |
| Comments drawer | `waline_comments_drawer` | in-page collapse | P1 |
| friend links RSS aggregation | `friends_rss_hub_1/2` | friend link card, no aggregation | P1 |
| GitHub friend link request popup | `github_friend_link_*` | External-link issue template | P1 |
| Global floating music player | `floating_music_player_1/2/3` | `/music/` in-page player, no audio source | P2 (depends on audio and CSP) |
| Search spotlight v2 | `pagefind_k_spotlight_1/2` | Existing Pagefind overlay | P1 (visual/keyboard only) |
| External link navigation guard | `redirect_guard_modal` | `/redirect/` page | P1 |
| Encrypted unlock modal/sheet | `encrypted_post_unlock_*` | Inline form | P1 (shell rework) |
| Mobile-only layout | 4 mobile screens | Responsive support already exists | P1 (per-page acceptance) |

### 2.4 Remaining Shirone parity gaps

| Shirone capabilities | Current | Conclusion |
|---|---|---|
| Dynamic HCT color tuning / visitor display preferences | None; light/dark only | P2; defer for now; would complicate all CSS variables and visual baselines |
| Configurable single-column / two-column | Single-column + optional docs sidebar | P2; requires BaseLayout structural refactor |
| banner / solid background / texture | none | P2; can be theme config, defer for now |
| categories page | Tags only; content schema lacks category | P1; added **optional** `category` without breaking 400+ posts |
| Multi-provider comments (Twikoo / Giscus) | Waline only | P2; users currently only use Waline; low abstraction benefit |
| 10 languages | UI template exists; body zh/en | Product boundaries met; no machine translation |
| MDX / Math / Mermaid / callout / enhanced code / gallery | Existing | Do not rewrite |
| Encryption / series / album / search / RSS | Existing | Only rewrite appearance and interaction |
| npm package mode / AI skills | Package and docs exist, not a full theme npm | Out of scope for this round; productization requires a separate milestone |

---

## 3. Milestones and card chains (recommended)

> The following is a plan; **no kanban cards created yet**. Each card is split vertically by **one route/component family = one card**: source files ≤4, net new lines ≤300, one e2e spec; shared files are handled via "foundation cards" before leaf cards run in parallel. Workers only run targeted build + this card's spec + screenshots; full gatekeeping/dual-platform baseline is run in batch by operator/CI (D-0149).

### M6 · Visual foundation and core pages (approx. 14–15 person-days)

| Card | Content | Owner | Budget | Dependency | Exit |
|---|---|---|---:|---|---|
| **M6-0** | Design contract alignment and solution selection | blog-design / PO | 0.5 | This file | Selected token values, main solution per page, mobile version; output `25a-design-contract.md` |
| **M6-1** | token / font / card / shell / floating nav | blog-fe | 3 | M6-0 | Site-wide shell and atom visual upgrade; light/dark token contrast PASS |
| **M6-2** | Homepage editor | blog-fe | 2.5 | M6-1 | Desktop + mobile; 6 blocks non-empty; JS +0 |
| **M6-3** | Post details + TOC drawer | blog-fe | 3 | M6-1 | body, TOC, related, copyright, mobile; readable without JS |
| **M6-4** | archive / tag graph | blog-fe | 2 | M6-1 | Heatmap/years/tag cloud data retained; mobile collapse works |
| **M6-5a** | 404 page visual (404_1/404_2 choose one of two) | blog-fe | 0.5 | M6-1 | `/404.html` no JS; 1440/1024/390 screenshot; ≤3 source files (D-0149) |
| **M6-5b** | Redirect guard page visual | blog-fe | 0.5 | M6-5a (serial sorting only) | `/redirect/` protocol unchanged; countdown/blacklist/fallback paths pass; ≤3 source files |
| **M6-6a** | Visual baseline for core pages (macOS) | blog-qa | 0.5 | M6-2–M6-5b | home / article / archives / 404: 2 themes × 3 viewports each |
| **M6-6b** | 404 Linux baseline + CI visual 42 | blog-qa | 0.5 | M6-6a | 6 official images; `pages.visual` 42 passed twice; `ci.yml` 36→42 (D-0150 same batch) |
| **M6-6c** | Content page visual baseline (albums / culture / projects) | blog-qa | 0.5 | M6-2–M6-5b | Create card only when visual changes occur on corresponding page; current 18 baseline images still pass pixel-by-pixel, no need to refresh |

**M6 Exit**: Core pages + `/404/` visual acceptance passed; `pages.visual` matrix: 7 pages × 2 themes × 3 viewports = 42 images/platform; no performance or a11y regression.

### M7 · Reading experience and pop-up layers (approx. 14 person-days)

| Card | Content | Owner | Budget | Dependency | Exit |
|---|---|---|---:|---|---|
| **M7-1a** | Search spotlight visual (Pagefind behavior remains unchanged) | blog-fe | 0.5 | M6 Exit | Desktop command panel / mobile narrow version; first interaction load; ≤4 source files (D-0149) |
| **M7-1b** | Search keyboard/result grouping enhancement (only if gap found during 1a acceptance) | blog-fe | 0.25 | M7-1a | ↑↓/Enter/Esc; result titles readable; no separate pop-up layer |
| **M7-2a** | Mobile comment drawer (desktop remains inline) | blog-fe | 0.5 | M6-3 | Waline lazy load; request only when opened; restore scroll on close; ≤3 source files |
| **M7-2b** | Desktop Waline skin a11y refinement (9 serious issues) | blog-fe | 0.5 | M7-2a | Token overlay across all breakpoints + dead upload hidden; do not modify drawer structure |
| **M7-3a** | Share entry + WeChat QR pop-up visual (does not include poster generation) | blog-fe | 0.5 | M6-3 | Retain share.ts behavior; ≤3 source files; 30 min hard limit |
| **M7-3b-1** | og-image package 3:4 poster rendering variant (does not include UI) | blog-platform | 0.5 | M7-3a | 1200×1600; default OG 1200×630 unchanged; not published |
| **M7-3b-2** | Article poster static assets + build integration | blog-platform | 0.5 | M7-3b-1 | Generate poster for each article; do not modify browser JS |
| **M7-3c** | Poster preview/download + short link fallback | blog-fe | 0.5 | M7-3b-2 | Pop-up integrates generated image; copy failure has copy |
| **M7-3d-1** | Golden quote card Canvas renderer + internal demo page (does not include articles) | blog-fe | 0.5 | M7-3a | 1080×1440; word-break line wrap; 0 external requests; 3 source files; 30 min hard limit |
| **M7-3d-2** | Select text in article → quote card overlay | blog-fe | 0.5 | M7-3d-1 | Selection toolbar + dialog/sheet; dynamic renderer load; 4 source files; 30 min hard cap |
| **M7-4a** | Annotation data layer + highlight render base (not wired to article) | blog-fe | 0.5 | M7-3d-2 | Versioned localStorage; offset/overlap/corrupt data; demo page; 4 source files |
| **M7-4b** | Article selection highlight + annotation toolbar | blog-fe | 0.5 | M7-4a | Select → highlight → persist on refresh; no text mutation; article JS ≤40 KB |
| **M7-4c** | Annotation HUD list + jump/delete | blog-fe | 0.5 | M7-4b | Desktop overlay / mobile drawer; delete sync; focus restore |
| **M7-5a** | Site-wide shortcut cheatsheet dialog (? / Ctrl+/) | blog-fe | 0.5 | M7-4c | Dialog semantics; input must not steal keys; reduced-motion; 4 source files |
| **M7-5b** | Encrypted text unlock modal visual/a11y polish | blog-fe | 0.5 | M7-5a | Probe existing AES first; if no entry point then block, do not invent new crypto |

**M7 Exit**: zero requests, zero DOM, zero layout shift when all new overlays close; article JS ≤ 40 KB; `dialog` keyboard and reduced-motion fully pass.

### M8 · Content pages, data contracts, and Shirone parity (≈ 19–21 person-days)

| Card | Content | Owner | Budget | Dependency | Exit |
|---|---|---|---:|---|---|
| **M8-0** | M8 Contract alignment + card split (pre-work, no visual code) | blog-platform | 0.5 | M7 Exit | Leaf cards ≤ 4 source files / ≤ 300 lines / 30 min; audio / CSP pre-confirmed |
| **M8-1** | Entity schema v2 + migration | blog-platform | 2 | M8-0 | projects/devices/skills Add optional fields; zero legacy data loss; gate upgrade |
| **M8-2** | Project / Device / Skill pages | blog-fe | 5 | M8-1 | 3 pages rebuilt; KPI, filter, empty state; real data no fallback |
| **M8-3** | Gallery / Lightbox upgrade | blog-fe | 2 | M6-1 | 3-col / mobile masonry; thumbnail navigation; adjacent preload |
| **M8-4** | Global floating music player | blog-fe | 3–5 | Audio source + CSP approval | Player outside `main`, swup uninterrupted; entire block hidden when no source |
| **M8-5** | Friend links RSS + GitHub application | blog-fe / platform | 3 | M8-1 | Build-time RSS snapshot, retain last-known-good on failure; application via issue template |
| **M8-6** | Games / Culture / Essays / Sponsors / Series / Mobile pages | blog-fe | 4 | M8-1 | 6 pages visual rebuild; 4 mobile pages acceptance |
| **M8-7** | categories taxonomy (optional) | blog-platform | 2 | M8-1 | `category?` Optional field; `/categories/` Generate only when content exists |

**M8 Exit**: C-layer 11 pages visual unification; data contract v2 gate PASS; demo 118 pages no regression; all new pages have e2e / screenshot evidence.

**M8 Card split log (M8-0 Exit · D-0160 · Details `28-m8-card-split.md`)**

- **Leaf cards 20**: M8-1 ×3 (contract types / gates E9–E11 / real backfill), M8-3 ×3 (index grid / detail grid / lightbox nav), M8-5 ×3 (friend links page / snapshot render / application modal), M8-6 ×7 (D-0154 frozen, no re-split), M8-7 ×4 (`category?` / index / single / badge).
- **M8-2 = 0 new cards** (`t_bedb46d0` / `t_ac163da2` / `t_0edb8cfb` already done); **M8-4 = 0 new cards** (audio source = 0, auth = 0, D-0153 still BLOCKED; `default-src 'self'` already covers `media-src`, same-origin zero CSP changes).
- **Data contract v2 = only add optional fields** (Project 4 / Device 7 / Skill 6 + `EntityLink.kind?`, 18 keys total), two subtractions: no `Device.yearPurchased` (duplicate of `since`), no `links` shape change; `ENTITY_CONTRACT_VERSION` 1 → 2, legacy data `dropped=0` hard assertion.
- **M8 Estimate 16.5–18.5 person-days** (M8-4 counted as 0): M8-1 −1.0, M8-3 −0.5, M8-5 −1.5 (platform half built), M8-7 −0.25, M8-6 +3.75 (needs PO extra approval round two).
- **Visual baseline increment +18 screens/platform** (`/devices/` `/skills/` `/friends/`), `pages.visual` 42 → 60, `ci.yml` same batch fix; `/categories/` no content no baseline; `/music/` `/games/` `/talks/` `/donate/` `/series/` not in matrix.
- **Operator decision required before close**: whether `m8-wip-20261110` branch merges into `main` (skill page already reverted in `main`, three pages current state ≠ M8-2 final form).

### M9 · Follow-up parity (can skip first release)

| Item | Budget | Recommendation |
|---|---:|---|
| Two-column / banner / texture preference | 4 | Do after M8 stabilizes |
| HCT dynamic color extraction | 5–6 | Not recommended for v1; it would double token and visual baseline complexity |
| Twikoo / Giscus provider | 2–3 | Currently only Waline, unless we build a generic theme |
| Production switch | Requires separate PO approval | Still no switch per D-0125 |

---

## 4. Data contract plan (key)

The `marx_s_blog_json.md` in the new draft is a **rich display schema example**, but the current site already has real typed data, bilingual fields, and gates. Recommend **additive migration**, not wholesale replacement:

| Entities | Existing | New optional fields | Migration strategy |
|---|---|---|---|
| Project | `id/title/summary/status/started/stack/highlights/links/updated` | `category?`、`featured?`、`coverImage?`、`metrics?`、`links.github/demo/docs` | Existing entries stay; entries missing fields fall back to the old layout; new entries can use the new fields |
| Device | `id/name/category/status/specs[]/note/since/until/links/updated` | `model?`、`rating?`、`yearPurchased?`、`image?`、`affiliateLink?`、`featured?`、`specPairs?` | `specs[]` stays compatible; `specPairs` is for the new key-value table |
| Skill | `name/level(四档)/since/note` | `percent?`、`years?`、`icon?`、`highlight?`、`relatedProjects?`、`relatedArticles?` | The four tiers are not converted to percentages; percent is display-only |

- `ENTITY_CONTRACT_VERSION` 1 → 2; `scripts/gates/verify-entities.mjs` synced;
- All old data passes; missing new fields raise no errors; `dropped` stays at 0;
- If the PO insists on the JSON example's field names/structure, open a separate one-off migration card + mapping layer; do not do it in the visual card;
- All external data (RSS/music) uses "build-time snapshot + keep last-known-good on failure"; no direct browser connection to third parties.

---

## 5. Technical boundaries (decide first to avoid rework)

1. **Share poster**: reuse `@marxchou/dogeared-og-image` / Satori and generate at build time; the browser only loads the generated image. Do not bundle Satori into the client bundle.
2. **Quote card**: the user-selected text is dynamic, drawn locally with Canvas 2D; no server dependency, no new third-party poster service.
3. **Highlight annotations**: v1 uses local `localStorage` (keyed by article slug + text fingerprint) with JSON export; no public "close-reading stream", to avoid new backend and moderation surfaces.
4. **TOC / comments / search**: prefer native `<dialog>` + progressive enhancement; zero requests when closed; Waline still loads only when comments are opened.
5. **Music player**: `<audio>` sits outside the `BaseLayout` and swup `main` containers so playback continues across page changes; the whole player does not render without `audio` data. The current CSP `default-src 'self'` lacks `media-src`; connecting cross-origin audio requires separate approval of a CSP change.
6. **Friend links RSS**: build-time fetch, write to `src/data/friends-rss.json`, timeout/failure uses last snapshot; render plain-text summary only, sanitize before render.
7. **GitHub friend link application**: modal only does steps + copy/open issue template; no GitHub token held in frontend, no auto-merge.
8. **Encrypted unlock**: reuse existing `remark-encrypted` / AES logic, just swap to modal/sheet shell; never write password to URL, localStorage, or logs.

---

## 6. Quality Gate

- **Visual**: Extend the 6-page M5-11 baseline to core pages + articles + 4 mobile pages; generate macOS and Linux separately without spoofing; `maxDiffPixels: 0` (same platform).
- **Performance**: Article JS ≤ 40KB, list ≤ 28KB, HTML p95 ≤ 150KB (per current gate); new interactions follow `import()` on demand; 0 requests in closed state.
- **a11y**: dialog focus trap/restore, Esc, keyboard accessibility, `aria-current`, reduced-motion; axe 0 critical/serious.
- **e2e**: At least one real browser path per card; share/comment/TOC must test both "Home → swup to article" and direct entry.
- **Data**: `gates:all`, `type-check`, `verify-entities`, and 118-page demo assembly must all be green.
- **Release**: Deploy demo/preview only; do not switch production site; any registry/production write operations still require PO signature.

---

## 7. Explicitly not doing / deferred

- Do not implement all 53 screen variants; select 1 main solution + mobile version per page, others as design reference.
- No machine translation for 10-language body text; retain existing zh/en content and 10 locale UI templates only.
- No public annotation community, comment moderation backend, or GitHub auto-merge service.
- Exclude HCT dynamic coloring, two-column layout, and textures from v1; these change tokens and site-wide layout and will be separate projects once M8 stabilizes.
- Do not turn `/music/` into a music platform; build only the player shell until legal audio sources and CSP approval are obtained.
- Do not switch `marxchou.com` production site (D-0125).

---

## 8. 6 items requiring PO decision (recommended defaults)

1. **Design values**: Retain current `#FDF9F2` / `#C84B31` / 780 article width, or adopt new draft `#A6331B` / `#FBF7F0` / 880?  
   **Recommended**: Retain current brand values, take only layout and components from new draft; take a A/B screenshot of one page before deciding.
2. **Multi-solution**: Select 1 main solution per page (recommended), or deploy two sets for both desktop and mobile?
3. **Data schema**: Add **additive fields** to §4 (recommended), or replace entirely with `marx_s_blog_json.md` JSON structure?
4. **Annotations**: Local storage for v1 (recommended), or must implement public reading flow (requires backend and moderation)?
5. **Music**: Build player shell that "hides safely without audio sources" first (recommended), or wait for audio sources/CSP approval?
6. **Shirone parity**: For v1, implement only categories and move HCT / two-column / textures / multi-comment provider to M9?

---

## 9. First steps after approval

1. Write choices from this document §8 into a decision-log (suggest starting from D-0147);
2. Create one card for **M6-0 design contract alignment**, do not create 20 cards directly;
3. Copy Stitch design files to `blog2.0/_design/stitch-v2/` (18MB, including 53 screens + code.html + 3 specs) as frozen input for subsequent cards;
4. M6-0 Produce per-page main design screenshots + token comparison page; PO reviews "vibe check" before opening M6-1.
