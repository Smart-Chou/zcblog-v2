# M5-5 · Release Ops Summary (24h registry / token / stage) report

- Blocked: `t_6f664809` (M5-5, depends on M5-4)
- Execution: 2026-11-06 23:23–23:40 HKT (= `2026-11-06T15:23Z`–`15:40Z`)
- Upstream: M5-4 used GitHub OIDC to release `tokens` / `og-image` `2.1.2`, run [42240709462](https://github.com/Smart-Chou/zcblog-v2/actions/runs/42240709462) (`conclusion=success`, 15:11:28Z–15:13:01Z)
- Nature of this round: **Read-only verification**. No registry write operations were performed (no publish /, unpublish /, deprecate / dist-tag add), and no GitHub secrets were deleted.

## 0. Conclusion Summary

| Item | Conclusion |
| -- | ---- |
| registry version / dist-tag / tarball / integrity / provenance / ownership | **ALL PASS** (17 PASS / 0 FAIL / 0 WARN), command `node scripts/release/verify-registry.mjs` |
| 404 issue | `@marxchou/dogeared-ui` = 404 (outside release manifest, matches D-0120); non-existent version `2.1.3` = 404 |
| `0.0.0-stage` placeholder | Each of the two packages has one, **no dist-tag pointing, no staged residue, no downloads, no dependents**; does not affect installation. **Recommend deletion, but requires separate PO approval** (this card only verifies) |
| Does `release.yml` read token | **Does not read**. `secrets.` appears 0 times in file; OIDC gate conversely treats `NPM_TOKEN` / non-placeholder `NODE_AUTH_TOKEN` as hard failure condition |
| `NPM_TOKEN` current status | **Still in** `npm-publish` environment secret (created 2026-11-06T06:29Z, granular, only two packages read-write, expires 2027-02-04); workflow does not reference it |
| Token disposal recommendation | **Retain 30 days until 2026-12-06 for re-review, unconditional revocation upon expiry** (reason and operation order see §4) |
| 24h spot check | **Completed (2026-11-08 15:37 HKT)**: `R11` 27.5h ≥ 24h; 26 PASS / 1 FAIL (ui R6 no provenance, path B known) / 1 INFO (ui stage placeholder pending M5-8a); no registry write operations (§2) |

## 1. registry 24h re-check (this round is T+12min baseline)

### 1.1 Why this round is not '24h'

- `2.1.2` actual time entering registry (based on registry's `time` field):
  - `@marxchou/dogeared-og-image` → `2026-11-06T15:15:33.555Z`
  - `@marxchou/dogeared-tokens` → `2026-11-06T15:16:33.075Z`
- This card starts `2026-11-06T15:23Z`, first re-check command runs at `15:28:26Z` → **T+12min**.
- `release.yml`'s publish step ends at 15:12:5x, registry persistence time ~2.5 minutes later than run (registry-side recording delay, not two publishes; each package has only one `2.1.2` version record).
- 24h spot check due: **`2026-11-07T15:16:33Z` (= 2026-11-07 23:16 HKT)**, see §2.

### 1.2 Commands and output (verbatim)

```console
$ cd ~/Documents/WebSiteCode/zcblog-v2
$ node scripts/release/verify-registry.mjs --out=…/registry-t0.json

== Post-publish registry recheck (read-only) ==
[PASS] R1 @marxchou/dogeared-tokens registry reachable (HTTP 200)
[PASS] R2 @marxchou/dogeared-tokens latest = 2.1.2 (matches repo packages/tokens/package.json)
[PASS] R3 @marxchou/dogeared-tokens dist-tags only latest (no next/beta/stage stray tags)
[PASS] R4 @marxchou/dogeared-tokens@2.1.2 tarball downloadable (HTTP 200, 20748 B)
[PASS] R5 @marxchou/dogeared-tokens@2.1.2 integrity verified (sha512-pmzNV9jDuZY8e0hsw...)
[PASS] R6 @marxchou/dogeared-tokens@2.1.2 provenance = SLSA v1 (attestation bundle reachable)
[PASS] R7 @marxchou/dogeared-tokens@2.1.2 maintainers = mifsh, not deprecated
[PASS] R8 @marxchou/dogeared-tokens@2.1.2 published 2026-11-06T15:16:33.075Z (12min ago)
[PASS] R1 @marxchou/dogeared-og-image registry reachable (HTTP 200)
[PASS] R2 @marxchou/dogeared-og-image latest = 2.1.2 (matches repo packages/og-image/package.json)
[PASS] R3 @marxchou/dogeared-og-image dist-tags only latest (no next/beta/stage stray tags)
[PASS] R4 @marxchou/dogeared-og-image@2.1.2 tarball downloadable (HTTP 200, 12284 B)
[PASS] R5 @marxchou/dogeared-og-image@2.1.2 integrity verified (sha512-2FPKklzJOSN1SylYr...)
[PASS] R6 @marxchou/dogeared-og-image@2.1.2 provenance = SLSA v1 (attestation bundle reachable)
[PASS] R7 @marxchou/dogeared-og-image@2.1.2 maintainers = mifsh, not deprecated
[PASS] R8 @marxchou/dogeared-og-image@2.1.2 published 2026-11-06T15:15:33.555Z (13min ago)
[PASS] R9 @marxchou/dogeared-ui registry 404 (outside publish manifest, expected)
[INFO] R10 @marxchou/dogeared-tokens still has 0.0.0-stage placeholder (8.8h ago, no tag points to it)
[INFO] R10 @marxchou/dogeared-og-image still has 0.0.0-stage placeholder (8.8h ago, no tag points to it)

RELEASE_SUMMARY {"title":"Post-publish registry recheck (read-only)","ok":true,"counts":{"PASS":17,"FAIL":0,"WARN":0,"INFO":2,"SKIP":0},"checkedAt":"2026-11-06T15:28:26.433Z","minAgeHours":0,"newestPublish":"@marxchou/dogeared-tokens@2.1.2 @ 2026-11-06T15:16:33.075Z (12min)","placeholder":{"@marxchou/dogeared-tokens":"present/window-open","@marxchou/dogeared-og-image":"present/window-open"}}
EXIT=0
```

Independent corroboration (different path from script, `npm` CLI + registry HTTP):

```console
$ npm view @marxchou/dogeared-tokens dist-tags version --json
{ "dist-tags": { "latest": "2.1.2" }, "version": "2.1.2" }
$ npm view @marxchou/dogeared-og-image dist-tags version --json
{ "dist-tags": { "latest": "2.1.2" }, "version": "2.1.2" }

$ npm view @marxchou/dogeared-tokens@2.1.2 dist --json      # Excerpt
{ "shasum": "fde587b6…668d3",
  "tarball": "https://registry.npmjs.org/@marxchou/dogeared-tokens/-/dogeared-tokens-2.1.2.tgz",
  "fileCount": 8, "unpackedSize": 68867,
  "integrity": "sha512-pmzNV9jDuZY8e0hswtOgtLh4UXGD1Dfcm6iZyOjqADPwZp7HJG+XvpxrsV1GE8LJ8o4BY9e2DtjJLYO928WfGg==",
  "attestations": { "url": "https://registry.npmjs.org/-/npm/v1/attestations/@marxchou%2fdogeared-tokens@2.1.2",
                    "provenance": { "predicateType": "https://slsa.dev/provenance/v1" } } }
$ npm view @marxchou/dogeared-og-image@2.1.2 dist --json    # Excerpt
{ "tarball": "…/dogeared-og-image-2.1.2.tgz", "fileCount": 13, "unpackedSize": 49212,
  "attestations": { "provenance": { "predicateType": "https://slsa.dev/provenance/v1" } } }

$ curl -sS -o /dev/null -w '%{http_code}\n' https://registry.npmjs.org/@marxchou%2Fdogeared-tokens   # 200
$ curl -sS -o /dev/null -w '%{http_code}\n' https://registry.npmjs.org/@marxchou%2Fdogeared-og-image # 200
$ curl -sS -o /dev/null -w '%{http_code}\n' https://registry.npmjs.org/@marxchou%2Fdogeared-ui       # 404

$ npm view @marxchou/dogeared-tokens@2.1.3 version    # → npm error 404 (non-existent version indeed 404)
$ npm view @marxchou/dogeared-ui version              # → npm error 404 (ui not published)

$ npm access list packages @marxchou
@marxchou/dogeared-og-image: read-write
@marxchou/dogeared-tokens: read-write
$ npm whoami            # mifsh
$ npm view … maintainers # ["mifsh <…>"] (both packages same)
```

### 1.3 Criteria (`scripts/release/verify-registry.mjs`, added in this card)

| ID | Criterion | Level |
| -- | ---- | ---- |
| R1 | registry metadata reachable (HTTP 200) | FAIL |
| R2 | `dist-tags.latest` == repo `packages/*/package.json` version (code and registry not drifted) | FAIL |
| R3 | `dist-tags` has only `latest` (stray tags like next/beta/stage indicate manual edits) | WARN |
| R4 | Target version tarball is downloadable and non-empty | FAIL |
| R5 | tarball computed `sha512-base64` == `dist.integrity` | FAIL |
| R6 | `dist.attestations.provenance.predicateType` == SLSA v1, and attestation bundle endpoint reachable | FAIL |
| R7 | maintainer non-empty, version not deprecated | WARN |
| R8 | Print publish time and elapsed time (24h clock) | Record |
| R9 | Outside the release manifest (`ui`) must still be 404; if published, WARN (scope drift) | WARN |
| R10 | `0.0.0-stage` placeholder: exists but **must not** be pointed to by any dist-tag; report unpublish window | FAIL/INFO |
| R11 | If `--min-age-hours=24` since publish is insufficient, **exit 3** (explicitly "not yet 24h recheck", no false report) | Exit code |

Negative self-check (proving it actually has teeth):

```console
$ node scripts/release/verify-registry.mjs --min-age-hours=24 --json
RELEASE_SUMMARY {… "ok":true,… "minAgeHours":24,"newestPublish":"…（12min）" …}
EXIT=3        # ← Under 24h yields 3, not 0
```

Script is read-only: sends no authenticated requests (no `_authToken` reads, no `npm publish/dist-tag/unpublish`),
The tarball verification for `R5` also proves the CDN bytes match integrity.

## 2. 24h spot check (completed 2026-11-08 15:37 HKT)

- Actual run: `2026-11-08T07:37:11Z` = **2026-11-08 15:37 HKT**
- Latest release: `ui@2.1.2` at `2026-11-07T04:05:20.598Z` (path B), **27.5h** ago; `tokens` / `og-image` 40.3/40.4h ago. 24h window satisfied.
- Command: `pnpm verify:registry --min-age-hours=24`
- Exit code: **1**. The only FAIL is `ui R6（无 provenance）`, a known item M5-8 path B explicitly accepted at publish time, not new drift within 24h; the other 26 items PASS, and `R11` explicitly states "24h window satisfied". No registry write operations.

```console
$ node scripts/release/verify-registry.mjs --min-age-hours=24

== Post-publish registry recheck (read-only) ==
[PASS] R1 @marxchou/dogeared-tokens registry reachable (HTTP 200)
[PASS] R2 @marxchou/dogeared-tokens latest = 2.1.2 (matches repo packages/tokens/package.json)
[PASS] R3 @marxchou/dogeared-tokens dist-tags only latest (no next/beta/stage stray tags)
[PASS] R4 @marxchou/dogeared-tokens@2.1.2 tarball downloadable (HTTP 200, 20748 B)
[PASS] R5 @marxchou/dogeared-tokens@2.1.2 integrity verified (sha512-pmzNV9jDuZY8e0hsw...)
[PASS] R6 @marxchou/dogeared-tokens@2.1.2 provenance = SLSA v1 (attestation bundle reachable)
[PASS] R7 @marxchou/dogeared-tokens@2.1.2 maintainers = mifsh, not deprecated
[PASS] R8 @marxchou/dogeared-tokens@2.1.2 published 2026-11-06T15:16:33.075Z (40.3h ago)
[PASS] R1 @marxchou/dogeared-ui registry reachable (HTTP 200)
[PASS] R2 @marxchou/dogeared-ui latest = 2.1.2 (matches repo packages/ui/package.json)
[PASS] R3 @marxchou/dogeared-ui dist-tags only latest (no next/beta/stage stray tags)
[PASS] R4 @marxchou/dogeared-ui@2.1.2 tarball downloadable (HTTP 200, 6233 B)
[PASS] R5 @marxchou/dogeared-ui@2.1.2 integrity verified (sha512-vsa6BZZok8gbKY5CZ...)
[FAIL] R6 @marxchou/dogeared-ui@2.1.2 no attestations (provenance missing)
           Republish version or check publish 是否带 provenance
[PASS] R7 @marxchou/dogeared-ui@2.1.2 maintainers = mifsh, not deprecated
[PASS] R8 @marxchou/dogeared-ui@2.1.2 published 2026-11-07T04:05:20.598Z (27.5h ago)
[PASS] R1 @marxchou/dogeared-og-image registry reachable (HTTP 200)
[PASS] R2 @marxchou/dogeared-og-image latest = 2.1.2 (matches repo packages/og-image/package.json)
[PASS] R3 @marxchou/dogeared-og-image dist-tags only latest (no next/beta/stage stray tags)
[PASS] R4 @marxchou/dogeared-og-image@2.1.2 tarball downloadable (HTTP 200, 12284 B)
[PASS] R5 @marxchou/dogeared-og-image@2.1.2 integrity verified (sha512-2FPKklzJOSN1SylYr...)
[PASS] R6 @marxchou/dogeared-og-image@2.1.2 provenance = SLSA v1 (attestation bundle reachable)
[PASS] R7 @marxchou/dogeared-og-image@2.1.2 maintainers = mifsh, not deprecated
[PASS] R8 @marxchou/dogeared-og-image@2.1.2 released 2026-11-06T15:15:33.555Z (40.4h ago)
[PASS] R10 @marxchou/dogeared-tokens has no 0.0.0-stage placeholder
[INFO] R10 @marxchou/dogeared-ui still has 0.0.0-stage placeholder (27.6h ago, no tag pointing to it)
           unpublish 窗口: 72h (27.6h after publish -> still self-deletable)
           Deletion requires separate PO approval (M5-5 only verifies, does not execute)
[PASS] R10 @marxchou/dogeared-og-image has no 0.0.0-stage placeholder
[PASS] R11 27.5h since last publish >= 24h (24h window satisfied)

RELEASE_SUMMARY {"title":"Post-publish registry recheck (read-only)","ok":false,"counts":{"PASS":26,"FAIL":1,"WARN":0,"INFO":1,"SKIP":0},"checkedAt":"2026-11-08T07:37:11.710Z","minAgeHours":24,"newestPublish":"@marxchou/dogeared-ui@2.1.2 @ 2026-11-07T04:05:20.598Z (27.5h)","placeholder":{"@marxchou/dogeared-tokens":"absent","@marxchou/dogeared-ui":"present/window-open","@marxchou/dogeared-og-image":"absent"}}
[ELIFECYCLE] Command failed with exit code 1.
```

Interpretation:

- `tokens` / `og-image`: version, dist-tag, tarball, integrity, provenance, maintainer all undrifted (R1–R8 PASS).
- `ui`: version / tarball / integrity / dist-tag normal; `R6` has no attestations, accepted per path B, no re-release.
- `R10`: tokens / og-image `0.0.0-stage` already `absent`; ui still `present/window-open` (27.6h, within 72h window), deferred per M5-8a until the PO ban lifts; this card performed no deletion.
- No new CI scheduled tasks; any new workflow / cron remains an infrastructure change, pending PO approval.
- Read-only; no publish / unpublish / deprecate / dist-tag write operations performed.

## 3. `0.0.0-stage` placeholder: Read-only verification conclusion

### 3.1 Facts

```console
$ npm view @marxchou/dogeared-tokens versions --json
[ "0.0.0-stage", "2.1.0", "2.1.1", "2.1.2" ]
$ npm view @marxchou/dogeared-og-image versions --json
[ "0.0.0-stage", "2.1.0", "2.1.1", "2.1.2" ]

$ npm view @marxchou/dogeared-tokens@0.0.0-stage dist --json
{ "shasum": "aac8d293…", "fileCount": 2, "unpackedSize": 347,
  "tarball": "…/dogeared-tokens-0.0.0-stage.tgz" }        # 347 B / 2 files = pure placeholder
$ npm view @marxchou/dogeared-og-image@0.0.0-stage dist --json
{ "fileCount": 2, "unpackedSize": 349 }                   # 349 B / 2 files

dist-tags (two packages): { "latest": "2.1.2" } # No tags point to 0.0.0-stage
0.0.0-stage publish time: 2026-11-06T06:37:40Z (both packages same second, = package creation time)

$ npx --yes npm@11.15.0 stage list @marxchou/dogeared-tokens
No staged versions of package name "@marxchou/dogeared-tokens".
$ npx --yes npm@11.15.0 stage list @marxchou/dogeared-og-image
No staged versions of package name "@marxchou/dogeared-og-image".

$ curl -sS "https://api.npmjs.org/downloads/point/last-week/@marxchou/dogeared-tokens"
{"error":"package @marxchou/dogeared-tokens not found"}   # Package not in download stats = 0 downloads
   (compare: same URL with @babel/core returns normal data, so not an API usage issue)
```

### 3.2 Conclusion

1. **Not staged residue**: `stage list` both packages are empty; staged publishing has no pending versions.
2. **Excluded from resolution**: `latest` points to `2.1.2`, no dist-tag points to `0.0.0-stage`; it is a prerelease of `0.0.0`,
   ranges like `^2` / `~2` / `2.x` / `*` will not match it (only explicit `pkg@0.0.0-stage` will install it).
3. **No dependents**: 0 downloads (no stats API record), no consumers outside the release manifest; it is a placeholder tar, 2 files 347/349 B.
4. **Only actual cost**: extra glance required during every registry audit; `npm search` one extra line of noise in the package version list.
5. **Deletion feasible**: single-version unpublish can only be done via CLI (`npm unpublish <pkg>@<version>`), both current packages satisfy
   the conditions "published <72h / no dependents / weekly downloads <300 / single maintainer"; **deletable within or outside the window**;
   Note that after deletion, version `0.0.0-stage` cannot be reused (does not affect `2.x`), and the entire package unpublish triggers a 24h cooldown.

### 3.3 Action Recommendation (requires separate PO approval; not executed in this card)

Recommended: **Delete** (clear noise once to prevent it from being mistaken for "old versions available for install"):

```bash
# Prerequisite: account 2FA (auth-and-writes), local npm whoami = mifsh
export BW_SESSION="$(cat ~/.bw_session)"   # Only when TOTP is needed
npm unpublish @marxchou/dogeared-tokens@0.0.0-stage --otp=<6 位码>
npm unpublish @marxchou/dogeared-og-image@0.0.0-stage --otp=<6 位码>

# Post-deletion verification (should only 2.1.0/2.1.1/2.1.2 remain, latest is still 2.1.2)
npm view @marxchou/dogeared-tokens versions --json
npm view @marxchou/dogeared-og-image versions --json
node scripts/release/verify-registry.mjs
```

If PO chooses "keep", register as an accepted known limitation (`docs/release.md` §9) and do not re-discuss.

**Risk Warning**: unpublish is **irreversible** is a registry write operation and requires OTP. These two factors are why this card was not executed.

## 4. Token retirement verification

### 4.1 `release.yml` does not read token (evidence)

```console
$ grep -n "secrets\." .github/workflows/release.yml
(no output: entire workflow references no secrets)

$ grep -nE "NPM_TOKEN|NODE_AUTH_TOKEN|_authToken" .github/workflows/release.yml
5:# Publish auth: npm Trusted Publishing (GitHub OIDC), no longer using long-lived NPM_TOKEN.
222:            id-token: write # provenance requires OIDC
280:...missing ACTIONS_ID_TOKEN_REQUEST_URL /..._TOKEN):...this run will not fall back to NPM_TOKEN
283:  if [ -n "${NPM_TOKEN:-}" ]; then           → exit 1   # Hard fails on presence
289:  if [ -n "${NODE_AUTH_TOKEN:-}" ] && [ "${NODE_AUTH_TOKEN}" != "XXXXX-XXXXX-XXXXX-XXXXX" ]; then → exit 1
295-301: scan $HOME/.npmrc / $GITHUB_WORKSPACE/.npmrc / $RUNNER_TEMP/.npmrc / $NPM_CONFIG_USERCONFIG for literal _authToken -> exit 1
```

Only credential is OIDC (`id-token: write`); `NODE_AUTH_TOKEN` allowed only as 'setup-node's `XXXXX-XXXXX-XXXXX-XXXXX` placeholder'
Literal token in `.npmrc` causes immediate failure. **No step injects `secrets.NPM_TOKEN`.**

### 4.2 Existing token asset inventory

| Location | Existence | Content / permissions | Who can read |
| ---- | -------- | ----------- | -------- |
| Repository secrets (`gh secret list`) | **None** `NPM_TOKEN` / `NODE_AUTH_TOKEN` | Only `ARTICLES_PAT` / `CF_PAGES_TOKEN` / `CF_PURGE_TOKEN` / `CF_ZONE_ID` | — |
| `npm-publish` environment secret | **Has** `NPM_TOKEN` (created `2026-11-06T06:29:28Z`) | Granular token, only two packages read-write, **expires 2027-02-04** | Only jobs using that environment; workflow does not reference → currently **lazy** |
| Local `~/.npmrc` | Has 1 line of `_authToken` (value not recorded, not in repo/docs) | `npm whoami` = **mifsh**; for two packages `read-write` | Only affects local commands, not CI |
| npm-side Trusted Publisher | Two packages registered and successfully published once (`2.1.2`, SLSA v1) | 48h expiry clause lifted due to successful first publish | — |

`npm-publish` environment protection surface (`gh api repos/.../environments`):

```json
{"name":"npm-publish","can_admins_bypass":false,
 "protection_rules":[{"type":"required_reviewers","prevent_self_review":false,
                      "reviewers":[{"type":"User","reviewer":{"login":"Smart-Chou"}}]}]}
```

### 4.3 Recommendation: **Retain 30 days (review by 2026-12-06), unconditionally revoke on expiry**

Not 'delete now'; based on three empirical findings:

1. **OIDC succeeded only once** (`2.1.2`). Single success insufficient to prove long-term stability;
   Emergency rollback of `docs/release.md` §6.6 (1 revert to revert token) depends on this secret still existing.
2. **Cannot "partially restore" once deleted**: granular token cannot be recovered once revoked, must create new; creating new token requires 2FA + re-evaluate scope.
   Retention cost is just "one inert secret"; deletion benefit is "one fewer readable credential" — current workflow doesn't read it at all,
   Actual attack surface has converged to "people with environment approval permission + workflow write permission".
3. **2 natural checkpoints within 30 days**: next release (version after M5-6) if OIDC succeeds again, can delete early;
   If fails, can use this token to rollback, rather than minting credentials during incident.

**Hard expiry constraint**: `2026-12-06` review; token itself `2027-02-04` expires — after review date, delete regardless of whether another release occurred.

### 4.4 Revocation runbook (execute after 30 days / when conditions met early, this card not executed)

```bash
# 0) Pre-check: latest release confirmed OIDC and provenance present
node scripts/release/verify-registry.mjs        # R6 must PASS

# 1) Delete GitHub environment secret (equivalent UI: Settings → Environments → npm-publish → Secrets → delete NPM_TOKEN)
gh api -X DELETE repos/Smart-Chou/zcblog-v2/environments/npm-publish/secrets/NPM_TOKEN
gh api repos/Smart-Chou/zcblog-v2/environments/npm-publish/secrets   # Expect total_count: 0

# 2) Revoke npm-side that granular token (web, requires 2FA)
#    https://www.npmjs.com/settings/mifsh/tokens → find "only two packages read-write, expires 2027-02-04" entry → Revoke

# 3) Verify: OIDC publish chain unaffected (workflow never read it)
node scripts/release/verify-workflow.mjs        # W9 series still PASS
node scripts/release/preflight.mjs              # check mode, no credentials needed

# 4) Sync docs: docs/release.md §3 table NPM_TOKEN row change to "deleted", §6.6 rollback plan downgraded to "can only forward version"
```

**Local `~/.npmrc` handling**: retain. It only serves local read-only queries (`npm view` / `access list` / `whoami`),
Not in CI; if need to tighten later, change to `npm token`-level read-only token, not bundled with this retirement.

## 5. Things not done this round (explicit boundary)

- No publish / unpublish / deprecate / `dist-tag add` — zero writes on registry. Evidence:
  - Script only has `fetch(url)` (GET), no npm authenticated write commands; authenticated calls this round only `npm whoami` /
    `npm access list packages` / `npm stage list`, both read-only.
  - **`time.modified` not modified** (write operations inevitably advance this field): during this card run
    `tokens` always `2026-11-06T15:16:33.464Z`, `og-image` always `2026-11-06T15:15:33.902Z`,
    At the `2026-11-06T15:33:34Z` recheck, these two values remained unchanged.
- Did not delete the 'NPM_TOKEN environment secret' (write operation, requires PO).
- Did not add CI scheduled task / cron (infrastructure change, requires PO).
- Did not falsely report the 24h spot check as completed (12 minutes after release, `--min-age-hours=24` explicitly exit 3).

## 6. Acceptance comparison

| Acceptance item | state | Evidence |
| ------ | ---- | ---- |
| 24h recheck has command output | ✅ (T+12min baseline + reusable command) | §1.2 full output; §2 on-time command `pnpm verify:registry --min-age-hours=24` (not yet due exit 3 verified) |
| stage conclusion clear | ✅ | §3.2 four conclusions + §3.3 disposal recommendation (recommend delete, requires PO approval) |
| token retirement recommendation includes operational steps | ✅ | §4.3 retain 30 days rationale + §4.4 four-step operation sheet (includes verification command and doc sync) |
| No unauthorized registry write operations produced | ✅ | §5; script only GET, `release.yml` not triggered this round |

## 7. Legacy / Handover

1. **M5-5b (card created `t_330526fe`, blocked until 2026-11-07 23:16 HKT)**: run `pnpm verify:registry --min-age-hours=24` after due time,
   Append output to this report §2; `exit 3` indicates not yet due, do not change to 0 to cover it up.
2. **PO Decision 1**: `0.0.0-stage` delete or keep (§3.3, two commands + OTP).
3. **PO Decision 2**: Whether `NPM_TOKEN` accepts 'retain 30 days until 2026-12-06' (§4.3), and whether to approve adding read-only scheduled workflow (§2).
4. **Copy-level follow-up**: `docs/release.md` §3's NPM_TOKEN line, §6.6's rollback prerequisite, §8's local reproduction checklist updated per this round's conclusions; §9 see 'Known Limitations'.

## 7. Write operations after PO approval (added 2026-11-06 23:48 HKT)

PO decision: **`0.0.0-stage` delete; `NPM_TOKEN` retain 30 days**.

- Deleted:
  - `@marxchou/dogeared-tokens@0.0.0-stage`
  - `@marxchou/dogeared-og-image@0.0.0-stage`
- Operation method: `npx --yes npm@11.15.0 unpublish <pkg>@0.0.0-stage`, both require WebAuthn;
  npm 11.12's old callback returns `404 /-/v1/done?authId=…`, npm 11.15 normal.
- Verification (`node scripts/release/verify-registry.mjs --min-age-hours=0`):
  **19 PASS / 0 FAIL / 0 WARN**, both `R10` packages are `absent`; `latest` are all `2.1.2`,
  tarball, integrity, and SLSA v1 provenance all PASS.
- `NPM_TOKEN`: Retain for 30 days, retirement review on **2026-12-06**; see `docs/release.md` §12.5 for operation ticket.
- 24h inspection still executed by M5-5b on **2026-11-07 23:16 HKT**; this deletion does not affect that check.

