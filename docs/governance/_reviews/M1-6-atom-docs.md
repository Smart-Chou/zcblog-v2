# M1-6 · 12 atom doc pages (props/slots/states/a11y/example)

- Date: 2026-11-04 · Gate: M1 exit item 5 · Card: `t_469dd831` · Implementation: `blog-fe`
- Conclusion: **Implementation complete, pending `blog-pm` review**. All 12 docs accessible, seven fields complete, machine gates and e2e all green.
- Artifact location: code repo `~/Documents/WebSiteCode/zcblog-v2`; this doc only records evidence, does not modify `DESIGN.md` / `decision-log.md`.

## 1. Implementation approach: B (subpages + index), not A (single-page doc section)

Hard reasons for choosing B:

1. **A would break 72 pixel baselines.** `e2e/design-atoms.visual.spec.ts` captures each `[data-specimen]` element (12 × 2 themes × 3 viewports). Stuffing the doc table inside specimen changes element height → all 72 baselines turn red, effectively trading 'add docs' for the visual gate M1-5 just wired.
2. **A conflicts with card's 'no changes to 12 specimen structures'.** Doc section can only go outside specimen; that means not 'table under each specimen' but '12 doc blocks stacked at page end', single page hits 20k px, unlocatable.
3. **B is isomorphic to M2 P4 doc site.** One stable URL per component (`/design/atoms/<slug>/`), M2 P4 can directly add navigation/search/tutorials, no need to split single page again.
4. **B has minimal delta.** `/design/atoms` only appends a 12-link index section at page end (`data-docs-index`), specimen structure/styles/scripts untouched; measured 72/72 pixel baselines still green.

Page structure (fixed seven sections + two appendices per page):

| # | section id | Content |
|---|---|---|
| 1 | `purpose` | Purpose / When not to use (DESIGN.md §5.6 original wording) |
| 2 | `props` | Name / Type / Default / Values / Description |
| 3 | `slots` | Name / Required / Description |
| 4 | `states` | State / Trigger / Visual token / ARIA |
| 5 | `a11y` | Semantic element / Keyboard / ARIA / Contrast numbers (light+dark) / Focus ring / Pointer target / reduced-motion + extras |
| 6 | `tokens` | Whitelist of consumed tokens (colors / metrics / other), every name resolvable in `tokens.json` |
| 7 | `example` | Real component instances (same component, same props, directly tabbable / hoverable) |
| A | `sizes` | Size table (DESIGN.md original table) |
| B | `forbidden` | Component-specific prohibitions (DESIGN.md original text) |

## 2. File list

Added (22 source files + 2 test/gate files + 1 CI file change):

```
src/pages/design/atoms/button.astro... skeleton.astro 12 doc pages
src/pages/design/_docs/AtomDoc.astro Seven-section layout (0 JS)
src/pages/design/_docs/DemoFrame.astro Example frame (layout only, token colors)
src/pages/design/_docs/DocTable.astro Table rendering (rich() escape + token code style)
src/pages/design/_docs/index.ts 12 data registries + bySlug()
src/pages/design/_docs/rich.ts Backtick / token → <code>, rest escaped
src/pages/design/_docs/types.ts DocEntry type (seven fields)
src/pages/design/_docs/data/*.json 12 doc data files (Chinese)
scripts/gates/verify-atom-docs.mjs Doc gates D1–D8
e2e/design-atom-docs.a11y.spec.ts 36 cases: structure + axe (light/dark) + 390 overflow
.github/workflows/ci.yml test job adds D1–D7; gates job runs D8 after build
```

Modified (2, both additive):

```
src/pages/design/atoms.astro +27 lines: page-end doc index (12 Links), specimen unchanged
.github/workflows/ci.yml +9/-1: Doc gate wiring (see §5)
```

Unchanged: 12 component implementations, `tokens.json` / `tokens.css`, `DESIGN.md`, any production pages, the structure and styles of the 12 specimens in `/design/atoms`.

## 3. Acceptance evidence (real command output)

### 3.1 `astro check` — 0 error

```
$ corepack pnpm exec astro check
Result (242 files):
- 0 errors
- 0 warnings
- 6 hints
```

### 3.2 `astro build` — 420 pages (baseline 408 → +12)

```
$ corepack pnpm exec astro build
[build] 420 page(s) built in 1m 17s
[build] Complete!
```

All 12 `dist/design/atoms/<slug>/index.html` exist; `/design/atoms/index.html` includes `data-docs-index`.

### 3.3 Existing atom gate — 18/18

```
$ node scripts/gates/verify-atoms.mjs
P1–P10 PASS · A1–A8 PASS
Result: 18/18 PASS · 0 FAIL
```

### 3.4 New docs gate — 8/8

```
$ node scripts/gates/verify-atom-docs.mjs --dist
PASS D1 12 doc data files all present src/pages/design/_docs/data/*.json found 12/12
PASS  D2  Seven fields complete and non-empty
PASS D3 12 doc pages all present and use real components src/pages/design/atoms/*.astro found 12/12
PASS D4 Token names all resolvable in tokens.json Scanned 31 files · deduped tokens 79 · unresolved 0
PASS D5 No hex / rgb() / hsl() Literal color hits 0
PASS D6 No Tailwind / @apply / @theme syntax hits 0
PASS D7 Size literals only 1px / 2px Allowlist-external hits 0
PASS D8 Build artifact: 7 sections + no empty tables 12 pages all sections=7/7, tables=5
8/8 PASS
```

D2 per-component counts (props/slots/states/contrast rows/token colors+metrics):

```
button      props=9  slots=3 states=6 contrast=6 tokens=13+16
link        props=6  slots=2 states=4 contrast=4 tokens=6+10
tag         props=7  slots=2 states=4 contrast=8 tokens=23+13
input       props=15 slots=2 states=5 contrast=5 tokens=13+16
card        props=5  slots=4 states=3 contrast=4 tokens=7+16
icon props=4 slots=1 states=1 contrast=2 tokens=0+4 (color: none, sole exception, see §5.6.6)
avatar      props=7  slots=1 states=1 contrast=2 tokens=3+15
divider     props=4  slots=1 states=1 contrast=2 tokens=2+5
breadcrumb  props=3  slots=1 states=3 contrast=3 tokens=4+10
pagination  props=10 slots=1 states=6 contrast=4 tokens=10+11
alert       props=7  slots=2 states=2 contrast=7 tokens=17+12
skeleton    props=6  slots=1 states=1 contrast=2 tokens=2+13
```

### 3.5 Playwright — 120 passed

```
$ corepack pnpm exec playwright test \
    e2e/design-atoms.a11y.spec.ts \
    e2e/design-atom-docs.a11y.spec.ts \
    e2e/design-atoms.visual.spec.ts --reporter=line --retries=0
120 passed (1.3m)
```

Broken down:

- `design-atoms.a11y.spec.ts`: **12 passed** (existing gate, no test case changed; after adding 12 index links, focus elements 55 → 67, all rings visible)
- `design-atom-docs.a11y.spec.ts`：**36 passed**
  - 12 × structure (all 7 sections present / 5 tables, none empty / ≥1 example frame / no inline scripts, no hydration islands)
  - 12 × axe light+dark (one `violations=0 serious=0 incomplete=0 contrast=0` each)
  - 12 × 390px no horizontal overflow
- `design-atoms.visual.spec.ts`: **72 passed** (macOS 1% threshold, proving `/design/atoms` pixels untouched)

### 3.6 Constraint checks

```
$ grep -rnE 'tailwind|@apply|@theme' src/pages/design src/components/UI
(0 lines, exit 1)

$ corepack pnpm exec prettier --check .
All matched files use Prettier code style!
```

`git status --short`：

```
 M .github/workflows/ci.yml
 M src/pages/design/atoms.astro
?? e2e/design-atom-docs.a11y.spec.ts
?? scripts/gates/verify-atom-docs.mjs
?? src/pages/design/_docs/
?? src/pages/design/atoms/
```

No production page / component / token / DESIGN.md changes.

### 3.7 Real CI (after push)

Commit `f00a70c` → run [41677155120](https://github.com/Smart-Chou/zcblog-v2/actions/runs/41677155120), **conclusion = success**:

| job | Duration | Results |
|---|---|---|
| `test` | 50s | Lint / tsc / unit / `verify-atoms` **18/18** / `verify-atom-docs` **8/8** |
| `visual` | 2m23s | Two runs, **72 passed** each (Linux baseline unchanged) |
| `gates` | 5m40s | Build **420 page(s)** + `Atom docs gate (dist)` all PASS (D1–D8) |

Excerpt:

```
gates · Build            [build] 420 page(s) built in 4m 9s
gates · Atom docs gate PASS D1 12 doc data files all present (12/12)
                         PASS D2 Seven fields complete and non-empty
                         PASS D3 12 doc pages all present and use real components (12/12)
                         PASS D4 Token names all resolvable in tokens.json
test  · Atom / token gates  18/18 PASS · 0 FAIL
                             8/8 PASS
visual                     72 passed (30.4s) → 72 passed (30.1s)
```

## 4. Content scope

- Doc body uses **Chinese**, same scope as `DESIGN.md §5.6`; specimen pages keep original English, each page speaks for itself, no half-baked translation mixing.
- Contrast numbers all copied from `§5.6.13-B` measured values (light/dark two columns), no re-measurement, no rounding; `Alert` link color convergence noted separately (D-0104, dark 4.33 → 8.90).
- Doc describes **shipped implementation**; where implementation deviates from spec, implementation wins and is noted: Icon's `focusable="false"` overridden by browser default behavior (DynamicIcon doesn't forward props), Breadcrumb doesn't import Link (self-renders `<a>`), Input's `requiredLabel` is implementation-added visible marker prop, Alert subtree `--color-fg-link` locally converged → all written into corresponding page a11y notes.

## 5. CI gate wiring

| job | Steps | Purpose |
|---|---|---|
| `test` | `verify-atoms.mjs` + `verify-atom-docs.mjs` | D1–D7, no build needed |
| `gates` | Post-build `verify-atom-docs.mjs --dist` | D8: 7 sections + no empty tables |

New e2e tests (36) **not** wired into CI: same status as existing `design-atoms.a11y.spec.ts` (local/manual run), because CI e2e requires `astro preview` + browser; currently only the `visual` job has a container. M2 P4 If moving the a11y gate into CI, these two specs can be wired in together.

## 6. Residual risks / notes for reviewers

1. **Docs are hand-written data, not auto-generated from DESIGN.md.** After DESIGN.md changes, the 12 JSON files won't auto-update; `verify-atom-docs.mjs` only guarantees complete fields, parseable tokens, and no literal colors, not that the numbers still match §5.6.13-B. M2 P4 Consider parsing §5.6 as the data source.
2. **Docs pages have no pixel baseline**, only axe / structure / 390 overflow assertions. Layout-only regressions (font size, spacing) currently rely on manual inspection.
3. **For `Alert`, the light contrast row reads "— (not measured separately)"**: D-0104 only provides 4.33 → 8.90 for dark; no light values; do not invent numbers.
4. **Site-level scripts remain.** The global integration injects a `/_astro/page.*.js` (swup / page-lifecycle) into every page (including docs pages); this is not JS added for docs pages; e2e asserts "no inline scripts, no hydration islands" (12/12 passes). To actually get 0 bytes, site integration needs a separate discussion; out of scope for this card.
5. **`sitemap` excludes `/design/`**; docs pages are not indexed by search engines (same as specimen pages); the page meta is also `noindex, nofollow`.

## 7. Reuse recommendations for M2 P4

- Layout (`AtomDoc.astro` + `DocTable.astro`) and data (`_docs/data/*.json`) are already decoupled; adding a locale to M2 only requires adding one `locale → DocEntry` layer to the data, without rewriting the layout.
- Search can index `name/cn/purpose/props[].name` directly from the 12 JSON files.
- If M2 adds docs pages to the main navigation, remember to update `filter` and `noindex` in `@astrojs/sitemap` accordingly.
