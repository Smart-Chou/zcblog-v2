# M4-5 · third-party clean-install acceptance

- **Conclusion: PASS** (empty project install + build + OG image generation all pass; 0 private path/credential leaks; 1 P2 dependency warning must be resolved before actual release, see §5 F1)
- Run: blog-qa / 2026-11-06 03:30–03:40 (+08:00)
- Baseline: repository HEAD `7bc2a46` (after M4-6 package artifact fix), working tree clean (`git status --porcelain` = 0 lines)
- Scope: wrote only `docs/_reviews/M4-5/**` and temp dirs; did not publish, change `packages/**` source code, touch production, or commit

---

## 1. Environment and installation source

| Item           | Value                                                         |
| ------------ | ---------------------------------------------------------- |
| OS / Architecture    | macOS 15.7.7 · x86_64                                      |
| Node / npm   | v26.0.0 / 11.12.1                                          |
| registry     | `https://registry.npmjs.org/`                              |
| Three-package status     | `private: true` (unpublished) → **must install via tarball**       |
| Actual installation source | This repo's `npm pack` artifact, located at `/tmp/dogeared-pack/` (non-registry) |
| Consumer project location | `~/.hermes/profiles/blog-qa/cache/scratch/m4-5/consumer-run{1,2,3,4}` |
| Consumer project integration method | `mkdir` empty directory + `npm init -y` + minimal Astro project, **did not copy this repo's node_modules / did not use workspace / did not use file: to point to package source** |

### 1.1 tarball manifest (`npm pack`, prepack triggers a real build)

| Package | File | Packed size | Unpacked size | File count | sha256 |
| --- | --- | --- | --- | --- | --- |
| `@marxchou/dogeared-tokens` | `marxchou-dogeared-tokens-2.1.0.tgz` | 20,379 B | 69.3 kB | 8 | `6ea9410daa20b0eb…5986bc` |
| `@marxchou/dogeared-ui` | `marxchou-dogeared-ui-2.1.0.tgz` | 5,342 B | 15.2 kB | 11 | `a866afcf74e2d955…4c49d3` |
| `@marxchou/dogeared-og-image` | `marxchou-dogeared-og-image-2.1.0.tgz` | 10,852 B | 46.5 kB | 13 | `e190111c0c2995d5…e129f7` |

Sizes match the M4-6 report (20,379 / 5,342 / 10,852 B), showing stable `dist/` artifacts after M4-6.
**Reproducible packaging**: the second independent `npm pack` (`/tmp/dogeared-pack-run2/`) had **byte-identical sha256 values** across three packages → npm for tarball uses deterministic normalization, so repackaging the same commit produces no drift.

---

## 2. Execution steps (including actual elapsed time)

### run1 — two-step install (cold cache)

```bash
mkdir -p scratch/m4-5/consumer-run1 && cd $_ && npm init -y
npm install astro@^7.3.6      # 193 pkgs, 28.81s (cold cache), 0 vulnerabilities
npm install /tmp/dogeared-pack/marxchou-dogeared-{tokens,ui,og-image}-2.1.0.tgz
                              # +25 pkgs, 4.23s
npm run build                 # 6.41s（astro build）
```

### run2 — rerun `npm pack` → install again (verify reproducibility, card required item 5)

```bash
cd packages/{tokens,ui,og-image} && npm pack --pack-destination /tmp/dogeared-pack-run2
mkdir .../consumer-run2 && npm init -y
npm install astro@^7.3.6                     # 6.69s (npm cache warm)
npm install /tmp/dogeared-pack-run2/*.tgz    # 2.09s
npm run build                                # 9.75s
```

### run3 — install all in one command (closest to real consumers)

```bash
npm install astro@^7.3.6 <3 tgz>   # 217 pkgs, 7.32s, npm warn line count = 0
npm run build                      # 5.81s
```

### Install only three packages (verify peer astro is optional)

```bash
npm install <3 tgz>    # 3.74s
npm ls                 # exit 0; astro was not installed automatically
```

### Consume project content (minimal, but covering the common surface of the three packages)

- `src/styles/global.css` — do `@layer variables` + `@import "@marxchou/dogeared-tokens/variables.css"` / `tokens.css` in the order in the tokens README
- `src/pages/index.astro` — import `import { Badge, Button } from "@marxchou/dogeared-ui"` via barrel, render 3 Badge components (tip/success/warning) + 2 Button components (primary/secondary)
- `src/pages/og/[...og].png.ts` — `createOgImageRoute({ posts, site, theme })` + `getStaticPaths()`, prerender `/og/hello.png`
- `probe-resolve.mjs` — bare Node-side entrypoint resolution and route invocation probe (see §3.4)

---

## 3. Verification results

### 3.1 Build

| run | `astro build` | `/og/hello.png` Prerender | Artifacts |
| --- | --- | --- | --- |
| run1 | ✅ 6.41s | ✅ 4.01s | `index.html` 1,089 B · `_astro/index.DJmOVShS.css` 23,161 B · `og/hello.png` 48,269 B (76 KB total) |
| run2 | ✅ 9.75s | ✅ 7.23s | Same as above, sha256 **byte-for-byte identical** |
| run3 | ✅ 5.81s | ✅ 3.23s | Same as above, sha256 **byte-for-byte identical** |

Artifact sha256 values from three independent install + build runs match exactly:

```
index.html                 1fac43fc23e0a714075416ceddddcc9b523db9b3e6f7e3c40af8a07e4e765002
_astro/index.DJmOVShS.css  ad906cad9f32785f5b2ef9f95a4c3d9b71942551001f137a321e5f36ea283d7c
og/hello.png               96e6b0642dd1054831266584bf08df9f0b5f8745937ad83c03185b5bc28bc3f0
```

No warnings or warning-level logs during build; `og/hello.png` is a 1200×630 PNG (measured via `sips`), see §3.5 for visual review.

### 3.2 No private paths / no credential leaks

| Check | Scope | Results |
| --- | --- | --- |
| `/Users/chowcong` | `dist/**` + `node_modules/@marxchou/**` | **0 hits** |
| `dogeared-pack` (temp directory name) | Same as above | 0 hits |
| `file:` / `workspace:` in `package.json` within the package | 3 installed packages | **0 matches** (grep exit 1) |
| Absolute paths in tarball payload | 3 packages `tar -xO \| grep` | **0 hits** |
| Credential patterns (`ghp_`/`github_pat_`/`npm_…`/`sk-…`/`BEGIN … PRIVATE KEY`/`CF_PURGE_TOKEN`/`ark-`) | `dist/**` + `node_modules/@marxchou/**` | **0 hits** |
| tarball file list | three packages | Only `LICENSE/NOTICE/README/package.json` + `dist/**` + `src/**` + `*.css/*.json/scripts/build-tokens.mjs` for tokens, no `.env`/`.npmrc`/tests/local files |
| `zcblog-v2` string | Full scope | Only appears in `homepage`/`repository`/`bugs` of the three packages' `package.json`, as `https://github.com/Smart-Chou/zcblog-v2` public URLs, **not local paths** |

> Note: In the consuming project's own `package.json`, npm records the tarball dependency as `file:../../…/xxx.tgz`—this is the recording format for npm non-registry installs and is part of **consumer** metadata; the three packages' own metadata and any build artifacts contain no `file:`/`workspace:`/absolute paths.

### 3.3 peer dependencies

- `npm ls` (whole tree, run1/run3/run4) **exit 0**.
- In `npm ls --all`, all 25 `UNMET OPTIONAL DEPENDENCY` entries are **cross-platform optional binaries** for `@img/sharp-*` (on local x86_64, only `@img/sharp-darwin-x64` + `libvips-darwin-x64` are installed), **non-optional UNMET = 0**.
- run4 (without astro installed): `astro` was not auto-fetched, `npm ls` on the whole tree still exits 0 → the M4-6 change converting peer to optional holds in third-party scenarios.
- Reverse note: `npm ls astro` (named query) returns exit 1 in run4 and shows `└── (empty)`; this is npm's return code for "queried package not installed", not a missing peer.

### 3.4 Public surface of the three packages is usable in third-party projects

`probe-resolve.mjs` (executed with bare Node in the consuming directory):

```
resolve OK  @marxchou/dogeared-tokens            -> ./node_modules/@marxchou/dogeared-tokens/tokens.css
resolve OK  @marxchou/dogeared-tokens/tokens.css -> ./node_modules/@marxchou/dogeared-tokens/tokens.css
resolve OK  @marxchou/dogeared-tokens/variables.css -> …/variables.css
resolve OK  @marxchou/dogeared-tokens/tokens.json   -> …/tokens.json
resolve OK  @marxchou/dogeared-ui                -> ./node_modules/@marxchou/dogeared-ui/dist/index.js
resolve OK  @marxchou/dogeared-ui/Badge.astro    -> …/dist/Badge.astro
resolve OK  @marxchou/dogeared-ui/Button.astro   -> …/dist/Button.astro
resolve OK  @marxchou/dogeared-og-image          -> ./node_modules/@marxchou/dogeared-og-image/dist/index.js
og-image exports: createOgImageRoute
bare GET /og/bare -> 200 image/png 31895 bytes # Bare Node calls route factory directly, no Astro runtime needed
bare GET /og/nope -> 404 og-image: unknown article slug "nope"
ui bare import -> expected failure: ERR_UNKNOWN_FILE_EXTENSION
```

i.e., og-image works with **bare Node** (the M4-6 F1① benefit reproduces in third-party installs); ui requiring Astro/Vite compilation and guaranteed failure under bare Node is **documented and pinned by in-package tests**, not a tarball defect.
Astro side: `dist/index.html` includes 3 `class="badge …"` and 2 `class="btn …"`, CSS artifact 23,161 B contains **236 custom properties** and `var(--…)` references → the tokens layer and component styles are both bundled correctly, with no half-built state where "components render but variables don't load".

### 3.5 OG image content review (visual)

`vision` Review `dist/og/hello.png`: title 'Third-party clean install acceptance' has CJK characters individually legible, no tofu/missing glyphs; description has two lines; left gold line/short dash/upper-right decorative circle/bottom divider appear as designed; footer left `consumer.example.com`, right `Dogeared Consumer`. That is, the full chain font download (default CDN) → satori → sharp actually works end-to-end in a third-party project, not just a hollow 200.

### 3.6 Installation footprint

| Item | Value |
| --- | --- |
| The three packages themselves | tokens 84 KB / og-image 80 KB / ui 44 KB (`node_modules` measured) |
| transitive dependencies | satori 5.4 MB, sharp 1.0 MB (+ `@img/*` prebuilt binaries) |
| entire node_modules (including astro) | 185–186 MB / 217–219 pkgs |

---

## 4. warning list (recorded as-is)

| # | Source | Content | Impact |
| --- | --- | --- | --- |
| W1 | `npm audit` | **2 moderate**: `satori 0.0.27–0.33.4` improper SVG escaping (GHSA-wx4j-mvgx-mqwp), actually resolved to `satori@0.26.0`, **no fix available** within `^0.26.0` | See F1 |
| W2 | Build time | Each **fresh** consumer project's first build downloads `NotoSansSC-Regular.otf`(8.3 MB)+`Bold`(8.5 MB) to `<cwd>/.astro/fonts`; this time each of the 3 runs downloaded it once | See F3 |
| W3 | Install time (anomalous subprocess) | One install subprocess ran on **node 22.23.1**（ non-local default v26), with `EBADENGINE` appearing only for `astro@7.4.6`/`@astrojs/prism`/`@astrojs/telemetry` (requires `>=22.23.4`); **zero EBADENGINE for the three packages** | See F4 |
| W4 | Dependency specs | All three install runs showed `found 0 vulnerabilities` (during the astro install phase); after the three packages were installed, it became 2 moderate due to satori | Same as W1 |

---

## 5. Findings and recommendations (this card does not change package code, returns to respective release cards)

**F1 (P2, must be handled before the real release) · og-image's `satori` dependency pins consumers to a warned version**
`packages/og-image/package.json` declares `satori: "^0.26.0"`. Caret semantics for 0.x are equivalent to `>=0.26.0 <0.27.0`, so third-party projects **only** ever install `0.26.0`; npm registry latest is `0.63.2`, and the affected range of GHSA-wx4j-mvgx-mqwp is `0.0.27–0.33.4` → no solution within the declared range; consumers see 2 moderate immediately after `npm install`.
Exposure: satori converts title/description to SVG; passing **externally controllable** text to og-image creates an injection surface. This site's titles are self-authored, so risk is low, but as a publicly released package, "install and immediately get 2 moderate" directly costs points.
Recommendation: open a separate card to raise the range to `>=0.33.5` (or latest 0.63.x), and **re-verify whether the three-path PNG output is still byte-for-byte identical** — upgrading satori may change layout, which affects M4-6's "three paths same sha" conclusion; it must be retested together in the release card.
Minimal repro:
```bash
mkdir -p /tmp/satori-audit && cd /tmp/satori-audit && npm init -y >/dev/null
npm i /tmp/dogeared-pack/marxchou-dogeared-og-image-2.1.0.tgz
npm audit          # satori 0.0.27-0.33.4, 2 moderate
npm ls satori      # satori@0.26.0
```

**F2 (P3) · `"private": true` kept as-is inside the tarball**
The `package.json` inside the tarball still carries `private: true`. Tarball installs are unaffected (npm only blocks publish), but this means: before the three packages flip, no "install from registry" path exists; the `npm install @<scope>/dogeared-*` line in the README is currently just forward-looking copy (the README itself says so). Not a defect, but the release card must keep the flip and README in sync.

**F3 (P3) · every new project re-downloads 16.8 MB of fonts**
Font cache is at `<消费项目>/.astro/fonts` and not shared across projects; each of the three runs downloads once (the 3.2–7.2 s og prerender gap mainly comes from here); offline/restricted networks must pass `fonts` explicitly (otherwise **throw** by design rather than silently end up without fonts). Recommend adding a one-line tip in README/release notes: "Cache `.astro/fonts` in CI or bundle a small font subset" (maps to M4-6 F6).

**F4 (P3) · `engines: >=22` is broader than astro's own requirement**
Three packages `engines.node >=22`, but `astro@7.4.6` requires `>=22.23.4`. Installing all three packages on node 22.23.1 gives zero warnings; installing astro reports `EBADENGINE` (tested in W3). Consumers will conflate the two warnings; suggest writing README Requirements as `Node >= 22.23.4（Astro 侧要求；三包自身只需 >=22）`.

**F5 (P3, reusing M4-6 F5) · tarball ships both `src/` and `dist/`**
ui unpacks to 15.2 kB / 11 files, with one component copy each in `src` and `dist`; og-image's 13 files are likewise duplicated; tokens also ships 25.5 kB of `build-tokens.mjs` + bin. Readability traded for size; accept as-is, record only.

**F6 (P3) · Consumer `package.json` writes `file:../../…` relative spec**
After tarball install npm records relative `file:` spec from consumer directory. If consumer moves project or commits to repo, this path breaks. Suggest external docs give "place tgz inside project then `npm i ./xxx.tgz`" approach (or wait for real publish).

---

## 6. Acceptance comparison

- [x] Empty project install + build passes: three independent installs (stepped cold cache / re-pack then install / single command), three `astro build` all green, artifact sha256 identical
- [x] No private path/credential leaks: `/Users/chowcong`, `zcblog-v2` (only public GitHub URLs), `file:`/`workspace:`, credential patterns all 0 hits (§3.2)
- [x] Report includes command, version, duration, warnings: §2 / §3 / §4
- [x] No publish, no prod changes: registry read-only throughout; no publish; no touch site code or deploy
- [x] Clear conclusion PASS/FAIL: **PASS** (with 1 P2 dependency warning F1, with minimal repro)

## 7. Not done / boundary self-verification

- No `npm publish`, no dist-tag created, no registry changes (three packages still `private: true`, `/tmp` contains only local tarballs)
- Did not modify `packages/**` source; only ran `npm pack` in package directory (`prepack`-rebuilt `dist/` is `.gitignore:2 dist/`-overridden artifact), repo `git status --porcelain` still **0 lines** after execution
- No commit / push (git boundary: zcblog repo read-only)
- No real CI runner verification (this card only does local third-party install); `npm ci`/lockfile paths not covered (tarball scenario uses `npm install` as reference)
