# 13 · Package boundary audit (package audit draft v0.1)

> Basis: Scoring existing components and scripts in zcblog-v2 based on the Four Questions.
> Conclusion first: **Do not split packages now.** Fix cross-layer violations and build the workspace skeleton first, then migrate pure primitives into `ui` following a "delivery-driven" approach; release only when a second consumer appears.

---

## 1. The Four Questions

A module is only worthy of becoming an independent npm package if it passes all four questions:

1. **Is there a second consumer?** (demo site, another site, someone else's site; if only the current site → all △)
2. **Is the interface stable?** (input/output does not depend on site `config` / `data` / `content`)
3. **Can it be tested independently?** (no import of site code, runs without keys/network)
4. **Is the lifecycle independent?** (upgrade/source change frequency differs from the theme)

If it fails, treat it as an **internal repository module** (boundaries + test, but no release cost).

---

## 2. Key findings: three cross-layer couplings (fix before decoupling)

Correction: these are not "violating existing rules"—your repository has no atomic layering rules yet; they are **violations relative to the proposed atomic layering rules**. Sorted by severity:

| File | Actual Reference | Issue | Severity |
|---|---|---|---|
| `UI/Heatmap.astro:20` | `import { registerHeatmap } from "~/scripts/heatmap"` | UI components directly register browser behaviors (DOM/events/persistence) in client `<script>`, violating the rule that "atoms/molecules do not own browser state"; behavior and rendering are mixed in one component | **High** (misplaced behavior ownership) |
| `UI/Search.astro:265-266` | `import "…/../../scripts/search-template.js"` (actually resolves to `src/scripts/search-template.js`, not repo root `scripts/`) | Cross-layer relative references (should use `~/` alias), and UI components directly depend on independent client scripts; poor cohesion between templates and components | **Medium** (fix aliases first, then decide on sinking) |
| `Article/PostCard.astro:3` | `import PostLayout from "~/layouts/PostLayout.astro"` | Component layer reverse-depends on `layouts/` directory; however, `PostLayout` is just a `<div class="post-card content-box">` wrapper, and its naming implies a page skeleton | **Low** (just sink the wrapper) |

Fixes (in order):

1. **Heatmap**: components only handle rendering `data-posts`; move `registerHeatmap` calls to page/layout client scripts, or promote Heatmap to an organism (allowed to own behavior).
2. **Search**: first change to `~/scripts/search-template`; then move the template into `src/components/UI/search/` or `src/utils/` so the component and template sit at the same level.
3. **PostCard**: sink the div wrapper of `PostLayout` into `UI/PostCardShell.astro` (or inline it directly); `layouts/` keeps only the page skeleton.

**Fix status (2026-11-02, executed)**:

- `Heatmap`: component only renders; `registerHeatmap()` moved to the client script of `Pages/ArchivesContent.astro`.
- `Search`: `src/scripts/search-template.js` moved to `src/utils/search-template.js`, import changed to `~/utils/search-template.js`.
- `PostCard` / `TagsPostCard`: switched to `UI/PostCardShell.astro`; `layouts/PostLayout.astro` kept as a compatibility shell (internally delegates to PostCardShell).
- Verification: `astro build` 407 pages pass; Playwright live check shows `/archives/` heatmap rendering (3 child nodes, 21KB DOM), `/blog/1/` all 9 cards carry `post-card content-box`, search modal opens; console shows 0 errors, 0 failed requests.
- Also: fixed 4 pre-existing type errors in `astro check` (Toc closure narrowing ×2, FilterControls `img.src` ×1, Posts vs content schema type drift ×1), now **0 errors / 6 hints**.

---

## 3. UI component matrix (`src/components/UI`)

Verdict symbols: ✅ split (internal ui package) · 🔧 decouple first, then split · ⛔ keep in theme (data/config binding) · ❓ too small/TBD

| Component | Dependency shape | Q2 interface | Q3 test | Q4 lifecycle | Result |
|---|---|---|---|---|---|
| Badge | Zero dependencies | ✅ | ✅ | ✅ | ✅ |
| Button | Zero dependencies | ✅ | ✅ | ✅ | ✅ |
| EmptyState | Zero dependencies | ✅ | ✅ | ✅ | ✅ |
| PageHeader | Zero dependencies | ✅ | ✅ | ✅ | ✅ |
| TypewriterText | Zero dependencies | ✅ | ✅ | ✅ | ✅ |
| Card | astro / assets | ✅ | ✅ | ✅ | ✅ |
| Archive | Zero dependencies | ✅ | ✅ | ✅ | ✅ |
| Pagination | Icons/DynamicIcon | ✅ | ✅ | ✅ | ✅ |
| QrCard | Icons + assets | ✅ | ✅ | ✅ | ✅ |
| CardGrid | Card + image-map | ✅ | ✅ | ✅ | ✅ |
| FriendPill | assets | ✅ | ✅ | ✅ | ✅ |
| DonatorsList | Icons + assets | ✅ | ✅ | ✅ | ✅ |
| Author | assets + Icons + `~/config` | ✗ | ✗ | ✅ | 🔧 (remove config) |
| Notice | `~/config` + i18n | ✗ | △ | ✅ | 🔧 (config to props) |
| Watermark | `~/config` | ✗ | ✅ | ✅ | 🔧 (config to props) |
| WalineComment | `~/config` + `@waline/client` | ✗ | △ | ✅ | 🔧 (move into comments package) |
| Search | scripts + i18n + lifecycle | ✗ | ✗ | ✅ | 🔧 (fix cross-layer first, move into search package) |
| Heatmap | `~/scripts/heatmap` | ✗ | ✗ | △ | 🔧 (fix cross-layer first) |
| Donate | `~/config` + i18n | ✗ | ✗ | △ | ⛔ (payment/QR code, site-specific) |
| EssayItem | image-map | ✅ | △ | △ | ⛔ (moments data entity) |
| FriendCard | image-map | ✅ | △ | △ | ⛔ (friend-links data entity) |
| Hitokoto | page-lifecycle | △ | ✗ | △ | ⛔ (hitokoto, site-specific) |
| ServiceCard | Badge + `~/config/services` | ✗ | △ | △ | ⛔ (services data entity) |

> **D-0101 Supplement**: Link exchange / Essays / Sponsorships as **built-in product pages**; page layout and empty states enter the theme. However, `Donate`'s payment accounts/QR codes and `FriendCard`/`EssayItem`'s data are still injected via site config or data adapters, rather than baking marxchou's private data into the general package. `Donate` remains an unseparated general UI package, with pages provided by the theme.

---

## 4. Script Matrix (`scripts/`)

| Scripts | Q2 interface | Q3 test | Q4 lifecycle | Result |
|---|---|---|---|---|
| fetch-bangumi / douban / talks / friends / popular / site-stats | △ (bound to API and keys) | ✗ (requires network/keys) | ✅ | 🔧 (connector package, move credentials to env) |
| normalize-frontmatter | △ (bound to current site schema) | ✅ | ✅ | 🔧 (Semi-generic, splittable but keep for now) |
| pagefind | ✅ | △ | ✅ | 🔧 (Merge into search package) |
| indexnow-submit | ✅ | ✅ | ✅ | ✅ (Generic SEO CLI, but too small; defer) |
| new-post | △ (Site scaffold) | △ | ✅ | ⛔ (Merge into future content CLI) |
| compute-sri | ✅ | ✅ | ✅ | ❓ (Generic but too fragmented; keep internal for now) |
| generate-icons | ✗ | △ | △ | ⛔ (Site-specific) |
| verify-build / verify-data / gates | ✗ | ✅ | ✅ | ⛔ (QA tool, belongs to testing, not a functional package) |
| snapshot-theme | ✗ | △ | △ | ⛔ (Site-specific) |
| link-check / check-personalization | ✗ | ✅ | △ | ⛔ (Site-specific inspection) |

---

## 5. Target package sketch (internal workspace, do not release yet)

```
packages/
  tokens/ # Design tokens (CSS variables, currently scattered in styles/, need collection first)
  ui/ # 12 ✅ primitives + subsequent atoms (Button/Card/Badge/Pagination/QrCard/...)
  comments/ # Waline wrapper (🔧 after config decoupling)
  search/ # Pagefind glue + Search component (fix cross-layer first)
  og-image/ # satori OG generation (src/integrations/og-image.ts, only "others actually use this" in this audit)
  connectors/ # bangumi/douban/talks/friends etc. (after credentials env-ified)
  theme/ # theme core (last)
apps/
  blog/ # this site (sole consumer)
  demo/ # empty site fixture, smoke test package mode
```

**In this audit, `og-image` is the package closest to having a "second consumer"**—OG image generation is a generic requirement with clean interfaces and no data coupling, making it ideal for the first extraction to validate the entire workspace workflow.

---

## 6. Action Sequence

1. **Fix three cross-layer coupling issues** (§2, by severity): Sink Heatmap behavior → Align Search template to same layer → Sink PostCard wrapper. This is a prerequisite for splitting packages, but not a blocking item that must be completed all at once.
2. **Propose pnpm workspace**: empty package skeleton + `apps/blog` + `apps/demo`, first pull `og-image` in as pilot, validate monorepo workflow (versioning, CI, dual-mode smoke test).
3. **Consolidate tokens**: Converge scattered CSS variables in styles into `packages/tokens`; the UI package will depend on it.
4. **Delivery-driven migration**: Migrate the 12 ✅ primitives into `ui` one by one—migrate one, use it on the web, add a test; do not batch migrate.
5. **Release**: Wait until the demo site (the second consumer) validates the package mode before discussing npm public; until then, everything remains `private: true`.

---

## 7. Owner

- File owner: **Platform role** (schema / connectors / packaging).
- Log changes in `decision-log.md` (suggested D-0099: package boundaries and monorepo structure).
- Sync the cross-layer violation list (§2) to the frontend role as the first batch of tasks for M1 atomic refactoring.
