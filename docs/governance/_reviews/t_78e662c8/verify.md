# t_78e662c8 · DESIGN.md patch execution log (D-0157 / D-0158)

**Executor**: `blog-design` · 2026-11-10
**Spec**: `docs/_reviews/t_72873bbc/patch-spec.md` (8 items)
**Changed files**: `blog2.0/docs/DESIGN.md` (source of truth), `zcblog-v2/docs/DESIGN.md` (snapshot), `zcblog-v2/docs/DESIGN.vendor.json` (manifest)
**Unchanged**: `packages/tokens/tokens.json` (keys and values both unchanged), `src/**`, `package-lock.json`

`DESIGN.md` and `tokens.json` versions both stay **1.1.0**, only record erratum date in §3.4.7.

---

## 1. Eight change landing points

| # | Item | Fix location | state |
|---|---|---|---|
| 1 | §3.4.7 main table replace 9 lines | `fg-link/bg-canvas` 8.02、`fg-link/bg-surface` 8.42、`fg-code-accent/bg-sunken` 9.35、`fg-on-accent/accent-solid` 6.75、`fg-on-accent/accent-solid-hover` 8.42、`fg-default/bg-selected` 7.93、`ring-focus/bg-canvas` 6.43、`status-danger-fg/status-danger-bg` 8.19、`status-danger-solid/bg-canvas` 6.43 | ✅ |
| 2 | Add 2 contract evidence lines (→27 lines) | `fg-subtle/bg-raised` 4.87 / 5.39, `border-strong/bg-raised` 4.87 / 4.02; Appendix C's `PAIRS` sync adds 2 same-named entries (G-T7 requires both lists equal) | ✅ |
| 3 | First paragraph: "any row FAIL means token error" | Change to three sources (token error / stale doc numbers / illegal combo) + "②③ must not mask by tweaking token" | ✅ |
| 4 | B1/B2/B3 + 11-row counterexample table | New `#### 3.4.7-B 表面—文本契约（B1–B3 + 反例表）`, placed after §3.4.7 supplementary note, before §3.5 | ✅ |
| 5 | §3.4.1/2/3 purpose column complement | `bg-raised`, `fg-muted`, `fg-subtle`, `border-default`, `border-strong` five rows | ✅ |
| 6 | §3.8 rule 3 | "two rules" → "three rules", add Surface-Text Rule | ✅ |
| 7 | Two stale example values | §3.13 `#78716c → #866b66` (and fix note: brightness similar, warmth increased); §3.12.1 accent fill 400/600 (5 steps) | ✅ |
| 8 | Snapshot resync | `cp` source of truth → `zcblog-v2/docs/DESIGN.md`; `DESIGN.vendor.json` updates md5/bytes/lines/syncedAt/syncedBy/previousMd5, `resyncWhen` adds "§3.4.7 value or row set changes also require re-sync" | ✅ |

**Out-of-spec collateral fixes (self-consistency of same erratum)**

- Appendix C's `PAIRS` adds 2 entries — G-T7 requires "main table row set == PAIRS", gate fails if not added (hard closure constraint takes priority).
- "25 rows" → "27 rows" in 4 count references (§3.14.4 archive note, §6.3 V7, Appendix C intro, Appendix C script docstring).

---

## 2. Acceptance commands and actual run results

### 2.1 Per-row values (27 rows + 11 counterexamples)

`scripts/verify347.py` Extract **Appendix C's python script** and run (read `packages/tokens/tokens.json`) from DESIGN.md, then compare row-by-row against §3.4.7 main table and §3.4.7-B counterexample table:

```
$ python3 scratch/verify347.py docs/DESIGN.md ../../WebSiteCode/zcblog-v2/packages/tokens/tokens.json scratch
OK fg-default / bg-canvas doc 8.95 / 10.57 actual 8.95 / 10.57 Δmax 0.000
...
OK border-strong / bg-raised doc 4.87 / 4.02 actual 4.87 / 4.02 Δmax 0.000
...
OK border-default / bg-muted doc 2.74 / 2.81 actual 2.74 / 2.81 Δmax 0.000

Main table 27 rows / counterexamples 11 rows; Appendix C exit code 0
Conclusion: PASS — per-row |Δ|≤0.01, row sets equal
```

All 38 rows Δ=0.000; Appendix C's own `FAIL 行数 = 0` (exit code 0).

### 2.2 Gate (zcblog-v2)

```
$ node scripts/gates/check-tokens.mjs
PASS G-T1 artifact consistency · G-T2 light/dark key alignment · G-T3 table-code consistency (§3.4 52 / semantic 52, diff 0)
PASS G-T7 contrast table values consistent — §3.4.7 27 rows (computed 27) · counterexamples 11 rows · |Δ|≤0.01 · row sets cross-checked with Appendix C
PASS G-T4 / G-S1..G-S6
Result: 11/11 PASS · 0 FAIL
```

### 2.3 Snapshot consistency

```
$ md5 docs/DESIGN.md        → b06eb434ba34012bc527918d10bb1698
$ md5 ../../hermes-desktop-files/blog2.0/docs/DESIGN.md → b06eb434ba34012bc527918d10bb1698
$ wc -c / wc -l → 185601 bytes / 2670 lines (manifest matches)
```

### 2.4 Hard constraints

| Constraints | Measured |
|---|---|
| `tokens.json` unchanged | `git diff -- packages/tokens` empty; `version` still `1.1.0` |
| `package-lock` not touched | `git diff -- package-lock.json` empty |
| Don't touch `src/**` | This card only writes 3 doc files (source of truth + snapshot + manifest) |
| `DESIGN.md` version | Header still `v1.1.0`, §8.1 version decision unchanged |

---

## 3. Concurrency and legacy

1. **Second sync within same PR**: `t_9ec7e6a8` (palette mid-tone decision, D-0159) appended §3.4.7-B3 title fix and "Known Limitations" section after my sync, and recalculated manifest's md5/bytes/lines. Current snapshot md5 `b06eb434…` already contains both sides' content, G-T7 still 27 lines / 11 counterexamples all green. **§3.4.7 is concurrency hotspot** (two cards editing same section simultaneously).
2. **Uncleaned same-source stale refs** (not in this card's 8 items, separate card): `§3.14.4` archive table and `§5.6.x` component spec contrast refs still pre-D-0148 numbers (4.66 / 5.76 / 6.04 / 6.21 / 8.09 / 4.44), contradicting §3.4.7 current values. Same erratum propagation surface, needs one mechanical sweep.
