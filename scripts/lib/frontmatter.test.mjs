import { describe, expect, it } from "vitest";
import { frontmatterLines, isDraftMarkdown } from "./frontmatter.mjs";

describe("frontmatterLines", () => {
    it("returns null when there is no frontmatter", () => {
        expect(frontmatterLines("# title\n\ntext")).toBeNull();
    });

    it("returns the lines between the fences with CRLF tolerated", () => {
        expect(frontmatterLines("---\r\ntitle: a\r\ndraft: true\r\n---\r\nbody")).toEqual([
            "title: a\r",
            "draft: true\r",
        ]);
    });

    it("returns null when the closing fence is missing", () => {
        expect(frontmatterLines("---\ntitle: a\ndraft: true\n")).toBeNull();
    });
});

describe("isDraftMarkdown", () => {
    it("detects draft: true in frontmatter", () => {
        expect(isDraftMarkdown("---\ntitle: a\ndraft: true\n---\nbody")).toBe(true);
    });

    it("allows a trailing comment after draft: true", () => {
        expect(isDraftMarkdown("---\ndraft: true # wip\n---\nbody")).toBe(true);
    });

    it("handles CRLF line endings", () => {
        expect(isDraftMarkdown("---\r\ndraft: true\r\n---\r\nbody")).toBe(true);
    });

    it("ignores draft: false", () => {
        expect(isDraftMarkdown("---\ndraft: false\n---\nbody")).toBe(false);
    });

    it("ignores draft: true inside the body code fence", () => {
        const text = "---\ntitle: a\n---\n\n```yaml\ndraft: true\n```\n";
        expect(isDraftMarkdown(text)).toBe(false);
    });

    it("returns false without frontmatter", () => {
        expect(isDraftMarkdown("draft: true\n")).toBe(false);
    });
});
