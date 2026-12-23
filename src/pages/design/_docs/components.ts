/**
 * Registry for 22 legacy UI component docs (11 created by M2-10a, M2-10b completes the 22).
 *
 * Consistent with atom's `./index.ts`: data is JSON, Astro build and
 * `scripts/gates/verify-component-docs.mjs` share the same file; array order determines the doc page
 * prev / next order, as well as the footer index and `/design/components/` routing order.
 *
 * Directory selection: the 22 legacy UI JSON files are placed in `./data/components/` subdirectory, not
 * flattened with M1-6's 15 atom JSON files. This is technical: `verify-atom-docs.mjs`,
 * `verify-doc-drift.mjs`, and `verify-component-inventory.mjs` all perform full assertions based on "`data/*.json` =
 * exactly 15 atom docs" (drift also requires each `spec` to resolve to §5.6.N;
 * legacy UI has no §5.6 contract). Flattening would trigger all three gatekeepers simultaneously, even though they are outside this card's file boundary.
 *
 * Slug rules from M2-1 / D-0108 (`index.ts`'s `legacyUiSlug`): legacy UI components with the same name as atom
 * get a `ui-` prefix (`ui-button` / `ui-card`); others use lowercase component names.
 * This set of slugs must match `docs/component-inventory.json`'s ui records item by item.
 */
import type { DocEntry } from "./types";

import badge from "./data/components/badge.json";
import uiButton from "./data/components/ui-button.json";
import uiCard from "./data/components/ui-card.json";
import archive from "./data/components/archive.json";
import pageHeader from "./data/components/pageheader.json";
import typewriterText from "./data/components/typewritertext.json";
import cardGrid from "./data/components/cardgrid.json";
import qrCard from "./data/components/qrcard.json";
import friendPill from "./data/components/friendpill.json";
import donatorsList from "./data/components/donatorslist.json";
import author from "./data/components/author.json";
import notice from "./data/components/notice.json";
import watermark from "./data/components/watermark.json";
import walineComment from "./data/components/walinecomment.json";
import search from "./data/components/search.json";
import heatmap from "./data/components/heatmap.json";
import donate from "./data/components/donate.json";
import essayItem from "./data/components/essayitem.json";
import friendCard from "./data/components/friendcard.json";
import hitokoto from "./data/components/hitokoto.json";
import serviceCard from "./data/components/servicecard.json";
import emptyState from "./data/components/emptystate.json";

// JSON string literals are inferred as string, while DocEntry's layer is a union type;
// shape is validated at the field level by scripts/gates/verify-component-docs.mjs; this only performs type convergence.
export const COMPONENT_DOCS: DocEntry[] = [
    badge,
    uiButton,
    uiCard,
    archive,
    pageHeader,
    typewriterText,
    cardGrid,
    qrCard,
    friendPill,
    donatorsList,
    author,
    notice,
    watermark,
    walineComment,
    search,
    heatmap,
    donate,
    essayItem,
    friendCard,
    hitokoto,
    serviceCard,
    emptyState,
] as unknown as DocEntry[];

export function byComponentSlug(slug: string): DocEntry {
    const found = COMPONENT_DOCS.find((entry) => entry.slug === slug);
    if (!found) throw new Error(`Unknown component doc: ${slug}`);
    return found;
}

/** Header / footer navigation partitions (AtomDoc's `section` prop). */
export const COMPONENT_SECTION = {
    base: "/design/components/",
    peers: COMPONENT_DOCS.map((entry) => ({ slug: entry.slug, name: entry.name })),
    backHref: "/design/atoms/",
    backLabel: "← Atom document (M1-6)",
    indexTitle: "All 22 legacy UI components documentation.",
    indexHint:
        "This set includes `src/components/UI/*.astro`'s 22 legacy components (M2-10a 11 + M2-10b 11); the contract follows sectional facts and differs from `DESIGN.md §5.6`'s 15 core components.",
};
