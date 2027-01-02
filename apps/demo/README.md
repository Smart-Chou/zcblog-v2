# apps/demo — Minimal example overlay

This is the **example site overlay** for the `Dogeared` theme: it holds only site identity (configuration), content, data, and
Cloudflare Pages site-layer files, containing no theme code (components, styles, pages, utilities are all in the theme).

Assemble + Build (when running `--install` directly, the assembler detects `pnpm` → `corepack pnpm` automatically, so manual `corepack enable` is unnecessary):

```bash
node scripts/create-site.mjs --overlay apps/demo --out /tmp/zcd --build
# → RESULT PASS out=/tmp/zcd html=<n>... (dist contains at least 8 HTML files)
```

`--install` performs real `pnpm install --frozen-lockfile` to verify that consumers are not relying on symlinks:

```bash
node scripts/create-site.mjs --overlay apps/demo --out /tmp/zcd --build --install
```

Actual test (2026-11-06): `--build --install` → `RESULT PASS html=118`, taking ~16–38s, with 9 overlay files.

Validate overlay fields only (do not assemble):

```bash
node scripts/create-site.mjs --check-overlay apps/demo
# Equivalent gate: node scripts/gates/verify-overlay.mjs → O7 "Example overlay fields complete (1 file)"
```

## Files here

| File | Purpose | When upgrading the theme |
| --- | --- | --- |
| `src/config/site.ts` | Site title / domain / author / ICP filing | **Do not touch** (O) |
| `src/config/feature.ts` | Toggles for comments, analytics, search, notices, sharing, etc. | **Do not touch** (O) |
| `src/config/ui.ts` | Navigation, social links, footer, sidebar | **Do not touch** (O) |
| `src/config/services.ts` | Service page content and contact info | **Do not touch** (O) |
| `src/content/article/hello-world.md` | The single example article (with all frontmatter v4 required fields populated) | **Do not touch** (O) |
| `src/data/typewriter.json` | Homepage typewriter copy (overrides baseline placeholder values) | **Do not touch** (O) |
| `src/data/entities/projects.ts` | Example project data, overriding the theme author's built-in projects | **Do not touch** (O) |
| `public/_headers` | CF Pages cache headers (`/assets` / `/_astro` / `/icons.svg` long-cache, HTML origin fetch) | **Do not touch** (O) |
| `public/_redirects` | 4 CF Pages `/tag/:tag` → `/tags/:tag/` 301 redirects | **Do not touch** (O) |

Contract: `site.manifest.json` assigns `apps/demo/**` to O (`docs/overlay-contract.md`).
`scripts/theme-sync.mjs --apply` writes only to T paths and never touches this area.

## How the assembler uses these 9 files

`scripts/create-site.mjs` overrides from bottom to top across four layers, with later writes winning:

1. `theme` — Files classified as T in `site.manifest.json` (components / pages / styles / utilities / `packages/**` / scripts)
2. `baseline` — Placeholder overlay baseline for `theme-template/{src,public}` (4 config files, legal pages, 10 placeholder JSONs, default assets)
3. `shim` — `src/data/{adapters,entities}/**` (theme pages import directly; missing them causes build failure)
4. `overlay` — **This directory**: 4 config files + 1 article + 2 data files (typewriter / projects) + 2 Pages site-layer files (`_headers` / `_redirects`) override the three layers above

Therefore, this directory only needs **deltas**, not copies of existing placeholder files from the theme.

The assembly result is **additive but not subtractive**: overlays can override baseline files with the same name, but cannot delete baseline files.
The example site ultimately consists of 2 articles — the baseline `getting-started.md` (Theme Onboarding Guide) + the overlay's
`hello-world.md`, totaling 118 HTML files; to keep only one, place a file with the same name in the overlay to override it.

## Add your own site

1. Copy this directory to `apps/<your-site>` (`cp -r apps/demo apps/mysite`)
2. Modify the **values** of the 4 config files (do not change `interface`, otherwise O7 in `verify-overlay` will report missing exports)
3. Replace `src/content/article/`, `src/data/*.json`, and `src/data/entities/projects.ts`
4. `node scripts/create-site.mjs --overlay apps/<your-site> --out /tmp/mysite --build`

## Deploy to Cloudflare Pages preview (leave production untouched)

Public preview of `apps/demo`: <https://demo.zcblog-v2.pages.dev> (CF Pages branch `demo`; not the production domain).

```bash
SITE_URL="https://demo.zcblog-v2.pages.dev" \
  node scripts/create-site.mjs --overlay apps/demo --out /tmp/demo --build --install
node scripts/gates/verify-deploy-artifacts.mjs /tmp/demo/dist \
  --target cloudflare --expect-site "https://demo.zcblog-v2.pages.dev"
node scripts/check-personalization.mjs --mode=dist --dir=/tmp/demo/dist
node scripts/check-personalization.mjs --mode=dist --dir=apps/demo
npx wrangler pages deploy /tmp/demo/dist --project-name zcblog-v2 --branch demo --commit-dirty=true
```

The four items above correspond one-to-one with the build jobs in `.github/workflows/demo.yml` (same command, same criteria),
so local green equals CI green — this is exactly what R-50's "local and CI consistency" means. The first two assertions validate the artifact contract,
The third line scans the site identity string in the artifacts, and the fourth line scans the overlay source directory (README is included, so the identity string cannot appear in the description text).

Note that `SITE_URL` must be exactly the same as the branch alias, otherwise the canonical / sitemap will point back to `demo.example.com`.
Deploy only the `demo` branch; do not touch the `zcblog-v2.pages.dev` production branch and the official site.

The CI entry point is `.github/workflows/demo.yml`: automatic assembly + build + identity scan on main; configured with
repository secret `CF_PAGES_TOKEN` (Cloudflare API Token, Account → Cloudflare Pages → Edit)
to deploy to the `demo` branch; if not configured, the build will still pass, and deploy will explicitly warn and skip.
This secret was configured on 2026-11-06; dispatch run `42204813058` has completed the real deployment,
alias remains <https://demo.zcblog-v2.pages.dev> (deployment `6ca30ded`).

## Known Limitations

- **Site identity string cleared (re-tested M5-7b)**: Author nickname / nickname abbreviation / personal domain in `--build --install` artifacts
  Hit **0** times (criterion `node scripts/check-personalization.mjs --mode=dist --dir=<dist|overlay>`,
  same command as CI); `/projects/` has been overwritten by `src/data/entities/projects.ts` in the overlay,
  404 reads line `ping` of `site.url`, and the example value in the design document page has been changed to Demo Author / example.com.
  The line npm scope of published packages still appears in the artifacts (`@marxchou/dogeared-*`, all lowercase), all are package name links,
  not site identity—the dist mode counts these hits separately and does not flag them as errors.
- **`src/data/i18n/**` list cleared to T**: The current example does not match the author identity string; when adding i18n copy, it still needs to be reviewed.
- **Overlay config shape follows root theme config**: The placeholder config shape in `theme-template/src/config/*` is determined by root `src/config/*` (`comments` / `twikoo` / `talksPage` / `donatePage`, etc.).
  When a new theme configuration export is added, update the root config and run the theme-template drift gate test. The gate catches drift across the baseline and example overlay, so manual synchronization of `theme-template` and `apps/demo` is unnecessary.
