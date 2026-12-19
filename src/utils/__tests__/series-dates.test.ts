import { describe, expect, it } from "vitest";
import { seriesDateRange } from "../series-dates";

const post = (pubDate: string, upDate?: string) => ({
    data: {
        pubDate: new Date(pubDate),
        ...(upDate ? { upDate: new Date(upDate) } : {}),
    },
});

describe("seriesDateRange", () => {
    it("published 取最早 pubDate，modified 取最新 upDate ?? pubDate", () => {
        const posts = [
            post("2026-07-05T00:00:00.000Z"),
            post("2026-06-01T00:00:00.000Z", "2026-07-10T00:00:00.000Z"),
            post("2026-08-01T00:00:00.000Z", "2026-08-15T00:00:00.000Z"),
        ];
        expect(seriesDateRange(posts)).toEqual({
            published: "2026-06-01",
            modified: "2026-08-15",
        });
    });

    it("无 upDate 时 modified 回落 pubDate", () => {
        const posts = [post("2026-06-01T00:00:00.000Z"), post("2026-07-05T00:00:00.000Z")];
        expect(seriesDateRange(posts)).toEqual({
            published: "2026-06-01",
            modified: "2026-07-05",
        });
    });

    it("空列表返回 null", () => {
        expect(seriesDateRange([])).toEqual({ published: null, modified: null });
    });
});
