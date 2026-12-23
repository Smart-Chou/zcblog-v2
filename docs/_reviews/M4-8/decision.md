# Whether M4-8 · `@marxchou/dogeared-ui` is released in M4 — decision log

- Card: `t_28292288` (M4-8) · Decision No. **D-0120** · Pre-requisite M4-5 = `t_b89c4ce9` (third-party clean install PASS)
- Date: 2026-11-06 03:44 CST · Baseline commit `fd6d76e` (HEAD at census; other in-flight card commits during period)
- Environment: macOS 15.7.7 · node `v26.0.0` · npm `11.12.1` · python3 3.14.9
- Plan basis: `blog2.0/docs/23-m4-plan.md` §1 "Do not release `ui` in this phase (unless a second real consumer appears)", §3 M4-F, §5 M4-6

## 0. Conclusion (upfront)

**M4 does not release `@marxchou/dogeared-ui`.** `private: true` remains unchanged; site continues to reference via workspace relative paths / symlinks; M4 initial release only publishes `tokens` + `og-image` two packages.

Criteria check item by item (plan M4-F "release after second real site references Badge/Button"):

| Criterion | Measured | Satisfied? |
| ---- | ---- | -------- |
| Real site in repo references by **package name** | `src/**` / `apps/**` / `theme-template/**` hit **0** | ❌ |
| Second site outside repo references by **package name** | 15 sibling repos on same machine hit **0** | ❌ |
| Second site uses same pair of primitives via **copy** | Only `~/Documents/WebSiteCode/dogeared` (frozen same-theme snapshot, not independent site, see §3.2) | ❌ |
| Demo site passes "package mode" | `apps/demo` is a **theme-less overlay**, cannot import primitive packages; consuming via "install package" = 0 | ❌ |
| Package in registry (only then can external consume) | `npm view` both packages **404** | ❌ |

All five unsatisfied → per plan record "M4 ui not released for now", do not open M4-7 release card, do not publish.

> Directory spec note: card body requires writing `docs/_reviews/M4-6/decision.md`, but `docs/_reviews/M4-6/` already occupied by `t_20a7ac2a` (package artifact fix, report.md 22.7 kB) — writing would overwrite each other. This card placed at `docs/_reviews/M4-8/` per card number, card number aligns with directory name.

## 1. Reference census (reproducible)

Census script `docs/_reviews/M4-8/census.py` (pure stdlib, read-only traversal; skips `node_modules`/`dist`/`.astro`/`test-results`/`.git`), output `evidence.json`.

### 1.1 Package name spec `@marxchou/dogeared-ui`

```console
$ python3 docs/_reviews/M4-8/census.py
HEAD fd6d76e
scoped name hits: 26 -> {'docs': 2, 'package_self': 1, 'release_infra': 5, 'review_evidence': 18}
legacy 'zcblog-ui' hits: 0
site_runtime (src/ apps/ theme-template/) scoped-name refs: 0
primitive relative refs: 18 (site_runtime=12)
external repos referencing name: 0
registry probe: {'exit': 1, ...}
wrote .../docs/_reviews/M4-8/evidence.json
```

26 hits categorized (`evidence.json` → `scoped_name_hits`):

| Category | Count | File | Nature |
| ---- | ---- | ---- | ---- |
| `package_self` | 1 | `packages/ui/package.json:2` | Package self-declaration `name` |
| `release_infra` | 5 | `.changeset/config.json` (fixed group), `scripts/gates/verify-package-boundary.mjs`×2, `scripts/release/verify-changeset-loop.mjs`×2 | Release/gate infrastructure |
| `docs` | 2 | `docs/package-boundary.md:12`、`docs/release.md:3` | Documentation narrative |
| `review_evidence` | 18 | `docs/_reviews/M4-1|M4-4|M4-5|M4-6/**` | Historical card evidence and fixtures (including M4-5 tarball install trial) |
| **`site_runtime`** | **0** | — | **No site code imports by package name** |

Note: Planned §5 old acceptance commands used old package name `zcblog-ui`, same-caliber rerun = **0 hits** (D-0119 rename cleaned up old names).

### 1.2 Actual primitive references (by file path, not package name)

Site side is not 'install package', but `src/components/UI/Badge.astro` and `Button.astro` two **git symlinks** pointing to `packages/ui/src/` (`ls -la` measured → `../../../packages/ui/src/Badge.astro`), so package name count is 0, but primitives are indeed used. 18 path-level hits:

| File | Line | Nature of content |
| ---- | -- | -------- |
| `src/components/UI/ServiceCard.astro` | 3 | **Real import** `Badge from "../../../packages/ui/src/Badge.astro"` |
| `src/pages/500.astro` | 3 | **Real import** `Button from "../../packages/ui/src/Button.astro"` |
| `src/pages/design/components/badge.astro` | 13 | **Real import** `Badge from "~/components/UI/Badge.astro"` (docs site demo page) |
| `src/pages/design/components/ui-button.astro` | 13 | **Real import** `Button from "~/components/UI/Button.astro"` (docs site demo page) |
| `src/pages/design/_docs/data/components/{badge,ui-button}.json` | 7,8 ×2 | `spec`/`source` strings in docs data |
| `src/pages/design/components/{badge,ui-button}.astro` | 5–7 ×2 | Comment notes 'site side is symlink' |
| `CHANGELOG.md` / `site.manifest.json` / `docs/surface-token-baseline.json` / `docs/component-inventory.json` | — | Record metadata |

That is: **4 real runtime imports, all belong to 'this site'** (2 product pages + 2 same-repo docs pages), no second site.

### 1.3 Outside repo and registry

```console
$ grep -rn "dogeared-ui" --include="*.json" --include="*.md" --include="*.astro" --include="*.ts" \
    --include="*.mjs" --include="*.js" ~/Documents/WebSiteCode | grep -v "^.*/zcblog-v2/" | grep -v node_modules
(0 lines)

$ npm view @marxchou/dogeared-ui version
npm error 404  The requested resource '@marxchou/dogeared-ui@*' could not be found or you do not have permission to access it.
$ npm view @marxchou/dogeared-tokens version
npm error 404  ...
```

15 sibling repos on same machine (`zcblog`, `zcblog-articles`, `zcblog-content-v2`, `dogeared`, `homepage`, `flare-stack-blog`...) **zero references by package name**. Registry two packages 404 → no external consumer could have already consumed (meaning 'publish' is not unlocking any existing consumers, but purely adding a product no one installs).

## 2. Three 'suspected second consumers' eliminated one by one

### 2.1 `apps/demo` — example overlay, not a consumer

```
apps/demo/README.md
apps/demo/src/config/{site,feature,ui,services}.ts
apps/demo/src/content/article/hello-world.md
apps/demo/src/data/typewriter.json
```

7 files, **no theme code at all** (no components/pages/layouts), assembly method is `node scripts/create-site.mjs --overlay apps/demo --out /tmp/zcd --build`. Its references to `@marxchou/dogeared-ui` = **0**: overlay is just site identity + content + data, primitives imported by theme-side code, assembled result is still **the same theme**. `13-package-boundaries.md` §12 claim 'wait for demo site to run package mode' does not hold in today's fact — demo site doesn't even have package mode entry.

### 2.2 `~/Documents/WebSiteCode/dogeared` — frozen vendored copy, not independent site

This is the only other directory on same machine with 'full theme code + actually uses Badge/Button', but:

| Fact | Measured |
| ---- | ---- |
| Identity | `package.json`: `name=dogeared`, `version=1.0.0`, `private:true`; `src/config/site.ts` title still template default `Dogeared` + url 'replace with real domain after deploy' |
| Version control | **No `.git`**, no remote (`git remote -v` is empty) |
| Freeze point | `src/`, `dist/`, `node_modules/` all mtime **2026-10-09 00:15–00:16**; `dist/` is the 10-09 build |
| Consumption method | Copies: `src/components/UI/Badge.astro`, `Button.astro` (3 imports: `ServiceCard`, `TagsIndexContent`, `500`), **referenced by package name 0** |
| Consistency with primitives | Badge `sha256 d828fa56…` **byte-for-byte identical to `packages/ui/src/Badge.astro`**; Button `sha256 a7eb5405…` **≠** package-internal `a74ebfb5…` |

The difference in Button is the accessibility fix for M2-13a (`color: #fff` → `var(--color-on-accent)`). In other words, this copy **is already lagging behind the main line**: it is a working snapshot before the M3 refactor, not a live second site. It needs to be 'merged back to the theme repo', not 'install npm package' for release'; ui provides no help for it.

### 2.3 Same-repo doc site `/design/components/*` — doc reference

`badge.astro` / `ui-button.astro` two demo pages import this site's symlinks, same nature as §1.2, classified as 'doc reference'.

## 3. Whether ui's current public surface is sufficient for independent release

**Mechanical threshold: already met.** M4-5 verified via tarball in empty Astro project: installs (5,342 B / 15.2 kB unpacked / 11 files), `exports` all five entrypoints resolve, Astro page renders Badge×3 + Button×2, bare Node cannot import (documented as known limitation in README and package tests).

**Semantic threshold: thin; releasing now would be technical debt.** Item by item:

| dimension | Current | Impact |
| ---- | ---- | ---- |
| Primitive count | 2: `Badge` (6 variant × 3 size), `Button` (2 variant, only `<a>` output, no `<button>`/`type`/`disabled`) | A package with only 2 components leaves almost no room for semantic version evolution; Button's API gaps would require breaking changes once used |
| Entry points | `.` barrel + `./Badge.astro` + `./Button.astro` + `./package.json`; `dist/index.js` 415 B, only re-exports and target remains `.astro` | Usable only in Astro/Vite (bare Node guaranteed to fail, documented + test-locked) |
| Package-level CHANGELOG | **None** (`packages/*/CHANGELOG.md` entirely absent, only repo root `CHANGELOG.md`) | Public package consumers expect per-package changelog |
| README status | Header description `Status: private, not published yet.`, install example uses `@<npm-scope>` placeholder (B2 boundary prohibits writing org identity into package files) | Must backfill scope and remove 'unreleased' section before release |
| Testing | `packages/ui/test/smoke.test.mjs` 29 assertions | Sufficient |
| Dependency direction | peer `astro` optional, zero runtime dependencies | Healthy |

Conclusion in one sentence: **"Releaseable, but shouldn't be released now"** — the mechanical pipeline is proven viable in M4-5; the issue is lack of consumers, not capability. Releasing a 2-component package with zero installs is a proactive commitment to support a matrix (Astro version, semver, issue triage) with zero ROI.

## 4. Side effects of decision (tested, must be documented in subsequent cards)

"Keep ui as `private:true`" is not zero-cost. In the `/tmp` replica, converting `tokens` and `og-image` to `private:false` while keeping `ui` unchanged will trigger the release gate:

```console
$ bash docs/_reviews/M4-8/probe-private-gate.sh
[PASS] P1 @marxchou/dogeared-tokens private:false, publishable
[FAIL] P1 @marxchou/dogeared-ui still private:true, publish prohibited
[PASS] P1 @marxchou/dogeared-og-image private:false, publishable
[FAIL] P5 changeset publish-plan is empty...
RELEASE_SUMMARY {...,"ok":false,"counts":{"PASS":32,"FAIL":2,...},"mode":"publish",...}
```

- **P1 is a global gate, not a "current release list" gate**: `scripts/release/preflight.mjs` evaluates `private` for each of the three `loadPackages()` packages individually and publish mode always hard-fails. Consequently, the decision to "release only two packages and keep ui private" will **block the release workflow at preflight during tokens/og-image's first release** (where `release.yml`'s preflight is binary).
- The FAIL in P5 is a product of this probe (the replica lacks changesets, so the plan is naturally empty); **it is not the conclusion of this card**. It only demonstrates that the design "empty plans hard-fail" is working.
- **Keeping ui private does not pollute the release plan** (confirmed via source code, not documentation): In `node_modules/.pnpm/@changesets+cli@3.0.3/.../getPublishPlan.mjs:606`, `packages.filter((pkg) => !pkg.packageJson.private && !shouldSkipPackage(pkg, options))` filters out private packages when fetching the unpublished list; `shouldSkipPackage` of `@changesets/should-skip-package@1.0.0` directly skips `private && !allowPrivatePackages`, and `privatePackages.tag=false` does not even create a tag. Thus, "releasing only two packages" is inherently valid for changesets; **the only blocker is P1's preflight**.
- Subsequent cards have been opened (see §6) to fix the gate criteria for `blog-platform`; **no code changes will be made in this card**.
- Two additional facts that require no action: ① The `fixed` group in `.changeset/config.json` includes ui, and `privatePackages.version=true` → ui will follow lockstep versioning but will never publish (changesets skips private), which is expected behavior; ② Therefore, when ui is first released, there will be a perceived "version gap" in the registry (repo 2.1.0→2.3.0, but registry only shows one version). This must be documented in the release card, not treated as a defect.

## 5. Conditions for reversal (hard threshold)

Open a M4-7 release card (separate publish card, not merged into this card) only if **any** of the following occur:

1. A second independent Astro site installs the package by name (`npm i <tarball|registry>`) and builds successfully — requires real dependencies in `package.json` + Badge/Button markup appearing in that site's artifacts;
2. `apps/demo` upgrades to "real installed package" mode (explicit `dependencies` in `create-site.mjs --install` + overlay), and builds still PASS after installation;
3. `~/Documents/WebSiteCode/dogeared`-type replicas are revived and switched to package references (instead of vendored copies).

Counter-examples do not count: documentation demos, M4-x fixtures/probes, or copying `packages/ui/src` to other directories.

## 6. Subsequent cards

| Card | Content | assignee |
| -- | ---- | -------- |
| `t_49fc208e`（M4-10） | Converge `preflight --mode=publish`'s P1 private gate to the "release list": ensure ui being private does not cause hard failure; sync negative assertions for `verify-guards.mjs` G4; add a positive test case for "two-package reversal + ui private → P1 PASS / publish-plan contains only two packages" | blog-platform |

## 7. Boundaries and omissions

- **No publish**: Registry remained read-only throughout (only `npm view` probe, 404); no dist-tags created.
- **No package code changes**: `packages/**` was untouched; `private:true` remains unchanged. All reversal experiments were performed in the `/tmp/m4-8-preflight` replica and cleaned up.
- **No commit / No push**: Repository changes only include the addition of `docs/_reviews/M4-8/` (`decision.md`, `evidence.json`, `census.py`, `probe-private-gate.sh`).
- **No production impact**, no CI impact, no changes to `site.manifest.json`.
- Not done: real registry install path verification (impossible, package not published); repro on cross-machine/CI runner.

## 8. Repro method

```bash
cd /Users/chowcong/Documents/WebSiteCode/zcblog-v2
python3 docs/_reviews/M4-8/census.py        # Reference census → evidence.json
bash docs/_reviews/M4-8/probe-private-gate.sh   # Publish gate side-effect probe (writes only to /tmp)
```
