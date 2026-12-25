/**
 * Friends adapter three-state contract (M2-6a · P-05)
 *
 * Three fixture sets are the entire world the page can see:
 *  normal -- site JSON historical shape (id/link/avatar/style) + generic shape + dedupe
 *  empty -- site provides no friends: undefined / null / [] / {} / { items: [] }
 *  error -- data present but broken: non-array, entire batch invalid
 *
 * Most important criterion is "never throws": if adapter throws once, build loses a page (P-05 acceptance is
 * "removing site config still yields 200 empty state", equivalent to any input must reach a state).
 */
import { describe, expect, it } from "vitest";
import {
    FRIENDS_SLOT,
    loadFriends,
    loadSiteFriends,
    normalizeFriend,
    staticFeed,
    type FriendsFeed,
} from "./friends";

const legacySiteData = [
    {
        id: "@Felinae",
        link: "https://code.felinae98.cn/",
        avatar: "https://avatars.githubusercontent.com/u/23295345",
        style: "color: #fff; background-color: #473922",
    },
    {
        id: "@agnoCJY",
        link: "https://jychuuu.com/",
        avatar: "https://avatars.githubusercontent.com/u/46088026",
        style: "color: #fff; background-color: #191919",
    },
];

const genericData = {
    items: [
        {
            name: "Okra Notes",
            url: "https://qiukui-note.happy365.day/",
            description: "Notes a little something",
        },
        { name: "Pip", url: "//ygz.ink/", avatar: "/avatar/zzj.png" },
    ],
};

/** Page rendering depends only on these three things: status, items, total. Assertions reuse uniformly. */
function invariant(feed: FriendsFeed, label: string) {
    expect(Number.isInteger(feed.total), `${label}: total must be an integer`).toBe(true);
    expect(feed.total, `${label}: total = items.length`).toBe(feed.items.length);
    expect(feed.dropped, `${label}: dropped is non-negative`).toBeGreaterThanOrEqual(0);
    expect(["ok", "empty", "error"], `${label}: status is a closed set`).toContain(feed.status);
    if (feed.status === "ok")
        expect(feed.items.length, `${label}: ok must have items`).toBeGreaterThan(0);
    if (feed.status === "empty")
        expect(feed.items, `${label}: empty must have no items`).toEqual([]);
    if (feed.status === "error") {
        expect(feed.items, `${label}: error must have no items`).toEqual([]);
        expect(feed.issue?.code, `${label}: error must carry a code`).toBeTruthy();
    }
    // Page injects feed directly into data-* attributes and JSON log: must be serializable pure data.
    expect(JSON.parse(JSON.stringify(feed)), `${label}: feed must be serializable`).toEqual(feed);
}

describe("friends adapter · normal state", () => {
    it("legacy site shape (id/link) normalizes to name/url; style no longer reaches the render layer", () => {
        const feed = loadFriends(legacySiteData);
        invariant(feed, "legacy");
        expect(feed.status).toBe("ok");
        expect(feed.total).toBe(2);
        expect(feed.items[0]).toEqual({
            name: "@Felinae",
            url: "https://code.felinae98.cn/",
            avatar: "https://avatars.githubusercontent.com/u/23295345",
        });
        // Key regression: old inline colors must not leak to page (would bypass theme and contrast).
        expect(JSON.stringify(feed)).not.toContain("background-color");
    });

    it("generic shape (name/url/description) + { items } wrapper + protocol-relative URL gets https", () => {
        const feed = loadFriends(genericData);
        invariant(feed, "generic");
        expect(feed.status).toBe("ok");
        expect(feed.total).toBe(2);
        expect(feed.items[0].description).toBe("Notes a little something");
        expect(feed.items[0].avatar).toBeUndefined();
        expect(feed.items[1].url).toBe("https://ygz.ink/");
        expect(feed.items[1].avatar).toBe("/avatar/zzj.png");
    });

    it("dedupe by host+path: trailing slash and case do not produce duplicate cards", () => {
        const feed = loadFriends([
            { name: "A", url: "https://Example.com/blog/" },
            { name: "B", url: "https://example.com/blog" },
            { name: "C", url: "https://example.com/other" },
        ]);
        invariant(feed, "dedupe");
        expect(feed.status).toBe("ok");
        expect(feed.total).toBe(2);
        expect(feed.dropped).toBe(1);
        expect(feed.items.map((item) => item.name)).toEqual(["A", "C"]);
    });

    it("invalid entries are dropped while overall status stays ok", () => {
        const feed = loadFriends([
            { name: "Good Site", url: "https://good.example/" },
            { name: "Missing link" },
            { url: "https://no-name.example/" },
            { name: "Script injection", url: "javascript:alert(1)" },
            { name: "data URL", url: "data:text/html,hi" },
            { name: "Invalid protocol", url: "mailto:hi@example.com" },
            "string entry",
            42,
        ]);
        invariant(feed, "partial");
        expect(feed.status).toBe("ok");
        expect(feed.total).toBe(1);
        expect(feed.dropped).toBe(7);
    });
});

describe("friends adapter · empty state", () => {
    const emptyInputs = [
        ["undefined (slot file missing)", undefined],
        ["null", null],
        ["empty array", []],
        ["empty object", {}],
        ["{ items: [] }", { items: [] }],
        ["{ items: null }", { items: null }],
    ] as const;

    for (const [label, input] of emptyInputs) {
        it(`${label} → empty without throwing`, () => {
            const feed = loadFriends(input);
            invariant(feed, label);
            expect(feed.status).toBe("empty");
            expect(feed.issue?.code).toBeTruthy();
        });
    }

    it("falls back to empty when below the minItems threshold", () => {
        const feed = loadFriends([{ name: "Only friend", url: "https://solo.example/" }], {
            minItems: 3,
        });
        expect(feed.status).toBe("empty");
        expect(feed.issue?.code).toBe("source-empty");
    });
});

describe("friends adapter · error state", () => {
    const errorInputs = [
        ["string", "not-json"],
        ["number", 42],
        ["boolean", true],
        ["{ items: string }", { items: "oops" }],
        ["{ friends: number }", { friends: 7 }],
        ["all entries invalid", [{}, { url: "javascript:void(0)" }, "x"]],
    ] as const;

    for (const [label, input] of errorInputs) {
        it(`${label} → error (neither empty state nor build failure)`, () => {
            expect(() => loadFriends(input)).not.toThrow();
            const feed = loadFriends(input);
            invariant(feed, label);
            expect(feed.status).toBe("error");
            expect(feed.issue?.code).toBeTruthy();
        });
    }

    it("error state has 0 items and the page still renders the application entry", () => {
        const feed = loadFriends({ items: "oops" });
        expect(feed.items).toEqual([]);
        expect(feed.total).toBe(0);
    });
});

describe("friends adapter · slot and build-time fixture", () => {
    it("slot disabled (empty string) → empty state, reads no files", () => {
        const feed = loadSiteFriends("");
        expect(feed.status).toBe("empty");
        expect(feed.issue?.code).toBe("slot-disabled");
    });

    it("slot filename outside the registered glob → empty state (same as missing file)", () => {
        const feed = loadSiteFriends("does-not-exist.json");
        expect(feed.status).toBe("empty");
        expect(feed.issue?.code).toBe("source-missing");
    });

    it("default slot reads site data (ok or empty when present, never error)", () => {
        const feed = loadSiteFriends();
        expect(FRIENDS_SLOT).toBe("friends.json");
        expect(["ok", "empty"]).toContain(feed.status);
        invariant(feed, "site-slot");
    });

    it("staticFeed produces renderable empty/error states", () => {
        expect(staticFeed("empty").status).toBe("empty");
        expect(staticFeed("error").status).toBe("error");
        expect(staticFeed("error").items).toEqual([]);
    });

    it("returns null for items missing a name or URL", () => {
        expect(normalizeFriend(null)).toBeNull();
        expect(normalizeFriend("https://a.example/")).toBeNull();
        expect(normalizeFriend({ url: "https://a.example/" })).toBeNull();
        expect(normalizeFriend({ name: "A" })).toBeNull();
        expect(normalizeFriend({ name: "A", url: "ftp://a.example/" })).toBeNull();
        expect(normalizeFriend({ name: "A", url: "https://a.example/" })).toMatchObject({
            name: "A",
            url: "https://a.example/",
        });
    });
});
