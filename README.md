# Dogeared

> A publishable Astro blog theme: native CSS + design tokens, M3E components, 10 locales, 64 atoms,
> Standalone documentation site, and `create-site` assembler. `marxchou.com` is the first customer, not the only one.

**What it is** - A publishable **Astro blog theme** (theme name Dogeared, package name `@marxchou/dogeared-*`): native CSS + design tokens, no Tailwind, no frontend framework components, with `create-site` assembler and a standalone documentation site.
**Who it's for** - Those who want to self-host a content-focused blog without being tied down by a second design system; and developers who want to see "how a theme is productized": governance rules, gates, and pixel baselines are all in the repository.
**Current Status** - Production site <https://zcblog-v2.pages.dev> is running (Cloudflare Pages), three packages have been published to npm, **issues and PRs are welcome** (see [Contributing](#contributing)).

## Consumer Entrypoint

```bash
git clone https://github.com/Smart-Chou/zcblog-v2.git dogeared
cd dogeared
corepack enable
pnpm install --frozen-lockfile

# Use apps/demo as the minimal overlay baseline, output to a separate directory
SITE_URL="https://your-site.example.com" \
  node scripts/create-site.mjs --overlay apps/demo --out ../my-site --build --install
```

For a real site, copy an overlay and replace `src/config/{site,feature,ui,services}.ts`, content, and data;
`apps/demo` is just an example, not your site identity. Overlays are not overwritten when upgrading the theme.

- Theme assembly/overlay contract: `docs/overlay-contract.md`
- Consumes only npm package: `docs/npm-consumer.md` (integrates §1–§4, upgrades §5, rolls back §6, Node 22/24 × macOS/Linux matrix §7)
- Upgrades and versions: `docs/upgrade.md`
- Demo site deployment: `apps/demo/README.md` (live preview <https://demo.zcblog-v2.pages.dev>)
- External consumer acceptance log: `docs/_reviews/M5-2/report.md`
- npm `latest`（2026-11-06): `@marxchou/dogeared-tokens@2.1.2`, `@marxchou/dogeared-og-image@2.1.2`, `@marxchou/dogeared-ui@2.1.2` (all three guarantees are public)

## Reference site: Marx's Blog

[marxchou.com](https://marxchou.com) — A personal blog site built with Astro, supporting articles, tags, archives, photo albums, anime tracking, essays, friend links, Douban books/movies/TV, donations, and more.

## Features

- **Responsive Design** — Adapts to various device sizes, custom CSS variable system
- **Dark/Light Mode** — CSS custom properties + `prefers-color-scheme` media query + manual switching
- **Article Management** — Supports Markdown and MDX formats, including reading time, word count, and adjacent article navigation
- **Tag System** — Article tag classification and aggregation pages
- **Archive Page** — Displays all articles chronologically
- **Markdown Extensions** — Mermaid diagrams, PlantUML, KaTeX mathematical formulas, Chart.js, Markmap mind maps, Reveal.js slides, GitHub cards, custom prompts (Asides), tabs, image grids, content encryption
- **Code Highlighting** — Expressive Code, supports line numbers, code folding, copy button, language identifier
- **Search Functionality** — Pagefind index during build, client-side full-text search
- **SEO Optimization** — Automatically generates Sitemap (multilingual), OG/Twitter/JSON-LD Meta tags, and robots.txt; automatically pushes new/updated articles to search engines after deployment (IndexNow: Bing / Yandex / Seznam / Naver / Yep)
- **RSS Feed** — Independent Chinese and English feed sources (also provides Atom and JSON Feed), including reading time and word count
- **Popular Posts** — Homepage "Recent Popular" list: based on Umami access data from the last 30 days, automatically synced daily during the build phase
- **OG Images** — Automatically generates social sharing cards at build time using Satori + Sharp
- **Multilingual** — Bilingual Chinese and English: double-layer isolation of interface and content; English articles are published under `<slug>-en.md` (`lang: en`) with automatic routing for `/en/article/<slug>/`. Translations cross-reference hreflang, and the language switcher directly links to corresponding versions. Chinese and English lists, archives, tags, related posts, and feeds are completely isolated.
- **Comments System** — Self-hosted Waline comments, supporting emoji reactions and search
- **Site Analytics** — Self-hosted Umami statistical analysis
- **Footer Counter** — Umami site-wide view counter: synchronized during build + real-time reconciliation upon access (public Share link, no account required)
- **Article Sharing** — One-click sharing to WeChat (QR code scan) / Weibo / QQ Zone / Douban / X / Telegram / Facebook / Reddit; mobile supports system share; no third-party scripts, QR codes generated at build time
- **PWA** — Service Worker offline caching, automatic updates, installable as a desktop app
- **Gallery Feature** — Fancybox lightbox gallery display
- **Anime Tracking** — Anime tracking record display (Bangumi data source)
- **Douban Books & Movies** — Display of Douban Reading/Watched/Want-to-Read items
- **Essays** — Blinko essay display
- **Friend Links** — Friend links and friend link article aggregation (Foreverblog RSS); supports GitHub Issue form for self-service application and automatic review/merge
- **Donation Feature** — Alipay / WeChat Pay / PayPal
- **External Link Redirection** — External links pass through a confirmation page to prevent users from leaving without awareness
- **Notice Board** — Configurable top notice (supports localStorage persistent dismissal)
- **Watermark** — Optional page watermark
- **Reading Progress Bar** — Sticky top progress bar, CSS scroll-driven animation
- **Back to Top** — Back to top button on article pages
- **CJK Typography Optimization** — Pangu automatically adds spaces between Chinese and Western characters
- **Self-hosted Fonts** — DM Sans / DM Serif Display locally hosted, no third-party font requests
- **Image CDN** — Body images hosted on Cloudflare R2 (s3.marxchou.com) for edge caching acceleration; thumbnail images/gallery images output on-demand thumbnails via Cloudflare Image Transformations
- **View Transitions** — Astro view transition animations

## Tech Stack

| Category | Technology |
| ---- | ---- |
| **Framework** | Astro 7.x (Static Site Generation, Vite 7) |
| **CSS** | Native CSS + design tokens (no Tailwind) |
| **Language** | TypeScript (strict mode) |
| **Content** | MDX + Remark/Rehype plugin pipeline |
| **Icons** | Astro Icon（Iconify JSON: Logos / MingCute / Tabler） |
| **Code Highlighting** | Expressive Code (line numbers + collapsible region plugin) |
| **Comments** | Waline (self-hosted) |
| **Search** | Pagefind (build-time indexing) |
| **Analytics** | Umami (self-hosted) |
| **PWA** | vite-plugin-pwa (Service Worker + runtime caching) |
| **OG Images** | Satori + Sharp |
| **Math Formulas** | KaTeX（rehype-katex + remark-math） |
| **Typography** | Pangu (automatic spacing between Chinese and Western characters) |
| **Lightbox** | Fancybox UI |
| **Performance** | Partytown (offloading third-party scripts to Web Workers) |
| **View Transitions** | astro-vtbot |
| **Deployment** | Cloudflare Pages (demo/preview) · GitHub Pages / Vercel (optional targets) |
| **CI/CD** | GitHub Actions |
| **Unit Tests** | Vitest |
| **E2E Tests** | Playwright |
| **Formatting** | Prettier + prettier-plugin-astro |
| **Version Control** | standard-version |
| **Package Management** | pnpm (mandatory) |

## Directory Structure

```text
/
├── .github/workflows/ # CI & deploy workflows
├──.claude/ # AI assist config & design specs (DESIGN.md, PRODUCT.md)
├── public/ # Static assets (favicon, logo, article images, fonts, etc.)
├── scripts/ # Build / data fetch scripts
│ ├── fetch-talks.mjs # Pull notes from Blinko API
│ ├── fetch-douban.mjs # Pull book/movie/game from Douban
│ ├── fetch-friends.mjs # Pull friend links from Foreverblog RSS
│ ├── fetch-bangumi.mjs # Pull anime data from Bangumi/MAL
│ ├── generate-icons.js # Generate PWA icons
│ ├── verify-data.mjs # Pre-build validation of fetched data
│ ├── link-check.mjs # Dead link check
│ ├── new-post.sh # Create new post script
│ └── lib/ # Shared utility functions
├── src/
│ ├── assets/ # Source assets (fonts, QR codes, cover images)
│ ├── components/ # Astro components
│ │ ├── Article/ # Article components (PostCard, Toc, Breadcrumb, PostMeta, PostShare, etc.)
│ │ ├── Bangumi/ # Anime tracking UI
│ │ ├── BaseHead/ # SEO Head component
│ │ ├── Douban/ # Douban book/movie/game
│ │ ├── Gallery/ # Gallery component (Fancybox lightbox)
│ │ ├── Icons/ # Custom icons
│ │ ├── Index/ # Home components (Hero, RecentArticles, etc.)
│ │ ├── Layout/ # Layout components (Header, Footer, Nav, etc.)
│ │ ├── Pages/ # Standalone page components (HomeContent, ArchiveContent, etc.)
│ │ └── UI/ # Common UI (Author, Donate, WalineComment, Notice, Watermark, etc.)
│ ├── config/ # Centralized configuration
│ │ ├── index.ts # Unified export
│ │ ├── site.ts # Site metadata, author, image hosting, page config
│ │ ├── feature.ts # Feature flags (comments, search, analytics, donation, watermark, notice bar, share)
│ │ └── ui.ts # Navigation, social links, footer config
│ ├── content/ # Astro content collections
│ │ ├── article/ # Articles Markdown/MDX (local dev copy, currently 87)
│ │ └── pages/ # Standalone pages (cookies, copyright, privacy-policy)
│ ├── content.config.ts # Content collections Zod schema definition
│ ├── data/ # JSON data sources
│ │ ├── albums.json # Album data
│ │ ├── bangumi.json # Bangumi tracking data
│ │ ├── douban.json # Douban book/movie/music data
│ │ ├── friends.json # Friend links list
│ │ ├── friends-articles.json # Friend links article aggregation
│ │ ├── talks.json # Notes (Blinko)
│ │ ├── donators.json # Donors list
│ │ ├── typewriter.json # Typewriter effect text
│ │ └── i18n/ # i18n translations (zh.json, en.json)
│ ├── integrations/ # Custom Astro integrations
│ │ ├── redirect.ts # External link redirect integration
│ │ ├── pagefind.ts # Pagefind search index integration
│ │ ├── og-image.ts # OG image generation integration
│ │ └── og-image-route.ts # OG image route handler
│ ├── layouts/ # Page layouts
│ │ ├── BaseLayout.astro # Base HTML structure (Header, Footer, Notice)
│ │ ├── MarkdownLayout.astro # Article layout (ToC, related content, comments, donation)
│ │ └── PostLayout.astro # Lightweight article wrapper
│ ├── pages/ # Astro route pages
│ │ ├── index.astro # Home page
│ │ ├── 404.astro # 404 page
│ │ ├── 500.astro # 500 page
│ │ ├── robots.txt.ts # Dynamic robots.txt
│ │ ├── rss.xml.ts # RSS feed
│ │ ├── redirect.astro # External link redirect intermediate page
│ │ ├── [...custom].astro # Standalone page wildcard route
│ │ ├── article/ # Article detail page
│ │ ├── blog/ # Paginated blog list
│ │ ├── tags/ # Tags page
│ │ ├── archives/ # Archives page
│ │ ├── albums/ # Albums page
│ │ ├── bangumi/ # Bangumi page
│ │ ├── talks/ # Notes page
│ │ ├── friends/ # Friends page
│ │ ├── donate/ # Donate page
│ │ ├── douban/ # Douban page
│ │ └── en/ # English mirror pages
│ ├── remark-plugin/ # Custom Remark/Rehype plugins
│ │ ├── remark-align.ts # Content alignment
│ │ ├── remark-asides.ts # Custom admonitions
│ │ ├── remark-code-blocks.ts # Code block enhancements
│ │ ├── remark-encrypted.ts # Content encryption (remark stage)
│ │ ├── remark-github-card.ts # GitHub repo cards
│ │ ├── remark-image-grid.ts # Image grid layout
│ │ ├── remark-include.ts # File inclusion
│ │ ├── remark-inline-syntax.ts # Inline syntax extensions
│ │ ├── remark-tabs.ts # Tabs component
│ │ └── rehype-encrypted.ts # Content encryption (rehype stage, AES-256-GCM)
│ ├── schemas/ # Zod data validation schemas
│ ├── scripts/ # Client-side TypeScript/JavaScript
│ │ ├── chart-renderer.ts # Chart.js rendering
│ │ ├── markmap-renderer.ts # Markmap mind map rendering
│ │ ├── reveal-renderer.ts # Reveal.js slides rendering
│ │ ├── fancybox-*.ts # Fancybox lightbox handling
│ │ ├── search-template.js # Pagefind search template
│ │ ├── tabs.ts # tabs interaction
│ │ ├── share.ts # share interaction (WeChat popup / copy link / system share)
│ │ ├── heatmap.ts # heatmap
│ │ └── redirect-handler.ts # redirect handling
│ ├── styles/ # CSS styles (~22 files)
│ │ ├── variables.css # design tokens (fonts, colors, spacing, shadows)
│ │ ├── fonts.css # self-hosted fonts (DM Sans / DM Serif Display)
│ │ ├── global.css # global styles entry
│ │ ├── base.css # base styles
│   │   ├── reset.css          # CSS Reset
│ │ ├── typography.css # typography styles
│ │ ├── components.css # component styles
│ │ ├── home.css # home page styles
│ │ ├── toc.css # TOC styles
│ │ ├── markdown-extend.css # article extension styles (mermaid/plantuml/chart etc.)
│ │ ├── remark-aside.css # callout dual-theme styles
│ │ └──... # other overlay/extension styles
│ ├── types/ # TypeScript type definitions
│ └── utils/ # utility functions (23 files)
│ ├── article-stats.ts # post stats
│ ├── adjacent-posts.ts # adjacent posts
│ ├── date-utils.ts # date handling
│ ├── git-date.ts # Git date
│ ├── image-utils.ts # image handling
│ ├── i18n.ts # i18n
│ ├── encrypt.ts # encryption/decryption
│ ├── fancybox.ts # Fancybox initialization
│ └── post-meta/ # metadata such as reading time
├── e2e/ # Playwright E2E tests
│ ├── smoke.spec.ts # smoke test
│ ├── navigation.spec.ts # navigation test
│ ├── theme.spec.ts # theme toggle test
│ ├── i18n.spec.ts # i18n test
│ ├── article.spec.ts # article page test
│ ├── search.spec.ts # search feature test
│ └── interactions.spec.ts # interaction tests
├── astro.config.mjs # Astro framework configuration
├── content.config.ts # Content collection schema
├── package.json # Project dependencies and scripts
├── tsconfig.json # TypeScript configuration
├── vitest.config.ts # Vitest unit test configuration
├── playwright.config.ts # Playwright E2E test configuration
├── vercel.json # Vercel deployment configuration
├──.prettierrc.mjs # Prettier formatting configuration
├──.editorconfig # Editor configuration
└──.env.example # Environment variable example
```

## Project Structure Overview

The tree above answers "what files exist"; this section answers "if I want to modify X, which document should I read?". The README is from a consumer perspective; **the source of truth is `AGENTS.md` + `rules/` + `docs/`** – in case of conflicts, rely on them.

### Want to know where to look for X?

| I want to... | Look here |
| ---- | ---- |
| Modify visuals / color scheme / font size | [`docs/DESIGN.md`](docs/DESIGN.md) §3 Token System; [`rules/component-api.md`](rules/component-api.md) |
| Add a component | [`rules/component-api.md`](rules/component-api.md)；[`.agents/skills/zcblog-new-feature/SKILL.md`](.agents/skills/zcblog-new-feature/SKILL.md) |
| Modify an article | Private content repository `Smart-Chou/zcblog-articles` – **not this repo** (`src/content/article/` is only a build cache) |
| Add / modify frontmatter fields | [`rules/content-contract.md`](rules/content-contract.md); the contract itself is `src/content.config.ts` |
| Gate check failed | [`rules/ci-gates.md`](rules/ci-gates.md) (criteria for each script + whether it can be run locally only) |
| Modify deployment / switch platform | [`docs/deploy-matrix.md`](docs/deploy-matrix.md)；[`rules/ci-gates.md`](rules/ci-gates.md) |
| Modify visual baseline (screenshot regression) | [`rules/visual-regression.md`](rules/visual-regression.md) |
| Add / modify e2e tests | `e2e/*.spec.ts`; see also [`rules/visual-regression.md`](rules/visual-regression.md) for visual-related items |
| Modify data source fetching (essays / Douban / anime) | `scripts/fetch-*.mjs`; pitfalls at [`rules/pitfalls.md`](rules/pitfalls.md) |
| Publish npm package / update version number | [`docs/release.md`](docs/release.md)；`pnpm verify:versions` |
| Upgrade the theme to another site | [`docs/overlay-contract.md`](docs/overlay-contract.md)、[`docs/upgrade.md`](docs/upgrade.md) |
| Use AI tools to modify this repo | Read [`AGENTS.md`](AGENTS.md) first; task-oriented entry points are at [`.agents/skills/`](.agents/skills/README.md) |
| Pitfalls encountered | [`rules/pitfalls.md`](rules/pitfalls.md) (cache, false positives, platform differences) |

### Three layers of governance, read in this order

1. [`AGENTS.md`](AGENTS.md) – Master guide: mandatory rules, required reading list, verification commands. AI coding tools must read this before entering the repo.
2. [`rules/`](rules/) (8 articles) + [`docs/`](docs/) (8 articles) – Hard constraints and contract body: component hierarchy, tokens, content contracts, gates, visual baselines, deployment matrix.
3. [`.agents/skills/`](.agents/skills/README.md) (4 articles) – Task-oriented entry points (`zcblog-dev-workflow` / `zcblog-new-feature` / `zcblog-content-ops` / `zcblog-orchestration`), answering only "what to read and what commands to run for this task".
4. Governance documents are at [`docs/governance/`](docs/governance/) (decision log `decision-log.md`, append-only); the single source of truth for design contracts is [`docs/DESIGN.md`](docs/DESIGN.md).

### Dual repos + three sites, don't mix them up

- **This repo** `Smart-Chou/zcblog-v2`: Theme + site source code, auto-deployed via `push main`.
- **Content repo** `Smart-Chou/zcblog-articles` (private): Single source of truth for articles and images; pushes trigger a rebuild of this repo. You can still modify the theme without access to it, but you won't see articles locally.
- **Three sites**: Production <https://zcblog-v2.pages.dev>; Demo overlay <https://demo.zcblog-v2.pages.dev>; First client site <https://marxchou.com> (code frozen, reference only).

### Still can't find it?

- Search first: `rg "keyword" rules/ docs/ src/`; component counts only recognize [`docs/component-inventory.json`](docs/component-inventory.json), do not manually copy a second list into documentation.
- For scripts not listed in the directory tree, look for commands with the same name in `scripts` of `package.json`.

## Quick Start

```bash
# Install dependencies (pnpm only)
pnpm install

# Development mode (start dev server)
pnpm run dev

# Fetch external data + build production version
pnpm run build

# Preview build artifacts
pnpm run preview
```

> Environment requirements: Node.js 22+ (CI uses 22.x), pnpm (version locked in `packageManager` field as `pnpm@12`).

## Contributing

**This project welcomes issues and PRs** – reporting bugs, requesting features, modifying docs, or changing code all count as contributions. Article content is not in this repo (source of truth is private repo `zcblog-articles`), but the theme itself is open.

### Three ways to participate

| I want to... | Entry points |
| ---- | ---- |
| Report a bug | [Create Bug Report](https://github.com/Smart-Chou/zcblog-v2/issues/new?template=bug_report.yml) (`.github/ISSUE_TEMPLATE/bug_report.yml`), clearly describe reproduction steps, expected vs. actual results, Node and pnpm versions |
| Request a feature / propose design changes | [Create Feature Request](https://github.com/Smart-Chou/zcblog-v2/issues/new?template=feature_request.yml) (`.github/ISSUE_TEMPLATE/feature_request.yml`), first state "what problem to solve" and use cases |
| Modify code | Read [`CONTRIBUTING.md`](CONTRIBUTING.md) first, then follow the three steps below to get started |

### Open an issue for major changes

New features, design changes, token/component hierarchy modifications, adding dependencies – **open an issue to align direction first, then write code**. The repo's gates are strict (colors use semantic tokens only, unidirectional component hierarchy, JS/CSS budget, pixel-perfect baseline); misaligned implementations will likely require full rework during `pnpm gates:all`. Clearly stating the problem to solve in the issue is more useful than posting a 500-line diff directly.

### Shortest path to get started

```bash
corepack enable   # Only supports pnpm (package.json locks pnpm@12)
pnpm install
pnpm dev          # → http://localhost:4321
```

**No environment variables needed** to start the site: if `.env` does not exist, all external data fetches are skipped, and pages render normally. Two honest reminders:

- `src/content/article/` is a gitignored build cache, so it is **empty** in new clones; the dev server will emit a `[glob-loader] The base directory ... does not exist` warning, which is normal and indicates no content, not a failure.
- Sections like "Essays / Douban / Anime / Trending" read from **committed JSON snapshots** (`src/data/*.json`) in the repo, not real-time data.

Before committing, run at least this sequence (for new files, first `git add`; otherwise the overlay gate won't see untracked files):

```bash
pnpm lint && pnpm type-check && pnpm test:unit && pnpm gates:all
```

**Use `pnpm lint` (read-only), not `pnpm format`.** The latter is a `prettier -w .` that modifies the entire repo to its liking—your diff will be cluttered with dozens of unrelated files, making it impossible for reviewers to see what you actually changed. Only run `format` when you truly need to unify formatting, and review the `git diff` item by item afterward.

### Read before modifying:

| Documentation | When to read |
| ---- | ---- |
| [`AGENTS.md`](AGENTS.md) | When using AI coding tools (Claude Code / Codex / Cursor) to modify this repo—**have it read this first** |
| [`rules/`](rules/) | Hard constraints: component layering, tokens, content contracts, gates, visual baselines, known pitfalls |
| [`docs/DESIGN.md`](docs/DESIGN.md) | Visual source of truth: §3 tokens / §4 layering / §5 component specs / §6 prohibitions / §7 budget |

### What is not accepted

- Introducing Tailwind, Svelte, or any second design system (including utility classes, `@apply`, `@theme`)
- Committing `src/content/article/` or any article content—the source of truth is the private repo `zcblog-articles`
- Modifying the release pipeline of `.github/workflows/deploy.yml`, or adding `|| true` bypasses to gates
- Mixing formatting noise and unrelated reflows into feature PRs (one PR does one thing, see `CONTRIBUTING.md`)

## Available scripts

### Development

| Scripts | Description |
| ---- | ---- |
| `pnpm dev` | Start Astro dev server |
| `pnpm dev:clean` | Clear Vite cache then start dev server |
| `pnpm start` | Same as `pnpm dev` |
| `pnpm build` | Fetch external data + build production version |
| `pnpm preview` | Preview build artifacts |
| `pnpm type-check` | TypeScript type checking |
| `pnpm new-post` | Interactively create a new article |

### Data fetching

| Scripts | Description |
| ---- | ---- |
| `pnpm fetch:all` | Fetch all external data in parallel (talks + douban + friends + bangumi + icons) |
| `pnpm talks` | Fetch essay data from Blinko API |
| `pnpm douban` | Fetch book/movie/music data from Douban |
| `pnpm friends` | Fetch friend link articles from Foreverblog RSS |
| `pnpm bangumi` | Fetch anime tracking data from Bangumi/MAL |
| `pnpm icons` | Generate PWA icons |
| `pnpm fetch:verify` | Validate integrity of all fetched data |
| `pnpm links` | Check for broken links in articles |

### Code quality

| Scripts | Description |
| ---- | ---- |
| `pnpm format` | Prettier format all files |
| `pnpm format:check` | Check format compliance |
| `pnpm lint` | Lint code (equivalent to format:check) |

### Testing

| Scripts | Description |
| ---- | ---- |
| `pnpm test:unit` | Run Vitest unit tests |
| `pnpm test:unit:watch` | Run unit tests in watch mode |
| `pnpm test:e2e` | Run Playwright E2E tests |
| `pnpm test:e2e:ui` | Run E2E tests in UI mode |
| `pnpm visual:build:pages` | Build the `dist/` (page-level baseline only, see below) with fixed content |
| `pnpm test:visual:pages` | Run page-level visual baselines: 7 pages × 2 themes × 3 viewports = 42 snapshots |
| `pnpm visual:build:states` | Build empty/error states for `/projects/` `/devices/` `/skills/` into `.visual-states/` |
| `pnpm test:visual:states` | Run state-level visual baselines (3 pages × 2 states × 2 themes × 3 viewports = 36 snapshots) |

#### Visual Baselines (Screenshot Regression)

Two sets of pixel baselines, **platform-independent** (different font stacks make cross-platform comparison meaningless):

| Suite | Coverage | Baseline directory (macOS / Linux) | Threshold |
| ---- | ---- | ---- | ---- |
| `/design/atoms` | 12 atoms × 3 viewports × 2 themes = 72 | `e2e/__screenshots__/design-atoms{,‑linux}/` | macOS 1% / Linux 0 px |
| Page-level (V-0) | 7 pages × 3 viewports (375/768/1280) × 2 themes = 42 | `e2e/__screenshots__/pages{,‑linux}/` | macOS 0.1% / Linux 0 px |
| State-level (§7.2) | 3 pages × 2 states (empty/error) × 3 viewports × 2 themes = 36 | `e2e/__screenshots__/pages-states{,‑linux}/` | macOS 0.1% / Linux 0 px |

The 7 pages covered at the page level: `/`, `/article/beszel-server-monitoring-guide/`, `/archives/`, `/albums/`, `/culture/`, `/projects/`, `/404/`. State-level covers empty and error branches for `/projects/`, `/devices/`, `/skills/`. The Linux set must be generated in the same image used by CI and must not be compared against the macOS set.

**Count each baseline set separately; do not merge numbers**: In `ci.yml`, there are hard assertions on counts for `pages 42` / `states 36` totaling `grep -qE`; `atoms 72` relies solely on exit codes with no count assertions. When summing totals, if one set is skipped or runs fewer items, the overall result remains green.

**Why build page-level baselines separately**: Page content comes from a private content repo; adding one article shifts the homepage/archive/popular list globally. Thus, page-level baselines run on fixed articles in `e2e/fixtures/pages-visual/`, built via `CONTENT_ARTICLE_BASE` pointing to that directory (regular builds/deployments do not set this variable, behavior unchanged). All fixture articles must include `upDate`, otherwise build times will drift into pixels.

Generation/Update Process (**Manual diff review required; CI never auto-updates baselines**):

```bash
# 1. Build with fixed content (overwrites dist/; if normal preview is needed afterwards, restart pnpm build)
pnpm visual:build:pages

# 2. macOS baselines (optional; macOS pages/ is a non-gate since H-11 and is not regenerated for copy changes)
pnpm exec playwright test e2e/pages.visual.spec.ts --update-snapshots

# 3. Linux baseline (must run in this image, same tag as the CI visual job)
# Run `pnpm install` on the host first; the container reuses node_modules and the cached browser.
# --user keeps bind-mounted node_modules/.astro owned by your uid, not nobody.
docker run --rm --ipc=host --user "$(id -u):$(id -g)" \
  -v "$PWD":/work -v "$HOME/.cache/ms-playwright":/ms-playwright -w /work \
  -e PLAYWRIGHT_BASELINE_PLATFORM=linux \
  mcr.microsoft.com/playwright:v1.66.0-noble \
  bash -lc 'node scripts/visual/build-pages-baseline.mjs && \
            ./node_modules/.bin/playwright test e2e/pages.visual.spec.ts --update-snapshots'

# 4. Re-check: Both runs must pass (Linux set is 0 pixels).
pnpm exec playwright test e2e/pages.visual.spec.ts
```

**Investigate the server first for false positives, don't rush to `--update-snapshots`**: `playwright.config.ts` is now fixed at `reuseExistingServer: false`; each time the runner starts `astro preview` itself—the old version would reuse residual servers, with symptoms of `net::ERR_CONNECTION_REFUSED` or matching against an old `dist`, not a pixel diff. Confirm again that the fixed content build from Step 1 has passed. Fix both `--host 127.0.0.1` and `baseURL=http://127.0.0.1:4321` simultaneously: the local `astro preview` only listens on `[::1]` by default; relying on `localhost` resolution causes it to drift between IPv6/IPv4, manifesting as random `ERR_CONNECTION_REFUSED`.

**Use `--ignore-lock` for preview startup, not `--force`**: Astro 7.3.6's `preview` does not have `--force` (that flag belongs only to `astro build`), writing it will be silently ignored. As long as there are **live** previews in `.astro/preview.json` (instances running in parallel or started by supervisor after SIGKILL), the old command will exit with exit 1 and report `Another astro preview server is already running`, running none of the use cases—the whole round is a false positive, and the error message itself recommends this non-existent flag. `--ignore-lock` neither reads nor writes locks; multiple previews can coexist on different ports. To maintain the discipline of "only one preview per worktree", manually `astro preview stop` / `astro preview status`, do not rely on configuration to do it: servers occupied by parallel cards should not be killed by others' runners.

**When running tests concurrently, switch ports; do not share 4321 and 4401–4402**: When multiple cards in the same worktree run visual gates simultaneously, use `PW_PREVIEW_PORT=4337 pnpm test:visual:pages` and `PW_STATES_PORT_BASE=4411 pnpm test:visual:states` to stagger them (or directly copy an independent working directory to run). `pnpm test:visual:states` comes with built-in `PW_SKIP_PREVIEW=1` because it only serves static directories under `.visual-states/` and does not read `dist/`.


When adding/deleting baseline pages: modify the `e2e/pages.visual.spec.ts` of `PAGES`, then **regenerate the Linux set (the CI criterion; macOS `pages/` has been a non-gate since H-11 and is not regenerated)**, and paste diff screenshots in the PR. Remote images, CDN scripts, Waline comments, and hitokoto must all be stubbed or blocked in the spec (see spec header comments); do not open the network just to make it "look more realistic"—that will cause the gate to randomly fail.

**State-level baselines (§7.2) follow a separate build process**: The `empty` / `error` branches for the three pages only exist in builds where `PUBLIC_{PROJECTS,DEVICES,SKILLS}_STATE` is set, so `pnpm visual:build:states` will build the entire site once per state to `.visual-states/<state>/` (the three pages share one build, costing 1/3). The state spec starts its own static service (`4401` starts it), does not read `dist/`, and does not touch `astro preview`.

```bash
# 1. Build sites for two states (← writes to.visual-states/, leaves dist/ untouched)
pnpm visual:build:states

# 2. macOS baselines
pnpm exec playwright test e2e/pages-states.visual.spec.ts --update-snapshots

# 3. Linux baseline (same image)
docker run --rm --ipc=host -v "$PWD":/work -w /work \
  -e PLAYWRIGHT_BASELINE_PLATFORM=linux \
  mcr.microsoft.com/playwright:v1.66.0-noble \
  bash -lc 'npm i -g pnpm@12.10.1 && pnpm install --frozen-lockfile && \
            node scripts/visual/build-state-baseline.mjs && \
            PW_SKIP_PREVIEW=1 pnpm exec playwright test \
              e2e/pages-states.visual.spec.ts --update-snapshots'

# 4. Re-check: Both runs must show 36 passed
pnpm test:visual:states
```

`loading` and `filtered-empty` two states **are currently not in the matrix**: `EntityStatus` only has `ok | empty | error`; the three-page template lacks a loading branch, and the filtering UI hasn't been implemented yet on `main` (all on unmerged `m8-wip-20261110`, see decision-log D-0156 "deferred"). Generating these two states for `main` would only record the `ok` layout as fake states, so better to have none than fake ones. After merging this branch: add one item each in `scripts/visual/build-state-baseline.mjs` and the spec's `STATES`, regenerate, and you get "3 pages × 4 states × 2 themes × 3 viewports = 72"—the matrix is calculated, no need to hand-copy.


### Release

| Scripts | Description |
| ---- | ---- |
| `pnpm release` | Use standard-version to generate changelog and bump version |
| `pnpm release:dry` | Preview version bump (not actually executed) |
| `pnpm release:packages` | `changeset publish` (actual release of npm package, requires PO approval) |
| `pnpm verify:versions` | Validate four places for version lockstep (root + three packages + manifest) |
| `pnpm verify:registry` | Read-only review of registry: version / dist-tag / tarball / integrity / provenance / ownership |
| `pnpm verify:consumer-matrix` | Consumer matrix: Node 22/24 installation → upgrade → rollback full lifecycle (`--docker=true` runs Linux grid) |
| `pnpm fixture:next-minor` | Package the repo into a "next minor" local preview tarball (do not publish, do not change source code) |
| `pnpm seo:indexnow` | Manually submit URLs to the IndexNow network (articles published within the default ~26-hour window; `--all` full, `--dry-run` preview, see "Deployment") |

## Environment Variables

Copy `.env.example` to `.env` and fill in corresponding values (data source variables are all optional; sources not configured are automatically skipped during build):

| Variable | Required | Description |
| ---- | ---- | ---- |
| `BLINKO_API_URL` | No | Blinko service address (used with `BLINKO_API_TOKEN`; skip blog post fetching if not set) |
| `BLINKO_API_TOKEN` | No | Blinko API Token (skip blog post fetching if not set) |
| `DOUBAN_USER_ID` | No | Douban User ID (skip book/movie/music fetching if not set) |
| `BANGUMI_USER_ID` | No | Bangumi User ID (skip anime tracking if not set) |
| `FOREVERBLOG_RSS_URL` | No | Foreverblog RSS feed address (defaults to rsshub.rssforever.com) |
| `INDEXNOW_KEY` | No | IndexNow Key (36-bit hex; used for local/CI push; local script silently skips if not set) |
| `BAIDU_TOKEN` | No | Baidu Standard Inclusion API Token (optional, used for synchronous submission to Baidu) |
| `ENCRYPTION_PASSWORD` | No | Article Encryption Password (build fails if not set but encrypted content exists) |
| `BUILD_CONCURRENCY` | No | Astro Build Concurrency (default = CPU core count; fixed to 1 during CI deployment) |

> Note: IndexNow proactive push is built-in (automatically submits new/updated articles to the IndexNow network after deployment: Bing / Yandex / Seznam / Naver / Yep). Configure repository Secrets `INDEXNOW_KEY` to enable; verification file located at `public/<key>.txt` (content = key). Manual push: `pnpm seo:indexnow`.

## Configuration

The core configuration for the site is concentrated in the `src/config/` directory:

| File | Description |
| ---- | ---- |
| [src/config/site.ts](src/config/site.ts) | Site title, description, URL, domain, author info, image hosting service, page configuration |
| [src/config/feature.ts](src/config/feature.ts) | Feature toggles: Comments (Waline), Search (Pagefind), Analytics (Umami), Donations, Notice board, Watermark, Article sharing |
| [src/config/ui.ts](src/config/ui.ts) | Navigation links, social links, footer info, friend links page copy |

Other important configuration files:

| File | Description |
| ---- | ---- |
| [astro.config.mjs](astro.config.mjs) | Astro framework configuration (i18n, Markdown plugins, integrations, PWA, build optimization) |
| [src/content.config.ts](src/content.config.ts) | Content Collection Zod Schema definitions |
| [vercel.json](vercel.json) | Vercel fallback deployment configuration (redirects / build memory) |

## Content Management

### Articles

Articles are stored in the `src/content/article/` directory, written in Markdown (`.md`) or MDX (`.mdx`) format.

> ⚠️ This directory is a **local development copy**: CI builds will overwrite it with content from the private repository `zcblog-articles` (`cp _articles/*.md src/content/article/`). For online article publishing and modifications, please refer to the `zcblog-articles` repository.

**Chinese-English bilingual convention**:

- Chinese articles: `<slug>.md` (`lang` defaults to zh) → `/article/<slug>/`
- English articles: `<slug>-en.md` + frontmatter `lang: en` → `/en/article/<slug>/`; when sharing the same base slug as the Chinese version, they automatically become **translation pairs** (mutual hreflang tags, direct language switcher access, sitemap pairing)
- ⚠️ Do not name using `<slug>.en.md`: Astro's content layer will swallow English periods in filenames, causing URLs to become `xxxen`
- Chinese and English content are **completely isolated**: lists / archives / tags / related articles / adjacent navigation / subscription feeds / site search are all distinguished by language

Article Frontmatter:

```yaml
---
title: Article title # Required
description: Article description # Optional, for SEO
summary: Article summary # Optional, for list display
pubDate: 2024-01-01           # Required, publication date
upDate: 2024-06-01            # Optional, update date
tags: [tag1, tag2] # Tag list
lang: zh                      # Language: zh (default) or en (English article filenames use <slug>-en.md)
image:                        # Optional cover image (defaults to a random image from the image host)
  url: cover.jpg
  alt: Cover description
sticky: 0                     # Pin priority (higher numbers appear first; 0 means unpinned)
draft: false                  # Whether it is a draft (drafts are excluded from production builds)
toc: true                     # Show table of contents
waline: true                  # Enable comments
donate: true                  # Show donation section
author: true                  # Show author information
mathjax: false                # Enable MathJax for math formulas
mermaid: false                # Enable Mermaid diagrams
plantuml: false               # Enable PlantUML diagrams
katex: false                  # Enable KaTeX for math formulas
chart: false                  # Enable Chart.js diagrams
markmap: false                # Enable Markmind mind maps
reveal: false                 # Enable Reveal.js slideshows
fancybox: true                # Enable Fancybox image lightbox
tabs: true                    # Enable tabs component
---
```

### Standalone page

Standalone pages are stored in `src/content/pages/` and rendered via wildcard route `[...custom].astro`. Currently includes: Cookies Policy, Copyright Notice, Privacy Policy.

Frontmatter：

```yaml
---
title: Page title
description: Page description (optional)
---
```

## Data sources

The project relies on multiple external data sources, pulled by build scripts before building:

| Data | Source | Output files | Pull scripts |
| ---- | ---- | ---- | ---- |
| Essays | Blinko API | `src/data/talks.json` | `scripts/fetch-talks.mjs` |
| Books, Movies & Music | Douban | `src/data/douban.json` | `scripts/fetch-douban.mjs` |
| Friend links articles | Foreverblog RSS | `src/data/friends-articles.json` | `scripts/fetch-friends.mjs` |
| Anime tracking | Bangumi/MAL | `src/data/bangumi.json` | `scripts/fetch-bangumi.mjs` |

Static JSON data (manually maintained):

| Data | File |
| ---- | ---- |
| Album | `src/data/albums.json` |
| Friend links list | `src/data/friends.json` |
| Donors | `src/data/donators.json` |
| Typewriter text | `src/data/typewriter.json` |
| Multilingual translations | `src/data/i18n/zh.json`、`src/data/i18n/en.json` |

## Deployment

> **Current status (2026-11)**: The production site has migrated to **Cloudflare Pages**—`push main` triggers `.github/workflows/deploy.yml`, publishing to the production environment of the `zcblog-v2` project using wrangler (<https://zcblog-v2.pages.dev>, D-0175). The "GitHub Pages" section below is retained as a historical process and backup target; see [`docs/deploy-matrix.md`](docs/deploy-matrix.md) for differences and adaptation layers across the three platforms' artifacts.

### GitHub Pages (Historical Process · Backup Target)

Automatically triggered when pushing to the `main` or `theme` branch; after `zcblog-articles` pushes, its `notify.yml` triggers `repository_dispatch (articles-updated)`; manual triggering is also supported:

1. Pull articles and images from private repository `Smart-Chou/zcblog-articles`
2. Install system dependencies (libvips)
3. Install pnpm + Node.js 22
4. Install dependencies and build
5. Deploy to GitHub Pages
6. IndexNow proactive push (new/updated articles within the last 26 hours; failures do not block deployment)

### Vercel (Optional Backup)

The project retains `vercel.json` (including `tag → tags` and other redirect and build memory configurations) as a backup deployment solution; current production deployment is Cloudflare Pages (see status note at the top of this section).

### Build Process

```
pnpm build
  ├── pnpm fetch:all（ parallel)
  | ├── talks (Blinko notes)
  | ├── douban (Douban books/movies/music)
  | ├── friends (Friends' articles RSS)
  | ├── bangumi (Anime tracking)
  | └── icons (PWA icons)
  ├── pnpm fetch:verify（ data validation)
  └── astro build (static site generation + Pagefind index)
```

## CI/CD

| Workflow | Trigger Conditions | Content |
| ---- | ---- | ---- |
| **CI** | Push/PR to `main` or `theme` | Lint → TypeScript type check → Unit tests |
| **Deploy** | Push to `main`/`theme` / Article updates / Manual trigger | Pull articles → Install dependencies → Build → Deploy to GitHub Pages → **IndexNow proactive push** (new/updated articles within window, non-blocking) |

## Content Encryption

Some content supports password encryption. Use container directives in the article body to mark:

```md
:::encrypted[Hint (e.g., my birthday)]
Content to be encrypted
:::
```

- Password priority: directive attribute `:::encrypted{password="xxx"}` > environment variable `ENCRYPTION_PASSWORD` (site default password); `hint` attribute is used to display prompt text.
- During build, `remark-encrypted` + `rehype-encrypted` uses Node crypto (AES-256-GCM, key derived from password + article slug via PBKDF2) to encrypt into Base64; visitors decrypt and render on the client side after entering the password.

## Multilingual (i18n)

**UI Layer**:

- **Chinese**: Default language, URL has no prefix (e.g. `/blog/1/`)
- **English**: URL prefix `/en/` (e.g. `/en/blog/1/`)
- Translated text is stored in `src/data/i18n/`
- Subscription feeds are split by language: RSS / Atom / JSON Feed each have separate Chinese and English versions

**Content Layer (Chinese and English fully isolated)**:

- **Chinese articles**: `<slug>.md` → `/article/<slug>/`; **English articles**: `<slug>-en.md` + `lang: en` → `/en/article/<slug>/`
- Chinese and English articles with the same base slug automatically form a **translation pair**: they cross-reference each other via `hreflang` (`x-default` → Chinese), the language switcher links directly to the counterpart, and sitemap `xhtml:link` pairs them; for standalone English articles (no Chinese counterpart), the switcher falls back to the English list page, and `hreflang` contains only en and x-default
- Lists / archives / tags / related articles / prev-next navigation / subscription feeds / site search (Pagefind indexes by language per `lang`) are all isolated by language
- When there are no English articles, the en list shows an empty state (the `/en/blog/1/` page is retained as a fallback for the switcher and must not return 404)

## Related repositories and services

| Name | Purpose |
| ---- | ---- |
| `Smart-Chou/zcblog` (this repository) | Site source code and build configuration |
| `Smart-Chou/zcblog-articles` (private) | The sole deployment source for articles and images; pushes trigger a rebuild of this site |
| `Smart-Chou/marxchou-waline` | Comments server (Vercel Serverless) |
| Cloudflare R2 `blog-all` + `s3.marxchou.com` | Article image CDN (uploaded at release time, edge cached) |

## License

MIT License
