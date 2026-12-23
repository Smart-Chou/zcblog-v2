# Content Inventory

- Gate: G1 input
- Date: 2026-10-29
- Data source: `~/Documents/WebSiteCode/zcblog-articles` (content repo)
- Reproducible: `python3 scripts/content_inventory.py ~/Documents/WebSiteCode/zcblog-articles --json docs/_data/content-inventory.json`
- Raw data: `docs/_data/content-inventory.json` (incl. per-article detail)

> The sole purpose of this document: **turn schema design from guesswork into numbers**. Any facts not written here must not be used as evidence in G2.

---

## 1. Scale

| Metrics | Values |
|---|---|
| Markdown files on disk | 89 |
| **Real articles (with pubDate)** | **86** |
| Files without frontmatter | **2** (two zero-byte empty files under `article/` subdirectory) |
| Asset files missing pubDate | 1 (`assets/coverimage/redmibook-…-cover-prompt.md`, has frontmatter but not an article) |
| Empty file | 2 (the two above, size 0, **not "duplicate copies"**) |
| Total body word count | 139,964 (Chinese characters + English words) |
| Median / p90 / max | 1,387 / 2,600 / 4,671 |
| Empty body | 2 (two 0-byte empty files above) |
| Draft | 1 |
| Paid article | 0 (`paid` only in the repository's `paid-demo-local.md`) |

**Conclusion**: content volume is small (140k characters); the build is not the bottleneck; **but schema changes require mechanically rewriting 86 files**, which quantifies R-07.

---

## 2. Time distribution (determines IA's actual shape)

| Year | Post count |
|---|---|
| 2020 | 6 |
| 2021 | 7 |
| 2022 | 2 |
| 2024 | 1 |
| 2026 | 70 |

**Conclusion**: the site's actual age is **one year**, not six years. The 16 posts from 2020–2024 are historical archives, mostly short notes (`php-random-picture` 61 characters, `reset-network` 360 characters, `vps-command` 571 characters).
→ IA design must distinguish "articles with real body content" from "command memos"; a single list page would show a three-line 2020 memo side by side with a 4,000-word long-form article.

---

## 3. Tag status (the most critical item)

| Metrics | Values |
|---|---|
| Total distinct tags (normalized) | **272** (basis: 85 published posts + `normalizeTag` uppercase merges; 86 posts including drafts = 278, raw-string basis 282. Difference = 4 case-merge groups + 6 tags only in draft posts) |
| Tags appearing only once | **211**（78%） |
| Tags per post | Average 5.8, max 6, almost every post has 6 |
| High-frequency tags (top 8, normalized) | self-hosting 37 · **DOCKER 31** · deploy 22 · ops 21 · productivity tools 10 · frontend 10 · troubleshooting 9 · blog 9 |

**Conclusion**: tags have degraded into a **keyword dump**, not a taxonomy. Fixed at 6 per post, clearly template-enforced.

- `category` it is not a question of "whether to add" but **the top ~20 high-frequency tags must be promoted to categories** (self-hosting/Docker/deploy/ops/frontend/troubleshooting/blog/HomeLab/Linux/VPS/NAS...).
- The new schema must allow **any count from 0–6**, not a fixed 6.
- **211 of 272 normalized tags are long-tail**; they are fine to keep as tags, but they **must never be used for navigation** — 'tag pages with only one post' are thin content. See `normalizeTag()` (`src/utils/article-stats.ts:38`) for the normalization criteria.

---

## 4. Frontmatter usage (exposes template noise)

| Field | Post count | Description |
|---|---|---|
| title / description / pubDate / tags | 86 | Required fields, all present |
| image | 83 | But **only 26 posts actually have a cover** (16 relative + 10 remote; 57 posts are `url: ""`) |
| summary | 74 | Functionally overlaps with description |
| sticky | 77 | **All are 0**, none pinned |
| upDate | 38 | 44% have an updated date |
| waline | 73 (**72 true + 1 false**, default true) | Migration does not touch; per-post override toggle |
| mermaid / mathjax / katex / plantuml / chart / markmap | For each key, 71–73 posts contain the key, **only 3 have true** | G2 merged into `features[]` (70 posts had only the key deleted) |
| `tabs` / `fancybox` / `reveal` | 0 | Not found in testing |
| draft | 4 | 1 real draft |
| lang | **0** | All unset → default to zh |
| paid | 0 | Zero usage |
| toc | 0 | All unset |
| One-off field | `category` 1; `type`/`palette`/`rendering`/`references` **all 0** (only appear as cover prompt material under `assets/`, not posts) |

**Conclusion 1**: frontmatter has **template bloat** — every post sets **6** render switches (plus waline = 7 booleans), nearly all are false in practice. New schema should be "do not persist defaults; write only overrides".

**Conclusion 2 (corrected)**: `lang` with all defaults only means **translations have not been written yet**, not that the bilingual mechanism is missing. Actual check: mechanism is fully in place — `<slug>-en.md` + `lang: en` → `/en/article/<slug>/` (`-en` suffix stripped at the routing layer), with unit test coverage (`src/utils/__tests__/article-url.test.ts`), and `.en.md` is explicitly disabled (Astro content layer drops dots, `foo.en` → `fooen`).
→ Therefore G2's contract is not "whether to support bilingual content", but **"whether V1 needs N English posts"**: keep the mechanism as-is; price translation work separately.

**Conclusion 3**: `summary` and `description` coexist with overlapping semantics; G2 must merge them or define a clear split.

---

## 5. Current image state (the biggest landmine of the migration)

| Location | Form | Quantity |
|---|---|---|
| Cover | No cover (empty string: 57 + missing field: 3) | **60 / 86（70%）** |
| Cover | Relative path `../../assets/` | 16 |
| Cover | Remote URL | 10 |
| Body text | Remote URLs, all pointing to `s3.marxchou.com` | **59** |
| Body text | Relative path `../../assets/` | 6 |
| Body text | Root path `/`, other forms | **0** (The 8 in the earlier count were placeholders in code blocks/inline code; `scripts/content_inventory.py` was changed to exclude code before counting) |

**Conclusion**:
- **70% of posts lack a cover** (57 empty strings + 3 missing the field), while OG cards, list pages, and RSS all depend on covers. This is content debt, not code debt, and must be tracked as a separate item.
- 16 + 6 = **22 relative paths** are hard-coded and "break on directory change" (`scripts/check-relative-assets.py` measured 22, including the HTML `<img>` form). **V1 leaves these paths unchanged** (D-0029) — the cost is one extra build-time dependency, the benefit is leaving 22 post bodies untouched; the safeguard becomes a build assertion (parse failure fails the build).
- Body image **59/65 (91%)** is already on its own `s3.marxchou.com`, which is a good asset; but confirm whether it is a custom domain for R2 and **whether that domain is hard-coded in a non-portable location**.
- The earlier report's '3 broken example images in `img.yourdomain.com`' **does not hold**: they are inside ```html code blocks, are tutorial examples, and do not render. C-05 closed.

---

## 6. SEO status

| Metrics | Values |
|---|---|
| Title exceeds 60 characters | 0 |
| No description | 3 (2 0-byte empty files + 1 cover prompt asset; **not an article**) |
| description < 60 chars | 12 |
| description > 160 chars | 0 |
| Average description length | 83 |

**Conclusion**: titles are healthy; descriptions run short (mean 83, ideal 120–160), and 12 posts under 60 will be truncated by search engines on their own.

---

## 7. Content debt checklist (actionable, add to G1 backlog)

| # | Debt | Quantity | Processing stage |
|---|---|---|---|
| C-01 | 2 zero-byte empty files under `article/` subdirectory | 2 | G2 Pre-execution cleanup (otherwise migration is rejected by target protection) |
| C-02 | Risk of asset files without frontmatter being picked up by glob | 1 | G4 add ignore rule |
| C-03 | No cover | 60 | G4 Use text cards + site default OG (no build-time generation) |
| C-04 | Relative path images | 22 occurrences | **No change** (D-0029: keep relative paths + build assertion; A3 pass threshold = 22 occurrences, all resolvable) |
| C-05 | `img.yourdomain.com` example broken images | **0 (off)** | Inside a ```html code block, a tutorial example, not rendered |
| C-06 | description too short | 12 (7 posts <20 chars) | G2 manual rewrite (no auto-truncation) |
| C-07 | Fixed 6-tag template enforced | 86 | G1 relax schema to 0..6 |
| C-08 | render toggle persisted | **6 keys**, each present in 71–73 posts, only 3 posts with true | G2 merged into `features[]` (70 posts had only the key deleted) |
| C-09 | `summary` never rendered | 74 | G4 renders as the article lead |
| C-10 | `/en/` has no English content | All | G4 mechanism retained, outputs empty set, must return 200 |
| C-11 | 2020–2024 short notes and long posts listed together | 16 | V1: not implemented (`kind` removed, D-0028); V2 driven by render position |

---

## 8. Not yet verified (do not use as evidence)

- Real backlinks and indexing status of old URLs (requires a Google Search Console export)
- Whether external links in content still return 200 (run a link check)
- `s3.marxchou.com` ownership, storage backend, and whether the domain can be changed
- Current Waline comment count and distribution by post
- Actual Astro build time for 86 posts (run a timed full build)
