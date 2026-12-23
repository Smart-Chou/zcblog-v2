import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { firstRange } from "../annotation-layer";

/** Minimal Selection shim: rangeCount and getRangeAt must behave like the native object. */
function fakeSelection(rangeCount: number): {
    selection: Selection;
    getRangeAt: ReturnType<typeof vi.fn>;
} {
    const getRangeAt = vi.fn((index: number) => {
        if (index >= rangeCount) {
            // Chromium error: Failed to execute 'getRangeAt' on 'Selection': 0 is not a valid index.
            throw new DOMException("0 is not a valid index", "IndexSizeError");
        }
        return { marker: "range" } as unknown as Range;
    });
    return { selection: { rangeCount, getRangeAt } as unknown as Selection, getRangeAt };
}

describe("firstRange", () => {
    it("Return null when rangeCount is 0, and do not call getRangeAt at all", () => {
        const { selection, getRangeAt } = fakeSelection(0);
        expect(firstRange(selection)).toBeNull();
        expect(getRangeAt).not.toHaveBeenCalled();
    });

    it("Return null when selection is null", () => {
        expect(firstRange(null)).toBeNull();
    });

    it("Return first range as-is when range exists", () => {
        const { selection } = fakeSelection(1);
        expect(firstRange(selection)).toEqual({ marker: "range" });
    });
});

describe("annotation-layer source guard", () => {
    const SOURCE = readFileSync(new URL("../annotation-layer.ts", import.meta.url), "utf8");
    const CODE = SOURCE.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

    it("No bare getSelection()?.getRangeAt; getRangeAt(0) appears only inside firstRange", () => {
        expect(CODE).not.toMatch(/getSelection\(\)\?\.getRangeAt/);
        expect(CODE.match(/getRangeAt\(0\)/g) ?? []).toHaveLength(1);
    });
});
