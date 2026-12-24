# Package boundaries (`packages/*`) · Criteria and usage

> M3-1 artifacts · Per `docs/governance/21-m3-plan.md` §3 (D-0116 scope frozen) · Gate `node scripts/gates/verify-package-boundary.mjs`
>
> This page is the **executable version** of §3: every rule maps to a criterion, no "documented but unchecked" entries. Reverse also holds—every check in scripts is explained here.

## 1. Current structure

```
pnpm-workspace.yaml packages: ["packages/*"] ← M3-1 Added, previously no packages: field (single-package repo)
packages/tokens/ @marxchou/dogeared-tokens@2.0.0 private · shell (M3-2 migrated to tokens.json / variables.css / tokens.css / build-tokens.mjs)
packages/ui/ @marxchou/dogeared-ui@2.0.0 private · shell (M3-3a Badge, M3-3b Button)
packages/og-image/ @marxchou/dogeared-og-image@2.0.0 private · shell (M3-4 route factory)
```

`pnpm ls -r --depth -1` outputs 4 workspace projects (root + three packages), proving `packages:` is actually recognized by pnpm, not just written in files.

All three packages are **empty shells**: no `src/`, no dependencies, no `exports`. M3-1 only establishes seams, moves no components or styles.

> **Release status definition (updated 2026-11-07)**: The `private · empty shell` in the three lines above describes M3-1's state at that time.
> All three packages now have implementations, and **the release manifest from M5-8 / D-0139 onward is three packages** (tokens / ui / og-image all
> `private: false` + `publishConfig.access = "public"`); `ui` metadata is ready but it hasn't been
> registry (first-release ordering see `docs/release.md` §13). Criteria in
> `scripts/gates/verify-package-boundary.mjs`'s `RELEASE_PACKAGES`, and
> `scripts/release/lib.mjs`'s `PUBLISH_DIRS` must match.

## 2. Criteria table

| # | Criterion | Hit consequence | How to change |
|---|---|---|---|
| **W0** | `pnpm-workspace.yaml` has block-style `packages:`; all three packages in members; each `package.json`'s `name` is conventional value, `version` lockstep with theme; release status per **release manifest** (M5-8 / D-0139 onward all three packages published → `private: false` + `publishConfig.access="public"`) | FAIL | Add/update manifest; version bumped with root `package.json`. Adding fourth package must go through decision-log first (W0 will flag it red) |
| **B1** | No `~/` alias imports in packages; relative imports (`./`, `../`) must not resolve outside package directory | FAIL | When site data needed, inject from theme side (props / options), or move pure functions into package |
| **B2** | No site identity strings in packages (author name / personal domain / account ID / analytics site ID, case-insensitive) | FAIL | Site identity stays in `src/config/*` (overlay side); packages only allow placeholder values. **Only exemption**: package's own npm name（`@marxchou/dogeared-*`, in README install example and workspace dependency key it's package identity, not site identity)—other author names, personal domains, account IDs, analytics site IDs still flagged red; personal strings in `description`/`author`/`repository` also not exempt |
| **B3** | Each package's `dependencies` / `devDependencies` / `peerDependencies` / `optionalDependencies` ⊆ allowlist; cross-package refs must be `workspace:*`; `og-image` must not depend on `tokens` / `ui` | FAIL | Allowlist at §3. To add dependency, update §2 and allowlist in scripts, and write rationale in card comment (this relaxes boundary, goes through review) |
| **B4** | No package file sha256 may equal site private file sha256; no `src/data/`, `src/config/`, `public/assets/note/`, `src/assets/qr/` paths in packages | FAIL | Data stays on site side. Sample sources: `src/data/**` (entire dir), `src/config/*.ts` (entire dir), `src/assets/qr/*` (entire dir), `public/assets/note/*` (first 10 by path sort) |

Summary line fixed as `RESULT PASS  packages=N violations=0` (N today = 3), FAIL shows `RESULT FAIL  packages=N violations=M`, exit code 1.

## 3. Dependency allowlist (§3.4 dependency direction)

| Package | dependencies | peerDependencies | Reason |
|---|---|---|---|
| `tokens` | none | none | Leaf nodes: emit only CSS/JSON + Node scripts (`node:fs` not a dependency) |
| `ui` | none | `astro` | Only `.astro` components; compilation provided by consumer |
| `og-image` | `satori`、`sharp` | `astro` | Images needed; **must not** depend on `tokens`/`ui`; theme colors passed via `options.theme` |

Allowlist is an "allowed set", not "must exist": empty three-package declaring `{}` today is legal (⊆ allowlist). `ui`/`og-image` currently declare only `astro` peer, consistent with §3.2 "depend only on astro as peer".

## 4. How to run

```bash
node scripts/gates/verify-package-boundary.mjs              # Same command locally and in CI
node scripts/gates/verify-package-boundary.mjs --root /tmp/copy   # Run on copy (for negative tests)
corepack pnpm gates:boundary                                # Same, via package.json script
```

CI: `.github/workflows/ci.yml`'s `contract` job (source-level contract, no `dist` read, no build), same origin as `check-tokens`/`surface-tokens`/`entities`.

## 5. Known boundaries (what scripts do **not** cover)

1. **No AST parsing**: line-by-line regex. `~/xxx` in comments/docstrings also flagged — prefer false positives over false negatives.
2. **Only scan text extensions** (`.astro .ts .tsx .js .mjs .cjs .json .css .md .yaml .yml .txt`). Binary files covered only by B4 sha256; no content semantic checks.
3. **Ignore CSS `url("/...")` pointing to site assets**: token-package migration style correctness handled by `check-tokens.mjs` (G-T1–G-T4, byte-for-byte) and M3-2 build artifact assertions.
4. **Don't check "whether package is referenced by site"**: consumers exist only from M3-2/M3-3a; reference validity handled by `astro check` + build.
5. **Workspace files parsed manually**: only block-style sequences + `<dir>/*` glob. Inline arrays (`packages: ["packages/*"]`) or `packages/**` cause explicit FAIL with reason, not silent non-expansion.
6. **B2's `package.json` exemption is an intentional hole**: `name` value and three package names (workspace dep keys) masked in `package.json` before scan. If packages later publish to a non-personal-scope npm organization, just change `name`, no B2 change; but any personal string in same `package.json`'s `description`, `author`, `repository`, or non-`package.json` files (README, comments, example data) counts as leakage. Whether deps allowed is judged by B3 separately — B2 only guards "identity strings", not "can depend".

## 6. Why has the lock file not changed?

Three packages have no deps; pnpm (12.10.1) writes no `importers` entries for them — after `pnpm install --lockfile-only`, `pnpm-lock.yaml` byte-identical, `pnpm install --frozen-lockfile` still passes (`Scope: all 4 workspace projects`). From M3-2 when real deps appear inside packages, `importers` will add `packages/tokens:`-type sections; lockfile must then be committed together.

## 7. Rollback

```bash
git checkout pnpm-workspace.yaml
rm -rf packages scripts/gates/verify-package-boundary.mjs docs/package-boundary.md
git checkout package.json .github/workflows/ci.yml
corepack pnpm install --lockfile-only   # Roll back lockfile diff together if any
```

Site build, `dist` artifacts, gate baselines unaffected: M3-1 did not change `src/**`, `public/**`, `astro.config.mjs`.
