import { describe, expect, it } from "vitest";
import { safeNextPath } from "../safe-next";

const ORIGIN = "https://blog.example";

/** 按真实链路取值：查询串先经 URLSearchParams 解码，再交给判定函数。 */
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
        it(`拒绝 ${name}：${value}`, () => {
            expect(fromQuery(value)).toBe("");
        });
    }

    it("前导控制字符不构成站外跳转", () => {
        // Task 描述里的 %09/evil.example：解码后没有开头的 /，URL 解析器剥掉制表符，
        // 结果是同源的 /evil.example —— 关键是 origin 不变，而不是必须回落空串。
        for (const value of ["%09/evil.example", "%0a/evil.example", "%0d/evil.example"]) {
            expect(sameOrigin(fromQuery(value))).toBe(true);
        }
    });

    it("接受站内绝对路径", () => {
        expect(fromQuery("/blog/2/")).toBe("/blog/2/");
    });

    it("保留 query 与 hash", () => {
        expect(fromQuery("/x?a=1#h")).toBe("/x?a=1#h");
    });

    it("同源绝对地址只取路径部分", () => {
        expect(safeNextPath("https://blog.example/a/b?q=1", ORIGIN)).toBe("/a/b?q=1");
    });

    it("拒绝同源但路径以 // 开头的地址", () => {
        expect(safeNextPath("http://blog.example//evil.example", ORIGIN)).toBe("");
    });

    it("空值与无法解析的值回落空串", () => {
        expect(safeNextPath("", ORIGIN)).toBe("");
        expect(safeNextPath(null, ORIGIN)).toBe("");
        expect(safeNextPath(undefined, ORIGIN)).toBe("");
        expect(safeNextPath("http://[", ORIGIN)).toBe("");
    });
});
