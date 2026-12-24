# t_03abe89d · Verification record (D-0157 propagation sweep)

**Scope**: `blog2.0/docs/DESIGN.md` (doc-only). `tokens.json` unchanged, version still 1.1.0, §3.4.7 still 27 lines.
**Approach**: one-off script reads `tokens.json` and computes actual values; no hand-copied numbers.
**Branch**: §3.14.4 chose "update numbers" over "tag as archive" — its 6 old numbers do not match any published token state (computed from the old brand red ramp before §3.14.2 changed accent; attributed in D-0157), and labeling it a "snapshot" would record wrong numbers as historical fact. After updating numbers, this table has the same source of truth and values as §3.4.7 (row sampling in 20/27).

## 1. Change list (29 lines, all computed).

### §3.14.4 sample table (6 rows)
| Scenario | Old | New |
|---|---|---|
| `fg-link / bg-canvas` | 5.76 / 5.15 | **8.02** / 5.15 |
| `fg-code-accent / bg-sunken` | 6.83 / 5.37 | **9.35** / 5.37 |
| `fg-on-accent / accent-solid` | 4.66 / 5.15 | **6.75** / 5.15 |
| `fg-on-accent / accent-solid-hover` | 6.04 / 6.51 | **8.42** / 6.51 |
| `ring-focus / bg-canvas` | 4.44 / 5.15 | **6.43** / 5.15 |
| `status-danger fg / 状态底` | 6.21 / 5.63 | **8.19** / 5.63 |

Append "2026-11-10 second correction" to the endnote of the same paragraph, and change "Light `#C84B31` top 4.66" in the last paragraph to "`#a6331b` top **6.75**" — `#C84B31` is no longer a value in the palette (replaced by D-0148 with `#a6331b`); the 4.66 in this sentence is part of the same batch of expired values.

### §5.6.13-B comparison table (8 rows)
Button primary font / hover / danger (4.66, 6.04 → 6.75, 8.42), Button secondary font and stroke (6.04 → 8.42, 4.66 → 6.75), Link inline (5.76 → 8.02), Tag selected (8.09 → 7.93), Tag accent (6.04 → 8.42), **Tag accent using `accent-subtle` background (5.47 → 7.47; dark 3.53 unchanged, still below spec → conclusion "change background" remains unchanged**), Pagination current page (8.09 → 7.93), Alert danger body (6.21 → 8.19), focus ring (4.44 → 6.43).

### Contrast description rows for §5.6.1 / 5.6.2 / 5.6.3 / 5.6.10 / 5.6.11 (6 rows)
Synchronize to actual calculated values (including `border-accent / bg-surface` 4.66 → 6.75, `fg-code-accent` 6.83 → 9.35, `fg-default / bg-selected` 8.09 → 7.93, Accent Tag on `accent-subtle` 5.47 → 7.47). Change "4.76 pending correction" in §5.6.4 and §5.6.13-B item 3 to "corrected on 2026-11-10".

### Related (two other implementation documents for the same errata)
- Two rows in `26-m8-2-entities-design-spec.md` A.3 table (`fg-link / bg-surface` 6.04 → 8.42, `ring-focus / bg-canvas` 4.44 → 6.43) — both rows cite "§3.4.7"; failing to update would conflict with the source of truth.
- `26-m8-4-player-spec.md` §8.2: Change "inconsistent with §3.4.7 and tokens.json" to "was inconsistent / corrected on 2026-11-10", retaining the attribution (D-0148 changed to accent) as a historical record.

## 2. Acceptance

| # | Acceptance item | Results |
|---|---|---|
| 1 | §3.4.7 remains 27 rows | 27 (awk count) · G-T7 "27 rows (actual 27) · 11 counter-examples" |
| 1 | Gate `node scripts/gates/check-tokens.mjs` | **11/11 PASS · 0 FAIL** (including G-T7 |Δ|≤0.01, G-S6 snapshot pointer) |
| 2 | `grep -n '5\.76\|6\.83\|8\.09\|6\.21\|4\.66\|6\.04\|4\.44'` | **0 hits** (selected "change values" branch, so it is not "only §3.14.4 remaining") |
| 3 | Snapshot resync | `docs/DESIGN.md` md5 == source of truth == `317838d22421b867d53aad9d1464af4c` · 2670 rows · 186027 bytes; md5/bytes/lines/previousMd5 in `DESIGN.vendor.json` all updated |

Supplementary verification:
- Row-by-row recalculation of all document tables: `fix_doc.py` dry run **0 table difference rows** (§3.4.7 27 rows + §3.14.4 20 rows + §5.6.13-B 37 rows).
- Spot check of narrative citations: all 22 instances of "`X`/`Y` a / b" match actual calculations (2 other matches are regex false positives for `bg-canvas`/`bg-surface` parallel notation, not defects).
- `git diff` of `packages/tokens` and `src/styles/tokens` is **empty**; `tokens.json` sha256 `f0e394b26df9…` matches gate records.
- Unchanged: `decision-log.md` (the "old → new" pairs like 5.76 → 8.02 in D-0157 are historical records, not expired references), card evidence under `docs/_reviews/**`.

## 3. Reproduce

```bash
cd ~/Documents/hermes-desktop-files/blog2.0
python3 docs/_reviews/t_03abe89d/fix_doc.py docs/DESIGN.md ../../WebSiteCode/zcblog-v2/src/styles/tokens/tokens.json   # Dry run should output "table difference rows = 0"
cd ~/Documents/WebSiteCode/zcblog-v2 && node scripts/gates/check-tokens.mjs                                       # 11/11 PASS
```
