# M4-10 · Release gate P1 converges on the release manifest

- Task: `t_49fc208e` (M4-10)
- Baseline: `ca82d7e` (HEAD after M4-9 closure)
- Conclusion: **P1 acceptance scope narrowed to "release checklist"**. After flipping private for `packages/tokens` + `packages/og-image`, `preflight --mode=publish` **exit 0**; `packages/ui` keeps `private:true` INFO-only (no longer a hard failure); publish-plan contains only two packages. `verify-guards` 15/15, `verify-workflow` 24/24, and `gates:all` exit 0.
- Boundaries: no publish, no dist-tag created, registry untouched, `packages/**` unchanged, `.changeset/config.json` unchanged, no commit/push.

---

## 1. Root cause (restated from actual testing, not guesswork)

Before the fix, `scripts/release/preflight.mjs`'s P1 was 'take the three packages from `loadPackages()` and judge each for private':

```js
for (const p of packages) {
    if (p.private) {
        if (isPublish) c.fail("P1", `${p.name} Still private: true, release prohibited`, ...);
        else c.info("P1", ...);
    } else c.pass("P1", `${p.name} Private: false, can publish`);
}
```

`loadPackages()`'s criteria come from `PACKAGE_DIRS` (three packages in lockstep), so 'ui never publishes per D-0120' and 'publish mode prohibits any private packages' conflict: tokens/og-image's first release would already stop at preflight.

**Key point: this is not a changesets problem.** `@changesets/cli@3.0.3`'s `getPublishPlan` `filter(pkg => !pkg.packageJson.private)` first, so private packages never enter the publish-plan (reconfirmed by this run's positive-case test; see §4-02's `plan` with only two packages).

## 2. Changes

### 2.1 `scripts/release/lib.mjs`: Add release manifest (single source of truth)

Two constants have different semantics, **do not merge**:

| Constants | Value | Semantic |
| --- | --- | --- |
| `PACKAGE_DIRS` (unchanged) | tokens / ui / og-image | Three-package lockstep version, build, pack manifest, LICENSE/NOTICE, P-series checks scope |
| `PUBLISH_DIRS` (new) | `packages/tokens`、`packages/og-image` | Packages actually going to registry this phase; only manifest packages must `private:false` |

Also export `isPublishTarget(dir)`; preflight uses it to determine scope (change release scope only here).

### 2.2 `scripts/release/preflight.mjs`: P1 four-combination decision

| In release manifest | `private` | Results | Message |
| --- | --- | --- | --- |
| Yes | `true` | **FAIL** (publish mode) / INFO (check mode) | Retain original message `${name} 仍是 private:true，禁止发布` |
| Yes | `false` | PASS | `${name} private:false，可发布` |
| No | `true` | **INFO** | `${name} 不在发布清单内，按 D-0120 本阶段不发布，允许 private` |
| No | `false` | **WARN** | `${name} 不在发布清单内却是 private:false（疑似误翻转，请复核）` |

Add self-consistency check: directories in `PUBLISH_DIRS` not in `PACKAGE_DIRS` → FAIL (prevent manifest drift).
`RELEASE_SUMMARY` adds two fields for CI archiving: `publishSet` (release manifest), `privatePackages` (current private package names). P5 empty plan message changed from 'three packages remain private' to 'packages in release manifest remain private'.

### 2.3 `scripts/release/verify-guards.mjs`: G4 rewrite assertions according to new semantics

- `G4a` Current repository state (two packages still private in the release list) → publish mode must reject, regex tightened from `/private/` to `/仍是 private:true，禁止发布/` (no longer mis‑matched by INFO line).
- `G4b` Empty plan must be rejected (unchanged).
- `G4c` check mode allow exit 0 (unchanged).
- **`G4d` (new)** temporary workspace to create release state: packages in `PUBLISH_DIRS` are flipped to `private:false`, `packages/ui` remain `private:true`, add a pending changeset → P1 no FAIL and UI line is `[INFO]` and contains `D-0120`.
- **`G4e` (new)** Same workspace `preflight --mode=publish` → `exit 0`, and `RELEASE_SUMMARY.publishPlan` package name set **exactly equals** `PUBLISH_DIRS` (ui must not appear).
- **`G4f` (new)** Off-manifest package flipped to `private:false` → must emit `[WARN] ... 疑似误翻转` (prevent silent extra package).
- Workspace reuses real repo `node_modules` symlinks, `npx changeset` offline install; run copy's own `preflight.mjs` in copy, real repo read-only.

### 2.4 `docs/release.md` / `scripts/release/verify-changeset-loop.mjs` (docs)

- `docs/release.md`: Status section, release preconditions, §4 steps, known blockers table all changed to 'packages in release manifest' scope; add § 'Release Manifest (PUBLISH_DIRS)' cross-reference and four-combination explanation.
- `verify-changeset-loop.mjs`: Only add 2 comment lines, recording a **pre-existing** red flag (see §6), no behavior change.

### 2.5 Full diff

`docs/_reviews/M4-10/diff.patch` (391 lines, `git diff -- scripts/release docs/release.md`). Two core changes:

```diff
--- a/scripts/release/lib.mjs
+++ b/scripts/release/lib.mjs
@@ -19,6 +19,18 @@ export const REPO_ROOT = ...
 export const PACKAGE_DIRS = ["packages/tokens", "packages/ui", "packages/og-image"];
 
+// Release manifest (**single source of truth for publish scope**). Semantics differ from PACKAGE_DIRS, do not merge:
+// - PACKAGE_DIRS is the scope for "three-package lockstep / build / pack checks" — all three packages count;
+// - PUBLISH_DIRS is "packages that actually go to the registry in this run/phase" — only packages here must have private:false.
+export const PUBLISH_DIRS = ["packages/tokens", "packages/og-image"];
+
+export function isPublishTarget(dir) {
+    return PUBLISH_DIRS.includes(dir);
+}
```

```diff
--- a/scripts/release/preflight.mjs
+++ b/scripts/release/preflight.mjs
-for (const p of packages) {
-    if (p.private) {
-        if (isPublish) c.fail("P1", `${p.name} 仍是 private:true，禁止发布`, ...);
-        else c.info("P1", `${p.name} private:true（检查模式允许；发布前需翻转）`);
-    } else {
-        c.pass("P1", `${p.name} private:false，可发布`);
+for (const dir of PUBLISH_DIRS) {
+    if (!PACKAGE_DIRS.includes(dir))
+        c.fail("P1", `发布清单里的 ${dir} 不在 PACKAGE_DIRS 中（发布清单与三包口径不一致）`, ...);
+}
+for (const p of packages) {
+    if (isPublishTarget(p.dir)) {
+        if (p.private) {
+            if (isPublish) c.fail("P1", `${p.name} 仍是 private:true，禁止发布`, ...);
+            else c.info("P1", `${p.name} private:true（检查模式允许；发布前需翻转）`);
+        } else c.pass("P1", `${p.name} private:false，可发布`);
+    } else if (p.private) {
+        c.info("P1", `${p.name} 不在发布清单内，按 D-0120 本阶段不发布，允许 private`, ...);
+    } else {
+        c.warn("P1", `${p.name} 不在发布清单内却是 private:false（疑似误翻转，请复核）`, ...);
     }
 }
```

## 3. Reproduction script (new this time, all read-only real repo)

| Scripts | Purpose |
| --- | --- |
| `docs/_reviews/M4-10/probe-publish-set.sh` | `/tmp` copy flips tokens/og-image two private + ui stays private + add pending changeset → run copy preflight |
| `docs/_reviews/M4-10/capture-evidence.sh` | Run all commands for this report §4–§7 in one go, output to `logs/` |

The two logs generated by `capture-evidence.sh`, `EXIT` lines each, are the actual exit codes.

## 4. Actual command output

### 4.1 Negative A: Real repo status (three pkgs still private) → two pkgs in list FAIL, ui INFO, exit 1

```console
$ node scripts/release/preflight.mjs --mode=publish --tag v2.1.0
[FAIL] P1         @marxchou/dogeared-tokens 仍是 private:true，禁止发布
[INFO] P1         @marxchou/dogeared-ui 不在发布清单内，按 D-0120 本阶段不发布，允许 private
[FAIL] P1         @marxchou/dogeared-og-image 仍是 private:true，禁止发布
RELEASE_SUMMARY {...,"ok":false,"counts":{"PASS":31,"FAIL":3,"WARN":0,"INFO":2,"SKIP":0},
  "mode":"publish","tag":"v2.1.0","version":"2.1.0","publishSet":["packages/tokens","packages/og-image"],
  "privatePackages":["@marxchou/dogeared-tokens","@marxchou/dogeared-ui","@marxchou/dogeared-og-image"],...}
01 exit=1
```

`FAIL=3` = P1×2 + P5 (empty plan, because real repo has no pending changeset), consistent with M4-9 record, both expected.

### 4.2 Positive: Release state (two pkgs flipped + ui private + has changeset) → exit 0, plan contains only two pkgs

```console
$ bash docs/_reviews/M4-10/probe-publish-set.sh
tokens/og-image -> private:false | ui private = True
[PASS] P1         @marxchou/dogeared-tokens private:false，可发布
[INFO] P1         @marxchou/dogeared-ui 不在发布清单内，按 D-0120 本阶段不发布，允许 private
[PASS] P1         @marxchou/dogeared-og-image private:false，可发布
[PASS] P5         publish-plan 有 1 项，发布不会空转
  {"version":1,"plan":[[{"kind":"publish","name":"@marxchou/dogeared-og-image","version":"2.1.0",...},
                        {"kind":"publish","name":"@marxchou/dogeared-tokens","version":"2.1.0",...}]]}
RELEASE_SUMMARY {...,"ok":true,"counts":{"PASS":33,"FAIL":0,"WARN":0,"INFO":2,"SKIP":1},"mode":"publish",
  "publishSet":["packages/tokens","packages/og-image"],"privatePackages":["@marxchou/dogeared-ui"],...}
EXIT=0
02 exit=0
```

Key point: **`ok:true` + exit 0**; plan has only `dogeared-og-image` / `dogeared-tokens`, **`@marxchou/dogeared-ui` not in plan**; `privatePackages` only ui left. This is the actual test of acceptance criterion 2 (ui must not appear in plan).

### 4.3 Negative B: ui outside list mistakenly flipped to private:false → WARN (not silently pass)

```console
$ node scripts/release/preflight.mjs --mode=publish        # /tmp copy: all three pkgs flipped
[PASS] P1         @marxchou/dogeared-tokens private:false，可发布
[WARN] P1         @marxchou/dogeared-ui 不在发布清单内却是 private:false（疑似误翻转，请复核）
[PASS] P1         @marxchou/dogeared-og-image private:false，可发布
RELEASE_SUMMARY {...,"ok":true,"counts":{"PASS":33,"FAIL":0,"WARN":1,"INFO":1,"SKIP":1},...}
03 exit=0
```

Note this plan will **add extra ui** (changesets publish on seeing non-private) — WARN is the only signal, per card requirement not upgraded to FAIL (see §8 residual risk).

## 5. Gate self-test

```console
$ node scripts/release/verify-guards.mjs
[PASS] G4a  preflight --mode=publish（发布清单内的包仍 private） → exit 1（闸门生效）
[PASS] G4b  preflight --mode=publish（publish-plan 为空 → 静默空转） → exit 1（闸门生效）
[PASS] G4c  同一套判据在 check 模式下放行（exit 0），阻断项只报 WARN
[PASS] G4d  发布态（packages/tokens + packages/og-image 已翻转、ui 留 private）→ P1 全绿，ui 落 INFO（3 条 P1）
            [PASS] P1 @marxchou/dogeared-tokens private:false，可发布
            [INFO] P1 @marxchou/dogeared-ui 不在发布清单内，按 D-0120 本阶段不发布，允许 private
            [PASS] P1 @marxchou/dogeared-og-image private:false，可发布
[PASS] G4e  preflight --mode=publish exit 0，publish-plan 只含 2 包（不含 ui）
            plan=["@marxchou/dogeared-og-image","@marxchou/dogeared-tokens"]
[PASS] G4f  清单外的包被误翻成 private:false → WARN（[WARN] P1 @marxchou/dogeared-ui ... 疑似误翻转，请复核）
[PASS] G1..G3, G5a..G5e, G6 ...
RELEASE_SUMMARY {"title":"负向自检（闸门必须真的会红）","ok":true,"counts":{"PASS":15,"FAIL":0,...},"cases":15}
04 exit=0
```

```console
$ node scripts/release/verify-workflow.mjs
RELEASE_SUMMARY {"title":"release workflow 契约","ok":true,"counts":{"PASS":24,"FAIL":0,...},
 "publishCommand":"changeset publish --from-pack-dir","publishIf":"needs.preflight.outputs.dry_run == 'false'",...}
05 exit=0
```

`verify-workflow.mjs` has no P1 count/copy assertions (`grep -n 'P1' scripts/release/verify-workflow.mjs` no hits), so no changes needed; 24/24 run still green.

## 6. Site gate

```console
$ corepack pnpm gates:all
RESULT PASS  classified=1095 unclassified=0 theme=714 overlay=299 exclude=82 plan_baseline=998 delta=+97
06 exit=0
```

(`classified` increased from 1084 to 1095 in M4-9, due to new `docs/_reviews/M4-10/**` and scripts changes counted by classifier, no unclassified.)

## 7. Incidental finding (out of scope for this card, documented).

`node scripts/release/verify-changeset-loop.mjs` **L6 (`changeset pack` produces 3 tarballs) is red**, and unrelated to this change — rerun with clean HEAD snapshot (`git archive HEAD`) also red:

```console
$ cd <HEAD-snapshot> && node scripts/release/verify-changeset-loop.mjs
[FAIL] L6         changeset pack 没产出三包 tarball
RELEASE_SUMMARY {"title":"changeset 闭环（临时 monorepo）","ok":false,"counts":{"PASS":7,"FAIL":1,...}}
BASELINE_LOOP_EXIT=1
```

Root cause: M4-6 added `prepack: node scripts/build.mjs` to package, but script's temporary monorepo only copies metadata not `node_modules` → only tokens (build has no external deps) produced tarball, ui/og-image prepack fails to start. It's not in `gates:all` nor release workflow (CI installed deps, pack works), doesn't affect preflight or first-release gate. Noted in script comments and `docs/release.md` §8 'known limitations', left for separate card fix.

## 8. Residual risks and recommendations

1. **Off-list misclassification only WARN, no block**: this is the semantics specified in card (WARN = prompt review). Consequence: if someone accidentally deletes ui's private, publish mode still exits 0, and changesets will publish sh ui too. If PM wants to tighten, change `c.warn` to `isPublish ? c.fail : c.warn` (one line, G4f assertion follows).
2. **Release allowlist is a constant, not a file**: changing release scope requires modifying `lib.mjs` (needs PR review, also a plus). If allowlist changes frequently in future, can migrate to `scripts/release/release-set.json`, both preflight and verify-guards read from it, this card has converged read points to `PUBLISH_DIRS` / `isPublishTarget`.
3. **P1 only covers private**: publish mode still assumes "release manifest = all intended to publish. If later a package in allowlist temporarily shouldn't publish, should use changeset skip or temporarily modify allowlist, not bypass via private.

## 9. Artifact manifest

| File | Description |
| --- | --- |
| `scripts/release/lib.mjs` | Added `PUBLISH_DIRS` + `isPublishTarget()` |
| `scripts/release/preflight.mjs` | P1 Four-combination verdict + checklist self-consistency validation + new SUMMARY field + P5 copy |
| `scripts/release/verify-guards.mjs` | G4a tightened, G4d/G4e/G4f added |
| `scripts/release/verify-changeset-loop.mjs` | Comments only (document existing L6 red status) |
| `docs/release.md` | Criteria and known limitations updated |
| `docs/_reviews/M4-10/diff.patch` | Full diff (391 lines) |
| `docs/_reviews/M4-10/probe-publish-set.sh` | Positive probe |
| `docs/_reviews/M4-10/capture-evidence.sh` | One-command rerun of all acceptance checks |
| `docs/_reviews/M4-10/logs/01..06-*.log` | Raw output above |
