# M8-6-0 · Foundation Card Execution Report (s0 component skeleton)

> **Status**: WIP (2026-11-11, `blog-fe`, session 30 min limit handover)
> **Card**: `t_0744aa27` · Contract: `docs/_reviews/M8-6/acceptance-standard.md`, 26 §7, 27 §4.1, `D-0155`
> **Scope**: Only delivering 3 component source files + build/render verification; documentation trio (page/JSON/registry), DESIGN.md, and inventory/FROZEN_COUNTS are untouched, see §4 TODO.

---

## 1. Artifacts

| File | Layer | line count | Description |
|---|---|---:|---|
| `src/components/UI/molecule/PageHero.astro` | molecule | 209 | kicker (accent short `--space-12`) + h1 + lede + `meta[]` (quiet mode) + `divider` + default slot |
| `src/components/UI/atom/SectionHead.astro` | atom | 113 | `title` / `meta?` / `id` (required) / `level?` 2\|3 / `action?` slot |
| `src/components/UI/molecule/DataState.astro` | molecule | 171 | `kind=empty\|error`; error reuses `Alert tone="warning"` + mono reason code |

New source code: **493 lines** (including comments and styles). **Exceeds ideal value of ≤300 lines by 193 lines** because these are new components rather than refactors; 34 token slots (color/size/font size/letter spacing/line height/radius/measure) were mapped individually + 2–4 rules for each of the three breakpoint contracts; comments account for 60 lines (component headers specify breakpoint contracts and prohibitions for direct page card reference). **No dependencies introduced**, `git diff packages/tokens/` is empty.

## 2. Acceptance item → Command → Output → Conclusion

| Acceptance items (27 §4.1) | Command | Output | Conclusion |
|---|---|---|---|
| 5. Components renderable, light/dark example area non-empty | `curl http://127.0.0.1:4400/m86-0-probe/` (temporary probe page, deleted) | `HTTP=200 bytes=31434` | PASS (structural level) |
| Component JS 0 bytes | No `<script>` within components; probe page `grep -c '<script' = 0` | 0 | PASS |
| 6. `grep -cE '#[0-9a-fA-F]{3,8}\|rgba?\(\|hsla?\('` = 0 | Same as left | 0 hits (3 files) | PASS |
| 7. `px` only allows 1px/2px/breakpoints | `grep -n 'px'` 3 files | 1px×2 (two bottom lines), 2px×1 (short ruler), 768/450 (breakpoints); 0 size literals | PASS |
| 4. `check-tokens.mjs` exit 0 | `node scripts/gates/check-tokens.mjs` | `结果：10/10 PASS · 0 FAIL` | PASS |
| Compile / TS | `npx tsc --noEmit` | No output (0 error) | PASS |
| `prefers-reduced-motion` transition zeroed | 3 components 0 `transition` / `animation` | — | Not applicable (N/A already holds) |
| `@media` only allows 450/768/1024 | 4 occurrences in source: PageHero 768/450, SectionHead 768, DataState 450 | — | PASS |
| 1–3. docs JSON / docs page / registry; 8. denominator | Not executed | — | **TODO（§4）** |
| 9. Visual baseline | Not executed by this card (at end of QA batch) | — | Handoff |

### 2.1 Render structure assertions (probe page, `m860-probe.html` parsing)

| Assertion | Measured |
|---|---|
| PageHero: 1 `<header class="page-hero">` in each of the two forms | 2 |
| `divider` renders once by default; `divider={false}` does not render | 1 (none in minimal) |
| Empty kicker → short rule/full row not rendered (0 `.page-hero__kicker` in minimal form) | 0 (the other 1 is in the full form) |
| `id` passed explicitly as `games-title`; only `slug` given → `series-title` fallback | All hitss matched |
| `meta[]`: 4 chips; `quiet` tier: 1 occurrence | chip-label=4 / quiet=1 |
| h1 base `--text-4xl`; `(width <= 768px)` steps down to `--text-3xl` | Both hit; no `clamp()`/`vw` |
| SectionHead `level=2→h2` / `level=3→h3`; `id` resolved value | Both hit |
| SectionHead `(width <= 768px)` → `flex-direction: column` | Hits |
| DataState empty: round-background icon (`aria-hidden="true"`) + h2 + description + action | Hits |
| DataState error：`alert--warning` + `原因代码：<code>` | Hit; 0 empty nodes inside the error block |
| Static empty state carries no `role="status"` | `role="status"` appears 0 times |

## 3. Phase conclusion

- **s0 (this round, 30 min)**: 3 components props/slots/breakpoints/null branches/a11y semantics per 26 §7 values done; tokens all hit existing `tokens.json` (34 whitelist keys grepped, `MISSING` 0); styles scoped, no existing `pages/*.css` touched.
- **All incomplete items in next section**, no rework risk: component APIs finalized per docs, page cards ready to integrate.

## 4. TODO (next session start)

### s1 remaining (doc trio · ~40 min)
1. `src/pages/design/_docs/data/pagehero.json` / `sectionhead.json` / `datastate.json`: seven fields (purpose/when not to use, Props, Slots, States, a11y, token whitelist, example anchors). Pattern per `data/alert.json`.
2. `src/pages/design/atoms/pagehero.astro` / `sectionhead.astro` / `datastate.astro`: `<AtomDoc>` + `<DemoFrame>` example sections (PageHero two forms, SectionHead three combos, DataState empty/error).
3. `src/pages/design/_docs/index.ts`: `DOCS` append 3 imports + array items (after `skeleton`, keep prev/next stable).
   > ⚠️ `scripts/gates/verify-component-inventory.mjs`'s `I1` hard-coded "registry 12 items" (`imports.length` and `应 12` copy); when appending to 15 must sync to 15, otherwise I1 will fail.

### s3 (denominator + DESIGN · ~50 min)
4. `docs/component-inventory.json`: atom 10→11 / molecule 2→4 / total 47→50, `node scripts/gates/verify-component-inventory.mjs --update` rewrite snapshots.
5. `scripts/gates/verify-component-inventory.mjs`: `FROZEN_COUNTS` sync `{atom:11, molecule:4, total:50}` (D-0155).
6. `docs/DESIGN.md`: §5.6.13–15 three sections + §5.3 state matrix 3 rows + §4.5 layer table 3 rows (co-sign blog-design).
7. Four gates: `verify-atom-docs` / `verify-component-inventory` / `verify-component-docs` / `check-tokens`.
8. Component doc page screenshot 1440 light/dark (probe page deleted, screenshots via doc page).

## 5. Other pre-existing reds found (not in this card, do not fix here).

- `verify-component-inventory.mjs` currently **`I3` / `I7a` FAIL**, sole cause: `src/components/UI/FriendApply.astro` (M8-5c added) **not registered in `docs/component-inventory.json`**, `ui=23` measured 25 files. Unrelated to M8-6-0 (this card's 3 files under `UI/atom`, `UI/molecule` subdirs, only counted by registry, didn't trigger that check). Hotspot noted on card; suggest operator route to M8-5c or platform card.
- `I7b` `usage 快照过期 9 条` (link/tag/card/icon/alert/author/badge/ui-button/friendcard): run `--update` to clear; must merge with s3 step 4 into one commit to avoid rewriting same file twice.
