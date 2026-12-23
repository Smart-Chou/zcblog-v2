# `!important` ownership boundary (css-important)

> This doc covers: when `!important` is allowed, criteria for five legal scenarios, and the established practice in this repo of "use `html` prefix to boost specificity instead of hard override".
> **Must-read timing**: Any time you want to write `!important` in CSS, or see someone else add one during review.
> Division with `rules/component-api.md` §5: That side governs component style **contract** (what tokens, how to expose variants), this side only governs admission of this one `!important` declaration.
> Current baseline: **56 actual declarations in code under `src/`** (2026-11-14 line-by-line parse measured; `grep` reports 57 because it counts `!important` mentioned in comments). Of these, 13 inside `@media (prefers-reduced-motion: reduce)` blocks, 1 inside `@media print` block, remaining 42 mostly third-party library overrides and layout fallbacks.

---

## 1. Default answer is "don't write"

`!important` is a **declaration-level forced override**: it skips the entire cascade, only compares specificity against another `!important`. Once written, all subsequent normal declarations can't change it — including future you.

The cost of writing it isn't "11 more chars on this line", it's **this property leaves the cascade system forever**. So default reject, only conditionally allowed in the five scenarios below.

## 2. Five allowed scenarios

### 2.1 Print reset inside `@media print`

Print styles must beat screen styles, which usually have higher specificity. This is the most canonical use.

```css
@media print {
    .nav-dropdown, .nav-menu-btn { display: none !important; }
    body { background: white !important; color: black !important; }
    *::before, *::after { box-shadow: none !important; text-shadow: none !important; }
    img { max-width: 100% !important; }
}
```

**Boundary**: Only inside `@media print` block. Writing `!important` "for print" outside the block is rejected.<!-- global.css:107-157 -->

### 2.2 `prefers-reduced-motion` fallback

Same logic: accessibility fallback must beat any motion declaration.

```css
@media (prefers-reduced-motion: reduce) {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
}
```

**Use `0.01ms` not `none`**: `none` makes `transitionend` never fire, certain on-demand init logic (fancybox open/close, lazy-load placeholder swap) dies. `0.01ms` keeps events but visually equals no animation.<!-- fancybox-overrides.css:75-78 · rules/a11y.md §8 -->

**Boundary**: Only inside `prefers-reduced-motion` block, and only applies to `animation` / `transition` related properties.

### 2.3 Override existing third-party library declarations

This is the largest category in this repo. Criteria is simple: **you can't change that CSS, and it loads after yours**.

Typical case is fancybox: its stylesheet is appended to `<head>` at runtime (D-0057), **always after `fancybox-overrides.css`**, same specificity guarantees loss.<!-- fancybox-overrides.css:88-90 -->

But note this repo's standard practice is **not** to reach for `!important` directly, but first add prefix to boost specificity:

```css
/* Add one level of specificity to "source order", no!important hard override */
html .fancybox--album .f-thumbs__viewport { ... }
```

```css
/* Only use!important when conflict reaches 0 (base class hardcodes width) */
html .fancybox--album .f-thumbs__viewport { max-width: none !important; }
```

**Order is: add `html` prefix first → if not enough add `!important`**. Jumping straight to `!important` skipping step one is explicitly opposed in this repo.

Another example: CSS variable shadowed by nearby scope — Expressive Code declares same-named variable on `.expressive-code`, `:root` normal declaration gets covered, must `!important`:<!-- global.css:23-27 -->

```css
:root {
    /* Must!important: EC declares same-named variable on.expressive-code */
    --ec-lineNumbers-fg: #b0b4bb !important;
}
```

**Boundary**: Must be able to write in comment "which library, why normal declaration can't win". If you can't write it, you haven't reached the point of needing `!important`.

### 2.4 Override inline styles or runtime-injected styles

When third-party component writes inline styles via `element.style`, inline specificity always wins. This case can only use `!important` — but must note in comment which library, which line injects it.

### 2.5 Rare cases coordinating with framework's `is:inline` script

Only when a style must already be effective **before** script runs, and the script-managed element carries inline styles.

**This category requires separate review**, because it means you can't solve it through normal cascade.

## 3. Prohibited scenarios

If any of the following appears, review rejects immediately, no discussion needed:

| Scenario | Why not allowed |
|---|---|
| To make the later of "two rules you wrote yourself" win | Adjust selector specificity or file order instead |
| Because unsure which rule applies, add to both | Shows you haven't located the problem |
| Inside atom / molecule component scoped styles | Components must express via tokens and variants, no forced penetration allowed |
| Override project's own styles (non-third-party) | Only design problems make your own code unchangeable |
| Add for print/fallback purposes outside `@media` query | That breaks the 2.1 / 2.2 boundary |
| Two consecutive entries for the same property both include `!important` | The latter simply conflicts with its own previous entry. |

**Important note**: `!important` in the `.astro` file under `src/components/` is always a design flaw. Only `Header.astro` still has 2 occurrences; they are legacy—**do not copy**. <!-- verified with grep src/components/*.astro -->

## 4. Relationship to `var(--token)`: priority is not used to mask token issues

This repo prohibits direct palette references (`--palette-*` must use semantic tokens; G-T4 hard-blocks them). Someone may try to use `!important` to force-override token effects—**that is a double error**: it bypasses the token system and uses a forced override.

If the token computes the wrong value, fix the token, not the declaration.

## 5. Three questions before writing

1. **Can I change this CSS?** Yes → change it, don't write `!important`
2. **Can adding a level of prefix (`html` / parent / `[data-theme]`) win?** Yes → add prefix
3. **Can the comment clarify which library/inline style and why it can't be overridden?** No → don't write

Write only when all three answers are 'no', and the comment must sit directly above the line.

## 6. Review checklist

When seeing a `!important`, verify each item:

- [] Is it inside a `@media print` or `@media (prefers-reduced-motion: reduce)` block? → Yes means likely valid (2.1 / 2.2)
- [] Does it override a third-party library? → Does the comment name the library and reason (2.3)
- [] Does it override inline styles? → Does the comment point to the injection source (2.4)
- [] Is it inside `src/components/**`? → Reject, unless it falls under 2.3 and has a comment
- [] Can a `html` prefix replace it? → If replaceable, must replace
- [] Does it conflict with another same-property `!important`? → Indicates cascade is out of control

## 7. Why not ban

Technically stylelint can ban `!important`. This repo **does not** do so because print styles and third-party overrides are real needs; banning only drives people to bypass with `// stylelint-disable`—which is more covert than `!important`.

**The rule's value lies in making people think conditionally, not in creating incentives to bypass.**
