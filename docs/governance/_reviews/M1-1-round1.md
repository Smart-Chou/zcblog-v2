# M1-1 Design Contract Review · Round 1

- Date: 2026-11-02 · Reviewer: `blog-pm` · Card: `t_a825d6d2`
- Version under review (pinned): `DESIGN.md` 2444 lines / 162,349 B / md5 `ac3852db14d67cc6a5af9e9480de2808` (mtime 23:26:16); `tokens.json` 339 lines / 16,343 B / sha256 `a2e00da9…938b4`
- **Conclusion: `REQUEST_CHANGES`** (2 blocking / 0 important / 6 minor)
- Note: `t_15455edf` is concurrently rewriting §3.3–§3.12 (v1.1 value table sync). The §3.x observations in this record target the above md5; both blocking items fall within the "no-touch" scope of that card (§1, §2), so they will not be fixed by its rewrite.

## 1. Card acceptance items mapping

| # | Acceptance item | Criterion | Evidence (independently run by me) | Conclusion |
|---|---|---|---|---|
| 1 | DESIGN.md covers narrative/principles/token table/hierarchy/template/prohibitions/workflow | §1, §2, §3.1–§3.14, §4, §5, §6, §8 all exist and are non-empty | `## ` 15 top-level sections; §3 14 subsections; §2 seven principles 7/7 with "criteria" column; §6.1 twelve 12/12 with check commands + current baseline; §6.2 5 exceptions (X1–X5) with owner and timestamp; §8.2 five steps, §8.4 four-piece set, §8.5 rollback, §8.6 six must-record categories. | PASS |
| 2 | Naming conventions and light/dark mode coverage are explicit | §3.2 closed syntax set + §3.12 structural constraints + unique light/dark coverage | §3.2 provides target/role/emphasis closed set and 4 naming rules; §3.12 six structural constraints + four gates (G-T1...G-T4); §3.2 "four dark mode coverage rules"; `tokens.json` measured light/dark key set difference = ∅ | PASS (m-3 has two missing characters in the closed set) |
| 3 | tokens.json contains 8 token types and palette/semantic layering | color / typography / space / radius / shadow / motion / breakpoint / zIndex are all present, with both palette and semantic layers included | See §2 evidence table: palette has 43 keys and 6 hues; semantic 52/52; primitive 80; `$comment.families` matches measured values item by item | PASS |
| 4 | 12 atoms include props/slots/states/a11y/token | 12 subsections × 5 fields, and token names must resolve in `tokens.json` | §5.6 12/12 subsections are complete, 5 fields in 12/12; 57 unique token names, **0 unresolved**; 0 literal colors; `--palette-` only appears in prohibitions and check commands | PASS |
| 5 | JSON validation evidence available | `python -m json.tool` exit code 0 | See §2 line 1 | PASS |

`DESIGN.md` §9.2 16 detailed acceptance items (V1–V16) verified item by item this round: V1 §1.3 rejected 6 lines, all have "alternatives"; §1.4 three key points; V2 seven items with criteria; V3 three-layer vocabulary + regex syntax; V4 four color families (3.3.1–3.3.4); V5 52 keys in 6 groups (+ 3.4.7 evidence); V6 four light/dark rules; V7 25-line contrast table (old palette, see m-2); V8 eight sections complete; V9 D1–D4; V10 §4.4 eleven items totaling 90; V11 template covers nine required fields (usage/props/slots/states/a11y/token/prohibitions/dependency/baseline) plus additional fields like hierarchy/when not to use/size + §5.2 examples; V12 eight states with trigger/visual/ARIA; V13 twelve items with baseline; V14 X1–X5; V15 §8 five steps/four-piece set/rollback/six categories; V16 §7 seven upper limits with current numbers. **16/16 checkable**.

## 2. Machine evidence (not relying on self-reporting, all re-run this round)

| Check | Command/Method | Results |
|---|---|---|
| JSON valid | `python3 -m json.tool src/styles/tokens/tokens.json` | **exit 0**, output 20,185 B normalized JSON |
| Top-level structure | Parsing | `version` / `designDoc` / `$comment` / `palette` / `semantic` / `primitive` / `responsive` seven keys |
| palette layering | Parsing | 6 hues 43 keys: paper 11 / ink 15 / accent 5 / success 3 / warning 3 / viz 6; **0 non-hex values** |
| semantic coverage | Parsing | light 52 / dark 52, **key set symmetric difference ∅** (empty both ways) |
| semantic value validity | Value-by-value match against §3.12 constraint 4 | 49 keys per theme are `var(--palette-*)` or `color-mix(in oklab,…)`; 3 keys (`bg-surface-translucent` / `overlay-hover` / `bg-scrim`, × 2 themes = 6 values) use literals with alpha; `$comment.alphaLiterals` documents each one; **0 references to other `--color-*`** |
| 8 token categories | Group primitive by prefix | color 52 (+43 palette) / typography 24 (+measure 1) / space 16 / radius 7 / shadow 5 / motion 7 (4 duration + 3 ease) / breakpoint 6 / zIndex 8; plus layout 6 — item-by-item equal to `$comment.families` (total 175 = 43+52+80) |
| Table–code consistency (G-T3) | Extract line-start keys from §3.4 vs semantic key set | Docs 52 / JSON 52, **both directional set differences are ∅** |
| space/radius/breakpoint contract | Value mapping | space: 16 keys, all n×4px; radius 4/6/8/12/16/28/9999; bp 450/640/768/1024/1280/1440: six values; z: 8 levels |
| 12 atom fields | Per-section count of Props/Slots/States/accessibility/consumed tokens | 12 × 5 = 60 cells, 0 missing |
| atom token resolution | All token names appearing in this document §5.6 vs JSON | 57 distinct names, **0 unresolved** |
| Allowlist self-consistency (P10) | Per-component tokens in 'non-prohibition sections' − allowlist | 0 out-of-bounds (`accent-subtle` in Tag, `fg-muted` in Avatar, once each; both are 'do not use like this' sentences, not consumption) |
| Literal colors / utility / implementation code | Regex scan §5.6 | 0 hex/rgb/hsl; 0 utility class names; 0 `<style>` blocks, 0 `.astro` snippets (`<style>` 5 occurrences, `class=` 1 occurrence, all prose references) |
| Contrast recalculation (independent implementation) | Hand-written oklab parser `color-mix` + WCAG relative luminance, sampled 9 pairs × 2 themes | Matches §3.14.4 line by line; only `fg-muted/bg-surface` light **4.87 vs doc 4.76** (m-1); `fg-on-accent/accent-solid` 4.66 / 5.15 reproduced |
| Delivery boundary | `git status`（zcblog-v2） | This card produced no changes; `src/components/` and `src/pages/` unchanged |

## 3. Blockers (2)

### B-1 · §1 visual narrative and §2 principles still state v1.0 values, conflicting with actual values in `tokens.json` (4 occurrences)

After §3.14 replaced palette with the Stitch baseline, the §3.x value table relies on 'defer to §3.14 / tokens.json' as fallback, but **§1 / §2 sections have no fallback entries and are outside `t_15455edf`'s edit scope** (that card explicitly states 'do not touch §1/§2; changes require PO sign-off'). They are currently incorrect:

| Location | Current text | `tokens.json` Actual Value | Diff |
|---|---|---|---|
| §1.4-1 | Warm paper background color `#fbf8f4` | `bg-canvas` = `paper-50` = **`#fdf9f2`** | Color difference visible; `#fbf8f4` isn't even in the new palette |
| §1.4-1 | "Dark is **warm charcoal** `#1c1917`" | `bg-canvas` dark = `ink-950` = **`#121316`**, **hue 225° (cool)** | Narrative contradicts the value: v1's `#1c1917` hue 24° (warm); the new value is cool ink |
| §1.4-2 | Vermilion `#c2413b` | `accent-solid` = **`#c84b31`**（dark `#e05d43`） | Two of the three memory points have stale hex values |
| §1.2 / §2 P3 | Body line height **1.75** | `--leading-relaxed` = **1.8** (five levels in 1/1.25/1.4/1.65/1.8, no 1.75) | Criterion not executable: writing 1.75 per P3 = literal violation; writing 1.8 per token = violation of P3 |

Why this is blocking, not minor: §0 says "all numbers in this doc are contract"; §1.4 also says "reviewed first". Of those three takeaways, two hex values are stale and one color-temperature statement is backwards; the visual direction PO signed off on and the actual output are not the same thing. **The M1-3 implementer writing the visual baseline per §1 and the M1-5 QA judging PASS per §2 will both be wrong.**

**Fix (requires one-line PO confirmation, §8/§9: changing §1/§2 requires PO sign-off)**: change the three hex values and the "warm charcoal/cool ink" wording in §1.4, and the 1.75 in §1.2 and §2 P3, to align with §3.14/tokens.json; if PO considers "dark mode must be warm charcoal" the brand bottom line, then change the palette's ink hue instead of changing the narrative—**the choice must be made before M1-2 produces `tokens.css`**.

### B-2 · §2 P7's `tokens.css ≤ 8KB` and §7's `≤ 12KB` are two numbers under the same contract

| Location | Numbers |
|---|---|
| §2 P7 | `tokens.css` **≤ 8KB（raw）** |
| §7 budget table | `tokens.css` (raw) **≤ 12KB**, currently 13,005B (old tokens.css 5,037 + variables.css 7,968) |
| §9.2 V16 | "Of these, tokens.css **≤12KB** has a comparison against the current state" |

This is not a paper-only issue: M1-2 already generated `src/styles/tokens/tokens.css` = **11,380 B** — **passes §7, fails §2 P7**. Three independent pieces of evidence (§7 table, V16 criteria, generated artifact) all point to 12KB; the 8KB in P7 is the only outlier (full-text grep `8KB` finds only this occurrence).

**Fix**: Change the 8KB in §2 P7 to 12KB, and add a footnote line to the §7 table: "P7 uses the same figure as this section"; if PO wants to keep 8KB as a hard target, then also update §7 and V16 and accept that M1-2's tokens.css currently misses the target (3.4KB gap; need to cut 30% of keys).

## 4. Minor items (6, non-blocking)

- **m-1** `§3.14.4` lists `fg-muted / bg-surface` light as **4.76**; independent recalculation gives **4.87** (dark 4.71 matches). Conclusion unchanged (both PASS); update the number. Reported by `t_1680bfbb` to `t_15455edf`.
- **m-2** `§3.3–§3.12` value table still reflects v1.0 current site values; `§3.4.7`'s 25 rows are **old palette** measurements (warning below the table: "§3.14.4 takes precedence"). `t_15455edf` is being rewritten; until the rewrite completes, **only `tokens.json` is authoritative for any value**.
- **m-3** `§3.2`'s closed set is missing two terms: `--color-overlay-hover` (target `overlay`) and `--color-bg-surface-translucent` (emphasis `translucent`); 2 of the 52 keys fail to parse under the current spec grammar. `t_15455edf` already lists `overlay`; please include `translucent` as well (or rename it).
- **m-4** 3 semantic values with alpha are literals (`bg-surface-translucent` / `overlay-hover` / `bg-scrim`); structural constraint 4 allows this, and `$comment` already explains it (palette must not store alpha). Trade-off: **changing palette does not propagate** to these three keys; whether M2 should introduce an alpha token is TBD.
- **m-5** `tokens.json.version` = `1.0.0`; content is already v1.1 delta. It is temporarily self-consistent with §8.1's "same version number" (the doc title is also still v1.0), but semantically misaligned; when `t_15455edf` bumps version, update both places to `1.1.0` together.
- **m-6** `§5.6.13` self-checks P5/P7/P9/P10 reference `verify-atoms.py`; the script is still in the worker's scratch and not committed. When moving M1-5 over, also make P1–P10 a runnable command (otherwise 'docs as contract' depends on manual effort).

## 5. Delivery boundary check (this card stayed in scope).

- Changed no files under `zcblog-v2/` (all changes to `git status` came from parallel cards such as M1-2/D-0100, unrelated to this card).
- Did not change `DESIGN.md` (design artifacts belong to `blog-design`), `tokens.json`, `src/components/`, or `src/pages/`.
- This card only produces this file + decision-log `D-0102` + one blocker fix card.

## 6. Next step

1. `blog-design` Fix B-1 (requires PO confirmation of color temperature and hex) and B-2 (§2 P7 8KB→12KB) → return to round 2 of this card.
2. Once `t_15455edf` is complete, only one source of truth should remain across §3.3–§3.12 and `tokens.json`; this round's m-1/m-2/m-3/m-5 should be closed accordingly.
3. After M1-1 passes, M1-2's `build-tokens.mjs --check` (G-T1) and G-T3 table-code match is the acceptance prerequisite.
4. `D-0101`'s M2 page cards (P-01–P-08 + O-01) split by `blog-pm` after M1 overall acceptance, not in this round.
