# M5-7b · overlay checklist + demo drift closure (R-47 / R-50)

> Card: `blog2.0/docs/24-m5-plan.md` §M5-7b · depends on M5-7a (`ab6e15f`) · decision: D-0138 · code commit `1b8d309` / report commit `0d24ca7`
> Date: 2026-11-07 · Execution: blog-platform

## 0. Conclusion

Both productization risks shifted from 'rules documented' to 'enforced in code':

| Goal | Criterion | Results |
|---|---|---|
| R-47 `unclassified=0` | `RESULT PASS classified=1141 unclassified=0 theme=723 overlay=302 exclude=116` | ✅ 0 uncategorized / 0 ambiguous |
| R-47 `site.manifest.json` is the only checklist | `theme-sync` / `create-site` both import the gate classifier; O5 reverse-checks three category counts | ✅ single source of truth |
| R-47 checklist changes logged in decision log | Added required `changeLog` (`D-NNNN` + date + description); format error causes O0 to fail | ✅ Enforced by criteria, not just self-discipline |
| R-47 blocks `--force` from passing | CLI only accepts `--report` / `--root <dir>`; other parameters exit 2 | ✅ Parameter surface = capability surface |
| R-50 local and demo CI aligned | Four-step commands match `demo.yml` item by item; CI/local produce identical numbers | ✅ dist 224 files, overlay 10 files all 0 hits |
| R-50 identity string scan = 0 | `check-personalization --mode=dist` (original CI inline grep criteria) | ✅ 0 (`@marxchou/` package names counted separately) |
| R-50 deployment artifact matches current commit | `pages deployment list` source = `1b8d309` = HEAD; online and local `dist` sampled byte-by-byte comparison | ✅ Only difference is build timestamp |
| Acceptance `gates:all` PASS | 9 gates | ✅ |
| Acceptance demo workflow green | run `42259005676` (build + deploy two jobs) | ✅ |
| Acceptance: no production site changes | `deploy.yml` only `workflow_dispatch`; no Deploy run this time (most recent 2026-10-31) | ✅ |

## 1. What changed

| File | Changes | Why |
|---|---|---|
| `site.manifest.json` | Added required `changeLog: [{decision, date, summary}]` (first entry `D-0138`); `$comment` spells out the audit-trail requirement | The checklist is the single source of truth; "changes must be recorded in the decision log" belongs in this file, not only in docs |
| `scripts/gates/verify-overlay.mjs` | ① `loadManifest()` adds `changeLog` criteria (`D-NNNN`, `YYYY-MM-DD`, description ≥8 characters, decision not reused, dates not out of order); ② CLI rejects undefined arguments (`--force` / `--skip` / `--allow-unclassified` → exit 2); ③ O0 prints the latest changeLog entry | ① Turn process rules into executable criteria; ② previously unknown arguments were silently ignored — `--force` changed no behavior yet made people think they had a pass |
| `scripts/check-personalization.mjs` | Added `--mode=dist`: three case-sensitive strings — nickname/abbreviation/personal domain (same criteria as the original `demo.yml` grep); `@marxchou/` package names counted in a separate column; `--mode=dist` must be paired with `--dir` | The identity scan previously existed only as inline shell in the workflow, not reusable locally → this is the root of R-50 "one setup for local, another for CI" |
| `.github/workflows/demo.yml` | The identity scan step now calls `check-personalization.mjs --mode=dist` (dist + `apps/demo`, twice); `paths` adds the script | CI and local share a single command; it triggers only when the criteria script changes, preventing "criteria changed but CI never runs" |
| `apps/demo/README.md` | The local deploy section now mirrors CI step by step in four steps (including two identity scans); numbers in the Known Limitations section updated to retest results; identity strings no longer appear in the explanatory text | The original README lacked the identity scan step; and since the overlay source directory is also scanned, identity strings written in the README would go red |
| `docs/overlay-contract.md` | Count 1046→1141 (T723/O302/X116) + per-directory breakdown of the §2.3 delta; §3 criteria table adds rows for `changeLog` and **CLI**; §5 adds "editing the checklist requires writing changeLog + decision-log at the same time" | The contract doc must stay in sync with the criteria, otherwise it's "documented but never checked" all over again |

Unchanged: `src/**`, `packages/*/src/**` (0 changes), performance/visual budgets, package versions, release pipeline. **Not a single classification rule changed** — the 1141 vs 1046 delta (+95: 86 new files from the M5 period + 9 review artifacts from this card) all falls under existing rules.

## 2. R-47: classification and checklist

`gates:all` (full log `gates-all.log`, count includes the 9 review artifacts committed by this card):

```
RESULT PASS  classified=1141 unclassified=0 theme=723 overlay=302 exclude=116 plan_baseline=998 delta=+143
O0 site.manifest.json self-consistent + version lockstep PASS
    · changeLog 1 entry, latest D-0138 2026-11-07
O1 tracked files fully covered (unclassified=0) PASS
O2 unique ownership (ambiguous=0) PASS
O3 rule liveness (T/O no dead rules) PASS
O4 anchor classification matches declaration (31) PASS
O5 theme-sync --list same scope as gate PASS
O6 classification probes (incl. override / unclassified) PASS
O7 demo overlay fields complete (1) PASS
    · apps/demo files=10 configs=4 articles=1 data=1 → PASS
```

**Evidence of the single checklist** (not "I think so"): `scripts/theme-sync.mjs` and `scripts/create-site.mjs` both import `loadManifest / compileManifest / classifyWith` from `verify-overlay.mjs`, with no second wildcard implementation; O5 further aligns `theme-sync --list theme|overlay|exclude` line counts with gate counts per category (723/302/107) — the moment either side holds its own source of truth, it goes red.

## 3. R-47 negative probes (proving the new criteria actually go red)

Raw output: `negative-probes.txt`.

| Probe | Expected | Measured |
|---|---|---|
| `changeLog: []` | Red | `changeLog 缺失或为空` ✅ |
| Entry missing `date` / `summary` | Red | 2 items ✅ |
| `decision: "D-13"` (not four digits) | Red | `不是 D-NNNN 形式` ✅ |
| Date descending (11-07 followed by 11-01) | Red | `早于上一条 2026-11-07` ✅ |
| Reuse decision | Red | `重复（decision 不可复用）` ✅ |
| `summary: "改"` | Red | `summary 太短` ✅ |
| Valid entries | Green | 0 items ✅ |
| Delete source repo copy `changeLog` + `--root` | O0 red, exit 1 | `缺字段 changeLog` + `changeLog 缺失或为空` ✅ |
| `verify-overlay.mjs --force` | Rejection | `不支持参数：--force` + "no bypass parameter", exit **2** ✅ |
| `verify-overlay.mjs --allow-unclassified` | Rejection | Same as above, exit **2** ✅ |
| `check-personalization --mode=dist` scans site identity string directory | Red | 3 hits (nickname/domain/abbreviation 1 each), exit 1 ✅ |

## 4. R-50: local = CI (same command)

Local run (full `demo-build.log` logs):

```
$ SITE_URL="https://demo.zcblog-v2.pages.dev" \
    node scripts/create-site.mjs --overlay apps/demo --out <scratch>/demo-site --build --install
RESULT PASS  out=…/demo-site html=118 overlay=apps/demo title_hits=13 build=23.9s \
             layers=theme:493/baseline:28/shim:13/overlay:9

$ node scripts/gates/verify-deploy-artifacts.mjs …/dist --target cloudflare \
    --expect-site https://demo.zcblog-v2.pages.dev
RESULT PASS target=cloudflare site=https://demo.zcblog-v2.pages.dev stubs=3/3 fails=0

$ node scripts/check-personalization.mjs --mode=dist --dir=…/dist
RESULT PASS  scanned=224 identity_hits=0 package_identity_lines=2
$ node scripts/check-personalization.mjs --mode=dist --dir=apps/demo
RESULT PASS  scanned=10 identity_hits=0 package_identity_lines=3
```

CI same command, same number (run `42259005676` build job):

```
Assemble demo (real install) RESULT PASS html=118... build=9.6s (Linux faster)
Verify Cloudflare artifacts      RESULT PASS target=cloudflare stubs=3/3 fails=0
Scan identity leaks (dist+overlay) dist:  scanned=224 identity_hits=0 package_identity_lines=2
                                   overlay: scanned=10  identity_hits=0 package_identity_lines=3
```

`--install` is a real `pnpm install --frozen-lockfile` (not a symlink), so "consumer gets theme + overlay and can install/build" is truly verified locally.

## 5. R-50: deploy artifact matches current commit

1. **source commit**: `wrangler pages deployment list` (`pages-deployments.txt`) — latest demo branch deploy `f3c234cb-0037-49e0-8e87-0b834e3cbf6e`, Source `1b8d309` = current HEAD.
   Last deploy before push was `2ba4ea88` / Source `64ad348`; `64ad348..ab6e15f` differences are only `docs/_reviews/**` and `.github/workflows/ci.yml`, neither enter `dist`, so online artifacts then also matched current runtime.
2. **Byte-by-byte comparison**: build locally with same `SITE_URL`, then fetch online from same path (6 files):

| Path | Results |
|---|---|
| `/` `index.html` | 61212 vs 61212 B, 15 B difference, all 4 windows in `og:updated_time` |
| `/article/hello-world/` | 80744 vs 80744 B, 16 B difference, all 4 windows in `article:published_time` / `modified_time` / page "updated at" time |
| `/projects/` | 53882 vs 53882 B, 6 B difference, 1 window in JSON-LD `dateModified` |
| `/tags/` | 49704 vs 49704 B, 24 B difference, all 4 windows in JSON-LD `dateModified` |
| `/rss.xml` | **Byte-by-byte identical** (1766 B) |
| `/sitemap-index.xml` | **Byte-by-byte identical** (259 B) |

Classification script conclusion: `RESULT PASS 时间戳之外差异=0` (`live-vs-local-diff.txt`). Except for fields determined by build time, online and local environments are consistent—no drift from "old artifacts still hanging online."

## 6. CI actual run

Code commit `1b8d309` (criteria change) and report commit `0d24ca7` (`docs/**` only):

| workflow | run | HEAD | Results |
|---|---|---|---|
| Demo site | `42259005676` | `1b8d309` | **success** — both `assemble + build + verify` / `deploy preview (demo branch)` jobs passed, producing deploy `f3c234cb` (source `1b8d309`) |
| CI | `42261057484` | `0d24ca7` | **success** — all four jobs `test` (prettier / type-check / unit) / `gates` (incl. `gates:all`) / `visual (design/atoms · linux baselines)` / `contract` passed |
| Perf | `42261057543` | `0d24ca7` | **success** (M5-7a list p95 24.5KB remains unbroken) |
| A11y PR smoke | `42261057685` | `0d24ca7` | **success** |
| Deploy matrix | `42259005664` | `1b8d309` | Triggered by `apps/**` (build assertions only, no deploy): `vercel` job success; `gh-pages` / `cloudflare` jobs stuck at **`Install system dependencies`** (apt/font download) since 17:09Z, eventually `cancelled`. This step occurs before build and is unrelated to this diff (M5-7a already recorded runner-side apt source jitter); it is not in this card's acceptance scope and produces no deploy. |

Addendum (final HEAD `ad4065b`, still docs-only): CI `42261766754` success, A11y `42261766775` success, Perf `42261766672` success.

`0d24ca7` only adds `docs/_reviews/**` and `docs/overlay-contract.md`, which are not in the demo workflow's `paths`, so there is no second demo run—runtime input is identical to `1b8d309`; the previous green demo represents the current state.

Deploy (production) workflow was not triggered: it only contains `workflow_dispatch`, and the last run was 2026-10-31.

## 7. Boundaries / Not implemented

- **No production site changes**: `deploy.yml` was not triggered; `apps/demo` only deploys to CF Pages `demo` branch.
- **No theme rendering changes**: zero changes to `src/**` and `packages/*/src/**`, visual baseline unaffected.
- **No classification rule changes**: only added `changeLog` fields and CLI parameter constraints; the 1132 increment comes entirely from existing rules hitting new files.
- **Identity string criteria remain the same three strings** (nickname / nickname abbreviation / personal domain), case-sensitive, consistent with M3-6; did not expand to "lowercase domain also counts"—that would flag the `@marxchou/` package name as red, requiring a separate exception for the package name, which is a contract change to be decided separately when needed.
- **Not implemented**: integrating identity scanning into `gates:all`. Reason: it depends on an assembly artifact (`create-site --build`); adding it to static gatekeeping would increase `gates:all` from seconds to minutes. Currently, it is attached to the demo workflow and local four-step process, sharing the same implementation as CI.

## 8. Reproduce

```bash
cd ~/Documents/WebSiteCode/zcblog-v2
node scripts/gates/verify-overlay.mjs --report          # O0–O7 + classification distribution
node scripts/gates/verify-overlay.mjs --force           # Expected exit 2 (no bypass parameters)
npm run gates:all                                       # 9 gates

W=$(mktemp -d)
SITE_URL="https://demo.zcblog-v2.pages.dev" \
  node scripts/create-site.mjs --overlay apps/demo --out "$W/demo" --build --install
node scripts/gates/verify-deploy-artifacts.mjs "$W/demo/dist" --target cloudflare \
  --expect-site "https://demo.zcblog-v2.pages.dev"
node scripts/check-personalization.mjs --mode=dist --dir="$W/demo/dist"
node scripts/check-personalization.mjs --mode=dist --dir=apps/demo
npx wrangler pages deployment list --project-name zcblog-v2 | head -6
```

## 9. Attachments

| File | Content |
|---|---|
| `gates-all.log` | Full output of 9 gates |
| `gates-overlay.txt` | `verify-overlay --report` (incl. classification distribution and Top24 by directory) |
| `negative-probes.txt` | 7 changeLog examples + parameter rejection + temporary root + identity negative cases |
| `demo-build.log` | Full local `create-site --build --install` logs (118 pages) |
| `verify-deploy-artifacts.txt` | Artifact contract A0–A7 |
| `identity-scan.txt` | Two identity scans for dist + overlay |
| `pages-deployments.txt` | CF Pages recent deployment (including source commit) |
| `live-vs-local-diff.txt` | Online vs local byte-by-byte comparison conclusion |
