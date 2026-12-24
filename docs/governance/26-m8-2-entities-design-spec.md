# 26 · M8-2 Project / Device / Skill three pages design spec

> **Status**: v1.0 freeze candidate **Owner**: `blog-design` **Date**: 2026-11-09
> **Input**: `25-stitch-v2-plan.md` §2.2 / §7, `DESIGN.md` v1.1 (source of truth `src/styles/tokens/tokens.json`), existing implementation (`src/pages/{projects,devices,skills}/index.astro`, `src/types/entities.ts`, `src/components/C/*`, `src/styles/pages/entities*.css`)
> **Consumers**: `t_bedb46d0` (project page) / `t_ac163da2` (device page) / `t_0edb8cfb` (skill page), all implemented by `blog-fe`
> **This file only defines the contract**: no code changes, no new business features, no mock data introduced. Implementation cards filled per this file cell by cell; spec gaps refer back to this card; no custom styles allowed.

---

## 0. One-page conclusion

1. **One skeleton, reused across three pages**: `hero → KPI(4) → 筛选(1) → 列表 → 末页标记`. The three pages differ only in "what the second filter group is called" and "whether the list is cards or grouped rows".
2. **1 primary design per page (desktop) + 1 mobile version**; breakpoints switch only at **768 / 1024 / 1280** (the DESIGN §3.10 closed set), not covering the remaining variants of the 53 screens.
3. **0 new tokens**. All colors / font sizes / spacing / radius / shadows / durations point back to keys already registered in `tokens.json`; grid column counts, `1px` borders, `2px` focus rings, and breakpoint literals fall under the existing whitelist of §5.6.0 G3. **Therefore `DESIGN.md` needs no changes this round** (if implementation genuinely requires new keys, register them first per **DESIGN.md §8.2**; never write bare values inline).
4. **No changes to the data pipeline**: filtering is pure client-side filtering over the already-rendered DOM (`hidden` attribute), with no requests and no mock fallback; empty state / error state are still triggered by real returns from `normalizeCollection()`'s `ok|empty|error`.
5. **Reuse M8-6 foundation pieces, adding only 8 C-layer page components**: page header uses `PageHero`, section header uses `SectionHead`, empty/error states use `DataState`, card shell uses `Card` (`26-m8-6-component-inventory.md` §6–§7); all `KpiRow/KpiTile/FilterBar/FilterChip/StatusPill/SkillGroupPanel/SkillRow/SkillMeter` added this round land in `src/components/C/` and do not count toward the denominator of the 12 core atoms. The end-of-list marker and skeleton screen are **not extracted into components** (inlined in the page; rationale in §5.0).
6. **Five frozen decisions** (if the PO wants changes, go through the change process, not the implementation card):

| # | Decision | Reason |
|---|---|---|
| K1 | Dates show only **absolute dates** (`YYYY-MM-DD`); drop "N days ago" | Relative dates change daily, so the visual baseline drifts forever; and "6 days ago" adds no information for readers — `data-stale` is the signal to watch |
| K2 | **Filter options with zero counts are not rendered** (except "All") | The projects page currently has no "archived" items and the devices page has no "standby/retired" items; rendering an option that necessarily yields no results leads readers into a dead end |
| K3 | **No pagination, no load-more**; all items are statically rendered | Actual data volumes are 5 / 5 / 19; full rendering is friendliest to SEO and 0-JS; the list-page JS budget of ≤28KB should not be spent here. The end-of-list state is expressed with an "all items shown" marker; the paginated end-of-list spec is registered for future use (§5.8.4) |
| K4 | **Container keeps the current 1140 shell** (`.main`), not stretched to 1200 | Changing `.main` is site-wide behavior and out of scope for the three-page visual redo; the `max-width: var(--layout-content)` in `entities.css` is actually clipped by the parent 1140, which is current-state noise; this round designs against the real inner width |
| K5 | Filters **do not write to the URL or store to localStorage** | No sharing/return-visit semantics, avoiding conflicts with the swup history stack and SSR output; refresh returning to "All" is explicit behavior |

**Delivery index**: three-page design specs §2–§4 · component spec table §5 · empty/boundary state checklist §6 · visual baseline capture scope §7 · acceptance and self-check §8 · token back-references Appendix A · bare-value whitelist Appendix B · contrast retest Appendix C · open items Appendix D.

---

## 1. Shared foundation (common to all three pages; page-level specs cover only differences)

### 1.1 Page skeleton

```
<article class="entities entities--projects" data-entity="projects" data-projects-status="ok|empty|error|loading">
  <header class="entity-hero">            ← 1.4 / PageHero
  <section class="entity-kpi"> <- 1.5 / KpiRow (4 blocks)
  <section class="entity-filter">         ← 1.6 / FilterBar
  <section class="entity-list"> <- 1.7 / card family or grouped row
  <footer  class="entity-list__end"> <- 1.7.4 / inline marks
</article>
```

- **Root element keeps `.entities` + `.entities--<page>`**: existing e2e tests (`e2e/pages-c1-projects-skills.spec.ts`, `pages-c1-devices-games.spec.ts`) use them to locate the page body, and `entities.css`'s `:has(> .content > .entities)` also depends on it; only append `data-entity` and keep the existing `data-<page>-status` / `data-<page>-total` (the loading state reuses the same attribute, with value `loading`). Changing class names = changing tests, out of visual scope.

- Semantic containers: `<article aria-labelledby="<page>-title">`, exactly **1 `<h1>`** per page, `h2` for sections / groups, `h3` for cards or skill rows, no level skipping.
- Lists always use `<ol>` / `<ul>` (`role="list"` written back explicitly to prevent Safari from dropping semantics), **never tables**: content is heterogeneous (titles, summaries, tags, links), and table semantics would force screen-reader users to parse a column model that doesn't exist.
- Page shell width retains `.main` (1140); page inner width = 1140 − 2 × `--space-6` = 1092. Mobile horizontal padding retains shell's ≤768 / ≤450 rules (current state, **this card does not change** `base.css`).

### 1.2 Grid and Breakpoints

**Column count changes only at two breakpoints**: drops to 8 columns below 1024, drops to 4 columns below 768. Column width divided evenly by `minmax(0, 1fr)`, **gutters use token**, no hard-coded column widths.

| Viewport | Grid | Gutter | Container | Typical span |
|---|---|---|---|---|
| ≥ 1280 | 12 columns | `--space-6` | 1092 | KPI 3 / Card 6 / Group panel 6 / Rest 12 |
| 1024 – 1279 | 12 columns | `--space-6` | 1092 | Same as above (skill group panel drops to 12) |
| 769 – 1023 | 8 columns | `--space-4` | Full-width − shell padding | KPI 4 (2 per row) / List 8 |
| ≤ 768 | 4 columns | `--space-3` | Full-width − shell padding | KPI 2 (2 per row) / List 4 |

- `@media` writes literals `768px` / `1024px` / `1280px`, only these three (DESIGN §3.10, fourth number appears = violation N7).
- Breakpoints are **upper-bound semantics**: `@media (width < 768px)` means "single column up to 768". New code uses range syntax.
- 12 columns not required to implement via `grid-template-columns: repeat(12, …)`; **allowed to implement with 2-col / 1-col**, but landing points must align with span table above (cards always pairwise equal width, no non-grid ratios like 40/60).

### 1.3 Vertical rhythm (all tokens)

| Location | Desktop | ≤768 |
|---|---|---|
| Page top → hero | `--space-6` | `--space-4` |
| hero → KPI | `--space-8` | `--space-6` |
| KPI → filter area | `--space-8` | `--space-6` |
| Filter area → Section header | `--space-6` | `--space-4` |
| Section header → List | `--space-4` | `--space-3` |
| Between cards | `--space-6` | `--space-4` |
| Between groups (device / skill) | `--space-12` | `--space-8` |
| List → last-page marker | `--space-8` | `--space-6` |
| Page bottom whitespace | `--space-16` | `--space-12` |

### 1.4 Page header (reuse `PageHero`)

**Component source**: `UI/molecule/PageHero.astro` (M8-6 foundation card; spec: `26-m8-6-component-inventory.md` §7.1). The three pages **do not add a separate page header**; the table below only lists the values the three pages pass to it, and the one difference: "numbers do not go in the page header".

- `kicker` / `title` / `lede` passed in by page `copy`; `meta` **pass an empty array** (numbers are handled by the KPI section; the same set of numbers must not appear twice); `divider` uses default `true`.
- If the foundation card is not yet in place: implement the page header inline on all three pages to the same token spec, **do not introduce a second set of header class names**; after the foundation card is merged, replace it with `<PageHero>` (during replacement, e2e `h1` / `aria-labelledby` assertions must remain unchanged).

Structure: `kicker（mono 眉标 + 前置短尺）→ h1 → lede → 底部分隔线`, `gap: --space-3`, `padding-block-end: --space-6`, bottom edge `1px solid --color-border-subtle`.

| Element | Typography roles | token (color / metrics) | Description |
|---|---|---|---|
| kicker | label (`--font-mono`, `--text-xs`, 600, `--tracking-wide`, uppercase) | `--color-fg-muted`; short ruler `--space-8` wide, `1px` high, `--color-accent-solid` | short ruler `aria-hidden`, with text `gap: --space-3` |
| h1 | h1（`--font-serif`、`--text-4xl`、700、`--leading-tight`、`--tracking-tight`） | `--color-fg-heading` | At ≤768, step down one level to `--text-3xl` (matches PageHero breakpoint) |
| lede | body（`--font-sans`、`--text-base`、400、`--leading-relaxed`） | `--color-fg-default`；`max-inline-size: --measure-prose` | **No truncation** (the original copy is the page positioning statement; truncation makes it meaningless); line width constrained by `--measure-prose` |

- Page header **omits KPI chips** (existing `entities-chip` row moves wholesale to the 1.5 KPI section).
- `kicker` / `lede` copy is provided by page `copy` (zh/en bilingual); the component contains no natural-language text (DESIGN §5.6.0 G1).

### 1.5 KPI section (`KpiRow` + `KpiTile`)

**Structure**: `<dl class="entity-kpi">`, each block `<div><dt>标签</dt><dd>值</dd></div>`. `<dl>` makes screen readers read "5 / projects" as a pair, not two separate text runs.

| Item | Spec |
|---|---|
| Column count | ≥1024: 4 columns (each spans 3 of 12 grid columns); 769–1023: 2 × 2 (each spans 4 of 8 grid columns); ≤768: 2 × 2 (each spans 2 of 4 grid columns) |
| Gutter | `--space-4`（≥1024）/ `--space-3`（≤1023） |
| Single block | `background: --color-bg-surface`; `border: 1px --color-border-subtle`; `radius: --radius-lg`; `padding: --space-5`; internal `gap: --space-2` |
| Tag `dt` | `--font-sans`, `--text-xs`, `--font-weight-semibold`, `--leading-normal`, `--tracking-normal` (**Chinese: no all-caps, no expanded letter-spacing**), `--color-fg-muted` |
| Value `dd` | `--font-serif`、`--text-2xl`、`--font-weight-semibold`、`--leading-tight`、`--tracking-tight`、`--color-fg-heading`、`font-variant-numeric: tabular-nums` |
| Unit | Same baseline as value: `--text-sm`, `--font-weight-regular`, `--color-fg-muted`; `gap: --space-1` |
| Icon | `Icon size="sm"` (`--space-5`), `aria-hidden`, color follows the `--color-fg-muted` of `dt` (Icon itself does not consume color tokens) |
| state | Only `default` and `stale`; **KPI block is not clickable or focusable** (click-to-filter would mix 'readout' and 'control' semantics) |
| `stale` | When `feed.stale === true`, add a text badge 'Data needs update' below the value: `--text-xs` / 600 / `--color-status-warning-fg` / `--color-status-warning-bg` / `1px --color-status-warning-border` / `--radius-xs` / `padding: --space-1 --space-2`. **No day count** (see K1) |
| Empty state | When `status !== "ok"`, **do not render the whole block** (not because the number is 0, but because the data itself is unavailable) |
| Quantity | **Fixed 4 blocks**: do not render fewer because one item is 0 / missing (rendering fewer leaves holes in the 4-column grid, making readers think the layout is broken); show `—` for missing dates |

KPI value mapping is in §2.4 / §3.4 / §4.4 on each page. For counts ≥ 1000, use `Intl.NumberFormat(locale)` for thousands separators (`1,234`); do not abbreviate or omit.

> The wireframe puts 'label / value' on the same line to save paper; **the actual layout is label above, value below** (`dt` → `dd`); do not lay them out horizontally per the wireframe.

### 1.6 Filter area (`FilterBar`)

#### 1.6.1 Interaction model

- Each group = **single-select + 'All' default**; across groups is **AND**; multi-select within a group (only the Projects page 'Technology' group) is **OR** (show when any technology matches).
- Filtering only changes the `hidden` attribute + `aria-pressed`; **no reordering, refetching, or URL changes**.
- The option set is **unchanged** at runtime: only `selected` is toggled, with no buttons added or removed — so focus is never lost due to filtering.
- Within-group count is the **static total of that group's options** and does not sync with other groups (synced counts require two passes and explaining what "0" means; low benefit).

#### 1.6.2 Form and size

| Part | Desktop (≥1024) | Mobile (≤768) |
|---|---|---|
| Container | Single-row flex-wrap, `gap: --space-2 --space-4`; `padding-block: --space-3`; `border-block-end: 1px --color-border-subtle`; `background: --color-bg-canvas` | Collapse to `<details>`: `<summary>` on one row; after expansion, same as desktop flex-wrap |
| Sticky | `position: sticky`；`inset-block-start: --layout-header-height`；`z-index: --z-sticky` | **Not sticky** (expanded panel height is unpredictable and can take up half the viewport) |
| `<summary>` | — | `min-block-size: --space-11`; `padding-inline: --space-4`; `border: 1px --color-border-default`; `radius: --radius-md`; `--text-sm` / 500 / `--color-fg-default`; when expanded, `aria-expanded` is provided by native `<details>` |
| Expand panel | — | `margin-block-start: --space-3`；`padding: --space-4`；`background: --color-bg-surface`；`border: 1px --color-border-subtle`；`radius: --radius-lg`；`max-block-size: calc(var(--layout-content) / 3)`；`overflow: auto` |
| Group title | `--text-xs` / 600 / `--color-fg-muted`, followed by group controls | Same as left; line break on its own line |
| Result count | `--text-sm` / `--color-fg-muted` / `tabular-nums`，`aria-live="polite"` + `aria-atomic="true"` | Right side of the same row as `<summary>` |
| Clear | `Button variant="ghost" size="sm"`; `disabled` when no filter is applied (keep placeholder to avoid layout shift) | Bottom of panel, `size="md"` |

**769–1023 (tablet) as a separate tier**: keep single-line flex-wrap, **not sticky**, chip height `--space-11` (touch target), do not collapse `<details>` — the chip row still fits in an 8-column grid, and collapsing adds an extra click.

#### 1.6.3 State matrix

| state | Trigger | Visual (token) | ARIA |
|---|---|---|---|
| default | No filter | Unselected chip: transparent background + `1px --color-border-default` + `--color-fg-default`; count `--color-fg-muted` | `aria-pressed="false"`; container `role="group"` + `aria-label` |
| hover | Pointer hover (only `@media (hover: hover)`) | `--color-bg-hover` + `--color-border-strong` | none |
| active | pressed | Same hover; no movement (filtering is an instant toggle; no press feedback needed) | none |
| focus-visible | keyboard focus | `outline: 2px solid --color-ring-focus; outline-offset: 2px` | Native |
| selected | `aria-pressed="true"` | `--color-bg-selected` + `1px --color-border-accent` + `--color-fg-default`; **plus `Icon name="tabler:check" size="xs"`** (second channel) | `aria-pressed="true"` |
| disabled | **N/A**: when `status !== "ok"`, the entire filter area is not rendered (§1.8.1 / §1.8.3); zero-count options are not rendered (K2). No 'visible but non-clickable' chips | — | — |
| filtered | Any filter is active | Count text changes to 'N / M'; the clear button is enabled; an active-count badge appears on `<summary>` | Count area `aria-live` announcement |
| no-results | Visible items after filtering: 0 | List area switches to the "No filter results" empty state (§1.8.4) | `aria-live` announces "No matches" |

- chip size: `min-block-size: --space-9` (≥1024) / `--space-11` (≤1023, touch target); `padding-inline: --space-4`; `radius: --radius-pill`; `gap: --space-2`; `--text-sm` / 500.
- `gap: --space-2` between count and label, count `--text-xs` / 400 / `tabular-nums`.
- Zero-count options do not render per K2; 'All' always renders and shows the total count.

#### 1.6.4 DOM contract (shared by implementation and e2e)

```html
<section class="entity-filter" data-entity-filter aria-labelledby="…">
  <div role="group" aria-label="状态" data-filter-group="status" data-filter-attr="data-status" data-filter-kind="single">
    <button type="button" data-filter-value="all" aria-pressed="true"> all <span>5</span></button>
    <button type="button" data-filter-value="active" aria-pressed="false"> in progress <span>3</span></button>
  </div>
  <p class="entity-filter__count" aria-live="polite" aria-atomic="true"> 5 items </p>
  <button type="button" class="entity-filter__clear" disabled> clear filter </button>
</section>
<li data-entity-item data-status="active" data-stack="Astro|TypeScript">…</li>
```

Match rule: an item must match **every** enabled group (`all` is always true); when `kind="multi"`, true iff `attr.split("|")` intersects the selected set.

#### 1.6.5 JS contract (`src/scripts/entity-filter.ts`, adds 1 module)

- Event delegation + `onPageReady` + `AbortController` (follows the existing pattern from `src/utils/page-lifecycle`); safe to re-run after swup page swaps.
- Only four things: toggle `aria-pressed`; toggle item `hidden`; hide empty groups; update counts, clear button, and `<summary>` badge.
- **Out of scope**: requests, animation, debounce, URL sync, localStorage, sorting.
- Budget: this module ≤ 3KB min (one file shared across three pages); list page JS must still be ≤ 28KB.
- **Progressive enhancement**: put `<noscript><style>.entity-filter{display:none}</style></noscript>` in the page template; without JS, the entire filter area is absent, and the list is still complete, real data (not degraded data).

### 1.7 List family

#### 1.7.1 Card (Projects / Devices)

- The card is `<article>`, **not focusable itself**; the only focusable element is the link inside the card. Do not give the card `tabindex` or add `role="link"` (do not fake whole-card clickability).
- hover changes only `border-color` and `box-shadow` (`--duration-fast` / `--ease-standard`), **no movement**; under `prefers-reduced-motion: reduce`, `transition: none`.
- Long-text rules (common to all three pages):
  - Title: max 2 lines (`line-clamp: 2`); `overflow-wrap: anywhere` prevents long English/URL overflow;
  - Summary / description: max 3 lines (projects, devices); skill notes max 2 lines;
  - Meta row (period, role, category, time span): max 1 line, ellipsis on overflow;
  - Tech stack / spec chips: **no truncation**, wrapping allowed (truncating tech names = lying).
- Truncation only for 'supplementary info'; **must not** truncate primary identifiers other than title (device name max 2 lines, no ellipsis even if exceeded — device name is unique identifier, prefer wrapping).

#### 1.7.2 Grouping (devices / skills)

- Group = `<section aria-labelledby>`; group header = `<h2>` + right-aligned count (`--text-sm` / `--color-fg-muted` / `tabular-nums`).
- Between group header and list `--space-4`; group header bottom `1px --color-border-subtle` + `padding-block-end: --space-3`.
- Group has 0 items (after filtering) → **entire group not rendered**, no empty header.
- Group order determined by data-layer constants (devices `DEVICE_CATEGORY_ORDER`, skills by `updated` descending), UI **provides no sort controls**; sort description expressed via `section__meta` static copy (e.g. 'sorted by start time descending').

#### 1.7.3 Density tier (data overflow protection)

- Trigger: visible items ≥ **24** (current three pages real data 5 / 5 / 19, **won't trigger today**).
- Behavior: card gap `--space-6 → --space-4`; summary clamp 3 → 2; group gap `--space-12 → --space-8`; **no change to Card padding** (Card props not extended, M8-6 O8); KPI unchanged.
- Purpose: prevent page from becoming infinitely long single column as data grows; **no virtual scrolling, no pagination** (K3).

#### 1.7.4 End marker (inline)

- Structure: `<footer>`, top `1px --color-border-subtle`, `padding-block-start: --space-6`, centered, `--text-xs` / `--color-fg-muted` / `font-variant-numeric: tabular-nums`.
- Only variant this round `complete`: `共 N 个项目 · 已全部显示` / `共 N 台设备 · 已全部显示` / `共 N 个领域 · M 项技能 · 已全部显示`.
- Not rendered when `status !== "ok"` (empty state already has its own explanatory sentence, no stacking).

### 1.8 Four states (unified spec, each page only documents differences)

#### 1.8.1 No data (`status === "empty"`)

| Item | Spec |
|---|---|
| Trigger | `normalizeCollection()` returns `empty` (`source-empty` / `forced-empty`); route still 200 |
| Retain | Page header; section header (`SectionHead`: title + '0 items...' count) |
| Not rendered | KPI area, filter area, end marker |
| Block | **Reuse `DataState kind="empty"`** (M8-6 §7.3): `icon` + `title` + `message` + `action` (default state passes no action) |
| Page only decides | Icon (`tabler:folders` / `tabler:devices` / `tabler:tool`) and copy text; **size, circle, heading level, tokens all owned by DataState** (icon circle `--space-12`, heading `<h2>` `--text-xl`) |
| ARIA | Static empty state **does not add** `role="status"` (exists on page load, not a live region — consistent with DataState spec); icon `aria-hidden`; `data-<page>-empty="<code>"` stays on container |

#### 1.8.2 Loading (preview only, not runtime)

- These three static-built pages **have no runtime loading**. Skeleton triggered only by build-time preview flag `PUBLIC_<PAGE>_STATE=loading`: page reads this env **before** calling `normalizeCollection()`, hit → directly render skeleton branch — **no data normalization, no fake entries, no `EntityStatus` contract change**.
- Structure: **Reuse existing `Skeleton` atom** (`UI/atom/Skeleton.astro`, DESIGN §5.6.12, M1-6 already has doc page): 4 KPI `variant="block"`, 1 filter bar `variant="text"`, 2 cards `variant="block"`; `loadingLabel` passes i18n copy (required).
- Why not new skeleton component: `Skeleton` already at atom layer with built-in `role="status"` + `aria-busy` + shape `aria-hidden`; this round just wires it into preview branch, **no prop changes** (M8-6 O5 says "don't create new component for static pages", not "existing component cannot be used").
- Visual: block bottom `--color-bg-muted`, `--radius-md`; shimmer `animation: entity-shimmer calc(var(--duration-slower) * 3) var(--ease-linear) infinite` (skeleton is DESIGN §3.9 only allowed infinite animation); `prefers-reduced-motion: reduce` stops at same base color.
- ARIA: container `aria-busy="true"`; `<p class="sr-only">正在加载……</p>` placed inside `role="status"` container; **no progress percentage announced**.
- Explicit: this state is only used for e2e / visual baseline; **the page does not pretend to load in the browser**.

#### 1.8.3 Load failure (`status === "error"`)

| Item | Spec |
|---|---|
| Trigger | `source-missing` / `source-invalid` (also gated at construction time; preview uses `forced-error`) |
| Block | Page header + section header retained; **reuse `DataState kind="error"`** (M8-6 §7.3): `title` / `message` / `code` / `action` |
| Reason line | Rendered by DataState `原因代码：<issue.code>` (mono / `--text-xs` / `--color-fg-muted`); **show code only, no stack trace** |
| Retry | DataState's `action` slot holds `Link` (inline variant) pointing to current page path, label "Reload this page"; **no Button + JS**: static page "retry" is essentially a navigation, 0 JS is more honest |
| Footer sentence | "Rest of page unaffected" placed in `message` — error state must not turn entire page blank |
| ARIA | Alert includes `role="alert"`; container `data-<page>-error="<code>"` |
| Not rendered | KPI, filter, last-page marker |

#### 1.8.4 Edge cases

| Numbering | Boundaries | Spec |
|---|---|---|
| B-1 | Overlong title / summary / note | See 1.7.1 clamp and `overflow-wrap`; **do not reduce font size** (font size is contract, truncation is content strategy) |
| B-2 | Extreme counts (≥ 1000) | Thousands separator; `tabular-nums`; no abbreviation; KPI block width determined by grid, must not be expanded by numbers |
| B-3 | Empty group / group empty after filter | Entire group not rendered; no empty section with only a title |
| B-4 | Unknown enum value (defensive) | Contract layer still discards and fails gate; **render layer** uses neutral badge for unknown `status` / `category` (transparent bg + `1px --color-border-default` + `--color-fg-muted` + label "Unknown"), preserves `data-*` original value, no error thrown |
| B-5 | Last page | See 1.7.4; pagination last-page spec recorded in §5.8.4 (not rendered this round) |
| B-6 | Data limit exceeded (≥24) | See 1.7.3 density tier |
| B-7 | Filter no results | `DataState kind="empty"` + filter state (icon `tabler:focus-centered`; title "No matches..."; one-line suggestion; `action` puts `Button variant="ghost" size="md"` "Clear filters"). **Copy must differ from B-1 data empty state** (one says no data, one says filter too narrow) |
| B-8 | Partial entries dropped (`dropped > 0` and `status === "ok"`) | Single-line notice above list: `--text-sm` / `--color-status-warning-fg` / `Icon name="tabler:alert-triangle" size="xs"`; copy keeps current "N entries failed validation, not listed below."; `data-<page>-dropped` |

### 1.9 a11y baseline (three pages common)

| Item | Rules |
|---|---|
| focus ring | `outline: 2px solid --color-ring-focus; outline-offset: 2px` (G4), **no box-shadow for ring** |
| Focus order | skip-link → header nav → filter area (`<summary>` → each group chip left-to-right → clear) → list (by DOM order, per-card links) → pagination → site footer |
| Pointer targets | Filter chip / clear / retry ≥ `--space-11` (≤1023) / `--space-9` (desktop, pointer); card links padded to ≥ `--space-6` |
| Second channel for state | Selected = `aria-pressed` + check icon; status badge = text + dot; tier = text + tick; disabled clear button = `disabled` + contrast downgrade |
| Sticky header occlusion | Add `scroll-margin-block-start: calc(var(--layout-header-height) + var(--space-12))` to chips and card links so keyboard focus isn't covered by sticky bar |
| Animation | Only `border-color` / `box-shadow` / `background-color` / `color` transitions allowed; `prefers-reduced-motion` all off |
| Contrast | Only use DESIGN §3.4.7 measured color pairs, see Appendix A.3; new pairs = measure first, no "looks dark enough" |

**Focus order exceptions**: KPI not focusable, cards not focusable, pagination marker not focusable (info only).

---

## 2. Project page `/projects/`

### 2.1 Desktop primary (≥ 1024)

```
┌ .main 1140 (inner 1092) ─────────────────────────────────────────────┐
│ ── Projects · Build log                                            │
│ Projects                                                           │
│ Built and maintained: a blog rewritten around a design system, an   │
│ Agent runtime for daily work, and the machines that host them.      │
│ ───────────────────────────────────────────────────────────────── │
│ ┌ 5 projects ┐┌ 3 in progress ┐┌ N skills ┐┌ Updated 2026-11-02 ┐  │
│ └────────────┘└───────────────┘└──────────┘└─────────────────────┘  │
│ ┌ Sticky filters ───────────────────────────────────────────────┐  │
│ │ Status: All 5 · In progress 3 · Maintaining 2  5 projects  Clear │ │
│ │ Tech: Astro TypeScript … (multi-select, wraps)                 │ │
│ └────────────────────────────────────────────────────────────────┘ │
│ All projects                                 Sort by start date desc │
│ ┌ Card (6 cols) ───────────┐┌ Card (6 cols) ───────────┐            │
│ └──────────────────────────┘└──────────────────────────┘            │
│ ┌ Trailing card (12 cols, 2 inner cols) ────────────────────────┐   │
│ └────────────────────────────────────────────────────────────────┘  │
│ ───────────── 5 projects · all displayed ─────────────             │
└──────────────────────────────────────────────────────────────────────┘
```

- Block header `h2` "All Projects" + right-aligned `--text-sm` "sorted by start date descending".
- Cards two per row; **odd-count trailing card** spans 12 columns and splits internally into left/right columns (retain current `.project-grid__item:last-child:nth-child(odd)` editorial handling); with only 1 item, also span full and split internally to avoid half-screen blank.
- Odd-count trailing card's internal two columns: left column = index + title + meta + status + summary; right column = highlights + tech stack + links. `gap: --space-8`.

### 2.2 Mobile (≤ 768)

```
Projects · Build log
Projects
lede (max 3 lines)
─────────────────
┌ 5 Projects ┐┌ 3 In Progress ┐
└──────────┘└────────────┘
┌ N Technologies ┐┌ 2026-11-02 ┐
└──────────┘└────────────┘
┌ Filter (1) ▾ ────────────┐ 5 Projects
└────────────────────────┘
All projects
[Card x5, Single Column]
──────── Total 5 Projects · All Displayed ────────
```

- KPI 2 × 2; tag above value (same as desktop).
- Filter area collapses to `<details>`; `(1)` shows active filter group count; count on the right side of the summary row (`aria-live`).
- Card `padding: --space-5`, summary clamp 3, link wraps to `gap: --space-3`.
- The "internal two-column" layout of the closing card is disabled at ≤768, degrading to a standard single-column card.

### 2.3 Breakpoint Transition Behavior

| Breakpoints | KPI | Filter | List | Card padding | Closing card |
|---|---|---|---|---|---|
| ≥1280 | 4 × 1 row | Single-row sticky | 2 columns | `--space-6` | Spans 12 + internal 2 columns |
| 1024–1279 | 4 × 1 row | Single-row sticky | 2 columns | `--space-6` | Spans 12 + internal 2 columns |
| 769–1023 | 2 × 2 | Single-row non-sticky (wrapping allowed) | 1 column | `--space-6` (Card pad-md, unchanged across breakpoints) | Regular card (no column span) |
| ≤768 | 2 × 2 | Collapsed `<details>` | 1 column | `--space-6` (same as above) | Regular card |

### 2.4 KPI data mapping (all from real data)

| # | Label | Value source | Unit | Icon (from a closed set) | Notes |
|---|---|---|---|---|---|
| 1 | Projects | `items.length` | items | `tabler:folders` | Actual entry count after sorting |
| 2 | In progress | `status === "active"` count | items | `tabler:bolt` | When 0, **still show 0** (valid info: no projects in progress) |
| 3 | Technology | `new Set(stack.flat())` deduplicated count | Item | `tabler:stack-2` | 0 shows 0 (four blocks fixed) |
| 4 | Data updated | `feed.updated` (absolute date) | — | `tabler:clock` | `feed.stale` → add a "Data needs update" badge; if `updated` is empty, show `—` |

- The current `formatUpdated()` (outputs "... · N days ago") **is no longer used for visible copy**; the page now uses the raw `feed.updated` value + `feed.stale` (K1). The function itself is kept for other pages that need relative time.

### 2.5 Filter section

| Group | Type | Options (generated from data; zero counts not rendered) | Filter attribute |
|---|---|---|---|
| state | Single-select | All / In progress / In maintenance / Archived | `data-status` |
| Technology | Multi-select (OR) | Generated by deduplicating `stack` from 5 items; sorted by frequency descending, then alphabetically. | `data-stack` (separated by `|`) |

- Current data: Status = In Progress 3 / Maintenance 2 / Archived 0 (per K2, "Archived" is **not rendered**; will appear automatically once archived items are added).
- Technical options may be 15–20 items: Desktop allows wrapping to 2 rows; ≤1023 collapses into `<details>` panel with internal scrolling, **no horizontal scrollbar** (horizontal scrolling is a UX failure on trackpads).
- Result copy: No filter `5 个项目`; Filter active `3 / 5 个项目`; No results `无匹配`.
- See §1.6.2 / §1.6.3 for control shape, size, and state matrix; this page only defines "option source" and "AND / OR".
- Clear button: Disabled if no filter `disabled`; enabled if filters exist; clicking resets all groups to "All".

### 2.6 Card Family (`ProjectCard` v2)

Structure: `序号 → 标题 / 周期·角色 / 状态徽标 → 摘要 → 要点 → 技术栈 → 链接`.

| Part | Spec | token |
|---|---|---|
| Container | `Card variant="interactive" padding="md"` (surface / subtle border / `--radius-lg` / `--space-6` / `gap: --space-3`); internal `gap: --space-3` | `Card`（DESIGN §5.6.5） |
| head | 3 columns `auto minmax(0,1fr) auto`, `gap: --space-3`, `align-items: start` | — |
| Sequence number | Two numbers (`01`), `--font-mono`, `--text-xs`, `--color-fg-subtle`, `aria-hidden` | — |
| Title | Max 2 lines; `--font-serif`, `--text-lg`, 600, `--leading-snug`, `--tracking-tight` | `--color-fg-heading` |
| meta | Period `·` role, single-line ellipsis; `--text-sm`, `--leading-normal` | `--color-fg-muted` |
| Status badge | See §5.5: in-progress → `success`; maintenance → `info`; archived → `neutral` | status tokens |
| excerpt | `--text-sm`, `--leading-relaxed`; clamp 3 (density tier 2) | `--color-fg-default` |
| Key points | `<ul>`, `li::marker { color: --color-accent-solid }`; max 3 items (data has exactly 3, no extra trimming) | `--text-sm` / `--color-fg-default` |
| Tech Stack | `Tag tone="neutral" size="sm"`, line break, `gap: --space-1` | Tag ships with its own token |
| Link | `Link` inline, `--text-sm` / 500 / `--color-fg-link`; external links `target="_blank" rel="noopener noreferrer"` + `Icon tabler:arrow-up-right size="xs"`; `gap: --space-4` | `--color-fg-link` |
| hover | `border-color: --color-border-default` + `--shadow-3`；`--duration-fast` / `--ease-standard` | — |
| Density level | `padding: --space-5`; `gap: --space-2`; excerpt clamp 2 | — |

**Prohibitions**: whole-card `tabindex` / `role="link"`, hover shift, adding gradient/underline to titles, color-only badges without text.

### 2.7 Four state types

| Class | Trigger | Rendering | Not rendered | Acceptance selectors |
|---|---|---|---|---|
| No data | `PUBLIC_PROJECTS_STATE=empty` / real `source-empty` | Header + section header + `DataState kind="empty"` (icon `tabler:folders`, title "No projects yet") | KPI / filters / last page | `[data-projects-status="empty"]` + `[data-projects-empty]` |
| Loading | `PUBLIC_PROJECTS_STATE=loading` | Header + 4 skeleton blocks + filter skeleton + 2 card skeletons; `aria-busy="true"` | Real entries / count | `[data-projects-status="loading"]` + `[aria-busy="true"]` |
| Failure | `PUBLIC_PROJECTS_STATE=error` / real `source-invalid` | Header + section header + `DataState kind="error"` (Alert + reason code + "Reload page" link) | KPI / filters / list / last page | `[data-projects-status="error"]` + `[data-projects-error]` |
| Boundary B-1 | Extra-long title/excerpt | Title 2 lines, excerpt 3 lines, meta 1 line, stack wraps | — | No horizontal overflow (e2e assertion) |
| Boundary B-2 | Count ≥ 1000 | Thousands separator, doesn't break KPI block | — | Text matches `1,234` |
| Boundary B-3 | — | Project page has no grouping, N/A | — | — |
| Boundary B-4 | Unknown status | Neutral badge "Unknown", `data-status` retains original value | — | Badge text = Unknown |
| Boundary B-5 | Last page | `共 N 个项目 · 已全部显示` | — | `.entity-list__end` text |
| Boundary B-6 | ≥24 items | Density level | — | `[data-density="compact"]` |
| Boundary B-7 | Filter no results | "No matching items" + clear filter button | Last page marker | `[data-empty="filtered"]` |
| Boundary B-8 | `dropped > 0` | Notice above list | — | `[data-projects-dropped]` |

### 2.8 a11y and focus order

`skip-link → 页头导航 → 语言/主题 → 状态组（全部 / 进行中 / 维护中，零计数选项不渲染）→ 技术组（多选）→ 清除 → 5 张卡（按视觉顺序，每卡内 1–2 个外链）→ 末页 → 页脚`。

- Only 1 `<h1>`; section `h2`; card title `h3`.
- Card index is decorative (`aria-hidden`), not included in name calculation.
- Status badge reads "In progress", not "green dot".

### 2.9 Differences from current (implementation must change)

- Header's `entities-chip` meta row → remove, numbers moved to KPI area (same set of numbers not shown twice).
- Header / section header / empty-error states / card shell switched to shared components: `PageHero` / `SectionHead` / `DataState` / `Card` (M8-6); page retains only card **internal** layout.
- Card internal styles remain in `src/styles/pages/entities.css` (C-layer card without `<style>`, per existing convention); **no longer self-contained border/radius/shadow** (delegated to Card).
- Closing card's `:last-child:nth-child(odd)` rule **retained**, but only effective at ≥1024; at ≤1023 treat as normal card.
- New filter area → add `entity-filter` style block + 1 shared JS module; list page JS budget ≤28KB.

---

## 3. Device page `/devices/`

### 3.1 Desktop primary scheme (≥ 1024)

```
┌ ── Device · Gearbench ──────────────────────────────────────────────┐
│ Devices │
│ Which machines this site was written and runs on... │
│ ───────────────────────────────────────────────────────────── │
│ ┌ 5 Devices ┐┌ 5 In Use ┐┌ N Specs ┐┌ Data Updated 2026-11-04 ┐ │
│ ┌ Sticky Filter Bar ────────────────────────────────────────────┐ │
│ │ Category: All 5 · Computer 4 · Network 1 5 Devices Clear Filter │ │
│ │ Status: All 5 · In Use 5 │ │
│ └────────────────────────────────────────────────────────┘    │
│ Computer 4 Devices │
│ ┌ Card (6 columns)───────────┐┌ Card (6 columns)───────────┐                │
│ └────────────────────────┘└────────────────────────┘            │
│ Network 1 Device │
│ ┌ Card (6 Col)───────────┐ │
│ └────────────────────────┘                                      │
│ ───────────── Total 5 Devices · All Displayed ───────────── │
└───────────────────────────────────────────────────────────────┘
```

- Group header `h2` = category name (`deviceCategoryLabel()`), count on right; group order = `DEVICE_CATEGORY_ORDER` (existing constant), no sort control.
- **2 columns, not 3**: card contains "name + category·span + status + up to 5 specs + 2–3 lines description + link", at 3 columns each column ~1/3 wide causes specs and description to wrap repeatedly. Single-card group (e.g., "Network") occupies only 1 column (spanning would make it look like a featured device).
- Do not render empty groups (K2 homologous rule).

### 3.2 Mobile (≤ 768)

```
Devices · Gear
Devices
lede
──────────────
[5 Devices][5 In Use]
[N Specs][2026-11-04]
[Filter (1) ▾] 5 Devices
Computer 4 Devices
[Card]
[Card]
[Card]
[Card]
Network 1 Device
[Card]
──── Total 5 Devices · All Displayed ────
```

- Single column; `--space-8` between group headers.
- Spec chips allow 2 columns (`grid-template-columns: repeat(2, minmax(0,1fr))`); wrap long specs without truncation.

### 3.3 Breakpoint switching behavior

| Breakpoints | KPI | Filter | List | Group spacing | Cards |
|---|---|---|---|---|---|
| ≥1280 | 4 × 1 row | Single-row sticky | 2 columns | `--space-12` | Desktop spec |
| 1024–1279 | 4 × 1 row | Single-row sticky | 2 columns | `--space-12` | Desktop spec |
| 769–1023 | 2 × 2 | Single row does not stick to top | 1 column | `--space-8` | `Card padding="md"` |
| ≤768 | 2 × 2 | Collapsed `<details>` | 1 column | `--space-8` | `Card padding="md"`, spec 2 columns |

### 3.4 KPI data mapping

| # | Label | Value source | Unit | Icon | Notes |
|---|---|---|---|---|---|
| 1 | Devices | `items.length` | Unit | `tabler:devices` | — |
| 2 | In use | `status === "in-use"` | Unit | `tabler:bolt` | Show 0 |
| 3 | Spec | `new Set(specs.flat())` deduplicated count | Item | `tabler:cpu` | 0 shows 0 (four blocks fixed) |
| 4 | Data updated | `feed.updated` | — | `tabler:clock` | stale → badge; empty value shows `—` |

### 3.5 Filter area

| Group | Type | Option | Filter attribute |
|---|---|---|---|
| Category | Single-select | All / Computer / Display / Network / Audio / Peripherals / Other (**only render categories with data**; same order as `DEVICE_CATEGORY_ORDER`) | `data-category` |
| state | Single-select | All / In use / Spare / Retired (do not render zero counts) | `data-status` |

- Current status: Category = Computer 4 / Network 1; Status = In use 5; therefore, only 2 category options and 1 status option appear today (per K2).
- Cross-group AND: Select "Computer + In use" → only show cards in use within the Computer group; the entire Network group disappears.
- Group header counts **still show the group total** under filtering (do not change to `x / y`), because since there is only one category in the group, changing the number would change the group header semantics to "filter results" — the device page group header is "navigation," not "count." **Exception: Skill page** (see 4.5).
- Control forms and states see §1.6.2 / §1.6.3.

### 3.6 Card family (`DeviceCard` v2)

| Part | Spec | token |
|---|---|---|
| Container | Same as ProjectCard: `Card variant="interactive" padding="md"` | `Card`（DESIGN §5.6.5） |
| head | 3 columns `auto minmax(0,1fr) auto` | — |
| Sequence number | `--font-mono` / `--text-xs` / `--color-fg-subtle` / `aria-hidden` | — |
| Name | **sans** (technical name sans-serif), `--text-lg` / 600 / `--leading-snug`; max 2 lines, **no ellipsis**; `overflow-wrap: anywhere` | `--color-fg-heading` |
| meta | Category `·` time span; `--text-sm` / `--color-fg-muted`; when span omitted show only category (no guess beyond "present") | — |
| Status badge | In use → `success`; standby → `info`; retired → `neutral`; unknown → `neutral` "unknown" | status tokens |
| Spec | `<ul>` 2-column grid (`gap: --space-1 --space-3`); each chip: `--color-bg-sunken` / `--radius-xs` / `padding: --space-1 --space-2` / `--font-mono` / `--text-xs` / `--color-fg-code`; empty array does not render `<ul>` | — |
| Description | `--text-sm` / `--leading-relaxed` / clamp 3 | `--color-fg-default` |
| Link | Same as ProjectCard | `--color-fg-link` |
| hover | Same as ProjectCard | — |

**Prohibited**: specs joined by commas on one line (high scan cost), name in serif (model not a title), status dot only.

### 3.7 Four states

| Category | Trigger | Rendering | Acceptance selectors |
|---|---|---|---|
| No data | `PUBLIC_DEVICES_STATE=empty` | Header + section header + `DataState kind="empty"` (icon `tabler:devices`, title "No device records yet") | `[data-devices-status="empty"]` + `[data-devices-empty]` |
| Loading | `PUBLIC_DEVICES_STATE=loading` | 4 skeleton blocks + filter skeleton + 2 card skeletons; `aria-busy` | `[data-devices-status="loading"]` |
| Failure | `PUBLIC_DEVICES_STATE=error` | `DataState kind="error"` (Alert + reason + retry link) | `[data-devices-error]` |
| Boundary B-1 | Overlong device name | 2 rows, no omission, `overflow-wrap: anywhere` | No horizontal overflow |
| Boundary B-2 | Many spec items (> 8) | Chip grid adds rows automatically without truncation; the card grows taller accordingly, and cards in the same row stay equal height (grid stretch) | — |
| Boundary B-3 | Empty group (0 devices in a category) | Group not rendered | Group count = `data-devices-groups` |
| Boundary B-4 | Unknown category / status | Neutral badge + original `data-*` kept; category name falls back to "Other" | Badge text |
| Boundary B-5 | Last page | `共 N 台设备 · 已全部显示` | `.entity-list__end` |
| Boundary B-6 | ≥24 devices | Density level | `[data-density="compact"]` |
| Boundary B-7 | Filter no results | "No matching devices" + clear filters | `[data-empty="filtered"]` |
| Boundary B-8 | `dropped > 0` | notice row | `[data-devices-dropped]` |

### 3.8 a11y and focus order

`skip-link → 页头导航 → 类别组 → 状态组 → 清除 → 分组内卡片（按组顺序、组内视觉顺序）→ 末页 → 页脚`。

- Group container `role="group"` + `aria-label` ("category", "status"); don't make the chip group a `tablist` (no panel semantics, `aria-pressed` is more accurate).
- Each `<section>` has a `aria-labelledby` pointing to its own `h2`.
- Status badge is read as text; `data-device-status` is for implementation and e2e only, not part of the accessible name.

### 3.9 Differences from the current state (implementation must change)

- `.device-grid__item:only-child { grid-column: 1 / -1 }` in `entities-b.css` **removed**: single-card groups take only 1 column (§3.1).
- Grid column width changes from `minmax(min(100%, 28rem), 1fr)` to 2 columns / 1 column (no more rem literals).
- Page header `entities-chip` row removed; KPIs moved into §1.5; page header / section header / empty & error states / card shell switch to `PageHero` / `SectionHead` / `DataState` / `Card`.
- Specs change from a single-row chip string to a 2-column grid (§3.6); card height may grow with the number of spec entries.
- Unknown `status` / `category` get a neutral fallback (B-4); contract layer and gate unchanged.

---

## 4. Skills page `/skills/`

### 4.1 Desktop primary layout (≥ 1280)

```
┌ ── Skill · Capability Map ─────────────────────────────────────────────┐
│ Skills │
│ Grouped by "Problem Domain"... │
│ ───────────────────────────────────────────────────────────── │
│ ┌ 4 Domains ┐┌ 19 Skills ┐┌ 2 Deep Dives ┐┌ Data Updated 2026-11-01 ┐ │
│ ┌ Sticky Filter Bar ─────────────────────────────────────────────┐ │
│ │ Domain: All 4 · Frontend & Design System 5 · Automation & Backend 5... 19 Skills Clear Filter │
│ │ Level: All 19 · Exploring 1 · Regular 6 · Proficient 10 · Deep Dive 2 │ │
│ │ Scale Legend: ▮▯▯▯ Exploring ▮▮▯▯ Regular ▮▮▮▯ Proficient ▮▮▮▮ Deep Dive │ │
│ └─────────────────────────────────────────────────────────┘    │
│ ┌ Group Panel (6 Col)──────┐┌ Group Panel (6 Col)──────┐ │
│ │ 01 Frontend & Design System 5 ││ 02 Automation & Backend 5 │ │
│ │ Name Proficient ▮▮▮▯ ││... │ │
│ │ Notes... ││ │ │
│ └───────────────────────┘└───────────────────────┘              │
│ ┌ Group Panel (6 Col)──────┐┌ Group Panel (6 Col)──────┐ │
│ │ 03 Infrastructure 5 ││ 04 Collaboration & Process 4 │ │
│ └───────────────────────┘└───────────────────────┘              │
│ ─────── Total 4 Domains · 19 Skills · All Displayed ─────── │
└───────────────────────────────────────────────────────────────┘
```

- Group panel 2 columns (≥1280); 1024–1279 drops to a single column (panel content rows are long; 1/2 width would squeeze "name + level + scale" into two lines).
- Scale legend inside filter bar last row: 4 groups "tick + label", `--text-xs` / `--color-fg-muted`, `gap: --space-4`; ≤768 wraps to 2×2.
- Group order: by group `updated` descending (current), UI provides no sort control.

### 4.2 Mobile (≤ 768)

```
Skills · Capability Map
Skill
lede
──────────────
[4 Domains][19 Skills]
[2 Deep Dives][2026-11-01]
[Filter (1) ▾] 19 Skills
▮▯▯▯ Exploring ▮▮▯▯ Regular
▮▮▮▯ Proficient ▮▮▮▮ Deep Dive
01 Frontend & Design System 5 Skills
Name Proficient ▮▮▮▯
2024 · Notes (2 lines)
────────────────────
02 Automation & Backend 5 Skills
…
──── Total 4 Domains · 19 Skills · All Displayed ────
```

- Single column; skill rows under group header separated by `border-block-start: 1px --color-border-subtle`, first row no border.
- Inline layout: `名称（1fr）｜等级文字（auto）｜刻度（auto）`; notes on new line, `--text-sm` / clamp 2.
- Tier text may hide at ≤450 (tick only)? **Not allowed**: tier must always have text (N5), tick is decorative.

### 4.3 Breakpoint switch behavior

| Breakpoints | KPI | Filter | Group panel | Skill row | legend |
|---|---|---|---|---|---|
| ≥1280 | 4 × 1 row | Single-row sticky | 2 columns | 3-column grid (name/tier/tick) | 1 row 4 groups |
| 1024–1279 | 4 × 1 row | Single-row sticky | 1 column | Same as above | 1 row 4 groups |
| 769–1023 | 2 × 2 | Single row does not stick to top | 1 column | Name + tier/tick same column wrap | 2 × 2 |
| ≤768 | 2 × 2 | Collapsed `<details>` | 1 column | Same as above | 2 × 2 |

### 4.4 KPI Data Mapping

| # | Label | Value source | Unit | Icon | Notes |
|---|---|---|---|---|---|
| 1 | Domain | `items.length` (group count) | items | `tabler:tags` | Current `tabler:categories` **not in sprite closed set**, renders `?`; this card fixes both |
| 2 | Skill | Sum of each group `items.length` | Item | `tabler:tool` | — |
| 3 | Deep Dive | `level === "deep"` count | Item | `tabler:brain` | Show 0 too ("no deep-dive items" is a fact) |
| 4 | Data updated | `feed.updated` | — | `tabler:clock` | stale → badge; empty value shows `—` |

### 4.5 Filter Bar

| Group | Type | Option | Filter attribute |
|---|---|---|---|
| Domain | Single-select | All + each group title (zero count not rendered; All shown when groups ≥ 1) | `data-group-id` |
| Level | Single-select | All / Exploring / Common / Proficient / Deep Dive (zero count not rendered) | `data-level` |

- Group header count: no filter `5 项`; with filter `3 / 5 项` (skill page header is "how many left in this group", unlike device page — because skill group members are same-type content, readers filtering by level do need to know remaining per group).
- "All" count = total skills (19).
- Cross-group AND; **domain and level can both be active**.
- Control form and states see §1.6.2 / §1.6.3; only difference on this page is **group header count changes with filter** (`3 / 5 项`).

### 4.6 Group Panel & Skill Row

| Part | Spec | token |
|---|---|---|
| Panel | `Card variant="flat" padding="md"`（surface / `1px` subtle / `--radius-lg` / `--space-6`） | `Card`（DESIGN §5.6.5） |
| Group Header | `auto minmax(0,1fr) auto`; index mono `--text-xs` `--color-fg-subtle`; title `--font-serif` `--text-xl` 600 `--leading-tight`; desc `--text-sm` `--color-fg-muted` clamp 2; count `--text-sm` `--color-fg-muted` `tabular-nums` | — |
| Line | `grid-template-columns: minmax(0,1fr) auto auto`; `gap: --space-3`; `padding-block: --space-3`; row gap `1px --color-border-subtle` (none on first row) | — |
| Name | sans `--text-base` 600 / `--color-fg-default`；`overflow-wrap: anywhere` | — |
| Level | `--text-xs` 600 / `--color-fg-muted`; no separate color (level is not a status) | — |
| Scale | `SkillMeter`: 4 segments, each `inline-size: --space-5`, `block-size: --space-1`, `--radius-pill`, `gap: --space-1`; lit `--color-accent-solid`, dim `--color-border-subtle`; `aria-hidden` | — |
| Notes | `--text-sm` / `--leading-normal` / `--color-fg-muted` clamp 2; `since` prefix `--font-mono` / `--text-xs` / `--color-fg-subtle` + `·` | — |
| hover | **None** (row not clickable; adding hover to non-clickable row is deceptive) | — |

### 4.7 Four States

| Category | Trigger | Rendering | Acceptance selectors |
|---|---|---|---|
| No data | `PUBLIC_SKILLS_STATE=empty` | Page header + section header + `DataState kind="empty"` (icon `tabler:tool`, title "No skill entries yet") | `[data-skills-status="empty"]` |
| Loading | `PUBLIC_SKILLS_STATE=loading` | 4 skeleton blocks + filter skeleton + 2 panel skeletons | `[data-skills-status="loading"]` |
| Failure | `PUBLIC_SKILLS_STATE=error` | `DataState kind="error"` (Alert + reason + retry link) | `[data-skills-error]` |
| Boundary B-1 | Overlong skill name / note | Name 2 lines, note 2 lines; scale and level always align with the first line of the name (`align-items: baseline`) | No horizontal overflow |
| Boundary B-2 | A single group has many skills (> 12) | Panel grows naturally; 2-column panels in the same row stretch to equal height (grid stretch), leaving no broken background | — |
| Boundary B-3 | Empty category / empty group after filtering | Panel not rendered | Panel count = visible subset of `data-skills-groups` |
| Boundary B-4 | Unknown level | Text "Unknown" + scale with 0 segments; no error thrown | Text |
| Boundary B-5 | Last page | `共 N 个领域 · M 项技能 · 已全部显示` | `.entity-list__end` |
| Boundary B-6 | ≥24 items | Density tier (row `padding-block: --space-2`) | `[data-density="compact"]` |
| Boundary B-7 | Filter no results | "No matching skills" + clear filters | `[data-empty="filtered"]` |
| Boundary B-8 | `dropped > 0` | notice row | `[data-skills-dropped]` |

### 4.8 a11y and focus order

`skip-link → 页头导航 → 领域组 → 等级组 → 清除 → 面板 1 行（无链接则跳过整组）→ 面板 2 … → 末页 → 页脚`。

- Skill rows are **not focusable** (no links, no expansion) → a panel may contain no focusable elements at all, which is allowed (Tab jumps straight to the next panel/footer).
- Level and scale: the text is semantic, the scale is `aria-hidden`; screen readers announce only "Proficient", not "four squares".
- Group heading `h2`, inline name `h3` (consistent with DESIGN's h1→h2→h3 hierarchy).

### 4.9 Differences from the current state (must change in implementation)

- Page header `tabler:categories` **is not in the sprite closed set** (`src/components/Icons/sprite.ts`), currently rendered as `?`; switch to `tabler:tags`.
- `entities-chip` meta info row removed; KPIs migrated into §1.5; the "how to read tiers" legend moves into the filter area; page header / section header / empty and error states / panel shell switch to `PageHero` / `SectionHead` / `DataState` / `Card`.
- `SkillGroup.astro` → `SkillGroupPanel`: group heading kept, skill rows split into `SkillRow` (3 inline columns + note row), no longer using the "scale bar as the only level clue" layout.
- `.skill-groups` changes from a single column to a two-column panel grid at ≥1280; row spacing inside panels uses `--space-3`.
- Filter options are generated from data (4 fixed level tiers, domains generated per group); zero counts are not rendered.

---

## 5. Component spec table

### 5.0 Cross-card alignment (read first: why not build components from scratch)

The concurrent `26-m8-6-component-inventory.md` inventory conclusions require extracting 3 shared pieces for M8 content pages (`PageHero` / `SectionHead` / `DataState`, foundation card **not yet landed**), and explicitly rule out "page shell / numbering / Pagination / new Skeleton / card props extension" as not to be done. **This spec aligns with it and does not build a second set**:

| Requirement | Adopt | Source | Differences from this spec |
|---|---|---|---|
| Page header (kicker/h1/lede/divider) | `PageHero` | M8-6 §7.1（`UI/molecule`） | `meta` passes empty (numbers handled by KPI) |
| Section header (h2 + right-side description) | `SectionHead` | M8-6 §7.2（`UI/atom`） | `meta` pass count string (i18n assembled by page) |
| empty state / error state | `DataState`（`kind="empty" \| "error"`） | M8-6 §7.3（`UI/molecule`） | no filter results = `kind="empty"` + custom icon/copy + `action` place 'clear filter' |
| Card shell | `Card variant="interactive" padding="md"` | DESIGN §5.6.5 (`UI/atom`, already in use) | Card only writes **internal** layout; border/radius/shadow/hover/focus-within/reduced-motion all handled by Card |
| loading skeleton | `Skeleton` (atom, already exists) | DESIGN §5.6.12 / `UI/atom/Skeleton.astro` | only merge into preview branch, don't change props |
| Pagination | not enabled | consistent with M8-6 O4 | last page uses inline marker (§1.7.4), Pagination only registers |

Thus, **only 8 new C-layer page components added this round** (`KpiRow`, `KpiTile`, `FilterBar`, `FilterChip`, `StatusPill`, `SkillGroupPanel`, `SkillRow`, `SkillMeter`). C layer is the existing 'page display component' ownership layer (`src/components/C/`: ProjectCard / DeviceCard / SkillGroup already here), **not counted in the 12 core atom denominator**, so no trigger for `verify-component-inventory`'s P9 expansion decision.

**Dependency order**: three implementation cards depend on M8-6 foundation card (`PageHero` / `SectionHead` / `DataState`) landing. If foundation card not merged and must run in parallel: header implements per §1.4 inline spec, block header uses existing `entities-section__head`, empty/error states reuse existing markers, **no second set of component files created**; after foundation card merged, unified replacement (replacement only changes reference, not layout).

### 5.1 Summary Table

**A. Reuse (don't reinvent)**

| Component | Z-index | used in | how to use this spec | a11y handled by component |
|---|---|---|---|---|
| `PageHero` | molecule | three-page header | pass kicker/title/lede; `meta=[]`; `divider` default | single `h1`, short `aria-hidden`, `id` for `aria-labelledby` |
| `SectionHead` | atom | three-page block header / device and skill group header | `title` + `meta` (count) + `id` | `h2` no skipping levels, `id` required, ≤768 wrap |
| `DataState` | molecule | three-page empty state / error state / no filter results | empty：icon+title+message；error：title+message+code+action | Static empty state lacks `role=status`; error uses Alert `role=alert` |
| `Card` | atom | Project card / Device card / Skill panel shell | `variant="interactive"` (project/device) or `flat` (skill panel), `padding="md"` | `focus-within` focus ring, hover only `hover:hover`, reduced-motion |
| `Button` / `Link` / `Tag` / `Alert` / `Icon` | atom/molecule | Clear filters, retry, tech stack, error message, icon | Follow their own specs; do not extend props | Own specs |

**B. New (C layer, `src/components/C/`)**

| Component | Z-index | Props (key) | state | Size / token key points | a11y key points |
|---|---|---|---|---|---|
| `KpiRow` | molecule | `items: KpiTile[]` | default (entire block not rendered when `status!=="ok"`) | 4/2 column; gap `--space-4`/`--space-3` | `<dl>` semantics; not focusable |
| `KpiTile` | atom | `label`、`value`、`unit?`、`icon?`、`stale?` | default / stale | surface + `--radius-lg` + `--space-5`; value `--text-2xl` | `dt`/`dd` paired; badge carries text |
| `FilterBar` | organism | `groups`、`result`、`clearLabel`、`collapsedLabel` | default / filtered / no-results / collapsed / expanded | Sticky top ≥1024; panel `max-block-size: calc(--layout-content / 3)` | `role="group"`；`aria-live`；`<details>` |
| `FilterChip` | atom | `label`、`value`、`count?`、`selected` | default / hover / focus-visible / selected | Height `--space-9` (desktop)/`--space-11` (≤1023); `--radius-pill` | `aria-pressed`; check icon as second channel |
| `StatusPill` | atom | `label`、`tone: success\|info\|neutral\|warning` | Static 4 tones | `--radius-pill`; height `--space-6`; `--text-xs` | Text is the semantics; `data-*` not part of the name |
| `SkillMeter` | atom | `value (1–4)`、`max=4` | Static | Segment `--space-5` × `--space-1`; gap `--space-1` | `aria-hidden`; text provided separately |
| `SkillGroupPanel` | organism | `group`、`index`、`locale`、`visibleCount?` | default / filtered / empty (not rendered) | Card shell + `--space-6`; group header `--text-xl` | `<section aria-labelledby>`; `h2`/`h3` no level skipping |
| `SkillRow` | molecule | `skill`、`locale` | default / long-text | Row `padding-block: --space-3`; 3-column grid | Not focusable; level has text |

**C. Page inline (explicitly not extracted as component)**

| Item | Reason |
|---|---|
| Last page marker (`共 N 个项目 · 已全部显示`) | 3 locations each 6 lines CSS, extracting component costs Props/States/a11y three sets of docs; copy also needs i18n (M8-6 O3/O4 same criteria) |
| Density tier `data-density="compact"` | Attribute on page container, not a component |

**Modify existing components**: `ProjectCard` / `DeviceCard` / `SkillGroup` (→`SkillGroupPanel`) only change **internal layout** and shell switches to `Card`; `props` not added (`dense` uses container `data-density` to drive styles, no interface change).

C-layer component `Props` naming follows DESIGN §5.5: `variant` governs shape, `tone` governs color, `size` governs scale, states use native attributes.

- If PO deems a C-layer component should be promoted to system atom (e.g. `StatusPill`), open separate M9 card: add Props/States/a11y docs + update `component-inventory.json` + make it appear in `/design/atoms/`, and first settle P9 denominator decision.

### 5.2 `FilterBar`

**Props**

| Name | Type | default | Description |
|---|---|---|---|
| `groups` | `{ id, label, kind: "single"|"multi", attr: string, options: { value, label, count }[] }[]` | — | Options generated by page from real data; `count = 0` options **not included in array** |
| `result` | `{ visible: number, total: number, unit: string }` | — | Count copy assembled by page, component does not write natural language |
| `clearLabel` / `collapsedLabel` | `string` | — | i18n injected by page |

**States**: default / filtered / no-results / collapsed / expanded (matrix see §1.6.3). `disabled` N/A — filter bar not rendered when data unavailable.

**Consumed tokens (allowlist)**: `--color-bg-canvas`, `--color-bg-surface`, `--color-bg-hover`, `--color-bg-selected`, `--color-fg-default`, `--color-fg-muted`, `--color-border-subtle`, `--color-border-default`, `--color-border-strong`, `--color-border-accent`, `--color-ring-focus`, `--space-1…6`, `--space-9`, `--space-11`, `--radius-xs/md/lg/pill`, `--text-xs/sm`, `--leading-none/normal`, `--font-weight-medium/semibold`, `--z-sticky`, `--layout-header-height`, `--layout-content`, `--duration-fast`, `--ease-standard`.

**Prohibitions**: horizontal scroll containers, custom dropdowns (native `<select>` also disallowed — options have counts and multi-select; native controls can't do this and styling is not controllable), reordering items during filtering, turning chip into `<a href>` (does not produce a URL).

### 5.3 `FilterChip`

| state | Visual | ARIA |
|---|---|---|
| default | transparent background / `1px --color-border-default` / `--color-fg-default` | `aria-pressed="false"` |
| hover（`hover:hover`） | `--color-bg-hover` + `--color-border-strong` | — |
| active | Same as hover (no displacement) | — |
| focus-visible | 2px `--color-ring-focus` + offset 2px | — |
| selected | `--color-bg-selected` + `1px --color-border-accent` + check icon | `aria-pressed="true"` |

- Count `<span>`: `--text-xs` / `tabular-nums` / `--color-fg-muted` (`--color-fg-default` when selected, because `fg-muted` on `bg-selected` light is only 4.11, see Appendix C).
- Pointer target: desktop `min-block-size: --space-9`; ≤1023 `--space-11`.
- **`disabled` not applicable** (zero-count options do not render; the entire filter section does not render when data is unavailable).
- Prohibitions: using background color alone to indicate selection; no `type="button"`; `aria-pressed` out of sync with visuals.

### 5.4 `KpiTile` / `KpiRow`

- Props: `label`, `value` (number|string), `unit?`, `icon?` (closed-set name), `stale?`, `hint?` (supplement after `<dd>`, currently unused).
- States: default / stale. **No hover / focus / disabled** (non-interactive).
- Size: see §1.5; value `--text-2xl`, label `--text-xs`.
- a11y: `<dl>` → `<div>` → `<dt>`/`<dd>`; icon `aria-hidden`; `stale` logo is text, screen reader accessible.
- Prohibitions: making KPI a button, hiding 0 values (except category 2/3, see page mappings), using `--text-display`.

### 5.5 `StatusPill`

| tone | Scenario | Color | Border |
|---|---|---|---|
| `success` | In progress / In use | `--color-status-success-fg` on `--color-status-success-bg` | `--color-status-success-border` |
| `info` | Under maintenance / Standby | `--color-status-info-fg` on `--color-status-info-bg` | `--color-status-info-border` |
| `neutral` | Archived / Retired / Unknown | `--color-fg-muted` on transparent | `--color-border-default` |
| `warning` | Reserved (data expired, etc.) | `--color-status-warning-fg` on `--color-status-warning-bg` | `--color-status-warning-border` |

- Structure: `<span class="status-pill" data-tone>` + dot (`--space-1` square, `--radius-pill`, `background: currentColor`) + text; `--text-xs` / 600 / `--leading-none` / `padding: --space-1 --space-3` / `--radius-pill`.
- a11y: text must be in DOM; dot `aria-hidden`. Do not use color alone.

### 5.6 `SkillMeter` / `SkillRow`

- `SkillMeter`: 4 segments; `value` determines number of bright segments; `aria-hidden="true"`; does not accept color props (bright segments fixed at `--color-accent-solid`, dark segments fixed at `--color-border-subtle`).
- `SkillRow`: 3-column grid; name `--text-base` 600; level text `--text-xs` 600; remarks `--text-sm`; `since` mono `--text-xs`.
- States: default / long-text (clamp active). No hover (row not clickable).
- Prohibited: percentages, progress-bar animations, full-row background color by level.

### 5.7 Card Trio

| Component | Key Differences | Mandatory Content | Optional Content |
|---|---|---|---|
| `ProjectCard` | Serial Number + Status + Period/Role | Title, Status, Summary, Tech Stack | Number of points (data-driven, max 3), Role (not rendered if default) |
| `DeviceCard` | Serial Number + Status + Category/Span | Name, Status, Spec, Description | Span (defaults to Category only), Link (can be empty) |
| `SkillGroupPanel` | Group Title + Group Count + Row List | Group Title, Skill Name, Level Text | Group Description, Remarks, `since` (all optional) |

Common Prohibitions: Clickable entire card, card hover displacement, embedded `<button>` within card, using `--shadow-*` for decoration outside of hierarchy.

**Use `Card` for all shells** (DESIGN §5.6.5 / M8-6 §6.1): `ProjectCard` / `DeviceCard` use `variant="interactive" padding="md"` (hover = border-default + shadow-3, focus-within focus ring, reduced-motion handled entirely by Card); `SkillGroupPanel` use `variant="flat" padding="md"`. None of the three **should include borders/radius/shadow/padding**; only define internal grid and typography.

### 5.8 Status Components (all reuse `DataState` + inline in page)

#### 5.8.1 Empty State (`DataState kind="empty"`)

`variant="data"` (empty data): `icon` = `tabler:folders|devices|tool`, `title`/`message` provided by page `copy`, **do not pass `action`**.
`variant="filtered"` (no filter results): same `kind="empty"`, `icon` = `tabler:focus-centered`, `title` = "No matching...", `message` = one line of action suggestion, `action` slot contains `Button variant="ghost" size="md"` "Clear Filters".
Size, radius, title hierarchy, and `role` semantics are all handled by `DataState` (M8-6 §7.3): icon radius `--space-12`, title `<h2>` `--text-xl`, **do not add `role="status"` for static empty states**.
**Prohibited**: Writing a separate empty state CSS in the page; two empty states must share `DataState` and only differ via props.

#### 5.8.2 Loading Skeleton (reuse `Skeleton` atom)

In preview branch: 4 × `Skeleton variant="block"` for KPI, 1 × `Skeleton variant="text"` for filter bar, 2 × `Skeleton variant="block"` for cards; pass `loadingLabel` to each (i18n, e.g., "Loading projects").
Component includes `role="status"` + `aria-busy="true"` + `aria-live="polite"`, shape `aria-hidden`; **do not add spinner, progress percentage, or placeholder text**.
`Skeleton` block height is determined by parent container (do not pass `ratio`): KPI block `block-size: --space-14`, card block `block-size: --space-24`.

#### 5.8.3 Error State (`DataState kind="error"`)

`title` ("...failed to load") + `message` ("rest of page unaffected") + `code` (`issue.code`, DataState renders mono reason line) + `action` slot's `Link` "Reload this page".
**Prohibited**: render error as empty state (semantics differ), dump stack trace on page, use `danger` red — broken data file is not user's fault, `warning` is more accurate.

#### 5.8.4 End-of-List Marker (inline on page, not a component)

| Variant | Structure | This Round |
|---|---|---|
| `complete` | Copy only: `共 N 个项目 · 已全部显示` | **Enabled** |
| `partial` | Copy + "N more items hidden" (when data exceeds limit and implementation chooses collapse) | Not Enabled (K3) |
| `paginated` | `Pagination` (§5.6.10) + `第 x / y 页`; `current === total` "Next" renders as `<span aria-disabled="true">`, no dead link | Not Enabled, **spec logged**: if static pagination (`/projects/page/2/`) enabled later, end state expressed by `Pagination`'s built-in boundary rules, no new visuals added |

---

## 6. Empty / Boundary State Checklist (master table, shared by impl & acceptance)

| Page | state | Trigger (real) | DOM Contract | Visual Target | Acceptance |
|---|---|---|---|---|---|
| All | No data | `status=empty` | `[data-<page>-status="empty"]`、`[data-<page>-empty]` | §1.8.1 | e2e: section header + empty state visible; KPI/filter not in DOM |
| All | Loading | `PUBLIC_<PAGE>_STATE=loading` | `[data-<page>-status="loading"]`、`[aria-busy="true"]` | §1.8.2 | e2e: skeleton count; `aria-busy`; no real entries |
| All | Failure | `status=error` | `[data-<page>-status="error"]`、`[data-<page>-error="code"]` | §1.8.3 | e2e: `role="alert"`; reason code; retry link 200 |
| All | Partial Dropped | `dropped>0 && status=ok` | `[data-<page>-dropped]` | §1.8.4 B-8 | e2e: notice text contains number |
| All | Filter no results | Filter yields 0 visible | `[data-empty="filtered"]` | §1.8.4 B-7 | e2e: clear restores full set |
| All | Last page | `status=ok` | `.entity-list__end` | §1.7.4 | e2e: text contains total |
| All | Data Exceeds Limit | Visible ≥ 24 | `[data-density="compact"]` | §1.7.3 | Unit test / synthetic data (no real data) |
| Projects | Long Title | Long `title` | — | 2-line clamp | No horizontal overflow |
| Projects | extreme counts | ≥1000 | — | thousands separator | text matching |
| Devices | Overlong device name | Long `name` | — | 2 lines, no ellipsis | No horizontal overflow |
| Devices | unknown state | unknown enum | `data-status` original value | neutral "unknown" | Text |
| Devices | empty category | 0 items in group | Group not rendered | — | group count assertion |
| Skill | extra-long note | Long `note` | — | 2-line clamp | No horizontal overflow |
| Skill | empty group | `items: []` | Panel not rendered | — | panel count assertion |
| Skill | all levels filtered out | empty group after filtering | panel not rendered + filtered empty state | §1.8.4 B-7 | e2e |
| All | last pagination page | — | `Pagination` last page | §5.8.4 | Registered in spec; not rendered this round |

**Criteria for the four state types**: `无数据` and `筛选无结果` must be **two sets of copy, two tests**; `加载中` can only be a preview state (the page must not fake loading at runtime); `失败` must keep the page header and not hide the reason code.

---

## 7. Visual regression baseline capture scope

### 7.1 Page-level (extending the existing `e2e/pages.visual.spec.ts`)

| Page | Theme | Viewport | Snapshot count |
|---|---|---|---|
| `/projects/`、`/devices/`、`/skills/` | light + dark | 375 / 768 / 1280 | 3 × 2 × 3 = **18** |

- Existing 7 pages × 6 = 42 → plus three pages = **60 snapshots / platform** (60 each for `pages` and `pages-linux`, 120 total).
- Platforms: generated on macOS, verified on Linux CI; **no impersonating each other**; thresholds follow `playwright.config.ts` (macOS `maxDiffPixelRatio: 0.001`, Linux `maxDiffPixels: 0`).
- Generation command (local):
  `pnpm visual:build:pages && pnpm exec playwright test e2e/pages.visual.spec.ts --update-snapshots --project=chromium-pages`
- `ci.yml` has **3 hard-coded 42s** that must be changed in the same batch: job name `visual (atoms 72 + pages 42 …)` and two `grep -qE "^ +42 passed"` spots (pass 1/2 and 2/2). Changing pages without changing assertions = guaranteed red CI.

### 7.2 State-level (new `e2e/pages.entities-states.visual.spec.ts`)

| state | Page | Viewport | Theme | Snapshot count |
|---|---|---|---|---|
| empty / error / loading | projects / devices / skills | 1280 | light | 9 |
| empty / error / loading | projects / devices / skills | 375 | light | 9 |
| filtered-empty | projects / devices / skills | 1280 + 375 | light | 6 |

Total **24 snapshots / platform** (state layouts are orthogonal to the theme; dark is covered by the color-pair table in DESIGN §3.4.7 + axe, so no separate dark baseline per state; add one later if dark-specific issues emerge).

- States are driven by build-time `PUBLIC_<PAGE>_STATE` (empty state / error state follow the status quo; `loading` is the **preview value** newly added by this spec, see §1.8.2).
- State baselines are likewise built only from fixtures, with no connection to the private content repo.

### 7.3 Breakpoints and themes that must enter the baseline (by scope of change)

| Page | Breakpoints | Theme | Reason |
|---|---|---|---|
| Three pages | 375 (mobile) | light + dark | Collapsed filters, single column, and 44px targets all surface here |
| Three pages | 768 (breakpoint boundary) | light + dark | The real boundary of the 4-column → single-column switch (`width < 768`) |
| Three pages | 1280 (desktop) | light + dark | Steady state of 2 columns / sticky filters |

- **Not in the baseline**: 1440 / 1024 (same grid as 1280; visual differences come only from container padding, so an e2e width assertion suffices); `/en/` variants (asserted via overflow + text wrapping, avoiding doubling for every locale); expanded filter state / hover / focus (e2e evidence screenshots, not in the pixel gate).

### 7.4 Determinism rules (failing these makes the baseline pointless)

1. **No relative time in visible copy** (K1): the "N days ago" in `formatUpdated()` must not appear on the page; otherwise the baseline drifts every day.
2. Entity data comes from the in-repo `src/data/entities/*.ts` (unlike posts, it does not grow with the private repo), so the three pages can enter the page-level baseline; data changes must update the baseline in the same PR and note "data change" in the change description.
3. Third-party requests keep using the `pages.visual.spec.ts` stub (1×1 SVG for images, abort for the rest).
4. `deviceScaleFactor: 1`、`reducedMotion: "reduce"`、`animations: "disabled"`、`caret: "hide"`。
5. `MAX_SHOT_HEIGHT` (3600) is carried over; all three pages are far below the cap, no extra cropping.
6. The sticky filter bar may appear at the top of the second screen in `fullPage` screenshots — a known compositing artifact; using `position: static` to avoid it is **not acceptable** (that would change the real layout); when judging diffs, first check whether the bar shifted as a whole.

### 7.5 Prerequisites for the state baseline (3 things to do first)

1. The three page templates wire to the `PUBLIC_<PAGE>_STATE=loading` branch (§1.8.2); otherwise the loading state has no baseline to capture.
2. Add three items to the page-level visual spec's `PAGES`; `scripts/visual/build-pages-baseline.mjs` needs no change (entity data is not in `CONTENT_ARTICLE_BASE`).
3. Sync the projects in `playwright.config.ts` with the 3 counts in `ci.yml` (see §7.1); the state spec should share the same job as the page spec and run only once (layout is stable, no 2-pass stability verification needed).

---

## 8. Acceptance and self-check

### 8.1 Acceptance of this spec itself (`blog-design` → `blog-pm`)

| # | Criterion | Check method |
|---|---|---|
| A1 | All three pages have desktop primary + mobile versions, with breakpoint switches documented | §2.1–2.3, §3.1–3.3, §4.1–4.3 complete; §1.2 breakpoint table consistent with per-page tables |
| A2 | All four state types per page complete, ready for implementation | §6 master table ≥4 rows per page; DOM contract + trigger + visual + acceptance four columns no blanks |
| A3 | Colors / font sizes / spacing all reference registered tokens, no raw values | Appendix B grep check; body only contains token names, `1px`/`2px`, breakpoint literals |
| A4 | No changes to real data pipeline, no mock fallback | §0-4, §1.8.2, §1.6.5: filter only switches `hidden`; loading not normalized; no fetch |
| A5 | No new business features | No sort controls, no URL state, no pagination, no new fields; skills don't use `percent` (M8-1 optional fields display-only this round, not read) |
| A6 | Each page documents 'differences from current state' | §2.9 / §3.9 / §4.9: deprecated rules to delete, icons to change, chips to migrate all explicitly named |
| A7 | No conflict with M8-6 foundation components | §5.0: PageHero / SectionHead / DataState / Card / Skeleton all reused; only 8 new C-layer components; Pagination not enabled |

### 8.2 Card implementation acceptance (`blog-fe`, criteria in this spec)

- `gates:all` 8/8, `pnpm type-check`, `build:ci` page count does not regress.
- Page e2e: each of three pages covers `路由 200 / 单 h1 / 无横向溢出（390·768·1440，双主题）/ axe serious=0（含筛选展开态）/ 筛选（单选、多选、组合、清除、无结果）/ 三态（empty·error·loading）/ 末页标记`.
- Visual: `pages.visual` 60 passed twice (local + Linux CI); state baseline 24 passed.
- Performance: three-page JS increment ≤ 3KB (filter module); list page JS ≤ 28KB; no new third-party requests.
- Component placement: new components in `src/components/C/` (§5.1) — `verify-component-inventory` only scans `src/components/UI/**` and `src/components/Pages/**`, so won't turn red due to this round's additions; once someone puts component into `src/components/UI/**`, must first `node scripts/gates/verify-component-inventory.mjs --update` and add corresponding docs.
- Contrast: no new color pairs added; if added, test in Appendix A.3 first before implementation.

### 8.3 Raw Value Audit Command (run by `blog-qa` after impl complete)

```bash
# 1. Raw color values (these three related files must have 0 hits)
grep -nE '#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(' \
  src/styles/pages/entities.css src/styles/pages/entities-b.css \
  src/components/C/*.astro

# 2. Raw size values (allowlist: 0 / 1px / 2px / 768|1024|1280px breakpoints / percentages / vh)
grep -nE '[0-9]+(\.[0-9]+)?(px|rem|em)' <改动的 css/astro 文件> | grep -vE '(^|\W)(0|1px|2px)\b|(768|1024|1280)px'

# 3. Token gate
node scripts/gates/check-tokens.mjs
pnpm gates:all
```

Allowed literal list see Appendix B. **`line-clamp: 2|3`, `repeat(12|8|4, …)` are counts not lengths, allowed.**

---

## Appendix A · Token back-reference table (read-only reference values; implementation writes only token names in code)

### A.1 Metrics

| token | Registered values | Where this spec is used |
|---|---|---|
| `--space-1` | 4px | chip inner gap, dot, meter segment spacing |
| `--space-2` | 8px | KPI inner gap, chip inner gap |
| `--space-3` | 12px | hero gap, card inner gap, row padding |
| `--space-4` | 16px | KPI grid gutter, section header → list |
| `--space-5` | 20px | KPI padding, filter panel padding |
| `--space-6` | 24px | card padding (Card pad-md), desktop grid gutter, filter panel padding, last page top margin |
| `--space-8` | 32px | section spacing |
| `--space-9` | 36px | chip desktop min-height, skeleton bar height |
| `--space-11` | 44px | touch-state chip / clear button min-height |
| `--space-12` | 48px | group spacing, focus scroll margin, DataState empty-state padding (internal) |
| `--space-14` | 56px | KPI skeleton block height |
| `--space-16` | 64px | page bottom whitespace, large section spacing |
| `--space-24` | 96px | card skeleton height |
| `--layout-article` | 780px | DataState empty-state line width (internal), error message line width |
| `--layout-content` | 1200px | panel max-height derivation (÷3) |
| `--layout-header-height` | 64px | sticky offset, scroll margin |
| `--measure-prose` | 68ch | lede line width |
| `--radius-xs` | 4px | spec chip, stale badge |
| `--radius-md` | 8px | skeleton block, collapsible summary |
| `--radius-lg` | 12px | card, panel, filter panel |
| `--radius-pill` | 9999px | chip, badge, meter segment, empty-state icon circle |
| `--text-xs` | 12px | kicker, tag, count, reason code |
| `--text-sm` | 14px | meta, summary, chip, description |
| `--text-base` | 16px | lede, skill name |
| `--text-lg` | 18px | card title, empty-state title |
| `--text-xl` | 20px | group title |
| `--text-2xl` | 24px | KPI value |
| `--text-3xl` | 32px | mobile h1 |
| `--text-4xl` | 44px | desktop h1 |
| `--leading-none` | 1 | badge |
| `--leading-tight` | 1.25 | title, KPI value |
| `--leading-snug` | 1.4 | card title |
| `--leading-normal` | 1.65 | meta, tag, chip |
| `--leading-relaxed` | 1.8 | lede, summary, description |
| `--tracking-tight` | -0.02em | h1, KPI values |
| `--tracking-normal` | 0 | Body, KPI tag |
| `--tracking-wide` | 0.05em | kicker |
| `--shadow-3` | Card hover | Hover only |
| `--duration-fast` | 150ms | Hover / focus transition |
| `--duration-slower` | 500ms | Skeleton shimmer base cycle (×3) |
| `--ease-standard` | cubic-bezier | Default transition |
| `--ease-linear` | linear | Skeleton shimmer |
| `--z-sticky` | 20 | Sticky filter bar |

### A.2 Colors (use only these, and only in these scenarios)

| token | used in |
|---|---|
| `--color-bg-canvas` | Page bottom, sticky filter bar bottom |
| `--color-bg-surface` | KPI block, card, panel, accordion |
| `--color-bg-sunken` | Device spec chip |
| `--color-bg-muted` | Empty state icon circle (via DataState), skeleton block, density level background (if needed) |
| `--color-bg-hover` | Chip / row hover (`hover:hover`) |
| `--color-bg-selected` | Selected chip |
| `--color-fg-heading` | h1, card title, KPI value |
| `--color-fg-default` | Body, summary, chip text |
| `--color-fg-muted` | Meta, tag, count, empty state body, reason code |
| `--color-fg-subtle` | Index, `since` |
| `--color-fg-link` | Card link, retry link |
| `--color-border-subtle` | Card, panel, divider (decorative) |
| `--color-border-default` | Chip border, neutral badge, accordion summary (handles 3:1) |
| `--color-border-strong` | chip hover |
| `--color-border-accent` | Selected chip border |
| `--color-accent-solid` | Kicker short bar, bullet marker, meter active segment |
| `--color-ring-focus` | focus ring |
| `--color-status-success-{fg,bg,border}` | In-progress / active badge |
| `--color-status-info-{fg,bg,border}` | Maintenance / fallback badge |
| `--color-status-warning-{fg,bg,border}` | Data needs update badge, error state Alert, dropped notice |
| `--color-status-danger-*` | **Not for this round** (data corruption is not the user's fault) |

### A.3 Color pairs used (all from DESIGN §3.4.7, measured)

| Color pair | light | dark | Threshold | Source |
|---|---|---|---|---|
| `fg-default` / `bg-surface` | 9.39 | 9.69 | ≥4.5 ✓ | §3.4.7 |
| `fg-default` / `bg-canvas` | 8.95 | 10.57 | ≥4.5 ✓ | §3.4.7 |
| `fg-heading` / `bg-surface` | 17.09 | 14.57 | ≥4.5 ✓ | Appendix C re-measurement (KPI values / card titles) |
| `fg-heading` / `bg-canvas` | 16.29 | 15.89 | ≥4.5 ✓ | §3.4.7 |
| `fg-muted` / `bg-surface` | 4.87 | 4.71 | ≥4.5 ✓ | §3.4.7 |
| `fg-muted` / `bg-canvas` | 4.64 | 5.14 | ≥4.5 ✓ | §3.4.7 |
| `fg-default` / `bg-hover` | 8.49 | 8.73 | ≥4.5 ✓ | Appendix C (chip hover) |
| `fg-default` / `bg-selected` | 7.93 | 9.39 | ≥4.5 ✓ | Appendix C (selected chip and count) |
| `fg-link` / `bg-surface` | 8.42 | 4.72 | ≥4.5 ✓ | §3.4.7 |
| `fg-link` / `bg-canvas` | 8.02 | 5.15 | ≥4.5 ✓ | Appendix C |
| `fg-code` / `bg-sunken` | 8.49 | 8.73 | ≥4.5 ✓ | §3.4.7 (device spec chip) |
| `fg-default` / `bg-muted` | 8.05 | 8.94 | ≥4.5 ✓ | Appendix C (Empty state icons, text on density tiers) |
| `border-default` / `bg-canvas` | 3.04 | 3.32 | ≥3.0 ✓ | §3.4.7 |
| `border-default` / `bg-surface` | 3.19 | 3.04 | ≥3.0 ✓ | §3.4.7 |
| `border-strong` / `bg-surface` | 4.87 | 4.71 | ≥3.0 ✓ | Appendix C (chip hover boundaries) |
| `ring-focus` / `bg-canvas` | 6.43 | 5.15 | ≥3.0 ✓ | §3.4.7 |
| `status-success-fg` / `status-success-bg` | 4.60 | 5.62 | ≥4.5 ✓ | §3.4.7 |
| `status-info-fg` / `status-info-bg` | 8.49 | 8.73 | ≥4.5 ✓ | §3.4.7 |
| `status-warning-fg` / `status-warning-bg` | 4.58 | 4.97 | ≥4.5 ✓ | §3.4.7 |

**Color pairing prohibitions (FAIL in current audit; added to spec to prevent recurrence)**

| Color pair | light | dark | Conclusion |
|---|---|---|---|
| `fg-muted` / `bg-selected` | 4.11 | 4.56 | **light FAIL**: chip count for selected state must use `--color-fg-default` |
| `fg-muted` / `bg-muted` | 4.18 | 4.34 | **Double FAIL**: `bg-muted` must only contain decorative graphics or `fg-default` text |
| `fg-muted` / `bg-sunken` | 4.41 | 4.24 | **Double FAIL**: text on `bg-sunken` uses `--color-fg-code` (8.49 / 8.73) |

- Empty state icon on `bg-muted` circle: uses `--color-fg-default` (8.05 / 8.94); icon itself remains `aria-hidden` decorative.
- Color pairings not in Appendix A.3 = re-test first (Appendix C script) then implement; "looks dark enough" is not acceptable.

---

## Appendix B · Raw value whitelist (only allowed literals during implementation)

| Category | Allowed values | Basis |
|---|---|---|
| Length | `0` | G3 |
| Border | `1px` | G3 / Border Ground Rule |
| Focus ring width | `2px` | G4 |
| Breakpoints | `768px` / `1024px` / `1280px` | §3.10 closed set |
| Percentage / viewport | `100%`, `auto`, `100vh` (if needed) | G3 |
| Grid column count | `repeat(12 …)` / `repeat(8 …)` / `repeat(4 …)` / `repeat(2 …)` | Count is not length |
| line count | `line-clamp: 2` / `3` | Count is not length |
| Opacity | `0` / `1` (for `opacity`) | G3 |
| Icon name | `src/components/Icons/sprite.ts` closed set | Icon §5.6.6 |

**Any px / rem / em / hex / rgb / hsl not in this table = violation**, judged by §6.1 N1/N3.

> Existing exceptions that this card **will not fix**: mobile padding (12 / 10) for `.main` shell is in `base.css`, which is a frozen value from M6-1; the `minmax(min(100%, 28rem|30rem))` of device/project cards will be replaced by the 2-column implementation in this spec and will no longer be retained.

---

## Appendix C · Page-level contrast re-test (current run, reproducible)

The 25 lines of DESIGN.md §3.4.7 only cover "general color pairings in the token table"; this spec uses 6 sets of out-of-table pairings (KPI values, chip hover/selected, device spec chip, empty state icons), which must be **re-tested before being added to the spec** per §3.4.7 rules.

**Conclusion (light / dark)**

| Color pair | light | dark | Result |
|---|---|---|---|
| `fg-heading` / `bg-surface` | 17.09 | 14.57 | PASS（≥4.5） |
| `fg-default` / `bg-hover` | 8.49 | 8.73 | PASS |
| `fg-default` / `bg-selected` | 7.93 | 9.39 | PASS |
| `fg-link` / `bg-canvas` | 8.02 | 5.15 | PASS |
| `fg-default` / `bg-muted` | 8.05 | 8.94 | PASS |
| `border-strong` / `bg-surface` | 4.87 | 4.71 | PASS（≥3.0） |
| `fg-muted` / `bg-selected` | 4.11 | 4.56 | **FAIL（light）** |
| `fg-muted` / `bg-muted` | 4.18 | 4.34 | **FAIL (both)** |
| `fg-muted` / `bg-sunken` | 4.41 | 4.24 | **FAIL (both)** |

Re-run (in `zcblog-v2` root, read `src/styles/tokens/tokens.json`, same oklab algorithm as DESIGN Appendix C; this repo lacks `scripts/gates/design-tokens-check.py` yet, so script inlined here):

```python
#!/usr/bin/env python3
import json, math, re, sys
TOK = sys.argv[1] if len(sys.argv) > 1 else "src/styles/tokens/tokens.json"

def srgb_to_linear(c): return c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
def linear_to_srgb(c):
    c = max(0.0, min(1.0, c)); return 12.92*c if c <= 0.0031308 else 1.055*(c**(1/2.4))-0.055
def rgb01(h):
    h = h.lstrip("#"); return tuple(int(h[i:i+2], 16)/255 for i in (0, 2, 4))
def to_hex(rgb): return "#%02x%02x%02x" % tuple(int(round(max(0, min(1, c))*255)) for c in rgb)
def lum(rgb):
    r, g, b = (srgb_to_linear(c) for c in rgb); return 0.2126*r+0.7152*g+0.0722*b
def ratio(a, b):
    la, lb = lum(a), lum(b); return (max(la, lb)+0.05)/(min(la, lb)+0.05)
M1=[(0.4122214708,0.5363325363,0.0514459929),(0.2119034982,0.6806995451,0.1073969566),(0.0883024619,0.2817188376,0.6299787005)]
M2=[(0.2104542553,0.7936177850,-0.0040720468),(1.9779984951,-2.4285922050,0.4505937099),(0.0259040371,0.7827717662,-0.8086757660)]
M1i=[(4.0767416621,-3.3077115913,0.2309699292),(-1.2684380046,2.6097574011,-0.3413193965),(-0.0041960863,-0.7034186147,1.7076147010)]
M2i=[(1.0,0.3963377774,0.2158037573),(1.0,-0.1055613458,-0.0638541728),(1.0,-0.0894841775,-1.2914855480)]
def mul(m, v): return tuple(sum(m[i][j]*v[j] for j in range(3)) for i in range(3))
def to_oklab(h):
    lms = mul(M1, [srgb_to_linear(c) for c in rgb01(h)])
    return mul(M2, [math.copysign(abs(x)**(1/3), x) for x in lms])
def to_rgb(lab):
    lms = [x**3 for x in mul(M2i, lab)]
    return tuple(linear_to_srgb(sum(M1i[i][j]*lms[j] for j in range(3))) for i in range(3))
def mix(a, pct, b):
    la, lb = to_oklab(a), to_oklab(b)
    return to_hex(to_rgb(tuple(la[i]*pct+lb[i]*(1-pct) for i in range(3))))
doc = json.load(open(TOK, encoding="utf-8")); pal, sem = doc["palette"], doc["semantic"]
def hex_of(ref):
    for hue in sorted(pal, key=len, reverse=True):
        if ref.startswith(hue+"-"): return pal[hue][ref[len(hue)+1:]]
    raise KeyError(ref)
VAR = re.compile(r"^var\(--palette-([a-z]+-[a-z0-9-]+)\)$")
MIX = re.compile(r"^color-mix\(in oklab, var\(--palette-([a-z]+-[a-z0-9-]+)\) ([\d.]+)%, var\(--palette-([a-z]+-[a-z0-9-]+)\)\)$")
HEX = re.compile(r"^#([0-9a-f]{6})([0-9a-f]{2})?$")
RGBA = re.compile(r"^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$")
def resolve(v):
    if (m := VAR.match(v)): return rgb01(hex_of(m.group(1)))+(1.0,)
    if (m := MIX.match(v)): return rgb01(mix(hex_of(m.group(1)), float(m.group(2))/100, hex_of(m.group(3))))+(1.0,)
    if (m := HEX.match(v)):
        return rgb01("#"+m.group(1))+(int(m.group(2), 16)/255 if m.group(2) else 1.0,)
    if (m := RGBA.match(v)):
        return (float(m.group(1))/255, float(m.group(2))/255, float(m.group(3))/255, float(m.group(4) or 1))
    raise ValueError(v)
def over(fg, bg):
    a = fg[3]; return tuple(fg[i]*a+bg[i]*(1-a) for i in range(3))
def pair(theme, fg, bg):
    fr, br = resolve(sem[theme][fg]), resolve(sem[theme][bg])
    return ratio(over(fr, br[:3]), br[:3])
PAIRS = [("--color-fg-heading","--color-bg-surface"),("--color-fg-default","--color-bg-hover"),
         ("--color-fg-default","--color-bg-selected"),("--color-fg-link","--color-bg-canvas"),
         ("--color-fg-default","--color-bg-muted"),("--color-border-strong","--color-bg-surface"),
         ("--color-fg-muted","--color-bg-selected"),("--color-fg-muted","--color-bg-muted"),
         ("--color-fg-muted","--color-bg-sunken")]
for fg, bg in PAIRS:
    l, d = pair("light", fg, bg), pair("dark", fg, bg)
    th = 4.5 if "fg-" in fg else 3.0
    print(f"{fg[8:]:28s} {bg[8:]:18s} {l:5.2f} {d:5.2f} th={th} {'PASS' if l>=th and d>=th else 'FAIL'}")
```

> Re-measurement results only go into this spec; **do not modify DESIGN.md §3.4.7 line 25** (that is token-level generic evidence; page-level color pairs go into page spec to avoid drift in two places).

---

## Appendix D · Open items and recommendations decision-log

| # | Item | Handling in this spec | Recommendation |
|---|---|---|---|
| O-1 | Container 1140 or 1200 | Freeze 1140 (K4) | If PO wants 1200: separate card to change `base.css` + full-site visual baseline re-issue, not in M8-2 |
| O-2 | Remove 'N days ago' relative dates | Freeze as absolute dates (K1) | Log a decision: `formatUpdated()` not used in visible copy on entity pages |
| O-3 | Zero-count filter items | Do not render (K2) | Log a decision; appears automatically when data grows, no code change needed |
| O-4 | Pagination / load more | Not doing (K3), last page indicated by marker | When data > 24, first check if density tier suffices; if pagination needed, separate card |
| O-5 | Whether filter state is included in URL | Not included (K5) | If sharing filtered results is required later, create a separate query parsing card |
| O-6 | Device page 3-column | Skip (2-column) | For 1440 widescreen 3-column, must first test text wrapping cost |

**Signature**: `blog-design` 2026-11-09 · Awaiting `blog-pm` to judge per §8.1 before converting to three `blog-fe` implementation cards.
