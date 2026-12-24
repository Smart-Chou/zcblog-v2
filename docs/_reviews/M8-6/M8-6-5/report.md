# M8-6-5 · Series page visual redo + `.series-*` split out from `tags.css`

- Card: `t_713e1f8d` (M8-6 batch one · series)
- Spec: `docs/_reviews/M8-6/acceptance-standard.md` §2.5 (P5-01...P5-06) + §1 common items + §4 V-06
- Scope: `/series/` (`series_collections_1`), `/series/<slug>/` (move `_2`)
- Conclusion: **Phase a verified with 0 visual diffs; Phase b structure and assertions all green**. Series styles now have an independent source; `/tags/` and the series page no longer affect each other.

---

## 1. Phase a · Pure move (done first, verified separately)

### What changed in 1.1

| File | Action |
|---|---|
| `src/styles/pages/series.css` | **New**: `.series-hub` / `.series-detail` / `.series-list` / `.series-item` / `.series-link` / `.series-meta-line` / `.series-count` / `.series-latest` / `.series-posts` / `.series-step*` / focus ring / breakpoints — moved out **verbatim** from `tags.css` (zero changes to rule declarations) |
| `src/styles/pages/tags.css` | Only the moved section deleted (-135 lines), one pointer comment kept; no `.series-*` rules remain in the file (`grep -c '\.series-'` only matches that comment) |
| `src/pages/series/[...slug].astro` | import changed from `tags.css` to `series.css` |
| `src/pages/en/series/[...slug].astro` | Same as above |

Move points: `git show --stat b402664` → 4 files, +170 / −135.

### 1.2 Evidence of 0 visual diffs

Build: `astro build` (before split `dist-m865-before` / after split `dist-m865-after`), same content batch, same machine, `reducedMotion: reduce`, `deviceScaleFactor: 1`, `fullPage`.

Pixel-by-pixel comparison (`node .scratch-m865/pixel-diff.mjs`, per-channel comparison after sharp decode):

| Screenshots | size | Diff pixels | Diff ratio | Max channel diff |
|---|---|---|---|---|
| `tags__1440__light` | 1440×3435 | 0 | 0% | 0 |
| `tags__1440__dark` | 1440×3435 | 0 | 0% | 0 |
| `tags__390__light` | 390×10205 | 0 | 0% | 0 |
| `tags__390__dark` | 390×10205 | 0 | 0% | 0 |
| `tags_AI__1440__light` | 1440×1581 | 1231 | 0.0541% | 153 |
| `tags_AI__1440__dark` | 1440×1581 | 0 | 0% | 0 |
| `tags_AI__390__light` | 390×1506 | 0 | 0% | 0 |
| `tags_AI__390__dark` | 390×1506 | 0 | 0% | 0 |

7 of 8 pairs are **byte-identical**. The remaining pair's diff is located: bounding box `x604-677 × y530-1257` (a narrow vertical band), cropped comparison at `shots/tags-ai-diff-side-by-side.png` — the diff content is the **view count number** (left "— views." / right "443 views"), i.e., an async race in the client-side view count API; title/summary/spacing/colors/font rendering are fully identical. Not a style diff, and unrelated to this move (the other 7 pairs from the same screenshot batch prove the rendering pipeline is identical).

Raw data: `phase-a/pixel-diff.json`; comparison images: `phase-a/before-*.png` / `phase-a/after-*.png`.

### 1.3 Knock-on impact confirmation

`/tags/` and `/tags/AI/` both show 0 horizontal overflow at 1440/390 × light/dark and empty axe serious/moderate (same conclusion as before the split), showing tab styles are intact with no regressions after `.series-*` was moved out.

---

## 2. Phase b · Visual redo

### 2.1 Structure (all three structural pieces wired in)

| Location | Old | New |
|---|---|---|
| Index page header | `<header class="tags-hero">` borrows tab language | `PageHero`（`kicker` / `title` / `lede` / `meta` / `divider={false}` / `slug="series-hub"`） |
| Index section header | None (list follows directly after the page header) | `<section class="series-index" aria-labelledby="series-index-heading">` + `SectionHead` (title="All series", meta="N series total") |
| Detail page header | `<header class="tag-detail__hero">` + `.tag-detail__title/__lede/__back` | `PageHero` (`divider={false}`, default slot holds the back link `.series-back`) |
| Index list | `<ul class="series-list">` single-column divider rows | Card grid: `repeat(auto-fit, minmax(min(100%, 22rem), 1fr))`, two columns at 1440 / single column at 390·375 |

Zero series = zero routes: `getStaticPaths` still returns `[]`; **no** new empty/error state branches, and `DataState` was not introduced (this page has no empty-state form; fabricating a reachable empty shell would violate P5 and §5.5 anti-cheat). The `DataState` integration decision is recorded here for review.

### 2.2 D10 · Step numbers

`.series-step__marker`'s `color` changed from `--color-fg-link` to `--color-fg-muted` (the reason in the original comment, "use fg-link for small text", was superseded by D10: the index is positional information, not a link). Measured computed color:

- light `rgb(134, 107, 102)`、dark `rgb(140, 134, 122)`
- Visually, the ordinal is one step weaker than the title (`shots/series-detail__390__dark.png`), no longer competing with the title for visual weight.

### 2.3 Boundary compliance

- **0 new JS**: the three structural pieces + component changes are all `.astro` static output; `page-hero` / `section-head` have no script.
- **Data contract unchanged**: `collectSeries` / `seriesHref` / `seriesStepLabel` / `enrichPost` have no line changes; index entries remain "Name + Link + N posts total + Last updated".
- **`/tags/` untouched**: `tags.css` deletions only; `pages/tags/*` and `[locale]/tags.astro`: zero changes (the 0-diff screenshot from phase a is evidence).
- Size: `series.css` 194 lines (within the ≤300 ideal limit).

### 2.4 Selector contract (P5-01...P5-03 unchanged)

| ID | Assertion | Measured |
|---|---|---|
| P5-01 | `.series-hub` exactly 1; `ul.series-list[data-count=N]` | hub=1, `data-count="2"`, `.series-item`=2 (production content: hermes-agent, sing-box) |
| P5-02 | Each item includes name/link/`共 N 篇文章`/last updated | e2e assertions pass (fixture: 1 Astro Notes post, 2 Self Hosted posts, sorted by display name) |
| P5-03 | `.series-detail` exactly 1; `h1` exactly 1; `ol.series-posts[data-count]` | `data-count="3"`，h1=1 |

---

## 3. acceptance evidence

### 3.1 Build / Types / Gate

| Item | Results |
|---|---|
| targeted build (real content, `dist-m865-v2`) | **482 pages / Complete!** (`.scratch-m865-build-v2.log`), produced `series/index.html`, `series/hermes-agent/`, `series/sing-box/` |
| `tsc --noEmit` | **0 errors** |
| `gates:*` (run 10 scripts sequentially) | **10/10 PASS**（atoms / atom-docs / component-inventory / doc-drift / tokens / surface-tokens / entities / package-boundary / overlay / icon-sprite） |
| `pnpm series:e2e` (fixture build + `e2e/series.spec.ts`) | **15 passed (23.2s)**，exit 0 |

### 3.2 Layout / a11y (`shots/probe.json`, 24 page loads)

Matrix: `/series/`, `/series/hermes-agent/`, `/tags/`, `/tags/AI/` × 1440/390/375 × light/dark.

- **Horizontal overflow: 0** (every combination `document.scrollWidth ≤ clientWidth`, out-of-bounds element list empty)
- **axe (wcag2a/aa + wcag21a/aa + wcag22aa): moderate 0 / incomplete 0**; all `/series/` and `/series/<slug>/` combinations serious = 0
- Only serious hit: 2 nodes for `.pf-trigger-text` (Pagefind search trigger text) at 1440 **light** — see §5.2, **same hit in the pre-split-out build**, pre-existing site header issue, not introduced by this card
- Grid measurements: 1440 → `538px 538px 0px` (two columns, auto-fit empty tracks collapse); 390 → `355px`; 375 → `340px` (single column, no overflow)
- Header divider: `page-hero--divider` class does not exist (`divider={false}` takes effect)

### 3.3 Screenshot (`docs/_reviews/M8-6/M8-6-5/shots/`)

| File | Purpose |
|---|---|
| `series__1440__light/dark.png`、`series__390__light/dark.png`、`series__375__light/dark.png` | Index: 6 screenshots (1440/390/375 × light/dark) |
| `series-detail__1440__light/dark.png`、`series-detail__390__light/dark.png`、`series-detail__375__light/dark.png` | Detail: 6 screenshots |
| `tags__1440__light.png`、`tags-detail__1440__light.png` | Comparison (no cascade) |
| `tags-ai-diff-side-by-side.png` | Locator screenshot for the sole diff in Phase a (async view count) |
| `phase-a/before-*.png`、`phase-a/after-*.png`、`phase-a/pixel-diff.json` | Phase a before/after comparison and pixel-by-pixel data |

Mobile mockup (`_2`) passes: single-column index, single-column detail entry list, no horizontal overflow in `.series-step` grid, sequence number and title do not overlap — correspond to `series-detail__390__*` / `series-detail__375__*`. Entry collapse for >12 posts in a series is a design mockup requirement; this card leaves entry rendering unchanged (`SeriesPosts` only replaces the page header); current state matches M5-12; no regression introduced.

### 3.4 Visual baseline (§4 V-06 exemption)

Series pages are still not in PAGES: `pages.visual` fixture has 0 posts with `series`, baseline build does not produce `/series/`, and expanding the fixture would cause wholesale drift in the existing baseline. Per §4.5, this card uses V-06 evidence (screenshot + `series.spec.ts` all green); no new gated baseline.

---

## 4. Change list

```
src/styles/pages/series.css | Move in.series-* (phase a) + card grid/D10/return entry (phase b)
src/styles/pages/tags.css │ phase a only delete move segments
src/pages/series/[...slug].astro │ phase a change import
src/pages/en/series/[...slug].astro │ phase a change import
src/components/Series/SeriesHub.astro │ PageHero + SectionHead + card grid
src/components/Series/SeriesPosts.astro| PageHero（divider=false）+ .series-back
e2e/series.spec.ts │ index stats assertions updated with structure (2 places)
```

Repro:

```bash
# Phase a before/after comparison (two builds + pixel-by-pixel)
node .scratch-m865/pixel-diff.mjs
# Phase b evidence (requires first starting a static server pointed at the build directory)
node .scratch-m865/probe-b.mjs http://127.0.0.1:4403 docs/_reviews/M8-6/M8-6-5/shots
# Behavior regression
pnpm series:e2e && ./node_modules/.bin/tsc --noEmit
```

---

## 5. Deviations and known items (for review)

### 5.1 Index stats split → sync existing assertions

After rework, page header stats are split into 'page header = total posts, section header = series count' (avoid repeating the same string in both places). The old spec assertion `.series-hub .tags-meta` asserted both counts; that selector, along with `.tags-*`, was already not part of the series page in phase a. So change the 2 assertions in `e2e/series.spec.ts` to: `.page-hero__meta` contains '3 posts total', `.section-head__meta` contains '2 series total'. **Assertion data strength is not reduced** (series count and post count are still asserted); only the assertion target moved with the structure.

### 5.2 `.pf-trigger-text` contrast (existing, not part of this card)

At 1440 light, `color-contrast` serious, 2 nodes: `.pf-trigger-text`, `.nav-menu-btn-label` (text labels for the Pagefind trigger and menu button). The pre-split build (`dist-m865-before`) hit the same violation (`.scratch-m865/axe-before.log`) on `/tags/` and `/series/`, so it is an existing issue in the site header component and must be handled by the platform card or header card. This card does not change it (would affect site-wide visuals).

### 5.3 `/en/series/` returns 404 when there is no English series

Current production content has no English series posts → `/en/series/` is not generated; the language switcher points to it, and that target returns 404. This is a tension point between the existing routing policy (§2.5 '`/en/series/…` only when that series has en posts') and G-10; the 'language switcher creates no dead links' test case for `series.spec.ts` currently passes (only validates that href normalizes to `/en/series/`). This card leaves routing unchanged and only records this for §2.5 reviewers to decide whether to open a separate card (recommendation: when en has no series, degrade the switcher to non-clickable).

### 5.4 Color source for the back link

`.series-back` Only add layout properties (inline-flex / gap / align-self / min-block-size); text color is determined by the `standalone` variant of `Link` (scoped, 0,2,0): measured computed color `rgb(142, 42, 23)` (accent), while `--color-fg-muted` is `#866b66` — so the original `color: var(--color-fg-muted)` line was overridden and already inert. Thus, deleting that line + adding `align-self: flex-start` in the commit are both **rendering no-ops** (measured: before/after adding align-self, `.series-back` rect is identical `x=1178.23, y=234.80, 80.27×40`; parent `.page-hero__actions` is flex + `align-items: center`); the evidence screenshot still matches the post-commit code. Consistent with `/tags/<tag>/`'s `.tag-detail__back` behavior (same override); CSS comment already states this so future readers don't mistakenly assume muted here.

### 5.5 Visual appearance (for PO to decide; non-blocking)

At 1440, 2 series occupy only one row, with about half a screen of whitespace below the cards; card background `--color-bg-surface` has low contrast against the page background, and its boundary relies mainly on 1px `border-subtle` + `shadow-1`. This is the result of actual content volume + existing tokens, without inventing content or adding decoration to 'fill' the space. If the design calls for stronger card boundaries, handle it at the token layer (`--color-border-subtle` or add a new card shadow level), avoiding page-level hard-coded values.
