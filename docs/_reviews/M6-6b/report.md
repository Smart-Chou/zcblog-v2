# M6-6b · 404 Linux baseline + 42 CI checks

- Card: `t_e1be0b1c` (blog2 board), parent card `t_c6001ca0` (M6-6a)
- Authorization: PO 2026-11-09 minimal vertical slice; source-file scope: 3 (6 Linux 404 baseline snapshots / `ci.yml` count / this report)
- Changes:
  - `e2e/__screenshots__/pages-linux/`: Added 6 `404-{light,dark}-{375,768,1280}.png` snapshots (36 → 42)
  - `.github/workflows/ci.yml`: visual job page-level count 36 → 42 (job name / comments / 2 occurrences of `grep` / 1 error message), other CI logic unchanged
- Untouched: `e2e/pages.visual.spec.ts`, `src/**`, `scripts/**`, `package.json`, `pnpm-lock.yaml`, `playwright.config.ts`, tokens, 36 snapshots in `e2e/__screenshots__/pages{,-linux}` other than 404
- Not pushed (per card, pending operator review)

## 1. Environment and sync

| Item | Value |
| --- | --- |
| Host | macOS 15.7.7 / Docker 29.9.2 |
| Mirror | `mcr.microsoft.com/playwright:v1.63.0-noble` (pinned to `@playwright/test` 1.63.0, same as CI `container.image`) |
| Build directory | `/tmp/m6-color-linux` (**not** the macOS screenshot directory), synced from the current repo via rsync: `rsync -a --delete --exclude .git/ --exclude node_modules/ --exclude .astro/ --exclude dist/ --exclude test-results/ --exclude playwright-report/ ./ /tmp/m6-color-linux/` |
| Dependency | `node_modules` inside the directory holds the linux-x64 dependencies already installed in the container (`@esbuild+linux-x64`, `@rollup+rollup-linux-x64-gnu`, `@img+sharp-linux-x64`), `pnpm-lock.yaml` matches repo `sha256 e04bd7bd…` exactly → no reinstall needed |
| Source commit | `4fee02c` + this card's workspace changes |

## 2. Generate Linux 404 baseline (with update, run 404 only)

```bash
cd /tmp/m6-color-linux
rm -f .astro/preview.json
docker run --rm --shm-size=2g -v "$PWD":/work -w /work \
  mcr.microsoft.com/playwright:v1.63.0-noble bash -lc \
  'corepack pnpm exec astro build && corepack pnpm run visual:build:pages && corepack pnpm exec playwright test e2e/pages.visual.spec.ts -g 404 --update-snapshots=all --reporter=line'
```

Output (verbatim tail):

```
[1/6] … › viewport 375 › light › 404-light-375
A snapshot doesn't exist at /work/e2e/__screenshots__/pages-linux/404-light-375.png, writing actual.
...
[6/6] … › viewport 1280 › dark › 404-dark-1280
A snapshot doesn't exist at /work/e2e/__screenshots__/pages-linux/404-dark-1280.png, writing actual.

  6 passed (18.1s)
```

Only 6 nonexistent files written, with no `Writing actual` hitting any image other than the 404 image.

## 3. Full pages.visual recheck (without update)

### 3.1 First pass (`--reporter=line`)

```
Running 42 tests using 1 worker

[1/42] … viewport 375 › light › home-light-375
...
[42/42] … viewport 1280 › dark › 404-dark-1280
  42 passed (1.5m)
```

### 3.2 Second pass (`--reporter=list`, identical to the CI `visual` job reporter)

CI's hard assertion is `grep -qE "^ +42 passed"`, so here I reran using CI's actual format and applied that grep directly:

```
  ✓  42 [chromium-linux-pages] › e2e/pages.visual.spec.ts:192:25 › page-level visual baseline › viewport 1280 › dark › 404-dark-1280 (1.6s)

  42 passed (1.5m)
```

```
$ grep -qE "^ +42 passed" /tmp/m6-color-linux-pages42.log && echo MATCH
MATCH
$ grep -cE "^ +42 passed" /tmp/m6-color-linux-pages42.log
1
```

Both runs: **42 passed**, `--retries=0`, no `--update-snapshots`. The 36 existing ones had zero drift: after both runs, the mtime of `/tmp/m6-color-linux/e2e/__screenshots__/pages-linux/404-*.png` remained the generation time (02:43:0x), and the file was not rewritten by the verification run; the 6 PNGs matched the in-repo copies `sha256` one by one. The full Linux run showed no differences other than 404s.

## 4. Baseline dimensions (Linux vs macOS)

`sips -g pixelWidth -g pixelHeight` (Linux generated from the image above, macOS taken from M6-6a):

| File | Linux | macOS |
| --- | --- | --- |
| `404-light-375.png` / `404-dark-375.png` | 375 × 1897 | 375 × 1896 |
| `404-light-768.png` / `404-dark-768.png` | 768 × 1860 | 768 × 1858 |
| `404-light-1280.png` / `404-dark-1280.png` | 1280 × 1675 | 1280 × 1673 |

The 1–2 px height delta comes from differing font metrics between the two platforms; the two visual baseline sets are not compared with each other (`playwright.config.ts` selects the directory by platform; Linux `maxDiffPixels: 0`).

Visual spot check: `vision` assessment of `pages-linux/404-light-1280.png` → header (search/menu/language/theme), `HTTP 404 · 信号丢失` pill, 404 number, title 'Page Not Found', dual CTAs, terminal troubleshooting block, three ROUTE signpost cards, broken-link telemetry reporting, footer stats and ICP filing line all render cleanly; no blank areas, no clipping, not an accidental capture of the home/post page.

## 5. CI changes and line numbers

Only modify the visual job, `pages 36` → `pages 42`:

| Content | Old line | New line |
| --- | --- | --- |
| job section header comment `页面级 36 张` | 114 | 114 (→ 42 cards) |
| `name: visual (atoms 72 + pages 36 · linux baselines)` | 125 | 125（→ pages 42） |
| item count note `6 页 × 3 视口 × 2 主题 = 36` | 177 | 177 (→ 7 pages... = 42, split into two lines) |
| `name: Visual regression · pages 36 (pass 1/2)` | 178 | 179 |
| `grep -qE "^ +36 passed"` (pass 1) | 184 | 185 |
| error copy `不是 36（6 页 × …）` | 185 | 186 (→ not 42 (7 pages ×...)) |
| `name: Visual regression · pages 36 (pass 2/2 · stability)` | 190 | 191 |
| `grep -qE "^ +36 passed"` (2nd pass) | 196 | 197 |

Everything after line 179 shifted down by 1 line because the item-count comment was split from one line into two lines.

Adjacent 36 (unchanged): docs a11y `docs 12 slug × 3 组 = 36` (line 155) and `grep "^ +48 passed"` (line 166/167) belong to another suite; keep as-is.

### Acceptance grep

```
$ grep -RIn "36 passed\|pages 36\|6 pages x 3" .github/workflows/ci.yml
(no output, exit 1)

$ grep -n "42" .github/workflows/ci.yml
114: # ---- Visual gate: /design/atoms 72 shots + page-level 42 pixel baselines (Linux)----
125:        name: visual (atoms 72 + pages 42 · linux baselines)
177: # M5-11 / V-0 establish 6 pages; M6-6a add /404/ → 7 pages × 3 viewports × 2 themes = 42.
179:            - name: Visual regression · pages 42 (pass 1/2)
185:                  if ! grep -qE "^ +42 passed" "$RUNNER_TEMP/pages-visual-1.log"; then
186: echo "::error::Page-level visual baseline case count is not 42 (7 pages × 2 themes × 3 viewports)"
191:            - name: Visual regression · pages 42 (pass 2/2 · stability)
197:                  if ! grep -qE "^ +42 passed" "$RUNNER_TEMP/pages-visual-2.log"; then

$ corepack pnpm exec prettier --check .github/workflows/ci.yml
All matched files use Prettier code style!
```

## 6. Conclusion and remaining items

- Linux-side 404 baseline filled in from the official image (6 cards); full `pages.visual` reported **42 passed** in both Linux runs, with no drift beyond 404. CI's `grep "^ +42 passed"` was verified to match real `--reporter=list` output. All three authorized changes in this card are closed out; ready for CI on main.
- Remaining (**outside this card's authorization**, unchanged): docs still say "6 pages / 36" — `README.md:303` (`pnpm test:visual:pages` description), `README.md:312/314` (page-level matrix and page list), `playwright.config.ts:21` (`3 viewports = 36 page-level baselines per platform`), `docs/DESIGN.md:2284` (E4 row). These are descriptive text and do not affect gate execution; recommend updating alongside M6-6c/docs card.
- Not pushed: push after operator review.
