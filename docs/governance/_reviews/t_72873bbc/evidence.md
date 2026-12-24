# t_72873bbc · DESIGN §3.4.7 scope and evidence package for bg-raised contract;

**Date**: 2026-11-10 · **Executed by**: blog-pm · **Conclusion in** `docs/decision-log.md` D-0154 / D-0155;
**Source of truth**: `docs/DESIGN.md` v1.1.0 (md5 `2e7801576cddbc446db999fda8befcf3`), `zcblog-v2/src/styles/tokens/tokens.json` (version 1.1.0);

---

## 0. Three reproducible scripts;

| Scripts | Layer | What to read; | Purpose |
|---|---|---|---|
| `scripts/probe-player-contrast.py` (M8-4 already exists); | token | `tokens.json` | The 9 contract lines for the player; |
| `scripts/probe-surface-matrix.py` (new in this card) | token | `tokens.json` | **Surface × Text/Border full matrix** (6 surfaces × 4 texts × 4 borders × 2 themes) |
| `scripts/probe-surface-contrast-rendered.mjs` (new in this card) | Rendering | Real DOM computed style | Attribute failures to **semantic surfaces**, catch "component used in wrong place" |

```bash
# Token layer
python3 scripts/probe-player-contrast.py ../../WebSiteCode/zcblog-v2/src/styles/tokens/tokens.json
python3 scripts/probe-surface-matrix.py   ../../WebSiteCode/zcblog-v2/src/styles/tokens/tokens.json

# Rendering layer (cwd = zcblog-v2; start the static server first)
(cd ../../WebSiteCode/zcblog-v2/dist && python3 -m http.server 8799 --bind 127.0.0.1 &)
node scripts/probe-surface-contrast-rendered.mjs http://127.0.0.1:8799 \
     /music/ /friends/ /design/components/quote-card/ /design/atoms/input/ \
     --json docs/_reviews/t_72873bbc/rendered-census.json
```

The render script has three gotchas (all documented in the script header): after switching themes, you **must disable CSS transition** before reading (otherwise you read interpolated intermediate colors; the initial version of this card once produced a set of bogus data because of this); reading custom properties via `getComputedStyle` yields **unresolved `var()` expressions**, requiring a probe element to parse; `[disabled]` hits the WCAG 1.4.3 exemption and must not be counted as FAIL.

---

## 1. Finding 1 · §3.4.7 is not 4 stale lines, it is **9 lines**

Method: parse all **25 lines in the §3.4.7 table line by line** (not sampling), and compare line by line with the actual output of the DESIGN.md Appendix C script.

| Scenario | Table says | Appendix C actual run | Δlight |
|---|---|---|---|
| `fg-link / bg-canvas` | 5.76 / 5.15 | **8.02** / 5.15 | +2.26 |
| `fg-link / bg-surface` | 6.04 / 4.72 | **8.42** / 4.72 | +2.38 |
| `fg-code-accent / bg-sunken` | 6.83 / 5.37 | **9.35** / 5.37 | +2.52 |
| `fg-on-accent / accent-solid` | 4.66 / 5.15 | **6.75** / 5.15 | +2.09 |
| `fg-on-accent / accent-solid-hover` | 6.04 / 6.51 | **8.42** / 6.51 | +2.38 |
| `fg-default / bg-selected` | 8.09 / 9.39 | **7.93** / 9.39 | −0.16 |
| `ring-focus / bg-canvas` | 4.44 / 5.15 | **6.43** / 5.15 | +1.99 |
| `status-danger-fg / status-danger-bg` | 6.21 / 5.63 | **8.19** / 5.63 | +1.98 |
| `status-danger-solid / bg-canvas` | 4.44 / 5.15 | **6.43** / 5.15 | +1.99 |

**Remaining 16 lines match**; all 25 lines still PASS (no line turned FAIL). All differences are only in light — dark unchanged, consistent with D-0148 'dark unchanged'.

### 1.1 Attribution: old brand red ramp, not a methodology discrepancy

| Evidence | Results |
|---|---|
| Compute `fg-on-accent/accent-solid` using old `accent-500 = #C84B31` | 4.66 — **bit-for-bit identical** to table |
| Same method compute `ring-focus/bg-canvas`, `status-danger-solid/bg-canvas` | 4.44 — **bit-for-bit identical** to table |
| Old `accent-600` requires L≈0.1237 to produce `fg-link/bg-canvas = 5.76` | `#B03F27`→5.58, `#A93C24`→5.96, old ramp falls in this range |
| Methodology difference (oklab true interpolation vs Appendix B declared sRGB linear approximation) | `bg-selected` new value 7.93 vs 7.90, **diff 0.03**; using old accent via oklab yields **8.09** (= table value) |

Conclusion: **all 9 lines are due to D-0148 changing accent without recomputing the table**, not a ratio methodology discrepancy. The methodology difference is an order of magnitude smaller than the table deviation, insufficient to explain any line.
D-0148 body itself states the new values ('accent on paper 4.44 → 6.43; link 5.76 → 8.02; white text 4.66 → 6.75'), but the commit scope only mentioned '§3.4 sync accent table and examples' — §3.4.7 was missed during sync.

### 1.2 Why nobody caught it: **no gate compares these 25 numbers**

| Gate | Actual criteria | For these 9 lines |
|---|---|---|
| G-T1 artifact matches | `tokens.css` byte-for-byte with JSON | Not applicable |
| G-T2 light/dark key alignment | light/dark key set | Not applicable |
| G-T3 table-code consistency | §3.4 table first-column `--color-*` key set = JSON semantic key set | **Key names only, not numeric values** |
| G-S6 snapshot md5 | Snapshot = source of truth md5 | Only guarantees 'consistent copying', not 'correct copying'. |

`resyncWhen` in `docs/DESIGN.vendor.json` explicitly states 'Value-only changes do not require resync — G-T3 only checks key names, not values.' In other words, the 25 lines in §3.4.7 have **had to be rerun manually** since landing, so any accent change in D-0148 silently makes them stale. Recommend adding a value gate (see `patch-spec.md` §4).

---

## 2. Finding 2 · `bg-raised` dark surface carrying `fg-muted` / `border-default` fails (and the matrix lacks a verdict)

### 2.1 Full token-layer matrix (`probe-surface-matrix.py`, threshold 4.5 / 3.0)

| Text | bg-canvas | bg-surface | **bg-raised** | bg-hover | bg-sunken | bg-muted |
|---|---|---|---|---|---|---|
| fg-heading | 16.29/15.89 | 17.09/14.57 | 17.09/12.42 | 15.45/13.12 | 15.45/13.12 | 14.66/13.44 |
| fg-default | 8.95/10.57 | 9.39/9.69 | 9.39/8.27 | 8.49/8.73 | 8.49/8.73 | 8.05/8.94 |
| fg-muted | 4.64/5.14 | 4.87/4.71 | **4.87/4.02 ⚠** | 4.41/4.24 ⚠ | 4.41/4.24 ⚠ | 4.18/4.34 ⚠ |
| fg-subtle | 4.64/6.89 | 4.87/6.32 | 4.87/5.39 | 4.41/5.69 ⚠ | 4.41/5.69 ⚠ | 4.18/5.83 ⚠ |

| Border | bg-canvas | bg-surface | **bg-raised** | bg-hover | bg-sunken | bg-muted |
|---|---|---|---|---|---|---|
| border-subtle | 1.20/1.37 ⚠ | 1.26/1.25 ⚠ | 1.26/1.07 ⚠ | 1.14/1.13 ⚠ | 1.14/1.13 ⚠ | 1.08/1.16 ⚠ |
| border-default | 3.04/3.32 | 3.19/3.04 | **3.19/2.59 ⚠** | 2.88/2.74 ⚠ | 2.88/2.74 ⚠ | 2.74/2.81 ⚠ |
| border-strong | 4.64/5.14 | 4.87/4.71 | 4.87/4.02 | 4.41/4.24 | 4.41/4.24 | 4.18/4.34 |
| border-accent | 6.43/5.15 | 6.75/4.72 | 6.75/4.02 | 6.10/4.25 | 6.10/4.25 | 5.79/4.35 |

**Valid Gears (Both Themes Pass)**

- `fg-heading` / `fg-default`: All 6 surfaces available.
- `fg-muted`: **Only bg-canvas / bg-surface** (4 surfaces non-compliant).
- `fg-subtle`: bg-canvas / bg-surface / **bg-raised** (light matches fg-muted, zero visual change); bg-hover / bg-sunken / bg-muted **light** non-compliant (4.41 / 4.41 / 4.18).
- `border-default`: **Only bg-canvas / bg-surface**.
- `border-strong`: All 6 surfaces available (worst 4.02).
- `border-subtle`: **None meet 3:1** (decorative definition, see §3.4.3).

### 2.2 Render Layer Test (Real Chromium, 4 Pages × 2 Themes)

Results in `docs/_reviews/t_72873bbc/rendered-census.json`. Two directly related to this card:

| Page | Theme | Element | Border Color | Belongs to Surface | Ratio | Threshold |
|---|---|---|---|---|---|---|
| `/design/components/quote-card/` | dark | `div.stage__controls > a.btn` | `rgb(97,104,118)` = ink-450 | **bg-raised** | **2.59** | 3.0 |
| `/friends/` | dark | `a.friend-card` | `rgb(42,46,56)` = border-subtle | bg-raised | 1.07 | 3.0 (Decorative, Exempt) |

`2.59` matches token layer `border-default / bg-raised` dark values **bit-for-bit**, indicating the component places `border-default` on a floating layer.
Render audit also shows: **These 4 pages** text layer dark **0 FAIL** (light values flipped with theme, previous 11 FAILs were CSS transition intermediate values); light 4 instances of 4.41 (`fg-muted` on `bg-hover`: `/music/` and `/friends/` each with two, navigation search trigger and menu label).

> Note a scope dispute: 15 instances of "control border = border-subtle (1.07–1.26)" WCAG 1.4.11 violation depends on whether the boundary is "necessary to identify controls"—buttons with text labels can argue otherwise. This card logs it as **second facet of the same issue** (boundary responsibility vs surface), not counted as violation in conclusions.

### 2.3 Impact Scope (Static Audit, Block-Level: Same CSS Block Contains Surface and Text/Border)

`bg-raised` block consumers only 3 instances:

| Location | Selector | Used in Block | Result |
|---|---|---|---|
| `src/styles/pages/music.css:218` | `.music-player__body` | `border-subtle` + child `fg-muted` → blog-fe changed to `fg-subtle` (line 250 comment in same file) | Fixed in place |
| `src/components/UI/FriendPill.astro:74` | `.friend-card` | `border-subtle` (Decorative) | Compliant |
| `src/pages/design/components/quote-card.astro:313` | `.btn` | `border-default` | **dark 2.59 FAIL** (render test same value) |

`bg-muted` / `bg-sunken` bear 3:1 `border-default` plus 6 same-block hits: `.alert--neutral` (Alert, 2.74/2.81 dual-theme fail), `.donations-state`, `.entities-state`, `.friends-state`, `.talks-state`, `.ovl__kbd`.

### 2.4 Why B (change `ink-800`) is not viable

dark's `bg-raised` is already **one step brighter** than `bg-surface` (ink-875), which is the only elevation lever available per §3.8 Dark Elevation Rule (shadows invisible in dark). Pushing `ink-800` down to support `fg-muted` (requires L ≤ 0.0145, i.e., darker than ink-875) would make the 'overlay' darker than the 'card', inverting hierarchy; also `bg-raised` is one of the 52 keys, classified major, triggering full dark baseline regeneration.
Lowering `fg-muted` side isn't solvable at token layer either: dark would need to raise ink-300 to `#958F83` (L 0.2403→0.2753), which already exceeds 'same tier' semantics.

---

## 3. Incidental findings (all doc-layer, not in this decision)

1. `§3.13` migration row `--color-text-secondary → --color-fg-muted` reads '`#78716c` → `#635d59`', but `§3.3.1` and `tokens.json`'s `paper-600` are both **`#866b66`**. Old arrow values didn't update with palette.
2. `§3.12.1` structural example's `"accent": { "300", "500", "700" }` missing 400/600 (actual 5 tiers), and no `/* … */` ellipsis.
3. `/music/` page `.music-track__link` elements still use legacy vars for color; `tokens.css` and `tokens.json`'s palette/semantic measured consistent (this card ran per-key diff, 0 drift), but page CSS migration coverage uneven — this is M2's existing boundary, out of scope for this card.

---

## 4. Re-run & self-check

- All three scripts are stdlib / deps installed, no network.
- 25-line diff script (temp) logic: regex parse `§3.4.7` table → run Appendix C → per-row Δ compare; table 25 rows, actual run 25 rows, 9 mismatches, matches this doc.
- Render census v1 had bogus data (CSS transition not disabled), fixed and re-run; `/friends/` dark text FAIL dropped from 11 to 0 — this delta itself proves 'reading intermediate colors fabricates results', noted here to prevent next person from hitting it.
