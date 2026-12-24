# t_72873bbc · DESIGN.md patch spec (for blog-design execution)

**Basis**: `docs/_reviews/t_72873bbc/evidence.md`, `docs/decision-log.md` D-0154 / D-0155
**Scope**: this file is **execution spec only**; `docs/DESIGN.md` / `tokens.json` **unchanged** in this card.

---

## 1. Change list

| # | Location | Action | Level |
|---|---|---|---|
| 1 | `docs/DESIGN.md` §3.4.7 table | **Replace 9 row values** (see §2 full table) | Doc errata |
| 2 | `docs/DESIGN.md` §3.4.7 | After table **add 2 contract rows + counterexample table + three rules** (see §3) | Doc add contract |
| 3 | `docs/DESIGN.md` §3.4.7 first paragraph | 'Any row FAIL = token error' → change to three sources (see §3.1) | Wording fix |
| 4 | `docs/DESIGN.md` §3.4.1 / §3.4.2 / §3.4.3 | Add one sentence to usage column (see §4) | Documentation |
| 5 | `docs/DESIGN.md` §3.8 | Add 3rd rule Surface-Text Rule (see §4) | Doc add contract |
| 6 | `docs/DESIGN.md` §3.13、§3.12.1 | Two stale example values (see §5) | Doc errata |
| 7 | `zcblog-v2/docs/DESIGN.md` + `docs/DESIGN.vendor.json` | Snapshot re-sync (see §6) | Sync |
| 8 | `tokens.json` | **No-op** (keys and values unchanged) | — |

**Version decision**: `DESIGN.md` and `tokens.json` both **no version bump** (stay 1.1.0), log one erratum in §3.4.7 (`2026-11-10 按附录 C 重算 9 行；规则增补见 §3.4.7-A/B`).
Reason: §8.1 semver defined by **contract breaking surface**; this time no key add/delete/rename, no color value change; bump would mislead consumers into thinking `@marxchou/tokens` values changed and force republish full site baseline. Real value changes (middle palette tones in §7 below) should bump minor once and full recompute.

---

## 2. §3.4.7 full table (drop-in replacement; **bold** = 9 rows changed this time)

> Numbers from: `python3 scripts/probe-surface-matrix.py` / DESIGN.md Appendix C run on `tokens.json`. All 25 rows still PASS.

| Scenario | light | dark | Threshold | Result |
|---|---|---|---|---|
| fg-default / bg-canvas | 8.95 | 10.57 | ≥4.5 | PASS |
| fg-default / bg-surface | 9.39 | 9.69 | ≥4.5 | PASS |
| fg-heading / bg-canvas | 16.29 | 15.89 | ≥4.5 | PASS |
| fg-muted / bg-canvas | 4.64 | 5.14 | ≥4.5 | PASS |
| fg-muted / bg-surface | 4.87 | 4.71 | ≥4.5 | PASS |
| fg-subtle / bg-canvas | 4.64 | 6.89 | ≥4.5 | PASS |
| fg-link / bg-canvas | **8.02** | 5.15 | ≥4.5 | PASS |
| fg-link / bg-surface | **8.42** | 4.72 | ≥4.5 | PASS |
| fg-code / bg-sunken | 8.49 | 8.73 | ≥4.5 | PASS |
| fg-code-accent / bg-sunken | **9.35** | 5.37 | ≥4.5 | PASS |
| fg-on-accent / accent-solid | **6.75** | 5.15 | ≥4.5 | PASS |
| fg-on-accent / accent-solid-hover | **8.42** | 6.51 | ≥4.5 | PASS |
| fg-default / bg-selected | **7.93** | 9.39 | ≥4.5 | PASS |
| fg-inverse / bg-inverse | 16.29 | 15.89 | ≥4.5 | PASS |
| ring-focus / bg-canvas | **6.43** | 5.15 | ≥3.0 (non-text) | PASS |
| border-default / bg-canvas | 3.04 | 3.32 | ≥3.0 (non-text) | PASS |
| border-default / bg-surface | 3.19 | 3.04 | ≥3.0 (non-text) | PASS |
| border-strong / bg-canvas | 4.64 | 5.14 | ≥3.0 (non-text) | PASS |
| status-success-fg / status-success-bg | 4.60 | 5.62 | ≥4.5 | PASS |
| status-warning-fg / status-warning-bg | 4.58 | 4.97 | ≥4.5 | PASS |
| status-danger-fg / status-danger-bg | **8.19** | 5.63 | ≥4.5 | PASS |
| status-info-fg / status-info-bg | 8.49 | 8.73 | ≥4.5 | PASS |
| status-success-solid / bg-canvas | 4.89 | 6.68 | ≥3.0 (non-text) | PASS |
| status-warning-solid / bg-canvas | 3.05 | 5.80 | ≥3.0 (non-text) | PASS |
| status-danger-solid / bg-canvas | **6.43** | 5.15 | ≥3.0 (non-text) | PASS |

**Exemptions unchanged**: `fg-disabled` 2.59 / 2.71; `border-subtle` 1.20 / 1.37.
**"Three rows worth remembering as boundaries" can keep original**: `border-default / bg-canvas` light 3.04, `status-warning-solid / bg-canvas` light 3.05, `fg-muted / bg-canvas` light 4.64 — all three unrelated to accent, untouched this time, still tightest in table.

---

## 3. §3.4.7 supplement (Section B)

### 3.1 First paragraph wording fix

Original: "**Any row FAIL means token wrong, not doc wrong.**"
Change to (three sources, different handling — these 9 stale rows exist because this sentence was missing):

> Any row FAIL, first classify which source:
> ① **token error**—Recalculated per this section still FAILs, meaning the color value itself is non-compliant; change to `tokens.json`;
> ② **Outdated documentation numbers**—Values in the table mismatch Appendix C actual runs, meaning tokens were updated without recalculating the table; update this text (this is what D-0154 does);
> ③ **Invalid combination**—Individual tokens are valid, but "this surface + this level" should not be used together; see the counter-example table in Section B below.
> ② and ③ must not be masked by adjusting tokens.

### 3.2 Add new contract rows (add to the 25 main rows, becoming 27 rows, still 0 FAIL)

| Scenario | light | dark | Threshold | Result |
|---|---|---|---|---|
| fg-subtle / bg-raised | 4.87 | 5.39 | ≥4.5 | PASS |
| border-strong / bg-raised | 4.87 | 4.02 | ≥3.0 (non-text) | PASS |

### 3.3 Three rules (Section B body)

> **B1 · Overlay text and boundaries**: Secondary text on `bg-raised` **must be `fg-subtle`**, and control boundaries **must be `border-strong`**.
> Reason: `fg-muted` and `border-default` on dark `bg-raised` (`ink-800`) are 4.02 / 2.59 respectively, both below their thresholds; whereas `fg-subtle`(5.39) / `border-strong`(4.02) pass in both themes. Under light, `fg-subtle` and `fg-muted` **have the same value** (`paper-600`), so this rule results in zero visual change in light mode.
>
> **B2 · Scope of `border-default`**: Only used on `bg-canvas` / `bg-surface` to "identify controls" (3.04/3.32, 3.19/3.04). For `bg-raised` / `bg-hover` / `bg-sunken` / `bg-muted`, always use `border-strong` (all 4.18–4.87 pass). `border-subtle` is always decorative and does not require 3:1.
>
> **B3 · Dark backgrounds do not carry secondary text**: Do **not write `fg-muted` or `fg-subtle` on `bg-hover` / `bg-sunken` / `bg-muted`** (light only has 4.41 / 4.41 / 4.18, no valid levels); text on these surfaces must be promoted to `fg-default` (8.05–8.49). If the product requires "dimmed descriptions on backgrounds," use mid-tone corrections from the §7 palette instead of violating rules locally.

### 3.4 Counter-example table (Do not use; values are for evidence only and **not included in the 0 FAIL set**)

| Prohibited combinations | light | dark | Violation |
|---|---|---|---|
| fg-muted / bg-raised | 4.87 | **4.02** | 4.5 |
| border-default / bg-raised | 3.19 | **2.59** | 3.0 |
| fg-muted / bg-hover | **4.41** | **4.24** | 4.5 |
| fg-muted / bg-sunken | **4.41** | **4.24** | 4.5 |
| fg-muted / bg-muted | **4.18** | **4.34** | 4.5 |
| fg-subtle / bg-hover | **4.41** | 5.69 | 4.5 |
| fg-subtle / bg-sunken | **4.41** | 5.69 | 4.5 |
| fg-subtle / bg-muted | **4.18** | 5.83 | 4.5 |
| border-default / bg-hover | **2.88** | **2.74** | 3.0 |
| border-default / bg-sunken | **2.88** | **2.74** | 3.0 |
| border-default / bg-muted | **2.74** | **2.81** | 3.0 |

---

## 4. Complement of §3.4.1 / §3.4.2 / §3.4.3 / §3.8

| Location | Current usage | Change to |
|---|---|---|
| §3.4.1 `--color-bg-raised` | Floating layers: dropdowns, popups, toasts | Overlay: dropdowns, modals, toasts — **secondary text uses `fg-subtle`, control boundaries use `border-strong` (§3.4.7-B1)** |
| §3.4.2 `--color-fg-subtle` | Tertiary text: placeholders, footnotes | Tertiary text: placeholder, footnote; **secondary text on overlays (`bg-raised`)** |
| §3.4.2 `--color-fg-muted` | Secondary text: dates, meta, descriptions | Secondary text: date, meta, description — **only on `bg-canvas` / `bg-surface`** (§3.4.7-B3) |
| §3.4.3 `--color-border-default` | **UI control borders** (input fields, checkboxes, button outlines) - ≥3:1 | **Only on `bg-canvas` / `bg-surface`** UI control boundaries — ≥3:1 (other surfaces see §3.4.7-B2) |
| §3.4.3 `--color-border-strong` | Control hover / focused borders | Control hover / focused boundaries; **and default control boundaries on `bg-raised` / `bg-hover` / `bg-sunken` / `bg-muted`** |

Append a 3rd rule to §3.8 after the "two rules":

> 3. **Surface-Text Rule**: Text/border levels are determined by the **surface they reside on**, not by "looking gray enough." Valid combinations are in the three rules and counter-example table in §3.4.7-B; overlays must always be `fg-subtle` + `border-strong`.

---

## 5. Two outdated example values (quick fix, one line each)

1. §3.13：`| --color-text-secondary | --color-fg-muted | 2 | \`#78716c\` → \`#635d59\`（略深，视觉无感） |`
   → Change arrow value to `#866b66` (`paper-600` current value, `§3.3.1` and `tokens.json` are consistent).
2. §3.12.1 example JSON: `"accent": { "300": …, "500": …, "700": … }`
   → Add 400/600 or add `/* … 5 档 */` ellipsis (actual palette has 300/400/500/600/700).

---

## 6. Snapshot sync (same PR)

```bash
cp ../../hermes-desktop-files/blog2.0/docs/DESIGN.md docs/DESIGN.md
md5 docs/DESIGN.md                                    # Write into DESIGN.vendor.json md5
wc -c docs/DESIGN.md; wc -l docs/DESIGN.md            # bytes / lines sync
# Update syncedAt / syncedBy / previousMd5, then:
node scripts/gates/check-tokens.mjs                   # G-T1..G-T4 + G-S6 all green to count as done
```

`DESIGN.vendor.json`'s `resyncWhen` must add: **§3.4.7 value or row set changes also require re-sync** (original said "value-only change no re-sync needed", that was only for G-T3 key-name check; when snapshot cited downstream as evidence this sentence misleads).

---

## 7. Not in this patch, needs separate decision

`bg-muted` / `bg-sunken` / `bg-hover` in **light** have no legal secondary text tier (4.18 / 4.41 / 4.41). Two paths:

| Solution | Approach | Cost (measured) |
|---|---|---|
| Keep B3 prohibition (this patch default) | Text on these three surfaces all `fg-default` | Visually weaken text to "normal body", one level down |
| Palette middle-tone correction | `paper-600` `#866b66` → approx `#816661` (need headroom, 4.49 not enough); dark `ink-300` `#8c867a` → `#958f83` | Patch-level value change, but `paper-600`/`ink-300` are also `border-strong` and `status-info-solid`, 25 rows must recompute, dual-platform visual baselines full re-export, `@marxchou/tokens` publish |

Separate card created for **blog-design** (decision) → **blog-platform** (implement).

---

## 8. Suggested machine gates (for blog-platform)

`check-tokens.mjs` Now only G-T3 "key set equality" exists, so after D-0148 changes accent, §3.4.7 silently expired 9 lines. Suggest adding **G-T7 · Contrast Table Value Consistency**:

1. Parse `docs/DESIGN.md` §3.4.7 main table (`| <a> / <b> | light | dark | …`);
2. Compute with same caliber as Appendix C (`check-tokens.mjs` already has token parsing, just add lum/ratio);
3. If any |Δ| > 0.01 or row sets differ → CI red, report "doc numbers stale (fix table)" not "token wrong (fix JSON)".
4. Counterexample table (§3.4.7-B4) parsed similarly, but reverse assertion: these combos **must not** appear in same CSS block of `src/` (v1 can use allowlist + manual review).

This gate's value proven in this card: 9 stale lines all "green" under 4 existing gates.
