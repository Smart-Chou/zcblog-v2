# M2-7b · C-1 Device / Game (two pages + schema extension) acceptance evidence

Card: `t_7c497b5e` · Parent Card: `t_37b42f82` (M2-7a) · Workspace `/Users/chowcong/Documents/WebSiteCode/zcblog-v2`

## Delivery

| Item | Content |
|---|---|
| Routing | `/devices/`, `/games/`, `/en/devices/`, `/en/games/` (4 new routes, total 424 → 428) |
| Component | `src/components/C/{DeviceCard,GameCard}.astro` (consumes only contract type + locale, no `<style>`) |
| Data | `src/data/entities/{devices,games}.ts` (5 device entries / 4 game entries) |
| Styles | `src/styles/pages/entities-b.css` (add only the card system; reuse `entities.css` for the header/three-state shell) |
| Navigation | `src/config/ui.ts` appends two entries: `设备` / `游戏` |
| Gate | `verify-entities.mjs` Registry now has 4 entities; E8 switched to data-driven |
| e2e | `e2e/pages-c1-devices-games.spec.ts` (18 cases) |

## Two sign-off prerequisites (M2-7a sign-off #63 requirement; this card has landed)

**① E8 negative self-check switched to data-driven**

- `EntitySpec` adds three required members: `requiredFields` / `sample()` / `negatives()`.
- The gate auto-generates two case types per entity: delete each field in `requiredFields` once (must be detected);
  Also delete an **unregistered** field in a case once (deletion must still be valid — reverse check for "required in fact but not registered").
  Value-level negative cases (out-of-range enum / invalid calendar date / cross-field contradiction) are provided by each spec's `negatives()`.
- `PROJECT_REQUIRED_FIELDS` / `SKILL_GROUP_REQUIRED_FIELDS` is now `projectSpec.requiredFields` /
  The value source for `skillGroupSpec.requiredFields` is no longer an unreferenced constant.
- Measured output: `4 实体 · 63 个自动生成坏样例被判出` (old version: 11 hard-coded examples, covering only 2 entities).
- Reverse-direction evidence: omitting `specs` from `requiredFields` for devices fails immediately (`字段 specs 事实上必填，但 requiredFields 没登记`).

**② Make `EntityMeta.owner` required**

- Type `owner?: string` → `owner: string`; `validateMeta` changed from "must be non-empty if present" to required;
  Added `META_REQUIRED_FIELDS = ["updated", "owner"]`; E8 field-by-field self-check now covers meta.
- All four data files (projects / skills / devices / games) include `owner: "MarxChou"`.

## Gate results (all live runs)

| Command | Results |
|---|---|
| `node scripts/gates/verify-entities.mjs` | **6/6 PASS · 0 FAIL · 0 WARN** (4 entities + E6 + E8; 63 bad samples) |
| `node scripts/gates/check-tokens.mjs` | 10/10 PASS |
| `node scripts/gates/verify-surface-tokens.mjs` | PASS · `new_hits=0` · `baseline=47/84` |
| `npx astro check` | 0 errors / 0 warnings / 6 hints |
| `npx astro build` | 428 pages (+4); `dist/{devices,games}/index.html` and `dist/en/{devices,games}/index.html` both present |
| `npx playwright test e2e/pages-c1-devices-games.spec.ts` | **18 passed (6.7m, including 2 real builds)** |
| `python3 scripts/gates/perf-budget.py dist` | 428 pages · 0 over budget; page p95 HTML 74.4KB / JS 29.3KB |
| `npx playwright test e2e/design-atoms.visual.spec.ts` | 72 passed |

## Measured data (not estimates)

- **axe**: 4 sets of `violations=0 incomplete=0` for devices / games × light / dark.
- **Overflow**: 6 sets of light/dark × 390/768/1440, `scrollWidth ≤ clientWidth`, 0 out-of-bounds elements.
- **Layout**: 1440px device two-column 590 + 590, equal height per row (265/265, 219/219); when "Network" has only one item,
  it spans the full 1200px row (`:only-child`) without leaving empty columns.
- **Sequence**: Continuous by visual order (devices 01–05, games 01–04); grouping no longer causes skips (skips in v1 fixed).
- **Empty data**: `PUBLIC_DEVICES_STATE=empty` / `PUBLIC_GAMES_STATE=empty` real build → two pages of `status=empty`,
  0 cards, route 200, followed by normal build recovery.
- **Navigation**: 390 / 1440 both entries present after expand, panels `right` respectively 283 / 1047, neither out of bounds.

## Deliberate trade-offs

- **Header/three-state shell not duplicated**: `entities-b.css` only adds two card sets, shell continues using `entities.css`;
  Cost is both pages must import two CSS files (page CSS gz still within budget).
- **Devices = spec sheet (two-column grid), Games = ledger (single-column rows)**: `19-m2-plan.md` §M2-7 allows C layer stronger visual expression;
  Two pages differ in shape, readers can distinguish 'machine' from 'record' at a glance.
- **Numbering after grouping**: numbering before grouping would cause screen to show 01 02 03 05 04.
- **Device `since` / `until` left blank**: exact hands-on year/month not verified, prefer blank over fake timeline; once filled, card auto-displays span.
- **Game data is sample** (`meta.source = "seed（待替换为真实记录）"`): only site owner knows what games played,
  Therefore entry copy written directly as 'Example', no fake game names; page and schema unaffected by replacement.

## Legacy (written into card handoff)

- `src/pages/skills/index.astro`'s `tabler:categories` icon **does not exist** (in tabler it is `tabler:category`),
  Skills page that chip always renders as `?`. This card file boundary does not touch skills page, so only record: change one word.
- `/en/` navigation newly added two entries still show Chinese (`navKeyMap` missing i18n key, belongs to M2-12).
- v1.1: strict key set validation (reject unknown fields), wait for 4 entities to stabilize before tightening.

## Evidence files

- `devices-light-1440.png` / `devices-dark-1440.png`
- `games-light-1440.png` / `games-light-390.png`
- `nav-1440.png` / `nav-390.png` (navigation expanded state of new entries)
