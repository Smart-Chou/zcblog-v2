import { describe, expect, it } from "vitest";
import { remarkImageGrid } from "../remark-image-grid.ts";

function gridTree(count: number) {
    const children: any[] = [];
    for (let i = 0; i < count; i++) {
        children.push({
            type: "paragraph",
            children: [{ type: "image", url: `https://example.com/${i}.png`, alt: "" }],
        });
    }
    return {
        type: "root",
        children: [{ type: "containerDirective", name: "grid", attributes: {}, children }],
    };
}

describe("remarkImageGrid", () => {
    const plugin = remarkImageGrid();

    it("outputs only image-grid--cols-N classes without tailwind leftovers", () => {
        const tree: any = gridTree(3);
        plugin(tree);
        const node = tree.children[0];
        expect(node.data.hName).toBe("div");
        expect(node.data.hProperties.className).toEqual(["image-grid", "image-grid--cols-3"]);
        expect(node.data.hProperties.className.join(" ")).not.toMatch(/grid-cols|gap-4|my-4|md:/);
    });

    it("falls back to 2 columns for empty grid and caps at 4", () => {
        const empty: any = gridTree(0);
        plugin(empty);
        expect(empty.children[0].data.hProperties.className).toEqual([
            "image-grid",
            "image-grid--cols-2",
        ]);
        const five: any = gridTree(5);
        plugin(five);
        expect(five.children[0].data.hProperties.className).toEqual([
            "image-grid",
            "image-grid--cols-4",
        ]);
        const one: any = gridTree(1);
        plugin(one);
        expect(one.children[0].data.hProperties.className).toEqual([
            "image-grid",
            "image-grid--cols-1",
        ]);
    });
});
