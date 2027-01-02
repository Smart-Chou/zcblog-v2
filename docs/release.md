# Release handbook (@marxchou/dogeared-*)

Three packages — `@marxchou/dogeared-tokens`, `@marxchou/dogeared-ui`, `@marxchou/dogeared-og-image` —
Use Changesets for **2.x lockstep** (any package bump → all three bump to same version)
Release executed by `.github/workflows/release.yml`: **only tag push or manual dispatch enters release chain; normal push never does.**

> Current status (2026-11-07):
>
> | Package | Version | registry | private |
> | --- | --- | --- | --- |
> | `@marxchou/dogeared-tokens` | `2.1.2` | Published (`latest`, SLSA provenance) | `false` |
> | `@marxchou/dogeared-og-image` | `2.1.2` | Published (`latest`, SLSA provenance) | `false` |
> | `@marxchou/dogeared-ui` | `2.1.2` | Published (`latest`, token first release, no provenance) | `false` (translated by M5-8/D-0139) |
>
> `packages/ui` already converted from `private: true` to publishable (`publishConfig.access=public`) per D-0139,
> Initial scope still only Badge/Button. 2026-11-07 published `2.1.2` via path B chosen by PO using account token
> (no provenance); Trusted Publisher not yet registered; `0.0.0-stage` placeholder pending cleanup. **Until trust registration is complete, do not push
>  `v2.1.2` tag**. See `docs/_reviews/M5-8/report.md` §11 for details.
>
> ⚠️ **2026-11-07 incident**: agent mistakenly used npm recovery code as OTP; account classified as recovery-code login,
> **Read-only before 2026-11-10 12:18 CST**: Do not publish / trust / unpublish / or change package settings. Read-only review only during the window;
> After recovery, PO personally completes Trusted Publisher for ui at npm UI, then clears `0.0.0-stage`. See report §12.
>
> Repo became **public** on 2026-11-06; standard GitHub-hosted runner no longer consumes Free plan minutes.
> Release auth switched to **npm Trusted Publishing (GitHub OIDC)**: publish job no longer injects `NPM_TOKEN`,
> Two existing packages registered as Trusted Publishers in npm package settings; `provenance` enabled by default.
> Newly registered Trusted Publisher must complete a successful publish within 48 hours to take effect (see §3.1).

---

## 1. Components and responsibilities

| Component                             | Purpose                                                                              |
| -------------------------------- | --------------------------------------------------------------------------------- |
| `.changeset/config.json`         | `fixed` group locks three packages; `privatePackages.version=true` lets private packages participate in version      |
| `pnpm changeset`                 | Write a changeset (semantic + affected packages)                                                 |
| `pnpm version-packages`          | `changeset version`: write package.json version + CHANGELOG.md                          |
| `pnpm release:packages`          | `changeset publish` (for local real publish, needs npm login state; CI uses `--from-pack-dir` variant)    |
| `pnpm release:packages:dry`               | `node scripts/release/publish-dry-run.mjs`: real pack + `npm publish --dry-run`, no registry write |
| `scripts/release/verify-versions.mjs` | Version lockstep, fixed group coverage, tag matches version                                  |
| `scripts/release/build-packages.mjs`  | Package build (run if build script exists) + verify declared entry exists on disk                        |
| `scripts/release/preflight.mjs`       | Pre-publish gate: version / private (per publish list) / pack manifest / LICENSE-NOTICE / known blockers / publish-plan dry-run |
| `scripts/release/verify-workflow.mjs` | release.yml contract (trigger surface, gates, command literal consistency) — runs as first CI step            |
| `scripts/release/verify-guards.mjs`   | Negative self-test: use corrupted copy to prove each gate actually fails                                    |
| `scripts/release/verify-changeset-loop.mjs` | Run full changeset loop in temporary monorepo (add → version → pack → publish-plan) |
| `.github/workflows/release.yml`  | Publishsh pipeline (preflight / dry-run / publish three jobs)                              |

Site version (root `package.json`) and three npm packages' versions are **two tracks**: site retains its own version
`standard-version` (`pnpm release` / `pnpm release:dry`). `v*` tag semantics are "three-package publish",
So when three packages differ from site version, `verify-versions` only reports WARN (see `V5`).

---

## 2. Trigger and mode matrix

| Event                                  | What runs                                            | Whether registry is written |
| ------------------------------------- | --------------------------------------------------- | ----------------- |
| push to any branch (including `main`)           | **Nothing runs** (workflow has no branches trigger)      | No              |
| push tag `v*`                         | preflight → publish (tag must match three-package version)        | Yes (subject to gates)  |
| tag validation (`release.yml` preflight)   | `verify-tag-ci.mjs`: tag commit must be `origin/main` ancestor; required check-runs and push workflow runs all green; pack artifacts complete | No (read-only validation)  |
| `workflow_dispatch` default              | preflight → dry-run                                  | No              |
| `workflow_dispatch` + `dry_run=false` + `confirm_publish=PUBLISH` | preflight → publish | Yes (subject to gates)  |

Real release requires all of the following:

1. `preflight` passes (version lockstep, tag match, **packages in release manifest** `private !== true`, pack manifest complete, no P1 blocking items, publish-plan non-empty);
2. `publish` job's `if` match (`needs.preflight.outputs.dry_run == 'false'`);
3. `npm-publish` environment manual approval (required reviewer `Smart-Chou`);
4. OIDC gate passes (`id-token: write` effective → `ACTIONS_ID_TOKEN_REQUEST_URL`+`..._TOKEN` both present);
   Both packages' Trusted Publishers registered and not expired; publish env has no long-lived tokens.

---

## 3. Credential requirements

| Credentials / Settings | Purpose | Requirements |
| ----------- | ---- | ---- |
| npm **Trusted Publisher** | OIDC publish auth | Register each of the two packages: GitHub / `Smart-Chou` / `zcblog-v2` / `release.yml` / `npm-publish`, and **check Allow `npm publish`**; max 10 trust configs per package; new config must complete one successful publish within 48 hours (see §3.1) |
| `npm-publish` environment | Manual gate + only tag/approval deploy | Repo Settings → Environments: required reviewer `Smart-Chou` (`prevent_self_review=false`, `can_admins_bypass=false`); **name must exactly match npm side's environment** |
| `permissions: id-token: write` | GitHub OIDC token | Already declared in workflow's publish job; OIDC gate fails directly without it |
| npm CLI `>= 11.5.1` | Trusted Publishing hard floor | publish job's "Ensure npm CLI supports Trusted Publishing" checks and backfills with `npm install -g npm@^11.5.1` |
| `secrets.NPM_TOKEN` | **No longer injects publish steps, and workflow does not reference it** | 2026-11-06 measured: `grep -n "secrets\." .github/workflows/release.yml` **0 entries**; value remains in `npm-publish` environment secret (granular, only two packages read-write, expires 2027-02-04), kept only as §6.6 emergency rollback fallback. **Retirement plan: delete after 2026-12-06 review** (M5-5 conclusion, ops ticket §12.5) |
| public repo | provenance / OIDC | `Smart-Chou/zcblog-v2` now public (2026-11-06) |

Local credential status (2026-11-06 measured):

- `npm whoami` = **mifsh**; account 2FA mode `auth-and-writes`.
- `@marxchou` npm org created (**Unlimited public packages** free plan); `npm org ls marxchou`
  → `{"mifsh":"owner"}`。
- Local CLI token exists only in `~/.npmrc`, **not in repo, not in docs**; used only for local commands, not in CI.
- GitHub `npm-publish` environment created 2026-11-06 with required reviewer added
  `Smart-Chou` (`prevent_self_review=false`, `can_admins_bypass=false`); real publish still needs
  `dry_run=false` + `confirm_publish=PUBLISH` and wait for that environment approval.
- 2026-11-06 public repo switch done; next real publish defaults to `provenance=true`. Trusted Publisher
  Before config complete, OIDC gate fails first, **will not fall back to NPM_TOKEN**.

Hard rules:

- **Do not** inject `NPM_TOKEN` / `NODE_AUTH_TOKEN` into publish step; OIDC gate will reject.
- Token must not be read by workflow even when present only as `${{ secrets.NPM_TOKEN }}`; local token never enters repo, logs, or npmrc files.
- Running `pnpm release:packages:dry` locally **requires no npm credentials**: `npm publish --dry-run` does not auth, no network writes.
- Do not paste token into issues / chat / changeset descriptions.

### 3.1 Trusted Publisher registration runbook (do on publish day, 2FA required on-site)

npm-side registration **must complete within the same release window**, due to a hard rule:

> **A newly created trusted publisher configuration expires if no successful release is completed within 48 hours, and once expired
> it cannot be edited, only deleted and recreated** (GitHub Changelog 2026-10-02 / docs.npmjs.com/trusted-publishers
> exempting it from expiration thereafter.
> ) only then was expiration waived.

Configuring it a day early and leaving it idle = getting an expired, non-releasable configuration the next day. So the flow is: **configure first, release immediately after**.

1. Open package settings page (once per package):
   - `https://www.npmjs.com/package/@marxchou/dogeared-tokens/access`
   - `https://www.npmjs.com/package/@marxchou/dogeared-og-image/access`
   Select **GitHub Actions**. Four fields must match repository exactly:
2. Select **GitHub Actions**, four fields must match repo state exactly:

   | Field | Value |
   | ---- | -- |
   | Organization or user | `Smart-Chou` |
   | Repository | `zcblog-v2` |
   | Workflow filename | `release.yml` (filename only, must include `.yml`) |
   | Environment name | `npm-publish` (must exactly match workflow's environment; mismatch = OIDC won't recognize) |

3. **Allowed actions must check `Allow npm publish`**. Since 2026-09-03 new configs default to allow only
   `npm stage publish`. Omitting this causes publish rejection (`changeset publish` is a separate toggle, unused here).
   `npm publish`; skipping this check causes publish rejection (`npm dist-tag` is a separate toggle, not used by this project).
4. Command line equivalent (requires account 2FA present, actual test stops at WebAuthn, see "Local test" below):

   ```bash
   # npm 11.12's npm trust returns 400; requires 11.15+ and explicit --allow-publish (equivalent to Allow npm publish in the web UI)
   npx --yes npm@11.15.0 trust github @marxchou/dogeared-tokens \
     --file release.yml --repo Smart-Chou/zcblog-v2 --env npm-publish --allow-publish -y
   npx --yes npm@11.15.0 trust github @marxchou/dogeared-og-image \
     --file release.yml --repo Smart-Chou/zcblog-v2 --env npm-publish --allow-publish -y
   npx --yes npm@11.15.0 trust list @marxchou/dogeared-tokens   # Verify registration result
   ```

   `--dry-run` only prints the configuration to be submitted (`permissions: publish`), does not write to the registry, does not require 2FA,
   good for first confirming the four fields are correct:

   ```bash
   npx --yes npm@11.15.0 trust github @marxchou/dogeared-tokens \
     --file release.yml --repo Smart-Chou/zcblog-v2 --env npm-publish --allow-publish --dry-run
   ```

   **Local test (2026-11-06)**: `--dry-run` passes and shows `permissions: publish`; removing `--dry-run`
   still `EOTP` — account 2FA is **WebAuthn**, CLI redirects browser to `/escalate/webauthn`,
   must be completed by **user in person on local browser** with security key/fingerprint confirmation; automated browsers cannot pass Cloudflare and
   WebAuthn gesture, so this step can only be manual (or via the same browser's npm web settings page).
   This also means "register + first publish" must be done by same person in same window.

5. Immediately publish same version (see §4), 48-hour window closes thereby. Post-publish verification:

   ```bash
   npm view @marxchou/dogeared-tokens@<ver> version     # Published
   npm view @marxchou/dogeared-tokens@<ver> dist.integrity
   # Consumer side: npm audit signatures should show "has a verified attestation"
   ```

   Package page shows **Provenance** badge = OIDC publish + attestation both hold (public repo + public package
   are prerequisites for auto provenance; both satisfied in this repo).

Other constraints (learned from actual incidents):

- OIDC only supports **GitHub-hosted runner**; self-hosted not supported.
- Trigger event allowlist: `push` / `release` / `workflow_dispatch` allowed; `pull_request_target` and
  `issue_comment` triggered by npm direct rejection — this workflow only tag push and dispatch, hits allowlist.
- Once the npm-side environment name is filled in, it is rigid with the workflow; changing env name = rebuild config (config immutable after creation).

---

## 4. Full steps for one release

```bash
# 0) Prereq: **packages in publish manifest** private -> false (release card owner; this pipeline does not auto-flip)
#    Publish manifest = scripts/release/lib.mjs PUBLISH_DIRS (M4 stage = packages/tokens + packages/og-image)
#    packages/ui stays private per D-0120, excluded from publish
#    Check current status: node scripts/release/preflight.mjs（P1 reports private/publishable per package; packages outside manifest report INFO
pnpm preflight:release          # check mode: first see remaining WARN/blocking issues

# 1) Write changeset (lockstep group only needs one package)
pnpm changeset
# Non-interactive: pnpm changeset --patch @marxchou/dogeared-tokens -m "fix: xxx"

# 2) Pre-publish check (dry run, no registry write)
pnpm verify:versions
pnpm preflight:release
pnpm release:packages:dry       # Three tarballs + npm publish --dry-run evidence

# 3) Version bump → release commit goes dev → PR → main → wait for that main commit CI all green → push tag only
pnpm version-packages           # All three packages to 2.1.1, each generates CHANGELOG.md
git add -A && git commit -m "chore(release): v2.1.1"
# Release commit via dev → PR → merge to main; wait for that main commit CI all green then tag
git tag v2.1.1 <main-sha>
git push origin v2.1.1          # ← Push tag only, triggers release workflow real publish path
```

CI side (`release.yml`):

1. `preflight` job：`pnpm install --frozen-lockfile` → `verify-workflow.mjs` → `build-packages.mjs` →
   `pnpm gates:all` → `verify-versions.mjs --tag "$RELEASE_TAG"` → `preflight.mjs` → determine publish mode →
   `changeset pack --out-dir "$PACK_DIR"` → upload `changeset-pack` artifact (tarball + publish-plan.json).
2. `publish` job (real publish mode only): download artifact → locate pack dir → OIDC gate →
   `preflight.mjs --mode=publish` (hard gate) → publish with provenance → on failure explicit record + fallback retry.

### 4.1 Why `changeset publish`, not `npm publish --workspaces`

Root `package.json` **lacks `workspaces` field** (workspace defined in `pnpm-workspace.yaml`),
So `npm publish --workspaces` / `npm pack --workspace` unavailable in this repo (M4-3 verified).
Publish command fixed as:

```bash
changeset publish --from-pack-dir "$PACK_DIR" --no-git-tag
```

- `--from-pack-dir`: Publish "tarballs packed in preflight phase", not repack on the spot—
  Published files = verified files (publish-plan.json includes each tarball's sha256 integrity).
- `--no-git-tag`: CI does not create git tag; tag created by maintainer locally via `git tag`, avoids conflict with trigger tag.
- In artifact mode changesets does not accept `--tag` (dist-tag determined by config's `access` and version).

Publish command literal sourced from single source of truth `scripts/release/lib.mjs`'s `PUBLISH_COMMAND`,
`verify-workflow.mjs` asserts same literal appears in release.yml — **locally dry-run verified command is exactly what CI runs**.

---

## 5. provenance (optional, failure not silent)

workflow defaults to publish with attestation (`inputs.provenance` default `true`):

- Success: step summary logs `provenance: success`.
- Failure: step `continue-on-error`, next "Record provenance outcome" step prints `::warning::` +
  into step summary, then "Publish without provenance (fallback)" retries with same command, same pack dir
  Disable provenance and re-run (`changeset publish` idempotent: already-published versions skipped).
- Explicitly disabled (`inputs.provenance=false`): also writes summary record, not a silent skip.

**State change (2026-11-06)**: npm provenance requires packages built from **public repo**
(docs.npmjs.com/generating-provenance-statements prerequisites: `package.json`'s
`repository` must point to a public repo with exact case). This repo `Smart-Chou/zcblog-v2` went
2026-11-06 Switched to **public**; release auth moved to **npm Trusted Publishing (GitHub OIDC)**,
`release.yml` no longer injects `NPM_TOKEN`, `provenance` enabled by default. Before first Trusted Publisher publish
register `release.yml` + `npm-publish` environment (§3.1) in both packages' npm package settings;
`2.1.0` / `2.1.1` first publishes were via `provenance=false` while private; no retroactive attestation.

Under Trusted Publishing **provenance is automatic** (npm docs "Automatic provenance generation"):
No `--provenance` needed. Workflow still explicitly sets `NPM_CONFIG_PROVENANCE=true` for two reasons:
① changesets calls `npm publish` via subprocess; env vars are the most stable transport; ② community feedback (npm/cli#8730)
reports first publish without `--provenance` gets rejected; explicit enable has no downside. If provenance still fails, check
`repository` field matches repo verbatim (all three packages already point to `git+https://github.com/Smart-Chou/zcblog-v2.git`).

---

## 6. Rollback

registry is **immutable**: published `name@version` can never be reused, even after unpublish you cannot use the same version number
Republish (npm Unpublish Policy). Rollback has four layers, used in "stop bleeding first, then move forward" order:

### 6.1 First 72 hours: unpublish (delete if possible)

Applies: just published, critical issue found, **no other packages depend on it yet**.

```bash
npm unpublish @marxchou/dogeared-og-image@2.1.1
# Whole package (all versions deletable):
npm unpublish @marxchou/dogeared-og-image --force
```

Constraints (npm policy original text):

- New package unpublishable within **72 hours of publish** if no dependents on registry;
- After 72 hours also unpublishable if: no dependents, <300 downloads last week, single maintainer;
- unpublishsh ** irreversible**; after full package deletion **24-hour cooldown** before same-name republish;
- Version permanently retired: fix must ship as **new version** (e.g., 2.1.2), cannot re-publish 2.1.1.

lockstep reminder: three packages same version, rollback must handle **all three together**, else mismatch like 2.1.1 missing one package.

### 6.2 Past 72 hours / has dependents: deprecate (recommended)

```bash
npm deprecate @marxchou/dogeared-og-image@2.1.1 "2.1.1 has known issues (see <issue>), please upgrade to 2.1.2"
npm deprecate @marxchou/dogeared-og-image "Package moved to @marxchou/xxx" # Whole package
```

Effect: package still installable but prints your warning on install; whole-package deprecate removes from search results.

### 6.3 Version forward (ultimate fix path)

If fixable, **publish new version**; only way to change content:

```bash
pnpm changeset --patch @marxchou/dogeared-tokens -m "fix: roll back the 2.1.1 regression"
pnpm version-packages     # Three packages arrive together 2.1.2
git tag v2.1.2 && git push origin main --tags
```

### 6.4 dist-tag rollback (make `latest` point back to old version)

```bash
npm dist-tag add @marxchou/dogeared-tokens@2.1.0 latest
npm dist-tag ls @marxchou/dogeared-tokens
```

Use case: new version not yet widely adopted, want `npm i` to default-install previous stable. Note `latest` is just a pointer,
old version content unchanged; also remember to deprecate problematic version, otherwise users may still lock to it.

### 6.5 Release chain self-rollback

- CI-side changes (release.yml / scripts/release/**) rollback = `git revert <commit>`, does not affect published npm content.
- If tag is wrong (tag mismatches version): delete tag and re-tag, don't change version number to accommodate tag.
  `git tag -d v2.1.1 && git push origin :refs/tags/v2.1.1` (except published versions — those can only move forward).

### 6.6 Auth rollback: temporarily revert `NPM_TOKEN` (transitional)

Trusted Publishing broken (config expired, environment name typo, npm-side OIDC failure) — release chain can
in **one revert** fall back to old token auth — `NPM_TOKEN` stays in `npm-publish` environment
secret (not deleted, value is granular token, only two packages read-write, expires 2027-02-04):

1. `git revert <the M5-3 commit>`: restore `release.yml` to "inject `secrets.NPM_TOKEN` + Credential gate" version.
   `verify-workflow` / `verify-guards` W9/G5 assertions will revert to the old scope along with the revert; no manual changes required.
2. Revert npm-side package **Settings → Publishing access** to allow tokens (if previously set to §3.1 "Recommended Practice"
   *Require two-factor authentication and disallow tokens*); this must be reverted first, otherwise tokens cannot be issued.
3. To switch back to OIDC after release: re-register the Trusted Publisher and release a version within **48 hours**.

Note that this rollback is **temporary**: npm is restricting bypass-2FA granular token (Account-level notice:
"npm tokens that bypass 2FA are being restricted for account changes and direct publishing"），
The token path will become increasingly difficult after 2027-01; OIDC is the only long-term solution. See §12.5 for the deprecation schedule (to be revoked after review on 2026-12-06).

---

## 7. Pre-release prohibitions (currently causes `--mode=publish` hard failure)

| Item | Source | Current | Fix method |
| -- | ---- | ---- | ---- |
| `og-image` / `ui` only publish TS source (`exports["."] → ./src/index.ts`, no build script) | M4-3 F1（P1） | Block | Add build artifacts `dist/*.js` + `d.ts`, set exports to dist; or explicitly state "bundler only" in README |
| `tokens`'s `exports` lacks `"."` | M4-2 F1 | Block | Add minimum CSS/JSON entry point, or explicitly support subpaths only |
| Package `"private": true` in the release manifest | M4-1 / M4-10 | Block | Release card flip (M4 stage = tokens + og-image; ui remains private per D-0120, reports INFO only) |
| `publish-plan` is empty (equivalent to publishing nothing this time) | M4-4 | Gate | See above: private status or no pending changesets will result in an empty plan |
| `engines` is `^22 \|\| ^24`, Node 26 reports EBADENGINE | M4-3 F2 / M4-2 F4 | WARN | Relax to `>=22` |
| `main`/`module` points to `.ts`; README `@<npm-scope>` placeholder | M4-3 F3/F4 | WARN | Update build solution together; tokens/og-image has backfilled `@marxchou` and installation instructions in `2.1.1`; ui remains a placeholder |

Fixes for the first two items and private status are in the package card (M4-6); this pipeline is only responsible for **detection and blocking**, not modifying `packages/**`.

---

## 8. Local reproduction (identical to CI commands)

```bash
pnpm install --frozen-lockfile
node scripts/release/verify-workflow.mjs      # release.yml contract
node scripts/release/build-packages.mjs       # Package build + entry point existence
pnpm gates:all                                # Contract gate
node scripts/release/verify-versions.mjs      # Version lockstep
node scripts/release/verify-tag-ci.mjs --workflow-only  # release.yml contract (T5)
node scripts/release/verify-tag-ci.mjs --tag <tag> --tag-commit <sha> --main-tip <main-sha> --is-ancestor 1 --checks-file <checks.json> --runs-file <runs.json> --workflow .github/workflows/release.yml
node scripts/release/verify-tag-ci.mjs --artifacts-only --pack-dir <pack-dir> --strict-artifacts  # pack artifacts (T4)
node scripts/release/verify-registry.mjs      # Post-publish registry recheck (read-only; 24h spot-check add --min-age-hours=24)
node scripts/release/preflight.mjs            # Pre-publish check (check mode)
node scripts/release/publish-dry-run.mjs      # ⚠ dry-run only, no registry write
node scripts/release/verify-changeset-loop.mjs # Temporary monorepo run changeset loop
node scripts/release/verify-guards.mjs        # Negative self-check: gate really turns red
```

Every script ends with a single-line `RELEASE_SUMMARY {...}` JSON (easy CI grep and archive).

### Publish manifest (PUBLISH_DIRS)

"Who must be non-private to publish" and "who is part of three-package lockstep" are two separate things, defined by two constants (both in
`scripts/release/lib.mjs`, **do not merge**):

| Constants | Current values | Purpose |
| ---- | ------ | ---- |
| `PACKAGE_DIRS` | tokens / ui / og-image | Lockstep version, build, pack manifest, LICENSE-NOTICE, P-series checks scope (all three packages) |
| `PUBLISH_DIRS` | tokens / ui / og-image | Packages entering the registry in this/current phase: Only packages in the manifest must `private: false` (complete M5-8 / D-0139 trio) |

Four combinations for P1: Manifest + private → **FAIL** (publish mode) / INFO (check mode); Manifest + non-private → PASS;
Non-manifest + private → **INFO** (allowed per D-0120 rules, but no non-manifest packages exist); Non-manifest + non-private → **WARN** (suspected misflip).
Current manifest includes three packages, no "non-manifest" samples in the repository, so the latter two combinations are handled by `verify-guards.mjs`
G4f / G4g use "retract `PUBLISH_DIRS` copy to M4 two-package scope" to continue actual execution, instead of leaving dead code branches.
Modify release scope only at `PUBLISH_DIRS` (G4a–G4e will recalculate expectations based on the new manifest).

---

## 9. Known Limitations

- **Two live releases completed (2026-11-06)**: tokens / og-image `2.1.0` initial release, `2.1.1` for
  README-only patch; `2.1.2` for OIDC verification (current `latest`); ui not released (metadata ready,
  Initial release order and chicken-egg problem details in §13).
  `provenance` explicitly disabled during both releases due to private repository; **repository made public on 2026-11-06**,
  Release authentication switched to **npm Trusted Publishing (OIDC)**, `release.yml` no longer reads `NPM_TOKEN`;
  Next release defaults to `provenance=true`. `npm-publish` environment marked required on 2026-11-06
  reviewer `Smart-Chou`; the true release gate is `dry_run=false` + `confirm_publish=PUBLISH` + environment approval.
  Reproduction and evidence can be found in §10.
- `npm publish --dry-run` will not report `EPRIVATE` due to `private: true` (npm 11.12.1 measured exit 0),
  so "preventing private accidental release" **must rely on explicit preflight checks**, not dry-run.
- The `0.0.0-stage` placeholder was approved for deletion by the PO on **2026-11-06**; the two packages now only contain `2.1.0 / 2.1.1 / 2.1.2`
  (see §12.3 for deletion records).
- The `NPM_TOKEN` in the `npm-publish` environment still exists (lazy, not referenced by workflow),
  retirement date set for review on 2026-12-06 (see §12.5); until then, it is the sole credential for the §6.6 rollback plan.
- The pack dir is passed via artifact; artifact disk persistence hierarchy depends on upload/download-artifact behavior,
  therefore publish job uses "find `publish-plan.json`" to locate the directory instead of hard-coded paths.
- Consumers of `@marxchou/dogeared-og-image` will see 1 moderate warning when **not using an override**
  `GHSA-px8p-9vwx-vf98` (`fflate`, `unzipSync` + malformed ZIP64 infinite loop). Satori series precisely pinned
  `fflate@0.7.3`, unmodifiable on the package side; Satori only calls `inflateSync`, path unreachable. Instructions provided in package README
  three npm/pnpm/yarn override recipes; this repo's `pnpm-workspace.yaml` has also added `satori>fflate: "^0.7.5"`.
  This is accepted as a known, unreachable warning per **A+ decision** and does not block release; remove after satori upstream relaxes dependencies.
- `verify-changeset-loop.mjs` L6 fixed (2026-11-06): Temporary copy first ensures `dist` exists (runs
  copy it in, remove `prepack`, then let `changeset pack` package the built artifacts; L1–L8 `build-packages.mjs` PASS.
  8/8 PASS. **Do not** use "symlink root `node_modules`" fix—`pnpm exec` resolves symlinks back to actual repository and
  purge the actual `node_modules`; this has been encountered and recovered from.
- `changeset publish` is released **package by package**: if the third package fails, the first two are already in the registry.
  Lockstep ensures version consistency but not atomicity—handle failures according to §6.
- **npm-side Trusted Publisher registered** (2026-11-06): `tokens` id `10c93ae3-08a7-4256-b945-8b70c8884f65`,
  `og-image` id `4436e077-22ce-409b-ac24-82fb15302eef`; both are `Smart-Chou/zcblog-v2` /
  `release.yml` / `npm-publish` / `publish, stage publish`. `2.1.2` has successfully released via GitHub OIDC
  (run `42240709462`), both packages have SLSA v1 provenance.
- OIDC publishing only supports GitHub-hosted runners; self-hosted runners not viable.
- npm trigger allowlist: Workflows triggered by `pull_request_target` / `issue_comment` cannot publish
  (effective 2026-10-02). This workflow uses only tag push + dispatch, unaffected.

---

## 10. Initial release log (2026-11-06)

- Trigger: `workflow_dispatch` (`dry_run=false`, `confirm_publish=PUBLISH`, `provenance=false`)
- Commit: `5ccc00b`; Run: <https://github.com/Smart-Chou/zcblog-v2/actions/runs/42175493474>
- Published: `@marxchou/dogeared-tokens@2.1.0`, `@marxchou/dogeared-og-image@2.1.0`
- Unpublished: `@marxchou/dogeared-ui` (maintained `private: true`, D-0120)
- Verification:
  - `npm view @marxchou/dogeared-tokens@2.1.0 version` → `2.1.0`
  - `npm view @marxchou/dogeared-og-image@2.1.0 version` → `2.1.0`
  - In empty dir install two packages with npm 10.9.8 / 11.15.0 successfully; `createOgImageRoute` importable,
    `tokens.css` 11,384 B
  - Two packages `npm access get status` → `public`
- Known phenomenon: package once had npm staged publishing `0.0.0-stage` placeholder version (stage list already empty;
  `2.1.0` first release `latest` pointed to `2.1.0`, `2.1.1` release then pointed to `2.1.1`); does not affect install.
  If later confirmed cleanup needed, run separate unpublish approval.

### 2.1.1 · README-only patch

- Commit: `5191ccf`; run: <https://github.com/Smart-Chou/zcblog-v2/actions/runs/42189584179>; tag `pkg-v2.1.1`
- Publish: `@marxchou/dogeared-tokens@2.1.1`, `@marxchou/dogeared-og-image@2.1.1` (current `latest`)
- Unpublished: ui `2.1.1` still private (lockstep version bump but no publish)
- Verify: `npm view …@2.1.1 readme` shows "published" and `@marxchou` install instructions;
  Empty dir npm 11.15.0 install succeeds, `tokens.css` 11,384 B, `createOgImageRoute` importable
- 2.1.0 README doc debt closed; this version no code changes, only backfill package README and gate adaptation

- No provenance generated this time (private repo no provenance); wait for repo to go public then switch back to `provenance=true`.
- Publish token is npm granular access token (bypass 2FA, only two packages read-write, expires 2027-02-04),
  exists only in `npm-publish` environment secret, not written to repo/docs.

---

## 11. M5-3 · Migrate to Trusted Publishing (2026-11-06, unreleased)

This release **publishes no versions**; only switches auth from long-lived token to GitHub OIDC, and npm-side operations written as executable steps.

`release.yml` (publish job) changes:

| Changes | Before | Now |
| ---- | ---- | ---- |
| Authentication | `env: NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}` injects three publish steps | All removed; switch to OIDC, `id-token: write` is the sole credential |
| Pre-flight gates | Credential gate: fails if `NPM_TOKEN` missing | OIDC gate: fails if either `ACTIONS_ID_TOKEN_REQUEST_URL` **or** `..._TOKEN` missing; fails if `NODE_AUTH_TOKEN`/`NPM_TOKEN` env vars present; fails if literal `_authToken` appears in `.npmrc` (`${NODE_AUTH_TOKEN}` placeholder allowed) |
| npm CLI | No requirements | "Ensure npm CLI supports Trusted Publishing": auto `npm install -g npm@^11.5.1` when `< 11.5.1` |
| `preflight --mode=publish` | Uses `NPM_CONFIG_USERCONFIG` temporary.npmrc to pass token | No credentials needed anymore |
| provenance | Relies on `NPM_CONFIG_PROVENANCE` + token | `NPM_CONFIG_PROVENANCE=true` retained (provenance auto under OIDC; explicit enable prevents first-run rejection) |

Gate sync (otherwise changes only "look right"):

- `scripts/release/verify-workflow.mjs`: `W9a` upgraded to require both URL+TOKEN vars; added `W9d`
  (gate must scan `.npmrc` literal token), `W9e` (npm CLI floor 11.5.1 must be guaranteed).
- `scripts/release/verify-guards.mjs`: added `G5f` (removed `.npmrc` scan → W9d must fail),
  `G5g` (set npm lower bound down to 11.0.0 → W9e must fail); `G5c`/`G5e` mutation anchors adjusted to new step names.

Not done (to complete on next release day):

1. Both packages' Trusted Publisher not yet registered on npm — requires 2FA present + within 48h, see §3.1.
2. No new version released: this card's acceptance stops at "config & workflow changes landed + all gates green".

Evidence & command output: `docs/_reviews/M5-3/report.md`.

---

## 12. Post-release ops checklist (run every release, don't let it become hidden debt)

One-shot turn "publish done" into auditable state. Single command, criteria in script (`R1`–`R11`, see
`docs/_reviews/M5-5/report.md` §1.3), no manual verification:

```bash
cd ~/Documents/WebSiteCode/zcblog-v2
pnpm verify:registry                       # T+0: check immediately after publish
pnpm verify:registry --min-age-hours=24    # T+24h: before time exit 3, at time is real 24h recheck
```

Exit codes: `0` pass / `1` drift (handling column in table below) / `3` less than 24h since publish (not failure).

### 12.1 Timepoints and actions

| Timing | Action | Pass criteria |
| ---- | ---- | -------- |
| T+0 (right after publish) | `pnpm verify:registry` | `R1–R9` all PASS; `R10` only INFO allowed |
| T+24h | `pnpm verify:registry --min-age-hours=24` | exit 0 (not 3), `R2/R3/R6` no drift |
| T+72h | `0.0.0-stage` placeholder decision window (single-version unpublish grace judgment line) | **Deleted on 2026-11-06**, see §12.3 |
| T+30d | `NPM_TOKEN` retirement review | See §12.5: delete environment secret + revoke npm granular token |
| Before every release | `pnpm preflight:release` + §8 full | Same scope as this release |

### 12.2 Drift handling (`verify:registry` turned red — what now)

| Where is the red | Meaning | Mitigation |
| ------ | ---- | ---- |
| `R2` version mismatch | registry `latest` differs from repo `package.json` | Local artifact not published / published but version not written back → do a release or version commit, **do not modify registry** |
| `R3` has extra dist-tag | Someone manually `npm dist-tag add` | Confirm source; to roll back `latest` follow §6.4 |
| `R4/R5` tarball or integrity | CDN unavailable / bytes mismatch integrity | Retry first; if persistent mismatch roll back per §6 (do not recompute integrity locally to accommodate) |
| `R6` provenance missing | That release did not use OIDC or was re-published with downgrade | Record and bump version; provenance cannot be backfilled |
| `R9` package outside manifest published | `PUBLISH_DIRS` inconsistent with reality | Either update `PUBLISH_DIRS` + docs, or roll back per §6 |
| `R10` placeholder targeted by tag | `latest` or a tag points to `0.0.0-stage` | **Immediately** `npm dist-tag add <pkg>@<actual version> latest` (this is a blocker, not noise) |

### 12.3 `0.0.0-stage` placeholder (deleted 2026-11-06)

- Original state: `tokens` / `og-image` each had 1 (347 B / 349 B, 2 files, published at `2026-11-06T06:37:40Z`),
  No dist-tag points to them, `stage list` empty (not staged residue), 0 downloads.
- **PO approved deletion, executed 2026-11-06**; both packages now only have `2.1.0 / 2.1.1 / 2.1.2`.
  Single version unpublish irreversible, npm requires WebAuthn for every operation:

  ```bash
  npx --yes npm@11.15.0 unpublish @marxchou/dogeared-tokens@0.0.0-stage
  npx --yes npm@11.15.0 unpublish @marxchou/dogeared-og-image@0.0.0-stage
  ```

  Practical pitfall: npm 11.12 old WebAuthn callback returned `404 /-/v1/done?authId=…`; switched to npm 11.15 and it works.
- Recheck: `node scripts/release/verify-registry.mjs --min-age-hours=0` **19 PASS / 0 FAIL**,
  `R10` both packages are `absent`.

### 12.4 Auth surface (must remain this shape after release)

| Fact | Recheck commands | Expected |
| ---- | -------- | ---- |
| Workflow reads no secrets | `grep -n "secrets\." .github/workflows/release.yml` | 0 items |
| Repo secrets lack npm token | `gh secret list -R Smart-Chou/zcblog-v2` | No `NPM_TOKEN` / `NODE_AUTH_TOKEN` |
| Environment gate still present | `gh api repos/Smart-Chou/zcblog-v2/environments` | `npm-publish` has `required_reviewers`, `can_admins_bypass=false` |
| Two packages with provenance present | `pnpm verify:registry` | `R6` PASS（SLSA v1） |

### 12.5 `NPM_TOKEN` Decommissioning task (Review on 2026-12-06; this list is not auto-executed)

M5-5 Conclusion: **Retain for 30 days until 2026-12-06**, Reason = OIDC succeeded only once (`2.1.2`), and §6.6's one-click rollback still depends on it;
and it is currently a lazy secret (not referenced by workflow). Unconditional revocation upon expiry:

```bash
# 1) Confirm the latest release used OIDC + provenance
pnpm verify:registry                                  # R6 must PASS

# 2) Delete GitHub environment secret (Web equivalent: Settings → Environments → npm-publish → Secrets)
gh api -X DELETE repos/Smart-Chou/zcblog-v2/environments/npm-publish/secrets/NPM_TOKEN
gh api repos/Smart-Chou/zcblog-v2/environments/npm-publish/secrets       # Expect total_count: 0

# 3) Revoke npm-side granular token (Web, requires 2FA)
#    https://www.npmjs.com/settings/mifsh/tokens → "Only two packages read-write, expires 2027-02-04" → Revoke

# 4) Verify release chain is unaffected + update documentation
node scripts/release/verify-workflow.mjs               # W9 series PASS
node scripts/release/preflight.mjs                     # check mode, no credentials required
```

After deletion, the §6.6 "1 revert token" plan will become invalid: the only rollback path will then be §6.2/§6.3
(deprecate or bump version); documentation must be updated accordingly.

### 12.6 Logging location

Paste output into the current `docs/_reviews/M5-*/report.md` during each 24h review; do not create scattered files:
The `RELEASE_SUMMARY` line serves as the grepable conclusion line.

---

## 13. New package first release: Trusted Publisher chicken-and-egg problem (M5-8 / D-0139)

`@marxchou/dogeared-ui` is the first new package launched **from scratch** (`@marxchou/dogeared-tokens` and
`-og-image` used a token to publish `2.1.0` during the M4 era before registering Trusted Publisher). New packages will encounter:

> npm only allows **packages already existing on registry** must register Trusted Publisher; but OIDC first release requires existing
> Trusted Publisher. → The first version cannot be automatically published via OIDC.

This is not a configuration issue in this repo, but a npm-side established constraint (`docs.npmjs.com/trusted-publishers` issue:
Trusted Publisher configuration is under package settings; GitHub community discussion #176761 documents the same phenomenon).
Additionally, newly registered Trusted Publishers **must complete a successful publication within 48 hours** to take effect; otherwise, the configuration expires and becomes invalid.

### 13.1 Two viable paths (both require PO approval + npm login state)

| Path | Steps | Whether the first release has provenance | Cost |
| ---- | ---- | --- | ---- |
| **A · Placeholder bootstrap (recommended)** | ① Use short-lived token to publishsh `0.0.0-stage` (`--tag stage`, **do not touch `latest`**) → ② Register Trusted Publisher for the package (same as D-0131's two-package recipe) → ③ `release.yml` dispatch via OIDC to publishsh `2.1.2` → ④ Unpublish placeholder (same as D-0135 within 72h process) | **Yes** (SLSA v1) | Requires one placeholder publish + one cleanup; registry will briefly show `0.0.0-stage` |
| **B · Direct token first release** | ① Publish `2.1.2` with short-lived token → ② Then register Trusted Publisher (subsequent versions use OIDC) | **None** (same as historical state of `2.1.0`/`2.1.1`) | First release lacks provenance; no cleanup needed |

Both paths **cannot** run without authenticated context: `npm trust` and token first publish each require
"account 2FA present" login state. Local `~/.npmrc` granular token currently invalid
(`GET /-/whoami` → 401, M5-8 measured), so this step must be re-logged by PO (`npm login --auth-type=web`)
or swap in a fresh granular token.

### 13.2 Path A concrete commands (copy-paste, first one actually writes registry)

```bash
# 0) Prerequisite: npm login state in (npm whoami must return mifsh); PO approved initial release
npm whoami

# 1) Placeholder version: only to "make package exist", not in latest
cd packages/ui
npm version 0.0.0-stage --no-git-tag-version --allow-same-version   # Note: back up package.json first
npm publish --tag stage --access public
git checkout -- package.json                                        # Immediately change version back to 2.1.2

# 2) Register Trusted Publisher (npm >= 11.15.0 is hard requirement, see D-0131 pitfalls)
npx --yes npm@11.15.0 trust github @marxchou/dogeared-ui \
  --file release.yml --repo Smart-Chou/zcblog-v2 --env npm-publish --allow-publish --yes
npx --yes npm@11.15.0 trust list @marxchou/dogeared-ui     # Expect publish, stage publish

# 3) Publish real version via OIDC within 48h (release.yml: dry_run=false + confirm_publish=PUBLISH + environment approval)
gh workflow run release.yml -f dry_run=false -f confirm_publish=PUBLISH

# 4) Clean up placeholder within 72h after publish (D-0135 policy; first check if any tag points to it)
npm dist-tag ls @marxchou/dogeared-ui
npm unpublish @marxchou/dogeared-ui@0.0.0-stage
```

### 13.3 Current status (2026-11-07, path B published)

- `packages/ui` has `private: false` + `publishConfig.access=public`; `2.1.2` published with account token,
  `latest` points to `2.1.2`, clean install passes. **No provenance** (PO chose path B, explicitly accepted).
- Trusted Publisher **still not registered**: `npm trust` returns `403 POST /-/package/@marxchou%2Fdogeared-ui/trust` after WebAuthn;
  npm account 2FA interaction incomplete, not a package permission issue. Before registration completes **do not** pushsh `v2.1.2` tag, also do not use
  `--mode=publish` run release.yml (OIDC first publish will fail).
- `0.0.0-stage` placeholder auto-created by new package, `dist-tags` does not point to it, stay within 72h window using session with 2FA
  `npm unpublish @marxchou/dogeared-ui@0.0.0-stage` cleanup.
- `verify-registry.mjs --min-age-hours=0` current: 25 PASS / 1 FAIL / 1 INFO. FAIL is ui's `R6`
  (no provenance, path B expected); INFO is ui's `R10` placeholder. tokens/og-image still all green.
- Reproduction and evidence: `docs/_reviews/M5-8/report.md` §11.

## Public theme export and tags

The public theme repository `smart-chou/dogeared` is a source export of the theme code, not a manual copy.
Pushing a root repository tag `pkg-v<version>` triggers `.github/workflows/export-public.yml`, which runs
`scripts/export-public.mjs` and compares the export against the public tree (diff gate). The same commit is
tagged in the public repository as `v<version>`, so a root tag maps to a public tag by stripping the `pkg-`
prefix, for example `pkg-v2.1.2` maps to `v2.1.2`.

Each export writes a deterministic `export-meta.json` at the export root so the public snapshot can be traced
back to the source commit. The file has no timestamp, so exporting the same commit twice produces
byte-identical output and the diff gate stays quiet. Fields:

| Field | Meaning |
| --- | --- |
| `generator` | Exporter identifier (`scripts/export-public.mjs`). |
| `sourceVersion` | `version` from the root `package.json`. |
| `sourceCommit` | Source commit (`git rev-parse HEAD`), or `null` outside a git checkout. |
| `sourceTag` | Root tag matching `pkg-v*` at HEAD (`git describe --exact-match --tags HEAD`), or `null`. |
| `files` | Total exported files, excluding `.git` and `export-meta.json` itself. |
| `classes` | Export category counts: `theme`, `overlay`, `exclude`. |

The export report (stdout and `--report`) prints the same version, commit, and tag summary. `--dry-run`
computes the same metadata and prints it in the report without writing any file.

Current state: the root tag `pkg-v2.1.2` does not exist yet and the public repository has 0 tags. How to
create the missing root tag and the corresponding public `v<version>` tags is pending an owner decision.


