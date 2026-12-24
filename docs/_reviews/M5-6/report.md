# M5-6 · Consumer Upgrade Guide & Compatibility Matrix · Report

- Card: `t_f24cb07e` (M5-6, depends on M5-5; downstream M5-7a `t_d47f9d6c`)
- Execution: 2026-11-06 23:40–2026-11-07 00:40 HKT
- Baseline: `zcblog-v2` `main` @ `972008e`; registry `latest` = `tokens 2.1.2` / `og-image 2.1.2` (`2.1.3` / `2.2.x` do not exist)
- Nature: **Only documentation, examples, and verification scripts modified**. No npm package released, no theme source code changed (`src/**`, `packages/*/src/**` 0 changes), and no production site switch.

## 0. Conclusion Summary

| Item | Conclusion |
| -- | ---- |
| Upgrade Documentation | `docs/npm-consumer.md` added §5 (`2.1.x → 2.2.x` upgrade), §6 (three rollback types), and §7 (matrix); version bumped to `2.1.2`; README / package README / `docs/upgrade.md` versioning synchronized, drift zeroed. |
| Upgrade Executability | Ran 4 real upgrade scenarios using §5.2's **same command set**: registry `2.1.1 → 2.1.2` + local 2.2.0 preview package; each step `astro build` + three artifact assertions, **4 scenarios × 10 stages all PASS**. |
| Consumer Matrix | Node 22/24 × macOS/Linux all 4 scenarios PASS; peer warnings: **0**; macOS Node 24's 16 `npm warn` are all npm 11.16's `allow-scripts` (fsevents), unrelated to the package. |
| `2.2.0` Authenticity Boundary | Not released. Preview package generated from same-source repository files `npm pack` (only `version` field modified); documentation and report explicitly label as "preview" rather than "live". |
| Demo Rebuild | `create-site --overlay apps/demo --build --install` → `RESULT PASS html=118`; `verify-deploy-artifacts` PASS; identity string scan: 0 files; deployed to CF Pages `demo` branch `fbd7cfad`, alias <https://demo.zcblog-v2.pages.dev>; online homepage and local `dist/index.html` **sha256 match**. |
| Production Site | Untouched: `zcblog-v2.pages.dev` remains `Marx's Blog`; this Pages cycle only contains new deployments for `demo` branch. |
| Gate | `pnpm gates:all` PASS (`classified=1121 unclassified=0`); `verify-versions` 9 PASS/1 SKIP; `prettier --check` all green. |

## 1. Upgrade Documentation (`docs/npm-consumer.md`)

### What changed in 1.1

| Section | Content |
| -- | ---- |
| Header | Version refreshed from `2.1.1` to `2.1.2`; added `npm view` command for 'version per registry'; added version overview table (`2.1.2` / `2.1.1` / `2.1.0` / `0.0.0-stage` don't install / `2.1.3+`, `2.2.x` unpublished) |
| §1、§4 | Install and verify example version synced to `2.1.2`; `peerDependenciesMeta.optional` description completed |
| **§5 Upgrade** | 5.1 First confirm what changed (`npm view versions` / `dist.integrity`, semver commitment, two-package lockstep) → 5.2 Three commands (backup + explicit version install + rebuild; npm/pnpm/Yarn three syntaxes; caret pitfall of sneaking minor) → 5.3 Post-upgrade acceptance (HTML / token variables / 1200×630 PNG) → 5.4 Peer and common error interpretation table → 5.5 How far this path validates (registry segment + local dry-run segment) |
| **§6 Rollback** | 6.1 Pin rollback (fastest) / 6.2 Lockfile rollback (`cp` backup + `npm ci`, most thorough) / 6.3 git rollback / 6.4 Must re-verify after rollback; also declare rollback does not need and cannot perform registry write operations |
| **§7 Matrix** | Four-cell measured table + reading notes (fresh-install column vs upgrade column criteria, Linux network differences, peer=0 and 16 `allow-scripts` sources) + 7.1 Reproduction commands (`consumer-probe.mjs` / `verify-consumer-matrix.mjs`) |
| §8 | Known limitations retained, added two items: '2.2.x has no registry version yet' and 'demo uses package content byte-for-byte identical to 2.1.2 tarball' |

### Two places in 1.2 docs corrected by empirical testing

- **CSS variable assertion**: Draft wrote `grep -l -- --color-accent dist/_astro/*.css`, not found in demo artifact — Astro inlines small CSS into HTML, token variables land in `dist/**/*.html`. Doc changed to `grep -rl -- --color-accent dist` (full `dist/` scan, both inline and separate CSS count), with explanation in text.
- **`file` output criteria**: Specify 'output must contain `1200 x 630`', empirical test `file dist/og/hello.png` → `PNG image data, 1200 x 630, 8-bit/color RGBA, non-interlaced`.

## 2. Run through docs once (third-party perspective re-run)

Not 'probe passes counts' — ran from scratch in empty dir using docs' §1 / §5.2 / §5.3 / §6.1 / §6.2 **exact commands**
（macOS，Node 24.13.0，npm 11.16.0）：

```console
$ npm i astro@^7.3.6 @marxchou/dogeared-tokens@2.1.1 @marxchou/dogeared-og-image@2.1.1
$ npm ls @marxchou/dogeared-tokens @marxchou/dogeared-og-image --depth=0
├── @marxchou/dogeared-og-image@2.1.1
└── @marxchou/dogeared-tokens@2.1.1                                       # §5.2 Step 0
$ cp package.json package.json.bak-upgrade && cp package-lock.json package-lock.json.bak-upgrade
$ npm install @marxchou/dogeared-tokens@2.1.2 @marxchou/dogeared-og-image@2.1.2   # §5.2 Step 1
$ npm run build
[build] Complete!                                                         # §5.2 Step 2
$ test -f dist/index.html && echo "html OK"
html OK
$ grep -rl -- "--color-accent" dist | head -1
dist/_astro/index.DBSS0w6l.css
$ file dist/og/hello.png
dist/og/hello.png: PNG image data, 1200 x 630, 8-bit/color RGBA, non-interlaced  # §5.3 All three pass

# §6.1 Pin rollback → rebuild: Complete (dst still 2.1.2)
# §6.2 Lockfile rollback → cp backup + npm ci → version back to 2.1.1 → rebuild: Complete, three assertions still pass
```

Conclusion: Every step in docs has corresponding empirical output, including post-rollback re-acceptance.

## 3. Consumer matrix (actual command output)

### 3.1 Table (`docs/_reviews/M5-6/matrix.json` generated raw text)

| Cell            | Node    | npm    | OS                    | Fresh-install `2.1.1` (s) | Upgrade `2.1.2` (s) | minor dry-run (s) | pin rollback (s) | lockfile rollback (s) | peer warnings | Other npm warnings | Results |
| --------------- | ------- | ------ | --------------------- | ---------------: | ---------------: | -------------: | -----------: | ----------------: | --------: | ------------: | ---- |
| `node22-darwin` | 22.22.0 | 10.9.4 | darwin 24.6.0         |             14.6 |              2.0 |            1.4 |          1.7 |               6.8 |         0 |             0 | PASS |
| `node24-darwin` | 24.13.0 | 11.16.0 | darwin 24.6.0        |             37.3 |              2.2 |            2.3 |          1.3 |               5.9 |         0 |            16 | PASS |
| `node22-linux`  | 22.23.4 | 10.9.9 | linux 6.12.107+deb13  |             86.4 |             20.2 |            0.8 |          0.7 |               3.8 |         0 |             0 | PASS |
| `node24-linux`  | 24.22.2 | 11.19.1 | linux 6.12.107+deb13 |            131.4 |              1.7 |            0.7 |          0.6 |               3.5 |         0 |             0 | PASS |

### 3.2 10 stages per cell (raw console)

`node24-darwin` (local nvm):

```console
$ node scripts/release/consumer-probe.mjs --cell=node24-darwin --next-tokens=… --next-og=… --out=…
[PASS] install-2.1.1       37255ms  2.1.1/2.1.1  peer=0 other-warn=0
[PASS] build-2.1.1         11186ms  2.1.1/2.1.1  peer=0 other-warn=0
[PASS] upgrade-2.1.2        2233ms  2.1.2/2.1.2  peer=0 other-warn=4
[PASS] build-2.1.2          3812ms  2.1.2/2.1.2  peer=0 other-warn=0
[PASS] next-minor-rehearsal 2256ms  2.2.0/2.2.0  peer=0 other-warn=4
[PASS] build-next-minor     4477ms  2.2.0/2.2.0  peer=0 other-warn=0
[PASS] rollback-pin-2.1.2   1318ms  2.1.2/2.1.2  peer=0 other-warn=4
[PASS] build-rollback-pin   2519ms  2.1.2/2.1.2  peer=0 other-warn=0
[PASS] rollback-lockfile-ci 5891ms  2.1.2/2.1.2  peer=0 other-warn=4
[PASS] build-rollback-lock  2727ms  2.1.2/2.1.2  peer=0 other-warn=0

RESULT PASS  cell=node24-darwin node=24.13.0 npm=11.16.0 platform=darwin final=2.1.2/2.1.2
```

`node22-linux` (`node:22-bookworm-slim` on Debian 13 host):

```console
[PASS] install-2.1.1       86393ms  2.1.1/2.1.1  peer=0 other-warn=0
[PASS] build-2.1.1          5083ms  2.1.1/2.1.1  peer=0 other-warn=0
[PASS] upgrade-2.1.2       20190ms  2.1.2/2.1.2  peer=0 other-warn=0
[PASS] build-2.1.2          1665ms  2.1.2/2.1.2  peer=0 other-warn=0
[PASS] next-minor-rehearsal  766ms  2.2.0/2.2.0  peer=0 other-warn=0
[PASS] build-next-minor     1633ms  2.2.0/2.2.0  peer=0 other-warn=0
[PASS] rollback-pin-2.1.2    748ms  2.1.2/2.1.2  peer=0 other-warn=0
[PASS] build-rollback-pin   1655ms  2.1.2/2.1.2  peer=0 other-warn=0
[PASS] rollback-lockfile-ci 3848ms  2.1.2/2.1.2  peer=0 other-warn=0
[PASS] build-rollback-lock  1736ms  2.1.2/2.1.2  peer=0 other-warn=0

RESULT PASS  cell=node22-linux node=22.23.4 npm=10.9.9 platform=linux final=2.1.2/2.1.2
```

`node24-linux` isomorphic (`node=24.22.2 npm=11.19.1`, fresh install 131393ms, upgrade 2.0s, minor dry-run 709ms, pin rollback 625ms, lockfile rollback 3460ms, all PASS); `node22-darwin` see `matrix.json` (fresh install 14.6s, upgrade 2.0s).

### 3.3 Assert not 'install and done'

Each cell's `build-*` stages verify: `dist/index.html` non-empty, artifact contains `--color-bg` / `--color-accent` / `--color-fg` three variables, `dist/og/hello.png` is PNG with IHDR dimensions `1200×630`. Any failure → stage `ok=false` → matrix `MATRIX FAIL`.

### 3.4 Warning criteria

- **peer warning 0**: `tokens` no peer; `og-image`'s `astro@^7.3.6` peer is optional and satisfied (`astro 7.4.7`).
- **macOS Node 24 16 lines**: `npm warn allow-scripts … fsevents@2.3.3`, npm 11.16 new optional dependency install script hints, 4 install stages × 4 lines. Node 22's npm 10.9.x lacks this feature, so 0; Linux no fsevents, also 0.

## 4. demo rebuild and deploy

### 4.1 How 'rebuild with current registry version' is ensured

demo is assembled from **theme source + overlay** (`create-site.mjs` four-layer overlay), not installing registry pkg directly; so first prove 'repo pkg content == registry 2.1.2 content', then rebuild:

```console
$ npm pack @marxchou/dogeared-tokens@2.1.2 @marxchou/dogeared-og-image@2.1.2   # Unpack and compare one by one
tokens/tokens.css     2× d7cfafd169debe7a9be163d6bdea6a8d9c15e3b8f01bb40723151ddd0cd85c58
tokens/tokens.json    2× 95ea569c9009717772e938ef8c5c895cf96220910c944b23d2077b1e714c4852
tokens/variables.css  2× 09a6d324300c5b11214660e83a68a292fe16472112f7d5c46a6e50db5f0d281c
og/index.js           2× 4ebfabe6184dbae06eaafc1484a16fc19d82f802cb2986ecb8b293249f0c2258
og/index.d.ts         2× 71245a73179a36f2563667a4ab486e864e8f2f47be8f3846c281ad78afabb3eb
og/route.js           2× 1c489c512fb44c5a0a766d9a001a05d59e970e58f66e4d698a36a6943edc8006
og/route.d.ts         2× 19820895936a2a7d0556e04aeeac24f7f65906fb8affc067916062c768705cc4
og/types.js           2× 713c07e6fcd8e9512942f5ef30c587ac07772d05613f09938b970dba60eadac2
og/types.d.ts         2× 48ea169c4d839c5781bf2fa2926e415a607c8c068ee9968daa7c9255533a348b
```

(`2×` = repo file and tarball file sha256 same-line output, both hashes identical.) 9 key files match one-to-one → demo build uses `2.1.2` bytes.

### 4.2 Build

```console
$ SITE_URL="https://demo.zcblog-v2.pages.dev" node scripts/create-site.mjs \
    --overlay apps/demo --out /tmp/demo-m56 --build --install
Artifacts
  dist HTML: 118 (threshold 8)
  Homepage contains overlay title "Dogeared Demo": 13 occurrences
  Build time: 29.6s

RESULT PASS  out=/tmp/demo-m56 html=118 overlay=apps/demo title_hits=13 build=29.6s layers=theme:490/baseline:28/shim:13/overlay:9
```

### 4.3 Artifact verification and identity scan

```console
$ node scripts/gates/verify-deploy-artifacts.mjs /tmp/demo-m56/dist \
    --target cloudflare --expect-site "https://demo.zcblog-v2.pages.dev"
RESULT PASS target=cloudflare site=https://demo.zcblog-v2.pages.dev stubs=3/3 fails=0

$ grep -rIlE 'MIFSH|mcc\.im|MarxChou' /tmp/demo-m56/dist | wc -l
0
$ grep -rIoh 'marxchou' /tmp/demo-m56/dist | wc -l
4        # All are @marxchou/dogeared-tokens package names
```

### 4.4 Deploy (only write `demo` branch)

```console
$ npx wrangler pages deploy /tmp/demo-m56/dist --project-name zcblog-v2 --branch demo --commit-dirty=true
✨ Success! Uploaded 76 files (145 already uploaded) (3.10 sec)
✨ Deployment complete! Take a peek over at https://fbd7cfad.zcblog-v2.pages.dev
✨ Deployment alias URL: https://demo.zcblog-v2.pages.dev
```

- deployment id：`fbd7cfad-fd60-4f39-a553-b56274967a76`（environment `Preview`，branch `demo`）
- In `wrangler pages deployment list` only `demo` branch has new records this round; `Preview / m5-2-consumer` etc. history unchanged.

### 4.5 Production acceptance

| URL | HTTP | `<title>` | Identity string hits |
| --- | ---: | --- | ---: |
| `https://demo.zcblog-v2.pages.dev/` | 200 | No answers here, but fellow travelers. - Dogeared Demo | 0 |
| `https://demo.zcblog-v2.pages.dev/projects/` | 200 | Projects - Dogeared Demo | 0 |
| `https://demo.zcblog-v2.pages.dev/archives/` | 200 | Archive - Dogeared Demo | 0 |
| `https://demo.zcblog-v2.pages.dev/design/` | 200 | Docs site · Design system | 0 |

**Full sitemap recheck**: all 25 URLs in `sitemap-0.xml` return HTTP 200; page-by-page `grep -E 'MIFSH|mcc\.im|MarxChou'` shows **0 hits** (0 total).

The live homepage and the local build artifact are **byte-for-byte identical**:

```console
$ curl -s https://demo.zcblog-v2.pages.dev/ -o /tmp/demo-live-index.html
$ shasum -a 256 /tmp/demo-live-index.html /tmp/demo-m56/dist/index.html
9897b8ffc62635ea69d38321bcb727156c021e709c9a9522c746b41cc9abadd3  /tmp/demo-live-index.html
9897b8ffc62635ea69d38321bcb727156c021e709c9a9522c746b41cc9abadd3  /tmp/demo-m56/dist/index.html
61212 bytes / 61212 bytes
```

### 4.6 Production site unchanged

```console
$ curl -s https://zcblog-v2.pages.dev/ | grep -o '<title>[^<]*</title>'
<title> no answer here, but fellow travelers. - Marx's Blog</title>
```

## 5. Version and entry-point drift check

| Location | Check | Fix |
| ---- | ---- | ---- |
| `packages/tokens/README.md` | Write "published as `2.1.1`" | Change to `2.1.2` + "versions follow the registry (`npm view` / `pnpm verify:registry`)" + point to npm-consumer §5/§6 |
| `packages/og-image/README.md` | Same as above | Same as above |
| `docs/upgrade.md` | §0 version notes still say "2.1.1 released" | Change to "current latest is 2.1.2; 2.1.1 is a README-only patch; the theme upgrade baseline remains the `v2.1.0` tag" and point to npm-consumer §5–§7 |
| `README.md` consumer entry | No version, no upgrade pointer | Add npm-consumer section-number navigation + a current `latest` line |
| `README.md` Available scripts · Release | Missing changesets / verify series | Add `release:packages`, `verify:versions`, `verify:registry`, `verify:consumer-matrix`, `fixture:next-minor` |
| `packages/ui/README.md` | Write a `@<npm-scope>/dogeared-ui` placeholder | **Intentionally unchanged**: the package boundary gate (B2) forbids writing org identity into package files; `ui` is not released this round (M5-8 counted separately) |
| Entry paths | `docs/npm-consumer.md`、`docs/upgrade.md`、`apps/demo/README.md`、`docs/_reviews/M5-2/report.md` | All exist |

## 6. Newly added verification scripts (read-only, no release)

| File | Purpose |
| ---- | ---- |
| `scripts/release/consumer-probe.mjs` | Single-cell lifecycle probe: minimal Astro consumer in temp dir → `2.1.1` install → upgrade `2.1.2` → install local `2.2.0` preview package → pin rollback → lockfile rollback; time each step + classify peer/other warnings + artifact assertion, output JSON |
| `scripts/release/prepare-next-minor-fixture.mjs` | Copy `packages/{tokens,og-image}` to temp dir, modify only `version` and `npm pack --ignore-scripts`; validate version in tarball, produce `2.2.0` preview package (tokens 20606 B / og-image 12212 B) |
| `scripts/release/verify-consumer-matrix.mjs` | Summary matrix: run probe cell-by-cell on local Node 22/24 (`--docker=true` runs in Linux cell via docker), `--include=` can merge external cell JSON, `--skip-local=true` only merges; output `matrix.json` + Markdown table |

Add to `package.json`: `verify:consumer-matrix`, `verify:consumer-matrix:docker`, `fixture:next-minor`.

## 7. Gate and format

```console
$ node scripts/release/verify-versions.mjs
RELEASE_SUMMARY {"title":"Version lockstep / tag consistency","ok":true,"counts":{"PASS":9,"FAIL":0,"WARN":0,"INFO":0,"SKIP":1},"version":"2.1.2"}

$ pnpm gates:all
RESULT PASS  classified=1121 unclassified=0 theme=720 overlay=302 exclude=99 plan_baseline=998 delta=+123

$ pnpm exec prettier --check <本轮改动的 10 个文件>
All matched files use Prettier code style!
```

## 8. Boundaries and omissions

- **No** release of `@marxchou/dogeared-ui`; `private: true` unchanged (M5-8 is a separate card, requires PO approval).
- **No** registry write operations (no publish / unpublish / deprecate / dist-tag). Note: during execution, PO approval for M5-5 deleted `0.0.0-stage` (D-0135); upon final review of this card, `versions` only contains `2.1.0 / 2.1.1 / 2.1.2`; this card itself performed no writes.
- **No** theme source code changes: `git diff --stat` only contains `CHANGELOG.md`, `README.md`, `docs/npm-consumer.md`, `docs/upgrade.md`, `package.json`, and two package READMEs; `src/**`, `packages/*/src/**`, `astro.config.*`, `.github/workflows/**` have 0 lines changed.
- **No** production site switch, no changes to Pages branches other than `demo`, and no DNS changes.
- **No** CI changes: demo auto-deployment is still handled by `demo.yml`; this round's demo update is local `wrangler pages deploy --branch demo`.
- `2.2.0` is a local preview, not a released version; once the real `2.2.0` is live, rerun `npm view` of §5.1 and replace the 'minor preview' column in the §7 matrix with registry test results.

## 9. Reproduction commands (full suite)

```bash
cd ~/Documents/WebSiteCode/zcblog-v2
export PATH="$HOME/.nvm/versions/node/v24.13.0/bin:$PATH"   # Local nvm Node 24

# 1) 2.2.0 preview package
node scripts/release/prepare-next-minor-fixture.mjs --version=2.2.0 --out=/tmp/m56-fx

# 2) Local (macOS) Node 22 + 24
node scripts/release/verify-consumer-matrix.mjs --majors=22,24 \
  --fixtures=/tmp/m56-fx --out=/tmp/m56-matrix/local.json

# 3) Linux cell (requires docker daemon; image node:22/24-bookworm-slim)
node scripts/release/verify-consumer-matrix.mjs --docker=true --majors=22,24 \
  --fixtures=/tmp/m56-fx --out=/tmp/m56-matrix/linux.json

# 4) Merge (use --include to merge remote cell JSON if no local docker)
node scripts/release/verify-consumer-matrix.mjs --skip-local=true --fixtures=/tmp/m56-fx \
  --include=/tmp/m56-matrix/node22-darwin.json --include=/tmp/m56-matrix/node24-darwin.json \
  --include=/tmp/m56-matrix/node22-linux.json  --include=/tmp/m56-matrix/node24-linux.json \
  --out=docs/_reviews/M5-6/matrix.json

# 5) Demo rebuild + deploy
SITE_URL="https://demo.zcblog-v2.pages.dev" node scripts/create-site.mjs \
  --overlay apps/demo --out /tmp/demo-m56 --build --install
node scripts/gates/verify-deploy-artifacts.mjs /tmp/demo-m56/dist \
  --target cloudflare --expect-site "https://demo.zcblog-v2.pages.dev"
npx wrangler pages deploy /tmp/demo-m56/dist --project-name zcblog-v2 --branch demo --commit-dirty=true
```

## 10. Downstream notice (M5-7a)

- This card adds 3 `scripts/release/*.mjs`, `pnpm exec prettier --check .` is covered; `matrix.json` written by `verify-consumer-matrix` is Prettier-formatted; if regenerating, must `pnpm format` again.
- Demo deployment is now tied to deployment `fbd7cfad` (local dirty tree, `--commit-dirty=true`). M5-7b will use this as the new baseline when demo drift occurs.
