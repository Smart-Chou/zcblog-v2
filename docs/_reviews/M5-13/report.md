# M5-13 · N-1b article series navigation and content backfill

- Card: `t_3943016c` (depends on M5-12 = N-1a; WIP=1)
- Decision: **D-0146** (article-page series navigation form + backfill strategy)
- Branch: `main` of `zcblog-v2`; see card metadata for commit
- Conclusion: **PASS**. Article pages with `series` show "series name + table of contents (current post highlighted) + prev/next",
  articles without `series` have **zero DOM**; the content repo backfilled 2 tutorial series totaling 6 posts; in the real build (477 pages)
  `/series/` and both table-of-contents pages were generated; JS delta **0**; article HTML p95/worst unchanged.

## 1. Article-page series navigation (`src/components/Series/SeriesNav.astro`)

Structure (fully server-rendered, **zero client-side JS**):

```
<nav class="series-nav" data-series="sing-box" aria-label="系列导航 · Sing Box">
  ├ head Series · Column / Sing Box (→ /series/sing-box/) / Part 03 / 03
  ├ ol.list <li> 01 Title... 02 Title... 03 Title (aria-current="page", not clickable)
  └ pager Series prev / Series next (adjacent by seriesOrder, first/last show only one side)
```

- **Mount point**: in `MarkdownLayout.astro`, directly adjacent to `<PostFooter>`, `.post-footer + .series-nav`
  are directly adjacent siblings (e2e asserts "no empty wrapper element" on this basis). Positioned after tags/copyright and before the share bar —
  Readers finish the body and sources section, follow the series map to the next post, no need to scroll back to top.
- **Zero series zero DOM**: whether to render is decided by the layout layer — `frontmatter.series ? seriesContextOf(...) : null`,
  When falsy, even the aggregation function doesn't run; Astro outputs no `.series-nav` / wrapper `div` (compare 'post-render `hidden`').
- **Sorting in only one place**: `seriesContextOf(posts, id)` (`src/utils/series.ts` added) internal call
  `collectSeries` — same grouping and sorting as `/series/<slug>/` index page (seriesOrder → pubDate → slug),
  The post page's 'next' can't be inconsistent with the index page's next card.
- **Boundaries**: first post `prev=null`, last post `next=null`, single-post series both sides null → entire `.series-nav__pager`
  No output; current post is `<span aria-current="page">` (not a self-link).
- **i18n**: `series.navAria / progress / prevInSeries / nextInSeries` Chinese-English bilingual parity
  (`verify-i18n` 8/8 PASS). Progress uses `seriesTotalLabel()` zero-padding, avoiding half-baked padding like '03 / 3'.
- **Style**: `src/styles/pages/article.css` adds `.series-nav*` (consumes only tokens, 0 hex).
  Deliberately **no background fill** — `--color-fg-muted` on `--color-bg-sunken` only 4.41 (light) / 4.24 (dark),
  12px small text fails AA (same pitfall as `.share-label`); changed to whitespace + thin top/bottom lines, all text sits on surface.
  （muted 4.87/4.71，accent 6.04/4.72）。
- **Does not alter body rendering**: only adds a navigation block outside the body; `data-fancybox-off`, ToC, share, adjacent post navigation all untouched.

## 2. Content backfill (idempotent · dry-run first)

Tool: `scripts/series/backfill-series.mjs` + edit plan `scripts/series/series-map.json`.

Four rules: default dry-run (`--apply` to write) / already written and consistent = `noop` / existing value inconsistent = `conflict` report only
No overwrite (process exits 1) / only insert `series` + `seriesOrder` two lines (inserted after `upDate`, body and other key order unchanged).

| Series | `series` | slug → order |
| --- | --- | --- |
| sing-box trilogy | `sing-box` | `debian-sing-box-proxy-pitfalls` 1 / `sing-box-client-multi-node-config` 2 / `sing-box-docker-deploy` 3 |
| Hermes Agent hands-on | `hermes-agent` | `hermes-agent-memory-optimization` 1 / `hermes-memory-cleanup-backup` 2 / `hermes-agent-supabase-security-fix` 3 |

- Order follows **publish order** (also reading order), not arbitrary numbering; both groups' titles/subtitles already encode the sequential relationship.
- Idempotence proof: after `--apply` immediate full second dry-run → `add=0 noop=6`; script bakes in 'recompute after write must be noop'.
- Conflict proof: rename fixture article to planned filename and run → `conflict`, file md5 unchanged, exit 1.
- Write scope: content repo `~/Documents/WebSiteCode/zcblog-articles` (source, 6 files `M`) and local `src/content/article`
  (gitignore build copy, also 6 files). **Content repo not committed per user-defined boundary**, see §6.
- Only backfilled two 'confirmed tutorial series'; affine / rustdesk / VPS init candidates untouched — those need editorial judgment,
  belongs to next content cycle, not included in this card.

## 3. Acceptance comparison

| Acceptance item | Results | Evidence |
| --- | --- | --- |
| 1. Series renders nav, no-series zero empty shell | **PASS** | Real build `dist/article/sing-box-docker-deploy/` has 1 `.series-nav`; `bitwarden` etc no-series pages `grep -c series-nav` = 0; e2e 'zero DOM' test assertions `.series-nav` / `[data-series]` both 0 |
| 2. Prev/next boundaries correct, order stable, TOC links reachable | **PASS** | e2e three states: first only 'next', last only 'prev', single-post series no pagination; TOC order = `seriesOrder` (fixture first post pubDate actually later); click series name actually jumps to `/series/self-hosted/` (swup path) |
| 3. Add ≥2 e2e tests | **PASS (5 items)** | `e2e/series.spec.ts` §5: first / last / single-post series / no-series zero DOM / English tags; suite 15 passed |
| 4. article HTML worst ≤215KB, p95 not exceeded; JS +0 | **PASS** | See §4: p95 148.4KB, worst 185.3KB (both match M5-10 acceptance values), nav block 1.45–1.76KB; JS p95 38.6KB unchanged |
| 5. `gates:all` PASS, `unclassified=0`, demo 118 pages no regression | **PASS** | See §4 |

## 4. Gate and budget readings (local, final code)

```
verify-atoms              18/18 PASS
verify-atom-docs          8/8 PASS
verify-component-inventory RESULT PASS atoms=12 ui=23 page-organisms=11 layout=1 dup=0 total=47
verify-doc-drift RESULT PASS mismatch=0 docs=12 contrast-lines=49
check-tokens              10/10 PASS
verify-surface-tokens     RESULT PASS pages_hits=2(legacy frozen, new=0) new_hits=0 baseline=41/84
verify-entities           exit 0
verify-package-boundary   RESULT PASS packages=3 violations=0 theme_version=2.1.2
verify-overlay            RESULT PASS classified=1261 unclassified=0 theme=824 overlay=302 exclude=135
verify-icon-sprite        8/8 PASS
```

Performance budget (`scripts/gates/perf-budget.py dist`, 749 pages, **0 pages over budget**):

| Type | Page count | HTML p95 | JS p95 | CSS p95 | Gate h/j/c | Tightest headroom |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| article | 85 | 148.4 KB | 38.6 KB | 34.4 KB | 215/40/45 | +0.9 KB (2.2%) |
| list | 286 | 59.4 KB | 24.5 KB | 27.7 KB | 105/28/40 | +2.8 KB (10.0%) |
| page | 378 | 54.2 KB | 24.5 KB | 29.2 KB | 105/30/40 | +0.3 KB (1.0%) |

- **JS increment 0**: `<script>` added none (pure static `<nav>` + `<ol>`, no collapse interaction).
- article HTML: p95 148.4KB, worst 185.3KB (`article/expressive-code/`) **exactly match** M5-10 acceptance values
  (series article increment masked by p95/max: nav block measured 1.45–1.76KB/page).
  Largest series article `sing-box-docker-deploy` = 176.3KB, still within budget.
- CSS p95 34.0 → 34.4KB (+0.4, threshold 45): `article.css` added ~190 lines `.series-nav*`, single site-wide copy.

Other: real build **477 pages** (474 at M5-12, +3 = `/series/` + `/series/sing-box/` + `/series/hermes-agent/`;
English no series, `/en/series/` does not generate); `verify-build` all green (85 articles / 89 content pieces);
demo `RESULT PASS html=118 layers=theme:509/baseline:28/shim:13/overlay:9`；
`astro check` 0 errors / 0 warnings / 6 hints (baseline unchanged); `tsc --noEmit` 0; prettier `--check .` passed;
Unit tests 14 files / **163 tests** (+8: `seriesContextOf` 7, `seriesTotalLabel` 1).

## 5. e2e design

`e2e/series.spec.ts` Added `文章页系列导航` description blocks (reusing M5-12 for 5 items, no new files):

1. **First item**: `.post-footer + .series-nav` Adjacent, `data-series`, progress "Item 01 / 02", and Table of Contents.
   (marker 01/02, current item `aria-current="page"`, current item has no clickable href), first item has no `prev`,
   `next` points to `/article/series-step-two/`, final **actual click** on series name uses swup to `/series/self-hosted/` and asserts Table of Contents page is visible.
2. **Last item**: "Item 02 / 02", current item `data-position="02"`, has `prev` but no `next`.
3. **Single-item series**: Table of Contents has 1 item, which is the current item, `.series-nav__pager` has 0 (not an empty div).
4. **No series**: `.series-nav` / `[data-series]` / Adjacent empty shells are all 0, body `.article-content h2` renders normally.
5. **English pages**: `Part 01 of 01`, series chain to `/en/series/self-hosted/`, no pagination area.

Cooldown note: preview cold start first jump is slow; series TOC click `waitForURL` / visibility assertion explicitly set to 15s
(default 5s occasionally times out locally, causing "link reachable" to fail). Tested `pnpm series:e2e` = **15 passed**.

## 6. Boundaries and legacy items

- Content repo (`Smart-Chou/zcblog-articles`) 6 files modified but **not committed / not pushed** —
  User-defined boundary is "do not commit website content repo". Implementation order: manual review of these 6 2-line diffs → commit and push →
  next deploy.yml build will produce `/series/`. Production site will not show series pages before then.
- Local `src/content/article` is a gitignore build copy, synced with the same 6 fields, affecting only local builds.
- Audit found two **existing** (unrelated to this card, unfixed) article page issues, logged for reference:
  1. Inline `code` / link contrast in body blockquote is 4.38 / 3.97 (axe serious ×10, all in body blockquotes,
     article pages are not within the 5-page axe baseline of A8);
  2. At 390 width, `sing-box-docker-deploy` has 36px horizontal overflow, caused by a long inline token in the body
     (`~/Library/Application Support/`); removing `.series-nav` leaves `scrollWidth` unchanged (426),
     proving it is unrelated to this change.
- Not implemented (explicitly out of scope for this card): navbar series entry, series RSS, series OG image, backfilling other candidate series like affine/rustdesk.

## 7. Visual review

Screenshots: `~/.hermes/cache/scratch/zcblog-m5-13-shots/` (article-series light/dark × 1440, 390 + no-series comparison).
Probes (DOM, not visual): nav visible dimensions 780×365 (1440) / 317×418 (390), `afterFooter=post-footer`,
no-series page `seriesNav:false`.
