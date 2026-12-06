import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { firstRange } from "../annotation-layer";

/** 最小 Selection 替身：rangeCount 与 getRangeAt 的行为和真对象一致即可。 */
function fakeSelection(rangeCount: number): {
    selection: Selection;
    getRangeAt: ReturnType<typeof vi.fn>;
} {
    const getRangeAt = vi.fn((index: number) => {
        if (index >= rangeCount) {
            // Chromium 的原文：Failed to execute 'getRangeAt' on 'Selection': 0 is not a valid index.
            throw new DOMException("0 is not a valid index", "IndexSizeError");
        }
        return { marker: "range" } as unknown as Range;
    });
    return { selection: { rangeCount, getRangeAt } as unknown as Selection, getRangeAt };
}

describe("firstRange", () => {
    it("rangeCount 为 0 时返回 null，且根本不调用 getRangeAt", () => {
        const { selection, getRangeAt } = fakeSelection(0);
        expect(firstRange(selection)).toBeNull();
        expect(getRangeAt).not.toHaveBeenCalled();
    });

    it("selection 为 null 时返回 null", () => {
        expect(firstRange(null)).toBeNull();
    });

    it("有 range 时原样返回第一段", () => {
        const { selection } = fakeSelection(1);
        expect(firstRange(selection)).toEqual({ marker: "range" });
    });
});

describe("annotation-layer 源码守卫", () => {
    const SOURCE = readFileSync(new URL("../annotation-layer.ts", import.meta.url), "utf8");
    const CODE = SOURCE.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

    it("不再有裸的 getSelection()?.getRangeAt，代码里的 getRangeAt(0) 只出现在 firstRange 里", () => {
        expect(CODE).not.toMatch(/getSelection\(\)\?\.getRangeAt/);
        expect(CODE.match(/getRangeAt\(0\)/g) ?? []).toHaveLength(1);
    });
});
