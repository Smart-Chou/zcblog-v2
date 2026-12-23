# M1-1 Design Contract Review · Round 2 (B-1/B-2 re-review)

- Date: 2026-11-02 · Reviewer: `blog-pm` · Card: `t_ca2727ea`
- Re-review object: Fixes by `t_caea3e9e` for `DESIGN.md` §1.2 / §1.4 / §2 P3·P7 / §7 (only these two items will be verified; no full-text re-review)
- Reviewed version (pinned): `blog2.0/docs/DESIGN.md` **2620 lines / 178,935 B / md5 `b5c71a27b23b46a5231ad5b9a61e1338`** (mtime 2026-11-02 23:39:32)
- Comparison baseline: `docs/DESIGN.md.bak-20261102-2339` **2618 lines / 178,430 B / md5 `525d55623ee26158b754c65fd91afa6e`** (= v1.1.0 pre-fix snapshot, matches source-of-truth md5 `525d5562…` measured by orchestrator when `t_15455edf` completed)
- Related artifacts: `tokens.json` 339 lines / sha256 `35ea67aee251672421c936922b01b3728a504c72490d09f85bcaa03b8ec6ce4e` (mtime 23:33:10, unchanged); `tokens.css` **11,380 B** / sha256 `57a44cb122a3762127f85af6aa2cf07ae6f14770b2294095abe0f0473a092230`
- **Conclusion: `PASS`** (0 blocking / 0 important / 3 observations)
- Note: The §3 rewrite for `t_15455edf` was completed before this card (DESIGN.md upgraded to v1.1.0), so this round's baseline is no longer round1's 2444-line version; all 4 fixed hunks landed on that baseline. The 12 component specs in §5.6 and round1's 6 minor items are out of scope this round.

## 1. Re-review scope item by item

| # | Criterion | Evidence (independent rerun this round) | Conclusion |
|---|---|---|---|
| 1 | `grep -n '8KB'` → 0; `≤ 12KB` has ≥1 occurrence in each of §2, P7, and §7 | `grep -n '8KB' docs/DESIGN.md` → **0 lines, rc=1**; `grep -n '12KB'` → line **84** (§2 P7: `≤ 12KB（raw，与 §7 同数）`), line **2190** (§7 budget table: `≤ 12KB`), line 2198 (new footnote), line 2339 (§9.2 V16) | PASS |
| 2 | Old color values: 0; the three hex values in §1.4 have sources with the same names in `tokens.json` | `grep -niE '#fbf8f4\|#1c1917\|#c2413b'` → **0, rc=1** (case-insensitive already covered); `grep '暖炭'` → **0**; §1.4 line 66–67 current text reads `#fdf9f2` (`paper-50`) / Cold Ink `#121316` (`ink-950`) / `#c84b31` (`accent-500`; dark `accent-400` `#e05d43`), and all four values match the `tokens.json` palette verbatim (see §2.2) | PASS |
| 3 | `grep -n '1\.75'` → 0, or only historical/migration notes remain with 1.8 noted | 2 places: line **482** (§3.14 'v1.1 line height is a global value change': old 3 tiers: 1.75 → new 5 tiers: 1.8, and writes 'body text 1.75→1.8'), line **859** (§3.14.5 'metric changes' table: v1.0 column; new value column, same row: `relaxed 1.8`). Both are migration comparisons noting 1.8; §1/§2 no longer contain 1.75 | PASS |
| 4 | Changes touch only `blog2.0/docs/DESIGN.md` (+ PM's decision-log; implementers do not write decision-log) | `blog2.0` is not git repo (`git: rev-parse` → fatal), use snapshot diff: **4 hunks / +7 −6 lines**, line numbers `@@42 / @@63 / @@77 / @@2188`, all in §1.2 / §1.4 / §2 P3·P7 / §7; `find. -type f -mmin -30` shows baseline after only `docs/DESIGN.md` (23:39:32) changed; `decision-log.md` mtime 23:33:08 (D-0103 written by PM, before fix kickoff at 23:39) | PASS |
| 5 | §9.2 V16 still writes `tokens.css ≤ 12KB`, M1-2 artifact 11,380 B still meets spec | line **2339**: `§7 七项上限，其中 tokens.css ≤12KB 有现状对照（13,005B）`; `stat` tokens.css = **11,380 B** < 12 KiB (12,288 B), also < 12 kB (12,000 B); `node scripts/gates/check-tokens.mjs` → **10/10 PASS** (G-T1 G-T2 G-T3 G-T4 G-S1...S6) | PASS |
| 6 | Card has PO confirmation of the §1/§2 narrative direction. | `t_caea3e9e` comments (23:33:11 / 23:41:03) both say "PO confirmed (D-0103)"; but I did not treat "default" as a sign-off — the actual sign-off was PO's reply "OK" to the either/or question in the main session; evidence: §3 | PASS |

## 2. Machine evidence

### 2.1 B-2: Budget figure reset and consistent across three places

```
$ grep -n '8KB' docs/DESIGN.md → rc=1 (no output)
$ grep -n '12KB' docs/DESIGN.md
84:| P7 |... `tokens.css` ≤ 12KB (raw, same count as §7)...
2190:| `tokens.css`（raw） | **≤ 12KB** | ... 13,005B ...
2198:> **P7 same count as this section**:... M1-2 artifact `src/styles/tokens/tokens.css` currently **11,380B**...
2339:| V16 | Performance constraints with numbers | §7 seven caps, where tokens.css ≤12KB has baseline comparison (13,005B) | §7 | |
```

Three independent criteria (§2 P7, §7 table, V16) now all read 12KB, and the §7 footnote lists "pre-migration baseline 13,005B" alongside "M1-2 artifact 11,380B", eliminating the ambiguity that "12KB was arbitrary". The M1-2 artifact 11,380 B is within budget under both the 12 KiB and 12 kB interpretations.

### 2.2 B-1: Color values and token names match verbatim

| Location | Current text | `tokens.json` palette | Hits |
|---|---|---|---|
| §1.4-1 | Warm paper background color `#fdf9f2` (`paper-50`) | `paper.50` = `#fdf9f2`（tokens.json line 86） | ✅ |
| §1.4-1 | Cool ink `#121316` (`ink-950`) | `ink.950` = `#121316`（line 110） | ✅ |
| §1.4-2 | Vermilion `#c84b31` (`accent-500`) | `accent.500` = `#c84b31`（line 117） | ✅ |
| §1.4-2 | Dark `accent-400` `#e05d43` | `accent.400` = `#e05d43`（line 116） | ✅ |

Old values `#fbf8f4` / `#1c1917` / `#c2413b` and "warm charcoal" have 0 full-text hits; §1.2 line 45 and §2 P3 line 80 both read "line height 1.8 (`--leading-relaxed`)".

### 2.3 Change scope (snapshot diff, checked line by line)

| hunk | Location | Changes |
|---|---|---|
| `@@ -42,7 +42,7 @@` | §1.2 long-form lines | Line height 1.75 → **1.8 (`--leading-relaxed`)** |
| `@@ -63,8 +63,8 @@` | §1.4 key takeaway 1/2 | `#fbf8f4` → `#fdf9f2` (`paper-50`); "warm charcoal `#1c1917`" → "cold ink `#121316` (`ink-950`)"; `#c2413b` → `#c84b31` (`accent-500`, add dark `accent-400` `#e05d43`) |
| `@@ -77,11 +77,11 @@` | §2 P3 / P7 | P3 line height 1.75 → **1.8 (`--leading-relaxed`)**; P7 `≤ 8KB（raw）` → **`≤ 12KB（raw，与 §7 同数）`** |
| `@@ -2188,12 +2188,14 @@` | §7 budget table | `41.8KB` → `41.8 KB` (value unchanged, typography normalized, see O-3); added 2 footnote lines after the table: "P7 matches this section's figures" |

Structural guardrails (to avoid breaking the document skeleton): H2 **15 = 15**, H3 **40 = 40**, fence markers **20 = 20**, each identical to the baseline; no table separator/header rows added or removed in the diff.

### 2.4 Boundaries and artifacts

- `tokens.json` mtime 23:33:10 (earlier than the fix start at 23:39), sha256 matches the `check-tokens` report → untouched.
- On the `zcblog-v2` side, the last ~12 minutes saw only `docs/DESIGN.md` and `docs/DESIGN.vendor.json` (23:41:36, a vendor snapshot sync by the orchestrator before re-review, md5 same as the source of truth `b5c71a27…`); `src/` has no new changes, `tokens.css` still 11,380 B / `57a44cb1…`.
- `decision-log.md` was not rewritten by the implementer (mtime 23:33:08, earlier than the start; content only goes up to D-0103).

## 3. PO sign-off evidence (why this doesn't count as "taking the default as sign-off")

The body of D-0103 does say "adopt the default direction", and that sentence alone doesn't constitute sign-off. I went back to the main session for evidence; the actual chain is:

1. At 23:32:55, an assistant message in main session `local-eca26ea342c57d1e17dcf3d9ab4601a23789fb02029c4cae7e78e98f87f20be7` (id 51632) explicitly offered a choice: "You only need to confirm **B-1 takes the default (narrative follows the Stitch palette)**, or choose 'keep warm charcoal, change the palette'. Once confirmed, the fix card will continue; for B-2 I'll treat it as 12KB unless you want to keep the 8KB hard target."
2. The same second (id 51633, timestamp `1793633575.354`), a **user-role message: "OK"** — i.e., PO Zhou Cong chose the recommended option.
3. 13 seconds later (23:33:08), D-0103 was written to disk; two `t_caea3e9e` comments at 23:33:11 and 23:41:03 relayed the decision to the implementer.

Therefore item 6 is judged PASS: the sign-off exists and is traceable, not an agent-invented "default". This is also why `kanban_block` was not triggered this round.

## 4. Observations (non-blocking, left for follow-up cards)

- **O-1 §1.1 line 39 "v1.0 doesn't change skin"**: this is version-scoped wording, but the document has been upgraded to v1.1.0 and the palette switched to the Stitch baseline, so readers may misread it as "v1.1 didn't change either". It's not in the B-1 list, and §1 belongs to the PO sign-off section — if it needs changing, open a separate card and get PO sign-off.
- **O-2 coexisting terms**: §1.4 uses "vermilion" (12 places), §3.3.3 uses "terracotta" (6 places), both referring to `accent-500`. This doesn't affect token parsing; recommend handling it in the next copy unification pass.
- **O-3 fragility of literal grep in acceptance**: to zero out `grep '8KB'`, §7's `41.8KB` was written as `41.8 KB` (value unchanged, and the SI-space notation is more standard anyway). But `grep -niE '8[[:space:]]*kb'` still matches "41.8 KB" — showing that "substring zeroing" is not the budget criterion itself. If machine-automated later, switch to a numeric assertion that parses §7 table values plus measured tokens.css byte counts, instead of string negation.

## 5. `t_b41fe047` (M1-3) parent dependency release conditions

- **There is only one release condition**: this card's `t_ca2727ea` reaches `done` (this round's verdict = PASS). At that point its three parent cards `t_a825d6d2` (done), `t_d3244ecb` (done), `t_ca2727ea` (done) are all satisfied, and M1-3 is automatically promoted by `todo` to `ready`.
- **Not a parent dependency, but still a start precondition**: the `src/components/ui/` vs `src/components/UI/` directory conflict already listed in the card must be resolved as one of the two options and stated in the completion comment (recommend A: keep `UI/` and change DESIGN.md's path examples to the actual directory; B requires a separate `git mv` plus changing all imports, not to be mixed into this card).
- **Input baseline (start after unblock)**: `DESIGN.md` v1.1.0 / md5 `b5c71a27…` (§5.6 unchanged); `tokens.css` 11,380 B / sha256 `57a44cb1…`; `node scripts/gates/check-tokens.mjs` 10/10 PASS.
- This round **did not modify** `t_b41fe047` card content (only added a comment explaining unblock condition).

## 6. Downstream impact

- **B-1 / B-2 closed**: M1-1's 2 blocking items eliminated, this round judged **PASS**.
- **M1-3 can start**: no dependency on other cards; only a mechanical directory choice remains before start.
- **M1-2 acceptance prerequisite holds**: `build-tokens.mjs --check` (G-T1) and G-T3 table-code match still 10/10 PASS on v1.1.0, and repo `docs/DESIGN.md` vendor snapshot synced to `b5c71a27…`, no stale warning.
- **Open round1 items**: 6 minor items (m-1...m-6) have unchanged status and are not re-reviewed this round; m-1 already has a 4.87 correction appended by `t_15455edf` in §3.14.4 (visible at line 848), but closure of the remaining items is owned by their respective cards.
