# 21 · M3 breakdown and kickoff plan (dual-repo productization, scope frozen)

> **Status**: v1.0 · 2026-11-05 · Gate: M3-0 (breakdown only; no product code, no card creation)
> **Upstream**: `12-product-charter.md` §M3 / P1–P3 / P7 / P10 / P12; `13-package-boundaries.md`; D-0100 / D-0107 / D-0112–D-0115; `risks.md` R-44/R-45/R-46
> **Baseline**: `zcblog-v2` `main` @ `20ecd43` (all M2 changes merged; production repo not synced)
> **Execution board**: `blog2` (this plan creates no cards; the §7 card table is the input for card creation)
> **Timebox**: 3 weeks ≈ 15 working days; total card budget **15 person-days** (person-day:working-day = 1:1, **zero rework margin**; over the box, cut per §2.4)

---

## 0. Conclusion first

1. **Today's starting point is not "already having an installable theme" but "a site that builds + an overlay directory that doesn't."** `theme-template/` has only 40 files, **0 components, 0 routes, 0 `astro.config.mjs`**, so P1 (template → locally buildable ≤30 minutes) **does not hold today**; this must be built from scratch within M3, not "polished a bit."
2. **`pnpm-workspace.yaml` has no `packages:` field** (only `allowBuilds` / `overrides` / `minimumReleaseAgeExclude`) — the repo is a single package, `@marxchou/zcblog@2.0.0` private, `packageManager: pnpm@12.10.1`, lockfile 468KB. M3's first step is **add workspace members without touching the site directory structure** (moving the site into `apps/blog` would touch the vast majority of 998 tracked files; no single card could stay ≤10 files).
3. **The three deploy targets today are not "one artifact + config differences" but "three different sources of truth"**: `/tag/:tag → /tags/:tag/`'s 301s exist only in `vercel.json` (GH Pages / CF Pages have none); `public/_headers` applies only to CF; `deploy.yml` has been downgraded to manual `workflow_dispatch` since S6. And **repo-wide: 0 `import.meta.env.BASE_URL`, 50 hard-coded `href="/…"`, 4 CSS `url("/…")`** → subpath deploys are unsupported today.
4. **9 cards, not 12** (the charter's 5 items → 9 independently acceptable slices). Serial chain `M3-1 → M3-2 → M3-3a → M3-3b → M3-4 → M3-5 → M3-6 → M3-7 → M3-8`, two parallelization points (§2.3). Each card ≤2 person-days / ≤10 source files / one subsystem / one verification command.
5. **`packages/ui` installs only 2 zero-dependency primitives (Badge, Button) in M3, split into two cards (3a/3b), not 12.** Rationale: migrating one ✅ primitive means downstream changes of 1 code reference + 1 docs page + 1 docs JSON path; 2 primitives + 1 package shell is already 13 files — one merged card exceeds ≤10 files; moving all 12 together = 60+ files, inevitably repeating D-0112's 150 rounds of hitting the wall. What M3 must prove is "the package installs, the gate can go red," not "all primitives migrated."
6. **5 items requiring PO sign-off** (§8.1): ui package scope, demo site form, whether the three goals are required, subpath support, and the roles of `theme-template` and `snapshot-theme.mjs`. Each includes a recommendation, and the set **excludes production release/secret decisions**.

---

## 1. Current-state audit (all measured this run, not estimated)

### 1.1 Repo root (`git ls-files` 998 tracked files / 34 top-level entries)

| Top level | Tracked files | Roles | Measured facts (this run) |
|---|---:|---|---|
| `src/` | 466 | Theme + site mixed together | See §1.2; site-private content and theme code share one tree, separated only by `.gitignore` |
| `scripts/` | 33 | Scrape + gates + build wrap-up | `scripts/gates/` 14 gate scripts (incl. `perf-budget.py`, `check-tokens.mjs`) |
| `e2e/` | 168 | 24 specs + 144 screenshot baselines | Baselines make up 86%; `e2e/__screenshots__/design-atoms{,-linux}/` |
| `theme-template/` | 40 | Expected a "theme template" | **Actually an overlay directory**: 0 components / 0 routes / no `astro.config.mjs` → cannot build standalone (§1.4) |
| `docs/` | 51 | Design docs + exit evidence | `DESIGN.md`（179KB）+ `DESIGN.vendor.json` + `component-inventory.json` + `surface-token-baseline.json` + `_reviews/**` |
| `public/` | 213 | Static assets + platform config | 193 are in-site note images (`public/assets/note/`), 10 are Douban covers; theme assets are just 4 fonts + favicon + `_headers` |
| `.github/workflows/` | 6 workflows | CI | `ci.yml` / `perf.yml` / `a11y-pr.yml` / `a11y-nightly.yml` / `deploy.yml` / `friend-link.yml` |
| Root config | 17 | Build contract | `package.json` / `astro.config.mjs`（22KB）/ `pnpm-workspace.yaml` / `pnpm-lock.yaml`(468KB) / `vercel.json` / `tsconfig.json` / `playwright.config.ts` / `vitest.config.ts` |

**What the top-level structure means for packaging**: theme and site are one tree with no physical boundary. M3 Without a machine-checkable rule for "which path belongs to whom" established first, every upgrade becomes a manual diff — exactly what P3/P10 are meant to prevent.

### 1.2 `src/` directory responsibilities (466 tracked files / 21.6K lines `.astro` + 12.3K lines `.ts` + 11.7K lines CSS)

| Directory | Tracked files | Responsibility | Relation to "packages" |
|---|---:|---|---|
| `components/` | 111 | 13 groups: `UI` 24 (23 ui + `PostCardShell`), `Article` 12, `BaseHead` 14, `Layout` 11, `Pages` 11, `Index` 7, `C` 7, `Bangumi` 5, `Culture` 2, `Gallery` 2, `Douban` 1, `Content` 1, `Icons` 1 | Sole source of `packages/ui`; `~/config` references 38 files (6 in UI: Notice/Donate/Author/ServiceCard/WalineComment/Watermark) |
| `pages/` | 141 | 95 `.astro` routes + `/design/` docs-site data (`_docs/data/components/*.json` 23 files) | Docs site belongs to the theme; pages belong to the theme |
| `styles/` | 40 | 22 top-level CSS + `pages/` 15 + `tokens/` 3 | `tokens/` is the sole source of `packages/tokens` (§3.1) |
| `utils/` | 30 | i18n, post-meta, image-map, `search-template.js`, etc. | Mixed: i18n/post queries belong to the theme; `image-map` binds site assets |
| `data/` | 33 | 10 JSON + `entities/` 7 + `adapters/` 6 + `i18n/` 10 | **overlay** (except `i18n/`; the dictionary belongs to the theme) |
| `scripts/` | 23 | Browser behavior (overlay/heatmap/share/fancybox...) | Theme |
| `integrations/` | 4 | og-image(18+235 lines), pagefind(87), redirect(111) | `og-image` is the source of `packages/og-image` |
| `remark-plugin/` + `rehype-plugin/` | 15 | Markdown enhancements (13 + 2) | Theme |
| `layouts/` | 3 | `BaseLayout`(180) / `MarkdownLayout`(213) / `PostLayout`(7 compat shells) | Theme |
| `config/` | 5 | `site/feature/ui/services/index` | **overlay** (`index.ts` is theme glue) |
| `content/` | 3 tracked (actually 92 local) | 89 articles (gitignored, from `zcblog-articles`) + 3 legal pages | **overlay** |
| `assets/` | 52 tracked (actually 174 local) | Article illustrations; theme defaults only `logo.svg`/`logo.webp`/`404.svg`/`qr/*` | Mixed, must slice per checklist |
| `schemas/` `types/` `env.d.ts` `content.config.ts` | 8 | Content Contract v4 | Theme |

### 1.3 `pnpm-workspace.yaml` Current State (original structure)

Three segments: `allowBuilds` (esbuild/sharp), `minimumReleaseAgeExclude` (expressive-code 0.44.0 ×7), `overrides` (yaml/source-map-js/postcss-selector-parser/katex/http-cache-semantics).

**No `packages:` field** → pnpm treats repo as single-package; `packages/` directory **does not exist** (`git ls-files packages` = 0). `.npmrc` only has `minimum-release-age=0` + two `onlyBuiltDependencies`.

Validation commands:

```bash
grep -c '^packages:' pnpm-workspace.yaml   # Expect 0 (currently 0)
ls -d packages 2>/dev/null || echo "no packages/"
```

### 1.4 `theme-template/` Overlap with Main Site (40 files item-by-item)

| Category | File count | Measured conclusions |
|---|---:|---|
| `src/config/*.ts` | 4 | **Same name, different values**: `umamiBaseUrl`/`umamiId` empty, `paypalUrl` empty (main site is `https://paypal.me/…` / `https://umami.marxchou.com`) → desensitized, usable as overlay baseline |
| `src/data/*.json` | 10 | **All placeholders** (3B–266B, main site same-name files are full data) → usable as sample data |
| `src/content/` | 4 | 1 getting-started + 3 legal pages → can serve as example content |
| `src/assets/` | 9 | logo/404/qr placeholder image → duplicates main site theme default assets |
| `public/` | 4 | favicon/logo/cover → duplicates main site |
| `.github/workflows/deploy.yml` | 1 | GM Pages deploy template (differs from main site `deploy.yml`: main site is manual trigger + private content repo checkout) |
| `README.md` + `docs/design-guide.md` + `screenshots/` | 10 | Theme README (`dogeared` naming) + 8 screenshots |
| **`astro.config.mjs` / `src/pages` / `src/components` / `src/styles` / `tsconfig.json`** | **0** | **Missing** → P1 not valid today |

`theme-template/package.json` is still `dogeared@1.0.0`, dependencies still include `tailwindcss@^4.3.3` + `@tailwindcss/vite@^4.3.3` (conflicts with D-0100 'remove Tailwind'), and the `scripts/*.mjs` referenced by scripts **do not exist at all** in the template directory (`scripts` only has them at the main site root).

Generation mechanism: `scripts/snapshot-theme.mjs` (9.9KB, three steps: copy tree → apply `theme-template/` overlay → brand string replacement + de-personalization gate). This is a **one-way snapshot** (personal repo → theme repo), not 'site consumes theme'. M3 wants the latter.

Validation commands:

```bash
test -f theme-template/astro.config.mjs; echo "astro.config 存在? $?"        # 1 = does not exist
ls theme-template/src/pages 2>/dev/null | wc -l                              # 0
grep -c tailwindcss theme-template/package.json                              # 2 (should be 0)
```

### 1.5 Existing configuration for three deployment targets

| Goal | Existing configuration | Build command | base | Artifacts | Cache/headers | Gap |
|---|---|---|---|---|---|---|
| **GitHub Pages** (marxchou.com production) | `.github/workflows/deploy.yml` (since S6 **only `workflow_dispatch`**) + `theme-template/.github/workflows/deploy.yml` (for template) | `pnpm build` (including 7 fetch scripts `|| true`) | None (custom domain root path) | `dist` → `upload-pages-artifact` | GH Pages does not support custom headers | No 301 capability; production workflow disabled |
| **Cloudflare Pages** (preview/fallback) | `package.json` `preview:deploy` (`wrangler pages deploy dist --project-name=zcblog-v2`) + `public/_headers` (3 rules: `/assets/*`, `/_astro/*` immutable 1y; `*.html` must-revalidate) | Same as above | none | `dist` | `_headers` takes effect; **no `public/_redirects`** | 301 missing |
| **Vercel** | `vercel.json` (`NODE_OPTIONS` 4GB + 4 `/tag/:tag` 301s) | Vercel auto-detects Astro (no explicit buildCommand) | none | `dist` | No headers configuration | 301 only on Vercel; build environment relies on `vercel.json`-exclusive env vars |

Cross-target differences (today):

- **301 only on one platform**: `/tag/:tag`, `/en/tag/:tag` 301s are in `vercel.json`; GH Pages lacks 301 capability, CF Pages missing `_redirects`.
- **`astro.config.mjs`'s `redirects` only has 2 entries** (`/blog → /blog/1/`, `/en/blog → /en/blog/1/`), resulting in meta-refresh stub (M2 audit log 2 entries), not 301.
- **Subpath not supported**: `grep -rn "import.meta.env.BASE_URL" src astro.config.mjs` → **0**; `href="/…"` hard-coded **50 locations**; CSS `url("/…")` **4 locations**. GH Pages project site (`user.github.io/repo/`) will inevitably 404 today.

### 1.6 Build artifact size / page count (local this build, `npx astro build`)

| Metrics | Measured | Description |
|---|---|---|
| Build wall-clock time | **73.77s** (astro phase `474 page(s) built in 1m 8s`) | `BUILD_CONCURRENCY` unset = CPU cores; CI sets 1 |
| HTML files | **476** (474 pages + 2 meta-refresh stubs) | `I18N_LOCALES` unset = zh+en; `I18N_LOCALES=all` is 586 pages (M2 export scope) |
| `dist` size / file count | **85MB / 1171** | `assets` 46M (images), `tags` 13M, `article` 10M, `og` 6.2M, `en` 2.0M, `pagefind` 1.9M, `design` 1.1M |
| JS | 39 files / **996KB** raw | gzip p95: article 38.2KB, list 27.3KB, page 28.0KB (M2-13b measured, list headroom 0.0KB = R-44) |
| CSS | 26 files / **460KB** raw | gzip p95 31.8 / 25.9 / 27.8KB |
| OG images | **85** PNGs | 89 articles − 4 draft |
| HTML over 100KB | 76 pages | Budget see `perf-budget.py` |

**Two package-related numbers**: of `dist` 85MB, only 460KB CSS + 996KB JS are "theme artifacts"; the remaining 84MB is **site content** (images/articles/OG) — this proves by size that "theme package ≠ site artifact", and shows `packages/*` won't significantly change build artifacts; M3 acceptance must check "artifact byte equivalence" not "size reduction"

### 1.7 Fix status of three cross-layer couplings (`13` §2 review, 2026-11-05)

| Item | Planned fix | Current measured result | state |
|---|---|---|---|
| Heatmap behavior on wrong layer | Move `registerHeatmap` to page client script | `grep registerHeatmap src/components/UI/Heatmap.astro` → no hits | ✅ Fixed |
| Search cross-layer relative reference | Change `~/utils/search-template.js` | `Search.astro:269-270` uses `~/utils/search-template.js` | ✅ Fixed |
| PostCard reverse dependency on layout | Push `PostCardShell` down | `PostCard.astro:3` → `~/components/UI/PostCardShell.astro`; `PostLayout.astro` 7-line compat shim | ✅ Fixed |

→ The "fix three couplings first" in `13` §6 is **complete**; M3 no longer opens a card for it.

### 1.8 Starting-point assessment (P1–P3 / P7 / P10)

| Metrics | Today | Decision Basis |
|---|---|---|
| P1 installable (buildable site in ≤30 min) | **Does not hold** | `theme-template/` has no config/pages/components/styles (§1.4) |
| P2 configurable (new site only edits config/content) | **Partial**: `src/config/` 4 files already overridable, but no second consumer to prove it | Only one site, marxchou.com; `apps/demo` does not exist |
| P3 upgradeable (cross-minor ≤30 min, no manual diff) | **Does not hold** | No version boundary (`package.json` 2.0.0 single package); `snapshot-theme.mjs` is a whole-tree copy, upgrade = re-snapshot |
| P7 quality (clean clone `install+build+gates`) | **Does not hold** | clean clone lacks `src/content/article/` (gitignored), `build` relies on 7 fetch scripts `|| true` as fallback; whether the build passes with 0 posts is **pending verification**: `git clone --depth 1 <repo> /tmp/cc && cd /tmp/cc && pnpm i --frozen-lockfile && pnpm build:ci` |
| P10 customer zero (marxchou.com uses product version, no private fork) | **Does not hold** | Site and theme co-located; prod repo `Smart-Chou/zcblog` not yet synced M2 (stated in card background) |

---

## 2. M3 scope frozen

### 2.1 Charter §M3 five items → 9 cards

| Charter item | Landing card | Description |
|---|---|---|
| ① pnpm workspace: `packages/tokens`, `packages/ui`, `packages/og-image` (internal packages) | **M3-1** (skeleton + boundary gates), **M3-2** (tokens), **M3-3a** (ui: Badge), **M3-3b** (ui: Button), **M3-4** (og-image) | Skeleton and three packages split into five cards: creating three packages and populating each inevitably exceeds 10 files; one ui primitive = 4–6 files, two primitives must split into two cards |
| ② Packaging contract | **M3-1** (criteria scripts) + §3 this doc (contract body) | Write contracts as executable gate, not as README |
| ③ Content overlay: separate content from code, configure overlays without forking | **M3-5** (overlay contract + `theme-sync`) | Implement with "path manifest + sync tool", no physical file moves |
| ④ Demo site + upgrade guide + changelog | **M3-6** (`apps/demo` + `create-site`), **M3-8** (`docs/upgrade.md` + `CHANGELOG.md` + drills) | Demo site must work first, then guide has a target |
| ⑤ Deployment adaptation: three-target config + CI builds at least three targets | **M3-7** | One `scripts/deploy-matrix.sh` for three-target builds + artifact assertions |

### 2.2 excluded (M3 explicitly excludes)

| # | Excluded | Destination / basis |
|---|---|---|
| 1 | Public release via npm, Changesets, release workflow | M4; charter §M3 "exclusions" + §M4 |
| 2 | Move site into `apps/blog` (root directory still hosts site) | Moves most 998 files, any single card exceeds 10 files; split by package consumer on M4 release |
| 3 | Move 12 ✅ primitives at once | §0-5; migrating batch inevitably reenacts D-0112 |
| 4 | `🔧` six components (Author/Notice/Watermark/WalineComment/Search/Heatmap) de-config | M4; `13` §3 deemed "decouple then split" |
| 5 | `⛔` five components (Donate/EssayItem/FriendCard/Hitokoto/ServiceCard) into package | Site data/config binding, always keep in theme (D-0101 addendum) |
| 6 | Subpath (`user.github.io/repo/`) deployment support | Requires 50 hard-coded href changes, M3 only handles root path + documentation (PO decision D-D) |
| 7 | Production site switch (`Smart-Chou/zcblog` syncs v2) | Production release is PO's; this plan only ensures "same theme tag + different overlays" buildable |
| 8 | New pages/components/locale/gate thresholds | Charter §M3 unlisted; changes via decision-log |
| 9 | Swap UI framework / Tailwind / Svelte 5 | Charter §7-3, D-0100 |
| 10 | Fix R-44 (list JS remainder 0) | Independent card, not in M3 nine cards; any public chunk added in M3 card will be directly flagged red by `perf-budget.py` (this is a feature, not a blocker) |

### 2.3 Serial chain, parallel points, granularity rules

```
M3-1 ──► M3-2 ──► M3-3a ──► M3-3b ──► M3-4 ──► M3-5 ──► M3-6 ──► M3-7 ──► M3-8
          │
          └──────────────────────► (M3-4 can run before M3-3a: og-image does not depend on ui)
```

| Parallel points | Condition | Description |
|---|---|---|
| P-a：M3-3a ∥ M3-4 | M3-2 complete | After tokens ready, ui slices and og-image do not reference each other (contract forbids `og-image → tokens`) |
| P-b：M3-7 ∥ M3-6 | M3-5 complete | Deploy matrix only needs "same artifact + env vars", no demo site dependency; but demo site is second site evidence of three targets, serial lowers comms cost |

**Granularity rules (per card mandatory, per D-0112)**: ≤2 person-days / ≤10 source files / one subsystem / **one** validation command / 60% rounds commit WIP, 85% commit + handoff comment. Exceed any → split card.

Scope of "one validation command": card table "Acceptance Command" column is **sole criterion for that card**; §6.1 standard gate bundle is cross-cutting baseline, not a card acceptance command.

### 2.4 Scope Cut Order (execute in sequence when over budget, no skipping)

| Order | What to Cut | Impact | Who Signs |
|---|---|---|---|
| 1 | M3-7 three-target matrix → keep only GH Pages + CF Pages | P12 records 2/3, Vercel keeps only `vercel.json` docs | `blog-pm` Record |
| 2 | M3-6 demo sample content → keep 1 illustrated article, drop albums/friends data | P1 timing measurable, sample richness drops | `blog-pm` Record |
| 3 | Cut M3-3b (Button into package) | P2 Evidence that "components can be referenced by secondary consumers" reduced to 1 primitive (Badge) | `blog-pm` Record |
| 4 | M3-4 og-image package → keep `src/integrations/` in place, add interface docs only | P10 loses one package evidence; `13` §5 "closest second consumer" judgment invalidated | PO sign-off (charter specifies three packages) |
| 5 | M3-8 upgrade drill → dry-run only, no real apply | P3 downgraded from "drill passed" to "tool available" | PO sign-off (export items) |

**Never cut**: M3-1 boundary gate; M3-2 tokens package (`check-tokens` must remain 10/10); M3-5 overlay list; §6.1 full gate bundle; `perf-budget` and axe must not be relaxed.

---

## 3. Packaging contract draft

### 3.1 `packages/tokens` (✅ full inclusion)

| Included | Source (current location) | Size | Export |
|---|---|---|---|
| `tokens.json` | `src/styles/tokens/tokens.json` | 18,214B | `./tokens.json` |
| `variables.css` (primitive/palette source of truth) | `src/styles/variables.css` | 6,802B | `./variables.css` |
| `tokens.css` (artifact, commit to repo) | `src/styles/tokens/tokens.css` | 11,380B | `./tokens.css` |
| `build-tokens.mjs` + `--check` | `src/styles/tokens/build-tokens.mjs` | 23,727B | `./scripts/build-tokens.mjs`（bin） |

**Excluded**: `DESIGN.md` (179KB design doc, belongs to repo `docs/`); `check-tokens.mjs` (gate belongs to repo)

**Contract key points**:
- `tokens.css` is generated by `tokens.json`, **byte-by-byte comparison** (G-T1). Package moves but gate stays: `check-tokens.mjs` path changes to package path, still 10/10.
- `build-tokens.mjs`'s `designDoc` parsing changes from "three levels up from repo root" to "two levels up from package root + `TOKENS_DESIGN_DOC` overlay"; this is the most likely failure point (`docs/DESIGN.md` is not in package).
- Package has **zero runtime dependencies** (pure CSS + Node scripts), does not import `astro`/`vite` as dependency.

### 3.2 `packages/ui` (only 2 M3 primitives) ✅

Judgment based on `13` §3:

| Result | Components (23 UI denominators) | M3 handling |
|---|---|---|
| ✅ Approved (12) | Badge、Button、EmptyState、PageHeader、TypewriterText、Card、Archive、Pagination、QrCard、CardGrid、FriendPill、DonatorsList | **Only migrate Badge and Button** (zero dependency, 2 downstream references each); remaining 10 are M4 |
| 🔧 Decouple before splitting (6) | Author、Notice、Watermark、WalineComment、Search、Heatmap | Keep in theme; M3 contract stipulates "components importing `~/config` must not enter `ui`" |
| ⛔ Keep in theme (5) | Donate、EssayItem、FriendCard、Hitokoto、ServiceCard | Always keep in theme (site data/payment/config binding) |

**Why migrate Badge and Button first**: both have zero dependencies (do not import `~/config`, `~/data`, `~/assets`, or `./Icons`) and have only 1 code reference (`ServiceCard.astro`, `500.astro`) + 1 documentation page downstream. They were selected from the ✅ 12 because they involve the **minimal downstream changes**, allowing decoupling of "package seam" from "migration volume" verification. `Card`/`CardGrid`/`Pagination`/`QrCard` depend on `assets`/`Icons`, requiring the "icons and images injected via props" rule to be defined first, which is a M4.

### 3.3 `packages/og-image` (✅ migrate to package, `:only one with potential for second consumer`)

| Included | Source | line count |
|---|---|---|
| `og-image.ts` (Astro integration registers `/og/[...og].png`) | `src/integrations/og-image.ts` | 18 |
| `og-image-route.ts` → change to **route factory** | `src/integrations/og-image-route.ts` | 235 |

**Interface (M3 frozen)**:

```ts
createOgImageRoute(options: {
  posts: Array<{ slug: string; title: string; tags: string[]; pubDate: Date }>;
  site: { title: string; author: string; url: string };
  theme: { background: string; foreground: string; accent: string };  // No token imports allowed
  fonts?: { regular: string; bold: string };                            // No URL or local paths
}): APIRoute
```

**Coupling that must be severed** (2 instances today): `import { site } from "~/config"`, `import { getAllArticles } from "~/utils/article-stats"`. Method: theme side (`src/integrations/og-image.ts`) assembles and injects options; `grep -c "~/"` within the package must be 0.

### 3.4 Dependency direction between packages and towards the theme

```
packages/tokens (leaf: zero deps, only emits CSS/JSON)
      ▲
      | allowed (read-only CSS variables, no JS import)
packages/ui (depends on astro as peer only)
      
packages/og-image (must not depend on tokens, must not depend on ui; theme colors passed via options)
      ▲
      │
theme (src/**) -> allowed to import three packages
site overlay (src/config, src/data, src/content, src/assets) -> theme reads, packages forbidden to read
```

**Four prohibitions (for entering `verify-package-boundary.mjs`)**:

| # | Prohibition | Criterion | Consequences of violation |
|---|---|---|---|
| B1 | No `~/` alias imports within the package | `grep -rn 'from "~/' packages/` → 0 | FAIL |
| B2 | No site identity strings within the package | `grep -rniE -e marxchou -e mcc.im -e zcily -e 73b29141 packages/` → 0 | FAIL |
| B3 | No dependencies declared in the package that are not on the whitelist | Each package's `package.json` dependencies ⊆ contract table | FAIL |
| B4 | Site private data must not be included in package | No file content from `src/data`, `src/config`, or `public/assets/note` may appear under `packages/` (verified via sha256 sampling of 10 known files) | FAIL |

### 3.5 version rules

| Rules | Content |
|---|---|
| Versioning | Three packages `version` and theme `package.json` **lockstep** (same minor bump together), avoid "package version matrix"; `private: true` all held |
| Protocol | All internal references must use `workspace:*`; **forbidden** `^2.0.0` such self-package version ranges |
| Breaking changes | Package-internal breaking = theme **minor** bump + `CHANGELOG.md` top "Breaking" section; no breaking within minor |
| Lockfile | `pnpm-lock.yaml` checked in; CI always `--frozen-lockfile` |
| Release | M3 not published; from M4 `tokens`/`og-image` take precedence (charter §M4) |

### 3.6 Prohibitions (contract body, each corresponding to criteria in table above)

1. **Do not publish npm** (`private: true` three packages + no `publishConfig`) — criterion: `grep -c '"publishConfig"' packages/*/package.json` = 0.
2. **Do not copy site private data** (`src/data/*.json`, `src/assets/qr/*`, `public/assets/note/*`, umami id, paypal link).
3. **Do not bring `~/config` into package** (B1/B2/B4).
4. **Do not introduce Tailwind / Svelte 5 / new frameworks** (charter §7-3).
5. **Do not read external services at runtime outside `process.env` within package** (og-image font CDN download must be overridable by `fonts`; download failure must produce explicit error, not silent fallback).

---

## 4. content overlay design

### 4.1 Three path categories (sole basis for "what moves, what stays" during upgrade)

| Category | Meaning | Upgrade behavior | Current corresponding paths (measured file counts) |
|---|---|---|---|
| **T · theme** | Theme code, replaced entirely during upgrade | `theme-sync` overlay | `src/components/` 111, `src/layouts/` 3, `src/pages/` 141, `src/styles/` 40 (including tokens remaining after migration out), `src/utils/` 30, `src/scripts/` 23, `src/integrations/` 4, `src/remark-plugin/` 13, `src/rehype-plugin/` 2, `src/schemas/` 1, `src/types/` 3, `src/content.config.ts`, `src/env.d.ts`, `src/data/i18n/` 10, `packages/**`, `scripts/gates/**`, `e2e/**` 168, `astro.config.mjs`, `tsconfig.json`, `playwright.config.ts`, `vitest.config.ts`, `theme-template/**` 40, `docs/{DESIGN.md,DESIGN.vendor.json,component-inventory.json,surface-token-baseline.json}`, `.github/workflows/**` (except site-specific), `public/{fonts/**,favicon.*,logo.webp,assets/rss/**}` |
| **O · overlay** | Site identity/content/data/assets, **never touched** during upgrade | Retain | `src/config/{site,feature,ui,services}.ts` (4), `src/content/**` (3 tracked / 92 local), `src/data/**` except `i18n/` (23), `src/assets/**` (52 tracked, including `logo.svg`/`404.svg`/`qr/*` theme defaults), `public/assets/note/**` 193, `public/images/**` 10, `public/cover.png`, `public/a9c7…txt`, `.env`, `deploy/**`, `CHANGELOG.md` (site-side release log) |
| **X · Excluded** | Build/cache/review artifacts, not included in any list | Unchanged | `dist/`, `node_modules/`, `.astro/`, `.vite-cache/`, `playwright-report/`, `test-results/`, `docs/_reviews/**` (project evidence, not distributed with theme) |

**Estimated totals**: T ≈ 690 / O ≈ 300 / X ≈ 8 (`git ls-files` 998; discrepancy per M3-5 gate first run output — `node scripts/gates/verify-overlay.mjs --report` must print `classified=998 unclassified=0`).

### 4.2 Config overlay mechanism instead of fork

| Layer | Mechanism | Counterexample (Prohibited) |
|---|---|---|
| Site config | Theme only reads the 4 objects exported by `src/config/index.ts`; overlay only swaps `src/config/*.ts`'s **values**, not `interface` | Copy a `SiteConfig` type into the site |
| Content | `src/content/article/**` is populated by the site's own content store (`zcblog-articles`); theme contains no posts | Theme's built-in example posts are inherited by the site |
| Data | `src/data/adapters/*.ts` defines data shape + empty state; `src/data/*.json` is site data | Hard-coded friend links/album in theme |
| Styles | Site only permits `src/styles/site.css` (additions, theme does not override) + CSS variable overrides; **modifying theme CSS files is prohibited** | Directly modifying `src/styles/article.css` causes upgrade conflicts |
| Deployment | `deploy/<platform>/` stores platform config (site versions of `vercel.json`, `_headers`, `_redirects`) | Write account ID/domain into theme files |

> Testable criterion for "overlay" not "fork": before/after upgrade, `git diff --stat -- $(T 路径) $(O 路径)` must have **0 files on O side**, T side allows any. M3-5's `theme-sync --dry-run` directly prints both counts.

### 4.3 Which files users modify during upgrade

| Files users must change (O) | Files users must not change (T) |
|---|---|
| `src/config/site.ts` (site name/domain/ICP), `feature.ts` (comments/analytics/announcement toggles), `ui.ts` (nav/social/footer), `services.ts` | `src/components/**`、`src/layouts/**`、`src/pages/**` |
| `src/content/**` (posts, legal pages) | `src/styles/**` (excluding new `site.css`) |
| `src/data/**` (friend links, album, Douban, talks data) + **implementation** in `adapters/` (shape defined by theme) | `src/utils/**`、`src/scripts/**`、`src/integrations/**` |
| `src/assets/**`、`public/{assets/note,images,cover.png}` | `packages/**`、`scripts/gates/**`、`e2e/**` |
| `deploy/**`、`.env` | `astro.config.mjs`、`tsconfig.json`、`.github/workflows/**` |

### 4.4 Minimal runnable directory tree (P1's target shape)

```
zcblog-demo/                         # output of create-site.mjs (M3-6)
├── astro.config.mjs                 # T: copied from theme
├── package.json                     # T: name/version overridden by overlay, dependency points to theme tag
├── pnpm-lock.yaml                   # T: ships with theme
├── src/
│   ├── components/  layouts/  pages/  utils/  scripts/  integrations/
│   │                                # T: entire directories from theme
│   ├── config/                      # O: demo's 4 config files
│   │   ├── site.ts                  #    title/url/author use demo values
│   │   ├── feature.ts  ui.ts  services.ts
│   ├── content/
│   │   ├── article/hello-world.md   # O: 1 sample post (all required v4 frontmatter fields)
│   │   └── pages/{cookies,copyright,privacy-policy}.md  # T: theme default legal pages
│   ├── data/                        # O: placeholder JSON (3B–266B, same as theme-template)
│   ├── assets/{logo.svg,logo.webp,404.svg,qr/*}         # T: theme default assets
│   └── styles/                      # T: theme styles (demo adds no site.css)
├── public/{favicon.*,fonts,rss}     # T
└── deploy/                          # O: configs for 3 platforms (M3-7 output)
```

Run: `pnpm install && pnpm build:ci` → expect **≥ 8 pages** (home/post/archive/tag/404/legal×3), 0 console errors.

---

## 5. Three deployment matrices

### 5.1 Matrix (M3 frozen scope)

| Item | GitHub Pages | Cloudflare Pages | Vercel |
|---|---|---|---|
| Build command | `pnpm build:ci`（`astro build` + `collapse-html-whitespace`） | Same as left | Same as left (explicit `buildCommand`, not relying on auto-detection) |
| Environment differences | `SITE_URL` (custom domain or `*.github.io`) | Same as left + `_headers` takes effect | Same as left + `vercel.json` |
| base path | `/` (root domain) | `/` | `/` |
| Artifact directory | `dist` | `dist` | `dist` |
| Platform config entry | `.github/workflows/deploy.yml`（`upload-pages-artifact` + `deploy-pages`） | `wrangler pages deploy dist --project-name=<site>` + `public/_headers` + `public/_redirects` | `vercel.json`（`redirects` / `headers` / `build.env`） |
| Cache capability | **None** (GH Pages does not support custom headers) | Strong (`_headers`: `/assets/*`, `/_astro/*` immutable 1y, HTML must-revalidate) | Medium (`vercel.json` `headers`, M3 only writes HTML must-revalidate) |
| 301 capability | None (only meta-refresh sh stub) | `_redirects` (M3 added) | `vercel.json` `redirects` (existing 4) |
| Secret requirements | `ARTICLES_PAT` (private content repo) | `CLOUDFLARE_API_TOKEN` | Vercel project binding (not committed) |
| M3 whether to deploy | No (keep `workflow_dispatch`) | No (keep local `preview:deploy`) | No |

### 5.2 Difference classification: adaptation layer vs must-document

| Difference | Classification | Approach | Criterion |
|---|---|---|---|
| 301（`/tag/:tag` → `/tags/:tag/`） | **Adaptation layer** | `vercel.json` kept; add `public/_redirects` (CF); GH Pages uses `astro.config.redirects` to generate meta-refresh stubs | `verify-deploy-artifacts.mjs`: `tag/*/index.html` exists in all three targets' `dist` and `dist/_redirects` exists |
| Cache header | **Adaptation layer** | `public/_headers` (CF) + `vercel.json headers` (Vercel); GH Pages docs declare "none" | `dist/_headers` exists (CF assertion) |
| Platform build environment variables (`NODE_OPTIONS` 4GB) | **Adaptation layer** | Keep in `vercel.json`; unify `NODE_OPTIONS=--max-old-space-size=4096` in CI | `grep NODE_OPTIONS scripts/deploy-matrix.sh` hit |
| Private content repo checkout | **Adaptation layer** (CI) | All three targets use the same `checkout + cp` step in CI; platform-side deploy does not duplicate | `deploy-matrix.sh` single-point implementation |
| **Subpath deploy not supported** | **Must document** | `docs/deploy-matrix.md` explicitly states "root-only; 50 `href="/"` + 4 CSS `url("/")` not routed through `BASE_URL`" + verification command | `grep -rc 'import.meta.env.BASE_URL' src` = 0 |
| GH Pages has no 301 / no header | **Must document** | Same as above, state "meta-refresh stub SEO semantics weaker than 301" | Docs section exists + stub file assertion |
| Waline still on Vercel | **Must document** | Charter §7-8; comments are runtime cross-origin, unrelated to static artifacts | Doc subsection exists |

### 5.3 How CI builds at least three targets

Single implementation: `scripts/deploy-matrix.sh` (M3-7 added, ~30 lines)

```bash
#!/usr/bin/env bash
# Three targets: same source, three env sets, three builds + artifact assertions
set -euo pipefail
for target in gh-pages cloudflare vercel; do
  case "$target" in
    gh-pages)   SITE_URL="https://${GH_PAGES_HOST:-example.github.io}" ;;
    cloudflare) SITE_URL="https://${CF_PAGES_HOST:-example.pages.dev}" ;;
    vercel)     SITE_URL="https://${VERCEL_HOST:-example.vercel.app}" ;;
  esac
  SITE_URL="$SITE_URL" NODE_OPTIONS=--max-old-space-size=4096 \
    pnpm build:ci
  node scripts/gates/verify-deploy-artifacts.mjs dist --target "$target"
done
```

`.github/workflows/deploy-matrix.yml`: `matrix.target: [gh-pages, cloudflare, vercel]`, three jobs each run the above; **no deploy**, only build + assert. Cost: 3 × 75s ≈ 4 min (local measured 73.77s per run).

---

## 6. Acceptance & Drills

### 6.1 Standard gate bundle (every card runs, cross-cutting baseline, reuse `19-m2-plan.md` §6)

```bash
node_modules/.bin/prettier --check .            # First item, must actually run (D-0113)
node scripts/gates/check-tokens.mjs             # 10/10
node scripts/gates/verify-atoms.mjs             # 18/18
node scripts/gates/verify-surface-tokens.mjs    # pages 0; components 0 new
npx astro check                                 # 0 errors
npx astro build                                 # exit 0（476 HTML）
python3 scripts/gates/perf-budget.py dist       # 0 Pages Over Budget
```

New (from M3-1): `node scripts/gates/verify-package-boundary.mjs`; from M3-5: `node scripts/gates/verify-overlay.mjs`.

### 6.2 M3 exit criteria → executable verdicts

| Exit | Criterion | Command | Expected |
|---|---|---|---|
| **P1 installable** | Assemble from theme tag + demo overlay into `build` in ≤30 minutes | `time node scripts/create-site.mjs --overlay apps/demo --out /tmp/zcd --build` | `real ≤ 30:00`，`dist` HTML ≥ 8 |
| **P2 configurable** | Change demo's `site.ts` title/domain, **0 theme file changes** | `test -z "$(git status --porcelain -- src/components packages)"` + `grep -c "<新标题>" /tmp/zcd/dist/index.html` | Former exits 0, latter `≥1` |
| **P3 upgradable** | Cross one minor upgrade ≤30 minutes, `overlay` side 0 file changes | `node scripts/theme-sync.mjs --from v2.0.0 --to v2.1.0 --dry-run --overlay apps/demo` | Print `overlay_changed=0 theme_changed>0`, `time` ≤30:00 |
| **P7 quality** | clean clone `install + build + 全部门禁` all green | `git clone <repo> /tmp/cc && cd /tmp/cc && pnpm i --frozen-lockfile && pnpm build:ci && node scripts/gates/verify-overlay.mjs && node scripts/gates/verify-package-boundary.mjs && node scripts/gates/check-tokens.mjs && python3 scripts/gates/perf-budget.py dist` | Full exit 0 |
| **P10 Client Zero** | Site only modifies overlay; theme files identical to tag byte-for-byte | `git diff --name-only v2.1.0..HEAD -- $(node scripts/theme-sync.mjs --list theme)` | Output `0` lines |

### 6.3 clean clone build (P7 drill)

```bash
rm -rf /tmp/cc && git clone --depth 1 file://"$PWD" /tmp/cc && cd /tmp/cc
pnpm install --frozen-lockfile
pnpm build:ci                      # Must exit 0 even with no articles (0 posts → list page empty state)
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-overlay.mjs
node scripts/gates/verify-package-boundary.mjs
python3 scripts/gates/perf-budget.py dist
```

Precondition: `src/content/article/` in `.gitignore`, clean clone **0 articles**. M3-8 must prove "0 articles can build"; today's `pnpm build` relies on 7 fetch scripts `|| true` as fallback, `build:ci` direct to `astro build`, whether 0 articles passes **pending verification** (this command verifies).

### 6.4 minor upgrade drill (M3-8 executes, one real apply)

| Step | Command | Expected |
|---|---|---|
| 0 · Set rollback point | `git tag drill/pre-upgrade && git rev-parse drill/pre-upgrade` | Output sha |
| 1 · Create a minor | `git checkout -b drill/v2.1.0 && <theme 侧改 1 个 token + 1 个组件文案> && git commit -m "drill: v2.1.0"` | 1 commit, changes all in T |
| 2 · Preview diff | `node scripts/theme-sync.mjs --from v2.0.0 --to drill/v2.1.0 --dry-run` | `theme_changed=N overlay_changed=0`; list each T file |
| 3 · Apply | `time node scripts/theme-sync.mjs --from v2.0.0 --to drill/v2.1.0 --apply` | `real ≤ 30:00` |
| 4 · Build + gate | `pnpm install --frozen-lockfile && pnpm build:ci && node scripts/gates/check-tokens.mjs && python3 scripts/gates/perf-budget.py dist` | All exit 0; HTML count unchanged (476) |
| 5 · Assert overlay unchanged | `git diff --stat -- src/config src/content src/data src/assets public/assets/note public/images` | **0 lines output** |
| 6 · Copy takes effect | `grep -c "<新文案>" dist/index.html` | ≥1 |
| 7 · Rollback | `git reset --hard drill/pre-upgrade && git clean -fd src packages` | Return to sha; optional `git tag -d drill/pre-upgrade` |

**Expected diff**: only on T side (`src/components`, `src/styles`, `packages/tokens`); **rollback point**: `drill/pre-upgrade` (step 0) + `pnpm-lock.yaml` restored together by `git reset`.

---

## 7. Card table

> Dependency column can directly become `parents` (`M3-x` is placeholder for that card id); **this plan creates no cards**.

| Sequence number | Title | owner | Dependency | File boundary | Acceptance command | Budget (person-days/file count) | Risks |
|---|---|---|---|---|---|---|---|
| M3-1 | Workspace skeleton + package boundary gate | `blog-platform` | — | `pnpm-workspace.yaml`, `packages/{tokens,ui,og-image}/package.json`, `scripts/gates/verify-package-boundary.mjs`, `docs/package-boundary.md`, root `package.json`, `pnpm-lock.yaml`, `.github/workflows/ci.yml` | `node scripts/gates/verify-package-boundary.mjs` → `packages=3 violations=0` | 1.5 / 8 | Note: `pnpm install` lockfile changes may conflict with in-flight branches; requires exclusive window |
| M3-2 | `packages/tokens` extract + G-T1 migrate | `blog-platform` | M3-1 | `packages/tokens/{package.json,tokens.json,variables.css,tokens.css,scripts/build-tokens.mjs}`, `scripts/gates/check-tokens.mjs`, `src/styles/global.css`, `src/styles/tokens/` (delete) | `node scripts/gates/check-tokens.mjs` → 10/10 and `--check` byte-for-byte identical | 2 / 8 | **High**: `build-tokens.mjs`'s `designDoc` repo root resolution (up three levels → two levels into package) wrong → G-T1 immediately fails |
| M3-3a | `packages/ui` first primitive (Badge) + package shell | `blog-fe` | M3-2 | `packages/ui/{package.json,src/index.ts,src/Badge.astro}`, `src/components/UI/Badge.astro` (delete), `src/components/UI/ServiceCard.astro`, `src/pages/design/components/badge.astro`, `src/pages/design/_docs/data/components/badge.json` | `node scripts/gates/verify-atoms.mjs` → 18/18 | 1.5 / 7 | Medium: if docs site `verify-doc-drift` validates `source` paths, docs JSON must stay in sync (see V-2) |
| M3-3b | `packages/ui` second primitive (Button) | `blog-fe` | M3-3a | `packages/ui/src/{Button.astro,index.ts}`, `src/components/UI/Button.astro` (delete), `src/pages/500.astro`, `src/pages/design/components/ui-button.astro`, `src/pages/design/_docs/data/components/ui-button.json` | `node scripts/gates/verify-surface-tokens.mjs` → PASS and `node scripts/gates/verify-atoms.mjs` 18/18 | 0.5 / 6 | Low: same pattern as 3a; main risk is `index.ts` second-edit conflicts |
| M3-4 | `packages/og-image` extraction (route factory) | `blog-platform` | M3-2 (can run ∥ M3-3a) | `packages/og-image/{package.json,src/index.ts,src/route.ts,src/types.ts}`、`src/integrations/{og-image.ts,og-image-route.ts}`、`scripts/gates/verify-og.mjs`、`astro.config.mjs` | `node scripts/gates/verify-og.mjs dist` → `png==article_pages`（85/85） | 1.5 / 7 | Medium: font CDN downloads fail on network-restricted CI; `fonts` must be overridable + explicit error reporting |
| M3-5 | overlay contract + `theme-sync` upgrade tool | `blog-platform` | M3-4 | `site.manifest.json`, `scripts/theme-sync.mjs`, `scripts/gates/verify-overlay.mjs`, `docs/overlay-contract.md`, `theme-template/README.md`, root `package.json` | `node scripts/gates/verify-overlay.mjs --report` → `classified=998 unclassified=0` | 2 / 6 | Medium: classification boundaries across 998 files (`public/` mixed, `docs/_reviews` archive) are easy to misjudge |
| M3-6 | demo site `apps/demo` + `create-site` assembler | `blog-fe` | M3-5 | `apps/demo/src/config/*.ts`（4）、`apps/demo/src/content/article/hello-world.md`、`apps/demo/src/data/*.json`（1）、`apps/demo/README.md`、`scripts/create-site.mjs` | `node scripts/create-site.mjs --overlay apps/demo --out /tmp/zcd --build` → exit 0 and HTML ≥8 | 2 / 9 | **High**: hard-coded `siteCfg.url` chain in `astro.config.mjs`; if demo domain injection goes wrong, config changes cascade |
| M3-7 | Three-deploy adapter layer + CI three-target matrix | `blog-ops` | M3-6 | `scripts/deploy-matrix.sh`、`scripts/gates/verify-deploy-artifacts.mjs`、`.github/workflows/deploy-matrix.yml`、`public/_redirects`、`vercel.json`、`astro.config.mjs`、`docs/deploy-matrix.md` | `bash scripts/deploy-matrix.sh` → 3/3 target PASS | 2 / 7 | Medium: `public/_redirects` and `astro.config.redirects` semantically overlap; wrong order causes a double redirect |
| M3-8 | Upgrade guide + CHANGELOG + exit drill gate | `blog-pm` | M3-7 | `docs/upgrade.md`, `CHANGELOG.md`, `scripts/gates/verify-m3-exit.mjs`, root `package.json`, `docs/_reviews/M3-exit/report.md` | `node scripts/gates/verify-m3-exit.mjs --all` → P1–P3/P7/P10: all five items PASS | 2 / 5 | **High**: P1/P3 are time-based criteria; over 30 minutes is a failure; must be timed on the same machine under identical conditions |

Total: **15 person-days / 63-file cap** (9 cards: 8+8+7+6+7+6+9+7+5; person-days 1.5+2+1.5+0.5+1.5+2+2+2+2). Card count 9 ≤ 9 (cap); §2.4 provides the cut plan for overage. Person-day total = 15 working-day timebox, **no rework margin**: 2 rounds of rework on any single heavy card triggers §2.4.

### 7.1 What each card does not do (scope-creep guard)

| Card | Explicitly not doing |
|---|---|
| M3-1 | No components/styles moved; no site directory structure changes; no `apps/` built |
| M3-2 | No token value changes (changing values = visual change, separate card); `DESIGN.md` untouched |
| M3-3a | No second primitive moved (Button goes to 3b); no component visual/API changes; `🔧`'s six components untouched |
| M3-3b | No new primitives; no Button visual changes; `500.astro` page structure untouched (only imports change) |
| M3-4 | No OG image layout changes; `pagefind`/`redirect` integration untouched |
| M3-5 | No physical move of the 998 files; no changes to content under any O path |
| M3-6 | No third site; no new components written; demo pulls in no styles beyond `src/styles/site.css` |
| M3-7 | No actual deploy (no touching secrets); no CF/Vercel project settings changes |
| M3-8 | No gate threshold changes; no loosening `perf-budget`; no production release process written |

---

## 8. Risks and decision points

### 8.1 Five points requiring PO sign-off

| # | Issue | Option | **Recommended** | Reason |
|---|---|---|---|---|
| **D-A** | How large to split `packages/ui` within M3? | ① 2 primitives, split M3-3a/3b (current plan) ② 6 primitives (+EmptyState/PageHeader/TypewriterText/Archive, 2 more cards needed) ③ 12 ✅ move all (5 more cards needed) | **①** | Downstream changes for ②③ are 18–60 files and +2 to +5 cards, turning the "verification seam" into a "large migration" and directly hitting the D-0112 lesson (4–5 person-day cards always exceed 150 rounds). P2 evidence only needs "a second site referencing components from the package"; 2 suffice to prove the package shell is reusable; scale is left to M4, consumer-driven |
| **D-B** | Is the demo site a separate repo or a same-repo directory? | ① `apps/demo` (same repo + assembly script) ② separate repo `zcblog-demo` ③ no demo site, overlay docs only | **①** | A separate repo needs a second set of CI/credentials/sync discipline (R-03 dual-run fatigue, hard cap 6 weeks); M3 has only 3 weeks. A same-repo directory proves the "second consumer" just as well (M4 extract to independent repo at npm release (charter §M4 already arranged this way) |
| **D-C** | Do all three targets go into required CI? | ① All three targets build and are **required**; only GH Pages produces an artifact ② All three targets build but CF/Vercel `continue-on-error` ③ Only GH Pages required; the other two nightly | **①** | Three builds ≈ 4 minutes (measured 73.77s each) make P12 "3/3" verifiable; ②'s `continue-on-error` turns red green (the skipped=pass lesson from D-0113); ③ leaves P12 without PR-level protection |
| **D-D** | Support subpath deployment (`user.github.io/repo/`)? | ① M3 supports root path only; document the limitation ② Rework `BASE_URL` inside M3 (50 hrefs + 4 CSS urls) | **①** | ② means 54 changes + full-site regression (build/axe/visual baseline), too much for one card; and of the three targets in charter §7-8, GH Pages production uses a custom domain and CF/Vercel are all root domains — subpath is not a prerequisite for any real target |
| **D-E** | Roles of `theme-template/` and `snapshot-theme.mjs` | ① Demote `theme-template` to "demo overlay baseline"; `snapshot-theme.mjs` replaced by `create-site.mjs` ② Keep both tracks (snapshot + assembly) ③ Delete `theme-template/`; write the demo fully by hand | **①** | Two tracks mean two definitions of "what counts as a theme"; P3/P10 will fight each other; deleting loses the 40 already-sanitized overlay files (config/placeholder data/screenshots), and rewriting costs more. ① makes `theme-template`'s 40 files the direct starting point for `apps/demo` |

> The following **are not decided by this plan**: production site switch time (`Smart-Chou/zcblog` sync v2), `ARTICLES_PAT` / `CLOUDFLARE_API_TOKEN` rotation and injection, Vercel/CF project settings, whether to publish npm in M4.

### 8.2 Risk register (recommend adding R-47 – R-51, this card does not modify `risks.md`)

| # | Risks | Level | Trigger signal | Mitigation |
|---|---|---|---|---|
| R-47 | `theme-sync` path manifest drift (new files unclassified, silently left behind/overwritten during upgrade) | **High** | `verify-overlay.mjs` reports `unclassified>0` | Gate into `ci.yml`; unclassified = red, `--force` not allowed to pass |
| R-48 | Package extraction changes build artifacts (CSS order, chunk ownership) causing visual/performance baseline drift | Medium | 72 visual baseline diffs; `perf-budget` any category p95 increases | M3-2/M3-3a/M3-3b cards must run visual baseline + `perf-budget`; artifact byte equivalence as acceptance evidence |
| R-49 | Three-target matrix pushes CI time over threshold (single run 75s × 3 + existing jobs) | Medium | PR feedback > 15 minutes | Matrix job separate workflow + `paths` filter (run only on `src/**`, `packages/**`, `astro.config.mjs`, `deploy/**` changes) |
| R-50 | Demo site and main site config drift (overlay structure out of sync with theme expectations) | Medium | `create-site --build` fails or `verify-overlay` reports demo overlay missing fields | Demo overlay derived from `theme-template` (D-E rec ①); M3-6 card adds "overlay field completeness" assertion |
| R-51 | P1/P3 30-minute criteria affected by local conditions (cache/network/font download) | Medium | Drill timing 25–30 minute range | Timing scope fixed: `rm -rf node_modules && time …`, fonts preinstalled in `apps/demo`, same machine same conditions two consecutive runs take better value |

### 8.3 Known pending verification items (each with command, no guessing)

| # | Pending verification | Command |
|---|---|---|
| V-1 | With 0 articles, does `build:ci` exit 0 | `git clone --depth 1 file://"$PWD" /tmp/cc && cd /tmp/cc && pnpm i --frozen-lockfile && pnpm build:ci; echo $?` |
| V-2 | `verify-doc-drift` / `verify-component-docs` whether to validate component `source` path (decides whether M3-3a/3b must sync docs JSON) | `grep -n "source" scripts/gates/verify-doc-drift.mjs scripts/gates/verify-component-docs.mjs` |
| V-3 | Whether `tag/*` redirect stub exists in `dist` (decides whether M3-7's `_redirects` needs new stub) | `ls -d dist/tag 2>/dev/null; ls dist/tags 2>/dev/null` |
| V-4 | Whether `theme-template/src/data/*.json` is truly all placeholders (3B–266B) and has no private strings | `grep -rn -e marxchou -e mcc.im theme-template/src` → 0 hit |
| V-5 | After `packages/*` joins workspace, whether `pnpm install` modifies files outside lockfile | `git status --porcelain` (M3-1 executed in-card, expect only `pnpm-lock.yaml`) |

---

## 9. Which card to start first + why

**Start M3-1 first (workspace skeleton + package boundary gate)**, three reasons:

1. **It is the only card with no prerequisite dependencies**, and touches no components/styles/config — minimal failure cost (worst case `git checkout pnpm-workspace.yaml pnpm-lock.yaml` rollback, zero site impact).
2. **It turns "what goes into the package" from document debate into runnable criteria.** All disputes in the next 8 cards (how many ui, whether og-image can reference config, where overlay boundary lies) will be settled in one sentence by `verify-package-boundary.mjs`'s 4 prohibitions; without it, M3-3a will inevitably see "throw Author in too" sprawl (`13` §3's 🔧 six components are the trigger).
3. **It incidentally solves §1.3's starting point problem**: once `packages:` field is added, `packages/tokens`, `packages/ui`, `packages/og-image` three empty shells are in place, M3-2/M3-3a/M3-4 can run in parallel (P-a), three-week timebox only then has slack.

**Checklist work for second card M3-5 can be done early, but not recommended to start early**: overlay checklist depends on package boundaries fixed by M3-2–M3-4; early classification would write "theme path" wrong, rework cost exceeds waiting.

---

## 10. Change control and references

- After this plan freezes, **adding scope** (new packages, new primitives, new deployment targets, new gate thresholds) must first append a `decision-log.md` entry (suggested numbering **D-0116 · M3 scope freeze**), clarify "which exit it serves", then update §2 master table and board.
- **Reduce scope** in §2.4 order, no skipping.
- Four-piece evidence set per card handoff: `git diff --stat` (boundary proof) + acceptance command output + artifacts/screenshots + rollback command; missing any, return.
- This card does not modify `risks.md` / `decision-log.md` / any product code; §8.2 / §8.1 suggested registry items to be backfilled at M3-1 start or after PO decision.

**Reference list**: `12-product-charter.md` §5/§M3/§7-8; `13-package-boundaries.md` §1–§6; `19-m2-plan.md` §1.3/§6/§8.2; `20-m2-resplit.md` §2; `decision-log.md` D-0100/D-0107/D-0112–D-0115; `risks.md` R-44/R-45/R-46; `docs/_reviews/M2-12/audit.md`, `M2-12/a11y-ci.md`, `M2-13b/report.md`.
