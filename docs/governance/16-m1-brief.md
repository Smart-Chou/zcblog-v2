# 16 · M1 Brief: Design System Skeleton

> Status: M1 Kickoff Note · 2026-11-02
> Upstream: `12-product-charter.md` (M0 PASS), `04-architecture.md`, `06-performance-budget.md`, `13-package-boundaries.md`
> Principle: **M1 only does skeleton, no full-site redesign**. Goal: let subsequent 64 atoms, C-layer pages, i18n have unified tokens and component contracts to rely on.

---

## 1. Goal

Use 3 weeks to establish a **compilable, checkable, regressible** design system skeleton:

1. `DESIGN.md` becomes single source of truth for design (visual narrative + tokens + component rules + prohibitions).
2. Tokens compile from JSON to CSS variables, support light/dark, components no longer hard-code colors/spacing/radius.
3. 12 core atoms implemented, with props/slots/states/a11y docs.
4. One design experiment page `/design/atoms` shows all states of all atoms.
5. Playwright visual baseline + axe accessibility checks enter gate.

**Not doing**: full 64 atoms, page redesign, C-layer showcase pages, 10 locales, npm packaging.

---

## 2. Inputs and Constraints

| Input | Purpose |
|---|---|
| `docs/04-architecture.md` | Layering and Dependency Direction |
| `docs/06-performance-budget.md` | JS/CSS/LCP/CLS Budget |
| `docs/13-package-boundaries.md` | Component Hierarchy and Package Boundaries |
| `docs/14-feature-parity.md` | M3E / component scope |
| Existing `src/styles/`, `src/components/UI/` | Current state & reusable pieces |
| `_design/stitch-baseline/`（Stitch 33 screens + CSS manual v1.2.0） | **M1 visual baseline**; palette / Newsreader / 1200·780 / 4–16px radius |
| Shirone's `DESIGN.md` / `atomic-structure.md` | Borrow mechanisms only, not skins or copy |

Constraints:

- Astro + native CSS (CSS variables + `src/styles/` split by module); **no Tailwind**; no Svelte 5.
- No new runtime dependencies; use existing Playwright for visual regression.
- Keep article page JS gzip p95 ≤ 40KB.
- All components consume semantic tokens only; never write palette/hex directly.
- Final design calls rest with the PO (user); `blog-design` provides proposals and evidence.

---

## 3. Artifacts

### 3.1 `DESIGN.md`（v1.0）

Must include at least:

1. **Visual narrative**: what temperament this design has, what content it serves, what it rejects (anime-style skins, stacked glassmorphism, meaningless gradients).
2. **Principles**: content first, restraint, readability > decoration, consistent light/dark, motion serves comprehension.
3. **Token table**: color, font, font size, line height, font weight, spacing, radius, shadow, motion, breakpoints, z-index.
4. **Component hierarchy**: atom → molecule → organism → page; allowed dependency directions.
5. **Component spec template**: purpose, props, slots, states, a11y, tokens used, prohibitions.
6. **Prohibitions**: hard-coded colors, arbitrary radii, unlabeled icon buttons, color-only state signaling, infinite animations.
7. **Change process**: token change → affected component list → screenshot baseline → QA.

### 3.2 Token schema

Suggested directory structure:

```
src/styles/tokens/
├── tokens.json # single source of truth (palette + semantic)
├── build-tokens.mjs     # JSON → CSS variables
└── tokens.css # generated artifacts, do not edit manually
```

Naming conventions:

- Raw palette: `--palette-neutral-900`, `--palette-accent-500` (only tokens.css allowed).
- Semantic tokens: `--color-bg-canvas`, `--color-fg-default`, `--color-border-subtle`, `--color-accent-solid`.
- Sizes: `--space-1`... `--space-12` (4px base), `--radius-sm/md/lg`, `--shadow-1/2`.
- Fonts: `--font-sans`, `--font-serif`, `--text-xs/sm/base/lg/xl/2xl`, `--leading-tight/normal/relaxed`.
- Motion: `--duration-fast/base/slow`, `--ease-standard/emphasized`.
- Breakpoints: `--bp-sm/md/lg/xl` (CSS still uses media queries; tokens only for documentation and JS consumption).

Rules:

- Components may only use semantic tokens; palette appears only in tokens.css.
- Light/dark modes override semantic tokens via `[data-theme="dark"]`, without duplicating component styles.
- Generated artifact `tokens.css` committed to git; build fails if tokens.json changed but tokens.css not updated.

### 3.3 12 core atoms

| # | Atom | Minimal spec |
|---|---|---|
| 1 | Button | primary / secondary / ghost / danger; sm/md/lg; hover/active/disabled/loading; `aria-busy`; focus ring |
| 2 | Link | inline / nav / external; focus-visible; external link indicator not color-only |
| 3 | Tag | static / removable; selected state; keyboard operable (when removable) |
| 4 | Input | text/email/search; label, hint, error; disabled/readonly; error uses `aria-describedby` |
| 5 | Card | header/body/footer slots; interactive variant; keyboard accessible when whole card clickable |
| 6 | Icon | size/tone; decorative default `aria-hidden`; label required when semantic |
| 7 | Avatar | Image/initial fallback; sizes; alt rules |
| 8 | Divider | horizontal/vertical; decorative `role="presentation"` |
| 9 | Breadcrumb | `nav aria-label`; current page `aria-current="page"`; separators decorative |
| 10 | Pagination | prev/next/page; current page `aria-current`; disabled state |
| 11 | Alert / Callout | info/success/warning/danger; `role="status"` or `alert`; does not auto-dismiss |
| 12 | Skeleton | text/block/circle; `aria-hidden`; no flash under reduced-motion |

Each atom must have:

- `.astro` implementation + typed props;
- Design experiment page example (all states);
- Doc sections (purpose / props / slots / states / a11y / tokens used / prohibitions);
- At least one visual baseline screenshot;
- No client-side JS (unless interaction requires it, e.g., removable Tag).

### 3.4 Design experiment page

- Route: `/design/atoms` (preview/dev builds only; production may `noindex`).
- Content: 12 atoms × all states × light/dark × desktop/mobile.
- Purpose: stable fixtures for visual regression; one-page overview during review.
- Not in main nav; not in sitemap.

### 3.5 Visual regression baseline

- Playwright `toHaveScreenshot`。
- Viewports: 390×844, 768×1024, 1440×900.
- Themes: light + dark; motion: `prefers-reduced-motion: reduce`.
- Dynamic content (time, random) masked; screenshot after fonts load.
- Baseline dir: `e2e/__screenshots__/design-atoms/`.
- Baseline updates require `--update-snapshots` + manual diff review; no CI auto-update.

### 3.6 a11y & performance gates

- `@axe-core/playwright` scans `/design/atoms`: 0 critical / 0 serious.
- Keyboard walkthrough: Tab order, focus visible, Esc to close (if overlay).
- Contrast: body ≥ 4.5:1, large text ≥ 3:1.
- No layout-shift animation under `prefers-reduced-motion`.
- New JS: 0 per atom by default; interactive atoms track gzip size separately.
- Article page JS p95 still ≤ 40KB.

---

## 4. Card breakdown (`blog2` board)

| Card | Title | Owner | Dependency | Delivery |
|---|---|---|---|---|
| M1-1 | DESIGN.md + token schema | `blog-design` | — | DESIGN.md v1.0, tokens.json draft |
| M1-2 | Token compile + light/dark | `blog-design` / `blog-platform` | M1-1 | build-tokens.mjs, tokens.css, validation script |
| M1-3 | 12 atoms implemented + `/design/atoms` | `blog-fe` | M1-2 | 12.astro files + experiment page |
| M1-4 | atom documentation + visual baseline | `blog-fe` / `blog-design` | M1-3 | documentation pages, screenshot baseline |
| M1-5 | a11y/performance/visual gate + M1 review | `blog-qa` | M1-4 | PASS/REQUEST_CHANGES/ABORT + evidence |

Rules:

- Implementer ≠ Acceptor; M1-5 is read-only source code.
- Each card includes "impact directory / acceptance command / rollback point".
- When token changes span multiple cards, update M1-1 schema first, then components; hard-coding in components before backfilling is prohibited.

---

## 5. Exit criteria (M1 PASS) — Status 2026-11-03

- [x] `DESIGN.md` persisted and upgraded to v1.1.0, including token tables, component rules, prohibitions, and change processes.
- [x] `tokens.json` → `tokens.css` reproducible build; G-T1/G-T3 passed (10/10).
- [x] All 12 atoms implemented, `/design/atoms` shows all states (408 pages build passed).
- [x] Hard-coded colors/spacing/radius in `src/components/` = 0 (verify-atoms A2/A7, 18/18).
- [x] 12 atom documentation pages completed (props/slots/states/a11y/example) → `t_469dd831` (M1-6, commit `f00a70c`)
- [x] Visual baseline covers 3 viewports × light/dark (72 images, D-0104 accepts local-only).
- [x] axe 0 critical / 0 serious; keyboard audit passed (55/55).
- [x] Article page JS p95 34.5KB gz ≤ 40KB; 0 new runtime dependencies.
- [x] PO signed off on visual direction (D-0104); QA issued PASS (`_reviews/M1-5-gate.md`).

> **M1 Status: ✅ PASS (2026-11-03).** 9/9 exit criteria met; item 5 supplemented by `t_469dd831`; after two crashes of the PM reviewer worker, the orchestrator independently verified PASS (D-0107).

---

## 6. Open issues (to be resolved within M1)

1. Final body font selection: self-hosted subset of Newsreader (Stitch baseline) vs existing DM Serif Display; must measure LCP and CLS.
2. Accent color: whether to reuse M3E accent or use a more restrained single color + one accent color.
3. Whether dark mode follows system default or defaults to light mode.
4. Atom props naming convention (unified semantics for `variant` / `tone` / `size`).
5. Whether `/design/atoms` ships with production build (recommended but `noindex` for online acceptance).
