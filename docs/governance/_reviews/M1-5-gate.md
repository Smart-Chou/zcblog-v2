# M1-5 gate acceptance · a11y + atom gates + visual/performance

- Date: 2026-11-03 · Executed/reviewed by: `blog-qa` · Card: `t_a4275cb0` (parent card `t_ea720a8a` / M1-4)
- Acceptance target (pinned): `docs/DESIGN.md` **2622 lines / md5 `d681e87164ff6cdc9b9905167b1b8448`**; `src/styles/tokens/tokens.json` **339 lines / md5 `1550e00d4051815165353da25386b26b` / 132 keys**; 12 components (10 atom + 2 molecule)
- Tool versions: Playwright **1.63.0** · axe-core **4.14.0** (already in devDependencies, no new dependency) · Node v26.0.0 (CI uses Node 24)
- **Conclusion: implementation and gate PASS; visual gate = `local-only`, CI not wired up; PO visual sign-off pending (this report does not substitute for sign-off)**

| # | Acceptance item | Conclusion | One-line evidence |
|---|---|---|---|
| 1 | `astro check` | **PASS** | 0 errors / 0 warnings / 6 hints（224 files） |
| 2 | `astro build` ≥ 408 pages | **PASS** | `408 page(s) built in 42.73s` |
| 3 | `check-tokens.mjs` 10/10 | **PASS** | `10/10 PASS · 0 FAIL`，exit 0 |
| 4 | Added atom/token gate with exit 0 | **PASS** | `verify-atoms.mjs` 18/18 PASS; all 12 negative-test injections FAIL |
| 5 | axe has no serious/critical | **PASS** | 6 combos × 0 violations / 0 incomplete; moderate 0 |
| 6 | Keyboard reachable + focus ring visible | **PASS** | All 55 focusable elements reached in DOM order; ring `2px solid var(--color-ring-focus)` |
| 7 | reduced-motion no shift/flashing | **PASS** | running=0 / animated=0 / transitioning=0; `:active` displacement < 0.5px |
| 8 | Visual gate | **LOCAL-ONLY** | 72/72 Passed locally; **CI not wired; not claiming CI-level pass** |
| 9 | Performance regression | **PASS** | Article page JS p95 **34.5KB gz** (budget 40); 12 components 0 JS |

---

## 1. a11y gate

### 1.1 command

```bash
# Preview build (playwright.config webServer = pnpm exec astro preview --port 4321)
npx playwright test e2e/design-atoms.a11y.spec.ts
```

Test cases = light/dark × {390,768,1440} (6 axe cases total) + 3 keyboard cases + 1 reduced-motion case + 1 existence case for 12 specimens = **12 passed (13.0s)**.

axe config: `runOnly: wcag2a/wcag2aa/wcag21a/wcag21aa/wcag22aa`, also includes `violations` **and `incomplete`**.
Reason for accepting `incomplete`: axe does not report violation for "uncomputable contrast"; dropping incomplete equals letting an uncomputable color pair appear passing (real hit this round: theme switch 150ms color transition causes `getComputedStyle` to read intermediate transition values).

### 1.2 Results

```
[axe] light@390:  serious/critical=0 moderate=0 minor=0 incomplete=0 (contrast=0)
[axe] dark@390:   serious/critical=0 moderate=0 minor=0 incomplete=0 (contrast=0)
[axe] light@768:  serious/critical=0 moderate=0 minor=0 incomplete=0 (contrast=0)
[axe] dark@768:   serious/critical=0 moderate=0 minor=0 incomplete=0 (contrast=0)
[axe] light@1440: serious/critical=0 moderate=0 minor=0 incomplete=0 (contrast=0)
[axe] dark@1440:  serious/critical=0 moderate=0 minor=0 incomplete=0 (contrast=0)
```

**moderate: 0** (no items requiring accept/reject judgment).

### 1.3 One serious fixed this round (only component change)

First axe run: all three dark tiers reported `color-contrast`, 2 nodes:

```
.alert__actions > div > .button--sm.button--secondary.button   # "Action"
div > .link--inline.link[href$="atoms/"]                       # "Details"
→ insufficient contrast 4.32 (foreground #e05d43, background #1b261f), expected 4.5
```

- **Root cause**: Alert tone background is `--color-status-success-bg` (dark `#1b261f`); secondary Button and inline Link in actions both use `--color-fg-link` (dark `#e05d43`). `fg-link` meets `bg-surface` (4.72) and `bg-canvas` (5.15) but only **4.33** against `status-*-bg` — §5.6.13-B line 37 contrast table does not cover this color pair. §5.6.11 slots explicitly state `actions` for "Button/Link", `default` allows rich-text links, so this is not fixture misuse but a design-layer color-pair gap.
- **Fix** (`src/components/UI/atom/Alert.astro`, +8 lines): converge link color on `.alert` to tone-safe text color, using custom property inheritance to override two components in subtree, no need for `:global` to reach child component internal class names:

```css
.alert {
    /* fg-link on status-*-bg is 4.32:1 in dark; Alert subtree uses fg-default */
    --color-fg-link: var(--color-fg-default);
}
```

- **Post-fix contrast**: dark `#c8c3b8` / `#1b261f` = **8.90** (pre-fix 4.33).
- **Blast radius**: Text color only; geometry, underline, stroke, and spacing unchanged; the secondary interactive channel remains underline and border (G7). Within `src/` other than `/design/atoms`, **no page uses `atom/Alert`** (`grep -rn "atom/Alert" src` matches only that page); zero production impact.
- **Visual impact**: 6 alert baselines regenerated; pixel diff vs M1-4 baseline: **623–647 px changed / 0.054%–0.139%** (light 0.054–0.135%, dark 0.056–0.139%, maxChannelDelta 89/118). Changes limited to "Action" button and "Details" link text.

### 1.4 Keyboard walkthrough (real keypresses, not static checks)

```
[kbd] 55 focusable elements, ring samples=14
```

- 55 focusable elements (including readonly input; excluding disabled) each `Tab`, record `data-kbd` index, **fully consistent** with DOM order (`toEqual`).
- For each focused element, check the element itself or `.field__control` (Input's `:focus-within` ring is an equivalent alternative permitted by design): `outline-style: solid`, `outline-width ≥ 2px`, `outline-color` equal the computed `--color-ring-focus` (not the UA default black ring).
- Enter / Space / Esc：
  - `#theme-toggle`：Space → `aria-pressed` false→true；Enter → true→false；
  - In-site Link + Enter → actual navigation (12 specimens remain after page reload);
  - Type `query` into Input → value is correct; page does not crash after Esc;
  - disabled button cannot be reached by Tab (no disabled in the Tab order).
- `aria-current` **7 instances** (Link current, Breadcrumb last item, Pagination current page); `aria-label` **25 instances** (icon-only Button "Search", Tag remove, Pagination prev/next...); `aria-busy` **12 instances** (4 loading Buttons + 8 Skeletons, all `"true"`, Skeletons include `role="status"`). No "icon-only without aria-label" buttons.

### 1.5 reduced motion

`prefers-reduced-motion: reduce` Below: page-level `document.getAnimations()` animations **0**; `[data-specimen] *` inside `animation-name ≠ none` with duration > 0: **0**; `transition-duration > 0` elements: **0**; testing `:active` `translateY(1px)` by holding button, rectangular y-displacement **< 0.5px**. Skeleton shimmer and Button spinner `animation: none` both active.

---

## 2. Persistent atom / token gate

### 2.1 New scripts

`scripts/gates/verify-atoms.mjs` (Pure Node, zero dependencies, no worker scratch reading):

| Group | Check | Results |
|---|---|---|
| P1 | §5.6.1–§5.6.12 All twelve sections complete | PASS |
| P2 | Five fields (Props/Slots/States/accessibility/consumed tokens) each 12 times | PASS (Props=12 · Slots=12 · States=12 · accessibility=12 · consumed tokens=12) |
| P3 | §5.6 No color literals | PASS（0） |
| P4 | §5.6 No palette references | PASS (Original hits 2 = rule text; actual references 0) |
| P5 | Tokens in this section all from `tokens.json` | PASS (57 tokens, difference 0) |
| P6 | Size literals only 1px / 2px remain | PASS（1px×14 · 2px×6） |
| P7 | State words ⊆ §5.4 closed set of eight words | PASS (8 words: active/default/disabled/focus-visible/hover/invalid/loading/selected) |
| P8 | No Tailwind syntax | PASS（src/components + src/styles，0） |
| P9 | No backtick utility class names | PASS（0） |
| P10 | Per component "non-prohibited tokens − whitelist" = ∅ | PASS (12/12, exceeding 0) |
| A1 | All 12 component files present | PASS（10 atom + 2 molecule） |
| A2 | Component 0 color literals (N1) | PASS (Hits 0; comment lines exempt) |
| A3 | Component 0 Tailwind syntax | PASS（0） |
| A4 | All `--token` referenced by components exist | PASS (132 keys, 0 missing) |
| A5 | Components: 0 JS (G8) | PASS (`<script>` / `client:*` 0 hits) |
| A6 | Unified focus ring for interactive components (G4) | PASS（Button/Link/Tag/Input/Pagination） |
| A7 | Component size literal allowlist (G3) | PASS (0 out-of-bounds) |
| A8 | Components have no hard-coded natural language (G1) | PASS（0） |

```
Result: 18/18 PASS · 0 FAIL EXIT=0
```

### 2.2 Script does not copy the three shell one-liners from DESIGN.md (doc bug logged)

| Gate | Actual result of doc command | Script scope | Result |
|---|---|---|---|
| P2 | Entire `grep -c "^\*\*Props"` = **13** (§5.1 template also has a set of five fields) | Only count §5.6.1–§5.6.12 → **12** | Doc command writes wrong scope; contract itself is 12 |
| P4 | Entire `grep -c -- '--palette-'` = **2**, both lines are raw 'prohibit palette' rules (G2 line + P4 self-check line) | Exclude rule raw text, print raw=2 / actual refs=0 simultaneously | Doc command flags its own prohibitions as violations |
| P9 | If coarse-scanned by '`bg-`/`text-` prefix', color-pair shorthands like `fg-link`/`bg-surface` yield 34 false positives | Only accept Tailwind value forms (numeric / t-shirt sizes / color-numeric / fractions) | Counterexample: 34 → 0 |

These three **do not modify DESIGN.md** (card 'won't do' items), only recorded in report and script header comments; raw counts for P2/P4 retained in output for audit.

### 2.3 Gate not idle: negative testing

In scratch, replicate repo structure, inject 12 violation classes, run same script: `P2 P3 P4 P6 P7 P8 P9 P10 A2 A4 A5 A6 A7` all red, `exit code 1`, `missing FAIL: []`.

```
FAIL P2 **Slots** appears 11 times, expected 12
FAIL P3 §5.6 hex/rgb()/hsl() hit 1
FAIL P4 --palette- actual references 1
FAIL P5 tokens.json missing: --palette-paper-800
FAIL P6 size literal outside allowlist: 12px
FAIL P7 state word not in §5.4 closed set: pressed
FAIL  P8  src/styles/bad.css:1: .x { @apply gap-4; }
FAIL  P9  gap-4
FAIL P10 Button used token outside allowlist: --color-bg-selected
FAIL  A2  Card.astro:60: color: #123456;
FAIL  A4  --color-not-a-token（Avatar.astro）
FAIL  A5  Icon.astro:2: <script>void 0;</script>
FAIL A6 Button missing:focus-visible /:focus-within rules
FAIL  A7  Divider.astro:35: 13px
```

### 2.4 CI wiring (only node gate connected)

Add a step to `.github/workflows/ci.yml`'s `test` job (same command as local, no build/browser needed):

```yaml
- name: Atom / token gates (§5.6.13)
  run: node scripts/gates/verify-atoms.mjs
```

`package.json` adds `"gates:atoms": "node scripts/gates/verify-atoms.mjs"`.

**Two prerequisites that must be clarified:**

1. **No push this round**, GitHub Actions shows no green/red for this run; command identical to local (pure files + Node, 24/26 both work).
2. `docs/DESIGN.md` and `scripts/gates/verify-atoms.mjs` are still **untracked** (`git status` → `?? docs/`, `?? scripts/gates/verify-atoms.mjs`). M1 merge must include `docs/` commit, else this step fails — intentional: gate must not pass on 'missing contract files'. If merge process decides not to include `docs/` yet, remove this step temporarily rather than let script silently skip when DESIGN.md absent.

---

## 3. Visual gate strategy (most important conclusion this round)

> **visual gate = local-only, CI not wired. Must not claim 'CI passed'.**

### 3.1 Status and evidence

| Item | Fact |
|---|---|
| baseline | `e2e/__screenshots__/design-atoms/*.png`, **72 images** (12 × 2 themes × 3 viewports), 2.2 MB |
| Local run | `npx playwright test e2e/design-atoms.visual.spec.ts` → **72 passed (1.0m)**，exit 0 |
| Baseline platform | macOS. Fixture lacks `@font-face`, fonts use system stack (Georgia / -apple-system vs Linux DejaVu) |
| Does CI have Playwright job | **No**. `ci.yml` only has lint/type-check/unit/build/verify-build/perf; `deploy.yml` doesn't run Playwright either |
| Whether this round generates baseline on Linux | **No**. Local Docker daemon not running (`/Users/chowcong/.docker/run/docker.sock` does not exist), no Linux runner available this round either |
| Threshold | Still M1-4's `maxDiffPixelRatio: 0.01`, **no threshold raised, no specimen skipped** |

### 3.2 Why macOS baseline cannot be directly wired into CI

Font metric differences would diff all 72 images; raising threshold or skipping specimens is explicitly prohibited on the card as 'false pass'. Therefore this round chooses **honest downgrade**: local baseline kept as local reference, CI not wired, report explicitly marked local-only.

### 3.3 Incidentally found: 1% threshold too loose for 'small-area text color change'

This round a11y fix changed text of 1 button + 1 link in alert from `#e05d43` to `#c8c3b8`, per-pixel change only **0.054%–0.139%**, so visual tests still 72/72 pass **without baseline change**. Not a free pass (geometry unchanged), but shows `maxDiffPixelRatio: 0.01` misses small-area text color regressions. Suggest tightening threshold to `maxDiffPixels: 0` or `maxDiffPixelRatio: 0.001` in the card that wires Linux baseline (M1-4 verified same-machine re-render 0 pixel diff, technically allowed). **Threshold unchanged this round**.

### 3.4 Four steps to promote visual gate to CI grade (not executed)

1. Build with official image same version as `@playwright/test` (e.g. `mcr.microsoft.com/playwright:v1.63.0-noble`, `docker manifest inspect` verify tag exists before pull): `corepack pnpm i --frozen-lockfile && corepack pnpm exec astro build`.
2. In **same image** `playwright test e2e/design-atoms.visual.spec.ts --update-snapshots` generate 72 Linux baselines, store in **separate directory** (e.g. add `linux` project, `snapshotPathTemplate` points to `e2e/__screenshots__/design-atoms-linux/{arg}`); macOS baselines remain in original directory.
3. CI add job running same image, run **without** `--update-snapshots` `playwright test`; same job run 72/72 twice consecutively to count as stable.
4. Negative verification: changing a token value must turn job red, otherwise it's as good as not wired.

Until these four steps are done, this section is uniformly described as **local-only**.

---

## 4. Performance regression

| Item | Numbers | Criterion |
|---|---|---|
| JS for 12 atoms | **0 bytes** | `verify-atoms.mjs` A5: 12 components 0 `<script>` / `client:*` |
| `/design/atoms` HTML | **47,057 B** raw | `dist/design/atoms/index.html` |
| `/design/atoms` CSS | **34,680 B raw / 5,572 B gzip** | `dist/assets/atoms@_@astro.D3KOmtyK.css` |
| `/design/atoms` JS | **16,899 B gzip** (`page.DgdtAvVB.js`, swup client, `@swup/astro` injected into **all pages**) + **616 B** in-page theme toggle fixture | Not JS brought by 12 components; component 0 JS already proven by A5 |
| Article page JS budget | p95 **34.5KB gz** / max **35.0KB gz**, gate 40KB | `python3 scripts/gates/perf-budget.py dist` |
| List page / standard page JS | 25.3 / 27.5KB gz (gate 28 / 30) | Same as above, **0 of 408 pages over budget** |
| Built page count | **408** | `astro build` |

Note: The 16.9KB gz swup JS in `/design/atoms` is injected site-wide by the integration layer, not introduced by these 12 components; removing it from design pages requires changing the injection condition in `astro.config.mjs`, which would affect production site-wide and fall outside this card's "no production page changes" scope; **logged, not fixed**.

---

## 5. Change list and breakage surface

| File | Changes | Breakage surface |
|---|---|---|
| `scripts/gates/verify-atoms.mjs` | Added, P1–P10 + A1–A8 | None (read-only) |
| `e2e/design-atoms.a11y.spec.ts` | Added, 12 cases (axe/keyboard/aria/reduced-motion) | None (read-only) |
| `src/components/UI/atom/Alert.astro` | +8 lines: `--color-fg-link: var(--color-fg-default)` inside `.alert` | Only the text color when Link/Button appears inside Alert; no production usage |
| `e2e/__screenshots__/design-atoms/alert-*.png` | 6 regenerated | Only the above text color, 623–647 px per image |
| `package.json` | +`gates:atoms` script | none |
| `.github/workflows/ci.yml` | `test` job +1 step | Pure node gate; no runs observed on GitHub |

Unchanged: `DESIGN.md`, `tokens.json`, `tokens.css`, production pages, visual thresholds, Playwright version, runtime dependencies (axe-core already in devDependencies, `@axe-core/playwright` not added).

---

## 6. Re-run commands (each copyable; if local `pnpm` is not on PATH, replace `npx` with `corepack pnpm exec`)

```bash
node scripts/gates/verify-atoms.mjs          # 18/18 PASS, exit 0
node scripts/gates/check-tokens.mjs          # 10/10 PASS, exit 0
npx astro check                              # 0 errors
npx astro build                              # 408 page(s)
npx playwright test e2e/design-atoms.a11y.spec.ts     # 12 passed
npx playwright test e2e/design-atoms.visual.spec.ts   # 72 passed (valid on macOS only)
python3 scripts/gates/perf-budget.py dist    # 408 pages, 0 over budget
npx tsc --noEmit                             # exit 0
npx prettier --check scripts/gates/verify-atoms.mjs e2e/design-atoms.a11y.spec.ts
```

Note: local `pnpm` not on PATH; Playwright's `webServer` requires `pnpm exec astro preview`; this run used the corepack shim (`corepack pnpm`), no repo config changed.

---

## 7. Pending PO visual sign-off (this report does not sign on their behalf)

Only one **visual change** is up for sign-off: in the six `alert-{light,dark}-{390,768,1440}.png` images, the text color of the "Action" button and "Details" link.

| Theme | Before fix (fg-link) | After fix (fg-default) | Contrast against tone background |
|---|---|---|---|
| light | `#c84b31` | `#58413c` | Before fix, axe reported no violation; after fix, text color is darker (no downgrade) |
| dark | `#e05d43` | `#c8c3b8` | **4.33 → 8.90** (axe measured 4.32) |

PO to confirm: **to meet the "no axe serious" acceptance bar, accept links/secondary buttons inside Alert switching to `fg-default` text color** (geometry, underline, and stroke unchanged). If the PO rejects this visual, only two alternative paths exist, both requiring design changes rather than gate changes: ① allow `fg-link` to exempt `status-*-bg` (but acceptance requires no serious, so this fails); ② add a tone-safe link color token (requires changing `tokens.json` / `DESIGN.md`, prohibited by this card).

Another implication of sign-off: **the visual gate is local-only this round**; if the PO requires a CI-level visual gate, a separate card is needed to regenerate the 72 baselines on a Linux image following the §3.4 steps and wire it in.

---

## 8. Conclusion

- All machine-checkable gates PASS: `astro check` 0 errors, `astro build` 408 pages, `check-tokens` 10/10, `verify-atoms` 18/18, axe 6 combinations 0 serious/critical/0 moderate/0 incomplete, keyboard 55/55 reachable, reduced-motion 0 displacement, article page JS 34.5KB gz < 40KB.
- Only non-gate fact: **visual gate is local-only, CI not wired**; this round does not treat macOS baseline as CI gate, nor raise threshold.
- One real a11y defect (Alert tone background `fg-link` 4.33:1) fixed, blast radius quantified (6 baselines, 0.054–0.139% pixels), awaiting PO visual sign-off.

---

## 9. PO visual sign-off record (2026-11-03 23:42) and closing review (23:45)

**PO decision (`docs/decision-log.md` D-0104 · M1-5):**

1. ✅ Accept `Alert` link/secondary button text color `fg-link → fg-default` (dark vs tone bg 4.33 → 8.90; geometry/underline/border unchanged; 6 alert baselines pixel change 0.054%–0.139%).
2. ✅ Accept this round visual gate as **local-only, CI not wired**; do not treat macOS baseline as CI gate, do not raise threshold, do not skip specimen.
3. CI-level visual gate separate card (`t_9d4f9b9e`: Linux image rebuild 72 baselines + tighten threshold + negative validation).

**Signed report version**: 276 lines / md5 `330a3f005a0152e7a2f157c5db35d17f` (i.e. this file §1–§8). §9 is post-sign-off append, does not alter signed content.

**Closing re-run (2026-11-03 23:44–23:45, worktree same as sign-off: `find src e2e -newer dist/index.html` clean):**

| Command | Output |
|---|---|
| `node scripts/gates/check-tokens.mjs` | 10/10 PASS · exit 0 |
| `node scripts/gates/verify-atoms.mjs` | 18/18 PASS（P1–P10 + A1–A8）· exit 0 |
| `npx playwright test e2e/design-atoms.a11y.spec.ts` | **12 passed (18.4s)** · axe 6 combos `serious/critical=0 moderate=0 minor=0 incomplete=0` · `[kbd] 55 focusable elements, ring samples=14` · `[aria] current=7 label=25 busy=12` · `[motion] running=0 animated=0 transitioning=0` |
| `npx playwright test e2e/design-atoms.visual.spec.ts` | **72 passed (55.8s)** — macOS local baseline, non-CI |
| `python3 scripts/gates/perf-budget.py dist` | 408 pages / 0 over budget; article JS p95 **34.5**, max **35.0** (gate 40); list 25.3; page 27.5 |

**Conclusion**: M1-5 closed per PO sign-off. All machine gates PASS; visual gate status remains **local-only / CI not wired** (consistent with D-0104). CI-level visual gate owned by `t_9d4f9b9e`.

**Deferred observations (out of scope, unmodified):**

- `decision-log.md` has D-0104 twice (M1-1 re-eval, M1-5 sign-off), decision number conflict, needs PO/PM correction on next append (log append-only, this card untouched).
- Above D-0104 "ref" line references early report md5 `e7273907…` (old value before §2.4/§6 patches), finalized as `330a3f00…`.

---

## 10. Status update: visual gate upgraded to CI level (2026-11-03 · card `t_9d4f9b9e`)

This section only appends status and does not modify §1–§9 (the signed content remains the version with md5 `330a3f00…`).

- **Two statements voided**: the "visual gate = local-only, CI not wired" in §3, the "visual gate is local-only" in §8, and the local-only conclusion in item 2 of §9 — **no longer valid as of this entry**.
- **New facts**: `e2e/__screenshots__/design-atoms-linux/` 72 Linux baselines committed (generated inside `mcr.microsoft.com/playwright:v1.63.0-noble`); `ci.yml` adds a `visual` job — same image, without `--update-snapshots` or `--retries=0`, run twice in a row. Real CI run [41671558318](https://github.com/Smart-Chou/zcblog-v2/actions/runs/41671558318) → `72 passed (29.2s)` + `72 passed (28.2s)`.
- **Threshold**: Linux project tightened to `maxDiffPixels 0`; **macOS project verdict unchanged** (`maxDiffPixelRatio 0.01`, still `72 passed` after a local rebuild of 408 pages). The issue in §3.3 — "the 1% threshold misses 0.054%–0.139% text color changes" — is eliminated on the CI side (area tolerance is 0).
- **Negative verification**: probe branch `probe/visual-gate-negative` changes `palette.accent.500` to `#2563eb` (`check-tokens` still 10/10) → the `visual` job in run [41672633774](https://github.com/Smart-Chou/zcblog-v2/actions/runs/41672633774) shows **15 failed / 57 passed**, job red; reverting turns it green.
- **One correction to §6**: it recorded "local pnpm not in PATH, webServer needs `pnpm exec astro preview`"; webServer has since been changed to `./node_modules/.bin/astro preview --force`, no longer relying on PATH, also avoiding false reds from `.astro/preview.json` leftover pids.
- **Pending PO/PM**: item 2 of D-0104 (accepting local-only) is effectively overturned by this card; recommend appending a new decision record to the decision-log (the log is append-only; this card does not draft it).
- **Details**: `docs/_reviews/M1-5b-visual-ci.md` (measured bounds of threshold sensitivity, reproduction steps, image tag must match the version when upgrading Playwright).

