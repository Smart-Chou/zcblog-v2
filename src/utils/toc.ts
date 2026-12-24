/**
 * TOC tree (M6-3)
 *
 * Markdown `headings` is a flat sequence; here folded into a two-level tree of "h2 top-level + h3 nested under previous section".
 * Why a separate module: desktop TOC card (`Toc.astro`) and mobile "TOC N" trigger button
 * (`MarkdownLayout.astro`) must show the **same number**, otherwise each computes its own and the numbers diverge
 * and get flagged as content error (M6-3 caught during review: clause 29 vs TOC card 11).
 */

export interface TocHeading {
    depth: number;
    slug: string;
    text: string;
}

export interface TocNode {
    slug: string;
    text: string;
    children: TocNode[];
}

/** Only h2/h3 recognized; h3 attaches to nearest preceding h2, becomes top-level if no prior h2. */
export function tocNodes(headings: TocHeading[] = []): TocNode[] {
    const nodes: TocNode[] = [];
    for (const h of headings) {
        if (h.depth !== 2 && h.depth !== 3) continue;
        if (h.depth === 3 && nodes.length > 0) {
            nodes[nodes.length - 1].children.push({ slug: h.slug, text: h.text, children: [] });
        } else {
            nodes.push({ slug: h.slug, text: h.text, children: [] });
        }
    }
    return nodes;
}

/** Section count shared by TOC card and mobile trigger (= top-level item count). */
export function tocCount(headings: TocHeading[] = []): number {
    return tocNodes(headings).length;
}
