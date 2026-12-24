# 28 · M8 split cards & contract list (M8-0 exit)

> Card: `t_8b1853ff` (blog-platform) | Date: 2026-11-10 | Status: **v1.0 executable**
> Upstream: `25-stitch-v2-plan.md` §4–§6 / §M8 table; decisions `D-0149` (granularity), `D-0152` (uncertainty timebox), `D-0153` (M8-4 gate BLOCKED), `D-0154` / `D-0156` (M8-6 frozen), `D-0160` (this card conclusion)
> This doc only does **contract + card split + baseline scope**; no implementation code, no changes to `zcblog-v2` source / schema / tokens / CI.

---

## 0. One-page summary

1. **M8 leaf cards = 20**: M8-1 ×3, M8-3 ×3, M8-5 ×3, M8-6 ×7 (frozen by D-0154, this doc only registers, no re-split), M8-7 ×4; **M8-2 = 0 new cards** (3 page cards done); **M8-4 = 0 new cards** (gate BLOCKED, no shell).
2. **Data contract v2 narrowed to 17 additive fields + 2 subtractive rulings**: Project 4 (`category/featured/coverImage/metrics`), Device 7 (`model/image/rating/affiliateLink/affiliateDisclosure/specPairs/featured`), Skill 6 (`percent/years/icon/highlight/relatedProjects/relatedArticles`), plus `EntityLink.kind?` (18 keys total, detail table see §2.1); and explicitly **no add** `Device.yearPurchased` (duplicates existing `since`), **no change** `links` shape (only add `kind?`). → Conclusion: plan §4 table implemented literally would create two shapes, this card rules them out first.
3. **`ENTITY_CONTRACT_VERSION` 1 → 2**; real data `dropped=0` is **hard assertion** (§2.3).
4. **M8-4 preconditions not met**: 0 audio files inside/outside repo, `music.ts` 4 rows missing `audio` field, no license (D-0153); `default-src 'self'` already covers `media-src`, **same-origin playback needs no CSP change**, cross-origin requires PO approval of exact origin. M8-4 stays BLOCKED.
5. **Visual baseline increment = 3 pages × 6 shots × 2 platforms = 36 shots** (`/devices/` `/skills/` `/friends/`), CI `pages.visual` 42 → 60 cases must change in same batch; `/categories/` no content no baseline.
6. **M8 estimate 16.5–18.5 person-days** (vs plan 19–21), delta fully sourced (§7), not compressed acceptance.

---

## 1. Fact baseline (this card verified, not referenced speculation)

| # | Fact | Evidence |
|---|---|---|
| F1 | M8-2 three pages implemented and done (later skill page reverted in `main`, WIP on branch `m8-wip-20261110`) | Cards `t_bedb46d0` / `t_ac163da2` / `t_0edb8cfb` done; `git log`'s `ad463a1` + `ef53ce2` |
| F2 | M8-2 **did not touch** `src/types/entities.ts` / `verify-entities.mjs` | `git diff --name-only main..m8-wip-20261110 \| grep entities.ts` = empty |
| F3 | Current contract `ENTITY_CONTRACT_VERSION = 1`; Project/Device/Skill field set see §2.0 | `src/types/entities.ts:22` |
| F4 | `verify-entities.mjs` existing E1–E8; spec has `requiredFields` / `sample()` / `negatives()`, **no** `optionalFields` | `scripts/gates/verify-entities.mjs:1-30`、`entities.ts:717` |
| F5 | M8-5 platform half built: `scripts/fetch-friends.mjs` fetches RSSHub, failure `保留旧数据` (last-known-good implemented); `.github/ISSUE_TEMPLATE/friend-link.yml` + `.github/workflows/friend-link.yml` already in | Script tail's `catch → 保留旧数据`; `.github/` actual columns |
| F6 | M8-3 current: index `albums/index.astro` uses `Gallery/AlbumCard.astro` + `GalleryFilter`; detail `albums/[album].astro` uses `C/AlbumGrid.astro`, lightbox reuses BaseLayout resident `~/scripts/fancybox-album` + `~/utils/fancybox.ts` (page 0 lines lightbox code) | Two page header comments + import actual check |
| F7 | M8-7 preconditions = **0**: `src/content.config.ts` is content contract v5, **no `category`**; no `/categories/` route | `grep category src/content.config.ts` = empty |
| F8 | M8-4: `t_e04840df` / `t_5f6ee1ca` / `t_dc2f7a8b` three todos, gate card `t_9079ba85` blocked | sqlite actual query |
| F9 | M6 exit visual matrix = 7 routes (home / article / archives / 404 / albums / culture / projects) × 3 viewports × 2 themes = 42 | `D-0151` |

---

## 2. M8 data contract v2 (M8-1 input)

### 2.0 Current Field Set (v1, verbatim from `src/types/entities.ts`)

- `Project`：`id / title / summary / status(active|maintained|archived) / started / ended? / role? / stack[] / highlights?[] / links?: EntityLink[] / updated`，`EntityLink = { label, href }`
- `Device`：`id / name / category(6 闭集) / status(in-use|backup|retired) / specs[] / note / since? / until? / links? / updated`
- `Skill`: `name / level(exploring|working|solid|deep) / since? / note?` (within `SkillGroup.items[]`)

### 2.1 Additive Field Final Table (optional only; default = legacy layout)

| Entities | Field | Shape / Constraints | Default Behavior |
|---|---|---|---|
| Project | `category?` | ASCII kebab slug `^[a-z0-9]+(-[a-z0-9]+)*$`, ≤24, **open set** (content classification; closed sets require type changes for every new item) | Do not render category chip; does not affect filtering (K2 zero-count does not render) |
| Project | `featured?` | `boolean` | `false`; same list `featured=true` > 3 items → **WARN** (does not fail) |
| Project | `coverImage?` | Internal `/images/projects/<slug>.<ext>` or `https://` absolute address; prohibit `data:` / relative paths | Adopt v1 no-cover layout |
| Project | `metrics?` | `{ label: LocalizedText; value: string; unit?: string }[]`, ≤6 items, `value` ≤12 characters | KPI block falls back to derived values for 'status / stack count / start year' (current M8-2 already does so) |
| Device | `model?` | `string` ≤48 | Use `name` |
| Device | `image?` | Same rules as `coverImage` | No-image layout |
| Device | `rating?` | `number` 1–5, allow 0.5 increments | Do not display rating |
| Device | `affiliateLink?` | `https://` absolute address; **cross-field**: if present, `affiliateDisclosure?` must exist | Not rendered |
| Device | `affiliateDisclosure?` | `LocalizedText` (page must be visible, compliant) | — |
| Device | `specPairs?` | `{ label: string; value: string }[]` ≤8 | `specs[]` continues rendering; both coexist → **WARN** "duplicate maintenance" |
| Device | `featured?` | `boolean` | `false` |
| Skill | `percent?` | `number` 0–100 (**display aid, does not replace `level` four tiers**) | Do not display progress bar |
| Skill | `years?` | `number` 0–60 | Fallback to `since` calculation (computed on page, not persisted to field) |
| Skill | `icon?` | Must match existing icon sprite id | Do not display icon |
| Skill | `highlight?` | `boolean` | `false` |
| Skill | `relatedProjects?` | `string[]`, element must be a real `Project.id` | Do not render association |
| Skill | `relatedArticles?` | `string[]`, element must be article slug; degrade to WARN when content repo unavailable | Do not render association |

**Two subtraction decisions (write into D-0160 to avoid re-disputes during implementation)**

1. **Do not add `Device.yearPurchased`**: `since` is 'start year-month `YYYY-MM`', year `since.slice(0,4)` can be computed on the fly. Adding field = dual source, will eventually diverge.
2. **`links` does not change shape**: plan §4's `links.github/demo/docs` is the object shape from new draft example; current is `links: EntityLink[]` (M8-2 three pages and e2e already in use). v2 only adds `EntityLink.kind?: "github" | "demo" | "docs" | "other"`, **does not introduce a second links shape**.

### Skip 2.2

- Do not replace entirely with `marx_s_blog_json.md` example JSON (D-0147 already declined).
- Do not replace `SkillLevel` four tiers with percentage; `percent` only for display aid.
- Do not modify `Album` (photo path is data, `getPicImageUrl` is calculated) or `MusicTrack` (`audio` gate only accepts http(s) absolute addresses, see D-0153 Route A).

### 2.3 `verify-entities` Upgrade Points (M8-1b acceptance checklist)

| Item | Content | Criterion |
|---|---|---|
| E2b | Optional field **present-only validation**: validate type/range/regex only if value exists; default does not error | Removing any optional field → still PASS |
| E2c | `ENTITY_CONTRACT_VERSION === 2` assertion; `--json` summary includes `contractVersion` | Version mismatch = FAIL |
| E9 | **Optional field negative self-test** (new `spec.optionalFields`, symmetric with `requiredFields`): automatically generate bad examples for "type error / enum out of bounds / regex mismatch / numeric overflow / cross-field contradiction (affiliateLink without disclosure, or both specPairs and specs missing)"; each must be judged stale | Missing one = FAIL; examples generated by gate, not hard-coded |
| E10 | **Reference integrity**: `Skill.relatedProjects ⊂ projects.id` (FAIL); `relatedArticles` validated when article content is available, otherwise WARN | Dangling id = FAIL |
| E11 | **`dropped = 0` hard assertion**: verify each of the three real data entities against `dropped === 0` in `--json` and report header | Any > 0 = FAIL |
| Maintain E7 | 180-day freshness only WARN (14 §7 rule 3), does not become FAIL due to v2 upgrade | Unchanged |

> One-time migration **not required**: all are optional, legacy entries pass as-is; new fields backfilled by M8-1c based on actual content (no fake data).

---

## 3. M8 visual baseline scope (avoid discovering need for re-run during finalization)

**Platforms**: macOS (local arm64) and Linux (official Playwright image) **each generate their own, no cross-impersonation**; same platform `maxDiffPixels: 0` (plan §6).

**Matrix**: reuse M6's `页 × 3 视口（375 / 768 / 1280）× 2 主题`.

| Page | Baseline status | M8 increment |
|---|---|---|
| `/`、`/article/<slug>/`、`/archives/`、`/404/`、`/albums/`、`/culture/`、`/projects/` | **Already in** M6 42 shots | Only re-render when M8 changes trigger pixel changes (M8-3 change albums → must re-render 6 album snapshots) |
| `/devices/`、`/skills/` | **Not included** (M6 exit not listed; M8-2 three pages only did page-level evidence) | +6 snapshots/platform (3 viewports × 2 themes) |
| `/friends/` | **Not included** | +6 cards/platform |
| `/categories/`、`/categories/<slug>/` | **No content, no generation** (`category?` all defaults) | 0 cards; if categories backfilled then +6/platform, ships with that page's cards |
| `/music/`、`/games/`、`/talks/`、`/donate/`、`/series/` | **Not in** M8 matrix (QA `M8-6/acceptance-standard.md` §4.1: games/talks/donate/series only minimal checks) | 0 cards |

**Total**: +18 cards/platform, +36 cards both platforms; `pages.visual` **42 → 60** (`ci.yml` 5 hard-coded of 42 fixed same batch, D-0151 precedent).
**Atoms**: `/design/components/*` atoms 72 cards unchanged (M8 no new core atoms, M8-6 3 components are C-layer).

---

## 4. M8-4 prior ruling: **BLOCKED** (unchanged)

- Audio source = **0** (repo/`dist/`/`~/Documents/WebSiteCode`/`~/Desktop/工作` has no mp3/m4a/ogg/flac/wav); `music.ts` all 4 entries lack `audio`, file header states M2 boundary "no self-hosted audio, no Meting integration".
- License = **0** (Xu Song commercial recording, no license text).
- CSP live test: same-origin `/__m80-probe.wav` → `loadedmetadata`, 0 `securitypolicyviolation` entries; cross-origin → `error 4` + `media-src` violation, console explicitly shows `media-src` falling back to `default-src`. CSP exists only as **meta** (`src/components/BaseHead/ContentSecurityPolicy.astro`), `public/_headers` has no CSP.
- **Conclusion**: Route A (same-origin self-hosted) needs zero CSP changes, only missing the PO providing the license file; Route B (cross-origin) needs PO approval of the exact origin. Until then M8-4 **no leaf cards created, no shell written** (the "hide safely without a source" shell was already rejected by D-0153). The three existing cards `t_e04840df` / `t_5f6ee1ca` / `t_dc2f7a8b` stay todo, unassigned.

---

## 5. Leaf card list (20 cards)

> Each: **≤4 source files / ≤300 lines / single session 30 min**; `max_runtime_seconds=1800`; 60% WIP commit, timeout `kanban_block(transient)` (D-0149 / D-0152). Verification split: worker runs only targeted build + this card's spec + this card's screenshots; `gates:all`, dual-platform baseline, and full perf run by operator/CI at batch end.

### 5.1 M8-1 entity schema v2 (platform, 3 cards, serial; total **1.0 person-day**)

| Card | Content | Source files | Acceptance | Budget |
|---|---|---|---|---|
| **M8-1a** | Contract v2 types + `validate` extension (present-only) | `src/types/entities.ts` | `ENTITY_CONTRACT_VERSION=2`; §2.1 all fields optional; `type-check` green; existing data `gates:entities` all PASS | 0.25 |
| **M8-1b** | Gate upgrade E2b/E2c/E9/E10/E11 | `scripts/gates/verify-entities.mjs`、`src/types/entities.ts`（`spec.optionalFields`） | §2.3 six items each re-runnable; negative samples generated by the gate; `--json` includes `contractVersion` and per-entity `dropped` | 0.25 |
| **M8-1c** | Real data backfill + contract docs | `src/data/entities/{projects,devices,skills}.ts`、`blog2.0/docs/schema/entities-v2.md` | Use only real content (no fabricated data); after backfill `dropped=0`; each entity has at least 1 entry using the new fields and appearing on the page | 0.5 |

Dependencies: 1a → 1b → 1c strictly serial (same file).
**Relation to M8-2**: M8-2 three pages done and not consuming new fields (F2), so **M8-1 is not on any completed page card's rework path**; its real consumers are M8-5 (`relatedProjects`) / M8-6 (page cards as needed) / M8-7. **Scope change**: M8-1 downgraded from "prerequisite of M8-2" to "parallel optional foundation" — M8-1 incomplete does not block M8-6 (consistent with D-0154).

### 5.2 M8-2 projects / gear / skills pages (**0 new cards**)

3 page cards done (`t_bedb46d0` / `t_ac163da2` / `t_0edb8cfb`). Two **existing** wrap-up cards left untouched, not reopened: `t_51851975` (blog-qa, gear page C-1 contract red), `t_9164a86f` (blog-fe, playwright preview `--force` false red + state-level pixel baseline). Milestone placeholder `t_f82ac920` pending operator closure.

### 5.3 M8-3 gallery / lightbox upgrade (fe, 3 cards; total **1.5 person-days**)

| Card | Content | Source files | Acceptance | Budget |
|---|---|---|---|---|
| **M8-3a** | Gallery index grid: desktop 3 columns / mobile 1 column (no masonry, see risk R3) | `src/styles/pages/albums.css`、`src/components/Gallery/AlbumCard.astro`、`src/components/Gallery/GalleryFilter.astro` | 375/768/1280 × 2 theme screenshots; filter/empty state no regression; `albums` 6 baselines re-refreshed | 0.5 |
| **M8-3b** | Gallery detail grid 3 columns + mobile single column, image aspect ratio locked | `src/components/C/AlbumGrid.astro`、`src/styles/pages/albums.css` | Same grid spec as index; 0 layout shift; 1 e2e test on this page | 0.5 |
| **M8-3c** | Lightbox: thumbnail nav bar + adjacent image preload (**no fancybox library changes**) | `src/utils/fancybox.ts`、`src/scripts/fancybox-album.ts`、`src/styles/pages/overlays.css` | Keyboard ←/→/Esc reachable; preload only prefetches ±1 and ≤2 concurrent; close releases immediately | 0.5 |

Deps: 3a → 3b → 3c (`albums.css` same-file serial). M8-3 **no dep on M8-1** (Album contract unchanged).

### 5.4 M8-4 global floating player (**0 new cards**)

See §4. Placeholder `t_b32701ae` stays todo; unblock condition = PO provides licensed audio (A) or approves cross-origin origin (B).

### 5.5 M8-5 friend links RSS + GitHub apply (fe + platform, 3 cards; total **1.5 person-days**)

> platform half**built** (F5), this milestone only fe + verification closure left; thus 3 person-days down to 1.5 (§7 accounting).

| Card | Content | Source files | Acceptance | Budget |
|---|---|---|---|---|
| **M8-5a** | Friend links page visual: friend card grid + friend circle article list | `src/pages/friends/index.astro`、`src/styles/pages/friends.css`、`src/components/UI/FriendCard.astro` | 12/13 breakpoints unchanged; empty/error states; `/friends/` 6 new baselines | 0.5 |
| **M8-5b** | Snapshot render + error state closure (reuse existing `friends-articles.json`, **no new fetching**) | `src/pages/friends/index.astro`、`src/data/adapters/friends.ts`、`scripts/verify-data.mjs` | Snapshot missing/expired → keep last-known-good and no empty shell render; `verify-data` add shape+freshness validation; 0 browser direct third-party | 0.5 |
| **M8-5c** | Apply dialog: steps + copy + open issue template (**fe holds no token, no auto-merge**) | Create `src/components/UI/FriendApply.astro`, `src/styles/pages/friends.css`, `src/scripts/overlay-sheets.ts` | Native dialog semantics; Esc/focus restore; copy failure has copy; links to `.github/ISSUE_TEMPLATE/friend-link.yml` | 0.5 |

Deps: 5a → 5b / 5c parallelizable (different files, need independent work dirs).

### 5.6 M8-6 six pages + mobile (**7 cards, frozen, no re-split**)

Per `27-m8-6-card-split.md` + `D-0154` / `D-0156`: `M8-6-0` foundation (1.5) + games 1.25 / culture 1.5 / essays 1.0 / sponsors 0.75 / series 0.75 / mobile page 1.0 = **7.75 person-days**; batch 1 4.0 uses full original budget, batch 2 3.75 needs PO top-up. **This card does not create these 7 cards** (operator creates per 27th §5.3); placeholder `t_3e96f36a` closed by operator.

### 5.7 M8-7 categories (platform + fe, 4 cards; total **1.75 person-days**)

| Card | Content | Source files | Acceptance | Budget |
|---|---|---|---|---|
| **M8-7a** | Content contract v6: `category?` | `src/content.config.ts`、`scripts/lint-frontmatter.mjs` | Reuse the kebab regex from `series` (≤24); default posts entirely unaffected; lint validates only when present | 0.5 |
| **M8-7b** | `/categories/` index (zh + en) | `src/pages/categories/index.astro`、`src/pages/en/categories/index.astro`、`src/styles/pages/tags.css` | 0 categories → **no route generated** (build-time check); >0 sorted by count; empty state renders no shell | 0.5 |
| **M8-7c** | `/categories/<slug>/` single page + sitemap | `src/pages/categories/[category].astro`, `src/pages/en/categories/[category].astro`, `src/utils/sitemap.ts` (or equivalent) | Unknown slug → 404; post card reuses the existing list component; sitemap includes only real categories | 0.5 |
| **M8-7d** | Entry and badge: optional nav entry + category badge on post pages | `src/config/ui.ts`, `src/components/Article/*` (badge position follows the existing badge component in DESIGN), `packages/ui` consumption points unchanged | No badge rendered without a category; `aria-current` correct; one e2e | 0.25 |

Dependencies: 7a → 7b/7c → 7d. **M8-7 is an optional card**: with `category?` all default, it counts as M8 not done; exit recorded as "not enabled".

---

## 6. Placeholder card replacement mapping

| Placeholder card | Fix |
|---|---|
| `t_c166bd51`（M8-1） | Kept as parent (M8-1a/b/c attach to it; M8-6 foundation also attaches to it, D-0154) |
| `t_f82ac920`（M8-2） | operator closed (3 page cards done) |
| `t_1971e0f8`（M8-3） | operator closed, replacement = M8-3a/b/c |
| `t_b32701ae`（M8-4） | **Keep as todo** (blocked gate, §4) |
| `t_58ba8fe6`（M8-5） | operator closed, replacement = M8-5a/b/c |
| `t_3e96f36a`（M8-6） | operator closed, replacement = the 7 cards in doc 27 (D-0154 already recorded) |
| `t_1641cae3`（M8-7） | operator closed, replacement = M8-7a/b/c/d |
| `t_9079ba85` (M8-0 audio gate) | Remains blocked; unblock conditions in D-0153 |

---

## 7. Budget and variance (honest accounting)

| Milestone | plan | This card | Diff | Source |
|---|---:|---:|---:|---|
| M8-1 | 2.0 | 1.0 | −1.0 | The additive contract (7 fields + 1 `kind?`) is mechanical work; the original estimate assumed "wholesale schema replacement" |
| M8-2 | 5.0 | 0 (delivered) | — | 3 page cards done; rework risk remains on the two existing closure cards |
| M8-3 | 2.0 | 1.5 | −0.5 | Lightbox reuses fancybox (0 lines of lightbox code on page), no library rewrite |
| M8-4 | 3–5 | 0（BLOCKED） | — | No audio source, D-0153 |
| M8-5 | 3.0 | 1.5 | −1.5 | Platform half-built (F5), only frontend + validation remain |
| M8-6 | 4.0 | 7.75 | +3.75 | FE measured 62 h; batch 2 needs PO addition (D-0154) |
| M8-7 | 2.0 | 1.75 | −0.25 | Index/single page reuse existing list component |
| **Total (excl. M8-4)** | **19–21** | **13.5**, incl. M8-4 upper bound **16.5–18.5** | | |

> Gap not closed by compressing acceptance: M8-3's 6 album baselines, M8-5's 6 `/friends/` baselines, M8-7's gate wiring all **kept in Yeka**; operator sign-off and full baselines per D-0149 recorded off-book.

---

## 8. Risks / Open

- **R1 · `/categories/` content dependency**: when `category?` all defaults, milestone equals not enabled, PO must decide whether to backfill 85 articles. No backfill → M8-7 delivers only contract and "no-generate" behavior.
- **R2 · M8-2 branch unmerged**: skill page reverted in `main` (`ef53ce2`), WIP in `m8-wip-20261110`; `main` current three pages not M8-2 final form. Merge affects M8-6 foundation card reuse and `/devices/` `/skills/` baselines (§3 already counted as "not included"). **This is one thing operator must decide before M8 sign-off**.
- **R3 · Mobile masonry**: plan §M8-3 says "mobile masonry", this card lands as **mobile single-column** (`grid` single-column + aspect lock), reason: masonry needs JS layout or `column-*` line-break, conflicts with "list page JS ≤28KB" and visual baseline stability. For true masonry, PO must add decision before M8-3a.
- **R4 · `relatedArticles` reference**: articles in private content repo, gate can only WARN, not FAIL — already stated in §2.3, don't treat as missed.
- **R5 · CI cost of baseline expansion**: 42 → 60 makes `pages.visual` run 18 more snapshots/platform per run (~+40% time). If CI time nears limit, D-0149's "run at batch end" still applies, must not change to sampling.
