# M3-8 exit report · upgrade guide + CHANGELOG + exit gate + minor upgrade drill

> Card: `t_a5109b5a` (blog-pm) · per `blog2.0/docs/21-m3-plan.md` §6.2–§6.4 / §7 card table M3-8
> Baseline: `8a714b1` (M3-7 handoff) · release point: `7c57b92` = tag `v2.1.0`
> Execution date: 2026-11-05 · local Node 22.22.0 / pnpm 12.10.1 / Astro 7.3.6

---

## 0. Conclusion

1. **All five exit criteria PASS**: `node scripts/gates/verify-m3-exit.mjs --all` → `RESULT PASS p1=PASS p2=PASS p3=PASS p7=PASS p10=PASS` (exit 0, raw output see §1.2).
2. **One real minor upgrade drill completed**: synthetic minor (1 token value + 1 component copy line, all on T side) on **clean clone** `pnpm install` → `theme-sync --apply` → `build:ci` → gate → rollback, `applied written=3`, `overlay_changed=0`, O side `git diff` **0 lines**, wall clock **34.6s** (criterion ≤30:00), workspace **0 lines** after rollback.
3. **Release point landed**: version `2.0.0 → 2.1.0` lockstep in four places (root + three pkgs + `site.manifest.json`), tag `v2.1.0` on release commit; `P10 客户零` uses "assemble 453 T artifacts byte-for-byte compare with tag blobs" to prove site has no private fork.
4. **Three out-of-bounds files registered** (§4): `site.manifest.json` (+1 T rule, theme.version/ref) and `packages/{tokens,ui,og-image}/package.json` (version lockstep). Without them `gates:all` would directly red (unclassified / O0 / W0).

---

## 1. Evidence quartet

### 1.1 Boundary: `git diff --stat 8a714b1..HEAD`

```
 CHANGELOG.md                     |  74 ++++
 docs/upgrade.md                  | 305 +++++++++++++++++
 package.json                     |   3 +-
 packages/og-image/package.json   |   2 +-
 packages/tokens/package.json     |   2 +-
 packages/ui/package.json         |   2 +-
 scripts/gates/verify-m3-exit.mjs | 712 +++++++++++++++++++++++++++++++++++++++
 site.manifest.json               |   5 +-
 8 files changed, 1099 insertions(+), 6 deletions(-)
```

Including this file (`docs/_reviews/M3-exit/report.md`, X class) = **9 files**, card limit 10.

| File | Category | Description |
|---|---|---|
| `docs/upgrade.md` | T | Upgrade guide (within boundary) |
| `CHANGELOG.md` | O (manifest scope) | 2.1.0 / 2.0.0 (within boundary) |
| `scripts/gates/verify-m3-exit.mjs` | T | Exit five gates (within boundary) |
| `package.json` | T | `version 2.1.0` + `gates:m3-exit` (within boundary) |
| `docs/_reviews/M3-exit/report.md` | X | This file (within boundary) |
| `site.manifest.json` | O | **Out-of-bounds**: T rule +1 (`docs/upgrade.md`), `theme.version/ref → 2.1.0` |
| `packages/{tokens,ui,og-image}/package.json` | T | **Out-of-bounds**: version 2.1.0 lockstep (`verify-package-boundary` W0 forced) |

Commits (6):

```
Commit 7c57b92 docs(m3-8): fix page count — main workspace 748 pages (476+272 tags), 89 articles (85 pages)
edd1db8 docs(m3-8): Gate table changed to criteria scope + wall-clock interval (25s–2m13s), seconds not in criteria
61cd80a docs(m3-8): Gate measured values now record multi-run interval
ce8ce77 fix(m3-8): P10 comparison scope corrected — baseline layer covers T files compared to that layer's own blobs
e353fce feat(m3-8): Exit gate closure + drill measured numbers
e016276 feat(m3-8): Upgrade guide + CHANGELOG + five exit gates (WIP 60%)
```

### 1.2 Acceptance command raw output

Command: `node scripts/gates/verify-m3-exit.mjs --all` (`head: 7c57b92`, exit 0)

```
M3 exit gate (P1 installable / P2 configurable / P3 upgradable / P7 quality / P10 customer zero)
root: /Users/chowcong/Documents/WebSiteCode/zcblog-v2
work: /var/folders/d1/vxsbt7qj33ggygyw8w3d944m0000gn/T/zcblog-m3-exit   pnpm: 12.10.1
head: 7c57b92 · checks: P1 P2 P3 P7 P10

── P1 installable (assembly + real deps install + build ≤30 min)
  · create-site --overlay apps/demo --build --install (incl. real deps install) exit=0 26.4s
  · Timing scope rm -rf node_modules && time...: new out dir + pnpm install(--frozen-lockfile) + astro build
  · Wall-clock 26.4s (budget 30:00) · dist HTML=118 · node_modules real install=true
  · pnpm 12.10.1 · out=../../../../../var/folders/d1/vxsbt7qj33ggygyw8w3d944m0000gn/T/zcblog-m3-exit/p1/site
  · RESULT PASS  out=/var/folders/d1/…/p1/site html=118 overlay=apps/demo title_hits=13 build=22.3s layers=theme:458/baseline:28/shim:13/overlay:6
  PASS  P1  26.5s

── P2 configurable (change overlay 0 theme files changed)
  · create-site reassemble + build with modified title/url overlay copy exit=0 30.8s
  · Overlay copy: title="M3-EXIT-P2 config drill site" url=https://p2.example.test
  · Theme-side git status（src/components packages): 0 lines
  · dist/index.html matched new title 11 times · pnpm 12.10.1
  PASS  P2  31.1s

── P3 upgradable (minor upgrade real apply ≤30 min, O-side 0 changes)
  · theme-sync --dry-run (contract criteria) exit=0 0.6s
  · git clone --branch drill/pre-upgrade  exit=0 6.1s
  · pnpm install --frozen-lockfile  exit=0 3.0s
  · theme-sync --apply --to origin/drill/v2.1.0  exit=0 1.5s
  · pnpm build:ci  exit=0 28.5s
  · check-tokens  exit=0 0.4s
  · perf-budget dist  exit=0 1.1s
  · verify-overlay  exit=0 0.1s
  · git reset --hard <drill-from> (rollback) exit=0 0.3s
  · from drill/pre-upgrade @ e016276 · to drill/v2.1.0 @ 41f72d3
  · dry-run: theme_changed=3 overlay_changed=0 unclassified_changed=0
  · apply timing scope: rm -rf node_modules clean clone → install + apply + build + gate · wall-clock 34.6s (budget 30:00)
  · applied written=3 removed=0 · artifacts hit "minor-drill" 2 HTML · dist HTML=110 · pnpm 12.10.1
  · O side git diff（src/config src/content src/data src/assets public/assets/note public/images): 0 lines
  · SUMMARY {"pages": 108, "over": 0, "scale": 1.0, "p95": {"list": {"html_kb": 77.1, "js_kb": 27.6, "css_kb": 27.3}, "page": {"html_kb": 79.4, "js_kb": 29.5, "css_kb": 28.1}}, "a7_missing": ["article/self-hosted-git-platform-guide/index.html", "blog/2/index.html", "tags/DOCKER/index.html"]}
  · after rollback git status: 0 lines
  PASS  P3  42.8s

── P7 quality (clean clone install+build+gate all green)
  · git clone --depth 1（clean clone）  exit=0 4.4s
  · pnpm install --frozen-lockfile  exit=0 3.3s
  · pnpm build:ci（0 posts) exit=0 28.7s
  · verify-overlay (in clone) exit=0 0.1s
  · verify-package-boundary (in clone) exit=0 0.2s
  · check-tokens (in clone) exit=0 0.3s
  · perf-budget (clone) exit=0 1.1s
  · RESULT PASS  packages=3 violations=0 theme_version=2.1.0
  · Result: 10/10 PASS · 0 FAIL
  · clean clone posts=0 (src/content/article gitignored) · dist HTML=110
  · install 3.3s · build 28.7s
  PASS  P7  38.2s

── P10 Customer Zero (site theme files byte-identical to release tag)
  · create-site assemble (no build) exit=0 0.5s
  · Release baseline v2.1.0 @ 7c57b92
  · ref..HEAD changes 0 files, T side 0
  · Assembled artifact T files byte-compare: compared=453 mismatch=0 (baseline layer overlay 3, skip symlinks 4, package.json rewrite 1)
  PASS  P10  1.0s

Temporary directory cleaned (--keep retained)
RESULT PASS  p1=PASS p2=PASS p3=PASS p7=PASS p10=PASS
```

**Re-verify** (after this report commit, HEAD `627fc87`): run same command again → `RESULT PASS p1=PASS p2=PASS p3=PASS p7=PASS p10=PASS` (P1 28.1s / P2 27.2s / P3 57.6s / P7 31.7s / P10 0.8s). Between `v2.1.0..HEAD` only this report's 1 X-class file, T side 0.

**Cross-cut baseline** (same commit, `pnpm gates:all` 9 items + rest): `verify-atoms 18/18`, `verify-atom-docs`, `verify-component-inventory`, `verify-doc-drift`, `check-tokens 10/10`, `verify-surface-tokens` (pages 0 new), `verify-entities`, `verify-package-boundary packages=3 violations=0`, `verify-overlay classified=1032 unclassified=0` (incl. this report 1033); `prettier --check .` → All matched files use Prettier code style.

**Real site regression** (main workspace `pnpm build:ci`): `748` HTML, `perf-budget SUMMARY over=0`, `verify-og png==article_pages 85/85 · gates=7/7`.

### 1.3 Artifacts

| Artifacts | Path |
|---|---|
| Upgrade guide | `docs/upgrade.md` (305 lines) |
| Change Log | `CHANGELOG.md`（2.1.0 / 2.0.0） |
| Exit gate | `scripts/gates/verify-m3-exit.mjs` (712 lines, `pnpm gates:m3-exit`) |
| This report | `docs/_reviews/M3-exit/report.md` |
| Gate raw logs | `/Users/chowcong/.hermes/profiles/blog-pm/cache/scratch/m3exit-gate-final3.log` |
| Drill clone | `/Users/chowcong/.hermes/profiles/blog-pm/cache/scratch/m3exit-drill/site` (detached `drill/pre-upgrade`, rolled back) |
| Drill branch/rollback point | tag `drill/pre-upgrade` @ `e016276`; branch `drill/v2.1.0` @ `41f72d3`; tag `v2.1.0` @ `7c57b92` |

### 1.4 Rollback

```bash
# Return to M3-7 handoff (discard this card's 6 commits)
git reset --hard 8a714b1

# Only rollback release action (keep docs/gate)
git tag -d v2.1.0

# Only rollback drill traces
git tag -d drill/pre-upgrade && git branch -D drill/v2.1.0

# Single-point rollback P10 caliber correction (if judged should compare by theme blob)
git revert --no-edit ce8ce77
```

`git reset --hard` will also restore `pnpm-lock.yaml`; `dist/`, `node_modules/` are X class, just rebuild. **Do not** use `git clean -fd src` to finish: `src/content/article/` (89 items) and some `src/assets/` are in `.gitignore`.

---

## 2. Minor upgrade drill (§6.4) raw output

Drill done in isolated clone (`git clone --branch drill/pre-upgrade file://<repo> site`), main workspace not a target.

**Step 1 · Create a synthetic minor** (branch `drill/v2.1.0`, commit `41f72d3`, all on the T side):

```
packages/tokens/tokens.json               | 2 +-   (--space-4: 16px → 17px)
packages/tokens/tokens.css | 4 ++-- (build-tokens.mjs reborn, G-T1 10/10)
src/components/Index/HeroMasthead.astro | 2 +- (copy add minor-drill)
```

**Step 2 · dry-run**:

```
theme-sync · dogeared 2.1.0
from drill/pre-upgrade @ e016276
to   drill/v2.1.0 @ 41f72d3
range files=3

theme_changed=3
overlay_changed=0
exclude_changed=0
unclassified_changed=0

T · Theme (upgrade overwrites)
  M  packages/tokens/tokens.css
  M  packages/tokens/tokens.json
  M  src/components/Index/HeroMasthead.astro

RESULT PASS  theme_changed=3 overlay_changed=0
```

**Step 3 · apply**:

```
applied written=3 removed=0
RESULT PASS  theme_changed=3 overlay_changed=0
real 0m1.288s
```

**Step 4 · build + gate**:

```
[build] 108 page(s) built in 18.72s
[collapse-html] 110 pages · 0 pages changed
real 0m25.265s
check-tokens: Result: 10/10 PASS · 0 FAIL
perf-budget: SUMMARY {"pages": 108, "over": 0, …}
verify-overlay: RESULT PASS  classified=1032 unclassified=0 theme=684 overlay=299 exclude=49
```

**Step 5/6 · assertion + rollback**:

```
$ git diff --stat -- src/config src/content src/data src/assets public/assets/note public/images
(lines=0)
$ git diff --stat
 packages/tokens/tokens.css              | 4 ++--
 packages/tokens/tokens.json             | 2 +-
 src/components/Index/HeroMasthead.astro | 2 +-
 3 files changed, 4 insertions(+), 4 deletions(-)
$ grep -c "minor-drill" dist/index.html
1
$ git reset --hard drill/pre-upgrade && git status --porcelain | wc -l
0
```

**install 2.218s + apply 1.288s + build 25.265s + gate ≈ 30s** (the same segment was rerun three times in the gate: 69.8s / 42.8s / 34.6s — disk/load variance; criterion is ≤30:00).

> Dry-run clone: 0 posts (`src/content/article/` is gitignored) → 110 pages; main workspace with the same command: 748 pages (476 + 272 `/tag` stubs). Page-count difference comes from content and stubs, not the upgrade.

---

## 3. Definitions of the five criteria (consistent with the docs)

| Item | Criterion | Anti-cheat checks |
|---|---|---|
| P1 | New out directory + **real** `pnpm install --frozen-lockfile` + `astro build` ≤ 30:00, HTML ≥ 8 | Assert `node_modules` is not a symlink to prevent "reusing repository dependencies as a fake install" |
| P2 | Change title/url in the overlay copy → reassemble and rebuild, `git status -- src/components packages` 0 lines + new title in `dist/index.html` | Only change the overlay **copy**, and separately assert that repository `apps/demo` is unchanged |
| P3 | dry-run contract count + clean clone with real `--apply` + build + gate + O side 0 lines + copy landed + 0 lines after rollback | Copy marker `minor-drill` must appear in the artifact to prevent "apply writing only an empty file" |
| P7 | clean clone (0 posts) install + build + 4 gates all green | Assert `articles=0`, turning '0 posts can still build' into a re-runnable criterion (plan V-1) |
| P10 | `theme.ref` exists + `ref..HEAD` has 0 T-side changes + assembled artifact's 453 T files byte-identical to tag blob | Compares git blob sha, not a self-report of 'whether anything changed' |

---

## 4. Deviations and out-of-bounds changes (logged)

| # | Item | Content | Result |
|---|---|---|---|
| 1 | **Out-of-bounds** `site.manifest.json` (+5 lines) | Add `docs/upgrade.md` to T rules; `theme.version/ref → 2.1.0` | No rule added → `verify-overlay` O3 reports 'dead rule/unclassified'; no version change → O0 lockstep turns red. Same as M3-7 precedent. |
| 2 | **Out-of-bounds** `packages/{tokens,ui,og-image}/package.json` (1 line each) | `version 2.1.0` | `verify-package-boundary` W0 enforces four-way lockstep (§3.5) |
| 3 | Version 2.1.0 | This card closes out M3 at **2.1.0** and applies tag `v2.1.0` | Criteria for P10 depend on the "release tag"; without tagging, P10 cannot be satisfied. The tag is on the release commit; above the tag there are only X-type items (this report) |
| 4 | Dry run from-ref | §6.4 writes `--from v2.0.0 --to drill/v2.1.0`; actually uses `--from drill/pre-upgrade` | **v2.0.0 → v2.1.0 range must `overlay_changed>0`** (`CHANGELOG.md` added + `site.manifest.json` rule change = release metadata, falls under O). See §5.1 for the actual test; tool rejection is correct contract behavior, so put "mechanism verification" in the pure T range |
| 5 | Drill site | Do not reset the main workspace; use a separate clone instead | The main workspace has 89 posts marked ignore; `reset --hard`/`clean` carry a risk of accidental deletion; in the clone, also run a real apply + rollback |
| 6 | P10 comparison criteria | Compare the 3 T files covered by the baseline layer (`theme-template/{src,public}`) against **that layer's own blob** | Initial version compared against theme blob → always reported `mismatch=3` (`favicon.ico`/`favicon.svg`/`logo.webp` are demo site placeholder identities; assembly overrides by design). False failure; fixed and recorded in commit `ce8ce77` |

---

## 5. Finding (recommend upstream fix; no change in this card)

### 5.1 `CHANGELOG.md` / `site.manifest.json` classified as O, inherently conflicting with "release action" (R-47's neighbor)

Tested `node scripts/theme-sync.mjs --from v2.0.0 --to v2.1.0 --dry-run`:

```
O · Site overlay (upgrade must not touch)
  A  CHANGELOG.md
  M  site.manifest.json
RESULT FAIL  theme_changed=… overlay_changed=2 …
```

Conclusion: **any actual release will introduce O-side changes into the cross-version interval**, `theme-sync` rejects per contract. Two possible resolutions (both outside this card's boundary):

1. Reclassify `CHANGELOG.md` as **T** (§3.5's wording "theme minor bump + Breaking section at the top of CHANGELOG" actually supports it), keep `site.manifest.json` as O, commit separately at release time;
2. Add explicit allowlist `--allow-release-metadata` to `theme-sync` (only allow `CHANGELOG.md` + `site.manifest.json`), and have the gate assert the allowlist has only these two entries.

Current approach (already written into `docs/upgrade.md` §7.3): release metadata in a separate commit, mechanism verification runs on pure T intervals.

### 5.2 build facts for a clean clone (plan V-1 closed)

With 0 posts, `pnpm build:ci` **exit 0**, 110 pages (list pages use empty state), `perf-budget over=0`. P7 verifies this on every run.

### 5.3 Demo site page-count basis

Main workspace `pnpm build:ci` = **748** HTML files (476 + 272 `/tag/*` stubs, stubs introduced by M3-7). The 476 in plan §1.6 was measured by M3-0, before M3-7; docs and reports now consistently record 748.

### 5.4 Timing variance

Same machine, same command; P1 (assembly + install + build) wall-clock times across 4 runs: **26.4s / 33.4s / 57.4s / 2m12.5s** (`pnpm` store warm-up and disk/load variance). R-51's conclusion holds: the 30-minute criterion has headroom, but **single-run seconds cannot be used as a baseline**, so docs moved seconds out of the criterion column.

---

## 5.5 CI live-run evidence (2026-11-06, HEAD `001d7ee`)

| Workflow | Conclusion | Evidence |
| --- | --- | --- |
| CI | success | run `42068169379` |
| Deploy matrix (three targets) | success，3/3 target PASS | run `42068168940`; `gh-pages` / `cloudflare` / `vercel` each `stubs=272/272 fails=0` |
| Perf | success | run `42068168802` |
| A11y PR smoke | success (first run cancelled because runner's `apt-get` hung and timed out; passed after `gh run rerun --failed`) | run `42068168917` |

Note: After workspace packages were added, `pnpm-lock.yaml` was missing the `packages/*` importer; the first CI failure was fixed in `ed8662a` (only added 20 lines of importer; dependency versions unchanged). Deploy matrix workflow was not registered on the first push; after `001d7ee` triggered registration via a comment, the actual run passed.

---

## 6. Out of scope for this card:

- No changes to any gate thresholds (`perf-budget` / axe / tokens criteria unchanged);
- No changes to the plan, decision-log, or risks for `blog2.0/` (logging suggestions from §5.1 is left to M3 to close out);
- No production release changes (`Smart-Chou/zcblog` unsynced, CF/Vercel project settings untouched, no push, no deploy);
- No npm release (three packages `private: true`, no `publishConfig`);
- No `changesets` / release workflow introduced (M4).
