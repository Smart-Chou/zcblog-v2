# M4-1 · Package metadata and legal (Dogeared)

- Card: `t_e5056617` · M4-1 (plan in `blog2.0/docs/23-m4-plan.md` §4/§5)
- Date: 2026-11-06 02:30 CST · baseline commit `888555d` (`main`)
- Conclusion: **The three packages have the metadata and legal materials for "releasable but not yet released"; this card ran no publish, `private` is still `true`, and the version is still `2.1.0`.**
- Release credential status (read-only check, no token printed): `npm whoami` → `npm error need auth` (ENEEDAUTH), so this card also cannot publish; scope permission verification is left to M4-4.

## 1. Three-package metadata

| Field | tokens | ui | og-image |
| --- | --- | --- | --- |
| `name` | `@marxchou/dogeared-tokens` | `@marxchou/dogeared-ui` | `@marxchou/dogeared-og-image` |
| `version` | `2.1.0` (unchanged) | `2.1.0` (unchanged) | `2.1.0` (unchanged) |
| `private` | `true` (unchanged) | `true` (unchanged) | `true` (unchanged) |
| `license` | MIT | MIT | MIT |
| `description` | Backfill (English, remove internal document references) | Supplement | Supplement |
| `repository` | `Smart-Chou/zcblog-v2` + `directory: packages/tokens` | Same (`packages/ui`) | Same (`packages/og-image`) |
| `homepage` | `…/tree/main/packages/tokens#readme` | Same as ui | Same as og-image |
| `bugs` | `…/zcblog-v2/issues` | Same | Same |
| `files` | `tokens.json` `tokens.css` `variables.css` `scripts/build-tokens.mjs` `README.md` `LICENSE` `NOTICE` | `src` `README.md` `LICENSE` `NOTICE` | `src` `README.md` `LICENSE` `NOTICE` |
| `exports` | `./tokens.json` `./tokens.css` `./variables.css` `./scripts/build-tokens.mjs` `./package.json` (no `.` entry point: this package has no JS entry point) | `.` (`types`/`import`/`default`) + `./Badge.astro` + `./Button.astro` + `./package.json` (add `Button` entry) | `.`（`types`/`import`/`default`）+ `./package.json` |
| `main`/`module`/`types` | Not set (no JS entry point; setting one would be a fake entry point) | All `./src/index.ts` (actual entry point: Astro/Vite parses TS and `.astro`) | All `./src/index.ts` |
| `sideEffects` | `["**/*.css"]` (CSS package, must not be tree-shaken) | `false` | `false` |
| `engines.node` | `^22.0.0 \|\| ^24.0.0` | Same | Same |
| `bin` | `dogeared-tokens-build` → `./scripts/build-tokens.mjs` (renamed from `zcblog-tokens-build`, no call sites in the repo) | — | — |
| `peerDependencies` | — | `astro ^7.3.6` | `astro ^7.3.6` |
| `dependencies` | — | — | `satori ^0.26.0`、`sharp ^0.35.5` |
| `publishConfig` | **Not added** | **Not added** | **Not added** |

`engines` per repo CI: `ci.yml` / `deploy-matrix.yml` use Node 24; `deploy.yml` / a11y / perf use Node 22.

## 2. Pack list (`npm pack --dry-run`)

> Root `package.json` has no `workspaces` field (workspace uses `pnpm-workspace.yaml`), npm therefore errors.
> `npm error No workspaces found: --workspace=@marxchou/dogeared-tokens`。
> Equivalent approach: run `npm pack --dry-run --json` in the package directory; the tarball content is semantically identical to `files`.

| Package | File count | packed | unpacked | tarball |
| --- | --- | --- | --- | --- |
| tokens | 8 | 20,043 B（19.6 KB） | 68,511 B | `marxchou-dogeared-tokens-2.1.0.tgz` · `d46678808f56d86f39ac6fa60098ff1fdd849340` |
| ui | 7 | 4,707 B（4.6 KB） | 10,059 B | `marxchou-dogeared-ui-2.1.0.tgz` · `82594f57251a88347140d63634cc368095eb77ac` |
| og-image | 7 | 9,116 B（8.9 KB） | 25,675 B | `marxchou-dogeared-og-image-2.1.0.tgz` · `5e0e630ffa5f41987f1b4b9cd2cb89bc252a3275` |

### tokens（8）

| File | Bytes |
| --- | --- |
| `LICENSE` | 1,065 |
| `NOTICE` | 1,788 |
| `README.md` | 2,422 |
| `package.json` | 1,310 |
| `scripts/build-tokens.mjs` | 25,526 |
| `tokens.css` | 11,384 |
| `tokens.json` | 18,214 |
| `variables.css` | 6,802 |

### ui（7）

| File | Bytes |
| --- | --- |
| `LICENSE` | 1,065 |
| `NOTICE` | 1,788 |
| `README.md` | 2,425 |
| `package.json` | 1,205 |
| `src/Badge.astro` | 1,527 |
| `src/Button.astro` | 1,634 |
| `src/index.ts` | 415 |

### og-image（7）

| File | Bytes |
| --- | --- |
| `LICENSE` | 1,065 |
| `NOTICE` | 1,788 |
| `README.md` | 2,962 |
| `package.json` | 1,312 |
| `src/index.ts` | 284 |
| `src/route.ts` | 15,534 |
| `src/types.ts` | 2,730 |

Same-criteria check across three manifests (`grep -nE 'node_modules|\.env|/Users|test|spec|\.map'`): **0 hits** — no `node_modules`, no tests, no source map, no `.env`, no local paths.

## 3. Validation output

```text
$ node scripts/gates/verify-package-boundary.mjs
W0 workspace skeleton (packages: / three-package manifest / lockstep) PASS 0 items
B1 package-internal `~/` alias import = 0, relative paths not out of bounds PASS 0 items
B2 site identity string (marxchou/mcc.im/zcily/73b29141) = 0 PASS 0 items
B3 dependencies ⊆ allowlist + workspace:* internal references PASS 0 items
B4 site private data not in package (sha256 51 samples) PASS 0 items
RESULT PASS  packages=3 violations=0 theme_version=2.1.0

$ node scripts/gates/check-tokens.mjs
G-T1...G-S6 total 10 gates · 10/10 PASS · 0 FAIL

$ npm run gates:all
exit=0; all 9 gate chains PASS (atoms 18/18, docs, inventory, drift, tokens 10/10,
surfaces, entities 9/9, package-boundary, overlay) — none turned red due to this card.

$ ./node_modules/.bin/prettier --check --ignore-unknown packages/*/package.json packages/*/README.md NOTICE LICENSE
All matched files use Prettier code style!

$ ./node_modules/.bin/tsc --noEmit
exit=0

$ grep -rn "/Users/\|chowcong\|/home/" packages --exclude-dir=node_modules
0 hits
```

## 4. Decisions and deviations (reviewer awareness required)

1. **`scripts/build-tokens.mjs` retained in `files`**: The card-face whitelist reads "dist/src entry + json/css in tokens + README/LICENSE/NOTICE". The compiler is the only executable entry point in this package (exports `bin` and `./scripts/build-tokens.mjs`); removing it breaks `npx dogeared-tokens-build`. Treated as an 'entry'; noted here.
2. **README uses `@<npm-scope>` as a placeholder instead of hard-coding scope**: B2 in `verify-package-boundary.mjs` flags any text in the package containing `marxchou` as a site identity leak (the only exemption is `name` in `package.json`). README is `.md` (B2 scan); writing the real scope would turn the gate red immediately. So README uniformly uses `@<npm-scope>/dogeared-*` and points in-text to `name` in `package.json` for replacement instructions. To write the real scope into README before release, B2 must also be relaxed (add an exemption for the package's own scope); that is a gate change, outside this card's boundaries.
3. **Copy `LICENSE` + `NOTICE` into each package**: verified npm ** will not **put repo root's LICENSE/NOTICE are included in the tarball (initial `npm pack --dry-run` had only 6 files, no LICENSE). MIT requires the copy to ship with distributions, so all three packages include a byte-for-byte copy (sha256 matches the root file, verified). **Side effect**: future changes to root LICENSE/NOTICE must sync these three copies; suggest M4-4 add a sha256 consistency gate (this card does not change `scripts/`).
4. **Do not write `publishConfig`**: the card permits writing `access: public`, but `verify-package-boundary.mjs`'s W0 explicitly says '`publishConfig` presence means FAIL (M3 is not released)'. Keeping the gate green takes priority, so do not write it; M4-4 will decide whether to relax W0 for `--access public` when publish command explicitly passes and M4-4 land.
5. **tokens has no `main`/`module`/`types`**: this package has no JS entry point (only JSON/CSS and the compiler); setting them would create fake entry points. `exports` already explicitly exposes the three style/json and the compiler.
6. **`bin` rename** `zcblog-tokens-build` → `dogeared-tokens-build`: aligns with D-0119 naming; no call sites repo-wide (grep confirmed), last rename window before release.
7. **In-package `.astro`/`.ts` as release entry points**: ui / og-image have no build artifacts (`dist` does not exist); `main`/`types` pointing to `src/index.ts` are the de facto entry points and must be consumed by Astro/Vite. Clean-consumer tests for M4-2/M4-3 will verify this; if precompilation is later required, that is for M4-2/M4-3 to conclude, not for this card to change unilaterally.

## 5. Changed files (14)

| Type | File |
| --- | --- |
| Modified (3) | `packages/tokens/package.json`、`packages/ui/package.json`、`packages/og-image/package.json` |
| Added README (3) | `packages/{tokens,ui,og-image}/README.md` |
| Add LICENSE copies (3) | `packages/{tokens,ui,og-image}/LICENSE` (= root LICENSE, sha256 matches) |
| Add NOTICE copies (3) | `packages/{tokens,ui,og-image}/NOTICE` (= root NOTICE, sha256 matches) |
| Added root NOTICE (1) | `NOTICE` (Shirone attribution statement + third-party dependency license table) |
| This report (1) | `docs/_reviews/M4-1/report.md` |

`git diff --stat` (tracking only files): `3 files changed, 77 insertions(+), 9 deletions(-)`; plus 11 untracked new files total **14**.
Explanation of exceeding 10: card face allows 'README/NOTICE add may be appropriate to exceed', this card exceeds by **3 LICENSE copies** (npm does not automatically carry root LICENSE hard constraint, see §4.3).

## 6. Boundary confirmation

- Only changed `packages/**`, root `NOTICE`, `docs/_reviews/M4-1/**`; **unchanged** site code, `scripts/**`, root `package.json`, version number.
- **Not executed** `npm publish` (including `--dry-run`); production untouched, no commit, no push.
- `private: true` and `version: 2.1.0` of the three packages left unchanged.

## 7. Deferred to a later card.

- **M4-2**: `npm pack` + clean-consumer install, verify `tokens.css` is byte-identical (this card's tarball already includes `tokens.css` 11,384 B).
- **M4-4**: `--access public`, whether `publishConfig` is introduced, scope permission verification, LICENSE/NOTICE copy-sync gate, whether the README states the scope truthfully.
- **M4-5**: local string scans for `/Users/...`, `zcblog-v2`, etc. after third-party install (this card only scanned source files inside the package; 0 hits).
