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

    it("#L1-L10 取前 10 行（旧代码 parseInt('L10')=NaN 会得到空内容）", () => {
        const tree: any = includeTree(`${sourceRel}#L1-L10`);
        plugin(tree, file);

        const node = tree.children[0];
        expect(node.type).toBe("code");
        expect(node.value).toBe(sourceLines.slice(0, 10).join("\n"));
        expect(node.value.length).toBeGreaterThan(0);
    });

    it("#L1 单独使用取整文件（保持现状语义）", () => {
        const tree: any = includeTree(`${sourceRel}#L1`);
        plugin(tree, file);

        const node = tree.children[0];
        expect(node.type).toBe("code");
        expect(node.value).toBe(sourceLines.join("\n"));
    });

    it("无 #L 范围时取整文件", () => {
        const tree: any = includeTree(sourceRel);
        plugin(tree, file);

        const node = tree.children[0];
        expect(node.type).toBe("code");
        expect(node.value).toBe(sourceLines.join("\n"));
    });

    it("文件不存在时输出 include-error 占位", () => {
        const tree: any = includeTree("./snippets/does-not-exist.md");
        plugin(tree, file);

        const node = tree.children[0];
        expect(node.data?.hProperties?.class).toBe("include-error");
        expect(node.children[0].value).toContain("file not found");
    });

    it("includes .md as rendered HTML, not raw markdown text", () => {
        const dir = mkdtempSync(join(tmpdir(), "remark-include-md-"));
        try {
            writeFileSync(join(dir, "snippet.md"), "# 片段标题\n\n正文 **粗体**\n", "utf-8");
            const tree: any = includeTree("./snippet.md");
            plugin(tree, { path: join(dir, "virtual.md") });
            const node = tree.children[0];
            expect(node.type).toBe("html");
            expect(node.value).toContain("<h1");
            expect(node.value).toContain("片段标题");
            expect(node.value).toContain("<strong>粗体</strong>");
            expect(node.value).not.toContain("# 片段标题");
            expect(node.value).not.toContain("**粗体**");
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});
