# M8-6-0 · s1 + s3 closeout report (three-doc set + three sections in DESIGN.md + denominator 51)

> **Status**: Completed (2026-11-11 Round 2 session, `blog-fe`)
> **Card**: `t_0744aa27` · Basis: operator 11:34 comment (sequential numbering / s1+s3 single commit) + `D-0161` (total = **51**)
> **Follow-up**: `report.md` (s0 component skeleton, commit `6c82f99`)

---

## 1. Current delivery

| # | File | Action | Description |
|---|---|---|---|
| 1 | `docs/DESIGN.md` | Mod | Added §5.6.13 PageHero / §5.6.14 SectionHead / §5.6.15 DataState; original "Self-check" → **§5.6.16** (includes `-B/-C` and 10 full-text `§5.6.13` references); §5.3 status matrix +3 rows; §4.5 layer table +3 rows; §5.6.16-A table 12→15 rows; §5.6.16-B table +3 color pairs; P1/P2 rows added specification notes |
| 2 | `src/pages/design/_docs/data/{pagehero,sectionhead,datastate}.json` | New | 7 fields + props/slots/states/a11y(contrast)/tokens/sizes/forbidden/related, same paradigm as `alert.json` |
| 3 | `src/pages/design/atoms/{pagehero,sectionhead,datastate}.astro` | New | `<AtomDoc>` + `<DemoFrame>`: PageHero 3 variants, SectionHead 4 combinations, DataState empty/error × with/without action |
| 4 | `src/pages/design/_docs/index.ts` | Mod | DOCS 12 → **15** entries (placed after `skeleton`, prev/next unchanged) |
| 5 | `scripts/gates/verify-component-inventory.mjs` | Mod | `FROZEN_COUNTS` → atom 11 / molecule 4 / ui 24 / layout 1 / page-organism 11 / **total 51**; I1 12→15, I2 10+2→11+4, import count and copy synced |
| 6 | `scripts/gates/verify-atom-docs.mjs` | Mod | `SLUGS` +3, D1/D2/D3 count 12→15 |
| 7 | `scripts/gates/verify-component-docs.mjs` | Mod | `ATOM_PAGES` +3, comments 35→38 |
| 8 | `docs/component-inventory.json` | Mod (`--update`) | Added 3 atom/molecule records + usage snapshot rewrite; `counts` measured = frozen = **51** |
| 9 | `docs/DESIGN.vendor.json` | Mod | md5 `e72af4cfc443…` / bytes 194536 / lines 2850 / syncedAt 2026-11-11 (G-S6 pointer) |

## 2. Acceptance → Command → Output

| Gate | Command | Results |
|---|---|---|
| Doc drift | `node scripts/gates/verify-doc-drift.mjs` | **PASS** `mismatch=0 文档=15 对比度行=61` (D1/D2/D3/D4 all PASS, "body only" still 4/4 no growth, decision ID exempt 1 row) |
| Component denominator | `node scripts/gates/verify-component-inventory.mjs` | **PASS** I1 `docs=15/15` · I2 `atom=11 molecule=4 总=15` · I6 `total=51` · I7a/I7b PASS · `RESULT PASS total=51` |
| DESIGN self-check | `node scripts/gates/verify-atoms.mjs` | **PASS 18/18** (P1–P10 + A1–A8; scan scope remains the 12 in M1, see §4) |
| Token gate | `node scripts/gates/check-tokens.mjs` | **PASS 10/10 · 0 FAIL** (G-S6 pointer updated) |
| Type | `npx tsc --noEmit` | **0 error** |
| Docs page build | `npx astro build` + `node scripts/gates/verify-atom-docs.mjs` | See the measured row in §5 |

## 3. Discrepancy with operator metrics (must be recorded)

- operator 11:34 comment `FROZEN_COUNTS total 50` sum of items (11+4+24+1+11) is **inconsistent**; per `D-0161`, use **51**. Measured `I6` is green, proving 51 is the current baseline + 3.
- `docs/DESIGN.md` is a byte-for-byte snapshot of `blog2.0/docs/DESIGN.md`; this round only updates the repository snapshot (source of truth is outside the repo, not git repo), and `check-tokens` only WARN on source of truth md5 mismatch. **Source of truth must be `cp` during the next operator sync**, otherwise the next person running resync will overwrite the three sections.

## 4. Known coverage gap (not closed in this card)

1. `verify-atoms.mjs`'s `SPECS` still only enumerates 12 of M1: `§5.6.13–15` is not covered by P1/P2/P5/P10 and A1–A8 scans. A plain text explanation of the metrics has been added under §5.6.16-C; expanding to 15 requires syncing `SPECS` + P10 whitelist (new card).
2. `verify-component-docs.mjs`'s `ATOM_PAGES` has expanded to 15 (total 23+15=38), but dist depends on build artifacts; this card only runs full build for `astro build`.
3. Visual baseline (1440/390 × light/dark screenshot) is left for QA batch, consistent with s0 conclusion.
