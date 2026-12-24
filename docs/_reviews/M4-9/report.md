# M4-9 · og-image satori dependency alert zero-out (GHSA-wx4j-mvgx-mqwp)

- **Verdict: PASS (with 1 PO decision point)** — After raising `satori` from `^0.26.0` to `^0.63.2`, the P2 alert in M4-5 (improper SVG escaping, on the render path we **actually execute**) is gone; but `npm audit` **cannot reach 0 moderate**: satori hard-pins `fflate@0.7.3`, whose `GHSA-px8p-9vwx-vf98` sits outside the affected range across satori's entire release history — no package-side fix. Provided and verified a one-line `overrides` consumer-side fix (0 vulnerabilities, byte-identical output images); whether to accept "documented + consumer override" requires a PO decision (§6).
- Executed: blog-platform / 2026-11-06 03:40–04:10 (+08:00)
- Baseline: repo HEAD `54a1d54` (after M4-4), working tree **not clean** — `scripts/release/*`, `docs/release.md`, and `docs/_reviews/M4-10/` carry uncommitted changes from other tasks (see §7 boundary). This task only modifies `packages/og-image/**` and `docs/_reviews/M4-9/**`, and per requirements also modifies the root `package.json` as a deviation (§5).
- No publish, no change to `private`, no commit/push, no deploy.

---

## 1. What changed

| File | Changes | Description |
| --- | --- | --- |
| `packages/og-image/package.json` | `satori: "^0.26.0"` → `"^0.63.2"` | 0.x caret only allows the patch digit, so the **lower bound is the version consumers receive**; `0.33.5` is the first version outside the GHSA range — go straight to the latest `0.63.2` |
| `packages/og-image/src/route.ts` | Root `style` adds `boxSizing: "border-box"` (+ 4 lines of explanatory comments) | **Real regression from the upgrade**: satori ≥0.27 switches the root box model to the CSS default `content-box`; `width/height:100%` stretches the 1200×630 canvas to **1382×758** (1200+padding 176+border 6 / 630+padding 128), clipping the footer line and bottom-right decorative dot off the canvas (§3.2 evidence). An explicit `border-box` is a **no-op** on 0.26 (§4.1 byte-level proof) |
| `packages/og-image/test/smoke.test.mjs` | `GOLDEN` re-baselined: `49,283 / 8e6c490e…` → `49,574 / 6b9d8762…`; test names and failure messages drop the "same as M4-3" wording; comments spell out how to measure when the version changes | The upgrade necessarily changes the PNG, so the golden must be re-baselined accordingly; also record the "don't just tweak the numbers" requirement in comments |
| `packages/og-image/README.md` | Added `## Dependency and audit notes` | Consumer-facing: why the lower bound is 0.63.2, box-sizing behavior differences, residual fflate alert + one-line override recipe |
| **deviation** root `package.json` | `satori: "^0.26.0"` → `"^0.63.2"` | The site shares the same exposure surface (`src/integrations/og-image-route.ts` imports `packages/og-image/src` directly; satori resolves from the root node_modules). Not changing the root → the site keeps the old version while the package needs the new one, pnpm will install two copies of satori |
| **deviation** `pnpm-lock.yaml` | Recomputed along with the root `package.json` (`pnpm install --lockfile-only`): satori 0.26.0→0.63.2, +`fflate@0.7.3`, +`harfbuzzjs@0.10.0`, −`yoga-layout@3.2.1` | Only 19+/13- lines touched, no other drift; skipping the update would turn `--frozen-lockfile`'s CI red immediately |

See §5 for `npm audit`'s measured results in a clean consumer **for the versioned dependency surface**.

---

## 2. Version choice: why not `^0.33.5`

| Candidate | Alerts | Layout | Result |
| --- | --- | --- | --- |
| `^0.26.0` (current) | GHSA-wx4j-mvgx-mqwp（0.0.27–0.33.4，**no fix available**） | Baseline | The alert lands on the path we **actually use** (title/summary escaped before entering the SVG); M4-5 rates it P2 |
| `^0.33.5` (alert lower bound) | That alert disappears; the fflate alert takes over | Measured layout is **identical to 0.26** (§4.2 bandwidth matches exactly; decorative dots/dividers are present) | Optional as a "minimal change," but 0.x caret would permanently pin consumers to 0.33.x, leaving the typography engine/parser 30 minor versions behind |
| `^0.63.2`（registry latest） | Same as above (fflate residue) | Layout is consistent, but **default box model has changed**; requires a one-line fix in `boxSizing` (§3.2) | **Adopted**: Latest parser + full security fixes; the only behavioral difference has been identified and fixed |

Across all satori `≥0.33.5` versions (0.33.5 / 0.34 / 0.40 / 0.45 / 0.50 / 0.55 / 0.58 / 0.60 / 0.61 / 0.62 / 0.63.0 / 0.63.2), `fflate` is hard-coded in all `0.7.3` dependencies, and `harfbuzzjs` is all `0.10.0`—meaning **no satori version can clear both warnings simultaneously**.

---

## 3. Regression analysis process (why boxSizing is mandatory)

### 3.1 Symptoms

After bumping the range to 0.63.2 (without code changes), the same fixture output dropped from 48,269 B to **42,289 B**, with two elements visibly missing:

- The entire footer row (divider + domain + site name) disappeared;
- The decorative circle at the top right (280 px) disappeared.

### 3.2 Root Cause: Default box model for the root node changed

Qualitative analysis via the output SVG root rectangle:

```console
# satori 0.63.2, box-sizing undeclared
<rect x="0" y="0" width="1376" height="758" ...> ← Canvas stretched to 1382×758
# Calculation: 1200 + (88+88) padding + 6 borderLeft = 1382; 630 + (72+56) = 758

# satori 0.63.2 + boxSizing:"border-box"
<rect x="0" y="0" width="1194" height="630" ...> ← Back to canvas size (1194 = 1200-6 border)
```

The footer relies on `flexGrow:1` to stretch to the bottom; once the container height becomes 758, it is pushed off-canvas and clipped; the decorative circle `top:-60/right:-60` suffers the same fate. This is **not** a regression in absolute positioning: the four `top/right/bottom/left` implementations produce character-for-character identical SVGs in both 0.26 and 0.63.2 (verified by `abs.mjs` probe, with all 5 color dot positions matching).

### 3.3 Side Effects

The desc changed from two lines to one due to the same root cause: content width shifted from 1194 to 1206 (1382-176), causing the Latin abstract to fit on a single line. Fixing box-sizing restores both line count and bandwidth to original values.

---

## 4. PNG Consistency Conclusion (the most critical acceptance item)

Method: **Using the same fixture, same font files (the two Noto Sans SC files from `.astro/fonts`), and the same sharp `0.35.5`**, varying only the `satori` version. The baseline was generated using "new code + satori 0.26.0," which was first proven equal to the old golden M4-5/M4-6 (`8e6c490e…` / `96e6b064…`); thus, any differences are 100% attributable to satori.

### 4.1 New code is a no-op on 0.26 (safe for rollback/coexistence)

| fixture | Old code + 0.26.0 (M4-5/M4-6 golden) | New code + 0.26.0 | Conclusion |
| --- | --- | --- | --- |
| Package test fixed input (M4-3) | 49,283 B / `8e6c490e…` | 49,283 B / `8e6c490e…` | **Byte-for-byte identical** |
| hello（M4-5 fixture） | 48,269 B / `96e6b064…` | 48,269 B / `96e6b064…` | **Byte-for-byte identical** |

→ `boxSizing: "border-box"` changes no pixels in 0.26: the site still runs 0.26 during processing, and this code change does not alter its rendering.

### 4.2 Three-version satori side-by-side comparison (same fixture)

| fixture | 0.26.0 | 0.33.5 | 0.63.2 (final state) |
| --- | --- | --- | --- |
| hello | 48,269 / `96e6b064…` | 48,280 / `f280f3e7…` | **48,283 / `55867f8b…`** |
| cjk-long (18-char truncation) | 49,910 / `e201004c…` | 49,924 / `ebe8e9c7…` | **50,293 / `b4aab448…`** |
| latin (97-char title) | 59,723 / `c5472cc4…` | 59,643 / `06c8aa75…` | **59,869 / `09e87acc…`** |

**Conclusion: PNGs are no longer byte-for-byte identical** (M4-6's "three paths same sha256 8e6c490e..." no longer holds for 0.63.2; in-package golden has been re-baselined to `6b9d8762…` / 49,574 B). Difference characteristics below (not "just still green"):

**① Zero layout change (structural evidence)**: per-row non-background pixel bands (ignoring left 6 px vertical strip) are **identical across all three fixtures**:

```console
# Package test fixed inputs
0.26.0: [y0-219 px69365] [y244-270 px7872] [y523 px1018 divider] [y554-581 px2048 footer]
0.63.2: [y0-219 px69544] [y244-270 px7864] [y523 px1018 divider] [y554-581 px2066 footer]
# hello fixture: both versions identical [y0-219 68945][y245-270 6941][y282-302 431][y523 1018][y554-581 ~2170/2200]
```

Title baseline, emphasis underline (y208-211 / x94-193, 396 px), separator line (y523, 1018 px wide), footer baseline (y554-581), bottom-right gold decorative dots (y574-579 / x1104-1111, 42 px) **positions and pixel counts fully match**; line-break positions, truncation positions unchanged.

**② Differences only in glyph advance subpixel drift**:

| fixture | Diff pixels | Proportion | Max channel diff | Diff bounding box |
| --- | --- | --- | --- | --- |
| hello | 10,125 | 1.34 % | 135 | x279-1111 / y245-573 (summary + footer) |
| cjk-long | 4,200 | 0.56 % | 86 | x940-1111 / y96-573 (decorative rounded edge + footer) |
| latin | 35,951 | 4.76 % | 227 | x158-1111 / y97-573 |
| Package test fixed inputs | 5,591 | 0.74 % | 227 | x189-1110 / y124-573 |

Quantifiable drift: Latin summary line 'width' from 974 px to 967 px (106 chars cumulative −7 px ≈ −0.066 px/char), Latin long summary 951→947 px; **origin unchanged** (x=94/96), line breaks unchanged. hello's CJK title area (y0-219) **pixel-identical** in both versions (69,945/68,945 counts match), meaning CJK glyphs themselves were not redrawn.

**③ No CJK tofu**: 1200×630, visual review of old/new versions (`artifacts/og-*-satori-0.26.0.png` and `0.63.2.png`) — 9 Chinese chars, full-width colon, Latin, ellipsis all fully formed, no boxes, no missing strokes, no font fallback.

**④ Site real-palette gradient paths** (`linear-gradient(135deg,#0d1117 0%,#161b22 40%,#0f1419 100%)`): 5 sample points (4 background, 1 title) colors **fully identical** (`#151a21`/`#11161c`/`#141920`/`#f0f0f0`); 51,347 px differ across canvas, but 45,816 px differ by only 1–2 levels (gradient dithering redistributed), max diff 44 (gradient band edge), avg diff 2.65 — visually indistinguishable. **Gradients were not rendered as solid colors or inverted**.

**⑤ All three render paths still byte-for-byte identical** (re-tested with final tarball, see §5.2): bare Node / Astro prerender / esbuild bundle → all three fixtures same sha.

---

## 5. Clean consumer acceptance (final tarball, artifact after `packages/og-image` applied README)

Environment: macOS 15.7.7 x86_64 · **node v26.0.0 / npm 11.12.1**（ and M4-5 same toolchain) · registry `https://registry.npmjs.org/`

### 5.1 Post-install health check

```console
$ mkdir consumer && cd $_ && npm init -y && npm i /…/pack-final/marxchou-dogeared-og-image-2.1.0.tgz
added 32 packages in 6s
$ npm ls satori sharp
consumer-cfinal@0.0.0
└─┬ @marxchou/dogeared-og-image@2.1.0
  ├── satori@0.63.2 ← No longer pinned to 0.26.0 by 0.x caret
  └── sharp@0.35.5
```

### 5.2 `npm audit`: alert changed from 'exploitable on render path' to 'unreachable transitive dependency'

```console
$ npm audit
# npm audit report

fflate  0.7.0 - 0.7.4
Severity: moderate
fflate unzipSync can enter an infinite loop when parsing malformed ZIP64 archives
https://github.com/advisories/GHSA-px8p-9vwx-vf98
No fix available
node_modules/fflate
  satori  >=0.33.0
  Depends on vulnerable versions of fflate
    @marxchou/dogeared-og-image
    Depends on vulnerable versions of satori

3 moderate severity vulnerabilities
```

- **GHSA-wx4j-mvgx-mqwp disappeared** (`satori 0.0.27 - 0.33.4` no longer appears).
- The remaining 3 moderate alerts are **the same fflate warning** surfaced at three dependency levels (fflate / satori / this package) via npm counted separately, not three distinct issues.
- Reachability: satori 0.63.2 only pulls in `inflateSync` from fflate (`import{inflateSync as wd}from"fflate"`, used for WOFF-**1** table decompression); the warning targets `unzipSync` (malformed ZIP64). Our entry passes OTF/WOFF-2 fonts, so `unzipSync` is **unreachable** on the entire render path.
- `No fix available` is upstream: satori pins `fflate` exactly at `0.7.3`, unchanged from 0.33.5 to 0.63.2 (§2), so the package cannot resolve by widening the range.

### 5.3 One-line override → **0 vulnerabilities**, output unchanged

```console
$ cat package.json
{ "overrides": { "fflate": "^0.7.5" } }
$ npm i /…/pack-final/marxchou-dogeared-og-image-2.1.0.tgz
$ npm ls satori fflate
└─┬ @marxchou/dogeared-og-image@2.1.0
  └─┬ satori@0.63.2
    ├─┬ @shuding/opentype.js@1.4.0-beta.0
    │ └── fflate@0.7.5 deduped
    └── fflate@0.7.5 overridden
$ npm audit
found 0 vulnerabilities
```

The consumer's output is **byte-for-byte identical** without override: `55867f8b…` / `b4aab448…` / `09e87acc…` (three fixtures). Recipe added to package README.

### 5.4 Three render paths (final tarballs, all satori 0.63.2)

| Path | hello | cjk-long | latin |
| --- | --- | --- | --- |
| Bare Node (no astro, direct `createOgImageRoute` call) | 200 / 48,283 B / `55867f8b…` | 200 / 50,293 / `b4aab448…` | 200 / 59,869 / `09e87acc…` |
| Astro prerender (`astro build` → `dist/og/*.png`, Astro 7.4.1, fonts from CDN at 16.8 MB) | 48,283 / `55867f8b…` | 50,293 / `b4aab448…` | 59,869 / `09e87acc…` |
| Direct call after esbuild single-file bundle | 48,283 / `55867f8b…` | 50,293 / `b4aab448…` | 59,869 / `09e87acc…` |

All three paths **byte-for-byte identical** (`cmp`/sha match), and PNGs are all `1200 x 630, 8-bit/color RGBA`.
Incidental finding: same bundle is **907,684 B** on satori 0.26 vs **2,239,330 B** on 0.63.2 (+1.33 MB, new satori inlines layout WASM as base64). No impact on Astro prerender/Node SSR, but adds 1.3 MB for consumers bundling routes into Workers/single-file; worth a README note (logged in §6 TODO).

### 5.5 In-package smoke (`dist/` artifact, real fonts)

```console
$ node --test packages/og-image/test/smoke.test.mjs
✔ route: 1200x630 PNG, byte-identical to fixed-input golden (M4-9 re-baselined) (272 ms)
ℹ tests 10 · pass 10 · fail 0
```

---

## 6. Three package size changes

Same toolchain (node v26.0.0 / npm 11.12.1, `npm pack`) vs M4-5 baseline 20,379 / 5,342 / 10,852 B:

| Package | M4-5 baseline | This run | Δ | Description |
| --- | --- | --- | --- | --- |
| `@marxchou/dogeared-tokens` | 20,379 B | **20,379 B** | 0 | Unchanged (repack verified same byte count) |
| `@marxchou/dogeared-ui` | 5,342 B | **5,342 B** | 0 | Unchanged |
| `@marxchou/dogeared-og-image` | 10,852 B | **11,829 B** | **+977 B（+9.0 %）** | File count still 13; unpacked 46.5 kB → 48.8 kB |

`og-image`'s +977 B fully accountable (per-file after unpack):

```
./README.md: 4135 → 5466 (+1331 new Dependency and audit notes)
./dist/route.js 13804 → 14290 +486 box-sizing comment + one property
./src/route.ts 15537 → 16043 +506 same (source)
Other 10 files +0
```

**Collection methodology note**: npm pack gzip container varies with node/zlib version—same unpacked content yields 11,290 B under node 22.23.1 but **11,829 B** under node 26.0.0（= M4-5 (baseline toolchain). Therefore size comparisons must use the same toolchain; cross-node version size comparison yields "phantom ~150 B difference" illusion (verified both packages' 13 unpacked files have identical sha256).

---

## 7. Other verification & boundaries

| Check | Results |
| --- | --- |
| Site `tsc --noEmit` (`pnpm type-check`, satori already upgraded to 0.63.2 in root node_modules) | **exit 0** |
| Site real build `pnpm build:ci` (node v26.0.0) | **exit 0**, 474 pages / 50.08 s; `dist/og/` **85 PNGs, all `1200 x 630 RGBA`**; 2 `astro-expressive-code` plantuml highlight WARNs in the log, unrelated to this change |
| `pnpm gates:all` | **exit 0**，`RESULT PASS classified=1084 unclassified=0 theme=714 overlay=299 exclude=71 plan_baseline=998 delta=+86`（9/9） |
| `node scripts/release/preflight.mjs --mode=publish` | PASS 30 / FAIL 3 / WARN 0 / INFO 2 / SKIP 1 → all FAILs are **expected**: `P1 tokens private:true`, `P1 og-image private:true`, `P5 publish-plan 为空`. **No new FAIL/WARN at the dependency level** (P3/P3b/P3c/P4b/P4c all PASS, pack manifest 13 files / 11,829 B) |
| `private` slot | All three packages still `private: true` (not flipped) |
| publish / dist-tag / deploy | Not done; registry was read-only throughout |
| git | No commit / no push |

**Boundary deviations (itemized above)**: root `package.json` (site dependency) and `pnpm-lock.yaml`. The latter is outside the card boundary, but leaving it unchanged would leave the lockfile inconsistent with `package.json` and make CI `--frozen-lockfile` fail outright — an inevitable knock-on effect of the root `package.json` change, hereby declared.

**Others' changes in the working tree**: `scripts/release/{lib,preflight,verify-changeset-loop,verify-guards}.mjs`, `docs/release.md`, `docs/_reviews/M4-10/` are uncommitted changes from a parallel task (M4-10); this preflight ran on a mixed tree — so figures like `publishSet` having only `tokens` + `og-image` (ui moved out) reflect the working tree at that time and are not criteria for this task.

---

## 8. Pending PO decision (items that cannot be silently waived)

**Problem**: card acceptance requires "clean consumer `npm audit` shows 0 moderate for this package". Given the premise that `og-image` must depend on satori, this is **structurally unachievable** on the package side — every satori version ≥0.33.5 pins `fflate@0.7.3` exactly, and `GHSA-px8p-9vwx-vf98` covers `<0.7.5`. Only two options to choose from below:

| Option | Results | Cost | Recommendation |
| --- | --- | --- | --- |
| **A. Keep `^0.63.2` + document residual warnings + one consumer line `overrides` (implemented this time)** | Natural install: 3 moderate (actually 1 unreachable fflate warning); with the override: **0 vulnerabilities**, generated images byte-for-byte identical | First consumers after release will see 1 moderate and must read the README to learn how to clear it; PO must accept "warning present but unreachable" | **Recommended**: the genuinely exploitable GHSA-wx4j-mvgx-mqwp is eliminated; the residual warning's attack surface (`unzipSync` + malformed ZIP64) is unreachable on our path |
| B. Revert `^0.26.0` and document the risk | Consumers see 2 moderate, one of which sits on a **genuinely executed escape path**, with no patch available within the range | Leaves the exploitable surface in the release artifact and conflicts with M4-5's P2 verdict | Not recommended |

If PO picks A, two small items should also be decided (not done unilaterally this time; both outside the boundary):

1. In the repo, add `satori>fflate: "^0.7.5"` to `pnpm-workspace.yaml`'s `overrides` (similar entries such as `yaml`/`source-map-js` already exist), which also clears this warning for the site's own `pnpm audit`;
2. File issue/PR upstream in satori to raise `fflate` to `^0.7.5` (the only root-cause fix), and note in the README: "depending on satori adds +1.33 MB to the bundle".

---

## 9. Evidence list

`docs/_reviews/M4-9/artifacts/`

| File | Content |
| --- | --- |
| `og-pinned-satori-0.26.0.png` | Package test fixed input, old version: 49,283 B / `8e6c490e…` (= M4-3/M4-6 golden, reproducible) |
| `og-pinned-satori-0.63.2.png` | Same input, new version: 49,574 B / `6b9d8762…` |
| `og-pinned-diff-x4.png` | Difference between versions ×4 grayscale image (differences concentrated on glyph edges, no layout shift) |
| `og-hello-satori-0.26.0.png` / `og-hello-satori-0.63.2.png` | M4-5 consumer fixture old/new: 48,269 vs 48,283 B, footer/decorative circles/two-line summary all in place |
| `fixture/` | Minimal Astro consumer for three-path reuse (includes `README.md` documentation and 3 fixture slugs) |
| `evidence.json` | Machine-readable version of all commands, sha256, bandwidth, audit output, and size reconciliation |

Reproduction key: Image comparison must use fixed font files (the two Noto Sans SC in repo `.astro/fonts`) and `sharp` version; only changing satori version allows attribution.

---

## 10. PO decision: A+ (2026-11-06)

PO selects **A+**: Retain `satori@^0.63.2`, accept residual fflate warnings as "known, unreachable", and perform three additional tasks:

1. Add `satori>fflate: "^0.7.5"` to repo `pnpm-workspace.yaml` so the site's own dependency graph also clears this entry;
2. Complete npm / pnpm / in `packages/og-image/README.md` with three Yarn override recipes and CI hints;
3. Draft upstream `vercel/satori` issue requesting to bump `fflate` to `^0.7.5` (draft in
   `docs/_reviews/M4-9/upstream-satori-fflate-issue.md`); **PO decided not to submit**, keeping it for record-keeping.

Acceptance requirements: After repo `pnpm install --frozen-lockfile`, `pnpm audit` no longer reports fflate; three-path image
golden remains unchanged; `gates:all` stays PASS. The actual `npm publish` still awaits npm login/2FA.

Actual results (2026-11-06):

- `pnpm why fflate` → satori branch `0.7.5`, `@iconify/tools` branch remains `0.8.3` (not globally downgraded);
- `fflate` warnings in `pnpm audit --json`: **0** (other 29 warnings in repo are existing dependencies, outside this decision scope);
- `@marxchou/dogeared-og-image` 10/10 tests PASS, golden `6b9d8762…` unchanged;
- `build:ci` → 748 HTML；`verify-guards` 15/15；`gates:all` PASS（classified=1105，unclassified=0）；
- Tarball after README expansion: **12,410 B / 49,732 B unpacked / 13 files** (README 6,369 B; +581 B vs 11,829 B);
- Clean npm consumer test: `"overrides": { "satori": { "fflate": "^0.7.5" } }` → `npm ls` only
  `fflate@0.7.5`，`npm audit` total 0。
- Code commits: `6362314` (A+) + `e673d5b` (prettier fix evidence/smoke); CI `42162859124`, Perf `42162859037`, A11y `42162859043`, Deploy matrix `42162858990` all green; release workflow dry-run `42163759166` successful, publish job skipped.


