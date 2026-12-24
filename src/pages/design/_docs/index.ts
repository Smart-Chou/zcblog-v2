/**
 * Registry of 15 component documents (12 for M1-6 + 3 for M8-6-0).
 *
 * Data is JSON (`./data/<slug>.json`), built by Astro and `scripts/gates/verify-atom-docs.mjs`
 * Share the same file; order determines the prev / next order of document pages and the specimen order of /design/atoms.
 */
import type { DocEntry, DocKind } from "./types";

import button from "./data/button.json";
import link from "./data/link.json";
import tag from "./data/tag.json";
import input from "./data/input.json";
import card from "./data/card.json";
import icon from "./data/icon.json";
import avatar from "./data/avatar.json";
import divider from "./data/divider.json";
import breadcrumb from "./data/breadcrumb.json";
import pagination from "./data/pagination.json";
import alert from "./data/alert.json";
import skeleton from "./data/skeleton.json";
import pagehero from "./data/pagehero.json";
import sectionhead from "./data/sectionhead.json";
import datastate from "./data/datastate.json";

// JSON string literals are inferred as string, while DocEntry's layer is a union type;
// shape is validated at the field level by scripts/gates/verify-atom-docs.mjs; this only performs type convergence.
export const DOCS: DocEntry[] = [
    button,
    link,
    tag,
    input,
    card,
    icon,
    avatar,
    divider,
    breadcrumb,
    pagination,
    alert,
    skeleton,
    pagehero,
    sectionhead,
    datastate,
] as unknown as DocEntry[];

export function bySlug(slug: string): DocEntry {
    const found = DOCS.find((entry) => entry.slug === slug);
    if (!found) throw new Error(`Unknown atom doc: ${slug}`);
    return found;
}

/* ───────────────────────── Type and slug conflict rules (M2-1 / D-0108 §9.1-3) ───────────────────────── */

/**
 * Prefix for legacy UI components with the same name as atom/molecule.
 *
 * Rule: atoms keep short names (`button` / `card` / `pagination`), legacy UI uses `ui-` prefix
 * (`ui-button` / `ui-card`). Routes are `/design/atoms/<slug>/`
 * Merge with `/design/components/<slug>/` and M3, then add 301.
 * Gate: `scripts/gates/verify-component-inventory.mjs` follows the same checklist rule.
 */
export const LEGACY_UI_SLUG_PREFIX = "ui-";

/** The kind of 15 atom/molecule documents is derived from layer (data files remain unchanged). */
export function kindOf(entry: DocEntry): DocKind {
    return entry.kind ?? entry.layer;
}

/** The slug collection of atom/molecule (filtered by layer; still only 15 items after M2-10 adds legacy UI); legacy UI uses it to decide whether to add the `ui-` prefix when naming. */
export const ATOM_SLUGS: ReadonlySet<string> = new Set(
    DOCS.filter((entry) => entry.layer === "atom" || entry.layer === "molecule").map(
        (entry) => entry.slug,
    ),
);

/** Name → document slug. Add `ui-` prefix if it matches an atom name, otherwise lowercase as is. */
export function legacyUiSlug(name: string): string {
    const base = name.trim().toLowerCase();
    return ATOM_SLUGS.has(base) ? `${LEGACY_UI_SLUG_PREFIX}${base}` : base;
}

/**
 * Registry self-check (executed during build; `verify-component-inventory.mjs`'s I1/I5 is the same criterion).
 *
 * 1. slug is unique;
 * 2. slug = lowercase name (legacy UI is allowed and only allowed to add `ui-` prefix when matching an atom name);
 * 3. atom/molecule slugs remain short and lowercase (routes `/design/atoms/<slug>/` cannot be hijacked by legacy).
 */
export function assertRegistry(): void {
    const seen = new Set<string>();
    for (const entry of DOCS) {
        const prefixed = entry.slug.startsWith(LEGACY_UI_SLUG_PREFIX);
        const base = prefixed ? entry.slug.slice(LEGACY_UI_SLUG_PREFIX.length) : entry.slug;
        if (base !== entry.name.toLowerCase()) {
            throw new Error(`Registry slug does not match the name:${entry.slug} / ${entry.name}`);
        }
        if (prefixed && !ATOM_SLUGS.has(base)) {
            throw new Error(
                `Only legacy UI sharing a name with an atom gets the ui- prefix:${entry.slug}`,
            );
        }
        if (seen.has(entry.slug)) throw new Error(`Registry slug is duplicated:${entry.slug}`);
        seen.add(entry.slug);
    }
    for (const slug of ATOM_SLUGS) {
        if (slug !== slug.toLowerCase()) throw new Error(`Atom slug must be lowercase:${slug}`);
    }
}

assertRegistry();
