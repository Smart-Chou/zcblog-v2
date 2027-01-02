# DESIGN.md · zcblog Design System Source of Truth v1.2.0

> **Status**: v1.2.0 (M8-4: New §5.7 organism spec family + §5.7.1 SitePlayer) · 2026-11-12 · Version determination see §8.1
> **Owner**: `blog-design` (`docs/governance/11-team-org.md` §2) · **Acceptance**: `blog-pm` judged item by item according to §9 in this document · **Visual Direction Sign-off**: PO (Zhou Cong)
> **Upstream Documents**: `docs/governance/16-m1-brief.md` (M1 Goals and Deliverables), `docs/governance/12-product-charter.md` (Product Definition and P5 Design Contract)
> **Downstream Consumers**: `tokens.json` (M1-2), 12 core components (M1-3), component documentation and visual baseline (M1-4), gate (M1-5)
> **Superseding Relationship**: This document supersedes `zcblog-v2/.claude/DESIGN.md` (v1 skin archive, frozen and no longer updated). **In case of conflict, this document prevails.**
> **v1.2 Merged (2026-11-12)**: Incorporated preliminary drafts (`docs/governance/26-m8-4-player-spec.md`) of the site-level floating player `SitePlayer` into **§5.7**. A new "organism component specification" family has been created – components with lifecycles / cross-page singletons / third-party network dependencies cannot use §5.6's "JS 0 bytes + props render" criteria. Simultaneously, expanded the semantics of `--z-overlay` (§3.11), added row 16 to the layer table (§4.5), registered three implementation exceptions (§6.2 X6), and opened a numbered exception for JS budget (§7). **The token values and keys in §3 remain unchanged**, so the 1.2.0 version sync for `tokens.json` is only for version number consistency, not color value/metric changes; the visual baseline is not re-issued.
> **v1.1 Merged (2026-11-02)**: PO provided preliminary UI (see `docs/governance/17-stitch-baseline.md`) for Google Stitch as the M1 visual baseline. `tokens.json` has been implemented according to it. This document's §3.3–§3.12 have been rewritten according to the same JSON (this card) – **the documentation and JSON are now a single set of values**, eliminating the "which one prevails" fallback. Differences, derivations, and original values can be found in §3.14 (history).
> **CSS Architecture (D-0100, 2026-11-02)**: Tailwind removed; components use Astro scoped styles / `src/styles/` native CSS; tokens follow `tokens.json → tokens.css`; no utility classes, `@apply`, `@theme`.
> **Nature**: This is a **contract**, not an inspiration board. Items written here must be machine-checkable or verifiable by a third party.

---

## 0. How to use this document

| Who are you | Which sections to read | What will you produce |
|---|---|---|
| `blog-design` (Revision) | All | DESIGN.md New version + token change proposal |
| `blog-platform` (M1-2 Token compilation) | §3 All | `tokens.json` / `build-tokens.mjs` / `tokens.css` / Validation script |
| `blog-fe` (M1-3 Component) | §3.4–§3.11、§4、§5 | 12 components + `/design/atoms` experimental page |
| `blog-qa` (M1-5 Gate) | §6、§8.4、§9 | Hard-coded check, baseline review, `PASS`/`REQUEST_CHANGES` |
| `blog-pm` (Acceptance) | §9 primarily, §3.2 and §4.2 secondarily | Judge item by item according to acceptance criteria |
| PO (Zhou Cong) | §1、§2、§3.3 | A one-sentence judgment: "Does this vibe fit?" |

**Three reading conventions**

1. **Numbers appearing in this document are contracts**. Changing a number means changing the contract, follow the §8 process.
2. The word **"current state" appearing in this document** is the result of evidence gathering (command output / source code line numbers), not an impression.
3. This document **does not contain component implementations**. `src/components/`, `src/pages/` are not modified by this document in any way.

---

## 1. Visual Narrative

### 1.1 One sentence

> **A well-worn, warm-toned notebook: vermilion ink, serif titles, ample whitespace. Both light and dark shades resemble the same object under different lighting.**

The existing "warm paper + vermilion + serif" aesthetic of the original site (theme "Dogeared") is an asset. v1.0 **will not change the skin**, only upgrade it from "a set of nice CSS" to "a reusable, checkable, upgradable contract." After productization, this aesthetic will serve not just one person's blog, but "Chinese personal sites with 50–500 articles" (`docs/governance/12-product-charter.md` §3.2).

### 1.2 What content to serve

| Content | What design should do | What design must not do |
|---|---|---|
| Long articles (1500–10000 words, mixed Chinese/English) | Ensure reading continuity: line height 1.8 (`--leading-relaxed`), body max 68ch, table of contents not distracting | Interrupt paragraphs with decorations; fragment body with large color blocks |
| Code blocks / Tables / Formulas | Clearly distinguish "blocks" from "text": recessed surfaces + monospace font | Add a colored left border to code blocks (§6 prohibition) |
| Lists and Archives (9–12 cards per page) | Distinguish title, summary, and metadata at a glance | Card within a card; add shadow to each card |
| Showcase pages (Projects / Devices / Albums / Anime Tracking) | Allow stronger visual expression, but still within the same token set | Start a new color scheme; introduce a second accent color |
| 10 locale（zh-CN/zh-TW/en/ja/ko/fr/de/es/pt-BR/ru） | Typography applies to both CJK and Latin; font family roles are fixed | Write a separate set of font sizes/line heights for a specific language |

### 1.3 What is explicitly rejected

One-sentence standard: **Any visual element added "to make the page look more expensive" must first answer "What has it helped the reader understand?"**

| Rejection | Why | Alternative approaches |
|---|---|---|
| Anime skins / flashy theme market style | Conflicts with the product positioning of "content-focused personal sites" ("`12` §3.3 have already listed "templates that are just pretty" as non-users") | A restrained editorial style that wins through typography |
| Stacked glass skeuomorphism, multi-layer backdrop-blur | High composition cost on mobile; `06-performance-budget.md` §2's CSS/JS budget is already tight | Use "surface + 1px border + single-layer shadow" to express hierarchy |
| Meaningless gradients / gradient text | Irrelevant to the "ink and paper" metaphor, and `background-clip:text` has contrast risks | Use font weight, font size, and vermilion for emphasis |
| Scroll-jacking, parallax, entrance animations | Directly harms LCP/TBT (D-0088 deleting opening animations, D-0094 removing transparent entrances are lessons learned from this) | Only state transitions (hover/focus/expand) |
| Dashboard-style large numbers + small labels + colored icons | Turning a blog into a SaaS backend | Numbers use body text color, labels use muted text |
| Second set of saturated accent colors | The power of accent colors comes from scarcity (One Accent Rule) | Semantic states use success/warning/danger's three colors, and **only for states** |

### 1.4 Brand memory points (three items, reviewed first)

1. **Warm paper background `#fdf9f2` (`paper-50`)**: Not pure white, nor beige. Dark is cold ink `#121316` (`ink-950`), not pure black.
2. **Terracotta `#a6331b` (`accent-500`; dark uses `accent-400` `#e05d43`)**: Only for emphasis (links, main buttons, selected states, focus rings), with single-screen area ≤10%.
3. **Serif titles + Sans-serif body + Monospace code**: Three families maximum, never introduce a fourth.

---

## 2. Design principles

Seven items. Each item comes with a **criterion** - something that can be pointed out when violated, rather than "I feel it's not quite right."

| # | Principle | Criterion (checkable) |
|---|---|---|
| P1 | **Content first** | On any page, if navigation/footer/decorations are removed, the body text can still be read completely; body text area width ≤ `--measure-prose` (68ch) |
| P2 | **Restraint**: Decorative elements must have an informational responsibility | Every new visual element must be clearly specified in the component spec as to "what state/hierarchy it conveys". Cannot be specified → delete |
| P3 | **Readability > Decoration** | Body text contrast ≥4.5:1, large text ≥3:1 (§3.4.7 has tested each pair); body text line height 1.8 (`--leading-relaxed`); no forced alignment techniques other than `text-align: justify` |
| P4 | **Light and dark consistency**: Dark is a first-class citizen, not an inverted filter | Every semantic color token has a dark value; the key set of `[data-theme="dark"]` is **identical** to `:root` (§3.12 gate access) |
| P5 | **Motion serves understanding** | Only animations that explain "state change / where content comes from" are allowed; duration is `--duration-*`; must be 0 under `prefers-reduced-motion` |
| P6 | **Tokens are the only exit** | Literal colors/radii/spacings in components = violation (§6.1); components only consume semantic color + measurement tokens |
| P7 | **Design must not cripple performance** | Design system cost limit: `tokens.css` ≤ 12KB (raw, same as §7); no new runtime dependencies; no new rules added to global stylesheets (R-31 article page CSS 39.7/40KB is already at the limit) |

> P7 is not a slogan: `docs/governance/13-package-boundaries.md` §5 have already designated `packages/tokens` as an internal package for "collect first, do not release", and the implementation cost of M1 must fall within this package.

---

## 3. Token system

### 3.1 Three layers of vocabulary (first clarify which layer "semantic" refers to)

The rule of `docs/governance/16-m1-brief.md` §3.2 is "components can only use semantic tokens; palette only appears in tokens.css". This is complete for colors, but ambiguous for spacing/radii (is `--space-4` semantic?). This document splits it into three layers as a **clarification** (not modification) of 16 §3.2:

| Layer | Naming | Who is allowed to use | Value characteristics |
|---|---|---|---|
| **L0 palette** | `--palette-<hue>-<step>` | **Only `tokens.css`** | Raw color values (hex/rgba), no semantics |
| **L1 semantic (color)** | `--color-<target>-<role>[-<emphasis>]` | Components, pages, stylesheets | References L0; **the only allowed color source in components** |
| **L2 primitive (metric)** | `--space-*` / `--radius-*` / `--shadow-*` / `--text-*` / `--leading-*` / `--tracking-*` / `--font-*` / `--duration-*` / `--ease-*` / `--z-*` / `--layout-*` / `--bp-*` | Components, pages, stylesheets | Literal values (px/rem/ms/ch), which are the smallest semantic units |

**Why two layers for color, but not for metrics**: The "same role has different meanings in different contexts" for color (`accent-500` is both the primary button background and the focus ring; the same semantic needs to change to `accent-400` in dark mode), so a palette → semantic mapping is required; the `4px` for spacing is 4px everywhere, adding another layer of alias would only produce uninformative names like `--space-gap-sm`.

**The only hard rule resulting from this**:

> In components, the **color part** of `background`/`color`/`border-color`/`fill`/`stroke`/`box-shadow` can only be `var(--color-*)`;
> Literal values of `--palette-*`, `#hex`, `rgb()`/`hsl()` = violation (§6.1).

### 3.2 Naming syntax (can be directly written into the key of `tokens.json`)

**Color (semantic layer)**

```text
--color-{target}-{role}[-{emphasis}]

target    ∈ bg | overlay | fg | border | accent | ring | status | viz
role ∈ §3.4 table registered role (closed set, new role via §8)
emphasis  ∈ strong | subtle | hover | focus | disabled | solid | fg | bg | border | on-accent | inverse
```

`role` is a **closed set**: Each `--color-*` key appearing in `tokens.json` must have a row in the table of §3.4, and vice versa. **No names outside the table** - this makes "tokens.json inconsistent with DESIGN.md" a machine-checkable error.

`target` is also a **closed set**, v1.1 added `overlay`. `--color-overlay-hover` has been in `tokens.json` and §3.4.1 since v1.0, but the v1.0 target enumeration missed it: §3.4.1 counts it among the 11 bg items, but §3.2 says there are only 7 target values - this is a contradiction inherent in v1.0, v1.1 must choose one (the other option is to rename it to `--color-bg-overlay-hover`, but that would affect the token whitelist in `tokens.json` and §5.6 in 10 places, yielding zero benefit).

The two cannot be merged because their semantics are different:

- `bg-` = **background color of a certain surface** (canvas / surface / raised / sunken / muted / hover), a real piece of paper in the theme, with palette values for each shade;
- `overlay-` = **a tint applied over any surface** (works for image cards, list items, any background), using alpha to make the same value work on both dark and light backgrounds.

§3.4.1 groups both in the same category (both are "background tints", convenient for table lookups), but the target of `overlay-hover` is `overlay` - so that group is **bg 10 + overlay 1 = 11**. This is **patching existing keys into the enumeration**, not adding new semantic keys; it's handled as a patch-level documentation correction (the "new role" in the 2nd item of §8.6 refers to adding a `--color-*` key).

**Four naming guidelines**

1. **`target` expresses "what this color is painted on"**: `bg-` is background, `overlay-` is overlay, `fg-` is text/icon, `border-` is border, `accent-` is color block, `ring-` is focus ring, `status-` is status color, `viz-` is data visualization category color.
2. **`role` expresses "what semantic meaning"**, not "what component": write `--color-fg-muted`, not `--color-post-meta-text`. Component names into token names = changing components requires changing tokens.
3. **Use suffixes for states, do not invent new roles**: hover/active/disabled/selected roles are always registered in §3.4; do not invent `--color-button-hover-bg` within components.
4. **The accent group only describes "color blocks", not "text"**: Use `--color-fg-link` for text. There is only one name for the same thing (`--color-accent-text` does not exist, never add it).

**Metrics (primitive layer)**

| Family | Syntax | Units/Value rules |
|---|---|---|
| Spacing | `--space-<n>`，`n ∈ {1..12, 14, 16, 20, 24}` | **Value = n × 4px** (sole exception: none) |
| Radius | `--radius-<size>`，`size ∈ {xs, sm, md, lg, xl, 2xl, pill}` | px；`pill = 9999px` |
| Shadow | `--shadow-<1..5>` | Complete `box-shadow` value |
| Font size | `--text-<step>`，`step ∈ {xs, sm, base, lg, xl, 2xl, 3xl, 4xl, display}` | px (`display` = fixed value of 56px, **do not use `clamp()`**, for the same reason as "no fluid tokens" in §3.6) |
| Line height | `--leading-<none\|tight\|snug\|normal\|relaxed>` | Unitless multiplier (5 levels, see §3.5.3) |
| Letter spacing | `--tracking-<tight\|normal\|wide>` | em |
| Font family | `--font-<sans\|serif\|mono>` | Complete font stack |
| Font weight | `--font-weight-<regular\|medium\|semibold\|bold>` | 100–900 |
| Duration | `--duration-<fast\|base\|slow\|slower>` | ms |
| Easing | `--ease-<standard\|emphasized\|linear>` | `cubic-bezier()` / `linear` |
| Z-index | `--z-<base\|raised\|dropdown\|sticky\|overlay\|modal\|toast\|skip-link>` | Integer |
| Layout | `--layout-<content\|article\|wide\|sidebar\|toc\|header-height>` | px |
| Breakpoints | `--bp-<xs\|sm\|md\|lg\|xl\|2xl>` | px (**only for documentation and JS reading**, see §3.10) |
| Line width | `--measure-prose` | ch |

**Syntax changes from v1.0 to v1.1 (two places, both included in `tokens.json`)**

1. Line height 3 levels → 5 levels: `--leading-none` (1, single-line controls) and `--leading-snug` (1.4, subheadings) are **new keys**; `tight / normal / relaxed` is retained but its value changed (1.25 / 1.65 / 1.8, see §3.5.3). **Note that `--leading-snug` has a different value than the identically named key on the old site** (old site 1.3, new level 1.4); §3.13 is registered.
2. Layout family: `--layout-medium` (668px, zero-consumption side, never included in `tokens.json`) is retired and replaced by `--layout-article` (780px, reading column); `--layout-content` changed from 860 to 1200 (Stitch container).

**Dark overlay method (only way to write)**

```css
:root { --color-bg-canvas: var(--palette-paper-50); /* … */ }
[data-theme="dark"] { --color-bg-canvas: var(--palette-ink-950); /* Only override colors */ }
```

Four accompanying rules:

1. **Only override colors**. Appearance of non-`--color-*` keys in the `[data-theme="dark"]` block = violation (dark mode does not change spacing/radius/font size).
2. **Key sets must be equal**: Each `--color-*` in `:root` must have a corresponding override in the dark block (§3.12 gate 2).
3. **Components unaware of theme**: Component CSS with `[data-theme="dark"]` or `prefers-color-scheme` = violation. Theme switching only happens at the token layer.
4. **Theme driven by `data-theme`** (on `html` element), "Follow system" is a one-time parse at startup, not dual-layer CSS.

---

### 3.3 L0 Palette (raw colors, only allowed for `tokens.css`)

**Step rules**: `step` is "luminance index" - higher numbers are darker, **granularity 50**, unused steps are undefined (no full ramp). Granularity changed from 25 in v1.0 to 50 because Stitch's actual color count can't support 25 steps: forcing it would create false precision of "0.3% luminance difference between adjacent steps". The rules themselves (sparse, no full ramp, monotonic luminance) remain unchanged.

**Two hues**: `paper` (warm paper, hue ≈35°) for all neutrals in light themes; `ink` (cold ink, hue ≈220°) for all neutrals in dark themes. The same step number in both ramps represents **the same luminance rank**, not the same color - this is an intentional design of "warm paper by day / cold ink by night" (§3.14 is the archive of this split). Forcing it into a single `neutral` would mean "the same step number has different hues in light/dark", which is exactly the ambiguity the palette layer should avoid.

**Source of values**: 43 keys = **30 Stitch baseline original values** + **7 values derived to pass WCAG thresholds** (§3.14.2 lists original values and rationale one by one) + **6 viz categorical colors** (reused from old site, Bangumi already uses them semantically, no reason to change).

**The 3rd column is reverse-looked up from `tokens.json`**: the script iterates through the values of 52 semantic keys in light/dark to see who references each palette key (`(l)` = light, `(d)` = dark). The 4 keys marked "**No consumer**" are original Stitch values but currently not referenced by any semantic keys (`paper-300` is the original hairline value, `ink-700/900/975` is a dark intermediate fallback), they are kept so that re-tuning intermediate values in M2 doesn't require going back to the baseline to find hex codes - **this is not an omission**.

#### 3.3.1 paper (warm paper: all neutrals for light themes, 11 steps)

| step | Value | Consumed by which semantic keys (light / dark) |
|---|---|---|
| 0 | `#ffffff` | accent-subtle(l)、bg-raised(l)、bg-surface(l)、fg-on-accent(l) |
| 50 | `#fdf9f2` | bg-canvas(l)、bg-selected(l)、fg-inverse(l)、status-danger-bg(l)、status-danger-border(l)、status-success-bg(l)、status-success-border(l)、status-warning-bg(l)、status-warning-border(l) |
| 100 | `#f7f3ec` | bg-hover(l)、bg-sunken(l)、status-info-bg(l) |
| 150 | `#f2ede4` | bg-muted(l) |
| 200 | `#ebe4d8` | border-subtle(l) |
| 300 | `#ded3c1` | **No consumer** |
| 400 | `#a39c91` | fg-disabled(l) |
| 450 | `#998f7e` | border-default(l)、status-info-border(l) |
| 600 | `#866b66` | border-strong(l)、fg-muted(l)、fg-subtle(l)、status-info-solid(l) |
| 800 | `#58413c` | fg-code(l)、fg-default(l)、status-info-fg(l) |
| 950 | `#1c1c18` | bg-inverse(l)、fg-heading(l) |

#### 3.3.2 ink (cold ink: all neutrals for dark themes, 15 steps)

| step | Value | Consumed by which semantic keys (light / dark) |
|---|---|---|
| 0 | `#f0ede6` | bg-inverse(d)、fg-heading(d) |
| 100 | `#c8c3b8` | fg-code(d)、fg-default(d)、status-info-fg(d) |
| 200 | `#a39d91` | fg-subtle(d) |
| 300 | `#8c867a` | border-strong(d)、fg-muted(d)、status-info-solid(d) |
| 450 | `#616876` | border-default(d)、status-info-border(d) |
| 500 | `#5f5a50` | fg-disabled(d) |
| 700 | `#3d4350` | **No consumer** |
| 775 | `#2a2e38` | border-subtle(d) |
| 800 | `#262932` | bg-raised(d) |
| 825 | `#22252c` | accent-subtle(d)、bg-hover(d)、bg-sunken(d)、status-info-bg(d) |
| 840 | `#20232b` | bg-muted(d) |
| 875 | `#1a1c22` | bg-surface(d) |
| 900 | `#15181e` | **No consumer** |
| 950 | `#121316` | bg-canvas(d)、bg-selected(d)、fg-inverse(d)、fg-on-accent(d)、status-danger-bg(d)、status-danger-border(d)、status-success-bg(d)、status-success-border(d)、status-warning-bg(d)、status-warning-border(d) |
| 975 | `#0d0e11` | **No consumer** |

#### 3.3.3 accent (terracotta: brand emphasis, shared ramp for light/dark, 5 steps)

| step | Value | Consumed by which semantic keys (light / dark) |
|---|---|---|
| 300 | `#f0745b` | accent-solid-hover(d)、fg-code-accent(d)、fg-link-hover(d)、status-danger-fg(d) |
| 400 | `#e05d43` | accent-solid(d)、accent-subtle(d)、bg-selected(d)、border-accent(d)、fg-link(d)、ring-focus(d)、status-danger-bg(d)、status-danger-border(d)、status-danger-solid(d) |
| 500 | `#a6331b` | accent-solid(l)、accent-subtle(l)、bg-selected(l)、border-accent(l)、ring-focus(l)、status-danger-bg(l)、status-danger-border(l)、status-danger-solid(l) |
| 600 | `#8e2a17` | accent-solid-hover(l)、fg-link(l) |
| 700 | `#77230f` | fg-code-accent(l)、fg-link-hover(l)、status-danger-fg(l) |

> **Danger does not add hue** ("no second red"): Error color reuses vermilion (a decision made in old DS), so there's no danger ramp in this section - `--color-status-danger-*` all point to `accent-*` (light solid/fg uses 500/700, dark uses 400/300). This also constrains "don't introduce another red just for warnings".
>
> **Info does not have a fourth hue**: `--color-status-info-*` points to `paper` / `ink` neutrals (light solid=600 / fg=800 / bg=100 / border=450; dark solid=300 / fg=100 / bg=825 / border=450). Rationale: This system's a11y rules already disallow "expressing status solely by color" (§6.1 N4), info can be distinguished by icons + text; an extra hue would push the editing style towards dashboards (§1.3).

#### 3.3.4 success (status: success, 3 steps)

| step | Value | Consumed by which semantic keys (light / dark) |
|---|---|---|
| 300 | `#4caf50` | status-success-bg(d)、status-success-border(d)、status-success-fg(d)、status-success-solid(d) |
| 500 | `#2e7d32` | status-success-bg(l)、status-success-border(l)、status-success-solid(l) |
| 700 | `#27762b` | status-success-fg(l) |

#### 3.3.5 warning (status: warning, 3 steps)

| step | Value | Consumed by which semantic keys (light / dark) |
|---|---|---|
| 500 | `#ed6c02` | **No consumer** |
| 550 | `#ea6a00` | status-warning-bg(d)、status-warning-bg(l)、status-warning-border(d)、status-warning-border(l)、status-warning-fg(d)、status-warning-solid(d)、status-warning-solid(l) |
| 700 | `#bd4000` | status-warning-fg(l) |

#### 3.3.6 viz (data visualization categorical colors, not theme-dependent, 6 steps)

| step | Value | Consumed by which semantic keys (light / dark) |
|---|---|---|
| wish | `#ec4899` | viz-wish(d)、viz-wish(l) |
| watched | `#22c55e` | viz-watched(d)、viz-watched(l) |
| watching | `#f97316` | viz-watching(d)、viz-watching(l) |
| on-hold | `#eab308` | viz-on-hold(d)、viz-on-hold(l) |
| dropped | `#ef4444` | viz-dropped(d)、viz-dropped(l) |
| unknown | `#6b7280` | viz-unknown(d)、viz-unknown(l) |

**Two Hard Rules**

1. `--palette-*` is only allowed on `tokens.css` (§3.12.3 G-T4). Appearing in components, pages, or other stylesheets is a violation (§6.1).
2. **Monotonic luminance**: For each hue, in step order, relative luminance strictly decreases (script in Appendix C runs this). New steps must not break monotonicity - this is the only evidence for the statement "step = luminance index".

> **v1.0's "zero-drift commitment" is void**: v1.0's 19 neutral values were all from the old site, migration produced no color difference; v1.1 switched to Stitch baseline, causing **visual changes across the entire site** (warmer paper, colder darks, brighter vermilion). This isn't a superficial skin change, but the PO-specified visual baseline (starting with §3.14), at the cost of needing to re-evaluate the M1-4 visual baseline.

---

### 3.4 L1 Semantic Color Table (component's only available colors)

The following 52 keys = all entries of `tokens.json`'s `semantic.light` / `semantic.dark` (**bg 10 + overlay 1 + fg 11 + border 4 + accent/ring 4 + status 16 + viz 6**). **Unnamed outside the table**.

The value column lists **actual references**, not palette numbers:

- `paper-600` is `var(--palette-paper-600)`;
- `color-mix(accent-500 8%, paper-50)` is `color-mix(in oklab, var(--palette-accent-500) 8%, var(--palette-paper-50))`;
- `rgba(...)` / `#rrggbbaa` are the **only literals** in the token (three overlays with alpha: `bg-surface-translucent` / `overlay-hover` / `bg-scrim`). Palette does not accept alpha (structure constraint 2 of §3.12), so these must be literals.

**Key name and purpose columns are the contract** (G-T3 parses by row-start key name); the true source of values in the value column is `tokens.json` - change values by first changing the JSON, then backfilling this table (③ of §8.2).

#### 3.4.1 Background and Overlays (bg 10 + overlay 1 = 11)

| token | light | dark | Purpose |
|---|---|---|---|
| `--color-bg-canvas` | `paper-50` | `ink-950` | Page background |
| `--color-bg-surface` | `paper-0` | `ink-875` | Card / content box |
| `--color-bg-surface-translucent` | `#fdf9f2ee` | `#1a1c22ee` | Surface overlaying images (the only solid color with alpha) |
| `--color-bg-raised` | `paper-0` | `ink-800` | Floating layers: dropdowns, popups, toasts |
| `--color-bg-sunken` | `paper-100` | `ink-825` | Code blocks, table headers, inline code snippets |
| `--color-bg-muted` | `paper-150` | `ink-840` | Section background, secondary containers |
| `--color-bg-hover` | `paper-100` | `ink-825` | **Solid background** hover (cards, navigation items) |
| `--color-overlay-hover` | `rgba(28, 28, 24, 0.04)` | `rgba(240, 237, 230, 0.04)` | **Overlay** hover (image cards, list rows, any background) |
| `--color-bg-selected` | `color-mix(accent-500 8%, paper-50)` | `color-mix(accent-400 12%, ink-950)` | Selected row / selected tag / `::selection` |
| `--color-bg-inverse` | `paper-950` | `ink-0` | Inverted surface (tooltips) |
| `--color-bg-scrim` | `rgba(18, 19, 22, 0.55)` | `rgba(0, 0, 0, 0.65)` | Modal mask |

> `--color-bg-hover` has the same value in light as `bg-sunken` (`paper-100`), and in dark as `bg-sunken` (`ink-825`): Stitch has no independent hover surface, hover is expressed by `border` + `shadow` (§3.8 Border Ground Rule). The key is reserved for navigation items / list rows.
>
> `--color-overlay-hover` is an **overlay**: its alpha allows it to be used on both `paper-0` cards and `paper-50` canvases, so it doesn't belong to `bg-` (see target description of §3.2).

#### 3.4.2 Foreground (fg, 11)

| token | light | dark | Purpose |
|---|---|---|---|
| `--color-fg-default` | `paper-800` | `ink-100` | Body text |
| `--color-fg-heading` | `paper-950` | `ink-0` | Title |
| `--color-fg-muted` | `paper-600` | `ink-300` | Secondary text: dates, meta, descriptions |
| `--color-fg-subtle` | `paper-600` | `ink-200` | Tertiary text: placeholders, footnotes |
| `--color-fg-disabled` | `paper-400` | `ink-500` | Disabled state (contrast exemption, see Appendix B) |
| `--color-fg-inverse` | `paper-50` | `ink-950` | Text on inverted surfaces |
| `--color-fg-on-accent` | `paper-0` | `ink-950` | Text on vermilion blocks |
| `--color-fg-link` | `accent-600` | `accent-400` | Links, clickable text |
| `--color-fg-link-hover` | `accent-700` | `accent-300` | Link hover / secondary button hover text |
| `--color-fg-code` | `paper-800` | `ink-100` | Inline code and code block body text |
| `--color-fg-code-accent` | `accent-700` | `accent-300` | Code emphasis (variable names, line number highlights) |

> `--color-fg-subtle` has the **same value** under light as `--color-fg-muted` (`paper-600`). Reason: The warm paper ramp only accommodates tertiary body text (heading 16.29 / default 8.95 / muted 4.64) below the 4.5 threshold (default 8.95), leaving no luminance space for a fourth level - Stitch's third level `paper-400` (2.59) cannot be used as text. The key is kept so that a separate level can be extracted after re-tuning intermediate tones for M2 (changing one value = patch). Under dark, two levels can be distinguished (6.89 / 5.14).

#### 3.4.3 Borders (border, 4)

| token | light | dark | Purpose |
|---|---|---|---|
| `--color-border-subtle` | `paper-200` | `ink-775` | Decorative 1px (cards, dividers) - **does not meet 3:1 threshold** |
| `--color-border-default` | `paper-450` | `ink-450` | **UI control borders** (input fields, checkboxes, button outlines) - ≥3:1 |
| `--color-border-strong` | `paper-600` | `ink-300` | Control hover / focused borders |
| `--color-border-accent` | `accent-500` | `accent-400` | Emphasis outlines (secondary buttons, selected cards) |

> `border-subtle` is **decorative** 1px (Stitch's original hairline value), does not meet 3:1; the border that meets the "identify control" requirement is `border-default` (3.04 / 3.32, §3.4.7). Their division of labor is documented here to prevent `border-subtle`'s 1.20 from being reported as missed testing in the future.

#### 3.4.4 Emphasis color blocks / focus rings (4)

| token | light | dark | Purpose |
|---|---|---|---|
| `--color-accent-solid` | `accent-500` | `accent-400` | Primary button background, logo background |
| `--color-accent-solid-hover` | `accent-600` | `accent-300` | Primary button hover/active |
| `--color-accent-subtle` | `color-mix(accent-500 8%, paper-0)` | `color-mix(accent-400 15%, ink-825)` | Light emphasis background (selected tag, notification bar background) |
| `--color-ring-focus` | `accent-500` | `accent-400` | `outline: 2px solid` + `outline-offset: 2px` |

> `accent-subtle` has different percentages for light/dark (light 8% / dark 15%): dark backgrounds are darker, and the same percentage would result in invisible color blocks. These are the actual values from `tokens.json`, not typos.

#### 3.4.5 Status (16 = 4 groups × 4)

| token | light | dark |
|---|---|---|
| `--color-status-success-solid` | `success-500` | `success-300` |
| `--color-status-success-fg` | `success-700` | `success-300` |
| `--color-status-success-bg` | `color-mix(success-500 12%, paper-50)` | `color-mix(success-300 14%, ink-950)` |
| `--color-status-success-border` | `color-mix(success-500 45%, paper-50)` | `color-mix(success-300 45%, ink-950)` |
| `--color-status-warning-solid` | `warning-550` | `warning-550` |
| `--color-status-warning-fg` | `warning-700` | `warning-550` |
| `--color-status-warning-bg` | `color-mix(warning-550 12%, paper-50)` | `color-mix(warning-550 14%, ink-950)` |
| `--color-status-warning-border` | `color-mix(warning-550 45%, paper-50)` | `color-mix(warning-550 45%, ink-950)` |
| `--color-status-danger-solid` | `accent-500` | `accent-400` |
| `--color-status-danger-fg` | `accent-700` | `accent-300` |
| `--color-status-danger-bg` | `color-mix(accent-500 12%, paper-50)` | `color-mix(accent-400 14%, ink-950)` |
| `--color-status-danger-border` | `color-mix(accent-500 45%, paper-50)` | `color-mix(accent-400 45%, ink-950)` |
| `--color-status-info-solid` | `paper-600` | `ink-300` |
| `--color-status-info-fg` | `paper-800` | `ink-100` |
| `--color-status-info-bg` | `paper-100` | `ink-825` |
| `--color-status-info-border` | `paper-450` | `ink-450` |

Constraint for `color-mix()`: **only allows referencing `--palette-*`** (does not allow referencing `--color-*`). This ensures no circular dependencies in the semantic layer, and the declaration order in `tokens.css` does not require topological sorting.

`danger` reuses the hue from `accent` (to "not introduce a second red" from §3.3.3); `info` does not have a fourth hue, pointing to neutral. Neither group adds new palette keys.

#### 3.4.6 Data Visualization (viz, 6)

| token | light | dark | Purpose |
|---|---|---|---|
| `--color-viz-wish` | `viz-wish` | `viz-wish` | Want to see |
| `--color-viz-watched` | `viz-watched` | `viz-watched` | Seen |
| `--color-viz-watching` | `viz-watching` | `viz-watching` | Watching |
| `--color-viz-on-hold` | `viz-on-hold` | `viz-on-hold` | On hold |
| `--color-viz-dropped` | `viz-dropped` | `viz-dropped` | Discarded |
| `--color-viz-unknown` | `viz-unknown` | `viz-unknown` | Unknown |

Same value for light/dark (categorical colors do not change with theme), all point to §3.3.6; **only used for charts/status points, not for UI semantics**.

---

#### 3.4.7 Contrast evidence (actual run, not estimation)

Each row in the table below is calculated by **parsing `tokens.json` with the script in Appendix C**: WCAG 2.x relative luminance, `color-mix(in oklab)` uses oklab interpolation (not sRGB approximation). There are no combinations "based on alpha value" in the 25 scenarios (three layered tokens do not participate in the threshold), foregrounds with alpha will be composited onto the background color first. **0 FAIL** in 25 scenarios. **Any row failing means a token error, not a documentation error.**

| Scenario | light | dark | Threshold | Result |
|---|---|---|---|---|
| fg-default / bg-canvas | 8.95 | 10.57 | ≥4.5 | PASS |
| fg-default / bg-surface | 9.39 | 9.69 | ≥4.5 | PASS |
| fg-heading / bg-canvas | 16.29 | 15.89 | ≥4.5 | PASS |
| fg-muted / bg-canvas | 4.64 | 5.14 | ≥4.5 | PASS |
| fg-muted / bg-surface | 4.87 | 4.71 | ≥4.5 | PASS |
| fg-subtle / bg-canvas | 4.64 | 6.89 | ≥4.5 | PASS |
| fg-link / bg-canvas | 5.76 | 5.15 | ≥4.5 | PASS |
| fg-link / bg-surface | 6.04 | 4.72 | ≥4.5 | PASS |
| fg-code / bg-sunken | 8.49 | 8.73 | ≥4.5 | PASS |
| fg-code-accent / bg-sunken | 6.83 | 5.37 | ≥4.5 | PASS |
| fg-on-accent / accent-solid | 4.66 | 5.15 | ≥4.5 | PASS |
| fg-on-accent / accent-solid-hover | 6.04 | 6.51 | ≥4.5 | PASS |
| fg-default / bg-selected | 8.09 | 9.39 | ≥4.5 | PASS |
| fg-inverse / bg-inverse | 16.29 | 15.89 | ≥4.5 | PASS |
| ring-focus / bg-canvas | 4.44 | 5.15 | ≥3.0 (non-text) | PASS |
| border-default / bg-canvas | 3.04 | 3.32 | ≥3.0 (non-text) | PASS |
| border-default / bg-surface | 3.19 | 3.04 | ≥3.0 (non-text) | PASS |
| border-strong / bg-canvas | 4.64 | 5.14 | ≥3.0 (non-text) | PASS |
| status-success-fg / status-success-bg | 4.60 | 5.62 | ≥4.5 | PASS |
| status-warning-fg / status-warning-bg | 4.58 | 4.97 | ≥4.5 | PASS |
| status-danger-fg / status-danger-bg | 6.21 | 5.63 | ≥4.5 | PASS |
| status-info-fg / status-info-bg | 8.49 | 8.73 | ≥4.5 | PASS |
| status-success-solid / bg-canvas | 4.89 | 6.68 | ≥3.0 (non-text) | PASS |
| status-warning-solid / bg-canvas | 3.05 | 5.80 | ≥3.0 (non-text) | PASS |
| status-danger-solid / bg-canvas | 4.44 | 5.15 | ≥3.0 (non-text) | PASS |

**Exemptions (clearly state why exempted to avoid being considered missed testing later)**

- `fg-disabled`: light **2.59** / dark **2.71** — WCAG explicitly exempts "inactive controls" (SC 1.4.3).
- `border-subtle`: light **1.20** / dark **1.37** — Decorative 1px, not responsible for "control identification"; that responsibility lies with `border-default` (3.04 / 3.32 PASS).
- `border-subtle` uses `ink-775` in dark mode (brighter relative to light's `paper-200`); this is an intentional compensation: hairlines are too dark on a dark canvas to be visible.

**Three critical lines to remember**: `border-default / bg-canvas` light **3.04**, `status-warning-solid / bg-canvas` light **3.05**, `fg-muted / bg-canvas` light **4.64** — they are all "just passing" derived values (§3.14.2's `paper-450` / `warning-550` / `paper-600`).**Before modifying any mid-tones, check these three lines first.**

**There is no longer a "fallback to §3.14" in this table**: Starting from v1.1, this table and `tokens.json` share the same values; inconsistency between them results in a gate failure (§3.12.3 G-T3 / §8.4 E3), with no dual sources of truth.

---

### 3.5 Typography

#### 3.5.1 Font families (max three)

```jsonc
"--font-sans":  "DM Sans, Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Helvetica, Arial, Source Han Sans SC, Noto Sans CJK SC, Sarasa Gothic SC, Microsoft YaHei, sans-serif, Apple Color Emoji, Segoe UI Emoji",
"--font-serif": "Newsreader, DM Serif Display, Georgia, \"Source Han Serif SC\", \"Noto Serif CJK SC\", serif",
"--font-mono":  "JetBrains Mono, IBM Plex Mono, Ubuntu Mono, Consolas, Liberation Mono, Menlo, monospace"
```

- Migration mapping: `--font-body` → `--font-sans`; `--font-heading` → `--font-serif`; `--font-mono` unchanged.
- **v1.1 Change**: Added `Newsreader` (Stitch baseline's main title font) as the first entry in the serif stack, and removed `Playfair Display` / `Times New Roman` / emoji segments — when `Newsreader` is absent, `DM Serif Display` serves as fallback, and Chinese falls back to `Source Han Serif SC`.**This adds one new font download item**; it must be measured against LCP/CLS (§10 pending 1). The sans and mono stacks remain unchanged.
- **Font selection remains an open question for M1** (`docs/governance/16-m1-brief.md` §6.1: existing fonts vs self-hosted vs system stack). This section freezes **font family roles and order** (serif for headings / sans for body / mono for code); stack contents may change, but `tokens.json` and this section must be updated simultaneously.
- Prohibit fourth family (including icon fonts): Icons must be SVG (`src/components/Icons`).

#### 3.5.2 Font size scale (9 steps, 12→56; not a geometric progression, adjacent ratios 1.11–1.38)

| token | Value | Purpose |
|---|---|---|
| `--text-xs` | 12px | Superscripts, captions, ultra-small labels |
| `--text-sm` | 14px | meta, small buttons, tables, navigation |
| `--text-base` | 16px | Body text, input fields, default buttons |
| `--text-lg` | 18px | Card titles, blockquotes |
| `--text-xl` | 20px | H4 |
| `--text-2xl` | 24px | H3 |
| `--text-3xl` | 32px | H2 |
| `--text-4xl` | 44px | H1 |
| `--text-display` | 56px | Homepage hero (**fixed value**, do not use `clamp()`) |

Migration: `--text-body` → `--text-base`; `--base-font-size` → `--text-base` (both have the same value, merged); `--text-body-sm` → `--text-sm`.

**Three value changes in v1.1**: `--text-3xl` 30→32, `--text-4xl` 36→44, `--text-display` changed from `clamp(2.5rem, 6vw, 4.5rem)` to a fixed value of 56px. The first two are +2 / +8 due to the Stitch scale (H2/H1 becomes larger, visually noticeable); the third removes fluid typography, for the same reason §3.6 does not provide fluid spacing — existing 3 hardcodes are already visually stable; switching to fluid would require changing 400+ pages without yielding verifiable benefits.

#### 3.5.3 Line height / letter-spacing / font-weight

| token | Value | Purpose |
|---|---|---|
| `--leading-none` | 1 | Single-line controls: buttons, tags, avatar initials, pagination, breadcrumbs |
| `--leading-tight` | 1.25 | Headings (h1–h4) |
| `--leading-snug` | 1.4 | Subheadings, Alert titles, Card titles (multi-line does not scatter) |
| `--leading-normal` | 1.65 | UI text, tables, code (merged old `--leading-code`) |
| `--leading-relaxed` | 1.8 | Body paragraphs |
| `--tracking-tight` | -0.02em | Headings above 32px |
| `--tracking-normal` | 0 | Body text |
| `--tracking-wide` | 0.05em | All-caps labels (h5, eyebrow) |
| `--font-weight-regular` | 400 | Body text |
| `--font-weight-medium` | 500 | Buttons, navigation |
| `--font-weight-semibold` | 600 | Headings h2–h6 |
| `--font-weight-bold` | 700 | H1 |
| `--measure-prose` | 68ch | Max body text width (P1 criterion) |

**v1.1 line height is a global change**: Old 3 tiers (tight 1.3 / normal 1.5 / relaxed 1.75) → New 5 tiers (1 / 1.25 / 1.4 / 1.65 / 1.8). `none` and `snug` are new keys (§3.2), and the values for the three old names in `tight/normal/relaxed` have all changed—body 1.75→1.8 and code 1.5→1.65 are visible changes, so the visual baseline must be re-released.

#### 3.5 Typography Roles (token combinations, components fetch values accordingly)

| Roles | Font family | Font size | Font weight | Line height | Letter spacing |
|---|---|---|---|---|---|
| display (hero on homepage) | serif | `--text-display` | 700 | tight | tight |
| h1 | serif | `--text-4xl` | 700 | tight | tight |
| h2 | serif | `--text-3xl` | 600 | tight | tight |
| h3 | serif | `--text-2xl` | 600 | tight | tight |
| h4 | serif | `--text-xl` | 600 | tight | tight |
| h5 (eyebrow/subheading) | serif | `--text-lg` | 600 | tight | wide + all-caps |
| h6 | sans | `--text-base` | 600 | tight | normal |
| body | sans | `--text-base` | 400 | relaxed | normal |
| body-sm | sans | `--text-sm` | 400 | relaxed | normal |
| meta / caption | sans | `--text-sm` | 400 | normal | normal |
| label (all-caps) | sans | `--text-xs` | 600 | normal | wide |
| code (block/inline) | mono | `--text-sm` | 400 | normal | normal |

> The line-height column lists token names from §3.5.3 (`tight` = 1.25, `normal` = 1.65, `relaxed` = 1.8). **The mapping between roles and tokens remains unchanged in v1.1; only the token values have changed.** The table above does not need rearranging, but the actual line-height for each role has changed.
>
> Current state check: `typography.css:30-40` sets h1–h5 uniformly to serif, `--leading-snug`, `-0.02em`; after migration, it should be changed to `--leading-tight` (1.25)—the old site's `--leading-snug` was 1.3, which shares the name with the new tier `snug`(1.4) but is not the same value (registered in §3.13). h6 is not within this selector, so it remains sans.

---

### 3.6 Space (4px base, value = n × 4px)

| token | Value | Typical usage |
|---|---|---|
| `--space-1` | 4px | Icon & text, chip y-padding |
| `--space-2` | 8px | Compact spacing, badge padding |
| `--space-3` | 12px | Button y-padding, list item padding |
| `--space-4` | 16px | Component default padding |
| `--space-5` | 20px | Card padding (compact) |
| `--space-6` | 24px | Button x-padding, card padding |
| `--space-7` | 28px | Block internal spacing |
| `--space-8` | 32px | Block spacing (mobile) |
| `--space-9` | 36px | — |
| `--space-10` | 40px | Large block spacing |
| `--space-11` | 44px | Pointer target minimum size |
| `--space-12` | 48px | Block spacing (desktop) |
| `--space-14` | 56px | Content box padding (= old `--space`) |
| `--space-16` | 64px | Section spacing |
| `--space-20` | 80px | Page top/bottom whitespace |
| `--space-24` | 96px | Extreme whitespace (showcase page) |

Migration: Old `--space-2xs/xs/sm/md/lg/xl/2xl/3xl` (4/8/12/16/24/32/48/64) → `space-1/2/3/4/6/8/12/16`; Old `--space`(56px) → `space-14`.

**Rule**: Component-internal padding/margin/gap **must only take values from the table above** (or `0`). Derived values like `calc(var(--space-6) / 2)` are allowed, but the result must still fall on the step (12px = `space-3`, write `space-3` directly).

**Responsive**: v1.1 **does not provide** fluid spacing tokens. Narrow screens tighten spacing by picking a smaller step value inside components `@media` (e.g., desktop `space-14` → mobile `space-8`), not by relying on `clamp()`. Reason: the existing 3-tier hardcode (56/42/...) is already visually stable; switching to fluid would affect 400+ pages but yield no verifiable benefit.

### 3.7 Radius

| token | Value | Purpose |
|---|---|---|
| `--radius-xs` | 4px | Inline chips, small labels, breadcrumb focus ring inner edge (**lower bound**) |
| `--radius-sm` | 6px | Content box, input fields, secondary buttons |
| `--radius-md` | 8px | Buttons, cards |
| `--radius-lg` | 12px | Large cards, image containers |
| `--radius-xl` | 16px | Popups/drawers (inner layer) — Upper limit of Stitch radius set |
| `--radius-2xl` | 28px | Dropdown panels (Stitch lacks this tier; Header uses it; M2 decides whether to merge into `xl`) |
| `--radius-pill` | 9999px | Capsules (navigation shell, chip, avatar) |

Migration: Old `--radius-sm`(2)→`xs`(4); `--radius`/`--radius-md`(4)→`sm`(6); `--radius-lg`(8)→`md`(8); `--radius-xl`(12)→`lg`(12); `--radius-full`→`pill`.

**v1.1 removes the 2px tier**: Stitch's minimum border-radius is 4px; `xs` changes from 2 to 4, `sm` changes from 4 to 6 (`md/lg/xl` value unchanged). The first two tiers represent **+2px visible changes**—all 2px chips/cards on the old site will become slightly rounder; the visual baseline must be reissued.

**Rule**: `border-radius` can only use values from the table above or `0`. Interaction element border-radius lower bound is **4px** (v1.0's 2px tier is removed); **right-angled interactive elements must never appear**.

**Registered exceptions** (§6.2 X1): Navigation shell `46px` and nav items `10px` of `Header`. These are not within the radius set, registered as local Header exceptions, to be resolved during M2 Header refactoring; dropdown `28px` has been merged into `2xl` and is no longer an exception.

### 3.8 Shadow (only handles "layering", not "texture")

| token | Value | Purpose |
|---|---|---|
| `--shadow-1` | `0 1px 3px rgba(45, 42, 38, 0.03), 0 1px 2px rgba(45, 42, 38, 0.02)` | Static card / content box (Stitch `subtle`) |
| `--shadow-2` | `0 1px 4px rgba(45, 42, 38, 0.04), 0 1px 2px rgba(45, 42, 38, 0.03)` | Nav shell static (**interpolated derivation**, Stitch lacks this tier) |
| `--shadow-3` | `0 4px 16px -2px rgba(45, 42, 38, 0.05), 0 2px 4px -1px rgba(45, 42, 38, 0.02)` | Card hover, dropdown static (Stitch `card`) |
| `--shadow-4` | `0 8px 24px -4px rgba(45, 42, 38, 0.08), 0 4px 8px -2px rgba(45, 42, 38, 0.04)` | Overlay, drawer (Stitch `hover`) |
| `--shadow-5` | `0 20px 48px -12px rgba(15, 12, 8, 0.25)` | Modal, toast (Stitch `modal`) |

Migration: Old `xs/sm/md/lg/xl` → `1/2/3/4/5` (order corresponds, **values completely rewritten**).

**Why 5 keys while Stitch has only 4 tiers**: Stitch provides four tiers of `subtle / card / hover / modal`; this system adds one more key `--shadow-2` for the nav shell (static but elevated), interpolated between 1 and 3. Retaining 5 keys ensures continuous readability of "layering", not to add another texture tier.

The `rgba(45, 42, 38, …)` inside shadows is the **literal value of primitives**: The literal ban on §3.2 only constrains color tokens (`background`/`color`/`border-color`); the complete value of `box-shadow` belongs to the measurement layer. Dark mode does not override shadows (§3.14.3 determines 3).

**Two rules**

1. **Border Ground Rule (carried over)**: Any elevated surface = 1px `--color-border-subtle` + one level of shadow. **Surfaces with shadows but no borders do not exist.** Borders define "is paper"; shadows define "which layer".
2. **Dark Elevation Rule**: Shadows are nearly invisible in dark mode; hierarchy is expressed via `border` + surface brightness difference. Therefore, the one-step brightness gap between dark `bg-raised`(800) and `bg-muted`(840) is not considered an error.

### 3.9 Motion

| token | Value | Purpose |
|---|---|---|
| `--duration-fast` | 150ms | hover / focus / color transition |
| `--duration-base` | 240ms | expand/collapse, dropdowns |
| `--duration-slow` | 350ms | modal enter/exit, displacement |
| `--duration-slower` | 500ms | **Only** theme switching (body color transition) |
| `--ease-standard` | `cubic-bezier(0.16, 1, 0.3, 1)` | Default (fast out, slow in) |
| `--ease-emphasized` | `cubic-bezier(0.65, 0, 0.35, 1)` | Enter/exit requiring "emphasis" |
| `--ease-linear` | `linear` | Progress bars, skeleton screens |

Migration: `--duration-normal` → `--duration-base`; `--ease-out` → `--ease-standard`; `--ease-in-out` → `--ease-emphasized`; Old `--ease-in` retired (no consumers).

**Three value changes in v1.1**: `base` 200→240ms, `slow` 300→350ms (Stitch's `normal` / `smooth`), `fast` 150 and `slower` 500 unchanged. **Not following Stitch** is its `--transition-*` composite value: duration and easing are stored separately; a composite value would turn "changing only duration" into modifying five tokens (§3.14.5).

**Hard Rules**

1. **Whitelisted animatable properties**: `opacity`, `transform`, `color`, `background-color`, `border-color`, `box-shadow`, `outline-color`. Transitioning other properties = violation (performance + unexpected reflow).
2. **Infinite animations allowed only for one type**: Skeleton shimmer / loading spinner; all others strictly prohibited.
3. **Under `prefers-reduced-motion: reduce`**: `--duration-*` resets to zero handled by component `@media`, and **any displacement animation is prohibited** (`transform: translate*`).
4. **LCP elements must not enter with entrance animations**: D-0094 (homepage `opacity:0` start dragging LCP to animation end) and D-0088 (1600ms opening overlay) have already been two lessons. Entrance animations allow "displacement only, no opacity change", starting opacity ≥0.55, and do not write `fill-mode`.
5. **CSS Scroll Timeline (`animation-timeline: scroll()`) is disabled**: D-0089 compression eats declarations in practice, and animations remain inactive. Use 20 lines of JS (existing approach from `reading-progress.ts`).

### 3.10 Breakpoint

| token | Value | Semantic | Current occurrence count (`src/`, including components) |
|---|---|---|---|
| `--bp-xs` | 450px | Small mobile (≤) | 12 |
| `--bp-sm` | 640px | Large mobile (≤) | 6 |
| `--bp-md` | 768px | Tablet portrait (≤): Single-column breakpoint | 24 |
| `--bp-lg` | 1024px | Tablet landscape / small laptop (≤) | 2 |
| `--bp-xl` | 1280px | Desktop (≤) | 1 |
| `--bp-2xl` | 1440px | Wide screen upper limit (≤) | 1 |

Basis for values: The above 6 numbers are **breakpoints actually present and repeatedly used in production CSS** (`grep @media src/`), not reinvented grids. Adding a new breakpoint number = changing the contract.

**Known drift (registered as X5)**: `Footer.astro` has two additional one-time breakpoints at `480px` and `360px`. They are not within the contract, so M2 folds into `--bp-xs`.

**Rules**

1. **`--bp-*` cannot be used inside `@media`** (CSS variables do not work in media queries). It has three uses: documentation, JS reading (`getComputedStyle`), and §3.12's `responsive` override key.
2. Literal px must be written in `@media`; values can only be one of the 6 above. A 7th number appearing = violation (§6.1 N7).
3. **Direction**: New code uses modern range syntax `@media (width < 768px)`; existing `max-width` remains untouched (changed along with the file during migration, not individually). **Numbers are the contract; direction is not.**
4. Breakpoints have **upper-limit semantics** (≤): `md` means "single column up to 768".

### 3.11 zIndex (8 levels, closed set)

| token | Value | Who is on top |
|---|---|---|
| `--z-base` | 0 | Normal document flow |
| `--z-raised` | 1 | Elevated cards / sticky local elements |
| `--z-dropdown` | 10 | Nav dropdowns, autocomplete |
| `--z-sticky` | 20 | Fixed nav, back-to-top, TOC |
| `--z-overlay` | 30 | Overlays, progress bars, site-level floating layers (§5.7.1 SitePlayer) |
| `--z-modal` | 50 | `<dialog>` / Search modal |
| `--z-toast` | 60 | Global notifications |
| `--z-skip-link` | 1000 | Jump links (must be highest) |

**Rule**: `z-index` can only take integer values from the table above (or `auto`). Adding a new level = first modify this section + `tokens.json`, and clearly state "who must be above whom".

**Existing literal registration** (M1 unchanged, M2 converged): `9999`, `10000`, `1000`, `101`, `100`, `90`, `50`, `10`, `1`, `0`, `-1`. Among them, `10000`(skip-link) → `--z-skip-link` can be directly replaced; `100/101`(pagefind/toast zone) → `--z-toast`; `9999`(heatmap tooltip) requires separate ownership determination (§10 pending 5).

### 3.12 `tokens.json` Structure and Artifacts

#### 3.12.1 Structure (Key names = CSS variable names, no secondary translation)

```jsonc
{
  "version": "1.2.0",              // Same version number as DESIGN.md, see §8.1
  "designDoc": "docs/DESIGN.md",   // Reverse pointer, build-time version consistency check
  "palette": {
    "paper":   { "0": "#ffffff", "50": "#fdf9f2", "450": "#998f7e" /* ... 11 levels */ },
    "ink":     { "0": "#f0ede6", "875": "#1a1c22", "950": "#121316" /* ... 15 levels */ },
    "accent":  { "300": "#f0745b", "500": "#a6331b", "700": "#77230f" },
    "success": { "300": "#4caf50", "500": "#2e7d32", "700": "#27762b" },
    "warning": { "500": "#ed6c02", "550": "#ea6a00", "700": "#bd4000" },
    "viz":     { "wish": "#ec4899" /* ... 6 categorical colors */ }
  },
  "semantic": {
    "light": {
      "--color-bg-canvas": "var(--palette-paper-50)",
      "--color-bg-surface": "var(--palette-paper-0)",
      "--color-overlay-hover": "rgba(28, 28, 24, 0.04)",
      "--color-status-success-bg": "color-mix(in oklab, var(--palette-success-500) 12%, var(--palette-paper-50))"
      /* ... All 52 keys of §3.4 */
    },
    "dark": {
      "--color-bg-canvas": "var(--palette-ink-950)",
      "--color-bg-surface": "var(--palette-ink-875)"
      /* ... Identical key set to light */
    }
  },
  "primitive": {
    "--font-sans": "DM Sans, Inter, …",
    "--text-base": "16px",
    "--space-1": "4px",
    "--radius-md": "8px",
    "--shadow-3": "0 4px 16px -2px rgba(45, 42, 38, 0.05), 0 2px 4px -1px rgba(45, 42, 38, 0.02)",
    "--duration-fast": "150ms",
    "--ease-standard": "cubic-bezier(0.16, 1, 0.3, 1)",
    "--z-sticky": "20",
    "--bp-md": "768px",
    "--layout-content": "1200px",
    "--layout-article": "780px",
    "--measure-prose": "68ch"
    /* ... All keys from §3.5–§3.11 */
  },
  "responsive": {
    "--layout-header-height": { "base": "64px", "max-md": "56px", "max-xs": "52px" }
  }
}
```

**Structural Constraints (can serve as schema validation)**

1. The **key sets** of `semantic.light` and `semantic.dark` must be exactly equal.
2. The key for `palette` is `hue.step`, and the CSS name is `--palette-<hue>-<step>`. **Non-hexadecimal values are not allowed** in the palette (alpha appears only in the three semantic overlay literals).
3. The key for `primitive` must already include `--` (it serves directly as the CSS variable name).
4. The value for `semantic` can only be: `var(--palette-*)`, `color-mix(in oklab, var(--palette-*) <pct>%, var(--palette-*))`, or a literal color. **Referencing other `--color-*` is prohibited**.
5. The keys for `responsive` can only be the `max-<bp>` or `base` of §3.10; v1.1 **allows only one token, `--layout-header-height`**, to use it.
6. Every `semantic` key must appear in the DESIGN.md §3.4 table, and vice versa (bidirectional lookup).
7. **The hue set for `palette` is closed**: `paper / ink / accent / success / warning / viz`. Adding new hues requires modifying §3.3 and writing a decision record (see item 1 in §8.6).
8. **Every palette key must be referenced by at least one semantic key**—v1.1 does not satisfy this (`paper-300`, `ink-700/900/975`, and `warning-500` have no consumers, see the note in §3.3), so this is an **alert-level check before M2, not a CI failure**. It is included in the constraints to ensure that "no consumers" is a registered state rather than being treated as an omission.

#### 3.12.2 Deliverables

```
src/styles/tokens/
├── tokens.json # Single source of truth (structure above)
├── build-tokens.mjs # JSON -> CSS, idempotent
└── tokens.css # Generated artifacts, committed to git, no manual edits
```

The output order for `tokens.css` is fixed as: `:root{palette}` → `:root{primitive}` → `:root{semantic.light}` → `[data-theme="dark"]{semantic.dark}` → `@media` blocks (responsive). **The fixed order ensures readability for git diff** and is a prerequisite for byte-by-byte comparison in the "deliverable consistency" check.

#### 3.12.3 Four Machine Gates (M1-2 delivery, QA acceptance at M1-5)

| # | Gate | Criterion | Failure results in |
|---|---|---|---|
| G-T1 | **Deliverable Consistency** | The regenerated result for `node build-tokens.mjs --check` is identical byte-for-byte to `tokens.css` | CI Red (`16` §3.2 explicitly required) |
| G-T2 | **Light/Dark Key Alignment** | The symmetric difference between the key sets of `light`/`dark` is empty | CI Red |
| G-T3 | **Table-Code Consistency** | The key list from §3.4 (parsed from this document) equals the semantic key set of `tokens.json` | CI Red |
| G-T4 | **No Palette Leakage** | `--palette-` appears 0 times in `src/components/**`, `src/pages/**`, and `src/styles/*.css` (excluding `tokens.css`) | CI Red |

> Implementation suggestion for G-T3: The first column of the table rows for §3.4 contains the key names. Scripts parse the table with the regex `^\| \`--color-` — **the document is the contract** is not a figure of speech, it is literally greppable. Since v1.1 the value column of §3.4 is generated from `tokens.json` source code (this card was regenerated from JSON), so the intermediate state of "two sets of values: documentation vs. JSON" no longer exists.

### 3.13 Migration Mapping (Old Token → New Token)

One-time checklist. `35` color class tokens, `134` deduplicated tokens (actual test: `src/` 232 files). The "References" column in the table below = occurrence count of `var(--x)` (cumulative across files), not file count. **Split into two batches**: M1 migrates only the parts used by 12 components; full-site migration occurs in the first slice of M2.

| Old | New | Reference Count | Notes |
|---|---|---|---|
| `--color-text` | `--color-fg-default` | 61 | Value Unchanged |
| `--color-body` | `--color-fg-default` | 6 | Value Unchanged |
| `--color-text-muted` | `--color-fg-muted` | 45 | Value Unchanged |
| `--color-muted` | `--color-fg-muted` | 4 | Value Unchanged |
| `--color-text-dimmed` | `--color-fg-subtle` | 12 | Value Unchanged |
| `--color-text-secondary` | `--color-fg-muted` | 2 | `#78716c` → `#635d59` (slightly darker, visually imperceptible) |
| `--color-title` / `--color-heading` / `--color-text-heading` | `--color-fg-heading` | 25/1/4 | Merge three tokens with identical values |
| `--color-link` | `--color-fg-link` | 3 | Value Unchanged |
| `--color-bg` | `--color-bg-canvas` | 24 | Value Unchanged |
| `--color-surface` | `--color-bg-surface` | 5 | Value Unchanged |
| `--color-bg-surface` | `--color-bg-surface` | 34 | Already a semantic name; retained |
| `--color-surface-secondary` | `--color-bg-muted` | 13 | Value Unchanged |
| `--color-surface-hover` | `--color-bg-hover` | 7 | Value Unchanged |
| `--color-hover` | `--color-overlay-hover` | 17 | Value Unchanged (alpha overlay) |
| `--color-selection` | `--color-bg-selected` | 7 | Value Unchanged |
| `--color-surface-translucent` | `--color-bg-surface-translucent` | 2 | Value Unchanged |
| `--color-bg-elevated` | `--color-bg-raised` | 3 | Value Unchanged |
| `--color-code-bg` | `--color-bg-sunken` | 4 | Value Unchanged |
| `--color-code-fg` | `--color-fg-code` | 2 | Value Unchanged |
| `--color-code-accent` | `--color-fg-code-accent` | 1 | Value Unchanged |
| `--color-border` | `--color-border-subtle` | 78 | **Route by usage**: Decorative 1px → subtle; Control borders → default |
| `--color-accent` | `--color-accent-solid` (Background) / `--color-fg-link` (Text) | 126 | **Must route by attribute**; see warning below |
| `--color-bg-accent` | `--color-accent-solid` | 1 | Configure `fg-on-accent` |
| `--color-text-invert` | `--color-fg-on-accent` | 2 | `src/styles/pages/encrypted.css:74` (`.enc-gate__open`), `:240` (`.enc-dialog__submit`), configure `--color-bg-accent` base |
| `--color-success` / `--color-warning` / `--color-error` | `--color-status-{success\|warning\|danger}-solid` | 4/2/2 | When used for text, change `-fg` (otherwise contrast <4.5 on light backgrounds) |
| `--status-*` (6 items) | `--color-viz-*` | 6 | Bangumi Category Colors |
| `--font-body` / `--font-heading` | `--font-sans` / `--font-serif` | 24 | Value Unchanged |
| `--text-body` | — | **0** | Defined but unused → retire directly |
| `--base-font-size` | `--text-base` | 2 | Merge three tokens with identical values |
| `--text-body-sm` | `--text-sm` | 4 | Same Value |
| `--leading-snug` / `--leading-code` | `--leading-tight` / `--leading-normal` | 6 / 1 | Old snug(1.3) → New tight(1.25); **New `--leading-snug` is a different value (1.4); do not migrate directly based on the same name** |
| `--space` | `--space-14` | 41 | 56px |
| `--space-2xs…3xl` | `--space-1/2/3/4/6/8/12/16` | 83 | See §3.6 |
| `--radius` / `--radius-md` | `--radius-sm` | 32 | 4px |
| `--radius-sm` | `--radius-xs` | 7 | 2px→**4px** (visible change, §3.7) |
| `--radius-lg` / `--radius-xl` | `--radius-md` / `--radius-lg` | 17 | 8/12px |
| `--radius-full` | `--radius-pill` | 10 | 9999 |
| `--shadow-xs…xl` | `--shadow-1…5` | 29 | Order corresponds, **all values rewritten** (§3.8) |
| `--duration-normal` | `--duration-base` | 31 | 200→**240ms**（§3.9） |
| `--ease-out` / `--ease-in-out` / `--ease-in` | `--ease-standard` / `--ease-emphasized` / Retired | — | First two have identical values |
| `--content-width` / `--content-width-max` / `--content-width-medium` | `--layout-content` / `--layout-wide` / `--layout-article` | 18 | 860→**1200** / 1440 / 668→**780**; medium retired (zero consumers) |
| `--z-base…` (tokens.css already has 6 tiers) | `--z-*` (8 tiers) | 0 | Current z-indexes are all literals; see §3.11 |

> ⚠️ **Do not blindly replace the 126 references to `--color-accent`**: In `color:` positions, it should be replaced with `--color-fg-link`; in `background`/`border-color` positions, it should be replaced with `--color-accent-solid`. Their current values are identical, so **routing produces no visual change**, but routing is mandatory—otherwise, "white text on crimson background" and "crimson text" would be bound to the same token in dark mode, preventing independent adjustments later. Routing method: After `grep -n "var(--color-accent)" <file>`, inspect attribute names line-by-line and confirm manually (scripts cannot distinguish them; this is an accepted cost).

**Retired (no consumers, no migration)**: `--ease-in`, `--space` (renamed), `--space-2xs…3xl` (renamed), `--z-*` old 6-tier (renamed).

---

### 3.14 Stitch Baseline Alignment (`tokens.json` Actual Values, 2026-11-02)

PO provided a new visual baseline (`_design/stitch-baseline/`: Warm Paper / Cool Ink / Terracotta) and required the palette to align with it, **discarding v1.0 site color values**. `src/styles/tokens/tokens.json` has been implemented accordingly.

**History (v1.0 → v1.1)**: This section is a one-time archive for this baseline change, **not the source of truth**. §3.3–§3.12 have been rewritten in v1.1 according to `tokens.json`, with consistent values in both places; this section retains "why we changed" and "which values were derived for compliance." Reviewers and M2 retrospectives should refer here, but **always use §3.3–§3.12 for actual values**.

**We changed values, not keys**: All 52 keys in `semantic` remain **unchanged and undeleted** (so G-T3 table—code consistency is unaffected); only their value sources and some primitive values changed.

#### 3.14.1 Palette neutral splits into two hues

Stitch's light tones are warm paper (hue ≈35°), dark tones are cool ink (hue ≈220°). This is an intentional day/night dual-paper scheme, not drift. Forcing them into a single `neutral` would cause "same step number" to represent different hues in light vs. dark—that ambiguity belongs at the palette layer, not here. Thus:

| hue | Who uses it | Step range | Value range |
|---|---|---|---|
| `paper` | All neutrals in light theme (bg/fg/border) | 0–950 | `#ffffff` → `#1c1c18`, 11 steps |
| `ink` | All neutrals in dark theme (bg/fg/border) | 0–975 | `#f0ede6` → `#0d0e11`, 15 steps |
| `accent` | Terracotta, sharing a single ramp for light/dark | 300–700 | `#f0745b` / `#e05d43` / `#a6331b` / `#8e2a17` + derived steps |
| `success` / `warning` | Second of three status hues (danger reuses accent) | 300–700 | Stitch original values + text steps |
| `viz` | Six categorical colors, theme-independent | Name equals step | Adopts §3.3.6 |

`step` remains **brightness index (higher = darker)**, granularity changed from 25 to **50**: Stitch's actual color count cannot support 25 granularity; forcing it would create false precision like "adjacent steps differ by 0.3% brightness." The rules themselves (sparse, no full ramp, monotonic brightness) remain unchanged; Appendix C's monotonicity script runs as before.

#### 3.14.2 Seven derived values for compliance (all others are Stitch originals)

Stitch is a **visual** baseline. Its mid-tone does not meet WCAG thresholds (its own manual specifies `--text-muted` 4.9:1, but measured on paper it is 4.27, failing AA). For any values used as body text or controls, derive them by "making the minimal change along the oklab L axis to just meet the standard"; all other values remain unchanged:

| token | Stitch Original Value | Actual Value | Why |
|---|---|---|---|
| `paper-600` | `#8c716b` | `#866b66` | Light `fg-muted`: Paper background only **4.27**, adjusted to **4.64** |
| `paper-450` | `#ded3c1` | `#998f7e` | Light `border-default` (control borders) requires ≥3:1, original **1.41** |
| `ink-450` | `#3d4350` | `#616876` | Dark `border-default` requires ≥3:1, original on `#1a1c22` is **1.72** |
| `accent-700` | `#b03a22` | `#9e290f` | `fg-link-hover` / `fg-code-accent`: Must be visually distinguishable from links (≥**6.8**) |
| `warning-550` | `#ed6c02` | `#ea6a00` | Light `status-warning-solid` solid blocks require ≥3:1, original **2.97** (short by 0.03) |
| `success-700` | `#2e7d32` | `#27762b` | Light `status-success-fg` on 12% status background is only **4.17** |
| `warning-700` | `#ed6c02` | `#bd4000` | Light `status-warning-fg` on 12% status background is only **2.61** |

> The difference between `paper-600` and `#8c716b` is only ΔE≈2, imperceptible to the eye; but it is the sole source for `fg-muted`. A 0.23 difference determines AA pass/fail. This illustrates "values can be tweaked, thresholds cannot move."

#### 3.14.3 Three structural decisions

1. **`--color-fg-subtle` shares the same value as `--color-fg-muted` in light (`paper-600`)**. Under the 4.5 threshold, the warm paper scale accommodates only three levels of body text (heading 16.29 / default 8.95 / muted 4.64); the third level is already floor-bound, leaving no brightness room for a fourth. Stitch's third-level `#a39c91` is only 2.59, **unsuitable for text**. The key is retained to allow M2 to independently split levels after retuning mid-tones (changing one value = patch). In dark mode, two levels are separable (6.89 / 5.14), so dark uses `ink-200`.
2. **Danger reuses accent; Stitch's `#d32f2f` does not enter the palette**. §3.3.3's "do not introduce a second red" takes precedence over individual baseline values; semantically, `--color-status-danger-*` all point to `accent-*`.
3. **No shadow overlay in dark mode**. §3.12's rule is "dark blocks cover only color," while shadows contain color; moreover, §3.8's Dark Elevation Rule clarifies that "dark relies on border + brightness difference." Stitch's remapping (starting from `rgba(0,0,0,.4)`) **intentionally excludes**—shimmer-level blacks are invisible on `#121316`; adding them creates unmaintained values.

#### 3.14.4 Recalculated contrast (full run of 52 keys, sampling 20 rows)

Calculated using oklab true parsing during generation from `tokens.json` `color-mix()` (not estimation, nor manual numbers):

| Scenario | light | dark | Threshold |
|---|---|---|---|
| fg-default / bg-canvas | 8.95 | 10.57 | ≥4.5 |
| fg-default / bg-surface | 9.39 | 9.69 | ≥4.5 |
| fg-heading / bg-canvas | 16.29 | 15.89 | ≥4.5 |
| fg-muted / bg-canvas | 4.64 | 5.14 | ≥4.5 |
| fg-muted / bg-surface | 4.87 | 4.71 | ≥4.5 |
| fg-subtle / bg-canvas | 4.64 | 6.89 | ≥4.5 |
| fg-link / bg-canvas | 5.76 | 5.15 | ≥4.5 |
| fg-code / bg-sunken | 8.49 | 8.73 | ≥4.5 |
| fg-code-accent / bg-sunken | 6.83 | 5.37 | ≥4.5 |
| **fg-on-accent / accent-solid** | **4.66** | **5.15** | ≥4.5 |
| fg-on-accent / accent-solid-hover | 6.04 | 6.51 | ≥4.5 |
| fg-inverse / bg-inverse | 16.29 | 15.89 | ≥4.5 |
| ring-focus / bg-canvas | 4.44 | 5.15 | ≥3.0 |
| border-default / bg-canvas | 3.04 | 3.32 | ≥3.0 |
| border-default / bg-surface | 3.19 | 3.04 | ≥3.0 |
| border-strong / bg-canvas | 4.64 | 5.14 | ≥3.0 |
| status-success fg / status bg | 4.60 | 5.62 | ≥4.5 |
| status-warning fg / status bg | 4.58 | 4.97 | ≥4.5 |
| status-danger fg / status bg | 6.21 | 5.63 | ≥4.5 |
| status-info fg / status bg | 8.49 | 8.73 | ≥4.5 |

> v1.1 Correction: The light cell for `fg-muted / bg-surface` in this table originally wrote **4.76**; rerun shows **4.87** (dark 4.71 correct). Determined as v1.0 typo, does not affect conclusions. §3.4.7 is already the full 25-row calculated version; this table serves as archive only.

**`fg-on-accent` is the only value whose §3.4 cell changed this time**: White text on dark terracotta `#E05D43` yields only **3.61** (on light `#C84B31` it is 4.66, just passing). Thus, dark button text switches to `#121316` (5.15)—vermilion background + ink text, matching Stitch's night "glowing pottery" intent. **This also proves: white-text buttons are invalid in dark theme, not optional.**

Exemptions unchanged: `fg-disabled` (light 2.59 / dark 2.71), `border-subtle` (light 1.20 / dark 1.37, decorative 1px). **`border-subtle` retains Stitch hairline original values**—card and divider appearances moved zero pixels; only `border-default` responsible for "identifying controls" was pushed to 3:1.

#### 3.14.5 Metric changes (§3.5–§3.12 values)

| Category | v1.0 Document Value | `tokens.json` Actual Value | Description |
|---|---|---|---|
| Font size | 12/14/16/18/20/24/**30/36** + `clamp(2.5rem,6vw,4.5rem)` | 12/14/16/18/20/24/**32/44/56** | Stitch steps; `display` changed from clamp to fixed 56px (fluid typography rationale in §3.6: unverifiable gains) |
| Line height | tight 1.3 / normal 1.5 / relaxed 1.75 (3 levels) | none 1 / tight 1.25 / snug 1.4 / normal 1.65 / relaxed 1.8 (5 levels) | Stitch five levels; `--leading-none`, `--leading-snug` are **new keys** (minor) |
| Radius | xs 2 / sm 4 / md 8 / lg 12 / xl 16 / 2xl 28 / pill | xs **4** / sm **6** / md 8 / lg 12 / xl 16 / 2xl 28 / pill | Stitch 4/6/8/12/16; **2xl 28 retained** (Header dropdown uses it; Stitch radius set stops at 16) |
| Shadow | 5 levels (Tailwind style) | shadow-1 = Stitch `subtle`, **3 = `card`, 4 = `hover`, 5 = `modal`**, 2 is derived from navigation shell | Stitch has only four levels; `--shadow-2` is interpolated (`0 1px 4px .04 + 0 1px 2px .03`) |
| Animation | 150/200/300/500ms | **150/240/350**/500ms | Stitch `fast/normal/smooth` + theme switch 500 |
| Layout | content 860 / wide 1440 / medium 668 | content **1200** / **article 780** / wide 1440 / sidebar 280 / toc 220 | Stitch 1200 container + 780 reading column; `--layout-medium` has no consumers and is replaced by `--layout-article` |
| spacing / breakpoint / zIndex | — | Unchanged | spacing remains n×4px (Stitch's 10 levels are a subset); breakpoint 6 is a closed set, z 8 levels remain as before |

**Two items not following Stitch**, explicitly noted to avoid being treated as omissions: ① Stitch's component-level breakpoints `868px`/`960px` do not enter `--bp-*` (the 6 values of §3.10 are the contract; adding one more number makes it the 7th); ② Stitch's `--transition-*` composite values do not enter tokens (duration and easing are stored separately; composite values would turn "only changing duration" into changing five tokens).

---

## 4. Component Hierarchy

### 4.1 Five layers (four component layers + one infrastructure layer)

| Layer | Target Directory | Responsibility | Allowed import | Explicitly forbidden |
|---|---|---|---|---|
| **L0 token** | `src/styles/tokens/tokens.css` | Provides palette / semantic / primitive | — | Any component logic; manual edits (artifacts) |
| **L1 atom** | `src/components/UI/atom/` | Indivisible visual unit: a native element or a fixed block of markup | `tokens.css`、`Icons/*`、`~/types` | Other components, `~/config`, `~/data`, `~/content`, `layouts/` |
| **L2 molecule** | `src/components/UI/molecule/` | Combines 2+ atoms to complete a specific task (e.g., "breadcrumbs") | atom, `~/types`, `~/utils` (pure functions) | organism / page, data sources, browser persistence |
| **L3 organism** | `src/components/UI/organism/` | Blocks with behavior or cross-component collaboration (navigation, search, comments, card list) | atom + molecule + `~/utils` + `~/scripts` | page, `~/content` (data injected via props) |
| **L4 page** | `src/pages/`、`src/layouts/` | Fetches data, determines information architecture, composes any layer | All | Reverse imported by any L1–L3 |
| **infra** | `src/components/BaseHead/` | Non-visual: meta / JSON-LD / CSP / font preloading | Configuration | Visual components (infra is not allowed to render visible UI) |

**Directory Note**: v1.0 **does not mandate** physical restructuring (to avoid collision with M1-3). At this stage, we only require: **each component declares its hierarchy in its own documentation**; physical migration will occur in the first slice of M2, eventually aligning with `packages/ui` of `docs/governance/13-package-boundaries.md` and §5.

**Directory Case Sensitivity (M1-3 tested)**: The actual directory is `src/components/UI/` (uppercase); M1-3's 10 atoms + 2 molecules fall into `UI/atom/` and `UI/molecule/`. **Do not create a lowercase `ui/`**: macOS's default case-insensitivity will cause a collision with existing `UI/`, while Linux CI will show two separate directories.

### 4.2 Dependency Direction (Four Prohibitions)

```
page ──▶ organism ──▶ molecule ──▶ atom ──▶ token
  │           │            │          │
  └───────────┴────────────┴──────────┴──▶ ✗ Reverse imports strictly prohibited
```

| # | Prohibition | Why | How to check |
|---|---|---|---|
| D1 | **No reverse dependencies**: atoms are not allowed to import molecule/organism/page | Reverse dependencies prevent atoms from being independently tested and reused (see Q3 of the `13` §1 four-question judgment) | Manual review of `grep -n "^import" <file>` + subsequent linting |
| D2 | **No importing `layouts/`** | `13` §2 caught reverse dependencies from `PostCard` → `PostLayout`; layout is the page skeleton, not a component | `grep -rn "layouts/" src/components/` |
| D3 | **No cross-layer relative paths** | `../../../scripts/x.js` will break as the directory is adjusted; `13` §2's Search is an example of this issue | `grep -rn "\.\./\.\./" src/components/` |
| D4 | **L1–L3 are forbidden from importing site data and config** (`~/config`, `~/data`, `~/content`, `~/content.config`) | This is the criterion for "is the interface stable?"; `13` §3's 🔧 lines (Author / Notice / Watermark / WalineComment / Search / Heatmap) all fall into this category | `grep -rn "~/config\|~/data\|~/content" src/components/` |

### 4.3 Ownership of Browser State (Refining `13` §2)

The original rule of `13` §2, "atoms/molecules do not own browser state," is correct, but too absolute for **local interaction atoms** like "removable Tag" or "closable Alert." The v1.0 criterion is the **impact radius of the state**:

| State Type | Allowed Layer | Example |
|---|---|---|
| **Local, non-persistent, non-cross-component** (a single `click` modifies its own DOM/ARIA) | atom allowed (must be specified in the spec) | removable Tag, closable Alert, `aria-expanded` switch |
| **Local with side effects** (requests, `localStorage`, timers) | ≥ organism | comment loading, theme switch, search popup |
| **Cross-component / Cross-page** (routing, global events, shared singletons) | organism (and must follow `onPageReady` + singleton convention) | navigation page change, reading progress, TOC highlight |
| **Module-level top-level side effects** (executes upon import) | **Prohibited** (any layer) | D-0090 view count, D-0073 top-level initialization |

> "import executes immediately" is a lesson learned from real failures: D-0090 (SPA page navigation prevents module re-execution, count stays 0) and D-0073 (import in inline scripts causes the entire block to fail) both belong to this category.

### 4.4 Current Layering Status (90 `.astro`, measured)

| Directory | Quantity | Layering Decision | Notes |
|---|---|---|---|
| `UI/` | 24 | Primarily atom / molecule | `Search`, `WalineComment`, `Heatmap`, `Hitokoto` have behavior → organism; `Donate`, `FriendCard`, `ServiceCard`, `EssayItem` bind data entities → ⛔ keep in theme (`13` §3) |
| `Article/` | 12 | molecule | `Toc` has behavior → organism (tocbot takes over); `PostCard` changed to `PostCardShell` (`13` §2 fix record) |
| `Layout/` | 11 | organism | `Header`/`Nav`/`Footer`/`BackToTop`/`ToggleTheme`/`LanguageSwitcher`; `SectionPage` is more like a page template |
| `Pages/` | 12 | **page-level organism (to be resolved)** | Component name = route name (`HomeContent`/`BlogContent`/`TagsIndexContent`...) is a layering smell: they should become `src/pages/` templates. Handled by M2 |
| `Index/` | 7 | organism | Homepage sections (`HeroMasthead`/`Posts`/`Popular`/`Photos`...) |
| `Bangumi/` `Douban/` `Gallery/` | 5+1+2 | organism (data binding) | Belongs to display page, keep in theme (`13` §3) |
| `BaseHead/` | 14 | infra | Non-visual, does not consume design tokens |
| `Icons/` | 1 | atom | `DynamicIcon`, pure SVG |

**Four Questions for Layering** (use this to judge new components; no need to ask me):

1. Does it access site data/config? → Yes: not component layer (page or organism + props).
2. Does it have behavior/lifecycle? → Yes: at least organism (unless it falls into the §4.3 "local" category).
3. Is it composed of two or more components from this system? → Yes: molecule or above.
4. If all above are no → atom.

### 4.5 12 core components of M1 + 3 structural pieces of M8-6-0 (layer assignment)

`docs/governance/16-m1-brief.md` §3.3 call them "12 core atoms". Per the layering four questions in §4.4, 2 of them are actually molecules—**do not change the card name, but the layer must be correct**, otherwise "importing atom in atom" will be flagged as a violation during review.

| # | Component | Actual Layer | Decision Basis |
|---|---|---|---|
| 1 | Button | atom | Only renders `<button>` + optional icon slot |
| 2 | Link | atom | Only renders `<a>` |
| 3 | Tag | atom | Locally removable (§4.3 allowed cell) |
| 4 | Input | atom | Native label/input/hint/error tag, does not import components |
| 5 | Card | atom | Only slots |
| 6 | Icon | atom | Pure SVG |
| 7 | Avatar | atom | `<img>` + initial fallback |
| 8 | Divider | atom | Single element |
| 9 | Breadcrumb | **molecule** | Combines multiple Link + separators |
| 10 | Pagination | **molecule** | Combines multiple Link |
| 11 | Alert | atom | Color/icon determined by props; depends on atom `Icon`, atom `Button` (close button), registered as an exception in D-0274 (see §5.6.11 dependency row) |
| 12 | Skeleton | atom | Single element + animation |
| 13 | PageHero | **molecule** | Combines Icon + structural elements (kicker / h1 / meta) |
| 14 | SectionHead | atom | Title + optional slot; does not import components (action passed from page) |
| 15 | DataState | **molecule** | Combines Icon + Alert |
| 16 | SitePlayer | **organism** | Holds audio element + cross-page singleton + browser persistence (§4.3 "cross-component / cross-page" category); see §5.7.1 for spec |

---

## 5. Component spec template

### 5.1 Template (copy this section, fill cell by cell; empty = incomplete)

```md
**Component: <ComponentName>**

- **Hierarchy**: atom / molecule / organism
- **Status**: draft / stable / deprecated · **Owner**: blog-fe · **Spec version**: 1.0
- **Purpose**: One sentence stating the problem it solves
- **When not to use**: Scenarios where another component should be used (more effective than "purpose" to prevent misuse)

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|

**Slots**

| Name | Required | Description |
|---|---|---|

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default / hover / active / focus-visible / disabled / loading / selected / invalid | | | |

**Accessibility**

- role / semantic element:
- Keyboard: Tab / Enter / Space / Esc / Arrow keys
- ARIA: `aria-*` list + rationale
- Contrast: cite specific line from §3.4.7
- Focus ring: `--color-ring-focus` + 2px + offset 2px
- Pointer target: ≥24×24 (WCAG 2.5.8 AA); primary action ≥44×44
- reduced-motion：

**Size**

| size | Height | Padding x | Font size | Radius |
|---|---|---|---|---|

**Consumed tokens (whitelist, must not exceed)**

`--color-…` / `--space-…` / `--radius-…` / `--text-…` / `--duration-…`

**Prohibitions (component-specific)**

- …

**Dependencies**

- Import allowlist: `tokens`, `Icons/*` (atom); additional allowed:...
- Client JS: 0 bytes / yes (list gzip size and trigger conditions)

**Visual baseline**

- File: `e2e/__screenshots__/design-atoms/<name>-{light,dark}-{390,768,1440}.png`
- Use cases: all states × light/dark × 3 viewports
```

### 5.2 Example: Button (spec, implementation not included)

> This section is a two-column compressed demonstration of "how to fill the template". **The executable full spec is in §5.6.1** (props / slots / states table, a11y checklist, token whitelist, size table); in case of discrepancies, §5.6.1 prevails.

| Item | Content |
|---|---|
| Z-index | atom |
| Purpose | Triggers an action (submit, navigate, expand). **Not** navigation (use Link for navigation) |
| When not to use | Navigate to another URL → Link; toggle immediate state (e.g., theme) → Toggle mode Button with `aria-pressed`; dangerous operations requiring confirmation → Button + `dialog` |
| variant | `primary` (solid vermilion) · `secondary` (outline) · `ghost` (ghost) · `danger` (danger, requires confirmation) |
| size | `sm` 32px · `md` 40px · `lg` 48px (height); padding x = `space-3` / `space-4` / `space-6` |
| states | default / hover / active / focus-visible / disabled / **loading** |
| loading | `aria-busy="true"` + disable duplicate submission + unchanged text + 12px spinner; **do not change width** (to prevent layout shift) |
| focus ring | `outline: 2px solid var(--color-ring-focus); outline-offset: 2px` (do not use `box-shadow` to create rings—shadows will be clipped by `overflow`) |
| token | primary: `--color-accent-solid` / hover `--color-accent-solid-hover` / text `--color-fg-on-accent`; secondary: text `--color-fg-link`, stroke `--color-border-accent`, hover bg `--color-accent-subtle`; ghost: text `--color-fg-default`, hover bg `--color-overlay-hover`; danger: bg `--color-status-danger-solid`, text `--color-fg-on-accent` |
| Radius | `--radius-md`（8px） |
| font | `--font-sans` / `--text-sm`(sm、md) / `--text-base`(lg) / `--font-weight-medium` |
| Animation | `--duration-fast` + `--ease-standard`; only modify `background-color` / `box-shadow` / `color` |
| prohibitions | ① Uppercasing copy (`text-transform: uppercase`) ② Naked icons (icon-only must have `aria-label`) ③ Centered marketing CTA with "two equal-width buttons side-by-side" ④ Changing size during `loading` |
| JS | 0 bytes (loading is controlled by the parent via `loading` prop) |

### 5.3 State coverage matrix for 15 components (12 from M1-3 + 3 from M8-6-0; M1-3 remains the acceptance criteria)

| Component | default | hover | active | focus-visible | disabled | loading | selected | invalid | others |
|---|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|---|
| Button | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | — | variant ×4 × size ×3 |
| Link | ✓ | ✓ | — | ✓ | — | — | — | — | inline / nav / external |
| Tag | ✓ | ✓ | — | ✓ | — | — | ✓ | — | removable / static |
| Input | ✓ | ✓ | — | ✓ | ✓ | — | — | ✓ | readonly / hint / error |
| Card | ✓ | ✓ | — | ✓ | — | — | — | — | static / interactive |
| Icon | ✓ | — | — | — | — | — | — | — | decorative / semantic |
| Avatar | ✓ | — | — | — | — | — | — | — | image / initial fallback |
| Divider | ✓ | — | — | — | — | — | — | — | horizontal / vertical |
| Breadcrumb | ✓ | ✓ | — | ✓ | — | — | — | — | current page (`aria-current`) |
| Pagination | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ | — | prev/next disabled |
| Alert | ✓ | — | — | ✓ | — | — | — | — | 4 variants + closable (focus-visible for the close button) |
| Skeleton | ✓ | — | — | — | — | — | — | — | text / block / circle |
| PageHero | ✓ | — | — | — | — | — | — | — | static structure (kicker / lede / meta / divider) |
| SectionHead | ✓ | — | — | ✓ | — | — | — | — | controls within action slot carry their own state |
| DataState | ✓ | — | — | ✓ | — | — | — | — | empty / error state are mutually exclusive (G-14), no loading |

### 5.4 State vocabulary (8 unified terms for the entire system, no custom terms allowed)

| state | Trigger | color / visual | ARIA required |
|---|---|---|---|
| default | — | see component spec | — |
| hover | pointer hover (within `@media (hover: hover)`) | `--color-bg-hover` or `--color-overlay-hover`; text can be converted to `--color-fg-link-hover` | none |
| active | pressed | same color as hover + 1px sink (`transform: translateY(1px)`); **do not add new color tokens** | none |
| focus-visible | keyboard focus | 2px `--color-ring-focus` + offset 2px | none (native is sufficient) |
| disabled | disabled | text `--color-fg-disabled`, remove shadow/pointer events | `disabled` or `aria-disabled="true"` |
| loading | asynchronous | content unchanged + spinner + width locked | `aria-busy="true"` |
| selected | selected / current item | `--color-bg-selected` + text `--color-fg-default` | `aria-current` or `aria-pressed` / `aria-selected` |
| invalid | validation failed | border `--color-status-danger-solid` + text `--color-status-danger-fg` | `aria-invalid="true"` + `aria-describedby` pointing to error copy |

**Two hard rules**

1. **hover only applies within `@media (hover: hover)`** (no fake hover on touch devices; current `src/` has 85 `@media (hover: hover)` blocks, which is the established implementation).
2. **States must not rely on color alone**: every state must have a second channel (icon, underline, border, text, `aria-*`).

### 5.5 Props naming convention (responding to `16` §6.4)

| dimension | use only these four words | value | counter-example |
|---|---|---|---|
| appearance variant | `variant` | semantic (`primary`/`secondary`/`ghost`/`danger`) | `type="red"`、`color="blue"`、`kind` |
| semantic tone | `tone` | `neutral`/`accent`/`success`/`warning`/`danger`/`info` | `status`、`level`、`severity` |
| size | `size` | `sm`/`md`/`lg` (`xs`/`xl` if necessary) | `small`/`large`/`big` |
| state | native attributes preferred | `disabled`/`loading`/`selected`/`invalid` | `isDisabled`, `error` (as a visual switch) |

Rules: **`variant` manages shape/hierarchy, `tone` manages color semantics, `size` manages scale, and states use native semantic attributes**. A component may possess at most three of these simultaneously (excluding states).

---


### 5.6 Specifications for 15 core components (12 from M1-3 + 3 structural components from M8-6-0)

> **Hierarchy**: 11 atoms + 4 molecules (Breadcrumb, Pagination, PageHero, DataState, based on the four questions in §4.5). Card names are still called "12 core atoms"; **hierarchy is determined by the "Hierarchy" field in each item of this section**—otherwise, "importing atom/molecule in an atom" will be flagged as a D1 violation during review.
> **This section only defines contracts**: no `.astro` snippets, no CSS rules, no color values. Any dimensions seen in this section outside of hex/rgb or the token whitelist will be flagged as violations according to §6.1 N1/N3.
> **Always check `tokens.json` for values**: the value table for §3.5–§3.12 is being synced to the Stitch baseline (§3.14.5); documentation and JSON currently coexist with two sets of values. **This section only lists token names and does not repeat numerical values** specifically to avoid creating a third set of values. When implementing, check the JSON for the actual value of `--space-8`, do not refer to the old table in §3.6.
> **Acceptance**: For field completeness and machine gatekeeping, see §5.6.16; for contrast evidence, see §5.6.16-B (`probe-atoms.py` is reproducible).

#### 5.6.0 Eight global conventions (applicable to every component, not repeated hereafter)

| # | Convention | Criteria / Inspection Method |
|---|---|---|
| G1 | **Copy must come from props or slots**: no natural language strings within components (site has 10 locales, §1.2). Default values must be null or `undefined`; fallback text like "Previous Page" or "Close" is prohibited. | `rg -n '"[\x{4e00}-\x{9fff}]' src/components/UI/atom src/components/UI/molecule` → 0 (after M1-3 is completed) |
| G2 | **Colors must only use `--color-*`**; `--palette-*` and literal colors are violations. | §6.1 N1 / N2 |
| G3 | **Dimensions must only use L2 measurement tokens**: height, width, spacing, radius, and font size also follow `--space-*` (the same 4x multiplier scale). **Do not create a new set of "component dimension" tokens**. The literal whitelist contains only four items: `0`, `1px` (hairline border/divider, §3.8), `2px` (focus ring width, §5.4), percentages, or `auto`. | `grep -nE '[0-9]+(\.[0-9]+)?(px\|rem\|em)'` must only hit the whitelist |
| G4 | **Unified focus ring**: `outline: 2px solid var(--color-ring-focus); outline-offset: 2px`. **Do not use `box-shadow` to create rings**—shadows will be clipped by `overflow` (learned from §5.2). | Manually check if `grep -n "ring-focus"` is accompanied by `outline` |
| G5 | **Hover states only within `@media (hover: hover)`**; transition properties and durations follow the §3.9 whitelist, with `prefers-reduced-motion: reduce` offset set to 0. | §5.4 hard rule 1; N6 |
| G6 | **Pointer target ≥ `--space-6` (24×24)**, primary action ≥ `--space-11` (44×44). If insufficient, expand with padding; **do not use pseudo-elements to expand the hit area onto adjacent elements**. | WCAG 2.5.8 AA; manual |
| G7 | **Every state must have a second channel** (icon / underline / border / text / `aria-*`); do not rely on color alone. | N5 |
| G8 | **JS defaults to 0 bytes**; local interactions (removable Tag, closable Alert) have state held by the parent, and the component only renders the trigger button; see the "Local" cell in §4.3. | §7 budget table "JS per new component" |
| G9 | **Styling mechanism (D-0100)**: Tailwind has been removed. Component styles must be written in Astro scoped `<style>` or modular CSS in `src/styles/`; the four layers `reset` / `base` / `typography` / `components` are retained, and `global.css` no longer imports Tailwind. **Prohibited**: utility classes, `@apply`, `@theme`; externally exposed `class` is for layout positioning only. | `grep -rnE 'tailwind\|@apply\|@theme' src/components src/styles` → 0 (P8 of §5.6.16-C) |

**Mapping to existing components** (breaking changes that must be handled when M1-3 is implemented; do not change `src/`, only register them)

| Specifications in this section | Closest existing implementation | Differences (to be modified during implementation) |
|---|---|---|
| Button | `UI/Button.astro` renders `<a href>` | **Modify `<button>`**; migrate existing `href` call sites to Link. Current file hover has `translateY(-2px)` + `box-shadow` lift, which belongs to N10 |
| Link | None (scattered `<a>` + `global.css` a-rules) | New; `inline` variants must have a permanent underline |
| Tag | `UI/Badge.astro` (6 `variant`, 3 `size`) | `variant` → `tone` (§5.5); `note`/`tip` merged into `info`; `danger`/`success`/`warning` share the same name as status |
| Input | None (`Search` contains raw `<input>` + inline styles) | New; label/hint/error id association is generated by the component |
| Card | `UI/Card.astro` (Media Card, bound to `href`/`image`/`aspectRatio`) | New Card is container only (no `href`/`image`); Media Card is an organism, remains on the `PostCardShell` side |
| Icon | `Icons/DynamicIcon.astro` | Retain name mechanism; dimensions changed from inline px to `size` → `--space-*` |
| Avatar | `UI/Author.astro` side | New; first-letter fallback is a build-time branch (no JS) |
| Divider | None (scattered `border-top`) | New; spacing follows `--space-*`, do not write `border` on containers |
| Breadcrumb | none | New (molecule): reuses Link + ordered list |
| Pagination | `UI/Pagination.astro` (`page` object + inline px width/height + inline `<style>`) | Split props into `current`/`total`/`hrefTemplate`; change dimensions to `--space-*`; delete all px in inline `<style>` |
| Alert | `UI/Notice.astro` (`~/config` + `localStorage` + 218 lines of script) | Notice is an organism (D4 violation); Alert only accepts props, 0 JS |
| Skeleton | none | New |

---

#### 5.6.1 Button

- **Level**: atom · **Status**: Draft · **Owner**: `blog-fe` · **Spec Version**: 1.0
- **Usage**: Triggers an action **within the current page** (submit, confirm, expand); the component does not handle the result of the action.
- **When not to use**: Navigate to another URL → Link; Toggle an instant state without submission (e.g., theme) → Button + `aria-pressed`; Dangerous and irreversible → `variant="danger"` + parent `<dialog>` secondary confirmation; Navigation items → Link (`variant="nav"`).

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `variant` | enum | `secondary` | `primary` / `secondary` / `ghost` / `danger` | Appearance and hierarchy. **Default is not `primary`**: Under the One Accent Rule, "nothing filled results in terracotta" is incorrect. |
| `size` | enum | `md` | `sm` / `md` / `lg` | See "Size" |
| `type` | enum | `button` | `button` / `submit` / `reset` | Native; form submission must explicitly pass `submit` |
| `disabled` | boolean | `false` | — | Use native `disabled`, do not pass `aria-disabled` |
| `loading` | boolean | `false` | — | Driven by parent state; component is stateless |
| `name` / `value` | string | — | — | Used for form submission; does not enter visual layer |
| `label` | string | — | — | **Required for icon-only to become `aria-label`**; must be empty if default slot exists |
| `class` | string | — | — | Only layout-related (`class:list`) allowed; visual-related class names are not accepted |

**Slots**

| Name | Required | Description |
|---|---|---|
| `default` | Yes (no for icon-only) | Button text; pass `label` for icon-only |
| `icon-start` | No | Prefix icon (`Icon`, decorative, `aria-hidden` handled by Icon) |
| `icon-end` | No | Suffix icon (e.g., external link arrow) |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | — | primary: bg `--color-accent-solid` + text `--color-fg-on-accent`; secondary: transparent bg + border `--color-border-accent` + text `--color-fg-link`; ghost: transparent bg no border + text `--color-fg-default`; danger: bg `--color-status-danger-solid` + text `--color-fg-on-accent` | — |
| hover | `@media (hover: hover)` pointer hover | primary → bg `--color-accent-solid-hover`; secondary → bg `--color-accent-subtle`; ghost → bg `--color-overlay-hover`; danger → bg `--color-accent-solid-hover` (same hue, **do not add danger-hover key**) | none |
| active | pressed | Same hover bg + `translateY(1px)` (§5.4: do not add new color token) | none |
| focus-visible | keyboard focus | G4 focus ring | none (native is sufficient) |
| disabled | `disabled` | primary/danger → bg `--color-bg-muted` + text `--color-fg-disabled`; secondary/ghost → text `--color-fg-disabled` + border `--color-border-subtle`; `cursor: not-allowed`; does not respond to hover | `disabled` |
| loading | `loading=true` | Text **unchanged** + prefix spinner (Icon) + width locked; bg follows current variant | `aria-busy="true"` + simultaneous `disabled` |

Others (**non-state terms**, not in §5.4 closed set): icon-only (inferred from slot composition, no prop).

**Accessibility**

- role / semantic element: `<button type>`. **Do not use** `<a>`, `<div role="button">` (current `UI/Button.astro` is `<a>`, M1-3 to be changed).
- Keyboard: Enter / Space triggered by native; do not use Esc or arrow keys; cannot be re-triggered during `loading` (guaranteed by native `disabled`).
- ARIA: `aria-busy` (loading), `aria-label` (icon-only, from `label`). **Do not add** `role="button"` (redundant), do not add `aria-disabled` (native `disabled` exists).
- Contrast (light / dark): `fg-on-accent`/`accent-solid` **4.66 / 5.15**, hover **6.04 / 6.51** (§3.14.4); secondary text `fg-link`/`bg-surface` **6.04 / 4.72**, border `border-accent`/`bg-surface` **4.66 / 4.72** (3:1 non-text, §5.6.16-B); ghost `fg-default`/`bg-surface` **9.39 / 9.69**. disabled 2.33 / 2.29 is exempt under 1.4.3 (carries no information).
- **Text on dark backgrounds must be `--color-fg-on-accent`**: white text on dark terracotta is 3.61 (§3.14.4), writing `white` or any literal white is a violation (adding one more rule beyond N1: contrast regression in dark mode).
- Focus ring: G4; `outline-offset` ensures a gap between the ring and the solid bg (ring to canvas 4.44 / 5.15).
- Pointer target: `sm` 32 ≥ 24 (G6); `md` 40; `lg` 48 ≥ 44 (primary action uses `lg`).
- reduced-motion: transition duration to 0, remove `translateY(1px)`, spinner becomes static (§3.9 rule 3).

**Size**

| size | Height | Padding x | Font size | Radius |
|---|---|---|---|---|
| `sm` | `--space-8` | `--space-3` | `--text-sm` | `--radius-md` |
| `md` | `--space-10` | `--space-4` | `--text-sm` | `--radius-md` |
| `lg` | `--space-12` | `--space-6` | `--text-base` | `--radius-md` |

Font family `--font-sans`, font weight `--font-weight-medium`, line height `--leading-none`, icon and text spacing `--space-2`.

**Consumed tokens (whitelist, must not exceed)**

- Color: `--color-accent-solid` `--color-accent-solid-hover` `--color-accent-subtle` `--color-fg-on-accent` `--color-fg-link` `--color-border-accent` `--color-fg-default` `--color-overlay-hover` `--color-status-danger-solid` `--color-bg-muted` `--color-fg-disabled` `--color-border-subtle` `--color-ring-focus`
- Dimension: `--space-2 / 3 / 4 / 6 / 8 / 10 / 12`, `--radius-md`, `--text-sm`, `--text-base`, `--font-sans`, `--font-weight-medium`, `--leading-none`, `--duration-fast`, `--ease-standard`
- Shadow: **None** (buttons do not use shadow; hover lift is part of N10)

**Prohibitions (component-specific)**

1. Implementing buttons with `<a>` (use Link for navigation; currently violated).
2. Do not pass `label` for icon-only (N4).
3. Changing width or clearing text during `loading` (causes jitter + screen reader re-reading).
4. `text-transform: uppercase` (meaningless in Chinese, breaks body style in English).
5. Marketing CTAs with two equal-width buttons side-by-side.
6. Adding `box-shadow` lift or `translateY(-2px)` in hover (currently both exist in `UI/Button.astro`, fix with M1-3).
7. Adding new hover-specific semantic keys like `*-solid-hover` (§3.4 is a closed set, use `--color-accent-solid-hover`).

**Dependencies**: import whitelist `tokens`, `Icons/DynamicIcon` (spinner and optional icons). **0 bytes JS**.

**Visual baseline**: `e2e/__screenshots__/design-atoms/button-{light,dark}-{390,768,1440}.png`; use cases = `variant`×4 × `size`×3 × states (default/hover/active/focus-visible/disabled/loading).

---

#### 5.6.2 Link

- **Level**: atom · **Status**: Draft · **Owner**: `blog-fe` · **Spec Version**: 1.0
- **Usage**: Navigate to another URL or an anchor on the current page. It is **navigation**, not an action.
- **When not to use**: Triggering an action → Button; items unreachable on the current page (disabled state) → render plain text, Link **does not provide disabled**; entire card is clickable → Card + unique title link.

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `href` | string | — | Required | Empty `href` or `#` placeholder → violation |
| `variant` | enum | `inline` | `inline` / `nav` / `standalone` | See States |
| `external` | boolean | Inferred from `href` | — | `target="_blank"` + `rel="noopener noreferrer"` for cross-origin; explicit passing overrides inference |
| `current` | boolean | `false` | — | Current page/language → `aria-current="page"` |
| `label` | string | — | — | Only when icon-only or visible text is insufficient |
| `class` | string | — | — | Layout classes only |

**Slots**

| Name | Required | Description |
|---|---|---|
| `default` | Yes | Link text |
| `icon-end` | No | Trailing icon (external link arrow, `standalone`'s "→") |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | — | `inline`: text `--color-fg-link` + **permanent underline**; `nav`: text `--color-fg-default`, no underline; `standalone`: text `--color-fg-link` + `icon-end` | — |
| hover | `@media (hover: hover)` | Text `--color-fg-link-hover`; `nav` adds background `--color-overlay-hover`; `standalone` icon offset (`transform`, disabled under reduced-motion) | none |
| focus-visible | keyboard focus | G4 focus ring | None (native) |

Others (**non-state words**): `current` (`aria-current="page"`) — `nav` background `--color-bg-selected` + text `--color-fg-default`, `inline`/`standalone` only change text to `--color-fg-default` (**no background for body links**); `:visited` has no style (see prohibition 3). The Link row in §5.3 has no `selected`, and this section **does not add new state words**.

**Accessibility**

- role / semantic element: `<a href>`; **no `disabled` attribute** (the Link row in §5.3 also lacks it).
- Keyboard: native Tab / Enter; focus order follows DOM, no need for `tabindex` positive integers.
- ARIA: `aria-current="page"` (current item); `aria-label` only when visible text is insufficient; decorative icon `aria-hidden="true"`. External links are determined by browser/screen reader, **no English SR-only text added** (prevents untranslated strings in 10 locales, G1).
- Contrast: `fg-link`/`bg-canvas` **5.76 / 5.15** (§3.14.4); hover `fg-link-hover` (accent-700 / accent-300, see §3.14.4 `fg-code-accent` line 6.83 / 5.37 for same color pair); `nav` item `fg-default`/`bg-canvas` **8.95 / 10.57**.
- **Links in body text must have permanent underlines** (1.4.1 link-in-text-block): relying solely on color = N5 violation.
- Focus ring: G4. Pointer target: `nav` item full row ≥ `--space-11` (44); `inline` links follow line height without extra expansion (expansion causes overlap).
- reduced-motion: icon offset disabled.

**Size**

| variant | Height | Padding x | Font size | Radius |
|---|---|---|---|---|
| `inline` | Line height determined (no fixed height) | 0 | **Inherited** (no fixed font size) | 0 |
| `nav` | `--space-11` | `--space-3` | `--text-sm` | `--radius-sm` |
| `standalone` | `--space-10` | 0 | `--text-sm` | 0 |

**Consumed tokens (whitelist)**

- Color: `--color-fg-link` `--color-fg-link-hover` `--color-fg-default` `--color-bg-selected` `--color-overlay-hover` `--color-ring-focus`
- Measurement: `--space-3 / 10 / 11`, `--radius-sm`, `--text-sm`, `--font-sans`, `--duration-fast`, `--ease-standard`

**Prohibitions (component-specific)**

1. Use Link to trigger actions (submit, open modal, toggle state).
2. Do not set fixed font size/weight for Link (links in body must follow h2/p typography role; §3.5.4).
3. Coloring `:visited` (leaks reading history, and this state is not in the §5.4 closed set).
4. `<a>` lacks `href`, `href="#"`, `href="javascript:…"`.
5. External links without `external` markers cause `target="_blank"` (user loses ability to return without notice).
6. Use `text-decoration: none` to remove underlines from body links.

**Dependency**: import whitelist `tokens`, `Icons/DynamicIcon` (`icon-end`). **0 bytes JS**.

**Visual baseline**: `.../link-{light,dark}-{390,768,1440}.png`; use case = `variant` × 3 × states (default/hover/focus-visible/selected) × two contexts: in-body / in-nav.

---

#### 5.6.3 Tag

- **Level**: atom · **Status**: Draft · **Owner**: `blog-fe` · **Spec Version**: 1.0
- **Usage**: Give content a short tag (category, status, filter item). The **removable** variant belongs to §4.3 "local, non-persistent" allowed cell.
- **When not to use**: multi-line descriptions → Alert; count badges → use `tone="neutral"` static Tag; navigation filter lists → organism (Tag only renders single items).

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `tone` | enum | `neutral` | `neutral` / `accent` / `success` / `warning` / `danger` / `info` | Semantic tone (§5.5); `danger` reuses accent hue |
| `size` | enum | `sm` | `sm` / `md` | See "Size" |
| `selected` | boolean | `false` | — | Selected filter option |
| `removable` | boolean | `false` | — | Render remove button (state belongs to parent, §4.3) |
| `href` | string | — | — | Render `<a>` if passed (filter option); otherwise render `<span>` |
| `removeLabel` | string | — | **Required when `removable` is present** | Remove button `aria-label` (i18n injected by page) |
| `class` | string | — | — | Layout classes only |

**Slots**

| Name | Required | Description |
|---|---|---|
| `default` | Yes | Tag text (short, ≤ 12 full-width characters; if longer, use body text) |
| `icon-start` | No | Leading icon (e.g., status dot), decorative |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | — | `neutral`: background `--color-bg-muted` + text `--color-fg-default` + stroke `--color-border-subtle`; `accent`: background `--color-bg-surface` + text `--color-fg-link` + stroke `--color-border-accent`; other four levels use `--color-status-{success\|warning\|danger\|info}-{bg\|fg\|border}` | — |
| hover | Only when `href` or `removable`, `@media (hover: hover)` | Overlay `--color-overlay-hover`, stroke becomes `--color-border-default`; **do not change tone color** | none |
| focus-visible | Keyboard focus (interactive Tags only) | G4 focus ring (drawn outside Tag edge) | None (native) |
| selected | `selected=true` | Background `--color-bg-selected` + text `--color-fg-default` + stroke `--color-border-accent` (**stroke is the second channel**, not just background color) | `aria-current="true"` (`<a>`); static `<span>`: `aria-current="true"`; `<button>` form not provided by this component |

Others (**non-state words**): static (no `href`, no `removable`) → not focusable, no hover/focus.

**Accessibility**

- role / semantic element: `<span>` (static) / `<a href>` (filter option) / when removable, `<span>` contains `<button>`. **HTML forbids interactive nesting**: when `href` and `removable` coexist, the remove button is a **sibling** of `<a>`, not a child.
- Keyboard: only interactive Tags enter Tab sequence; remove button is a separate Tab (not merged).
- ARIA: `aria-current="true"` expresses selection (`<a>` or static `<span>`); component does not provide `<button>` selection state; remove button `aria-label` must include tag text (`{removeLabel}：{text}` is concatenated by page, G1).
- Contrast: `selected` `fg-default`/`bg-selected` **8.09 / 9.39**; `neutral` `fg-default`/`bg-muted` **8.05 / 8.94**; `accent` `fg-link`/`bg-surface` **6.04 / 4.72**; `info` **8.49 / 8.73**, `success` **4.60 / 5.62**, `warning` **4.58 / 4.97**, `danger` **6.21 / 5.63** (§3.14.4 + §5.6.16-B).
- **Do not use `--color-accent-subtle` as background for `accent` level**: `fg-link` on top is only **5.47 / 3.53** (dark mode fails), so accent Tag background is `--color-bg-surface`, emphasis via stroke.
- Pointer target: `sm` 24 (`--space-6`) just meets standard; **remove button must be ≥24 when tapped individually**, use padding to expand hit area to `--space-6` when `sm`, without overlapping adjacent Tags.
- reduced-motion: transitions reduced to 0.

**Size**

| size | Height | Padding x | Font size | Radius |
|---|---|---|---|---|
| `sm` | `--space-6` | `--space-2` | `--text-xs` | `--radius-pill` |
| `md` | `--space-8` | `--space-3` | `--text-sm` | `--radius-pill` |

Font weight `--font-weight-medium`, line height `--leading-none`, icon-text spacing `--space-1`, remove button-text spacing `--space-1`.

**Consumed tokens (whitelist)**

- Colors: `--color-bg-muted` `--color-bg-surface` `--color-bg-selected` `--color-fg-default` `--color-fg-link` `--color-border-subtle` `--color-border-default` `--color-border-accent` `--color-overlay-hover` `--color-ring-focus` `--color-status-{success|warning|danger|info}-{bg|fg|border}`
- Metrics: `--space-1 / 2 / 3 / 6 / 8`, `--radius-pill`, `--text-xs`, `--text-sm`, `--font-weight-medium`, `--leading-none`, `--duration-fast`

**Prohibitions (component-specific)**

1. Using Tag to carry multiple lines of copy or link lists (it's a label, not a paragraph).
2. Use `--color-accent-subtle` as background for accent Tag (dark 3.53, verified).
3. Inventing a 7th `tone` (§5.5's six values are a closed set).
4. Remove button has only icon, no `aria-label` (N4).
5. Remove button itself `remove()` (state belongs to parent, §4.3).
6. `selected` only changes background color, no `aria-*` added (G7 / N5).

**Dependencies**: import whitelist `tokens`, `Icons/DynamicIcon` (close icon). **JS 0 bytes** (remove behavior bound by parent via events/re-render).

**Visual baseline**: `.../tag-{light,dark}-{390,768,1440}.png`; Test cases = `tone`×6 × `size`×2 × states (default/hover/focus-visible/selected) × static/removable.

---

#### 5.6.4 Input

- **Level**: atom · **Status**: Draft · **Owner**: `blog-fe` · **Spec Version**: 1.0
- **Purpose**: Single-line text input (search, subscription email, comment nickname). ID associations for label / hint / error copy are all generated by the component.
- **When not to use**: Multi-line → `<textarea>` (M1 not implemented, use native); Filter → Tag group; File upload → native `<input type="file">` + Button.

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `label` | string | — | **Required** | Visible label text (G1: not handled by component fallback) |
| `name` | string | — | Required | Form field name; both `id` and hint/error IDs are derived from it |
| `type` | enum | `text` | `text` / `email` / `url` / `search` / `password` / `number` | Closed set; use native for other types |
| `size` | enum | `md` | `sm` / `md` / `lg` | See "Size" |
| `value` | string | — | — | Controlled semantics determined by parent |
| `placeholder` | string | — | — | **Must not replace label** (see Prohibition 1) |
| `hint` | string | — | — | Supplementary description, associated with `aria-describedby` |
| `error` | string | — | — | Non-empty implies `invalid` (single source of truth, no independent `invalid` switch) |
| `disabled` | boolean | `false` | — | Native |
| `readonly` | boolean | `false` | — | Native (not a state word, see "Other") |
| `required` | boolean | `false` | — | Native + visible marker (see Prohibition 3) |
| `autocomplete` | string | — | Native value | Must be provided for email/name fields |
| `inputmode` | string | — | Native value | Must match `number` type |
| `class` | string | — | — | Layout classes only |

**Slots**

| Name | Required | Description |
|---|---|---|
| `prefix` | No | Prefix icon (e.g., search magnifying glass), decorative |
| `suffix` | No | **Only static elements allowed** (units, shortcut hints); clear button requires JS, M1 does not handle it |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | — | Bottom `--color-bg-surface`; 1px `--color-border-default` stroke; text `--color-fg-default`; placeholder `--color-fg-muted` | — |
| hover | `@media (hover: hover)` | Stroke `--color-border-strong` | none |
| focus-visible | keyboard focus | Stroke `--color-border-accent` + G4 focus ring | None (native) |
| disabled | `disabled` | Bottom `--color-bg-muted` + text `--color-fg-disabled` + stroke `--color-border-subtle`; `cursor: not-allowed` | `disabled` |
| invalid | `error` non-empty | Stroke `--color-status-danger-solid` + error text `--color-status-danger-fg` + error icon (secondary channel) | `aria-invalid="true"` + `aria-describedby` containing error id |
| loading | — | **Not applicable**: input fields have no async state; submitting state is expressed by the submit button's `loading` | — |

Other (**non-state words**): `readonly` → base `--color-bg-sunken`; the rest are the same as default, **do not add state words** (§5.4 closed set has only 8).

**Accessibility**

- role / semantic element: `<input type>`; `<label for>` must be present and visible.
- Keyboard: native (Tab to enter, arrow keys to move the caret); do not intercept shortcuts.
- ARIA: `aria-describedby` concatenates the id values of `hint` and `error` (order: hint → error); `aria-invalid="true"` (error only); `aria-required` is not needed (native `required` already conveys it).
- **Error copy announcement**: with static rendering, use text + `aria-describedby`; only copy inserted at runtime after a user action gets `role="alert"` (same as Alert's `live` rule, see §5.6.11).
- Contrast: text `fg-default`/`bg-surface` **9.39 / 9.69**; placeholder `fg-muted`/`bg-surface` **4.87 / 4.71** (§5.6.16-B; in §3.14.4, that light cell was recorded as 4.76, rerun gave 4.87, and it was determined to be a typo, see §5.6.16-B item 3); border `border-default`/`bg-surface` **3.19 / 3.04** (3:1 non-text); readonly text `fg-default`/`bg-sunken` **8.49 / 8.73**.
- Focus ring: G4; **`outline: none` without a replacement is forbidden**.
- Pointer target: height ≥ `--space-8` (32) already meets 24; primary action ≥44 handled by submit button (G6).
- reduced-motion: transitions reduced to 0.

**Size**

| size | Height | Padding x | Font size | Radius |
|---|---|---|---|---|
| `sm` | `--space-8` | `--space-3` | `--text-sm` | `--radius-sm` |
| `md` | `--space-10` | `--space-4` | `--text-base` | `--radius-sm` |
| `lg` | `--space-12` | `--space-4` | `--text-base` | `--radius-sm` |

Spacing between label and input `--space-2`; between hint/error and input `--space-1`; label font size `--text-sm` + `--font-weight-medium`.

**Consumed tokens (whitelist)**

- Color: `--color-bg-surface` `--color-bg-muted` `--color-bg-sunken` `--color-fg-default` `--color-fg-muted` `--color-fg-disabled` `--color-border-default` `--color-border-strong` `--color-border-accent` `--color-border-subtle` `--color-status-danger-solid` `--color-status-danger-fg` `--color-ring-focus`
- Metrics: `--space-1 / 2 / 3 / 4 / 8 / 10 / 12`, `--radius-sm`, `--text-sm`, `--text-base`, `--font-sans`, `--font-weight-medium`, `--leading-normal`, `--duration-fast`

**Prohibitions (component-specific)**

1. Use `placeholder` instead of label (screen readers and autofill will fail).
2. `outline: none` without an equivalent visible focus solution.
3. `required` relying solely on color or asterisks (must have text, G7).
4. Custom clear button / password visibility toggle (requires JS, not done within M1's 0-byte budget).
5. Hidden label (includes `sr-only`: acceptable in dense form scenarios, but M1 forms only have 1–2 fields).
6. Using `invalid` as a dual switch: setting `invalid=true` when `error` is empty, creating a second source of truth.

**Dependencies**: import whitelist `tokens`, `Icons/DynamicIcon` (`prefix` and error icons). **JS 0 bytes**.

**Visual baseline**: `.../input-{light,dark}-{390,768,1440}.png`; use cases = `size`×3 × states (default/hover/focus-visible/disabled/invalid) × with/without hint.

---

#### 5.6.5 Card

- **Hierarchy**: atom (§4.5: slot only, imports no components) · **Status**: draft · **Owner**: `blog-fe` · **Spec version**: 1.0
- **Usage**: Provide a **surface boundary** (title + summary + meta) for a group of related content, separating "blocks" from "text".
- **When not to use**: Content is only one line → list item; requires whole-block navigation → Card + unique title Link (**not** whole card `onclick`); nested cards → split hierarchy (N10 prohibits card-in-card); media card (cover image + title) → organism (`PostCardShell` side), not atom.

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `variant` | enum | `flat` | `flat` / `raised` / `interactive` | `flat` no shadow; `raised` add level 1 shadow; `interactive` can hover/focus-within |
| `padding` | enum | `md` | `none` / `md` / `lg` | Padding steps |
| `as` | enum | `article` | `article` / `div` / `li` / `section` | Semantic container; cards in lists use `li` |
| `labelledby` | string | — | Heading element id | Used for `aria-labelledby`; required for `article` |
| `class` | string | — | — | Layout classes only |

**Slots**

| Name | Required | Description |
|---|---|---|
| `media` | No | Cover/thumbnail (parent decides `<img>` or placeholder) |
| `header` | No | eyebrow / meta info row |
| `default` | Yes | Title + summary |
| `footer` | No | Tags, time, actions |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | — | Bottom `--color-bg-surface` + 1px stroke `--color-border-subtle`; `flat` no shadow, `raised` add `--shadow-1` (Border Ground Rule: shadows must have strokes, §3.8) | — |
| hover | Only `interactive`, `@media (hover: hover)` | Stroke `--color-border-default` + `--shadow-3`; `transform` offset **not done** (N11 shares same risk, and card text will jitter) | none |
| focus-visible | Only `interactive`: triggered by `:focus-within` when card links gain focus | G4 focus ring (drawn outside card edge, not added to `static` cards) | None (focus is on child elements, native) |
| disabled | — | **N/A**: Card is not a control; non-clickable cards are `flat` | — |

Other (**non-state terms**): `flat` / `raised` / `interactive` are variants, not states.

**Accessibility**

- role / semantic element: `<article aria-labelledby="…">` (or `li`/`section`, determined by `as`); **do not use** `div[role="link"]`, do not give whole card `tabindex`.
- Keyboard: Card itself does not enter Tab sequence; only real links/buttons inside the card do.
- ARIA: `aria-labelledby` points to title (when 9–12 cards are on screen, screen reader users hear "card name" instead of just "article").
- **One interaction area can only have one real link**: If a `interactive` card has two links (title + tag), hover visual still applies to the whole card, but **focus ring follows the real focus**, without using a "stretched link" overlay (overlays intercept clicks to inner links).
- Contrast: body `fg-default`/`bg-surface` **9.39 / 9.69**; meta `fg-muted`/`bg-surface` **4.87 / 4.71**; title `fg-heading`/`bg-surface` **17.09 / 14.57**; `raised` (brighter `bg-raised` in dark mode) body **9.39 / 8.27** (§5.6.16-B).
- Focus ring: G4; `interactive` cards use `:focus-within` to place ring outside card edge (does not change layout, uses `outline`).
- Pointer target: links/buttons inside card each ≥ `--space-6` (G6); `media` is not a click target.
- reduced-motion: `interactive`'s `box-shadow` transition set to 0 (shadow change is not displacement, instantaneous switch is fine).

**Size**

| padding | Padding (all sides) | Slot spacing | Radius |
|---|---|---|---|
| `none` | 0 | `--space-2` | `--radius-lg` |
| `md` | `--space-6` | `--space-3` | `--radius-lg` |
| `lg` | `--space-8` | `--space-4` | `--radius-lg` |

Spacing between `media` and content is 0 (`media` flush to edge, radius clipped by top edge); title `--text-lg` + `--font-weight-semibold` + `--font-serif` (h3 role, §3.5.4); summary `--text-sm` + `--leading-relaxed`.

**Consumed tokens (whitelist)**

- Color: `--color-bg-surface` `--color-border-subtle` `--color-border-default` `--color-fg-heading` `--color-fg-default` `--color-fg-muted` `--color-ring-focus`
- Metrics: `--space-2 / 3 / 4 / 6 / 8`, `--radius-lg`, `--text-sm`, `--text-lg`, `--font-serif`, `--font-weight-semibold`, `--leading-relaxed`, `--shadow-1`, `--shadow-3`, `--duration-fast`
- **Does not affect** `--color-bg-raised` (Card bottom is always `bg-surface`; `raised` only adds shadow, does not change bottom)

**Prohibitions (component-specific)**

1. Card-in-card (N10).
2. Adding shadow to every card (§1.2: distinguish three levels of info at a glance without stacking shadows).
3. Whole card clickable (`div` + `onclick` / `role="link"` / pseudo-element overlay) — there can only be one real link, which is the card title.
4. Importing organisms or fetching data inside Card (D4).
5. Use `border-left` colored bar for category color (N10).
6. Add `--shadow-*` to `flat` cards (shadow = hierarchy; do not use if no hierarchy is needed).

**Dependencies**: import whitelist `tokens` (**no component imports**, including Icons). **JS 0 bytes**.

**Visual baseline**: `.../card-{light,dark}-{390,768,1440}.png`; use cases = `variant`×3 × `padding`×3 × states (default/hover/focus-within).

---

#### 5.6.6 Icon

- **Level**: atom · **Status**: Draft · **Owner**: `blog-fe` · **Spec Version**: 1.0
- **Usage**: Use SVG to draw a graphic whose **meaning is already expressed by nearby text**, or (when `label` is present) express a meaning independently.
- **When not to use**: The icon is the only interactive target → wrap it in Button/Link (Icon itself is not clickable); multi-color/gradient icons are needed → do not use (§1.3); brand logo → use an image (with `alt`).

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `name` | string | — | **Required**, closed set of `Icons/` | Icon name; if it does not exist, the build fails (no runtime fallback). |
| `size` | enum | `md` | `xs` / `sm` / `md` / `lg` | See "Size" |
| `label` | string | — | — | **Passing it makes it semantic** (`role="img"`); if omitted, it is always decorative. |
| `class` | string | — | — | Layout classes only |

**Slots**

| Name | Required | Description |
|---|---|---|
| — | — | **No slot**: the icon is pure SVG and accepts no content. |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | — | `fill`/`stroke` = `currentColor`; color is determined by the **parent** (Icon does not consume any `--color-*`). | `aria-hidden="true"` + `focusable="false"` (no `label`); `role="img"` + `aria-label` (with `label`) |

The remaining 7 states are **not applicable**: Icon has no hover, focus, or disabled states (interaction is handled by the parent).

**Accessibility**

- role / semantic elements: inline `<svg>`; **do not use** icon fonts or `<i class="icon-…">` (§3.5.1 fourth-family prohibition).
- Keyboard: not involved (not a focusable element).
- ARIA: default `aria-hidden="true"` + `focusable="false"`; when `label` is present, `role="img"` + `aria-label={label}`. **The two are mutually exclusive**; it is not allowed to have both `aria-hidden` and `label` at the same time.
- Decision rule: **visible text beside the icon already expresses the same meaning** → decorative; **the icon independently expresses a state** (e.g., Alert's exclamation mark) → decorative + text must state it separately (N5: state must not rely only on graphic + color).
- Contrast: **not applicable** (non-text, color inherited from the parent; the parent's color pair is handled by the parent component spec). If the icon is the **only** state indicator (not recommended), apply the non-text 3:1 rule and record it as a §6.2 exception.
- Focus ring: not applicable (not focusable).
- Pointer target: **not applicable** — Icon is not a target; the parent (Button/Link) is responsible for ≥24 / ≥44 (G6).
- reduced-motion: not applicable (static SVG).

**Size**

| size | Side length | Typical usage |
|---|---|---|
| `xs` | `--space-4` | Inline small icons, inside Tag |
| `sm` | `--space-5` | In buttons, Alert icons |
| `md` | `--space-6` | Default, navigation items |
| `lg` | `--space-8` | Empty state, card placeholder |

**Consumed tokens (whitelist)**

- Color: **none**. `fill` / `stroke` only allow `currentColor` (the only component in this section that does not consume `--color-*` — because color must be determined by context; hard-coding any semantic color would make the same icon wrong in buttons, body text, and Alert).
- Metrics: `--space-4 / 5 / 6 / 8`

**Prohibitions (component-specific)**

1. Icon font or `<i>` + `background-image`.
2. `fill`/`stroke` are written as hex, rgb, or `--color-*` (a variant of N1; the only valid value is `currentColor`).
3. Each icon inlines a full `<path>` instead of reusing a sprite (D-0054 has argued that sprite benefits are overestimated, but **new** components must not add duplicate inline paths; see §7 self-awareness 2).
4. No `label`, yet carries the only semantic meaning (screen readers cannot hear it).
5. Treat Icon as the click target (`<svg onclick>`).

**Dependency**: import whitelist `Icons/*` (sprite or `DynamicIcon`). **JS 0 bytes**.

**Visual baseline**: `.../icon-{light,dark}-{390,768,1440}.png`; use cases = `size`×4 × two types: decorative/semantic.

---

#### 5.6.7 Avatar

- **Level**: atom · **Status**: Draft · **Owner**: `blog-fe` · **Spec Version**: 1.0
- **Purpose**: author/user **identity marker** (avatar image, initials fallback when missing).
- **When not to use**: only a decorative color block → Divider/placeholder; user list → organism; clickable avatar → wrap with a parent Link (Avatar itself is non-interactive).

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `src` | string | — | — | Default uses the initials fallback directly (**build-time branch**) |
| `alt` | string | — | Required when `src` is present and non-decorative | Identity description (person's name), not "avatar" |
| `size` | enum | `md` | `xs` / `sm` / `md` / `lg` / `xl` | See "Size" |
| `shape` | enum | `circle` | `circle` / `rounded` | `circle` → `--radius-pill`；`rounded` → `--radius-md` |
| `initials` | string | — | 1–2 characters | Fallback text; mutually exclusive with `src` (`src` takes precedence) |
| `decorative` | boolean | `false` | — | When adjacent to existing name text, set `true` → `alt=""` + `aria-hidden` |
| `class` | string | — | — | Layout classes only |

**Slots**

| Name | Required | Description |
|---|---|---|
| — | — | **No slot**: Do not put text/badges in the avatar (badges belong to the organism card) |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | — | Image path: `<img>` + 1px `--color-border-subtle` stroke; fallback path: background `--color-bg-muted` + text `--color-fg-default` | Image: `alt`; fallback: `aria-hidden="true"` (`initials` is a substitute for the image, not announced twice) |

Other (**non-state term**): `fallback` (no `src`) is a **build-time** branch, not a runtime state—runtime load failures are not handled (0-byte budget), see below.

**Accessibility**

- role / semantic element: `<img>` (with `src`) / `<span aria-hidden="true">` (fallback).
- Keyboard: not applicable (non-interactive).
- ARIA: `alt` required or `decorative`; on fallback, `aria-hidden="true"` and **must** have an adjacent visible name, otherwise identity information is completely lost.
- **Runtime load failure**: no `onerror` fallback (JS budget 0); `alt` is rendered as text by the browser, equivalent to degradation. Dynamic avatars (comments section) are handled by the organism itself, not in the atom.
- Contrast: fallback text `fg-default`/`bg-muted` **8.05 / 8.94**. **Do not use `--color-fg-muted`**: measured `fg-muted`/`bg-muted` are only **4.18 / 4.34** (below 4.5, see INFO line in §5.6.16-B) — the only value in this spec that looks like it should use muted but is rejected by measurement.
- Focus ring: N/A. Pointer target: N/A (not clickable; if clickable, hit area is provided by parent Link).
- reduced-motion: N/A.

**Size**

| size | Side length | Fallback font size | Stroke | Radius |
|---|---|---|---|---|
| `xs` | `--space-6` | `--text-xs` | 1px `--color-border-subtle` | `--radius-pill` (`--radius-sm` when `rounded`) |
| `sm` | `--space-8` | `--text-xs` | Same as above | Same as above |
| `md` | `--space-10` | `--text-sm` | Same as above | Same as above |
| `lg` | `--space-12` | `--text-base` | Same as above | Same as above |
| `xl` | `--space-16` | `--text-lg` | Same as above | Same as above |

Fallback font weight `--font-weight-medium`, line height `--leading-none` (centered).

**Consumed tokens (whitelist)**

- Color: `--color-bg-muted` `--color-fg-default` `--color-border-subtle`
- Metrics: `--space-6 / 8 / 10 / 12 / 16`, `--radius-pill`, `--radius-sm`, `--radius-md`, `--text-xs`, `--text-sm`, `--text-base`, `--text-lg`, `--font-sans`, `--font-weight-medium`, `--leading-none`

**Prohibitions (component-specific)**

1. Has `src` but does not provide `alt` (or set `decorative`).
2. Use `background-image` to crop the avatar (image semantics are lost along with `alt`).
3. Use `--color-fg-muted` for initial fallback (measured 4.18 / 4.34 fail the target).
4. Render the initial as an image.
5. Put badges/online status dots in the avatar (an organism; this draws identity only).
6. Add `onclick` to Avatar (if clickable, delegate to parent Link/Button).

**Dependency**: none (native `<img>`; `width`/`height` attributes derived from size to prevent CLS). **JS 0 bytes**.

**Visual baseline**: `.../avatar-{light,dark}-{390,768,1440}.png`; cases = `size`×5 × `shape`×2 × image/fallback.

---

#### 5.6.8 Divider

- **Level**: atom · **Status**: Draft · **Owner**: `blog-fe` · **Spec Version**: 1.0
- **Usage**: draw a hairline between two groups of content to provide **rhythm**, not information.
- **When not to use**: card/input boundaries → use `border` (`border-subtle` already handles it); form field grouping → spacing (`--space-*`); semantic section changes → a heading is enough (`<hr>` is not a heading).

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `orientation` | enum | `horizontal` | `horizontal` / `vertical` | Vertical only in containers with horizontal layout (`display: flex`) |
| `spacing` | enum | `md` | `none` / `sm` / `md` / `lg` | Top/bottom (or left/right) margin steps |
| `decorative` | boolean | `false` | — | `true` → purely decorative, `aria-hidden`; `false` → structural `<hr>` |
| `class` | string | — | — | Layout classes only |

**Slots**

| Name | Required | Description |
|---|---|---|
| — | — | **No slot** |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | — | 1px `--color-border-subtle`; horizontal `border-block-start`, vertical `border-inline-start` | With `decorative=false`, `<hr>` includes `separator`; with `true`, `aria-hidden="true"` |

The other 7 states are **not applicable** (Divider has no hover/focus/disabled).

**Accessibility**

- role / semantic elements: horizontal + `decorative=false` → `<hr>` (native `separator`); vertical → `<div role="separator" aria-orientation="vertical">` (`<hr>` cannot express a vertical line); `decorative=true` → `<div aria-hidden="true">`.
- Keyboard: not involved.
- ARIA: **Only use `<hr>` in one case** — it marks "theme switching". Use `decorative=true` for purely visual spacing; otherwise screen reader users hear "separator" at every divider (fake dividers via `border-top` on existing pages are all this noise).
- Contrast: `border-subtle` against canvas **1.20 / 1.37** — **covered by a registered exemption in §3.14.4** (decorative 1px, not required to meet 3:1). When the divider must be the **only** grouping cue, use `--color-border-default` (3.04 / 3.32) and state the rationale in the spec.
- Focus ring / pointer target: not applicable.
- reduced-motion: N/A.

**Size**

| spacing | Horizontal (top/bottom margin) | Vertical (left/right margin) |
|---|---|---|
| `none` | 0 | 0 |
| `sm` | `--space-4` | `--space-3` |
| `md` | `--space-8` | `--space-4` |
| `lg` | `--space-12` | `--space-6` |

Thickness fixed at 1px (G3 whitelist: hairline).

**Consumed tokens (whitelist)**

- Color: `--color-border-subtle` (exempt tier) / `--color-border-default` (when it is the only grouping cue)
- Metrics: `--space-3 / 4 / 6 / 8 / 12`

**Prohibitions (component-specific)**

1. Writing `border-top` on a container to fake a divider (spacing cannot be unified, and it must be recalculated every time).
2. Using `border-left` colored bars (N10).
3. Using `--color-border-default` for decorative lines (spend the 3:1 budget on whitespace instead).
4. Using a Divider instead of a heading for section breaks (structural information should not rest on a line).
5. Putting a vertical Divider in a non-flex container (height collapses to 0).

**Dependencies**: none. **JS 0 bytes**.

**Visual baseline**: `.../divider-{light,dark}-{390,768,1440}.png`; cases = `orientation`×2 × `spacing`×4.

---

#### 5.6.9 Breadcrumb

- **Level**: **molecule** (§4.5: composes multiple Links + separators)　·　**Status**: draft　·　**Owner**: `blog-fe`　·　**Spec version**: 1.0
- **Purpose**: tells readers "where I am in the site structure" and provides upward navigation.
- **When not to use**: only two levels and the parent is the home page → a back link suffices; content not in a hierarchy (e.g., tag aggregation pages) → use a Tag list; more than 5 levels → fix the information architecture first (breadcrumbs should not bail out a broken IA).

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `items` | `Array<{label, href?}>` | — | **Required, ≥2 items** | Last item has no `href` (current page); middle items must have `href` |
| `navLabel` | string | — | **Required** | Text of `<nav aria-label>` (i18n injected by the page, G1) |
| `class` | string | — | — | Layout classes only |

**Slots**

| Name | Required | Description |
|---|---|---|
| — | — | **No slot**: content is fully determined by `items`. An open slot would let pages stuff in buttons/dropdowns, breaking the "pure navigation" contract |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | — | Ancestor items: text `--color-fg-muted`, no underline; current item: text `--color-fg-default`, `--font-weight-medium` | — |
| hover | `@media (hover: hover)` (ancestor items only) | Text `--color-fg-link` + underline appears (second channel) | none |
| focus-visible | Keyboard focus (ancestor items only) | G4 focus ring (ring hugs the link text, `inline` scale) | None (native) |

Other (**non-state words**): `current` (last item) → `aria-current="page"`. **§5.3 records Breadcrumb's current page in the "Other" column rather than `selected`**; this section copies the matrix as-is and does not change the acceptance basis.

**Accessibility**

- role / semantic element: `<nav aria-label={navLabel}>` + `<ol>` + `<li>`; **use an ordered list** — breadcrumbs are inherently a hierarchical sequence, and `ol` lets screen readers announce "item 2 of 4".
- Keyboard: each ancestor item is one Tab stop (≤4 items, acceptable); the current item is **not a link** and is not in the Tab sequence.
- ARIA: last item `aria-current="page"`; separators are **generated by CSS** (`li:not(:last-child)::after`), not written as text nodes — otherwise screen readers read "/" as "slash", and 10 locales would each need their own translation.
- Contrast: ancestor items `fg-muted`/`bg-canvas` **4.64 / 5.14**; current item `fg-default`/`bg-canvas` **8.95 / 10.57** (§3.14.4).
- **No collapsing, no truncation**: narrow screens allow wrapping (`flex-wrap: wrap`). Collapsing requires JS or server-side viewport guessing, and M1 does neither; the page can skip passing `items`.
- Focus ring: G4; the ring on `inline` links uses `outline-offset` so the ring does not press onto adjacent separators.
- Pointer targets: ancestor items ≥ `--space-6` (24), made up by `padding-block` (G6); **not allowed** to use `::after` to enlarge the hit area onto separators.
- reduced-motion: transitions reduced to 0.

**Size**

| Item | Value |
|---|---|
| Font size / line height | `--text-sm` / `--leading-snug` |
| Item spacing (gap) | `--space-2` |
| Spacing around separator | `--space-1` |
| Item vertical padding | `--space-1` (target height padded up to 24) |
| Radius (focus ring inner edge) | `--radius-xs` |

**Consumed tokens (whitelist)**

- Colors: `--color-fg-muted` `--color-fg-default` `--color-fg-link` `--color-ring-focus`
- Metrics: `--space-1 / 2 / 6`, `--radius-xs`, `--text-sm`, `--font-sans`, `--font-weight-medium`, `--leading-snug`, `--duration-fast`

**Prohibitions (component-specific)**

1. Collapsing / ellipsis (requires JS or viewport guessing).
2. Making the last item a link (current page linked to itself = no-op click).
3. Writing separators as text nodes (screen reader noise + i18n burden).
4. Stacking links with `<div>`/`<span>` (loses list semantics and "item n" announcements).
5. Importing organism or fetching data in molecule (D1 / D4).
6. Multiple `<nav>` all lacking `aria-label` (screen reader landmark lists become a sea of "navigation").

**Dependency**: atom `Link` (visual for `variant="nav"`, not the size of `nav`); `Icons` unused. **JS 0 bytes**.

**Visual baseline**: `.../breadcrumb-{light,dark}-{390,768,1440}.png`; cases = 2/3/5 items × states (default/hover/focus-visible) × 390 wrapping.

---

#### 5.6.10 Pagination

- **Level**: **molecule** (§4.5: combines multiple Link instances)　·　**Status**: draft　·　**Owner**: `blog-fe`　·　**Spec version**: 1.0
- **Usage**: navigate between **indexable path pagination** (such as `/blog/page/2/`), producing no query string.
- **When not to use**: infinite scroll / "Load more" → organism (requires JS and requests); only two pages → previous/next buttons (use Link); filtered-result pagination → fix the URL strategy first (M1 does not).

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `current` | number | — | **Required**, 1-based | Current page |
| `total` | number | — | **Required**, ≥1 | Total pages; when `total ≤ 1`, component renders empty (no placeholder). |
| `baseHref` | string | — | **Required** | URL for page 1 (use it when `current=1`, do not append `{page}`) |
| `hrefTemplate` | string | — | **Required, includes `{page}`** | As in `/blog/page/{page}/`; after page-number substitution the path must be a **real crawlable path** |
| `siblings` | number | `1` | 0–2 | Pages shown on each side of the current page (total item count determined by the window algorithm) |
| `navLabel` | string | — | **Required** | `<nav aria-label>`（i18n） |
| `prevLabel` / `nextLabel` | string | — | **Required** | Accessible names for prev/next (still used as `aria-label` when visible text exists, to keep speech consistent) |
| `pageLabel` | string | — | **Required, includes `{page}`** | Accessible name template for page-number links, e.g. "Page {page}" (a bare number is not enough for screen readers) |
| `class` | string | — | — | Layout classes only |

**Window algorithm (implementation contract, not a suggestion)**: always show page 1 and page `total`; `siblings` pages on each side of the current page; if ≥1 page is missing between the window and either end, render an **ellipsis placeholder** (not a link); when `total ≤ 2×siblings+5`, show everything with no ellipsis.

**Slots**

| Name | Required | Description |
|---|---|---|
| — | — | **No slot**: page numbers are algorithm-generated, not inserted by the page |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | — | Page-number text `--color-fg-muted`; border 1px `--color-border-subtle`; transparent background | — |
| hover | `@media (hover: hover)` | Text `--color-fg-link` + background `--color-overlay-hover` + border `--color-border-default` | none |
| active | pressed | Background `--color-bg-selected` (instant) + `translateY(1px)` | none |
| focus-visible | keyboard focus | G4 focus ring | None (native) |
| disabled | Prev/next reaching a boundary | Text `--color-fg-disabled`, border `--color-border-subtle`, `cursor: not-allowed`; **does not respond to hover** | Rendered as `<span aria-disabled="true">`, **not** `<a>` |
| selected | The `current` item | Background `--color-bg-selected` + text `--color-fg-default` + `--font-weight-medium` + border `--color-border-accent` (second channel: border + font weight) | Rendered as `<span aria-current="page">`, **not** `<a>` |

**Accessibility**

- role / semantic element: `<nav aria-label={navLabel}>` + `<ol>` + `<li>`; prev/next use `<a aria-label={prevLabel}>` (icon + visible text, either one).
- Keyboard: only real links enter the Tab sequence; the current page and ellipsis are not links — **this directly ensures problems like "pressing Tab 5 times to skip page numbers" cannot happen**.
- ARIA: `aria-current="page"` (current page), `aria-disabled="true"` (boundary), `aria-label` (page numbers use the `pageLabel` template). Do **not** use `title` instead of `aria-label`.
- Contrast: page numbers `fg-muted`/`bg-canvas` **4.64 / 5.14**; current page `fg-default`/`bg-selected` **8.09 / 9.39**; hover text `fg-link` **5.76 / 5.15**; disabled 2.33 / 2.29 falls under the 1.4.3 exemption (§5.6.16-B).
- **URL must be an indexable path**: `/blog/page/2/`, not `?page=2` — query strings are unfriendly to both SEO and Cloudflare cache rules (a lesson from beyond §3.10).
- Focus ring: G4. Pointer targets: page-number square `--space-10` (40 ≥ 24), prev/next `--space-11` (44).
- reduced-motion: `translateY(1px)` canceled, transitions reduced to 0.

**Size**

| Element | Side length | Padding x | Font size | Radius |
|---|---|---|---|---|
| Page number | `--space-10` | 0 (square) | `--text-sm` | `--radius-md` |
| Prev / next | `--space-11` | `--space-3` | `--text-sm` | `--radius-md` |

Item spacing `--space-1`; spacing between the block and surrounding content is decided by the page; the component carries no margin of its own (to avoid being added twice across pages).

**Consumed tokens (whitelist)**

- Colors: `--color-fg-muted` `--color-fg-default` `--color-fg-link` `--color-fg-disabled` `--color-bg-selected` `--color-overlay-hover` `--color-border-subtle` `--color-border-default` `--color-border-accent` `--color-ring-focus`
- Metrics: `--space-1 / 3 / 10 / 11`, `--radius-md`, `--text-sm`, `--font-sans`, `--font-weight-medium`, `--leading-none`, `--duration-fast`

**Prohibitions (component-specific)**

1. Generate a `?page=` query string (a static site must use indexable paths).
2. Making the current page a link or boundaries `href="#"` (dead links + screen reader noise).
3. Making the ellipsis a link or focusable element.
4. Importing i18n / site config inside the component for copy (forbidden by D4; all copy goes through props, G1).
5. Inline `<style>` uses px width/height (current `UI/Pagination.astro` round buttons are like this; M1-3 will switch to tokens).
6. Full render `total` (1000 pages = 1000 links).

**Dependency**: atom `Icon` (internally processed via `Icons/DynamicIcon`; previous/next page and page numbers are native `<a>`, no import of `Link`). **0 bytes JS** (windowing algorithm calculated during build).

**Visual baseline**: `.../pagination-{light,dark}-{390,768,1440}.png`; test cases = 3 sets of total=1 / 5 / 12 × current at start/middle/end × states (default/hover/active/focus-visible/disabled/selected).

---

#### 5.6.11 Alert

- **Level**: atom · **Status**: Draft · **Owner**: `blog-fe` · **Spec Version**: 1.0
- **Usage**: Insert a **content-related notice** (version changes, disclaimers, expiration warnings) within the body flow.
- **When not to use**: Global banners (cross-page, closable, persistent via localStorage) → organism (the `Notice` type, already flagged as violation in D4); form field-level errors → Input's `error`; temporary feedback (success) → toast (organism, requires JS).

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `tone` | enum | `info` | `neutral` / `success` / `warning` / `danger` / `info` | Semantic tones (§5.5 six-value closed set) |
| `live` | enum | `none` | `none` / `polite` / `assertive` | **Default `none`**: Notices existing upon page load should not be live regions (see accessibility rule #4) |
| `title` | string | — | — | Optional title (short phrase); body uses default slot |
| `dismissible` | boolean | `false` | — | Only renders the close button, **does not remove itself** (state belongs to parent, §4.3) |
| `closeLabel` | string | — | **Required when `dismissible` is present** | Close button `aria-label` (i18n) |
| `icon` | boolean | `true` | — | Whether to show tone icon; `false` only when body text is not explicit enough |
| `class` | string | — | — | Layout classes only |

**Slots**

| Name | Required | Description |
|---|---|---|
| `default` | Yes | Notice body (supports rich text: links, `<code>`) |
| `actions` | No | Action area (Button/Link, horizontal layout) |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | — | Background, border, text, and icon all use the same `--color-status-{success\|warning\|danger\|info}-{bg\|border\|fg\|solid}` level; `neutral` uses `--color-bg-muted` + `--color-border-default` + `--color-fg-default` | `role` is determined by `live` (see below) |
| focus-visible | Keyboard focus (only close button / elements within actions) | G4 focus ring | None (native) |

The other 6 states **do not apply**: Alert does not have hover, disabled, or loading (`tone` is a variant, not a state).

**Accessibility**

- role / semantic elements: `<div>` (or `<aside>`) + icon + body; `live="polite"` → `role="status"`; `live="assertive"` → `role="alert"`; `live="none"` → **no role** (plain block).
- Keyboard: Alert itself is not focusable; close button and elements within `actions` enter the Tab sequence.
- ARIA: `aria-hidden="true"` for icons; `title` uses `--font-weight-semibold` instead of `<h*>` (Alert should not be inserted into heading outline).
- **Only valid scenario for `role="alert"`**: Content is **inserted at runtime** by user action. Using `assertive` for notices existing on page load will interrupt screen readers when entering the page—this is the most common mistake with this component, so the default is `none`.
- Contrast: Body text against state background (§3.14.4): `success` **4.60 / 5.62**, `warning` **4.58 / 4.97**, `danger` **6.21 / 5.63**, `info` **8.49 / 8.73**.
- **Borders do not carry 3:1**: `--color-status-*-border` is a 45% mixed color, providing only **1.58–2.12** contrast against the canvas (INFO row of §5.6.16-B). Alert is not a control; tone is identified by **icon + text** (N5), not the border. `--color-border-default` of `neutral` achieves 3.04 / 3.32 against the canvas, meeting the requirement incidentally.
- Close button: ≥ `--space-6` (24), `aria-label={closeLabel}`; **forbidden** to have only an ✕ icon without a label (N4).
- reduced-motion: transitions set to 0; close animation is skipped (instant removal).

**Size**

| Item | Value |
|---|---|
| Padding | `--space-4` |
| Spacing between icon and body | `--space-3` |
| Spacing between title and body | `--space-1` |
| Spacing between body and actions | `--space-3` |
| Radius | `--radius-md` |
| Icon size | `--space-5`（Icon `size="sm"`） |
| Title | `--text-base` + `--font-weight-semibold` + `--leading-snug` |
| Body text | `--text-sm` + `--leading-relaxed` |

**Consumed tokens (whitelist)**

- Colors: `--color-status-{success|warning|danger|info}-{bg|fg|solid|border}`, `--color-bg-muted`, `--color-border-default`, `--color-fg-default`, `--color-fg-link`, `--color-ring-focus`
- Metrics: `--space-1 / 3 / 4 / 5 / 6`, `--radius-md`, `--text-sm`, `--text-base`, `--font-sans`, `--font-weight-semibold`, `--leading-snug`, `--leading-relaxed`

**Prohibitions (component-specific)**

1. Use `live="assertive"` / `role="alert"` for notices existing on page load.
2. Use `border-left` colored bar to express tone (visual anti-pattern explicitly forbidden by N10; use full background + border + icon instead).
3. Distinguishing tone by color alone (must include icon + text, N5).
4. Moving `Notice`'s `localStorage`/`sessionStorage` logic into Alert (that is an organism, the §4.3 "local but with side effects" pattern).
5. Close button manages its own `remove()` (parent controls state, G8).
6. Nesting Alert inside Alert / Card inside Alert inside Card (hierarchical noise).
7. Using Alert as a marketing banner (§1.3).

**Dependency**: atom `Icon`, atom `Button` (close button). **0 bytes JS**.

**Visual baseline**: `.../alert-{light,dark}-{390,768,1440}.png`; test cases = `tone`×5 × with/without `title` × closable/non-closable × `live` levels (`live` does not change visuals, only verifies `role` in DOM).

---

#### 5.6.12 Skeleton

- **Level**: atom · **Status**: Draft · **Owner**: `blog-fe` · **Spec Version**: 1.0
- **Usage**: **Hold the layout position** before content arrives to prevent layout shifts (CLS) after loading. It represents the shape of "content yet to arrive," not decoration.
- **When not to use**: Loading local data < 200ms → render directly (a skeleton flash is worse than no display); need retry/error state → Skeleton + text; unknown content shape → use `block` level, do not fabricate fake cards.

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `variant` | enum | `text` | `text` / `block` / `circle` | See "Size" |
| `lines` | number | `1` | 1–6 (`text` only) | Text lines; last line width 60% (percentage is valid, G3) |
| `ratio` | string | — | `16/9` / `4/3` / `1/1` / `3/4` (`block` only) | Image placeholder ratio; if not provided, height is 100% determined by parent container |
| `size` | enum | `md` | `xs` / `sm` / `md` / `lg` / `xl` (`circle` only) | Same scale as Avatar |
| `loadingLabel` | string | — | **Required** | "Loading" text for screen readers (i18n injected by page, G1) |
| `class` | string | — | — | Layout classes only |

**Slots**

| Name | Required | Description |
|---|---|---|
| — | — | **No slots**: Skeletons must not contain real content |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | — | Bottom `--color-bg-muted`; shimmer effect uses `--color-overlay-hover` (overlay, does not change base color); `animation: shimmer` uses `--duration-slower` + `--ease-linear` + `infinite` (one of the unique exemptions for N6) | Outer `role="status"` + `aria-busy="true"`; shape `aria-hidden="true"` |

Other (**non-state terms**): `prefers-reduced-motion: reduce` → static color block without animation (**not** setting duration to 0 while still looping).

**Accessibility**

- role / semantic elements: outer `<div role="status" aria-busy="true" aria-live="polite">`; inner shape `aria-hidden="true"`. Screen readers will only hear `loadingLabel` once, not be flooded by 6 gray blocks.
- Keyboard: not involved (not focusable).
- ARIA: `role="status"` + `aria-live="polite"` (when content arrives, the parent can simply replace the whole block); **do not** use `aria-label` to replace `loadingLabel`'s visible text role—it is for screen readers and displays no text visually.
- **Must unmount after content arrives**: Skeleton is not part of the "loaded" state (the parent handles replacement; the component does not set timers).
- Contrast: **1.08 / 1.16** between `bg-muted` and the shimmer overlay—decorative; no 3:1 requirement; `bg-muted` against the canvas **1.05 / 1.21** (the skeleton is not a control, so no threshold is set; INFO line).
- Focus ring / pointer target: not applicable.
- reduced-motion: `animation: none` (static block); **do not** paper over it with "0 duration + infinite" (some browsers still repaint).

**Size**

| variant | Height | Width | Radius |
|---|---|---|---|
| `text` (per line) | `--space-3` | 100% (last line 60%) | `--radius-sm` |
| `block` | Determined by `ratio` or the parent container | 100% | `--radius-lg` |
| `circle` | `--space-6 / 8 / 10 / 12 / 16` (same as Avatar) | Same height | `--radius-pill` |

For `text` with multiple lines, line spacing is `--space-2`; spacing between `block` and adjacent elements is `--space-3`.

**Consumed tokens (whitelist)**

- Color: `--color-bg-muted` `--color-overlay-hover`
- Measurement: `--space-2 / 3 / 6 / 8 / 10 / 12 / 16`, `--radius-sm`, `--radius-lg`, `--radius-pill`, `--duration-slower`, `--ease-linear`

**Prohibitions (component-specific)**

1. Using Skeleton for decorative shimmer (§1.3 / N6).
2. Making the Skeleton look like a real card (that's an organism concern and invites implementations to copy the card structure).
3. Leaving the Skeleton placeholder in place after content arrives.
4. Adding shadow/stroke to Skeleton (it is not a surface and has no elevation).
5. Using `infinite` animation for anything other than the Skeleton (N6: the only exemption is Skeleton / spinner).
6. `text` line count >6 (if longer, use `block`; otherwise its visual weight is confused with body text).

**Dependencies**: none. **JS 0 bytes**.

**Visual baseline**: `.../skeleton-{light,dark}-{390,768,1440}.png`; test cases = `variant`×3 × `ratio`×4 (`block`) × `lines` 1/3/6; plus one static baseline for reduced-motion.

---
#### 5.6.13 PageHero

- **Level**: molecule · **Status**: draft · **Owner**: `blog-fe` · **Spec version**: 1.0
- **Usage**: Unified header for content pages (series / gallery / friend links / search / archive / about): kicker + h1 + lede + stats row + optional bottom border; six pages share one above-the-fold skeleton.
- **When not to use**: Home page hero (`HeroMasthead` is an organism; it owns the composition); in-page group subheading → `SectionHead`; article body header is handled by the article template.

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `title` | string | — | **Required** | h1 text |
| `kicker` | string | — | — | Mono uppercase label with a leading accent rule; if empty, the whole row is not rendered (rule included) |
| `lede` | string | — | — | Secondary copy, single paragraph; if empty, no empty container is left |
| `meta` | array | `[]` | `{ icon?, label, quiet? }[]` | Stats / status line; `quiet: true` uses the `fg-muted` muted tier; if the array is empty, the whole row is not rendered |
| `divider` | boolean | `true` | — | Bottom 1px divider (`border-subtle`); series pages pass `false` |
| `id` | string | — | Provide at least one of `slug` | id of the h1 (the page's `aria-labelledby` depends on it) |
| `slug` | string | — | — | Fallback when `id` is not given: h1 id = `${slug}-title` |
| `titleClass` | string | — | — | Additional semantic class on the h1 (preserves `.page-hero__title`); only for existing page contract selectors such as `donations-title` / `talks-title`; no visual change |
| `class` | string | — | — | Layout classes only |

**Slots**

| Name | Required | Description |
|---|---|---|
| `default` | No | Additional page-header row (Tag group, external link buttons); if not passed, the whole block is not rendered |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | — | Single form: kicker `--color-fg-muted` + rule `--color-accent-solid`; h1 `--color-fg-heading` + `--text-4xl`; lede `--color-fg-default` + `--text-base` + `--measure-prose`; meta defaults to `--color-fg-default`, `quiet` tier `--color-fg-muted` + `--text-xs`; `divider` uses `--color-border-subtle` | h1 carries `id`; the page points to it with `aria-labelledby` |

No hover / focus / disabled / loading / selected / invalid: PageHero is a static structure and carries no interaction (controls in the slot bring their own states).

**Accessibility**

- role / semantic element: outer `<header>` + `<h1>`; the kicker is `<p>` (not a heading, to avoid disrupting the outline); meta uses list semantics (icon `aria-hidden="true"`).
- Keyboard: not applicable (not focusable itself).
- ARIA: the h1 must have `id` (provide at least one of `id` or `slug`), otherwise the page cannot `aria-labelledby`.
- Contrast: h1 `fg-heading`/`bg-canvas` **16.29 / 15.89**; lede `fg-default`/`bg-canvas` **8.95 / 10.57**; meta muted tier `fg-muted`/`bg-canvas` **4.64 / 5.14**; rule `accent-solid`/`bg-canvas` **6.43 / 5.15** (decorative, no threshold).
- Focus ring / pointer targets: not applicable (no interaction of its own).
- reduced-motion: no animation, no transitions (0 `transition`).

**Size**

| Item | ≥768 | ≤768 | ≤450 |
|---|---|---|---|
| h1 | `--text-4xl` | `--text-3xl` | Same as ≤768 |
| kicker | `--text-xs` + `--font-mono` + `--tracking-wide` | Same as left | Same as left |
| lede | `--text-base` + `--leading-relaxed` | No reduction (body readability first) | Same as left |
| Accent rule | Width `--space-12`, height 2px | Same as left | Same as left |
| Vertical rhythm | Top `--space-6` / bottom `--space-6` | Same as left | Below `--space-4` |
| meta gap | `--space-3` | Same as left | `--space-2` |

h1 **forbidden** `clamp()` / `vw` (D-0149): only a bare breakpoint switch between the two font-size tiers above is allowed.

**Consumed tokens (whitelist)**

- Colors: `--color-fg-heading` `--color-fg-default` `--color-fg-muted` `--color-accent-solid` `--color-border-subtle`
- Metrics: `--space-1 / 2 / 3 / 4 / 6 / 12`, `--text-4xl`, `--text-3xl`, `--text-base`, `--text-xs`, `--font-sans`, `--font-serif`, `--font-mono`, `--font-weight-regular`, `--tracking-tight`, `--tracking-wide`, `--leading-tight`, `--leading-relaxed`, `--measure-prose`

**Prohibitions (component-specific)**

1. Adding `clamp()` / `vw` / a third font-size tier to h1 (D-0149: 768 is the only breakpoint).
2. Writing page-specific visuals (card, grid, tag colors) in components — that's the page card's job.
3. Using the kicker for navigation or clickable content (it is a label, not a link).
4. Stuffing long sentences into `meta` (anything over one line belongs in the lede); using `quiet` to mean "secondary" rather than "disabled".
5. Shadows / gradients / background blocks (the page header is not a surface; there is no elevation).

**Dependencies**: `Icon` (meta icons). **JS 0 bytes**.

**Visual baseline**: `.../pagehero-{light,dark}-{390,768,1440}.png`; cases = full form (kicker + lede + meta×4 + divider) and minimal form (title only, `divider={false}`).

---

#### 5.6.14 SectionHead

- **Level**: atom · **Status**: Draft · **Owner**: `blog-fe` · **Spec Version**: 1.0
- **Purpose**: a heading row for a group within a page: `title` + right-side `meta` note + right-side `action` link, with a bottom edge separating it from body content. All "section headings" across the six pages share it, so h2 spacing, bottom edge, and alignment have a single implementation.
- **When not to use**: the page's first-screen hero title → `PageHero`; small headings inside cards (no bottom edge needed) → the card's title field; collapsible behavior needed → organism (requires JS).

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `title` | string | — | **Required** | Heading text |
| `id` | string | — | **Required** | id of the h2/h3; the page's `<section aria-labelledby>` depends on it; missing means red |
| `meta` | string | — | — | Right-side note (e.g., "fixed order", "newest first"), plain text, not a Tag; if empty, not rendered |
| `level` | number | `2` | `2` / `3` | Heading level; `3` is only for pages that already have one h2 level; skipping levels is not allowed |
| `class` | string | — | — | Layout classes only |

**Slots**

| Name | Required | Description |
|---|---|---|
| `action` | No | Right-side action slot (the page passes `Link` or `Button`); if not passed, only meta is shown |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | — | Heading `--color-fg-heading` + `--text-2xl` + `--tracking-tight`; meta `--color-fg-muted` + `--text-sm`; bottom border 1px `--color-border-subtle`; `padding-block-end` `--space-3` | `id` lands on the heading element; the page points to it with `aria-labelledby` |
| focus-visible | Keyboard focus (only elements inside the `action` slot) | G4 focus ring (built into Link / Button) | None (native) |

**Accessibility**

- role / semantic element: true heading element (`h2` / `h3`, rendered per `level`), not `<div>` pretending to be a heading; `id` **required**, otherwise the page's `aria-labelledby` has no target.
- Keyboard: itself is not focusable; Link / Button inside `action` enter the Tab sequence.
- ARIA: do not add `role`; `meta` is `<p>`, not in the heading outline; do not repeat the `title` text within the `action` region.
- Contrast: heading `fg-heading`/`bg-canvas` **16.29 / 15.89**; meta `fg-muted`/`bg-canvas` **4.64 / 5.14**; action link `fg-link`/`bg-canvas` **5.76 / 5.15**; bottom border `border-subtle`/`bg-canvas` **1.20 / 1.37** (divider, ≥1.0).
- Focus ring / pointer target: N/A (no interaction on its own).
- reduced-motion: no animations, no transitions.

**Size**

| Item | ≥768 | ≤768 |
|---|---|---|
| Layout | One line, `justify-content: space-between`, `align-items: baseline` | Wraps to two lines (`flex-direction: column`), `gap` `--space-2` |
| Title | `--text-2xl` + `--leading-tight` | Same as left (do not reduce font size; only change layout) |
| meta / action | Stack vertically within the same sidebar, `gap` `--space-2` | Second line below the title row |
| Bottom edge | 1px `--color-border-subtle` + `padding-block-end` `--space-3` | Same as left |

**Consumed tokens (whitelist)**

- Colors: `--color-fg-heading` `--color-fg-muted` `--color-fg-link` `--color-border-subtle`
- Dimension: `--space-2 / 3`, `--text-2xl`, `--text-sm`, `--text-xs`, `--font-sans`, `--font-serif`, `--font-weight-regular`, `--tracking-tight`, `--leading-tight`

**Prohibitions (component-specific)**

1. `id` empty or duplicate values (page `aria-labelledby` will resolve to nothing; two `id` on the same page will collide).
2. Use `level=3` to skip h2 (heading hierarchy must not skip levels).
3. Turn `meta` into a Tag pill or colored count (the count is text, not a status color).
4. The component wraps `<section>` / `<header>` itself (container and spacing are the page's responsibility).
5. Add decorations other than the divider in this component (shadow, background block, oversized icon glyph).

**Dependency**: none (`action` slot is passed in by the page; the component does not import Link / Button, avoiding reverse atom dependency). **JS 0 bytes**.

**Visual baseline**: `.../sectionhead-{light,dark}-{390,768,1440}.png`; cases = title only / title + meta / title + action / title + meta + action.

---

#### 5.6.15 DataState

- **Level**: molecule · **Status**: draft · **Owner**: `blog-fe` · **Spec version**: 1.0
- **Purpose**: the two **terminal states** of data fetching: `empty` (true empty set) and `error` (fetch failure). The six pages' "no content" and "content unavailable" use one copy structure and spacing, so each page does not write its own.
- **When not to use**: content is loading → no such state (all six pages fetch at build time, see below); field-level validation failure → `Input`'s `error`; one-off action feedback → toast (organism).

**Props**

| Name | Type | default | value | Description |
|---|---|---|---|---|
| `kind` | enum | — | **Required**: `empty` / `error` | Two states are mutually exclusive (G-14) |
| `title` | string | — | **Required** | `empty` → `<h2>`; `error` → Alert title |
| `message` | string | — | **Required** | Description copy (one sentence explaining why it is empty / why it failed) |
| `icon` | string | — | Icons closed-set icon name (required when `empty`) | `error`: ignore (always use Alert's warning icon) |
| `code` | string | — | — | mono reason code for `error`; do not render this line by default, **do not write unknown as a placeholder** |
| `codeLabel` | string | — | — | Prefix for the reason code line (i18n injected by the page) |
| `class` | string | — | — | Layout classes only |

**Slots**

| Name | Required | Description |
|---|---|---|
| `default` | No | Action area (e.g. "Back to home", "Try another keyword"); `empty` / `error` can both be provided |

**States**

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| default | `kind="empty"` | Circular icon background `--color-bg-muted` + `--radius-pill` + diameter `--space-12`; icon `--color-fg-muted`; title `--color-fg-heading` + `--text-xl`; description `--color-fg-muted` + `--text-sm` + `--measure-prose` | Title is `<h2>`; **do not add** `role="status"` (present on page load, not a live region); icon `aria-hidden="true"` |
| focus-visible | Keyboard focus (only elements inside the `default` slot) | G4 focus ring (provided by the passed-in control) | None (native) |

**No `loading` variant**: all six pages fetch data at build time (O5); no 'loading' state on the client; use `Skeleton` for a placeholder; use this component's `error` for errors.

**Accessibility**

- role / semantic element: `empty` is `<div>` + `<h2>` + `<p>` + optional action area; `error` reuses `Alert tone="warning"` (`live="none"`: present on page load, do not use assertive).
- Keyboard: not focusable itself; Link / Button in the action area are in the Tab order.
- ARIA: icons are always `aria-hidden="true"` (decorative, semantics carried by the heading); the reason code is **text**, not color (N5), and the prefix is injected by `codeLabel` (G1: components do not write natural language).
- Contrast: heading `fg-heading`/`bg-canvas` **16.29 / 15.89**; description `fg-muted`/`bg-canvas` **4.64 / 5.14**; icon on circular icon background `fg-muted`/`bg-muted` **4.18 / 4.34** (decorative, no threshold, INFO); `error` uses Alert warning body **4.58 / 4.97**; reason code `fg-muted`/`bg-canvas` **4.64 / 5.14**.
- Focus ring / pointer target: N/A (no interaction on its own).
- reduced-motion: no animations, no transitions (no entrance fade-in).

**Size**

| Item | ≥768 | ≤450 |
|---|---|---|
| Vertical padding | `--space-12` | `--space-8` |
| Icon diameter | `--space-12` | `--space-10` |
| Title / description spacing | `--space-2` | Same as left |
| Description width | `--measure-prose` | Same as left |
| Reason code | `--text-xs` + `--font-mono` | Same as left (no reduction) |

**Consumed tokens (whitelist)**

- Colors: `--color-bg-muted` `--color-fg-heading` `--color-fg-default` `--color-fg-muted`
- Metrics: `--space-2 / 8 / 10 / 12`, `--text-xl`, `--text-sm`, `--text-xs`, `--font-sans`, `--font-serif`, `--font-mono`, `--font-weight-regular`, `--tracking-tight`, `--leading-tight`, `--leading-relaxed`, `--measure-prose`, `--radius-pill`

**Prohibitions (component-specific)**

1. Add a `loading` variant (data fetched at build time, no loading state; use `Skeleton` for the client-side placeholder).
2. `empty` and `error` appearing together on the page (G-14: the two states are mutually exclusive).
3. Using a color block / red border to indicate "error" (tone is carried by Alert's icon + copy, N5).
4. Reason code uses "unknown" / empty string as the placeholder (do not render the row when no code is present).
5. Hard-coding Chinese copy in the component (`title` / `message` / `codeLabel` are all injected by the page, G1).
6. Entrance animation / Fade-in (N11).

**Dependencies**: `Icon`, `Alert` (same-level atom, molecule → atom is valid). **0 bytes JS**.

**Visual baseline**: `.../datastate-{light,dark}-{390,768,1440}.png`; use cases = `empty` (with / without action) + `error` (with / without `code`).

---


#### 5.6.16 Section self-check (judge `blog-pm` / `blog-qa` item by item accordingly)

**A · 15 × 5 field completeness** (missing one cell = `REQUEST_CHANGES`)

| # | Component | Subsection | props | slots | states | a11y | Use token |
|---|---|---|---|---|---|---|---|
| 1 | Button | §5.6.1 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 2 | Link | §5.6.2 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 3 | Tag | §5.6.3 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 4 | Input | §5.6.4 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 5 | Card | §5.6.5 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 6 | Icon | §5.6.6 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 7 | Avatar | §5.6.7 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 8 | Divider | §5.6.8 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 9 | Breadcrumb | §5.6.9 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 10 | Pagination | §5.6.10 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 11 | Alert | §5.6.11 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 12 | Skeleton | §5.6.12 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 13 | PageHero | §5.6.13 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 14 | SectionHead | §5.6.14 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 15 | DataState | §5.6.15 | ✓ | ✓ | ✓ | ✓ | ✓ |

Field definitions follow the §5.1 template: **Props** / **Slots** / **States** / **Accessibility** (a11y) / **Consumed tokens (whitelist)**. Also includes "Size / Prohibitions / Dependencies / Visual baseline" from the template — these are not acceptance items, but missing them during implementation will cause rework.

**B · Contrast measurement (all 42 scenarios run; the table below extracts the 40 lines actually referenced in the spec; same metric as §3.14.4)**

Script: `~/.hermes/profiles/blog-design/cache/scratch/probe-atoms.py` (truly parses `var()` and `color-mix(in oklab)` of `tokens.json`, WCAG relative luminance; exit code 0 = all pass). The table below shows the **lines actually referenced in the component spec**:

| Scenario | light | dark | Threshold | Conclusion |
|---|---|---|---|---|
| Button primary font `fg-on-accent`/`accent-solid` | 4.66 | 5.15 | ≥4.5 | PASS |
| Button primary hover text | 6.04 | 6.51 | ≥4.5 | PASS |
| Button danger text (same color pair as primary) | 4.66 | 5.15 | ≥4.5 | PASS |
| Button secondary text `fg-link`/`bg-surface` | 6.04 | 4.72 | ≥4.5 | PASS |
| Button secondary border `border-accent`/`bg-surface` | 4.66 | 4.72 | ≥3.0 | PASS |
| Button ghost text `fg-default`/`bg-surface` | 9.39 | 9.69 | ≥4.5 | PASS |
| Button disabled text `fg-disabled`/`bg-muted` | 2.33 | 2.29 | 1.4.3 exemption | INFO |
| Link inline `fg-link`/`bg-canvas` | 5.76 | 5.15 | ≥4.5 | PASS |
| Link nav `fg-default`/`bg-canvas` | 8.95 | 10.57 | ≥4.5 | PASS |
| Tag selected `fg-default`/`bg-selected` | 8.09 | 9.39 | ≥4.5 | PASS |
| Tag accent `fg-link`/`bg-surface` | 6.04 | 4.72 | ≥4.5 | PASS |
| **Tag accent if using `accent-subtle` background (not adopted)** | **5.47** | **3.53** | ≥4.5 | INFO (change background accordingly) |
| Tag neutral `fg-default`/`bg-muted` | 8.05 | 8.94 | ≥4.5 | PASS |
| Tag info `status-info-fg`/`-bg` | 8.49 | 8.73 | ≥4.5 | PASS |
| Tag success `status-success-fg`/`-bg` | 4.60 | 5.62 | ≥4.5 | PASS |
| Input text `fg-default`/`bg-surface` | 9.39 | 9.69 | ≥4.5 | PASS |
| Input placeholder `fg-muted`/`bg-surface` | 4.87 | 4.71 | ≥4.5 | PASS |
| Input border `border-default`/`bg-surface` | 3.19 | 3.04 | ≥3.0 | PASS |
| Input readonly text `fg-default`/`bg-sunken` | 8.49 | 8.73 | ≥4.5 | PASS |
| Card body text `fg-default`/`bg-surface` | 9.39 | 9.69 | ≥4.5 | PASS |
| Card meta `fg-muted`/`bg-surface` | 4.87 | 4.71 | ≥4.5 | PASS |
| Card raised body text `fg-default`/`bg-raised` | 9.39 | 8.27 | ≥4.5 | PASS |
| Card title `fg-heading`/`bg-surface` | 17.09 | 14.57 | ≥4.5 | PASS |
| Avatar initials `fg-default`/`bg-muted` | 8.05 | 8.94 | ≥4.5 | PASS |
| **Avatar initials using `fg-muted` (not adopted)** | **4.18** | **4.34** | ≥4.5 | INFO (text color changed accordingly) |
| Breadcrumb ancestor item `fg-muted`/`bg-canvas` | 4.64 | 5.14 | ≥4.5 | PASS |
| Breadcrumb current item `fg-default`/`bg-canvas` | 8.95 | 10.57 | ≥4.5 | PASS |
| Pagination page number `fg-muted`/`bg-canvas` | 4.64 | 5.14 | ≥4.5 | PASS |
| Pagination current page `fg-default`/`bg-selected` | 8.09 | 9.39 | ≥4.5 | PASS |
| Alert info body | 8.49 | 8.73 | ≥4.5 | PASS |
| Alert warning body | 4.58 | 4.97 | ≥4.5 | PASS |
| Alert danger body | 6.21 | 5.63 | ≥4.5 | PASS |
| Alert neutral border `border-default`/`bg-canvas` | 3.04 | 3.32 | ≥3.0 | PASS |
| Alert info border `status-info-border`/`bg-canvas` | 3.04 | 3.32 | ≥3.0 | PASS |
| **Alert success/warning/danger border against canvas** | **1.88 / 1.58 / 1.82** | **2.12 / 1.99 / 1.88** | No threshold | INFO (see 3. below) |
| Skeleton shimmer `border-subtle`/`bg-muted` | 1.08 | 1.16 | ≥1.0 | PASS |
| Divider `border-subtle`/`bg-canvas` | 1.20 | 1.37 | ≥1.0 | PASS |
| Focus ring `ring-focus`/`bg-canvas` | 4.44 | 5.15 | ≥3.0 | PASS |
| PageHero h1 / SectionHead title / DataState title `fg-heading`/`bg-canvas` | 16.29 | 15.89 | ≥4.5 | PASS |
| PageHero kicker short rule (decorative) `accent-solid`/`bg-canvas` | 6.43 | 5.15 | No threshold | INFO |
| DataState icon on circular icon background (decorative) `fg-muted`/`bg-muted` | 4.18 | 4.34 | No threshold | INFO |

Three readings (**don't treat INFO as PASS or as a defect**):

1. **`disabled` is exempt under 1.4.3**: disabled state carries no information; 2.33 / 2.29 are not defects; but **disabled state must not be the sole conveyance** (either explain why the action can't be done, or don't disable it).
2. **State border (45% blend) carries no 3:1 requirement**: Alert is not a control; tone is conveyed by icon + text (N5). Writing it as "must be 3:1" would force a darker border key for each of the four tones—that adds a closed set for an unnecessary threshold.
3. **`§3.14.4` one cell needs correction**: `fg-muted / bg-surface` light records **4.76**, rerunning the same script for this section gives **4.87** (dark 4.71 matches). 4.76 matches no adjacent color pair (against `bg-canvas`: 4.64; against `bg-raised`: also 4.87), so it is a typo. Both values pass 4.5, **no design conclusions are affected**; when rewriting §3.4.7, correct the entry to the rerun value.

**C · Machine gate (runnable directly; P5/P7/P9/P10 determined by `verify-atoms.py`)**

| # | Gate | Command | Expected |
|---|---|---|---|
| P1 | All 12 subsections of M1 are present (`SPECS` still lists only 12). | `grep -cE '^#### 5\.6\.(1\|2\|3\|4\|5\|6\|7\|8\|9\|10\|11\|12) ' docs/DESIGN.md` | `12` |
| P2 | Five fields each occur 12 times (§5.6.1–§5.6.12 range). | `for f in Props Slots States Accessibility 'Consumed tokens'; do grep -c "^\*\*$f" docs/DESIGN.md; done` | Each `12` |
| P3 | No literal colors in this section | `awk '/^### 5\.6 /,/^## 6\./' docs/DESIGN.md \| grep -cE '#[0-9a-fA-F]{3,8}\|rgba?\(\|hsla?\('` | `0` |
| P4 | No palette references in this section | Same as above, replaced with `grep -c -- '--palette-'` | `0` |
| P5 | All token names come from `tokens.json` | `python3 verify-atoms.py` (extract all `--[a-z0-9-]+` in this section and diff against the JSON semantic+primitive keys) | Set difference `∅` |
| P6 | Size literals limited to allowlist | `awk '/^### 5\.6 /,/^## 6\./' docs/DESIGN.md \| grep -oE '[0-9]+(\.[0-9]+)?(px\|rem\|em)' \| sort -u` | Only `1px` and `2px` occur |
| P7 | State terms form a closed set (§5.4) | `python3 verify-atoms.py` (extract first column of States table and deduplicate) | ⊆ 8 terms |
| P8 | No Tailwind syntax (D-0100) | `grep -rnE 'tailwind\|@apply\|@theme' src/components src/styles` | `0` |
| P9 | No utility class names in this section | `python3 verify-atoms.py` (scan utility names of the form gap-4, px-3, text-sm in backtick snippets) | `0` |
| P10 | Whitelist self-consistency | `python3 verify-atoms.py` (tokens appearing in each component's "non-prohibited segments" − that component's whitelist) | Set difference `∅` |

**Two notation conventions for P5/P10** (script parses these; deviations cause false positives):

1. **Compact notation**: `--space-2 / 3 / 4 / 6` = same prefix + following numbers; script expands before comparison. **Do not mix two prefixes on the same line** — script only expands using the first prefix; later numbers are treated as nonexistent tokens.
2. **Counterexample exemption**: Sentences containing 'not adopted / do not use / cannot use / prohibited / do not' are treated as counterexamples (e.g., 'do not use accent light background' in Tag) and excluded from whitelist comparison—otherwise the act of 'recording a rejected value' would itself be flagged as a violation.

**The three sections of M8-6-0 are not covered by P1–P10**: `verify-atoms.mjs`'s `SPECS` still follows the 12 enum values in M1. `§5.6.13–15` (PageHero / SectionHead / DataState) is constrained only by `verify-atom-docs` and `verify-doc-drift`. Expanding P1–P10 to 15 requires syncing the whitelists in `SPECS` and P10—that's a follow-up card; don't change the scope here.

**D · Consistency with the §5.3 state matrix**

| Component | States declared in this section | Columns checked in §5.3 | Consistent |
|---|---|---|---|
| Button | default / hover / active / focus-visible / disabled / loading | Same as left (6/6) | ✓ |
| Link | default / hover / focus-visible | Same as left (3/3) | ✓ |
| Tag | default / hover / focus-visible / selected | Same as left (4/4) | ✓ |
| Input | default / hover / focus-visible / disabled / invalid | Same as left (5/5) | ✓ |
| Card | default / hover / focus-visible | Same as left (3/3) | ✓ |
| Icon | default | Same as left (1/1) | ✓ |
| Avatar | default | Same as left (1/1) | ✓ |
| Divider | default | Same as left (1/1) | ✓ |
| Breadcrumb | default / hover / focus-visible | Same as left (3/3) | ✓ |
| Pagination | default / hover / active / focus-visible / disabled / selected | Same as left (6/6) | ✓ |
| Alert | default / focus-visible | Same as left (2/2) | ✓ |
| Skeleton | default | Same as left (1/1) | ✓ |

**The 'current page' entries for Breadcrumb and Pagination are not in the same column**; this is the existing convention in §5.3 (Breadcrumb under 'Other', Pagination under `selected`), and this section copies it unchanged—**the matrix is the acceptance basis for M1-3; changing it changes the acceptance criteria**. If M1-3 wants to unify it, follow the §8 process to change the matrix; don't implement separate rules.

**E · No-implementation self-check**

| Check | Criterion | Conclusion |
|---|---|---|
| No component code | Throughout §5.6: no `.astro` snippets, no `<style>` blocks, no CSS selector rules, and no Tailwind utility class names (D-0100) | ✓ |
| No implementation file changes | Only `docs/DESIGN.md` was written in this section (+ evidence-gathering script at `~/.hermes/profiles/blog-design/cache/scratch/`). Changes under `src/` (`src/styles/*`, `package.json`, etc.) come from parallel card M1-2 (token compilation) and D-0100 (Tailwind removal), and were **not written by this section**. | ✓ |
| No new tokens | This section only references existing keys in `tokens.json`; where new keys would be needed (e.g. danger hover), it explicitly states 'do not add'. | ✓ |

---

### 5.7 organism component spec (practice from M8-4 onward shows: not every component fits into §5.6)

The 15 components in §5.6 are structural pieces with 'no behavior, or local behavior only': given props, they render fully; 0 bytes of JS. **Components with lifecycles, cross-page singletons, or third-party network dependencies do not fit the same table**—their main risk is not 'whether visual values map back to tokens', but 'when they exist, whether page changes break them, and who errors are reported to'. §5.7 onward takes on this category; field order still follows §5.1, but each component must additionally answer three things:

1. **Existence**: conditions for a node to exist (not "hiding" conditions, but "existence" conditions).
2. **Lifetime boundary**: who creates it, who destroys it, and who owns it on page/route change.
3. **Failure path**: when external dependencies (network, CSP, third-party stream) fail, what the user sees and what the screen reader announces.

> Relationship to §5.6: components in §5.7 **do not participate in** P1–P10 gate (that criteria set is bound to 12 structural parts; `SPECS` of `verify-atoms.mjs` is a hard-coded enumeration). Their machine constraints are the "assertable invariants" stated in their respective sections + e2e test case names.

#### 5.7.1 SitePlayer (site-level floating player)

- **Level**: organism · **Status**: draft · **Owner**: `blog-fe` · **Spec version**: 1.0
- **Usage**: The site's only persistent audio outlet. Mounted outside `main`; playback continues across page changes; visitors who have never hit play get zero nodes and zero requests site-wide.
- **When not to use**: One-off in-page audio (a single radio drama segment in an article) → in-page player, not the overlay; multiple tracks / playlists / lyrics → that's not this component, it's a music platform (§5.7.1 prohibition #10); purely visual "now listening" decoration → use `Tag`.

**Props**

This component has no Astro props (`SitePlayer.astro` only emits global styles, not DOM). Its input is **data attributes on the page**, read by the script on mount:

| Attribute | Required | Description |
|---|---|---|
| `data-radio-open` | No | Presence means "this page has a trigger button" → mount the player unconditionally on that page (`/radio/`) |
| `data-radio-station` | No | Station id dispatched on card click (two custom events: `radio-open` / `radio-station`) |
| `radioPersistMode` | — | Compile-time constant (`src/config/radio-flags.ts`): `armed` = exists only after play is pressed; `always` = persists site-wide. |

The station itself (name, subtitle, stream URL, live status) is site data (`src/config/radio.ts`), **not a component prop**: the component does not import `~/content` and does not accept URL parameters (D4).

**Slots**

None. The control set is closed (six) and accepts no page-level extensions.

**States**

`data-state` has only three values—`idle` / `expanded` / `error`. It is a **layout contract** (only three clearance heights are recognized); differences in play/pause/loading/ended are expressed via assertion-only `data-playing` and `data-busy`.

| state | Trigger | Visual (which tokens to use) | ARIA |
|---|---|---|---|
| S0: none | Play not pressed (`armed` mode) | **Does not exist**: not `display:none`; no node | — |
| S1 `idle` | Armed, collapsed | Collapsed pill: `--radius-pill` + 1px `--color-border-strong` + `--color-bg-raised` + `--shadow-4` | Play key name: `Play: {station}`; collapse key: `aria-expanded="false"` |
| S2 `expanded` playing | `play` event | Card: `--radius-lg` + 1px `--color-border-subtle` + `--color-bg-raised` + `--shadow-4`; play button `--color-accent-solid` solid fill | Play button name changes to `Pause: {station}`; `data-playing="true"` |
| S3 `expanded` pause | `pause` event | Same as S2 | Name reverts to `Play: {station}` |
| S3b `ended` | `ended` event | Progress resets to zero (not triggered on live streams; only reachable with on-demand sources) | Announce `Playback ended` |
| S4 `loading` | `loadstart` / `waiting` | Replace play button with spinner (`--duration-slower` + infinite on `--ease-linear`, one of two allowed spots for §3.9), **button size unchanged** | `aria-busy="true"`, remove immediately on exit |
| S5 `error` | `error` event / source unreachable | Fall back to error pill: `--color-status-danger-bg` + 1px `--color-status-danger-border` + copy `--color-status-danger-fg` | Announce error once; retryable, dismissible |

**Why not remove S5 wholesale**: the error only occurs after the user clicks play; removing the control then equals "clicked the button, the button disappeared", with no explanation for screen readers. Keep a pill with `--space-11` height, text, and two ways out.

**Accessibility**

- role / semantic element: root element `<aside>` (implicit `complementary`) + `aria-label`; **do not add** `role="region"`—it is supplementary content, not a main region to surface in the landmark list. The node is outside `main`, so page changes do not cause it to be reread as content.
- Play / Pause: **name flips with state; do not use `aria-pressed`**. The toggle button semantics are "pressed state persists between activations", whereas play changes "what the element is doing". Reserve `aria-pressed` for true toggles: the mute button (constant name `Mute`, `aria-pressed` flips).
- Collapse button: accessible name comes from **visible text** (station name + subtitle); extra hints go only in `title`. Setting `aria-label` on it triggers `label-content-name-mismatch`—screen reader speech and on-screen text would not match.
- live region: persistent single node, `role="status"` + `aria-live="polite"`; write only state transitions (playing / paused / playback ended / failed), compare against existing text before writing, and skip if identical. **Never write `timeupdate`**. Do not announce page titles on page changes—@swup/a11y-plugin already announces `Navigated to`; repetition is noise.
- Keyboard: `Esc` collapses to a pill (does not stop playback); only the explicit close button closes it. Tab order uses native order only; do not set positive `tabindex`.
- Contrast (actual run, reproduced via `scripts/probe-player-contrast.py`): track title `fg-heading`/`bg-raised` **17.09 / 12.42**; body-level icon `fg-default`/`bg-raised` **9.39 / 8.27**; subtitle `fg-subtle`/`bg-raised` **4.87 / 5.39**; focus ring `ring-focus`/`bg-raised` **6.75 / 4.02**; pill control boundary `border-strong`/`bg-raised` **4.87 / 4.02**; play button icon `fg-on-accent`/`accent-solid` **6.75 / 5.15**; failure copy `status-danger-fg`/`status-danger-bg` **8.19 / 5.63**; LIVE badge `status-success-fg`/`status-success-bg` **4.60 / 5.62**; card hairline `border-subtle`/`bg-raised` **1.26 / 1.07** (decorative; no threshold per §3.8 Border Ground Rule).
- **Don't apply `fg-muted` to `bg-raised`**: In dark mode it's only **4.02**, below 4.5. Always use `fg-subtle` for subtitles. Likewise, use `border-strong` for control boundaries (4.87 / 4.02), not `border-default` (2.59 in dark mode).
- Focus ring / pointer targets: all focusable elements `outline: 2px solid var(--color-ring-focus)` + offset 2px; primary action 44×44 (`--space-11`), secondary 24×44, hit area at least 24×24.
- reduced-motion: spinner stops, text only; expand/collapse only uses `opacity`, no height animation or movement.

**Size**

| Parts | Collapsed pill | Expanded (> 768) | Expanded (≤ 768) |
|---|---|---|---|
| inline-size | `max-content`, max `--layout-sidebar` | `min(--layout-sidebar, 100vw − --space-8)` | viewport − 2 × `--space-3` |
| Block height | `--space-11` | Auto-size to content (`ResizeObserver` set to `--site-player-block-size`) | Same as left |
| Positioning | `inset-inline-end: --space-4`；`inset-block-end: env(safe-area-inset-bottom) + --space-4` | Same as left | `inset-inline: --space-3`; `inset-block-end` raised an additional 60px at ≤ 640 (BottomTabs, M8-6-6) |
| Z-index | `--z-overlay` (30): must cover `--z-sticky` (20) nav and back-to-top, and must be covered by `--z-modal` (50) | Same as left | Same as left |

**Block height is not hard-coded**: expression values like 132 / 100 are for verification only in old drafts; use `ResizeObserver` to set the real height in the implementation, so a single padding change won't distort clearance.

**Three clearance invariants** (each assertable): V1: does not intersect the back-to-top button rectangle and has spacing ≥ `--space-3`; V2: does not intersect the nav; V3: when scrolled to the document bottom, the last line of body copy and the footer are not covered. The method is bottom padding on `#app` + raising `#back-to-top` when `body:has(.site-player)` — **when the player is absent, these two rules do not apply**, so other pages across the site remain visually unchanged.

**Consumed tokens (whitelist, must not exceed)**

- Colors: `--color-bg-raised` `--color-border-subtle` `--color-border-strong` `--color-fg-heading` `--color-fg-default` `--color-fg-subtle` `--color-accent-solid` `--color-accent-solid-hover` `--color-fg-on-accent` `--color-ring-focus` `--color-status-danger-{fg,bg,border}` `--color-status-success-{fg,bg,border}`
- Metrics: `--space-1 / 2 / 3 / 4 / 6 / 8 / 11`, `--radius-xs`, `--radius-lg`, `--radius-pill`, `--shadow-4`, `--layout-sidebar`, `--text-sm`, `--text-xs`, `--font-sans`, `--font-mono`, `--font-weight-medium`, `--leading-snug`, `--tracking-wide`
- Motion: `--duration-fast`, `--duration-slower`, `--ease-standard`, `--ease-linear`
- Layering: `--z-overlay`, `--z-sticky`

Literal allowlist = `0` / `1px` / `2px` / percentages / `auto` / `env(safe-area-inset-bottom, 0px)` from §6.1 G3, plus one component-specific entry (registered in §6.2 X6):

- **Raise bottom nav by 60px at ≤ 640** — BottomTabs' existing fixed height (M8-6-6); it is not yet in the closed token set; here it only reuses the same number, no new token.

LIVE badge font size uses `calc(var(--text-xs) * 0.85)`: a 4-character all-caps mono label, scaled proportionally; do not add a sixth font size token (2026-12-16 measurement: with current Radio Paradise, `--text-xs` does not wrap at full size, title container 98px, single-line truncation, badge width 36.5 → 41.2px). Clearance height uses component-local variable `--site-player-block-size` (`ResizeObserver` writes real pixels); it is not a design token and is not in `tokens.json`.

**Prohibitions (component-specific)**

1. Render an empty shell when there is no data, then hide it via CSS (S0 criterion: `document.querySelector` is null + 0 media requests).
2. Autoplay; `play()` without a user gesture.
3. `role="alert"` / `aria-live="assertive"`; write `timeupdate` into the live region.
4. Use `aria-pressed` for play/pause; set `aria-label` on the collapse toggle so it differs from the visible text.
5. Progress bar: for live streams (no duration, cannot seek), **do not render a progress bar**—a bar stuck at 0 is a false state. Only allow `input[type=range]` when switching to an on-demand source.
6. `backdrop-filter`, frosted glass, gradients, marquee.
7. Icon buttons without accessible names; ✕ icon-only.
8. Any hex / `rgb()` / color name / `z-index` literal / theme checks in components.
9. Third-party audio libraries (howler / plyr / media-chrome, etc.); 0 new runtime dependencies.
10. Expansion into a music platform: playback queue, lyrics, sharing, playlist switching. **The boundary is "one radio station + six controls".**
11. Hard-coding copy (G1) or a stream URL (URL only in `src/config/radio.ts`) inside the component.
12. **Sounding simultaneously** with the in-page player: when any `HTMLMediaElement` on document starts playback, this component first `pause()` (single audio stream site-wide).

**Dependencies**

- import allowlist: `~/config/radio`, `~/config/radio-flags`; no third-party imports, no L1/L2 components (reusing `Button` would conflate the 44 primary-action and 24 secondary size sets).
- Client JS: **gate script ≤ 0.5KB gz** (arm check, event binding, `import()` player chunk), **player chunk ≤ 4KB gz**; unarmed pages have only the gate and zero media requests. This is a registered exception to §7's "0 bytes by default for every new component" (§6.2 X6).
- Singleton lives in DOM / `window`, not module scope alone: swup `reloadScripts: true` re-runs modules on every page transition, resetting module-level variables.
- Close = `pause()` → detach `src` → `load()` → detach node (cut stream, not hide).

**Visual baseline**

- No separate page-level baseline is produced: arm-on-play leaves non-playing visitors with zero nodes across 400+ pages, so `e2e/__screenshots__/pages`'s 42 images **do not need to be regenerated** — this is the machine proof that "the player does not change any existing page".
- Shape and avoidance are handled by `e2e/pages-radio.spec.ts` (11 deterministic assertions: routing / navigation entry / zero nodes, zero requests / interaction contract / ARIA / no overflow / no intersection with BottomTabs / axe) and `docs/_reviews/radio-dock/site-player-check.cjs` (A–F six real-playback assertion segments); audible assertions are enabled with `RADIO_LIVE=1`.

> **Relationship to the working draft**: `docs/governance/26-m8-4-player-spec.md` (506 lines) is the full design-phase derivation; this chapter is the merged contract version, and on conflict **this chapter takes precedence**. Three known differences: ① no progress bar rendered (the source is an infinite live stream); ② `ended` substate is unreachable but retained in code; ③ clearance height uses measured `ResizeObserver` instead of the 132 / 100 formula constants. The LIVE badge is new in this chapter (absent from the working draft DOM skeleton).

---

## 6. Prohibitions

### 6.1 Hard prohibitions (12 items, all machine-checkable)

| # | prohibitions | Why | Check method | Current baseline |
|---|---|---|---|---|
| N1 | **Hard-coded colors in components** (hex / `rgb()` / `hsl()` / color names) | Dark mode will miss updates; theme changes will require rework | `grep -nE "#[0-9a-fA-F]{3,8}\|rgba?\(\|hsla?\(" src/components` | **41 hex + 32 rgba values across 19/90 files**; M1 target 0 |
| N2 | **Use `--palette-*` in components** | Bypassing the semantic layer = light/dark colors cannot be controlled | Same as G-T4 | 0 (`--palette-*` is the new v1.0 name; once in place, it should only appear in `tokens.css`) |
| N3 | **Arbitrary radius values** | Radius is part of the brand language; writing it ad hoc becomes "every card is different" | `grep -n "border-radius:" src/components \| grep px` | **34 px literal occurrences** (4px×8, 20px×5, 8px×5...); target 0 (for exceptions see §6.2) |
| N4 | **Unlabeled icon buttons** | Screen reader users hear only "button" | axe `button-name` | Production is already at 0 critical/serious (D-0057); keep it |
| N5 | **Expressing state by color alone** | Indistinguishable for color-blind users | Manual + axe `color-contrast`/`link-in-text-block` | Existing alerts already have icons; new components follow §5.4 |
| N6 | **Infinite animations** (`animation-iteration-count: infinite`) | Continuous repainting drains battery, distracts reading, and violates P5 | `grep -n "infinite" src/` | Only Skeleton/Spinner is allowed |
| N7 | **Breakpoint magic numbers** | One more number means one more unverifiable branch | `grep -rho "@media[^{]*" \| grep -oE "[0-9]+px" \| sort -u` | Current: 6 canonical values (450/640/768/1024/1280/1440) + 2 footer drifts (360/480, see X5); an 8th = red |
| N8 | **`z-index` literals** | Stacking wars can only be solved by adding numbers | `grep -rn "z-index:" src/` | Current: 11 values (including `9999`/`10000`); target: keep only the 8 tiers of §3.11 |
| N9 | **Checking the theme inside components** (`[data-theme=…]` / `prefers-color-scheme`) | Theme logic must converge in the token layer | `grep -rn "data-theme\|prefers-color-scheme" src/components src/styles \| grep -v tokens.css` | Current: `ToggleTheme` is present (JS reading/writing `data-theme` is allowed; CSS checking is not) |
| N10 | **Visual anti-patterns**: a fourth font family / gradient text / cards inside cards / `border-left` colored bars / dashboard big numbers | These are the main sources of "AI feel" and "template feel" (§1.3) | Manual review + screenshot baseline | — |
| N11 | **LCP element with an entrance animation**, or animation starting from `opacity:0` | D-0088 / D-0094 measured twice: directly delays LCP by 0.3–1.6s | Lighthouse checks the LCP element + manual review of above-the-fold CSS | Already fixed (`page-enter` changes only opacity, starting at 0.55) |
| N12 | **Adding a runtime dependency for visuals / adding rules to the global stylesheet** | R-31: article page CSS 39.7/40KB is already at the limit; `13` §1 four decision questions | `git diff package.json` + CSS size gate | Global CSS 133KB raw / 26KB gz |

### 6.2 Exception register (no "silent violation"; only "registered violation")

| # | Exception | Location | Why not change now | Owner | Resolution timing |
|---|---|---|---|---|---|
| X1 | Nav shell `46px`, nav item `10px` radius | `src/styles/components.css` / `Nav` | Header is outside M1 scope; changing it moves the site-wide visual baseline | blog-fe | M2 Header refactor |
| X2 | `z-index: 9999` (heatmap tooltip), `10000` (skip-link) | `heatmap.css` / `base.css` | Need to first determine the stacking relationship between tooltip and toast/modal | blog-design | At the end of M1 (§10 pending 5) |
| X3 | viz 6 colors share light values in dark mode | Bangumi | Categorical colors are not state colors; charts have separate contrast requirements | blog-design | M2 (showcase page) |
| X4 | `Expressive Code`'s `!important` variable overrides | `global.css`（D-0057） | A third party declares same-named variables on `.expressive-code`; only specificity can be raised | blog-fe | Follow EC upgrade |
| X5 | One-off breakpoints `480px` / `360px` in `Footer.astro` | `src/components/Layout/Footer.astro:306,336` | The footer grid really needs to narrow earlier around 360; M2 folded into `--bp-xs`(450) | blog-fe | M2 Header/Footer refactor |
| X6 | **JS budget exception for new components** (gate ≤0.5KB gz + chunk ≤4KB gz), **LIVE badge font size** `calc(var(--text-xs) * 0.85)`, **≤640 bottom nav lift** `60px` | `src/components/UI/organism/SitePlayer.astro` | The player must load on demand (0 requests for visitors who have not played); the badge scales proportionally without opening a new font-size tier; `60px` is an existing BottomTabs value (M8-6-6) not yet in the token closed set. All three are registered in §5.7.1. | blog-fe | BottomTabs height should fold in when it becomes a token |

**Registration rule**: a new exception must add a row to this table + state the resolution timing; exceptions without a timing are treated as violations in review.

---

## 7. Performance and budget constraints (design side)

Design does not create budget illusions. `06-performance-budget.md` §2.1 and R-31 have already pushed the math to "one more bit breaks it", so the design system itself must carry cost ceilings:

| Item | Ceiling | Current | Basis |
|---|---|---|---|
| `tokens.css`（raw） | **≤ 12KB** | Existing `tokens.css` 5,037B + `variables.css` 7,968B = **13,005B** | After merging, the two must be smaller than now (dedupe + converge naming) |
| Global styles (gz) | ≤ 45KB | 41.8 KB (`06` §2 table) | `06` §2 |
| Article page CSS (gz) | ≤ 40KB | **39.7KB** (R-31, at the limit) | R-31 explicitly requires "before V2 adds styles, decide whether to raise the gate or trim EC" |
| Article page JS (gz, gate) | ≤ 40KB | p95 34.9KB | D-0052 / D-0056 |
| JS for each new component | Default **0 bytes** | Target for 12 components | `16` §3.3 "no client JS (unless interaction requires it)" |
| Exception: SitePlayer (§5.7.1) | Gate **≤ 0.5KB gz** + chunk **≤ 4KB gz** | Measured 297B / 3,092B gz | The only registered behavior component (§6.2 X6); pages not armed have only the gate and zero media requests |
| New font files | **0** | The existing stack uses only system/existing fonts | `16` §6.1 unresolved; do not add casually |
| New runtime dependency | **0** | — | `12` §7.3、R-34 |

> **P7 matches this section's value**: the cap for `tokens.css` (raw) is written as **12KB** in both §2 P7 and this section; it may only be changed in both places together. The "Current" column in this section is the pre-migration baseline (old site `tokens.css` 5,037B + `variables.css` 7,968B = 13,005B); M1-2's generated artifact `src/styles/tokens/tokens.css` is currently **11,380B** (measured 2026-11-02, `check-tokens` 10/10 PASS).

**Three design-side principles**

1. **Shadow and radius are cheap; blur and filters are not**: `backdrop-filter` is the main compositing cost on mobile; allow it only in the nav shell (already present today), and ban it in all new components.
2. **Icons use SVG, not icon fonts**: `06` §3 reports inline SVG has already pushed article-page HTML to 115KB; the design-side response is to **reuse `<symbol>`/sprite for the same icon** (D-0054 has argued sprite gains are overestimated, but **new** components still must not introduce icon fonts or one inline path per icon).
3. **Motion buys "understanding", not "wow"**: motion budget = 0 extra requests, 0 extra dependencies, pure CSS or reuse existing scripts.

---

## 8. Change process

### 8.1 Versioning and ownership

`DESIGN.md` and `tokens.json` share the **same version number** (`version` field + this article's title). The semantic version is defined by the **contract-breaking surface**, not by "change size":

| Version | What counts as | Example | Required |
|---|---|---|---|
| **patch**（1.0.x） | Minor value tweak; key unchanged; contrast conclusion unchanged | `--space-7` from 28→30px (would be blocked by the "n×4" gate; example only); ±2 brightness on one color | Update baseline screenshot + QA reviews diff |
| **minor**（1.x.0） | **Added** token / role / state / component specs, backward-compatible | Added `--color-status-info-*`; added `--radius-2xl` | Full evidence set (§8.4) |
| **major**（x.0.0） | **Rename or delete** tokens, change naming syntax, change hierarchy rules, change state vocabulary | `--color-fg-*` rename; atom/molecule definition change | Must include **migration mapping table** (e.g., §3.13) + site-wide regression |

**1.0.0 → 1.1.0 determination (recorded in `tokens.json` + this card rewritten in §3)**

First, "what does it look like literally": palette changed from "current site 19 neutrals + vermilion" to Stitch baseline (`neutral` split into `paper`/`ink` two hues, 7 values derived for WCAG, step granularity 25→50, palette keys 37→43), primitive font size/line height/radius/shadow/motion/layout **all values changed**, keys added (`--leading-none`, `--leading-snug`, `--layout-article`) **but none deleted**. Values changed, keys added, visuals changed—**not a patch**.

Next, "what is it by §8.1 criteria": major's three criteria are **rename / delete token / change naming syntax**. 52 semantic keys **none renamed, none deleted**, component layer contract surface (`--color-*`'s 52 names + metric family names) unchanged; `--palette-*` only consumed by `tokens.css`, zero component dependencies (G-T4 guarantees), so "palette internal step reordering" is **invisible** to components. `--layout-medium` is also not "deleting a published token"—it only appeared in v1.0 docs, never entered `tokens.json`, zero consumers, belongs to **proposal withdrawal**.

Conclusion: **minor (1.1.0)**. What was actually broken is the **visual baseline** (must reissue + manual diff, §8.4 E4), not the component contract; migration mapping table was already in §3.13, and M1 hasn't migrated the site yet, so no "published API changed but users don't know".

> Conversely: if someday you need to reorder steps on a published palette (components already referencing `--palette-*`), that is major—**the criterion is "who depends on it", not "how many lines changed"**.

**Who signs what**

| Action | Record | Implementation | Gate | Acceptance | Visual direction |
|---|---|---|---|---|---|
| Change DESIGN.md | `blog-design` | — | — | `blog-pm` | PO (only when §1/§2 change) |
| Change tokens.json | `blog-platform` (per this doc) | `blog-platform` | `blog-qa` | `blog-pm` | — |
| Implement components with tokens | — | `blog-fe` | `blog-qa` | `blog-pm` | — |

### 8.2 five-step process (standard path for token changes)

```
Proposal, impact scope, modify tokens.json, evidence, signature
(Card + rationale) -> (Component inventory) -> + Regenerate tokens.css -> (Baseline+scripts+metrics) -> (QA->PM)
                                        + Bump DESIGN.md version
```

**① Proposal**: Open a proposal, stating "why change", "what if not changed", "which real page proves it" ("design trends look nice" is not allowed).

**② Impact scope**: Calculate machine work between steps ① and ②, don't rely on memory:

```bash
# Affected components (by token name)
grep -rln -- "var(--color-fg-muted)" src/components src/pages src/styles

# Affected token count and reference count (this is what I used to calculate §3.13)
# Deduplicated count of var(--*) under src/

# Any bypassing of semantic layer
grep -rn -- "--palette-" src/components src/pages src/styles --include=*.css --include=*.astro
```

Impact scope must land on three things: **component list** (how many files), **which in 12-component matrix** (§5.3), **whether baseline needs change** (visual change → yes).

**③ Change token**: First change `tokens.json`, then `node build-tokens.mjs` generate `tokens.css`, finally change corresponding tables and version number in this doc. **Order cannot be reversed**—changing components first then backfilling tokens is explicitly prohibited by `16` §4 ("no hard-coding in components then backfilling").

**④ Evidence**: See §8.4, missing any item means rejection (`docs/governance/11-team-org.md` §5.2 handover trio same criteria).

**⑤ Sign-off**: QA issues `PASS` / `REQUEST_CHANGES` / `ABORT`; PM determines per §9; only changes involving §1 visual narrative/§2 principles need PO sign-off.

### 8.3 Three mandatory questions for impact scope (write in card)

1. **Who consumes it?** (file count + component names)
2. **Do both light and dark need changes?** (color changes almost always "yes", metric changes almost always "no")
3. **Will visuals change?** (yes → baseline must update, and someone must review diff)

### 8.4 Evidence checklist (four-piece set for token/component changes)

| # | Evidence | Command / File | When required |
|---|---|---|---|
| E1 | **Consistency** | `node build-tokens.mjs --check` exit code 0 | Every time tokens.json changes |
| E2 | **Key alignment** | G-T2 script output (light/dark diff = ∅) | Every time colors change |
| E3 | **Contrast** | Appendix C script output, all PASS | Every time colors change (including new state colors) |
| E4 | **Visual baseline** | `e2e/__screenshots__/design-atoms/` 3 viewports × 2 themes diff; page-level `e2e/__screenshots__/pages/` (6 pages × 3 viewports × 2 themes, M5-11) | When visuals change |

Supplement: **Baseline can only be updated via `--update-snapshots`, and must be manually reviewed for diff** (`16` §3.5). CI must not auto-update baseline—auto-updated baseline equals no baseline.

Page-level baseline (`e2e/pages.visual.spec.ts`) must first be built with `pnpm visual:build:pages` using fixed content—it runs on `e2e/fixtures/pages-visual/`'s 6 frozen articles, not the live local articles; otherwise adding one article to `src/content/article/` will shift homepage/archive layout, causing visual gate to fail in places unrelated to the theme. Baselines for both platforms generated separately (Linux uses `mcr.microsoft.com/playwright:v1.66.1-noble`), process see README "Visual Baseline (Screenshot Regression)".

### 8.5 Rollback

- **Changes must be a single rollback-able atomic commit**: `tokens.json` + `tokens.css` + `DESIGN.md` in the same commit. Splitting into three commits makes "rollback token but forget to rollback docs" the default outcome.
- Rollback command: `git revert <sha>` (don't change history, only add reverse commit).
- **Rollback baseline together**: Visual baseline is PNG in the same commit; rolling back token without rolling back baseline will cause CI to fail in the wrong place.
- Rollback drill: M1-5 must perform at least one "change a color → baseline turns red → revert → turns green" proof (same logic as G5 rollback drill: **not drilled = not done**).

### 8.6 When must write `docs/governance/decision-log.md`

The following six types of changes **write decision record before acting** (`blog-pm` maintained, append-only):

1. Add/delete palette hue or step;
2. Add semantic `role` (changed §3.2 closed set);
3. Add/modify breakpoint;
4. Add z-index level;
5. Change contrast threshold or exemptions (§3.4.7 exemption section);
6. Change any budget limit in §7.

Normal patch (value fine-tuning, new component spec) does not need separate decision record, but needs card + evidence.

**v1.1.0 → v1.2.0 determination (2026-11-12, §5.7 merged)**: Per §8.1 minor criteria "**add** spec, backward compatible"—added §5.7 family and §5.7.1 section, `tokens.json` keys and values zero changes, 52 semantic keys, 8 z-index levels, 6 breakpoints, 9 font sizes all unchanged. Therefore not major (no rename/delete/syntax change), not patch (patch means values changed requiring baseline reissue, here baseline unchanged). Same version requirement (§3.12.1) makes `tokens.json`'s `version` bump together, that's all.

---

## 9. Acceptance checklist (`blog-pm` determines item by item)

**Conclusion only three options**: `PASS` / `REQUEST_CHANGES` / `ABORT`. Filling `REQUEST_CHANGES` must provide actionable fix items.

### 9.1 Three acceptance items for card

| # | Acceptance item | Criterion | Evidence location | Conclusion |
|---|---|---|---|---|
| A1 | **Sections complete** | Doc contains §1 visual narrative, §2 design principles, §3 token classification and tables (8 types: color/typography/space/radius/shadow/motion/breakpoint/zIndex, both palette and semantic layers), §4 component hierarchy, §5 component spec template, §6 prohibitions, §8 change process | TOC titles 1–8 | |
| A2 | **Naming convention can directly guide tokens.json** | §3.2 provides syntax and closed set; §3.4 lists 52 semantic keys' light/dark values; §3.12 provides JSON structure and 6 structural constraints; copy-paste to generate `tokens.json`, no need to ask design again | §3.2 / §3.4 / §3.12 | |
| A3 | **Reviewable** | Each acceptance item has **determinable criteria** and **evidence location** (not undeterminable statements like "good doc quality"); all 16 items in §9.2 checkable | This section | |

### 9.2 Refined acceptance items (16 items, judged one by one)

| # | Acceptance item | Criteria (how to judge) | Evidence | Conclusion |
|---|---|---|---|---|
| V1 | Visual narrative is executable | §1.3 Every "rejection" has an alternative; §1.4 the three memorable points can be verified by screenshot | §1 | |
| V2 | Principles carry criteria | §2 Each of the seven has a "criteria" column and is testable (width/contrast/key set/budget) | §2 | |
| V3 | Two-layer model explained clearly | §3.1 Clarifies palette/semantic who can use each; §3.2 provides regex syntax | §3.1–3.2 | |
| V4 | palette complete and verifiable | §3.3 All four color families (neutral/accent/status/viz) listed; step rules mechanically verifiable; the 18 neutral values = production originals | §3.3, Appendix C | |
| V5 | semantic table is a closed set | §3.4 52 keys in 6 groups; each key has light/dark/purpose | §3.4 | |
| V6 | Single method for dark/light color overrides | §3.2 Four rules: override colors only, key sets equal, components don't detect theme, `data-theme` single source | §3.2、§3.12 | |
| V7 | Contrast measured | All 25 rows in §3.4.7 PASS; exemptions state their basis | §3.4.7, Appendix B | |
| V8 | All 8 token types present | One section each: typography / space / radius / shadow / motion / breakpoint / zIndex / color | §3.5–3.11 | |
| V9 | Component hierarchy has a defined dependency direction | §4.2 four prohibitions (D1–D4) + check command; §4.3 state ownership determination | §4 | |
| V10 | Current-state layer assignment includes counts | §4.4 covers 90 components (11 directories), totaling 90 | §4.4 | |
| V11 | Spec template is fillable | §5.1 template includes purpose/props/slots/states/a11y/token/forbidden/dependency/baseline; §5.2 has a complete example | §5 | |
| V12 | Unified state vocabulary | §5.4 eight states, each with trigger/visual/ARIA | §5.4 | |
| V13 | Prohibitions are checkable | §6.1 twelve items, each with a check method + **current baseline numbers** | §6 | |
| V14 | Exceptions have an exit | §6.2 five exceptions (X1–X5), each with an owner and resolution time | §6.2 | |
| V15 | Change process is executable | §8.2 five steps, §8.4 four pieces of evidence, §8.5 rollback, §8.6 six mandatory record categories | §8 | |
| V16 | Performance constraints with numbers | §7 seven limits; tokens.css ≤12KB has a current-state comparison (13,005B) | §7 | |

### 9.3 Delivery boundary (what should not appear)

| Check | Criterion | Conclusion |
|---|---|---|
| B1 | No component implementation written (no `.astro` snippets, no concrete CSS rules) | The whole text contains only the token table, JSON structures, and commands; no component code |
| B2 | `src/components/` and `src/pages/` unchanged | No changes to these two directories in `git status` |
| B3 | No `tokens.json` added (belongs to M1-2 card) | `src/styles/tokens/` does not exist |

---

## 10. Open items (resolve within M1, note owner and timing)

| # | Item | Current state and recommendation | Owner | Timing |
|---|---|---|---|---|
| 1 | **Body font selection** (`16` §6.1-1) | Keep the existing stack; if switching to self-hosting, provide before/after numbers for LCP/CLS | blog-design + blog-fe | End of M1 |
| 2 | **Whether to keep the M3E accent color** (`16` §6.1-2) | **This version keeps vermilion**: it is an existing brand asset, and §3.4.7 passes all contrast checks. Changing color = major change | PO | M1 visual review |
| 3 | **Dark default** (`16` §6.1-3) | Recommend 'follow system + persist manual override'; token layer already supports it; only `data-theme` initialization strategy is missing | PO | M1 visual review |
| 4 | **Whether to release `/design/atoms` to production** (`16` §6.1-5) | Recommend release + `noindex` (easy live acceptance, aligned with `16` §3.4) | blog-pm | M1-4 |
| 5 | **`z-index: 9999` ownership** | Need to determine the relationship between the heatmap tooltip and `--z-toast`/`--z-modal` | blog-design | M1 end (X2) |
| 6 | **`.claude/DESIGN.md` retirement** | Once this file takes effect, it becomes a second source of truth; leave a one-line pointer in the repo or delete it. | blog-platform | M1-2 |
| 7 | **viz color contrast in dark mode** | 6 category colors reuse light values in dark mode; chart a11y standard (non-text 3:1) unverified. | blog-design | M2（X3） |

> `16` The other two issues for §6 (props naming, font) were decided in §5.5 and logged in #1, respectively — **don't leave them in "Open" as decoration**.

---

## Appendix A · Terminology

| Term | Meaning |
|---|---|
| **palette（L0）** | Primitive color values; no semantics; only `tokens.css` may be used |
| **semantic token（L1）** | Purpose-named color variables; the only colors components may use |
| **primitive token（L2）** | Primitive measurement values (spacing/radius/font size/duration...); themselves are the smallest semantic unit |
| **atom** | Visual unit that does not import other components in this system (may import `Icons/*`) |
| **molecule** | Combination of 2+ atoms to complete a single task |
| **organism** | Block with behavior or cross-component collaboration |
| **infra** | Non-visual component (meta/CSP/JSON-LD) |
| **Closed set** | Allowed keys/values are explicitly listed; additions outside the table are violations. |
| **Border Ground Rule** | Any elevated surface must have a 1px border + level-1 shadow. |
| **One Accent Rule** | Content surfaces use only one saturated accent color, covering ≤10% of the screen area. |
| **Dark Elevation Rule** | In dark mode, hierarchy relies on border + luminance difference, not shadow. |

## Appendix B · Contrast criteria and basis for exemptions

- **Body/small text**: ≥4.5:1 (WCAG 2.1 SC 1.4.3 AA).
- **Large text** (≥24px or ≥18.66px bold): ≥3:1.
- **Non-text contrast** (control boundaries, focus indicators, icons): ≥3:1 (SC 1.4.11).
- **Exemption**: inactive controls (`disabled`) are not subject to 1.4.3; **purely decorative** elements are not subject to 1.4.11.
- **Calculation**: `(L1 + 0.05) / (L2 + 0.05)`, `L` is WCAG relative luminance (weighted 0.2126/0.7152/0.0722 after sRGB linearization). The script in Appendix C implements this.
- **Value basis for `color-mix()`**: The "state base" in this table approximates `color-mix(in oklab, …)` using linear sRGB interpolation; on these warm colors the two differ by < 1 color step, which does not affect the PASS/FAIL conclusion. Real-device verification uses browser `getComputedStyle` as the source of truth (M1-5 optional for a spot check).

## Appendix C · Reproduction script (contrast and step monotonicity)

Place it in `scripts/gates/design-tokens-check.py` (landed in M1-5); `python3` runs directly, with no third-party dependencies. **It reads `tokens.json` and does not hard-code color values into the script** — so it also cross-checks "doc vs JSON consistency": all 25 rows of §3.4.7 are computed by it. Any FAIL row or non-monotonic ramp → exit code 1.

```python
#!/usr/bin/env python3
"""DESIGN.md §3.4.7 reproduction script: prints 25 contrast lines + exemptions + color scale monotonicity.

Usage: python3 design-tokens-check.py [path/to/tokens.json]
No third-party deps; tokens.json is the single source of truth; this script caches no color values.
Any line FAIL or non-monotonic ramp → exit code 1.
"""
import json
import math
import re
import sys

TOK = sys.argv[1] if len(sys.argv) > 1 else "src/styles/tokens/tokens.json"


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def linear_to_srgb(c):
    c = max(0.0, min(1.0, c))
    return 12.92 * c if c <= 0.0031308 else 1.055 * (c ** (1 / 2.4)) - 0.055


def rgb01(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def to_hex(rgb):
    return "#%02x%02x%02x" % tuple(int(round(max(0, min(1, c)) * 255)) for c in rgb)


def lum(rgb):
    r, g, b = (srgb_to_linear(c) for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def ratio(a, b):
    la, lb = lum(a), lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


# ---- oklab: same basis as CSS color-mix(in oklab) ----
M1 = [(0.4122214708, 0.5363325363, 0.0514459929),
      (0.2119034982, 0.6806995451, 0.1073969566),
      (0.0883024619, 0.2817188376, 0.6299787005)]
M2 = [(0.2104542553, 0.7936177850, -0.0040720468),
      (1.9779984951, -2.4285922050, 0.4505937099),
      (0.0259040371, 0.7827717662, -0.8086757660)]
M1i = [(4.0767416621, -3.3077115913, 0.2309699292),
       (-1.2684380046, 2.6097574011, -0.3413193965),
       (-0.0041960863, -0.7034186147, 1.7076147010)]
M2i = [(1.0, 0.3963377774, 0.2158037573),
       (1.0, -0.1055613458, -0.0638541728),
       (1.0, -0.0894841775, -1.2914855480)]


def mul(m, v):
    return tuple(sum(m[i][j] * v[j] for j in range(3)) for i in range(3))


def to_oklab(h):
    lms = mul(M1, [srgb_to_linear(c) for c in rgb01(h)])
    return mul(M2, [math.copysign(abs(x) ** (1 / 3), x) for x in lms])


def to_rgb(lab):
    lms = [x ** 3 for x in mul(M2i, lab)]
    return tuple(linear_to_srgb(sum(M1i[i][j] * lms[j] for j in range(3))) for i in range(3))


def oklab_mix(a, pct, b):
    la, lb = to_oklab(a), to_oklab(b)
    return to_hex(to_rgb(tuple(la[i] * pct + lb[i] * (1 - pct) for i in range(3))))


doc = json.load(open(TOK, encoding="utf-8"))
pal, sem = doc["palette"], doc["semantic"]


def split_ref(ref):
    for hue in sorted(pal, key=len, reverse=True):
        if ref.startswith(hue + "-"):
            return hue, ref[len(hue) + 1:]
    raise KeyError(ref)


def hex_of(ref):
    hue, step = split_ref(ref)
    return pal[hue][step]


VAR = re.compile(r"^var\(--palette-([a-z]+-[a-z0-9-]+)\)$")
MIX = re.compile(r"^color-mix\(in oklab, var\(--palette-([a-z]+-[a-z0-9-]+)\) ([\d.]+)%, "
                 r"var\(--palette-([a-z]+-[a-z0-9-]+)\)\)$")
HEX = re.compile(r"^#([0-9a-f]{6})([0-9a-f]{2})?$")
RGBA = re.compile(r"^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$")


def resolve(value):
    """Semantic value -> (r,g,b,a) 0..1"""
    m = VAR.match(value)
    if m:
        return rgb01(hex_of(m.group(1))) + (1.0,)
    m = MIX.match(value)
    if m:
        return rgb01(oklab_mix(hex_of(m.group(1)), float(m.group(2)) / 100, hex_of(m.group(3)))) + (1.0,)
    m = HEX.match(value)
    if m:
        a = int(m.group(2), 16) / 255 if m.group(2) else 1.0
        return rgb01("#" + m.group(1)) + (a,)
    m = RGBA.match(value)
    if m:
        return (float(m.group(1)) / 255, float(m.group(2)) / 255,
                float(m.group(3)) / 255, float(m.group(4) or 1.0))
    raise ValueError("Failed to parse semantic value: " + value)


def flat(value):
    """Alpha composited onto opaque white/black by caller; here only handles solid conversion of semantic values (uses rgb for #rrggbbaa)"""
    c = resolve(value)
    return c[:3]


def pair(fg_key, bg_key, theme):
    table = sem[theme]
    bg = flat(table[bg_key])
    fg = resolve(table[fg_key])
    if fg[3] < 0.999:
        fg = tuple(fg[i] * fg[3] + bg[i] * (1 - fg[3]) for i in range(3))
    return ratio(fg[:3], bg)


PAIRS = [
    ("fg-default / bg-canvas", "--color-fg-default", "--color-bg-canvas", 4.5),
    ("fg-default / bg-surface", "--color-fg-default", "--color-bg-surface", 4.5),
    ("fg-heading / bg-canvas", "--color-fg-heading", "--color-bg-canvas", 4.5),
    ("fg-muted / bg-canvas", "--color-fg-muted", "--color-bg-canvas", 4.5),
    ("fg-muted / bg-surface", "--color-fg-muted", "--color-bg-surface", 4.5),
    ("fg-subtle / bg-canvas", "--color-fg-subtle", "--color-bg-canvas", 4.5),
    ("fg-link / bg-canvas", "--color-fg-link", "--color-bg-canvas", 4.5),
    ("fg-link / bg-surface", "--color-fg-link", "--color-bg-surface", 4.5),
    ("fg-code / bg-sunken", "--color-fg-code", "--color-bg-sunken", 4.5),
    ("fg-code-accent / bg-sunken", "--color-fg-code-accent", "--color-bg-sunken", 4.5),
    ("fg-on-accent / accent-solid", "--color-fg-on-accent", "--color-accent-solid", 4.5),
    ("fg-on-accent / accent-solid-hover", "--color-fg-on-accent", "--color-accent-solid-hover", 4.5),
    ("fg-default / bg-selected", "--color-fg-default", "--color-bg-selected", 4.5),
    ("fg-inverse / bg-inverse", "--color-fg-inverse", "--color-bg-inverse", 4.5),
    ("ring-focus / bg-canvas", "--color-ring-focus", "--color-bg-canvas", 3.0),
    ("border-default / bg-canvas", "--color-border-default", "--color-bg-canvas", 3.0),
    ("border-default / bg-surface", "--color-border-default", "--color-bg-surface", 3.0),
    ("border-strong / bg-canvas", "--color-border-strong", "--color-bg-canvas", 3.0),
    ("status-success-fg / status-success-bg", "--color-status-success-fg", "--color-status-success-bg", 4.5),
    ("status-warning-fg / status-warning-bg", "--color-status-warning-fg", "--color-status-warning-bg", 4.5),
    ("status-danger-fg / status-danger-bg", "--color-status-danger-fg", "--color-status-danger-bg", 4.5),
    ("status-info-fg / status-info-bg", "--color-status-info-fg", "--color-status-info-bg", 4.5),
    ("status-success-solid / bg-canvas", "--color-status-success-solid", "--color-bg-canvas", 3.0),
    ("status-warning-solid / bg-canvas", "--color-status-warning-solid", "--color-bg-canvas", 3.0),
    ("status-danger-solid / bg-canvas", "--color-status-danger-solid", "--color-bg-canvas", 3.0),
]
EXEMPT = [
    ("fg-disabled / bg-canvas", "--color-fg-disabled", "--color-bg-canvas"),
    ("border-subtle / bg-canvas", "--color-border-subtle", "--color-bg-canvas"),
]

fail = 0
print("| Scenario | light | dark | Threshold | Verdict |")
print("|---|---|---|---|---|")
for label, fgk, bgk, need in PAIRS:
    rl, rd = pair(fgk, bgk, "light"), pair(fgk, bgk, "dark")
    ok = rl >= need and rd >= need
    fail += 0 if ok else 1
    print("| %s | %.2f | %.2f | ≥%.1f%s | %s |" %
          (label, rl, rd, need, "" if need == 4.5 else " (non-text)", "PASS" if ok else "**FAIL**")

print()
print("Exempt (not counted toward threshold):")
for label, fgk, bgk in EXEMPT:
    print("  %-30s light %.2f  dark %.2f" % (label, pair(fgk, bgk, "light"), pair(fgk, bgk, "dark")))

print()
for hue, steps in pal.items():
    if hue == "viz":
        continue
    ordered = sorted(steps, key=int)
    values = [lum(rgb01(steps[s])) for s in ordered]
    mono = all(values[i] > values[i + 1] for i in range(len(values) - 1))
    fail += 0 if mono else 1
    print("ramp-%-9s monotonic=%s  (%s)" % (hue, mono, " → ".join(ordered)))

print()
print("FAIL lines =", fail)
raise SystemExit(1 if fail else 0)
```

> M1-5 should wire it into `ci.yml`, at the same level as A17 (global style chain); **it is the executable copy of DESIGN.md**: the script must recompute and match the numbers in the doc.

---

## Sign-off

| Roles | People / profile | Conclusion | Date |
|---|---|---|---|
| Design (output) | `blog-design` | v1.0 draft written to disk | 2026-11-02 |
| Design (output) | `blog-design` | v1.1 §3.3–§3.12 aligned with Stitch baseline (see §8.1 for version determination) | 2026-11-02 |
| Platform (token compilation) | `blog-platform` | Pending M1-2 | |
| Frontend (component implementation) | `blog-fe` | Pending M1-3 | |
| Quality (gate) | `blog-qa` | Pending M1-5 | |
| Project (acceptance) | `blog-pm` | Pending §9 item-by-item | |
| Visual direction (PO) | Zhou Cong | Pending M1 visual review (§1/§2) | |

---

**References**

- `docs/governance/16-m1-brief.md` §3.1–§3.2 (DESIGN.md outline, token schema, naming conventions), §3.3 (12 components), §3.5 (visual baseline), §6 (open questions)
- `docs/governance/04-architecture.md` §1 (build-time system, zero server at runtime), §4 (per-page JS breakdown: swup 16.7KB dominates → components default to 0 JS)
- `docs/governance/13-package-boundaries.md` §1 (four decision questions), §2 (three cross-layer couplings and fixes), §3 (UI component matrix, 🔧/⛔ verdict), §5 (`packages/tokens` and `packages/ui` target structure)
- `docs/06-performance-budget.md` §2 (budget table), §2.1 (JS accounting and 40/28/30 gate), §3 (HTML breakdown)
- `docs/governance/12-product-charter.md` §5 (P5 design contract: hard-coded = 0), §7 (constraints: Astro + native CSS, no Tailwind, no Svelte 5)
- `risks.md` R-31 (post page CSS at the limit), R-34 (design system blows past budget)
- `docs/governance/decision-log.md` D-0094 (animation impacts LCP), D-0088 (remove intro animation), D-0089 (CSS scroll timeline unreliable), D-0057 (contrast remediation)

