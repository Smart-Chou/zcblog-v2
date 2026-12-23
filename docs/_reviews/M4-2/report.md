# M4-2 · tokens tarball consumption verification

- Card: `t_881eda1a` · M4-2 (plan: `blog2.0/docs/23-m4-plan.md`)
- Date: 2026-11-06 02:35 CST · Baseline commit `d2abf72` (`chore(m4-1)`, working tree clean)
- Environment: macOS 15.7.7 · node `v26.0.0` · npm `11.12.1`
- Conclusion: **`@marxchou/dogeared-tokens@2.1.0` tarball installable and usable by clean ESM consumer in empty dir**; CSS/JSON byte-for-byte identical to repo (sha256 all match), zero deps, zero peer warnings. Found 5 package export/CLI design issues, **only documented, no public API changes**, recommend decision before M4-4. This card no publish, no version bump, no site changes.

## 1. `npm pack`

Planned `npm pack --workspace @marxchou/dogeared-tokens` unavailable under npm 11 — root `package.json` lacks `workspaces` field (workspace only uses `pnpm-workspace.yaml` declaration), npm will directly error `No workspaces found`. Equivalent approach (consistent with M4-1): run `npm pack` in package dir, `files` allowlist semantics identical.

```console
$ cd packages/tokens && npm pack --pack-destination /tmp/dogeared-pack --json
[
  {
    "id": "@marxchou/dogeared-tokens@2.1.0",
    "name": "@marxchou/dogeared-tokens",
    "version": "2.1.0",
    "size": 20043,
    "unpackedSize": 68511,
    "shasum": "d46678808f56d86f39ac6fa60098ff1fdd849340",
    "integrity": "sha512-Hv0KuxAa00a7Xn0qCuPDg71soabRK02xxtCu0c1rraJgikokGZ34cgXf5lxd+1NCTmsjdWgIhqL0Zoow0zo2lg==",
    "filename": "marxchou-dogeared-tokens-2.1.0.tgz",
    "entryCount": 8,
    "bundled": []
  }
]
```

| Item | Value |
| --- | --- |
| tarball | `/tmp/dogeared-pack/marxchou-dogeared-tokens-2.1.0.tgz` |
| packed / unpacked | 20,043 B（19.6 KB）/ 68,511 B（66.9 KB） |
| File count | 8 |
| sha1（npm `shasum`） | `d46678808f56d86f39ac6fa60098ff1fdd849340` |
| sha256 (tgz itself) | `c22ae32f2b8c3d8bd0db5ea7c1195f7b59f67b90a05cb0862c4b425d67465a38` |
| integrity | `sha512-Hv0KuxAa00a7Xn0q…0zo2lg==` |

sha1 and M4-1 `--dry-run` recorded `d4667880…` **fully consistent**: from M4-1 to this card, package file set and content no drift.

## 2. Manifest + per-file sha256 (tarball vs repo)

```console
$ tar -tzvf marxchou-dogeared-tokens-2.1.0.tgz
-rw-r--r--  0 0  0    1065 package/LICENSE
-rw-r--r--  0 0  0    1788 package/NOTICE
-rw-r--r--  0 0  0   11384 package/tokens.css
-rw-r--r--  0 0  0    6802 package/variables.css
-rw-r--r--  0 0  0    1310 package/package.json
-rw-r--r--  0 0  0   18214 package/tokens.json
-rw-r--r--  0 0  0    2422 package/README.md
-rw-r--r--  0 0  0   25526 package/scripts/build-tokens.mjs
```

| File | Bytes | sha256 (repo = unpacked, all OK) |
| --- | --- | --- |
| `tokens.css` | 11,384 | `d7cfafd169debe7a9be163d6bdea6a8d9c15e3b8f01bb40723151ddd0cd85c58` |
| `tokens.json` | 18,214 | `95ea569c9009717772e938ef8c5c895cf96220910c944b23d2077b1e714c4852` |
| `variables.css` | 6,802 | `09a6d324300c5b11214660e83a68a292fe16472112f7d5c46a6e50db5f0d281c` |
| `scripts/build-tokens.mjs` | 25,526 | `24082888b83c0ecbb0d0674fa612b532cc425a13c6382a9f5de170f64e86bb1a` |
| `README.md` | 2,422 | `64ff6aa3e61e6037d3a4c212487889546a4717407e019d4c395caa2c5289d6c2` |
| `LICENSE` | 1,065 | `97684ebfb758c6e5afdba14d85651c2ccdb225eb85c7c209487dc2ab5292e335` |
| `NOTICE` | 1,788 | `9ad03bd5f8aa9190e393290afa3e9cee6a5518f11c6795907f3b1aff7bfb08b9` |
| `package.json` | 1,310 | `4b10005c40c9dabe11042cb5c91c8ba508793aec3072bef66ddd0aa310afa31e` |

8 entries = `files` allowlist 7 items + npm mandatory `package.json`, no more no less.

## 3. Private / test file scan

```console
$ tar -tzf …tgz | grep -E "node_modules|\.test\.|__tests__|\.spec\.|\.env|\.map$"
none
```

- No implicit files beyond `node_modules`, test files, `*.map`, `.env`, `.gitignore`.
- Local paths (`/Users/…`, `/home/…`) **0 hits** in package; only two lines hitting `env` keyword are `process.env.TOKENS_REPO_ROOT` / `process.env.TOKENS_DESIGN_DOC` variable names, not values.
- Site identity strings: `tokens.css` / `tokens.json` / `variables.css` **0 hits**; hits only appear in
  - `package.json`'s `name` / `homepage` / `repository` / `bugs` (package self-identity and repo URL, B2 handled per `pkgName` exemption criteria);
  - `LICENSE` / `NOTICE`'s `Copyright (c) 2026 MarxChou` and Shirone source links (legal required).
- Site private data (B4's 51 sha256 samples) 0 hits in package — see §7 gate output.

## 4. Clean consumer install

Empty dir `/tmp/dogeared-consumer`, `package.json` only has `{name, version, private, type:"module"}`:

```console
$ npm install /tmp/dogeared-pack/marxchou-dogeared-tokens-2.1.0.tgz --no-audit --no-fund
added 1 package in 301ms
```

| Metrics | Results |
| --- | --- |
| Install exit code | 0 |
| Wall-clock time (3 runs, incl. `node` startup and dir creation) | 560 / 559 / 561 ms |
| npm self-reported | 301 ms |
| Package count installed | 1 (`@marxchou/dogeared-tokens`), `dependencies` empty, only `@marxchou` under `node_modules` |
| peer warnings | None (this package has no `peerDependencies`) |
| engines warnings | None (local node 26 out of range, see F4) |
| Resolution | lockfile records `file:../../../tmp/dogeared-pack/…tgz`, integrity matches pack output |

## 5. Consumer assertions (7/7 PASS)

```console
CHECK | PASS | bare-specifier import '@marxchou/dogeared-tokens' | threw ERR_PACKAGE_PATH_NOT_EXPORTED (no "." export — finding F1)
CHECK | PASS | import '@marxchou/dogeared-tokens/package.json' | name=@marxchou/dogeared-tokens version=2.1.0 private=true license=MIT
CHECK | PASS | import '@marxchou/dogeared-tokens/tokens.json' | bytes=18214 sha256=95ea569c90… topKeys=[version,designDoc,$comment,palette]
CHECK | PASS | resolve+read '@marxchou/dogeared-tokens/tokens.css' | bytes=11384 sha256=d7cfafd169de… match_repo=true
CHECK | PASS | resolve+read '@marxchou/dogeared-tokens/variables.css' | bytes=6802 sha256=09a6d324300c… match_repo=true
CHECK | PASS | import '@marxchou/dogeared-tokens/scripts/build-tokens.mjs' | exports=18 packageRoot=/private/tmp/dogeared-consumer/node_modules/@marxchou/dogeared-tokens css_sha256=d7cfafd169de…
CHECK | PASS | bin dogeared-tokens-build --check | exit=1 failed_gates=[[FAIL] designDoc — file pointed by tokens.json.designDoc not found...] (finding F2)

SUMMARY checks=7 pass=7 fail=0
```

Criteria notes:

1. **Bare package entry**: `exports` lacks `"."`, so `import "@marxchou/dogeared-tokens"` throws `ERR_PACKAGE_PATH_NOT_EXPORTED`. This is M4-1's intentional design (no JS entry in this package); this card treats "throwing that error instead of resolving to a file that shouldn't be exposed" as pass, recorded as F1.
2. **CSS byte assertion**: `import.meta.resolve()` resolves subpath → reads disk → sha256, **identical** to repo `packages/tokens/tokens.css`, `variables.css`. This also proves `exports`'s three CSS/JSON subpaths are resolvable in the real install tree.
3. **JS entry**: `scripts/build-tokens.mjs` importable, 18 exports available, and its `packageRoot` points to copy in `node_modules`, `cssPath` reads hash equals repo-internal hash — package-bundled builder requires no repo on consumer side.
4. **bin**: `dogeared-tokens-build --check` **exit 1** on consumer side, but only failure is `designDoc` (`docs/DESIGN.md` not found), G-T2/G-S1...G-S4 all `[OK]`. See F2.

## 6. CSS bundler consumption (esbuild = Vite/Astro CSS pipeline backend)

```console
$ esbuild bundle/entry.js --bundle --format=esm --outfile=bundle/out.js --loader:.css=css
  （entry.js: import "@marxchou/dogeared-tokens/tokens.css"; import "…/variables.css";）
esbuild exit=0
bundled css bytes=14374
repo tokens.css            bytes=11384 sha256=d7cfafd1…
bundle_starts="/* node_modules/@marxchou/dogeared-tokens/tokens.css */\n:root {\n  --palette-pape…"

repo_var_names=175  bundle_var_names=236  repo_only=0
repo_decls=229      missing_in_bundle=3
missing_sample=["--font-serif: Newsreader, DM Serif Display, Georgia, \"Source Han Serif SC\", …",
                "--font-sans: …", "--font-mono: …"]
```

Conclusion: CSS subpaths bundle correctly, **all 175 token variable names present** (`repo_only=0`). 3 of 229 declarations have font-family text mismatch due to esbuild CSS normalization (quote removal/reordering), not content loss — bundle output bytes not part of "identical to repo" assertion; byte assertion only targets `tokens.css` body inside tarball (§5).

## 7. Gate

```console
$ node scripts/gates/verify-package-boundary.mjs
W0 workspace skeleton (packages: / three-package manifest / lockstep) PASS 0 items
B1 Package-internal `~/` alias imports = 0, relative paths no escape PASS 0 items
B2 Package-internal site identity string (marxchou/mcc.im/zcily/73b29141) = 0 PASS 0 items
B3 Deps ⊆ allowlist + internal workspace:* refs PASS 0 items
B4 Site private data not in package (sha256 51 samples) PASS 0 items
RESULT PASS  packages=3 violations=0 theme_version=2.1.0

$ node scripts/gates/check-tokens.mjs
G-T1 Artifact consistency PASS (packages/tokens/tokens.css 11384 bytes · sha256 d7cfafd169de...)
G-T2...G-S6 all PASS
Result: 10/10 PASS · 0 FAIL
```

```console
$ node_modules/.bin/prettier --check docs/_reviews/M4-2/report.md
Checking formatting...
All matched files use Prettier code style!
```

This card modifies no `packages/**` files; therefore, prettier only applies to this report (`packages/**` format was verified in M4-1).

## 8. Findings (for record only; decision recommended before M4-4; no public APIs modified by this card)

| ID | Phenomenon | Impact | Recommendation |
| --- | --- | --- | --- |
| F1 | `exports` lacks `"."`; bare imports throw `ERR_PACKAGE_PATH_NOT_EXPORTED` | Consumers accustomed to `import "@scope/pkg"` will fail directly; the default CSS import pattern (`import "@scope/pkg/tokens.css"`) is the only correct approach | Choose one: explicitly state "this package must be used via subpaths" at the top of README, or add a `"."` → a minimal `index.css` (two-level `@import`) as a default entry point. **Do not** add a fake entry point pointing to JS |
| F2 | The published bin `dogeared-tokens-build --check` will inevitably exit 1 for consumers: `tokens.json.designDoc` points to `docs/DESIGN.md`, which is not included in the package, causing `repoRoot` to fall back to `node_modules/…` | External users running `--check` will misinterpret "missing design docs" as a broken package; G-T1/G-T2...G-S4 actually passed fully | Choose one: (a) fallback to `SKIP` when designDoc is missing without affecting exit code; (b) do not publish bin (remove `scripts/` from `files`, keep `bin` for repo use only); (c) include `DESIGN.md` in the package. Recommended: (a) + documentation |
| F3 | `tokens.json` subpaths must be `with { type: "json" }` in Node; no JS/TS wrapper inside the package | `import tokens from "@scope/pkg/tokens.json"` reports `ERR_IMPORT_ATTRIBUTE_MISSING` under the old pattern; no TS types | Evaluate adding `tokens.js` (exported object) + `tokens.d.ts` to M4-4, and add `"./tokens"` to `exports`; retain JSON subpaths |
| F4 | `engines.node = ^22 || ^24`: local node 26 is out of bounds, but installing the local tarball via npm 11 does not report `EBADENGINE` | Registry users on 26 receive no explicit warning and can still install; however, engines do not match the actual runnable range | Before releasing M4-4, loosen `engines` to `>=22` (or explicitly add 26) and add `engine-strict` documentation if needed |
| F5 | Use `@<npm-scope>` as a placeholder in the README installation section (B2 gate considers any internal `marxchou` text as site identity leakage) | Readers must replace the scope themselves after release; copy-pasting will not run directly | Fill in the real scope after M4-4 release (at which point the package name itself is public; B2 policy must be relaxed to "package name allowed") |

Additional observation (non-defect): `scripts/build-tokens.mjs` (25,526 B) accounts for 37% of the unpacked size and is the largest single file; if F2 selects (b), the package size can drop from 66.9 KB to 41.3 KB.

## 9. Boundaries and omissions

- **Not published**: `npm whoami` → `npm error need auth (ENEEDAUTH)`; `npm publish`/`npm adduser` were not executed, and no credentials were printed.
- **Version unchanged**: `version` remains `2.1.0`, `private` remains `true`, and `package.json` was not modified (tarball `package.json` sha256 matches the repo).
- **Site unchanged**: `src/styles/global.css` still consumes via relative path `@import url(../../packages/tokens/variables.css)`; switching to `@marxchou/dogeared-tokens/variables.css` is a M4-4/M4-5 matter; this card only proves the specifier is resolvable in the install tree.
- **No commit/push**: After cleanup, `git status --short` should only have this one new file, with no other changes.
- Reproduction scripts (temporary directory, not committed): `/tmp/m42-install.mjs` (clean install + timing), `/tmp/dogeared-consumer/verify.mjs` (7 assertions), `/tmp/dogeared-consumer/probe2.mjs` (bin/json/esbuild probe).
