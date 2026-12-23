/**
 * remark-image-grid — Image gallery grid
 *
 * New syntax (unified to::: container system):
 * :::grid
 * ![Description 1](url1)
 * ![Description 2](url2)
 * :::
 *
 * Automatically generates responsive grids (1-4 columns) based on image count
 */
import { visit } from "unist-util-visit";

function createGridWrapper(children: any, imgCount: any) {
    const cols = Math.min(imgCount || 2, 4);
    return {
        type: "paragraph",
        data: {
            hName: "div",
            hProperties: {
                className: ["image-grid", `image-grid--cols-${cols}`],
            },
        },
        children,
    };
}

export function remarkImageGrid() {
    return (tree: any) => {
        visit(tree, "containerDirective", (node, index, parent) => {
            if (!parent || index === undefined || node.name !== "grid") return;

            let imgCount = 0;
            visit(node, "image", () => {
                imgCount++;
            });

            const wrapper = createGridWrapper(node.children, imgCount);
            parent.children[index] = wrapper;
        });
    };
}
