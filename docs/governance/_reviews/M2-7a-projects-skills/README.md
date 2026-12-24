# M2-7a · C-1 Projects / Skills (entity schema + two pages)

Date: 2026-11-04 · Executed by: `blog-fe` · Card: `t_37b42f82` · Parent Card: M2-6b

## In one sentence

`/projects/`, `/skills/` two pages + `src/types/entities.ts` C-layer entity contract (type + validation + normalization from same source) + `verify-entities.mjs` eight gates; empty data builds successfully, data over 180 days only warns; navigation adds two entries.

## Gates (all actually run)

| Gate | Results |
|---|---|
| `node scripts/gates/verify-entities.mjs` | **4/4 PASS · 0 FAIL · 0 WARN** (projects 5 items / skills 4 groups 19 items; E6 empty data, E8 negative self-check 11 bad samples) |
| `node scripts/gates/check-tokens.mjs` | **10/10 PASS** |
| `node scripts/gates/verify-surface-tokens.mjs` | **PASS** · pages_hits=7 (existing frozen, 0 new) · baseline 47/84 unchanged |
| `npx astro check` | **0 errors / 0 warnings / 6 hints** (matches baseline, nothing new) |
| `npx astro build` | **424 pages** (was 420 + 4 new routes) |
| `dist/{projects,skills}/index.html` | All present (the for loop in the acceptance command) |
| `npx playwright test e2e/pages-c1-projects-skills.spec.ts` | **18 passed（2.3m）** |
| `python3 scripts/gates/perf-budget.py dist` | **0 pages over budget** (list HTML p95 65.2KB / JS 27.1KB; page 74.1 / 29.3) |
| `npx playwright test e2e/design-atoms.visual.spec.ts` | **72 passed** |

## Page measurements

- Routes: `/projects/` `/en/projects/` `/skills/` `/en/skills/` all 200; `<html lang>` return `zh-CN` / `en` respectively.
- Artifacts: `projects` 60.1KB raw / **16.5KB gz**; `skills` 59.1KB raw / 15.6KB gz; page CSS `assets/entities.*.css` 12.1KB raw / **2.07KB gz**; 0 new JS chunks.
- axe (wcag2a/aa + wcag21a/aa + wcag22aa, page body `.entities--*`): projects/skills × light/dark **violations=0 · incomplete=0**.
- Horizontal overflow: light/dark × 390/768/1440, six sets with **0 out-of-bounds elements**, `scrollWidth ≤ clientWidth+1`.
- Keyboard: project external links are Tab-reachable; focus ring **2px solid rgb(200,75,49) = `--color-ring-focus`** (`#c84b31`).
- Layout measured (1440): two-column grid 590+590; cards in the same row have equal height (340/340, 398/398); with 5 cards, the last spans two columns at 1200×274 (`:last-child:nth-child(odd)`, automatically disabled when the project count is even); skill row has three columns 'Name / Tier / Scale', all scale left edges align at x=1234.

## Empty data (real build, not mock)

`PUBLIC_PROJECTS_STATE=empty PUBLIC_SKILLS_STATE=empty` runs the real `astro build`:

- Two-page state `data-*-status="empty"`, route 200, empty state block visible;
- `.project-card` = 0、`.skill-group` = 0；
- Rebuild standard artifacts in `finally` at the end of the use case to avoid polluting subsequent perf / visual.

## Contract key points (`src/types/entities.ts`, v1)

- Three-state `ok/empty/error`; `normalizeCollection()` **never throw exceptions**; discard invalid entries and log to `dropped`.
- **Lenient at runtime, strict in CI**: page `dropped>0` still renders valid entries; gate `dropped>0` is FAIL.
- `LocalizedText = { zh, en }` requires bilingual values; `Project` / `SkillGroup` fields are defined in the contract file.
- `EntityMeta { updated, owner?, source? }` serves as the freshness anchor; `ENTITY_FRESHNESS_DAYS = 180`: WARN if stale (exit 0).
- `EntityKind` already includes `devices|games`; M2-7b only adds two entries to the gate `ENTITIES` registry.

## File

Added: `src/types/entities.ts` · `src/data/entities/{projects,skills}.ts` · `src/components/C/{ProjectCard,SkillGroup}.astro` · `src/pages/{projects,skills}/index.astro` · `src/pages/en/{projects,skills}/index.astro` · `src/styles/pages/entities.css` · `scripts/gates/verify-entities.mjs` · `e2e/pages-c1-projects-skills.spec.ts`
Modified: `src/config/ui.ts` (only appends 2 navigation items)

## Deviations from the card (only item 1 requires review)

1. **EN pages do not duplicate markup**: `src/pages/en/{projects,skills}/index.astro` renders the Chinese page module directly; locale is inferred by `Astro.currentLocale` from the `/en/` route (verified `<html lang="en">`, title `Projects - Marx's Blog`, card tag `Stack`). Reason: within the card's 'one subsystem' budget, two 90-line markup copies drifting independently cost more than one import. If review rejects this approach, switching to `components/Pages/*Content.astro` requires adding 2 more files.
2. The card says "10 source files", contradicting the file boundary (13); follow the boundary: 12 source files + 1 gate script + 1 e2e spec.
3. e2e includes 2 real builds (empty state + recovery, ~2.3 min total per full round).

## Sign-off (blog-platform)

- Conclusion: **Pass** (contract v1 can serve as layer C's shared contract; M2-7b can start); sign-off feedback is in this card's comments.
- Three additions to this card per sign-off feedback (without changing the signed-off shape): `isIsoDay` add calendar round-trip (`2026-02-31` flags it, E8 bad case 10→11); `updatedOf` align comments with implementation (collection-level: take latest / item-level: WARN per item); `entry-dropped` render `.entities-notice` fallback notice on the page (`data-*-dropped` with item count), no longer silently omitting one item.
- Two kickoff prerequisites moved to M2-7b (already recorded in `t_7c497b5e` comments): E8 switch to data-driven + merge validator/spec from devices/games into main; make `EntityMeta.owner` required.
- Open separate card: `t_709359e4` (CI integrates `check-tokens` / `verify-surface-tokens` / `verify-entities` + `gates:*` npm script).

## To do / Follow-up

- M2-12: The two new navigation entries still appear in Chinese on `/en/` (`navKeyMap` in `Nav.astro` has no matching i18n key; `data/i18n` is outside this card's scope). Either add the `nav.projects/nav.skills` key, or add `labelEn` to `NavLink`.
- M2-7b: When `devices/games` reuses this contract, in addition to adding an entry to the `ENTITIES` registry, append validator/spec to the main branch (sign-off condition ①).
- Observation: `--color-fg-muted` is still 4.0–4.4 on `bg-muted/bg-sunken` (all small text in this card now uses `--color-fg-default`); root cause deferred to M2-12's token review.
- v1.1 (sign-off recommendation ④): strict key-set validation (reject unknown fields); tighten only once all 4 entities are in place.
