# content overlay contract (T / O / X)· criteria and upgrade tool

> M3-5 artifact · based on `docs/governance/21-m3-plan.md` §4 (D-0116 range freeze)· gate `node scripts/gates/verify-overlay.mjs --report` · upgrade tool `node scripts/theme-sync.mjs`
>
> Revision (M4-7): add `NOTICE` and the ownership criteria for the three release-chain paths (`.changeset/**`, `docs/release.md`, `.github/workflows/release.yml`); also advance §2's measured count from M3-5's closed 1016 to today's 1046. The criteria script was not changed line‑by‑line—only the list and this document were updated.
>
> Revision (M5-7b): R-47 closure — manifest add `changeLog` (every manifest change must leave one `D-NNNN` record, missing = O0 red); gate CLI rejects all undefined args (`--force` / `--skip` / `--allow-unclassified` don't exist, exit code 2); §2 count advances to 1141. Rules themselves unchanged.
>
> This page is §4.1 "three path types" **executable version**: each path ownership declared by `site.manifest.json`, verified per-file by gate. No "doc written but nobody checks" entries; reverse also holds — every check appearing in scripts is explained here why it exists.

## 1. In one sentence

Theme upgrade only allows changing **T**; **O** is site identity/content/data/assets, not a single byte may move; **X** is build cache and review archives, neither side enters manifest.

The automation criteria for upgrade are two commands, not memorized by people:

```bash
node scripts/gates/verify-overlay.mjs --report   # Each tracked file must fall into one of T/O/X
node scripts/theme-sync.mjs --from v2.0.0 --to <new tag> --dry-run   # overlay_changed must be 0
```

## 2. Three path types

| Category | Meaning | Upgrade behavior | Today's measured file count (`git ls-files` metric) |
|---|---|---|---|
| **T · theme** | Theme code and theme toolchain | `theme-sync --apply` overlay | 1052 |
| **O · overlay** | Site identity / content / data / assets / deployment adaptation | Never touch (tools don't write, gate reports red) | 302 |
| **X · exclude** | Build artifacts, cache, review files, Agent context | No movement, not included in any list | 450 |

Total **1804** = `git ls-files` current total; `unclassified=0`, `ambiguous=0`. These three numbers aren't handwritten: `--report` recounts each time, written into doc is the one at docs-misc-sync closure (`RESULT PASS classified=1804 unclassified=0 theme=1052 overlay=302 exclude=450 plan_baseline=998 delta=+806`). M5-7b closure was 723 / 302 / 116 = 1141. M3-5 closure was 677 / 290 / 49 = 1016, M4-7 was 694 / 299 / 53 = 1046, diffs see §2.1, §2.2, §2.3.

### 2.1 Planned baseline 998 → measured 1016 (delta +18)

§4.1's 998 is the measured value at **planned freeze**. After that, each of the four cards added a T file, none deleted:

| Source card | New tracked files |
|---|---|
| M3-1 | `docs/package-boundary.md`、`scripts/gates/verify-package-boundary.mjs` |
| M3-2 | `packages/tokens/{package.json,tokens.json,tokens.css}` (`variables.css`/`build-tokens.mjs` are renames, not counted as new) |
| M3-3a/3b | `packages/ui/{package.json,src/index.ts,src/Badge.astro,src/Button.astro}` |
| M3-4 | `packages/og-image/{package.json,src/index.ts,src/route.ts,src/types.ts}`、`scripts/gates/verify-og.mjs` |
| M3-5 | `site.manifest.json`（O）、`scripts/theme-sync.mjs`、`scripts/gates/verify-overlay.mjs`、`docs/overlay-contract.md`（T） |

Measured on HEAD at M3-5 start (`e857860`): `git diff --name-status --diff-filter=A c2d894a^ e857860 | wc -l` = **14** (`--diff-filter=D` = 0), 998 + 14 = 1012 exact match; plus M3-5's 4 new files = **1016**. Gate prints both numbers together (`plan_baseline=998 delta=+18`), delta only changes due to **new tracked files** — that moment is exactly when contract needs re-confirmation.

### 2.2 30 more grew after M3-5 (1016 → 1046)

Both are "add‑only": `git diff --name-status --diff-filter=A c13c321 10cf92b` = **30 new, 0 deleted, 0 renamed** (the same command replaced by `e857860` starts at 34 because the 18 of M3-1..M3-5 are already in 1016). Split by card:

| Source card | New tracked files | Count |
|---|---|---|
| M3-6 | `apps/demo/**`（10）、`scripts/create-site.mjs` | 11 |
| M3-7 | `.github/workflows/deploy-matrix.yml`、`docs/deploy-matrix.md`、`public/_redirects`、`scripts/deploy-matrix.sh`、`scripts/gates/verify-deploy-artifacts.mjs` | 5 |
| M3-8 | `CHANGELOG.md`、`docs/upgrade.md`、`scripts/gates/verify-theme-readiness.mjs`、`docs/_reviews/M3-exit/report.md` | 4 |
| M4-1 | `NOTICE`、`packages/{tokens,ui,og-image}/{LICENSE,NOTICE,README.md}`（3×3）、`docs/_reviews/M4-1/report.md` | 11 |
| M4-2 / M4-3 | `docs/_reviews/M4-2/report.md`、`docs/_reviews/M4-3/report.md` | 2 |
| Total (since 1016) | | **30** |

Of these 30, **29 were already categorized**; only the root `NOTICE` missed the T rule (`LICENSE` is in the rule, `NOTICE` is not), so `gates:all` from `d2abf72` (M4-1) onward stayed red on the O1 line—M4-4 surfaced it during the release chain gate, M4-7 fixed it (see §4, §6 line 4).

### 2.3 M5 series grew another 95 (1046 → 1141)

`git diff --name-status --diff-filter=A 10cf92b..ab6e15f` = **86 new, 0 deleted**, all fell into **existing** rules, no new rule added (this is evidence that 'rules converged'):

| Source | New tracked files | Count |
|---|---|---|
| `docs/_reviews/**` (M4-5..M5-7a card reports and data) | X | 54 |
| `scripts/release/**` (M4-4/M5-3/M5-5/M5-6 release chain scripts) | T `scripts/**` | 12 |
| `packages/ui/**`（5）、`packages/og-image/**`（4）、`packages/tokens/**`（2） | T `packages/**` | 11 |
| `apps/demo/**` (M5-6 rebuild demo site) | O `apps/demo/**` | 3 |
| `.github/workflows/**` (deploy-matrix, release related) | T | 2 |
| `.changeset/**` | T `reserved` → hit | 2 |
| `docs/release.md` (T `reserved` → hit), `docs/npm-consumer.md` (T `rules`) | T | 2 |
| Total | | **86** |

1046 + 86 = 1132; M5-7b itself adds 9 more `docs/_reviews/M5-7b/**` (X) → **1141**, matching gate measurement; delta relative to planned baseline 998 is **+143**.

## 3. Decision table (`scripts/gates/verify-overlay.mjs`)

| # | Criterion | Hit consequence | How to change |
|---|---|---|---|
| **O0** | `site.manifest.json` is parseable; `manifestVersion=1`; `theme` / `planBaseline` / `classes` / `overrides` / `anchors` / `changeLog` are all aligned; `theme.version` with root `package.json`'s `version`, `theme.package` and `name` are lockstep; `overrides` no duplicate/invalid class; `changeLog` each entry is `D-NNNN` + `YYYY-MM-DD` + description (decision not duplicate, date not reversed) | FAIL | Update the list; version bumps together with the theme (M3-1's W0 is already managing three packages lockstep); each list update adds a changeLog entry |
| **O1** | Each file in `git ls-files -z` matches exactly one class → `unclassified=0` | FAIL | See §5: first determine ownership, then add a line to `classes.*.rules`, do not default insert into T. |
| **O2** | The same path must not match both T/O/X and `ambiguous=0` simultaneously (`overrides` precise path takes precedence, valid). | FAIL | Tighten rules (example: `src/data/**` collides with `src/data/i18n/**`, so split into `src/data/*.json` + `entities` + `adapters`). |
| **O3** | Each `rules` of T/O must match at least one tracked file (hard rule = contract drift); `reserved` allows zero matches. | FAIL (only `rules`). | If a path disappears, delete the rule; if a path appears, write it into `reserved`. |
| **O4** | `anchors` exists individually and its classification matches the declaration; T/O/X must have representative paths on all three sides. | FAIL | Add anchor points (anchor points are samples where the contract is not written as empty talk). |
| **O5** | The line count of `theme-sync --list theme\|overlay\|exclude` exactly matches the gate count | FAIL | Indicates the tool and the gate each have a copy of the truth—direct cause of R-47. The tool must continue to import the gate's classifier. |
| **O6** | Seven synthetic probes (T / O / override / X / build directory / uncategorized) land in the expected class. | FAIL | The classifier itself is broken; fix the classifier first. |
| **CLI** | Accept only `--report` / `--root <dir>`; any other argument (including `--force`, `--skip`, `--allow-unclassified`) → print "no bypass parameter" and **exit 2**. | The command fails immediately. | Do not add a bypass switch: `unclassified>0` is the rule addition (R-47). |

Summary row fixed to `RESULT PASS  classified=<N> unclassified=0 theme=… overlay=… exclude=… plan_baseline=998 delta=+D`, `RESULT FAIL …` on FAIL, exit code 1.

> Why write 'no `--force`' as a criterion: the real risk of R-47 is not that the gate will miss a decision, but that someone in a hurry to merge branches turns off the criterion.
> Gate originally silently ignored unknown parameters—`--force` does not change this behavior, but will make people **think** they have obtained a pass;
> Now undefined parameters always exit 2; the parameter surface equals the capability surface.

## 4. Decision rules (each can be asked 'on what basis?').

**Overall principle: code belongs to theme (T), data and identity belong to site (O).** §4.2 has already been measured with the same ruler at the data layer: `src/data/adapters/*.ts` defines shape and empty state, `src/data/*.json` is site data—shape is code, value is data. Applying this principle at the directory level results in each row of the table below.

| Path | Category | Reason |
|---|---|---|
| `src/components/**`、`layouts`、`pages`、`styles`、`utils`、`scripts`、`integrations`、`remark-plugin`、`rehype-plugin`、`schemas`、`types` | T | §4.1 Original text enumeration |
| `src/config/index.ts` | T | §1 Table annotated: only `index.ts` in `src/config/` is theme glue, the other 4 are site values |
| `src/config/{site,feature,ui,services}.ts` | O | §4.1 Original text; §4.3 the first line the user wants to change |
| `src/content/**` (today 3 legal pages) | O | §4.1 Original text. The directory tree of §4.4 writes legal pages as T 'theme default page'; when two conflicts occur **use §4.1/§4.3 as the basis** (card discipline: categorized by §4.1). To change to T must first change §4.1 and rerun gate |
| `src/data/*.json`、`entities/**`、`adapters/**` | O | §4.1 Original text (23). Except `i18n/` |
| `src/data/i18n/**` (10 dictionaries) | T | §4.1 Original: dictionary belongs to theme (i18n is a theme capability, site only opens an overlay when it overrides translations) |
| `src/assets/**`（52） | O | §4.1 Original (includes `logo.svg`, `404.svg`, `qr/*` theme defaults still belong to site, because site will replace them) |
| `public/assets/note/**`（192）、`public/images/**`（10）、`public/cover.png`、`public/a9c7….txt` | O | §4.1 Original (site images and site verification files) |
| `public/fonts/**`、`favicon.*`、`logo.webp`、`assets/rss/**` | T | §4.1 Original |
| `scripts/**` (including `gates/`, `fetch-*.mjs`, `postbuild/`) | T | §4.1 only named `scripts/gates/**`, but fetch/postbuild is **code**: site values are read from `src/config` and `.env`, artifacts (`src/data/*.json`, icon) land in O. Classify as T under "code T / data O". See §6 pending confirmation item 1. |
| `.github/workflows/{ci,perf,a11y-pr,a11y-nightly,friend-link,deploy-matrix}.yml`、`friend-link.mjs`、`ISSUE_TEMPLATE/friend-link.yml` | T | §4.1 "`.github/workflows/**` (excluding site‑specific)". Friend‑link automation is a theme feature (listed under "optional capabilities" in the README), not a publish configuration for any particular site. |
| `.github/workflows/release.yml` | T | The publish chain is defined in the contract: it is a positive example of "`.github/workflows/**` (excluding site‑specific)". It contains **no line** of site identity (no CF Pages project name, no site domain), only performs three‑package tag consistency check → preflight → `changeset publish`. Switching sites with the same theme requires no changes to this file; modifying it does not alter any site's publish target. Compare `deploy.yml` (O): that file hard‑codes where this repository publishes. |
| `.github/workflows/deploy.yml` | O | The only "site-exclusive" workflow: it hardcodes this repo's publish targets (CF Pages project / GitHub Pages) and builds from this repo's local articles |
| `vercel.json`、`public/_headers` | O | §4.2 "Deploy" row: platform config belongs to site adaptation layer (`deploy/<platform>/` counterpart). M3-7 adding `public/_redirects` likewise goes to O (already in `reserved`) |
| `packages/**`（34） | T | §4.1 original; pkg-internal boundaries separately governed by M3-1 B1–B4 |
| `e2e/**`（398） | T | §4.1 Original |
| `theme-template/**` | T | Assembly overlay baseline distributed with the theme; counts printed by `verify-overlay --report`; root T source remains the sole source of truth |
| `docs/{DESIGN.md,component-inventory.json,surface-token-baseline.json}` | T | §4.1 Original |
| `docs/package-boundary.md`、`docs/overlay-contract.md` | T | Theme's criteria doc, distributed with theme |
| `docs/release.md` | T | Same class as above: it's the three-pkg release chain criteria doc (preflight gates, four-layer rollback, credential requirements), upgrades with `scripts/release/**` when theme upgrades. It does **not** describe any single site's publish targets — site's own deploy in `docs/deploy-matrix.md` (also T, because it records matrix capability) and `deploy.yml` (O) |
| `.changeset/**` (`config.json`, `README.md`, future changeset entries) | T | It declares not site data but **three-pkg version mechanism**: `fixed` group locks tokens/ui/og-image to same version, `privatePackages.version=true` lets private also version. These three pkgs are theme body; when site switches theme version next week it uses this machinery, not build its own. Using dir glob instead of listing two files because `pnpm changeset` every recommendation written adds a `.changeset/<name>.md` — listing by file would miss-judge the moment next changeset appears |
| `docs/_reviews/**`（429） | X | Card discipline and §4.1 original: project evidence, not distributed with theme |
| `docs/governance/**` | X | Governance-repository archive documents (decision records, plans, review md); archived with the repository, not distributed with the theme |
| `.claude/**`（14） | X | Agent context (PRODUCT/DESIGN summary), neither theme code nor site identity |
| Root `package.json` / `pnpm-lock.yaml` / `pnpm-workspace.yaml` / `astro.config.mjs` / `tsconfig.json` / `playwright.config.ts` / `vitest.config.ts` / `.npmrc` / `.prettierrc.mjs` / `.prettierignore` / `.editorconfig` / `.gitignore` / `.env.example` / `README.md` / `CONTRIBUTING.md` / `LICENSE` / `NOTICE` | T | §4.4 dir tree lists them on theme side (`package.json`'s `name`/`version` covered by overlay, see §7) |
| Root `NOTICE` (M4-7 judgment: **T**, not O) | T | Three reasons, strongest first: ① **It's theme's legal material, not site's** — content says "Dogeared theme and companion pkgs" MIT license, Shirone mechanism attribution, `astro`/`satori`/`sharp` three deps' licenses, not a word about site owner's articles/images ownership; ② **It's byte-for-byte identical to pkg-internal copies** (`shasum -a 256`: root `NOTICE` and `packages/{tokens,ui,og-image}/NOTICE` are both `9ad03bd5f8aa9190…`, three pkgs' `files` allowlists all list `NOTICE`) — if root judged O, theme upgrade updates pkg copies with T, root stays, two legal texts diverge; ③ It pairs with `LICENSE`, while `LICENSE` already T (prev line). Reverse cost: judging O means "site can edit this declaration" — but site has no right to edit theme's third-party attribution |
| `site.manifest.json` | O | Site's own manifest (declares which theme version this site follows). Tool does **not** author it, see §7 |
| Build/cache dirs `dist/`, `node_modules/`, `.astro/`, `.vite-cache/`, `playwright-report/`, `test-results/`, `.git/` | X | §4.1 original; they were never in `git ls-files`, written as `reserved` for doc completeness |

### Repository ownership

The root repository T files are the sole source of truth for theme source. The following locations have fixed roles:

| Location | Class | Role | Boundary |
|---|---|---|---|
| Root repository | T | Theme source and toolchain | Sole source of truth for theme code, configuration glue, i18n dictionaries, packages, and tooling |
| `theme-template/` | T | Public export and assembly overlay baseline | Four O-class placeholder config files, placeholder data/content/assets/public, and distribution docs, screenshots, and workflow templates; excludes the T-layer `src/config/{index,radio,radio-flags}.ts` files, `src/data/i18n/**`, and `package.json` |
| `apps/demo/` | O | Minimal example overlay | Used by `demo.yml`, `create-site --overlay apps/demo`, and `verify-theme-readiness` P1/P10 |
| Public repository `smart-chou/dogeared` | Generated output | Public distribution | Generated only by `scripts/export-public.mjs`; manual edits are prohibited |

`theme-template/`, `apps/demo/`, and the public repository are distributed, example, or generated layers derived from the root repository T source. None of these three locations serves as a second source of truth for theme source. Drift in the baseline and example overlay from the root repository is blocked by the theme-template drift gate test.

## 5. Actions when adding/removing paths

1. Run `node scripts/gates/verify-overlay.mjs`. New files are reported by `O1` as unclassified (**by design**: R-47 forbids defaulting into T).
2. Determine ownership based on §4 principles:
   - Theme code / Theme toolchain → T; Site values, site content, site assets, platform config → O; Build cache, review archives → X.
   - If uncertain, **stop and ask**; do not write it into T. Misclassifying T results in silent overwriting of site files during upgrades.
3. Add to `site.manifest.json`'s `classes.<T|O|X>.rules`. For paths that appear in the future, writing `rules` will trigger an O3 error (hard rule); use `reserved` in those cases.
   - **"On disk but not yet committed" = future appearance**: The gate's source of truth is `git ls-files`. Files existing in the working tree but not in the index will trigger a hard rule error if written as `rules`. The M4-4 release chain hits this (`.changeset/**`, `docs/release.md`, `release.yml` are on disk but committed per git boundary) → M4-7 writes them into `T.reserved`. Currently `classified` does not contain them, but they automatically enter T after commit (classification results are identical to what is written in `rules`, with the only difference being O3's active warning). After commit, you can move them from `reserved` to `rules`; they won't trigger an error even if not promoted.
   - **Use globs for directories with many files; do not list files individually**: This error occurs when `LICENSE` is written but `NOTICE` is omitted (existing red light in M4-1). Similarly, if `.changeset/**` lists `config.json`+`README.md` individually, `pnpm changeset` will immediately miss the judgment when writing the next item.
4. Exact path beats glob: `src/styles/site.css` (§4.2 only stylesheet file site may add) written in `overrides` as O, otherwise `src/styles/**` would judge it T.
5. **Every change to `site.manifest.json` requires two simultaneous actions** (otherwise O0 error / review rejection):
   - Append `{decision, date, summary}` to the end of `changeLog`, with `decision` pointing to `docs/governance/decision-log.md`'s `D-NNNN`;
   - Record the decision in `docs/governance/decision-log.md` (why it was changed, what was changed, and which counts were affected).
   Adding rules without a decision leaves no trace of the list change, causing `changeLog` to flag it as a missing item.
6. Rerun the gate + `node scripts/theme-sync.mjs --list theme` self-check.

## 6. 5 judgments requiring PO confirmation (not default values, but items written in the list after judgment):

| # | Decision | Current fetch | Impact if changed to the other side |
|---|---|---|---|
| 1 | Root `scripts/**` (fetch-*, postbuild, pagefind, verify-*) belongs to T | T (code belongs to theme, data belongs to O) | If O is changed, theme fetch bug fixes will never reach the site; if T is changed, ensure scripts do not hard-code site identity (already managed by `check-personalization`) |
| 2 | `public/_headers`, `vercel.json` belong to O | O (deployment adaptation belongs to site) | If T is changed, theme upgrades will alter site cache/redirect strategies, causing M3-7's three-target matrix to conflict |
| 3 | `src/content/pages/*` (3 legal pages) belongs to O | O（§4.1/§4.3） | If T is changed, §4.4's "theme default legal pages" will hold, but site-modified legal copy will be overwritten during upgrade |
| 4 | Root `NOTICE` belongs to T (new judgment in M4-7) | T (theme legal materials, same scale as `LICENSE`; byte-for-byte identical to the three copies in the package) | Change to O then upgrade leaves root file static, pkg copies update with T → two legal texts diverge; also admits "site can edit theme's third-party attribution" |
| 5 | Release chain (`.changeset/**`, `docs/release.md`, `release.yml`) goes to T (M4-7 new judgment) | T (three-pkg version mechanism and release criteria belong to theme engineering; contains no site identity) | Changing O means theme upgrades require a manual decision on "whether to follow the release chain"; `theme-sync` would also record `release.yml` changes as overlay violations, yet it differs from `deploy.yml` (true O) — one ships three packages, the other ships this site. |

## 7. `theme-sync` usage and semantics

```bash
# Preview: which files change in the range, and how many per T/O (P3 is the command that judges upgradability)
node scripts/theme-sync.mjs --from v2.0.0 --to HEAD --dry-run
# With demo site overlay directory: the entire tree counts as O (ignore manifest rules)
node scripts/theme-sync.mjs --from v2.0.0 --to drill/v2.1.0 --dry-run --overlay apps/demo
# Apply: only cover T paths; reject if T paths have uncommitted changes
node scripts/theme-sync.mjs --from v2.0.0 --to v2.1.0 --apply
# For P10: list all paths of a given kind
git diff --name-only v2.1.0..HEAD -- $(node scripts/theme-sync.mjs --list theme)   # Expect 0 lines
```

| Behavior | Criterion |
|---|---|
| `overlay_changed>0` | Exit code 1. O-side changes appeared in the range → not a pure theme upgrade |
| `unclassified_changed>0` | Exit code 1. Manifest missing rule (R-47); add rule first, no bypass flag |
| `--apply` write scope | Write only T; for each target path first check `git status --porcelain`, and if there are uncommitted changes reject the whole operation. |
| `--apply` and the manifest | The tool **does not** modify `site.manifest.json` (it belongs to O). Advancement of `theme.ref` is confirmed by a person after reviewing the diff. |
| `--from` default | Use `site.manifest.json`'s `theme.ref` |
| git ref does not exist | Exit with code 2 and print available tags and the baseline command |

P3 (cross‑minor upgrade overlay side with 0 file changes) and P10 (theme files and tag are byte‑for‑byte identical) both reside on the same path: `--list theme` provides the path, `git diff` provides the conclusion, `overlay_changed` provides the count.

## 8. Rollback

```bash
git reset --hard <commit before M3-5>
git clean -fd site.manifest.json docs/overlay-contract.md scripts/theme-sync.mjs scripts/gates/verify-overlay.mjs
git tag -d v2.0.0          # Only needed when M3-5 has a baseline tag
```

Gate and tool are **read‑only** scripts (no disk writes outside `--apply`), and rollback does not involve data migration.
