# Dogeared

Dogeared is a personal blog theme based on Astro 7, using native CSS and design tokens. It features built-in Pagefind search, PWA, a 10-locale UI dictionary (English is the default build locale), Markdown extensions, and optional support for comments, statistics, image hosting, and data scraping. The repository provides three releasable npm subpackages, along with overlay-based site assembly and theme upgrade tools.

Repo URL: <https://github.com/smart-chou/dogeared>

![Astro](https://img.shields.io/badge/Astro-7.x-BC52EE?logo=astro&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green.svg)
![Node](https://img.shields.io/badge/Node-22%2B-339933?logo=node.js&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-12-F69220?logo=pnpm&logoColor=white)
![i18n](https://img.shields.io/badge/i18n-10%20locales-blue)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="screenshots/home-dark.png">
    <img alt="Dogeared home" src="screenshots/home-light.png" width="760">
  </picture>
</p>

| Article Page (Callout Container)             | Code Blocks                          |
| ---------------------------------- | ------------------------------- |
| ![](screenshots/article-light.png) | ![](screenshots/code-light.png) |

| List Page                          | Search (Pagefind)                |
| ------------------------------- | ------------------------------- |
| ![](screenshots/blog-light.png) | ![](screenshots/search-light.png) |

## Features

- **Editorial Visuals**: Warm paper palette, serif headings, restrained typography; light and dark themes share the same semantic tokens.
- **Static Search**: Pagefind build-time index, no backend required.
- **Multilingual**: 10 UI locale dictionaries at `src/data/i18n/`; the default build serves English only, and `I18N_LOCALES` enables other locales (including template routes, language switcher and `hreflang` pairing).
- **Markdown Extensions**: Callout, Tabs, Image Grid, GitHub Card, Mermaid, PlantUML, KaTeX, MathJax, Chart.js, Markmap, Expressive Code blocks, Encrypted Content.
- **Optional Capabilities**: Waline / Twikoo comments, Umami analytics & popular posts, image-hosting thumbnails, friend-link applications, IndexNow push, donation page, announcement bar, site-wide watermark, post sharing, external link redirect.
- **PWA**: Installable, with static asset precaching and offline page fallback.
- **Data Pages**: Notes, Douban, Bangumi, Gallery, Friend Links, Projects, Skills, Devices, Games, Timeline, Music, Radio, Culture, Service Pages.
- **Design System**: Design contract, token system, component specs, and performance budget centralized in `docs/`.
- **Publishable Subpackages**: `@marxchou/dogeared-tokens`, `@marxchou/dogeared-ui`, `@marxchou/dogeared-og-image`.
- **Overlay Workflow**: The root repository T tree is the sole source of truth for theme source; `theme-template/` is the assembly overlay baseline, `apps/demo/` is the minimal example overlay, `create-site` handles assembly, and `theme-sync` handles upgrades.

## Environment Requirements

- Node.js 22+
- pnpm 12 (root `package.json` pinned `pnpm@12.10.1`)
- Optional: `corepack enable`

## Quick Start

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Dev server runs at <http://localhost:4321> by default. Build and preview:

```bash
pnpm build
pnpm preview
```

`pnpm build` runs content normalization, third-party CSS copy, optional data fetch, Astro build, and HTML minification in sequence. If data-source env vars are not configured, fetch scripts skip corresponding steps; in-repo placeholder data still allows build to complete. For deterministic builds that skip fetch, use:

```bash
pnpm build:ci
```

Root `src/config/`, `src/content/`, `src/data/`, `src/assets/`, `public/` are default site data. Edit these files directly to develop your own site; to isolate from theme upgrades, use the overlay workflow.

## Overlay & Upgrade

Repo uses three path categories to manage theme/site boundary:

| Class | Meaning | Upgrade behavior |
| --- | --- | --- |
| **T · theme** | Theme code, styles, routes, tooling, docs, and packages | Updated wholesale by `theme-sync --apply` |
| **O · overlay** | Site identity, content, data, assets, and platform config | Unchanged during upgrade |
| **X · exclude** | Build artifacts, cache, and archive files | Not involved in theme upgrade |

Classification source of truth is root `site.manifest.json`. The following tools share the same manifest and classifier:

- `scripts/gates/verify-overlay.mjs`: Checks that all tracked files belong exactly to T / O / X.
- `scripts/theme-sync.mjs`: Previews or applies theme upgrade, writes only to T paths.
- `scripts/create-site.mjs`: Assembles buildable site per `theme → baseline → shim → overlay` four layers.

`theme-template/` is the assembly overlay baseline distributed with the theme. It carries four placeholder `src/config/*` files, placeholder data/content/assets/public, and distribution docs, screenshots, and workflow templates. The T-layer files `src/config/index.ts`, `src/config/radio.ts`, `src/config/radio-flags.ts`, and `src/data/i18n/**` are supplied by the root repository and do not belong in the baseline. The baseline has no `package.json`. `apps/demo/` is the minimal example overlay. The root repository T tree remains the sole source of truth for theme source; drift from it is blocked by the theme-template drift gate test. Assemble and build a site with the example overlay:

```bash
node scripts/create-site.mjs --overlay apps/demo --out ../my-site --build
```

Other common parameters:

```bash
node scripts/create-site.mjs --check-overlay apps/demo
node scripts/create-site.mjs --overlay apps/demo --out ../my-site --build --install
node scripts/create-site.mjs --overlay apps/demo --out ../my-site --force
```

`--install` performs real `pnpm install --frozen-lockfile`; if omitted and `node_modules` exists in current repo, assembler reuses that dependency dir. `SITE_URL` env var can override `site.url` at build time for verifying deploy domain.

Theme Upgrade Preview:

```bash
node scripts/theme-sync.mjs --from <current-tag> --to <new-tag> --dry-run
node scripts/theme-sync.mjs --from <current-tag> --to <new-tag> --dry-run --overlay apps/demo
```

Apply Upgrade:

```bash
node scripts/theme-sync.mjs --from <current-tag> --to <new-tag> --apply
```

`overlay_changed` and `unclassified_changed` must be `0`. `--apply` only overwrites T paths; aborts on uncommitted changes. Full rules in [`docs/overlay-contract.md`](docs/overlay-contract.md) and [`docs/upgrade.md`](docs/upgrade.md).

## Configuration

| Path | Purpose |
| --- | --- |
| `src/config/site.ts` | Site title, description, domain, author, image hosting, page meta defaults |
| `src/config/feature.ts` | Language, pagination, code folding, comments, search, analytics, announcement, watermark, sharing, donation, external link redirect |
| `src/config/ui.ts` | Main nav, category entries, social links, friend-link / notes / donation page config, footer, sidebar |
| `src/config/services.ts` | Service page entries and contact info |
| `src/data/i18n/*.json` | UI copy dictionary covering 10 locales |
| `src/content/article/*.md` | Article content |
| `src/content/pages/*.md` | Standalone page content |
| `src/data/*.json` | Site data: friend links, gallery, Douban, Bangumi, notes, popular posts, stats, etc. |
| `src/data/entities/*.ts` | Entity data for projects, skills, devices, games, timeline, etc. |
| `src/data/adapters/*.ts` | Data adapter layer used by entities and pages |
| `src/assets/` | Images, icons, and QR codes processed by Astro |
| `public/` | Static assets and platform configs copied as-is |
| `src/content.config.ts` | Post and page content schema |

Both `src/config/site.ts` and the `site` blocks in i18n files contain the site title, subtitle, and description. Keep both in sync when modifying this information.

### Article frontmatter

Article schema is defined in `src/content.config.ts`. See [`rules/content-contract.md`](rules/content-contract.md) for fields, default values, normalization rules, and gate instructions. Minimum example:

```markdown
---
title: My First Post
description: What this post is about.
summary: One-sentence summary, shown on post cards and in RSS.
pubDate: 2026-01-01
tags:
    - Essay
---

Body starts here.
```

Chinese and English posts use the following naming:

- Chinese articles: `<slug>.md`, default route `/article/<slug>/`
- English articles: `<slug>-en.md`, frontmatter set to `lang: en`, route `/en/article/<slug>/`

English articles use the `-en.md` suffix. The Astro content layer strips the period from `.en.md` filenames, resulting in the route `<slug>en`.

## Optional Services

External capabilities are disabled by default. Configuration entry points are in `src/config/feature.ts`, `src/config/site.ts`, and `.env.example`.

| Capability | Configuration Methods |
| --- | --- |
| Waline / Twikoo Comments | `comments.provider` of `feature.ts` and corresponding service configuration |
| Umami Analytics | `umami.*` of `feature.ts`; build-time data is provided by `UMAMI_*` environment variables |
| Popular Posts | `popular.*` of `feature.ts`; data is generated by `scripts/fetch-popular.mjs` |
| Image Hosting Thumbnails | `imageService.transform.*` of `site.ts` |
| Friend link application | `friendsPage.friendLinkApplyUrl` of `ui.ts` |
| IndexNow / Baidu Push | Configure `INDEXNOW_KEY` / `BAIDU_TOKEN` in deployment environments; `pnpm seo:indexnow --all` is runnable locally |
| Donations, Announcements, Watermarks, Sharing | Corresponding switches in `feature.ts` |
| External Link Redirection | `redirect.*` of `feature.ts` and `domains` of `site.ts` |

The following environment variables are used for build-time data fetching; if unconfigured, they will be skipped:

| Environment Variables | Data |
| --- | --- |
| `BLINKO_API_URL` / `BLINKO_API_TOKEN` | Essays |
| `DOUBAN_USER_ID` | Douban |
| `BANGUMI_USER_ID` | Bangumi |
| `FOREVERBLOG_RSS_URL` | Friend links articles |
| `UMAMI_API_URL` / `UMAMI_WEBSITE_ID` / `UMAMI_USERNAME` / `UMAMI_PASSWORD` | Popular Posts |
| `UMAMI_SHARE_SLUG` | Footer site-wide stats |
| `ENCRYPTION_PASSWORD` | Encrypted posts |
| `BUILD_CONCURRENCY` | Build concurrency |

## Common Commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start dev server |
| `pnpm build` | Full build including optional data fetch |
| `pnpm build:ci` | Deterministic build skipping data fetch |
| `pnpm preview` | Preview `dist/` |
| `pnpm new-post` | Interactive new post creation |
| `pnpm type-check` | TypeScript check |
| `pnpm lint` | Prettier read-only check |
| `pnpm format` | Prettier write formatting |
| `pnpm test:unit` | Vitest unit tests |
| `pnpm test:e2e` | Playwright e2e tests, run `pnpm build` first |
| `pnpm gates:all` | Run 12 resident gates sequentially |
| `pnpm gates:overlay` | Separately verify T / O / X overlay contract |
| `pnpm test:visual:pages` | Page-level visual regression |
| `pnpm test:visual:states` | State-level visual regression |

`verify-overlay` uses `git ls-files` to get file list. After adding files, run `git add` first, then `pnpm gates:all`. `pnpm format` rewrites files; use `pnpm lint` for format check.

Visual baselines generated per platform. Public source does not include baseline screenshots under `e2e/__screenshots__/` by default; before first visual gate run, generate baselines on current platform per [`rules/visual-regression.md`](rules/visual-regression.md).

## Directory Structure

```text
.
├── .github/workflows/ # CI checks and GitHub Pages deploy
├── AGENTS.md # AI coding tool entry
├── CONTRIBUTING.md # Contribution guide
├── apps/demo/ # Minimal example overlay
├── docs/ # Design system, overlay, upgrade, release, deploy docs
├── e2e/ # Playwright tests
├── packages/ # tokens / ui / og-image three npm subpackages
├── public/ # Default site static assets
├── rules/ # Dev and gate hard rules
├── screenshots/ # README screenshots
├── scripts/ # Build, gate, assembly, upgrade, release scripts
├── src/
│ ├── components/ # Components
│ ├── config/ # Site config
│ ├── content/ # Posts and pages
│ ├── data/ # Data, dictionary, and entities
│ ├── integrations/ # Astro integrations
│ ├── layouts/ # Page layouts
│ ├── pages/ # Routes
│ ├── remark-plugin/ # Markdown transform
│ ├── rehype-plugin/ # HTML transform
│ ├── schemas/ # Data schemas
│ ├── scripts/ # Page runtime scripts
│ ├── styles/ # Global styles and token artifacts
│ ├── types/ # Type definitions
│ └── utils/ # Utility functions
├── theme-template/ # Overlay baseline (src/ and public/)
├── astro.config.mjs
├── package.json
├── pnpm-workspace.yaml
└── site.manifest.json # T / O / X classification checklist
```

## Documentation

### Design & Components

- [`docs/DESIGN.md`](docs/DESIGN.md): design contract, token system, component specs, prohibitions, and performance budget.
- [`rules/component-api.md`](rules/component-api.md): component props, API surface, and mapping to specs.
- [`rules/css-important.md`](rules/css-important.md): valid scenarios and admission rules for `!important`.
- [`docs/package-boundary.md`](docs/package-boundary.md): boundaries and dependency direction of three sub-packages.
- [`docs/npm-consumer.md`](docs/npm-consumer.md): consumes only npm subpackage integration approach.

### Content & Quality

- [`rules/content-contract.md`](rules/content-contract.md): frontmatter contract, normalization, and content gates.
- [`rules/project-rules.md`](rules/project-rules.md): tech stack constraints, layered structure, commit conventions, and commands.
- [`rules/ci-gates.md`](rules/ci-gates.md): criteria, failure meaning, and fix for each gate.
- [`rules/a11y.md`](rules/a11y.md): accessibility check requirements.
- [`rules/visual-regression.md`](rules/visual-regression.md): visual baseline platforms, thresholds, and update process.
- [`rules/pitfalls.md`](rules/pitfalls.md): known build, cache, and platform issues.
- [`docs/06-performance-budget.md`](docs/06-performance-budget.md): performance budget and ratchet conventions.

### Deploy & Release

- [`docs/overlay-contract.md`](docs/overlay-contract.md): T / O / X classification rules and upgrade semantics.
- [`docs/upgrade.md`](docs/upgrade.md): theme upgrade, rollback, and verification flow.
- [`docs/deploy-matrix.md`](docs/deploy-matrix.md): artifact adaptation for GitHub Pages / Cloudflare Pages / Vercel.
- [`docs/release.md`](docs/release.md): three npm subpackages lockstep release process.

## Deployment

Repo provides default GitHub Pages workflow `.github/workflows/deploy.yml`. On push to `main`, auto build and publish `dist/`; first use requires setting Source to GitHub Actions in repo Settings → Pages.

Other static hosts use the following build parameters:

```text
Build command: pnpm build
Output directory: dist
```

Before deploy, change `src/config/site.ts`'s `url` and `domains` to real domain. Cloudflare Pages and Vercel adaptation layer details at [`docs/deploy-matrix.md`](docs/deploy-matrix.md).

## Contributing

Before changes, read [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`rules/project-rules.md`](rules/project-rules.md). When modifying components or styles, also cross-check [`docs/DESIGN.md`](docs/DESIGN.md) and [`rules/component-api.md`](rules/component-api.md); when modifying content model, cross-check [`rules/content-contract.md`](rules/content-contract.md).

Before commit, run:

```bash
pnpm lint && pnpm type-check && pnpm test:unit && pnpm gates:all
```

After source changes, continue running `pnpm build:ci` and `node scripts/verify-build.mjs`. For pages or interactions, also run `pnpm build` and corresponding Playwright tests. Public CI in GitHub Actions runs same checks as local, plus builds `apps/demo` demo site.

For new files, run `git add` first.

Project tech stack constraints:

- CSS uses native CSS and design tokens; Tailwind not in deps or build chain.
- Interactive components use native JS/TS; Svelte not in stack.
- Colors use semantic tokens only; sizes use `--space-*`, `--text-*`, `--radius-*`, `--shadow-*`.
- Atom and molecule components stay 0 JS.
- User-visible copy goes into `src/data/i18n/*.json`.

## License

MIT License. License and third-party notices at [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE).
