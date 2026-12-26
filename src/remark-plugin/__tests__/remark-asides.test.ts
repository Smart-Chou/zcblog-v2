import { describe, it, expect } from "vitest";
import { remarkAsides } from "../remark-asides.ts";

describe("remarkAsides", () => {
    // remarkAsides returns () => transformer, requires double invocation
    const plugin = remarkAsides({})();

    /**
     * Build tree traversable by unist-util-visit.
     * visit relies on children array to recurse nodes.
     */
    function treeWithChild(name: string, textContent = "Content", label?: string) {
        const child: any = {
            type: "containerDirective",
            name,
            attributes: {},
            children: [
                {
                    type: "paragraph",
                    children: [{ type: "text", value: textContent }],
                },
            ],
        };
        if (label) {
            child.children.unshift({
                type: "paragraph",
                data: { directiveLabel: true },
                children: [{ type: "text", value: label }],
            });
        }
        return {
            type: "root",
            children: [child],
        };
    }

    it("replaces tip container with aside structure", () => {
        const tree: any = treeWithChild("tip");
        plugin(tree);
        const child = tree.children[0];
        expect(child.type).not.toBe("containerDirective");
        expect(child.data?.hName).toBe("aside");
    });

    it("replaces note container with aside structure", () => {
        const tree: any = treeWithChild("note");
        plugin(tree);
        expect(tree.children[0].data?.hName).toBe("aside");
        expect(tree.children[0].data?.hProperties?.class).toContain("remark-aside--note");
    });

    it("replaces warning container", () => {
        const tree: any = treeWithChild("warning");
        plugin(tree);
        expect(tree.children[0].data?.hProperties?.class).toContain("remark-aside--warning");
    });

    it("replaces danger container", () => {
        const tree: any = treeWithChild("danger");
        plugin(tree);
        expect(tree.children[0].data?.hProperties?.class).toContain("remark-aside--danger");
    });

    it("keeps non-aside containers unchanged", () => {
        const tree: any = treeWithChild("custom-block");
        const before = JSON.stringify(tree);
        plugin(tree);
        expect(JSON.stringify(tree)).toBe(before);
    });

    it("handles custom label in tip[text]", () => {
        const tree: any = treeWithChild("tip", "Tip content", "Custom title");
        expect(() => plugin(tree)).not.toThrow();
        expect(tree.children[0]).toBeDefined();
    });

    it("handles empty tree", () => {
        expect(() => plugin({ type: "root", children: [] })).not.toThrow();
    });

    it("empty label (:::tip[]) keeps default title and aria-label", () => {
        const tree: any = {
            type: "root",
            children: [
                {
                    type: "containerDirective",
                    name: "tip",
                    attributes: {},
                    children: [
                        { type: "paragraph", data: { directiveLabel: true }, children: [] },
                        { type: "paragraph", children: [{ type: "text", value: "Content" }] },
                    ],
                },
            ],
        };
        expect(() => plugin(tree)).not.toThrow();
        const aside = tree.children[0];
        expect(aside.data.hProperties.ariaLabel).toBe("Tip");
        const h5 = aside.children[0];
        expect(h5.children.some((c: any) => c.type === "text" && c.value === "Tip")).toBe(true);
    });

    it("aria-label follows custom label", () => {
        const tree: any = treeWithChild("tip", "Content", "Why");
        plugin(tree);
        expect(tree.children[0].data.hProperties.ariaLabel).toBe("Why");
    });
});
