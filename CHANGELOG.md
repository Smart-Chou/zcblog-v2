# Change Log

Version changes for this repo `@marxchou/zcblog` (theme `dogeared`, `private: true`, **not published to npm**).
Format follows [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/), version numbers follow [SemVer](https://semver.org/lang/zh-CN/): changes within `minor` are non-breaking; breaking changes are released only with `minor` (§3.5).

See [`docs/upgrade.md`](docs/upgrade.md) for upgrade steps; see [`docs/overlay-contract.md`](docs/overlay-contract.md) for T/O/X contracts.

---

## [Unreleased]

(M4: Public release npm / Changesets, `🔧` six components de-configuraged, sub-path deployment, 12 ✅ primitive migrations, all not started.)

### Added (M5 · Consumer maintenance surface)

- `docs/npm-consumer.md` adds `2.1.x → next minor` upgrade steps (§5), three rollback methods (§6),
  Node 22/24 × macOS/Linux consumer matrix (§7); version number refreshed to `2.1.2`.
- `scripts/release/consumer-probe.mjs` (single-cell lifecycle probe: install → upgrade → minor preview → pin rollback → lockfile rollback,
  each step `astro build` + artifact assertion), `scripts/release/prepare-next-minor-fixture.mjs` (local next minor
  preview tarball), `scripts/release/verify-consumer-matrix.mjs` (matrix summary, `--docker=true` runs Linux cell);
  corresponding to `pnpm verify:consumer-matrix` / `pnpm fixture:next-minor`.
- The release status line for `packages/{tokens,og-image}/README.md` changed to read version from registry (eliminating README version drift).

---

## [2.1.0] — 2026-11-05 · Dual-repo productization (M3)

The theme transforms from "a buildable site" to "an installable, overridable, upgradable theme." **Site-side upgrades to this version require no changes to overlay files** (O side 0 changes, see `node scripts/gates/verify-theme-readiness.mjs P3`).

### Added

- **pnpm workspace + three internal packages** (`private: true`, not published):
  - `packages/tokens` — Design token source of truth `tokens.json` → artifacts `tokens.css` (byte-by-byte validation) + primitives/palette `variables.css` + `build-tokens.mjs` (with `--check`). Zero runtime dependencies.
  - `packages/ui` — Zero-dependency primitives: `Badge` (M3-3a), `Button` (M3-3b). Other primitives remain in M4.
  - `packages/og-image` — `createOgImageRoute(options)` route factory: outputs 1200×630 PNGs; article lists/site identity/palette/fonts are all injected by the theme side, with 0 package-internal `~/` references.
- **Package assembly contract and gates**: `site.manifest.json` (T/O/X three path types sole source of truth), `scripts/gates/verify-overlay.mjs` (O0–O7), `scripts/gates/verify-package-boundary.mjs` (W0 + B1–B4), `docs/package-boundary.md`, `docs/overlay-contract.md`.
- **Upgrade tool** `scripts/theme-sync.mjs`: `--dry-run` / `--apply` / `--list theme|overlay|exclude`; categorized by checklist, O-side and unclassified changes exit 1.
- **Assembler** `scripts/create-site.mjs` + demo site `apps/demo` (overlay field integrity validation and gate share the same criteria).
- **Three-target deployment matrix**: `scripts/deploy-matrix.sh` (GH Pages / Cloudflare Pages / Vercel, each injecting `SITE_URL` build + artifact assertion), `scripts/gates/verify-deploy-artifacts.mjs`, `public/_redirects`, `.github/workflows/deploy-matrix.yml`, `docs/deploy-matrix.md`.
- **Exit gates** `scripts/gates/verify-theme-readiness.mjs` (P1 installable / P2 configurable / P3 upgradable / P7 quality / P10 customer zero) and `pnpm gates:readiness`.
- **This document** `docs/upgrade.md`: upgrade flow, timing metrics, drill reproduction, known limitations, and troubleshooting.

### Changed

- `tokens.json` / `tokens.css` migrated to `packages/tokens/`; `variables.css` moved into the package from `src/styles/`, `src/styles/global.css` changed to `@import url(../../packages/tokens/variables.css)`.
- `Badge.astro` / `Button.astro` migrated to `packages/ui/src/`; site side retains same-named **symbolic links** (`src/components/UI/Badge.astro` → `packages/ui/src/Badge.astro`), so page import paths remain unchanged.
- `src/integrations/og-image*.ts` downgraded to a thin adaptation layer: assembles options (articles, site identity, theme color, font) then attaches `/og/[...og].png`.
- `check-tokens.mjs` changed to read source of truth and artifacts from `packages/tokens` (criteria unchanged, still 10/10).
- `vercel.json` explicitly declares `buildCommand` / `outputDirectory`, no longer relying on platform auto-detection.
- `theme-template/` downgraded to "example overlay baseline", replaced by `apps/demo` + `create-site.mjs` taking over the one-way snapshot role of `snapshot-theme.mjs`.

### Breaking

> For **theme consumers** (projects directly referencing internal paths). This repo's site and new demo sites are unaffected (symbolic links + adaptation layer).

- Direct references to `src/styles/variables.css` changed to `packages/tokens/variables.css`.
- Change the path referencing component implementations to `packages/ui/src/<Primitive>.astro`.
- `packages/*` version and root `package.json` are **lockstep** (three packages + root bump minor together, `verify-package-boundary` W0 mandatory); internal references must use `workspace:*` exclusively; self-referencing ranges like `^2.x` are not accepted.

### Known limitations

- Only supports **root path** deployment: `import.meta.env.BASE_URL` referenced 0 times, `href="/…"` hard-coded 46 times (re-test on 2026-11-05), sub-path deployment will inevitably result in 404.
- GitHub Pages does not support 301 redirects or custom headers; `/tag/:tag → /tags/:tag/` can only be handled via meta-refresh stub.
- `CHANGELOG.md` and `site.manifest.json` belong to the O side: across version intervals, they trigger `overlay_changed>0` which causes `theme-sync` rejection. Release actions require a separate commit (`docs/upgrade.md` §7.3).
- A clean clone contains no articles (`src/content/article/` is gitignored), so the build runs in an empty state, producing 110 pages with exit code 0.
- OG image fonts default to network loading; offline environments must explicitly pass `fonts`.

### Verification

```bash
pnpm gates:all                                # 14 cross-cutting gates (PR-level)
node scripts/gates/verify-theme-readiness.mjs --all   # Five exit criteria P1–P3/P7/P10
bash scripts/deploy-matrix.sh                 # Three-target matrix (GH Pages / Cloudflare / Vercel)
```

---

## [2.0.0] — 2026-11-05 · Baseline

The site/theme same-tree state at the end of M2 serves as the upgrade starting point for M3. Tag `v2.0.0` lands on M3-5 (`theme-sync` requires a reproducible classification baseline), thus it **includes** the package skeletons from M3-1...M3-5: the interval from `v2.0.0` to `v2.1.0` is M3-6...M3-8.

Content: Astro 7 site (476 HTML files, 95 routes, zh/en bilingual), `/design/` component & atom documentation site, 14 gate scripts, 24 Playwright specs + 144 visual baselines, OG image generation, Pagefind search, Waline comments, PWA.

Known debt (not addressed in 2.1.0): `list` class JS gzip p95 margin is 0.0KB (R-44); `🔧` six components still read `~/config`; `⛔` five components permanently retain theme dependencies.
