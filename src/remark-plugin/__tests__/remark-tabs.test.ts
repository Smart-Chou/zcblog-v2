import { describe, it, expect } from "vitest";
import { remarkTabs } from "../remark-tabs.ts";

describe("remarkTabs", () => {
    const plugin = remarkTabs();

    function makeTabsContainer(children: any[]) {
        return {
            type: "root",
            children: [
                {
                    type: "containerDirective",
                    name: "tabs",
                    attributes: {},
                    children,
                },
            ],
        };
    }

    function makeParagraph(text: string) {
        return { type: "paragraph", children: [{ type: "text", value: text }] };
    }

    it("converts tabs container to tab group div", () => {
        const tree: any = makeTabsContainer([
            makeParagraph("@tab:标签一"),
            makeParagraph("标签一的内容"),
            makeParagraph("@tab:标签二"),
            makeParagraph("标签二的内容"),
        ]);

        expect(() => plugin(tree)).not.toThrow();

        const child = tree.children[0];
        expect(child.data.hName).toBe("div");
        expect(child.data.hProperties.class).toContain("tabs-container");
    });

    it("keeps non-tabs containers unchanged", () => {
        const tree: any = {
            type: "root",
            children: [
                {
                    type: "containerDirective",
                    name: "other",
                    attributes: {},
                    children: [makeParagraph("内容")],
                },
            ],
        };

        const before = JSON.stringify(tree);
        plugin(tree);
        expect(JSON.stringify(tree)).toBe(before);
    });

    it("handles empty tree", () => {
        const tree: any = { type: "root", children: [] };
        expect(() => plugin(tree)).not.toThrow();
    });

    it("handles empty tabs container gracefully", () => {
        const tree: any = makeTabsContainer([]);
        expect(() => plugin(tree)).not.toThrow();
    });

    it("adds tab/panel ARIA wiring and roving tabindex", () => {
        const tree: any = makeTabsContainer([
            makeParagraph("@tab:标签一"),
            makeParagraph("标签一的内容"),
            makeParagraph("@tab:标签二"),
            makeParagraph("标签二的内容"),
        ]);
        plugin(tree);
        const container = tree.children[0];
        const nav = container.children[0];
        const panelsWrap = container.children[1];
        const prop = (node: any, camel: string, kebab: string) =>
            node.data.hProperties[camel] ?? node.data.hProperties[kebab];
        const asText = (v: unknown) => (Array.isArray(v) ? v.join(" ") : String(v));
        expect(prop(nav, "role", "role")).toBe("tablist");
        expect(prop(nav, "ariaOrientation", "aria-orientation")).toBe("horizontal");
        const buttons = nav.children;
        const panels = panelsWrap.children;
        expect(buttons.length).toBe(2);
        expect(panels.length).toBe(2);
        const firstId = String(buttons[0].data.hProperties.id);
        const secondId = String(buttons[1].data.hProperties.id);
        expect(firstId).toMatch(/^tabs-\d+-tab-0$/);
        expect(secondId).toBe(firstId.replace(/-tab-0$/, "-tab-1"));
        expect(prop(buttons[0], "tabIndex", "tabindex")).toBe(0);
        expect(prop(buttons[1], "tabIndex", "tabindex")).toBe(-1);
        expect(asText(prop(panels[0], "ariaLabelledBy", "aria-labelledby"))).toBe(firstId);
        expect(asText(prop(panels[1], "ariaLabelledBy", "aria-labelledby"))).toBe(secondId);
        expect(asText(prop(buttons[0], "ariaControls", "aria-controls"))).toBe(
            String(panels[0].data.hProperties.id),
        );
        expect(asText(prop(buttons[1], "ariaControls", "aria-controls"))).toBe(
            String(panels[1].data.hProperties.id),
        );
    });

    it("recognizes tab markers split by remark-directive", () => {
        const tree: any = makeTabsContainer([
            {
                type: "paragraph",
                children: [
                    { type: "text", value: "@tab" },
                    { type: "textDirective", name: "标签一" },
                    { type: "text", value: "\n标签一的内容\n@tab" },
                    { type: "textDirective", name: "标签二" },
                    { type: "text", value: "\n标签二的内容" },
                ],
            },
        ]);
        plugin(tree);
        const container = tree.children[0];
        expect(container.data.hProperties.class).toContain("tabs-container");
        const nav = container.children[0];
        const panels = container.children[1];
        expect(nav.children.map((b: any) => b.children[0].value)).toEqual(["标签一", "标签二"]);
        expect(panels.children.length).toBe(2);
    });
});
