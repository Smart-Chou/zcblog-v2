/**
 * Atom doc page type definitions (M1-6).
 *
 * Data in `_docs/data/<slug>.json` (15 files), pages in `src/pages/design/atoms/<slug>.astro`.
 * Why JSON over TS objects: `scripts/gates/verify-atom-docs.mjs` and Astro build
 * share the same data, no need for a separate TS parser; field completeness enforced by gate script + e2e dual verdict.
 *
 * Seven required fields (matching 16-m1-brief §5 item 5 and DESIGN.md §5.6 field definitions):
 *  1. purpose / notFor — purpose / when not to use
 *  2. props — name / type / default / values / description
 *  3. slots — name / required / description
 *  4. states — state / trigger / visual token / ARIA
 *  5. a11y — semantic elements, keyboard, ARIA, contrast numbers, focus ring, pointer target, reduced-motion
 *  6. tokens — allowlist of consumed tokens (color / measure / other)
 *  7. examples — real component instances in page (not a data field, carried by <AtomDoc> slot)
 */

export interface PropRow {
    name: string;
    type: string;
    default: string;
    values: string;
    notes: string;
}

export interface SlotRow {
    name: string;
    required: string;
    notes: string;
}

export interface StateRow {
    state: string;
    trigger: string;
    visual: string;
    aria: string;
}

export interface ContrastRow {
    pair: string;
    light: string;
    dark: string;
    threshold: string;
}

export interface A11yDoc {
    semantics: string;
    keyboard: string;
    aria: string;
    contrast: ContrastRow[];
    focusRing: string;
    target: string;
    reducedMotion: string;
    notes?: string[];
}

export interface TokenDoc {
    color: string[];
    metric: string[];
    other?: string[];
    none?: string;
}

export interface SizeTable {
    title: string;
    columns: string[];
    rows: string[][];
}

/**
 * Doc kinds (M2-1).
 *
 * - `atom` / `molecule`: 15 component docs (M1-6 12 + M8-6-0 3), `layer` is directly the kind.
 * - `ui`: M2-10 22 legacy UI docs (`src/components/UI/*.astro`).
 *
 * `kind` is optional in `DocEntry`: 15 atom data files (`data/*.json`) unchanged,
 * derived by `kindOf()` from `layer`; legacy UI JSON appears in M2-10, then `kind: "ui"` written explicitly.
 */
export type DocKind = "atom" | "molecule" | "ui";

export interface DocEntry {
    slug: string;
    kind?: DocKind;
    name: string;
    cn: string;
    layer: "atom" | "molecule";
    spec: string;
    source: string;
    purpose: string;
    notFor: string[];
    props: PropRow[];
    slots: SlotRow[];
    states: StateRow[];
    a11y: A11yDoc;
    tokens: TokenDoc;
    sizes?: SizeTable;
    forbidden?: string[];
    related?: string[];
}
