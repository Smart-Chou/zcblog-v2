# M4-4 · Changesets + release workflow (dry-run) report

- Card: `t_6f55211b`; working tree state after baseline commit `52c12a3` (M4-3's `10cf92b` is already in HEAD)
- Conclusion: **release chain built and full-chain local testing passed; actual release intentionally blocked by preflight (three packages still private + two P1 package defects), no publish, no version changes, no `packages/**` changes**
- changesets：`@changesets/cli 3.0.3`（v3，`pack` / `publish-plan` / `--from-pack-dir`）
- Added devDependencies: `@changesets/cli@3.0.3`, `yaml@2.9.1` (see §8 deviation)

---

## 1. Acceptance comparison

| Acceptance item | Results | Evidence |
| --- | --- | --- |
| `.changeset/config.json` and release workflow landed | ✅ | `.changeset/config.json` (fixed group of three packages, `privatePackages.version=true/tag=false`), `.github/workflows/release.yml` (15,004 B, preflight/dry-run/publish three jobs) |
| `npx changeset status` runnable | ✅ | exit 0, output `Packages to be bumped:` + `RELEASE_SUMMARY` (`evidence/changeset-status.log`) |
| version lockstep script passed | ✅ | `verify-versions.mjs` 9 PASS + 1 SKIP (no tag); 10 PASS with `--tag v2.1.0`; lockstep disproved by changeset loop (ui single-package patch → all three packages at 2.1.1) |
| publish step has dry-run/test evidence for the release workflow | ✅ | `publish-dry-run.mjs` 9/9 PASS (3 packages × in-dir/tarball two variants, `npm notice Publishing … (dry-run)`); `verify-changeset-loop.mjs` 8/8 PASS; `verify-guards.mjs` 12/12 (13 negative test cases) |
| regular push does not trigger publish | ✅ | Static: `verify-workflow.mjs` W2/W3/W7d asserts `on:` has only `push:tags:[v*]` (no branches) + `workflow_dispatch`, publish job `if: needs.preflight.outputs.dry_run == 'false'`; negative: adding `branches: [main]` to `on.push` turns G5a red immediately |
| Docs include rollback and credential requirements | ✅ | `docs/release.md`: §3 credentials (granular token / environment / id-token), §6 four rollback layers (72h unpublish policy original text constraint, deprecate, version advance, dist-tag rollback, tag retagging), §7 blockers, §9 limitations |
| No actual publish; no production changes | ✅ | Full run `--dry-run` / temporary monorepo / empty plan short-circuit; `npm whoami` remains `ENEEDAUTH`; no commit, no push, no version change, no `packages/**` change, site untouched |

---

## 2. Files written to disk

| File | Purpose |
| --- | --- |
| `.changeset/config.json` | `fixed` group = three packages in lockstep; `access: public`; `privatePackages: {version:true, tag:false}`; `format: prettier` |
| `.changeset/README.md` | Daily workflow, private semantics, known blockers |
| `.github/workflows/release.yml` | tag `v*` / dispatch (default dry-run); preflight → dry-run or publish |
| `scripts/release/lib.mjs` | Shared: package loading, `runSync`, result collection, `checkVersions`, `pnpmEnv`, `PUBLISH_COMMAND` |
| `scripts/release/verify-versions.mjs` | lockstep + tag consistency + fixed group cross-verification |
| `scripts/release/build-packages.mjs` | Package build (runs only if build script exists) + entry point existence check |
| `scripts/release/preflight.mjs` | Pre-release gate (check / publish two modes) |
| `scripts/release/publish-dry-run.mjs` | Real bundling + `npm publish --dry-run` (without registry) |
| `scripts/release/verify-changeset-loop.mjs` | Temporary monorepo full changeset loop |
| `scripts/release/verify-workflow.mjs` | release.yml contract (assertion after YAML parsing) |
| `scripts/release/verify-guards.mjs` | Negative self-test (13 cases, using corrupted copies) |
| `docs/release.md` | Release manual / rollback / credentials / prohibitions |
| `package.json`（scripts） | See §3 |

`package.json` scripts add/rename:

```
'release': 'changeset publish' (originally standard-version release)
"release:site": "standard-version" ← site version (original semantics retained, renamed for isolation)
"release:site:dry": "standard-version --dry-run"
"release:dry": "node scripts/release/publish-dry-run.mjs"
"changeset": "changeset"
"version-packages": "changeset version"
"verify:versions": "node scripts/release/verify-versions.mjs"
"preflight:release": "node scripts/release/preflight.mjs"
"release:selftest": "verify-workflow && verify-guards && verify-changeset-loop"
```

> Site self-versioning remains standard-version (the old mention of `pnpm release` in README §script table is outdated and falls under site documentation; this card does not modify README).

---

## 3. Empirical evidence (native, Node 26.0.0 / npm 11.12.1 / pnpm 12.10.1 via corepack)

| Command | Results | Key numbers |
| --- | --- | --- |
| `node scripts/release/verify-workflow.mjs` | **24 PASS / 0 FAIL** | Trigger surface, gate, command literal, continue-on-error uniqueness, no hard-coded token |
| `node scripts/release/verify-versions.mjs` | **9 PASS / 1 SKIP** | Three guarantees 2.1.0 lockstep; fixed group coverage; site version also 2.1.0 |
| `… --tag v2.1.0` | **10 PASS** | tag matches version |
| `… --tag v9.9.9` (negative) | exit 1 | `tag v9.9.9 does not match the three-package version 2.1.0` |
| `node scripts/release/build-packages.mjs` | **3 PASS / 3 INFO** | All three packages lack build scripts (source-only); declared entry points 5/4/2 all exist |
| `node scripts/release/preflight.mjs`（check） | **24 PASS / 9 WARN / 6 INFO** | pack manifest 8/7/7 files |
| `… --mode=publish --tag v2.1.0` | **exit 1，7 FAIL** | private ×3, `exports` no `"."` (tokens), TS-only entry ×2 (ui/og-image), publish-plan empty |
| `node scripts/release/publish-dry-run.mjs` | **9 PASS / 0 FAIL** | See §4 |
| `node scripts/release/verify-changeset-loop.mjs` | **8 PASS / 0 FAIL** | 2.1.0 → ui patch → **all three packages 2.1.1** + 3 CHANGELOGs + 3 tarballs + publish-plan 3 items |
| `node scripts/release/verify-guards.mjs` | **12 PASS / 0 FAIL (13 cases)** | Each gate falsified once by a broken copy |
| `npx changeset status` | exit 0 | No pending release changeset currently (three packages private) |

### pack manifest (`npm pack --dry-run --json`)

| Package | File count | packed | unpacked | Content |
| --- | --- | --- | --- | --- |
| `@marxchou/dogeared-tokens` | 8 | 20,043 B | — | LICENSE/NOTICE/README/package.json/tokens.css/tokens.json/variables.css/scripts/build-tokens.mjs |
| `@marxchou/dogeared-ui` | 7 | 4,707 B | 10,059 B | + src/index.ts、src/Badge.astro、src/Button.astro |
| `@marxchou/dogeared-og-image` | 7 | 9,116 B | 25,675 B | + src/index.ts、src/route.ts、src/types.ts |

- All three packages **lack** node_modules/.env/tests/local absolute paths (P3b/P3c PASS, text-level scan `/Users/…` zero hits).
- LICENSE 1065 B / NOTICE 1788 B all three present, no placeholders.

---

## 4. publish command dry-run evidence (registry not written)

`publish-dry-run.mjs` for each package first `npm pack` (real tarball), then runs **two** `publish --dry-run` variants:

| Package | tarball | sha256 (first 12) | in-dir | tarball variant |
| --- | --- | --- | --- | --- |
| tokens | marxchou-dogeared-tokens-2.1.0.tgz | `c22ae32f2b8c` | exit 0 | exit 0 |
| ui | marxchou-dogeared-ui-2.1.0.tgz | `1af00e9c1869` | exit 0 | exit 0 |
| og-image | marxchou-dogeared-og-image-2.1.0.tgz | `e041788e2663` | exit 0 | exit 0 |

Both variants print:

```
npm notice Publishing to https://registry.npmjs.org/ with tag latest and public access (dry-run)
+ @marxchou/dogeared-tokens@2.1.0
```

**Important finding (retain and confirm M4-3's reminder)**: `npm publish --dry-run` on `private: true` package **exits 0 and does not report EPRIVATE**
(npm 11.12.1 tested, both variants). So dry-run cannot shoulder the 'private blocks accidental publish' responsibility — this can only rely on
Explicit check of `preflight.mjs --mode=publish` (P1) and publish-plan no-op gate (P5). Both proven red with negative cases (G4a/G4b).

### Command path validation for `changeset publish --from-pack-dir`

pack dir contract (read `@changesets/cli@3.0.3` source + actual run): `changeset pack --out-dir <dir>` output
`<dir>/packages/*.tgz` + `<dir>/publish-plan.json` (including `sha256-…` integrity for each tarball);
`changeset publish --from-pack-dir <dir>` reads only `<dir>/publish-plan.json`; `--tag` is not accepted in artifact mode.

Real run (empty plan short-circuits, no registry access):

```
$ changeset publish --from-pack-dir <emptypack> --no-git-tag
🦋 changeset v3.0.3
No unpublished projects to publish.      # exit 0
```

- Verify that `--from-pack-dir` + `--no-git-tag` arguments are parsed correctly, plan is read from the directory, and no requests are sent when there are no pending release items.
- Missing `publish-plan.json` explicitly reports `ENOENT … open '<dir>/publish-plan.json'` (not silent success) — so in workflow
  publish job uses "find publish-plan.json" to locate pack dir (artifact disk layout not hard-coded), exits `::error::` directly if not found.

---

## 5. Workflow contract (24 static assertions + 13 negative cases)

`verify-workflow.mjs` asserts after YAML parsing (`yaml@2.9.1`), not regex guess:

| Group | Assertion |
| --- | --- |
| W2/W3 | `on:` has only `push` + `workflow_dispatch`; `push` has only `tags: [v*]`, **no `branches`** |
| W4 | dispatch's `dry_run` defaults true; `confirm_publish` / `provenance` inputs present |
| W6 | publish `needs: preflight`, `if: dry_run == 'false'`, `environment: npm-publish`, `id-token: write`; workflow-level `contents: read` |
| W7 | publish has **2 places** `changeset publish --from-pack-dir` (provenance + fallback), same literal as `lib.mjs`'s `PUBLISH_COMMAND`; dry-run job has **no** `changeset publish` |
| W8 | `continue-on-error` **only** appears in provenance step; provenance failure has `::warning::` + step summary + explicit fallback re-run step |
| W9 | Credential gate (missing `NPM_TOKEN` directly `exit 1`); no token literals anywhere |
| W10 | preflight job order: `--frozen-lockfile` → `verify-workflow` → `build-packages` → `gates:all` → `verify-versions` → `preflight` → `changeset pack` |

Negative cases (`verify-guards.mjs`, corrupt copy → must exit≠0):

| Case | Mutation | Results |
| --- | --- | --- |
| G1 | tag v9.9.9 | exit 1 ✅ |
| G2 | Only ui to 2.1.1 | exit 1 ✅ (lockstep broken) |
| G3 | fixed group cleared | exit 1 ✅ |
| G4a | publish mode + private | exit 1 ✅ |
| G4b | publish mode + empty publish-plan | exit 1 ✅ |
| G4c | Same criterion check mode | exit 0 ✅ (does not block PR) |
| G5a | `on.push` plus `branches: [main]` | exit 1 ✅ |
| G5b | Replace the publish command with `npm publish` | exit 1 ✅ |
| G5c | Add `continue-on-error` to non-provenance steps | exit 1 ✅ |
| G5d | Remove `confirm_publish=PUBLISH` judgment | exit 1 ✅ |
| G5e | Inline token in workflow | exit 1 ✅ |
| G6 | publish call missing `--dry-run` in dry-run script | 2/2 all have ✅ |

> G5d first run was **false green** (old W6c also matched `INPUT_CONFIRM` in echo text), criterion tightened to "only watch `if/elif` condition line", re-run truly red — this fix itself left in `verify-workflow.mjs` comment.

---

## 6. What release gate actually blocks (what happens if really released today)

`preflight.mjs --mode=publish` Under three-package status **exit 1, 7 FAIL**:

1. `P1` ×3: Three packages `private: true`–`changeset publish` **silently no-op** (observed `changeset pack` outputs `No packages to pack`, `publish-plan` is `{"version":1,"plan":[]}`, `publish-plan` command prints `No projects to publish or tag`). **This is exactly the scenario this card blocks**: dry-run/logs all exit 0, but nothing ships.
2. `P4a` tokens: `exports` lacks `"."` (M4-2 F1) → bare import `ERR_PACKAGE_PATH_NOT_EXPORTED`.
3. `P4b` ×2: ui / og-image `exports["."] → ./src/index.ts` and no build script (M4-3 F1) → bare Node `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`.
4. `P5`: publish-plan empty → no packages enter registry this release.

Fixing these requires changing `packages/**` (outside this card boundary) → opened **M4-6 `t_20a7ac2a`** (blog-platform).

WARN level (not blocking, but should clear before release): `engines ^22||^24` hits EBADENGINE on Node 26 (tokens/ui/og-image three locations),
`main`/`module` refers to `.ts` (M4-3 F3), tokens bundle bin depends on repo-internal `docs/DESIGN.md` (M4-2 F2), peer astro not marked optional (M4-3 F5).

---

## 7. Provenance real prerequisites (decision needed)

npm provenance prerequisites (docs.npmjs.com/generating-provenance-statements): package must be built by **supported cloud CI** (GitHub Actions / GitLab)
in a **public repository**, and `package.json`'s `repository` matches it.

Observed repo visibility: `gh repo view Smart-Chou/zcblog-v2 --json visibility,isPrivate` → `{"isPrivate":true,"visibility":"PRIVATE"}`.

**Conclusion: repo is still private, first real publish provenance will definitely fail** → will take the workflow's "explicit record + downgrade re-publish" path
(`::warning::` + step summary + same command turns off provenance and re-publishes). Two options (release card decision): make repo public, or at dispatch
explicitly `provenance=false` and leave a record. This is written into `docs/release.md §5`.

---

## 8. Deviations and boundaries

**In scope**: `.changeset/**`, `.github/workflows/release.yml`, `scripts/release/**`, `docs/release.md`, root `package.json` scripts.
**Out of scope but required (2 devDependencies)**: `@changesets/cli@3.0.3`, `yaml@2.9.1` — without the former, there is no `changeset` command (CI `--frozen-lockfile` also needs it in the lockfile);
The latter parses release.yml as YAML before asserting (replaces regex-based structure guessing). Both only go into root `package.json` + `pnpm-lock.yaml`, without touching the package or the site.
Renaming `standard-version`'s `release` script to `release:site` resolves a name collision; site release semantics are unchanged.

**Unchanged**: `packages/**` (not a single byte changed), version (still 2.1.0), `private` field, site code, README, `site.manifest.json`.
**Not done**: no commit / no push / / no publish (user's git boundary on the zcblog repo: only Obsidian repos may do git operations).

---

## 9. Gate status: one **pre-existing failure**, not introduced by this card

`pnpm gates:all` currently fails on `verify-overlay.mjs`:

```
O1: tracked file full coverage (unclassified=0) failed 1 item
    - Uncategorized: NOTICE
RESULT FAIL  classified=1045 unclassified=1 violations=1
```

- `NOTICE` was added to the repo root by M4-1's `d2abf72` (visible in `git ls-files`); `site.manifest.json`'s T rules listed each of `LICENSE` but omitted `NOTICE`.
- Unrelated to M4-4 (this card didn't touch the manifest; this card's new files were still untracked at the time, so the gate couldn't see them when reading `git ls-files`), but **the first gate in the release workflow is `gates:all`**,
  So if this isn't fixed, the release pipeline will fail on CI at the gate, not in the release logic.
- Also, the T rule in the manifest enumerates files individually (no `docs/**` / `.github/workflows/**` / `.changeset/**` wildcards),
  The `.changeset/config.json`, `.changeset/README.md`, `docs/release.md`, and `.github/workflows/release.yml` added by this card **will also become unclassified after commit**.
- Opened **M4-7 `t_36fea29e`** (blog-platform) to fill in missing classifications; acceptance requires `gates:all` exit 0.

The other 8 gates all passed in testing: `verify-atoms`, `verify-atom-docs`, `verify-component-inventory`, `verify-doc-drift`,
`check-tokens` (10/10 PASS), `verify-surface-tokens`, `verify-entities`, and `verify-package-boundary` (packages=3 violations=0) all exit 0.

---

## 10. Limitations (not verified)

1. **No `act`** (not installed locally), the workflow did not run on a real runner locally; verification was: parse YAML assertion contract + run the same command locally,
   the two are bound together by a single `PUBLISH_COMMAND` literal.
2. **real publish path not executed**: registry writes, provenance success path, environment approval, artifact upload/download hierarchy,
   all take effect only on the first real CI run (the artifact layout already has a guard via "find publish-plan.json").
3. `changeset publish` publishes **per package**, not atomically: if the third package fails, the first two are already in the registry (`docs/release.md §9` documents the handling).
4. `publish-plan` queries the registry online to determine "whether it is published" and degrades in offline environments (local curl GitHub API also returns 404, indicating this path is affected by network policy).
