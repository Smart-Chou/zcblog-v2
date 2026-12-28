# Component API rules (component-api)

> This doc governs: component layer ownership, dependency direction, props contracts, JS budget, documentation duties, P9 denominator registration. **Read before creating or modifying any `src/components/**`.**
> Division of labor with `rules/project-rules.md` §3 (five-layer skeleton) and `rules/ci-gates.md` (criteria for `verify-atoms` / `verify-atom-docs` / `verify-component-inventory`): this doc says "how to write", those two say "how machines judge".
> Spec source of truth is `DESIGN.md` §4 (layers) and §5.5/§5.6 (props and 12+3 component specs) — this doc only codifies judgment rules, does not repeat every component's value table.

---

## 1. Layer is determined by behavior, not by file location

| Layer | Directory | Allowed import | prohibitions |
|---|---|---|---|
| L1 atom | `src/components/UI/atom/` | `tokens.css`, `Icons/*`, `~/types` | Other components, `~/config`, `~/data`, `~/content`, `layouts/` |
| L2 molecule | `src/components/UI/molecule/` | atom, `~/types`, `~/utils` (pure functions) | organism / page, data sources, browser persistence |
| L3 organism | `src/components/UI/organism/` | atom + molecule + `~/utils` + `~/scripts` | page, `~/content` (data injected via props) |
| L4 page | `src/pages/`, `src/layouts/` | All | Reverse imported by any L1–L3 |
| infra | `src/components/BaseHead/` | Configuration | Renders visible UI |

**Four classification questions** (no approval needed, just judge): Access site data/config? → not component layer. Has behavior/lifecycle? → at least organism (unless falls in §2's "local" slot). Composed of two or more system components? → molecule or above. All no → atom. <!-- DESIGN §4.4 -->

## 2. Four dependency prohibitions (check each during review)

- **D1 No reverse dependency**: atom must not import molecule/organism/page. Reverse dependency makes atom untestable and unreusable in isolation. <!-- DESIGN §4.2 D1 -->
- **D2 No import `layouts/`**: Layout is page skeleton, not a component. <!-- DESIGN §4.2 D2 -->
- **D3 No cross-layer relative paths**: Prohibit `../../../`-style relative links — they break when directories move; cross-layer must use aliases. <!-- DESIGN §4.2 D3 -->
- **D4 L1–L3 must not import site data and config** (`~/config`, `~/data`, `~/content`, `~/content.config`). <!-- DESIGN §4.2 D4 -->
- Package-internal (`packages/*`) must not use `~/` alias to reverse-read site code; must not contain site identity strings (author name / personal domain / account ID / analytics site ID; package's own npm name excepted). `verify-package-boundary`'s B1/B2 hard check. <!-- docs/package-boundary.md · M3-1 B1/B2 -->

**Browser state ownership is decided by "blast radius", not by layer in a one-size-fits-all way**:

| state | Allowed Layer |
|---|---|
| Local, no persistence, no cross-component (single click changes own DOM/ARIA) | atom allowed (must declare in spec) |
| Local but with side effects (requests, `localStorage`, timers) | ≥ organism |
| Cross-component / cross-page (routing, global events, shared singleton) | organism, and use `onPageReady` + singleton convention |
| Module top-level side effects (execute on import) | **Prohibited in any layer** |

<!-- DESIGN §4.3 · D-0090 · D-0073 -->

## 3. atom / molecule must have 0 JS

- Judgment: file has `<script>` hits = 0, `client:load|idle|visible|only|media` hits = 0. <!-- DESIGN §5.6 A5 · verify-atoms.mjs A5 -->
- `loading` / `disabled`-style "interactive-looking" state driven by **parent static props**, no timers or event listeners inside component (`Button` does exactly this).
- Needs lifecycle, cross-page singleton, third-party network dependency → promote to organism, and write spec in `DESIGN §5.7` before code. `SitePlayer` is the only registered behavioral component. <!-- DESIGN §5.7 · §6.2 X6 -->
- New interactive component JS budget defaults to **0 bytes**; exceptions must be registered in `DESIGN §6.2` exception table (with sunset date), otherwise review treats as violation. <!-- DESIGN §7 · §6.2 -->

## 4. Props Contract

- Four dimensions use only four words: `variant` (appearance variant), `tone` (color semantic), `size` (scale), state uses native semantic attributes (`disabled` / `loading` / `selected` / `invalid`). A component may have at most three of these simultaneously. <!-- DESIGN §5.5 -->
- Counterexamples are violations: `type="red"`, `color="blue"`, `kind`, `status` / `level` / `severity`, `small` / `large`, `isDisabled`.
- Types declared with `export interface Props`, defaults at destructuring (`const { variant = "secondary", size = "md" } = Astro.props`), do not scatter `Astro.props.variant ?? ...` literals in template.
- `class` must be forwardable and **not override caller classes**: merge with `class:list={[...]}`, no string concatenation. <!-- follow the existing pattern in atom/Button.astro -->
- icon-only controls must have a `aria-label` source (`label` prop); when visible text exists `label` must be empty — cannot provide both. <!-- DESIGN §6.1 N4 · §5.6.1 -->
- If there is visible copy, use a slot; do not hard-code non-English text into the component: A8 scans for `"non-English` / `>non-English` two forms, a hit is a violation. User-visible copy goes into `src/data/i18n/*.json`; the component only accepts a string. <!-- DESIGN §5.6 A8 · src/data/i18n -->

## 5. Style contract

- Colors may only use `--color-*` semantic tokens; any hex / `rgb()` / `hsl()` appearing in a component is a N1 violation (12 core components judged red by A2, the rest by P5 ratchet only decreasing). <!-- DESIGN §6.1 N1 · verify-surface-tokens C1 -->
- Size literal whitelist is only `0` / `1px` / `2px` / percentage / `auto`; everything else is `--space-*` `--text-*` `--radius-*` (A7 red). <!-- DESIGN §5.6 A7 -->
- Focus rings on interactive components must be unified: `:focus-visible` (Input may use `:focus-within`) + `outline: 2px solid var(--color-ring-focus)`, offset 2px. Using `box-shadow` to create the ring will be clipped by `overflow`. <!-- DESIGN §5.4 · §5.6 A6 · verify-atoms.mjs A6 -->
- State must not rely on color alone: every state must have a second channel (icon, underline, border, copy, `aria-*`). <!-- DESIGN §6.1 N5 · §5.4 -->
- hover only takes effect inside `@media (hover: hover)`; do not fake hover on touch devices. <!-- DESIGN §5.4 hard rule 1 -->
- Keep component styles scoped; the global stylesheet does not add rules for individual components (article page CSS has a 40KB gate limit). <!-- DESIGN §6.1 N12 · §7 -->

## 6. Documentation obligations (delivered in the same batch as the component, not "added later")

**Every atom/molecule must have a seven-section document**: Purpose & when not to use / Props / Slots / States / a11y / Token whitelist / Examples. Criteria are in `verify-atom-docs` (D1–D8) and `verify-component-docs` (D0–D9):

- Data is in `src/pages/design/_docs/data/<slug>.json` (legacy UI in `data/components/<slug>.json`), pages in `src/pages/design/atoms|components/<slug>.astro`. <!-- verify-atom-docs D1/D3 -->
- The documentation layer must not invent visual values: hex / `rgb()` / `hsl()` = 0 in pages/layouts; px is only allowed for `0` / `1px` / `2px`; literals in data JSON must be found verbatim in the component source code. <!-- verify-atom-docs D5/D7 · verify-component-docs D5/D7 -->
- Token names referenced in documentation must resolve in `tokens.json` (D4) and must appear in the corresponding section of `DESIGN §5.6` (`verify-doc-drift` D4); contrast figures must come from the measured column or annotated decision number in `§5.6.13-B` (D3).
- Modifying props/states/contrast in `DESIGN §5.6` without syncing JSON → `verify-doc-drift` fails red. <!-- verify-doc-drift D1–D4 -->
- When dist exists, build artifacts must also be checked: 7 sections per page, no empty tables, and examples must have frames (D8). Thus, doc page changes require running `--dist`.

## 7. P9 denominator: New components must enter the manifest; "file exists" is not enough.

- The sole denominator is `docs/component-inventory.json`; the frozen value is written in `verify-component-inventory.mjs`'s `FROZEN_COUNTS`. 2026-12-16 status: `atom 11 / molecule 4 / ui 25 / layout 1 / page-organism 10 / total 51` (D-0250). <!-- D-0155 · D-0161 · D-0168 · D-0250 · verify-component-inventory.mjs:80 -->
- When adding a atom/molecule, four tasks must be done **in the same batch**: ① Create the component file; ② Add `_docs/data/<slug>.json` + doc page; ③ Update `FROZEN_COUNTS`; ④ Run `--update` to regenerate the manifest (**do not manually edit `docs/component-inventory.json`**). Discrepancies among the three (manifest reported = frozen value = measured) cause a red failure (I6). <!-- verify-component-inventory I2/I6 -->
- `slug` is globally unique; legacy UI sharing the name of an atom must add the `ui-` prefix (`ui-button` / `ui-card` / `ui-pagination`). <!-- verify-component-inventory I5 -->
- Every `UI/*.astro` / `Pages/*.astro` must explicitly specify its layer in `DESIGN_LAYERS` (DESIGN §4.2 four questions) and include a one-sentence criterion; omitting it fails red on I8; the 15 documented atom/molecule directly use `data.layer`. <!-- verify-component-inventory I8 -->
- `usage_count` / `usage_tags` are snapshots: 0 references and `status` is not `dead` fails red; stale snapshots only trigger warnings, run `--update` to rewrite. <!-- verify-component-inventory I7 · D-0168 item 3 -->
- Page-organisms like `src/components/Pages/*.astro` are registered under `status: debt` without documentation—**do not delete them to fix red failures**; deleting them causes I4 to fail red.

## 8. Anti-pattern list (review rejects directly)

- ❌ atom importing another atom (should be declared as molecule). `Breadcrumb` / `Pagination` / `PageHero` / `DataState` are molecules; naming the card "atom" does not make the layer an atom. <!-- DESIGN §4.5 -->
- ✅ Registered exception: `Alert` per DESIGN §5.6.11 dependency lines may depend on atom `Icon`, atom `Button` (close button); all other new atom→atom dependencies still rejected per the previous rule. <!-- D-0274 -->
- ❌ Using `import { site } from "~/config"` inside an atom.
- ❌ Writing `border-radius: 12px`, `padding: 14px`, `color: #c84b31` inside `<style>`.
- ❌ Inventing custom `:hover { background: … }` instead of using state tokens.
- ❌ Creating lowercase `src/components/ui/` (macOS collides with `UI/`, Linux becomes two directories). <!-- DESIGN §4.1 -->
- ❌ Hard-coding non-English button copy in a component, or writing `aria-label="Close"` literals.

## 9. Props authoring template (write exactly this shape so review does not ping-pong)

```astro
---
export interface Props {
    variant?: "primary" | "secondary" | "ghost" | "danger";
    size?: "sm" | "md" | "lg";
    disabled?: boolean;
    loading?: boolean;
    /** Required only for icon-only (becomes aria-label); must be empty when default slot exists. */
    label?: string;
    class?: string;
}

const { variant = "secondary", size = "md", disabled = false, loading = false, label, class: className } =
    Astro.props;
---
<button class:list={["button", `button--${variant}`, `button--${size}`, className]} disabled={disabled || loading}>
    <slot />
</button>
```

Three points: write enum values directly into union type (no `string`); provide default in destructuring; after renaming `class`, **append** in `class:list` instead of replacing. <!-- follow src/components/UI/atom/Button.astro -->

## 10. After changes, run these.

```bash
node scripts/gates/verify-atoms.mjs              # P1–P10 docs + A1–A8 components (18 items)
node scripts/gates/verify-atom-docs.mjs          # D1–D7 (add --dist to run D8)
node scripts/gates/verify-component-docs.mjs     # legacy UI docs D0–D9 (add --dist to run D8)
node scripts/gates/verify-component-inventory.mjs # I1–I8; rewrite usage drift with --update
node scripts/gates/verify-doc-drift.mjs          # DESIGN §5.6 ↔ docs JSON
node scripts/gates/verify-surface-tokens.mjs     # P5 ratchet (--update tightens baseline, rejects lengthening)
```

All must exit 0 to pass; `pnpm gates:all` runs 5 of them together (see `rules/ci-gates.md` §2).
