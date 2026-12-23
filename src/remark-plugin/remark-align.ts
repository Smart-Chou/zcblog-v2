/**
 * Remark Align Plugin
 *
 * Supports `:::center` and `:::right` container directives for text alignment.
 *
 * Syntax:
 * ```md
 * :::center
 * Centered content
 * :::
 *
 * :::right
 * Right-aligned content
 * :::
 * ```
 */
import { visit } from "unist-util-visit";

const alignVariants = new Set(["center", "right"]);

export function remarkAlign() {
    return (tree: any) => {
        visit(tree, "containerDirective", (node, index, parent) => {
            if (!parent || index === undefined || !alignVariants.has(node.name)) return;

            parent.children[index] = {
                type: "paragraph",
                data: {
                    hName: "div",
                    hProperties: {
                        class: `align-${node.name}`,
                    },
                },
                children: node.children,
            };
        });
    };
}
