import { describe, expect, it } from "vitest";
import { safeNextPath } from "../safe-next";

const ORIGIN = "https://blog.example";

/** Value taken per real pipeline: query string first decoded via URLSearchParams, then passed to decision function. */
function fromQuery(value: string): string {
    return safeNextPath(new URLSearchParams(`next=${value}`).get("next"), ORIGIN);
}

const sameOrigin = (value: string) => new URL(value || "/", ORIGIN).origin === ORIGIN;

describe("safeNextPath", () => {
    const hostile = [
        ["%09 制表符", "/%09/evil.example"],
        ["%0a 换行", "/%0a/evil.example"],
        ["%0d 回车", "/%0d/evil.example"],
        ["协议相对地址", "//evil.example"],
        ["反斜杠", "/\\evil.example"],
        ["编码反斜杠", "/%5c/evil.example"],
        ["绝对站外地址", "https://evil.example/x"],
        ["非 http(s) 协议", "javascript:alert(document.domain)"],
    ] as const;

    for (const [name, value] of hostile) {
        it(`Rejection ${name}: ${value}`, () => {
            expect(fromQuery(value)).toBe("");
        });
    }

    it("Leading control characters do not constitute off-site navigation", () => {
        // In Task description, %09/evil.example: after decoding no leading /, URL parser strips tab,
        // result is same-origin /evil.example — key is origin unchanged, not mandatory fallback to empty string.
        for (const value of ["%09/evil.example", "%0a/evil.example", "%0d/evil.example"]) {
            expect(sameOrigin(fromQuery(value))).toBe(true);
        }
    });

    it("Accepts on-site absolute paths", () => {
        expect(fromQuery("/blog/2/")).toBe("/blog/2/");
    });

    it("Preserves query and hash", () => {
        expect(fromQuery("/x?a=1#h")).toBe("/x?a=1#h");
    });

    it("Same-origin absolute URL takes only path portion", () => {
        expect(safeNextPath("https://blog.example/a/b?q=1", ORIGIN)).toBe("/a/b?q=1");
    });

    it("Reject same-origin URLs starting with //", () => {
        expect(safeNextPath("http://blog.example//evil.example", ORIGIN)).toBe("");
    });

    it("Null or unparsable values fall back to empty string", () => {
        expect(safeNextPath("", ORIGIN)).toBe("");
        expect(safeNextPath(null, ORIGIN)).toBe("");
        expect(safeNextPath(undefined, ORIGIN)).toBe("");
        expect(safeNextPath("http://[", ORIGIN)).toBe("");
    });
});
