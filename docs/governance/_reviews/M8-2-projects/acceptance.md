# M8-2 · Project page — Acceptance results (t_bedb46d0)

Env: macOS 15.7.7 · Chromium (Playwright 1.63) · 2026-11-10 local
Build artifact: `dist-m8*` (this card temp dir, `.gitignore` ignored; three leaf cards share worktree, don't contend for `dist/`)

## 1. Build

| Command | Results |
|---|---|
| `astro build` | 478 pages, matches baseline (no page count regression) |
| `tsc --noEmit` | exit 0 (0 errors) |

## 2. Gates (10, run sequentially)

| Gate | Results |
|---|---|
| verify-atoms | PASS 18/18 |
| verify-atom-docs | PASS 8/8 |
| verify-component-inventory | PASS（total 47，dup 0） |
| verify-doc-drift | **FAIL mismatch=16** — unrelated to this card: `docs/DESIGN.md` / `DESIGN.vendor.json` / `check-tokens.mjs` being modified by parallel card t_72873bbc (accent recalc), contrast measured values in atomic docs not synced yet. This card's changed files not in that gate's mismatch list. |
| check-tokens | PASS 11/11 (DESIGN snapshot stale WARN, same, from parallel card) |
| verify-surface-tokens | PASS (src/pages new px = 0) |
| verify-entities | PASS 9/9 |
| verify-package-boundary | PASS |
| verify-overlay | PASS |
| verify-icon-sprite | PASS 8/8 |

Bare value audit (spec §8.3): `entities-projects.css` + 5 new C components + pages + scripts → 0 color literal hits, 0 size literal hits outside whitelist.

## 3. e2e

`e2e/projects-redesign.spec.ts` (new, 11) + `e2e/pages-c1-projects-skills.spec.ts` (existing, 17 project-relevant)

| Suite | Results |
|---|---|
| projects-redesign (excl. three states) | 11/11 passed (axe 0 violations / 0 incomplete; 375 expanded filter axe 0) |
| projects-redesign "three states" | 1/1 passed (5.0m; 3 real builds empty/error/loading + 1 recovery build) |
| pages-c1-projects-skills (excl. embedded build cases) | 17/17 passed (h1 hierarchy, overflow 6 tiers, axe dual-theme 0, focus ring 2px, contract, nav, evidence screenshots) |

Total **28 passed** (that run of existing specs included skills page, within parallel card scope, here only as non-regression evidence).

## 4. visual baseline

### Page-level (spec §7.1, `e2e/pages.visual.spec.ts` already has `/projects/` rows)

`e2e/__screenshots__/pages/projects-{light,dark}-{375,768,1280}.png` — all 6 regenerated (macOS platform, threshold `maxDiffPixelRatio 0.001`).

- Generate: `--grep "projects-" --update-snapshots --project=chromium-pages`
- Verify: **two consecutive runs without `--update-snapshots`, 6/6 passes (0 diff)**, no drift.
- Other pages' baselines untouched; Linux baseline (`pages-linux`) must be generated separately in CI image, executed by three-page closure card.

### State-level (spec §7.2)

`docs/_reviews/M8-2-projects/states/` 6: `projects-{empty,error,loading}-{1280,375}.png`.
Same directory has another e2e assertion for filter no results (`[data-empty="filtered"]`), not separately captured.

**Pixel gate not connected**: State baseline requires "one independent build + independent static service per state", existing `playwright.config.ts` has only one webServer (single `dist/`). Completion approach (left to three-page closure card t_1ded9be6): In state spec `beforeAll` spin up 4 static services (ports 4401–4404), build script `astro build --outDir .visual-states/<state>` pre-generates 4 artifacts; then include state spec in `chromium-pages`. This card does not modify `playwright.config.ts` / `ci.yml` on its own (parallel card is modifying same file).

## 5. Not covered / Known deviations

| Item | Description |
|---|---|
| B-2 Extreme count (≥1000) thousands separator | Code uses `Intl.NumberFormat` implementation, but real data 5 items cannot trigger; per spec §6 requires constructed data, no faking on real data page, hence no e2e. |
| B-6 Density tier (≥24 items) | Same as above: `[data-density="compact"]` implemented, real data does not trigger. |
| State-level pixel gate | See above, handed to closure card. |
| `docs/DESIGN.md` gate red | Parallel card t_72873bbc in progress, unrelated to this card. |
| Existing `.project-card*` old rules still in `entities.css` | This card not deleted (parallel cards are editing the same file; the project page does not import the conflict source, resolved via scoped override); unified cleanup at wrap-up. |

## 6. Evidence

- Page screenshot: `e2e/__screenshots__/pages/projects-*.png`
- State screenshot: `docs/_reviews/M8-2-projects/states/*.png`
- Change notes: `docs/_reviews/M8-2-projects/change-note.md`
