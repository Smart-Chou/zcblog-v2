# M5-12 · N-1a series schema, index, and list pages

- Card: `t_46b4923a` (depends on M5-11; downstream M5-13 = N-1b article series navigation + content backfill)
- Decision: **D-0145** (content contract v4 → v5)
- Branch: `main` of `zcblog-v2`; see card metadata for commit
- Conclusion: **PASS**. Sites with zero series do not produce any `/series/` routes (demo still has 118 pages), while sites with series generate them automatically.
  Index page + directory page; e2e assertions cover sorting, hreflang, language switching, and 390w layout.

## 1. Content contract (v5)

| Field | Type | Rules | When not written |
| --- | --- | --- | --- |
| `series` | `string?` | URL slug：`^[a-z0-9]+(-[a-z0-9]+)*$`，≤48 | Does not belong to any series |
| `seriesOrder` | `number?` | int `0..999`, ascending within series | Placed after numbered articles, then sorted by pubDate ascending |

- **`series` is the slug, not the display name**: `/series/<slug>/` does not use encodeURI, so case/spaces won't split into two routes;
  Display name is derived from `seriesNameOf()` (`self-hosted` → `Self Hosted`). Therefore, there is no third field,
  nor a site-level "series registry" — fewer fields make backfilling 89 articles less error-prone.
- Three-tier fallback sorting: `seriesOrder` → `pubDate` ascending → `slug` lexicographical. Duplicate numbering won't break the build, and order remains reproducible.
- Articles with `draft: true` do not enter series (not counted, not sorted, does not affect "recent updates").
- Content repo frontmatter **unchanged** (backfill belongs to M5-13, boundary is clear).

## 2. Routing

| Path | Generation conditions |
| --- | --- |
| `/series/` | zh has ≥1 series |
| `/series/<slug>/` | The series has ≥1 non-draft article in zh |
| `/en/series/`、`/en/series/<slug>/` | Same, judged independently by English articles |

- Use **rest param routing** `src/pages/series/[...slug].astro` (en likewise): when `getStaticPaths` returns `[]`
  Generates neither index nor TOC. Static `index.astro` always produces a page regardless—that's the 'empty shell'.
- Index page lists only series **with articles** (`collectSeries` starts from collection, naturally no empty groups), sorted by display name lexicographically.
- TOC page sorted by `seriesOrder`, cards reuse list page `TagsPostCard`, two-digit STEP numbers (`01`) above cards,
  Aligned with card left edge (column layout would indent cards one level vs header, creating jagged edges, rejected).
- hreflang: `BaseLayout` adds `noZhAlternate` (symmetrical with existing `noEnAlternate`). zh-only series not output
  `hreflang="en"`, en-only series not output `hreflang="zh"`, `x-default` points to self.
- Language switcher: check build-time collection first → if counterpart has same-named series go direct, else fall to counterpart series index, else back to homepage.
- `series` removed from `scripts/gates/check-legacy-keys.py`'s LEGACY collection (otherwise backfilled content would be flagged as legacy keys).

## 3. Acceptance comparison

| Acceptance item | Results | Evidence |
| --- | --- | --- |
| 1. No series: zero empty shells, zero routing errors | **PASS** | Real content build (474 pages) `dist/series` absent; demo build `dist/series` absent; `/series/not-a-real-series/` 404 |
| 2. Index lists only series with articles; list sorted by `seriesOrder` | **PASS** | e2e 'index 2 series' + 'TOC order 01→02'; fixture article 1 has later pubDate but ranks 1 |
| 3. Add ≥2 e2e tests | **PASS (10 cases)** | `e2e/series.spec.ts`: index / TOC sort / single-article series / no series no render / 404 / en isolation / hreflang / switcher / 390 layout ×2 |
| 4. `create-site --overlay apps/demo --build` 118 pages | **PASS** | `RESULT PASS out=/tmp/zcd-m512c html=118 … layers=theme:506/…` |
| 5. `gates:all` PASS, `unclassified=0`, perf 0 over budget | **PASS** | See §4 |

Additional (not in card but affected contracts): `verify-build` all green (85 articles / 89 content pieces), `verify-i18n` 8/8 PASS,
`astro check` 0 errors / 0 warnings / 6 hints (matches baseline), `tsc --noEmit` exit 0, prettier `--check .` passes.

## 4. Gate readings (local, final code)

```
verify-atoms              18/18 PASS
verify-atom-docs          8/8 PASS
verify-component-inventory RESULT PASS atoms=12 ui=23 page-organisms=11 layout=1 dup=0 total=47
verify-doc-drift RESULT PASS mismatch=0 docs=12 contrast-lines=49
check-tokens              10/10 PASS
verify-surface-tokens     RESULT PASS pages_hits=2(legacy frozen, new=0) new_hits=0 baseline=41/84
verify-entities exit 0 (warning non-blocking)
verify-package-boundary   RESULT PASS packages=3 violations=0 theme_version=2.1.2
verify-overlay            RESULT PASS classified=1257 unclassified=0 theme=821 overlay=302 exclude=134
verify-icon-sprite        8/8 PASS
```

Performance budget (`scripts/gates/perf-budget.py dist`, 746 pages, **0 pages over budget**):

| Type | Page count | HTML p95 | JS p95 | CSS p95 | Gate h/j/c | Tightest headroom |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| article | 85 | 148.4 KB | 38.6 KB | 34.0 KB | 215/40/45 | +0.9 KB (2.2%) |
| list | 286 | 59.4 KB | 24.5 KB | 27.7 KB | 105/28/40 | +2.8 KB (10.0%) |
| page | 375 | 54.2 KB | 24.5 KB | 29.2 KB | 105/30/40 | +0.3 KB (1.0%) |

- JS p95 matches M5-10's 38.6 KB cap: series pages **zero client JS** (pure static links + SSR switcher logic).
- Series pages are `page` type, with HTML size comparable to donate; no new `<script>` added to index/directory.

## 5. e2e design: why use fixed fixtures

The content repo currently has 0 posts writing `series` (backfilling is M5-13), so the actual build contains no `/series/` routes —
e2e cannot assert this. The solution shares the same origin as the M5-11 page visual baseline:

- `e2e/fixtures/series/content/article/` (5 posts, 4 with series) as fixed content;
- `node scripts/series/build-e2e-fixture.mjs` using `CONTENT_ARTICLE_BASE` + non-existent `ARTICLE_REPO_PATH`
  Build a dist (`upDate` is required to prevent build time from entering the DOM);
- `pnpm series:e2e` = build fixture + `playwright test e2e/series.spec.ts`, tested with **10 passed**.

The fixture deliberately constructs three control groups: `seriesOrder=1` but with a later pubDate (proving sorting relies on numbering),
a second series without `seriesOrder` (proving default fallback), and posts without `series` (proving "no series = no render").

## 6. Visual review

Screenshots: `~/.hermes/cache/scratch/zcblog-m5-12-shots/` (hub / detail / detail-en × light/dark × 1440/390).

- Initial visual review identified two real defects, now fixed:
  1. `最近更新` stuck to date (Astro stripped template newline whitespace) → changed `.series-latest` to inline-flex + gap;
     Added `/` separator between count and date (consistent with `.tags-meta` language).
  2. STEP sequence was originally in an independent left column: card left edge was indented one level relative to header, causing a jagged page layout → changed to top-aligned single column.
- Contrast calculation (node pure function): `accent-solid` on paper-colored `#faf7f2` is only **4.36** (small text fails),
  Changed STEP sequence to `--color-fg-link` (bright accent-600 = **5.89**; dark accent-400 on `#1a1c22` = **4.72**).
- DOM probe: three viewports `scrollWidth ≤ clientWidth` (390 wide, no horizontal overflow), page contains exactly 1 `h1`.
- The visual model's judgment of "contrast approx 3.6" differs from actual measurement (due to screenshot compression + eye-balling); rely on token calculation;
  The judgment of "misaligned sequence position" matches the DOM and has been corrected accordingly.

## 7. Changed files

New:

- `src/utils/series.ts` (aggregation/sorting/display name/URL, pure function)
- `src/utils/__tests__/series.test.ts` (16 unit tests)
- `src/components/Series/SeriesHub.astro`, `src/components/Series/SeriesPosts.astro` (page body, not the `Pages/` organism — see below)
- `src/pages/series/[...slug].astro`、`src/pages/en/series/[...slug].astro`
- `e2e/series.spec.ts`、`e2e/fixtures/series/content/article/*.md`（5）
- `scripts/series/build-e2e-fixture.mjs`

Changes:

- `src/content.config.ts` (v5 field)
- `src/layouts/BaseLayout.astro`、`src/components/BaseHead/{BaseHead,SeoLinks}.astro`（`noZhAlternate`）
- `src/components/Layout/LanguageSwitcher.astro` (series page navigation rules)
- `src/data/i18n/{zh,en}.json` (`series.*` 11 keys)
- `src/styles/pages/tags.css` (series page shared header language + `.series-*`)
- `scripts/gates/check-legacy-keys.py` (moved out of `series`)
- `package.json`（`series:build:e2e` / `series:e2e`）

`site.manifest.json` **unchanged**: all new files fall within existing T rules (`src/**`, `e2e/**`, `scripts/**`),
After commit, `git ls-files` counts toward T, `unclassified=0` (lesson from D-0144: `git add` first, then run the gate).
Docs fall under X rules (`docs/_reviews/**`) or repos outside the theme (`blog2.0/docs`).

## 8. Boundaries and legacy items

- **Unchanged** content repo frontmatter (including `zcblog-articles`): backfill is an acceptance item for M5-13.
- No navigation entry added: `src/config/ui.ts` is a site overlay (O); nav items are decided by the site owner; the article-page series navigation in M5-13
  will turn `/series/` into a reachable entry (the current series page is an orphan absent inbound article links, which is exactly why M5-13 exists).
- Did not touch npm registry（ read-only window until 2026-11-10 12:18 CST).
- Components placed in `src/components/Series/` rather than `src/components/Pages/`: `Pages/*` is P9's "page-organism debt"
  denominator (frozen at 11, decrease-only), while these two components only carry the series page's two views and, like `Index/*`, are section components.
  If they are later to be counted into the P9 denominator, a separate decision should adjust the criteria.
