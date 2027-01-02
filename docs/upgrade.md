# Upgrade guide (theme `dogeared` 2.1.0)

> This article is the **site maintainer** upgrade manual: how to upgrade from `v2.0.0` / previous tag to `v2.1.0`, which files get overwritten during upgrade, which absolutely stay untouched, and how to prove you didn't break anything with a single command.
>
> **Version note (2026-11-06)**: npm package `@marxchou/dogeared-tokens` / `-og-image` current `latest` is
> `2.1.2` (M5-4 publishes via GitHub OIDC with provenance; `2.1.1` is README-only patch, no runtime change);
> Theme code/upgrade baseline remains `v2.1.0` tag, so commands here preserved
> `v2.1.0`. Only consumes npm package, no theme fork — readers see [`npm-consumer.md`](./npm-consumer.md)
> — Package-level upgrade & rollback (incl. Node 22/24 × macOS/Linux matrix) in that post's §5–§7.
>
> Basis: `docs/governance/21-m3-plan.md` §3.5 (version rules), §4 (overlay contract), §6.2–§6.4 (exit criteria & drills).
> Related docs: `docs/overlay-contract.md` (T/O/X contract body), `docs/package-boundary.md` (three-package boundaries), `docs/deploy-matrix.md` (three-target deploy).

---

## 0. 30-second version

```bash
git tag upgrade/rollback-$(date +%Y%m%d%H%M)            # ① Rollback point
node scripts/theme-sync.mjs --from v2.0.0 --to v2.1.0 --dry-run   # ② Preview: overlay_changed must be 0
node scripts/theme-sync.mjs --from v2.0.0 --to v2.1.0 --apply     # ③ Apply (write T side only)
pnpm install --frozen-lockfile && pnpm build:ci                     # ④ Install deps + build
node scripts/gates/check-tokens.mjs && python3 scripts/gates/perf-budget.py dist   # ⑤ Gate
git diff --stat -- src/config src/content src/data src/assets public/assets/note public/images   # ⑥ Must be 0 lines
```

Any step red → `git reset --hard upgrade/rollback-<timestamp>` return (`node_modules` no rollback needed, just reinstall).

**Criteria**: `overlay_changed=0`, build exit 0, `check-tokens` 10/10, `perf-budget` 0 pages over-budget, O side `git diff` 0 lines, wall-clock ≤ 30 min.

---

## 1. Versions & tools

| Item | Values (2.1.0 measured) |
|---|---|
| Theme package | `@marxchou/dogeared-*` (`private: true`, not published to npm) |
| Package manager | `pnpm@12.10.1` (`packageManager` field locked, `.npmrc` only holds `minimum-release-age=0`) |
| Node | 22.x (this run measured `v22.22.0`) |
| Astro | `^7.3.6` |
| Upgrade tool | `scripts/theme-sync.mjs`（M3-5） |
| Assembly tool | `scripts/create-site.mjs`（M3-6） |
| Exit gate | `scripts/gates/verify-theme-readiness.mjs`（M3-8） |

**Version rules** (§3.5, non-negotiable):

1. `packages/tokens`, `packages/ui`, `packages/og-image` and root `package.json` **lockstep**: same minor bump together. `node scripts/gates/verify-package-boundary.mjs` W0 fails directly.
2. Internal refs always `workspace:*`; forbidden to write `^2.1.0`-style self-referential version ranges.
3. Package breaking = theme **minor** bump + this file & `CHANGELOG.md` top "Breaking" section; no breaking within minor.
4. Upgrades always baseline on **tag** (`site.manifest.json`'s `theme.ref`), not branch names.

---

## 2. Who moves / who doesn't (T / O / X)

Category truth has **exactly one source**: root `site.manifest.json`. `verify-overlay.mjs` (gate), `theme-sync.mjs` (upgrade), `create-site.mjs` (assembly) read the same compiled artifact — this is the sole defense against R-47 "manifest drift".

| Category | Meaning | Upgrade behavior | Typical paths |
|---|---|---|---|
| **T · theme** | Theme code, full replace | `theme-sync --apply` overlay | `src/{components,layouts,pages,styles,utils,scripts,integrations}/**`、`packages/**`、`scripts/gates/**`、`astro.config.mjs`、`package.json`、`pnpm-lock.yaml`、`.github/workflows/*.yml`、`docs/{DESIGN,upgrade,…}.*` |
| **O · overlay** | Site identity/content/data/assets | **Never touch** | `src/config/{site,feature,ui,services}.ts`, `src/content/**`, `src/data/**` (except `i18n/`), `src/assets/**`, `public/assets/note/**`, `public/images/**`, `vercel.json`, `public/_headers`, `site.manifest.json`, `apps/demo/**`, `CHANGELOG.md` |
| **X · Excluded** | Build/cache/review artifacts | Unchanged | `dist/`、`node_modules/`、`.astro/`、`docs/_reviews/**`、`.claude/**` |

`apps/demo/` is the minimal example overlay and `theme-template/` is the assembly overlay baseline. Both are derived usage layers; the root repository T files remain the sole source of truth for theme source.

Two self-checks:

```bash
node scripts/gates/verify-overlay.mjs --report   # classified=N unclassified=0 ambiguous=0
node scripts/gates/verify-overlay.mjs --report | grep '^RESULT'   # One-line summary
```

`unclassified>0` means manifest missed a rule (new file unclassified), must fix `site.manifest.json` first, **no** flag bypass. `scripts/theme-sync.mjs` hits unclassified → exit 1.

---

## 3. Pre-upgrade checks

```bash
git status --porcelain            # Must be clean (theme-sync --apply refuses to overwrite T files with uncommitted changes)
git tag -l                        # Confirm target tag exists
node scripts/theme-sync.mjs --list theme | wc -l   # T file denominator (2.1.0 = 684)
```

`--apply` hard precondition: every T path it writes must have **no uncommitted changes** locally; if any, reject immediately (not a warning, exit 1).

---

## 4. Upgrade process (one minor, ≤30 minutes)

### 4.1 Create rollback point

```bash
git tag upgrade/rollback-$(date +%Y%m%d%H%M) && git rev-parse --short upgrade/rollback-$(date +%Y%m%d%H%M)
```

Tag is more memorable than commit sha, and more reliable than `git stash`: `reset --hard` can restore `pnpm-lock.yaml` together.

### 4.2 Preview diff (no disk write)

```bash
node scripts/theme-sync.mjs --from v2.0.0 --to v2.1.0 --dry-run
```

Watch four numbers in output:

| Count | Expected | What it means when not as expected |
|---|---|---|
| `theme_changed` | `>0` | `0` = no theme changes between two refs (wrong ref selected) |
| `overlay_changed` | **`0`** | `>0` = this 'upgrade' also modifies site data → refuse to continue (see §7.3) |
| `unclassified_changed` | **`0`** | `>0` = manifest missing rules (R-47), add `site.manifest.json` first |
| `exclude_changed` | Any | X-side changes only reported, not blocked |

### 4.3 Apply

Timing scope **fixed** (P3 criterion is it): clean deps first, then time entire segment.

```bash
rm -rf node_modules
time node scripts/theme-sync.mjs --from v2.0.0 --to v2.1.0 --apply
```

Tool does one thing: write **T-side** changes in range from `to` tree into workspace (including add/delete/rename). Not a single byte to O-side, and does **not** modify `site.manifest.json` (manifest belongs to O, updated manually after upgrade).

### 4.4 Install deps + build + gate

```bash
time pnpm install --frozen-lockfile
time pnpm build:ci
node scripts/gates/check-tokens.mjs                    # Must 10/10
python3 scripts/gates/perf-budget.py dist              # must over=0
node scripts/gates/verify-overlay.mjs                  # must unclassified=0
```

`build:ci` (`astro build` + HTML folding) without 7 fetch scripts is the criterion for 'reproducible build'; `pnpm build` will run fetch first (`|| true` fallback), not suitable as a gate.

### 4.5 assertion overlay not passive + update list

```bash
git diff --stat -- src/config src/content src/data src/assets public/assets/note public/images   # Expect 0 lines
git diff --stat                                                                                   # only T files should appear
```

After upgrade, manually edit `site.manifest.json` (**belongs to O, tool does not write**):

```json
"theme": { "version": "2.1.0", "ref": "v2.1.0" }
```

Run `node scripts/gates/verify-theme-readiness.mjs P10` again: it requires "site theme files byte-identical to `theme.ref`".

### 4.6 Rollback

```bash
git reset --hard upgrade/rollback-<timestamp>
git status --porcelain     # Must be 0 lines
pnpm install --frozen-lockfile
```

`dist/`, `node_modules/` are X class, not in git; rebuild after reset. **Don't** use `git clean -fd src` to wrap up — local articles in `src/content/article/` are tracked, while personal image directories under `src/assets/` remain in `.gitignore`, and `clean` would delete untracked local assets as garbage.

---

## 5. Exit gate `verify-theme-readiness`

```bash
node scripts/gates/verify-theme-readiness.mjs --all        # Or pnpm gates:readiness
node scripts/gates/verify-theme-readiness.mjs P1 P7        # Run only specified items
node scripts/gates/verify-theme-readiness.mjs --all --work /tmp/x --keep   # Swap temp dir / preserve forensics
```

| Item | Criteria (PASS conditions) | This run (2026-11-05) |
|---|---|---|
| **P1 installable** | Fresh out dir assembly `apps/demo` + **real** `pnpm install --frozen-lockfile` + `astro build`, wall-clock ≤ 30:00, `dist` HTML ≥ 8 | PASS · 118 HTML · node_modules real install |
| **P2 configurable** | Re-assemble build after changing overlay copy's `site.ts` title/domain: `git status --porcelain -- src/components packages` blank lines, new title appears in `dist/index.html` | PASS · theme side 0 lines · new title hits 11 times |
| **P3 upgradable** | ① dry-run prints `theme_changed>0 overlay_changed=0 unclassified_changed=0`; ② clean clone `install + --apply + build:ci + check-tokens + perf-budget + verify-overlay` all exit 0, wall-clock ≤ 30:00, O side `git diff` 0 lines, drill copy into artifact; ③ `git reset --hard` workspace 0 lines | PASS · `theme_changed=3 overlay_changed=0` · O side 0 lines · rollback 0 lines |
| **P7 quality** | clean clone (`git clone --depth 1 file://<repo>`, tracked local articles) `install + build:ci + verify-overlay + verify-package-boundary + check-tokens + perf-budget` all exit 0 | PASS · local articles · 4 gates all green |
| **P10 Client Zero** | `theme.ref` (release tag) exists; `git diff <ref>..HEAD` T side 0 changes; every T file in assembly artifact **byte-identical** to that tag's blob (exception: `package.json` rewritten by assembly by design name/description; baseline-layer `theme-template/{src,public}` covered same-name T files compared to that layer's own blob; symlinks not content-compared). `apps/demo/` supplies the minimal example overlay and `theme-template/` supplies the assembly baseline; drift from root repository T source is checked by the theme-template drift gate test | PASS · compared=453 mismatch=0 |

> Wall clock not part of the verdict: multiple local runs per item land in **25s–2m13s** (longest was P1 assembly+install+build), verdict always **≤30:00**. Exact numbers from `docs/_reviews/M3-exit/report.md` raw output — single-run seconds aren't the baseline (R-51).

**Timing Metric** (P1/P3 both use a 30-minute criterion, R-51): Always "no `node_modules` narrow environment → install dependencies → build"; do not include time spent in the hot cache directory. Local `pnpm` store is pre-warmed, so install takes only seconds; retest using the same metric on other machines, do not use others' durations as a baseline.

Gate **does not enter** `ci.yml`: The sum of five items is in minutes and requires two clones, making it an exit/release criterion, not a PR-level check (see `pnpm gates:all` for PR gate).

---

## 6. minor upgrade drill (reproduce via §6.4)

M3-8 verified this pipeline with a **real apply**. Every step of the drill is repeatable:

```bash
# 0 · Rollback point (= current release point)
git tag drill/pre-upgrade && git rev-parse --short drill/pre-upgrade

# 1 · Create a synthetic minor: 1 token value + 1 component copy, all on the T side
git switch -c drill/v2.1.0
#   packages/tokens/tokens.json change a token value
node packages/tokens/scripts/build-tokens.mjs          # tokens.css must be reborn (G-T1 byte-for-byte)
#   src/components/Index/HeroMasthead.astro add minor-drill marker in copy
git commit -am "drill: v2.1.0 (1 token + 1 copy, all T-side)"

# 2 · Preview
node scripts/theme-sync.mjs --from drill/pre-upgrade --to drill/v2.1.0 --dry-run

# 3 · Apply (P3 timing metric: clean tree without node_modules)
rm -rf node_modules && time node scripts/theme-sync.mjs --from drill/pre-upgrade --to drill/v2.1.0 --apply

# 4 · Build + gate
time pnpm install --frozen-lockfile && time pnpm build:ci
node scripts/gates/check-tokens.mjs && python3 scripts/gates/perf-budget.py dist

# 5 · Assert overlay unchanged
git diff --stat -- src/config src/content src/data src/assets public/assets/note public/images

# 6 · Copy takes effect
grep -c "minor-drill" dist/index.html

# 7 · Rollback
git reset --hard drill/pre-upgrade && git status --porcelain
```

Actual results (2026-11-05, local Node 22.22.0 / pnpm 12.10.1):

| Step | Results (local 2026-11-05) |
|---|---|
| dry-run | `theme_changed=3 overlay_changed=0 unclassified_changed=0`（`tokens.json` + `tokens.css` + `HeroMasthead.astro`） |
| install | `pnpm install --frozen-lockfile` **2.2s** (store pre-warmed) |
| apply | `applied written=3 removed=0`, wall clock **1.3s** |
| Build | clean clone (0 articles) `dist` **110** HTML, `build:ci` **25.3s** (astro 18.7s) |
| Gate | `check-tokens` 10/10 · `perf-budget` `over=0` · `verify-overlay` `unclassified=0` |
| overlay assertion | `git diff --stat` O side **0 lines**; full diff only 3 T files (4 insertions / 4 deletions) |
| Message | `dist/index.html` matched `minor-drill` 1 time |
| Total wall-clock time | **≈30s** (install + apply + build + gate) ≪ 30:00 |
| Rollback | After `reset --hard drill/pre-upgrade`: `git status --porcelain` 0 lines, `git diff` 0 lines |

> The same criterion re-run in the exit gate (`verify-theme-readiness P3`) three times: 69.8s / 37.6s / 33.5s (`build:ci` 65.2s → 27.7s).
> Variations between runs on the same machine with the same command stem from disk and load (R-51): 4 local runs fall between 25s–2m13s. The criterion is **≤30:00**; we do not narrow the budget due to a single fast run, nor expand it due to a single slow run.

> The drill is performed in an **independent clone** (`git clone --branch drill/pre-upgrade file://<repo>`), not on the main workspace: the main workspace has 89 articles (4 drafts, rendering 85 pages) in `.gitignore`, and any `reset/clean` might cause collateral damage. Clone with 0 articles → builds 110 pages; main workspace with the same command is **748 pages** (476 pages + 272 `/tag/*` stubs, stubs introduced by M3-7). The page count difference stems from content and stubs, not the upgrade.

**Keep drill refs**: `verify-theme-readiness P3` relies on `drill/pre-upgrade` + `drill/v2.1.0` to re-run the same criterion. Deleting them is equivalent to deleting exit evidence (`git tag -d drill/pre-upgrade && git branch -D drill/v2.1.0`).

---

## 7. Known limitations (all include verification commands, no guessing)

### 7.1 supports root path deployment only; sub-paths are not supported

```bash
grep -rc "import.meta.env.BASE_URL" src astro.config.mjs | grep -v ":0"   # No output = 0 locations
grep -rn 'href="/' src --include=*.astro | wc -l                          # 46 locations (retested 2026-11-05)
```

`user.github.io/repo/` Sub-path deployments will inevitably 404 today. To support this, 46 instances of `href="/…"` + 4 CSS `url("/…")` must be migrated to `BASE_URL`, which is M4 (PO decision D-D ①: "M3 only supports root path + documentation").

### 7.2 GitHub Pages lacks 301 redirects and custom headers

`/tag/:tag → /tags/:tag/` on GH Pages must use meta-refresh (sh stub (SEO has weaker semantics than 301); `public/_headers` only applies to Cloudflare Pages. See `docs/deploy-matrix.md` and `node scripts/gates/verify-deploy-artifacts.mjs dist --target <t>` for differences in objectives and assertions.

### 7.3 `CHANGELOG.md` and `site.manifest.json` are O; "release metadata" across version ranges will be flagged as overlay changes

`site.manifest.json` categorizes `CHANGELOG.md` as **O** (§4.1 "site-side release records"), and `verify-overlay.mjs` O3 requires T/O to have no dead rules, so it also serves as a "reserved path." Actual consequences:

```bash
node scripts/theme-sync.mjs --from v2.0.0 --to v2.1.0 --dry-run
# theme_changed=… overlay_changed=2 unclassified_changed=0 → exit 1
#   O  A  CHANGELOG.md
#   O  M  site.manifest.json
```

These are not "upgrades breaking the site," but rather the **release action itself** modifying the O side (adding changelogs, adding manifest rules for new T files). The tool correctly rejects this per contract: `theme-sync` makes no exceptions. Practical conclusions:

- When validating the "upgrade mechanism," use a **pure T range** (`drill/pre-upgrade → drill/v2.1.0` of §6); `overlay_changed` must be 0;
- When upgrading across major versions, **commit** `CHANGELOG.md` / `site.manifest.json` changes separately (`chore(release):`); do not mix them into the same `theme-sync --apply` commit;
- Whether to reclassify `CHANGELOG.md` as T (release records follow the theme; the wording of §3.5 actually supports this) is deferred to the decision log — M3 will not change the contract.

### 7.4 Clean clones lack some images

`.gitignore` still contains some local personal asset directories such as `src/assets/{note,coverimage,…}/`. Articles in `src/content/article/` are tracked in this repository and are the deployment source; a clean clone builds with the committed local articles, while missing ignored personal images are expected to be absent.

### 7.5 OG image fonts are loaded via network

The route factory in `packages/og-image` accepts `fonts` overrides; if not provided, fonts are downloaded per theme configuration. Offline/restricted CI must explicitly provide `fonts` (local path or self-hosted URL), otherwise image generation will fail (failures will error explicitly, not silently fallback).

---

## 8. Troubleshooting

| Symptom | Reason | Fix |
|---|---|---|
| `pnpm: command not found` | PATH does not include nvm/homebrew bin | `export PATH="$HOME/.nvm/versions/node/v22.22.0/bin:$PATH"`; `verify-theme-readiness` will automatically scan nvm as a fallback and error explicitly if not found |
| `git ref does not exist: v2.1.0` | Target tag not created | `git tag v2.1.0 <release commit>`; `git tag -l` checks existing tags |
| `overlay_changed>0` | O-side changes in the range (config/content/data changes, or release metadata, see §7.3) | Split O-side changes into independent commits; run upgrade on T-side only |
| `unclassified_changed>0` | New files not categorized (R-47) | Add `rules`/`overrides` to `site.manifest.json`, then run `verify-overlay` |
| `Refusing to apply: the following T paths have uncommitted changes, commit / stash before upgrade` | Dirty workspace | Commit `git stash` or first commit; tools will not overwrite uncommitted T files |
| `theme.version=… ≠ root package.json version=…` | Versions not in lockstep | Four `package.json` (root + three packages) + `site.manifest.json` changed together |
| P1/P3 Exceeds 30 minutes | Network / font download / cold store | Warm up store with `pnpm install` first, then re-test at fixed scale; record actual numbers in this section, do not relax budget |
| P10 reports 'theme files modified after <tag>' | Modified T files after release | Either roll back those T changes or bump minor and re-tag — this is exactly the 'private fork drift' P10 prevents |

---

## 9. Related command quick reference

```bash
pnpm gates:all                    # PR-level gate bundle (14 rules)
pnpm gates:readiness              # Theme exports five items (P1/P2/P3/P7/P10)
node scripts/theme-sync.mjs --list theme|overlay|exclude
node scripts/create-site.mjs --overlay apps/demo --out /tmp/zcd --build [--install]
node scripts/gates/verify-overlay.mjs --report
node scripts/gates/verify-package-boundary.mjs
bash scripts/deploy-matrix.sh     # Three-target build matrix (GH Pages / Cloudflare / Vercel)
```
