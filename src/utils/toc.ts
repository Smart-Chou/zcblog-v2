/**
 * TOC tree: Markdown `headings` is a flat sequence, folded here into a two-level tree of "h2 top-level + h3 nested under previous section".
 * Why a separate module: the desktop TOC card (`Toc.astro`) and mobile trigger button (`MarkdownLayout.astro`) must share one number, else each computes its own and the numbers diverge.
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
