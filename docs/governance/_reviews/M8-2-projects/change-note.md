# M8-2 · Project page visual rework — Change notes (t_bedb46d0)

> Spec: `blog2.0/docs/26-m8-2-entities-design-spec.md` §1 (shared base) + §2 (project page)
> Card: `t_bedb46d0` (one of three leaf cards; devices page / skills page implemented in parallel by concurrent cards t_ac163da2 / t_0edb8cfb)

## 1. What changed

### New files

| File | Purpose |
|---|---|
| `src/styles/pages/entities-projects.css` | Project page-specific styles: KPI / filter bar / card interior layout / status badge / end-of-list marker / skeleton / density tiers, all scoped within `.entities--projects` and `.entity-*` / `.status-pill` |
| `src/components/C/KpiRow.astro` | 4-block KPI row using `<dl>` semantics (4 columns / 2×2 responsive) |
| `src/components/C/KpiTile.astro` | Single KPI block: `dt` label on top + `dd` value/unit below + optional stale badge; not focusable |
| `src/components/C/FilterBar.astro` | Filter bar: `<details>` single structure serving both the desktop single-row sticky bar and mobile collapsible panel; includes `aria-live` count, clear button, `<noscript>` hidden |
| `src/components/C/FilterChip.astro` | Filter chip: `aria-pressed` drives selection; selected state also has a check icon (second channel) |
| `src/components/C/StatusPill.astro` | Status badge: 4 tones (success / info / neutral / warning), text + dot; color is only the third channel |
| `src/scripts/entity-filter.ts` | Filter script shared across three pages (≤3KB min target): only toggles `aria-pressed` / `hidden`; no requests, no URL changes, no sorting |
| `e2e/projects-redesign.spec.ts` | Project page e2e: KPI vs real data reconciliation, single/multi/AND/clear/no results, keyboard, mobile, dual-theme overflow, axe, three-state real build |

### Modified files

| File | Changes |
|---|---|
| `src/pages/projects/index.astro` | Reorder per §2 skeleton: `hero → KPI(4) → 筛选 → 区块头 → 卡片 → 末页`; remove page header `entities-chip` meta line entirely (numbers migrated to KPI, same number group not shown twice); add `PUBLIC_PROJECTS_STATE=loading` preview branch (no normalization); add `data-entity` / `data-density` / `data-entity-list` / `data-projects-empty/error` contracts |
| `src/components/C/ProjectCard.astro` | Shell switched to `Card variant="interactive" padding="md"` (no built-in border/radius/shadow); status switched to `StatusPill` (unknown enum → neutral 'unknown', B-4); title 2 lines / summary 3 lines / meta 1 line truncation; max 3 bullet points; external links switched to `Link atom + external` (`EntityLink` only accepts http(s), same-origin links must also open in new tab, otherwise `target/rel` drops) |
| `src/layouts/BaseLayout.astro` | Persistent module chain added `import "~/scripts/entity-filter"` (page-level `<script>` does not run after swup navigation, see D-0080) |

### DOM contract landing points (slightly adjusted vs spec §2.7, per atom component actual capabilities)

- `data-projects-status / -total / -stale / -updated / -empty / -error` all mounted on `<article class="entities--projects">` (spec requires 'container'), status block retains only `data-state="empty|error"`.
- `data-project-id` mounted on `<li data-entity-item>` not `.project-card`: `Card` atom does not pass through unknown props (changing atom would affect device/skill pages, out of scope for this card); existing contract test cases updated to read id from `[data-entity-item]`.

### Intentionally not done (spec K1–K5)

- No pagination / load more: 5 real items fully static rendered, end page uses inline 'Total N projects · All displayed'.
- No URL / localStorage filter state: refresh returns to 'All' as explicit behavior.
- No new tokens (0 added); no changes to `tokens.json` / `DESIGN.md`; no raw color values.

## 2. State coverage

| Category | Trigger | Implementation | e2e |
|---|---|---|---|
| Normal | Real data (5 items) | 4 KPI blocks + filter + cards + end page | `真实数据：卡片数 = data-projects-total…` |
| No data | `PUBLIC_PROJECTS_STATE=empty` (real `source-empty` same path) | Page header + section header + `DataState` empty state; KPI / filter / end page not rendered | `三态：empty / error / loading…` |
| Loading | `PUBLIC_PROJECTS_STATE=loading` (preview value added this round) | 4 KPI skeletons + 1 filter skeleton + 2 card skeletons, `aria-busy`, zero real entries | Same as above |
| Failure retryable | `PUBLIC_PROJECTS_STATE=error` | Page header + section header + Alert (warning, not danger) + reason code + 'Reload page' link (navigation triggers retry, no JS) | Same as above |
| Filter no results | Real filter combo hits 0 | `DataState` empty state 'No matching projects' + 'Clear filter' button; list and end page markers hidden | `筛选：无结果时…` |
| Boundary B-1 long text | Data side | Title 2 lines, summary 3 lines, meta 1 line ellipsized, tech stack not truncated (wraps) | Overflow cases (375/768/1280 both themes) |
| Edge B-4 unknown enum | Data-side out-of-bounds (gate will block; render-layer defense) | Neutral badge "Unknown", `data-status` retains original value | In-component branch (`knownStatus`) |
| Edge B-6 data ≥24 | Data side | `[data-density="compact"]`: card spacing 24→16, summary 3→2 lines | Constructed data criteria in spec §6 (no real data written) |
| Edge B-8 partial discard | `dropped > 0` | Warning notice above list (preserve existing behavior) | Existing contract |

`B-2` (count ≥1000 thousands separator) implemented with `Intl.NumberFormat`, but current real data 5 items cannot trigger, no fake test case written (spec §6 requires constructed data, no faking on real data page).

## 3. Acceptance commands and results

```bash
./node_modules/.bin/astro build          # 478 pages (consistent with baseline)
./node_modules/.bin/playwright test e2e/projects-redesign.spec.ts --project=chromium
node scripts/gates/*                      # See below
```

Results see `acceptance.md` (same directory) and card-end completion metadata.

## 4. Boundary with parallel card (hotspot)

Three leaf cards share same worktree (`dir @ zcblog-v2`), concurrent changes concentrated in:

- `src/scripts/entity-filter.ts` — shared by three pages; this card writes base implementation, device/skill cards added "empty group hide entire group" "group-internal count" branches (merged, no conflicts). Last page marker uses `[data-entity-end]` to hide (no stacking marker when filter no results).
- `src/layouts/BaseLayout.astro` — each of three pages needs one permanent import line, this card only adds `entity-filter` one line.
- `src/styles/pages/entities.css` — this card **did not modify** that shared file; project page styles go to independent file `entities-projects.css`,
  Old `.project-card*` rules remain in `entities.css` (skill page also imports that file), overridden by new file with `.entities--projects` scope.
  After three-page closure can delete old rules in one go (not in this card scope, avoid contending for same diff with parallel card).
- `src/components/C/{KpiRow,KpiTile,FilterBar,FilterChip}.astro` + `entities-projects.css` + `entity-filter.ts`
  Already included in skill page card (t_0edb8cfb) commit `ad463a1` (content consistent with this card, no divergence). This card remaining changes (project page template,
  ProjectCard, BaseLayout one-line import, e2e, visual baseline) still in worktree uncommitted, handed to operator / closure card for commit.
- `.gitignore` append `dist-m8/`, `dist-m8-visual/`: three cards parallel each own build dir, avoid stomping `dist/` (local concurrent build
  reports `ERR_MODULE_NOT_FOUND dist/.prerender/...`, verified).

## 5. Parallel run notes

Three leaf cards running e2e simultaneously contend for port 4321 and `dist/`. This card's approach: `astro build --outDir dist-m8`,
then static server + custom port for Playwright (temp config deleted after use). Acceptance command is standard command;
CI still single-card serial, no such workaround needed.
