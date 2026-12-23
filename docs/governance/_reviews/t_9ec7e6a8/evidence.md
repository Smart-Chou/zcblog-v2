# t_9ec7e6a8 · "Shaded surface has no legal secondary text": palette mid-tone changed, still contract prohibition

**Date**: 2026-11-10 · **Executor**: blog-design · **Decision**: `docs/decision-log.md` **D-0159**
**Source of truth**: `zcblog-v2/src/styles/tokens/tokens.json` v1.1.0 (md5 `626d588741561c8af1de4db1e340b94d`, this card **not a single char changed**)
**Upstream**: `docs/_reviews/t_72873bbc/` (evidence §2 / patch-spec §7) + D-0158 B3

---

## 0. Conclusion

**Option A · Keep prohibition** (D-0158 B3 original unchanged, add "Known Limitations" sentence + pointer to this item).

Three supporting conclusions (all from actual runs this time, not estimates):

1. **This isn't "rule too strict", it's palette structural fact**: `bg-canvas` itself is `fg-muted` **darkest legal surface in both themes** (light 4.64 / dark 5.14, margins only **0.14 / 0.64**). Any shaded surface darker than canvas (`bg-hover`/`bg-sunken`/`bg-muted` by definition all darker) **inevitably** drops below 4.5 — unrelated to "whether warm paper tuned badly".
2. **B (change mid-tone) technically feasible, but benefit is future, cost is global**: `paper-600 #866b66 → #7f645f`, `ink-300 #8c867a → #938d80` (retain margin 0.13, see §3) would let three shaded types pass; but site's most common secondary text color shifts on **both platforms** simultaneously (ΔE(ok) 2.4 / 2.3), §3.4.7's 27 lines **6 rows** recalc, `tokens.json` 4 copies + pkg version + 16 DESIGN numbers + **17 existing code comments invalidated** + both themes visual baselines full rebuild.
3. **A has already been executed 17 times**: The code already contains **16 page-level comments + 1 shell alias** using "do not write weakened text on background, use `fg-default` instead, and delegate hierarchy to font size and weight." Each specifies measured values like 4.17 / 4.41 / 4.24 (§7). A simply upgrades this practice from "everyone writing individual comments" to "a single contract." B would make these 17 comments **incorrect** (values change, making the numbers in comments invalid) without requiring a single line of code change behind them.

**B's only remaining argument** is "future components won't need to think about this." However, current evidence shows: where weakening is truly needed, `fg-default` + small font size has already solved it 16 times without any blockers. Trading a site-wide color shift for a "don't think" rule is not cost-effective.

---

## 1. Structural fact: canvas is the darkest legal surface

`probe-palette-tone-candidates.py` §0 output (full details in `tone-candidates.txt`):

| Theme | Surface | Relative Luminance L | `fg-muted` ratio | Distance from 4.5 |
|---|---|---|---|---|
| light | bg-canvas | 0.9504 | **4.64** | +0.14 (tightest legal surface) |
| light | bg-surface / bg-raised | 1.0000 | 4.87 | +0.37 |
| light | bg-hover / bg-sunken | 0.8993 | **4.41** | −0.09 |
| light | bg-muted | 0.8505 | **4.18** | −0.32 |
| dark | bg-canvas | 0.0065 | **5.14** | +0.64 (tightest legal surface) |
| dark | bg-surface | 0.0117 | 4.71 | +0.21 |
| dark | bg-raised | 0.0223 | **4.02** | −0.48 |
| dark | bg-hover / bg-sunken | 0.0185 | **4.24** | −0.26 |
| dark | bg-muted | 0.0168 | **4.34** | −0.16 |

Two inferences that directly disqualify two "seemingly cheaper" solutions:

- **Surface-side unsolvable**: To make `fg-muted` pass 4.5 on a background, the background L must be **≥0.9194 (light) / ≤0.0145 (dark)**. The light canvas is only 0.9504, and surface is already pure white 1.0000 — meaning "brightening the background to accommodate text" is equivalent to "making the background brighter than the canvas," which is the same reason D-0158 rejected B (hierarchy inversion); the dark side is isomorphic (background must be darker than canvas). The inverse solution in Appendix C is also provided in `surface-matrix-after-B.txt` §5: `或底色需 L≥0.8254`, `或底色需 L≤0.0207`, **both directions require the background to cross the canvas**.
- **"Changing text tier" unsolvable**: Light mode has only one secondary text tier (`fg-muted` and `fg-subtle` share value `paper-600`); the next tier up is `fg-disabled` (`paper-400` 2.59). After B's change, it remains the same tier (current test: light mode two-button change 4.18 → 4.63), so **B will not create a fourth level for light mode**.

---

## 2. Comparison before and after change (`scripts/probe-surface-matrix.py`, official version)

- Before: `surface-matrix-before.txt` (md5 `5a2f07c4…`, byte-for-byte identical to t_72873bbc evidence package, ensuring alignment on re-run)
- After: `surface-matrix-after-B.txt` (run against **scratch copy** `tokens.candidate-b.json`; source of truth md5 remains `626d5887…` before and after)

| Text | Theme | canvas | surface | raised | hover | sunken | muted |
|---|---|---|---|---|---|---|---|
| fg-muted before | light | 4.64 | 4.87 | 4.87 | 4.41 ⚠ | 4.41 ⚠ | 4.18 ⚠ |
| fg-muted after | light | 5.14 | 5.40 | 5.40 | **4.88** | **4.88** | **4.63** |
| fg-muted before | dark | 5.14 | 4.71 | 4.02 ⚠ | 4.24 ⚠ | 4.24 ⚠ | 4.34 ⚠ |
| fg-muted after | dark | 5.63 | 5.16 | **4.40 ⚠** | **4.65** | **4.65** | **4.76** |
| fg-subtle before | light | 4.64 | 4.87 | 4.87 | 4.41 ⚠ | 4.41 ⚠ | 4.18 ⚠ |
| fg-subtle after | light | 5.14 | 5.40 | 5.40 | 4.88 | 4.88 | 4.63 |
| border-strong before | Dual | 4.64/5.14 | 4.87/4.71 | 4.87/4.02 | 4.41/4.24 | 4.41/4.24 | 4.18/4.34 |
| border-strong after | Dual | 5.14/5.63 | 5.40/5.16 | 5.40/4.40 | 4.88/4.65 | 4.88/4.65 | 4.63/4.76 |

**Neither B is sufficient for `fg-muted` to be universal across all 6 surfaces**: After the change, dark mode's `bg-raised` is still **4.40** (< 4.5), so B1 (using `fg-subtle` for overlays) in D-0158 **must be retained**. To save the overlays as well, `ink-300` must be brightened one more tier to `#979184` (Δoklab-L +0.035, ΔE(ok) **3.6**) — this is a hidden cost not accounted for in the card (`tone-candidates.txt` §1b).

---

## 3. Candidate value solution (moving only along oklab L axis, hue/chroma constant)

| Theme | Key | Current value | Target margin | New value | Δoklab-L | Worst shaded measured | ΔE(ok) |
|---|---|---|---|---|---|---|---|
| light | paper-600 | `#866b66` | 4.50 | `#806661` | −0.019 | 4.51 | 1.8 |
| dark | ink-300 | `#8c867a` | 4.50 | `#918b7f` | +0.016 | 4.53 | 1.7 |
| light | paper-600 | `#866b66` | **4.60** (Recommended) | **`#7f645f`** | −0.023 | 4.63 | 2.4 |
| dark | ink-300 | `#8c867a` | **4.60** (Recommended) | **`#938d80`** | +0.022 | 4.65 | 2.3 |
| light | paper-600 | `#866b66` | 4.70 | `#7d635e` | −0.029 | 4.72 | 2.9 |
| dark | ink-300 | `#8c867a` | 4.70 | `#948e81` | +0.025 | 4.71 | 2.6 |

**Check both candidates in the card one by one** (`card-candidates-check.txt`):

| Candidate | Fix location | Measured | Result |
|---|---|---|---|
| `paper-600 #816661` | bg-muted(light) | **4.495** | **Insufficient** (<4.5, PM's warning holds true; exact solution is `#806661` = 4.51) |
| `ink-300 #958f83` | bg-raised(dark) | 4.52 | Sufficient, but it's an **overlay** solution (DOM: B1 no longer uses `fg-muted`), overkill for the three backgrounds (4.77) |

**Why recommend 4.60 over 4.50**: 8-bit quantization alone consumes 0.01 (`#816661` exact 4.5 rounds to 4.495 is proof); 4.60 keeps 0.13 margin, comparable to light canvas's existing 0.14 margin, and tolerates future `paper-150` first-order fine-tuning. **This number is reserved for 'if B is chosen'**, not the adopted solution.

---

## 4. Consumer per row (semantic keys affected when changing one palette value)

`paper-600` (light) consumed by 4 semantic keys, `ink-300` (dark) by 3. Per-row at margin 4.60 (full table see `tone-candidates.txt` §2):

| Theme | Semantic key | Threshold | 3 background shades before → after | Verdict change |
|---|---|---|---|---|
| light | `fg-muted` | 4.5 | 4.41 / 4.41 / 4.18 → 4.88 / 4.88 / 4.63 | FAIL×3 → PASS |
| light | `fg-subtle` | 4.5 | Same as above (same value same change) | FAIL×3 → PASS |
| light | `border-strong` | 3.0 | 4.41 / 4.41 / 4.18 → 4.88 / 4.88 / 4.63 | PASS×3 → PASS (higher) |
| light | `status-info-solid` | **3.0** (solid block, non-text) | 4.41 / 4.41 / 4.18 → 4.88 / 4.88 / 4.63 | Already PASS → PASS |
| dark | `fg-muted` | 4.5 | 4.24 / 4.24 / 4.34 → 4.65 / 4.65 / 4.76 | FAIL×3 → PASS |
| dark | `border-strong` | 3.0 | 4.24 / 4.24 / 4.34 → 4.65 / 4.65 / 4.76 | PASS×3 → PASS |
| dark | `status-info-solid` | 3.0 | Same as above | PASS → PASS |

Two points must be clarified:

- Script judges all non-`border*` keys at 4.5, so `status-info-solid` rows show FAIL — **this is the script's coarse judgment**: it's a solid block/separator, threshold 3:1, current 4.18–4.41 already meets it. Don't read this row as a violation.
- dark's `bg-raised` column (`fg-muted` 4.02 → 4.40) **still FAIL after change**; `fg-subtle` in dark `bg-raised` is 5.39 (unchanged before/after because dark `fg-subtle` uses `ink-200`). → **B1 cannot be retired**.

---

## 5. In §3.4.7's 27 rows, B moves 6 rows; 'three rows just over the line' only moves row 3.

| Changed rows | light before → after | dark before → after |
|---|---|---|
| `fg-muted / bg-canvas` | 4.64 → **5.14** | 5.14 → **5.63** |
| `fg-muted / bg-surface` | 4.87 → **5.40** | 4.71 → **5.16** |
| `fg-subtle / bg-canvas` | 4.64 → **5.14** | 6.89 (unchanged) |
| `border-strong / bg-canvas` | 4.64 → **5.14** | 5.14 → **5.63** |
| `fg-subtle / bg-raised` (B1 contract row) | 4.87 → **5.40** | 5.39 (unchanged) |
| `border-strong / bg-raised` (B1 contract row) | 4.87 → **5.40** | 4.02 → **4.40** |

Remaining 21 rows unchanged (`tone-candidates.txt` §3 row-by-row, including accent ramp's 8 rows — incidentally verified D-0157 recalculated values: 8.02 / 8.42 / 9.35 / 6.75 / 8.42 / 7.93 / 6.43 / 8.19 / 6.43 all match digit-for-digit).

**§3.4.7 tail 'three boundary rows to remember':**

| Line | Source | light before → after | Conclusion |
|---|---|---|---|
| `border-default / bg-canvas` 3.04 | `paper-450` | 3.04 → 3.04 | **Unchanged** (`paper-450` not changed) |
| `status-warning-solid / bg-canvas` 3.05 | `warning-550` | 3.05 → 3.05 | **Unchanged** (`warning-550` not changed) |
| `fg-muted / bg-canvas` 4.64 | `paper-600` | 4.64 → **5.14** | **Changes** (dark 5.14 → 5.63) |

That is: in the tip 'when changing any midtone, check these three rows first', **only one of the three rows is affected** — but that's exactly why it exists (`paper-600` is the only value among the three sharing the same source as the midtone).

---

## 6. Full cost of B (itemized, verifiable)

### 6.1 Versioning semantics: According to §8.1, it is a **patch**, not a minor as written in the card

The criterion for §8.1 is the contract-breaking surface: **Keys remain unchanged, no additions/deletions** = patch (the original example is "±2 lightness for a color"). B only changes the values of two palette keys, and 27 lines of PASS/FAIL checks **stay unchanged** (the full table remains 0 FAIL). Therefore:

- `DESIGN.md` and `tokens.json` → **1.1.1** (not 1.2.0)
- Does not trigger §3.13 migration mapping; but requires "updating baseline screenshots + QA diff review" (mandatory for patches, unavoidable just like a minor)

### 6.2 Value destination files (4 source of truth copies, not 1)

| File | Current md5 | What B needs to do |
|---|---|---|
| `zcblog-v2/src/styles/tokens/tokens.json` | `626d5887…` | Modify `paper.600` / `ink.300` + `$comment.derived` in two places |
| `zcblog-v2/packages/tokens/tokens.json` | `626d5887…` (byte-for-byte identical to above) | Sync |
| `zcblog-v2/src/styles/tokens/tokens.css` | `09aab4c3…` | Regenerate `node packages/tokens/scripts/build-tokens.mjs` (G-T1 byte-for-byte) |
| `zcblog-v2/packages/tokens/tokens.css` | `09aab4c3…` | Same as above |

Note on versioning: `packages/tokens/package.json` version number. **Note the actual name** is **`@marxchou/dogeared-tokens` 2.1.2** (`@marxchou/tokens` written in the card and DESIGN does not exist in this repo); release targets and `CHANGELOG.md` must be updated accordingly.
(Among the 4 files in the table above, only **2 copies of `tokens.json`** are source of truth copies; the other 2 copies of `tokens.css` are generated artifacts. G-T1 requires generated artifacts to be byte-for-byte identical to JSON, so they cannot be manually edited.)

### 6.3 Documented numbers that must change (16 lines + 2 JSON comments)

`docs/DESIGN.md`: L201 (`600` line of §3.3.1), L212 (`ink-300` line), L323 (same-value note for §3.4.2 `fg-subtle`), L404/406/418 (3 lines of §3.4.7), L435 (three-line boundary), L846 (derivation rationale for §3.14.2 "4.27 → 4.64"), L858 (item 1 of §3.14.3), L871/873/883 (§3.14.4 archive table), L1809 (Breadcrumb spec), L1889 (Pagination spec), L2125/2127 (§5.6.13 self-check table).
`tokens.json`: `$comment.derived[0]` (`why` and `contrast: 4.64` of `paper-600`), `$comment.notes.--color-fg-subtle`.
Plus `zcblog-v2/docs/DESIGN.md` snapshot + md5/bytes/lines of `DESIGN.vendor.json`.

### 6.4 "17 places already done according to A" will all become outdated comments

See list in §7. After B, 4.17 / 4.41 / 4.24 in these comments all become invalid; **the lines under code need rewritten comments** (behavior remains valid, but explanations no longer hold). This is the item most easily overlooked for B: un-modified code ≠ un-modified files.

### 6.5 Visual baseline

`fg-muted` (light) / `fg-muted` (dark) is the second most used text color across the site (**217 references** total for `var(--color-fg-muted|--color-fg-subtle)` in `src/`). After modifying the values, **all page baselines for both platforms and both themes** must be regenerated and manually diffed. ΔE(ok) 2.4 / 2.3 is of the magnitude "noticeable side-by-side, but indistinguishable individually" — precisely the type of diff that costs QA the most effort.

---

## 7. Actual cost of A: 4 existing violations + 17 prior precedents

### 7.1 Existing violations (render measurement, from t_72873bbc census)

| Page | Theme | Element | Surface | Measured | Threshold |
|---|---|---|---|---|---|
| `/music/` | light | `pagefind-modal-trigger > button.pf-trigger-btn.search-trigger-fallback > span.pf-trigger-text` ("Search articles..." 14px) | bg-hover | **4.41** | 4.5 |
| `/music/` | light | `button.nav-menu-btn > span.nav-menu-btn-label` ("Menu" 14px) | bg-hover | **4.41** | 4.5 |
| `/friends/` | light | Same as above (two places) | bg-hover | **4.41** | 4.5 |

In both census files, **dark has 0 text FAILs**—not because dark is safer (at the token layer dark is 4.24/4.34, which is worse), but because `src/styles/base.css:43-47` already made in-place fixes:

```css
/* M6-3: shell muted text on the dark translucent header is only 4.24:1 (#8c867a on #22252c),
   axe site-wide dark smoke would flag it as serious. Only propose a shell alias; do not change palette / body text tokens. */
html[data-theme="dark"] { --shell-fg-muted: var(--color-fg-subtle, #a39d91); }
```

**This comment is the precedent for A**: facing the same gap, the project's established choice was "propose an alias, leave the palette alone," with the rationale written out.

Fix cost: map `--pf-text-muted` / `--shell-fg-muted` to `fg-default` in the **background hover scenario** (around `Header.astro:180/202/203`, `base.css:26`, 1–2 lines), or per the §3.8 Border Ground Rule have hover not use `bg-hover`. This belongs to a component card (blog-fe), not a token card.

### 7.2 Static census: 2 text items on backgrounds still need fixing; 7 icons need no change

`scripts/probe-tinted-surface-text.py` (new probe, block-level parsing of `src/**.css|**.astro` 266 files):

| Category | Quantity | Details |
|---|---|---|
| Same-block / descendant hits | 9 | `.share-qr-help`, `.share-url` (**text, 4.41/4.24, must fix**); `.entities-state__icon`, `.talks-state__icon`, `.entity-state__icon`, `.donations-state__icon`, `.friends-state__icon`, `.share-icon`, `.share-platform svg` (**icons, threshold 3:1, 4.18–4.41 pass, no change**) |
| Those switching backgrounds inside `:hover` | 0 | Not caught by the static scan (the 4 spots the census caught come from inheritance, not same-block declarations) |

So A's execution surface = **6 spots** (4 header inheritance + 2 share text), all one-line-level changes.

### 7.3 16 existing page-level precedents (all with measured values recorded)

| File:line | Comment highlights |
|---|---|
| `pages/friends.css:103-104` | bg-muted: 4.17 / 4.34, short by 0.16~0.33, "use the default foreground color; hierarchy carried by font size/weight" |
| `pages/friends.css:225` | sunken: 4.41 / 4.24 "slightly short, use default foreground color" |
| `pages/friends.css:331` | Same as.friends-count: fg-muted on bg-muted does not meet 4.5:1 |
| `pages/entities.css:103` | bg-muted：4.17 / 4.34 |
| `pages/talks.css:102` | bg-muted：4.17 / 4.34 |
| `pages/talks.css:257` | Tag background bg-muted: 4.17 |
| `pages/talks.css:314` | Status block bg-sunken: ≈4.3 |
| `pages/donate.css:98` | bg-muted：4.17 / 4.34 |
| `pages/donate.css:259` | bg-sunken：≈4.3 |
| `pages/archives.css:285` | sunken: 4.41 "must use default" |
| `pages/archives.css:677` | This card itself is sunken background: muted on paper-100 only 4.41 |
| `pages/article.css:457` | sunken：4.4 / 4.24 |
| `pages/article.css:554-555` | sunken: 4.41 / 4.24 "deliberately no background fill... whitespace + thin lines" |
| `pages/timeline.css:170` | bg-muted：4.17 |
| `pages/share.css:63` | sunken：4.4 / 4.24 |
| `pages/redirect.css:244` | light 4.4 / dark 4.24 |
| `styles/base.css:43-46` | Shell alias: 4.24 → only mention alias (M6-3) |

> Another 3 occurrences are `bg-selected` (4.11, not the three surface types in this run): `entities-projects.css:248`, `entities-devices.css:222`, `skills.css:253`.
> Comment says 4.17, this run 4.18, diff 0.01 — historical rounding, does not affect any verdict.

---

## 8. Decision

**Keep D-0158's B3 prohibition**, and upgrade it from "prohibition" to "known limitation with reason".

Reasons by weight:

1. **Structural decision**: `bg-canvas` is the darkest legal surface of `fg-muted` (4.64 / 5.14). "No legal secondary text on background pattern" is a corollary of this premise, not an independent defect. To avoid this corollary, one would have to change the most used text color — which is also the source of `border-strong` and `status-info-solid`.
2. **Benefit is future, cost is global**: B makes "future no thought", but currently 16 sites already solved with `fg-default` + font size, no one blocked; cost is 217 references to same color, dual-theme baseline re-emerges, 17 comments invalidated, 4 token files + publish.
3. **Consistent with existing decisions**: D-0158 rejected `bg-raised`'s value changes with "no inverting surface hierarchy"; `base.css` M6-3 addressed the same gap with "only add aliases, don't touch palette"; A is aligned with both. B would make M6-3's alias redundant and would require justifying the opposite: "why palette changes are allowed now".
4. **Low marginal benefit**: even if B is implemented and kept through 4.60, the background is still only **4.63 / 4.65** (headroom 0.13–0.15) — still compliant but "hugging the floor"; any surface tweak will drop it out of compliance again. A's "do not use it this way" is more robust.

### 8.1 documentation changes

`t_78e662c8` (concurrently applying the §3.4.7 patch) has already written B1/B2/B3 and the counterexample table into `docs/DESIGN.md`, so this card **directly edited that B3 section** after it landed (its original wording, "take the palette midtone correction route", was the entry point for plan B and conflicts with this decision):

1. Title "B3 · **dark** tint does not carry secondary text" → "B3 · **tinted surface** does not carry secondary text" — the original "dark" does not hold in the light context (light tint is warm white), while the rule applies to both themes; also add dark's 4.24 / 4.24 / 4.34 in parentheses (the original only gave light's three values).
2. Final sentence "take the palette midtone correction route (...→ version bump), do not violate in place" → change to "do not violate in place — check the known limitation below first", and add a new paragraph:

> **Known limitation (D-0159)**: these three surfaces do **not** have a valid secondary text tier; this is determined by `bg-canvas`'s own position—`bg-canvas` is already the **darkest valid surface** for `fg-muted` in both themes (4.64 / 5.14, with only 0.14 / 0.64 margin), and the underlay must be semantically darker than it, so it necessarily falls below 4.5; light has only one secondary text tier (`fg-muted` and `fg-subtle` have the same value), so 'switching tiers' is not a solution either. The only way out is to change `paper-600` / `ink-300`: tested as feasible (`#7f645f` / `#938d80`, underlay 4.63 / 4.65), but the cost is the site's most commonly used secondary text color shifting on **both platforms** at once (ΔE(ok) 2.4 / 2.3), 6 rows in this table recalculated, and 17 existing inline comments invalidated, **rejected** (D-0159). See `blog2.0/docs/_reviews/t_9ec7e6a8/evidence.md` §3 / §9 for reversal conditions and candidate values.

Snapshot sync (second one in the same PR): `cp` source of truth → `zcblog-v2/docs/DESIGN.md` (md5 `b06eb434ba34012bc527918d10bb1698` / 185601 bytes / 2670 lines), with `DESIGN.vendor.json`'s md5/bytes/lines and `syncedBy` updated together. `node scripts/gates/check-tokens.mjs` → **11/11 PASS** (including G-T7's 27 lines + 11 counterexample lines, G-S6 snapshot pointer).

### 8.2 How to coordinate with the concurrent card t_78e662c8

In the same batch, `t_78e662c8` is also writing §3.4.7. Handling: **wait until it lands B1/B2/B3 and completes the first snapshot sync** before touching that section, and change only the one B3 spot (it won't write back to the same section); also post the replaced original text as a comment on that card, leaving a trail both ways. This avoids concurrent write races and the ambiguity of "two cards each writing half."


---

## 9. Reversal conditions (written down so we don't re-litigate next time)

If any of the following occurs, go with B in one shot using §3's values (patch 1.1.1, two values, margin 0.13):

1. **≥3 new components** genuinely must carry de-emphasized text on backgrounds (rather than using `fg-default` + font size), and this is approved by design review;
2. For **other reasons** `paper-600` needs to darken / `ink-300` needs to lighten (e.g., body readability, a palette baseline revision)—at that point rescue these three surface types together, at near-zero incremental cost;
3. A fourth-tier text token is added (which would trigger a minor first), positioned between `fg-muted` and `fg-disabled`.

Conversely, **at no time** is it permitted to solve this by "lightening/darkening the background until it crosses canvas"—that would invert the hierarchy (same veto as D-0158).

---

## 10. Re-run & self-check

```bash
cd /Users/chowcong/Documents/hermes-desktop-files/blog2.0
TOK=../../WebSiteCode/zcblog-v2/src/styles/tokens/tokens.json

python3 scripts/probe-surface-matrix.py $TOK                       # Pre-change matrix (md5 5a2f07c4...)
python3 scripts/probe-surface-matrix.py docs/_reviews/t_9ec7e6a8/tokens.candidate-b.json  # Post-change matrix
python3 scripts/probe-palette-tone-candidates.py $TOK              # Candidate resolution + consumer + 27 lines
python3 scripts/probe-tinted-surface-text.py ../../WebSiteCode/zcblog-v2/src  # Static census of background text
python3 docs/_reviews/t_9ec7e6a8/check-card-candidates.py          # Cross-check two candidates in card
```

Self-check conclusion:

- Source of truth `tokens.json` md5 `626d588741561c8af1de4db1e340b94d` **consistent before and after in this card** (unchanged).
- Pre-change matrix md5 `5a2f07c4bfa5c4cf0043a7de072eb0ef`, **byte-for-byte identical** to t_72873bbc evidence pack.
- In the 27-line table, the 9 accent values recomputed by D-0157, independently recomputed in this card, **match exactly** (8.02 / 8.42 / 9.35 / 6.75 / 8.42 / 7.93 / 6.43 / 8.19 / 6.43).
- Candidate values only exist in `tokens.candidate-b.json` (copy), not propagated to `src/**`.
- Static census covers 266 `src/**.css|**.astro` files; `:hover` inherited violations not detectable by static scan, fallback to render census (4 instances, see §7.1).

**Change list for this card**: `docs/decision-log.md` (+D-0159), `docs/DESIGN.md` (only §3.4.7-B3 one place: title + known limitations section), `zcblog-v2/docs/DESIGN.md` snapshot + `DESIGN.vendor.json` (md5/bytes/lines/syncedBy), 4 evidence files + 3 script outputs in this directory, 2 new probes under `scripts/`. **Unchanged**: `tokens.json` (incl. `packages/tokens/`), `tokens.css`, `src/**`.
