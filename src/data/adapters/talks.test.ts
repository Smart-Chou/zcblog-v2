/**
 * talks adapter three-state contract (M2-6b · P-06)
 *
 * Three fixture sets are the entire world the page can see:
 *  normal — historical shape of site fetch artifact + Blinko/memos API as-is + wrapper shape
 *  empty — not fetched yet: undefined / null / [] / {} / { items: [] }
 *  error -- data present but broken: non-array, entire batch invalid
 *
 * Most important criterion is "never throws": if adapter throws once, build loses a page (P-06 acceptance is
 * "Delete site data and empty state still 200", equivalent to any input must reach a state.
 */
import { describe, expect, it } from "vitest";
import {
    TALKS_SLOT,
    loadSiteTalks,
    loadTalks,
    normalizeTalk,
    staticFeed,
    type TalksFeed,
} from "./talks";

/** Site's current real shape (src/data/talks.json): datetime + content + images + url. */
const siteData = [
    {
        datetime: "2026/6/21 19:58:48",
        display: "21 hours ago",
        url: "https://memos.marxchou.com/share/lcnr822q",
        content: "Ran to Zhuhai at 6am\n\n#travel #travel/zhuhai #trip",
        images: [
            "https://memos.marxchou.com/api/file/a.jpg",
            "https://memos.marxchou.com/api/file/b.jpg",
        ],
    },
    {
        datetime: "2026/6/19 15:46:39",
        url: "https://memos.marxchou.com/share/qpnhxt0p",
        content: "Rain in Shenzhen for days, mold growing on me\n\n#leisure/relax #weather/rain",
    },
];

/** Blinko / memos API as-is: createdAt(ISO) + attachments object array, no url. */
const apiShape = {
    items: [
        {
            id: "note-1",
            content: "A quick note #ideas",
            createdAt: "2026-05-01T10:00:00.000Z",
            attachments: [{ url: "https://blinko.example/file/1.png" }],
        },
    ],
};

const expectStatus = (feed: TalksFeed, status: TalksFeed["status"], code?: string) => {
    expect(feed.status).toBe(status);
    if (code) expect(feed.issue?.code).toBe(code);
};

describe("normalizeTalk · single item normalization", () => {
    it("site shape: extracts topics, strips topic text, keeps images and external links, parses time to ISO", () => {
        const talk = normalizeTalk(siteData[0]);
        expect(talk).not.toBeNull();
        expect(talk?.text).toBe("Ran to Zhuhai at 6am");
        expect(talk?.tags).toEqual(["travel", "travel/zhuhai", "trip"]);
        expect(talk?.images).toHaveLength(2);
        expect(talk?.url).toBe("https://memos.marxchou.com/share/lcnr822q");
        expect(talk?.ts).toBeTypeOf("number");
        expect(talk?.time.endsWith("Z")).toBe(true);
    });

    it("API shape: createdAt + attachments[{url}], no empty url field when absent", () => {
        const talk = normalizeTalk((apiShape.items as unknown[])[0] as Record<string, unknown>);
        expect(talk?.id).toBe("note-1");
        expect(talk?.tags).toEqual(["ideas"]);
        expect(talk?.images).toEqual(["https://blinko.example/file/1.png"]);
        expect("url" in (talk ?? {})).toBe(false);
    });

    it("dirty fields: non-http links, data: images, blank body — drop invalid, keep valid", () => {
        const talk = normalizeTalk({
            content: "Body #a",
            url: "javascript:alert(1)",
            images: ["data:image/png;base64,AAA", "  ", "https://ok.example/x.jpg"],
        });
        expect(talk?.url).toBeUndefined();
        expect(talk?.images).toEqual(["https://ok.example/x.jpg"]);
        expect(talk?.text).toBe("Body");
    });

    it("unparseable time: keep entry, ts=null, preserve raw time string", () => {
        const talk = normalizeTalk({ content: "no time", datetime: "some afternoon" });
        expect(talk).not.toBeNull();
        expect(talk?.ts).toBeNull();
        expect(talk?.time).toBe("some afternoon");
    });

    it("missing body / non-object / array — always null (caller counts dropped)", () => {
        expect(normalizeTalk({ datetime: "2026-01-01" })).toBeNull();
        expect(normalizeTalk({ content: "   " })).toBeNull();
        expect(normalizeTalk("a string")).toBeNull();
        expect(normalizeTalk([])).toBeNull();
        expect(normalizeTalk(null)).toBeNull();
    });
});

describe("loadTalks · three states", () => {
    it("ok: reverse chronological order, dedupe, tag count ordering, newest = latest entry", () => {
        const feed = loadTalks(siteData);
        expectStatus(feed, "ok");
        expect(feed.total).toBe(2);
        expect(feed.dropped).toBe(0);
        expect(feed.items[0].text).toContain("Zhuhai");
        expect(feed.items[1].text).toContain("Shenzhen");
        expect(feed.newest).toBe(feed.items[0].time);
        // Each topic appears once → same count sorted by name, here only judging "aggregation pair, count pair".
        expect(feed.tags).toHaveLength(5);
        expect(feed.tags.every((tag) => tag.count === 1)).toBe(true);
        expect(feed.tags.map((tag) => tag.name)).toContain("travel");
        expect(feed.tags.map((tag) => tag.name)).toContain("weather/rain");
    });

    it("wrapper shapes: recognizes { items } / { data } / { notes }", () => {
        for (const key of ["items", "data", "notes", "talks"]) {
            const feed = loadTalks({ [key]: [{ content: `from ${key} #t` }] });
            expectStatus(feed, "ok");
            expect(feed.total).toBe(1);
        }
    });

    it("stable id + same-id dedupe: anchors unchanged across two builds of the same data", () => {
        const duplicate = [
            { id: "same", content: "first entry" },
            { id: "same", content: "duplicate" },
            { content: "an entry without id", datetime: "2026-01-02" },
        ];
        const first = loadTalks(duplicate);
        const second = loadTalks(duplicate);
        expect(first.items.map((item) => item.id)).toEqual(second.items.map((item) => item.id));
        expect(first.total).toBe(2);
        expect(first.dropped).toBe(1);
    });

    it("empty state: undefined / null / [] / {} / { items: [] }", () => {
        for (const value of [undefined, null, [], {}, { items: [] }, { data: null }]) {
            expectStatus(loadTalks(value), "empty");
        }
        expect(loadTalks(undefined).issue?.code).toBe("source-missing");
        expect(loadTalks([]).issue?.code).toBe("source-empty");
    });

    it("error state: non-array, wrapper value not an array, entire batch invalid", () => {
        expectStatus(loadTalks("a string"), "error", "source-not-array");
        expectStatus(loadTalks({ items: "nope" }), "error", "source-not-array");
        expectStatus(loadTalks([{ foo: 1 }, { bar: 2 }]), "error", "no-valid-entries");
        expect(loadTalks([{ foo: 1 }]).dropped).toBe(0);
    });

    it("never throws: any dirty input resolves to a status", () => {
        const dirty: unknown[] = [
            0,
            false,
            NaN,
            Symbol("x"),
            () => undefined,
            [[]],
            [{ content: { nested: true } }],
            [{ content: "ok", images: 42, tags: { weird: true } }],
            [{ content: "ok", datetime: { y: 2026 } }],
            [{ content: "ok", createdAt: 1700000000 }],
        ];
        for (const value of dirty) {
            expect(() => loadTalks(value)).not.toThrow();
            expect(["ok", "empty", "error"]).toContain(loadTalks(value).status);
        }
        // Second-level timestamps must be recognized as seconds (×1000), must not fall to 1970.
        const seconds = loadTalks([{ content: "second-level", createdAt: 1700000000 }]);
        expect(seconds.items[0].ts).toBe(1700000000000);
    });

    it("entries with unparseable time sink to the bottom without loss and keep input order", () => {
        const feed = loadTalks([
            { content: "no time A" },
            { content: "with time", datetime: "2026-03-01" },
            { content: "no time B" },
        ]);
        expectStatus(feed, "ok");
        expect(feed.items.map((item) => item.text)).toEqual([
            "with time",
            "no time A",
            "no time B",
        ]);
        expect(feed.newest).toBe(feed.items[0].time);
    });

    it("slot: PUBLIC_TALKS_STATE fixture and static empty/error states", () => {
        expect(staticFeed("empty").status).toBe("empty");
        expect(staticFeed("error").status).toBe("error");
        // When env var not set, read via site slot: real data → ok or empty, and never throws.
        const feed = loadSiteTalks(TALKS_SLOT);
        expect(["ok", "empty", "error"]).toContain(feed.status);
        expect(loadSiteTalks("").issue?.code).toBe("slot-disabled");
        expect(loadSiteTalks("not-exist.json").status).toBe("empty");
    });
});
