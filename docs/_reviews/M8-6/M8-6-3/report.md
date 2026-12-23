# M8-6-3 · Essay page visual redesign: two-column sticky + time flow + empty/error states

- Card: `t_93530457` (batch one · essay `/talks/`)
- Spec: `docs/_reviews/M8-6/acceptance-standard.md` §2.3 **P3-01...P3-07** + §1 G-01...G-24
- Design: `marx_s_blog_talks_blinko_1` (1440 two-column) / `marx_s_blog_talks_blinko_2` (mobile single-column)
- Commit: `045dbad` feat(m8-6-3) + commit containing this report

## 1. What changed

| File | Changes |
|---|---|
| `src/components/Pages/TalksContent.astro` | Restructured: `PageHero` + two-column `talks-layout` + `SectionHead` ×2 + `DataState` ×2 + `Tag` topic cloud + `<ol>` timeline |
| `src/styles/pages/talks.css` | Rewrite: two-column grid / sticky / top horizontal scroll / date column semantic token composition / EssayItem paper-like language / zeroed out reduced-motion |
| `e2e/pages-talks-donate.spec.ts` | Added five tests for P3-01...P3-07 + one essay move (375/390); fixed two old assertions; added 375px screenshots |
| `src/pages/talks/index.astro` | Unchanged (wrapper layer is already at its thinnest form) |

### Structure (DOM contract)

```
article.talks[data-talks-status][data-talks-total][aria-labelledby=talks-title]
├─ header.page-hero ← PageHero (kicker / h1.talks-title#talks-title / lede / meta chips / source link slot)
└─ div.talks-layout(.talks-layout--two-col)
   ├─ aside.talks-filters[aria-labelledby=talks-topics-title] ← only ok and tags>0
   │ ├─.section-head (topics · sorted by occurrence)
   │  └─ ul.talks-topics > li.talks-topic > span.tag.tag--neutral.tag--sm
   └─ section.talks-main[aria-labelledby=talks-timeline-title]
      ├─.section-head (timeline · newest on top)
      ├─ [ok]    div.talks-track > span.talks-rail + ol.talks-timeline > li.talks-entry
      │ ─── (li: time date col + EssayItem.essay-card)
      ├─ [error] div.talks-state[data-talks-error=<code>] > DataState(kind=error)
      └─ [empty] div.talks-state[data-talks-empty=<code>] > DataState(kind=empty)
```

### Key Decisions

1. **Hero chip (P3-03)**: The count chip is always present (shows `0 条` even if 0, no empty header); the tag count chip only enters the array when `tags.length>0`; the recent time chip only enters the array when adapter provides `newest` and uses `quiet` weakened style. The assembly of these three chips is a **conditional expansion of the same `heroMeta` array**, not three parallel JSX segments — missing one will cause misalignment.
2. **Date column 8rem is not in the token set (D7)**: Registered as an in-page variable
   `--talks-date-col: calc(var(--space-16) * 2)` (= 8rem = 128px); grid and track read the same variable.
   Track `inset-inline-start` and `.talks-entry`'s `grid-template-columns` cannot drift apart as a result. **No hard-coded dimensions introduced**.
3. **Breakpoint contract**: Only `min-width:1024` / `max-width:768` / `max-width:450` exist.
   Mobile-first: **Default** is "filters above content + horizontal scrolling topic cloud"; `≥1024` upgrades to two-column and sticky.
   This allows 768–1023 to naturally fall into "top horizontal scroll, no content compression" without needing a 769–1023 range query (this value does not exist in the contract).
4. **Topic cloud horizontal scroll vs axe**: The `overflow-x:auto` container is a **focusable scroll area** in new Chrome versions,
   axe reports `scrollable-region-focusable` (serious), and keyboard tests treat it as an element without a focus ring.
   Both issues share the same root cause: `@media (min-width:1024px)`'s `overflow-x:visible` overlay was written **before** the base rules,
   and was overridden by the subsequent base `overflow-x:auto`. Fix: Move the 1024 overlay after the base rules (reason noted inline),
   and add a `--color-ring-focus` ring to `.talks-topics:focus-visible` (unifying color when the mobile horizontal scroll area is Tabbed into).
5. **No changes to `EssayItem` components**: `/design/components/essayitem/` documentation and essay pages share the same component,
   paper/hover language is modified in `talks.css` using three class selectors (`.talks .talks-entry .essay-card`, 0,3,0)
   to override Astro scoped `[data-astro-cid-*]` (0,2,0). Component contract and documentation pages remain unchanged.
6. **External link hit zone**: desktop `--space-8`(32) maintained; `≤768` mentions `--space-11`(44),
   Header source external link sync `min-block-size:--space-11` (acceptance "≥44" only applies to 375/390, desktop does not sacrifice density for it).
7. **0 client JS**: sticky, horizontal swipe, hover all CSS; page has no `<script>` (R4: list page JS budget 28 KB).

### Empty / error state scope

- `PUBLIC_TALKS_STATE=empty` → `data-talks-status=empty`, `total=0`, `[data-talks-empty]` visible,
  `.essay-card`=0, **`.talks-topics` and `.talks-filters` both absent**, h1 still present, `SectionHead` still present.
- `PUBLIC_TALKS_STATE=error` → `[data-talks-error]` + within `DataState(kind=error)`
  `Alert tone=warning` + reason code (`data-state__code`), and no empty-state block.

## 2. Acceptance self-check

### P3 / G comparison

| ID | Criterion | Who verifies | Results |
|---|---|---|---|
| P3-01 | `article.talks` ×1, `data-talks-status/total` present | `P3-01/02` test | ✅ |
| P3-02 | `h1.talks-title#talks-title` ×1 | `P3-01/02` (append `.page-hero__title` ×1) | ✅ |
| P3-03 | Count always present / tag count conditional / latest time conditional | `P3-03` (including "chip total = 1+..." identity) | ✅ |
| P3-04 | `<ol>`; card count = total; id unique | `P3-04/05` (`tag==="OL"`, 8=8, id unique) | ✅ |
| P3-05 | Body non-empty and no `#`; external links http(s)+`_blank`+`noopener`; images alt/size | `P3-04/05` + existing "Essay Contract" tests | ✅ |
| P3-06 | ≥1024 sticky persistent; 768–1023 top horizontal scroll without squeezing body | `P3-06` (1440 two-column 28.1%, after scroll 500 top=88; 768/900/1023 single-column + non-sticky + full-width + `overflow-x:auto`) | ✅ |
| P3-07 | ok state `.talks-topics` present, empty-state not rendered | `P3-07` (15 topics all `tag--neutral` `tag--sm`) + empty fixture assertion | ✅ |
| G-18 | reduced-motion transitions zeroed | spec "prefers-reduced-motion": talks probe 10, 0 animations 0 displacement | ✅ |
| Mobile | 375/390 single-column, 0 horizontal overflow, external links ≥44 | "Essay Mobile" test | ✅ |
| Empty/Error states | `empty`/`error` real build branch | spec "Essay empty/error state" (real build, zh+en dual routes) | ✅ |

### Local run record (macOS, `astro preview` + Playwright 1.63)

| Command | Results |
|---|---|
| `npx astro build` | 482 pages, Complete |
| `-g "P3-|随笔移动"` | **6 passed (11.3s)** |
| `-g "axe talks|Tab 顺序|P3-06|overflow talks"` | **4 passed (24.9s)**; axe talks light/dark serious=0 incomplete=0; 9 focusable in shell, tab-checked 9, focus ring all = `--color-ring-focus` |
| `-g "随笔 empty|随笔 error|证据截图 talks"` | **3 passed (1.8m)** (2 real builds + 4 evidence screenshots) |
| Full `pages-talks-donate.spec.ts` | **38 passed (17.3m)**, exit 0 (incl. sponsor page 5-state real builds) |
| CLS `/talks/` @1440 / @390 | 0.0000 / 0.0000 |
| reduced-motion | talks probes 10, 0 animations, 0 layout shifts |

Full spec completed 2026-11-11 15:38, **38/38 passed**; notes side has no unrun items.

## 3. Evidence

`docs/_reviews/M8-6/M8-6-3/evidence/`

| File | Description |
|---|---|
| `talks-light-1440.png` | 1440 light: two-column (left 28.1% sticky filter + right timeline + date column + tracks) |
| `talks-dark-1440.png` | 1440 dark: same, dark paper/tracks/tags contrast |
| `talks-light-390.png` | 390 light: single column, date folded above card, topic cloud horizontal scroll |
| `talks-light-375.png` | 375 light: same narrow, 0 horizontal overflow |

## 4. Leftovers / next steps

1. No unrun items; visual baseline unrelated to `PAGES` (page not in PAGES) → no new gated baseline, evidence screenshots serve as baseline.
2. Two legacy assertions in e2e updated to new structure (both within this card's spec maintenance):
   - Empty/error fixture: `<h1 class="talks-title">` → `class="[^"]*talks-title` (PageHero adds `page-hero__title`, semantic classes retained).
   - Error reason code: `talks-state__hint` → `data-state__code` (reason code line from `DataState`, consistent with sponsor page).
3. Visual baseline unrelated to `PAGES` (page not in PAGES) → no new gated baseline, evidence screenshots serve as baseline.
