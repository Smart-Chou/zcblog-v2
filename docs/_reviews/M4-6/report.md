# M4-6 · Package artifact fix: og-image/ui build artifacts + engines relaxed

- Card: `t_20a7ac2a` · M4-6 (plan see `blog2.0/docs/23-m4-plan.md`, upstream M4-4 = `t_6f55211b`)
- Date: 2026-11-06 03:25 CST · Baseline commit `10cf92b`
- Environment: macOS 15.7.7 · node `v26.0.0` · npm `11.12.1` · pnpm `12.10.1`（`corepack pnpm`)
- Conclusion: **All three packages can now be delivered to real consumers, `preflight --mode=publish` only has two categories of expected failures** (P1 × 3 = still private, P5 = publish-plan empty).
  - `og-image` follows F1 option ①: real `dist/*.js` + `*.d.ts`, **bare Node `import` goes from "must fail" to "usable"** (M4-3 F1 eliminated).
  - `ui` adopts "dist artifacts + documented restrictions": `.astro` components cannot compile to plain JS (Astro compiler output is not a standalone runtime module), so bucket files in `dist/` are pure ESM but re-export target remains `.astro`; README "Requirements" states **Astro/Vite only, bare Node unsupported**, package tests pin this restriction as assertion.
  - Image generation three-path conclusion unchanged, PNG **byte-for-byte identical** to M4-3 (`sha256 8e6c490e…`, 49,283 B).

## 0. Delivery overview

| Item | Conclusion | Evidence |
| -- | ---- | ---- |
| F1 (P1) og-image only ships TS | ① Add build output dist, `exports`/`main`/`types` point to dist, `module` deleted | §2 |
| F1 (P1) ui only ships TS | ① dist bucket files + ② README "Astro/Vite only" dual-write, package tests pin restriction | §3 |
| F2（P1）engines `^22\|\|^24` | Three packages → `>=22`; clean consumer `npm i` no longer throws EBADENGINE | §4 |
| F3 (P2) `main`/`module`/`types` point to `.ts` | All changed to dist, `module` field deleted | §4 |
| F4 (P3) README placeholder / old package name | Three packages README explicitly state `@<npm-scope>` is placeholder; `zcblog-og-image` → `dogeared-og-image` | §5 |
| F5（P3）peer astro optional | `peerDependenciesMeta.astro.optional=true`; installs and generates images without astro | §4 |
| F6 (P3) consumer assertions solidified | `packages/{tokens,ui,og-image}/test/smoke.test.mjs`: 8/9/10 items, `pnpm --filter ./packages/<pkg> test` runnable | §6 |
| tokens (M4-2 F1) `exports` lacks `.` | Add `"." → "./tokens.css"` (no fake JS entry) | §4 |
| `private` | **Not flipped** (release card's job) | §12 |

## 1. How build lands (design constraints first)

Package gate `verify-package-boundary` B3 whitelist **disallows packages declaring devDependencies** (tokens/ui/og-image three packages' `devDependencies` allowed sets are all empty), so:

- **No compilers in packages**. `scripts/build.mjs` uses `createRequire(package.json).resolve("typescript/bin/tsc")` to resolve `typescript` from workspace root (root `devDependencies` already has `^5.9.3`, pnpm's `node_modules/.bin` and root `node_modules` both visible to package dir), errors "please run at repo root `pnpm install`" if not found.
- **Build script itself is a package file** (`scripts/build.mjs`, stdlib + tsc), and **self-verifies artifacts**: after run, verifies each required file exists, non-empty, every `./` target in `exports`/`main`/`types` actually exists on disk (fail here, not after publishing).
- `prepack` also hooks build: manual `npm pack` / `changeset pack` auto-rebuilds dist (`--ignore-scripts` dry-run bypasses it, see §11 F2).

## 2. F1-①: og-image adds build, bare Node can now `import`

Changes:

| File | Changes |
| ---- | ---- |
| `packages/og-image/src/index.ts` · `src/route.ts` | Relative imports add `.js` (ESM spec; NodeNext makes tsc recognize, otherwise dist artifacts `ERR_MODULE_NOT_FOUND` in bare Node) |
| `packages/og-image/tsconfig.build.json` | Added: `module/moduleResolution=NodeNext`, `target ES2022`, `rootDir src`, `outDir dist`, `declaration`, `noEmitOnError`, `strict` |
| `packages/og-image/scripts/build.mjs` | Added: clean dist → tsc → self-verify 5 required artifacts + print `BUILD_OK` |
| `packages/og-image/package.json` | `main/types → ./dist/*`, `module` deleted, `exports["."]` all three conditions point to dist, `files` add `dist`, `engines → >=22`, `peerDependenciesMeta`, `scripts.build/prepack/pretest/test` |

Artifact (`node scripts/build.mjs`):

```console
BUILD_OK 5/5 必需产物 · 6 个条目 · 19142 B → dist/
```

`dist/` content: `index.js`(388) `index.d.ts`(492) `route.js`(13804) `route.d.ts`(1053) `types.js`(678) `types.d.ts`(2727). `import type { APIRoute } from "astro"` has been erased in `route.js`; at runtime only `satori`/`sharp`/`node:fs`/`node:path` remain.

**Bare Node evidence** (clean consumer, not in-repo):

```console
# Consumer A: npm i tarball + astro (31s, 217 pkgs, zero EBADENGINE)
$ node scripts/bare-import.mjs
BARE_IMPORT=OK
EXPORT_KEYS=createOgImageRoute

# Consumer B: installs only og-image tarball, **no astro**
$ npm i .../marxchou-dogeared-og-image-2.1.0.tgz    # 29 top-level deps / 42 MB
$ npm ls astro --all
dogeared-m46-consumer-noastro@1.0.0
└── (empty)
$ node bare-render.mjs <repo>/.astro/fonts
BARE_IMPORT=OK keys=createOgImageRoute
ASTRO_PRESENT=false
RENDER status=200 bytes=49283 sha256=8e6c490ec799784d2270f7699491c107a683916854e91251d09461aea4f47b17
```

Compare M4-3 §5 (same probe): `BARE_IMPORT=FAIL / CODE=ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`. **This blocker is eliminated**.

**Site side unaffected** (site does not import by package name, uses relative path `../../packages/og-image/src/index`):

- `tsc --noEmit -p tsconfig.json` → **exit 0**；
- Vite resolution probe (using repo's vite, `configFile:false`):

```console
ENTRY /Users/…/packages/og-image/src/index.ts
RESOLVE ./route.js -> packages/og-image/src/route.ts
RESOLVE ./types.js -> packages/og-image/src/types.ts
```

## 3. F1: why ui is "dist + documented bundler-only"

`.astro` is not TS: Astro compiler compiles it into render functions depending on Astro runtime, **no "compile to plain JS and bare Node import" path exists**. So ui does two things simultaneously, neither half ships alone:

1. **Has real dist artifacts**: `scripts/build.mjs` copies `src/*.astro` verbatim into `dist/`, then tsc compiles `src/index.ts` bucket files into `dist/index.js` + `dist/index.d.ts` (`build/astro-modules.d.ts` provides `*.astro` env declarations, compile-only, not in package). `exports`'s four targets all point to dist:

```console
$ node scripts/build.mjs
BUILD_OK 2.astro + bucket files · 8/8 entry exists · 3991 B → dist/
```

2. **Limit documented in README + pinned in tests**: `README.md → Requirements` first sentence is **Astro / Vite only**, explains "entry is pure ESM but re-export targets are `.astro`, so bare Node `import` fails — this is design, not a bad package". `test/smoke.test.mjs` has two assertions:

```console
✔ 限制: 裸 Node import 桶文件因 .astro 失败（README 已写明，不是坏包）
✔ Constraint: README "Requirements" explicitly states only available in Astro/Vite
```

Observed failure code is `ERR_UNKNOWN_FILE_EXTENSION` (node does not recognize `.astro`), test accepts `ERR_UNKNOWN_FILE_EXTENSION|ERR_MODULE_NOT_FOUND` both, other error codes count as failure.

**Real consumer proof** (Consumer A's Astro project, per README usage):

```console
$ npx astro build
03:22:26   ├─ /og/hello-dogeared.png (+214ms)
03:22:26   ├─ /og/latin-only.png (+25ms)
03:22:27   ├─ /ui-demo/index.html (+6ms)
$ grep -o '<span class="badge…' dist/ui-demo/index.html
<span class="badge badge--tip badge--sm" data-astro-cid-hrvpjz5v>New<
<a href="/archives/" class="btn btn-secondary" data-astro-cid-2brrl52s>Archive<
<span class="badge badge--danger badge--md" data-astro-cid-hrvpjz5v>subpath<   # Subpath entry dist/Badge.astro
```

i.e., **both bucket file (`dist/index.js`) and subpath (`dist/Badge.astro`) entries work in real Astro**.

## 4. manifest layer: engines / main-module-types / peer / tokens entries

| Package | engines | main / types / module | peer | `exports["."]` |
| -- | ------- | --------------------- | ---- | -------------- |
| tokens | `^22.0.0 \|\| ^24.0.0` → **`>=22`** | None (maintaining no JS entry) | — | Added `".": "./tokens.css"` |
| ui | Same as above → **`>=22`** | `./dist/index.js` / `./dist/index.d.ts` / **deleted `module`** | `peerDependenciesMeta.astro.optional = true` | `./dist/index.js` |
| og-image | Same as above → **`>=22`** | Same as above | Same as above | `./dist/index.js` |

Test each item:

- **engines**: consumer A's install output shows only `added 217 packages … in 31s`, **no EBADENGINE** (the same step in M4-3 §4 is `npm warn EBADENGINE required: { node: '^22.0.0 || ^24.0.0' }`).
- **astro optional**: consumer B installs only og-image, `npm ls astro --all` is empty and `node_modules/astro` doesn't exist (`ASTRO_PRESENT=false`), yet the image still renders → **optional really works, npm no longer auto-pulls astro**. Cost: consumers wanting `APIRoute` types must install astro themselves (README already states this).
- **tokens' `"."`**: `import.meta.resolve("@marxchou/dogeared-tokens")` → `…/dogeared-tokens/tokens.css`; `require.resolve("…/tokens.json|tokens.css|variables.css")` all resolvable. **No fake JS entry** — so a bare Node `import` of this package still fails, but the failure code changes from M4-2's `ERR_PACKAGE_PATH_NOT_EXPORTED` (structural error) to `ERR_UNKNOWN_FILE_EXTENSION` (CSS by nature — Node can't import styles); the README already states "only bundlers consume `.`; in Node, use subpaths to read files".

## 5. F4: README placeholder and old package name

- The `README.md → Install` section of all three packages gained the same line: **`@<npm-scope>` is an intentional placeholder** — package-boundary gate B2 forbids writing the org identity string into package files; the real scope is backfilled after release. The placeholder itself stays (not an omission).
- Old package name `zcblog-og-image` → `dogeared-og-image` in comments in `packages/og-image/src/index.ts` and `src/types.ts` (2 spots, comment text only, no behavior change).
- The header comment in `packages/ui/src/index.ts` — "zcblog UI package entry (the package identity string appears only in package.json's name, per B2)" — is **kept**: it's explanatory text for the B2 rule, not old-package-name residue.

## 6. F6: in-package smoke tests

```console
$ cd <repo> && corepack pnpm --filter ./packages/tokens   test   # 8/8 PASS
$ cd <repo> && corepack pnpm --filter ./packages/ui       test   # 9/9 PASS
$ cd <repo> && corepack pnpm --filter ./packages/og-image test   # 10/10 PASS
```

(`--filter` uses a directory path instead of a package name: if `@marxchou/...` appeared in package files, B2 would flag it as an identity-string leak; this pitfall was hit and fixed in this card.)

| Package | Assertion focus | Notes |
| -- | -------- | ---- |
| tokens（8） | `.` → `tokens.css`; every exports target exists; `tokens.css` and `tokens.json` compile output are **byte-identical** (via `build-tokens.mjs --check`); three structural blocks (palette/primitive/semantic); zero dependencies + `sideEffects` + engines | No runtime code; what's tested is "are the files correct, has the generated output drifted" |
| ui（9） | All entries point to dist, no `.ts` source entry, `module` deleted; self-reference resolves to dist; `.astro` identical between dist and src; the barrel file is pure ESM and re-exports two components; components have `Props` + scoped style + no `~/`; **bare Node import must fail**; README contains the limitation sentence; zero runtime dependencies | The third "limitation" assertion is this package's guardrail |
| og-image（10） | Self-reference resolves to dist; only `createOgImageRoute` exposed; `main/types` points to it and exists; missing required field → throws listing keys; unknown slug → 404 text/plain; **1200×630 PNG + byte-identical to M4-3**; array params; dependency ownership; engines | The image-generation assertion directly compares M4-3's fixed input against the golden sha256 |

**Mapping of M4-3's 13 consumer assertions** (F6 requires "locking them in"):

| M4-3 (consumer direct-call) | In-package counterpart |
| --- | --- |
| `export:createOgImageRoute`、`export:只暴露运行期函数` | `exports: 只暴露运行期函数 createOgImageRoute` + self-reference resolution |
| `factory:返回 callable` | `factory: 返回 callable 的 APIRoute` |
| `route:status200` / `content-type` / `cache-control` | Three assertions from the same image-generation test |
| `route:png 签名` / `1200x630` / `非空` | Same image-generation test (signature + IHDR width/height + byte count == 49,283) |
| `route:unknown-slug-404` / `-plaintext` | `route: 未知 slug 返回 404 纯文本` |
| `factory:缺必有错` | `factory: 缺必填项抛错并列出缺失键` |
| `route:数组 params 解析` | `route: rest 参数为数组时同样解析` |
| (new) | `main/types` points to dist, `module` deleted, dependency ownership, engines |

**Font dependency**: the image-generation assertions need real fonts, searched in `DOGEARED_OG_FONT_DIR` → repo `.astro/fonts` order; if not found, SKIP (printing the reason) so a clean checkout (CI) doesn't go red. Besides the two rendering assertions, 8 more don't depend on fonts. Skip branch verified in practice (copy the package to a directory without `.astro/fonts` and rerun):

```console
ℹ tests 10 · pass 8 · fail 0 · skipped 2
```

M4-3's `default-fonts.mjs` (CDN branch) **is not pinned**: it relies on public network download of 17 MB font, not suitable for inclusion in package tests (see §11 F6).

## 7. tarball before/after comparison

| Package | File count | packed | Δ | unpack | sha256 (new) |
| -- | -----: | -----: | -: | ---: | ------------ |
| tokens | 8 → **8** | 20,043 → **20,379 B** | +336 B（+1.68%） | 69,320 B | `6ea9410daa20…` |
| ui | 7 → **11** | 4,707 → **5,342 B** | +635 B（+13.49%） | 15,243 B | `a866afcf74e2…` |
| og-image | 7 → **13** | 9,116 → **10,852 B** | +1,736 B（+19.04%） | 46,506 B | `e190111c0c29…` |

("before" taken from M4-2/M4-3's `npm pack` record: tokens 8 files / 20,043 B, ui 7 / 4,707, og-image 7 / 9,116.)

New file manifest:

```console
# tokens (size increase only because package.json grew: exports "." + scripts + engines)
LICENSE NOTICE README.md package.json scripts/build-tokens.mjs tokens.css tokens.json variables.css

# ui（+4）
dist/Badge.astro dist/Button.astro dist/index.js dist/index.d.ts

# og-image（+6）
dist/index.js dist/index.d.ts dist/route.js dist/route.d.ts dist/types.js dist/types.d.ts
```

`src/**` still ships with package (`files` whitelist retained): consumers can read source, cost accounted in Δ above. `test/`, `scripts/`, `tsconfig.build.json`, `build/` **not in** whitelist → not in tarball (preflight P3b "test directory" check also 0 hits).

## 8. release chain re-run (acceptance items 1–3)

```console
$ node scripts/release/build-packages.mjs
[PASS] B1:@marxchou/dogeared-tokens build succeeded (node scripts/build-tokens.mjs)
[PASS] B1:@marxchou/dogeared-ui build succeeded (node scripts/build.mjs)
[PASS] B1:@marxchou/dogeared-og-image build succeeded (node scripts/build.mjs)
[PASS] B2:@marxchou/dogeared-tokens all 5 declared entry points exist (./tokens.css, ./tokens.json, ./variables.css...)
[PASS] B2:@marxchou/dogeared-ui all 5 declared entry points exist (./dist/index.d.ts, ./dist/index.js, ./dist/Badge.astro...)
[PASS] B2:@marxchou/dogeared-og-image all 3 declared entry points exist (./dist/index.d.ts, ./dist/index.js, ./package.json)
RELEASE_SUMMARY {"ok":true,"counts":{"PASS":6,"FAIL":0,...},"built":[three packages]}
```

```console
$ node scripts/release/preflight.mjs --mode=publish
[PASS] P4b:@marxchou/dogeared-tokens entry ./tokens.css resolvable by bare Node (has build script)
[PASS] P4b:@marxchou/dogeared-ui entry ./dist/index.js resolvable by bare Node (has build script)
[PASS] P4b:@marxchou/dogeared-og-image entry ./dist/index.js resolvable by bare Node (has build script)
[FAIL] P1 @marxchou/dogeared-tokens still private:true, publish prohibited
[FAIL] P1 @marxchou/dogeared-ui still private:true, publish prohibited
[FAIL] P1 @marxchou/dogeared-og-image still private:true, publish prohibited
[FAIL] P5 changeset publish-plan empty: no packages to registry this release
           plan={"version":1,"plan":[]}
RELEASE_SUMMARY {"mode":"publish","ok":false,"counts":{"PASS":27,"FAIL":4,"WARN":3,"INFO":1,"SKIP":1}}
```

**P4a / P4b have all disappeared**, only P1 (private, publish gate flip) and P5 (empty publish-plan, same reason private) two categories of expected failures remain. check mode `ok:true` (`PASS 27 / FAIL 0 / WARN 4 / INFO 4`).

```console
$ node scripts/release/publish-dry-run.mjs        # 9/9 PASS
[PASS] D0/D1/D2 × 3 packages; tarballs 20,379 / 5,342 / 10,852 B
       sha256 6ea9410d… / a866afcf… / e190111c…
RELEASE_SUMMARY {"ok":true,"counts":{"PASS":9,"FAIL":0,...}}
```

Both variants are `npm notice Publishing to https://registry.npmjs.org/ … (dry-run)`, **no registry write** (evidence persisted to `dry-run-evidence.json`).

## 9. Three image output paths re-verified (acceptance item 4)

Consumer A (clean dir + tarball + astro 7.4.6) re-run, input identical to M4-3:

| Path | Results | Bytes | sha256 |
| ---- | ---- | ---: | ------ |
| Astro pre-render (`astro build` → `dist/og/*.png`) | 1200×630 | 49,283 / 52,304 | `8e6c490e…` / `81f2993e…` |
| esbuild bundle then direct call (`SUMMARY 13/13 PASS`) | 1200×630, `cmp` matches Astro's | 49,283 | `8e6c490e…` |
| Bare Node (no astro consumer B) | 200 | 49,283 | `8e6c490e…` |
| ui: Astro render (bucket file + subpath) | Normal HTML (see §3) | — | — |

Matches the three sha256s reported in M4-3 (`8e6c490e…` / `81f2993e…`) **exactly** — conclusion unchanged: `options` injection contract, satori layout, sharp image generation have no drift between "source direct use" and "dist artifact". Only change is bare Node path: M4-3 was "must fail", now "works" (og-image); ui remains documented-bundler-only (unrelated to PNG).

## 10. Gate (acceptance item 5)

| Gate | Command | Results |
| --- | ---- | ---- |
| token gate | `node scripts/gates/check-tokens.mjs` | **10/10 PASS · 0 FAIL** (G-T1 artifact consistency still green: tokens' `build` is reproducible) |
| Package boundary | `node scripts/gates/verify-package-boundary.mjs` | **RESULT PASS packages=3 violations=0** (W0–B4 all 0; B2 first round had 3 FAILs due to `@marxchou/...` in test comments, zeroed after directory filter) |
| Full | `corepack pnpm gates:all` | 9 gates serial all green (atoms 18/18, docs 10/10, boundary, overlay...) |
| Type | `node_modules/.bin/tsc --noEmit -p tsconfig.json` | **exit 0** |
| Format | `prettier --check "packages/**/*.{ts,mjs,json,md,astro}"` | clean |

> Concurrency note: this round `gates:all` passes while `verify-overlay` is also green, but that is M4-7 (`t_36fea29e`) parallel result from changing `site.manifest.json` / `docs/overlay-contract.md` in same worktree, **not part of this card**. This card only guarantees package-related gates do not regress (check-tokens, boundary, tsc, prettier).

## 11. New findings (record only, not fixed in this card)

| ID | Level | Issue | Recommendation |
| -- | ---- | ---- | ---- |
| **F1** | P2 | `preflight`'s P4c uses old method "split by `\|\|` + strip version prefix to get major" to determine engines, `>=22` read as "only 22", causing three packages each to emit a `P4c …不含当前 Node 26` **false positive WARN** | Fix `scripts/release/lib.mjs`: use semver range check (or `node:semver`/manual `>=` parse). Until fixed, publish mode still emits 3 misleading WARNs |
| **F2** | P1 | `release.yml` **dry-run job lacks build step**, while `publish-dry-run.mjs` uses `npm pack --ignore-scripts` (skipping `prepack`) → **CI dry-run evidence is tarball missing `dist/`**, inconsistent with `preflight` job (build then pack) real published artifact | Add `node scripts/release/build-packages.mjs` in dry-run job (or add `--with-build` to `publish-dry-run.mjs`). This card added `prepack`, but `--ignore-scripts` bypasses it, so cannot substitute |
| **F3** | P3 | ui bare Node limitation can only be "documented + test pinned", cannot be technically eliminated (`.astro` cannot compile to standalone JS module) | If bare Node usable ui truly needed later, must change to `.ts`/framework-agnostic render function, belongs to API redesign, out of package artifact card scope |
| **F4** | P3 | tokens' `"."` is CSS, bare Node `import` throws `ERR_UNKNOWN_FILE_EXTENSION` (not package broken, Node doesn't import styles) | README already states; preflight P4b wording "parsable by bare Node" inaccurate for CSS package, consider splitting by extension |
| **F5** | P3 | `src/` and `dist/` dual publish (ui/og-image): ui +3.2 KB, og-image +18 KB unpacked size | Keep (readers can view source); if later want to slim, remove `src` from `files`, no entry impact |
| **F6** | P2 | Package og-image image generation assertions **SKIP in env without font cache (CI clean checkout)**, leaving only 8 structural assertions | Add two Noto fonts (~8 MB each, too large) or smaller subset fonts as test fixtures; or have CI step cache font directory first |
| **F7** | P3 | Build depends on workspace root `typescript` (because B3 allowlist forbids package devDependencies) | If packages later split into separate repos, need to add `devDependencies.typescript` to package and relax B3 — current approach is **correct** (single compiler version), just remember coupling point |

## 12. Scope and deviations

- **Only change** `packages/**` (`package.json`, `src/*.ts` two import/comment locations, README, add `scripts/`, `test/`, `tsconfig.build.json`, `ui/build/astro-modules.d.ts`) and `docs/_reviews/M4-6/**` (this report).
- **Not done**: publish (real release), flip `private`, change version, touch `.changeset/**`, touch `.github/workflows/release.yml`, touch `scripts/release/**`, modify site code.
- Worktree simultaneously has **M4-7** (`site.manifest.json`, `docs/overlay-contract.md`) and **M4-4** (`.changeset/`, `scripts/release/`, `release.yml`, root `package.json`/`pnpm-lock.yaml`) uncommitted changes — neither are this card's artifacts, card untouched.
- Deviations: none (two pitfalls recorded in body: B2 identity string cannot use package name for test command comment; prettier reorders on tests/scripts, need `prettier --write` then re-run after writing).

## 13. Re-run commands

```bash
cd <repo>

# 1) Build three packages (dist + tokens.css)
node scripts/release/build-packages.mjs

# 2) Package smoke tests (tokens 8 / ui 9 / og-image 10)
corepack pnpm --filter ./packages/tokens test
corepack pnpm --filter ./packages/ui test
corepack pnpm --filter ./packages/og-image test      # Without font cache: 8 PASS + 2 SKIP

# 3) Pre-publish check (publish mode: should only have P1×3 + P5)
node scripts/release/preflight.mjs --mode=publish

# 4) Run dry-run release command (9/9, without registry)
node scripts/release/publish-dry-run.mjs --out /tmp/dogeared-m46-dryrun

# 5) Gate
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-package-boundary.mjs
corepack pnpm gates:all

# 6) Consumer re-verification (tarball located in dry-run artifact directory)
mkdir -p /tmp/m46-consumer && cd /tmp/m46-consumer
printf '{"name":"m46-consumer","version":"1.0.0","private":true,"type":"module"}\n' > package.json
npm i /tmp/dogeared-m46-dryrun/packages-og-image/*.tgz astro@^7.3.6
node -e 'import("@marxchou/dogeared-og-image").then(m => console.log("OK", Object.keys(m)))'
```
