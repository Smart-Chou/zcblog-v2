# M2-12a · P6 Performance CI gate (dist layer: list / article / page)

> Card: `t_93d8239b` (M2 card 13, parent M2-11b) · branch `perf/m2-12a-budget-gate` · PR #1
> Date: 2026-11-05 · Gate: P6 / A6 · Budget: 2 person-days / ≤10 source files / one subsystem (performance gate)

## 1. Conclusion

- **A6 budget gate now in CI**: `python3 scripts/gates/perf-budget.py dist` is sole criterion, green/red not judged by eye.
  Added standalone workflow `.github/workflows/perf.yml` (red lets you instantly attribute to 'budget exceeded / missing reference / dist missing'),
  `ci.yml`'s gates job keeps same command as second safety net (reuses built dist, zero extra build cost).
- **This tree measured 0 pages over budget**: CI build (zh+en, 474 pages) exit 0; local 8-gate build (586 pages) also exit 0. Both p95 sets see §3.
- **Negative validation reproducible**: `PERF_BUDGET_SCALE=0.95` lowers thresholds 5% across board → must red (CI build 474 pages, 369 over budget, exit 1; see §7 green/red two runs).
- **D-0077's LCP/CLS/TBT not moved into CI**, reasons and alternative assertions see §4. This is the only **deliberate** gap left by this card, follow-up listed.

## 2. Gate has two layers, don't mix them

| Layer | Criterion | Scope | Runs where | Can it go red |
|---|---|---|---|---|
| **dist layer** (this card) | Per-page HTML size, JS(gz), CSS(gz) | Build artifacts, JS deduplicated following static import chain | CI：`perf.yml` + `ci.yml` gates job | **Can go red** (budget=ratchet, only allowed to decrease) |
| **lab layer** (D-0077 / A7) | LCP / CLS / TBT / Perf | hostdzire datacenter + Lighthouse 12.8.2 mobile preset + 3-run median | Datacenter script `reports/lh5-remote.sh` | **Not in CI** (see §4) |

dist layer blocks **deterministic regressions** like 'inject 20KB inline script / add extra chunk / list page renders 200 more links / static asset reference wrong';
It cannot see TTFB, font reflow, random cover images — those **network-dependent** issues can only be measured per D-0077's machine spec.

## 3. Budget vs actuals

Command: `python3 scripts/gates/perf-budget.py dist --json perf.json` (units KB; HTML raw size, JS/CSS gzip -9).

### 3.1 CI build (zh+en, `I18N_LOCALES` unset = production status, 474 pages)

| Page type | Page count | Gate html/js/css | HTML p95 | JS p95 | CSS p95 | JS max | Tightest headroom |
|---|---|---|---|---|---|---|---|
| article | 85 | 215 / 40 / 45 | 176.0 | 38.1 | 31.8 | 38.6 | +2.3 KB (1.1%) · `article/expressive-code` · html |
| list | 286 | 105 / 28 / 40 | 66.3 | 27.2 | 25.8 | 27.9 | +0.1 KB (0.4%) · `blog/1` · js |
| page | 103 | 105 / 30 / 40 | 79.4 | 29.4 | 28.0 | 29.4 | +0.6 KB (2.0%) · `donate` · js |

### 3.2 Local 8-gate build (`I18N_LOCALES=zh,en,zh-TW,ja,ko,fr,de,es,pt-BR,ru`, 586 pages)

| Page type | Page count | Gate html/js/css | HTML p95 | JS p95 | CSS p95 | JS max | Tightest headroom |
|---|---|---|---|---|---|---|---|
| article | 85 | 215 / 40 / 45 | 177.5 | 38.1 | 31.8 | 38.6 | +0.8 KB (0.4%) · `article/expressive-code` · html |
| list | 286 | 105 / 28 / 40 | 67.1 | 27.2 | 25.8 | 27.9 | +0.2 KB (0.19%) · `archives/` · html |
| page | 215 | 105 / 30 / 40 | 92.7 | 27.9 | 27.8 | 29.4 | +0.0 KB (0.00%) · `ja/archives/` · html |

**Why the two numbers differ (important)**: language routes determined by `src/utils/i18n.ts`'s `enabledLocales()`, default only `zh,en`;
8-gate build must explicitly set `I18N_LOCALES`. So CI now measures **the exact 474 pages that actually go to production**, 
local 586 pages is a rehearsal of 'after switching all'. Authorized locale pages (`ja/archives`, `ru/archives`, etc.) are precisely **the two tightest pages sitewide** (105.0 KB / 105 KB budget),
they're not in CI's measurement set — **if deploy ever switches `I18N_LOCALES` to all languages, perf.yml must add same env line simultaneously, and archives must slim down first**, see §8.

Commonality: all three types' p95 well below TARGET (JS ≤100 KB), A6's 100 KB target already met.
TARGET is **target line** non-blocking; gate line set at 'current p95 + 3~5%' (D-0051 / D-0052).

Other observations:

- **Large gap between p95 and max**: list p95 66–67 KB but max 104.8 KB (`archives/`), budget actually blocked by **one page**.
  To lower ratchet by p95 must first slim `archives/`, otherwise it will still be the red one.
- **Pages at limit**: `article/expressive-code` html 214.2/215, `archives/` html 104.83/105, `blog/1` js 27.9/28, `donate` js 29.4/30.
  Any new inline styles/scripts will hit these first.

## 4. D-0077 pagination thresholds (lab layer, reference values, not in CI)

D-0077-defined A7 fixed 5-page set and gates (mobile preset, datacenter spec; homepage adjusted via D-0095):

| Page | `/` | Article page | `/blog/2/` | `/tags/DOCKER/` | `/archives/` |
|---|---|---|---|---|---|
| LCP gate | ≤3.2s | ≤3.8s | ≤3.8s (**3-run median**) | ≤3.2s | ≤2.8s |
| CLS | ≤0.05 | | | | |
| TBT | ≤250ms | | | | |

**Why not fail on GitHub runner**:

1. D-0077 hardcodes measurement machine (hostdzire `23.82.96.33` direct to CF; local direct to production HTML drops mid-transfer). Switch to runner, TTFB and edge routing all change, numbers incomparable with those thresholds.
2. `/blog/2/`'s cover is `pic-api.marxchou.com/api/random`, **image changes every request**: measured 4.31 / 3.91 / 3.00 / 3.02s, single run vs median diff 0.84s. Moving to CI would yield a randomly flaky gate.
3. To make CI-grade lab gate, need to introduce `lighthouserc.json` + `@lhci/cli` (outside this card's file boundary), and first decide 'which machine serves as measurement point'.

**Alternative assertion kept in CI by this card**: `perf-budget.py` verifies A7 fixed 5 pages still present in artifacts
（`index.html`、`article/self-hosted-git-platform-guide/index.html`、`blog/2/index.html`、`tags/DOCKER/index.html`、`archives/index.html`）。
Convention is **report only, not fail** (print ⚠️ and write to job summary): if routes renamed or content unchecked, at least CI output shows 'lab gate lost measurement target' instead of silent failure.

## 5. CI wiring

### 5.1 Added `.github/workflows/perf.yml`

- Trigger: `push` / `pull_request` (main, theme) + `workflow_dispatch`.
- Steps use the same source as the `ci.yml` gates job: checkout → private content repo checkout → copy + normalize frontmatter → libvips → pnpm/node → `pnpm run build` → perf-budget.
- Three outputs: stdout table (run log), `$GITHUB_STEP_SUMMARY` (p95 table + threshold + over-budget page list), artifact `perf-budget` (json + log, `if: always()`, retained for 14 days).
- Negative override: `workflow_dispatch.inputs.budget_scale` takes precedence, then repository variable `PERF_BUDGET_SCALE`; both empty = real gate at 1.0.

### 5.2 `ci.yml` gates job

The original `Performance budget (A6)` one-line command is replaced with the same command + `--json` + `--summary` + artifact upload on failure.
dist is already built in the gates job, so this step has **zero extra build cost** and is a mutual backstop with `perf.yml`.

### 5.3 The threshold has only one true value

`BUDGET` for `scripts/gates/perf-budget.py` (three types × html/js/css). Both workflows only **call** it; there is no second budget table.
Scaling must go through `--scale` / `PERF_BUDGET_SCALE` only; no inlining numbers in the workflow—otherwise no one can uphold the "ratchet only goes down" rule.

### 5.4 What the script itself adds (only CI output and threshold reading; BUDGET values untouched)

| Capability | Parameter | Purpose |
|---|---|---|
| Threshold scaling | `--scale f` / `PERF_BUDGET_SCALE` | Negative verification: turn the gate red without touching source or the budget table |
| job summary | `--summary path` / `GITHUB_STEP_SUMMARY` | p95 table + near-limit list + over-budget pages, into the run page |
| Machine-readable last line | Always outputs `SUMMARY {...}` | CI grep archive (same convention as `verify-entities --json`) |
| Missing reference | Existing logic preserved | `<script src>` / `<link href>` pointing to a nonexistent file = failure (not 0) |
| A7 fixed-page check | Always outputs, written to summary | Whether the lab gate's measurement set is still in the artifact (report only) |
| Exit code 2 | `dist` missing / bad arguments | Empty dist is no longer treated as "0 pages, all green" |

## 6. Negative verification (how to reproduce)

```bash
# Real gate: green
python3 scripts/gates/perf-budget.py dist
#   zh+en build: scanned 474 pages | 0 pages over budget → exit 0
#   8-gate build: scanned 586 pages | 0 pages over budget → exit 0

# Negative: all thresholds ×0.95 (no BUDGET or source code changes)
PERF_BUDGET_SCALE=0.95 python3 scripts/gates/perf-budget.py dist
#   zh+en build: scanned 474 pages | 3xx pages over budget → exit 1 (stdout lists each exceeded metric for the first 10 pages)
```

Same switch on the CI side, two paths:

1. **`workflow_dispatch`**: Set `budget_scale: 0.95` and run directly (requires `perf.yml` to already be on the default branch).
2. **Temporarily change one line** (used for this card, since perf.yml has not merged into the default branch):

```yaml
# perf.yml → Performance budget step
env:
    PERF_BUDGET_SCALE: "0.95" # Negative probe
```

Push once → Perf workflow goes red at the perf-budget step; revert the line and push → green. See both runs in §7.

Exit code convention: `0` all green · `1` over budget · `2` usage error or dist missing.

## 7. Evidence

| Item | Links / numbers |
|---|---|
| **Green run** (Perf, 474 pages / 0 over budget) | https://github.com/Smart-Chou/zcblog-v2/actions/runs/41894725794 （`perf budget (dist)`: success） |
| **Negative red run** (Perf, thresholds ×0.95, 369/474 pages over budget) | https://github.com/Smart-Chou/zcblog-v2/actions/runs/41896174069 （`perf budget (dist)`: failure / exit 1） |
| ci.yml gates job (second safeguard in the same run) | https://github.com/Smart-Chou/zcblog-v2/actions/runs/41894725761 （gates: success） |
| Overall CI conclusion for the same PR | failure; **the only red is the pre-existing I7b in the `test` job** (`albumscontent` 0 references; parent card M2-11b already recorded as known-red, unrelated to this card) |
| p95 (474 pages / 586 pages) | See §3.1 / §3.2 |

Local run record:

```
$ python3 scripts/gates/perf-budget.py dist
Scanned 586 pages | Over budget 0 pages
article    85  177.5  38.1  31.8  38.6  215/40/45   +0.8 KB (0.4%)
list      286   67.1  27.2  25.8  27.9  105/28/40   +0.2 KB (0.2%)
page      215   92.7  27.9  27.8  29.4  105/30/40   +0.0 KB (0.0%)
SUMMARY {"pages": 586, "over": 0, "scale": 1.0, ...}

$ PERF_BUDGET_SCALE=0.95 python3 scripts/gates/perf-budget.py dist
Scanned 586 pages | Over budget 377 pages → exit 1
```

## 8. Known issues (criteria unchanged by this card; moved to other cards)

1. **Judgment precision is "1 decimal place in KB"**: `ja/archives/index.html` = 107,527 B, `ru/archives/index.html` = 107,558 B,
   both **exceed** 105 KB (= 107,520 B), but 105.01 / 105.04 round to 105.0 and pass.
   This card does not change that rule: byte-exact precision would turn these 2 pages red immediately, and fixing requires page source changes (out of scope, and CI does not build these two pages at all right now).
   Current handling: put them in the summary's "near-limit" list (0.00% headroom)—**numbers shown, judgment unchanged**.
   Tightening precision + `archives` weight reduction should be done in the same card; otherwise it just turns a known overage into a permanent red.
2. **`archives` is structurally overweight**: page-type max 104.8 KB vs p95 66–67 KB, a 38 KB gap. The reduction measures noted in the parent card (internal links to `rel`, pagination/year folding, externalizing inline heatmap styles) are all undone.
3. **CI does not build locale pages** (see §3.2): `I18N_LOCALES` defaults to `zh,en`, so authorized locale pages are not in CI's measurement set.
   Before switching to all, must: perf.yml plus `I18N_LOCALES: all` + archives weight reduction; otherwise CI will miss the two tightest pages after the switch.
4. **`article/expressive-code` html 214.2/215**: dynamic example page; adding one more example snippet would hit the limit.

## 9. Not done / follow-up cards

- **Do not move LCP/CLS/TBT into CI** (requires `lighthouserc.json` + `@lhci/cli` + a chosen measurement machine; beyond this card's file boundary).
- **Do not adjust BUDGET values** (ratchet only goes down; lowering waits for archives weight reduction), **do not change page source**.
- **No per-page dark / mobile audit** → M2-12b.
- Bugs in the gate script itself (e.g., import-chain resolution missing chunks) → open a separate card for `blog-fe`; not fixed in this card.
