# t_bc3d5608 · G-T7 contrast table values match (evidence)

**Deliverables**: `zcblog-v2/scripts/gates/check-tokens.mjs` (+413 lines, additions only; `docs/DESIGN.md` / `tokens.json` / `tokens.css` / `src/**` not a single character changed)
**Basis**: D-0157 (sole methodology = Appendix C actual run), D-0158 (§3.4.7-B counterexample table)
**Background**: After D-0148 replaced with `accent-500`, §3.4.7 silently expired 9 lines; G-T1/G-T2/G-T3/G-S6 four gates all green (G-T3 only recognizes key names, G-S6 only guarantees snapshot md5).

---

## 1. Methodology: oklab true interpolation, not sRGB approximation

`color-mix(in oklab, A p%, B)` implementation in this gate is **bit-for-bit identical methodology** to DESIGN.md Appendix C Python script:

```
oklab(A) / oklab(B) linear interpolation → to_srgb → 8-bit rounding (to_hex) → WCAG 2.x relative luminance → ratio
```

- Largest divergence under current tokens is `bg-selected`: oklab **7.93** vs Appendix B sRGB linear approximation **7.90** (diff 0.03, > 0.01 tolerance).
  If using sRGB approximation, correct table would be repeatedly false-flagged, so G-T7 only accepts oklab.
- When foreground has alpha, composite onto base color first (Appendix C's `pair()`), consistent with table's "25 scenarios don't use alpha as base" convention.

**Cross-verify**: This implementation's 27 lines + 11 counterexample combos, **line-by-line consistent (Δ < 0.01)** with `t_72873bbc` independent Python probe (`scripts/probe-surface-matrix.py`) output numbers.

## 2. The gate performs four tasks

| # | Assertion | Failure attribution |
|---|---|---|
| ① | §3.4.7 main table row set == `PAIRS = [...]` row set in Appendix C script (no hard-coded 25/27, adaptive to `≥` threshold column) | Documentation (update PAIRS or add/remove table rows) |
| ② | Each row light/dark vs. actual calculation `|Δ| ≤ 0.01` | See routing below |
| ③ | Judgment column: FAIL written but actual calculation meets threshold → documentation error | Documentation |
| ④ | §3.4.7-B counter-example table: values match actual calculation, **must still fail**, and must not overlap with the allowed table | Documentation (§3.4.7-B) |

Failure messages routed by "two fix methods" (acceptance requirements for this card):

- Actual calculation **< threshold** → `token 不达标（…）：实算 light 1.20 < 门槛 3 —— 改 tokens.json 的 --color-border-default / --color-bg-canvas，不要改文档数字`
- Actual calculation **meets threshold but table value mismatch** → `文档数字过期（…）：表里 6.60 / 5.15，实算 6.75 / 5.15，Δ 0.15 > 0.01 —— 改 DESIGN.md §3.4.7（参考 D-0157），不要改 tokens.json`
- Key name mismatch → `算不出来：semantic.light 里没有 --color-xxx` (first determine which side is the source of truth)

Initial version does **not** implement `src/**` static scan for "counterexample combinations must not appear in same block" (this card permits manual/future cards), to avoid false positives blocking CI.

## 3. Negative test (run entirely on temporary copy, not committed)

Testbed: `scripts/probe-gt7-fixtures.py` (new temporary repo root + copy tokens/DESIGN/gate script, run real gate).
Use t_72873bbc's `patch-spec.md` full patch to generate fixtures in `clean` (27 lines + counter-example table + PAIRS 27); other errors are introduced via single-point modifications on top of it.

| fixture | Changes | Exit code | G-T7 Conclusion |
|---|---|---|---|
| `clean` | None (documentation after correct patch) | **0** | `PASS … §3.4.7 27 行（实算 27）· 反例 11 行`, entire round **11/11 PASS** |
| `doc-stale` | 6.75 → **6.60** | 1 | `文档数字过期（fg-on-accent / accent-solid）：表里 6.60 / 5.15，实算 6.75 / 5.15，Δ 0.15 > 0.01` |
| `row-drop` | Only delete one line of `fg-code / bg-sunken` in the table (PAIRS remains 27) | 1 | `行集合不等：附录 C 的 PAIRS 有、§3.4.7 主表没有 —— fg-code / bg-sunken` |
| `accent-old` | Revert `tokens.json`'s `accent-500` to **#C84B31** (before D-0148) | 1 | 5 lines caught: `fg-on-accent/accent-solid 6.75→4.66`, `bg-selected 7.93→8.09`, `ring-focus 6.43→4.44`, `status-danger-fg 8.19→8.49`, `status-danger-solid 6.43→4.44` |
| `token-low` | `paper-450` pushed to `paper-200` (border-default as light as paper background) | 1 | `token 不达标（border-default / bg-canvas）：实算 light 1.20 < 门槛 3 —— 改 tokens.json …` (simultaneously caught 4-line number drift in counter-example table) |

Both negative tests for acceptance requirements are present: **modify doc numbers → fail with "documentation expired"**; **modify token → fail** (passes but numbers mismatch → "documentation expired"; fails real requirements → "token non-compliant").

## 4. Verification on real documentation (not fixtures)

Run against `blog2.0/docs/DESIGN.md` source of truth (27 lines + 11 counterexamples in t_78e662c8 landing version, md5 `7b0938e0…`):

```
TOKENS_DESIGN_DOC=/Users/chowcong/Documents/hermes-desktop-files/blog2.0/docs/DESIGN.md \
  node scripts/gates/check-tokens.mjs
→ PASS G-T7 §3.4.7 27 rows (computed 27) · counterexamples 11 rows · |Δ|≤0.01 · row sets cross-checked with Appendix C
```

That is: **every single number** in the 27 lines and 11 counter-examples matches tokens.json's actual calculation — this logic converges with the conclusions for D-0157/D-0158.

## 5. Sequential dependencies (must know)

G-T7 reads **repo snapshot** `zcblog-v2/docs/DESIGN.md` (CI checks out code repo only).

- Before snapshot sync (md5 still `2e780157…`, 25 lines old value): G-T7 fails 9 lines — this is the historical defect described in D-0157, not a false positive from new gate.
- If t_78e662c8 is `cp` source of truth → snapshot and update `DESIGN.vendor.json`, G-T7 auto-passes (verified with source of truth in §4).

This card doesn't modify snapshot (boundary: DESIGN patch belongs to t_78e662c8).

## 6. Re-run

```bash
cd zcblog-v2
node scripts/gates/check-tokens.mjs               # 11 gates, including G-T7
python3 /Users/chowcong/Documents/hermes-desktop-files/blog2.0/scripts/probe-gt7-fixtures.py \
  "$PWD" "$HOME/.hermes/profiles/blog-platform/cache/scratch/gt7/work"   # 5 fixtures
```

The other 9 gates were run individually after this change; exit codes are consistent with pre-change states (`verify-atom-docs`'s failure is due to in-progress changes in M8-6's other cards, unrelated to this card).
