# M8-2 · device page `/devices/` visual redo — change notes

> Card: `t_ac163da2` (blog-fe) spec: `26-m8-2-entities-design-spec.md` §1 / §3 / §5 / §6 / §7
> Date: 2026-11-10

## 1. What was done

Redo device page per spec §3: Header (reuse `.entities-hero`, move numbers out) → 4 KPI blocks → Filter bar (Category / Status) → Group cards (2 columns) → Last page marker; implement 4 status types, collapsible filters for mobile, and a11y second channel.

**Real data pipeline unchanged**: Still uses `normalizeCollection(devices, devicesMeta, deviceSpec)`; filtering is a pure client-side `hidden` switch on rendered DOM (`src/scripts/entity-filter.ts`), no requests, no URL changes, no mock / hard-coded fallback; empty and error states are triggered by real responses (`source-empty` / `source-invalid` / `forced-*`).

## 2. Changed files

| File | Nature | Description |
|---|---|---|
| `src/pages/devices/index.astro` | Rewrite | Skeleton updated to spec §1.1 structure; KPI / Filter / Group / Last page / 4 states / loading preview branches |
| `src/components/C/DeviceCard.astro` | Rewrite | Shell updated to `Card variant="interactive" padding="md"` (Card does not pass through props, so outer layer retains `<article data-device-*>`); name changed to sans-serif and no truncation; spec changed to 2-column grid; status uses `StatusPill`; unknown enums fallback to default |
| `src/components/C/KpiRow.astro` · `KpiTile.astro` · `FilterChip.astro` · `StatusPill.astro` | Reuse (produced alongside sibling cards) | This card does not modify them, only consumes them per the same contract |
| `src/scripts/entity-filter.ts` | Reuse + 3 general fixes | ① If 0 items remain in group after filtering → whole group shows `hidden` (spec §1.7.2 / B-3) ② Event delegation attached to `document` ('Clear filter' in no-results state is in the list area; attaching to root would create a dead button) ③ Clear button disabled state synced to page level |
| `src/styles/pages/entities-devices.css` | New | Device page exclusive layout (KPI / Filter / Group / Card internal / Status block / Skeleton / Density), all tokens, 0 hard-coded color values |
| `src/styles/pages/entities-b.css` | Streamline | Device card / grid rules extracted; only game ledger remains (`entities-b.css` now only serves game page) |
| `src/layouts/BaseLayout.astro` | Unchanged | Sibling cards already import `entity-filter`; this card only confirms existence (duplicate imports reverted) |
| `e2e/pages-devices.spec.ts` | New | Device page specific e2e (Structure / KPI / Filter / No results / Mobile / Overflow / axe / Boundary / 3 states / evidence screenshots) |
| `e2e/pages-c1-devices-games.spec.ts` | 1 line | Decorative element selector `.device-card__status-dot` → `.status-pill__dot` (status badge component changed) |
| `e2e/pages.visual.spec.ts` | 1 line | Added `{ name: "devices", path: "/devices/" }` to `PAGES` (6 page-level baselines) |
| `.github/workflows/ci.yml` | Count | pages 42 → 48 (7 pages → 8 pages); note specifies that after all 3 pages of M8-2 are implemented, total should be 60 |

## 3. Design implementation check

- **Header**: Reuse `.entities-hero` (mono kicker + accent short rule + serif h1 + lede); delete the entire number row from `entities-chip`; numbers only appear in KPI (do not repeat the same numbers twice).
- **KPI**: 4 fixed `<dl>` blocks (Device / In use / Spec / Data update); 2×2 layout for ≤1023; values use serif `--text-2xl` + `tabular-nums`; 4th block is `feed.updated` absolute date (K1: visible copy must not say 'N days ago'), add 'Data needs update' badge for `feed.stale`.
- **Filter**: Two sets of radio buttons (Category / Status), cross-group AND; zero-count options do not render (K2); 'All' always shows total count; chip selected = `aria-pressed` + check icon + background (three channels); sticky on desktop (`--layout-header-height` / `--z-sticky`) with chip having `scroll-margin-block-start` to avoid sticky bar; collapsible into `<details>` for ≤768, result count on the right of the summary line (panel count exists simultaneously; `aria-hidden` mirrors it to prevent screen readers from announcing twice).
- **Card**: 2 columns (single card group takes 1 column, old `:only-child { grid-column: 1/-1 }` removed); name is sans-serif / no truncation / `overflow-wrap: anywhere`; spec is 2-column grid chip; description uses clamp 3; status badges: success / info / neutral; unknown enums fallback to 'Other' or 'Unknown' while retaining original `data-*` value (B-4).
- **Four states**: empty state = page header + section header + empty block (no KPI / filter / pagination); loading state = 4 KPI skeletons + 1 filter skeleton + 2 card skeletons, only `PUBLIC_DEVICES_STATE=loading` preview branch, **not normalized**; error state = page header + section header + Alert + reason code + "reload page" link (navigation not Button+JS); filter no results as separate block (copy differs from data empty state, includes clear button).
- **Breakpoints**: ≥1024 2 columns + sticky; 769–1023 single column, chip 44px, no sticky; ≤768 single column under 4-col grid logic + `<details>` + spec still 2 columns.

## 4. Verification record (local test)

| Item | Command | Results |
|---|---|---|
| Type | `pnpm type-check` | Pass |
| Gate | `pnpm gates:all` | 8/8 PASS (incl. `verify-entities`) |
| Build | `pnpm build:ci` | 478 pages (no regression) |
| Device page e2e | `playwright test e2e/pages-devices.spec.ts` | See §5 |
| axe | Same as above (1440 light / 1440 dark / 375 expanded) | violations 0 / serious 0 / incomplete 0 |
| Overflow | 390 / 768 / 1440 × light/dark | 0 out-of-bounds elements, `scrollWidth ≤ clientWidth + 1` |
| Mobile touch | summary / chip measured 44px | ≥ 43.5px（`--space-11`） |

Measured: 5 devices / 5 in use / 17 deduped specs / data updated 2026-11-04; 2 groups (Computer 4, Network 1); first group card width 534px (2 columns at 1092 inner width).

## 5. Three states and baseline

- Three states verified with **real build** (`PUBLIC_DEVICES_STATE=empty|loading|error`), assertion target is build artifact HTML (`devices/index.html`), no mocks.
- Page-level visual baseline: `/devices/` × 6 (375 / 768 / 1280 × light / dark) → `e2e/__screenshots__/pages{,-linux}/`.
- Evidence screenshots (not in pixel gate): `~/Documents/hermes-desktop-files/blog2.0/docs/_reviews/M8-2-devices/` (desktop dual-theme 1440 + mobile expanded 390 + mobile filter 'Network' 390). Filter empty-state screenshot missing, reason see §6-4.

## 6. Legacy / needs downstream handling

1. **`ci.yml`'s 48 is correct value "when only device page landed"**; project page / skill page two cards land must bump to 60, else visual job count assertion fails.
2. **Linux baseline** not yet generated in local container (this three-card parallel run, `./dist` repeatedly rewritten, cannot stabilize); must be unified by closing card in `mcr.microsoft.com/playwright:v1.63.0-noble` for `--update-snapshots` (all three pages together).
3. **`FilterBar` component**: when this card landed `src/components/C/FilterBar.astro` did not exist yet (project page card writing shared piece), device page per spec §1.6.4 DOM/ARIA contract **inlined** filter bar; after component lands should replace with `<FilterBar>` (replace only import, no layout/selector change).
4. **Filter empty state cannot be constructed with current real data**: all 5 devices are 'in use', category and status 1:1, cross-group AND yields no empty hits; e2e covers two branches 'contract always present and default collapsed' + 'real click-through when data permits', behavior paths need project/skill page data.
5. **Breakpoint syntax**: this file uses `max-width: 1023px` (consistent with `home.css` precedent) not range syntax; if spec N7's 768/1024/1280 closed set needs strictness, requires site-wide unification, not in this card's scope.
6. Three-card parallel is **shared worktree**: `src/scripts/entity-filter.ts`, `src/components/C/Kpi*.astro`, `Filter*.astro`, `StatusPill.astro`, `e2e/pages.visual.spec.ts`, `ci.yml`, `BaseLayout.astro` are all collision hotspots; if overwrites occur later, realign per spec contract.
