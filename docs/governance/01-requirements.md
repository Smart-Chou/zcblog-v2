# 01 · Requirements and Scope Freeze Order (G1) v3

- Gate: G1 requirements
- Date: 2026-10-30 (v3: Red Team Round 3/4 R3-01~R3-09, G4-01~G4-11 remediation)
- Basis: `content-inventory.md` (actual testing) + `docs/schema/article.schema.ts` **v4** (G2 kind removed)
- Scope: **V1 = equivalent replacement**, not a feature upgrade

---

## 0. Baseline definition (first determine the "current site")

Red Team I-09: Work tree in `feature/paid-reading` branch, `dist/` contains paid demo page in feed, but paid feature is not in V1. Without clarifying the "equivalent object," A4 "100% 200" always has two interpretations.

**Baseline = actual output of production domain `marxchou.com` (apex, no www; www 301 redirects to apex).**

Actual testing (2026-10-30):
- `https://marxchou.com/sitemap-0.xml` = **94 items** (85 articles + 4 `/en/` + 5 static pages: `/`, `/archives/`, `/douban/`, `/privacy-policy/`, `/services/`), snapshot stored in `docs/_data/prod-sitemap-20261030.xml`
- Local `feature/paid-reading` output is **96 items**, difference set is `/article/paid-demo-local/` and `/unlock/` — neither belongs to V1
- Production live (HTTP 200): `/tags/DOCKER/`, `/blog/2/`, `/archives/`, `/en/`, `/friends/`, `/donate/`, `/albums/`, `/talks/`, `/bangumi/`, `/tags/`, `/privacy-policy/`
- Production 404: `/unlock/`, `/about/`, `/tags/Docker/` (tag routes are **uppercase**, see D-0025)

Rules:
- Branch output **is not** baseline, `paid-demo-local.md` and `/unlock/` do not belong to V1
- Comparison set uses only **production snapshot** and **content repo-derived routes**, never reverse-engineered from local `dist/`
- Local `dist/` is only for self-checking during development

---

## 1. Three preliminary decisions

### 1.1 URL contract: V1 maintains 100% equivalent URLs to current site

| Current | V1 | Description |
|---|---|---|
| `/article/<slug>/` | Unchanged | slug = filename, no renaming |
| `/blog/<n>/` | Unchanged | Pagination parameters unchanged |
| `/tags/`、`/tags/<tag>/` | **All generated as usual, and all `noindex`** (current site behavior: `TagPostsContent.astro:32` for each tag page `noindex={true}`, sitemap does not contain any tag URLs) | **Identical to current site**; V1 does not change indexing strategy. 272 tag pages after normalization |
| `/archives/` | Unchanged | |
| `/albums/`、`/services/`、`/talks/`、`/douban/`、`/bangumi/`、`/friends/`、`/donate/`、`/privacy-policy/`、`/[custom]` | Unchanged (can degrade to empty state) | Production tests all return 200, **404 not allowed** |
| `/unlock/` | **Not included in V1** | Production site returns 404, only exists in unmerged paid branch |
| `/en/*` | Unchanged (continues to output, content is empty) | Mechanism unchanged, must return 200 |
| `/rss.xml`、`/atom.xml`、`/feed.json` | Unchanged | `<guid>` must match exactly |

**Inference: V1's 301 matrix is empty.** No URL changes means no traffic loss. Any "URL optimization" proposals for V1 are rejected.

> V1 previously stated "generate pages only for tags with ≥3 posts," directly conflicting with D-0011 (would produce 248 404s). Changed to "generate all + thin pages noindex" per D-0012.

### 1.2 Page hierarchy

| Level | Page | Criterion |
|---|---|---|
| **P0** | `/`、`/article/<slug>/`、`/blog/<n>/`、`/tags/`、`/tags/<tag>/`、`/archives/`、`/rss.xml`、`/atom.xml`、`/feed.json`、`/robots.txt`、`/sitemap*`、`/404` | Missing any one disqualifies from V1 |
| **P1** | Pagefind search, Waline comments, `/friends/`, `/donate/`, About | Can be added the next day, does not block launch |
| **P2 (Not in V1)** | `series` series pages, OG image build-time generation, timeline, Gallery refactor | Logged in V2 roadmap |

### 1.3 Feature freeze (explicitly not in V1)

- New content types (Project / Note / Gallery)
- New CMS backend, comment system replacement, search service replacement
- Multi-language **content** (mechanism stays, translation not done)
- Paid features merged to mainline (continue staying in `feature/paid-reading` branch)
- **OG image build-time generation** — consistent with P2, V1 not doing (v1's C-03 once wrote V1 does, already corrected)
- Visual redesign

---

## 2. Content debt handling (C-01~C-11, figures corrected per actual measurement)

| # | Debt | Quantity | V1 handling | Gate |
|---|---|---|---|---|
| C-01 | 2 zero-byte empty files under `article/` subdirectory | 2 | **G2 Delete before execution** (`rm -rf article/`; if not cleaned, migration script target protection will refuse execution; `--force` bypass prohibited) | G2 |
| C-02 | No frontmatter material files covered by glob | 1 | glob with ignore rules (exclude `assets/**`) | G4 |
| C-03 | No cover | **60** (57 empty strings + 3 missing fields) | **No manual patching, no generation**. Use text cards for lists; use a single default site OG image for social sharing. | G4 |
| C-04 | Relative path images | **22** (16 covers + 6 in-body) | **No change** (D-0029: V1 retains relative paths, guarded by build assertions; A3 pass line is "22 occurrences and all resolvable") | G2 |
| C-05 | `img.yourdomain.com` example broken images | 3 | Convert to inline code block text | G1 |
| C-06 | description too short (<60) | 12 (shortest 4 chars) | **Manual rewrite**. Do not use summary truncation — summary is hook-style long text, 5 posts exceed 200, truncation destroys semantics | G2 |
| C-07 | Fixed 6-tag template enforced | 86 | schema allow 0..6 | G1 |
| C-08 | render toggle persisted | **6 keys**, each key in 71–73 posts; **only 3 posts have true** | merge into `features[]`, only write true (70 posts only delete keys) | G2 |
| C-09 | `summary` never rendered | 74 | do not delete, V1 renders as lead | G4 |
| C-10 | `/en/` has no English content | All | mechanism retained, output empty set, must return 200 | G4 |
| C-11 | 2020–2024 short notes and long posts listed together | 16 | **V1 not done** (`kind` removed, D-0028); V2 reintroduce driven by render position | V2 |

**Total mechanical changes**: **78 / 86 posts** (dry-run measured, all are deleting legacy keys and merging render toggle); after `kind` removal no manual annotation needed. See `03-migration-plan.md` for details.

---

## 3. V1 acceptance criteria (all machine-verifiable)

| # | Standard | Verification method (copy-paste executable) | Pass threshold |
|---|---|---|---|
| A1 | Full article output | `find dist/article -name index.html \| wc -l` (artifact is directory format `article/<slug>/index.html`, `*.html` glob always 0) | = **85** (v2 repo 89 posts − 4 drafts); and `dist/article` must **not** contain `paid-demo-local` |
| A2 | No legacy fields remain | `python3 scripts/check-legacy-keys.py <内容仓>` (**do not use grep**: when written into Markdown table `\|` is escaped, direct copy searches literal `sticky\|mermaid` → hits 0 → false green); schema already `.strict()`, same issues cause build errors | 0 files + build 0 unknown-key errors |
| A3 | Relative path images **controllable** | `python3 scripts/check-relative-assets.py <内容仓> --verify <代码仓> --expect 22` (covers `![]()`, `<img src>`, frontmatter `url:`; `--verify` parses each target existence from `src/content/article/`, `--expect` asserts count) | **22/22 all parsable** (verified; add relative image → count mismatch fails) |
| A4 | URL sets equivalent | **Fixed checklist, generated by `scripts/build-url-manifest.py`** (not reverse-engineered from artifacts): <br>① Generate sitemap snapshot **94**<br>② Generate health-check fixed routes **9** (`/tags/`, `/friends/`, `/donate/`, `/albums/`, `/talks/`, `/bangumi/`, `/cookies/`, `/copyright/`, `/redirect/`)<br>③ `/en` Mirror **5** (friends/donate/albums/talks/bangumi)<br>④ Tag pages **272** (`normalizeTag` uppercase)<br>⑤ Pagination **11** (`/blog/1..10` + `/blog/` jump stubs)<br>⑥ Non-post endpoints **9**<br>Sum 400, `/en/` duplicate 1 → **Dedup 399**, see `docs/_data/url-manifest.txt`<br>⚠️ Health-check method: **New site can high-concurrency; existing site must serial (concurrency 1–2 + interval ≥1s + timeout 90s)**, otherwise rate-limited<br>⚠️ Judgment: **Only HTTP non-200 counts as failure**; `[网络]` list separately and retest (actual full 399 HTTP non-200 = 0, 125 timeouts retested 5/5 recovered 200) | In 399 **HTTP non-200 = 0** (2026-10-30 actual test, see `docs/_data/probe-20261030.md`) |
| A4c | 404 Page | `curl -o /dev/null -w '%{http_code}' https://<新站>/this-page-does-not-exist/` | **Must return 404** (cannot be a 200 soft 404), and render the 404 template |
| A5 | RSS must not break subscriptions | Comparison of production site `rss.xml` and new site `<guid>` collections (85 items, verified no paid-demo) | Exactly equal |
| A6 | Per-page JS size | Build artifact gzip stats (follows the static import chain, search page excluded) **(revised 2026-10-30: target ≤100KB unchanged; a regression-prevention gate added, see D-0051)** | ≤ 100KB (target); gate article 40 / list 28 / page 30 (tightened in D-0052) |
| A7 | First-screen performance | Lighthouse 12 **mobile preset**, datacenter route (hostdzire, D-0077), **fixed 5 pages**: `/`, `/article/self-hosted-git-platform-guide/`, `/blog/2/` (**median of 3 runs**, cover is a random image), `/tags/DOCKER/` (**uppercase**, `/tags/Docker/` is 404), `/archives/` | Gate (D-0077 sets the baseline, D-0095 adjusts the homepage): LCP ≤ **3.2 / 3.8 / 3.8 / 3.2 / 2.8s**, CLS ≤0.05, TBT ≤250ms; target (M2): mobile LCP ≤2.0s; final criterion: field CrUX p75 LCP ≤2.5s (D-0044) |
| A8 | Accessibility | axe-core scan of the same 5 pages | critical + serious = 0 |
| A9 | Internal link integrity | `pnpm links` | 0 broken |
| A10 | Build time | `/usr/bin/time -p pnpm exec astro build` | **≤ 2 minutes** (baseline measured 62.97s, 411 pages) |
| **A11** | **Full schema compatibility** (the core work of G1) | `pnpm exec astro sync` + `pnpm exec astro build` (content uses 89 posts from the v2 repo; schema uses `docs/schema/article.schema.ts`) | 0 schema errors (unknown keys also error under `.strict()`); **all 89 posts pass validation** — 2026-10-30 live run on scratch: `astro sync` = `Synced content` |
| A12 | Tag pages equivalent to the current site | `find dist/tags -mindepth 1 -maxdepth 1 -type d \| wc -l`; `grep -o '<loc>[^<]*</loc>' dist/sitemap-0.xml \| grep -c '/tags/'`; sample 3 pages `grep -c noindex`<br>**Precondition**: can only run on a V1 build without the paid demo merged | Directory count = **272**; the current working tree with the paid demo is 274 (2 extra tags). Tag URLs in sitemap = **0**; spot check 3/3 contains noindex |
| A13 | features rendering equivalence | Only **3 posts** site-wide have features; samples below (attribution per actual frontmatter): <br>`beszel-server-monitoring-guide` = mermaid<br>`expressive-code` = mermaid + mathjax<br>`blog-feature-demo` = **all 6 types enabled** (mermaid + mathjax + katex + plantuml + chart + markmap) | All 6 component types above render correctly on the 3/3 page |
| A14 | ~~kind annotation quality~~ | **Voided**: the `kind` field was removed in G2 (D-0028, measured 78% guide + no consumers in V1) | — |
| A15 | Rollback RTO | Traffic cutover drill: roll back to the previous version | ≤ 30 minutes |

> A4 / A5 are two "irreversible error" rules: run once the day before traffic cutover, and once more on the day itself.
> A11 is the core criterion added by the Red Team this time—**without it, the contract could pass all green despite 74 level-incompatible items**.

---

## 4. G1 acceptance criteria

- [x] Content status table persisted (86 items, 10 metrics)
- [x] schema contract persisted **v4** (`docs/schema/article.schema.ts`)
- [x] Migration mapping table by field count (sticky 77 / 6 render keys at 71–73 each including keys, only 3 with true / cover empty string 57 / relative 16 / desc<60 12 / summary> 200 5)
- [x] URL contract frozen (V1 equivalent replacement, 301 is an empty table) + baseline definition (production domain)
- [x] Page levels P0/P1/P2 clarified and consistent with C-03 metrics
- [x] All 11 content debt items have disposal and ownership gates
- [x] 15 acceptance criteria, all machine-verifiable (including A11 schema compatibility)
- [x] Red Team review: **REQUEST_CHANGES for rounds 1–4, PASS for round 5** (2026-10-30); see `docs/_reviews/G1-round1..5.md` for ledger, 9 remaining remarks cleared (see D-0027)

## 5. Deferred items carried over to G2

1. **Image reference strategy**: V1 is set to "keep relative paths + build assertion" (D-0029), pending G4 assertion implementation.
2. **`kind` annotation scheme**: **Cancelled**—field removed in G2 (D-0028).
3. **Current site performance baseline**: G2 captures production site LCP / CLS / JS size on day one as a baseline for M2 to be "faster than now" (Red Team M-03).

> Production URL list snapshot **completed** (`docs/_data/prod-sitemap-20261030.xml`, 94 items, identical to live collection), no longer deferred.
