# M8-2 · Skill page visual redo · Change notes

Card: `t_0edb8cfb` (`blog-fe`)　Date: 2026-11-10　Spec: `blog2.0/docs/26-m8-2-entities-design-spec.md` §4 / §1.5–§1.9 / §5.6 / §7
Working tree: `~/Documents/WebSiteCode/zcblog-v2` (uncommitted — three page cards modified in parallel; operator handles the commit)

---

## 1. What changed

### 1.1 Added (Skills page specific, C-layer + page-level CSS)

| File | Purpose |
|---|---|
| `src/components/C/SkillMeter.astro` | Four-segment scale (`aria-hidden`, level semantics carried by text); `value=0` indicates unknown level |
| `src/components/C/SkillRow.astro` | Single-line skill: name 1fr | level text | scale, notes on a new line clamp 2; includes `data-entity-item` / `data-level` / `data-group-id` |
| `src/components/C/SkillGroupPanel.astro` | Domain panel: `Card variant="flat" padding="md"` shell + group header (index/title/description/count) + row list; outer `[data-entity-group]` is the filter mount point |
| `src/styles/pages/skills.css` | Page-level styles: vertical rhythm, KPI, filter bar / chip, legend, panel grid (2 columns ≥1280), last-page marker, loading skeleton, breakpoints and density tiers |

### 1.2 Rewritten

| File | Change |
|---|---|
| `src/pages/skills/index.astro` | Structure changed to `hero → KPI(4) → 筛选（领域/等级 + legend）→ 区块头 → 面板网格 → 末页标记`; added `loading` preview branch; page header `tabler:categories` → `tabler:tags` (former not in sprite closed set, previously rendered as `?`); removed `entities-chip` meta info line; empty/error states use existing `.entities-state` markers (`DataState` not implemented, per spec §5.0 dependency clause, no second component set) |
| `src/styles/pages/entities.css` | Removed 202 lines of legacy rules superseded by components (`.skill-legend* / .skill-group* / .skill*`) and their 4 responsive remnants to avoid conflicts between two sets of padding/display |

### 1.3 Reused (shared components created by concurrent page cards; this card only adds, does not break)

`src/components/C/KpiRow.astro`, `KpiTile.astro`, `FilterBar.astro`, `FilterChip.astro`, `src/scripts/entity-filter.ts` — all landed by project page cards first. This card made **incremental** changes to two of them:

- `FilterBar.astro`: added `<slot name="legend" />` at panel end (Skills page 'how to read tiers' per spec placed on last filter bar line, no props contract change);
- `entity-filter.ts`: added two behaviors in `apply()` effective only on Skills page — ① group header count updates with visible rows (`3 / 5 项`, spec §4.5), no idle pages without `[data-group-count]`; ② hide last-page marker when filter yields no results (`[data-entity-end]`).

### 1.4 Tests and Baseline

| File | Change |
|---|---|
| `e2e/pages-m8-skills.spec.ts` (new) | 8 test cases: KPI real readings + no relative time (K1), domain single-select / domain×level AND / empty state on no results / clear, keyboard Tab+Enter+focus ring, a11y structure (dl/ul/scale aria-hidden/single h1), mobile 390 (collapse / 44px / no overflow), loading+error real build, bilingual same source |
| `e2e/pages.visual.spec.ts` | `PAGES` adds `/skills/` |
| `e2e/__screenshots__/pages/skills-{light,dark}-{375,768,1280}.png` (6 new) | macOS platform baseline, `maxDiffPixelRatio 0.001`; two consecutive runs with no diff |
| `.github/workflows/ci.yml` | Page-level visual count: 48 → **54** (9 pages × 3 viewports × 2 themes): job name, pass 1/2, pass 2/2 (3 instances) + comments. Device page card also added one page; both cards updated to the true value of 9 pages. |

---

## 2. Verification (actual run)

| Item | Command | Results |
|---|---|---|
| Type | `tsc --noEmit` | 0 error |
| Build | `astro build` | 478 pages (no rollback) |
| Skills page e2e (7 interactions) | `playwright test e2e/pages-m8-skills.spec.ts --grep-invert 状态` | 7 passed; logs `[kpi] 4 · 19 · 2 · 2026-11-01`, `[filter] 领域 5/19`, `领域+等级 3/19`, `空结果组合 frontend × exploring`, `[mobile] chip 44px · overflow 0` |
| Skills page status (actual build, independent outDir) | Same as above `--grep 状态：` | loading: `data-skills-status=loading` + `aria-busy` + 6 skeleton blocks + 1 text skeleton + 0 items / 0 KPI / 0 filters; error: `data-skills-error=forced-error` + `role=alert` + `[.entities-state__retry → /skills/]` + header preserved |
| axe (reusing existing C-1 test cases) | `-g "axe skills"` | All light/dark: violations=0, incomplete=0 |
| Existing contract test cases | `-g "契约：技能"` | 4 groups / 19 items / all tiers have text |
| Horizontal overflow | `-g "overflow skills"` | 390/768/1440 × light/dark all 0 |
| Heading hierarchy | `-g "h1"` | `/skills/` and `/en/skills/`: 1 h1, 27 headings, 0 skipped levels |
| visual baseline | `playwright test e2e/pages.visual.spec.ts -g skills` | 6 passed (re-run after generation, 0 diff) |
| Gate | `gates:atoms / inventory / tokens / surfaces / entities / boundary / overlay / icons` | All PASS (entities 9/9, tokens 11/11, atoms 18/18, icons 8/8) |
| Gate | `gates:all` | **D3 (Doc Drift / Contrast numbers) FAIL, not introduced by this card**: `docs/DESIGN.md` + `docs/DESIGN.vendor.json` are halfway through being updated by `t_72873bbc` (accent recalculation logic); measured values in `_docs/data/*.json` are not yet synced; failed items are all contrast numbers for button / link / tag / pagination / input / skeleton, unrelated to skills page |

---

## 3. Deviations from spec (all reasons documented, no custom styles created)

1. **`PageHero` / `SectionHead` / `DataState` not implemented**: Per spec §5.0 clause "foundation card not yet merged and must run in parallel", header uses existing `.entities-hero` markers, section headers use `entities-section__head`, empty/error states use `.entities-state`; **no second set of component files created**; foundation card will only replace references after merge, not change layout.
2. **`<details>` breakpoint logic**: Shared module `entity-filter.ts` uses `window.innerWidth >= 768` expansion, i.e., **expand at 768, collapse at 767 and below**; spec §1.6.2 says "collapse ≤768". 1px difference. This logic is in the shared module; changes would affect baselines and test cases for both project and device pages, so this card remains unchanged and is logged as a cross-card logic issue.
3. **Clear button**: Spec requires `Button variant="ghost" size="sm"`. Button atom does not pass extra props; filter module must be positioned via `[data-filter-clear]` / `.entity-filter__clear`, so the clear button in the filter bar still uses the atom; the **"Clear Filters" in the empty state** uses the same token-styled native `<button>` (with `data-filter-reset`). Visual consistency, same interaction code path.
4. **Status-level visual baseline (24 images from spec §7.2) not generated**: Requires adding `e2e/pages.entities-states.visual.spec.ts` + modifying `playwright.config.ts` in project `testMatch` + another round of ci.yml count updates; these three areas are being modified by two other page cards simultaneously. Status **evidence** is covered by e2e (actual build HTML assertions); pixel-level status baselines are recommended to be completed by a single closing card after the three cards merge. The 6 page-level images have been generated and verified stable per spec §7.1.
5. **Density tier `[data-density="compact"]`**: wired per §1.7.3 (`skillCount >= 24`), currently 19 real items; line-height/spacing rules under constructed data not pixel-verified (spec criteria only require unit tests/constructed data).

## 4. Leftovers and suggestions (out of scope for this card)

- `src/components/C/SkillGroup.astro` has been replaced by `SkillGroupPanel.astro`, no references in the entire repo. **Not deleted** (deletion is a destructive operation, left for operator to handle after review).
- `.entity-kpi*` / `.entity-filter*` three-section styles currently exist separately in `entities-projects.css`, `entities-devices.css`, `skills.css` (result of parallel evolution across three cards). After merge, suggest extracting into a shared table; otherwise future chip changes require editing three places.
- Spec §7.1 has incorrect arithmetic scope: `/projects/` already in `PAGES`, three pages fully implemented are **54** cards (9 pages), not 60 as spec states (spec treated project page as new).
- Until unrelated in-flight changes (`t_72873bbc`) for `blog2.0/docs/DESIGN.md` are closed, `gates:all` will stay red in D3.

## 5. Concurrency hint (hotspot)

Three page cards (`t_bedb46d0` / `t_ac163da2` / `t_0edb8cfb`) share the same worktree; this test run they stepped on each other's files: `src/scripts/entity-filter.ts`, `src/components/C/FilterBar.astro`, `e2e/pages.visual.spec.ts`, `.github/workflows/ci.yml`, `docs/DESIGN.md`, and **the same `dist/`** (one side's `astro build` clears the other side's preview artifact; this card's state test therefore changed to 'build to temporary outDir then assert HTML', no longer relying on `dist/` and preview server).
