# M5-7a · List JS budget + docs e2e gate

> Card: `t_d47f9d6c` · Gate: M5-7a · Date: 2026-11-07 · Decision: D-0137
> Dependency: M5-6 (`fddb929`)
> Conclusion: **Close R-44** (list JS p95 27.3 → **24.5KB** / 28KB), **Close R-41** (docs e2e green in CI + hard assertion on test count)

---

## 1. R-44 · List JS budget headroom restored

### 1.1 Initial measurement (`perf-budget.py dist`, 746 pages)

| Type | Page count | HTML p95 | JS p95 | CSS p95 | JS max | Gate h/j/c | Tightest headroom |
|---|---:|---:|---:|---:|---:|---|---|
| article | 85 | 176.1 | 38.2 | 31.8 | 38.7 | 215/40/45 | +2.2 KB (1.0%) · html |
| **list** | 286 | 65.8 | **27.3** | 25.9 | **28.0** | 105/28/40 | **+0.0 KB (0.0%)** `/blog/1/` · js |
| page | 375 | 62.8 | 27.3 | 26.7 | 29.5 | 105/30/40 | +0.5 KB (1.7%) · js |

`/blog/1/`'s 28.00KB is summed per-module (gzip 9, following static import chain):

| Module | gz | Nature |
|---|---:|---|
| `page.*.js`（swup + plugins + astro prefetch） | 16.50 | Internal routing, required for first screen |
| **`config.*.js` (site config bucket)** | **3.89** | **Only for `redirect` / two class allowlists** |
| `BaseLayout…script_index_1` (a11y-scroll / tab-nav / pageview / lightbox...) | 3.01 | First-screen behavior |
| `Search…` (search overlay entry) | 1.61 | First-screen behavior |
| `BaseLayout…script_index_0` (redirect-handler core) | 0.99 | First-screen behavior |
| `preload-helper` / `page-lifecycle` | 0.82 / 0.46 | Shared utilities |
| `Hitokoto…` / `BackToTop…` | 0.40 / 0.32 | First-screen behavior |

### 1.2 Changes (1 file, 3 lines)

`src/scripts/redirect-handler.ts`：

```diff
-import { config } from "~/config";
+import { config } from "~/config/feature";
```

**Why this line is 2.84KB**: `src/config/index.ts` is a bucket file, it does

```ts
import * as siteConfig from "./site";
import * as featureConfig from "./feature";
export * from "./site";  // Wait
export const { site, author, notFoundPage, tagsPage, archivesPage, redirectPage, imageService } = siteConfig;
export const { config, pageView, postView, donate, waline, search, umami, popular, notice, watermark, share } = featureConfig;
```

namespace import + destructured export + `export *` three things combined, Rollup cannot drop unused exports: client only needs three values
(`config.redirect`, `redirectIncludeClass`, `redirectExcludeClass`), yet must download and parse all site copy
(title / subtitle / description / keywords / tagsPage / archivesPage / notFoundPage / imageService...) are downloaded and parsed together.
After directly importing `~/config/feature`, what enters the first-screen graph is `feature.*.js` **1.05KB gz** (`config` object's 7 fields + several switches shared with bucket file in same module)
switches shared with bucket file), site copy completely exits client.

### 1.3 Closing measurement (same command, same content set, `pnpm run build` and `perf.yml` same methodology)

| Type | Page count | HTML p95 | JS p95 | CSS p95 | JS max | Gate h/j/c | Tightest headroom |
|---|---:|---:|---:|---:|---:|---|---|
| article | 85 | 176.1 | 38.5 | 31.8 | 38.9 | 215/40/45 | +2.2 KB (1.0%) · html |
| **list** | 286 | 65.8 | **24.5** | 25.9 | **25.2** | 105/28/40 | +1.5 KB (1.4%) · html |
| page | 375 | 62.8 | 24.5 | 26.7 | 29.7 | 105/30/40 | +0.3 KB (1.0%) · js |

- list JS p95 **27.3 → 24.5KB** (target ≤26.0 ✅, gate 28KB, **headroom 3.5KB / 12.5%**)
- list JS max page **28.0 → 25.2KB** (`/blog/1/` per-module: 16.50 + 3.03 + 1.61 + 1.05 + 0.99 + 0.82 + 0.46 + 0.40 + 0.32 = 25.18)
- page JS p95 **27.3 → 24.5KB**; **0 pages over budget**; A7 fixed 5 pages complete (`a7_missing: []`)
- Budget value **unchanged** (`BUDGET` stays 28KB): card forbids raising budget, tightening is a separate matter (see §1.5)

**What remains in the first-screen JS** (full grep of `/blog/1/`'s 9 modules):

| Probe string | Matched module | Description |
|---|---|---|
| `深圳非科班独立开发者` (site description) | **0** | Site copy completely removed from client |
| `indie developer` (site keywords) | **0** | Same as above |
| `post-content`（`redirectIncludeClass`） | 2（`feature.*.js` + BaseLayout script） | Redirect configuration remains, behavior unchanged |
| `modal-mask` / `friends-container` / `author`（`redirectExcludeClass`） | 1（`feature.*.js`） | Same as above |

### 1.4 Behavior equivalence verification (not just "no errors")

Only import paths are changed; the risk lies in "whether the `config` obtained at runtime is still the same object". Use a temporary e2e probe (run and delete,
do not commit) to verify on real dist + real build artifacts:

- External links injected into `.post-content` → rewritten to `/redirect/?url=<base64url>`, `original-href` retains original location,
  `target=_blank`, `rel="noopener noreferrer"`, and appends external link `<svg>` icon ✅
- **Internal links** and **image links** (`<a><img></a>`) within the same container are not rewritten ✅
- External links in exclusion zone `.author` / `.modal-mask` are not rewritten ✅ (`redirectExcludeClass` takes effect)

Probe output (`redirect-probe.log`): `✓ 1 passed`, `ext1.href=/redirect/?url=aHR0cHM6Ly9leGFtcGxlLmNvbS9hP2I9MQ`.

### 1.5 Trade-offs and rejected solutions

| Solution | Benefit | Reason for rejection |
|---|---|---|
| **Change to direct `~/config/feature` (Adopted)** | -2.84KB/page | — |
| Dynamic `import("./scripts/redirect-handler")` | Gatekeeper number further -2.0KB | Just moves the cost out of the **static import graph**; the browser still downloads it. Optimizing against the measurement metric is just self-deception. |
| Move two class lists to `<html data-redirect-*>` | Another −1.05KB | Adds a hidden contract: "properties fail silently if deleted"; not worth it for 1KB |
| Raise budget to 30KB | 0 | Explicitly prohibited on card faces; furthermore, the root cause of R-44 is "unused items in public chunk," not insufficient budget |
| Disable swup a11y plugin | −9.6KB | Page transitions lose screen reader announcements (D-0057 explicitly requires preservation) |

**Known side effects (recorded, not hidden)**: article JS p95 **38.2 → 38.5KB** (+0.3). A few article pages load both the bucket file chunk and
the newly split `feature` chunk, incurring a partial 1.05KB cost; still well below the 40KB gate, and total site first-screen size is decreasing
(list/page each −2.84KB). Leave it as is, because deciding "whether the bucket file is worth refactoring" requires a separate judgment beyond this card's scope.

**Ratchet value**: 24.5 × 1.05 ≈ 25.7 → **26KB** is the target gate for the next round. No change this round because
`24-m5-plan.md` §M5-9 and M5-8 are still described under the "28KB list budget"; tightening now would couple "budget changes" with "new feature selection" in one card;
Leave this for a separate card + decision after M5-9.

---

## 2. R-41 · Docs e2e into CI

### 2.1 Review result: Not "manual only," but the criteria are too soft

The card premise ("36 cases currently manual only") is outdated after M2-1: `ci.yml`'s `visual` job already includes

```yaml
- name: Docs a11y · atom docs + atoms (R-41)
  run: |
      corepack pnpm exec playwright test e2e/design-atom-docs.a11y.spec.ts e2e/design-atoms.a11y.spec.ts --reporter=list --retries=0
      echo "Docs a11y · atom docs 36 passed + atoms 12 passed"
```

historical runs of `42246582062` (commit `48d86cf`) in the `visual` job, where 36 docs cases were **individually ✓** (`button`...`skeleton` ×
structure / axe light+dark / 390px), taking ~12s, job status: success.

The real gap is the **criteria**: Playwright still returns 0 for `test.skip` cases, and that `echo "36 passed"` line prints unconditionally—
even if cases are cut to 3 or dropped by `test.describe.skip`, this step remains green. M5-7a adds this hard assertion.

### 2.2 Changes

```yaml
- name: Docs a11y · atom docs + atoms (R-41)
  shell: bash          # Container task defaults to sh(dash), which does not recognize set -o pipefail
  run: |
      set -o pipefail
      corepack pnpm exec playwright test \
        e2e/design-atom-docs.a11y.spec.ts e2e/design-atoms.a11y.spec.ts \
        --reporter=list --retries=0 | tee "$RUNNER_TEMP/docs-a11y.log"
      if ! grep -qE "^ +48 passed" "$RUNNER_TEMP/docs-a11y.log"; then
        echo "::error::docs a11y test count is not 48 (docs 36 + atoms 12) -- skipped also counts as green, must check count"
        tail -30 "$RUNNER_TEMP/docs-a11y.log"
        exit 1
      fi
```

- Expected count = docs **36** (12 slug × {structure, axe light+dark, 390px}) + atoms **12** = **48**
- Why keep in `visual` job instead of a new job: it already has the Playwright 1.63.0-noble image, `dist`, and browsers;
  adding a job means another install+build (~3 mins) just for "clearer attribution"; whereas `--reporter=list` + named step
  already attributes failures to specific cases, making the cost not worth it
- **Trigger path**: `ci.yml`'s `on: push / pull_request → branches: [main, theme]` + `workflow_dispatch`
- **Timeout**: step measured at 14s (approx. 12s for 36 docs), in job `timeout-minutes: 20`; spec single case 30s (playwright.config)
- Relationship between historical baseline and new assertions: this is not "implementing missing ones," but "securing implemented ones" — preserving the semantics of old `echo` steps,
  replacing them with actual criteria

---

## 3. acceptance evidence

| # | Item | command / source | Results |
|---|---|---|---|
| 1 | performance budget | `python3 scripts/gates/perf-budget.py dist` | **PASS**, 0 overruns across 746 pages, list JS p95 **24.5** |
| 2 | docs e2e (local) | `playwright test e2e/design-atom-docs.a11y.spec.ts e2e/design-atoms.a11y.spec.ts` | **48 passed (37.6s)** |
| 3 | docs e2e（CI） | run `42254206711` · job `visual` `128016931831` · commit `22bc830` | **success**，`48 passed (20.7s)`（docs 36 + atoms 12），step 21s |
| 4 | visual baseline (local macOS suite) | `playwright test e2e/design-atoms.visual.spec.ts` | **72 passed**, 0 diffs |
| 5 | gate bundle | `gates:all` | **PASS**，`unclassified=0`，classified=1126 |
| 6 | Type | `tsc --noEmit` | PASS |
| 7 | unit test | `vitest run` | 13 files / **139 passed** |
| 8 | Format | `prettier --check .` | All passed (including incidentally fixed `site.manifest.json`) |
| 9 | external link rewrite behavior | temporary probe (§1.4) | All 4 criteria passed |

---

## 4. CI run evidence

**Code commit**: `64ad348` (R-44 + R-41 assertions) → `22bc830` (fix step shell declaration)

| workflow | run | Conclusion | Key points |
|---|---|---|---|
| **CI** | [`42254206711`](https://github.com/Smart-Chou/zcblog-v2/actions/runs/42254206711) | **success** | Jobs `test` / `contract` / `gates` / `visual` all green |
| └ `visual` · docs a11y step | job `128016931831` | success | `48 passed (20.7s)`, 18:38:54→18:39:15 (HKT 00:39), see `ci-docs-a11y.log` for details |
| └ `visual` · visual baseline ×2 | Same as above | success | Linux baseline 72×2 all passed, 0 retries |
| **Perf** | [`42254206540`](https://github.com/Smart-Chou/zcblog-v2/actions/runs/42254206540) | **success** | `扫描 746 页 \| 超预算 0 页`; list JS p95 **24.5** / max 25.2; article 38.5; page 24.5 |
| A11y PR smoke | [`42254206458`](https://github.com/Smart-Chou/zcblog-v2/actions/runs/42254206458) | success | 11 route strict |
| Demo site | [`42253181686`](https://github.com/Smart-Chou/zcblog-v2/actions/runs/42253181686) | success | `create-site` rebuild (including this `src/**` change) |

**CI p95 matches local** (same content scope: CI pulled 86 articles, local 89; both p95 are 24.5):
Note: 24.5 is not a local privileged value.

### 4.1 Two real issues in the process (both fixed, not "just rerun")

1. **`sh -e` does not recognize `set -o pipefail`**: run `42253181658`'s `visual` job at first line of docs step
   `set: Illegal option -o pipefail` → exit 2. GitHub's **container job default shell is `sh` (dash)**, 
   while local is bash, so local rerun never sees this error. Fix: step explicitly `shell: bash` (commit `22bc830`).
   — This is exactly the difference between "wired" and "wired solid": old step lacked pipefail, so it didn't even care "whether playwright crashed".
2. **`ubuntu-latest` switched to 26.04, apt source 403**: run `42253181618` (A11y PR smoke) at
   `Install system dependencies` failed — `packages.microsoft.com/ubuntu/26.04/prod … 403 Forbidden` /
   `no longer signed`. This is a runner image side issue, unrelated to this change: same workflow success on `22bc830`
   (run `42254206458`), CI/Perf's similar steps also not red. Logged as **sporadic infrastructure noise**, workflow unchanged.

---

## 5. Data files

- `perf-baseline.json` — pre-change full scan (746 pages, per-page html/js/css)
- `perf-after.json` — post-change full scan
- `redirect-probe.log` — external link rewrite probe output
- `docs-a11y-local.log` — local 48 test case logs

---

## 6. Boundaries

- No budget table changes, no page structure changes, no CSS/visual changes; zero new dependencies
- Did not touch `24-m5-plan.md` (budget tightening left for after M5-9)
- `site.manifest.json` changes **only formatting** (prettier line breaks), zero field changes, `verify-overlay` rerun PASS;
  Since `48d86cf` it caused CI `test` job's `Lint` red, subsequent type-check/unit all skipped (R-43 same-class failure),
  This card fixes it incidentally, to avoid "CI overall red but treating docs e2e green as evidence"
