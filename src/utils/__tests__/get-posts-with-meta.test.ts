import { describe, expect, it } from "vitest";
import { resolveArticleFilePath } from "../get-posts-with-meta";

describe("resolveArticleFilePath", () => {
    it("prefers .md when both exist", () => {
        const files = new Set(["src/content/article/a.md", "src/content/article/a.mdx"]);
        expect(resolveArticleFilePath("a", (p) => files.has(p))).toBe("src/content/article/a.md");
    });

    it("falls back to .mdx when only mdx exists", () => {
        const files = new Set(["src/content/article/a.mdx"]);
        expect(resolveArticleFilePath("a", (p) => files.has(p))).toBe("src/content/article/a.mdx");
    });

    it("defaults to .md when neither exists", () => {
        expect(resolveArticleFilePath("missing", () => false)).toBe(
            "src/content/article/missing.md",
        );
    });
});
