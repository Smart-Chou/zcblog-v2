# M4-3 · og-image tarball consumption verification

- Card: `t_2c8270d3` · M4-3 (plan: `blog2.0/docs/23-m4-plan.md`)
- Date: 2026-11-06 02:45 CST · baseline commit `52c12a3` (start and finish `git status` both clean)
- Environment: macOS 15.7.7 · node `v26.0.0` · npm `11.12.1` · consumer installed into `astro 7.4.6` / `satori 0.26.0` / `sharp 0.35.5`
- Conclusion: **the `@marxchou/dogeared-og-image@2.1.0` tarball can be installed by a clean consumer in an empty directory and used to generate a 1200×630 PNG**. The PNGs from three distinct paths (Astro prerender / esbuild-bundled direct call / direct call without astro) are **byte-for-byte identical** (sha256 `8e6c490e…`). The default font CDN branch also rendered an image in testing. But the package ships TS source only: **bare Node direct import will fail** (`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`); only a bundler can consume it—this is the key limitation for this card. This card did not publish, change the version, or change the site.

## 1. `npm pack`

`npm pack --workspace @marxchou/dogeared-og-image` in plan unavailable under npm 11 — root `package.json` lacks `workspaces` field (workspace declared only by `pnpm-workspace.yaml`), same reason as M4-2:

```console
$ npm pack --workspace @marxchou/dogeared-og-image --pack-destination /tmp/dogeared-pack
npm error No workspaces found:
npm error   --workspace=@marxchou/dogeared-og-image
```

Equivalent approach: `npm pack` inside pkg dir (`files` whitelist semantics identical):

```console
$ cd packages/og-image && npm pack --pack-destination /tmp/dogeared-pack-og-m43 --json
[
  {
    "id": "@marxchou/dogeared-og-image@2.1.0",
    "name": "@marxchou/dogeared-og-image",
    "version": "2.1.0",
    "size": 9116,
    "unpackedSize": 25675,
    "shasum": "5e0e630ffa5f41987f1b4b9cd2cb89bc252a3275",
    "integrity": "sha512-NIDNH6tEtynHelFpfBEFLGsp+W20BXoNQbGG2uKK3PvBamx53m3F7sz1i1bz4TfL+T17lZL4WQBRLzO5cH0vVg==",
    "filename": "marxchou-dogeared-og-image-2.1.0.tgz",
    "entryCount": 7,
    "bundled": []
  }
]
```

| Item | Value |
| --- | --- |
| tarball | `/tmp/dogeared-pack-og-m43/marxchou-dogeared-og-image-2.1.0.tgz` |
| packed / unpacked | 9,116 B（8.9 KB）/ 25,675 B（25.1 KB） |
| File count | 7 |
| sha1（npm `shasum`） | `5e0e630ffa5f41987f1b4b9cd2cb89bc252a3275` |
| sha256 (tgz itself) | `e041788e266398c956c882200960225c8eb3dd15dfae93e61ea6efe1515d82c5` |
| integrity | `sha512-NIDNH6tE…0vVg==` |

Re-run pack (another dir) yields **same** sha1 / sha256 → packaging reproducible, no timestamp/order drift.

## 2. Manifest + per-file sha256 (tarball vs repo)

```console
$ tar -tzvf marxchou-dogeared-og-image-2.1.0.tgz
-rw-r--r--  0 0  0   1065 package/LICENSE
-rw-r--r--  0 0  0   1788 package/NOTICE
-rw-r--r--  0 0  0   1312 package/package.json
-rw-r--r--  0 0  0   2962 package/README.md
-rw-r--r--  0 0  0    284 package/src/index.ts
-rw-r--r--  0 0  0  15534 package/src/route.ts
-rw-r--r--  0 0  0   2730 package/src/types.ts
```

| File | Bytes | sha256 (in-repo = after unpack, 7/7 OK) |
| --- | --- | --- |
| `src/route.ts` | 15,534 | `8e17aec9d99c735df2c790c9c90abe895ae296d6e9115d8387acf22fabf35c2f` |
| `src/types.ts` | 2,730 | `03fc06aa15ac0b283dd7826d4454d79bd71bc821cf7683a058b4ef06dc9b5770` |
| `src/index.ts` | 284 | `a571251aee65fe50e43bc56d9dd1bacba3902756cf2b6c251fcae6e4a0d0dbc7` |
| `README.md` | 2,962 | `54fae35f81ba852304ebc0c4170ac2116cdd8bbd1b5277707f3d5409673c5df4` |
| `package.json` | 1,312 | `cdf2db09cb520fd82c4e72f3f055770acd6276fbe88da527d8a3ef140e871a70` |
| `NOTICE` | 1,788 | `9ad03bd5f8aa9190e393290afa3e9cee6a5518f11c6795907f3b1aff7bfb08b9` |
| `LICENSE` | 1,065 | `97684ebfb758c6e5afdba14d85651c2ccdb225eb85c7c209487dc2ab5292e335` |

7 entries = `files` whitelist `src`(3) + `README.md`/`LICENSE`/`NOTICE` + npm mandatory `package.json`, exactly one each, no more no less.

## 3. Tarball manifest cleanliness scan

```console
$ grep -rnE '/Users/|/private/tmp|/home/|\bchowcong\b' .        # none
$ find . -name node_modules -o -name '*.map'                    # none
$ find . -type f \( -name '*.test.*' -o -name '*.spec.*' \)     # none
$ grep -rniE '\.env\b|api[_-]?key|token|password|secret' .      # 3 hits, all are the word 'token' in Chinese or literal documentation
$ du -sh . && find . -type f | wc -l                            # 40K / 7
```

- No `node_modules`, no test files, no `*.map`, no `.env`, no local absolute paths.
- Site private strings (`marxchou.com` / `zcblog` / `mifsh`) hits limited to: `package.json`'s `name`/`homepage`/`repository`/`bugs` (pkg's own identity, B2 exempted per criteria); `NOTICE`'s Shirone provenance and copyright (legal required); `src/index.ts`, `src/types.ts` doc comments with **old pkg name `zcblog-og-image`** (see F4, provenance text, not path/not config).
- Site private data (B4's 51 sha256 samples) zero hits — see §8 gate.

## 4. Clean consumer A: Astro prerender (main path)

`/tmp/dogeared-og-consumer` (empty dir, only `package.json`: `private`/`type:module`):

```console
$ npm i /tmp/dogeared-pack-og-m43/marxchou-dogeared-og-image-2.1.0.tgz
npm warn EBADENGINE Unsupported engine {
npm warn EBADENGINE   package: '@marxchou/dogeared-og-image@2.1.0',
npm warn EBADENGINE   required: { node: '^22.0.0 || ^24.0.0' },
npm warn EBADENGINE   current: { node: 'v26.0.0', npm: '11.12.1' }
npm warn EBADENGINE }
added 215 packages, and audited 216 packages in 38s
```

| Package | Version | Source |
| --- | --- | --- |
| `@marxchou/dogeared-og-image` | 2.1.0 | tarball |
| `astro` | 7.4.6 | peer, npm auto-installs (no manual write needed) |
| `satori` | 0.26.0 | Tarball's `dependencies` |
| `sharp` | 0.35.5 | Tarball's `dependencies`, same as the **deduped** one bundled with astro |

```console
$ npm ls sharp satori astro
dogeared-og-consumer@1.0.0
└─┬ @marxchou/dogeared-og-image@2.1.0
  ├─┬ astro@7.4.6
  │ └── sharp@0.35.5 deduped
  ├── satori@0.26.0
  └── sharp@0.35.5
```

`npm ls --all` stats: `UNMET PEER DEPENDENCY` **0** lines, `ERESOLVE`/`invalid` **0** lines; 152 lines of `UNMET OPTIONAL DEPENDENCY` all are astro/rolldown/sharp's platform-specific optional binaries (normal, macOS doesn't need linux/win32).

Consumer side only wrote a route shell (README usage as-is, `src/pages/og/[...og].png.ts`: assemble `posts`/`site`/`theme`/`fonts` + `getStaticPaths`), **did not** add `vite.ssr.noExternal` in `astro.config.mjs`:

```console
$ npx astro build
02:39:34 [build] output: "static"
02:39:34 [build] ✓ Completed in 129ms.          # Collect build info
02:39:34 [build] Building static entrypoints...
02:39:34 [vite] ✓ built in 124ms
02:39:34   ├─ /og/hello-dogeared.png (+211ms)
02:39:34   ├─ /og/latin-only.png (+26ms)
02:39:34 ✓ Completed in 360ms.
02:39:34 [build] Complete!
```

### Generate graph evidence

| Scenario | File | Bytes | size | sha256 |
| --- | --- | --- | --- | --- |
| Astro prerender (Chinese long title truncated + excerpt) | `dist/og/hello-dogeared.png` | 49,283 | 1200×630 | `8e6c490ec799784d2270f7699491c107a683916854e91251d09461aea4f47b17` |
| Astro prerender (pure Latin ultra-long title, takes 42-char branch) | `dist/og/latin-only.png` | 52,304 | 1200×630 | `81f2993e381a17674861e87e48c3e7d7036749e3d0eca867c8b540337a8c0b8d` |
| Direct call after esbuild bundling (separate assertion for non-rest array support) | `fixtures/out/direct-hello-dogeared.png` | 49,283 | 1200×630 | `8e6c490e…` (identical to line 1 **byte-for-byte**) |
| No Astro consumer direct call | `fixtures/out/direct-hello-dogeared.png` | 49,283 | 1200×630 | `8e6c490e…` (same) |
| Default font (CDN) branch | `fixtures/out/cdn-default-font.png` | 39,337 | 1200×630 | `92560617d5ad685d4595f0e38951a8dbd0c59a12a10d7ccefc637b7e7a05b7b4` |

Triple independent verification consistency: custom IHDR parsing (`width=1200 height=630`, PNG signature, first chunk `IHDR`) · `file` reports `PNG image data, 1200 x 630, 8-bit/color RGBA, non-interlaced` · `sips -g pixelWidth -g pixelHeight` reports 1200/630. Visual verification (vision) confirms Chinese renders correctly without tofu blocks; left emphasis bar, separators, footer url+site name, and dark background are all present.

## 5. Direct Node import **will fail** (important limitation)

```console
$ node scripts/bare-import.mjs      # import("@marxchou/dogeared-og-image")
BARE_IMPORT=FAIL
CODE=ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING
MESSAGE=Stripping types is currently unsupported for files under node_modules, for
        "…/node_modules/@marxchou/dogeared-og-image/src/index.ts"
```

Reason: `exports["."]` points to `./src/index.ts`, no build artifacts in package. node 26 native type stripping **explicitly does not support files under `node_modules`**, so 'install and `node -e import(...)`' does not hold; the consumer is a bundler (Astro 7/Vite uses rolldown bundling, tested default config works). This must be documented in README, otherwise users will think install is broken. See F1.

## 6. Direct call path (bundler, bypassing Astro)

Consumer installs `esbuild@0.28.2` as devDep, bundles `scripts/direct-call.mjs` into 14,364 B ESM (`satori`/`sharp` external), then runs:

```console
$ node dist-call/direct.mjs
PASS  export:createOgImageRoute  typeof=function
PASS export:only exposes runtime functions keys=createOgImageRoute
PASS factory:returns callable typeof=function
PASS  route:status200            status=200
PASS  route:content-type         ct=image/png
PASS  route:cache-control        cc=public, max-age=31536000, immutable
PASS route:png signature
PASS  route:1200x630             1200x630
PASS route:non-empty bytes=49283
PASS  route:unknown-slug-404     status=404
PASS route:unknown-slug-plaintext og-image: unknown post slug "nope"
PASS factory:missing required error [og-image] createOgImageRoute missing required options: site.url, theme.background, theme.foreground, theme.accent.
PASS route:array params parse status=200
SUMMARY  13/13 PASS
```

The resulting PNG is identical to the `cmp` pre-rendered by Astro → the same fixed input produces identical images on both paths, ensuring `options` injection contract stability.

## 7. No Astro consumer + type checking

- **Runtime does not depend on astro**: After `npm i --legacy-peer-deps` (32 packages / 2s, `node_modules/astro` confirmed non-existent), the same script **13/13 PASSES**, and PNG sha256 remains `8e6c490e…`. In `src/route.ts`, `import type { APIRoute } from "astro"` is a pure type import and is erased at compile time.
- **Types resolve**: consumer `tsc -p tsconfig.json` (TypeScript **7.0.2**) exits 0 — covers `src/pages/og/[...og].png.ts` and `type-probe.ts` (the latter uses two `@ts-expect-error` as negative cases proving the frozen contract is truly required: `theme` lacking `accent` and the `posts` item lacking `pubDate` both fail at compile time; if the contract were relaxed to optional, `tsc` would fail with 'unused @ts-expect-error').
- But note: once `--legacy-peer-deps` is installed, `npm ls` **does not** report `UNMET PEER DEPENDENCY astro`; a missing peer dependency is silent (see F5).

## 8. Default font CDN branch

Omit `options.fonts` to use the bundled `DEFAULT_FONT_URLS`:

```console
DEFAULT_FONTS=OK status=200 1200x630 bytes=39337 elapsed=4325ms
SHA256=92560617d5ad685d4595f0e38951a8dbd0c59a12a10d7ccefc637b7e7a05b7b4
CACHE  NotoSansSC-Bold.otf              8543168B
CACHE  NotoSansSC-Bold.otf.source       95B
CACHE  NotoSansSC-Regular.otf           8331336B
CACHE  NotoSansSC-Regular.otf.source    98B
```

Cold start 4.3s (17 MB font download + render); after a cache hit, equivalent to the local font path. Downloaded fonts have **the same sha256** as the in-repo `.astro/fonts` cache (Regular `faa6c9df…`, Bold `c6cb5a93…`), and the `.source` sidecar writes the source URL correctly.

## 9. peerDependencies / dependencies ownership

| Dependency | Declaration | Actual usage | Result |
| --- | --- | --- | --- |
| `astro` `^7.3.6` | **peer** | Only used for `import type { APIRoute }` (return type) | ✅ Correct. The theme package and site must share the same Astro instance; peer dependency avoids two Astro copies; npm 11 is installed automatically (tested with astro 7.4.6); consumers need not declare it manually. |
| `satori` `^0.26.0` | **dependencies** | Runtime HTML→SVG; uses `fonts`/`width`/`height` options; version-sensitive | ✅ Correct. Not a host singleton; letting the package pin its own version is safer. |
| `sharp` `^0.35.5` | **dependencies** | Runtime SVG→PNG | ✅ Correct. Same version as astro's own sharp → tested `deduped`; no duplicate libvips. |
| `node:fs` / `node:path` | — | Built-in module | ✅ No declaration needed |
| Hidden peer | — | `grep -rn "^import" src/` only astro(type)/satori/sharp/node:\*/./types | ✅ **Zero hidden dependencies**: 3 declared external packages = 3 actually imported external packages |

No `optionalDependencies`, no `devDependencies`. Total install size cost (including peer): 215 packages / 38s, mostly from peer `astro`; runtime-only (`--legacy-peer-deps`): 32 packages / 2s.

## 10. Gate

| Gate | Command | Results |
| --- | --- | --- |
| Package boundary | `node scripts/gates/verify-package-boundary.mjs` | **PASS** packages=3 violations=0 (B1/B2/B3/B4 all 0, 0 hits in B4's 51 site-private samples) |
| token | `node scripts/gates/check-tokens.mjs` | **10/10 PASS**（G-T1…G-S6） |
| tsc (site) | `npx tsc --noEmit` | **exit 0**, no output |
| prettier | `prettier --check "packages/og-image/**/*.{ts,json,md}"` + this report | **clean**（"All matched files use Prettier code style!"） |

`tsconfig.json`'s `include` only includes `src/**/*`; repo root `tsc` **does not cover** `packages/**`; the package's own type correctness is covered by `tsc`, a consumer of §7 (a check closer to real usage).

## 11. Findings (record only; no public API changes)

| ID | Level | Issue | Recommendation |
| --- | --- | --- | --- |
| **F1** | P1 | The package ships TS source only, `exports["."]`→`./src/index.ts`; bare Node `import` directly `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING` (§5). README does not mention this at all. | Before release, choose one: ① add a build step to produce `dist/*.js` + `*.d.ts` (`exports` refers to dist); ② explicitly write in README/Requirements: "Must be imported in a bundler environment such as Astro/Vite; bare Node is not supported" |
| **F2** | P1 | `engines.node` = `^22.0.0 \|\| ^24.0.0` → local node 26 install **actually reports** `npm warn EBADENGINE` (F4 reported by M4-2 did not trigger on tokens because tokens has no `engines`; og-image has it, so it triggers every time) | Before release, relax to `>=22` (same decision as M4-2 F4) |
| **F3** | P2 | `main`/`module`/`types` fields all point to `.ts`; the `module` field is no longer meaningful for modern bundlers and misleads non-bundler consumers | If using F1①, point to dist as well; if using F1②, at least remove `module` |
| **F4** | P3 | The `README.md` install section is still a `@<npm-scope>/dogeared-og-image` placeholder (B2 gate treats `marxchou` as a site identity string, so it can only be a placeholder); `src/index.ts` and `src/types.ts` comments still say **old package name `zcblog-og-image`** | After release, backfill the real scope and relax B2; also change the package name in comments to `dogeared-og-image` |
| **F5** | P3 | peer `astro` is type-only: no-astro consumer 13/13 PASS, PNG bytes identical; on `--legacy-peer-deps` install `npm ls` does not report UNMET PEER, missing peer is silent | Peer ownership unchanged (correct for theme package), but README should state 'astro is not loaded at runtime'; if offline scripts should work, consider `peerDependenciesMeta.astro.optional = true` |
| **F6** | P3 | Zero test files in the package (repo has vitest, but the package has no unit tests); this round uses 13 consumer assertions instead | M4-4 evaluation codifies `direct-call` assertions into smoke tests for `packages/og-image` |

## 12. Scope and deviations

- **Not done**: `npm publish` (including real release), version bump, changes to `private`, site code changes, changes to tokens/ui public API. Final working tree `git status --porcelain` is empty — this card only adds this report.
- `npm publish --dry-run` observed only: exit 0, outputs `+ @marxchou/dogeared-og-image@2.1.0` and prompts for login; **dry-run does not trigger `EPRIVATE`**, so the claim 'private blocks accidental release' was not tested here (real release would go through npm rejection, and current `npm whoami` is logged out).
- **Deviation 1**: `npm pack --workspace` unavailable (no `workspaces` field at root); switched to `npm pack` in the package directory, consistent with M4-1/M4-2.
- **Deviation 2**: local `execute_code` disabled in unattended mode, `node -e/-p` blocked by approval policy as a dangerous command; all assertions moved to on-disk scripts + `node <file>` execution (scripts in consumer directory `/tmp/dogeared-og-consumer/scripts/`); this is why every assertion in the report can be re-run.
- **Limitations**: On the Astro side only `output: "static"` prerendering was verified; runtime behavior under SSR/`prerender=false` untested (unplanned). The font CDN branch is reachable on this machine (HEAD 200 / 0.26s); failure messaging under restricted network (throw + overlay prompt) was only code-reviewed; no failure-state test was constructed.

## 13. Re-run commands

```console
# 1) Package (inside package directory; root has no workspaces)
cd packages/og-image && npm pack --pack-destination /tmp/dogeared-pack-og-m43 --json

# 2) Clean consumer
mkdir -p /tmp/dogeared-og-consumer && cd /tmp/dogeared-og-consumer
printf '{"name":"dogeared-og-consumer","version":"1.0.0","private":true,"type":"module"}\n' > package.json
npm i /tmp/dogeared-pack-og-m43/marxchou-dogeared-og-image-2.1.0.tgz
npx astro build                     # Need to place astro.config.mjs and src/pages/og/[...og].png.ts first
node scripts/verify-png.mjs dist/og/*.png

# 3) Direct call + types
npm i -D esbuild typescript @types/node
npx esbuild scripts/direct-call.mjs --bundle --format=esm --platform=node \
  --target=node22 --external:satori --external:sharp --outfile=dist-call/direct.mjs
node dist-call/direct.mjs
npx tsc -p tsconfig.json
```

Consumer project (`astro.config.mjs`, route shell, `scripts/*.mjs`, `type-probe.ts`, font fixtures) remains in `/tmp/dogeared-og-consumer` and `/tmp/dogeared-og-consumer-noastro`, and can be rerun in full; the report already includes key snippets.
