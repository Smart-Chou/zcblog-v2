import { describe, it, expect } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { remarkInclude } from "../remark-include.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const sourceRel = "src/remark-plugin/remark-include.ts";
const sourceAbs = join(root, sourceRel);
const sourceLines = readFileSync(sourceAbs, "utf-8").split("\n");

function includeTree(target: string) {
    return {
        type: "root",
        children: [
            {
                type: "containerDirective",
                name: "include",
                attributes: {},
                children: [
                    {
                        type: "paragraph",
                        data: { directiveLabel: true },
                        children: [{ type: "text", value: target }],
                    },
                ],
            },
        ],
    };
}

describe("remarkInclude", () => {
    const plugin = remarkInclude();
    const file = { path: join(root, "virtual.md") };

    it("#L1-L10 takes the first 10 lines (legacy parseInt('L10')=NaN produced empty content)", () => {
        const tree: any = includeTree(`${sourceRel}#L1-L10`);
        plugin(tree, file);

        const node = tree.children[0];
        expect(node.type).toBe("code");
        expect(node.value).toBe(sourceLines.slice(0, 10).join("\n"));
        expect(node.value.length).toBeGreaterThan(0);
    });

    it("#L1 alone takes the whole file (keeps current semantics)", () => {
        const tree: any = includeTree(`${sourceRel}#L1`);
        plugin(tree, file);

        const node = tree.children[0];
        expect(node.type).toBe("code");
        expect(node.value).toBe(sourceLines.join("\n"));
    });

    it("takes the whole file when there is no #L range", () => {
        const tree: any = includeTree(sourceRel);
        plugin(tree, file);

        const node = tree.children[0];
        expect(node.type).toBe("code");
        expect(node.value).toBe(sourceLines.join("\n"));
    });

    it("emits the include-error placeholder when the file is missing", () => {
        const tree: any = includeTree("./snippets/does-not-exist.md");
        plugin(tree, file);

        const node = tree.children[0];
        expect(node.data?.hProperties?.class).toBe("include-error");
        expect(node.children[0].value).toContain("file not found");
    });

    it("includes .md as rendered HTML, not raw markdown text", () => {
        const dir = mkdtempSync(join(tmpdir(), "remark-include-md-"));
        try {
            writeFileSync(join(dir, "snippet.md"), "# Snippet title\n\nBody **bold**\n", "utf-8");
            const tree: any = includeTree("./snippet.md");
            plugin(tree, { path: join(dir, "virtual.md") });
            const node = tree.children[0];
            expect(node.type).toBe("html");
            expect(node.value).toContain("<h1");
            expect(node.value).toContain("Snippet title");
            expect(node.value).toContain("<strong>bold</strong>");
            expect(node.value).not.toContain("# Snippet title");
            expect(node.value).not.toContain("**bold**");
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});
