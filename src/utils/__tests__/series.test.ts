import { describe, expect, it } from "vitest";
import type { CollectionEntry } from "astro:content";
import {
    collectSeries,
    collectSeriesByLang,
    seriesHref,
    seriesIndexHref,
    seriesContextOf,
    seriesNameOf,
    seriesSlugOf,
    seriesStepLabel,
    seriesTotalLabel,
    sortSeriesPosts,
} from "../series";

/**
 * Series data layer (M5-12 · D-0145).
 * These assertions are the contract itself: slug → display name, three-tier sorting fallback, zero series zero groups.
 */

type Article = CollectionEntry<"article">;

function post(
    id: string,
    data: Omit<Partial<Article["data"]>, "pubDate"> & { pubDate: string },
    lang: "zh" | "en" = "zh",
): Article {
    return {
        id,
        collection: "article",
        data: { lang, draft: false, ...data, pubDate: new Date(data.pubDate) },
    } as unknown as Article;
}

describe("seriesNameOf", () => {
    it("kebab slug converts to title-case display name", () => {
        expect(seriesNameOf("self-hosted")).toBe("Self Hosted");
        expect(seriesNameOf("astro")).toBe("Astro");
    });

    it("Numeric segments preserved as-is", () => {
        expect(seriesNameOf("astro-7")).toBe("Astro 7");
    });
});

describe("seriesSlugOf", () => {
    it("Missing series → null", () => {
        expect(seriesSlugOf({ data: {} } as Pick<Article, "data">)).toBeNull();
    });

    it("Blank string treated as missing (defensive; schema forbids empty strings)", () => {
        expect(seriesSlugOf({ data: { series: "   " } } as Pick<Article, "data">)).toBeNull();
    });

    it("Normal slug returned unchanged", () => {
        expect(seriesSlugOf({ data: { series: "homelab" } } as Pick<Article, "data">)).toBe(
            "homelab",
        );
    });
});

describe("sortSeriesPosts", () => {
    it("Sort by seriesOrder ascending", () => {
        const posts = [
            post("c", { pubDate: "2026-01-03", series: "s", seriesOrder: 3 }),
            post("a", { pubDate: "2026-01-01", series: "s", seriesOrder: 1 }),
            post("b", { pubDate: "2026-01-02", series: "s", seriesOrder: 2 }),
        ];
        expect(sortSeriesPosts(posts).map((entry) => entry.id)).toEqual(["a", "b", "c"]);
    });

    it("Missing seriesOrder placed after numbered ones, then sort by pubDate ascending", () => {
        const posts = [
            post("late", { pubDate: "2026-03-01", series: "s" }),
            post("first", { pubDate: "2026-01-01", series: "s", seriesOrder: 1 }),
            post("early-no-order", { pubDate: "2026-02-01", series: "s" }),
        ];
        expect(sortSeriesPosts(posts).map((entry) => entry.id)).toEqual([
            "first",
            "early-no-order",
            "late",
        ]);
    });

    it("Duplicate numbers fall back to pubDate, then to slug (stable order)", () => {
        const posts = [
            post("z", { pubDate: "2026-01-02", series: "s", seriesOrder: 1 }),
            post("a", { pubDate: "2026-01-02", series: "s", seriesOrder: 1 }),
            post("older", { pubDate: "2026-01-01", series: "s", seriesOrder: 1 }),
        ];
        expect(sortSeriesPosts(posts).map((entry) => entry.id)).toEqual(["older", "a", "z"]);
    });

    it("Do not mutate input array", () => {
        const posts = [
            post("b", { pubDate: "2026-01-02", series: "s", seriesOrder: 2 }),
            post("a", { pubDate: "2026-01-01", series: "s", seriesOrder: 1 }),
        ];
        sortSeriesPosts(posts);
        expect(posts.map((entry) => entry.id)).toEqual(["b", "a"]);
    });

    it("Same seriesOrder and pubDate: slug fallback uses code-point order, not runtime locale", () => {
        const posts = [
            post("a", { pubDate: "2026-01-02", series: "s", seriesOrder: 1 }),
            post("B", { pubDate: "2026-01-02", series: "s", seriesOrder: 1 }),
        ];
        expect(sortSeriesPosts(posts).map((entry) => entry.id)).toEqual(["B", "a"]);
    });
});

describe("collectSeries", () => {
    const posts = [
        post("a1", { pubDate: "2026-01-01", series: "self-hosted", seriesOrder: 2 }),
        post("a0", { pubDate: "2026-01-05", series: "self-hosted", seriesOrder: 1 }),
        post("b1", { pubDate: "2026-02-01", series: "astro" }),
        post("plain", { pubDate: "2026-03-01" }),
        post("draft", { pubDate: "2026-04-01", series: "astro", draft: true }),
    ];

    it("Return only series with posts; posts without series are not grouped", () => {
        const groups = collectSeries(posts);
        expect(groups.map((group) => group.slug)).toEqual(["astro", "self-hosted"]);
        expect(groups.flatMap((group) => group.posts.map((entry) => entry.id))).not.toContain(
            "plain",
        );
    });

    it("Drafts excluded from series (not counted, not sorted, do not affect latest)", () => {
        const astro = collectSeries(posts).find((group) => group.slug === "astro");
        expect(astro?.posts.map((entry) => entry.id)).toEqual(["b1"]);
        expect(astro?.latest.toISOString().slice(0, 10)).toBe("2026-02-01");
    });

    it("Within group sort by seriesOrder; between groups sort by display name", () => {
        const groups = collectSeries(posts);
        expect(groups.map((group) => group.name)).toEqual(["Astro", "Self Hosted"]);
        expect(groups[1].posts.map((entry) => entry.id)).toEqual(["a0", "a1"]);
    });

    it("Site with zero series returns empty array (upstream produces no routes)", () => {
        expect(collectSeries([post("plain", { pubDate: "2026-03-01" })])).toEqual([]);
    });
});

describe("collectSeriesByLang", () => {
    it("zh and en aggregated independently", () => {
        const posts = [
            post("zh-1", { pubDate: "2026-01-01", series: "homelab" }, "zh"),
            post("en-1", { pubDate: "2026-01-01", series: "homelab" }, "en"),
            post("en-2", { pubDate: "2026-01-02", series: "notes" }, "en"),
        ];
        expect(collectSeriesByLang(posts, "zh").map((group) => group.slug)).toEqual(["homelab"]);
        expect(collectSeriesByLang(posts, "en").map((group) => group.slug)).toEqual([
            "homelab",
            "notes",
        ]);
    });
});

describe("seriesContextOf (post page context · M5-13)", () => {
    const posts = [
        post("plain", { pubDate: "2026-04-01" }),
        post("s3", { pubDate: "2026-01-03", series: "self-hosted", seriesOrder: 3 }),
        post("s1", { pubDate: "2026-01-01", series: "self-hosted", seriesOrder: 1 }),
        post("s2", { pubDate: "2026-01-02", series: "self-hosted", seriesOrder: 2 }),
    ];

    it("Post without series → null (caller renders no DOM)", () => {
        expect(seriesContextOf(posts, "plain")).toBeNull();
    });

    it("Post not in collection → null", () => {
        expect(seriesContextOf(posts, "not-in-collection")).toBeNull();
    });

    it("First post: no previous, next is #2 by seriesOrder", () => {
        const context = seriesContextOf(posts, "s1");
        expect(context?.index).toBe(0);
        expect(context?.total).toBe(3);
        expect(context?.prev).toBeNull();
        expect(context?.next?.id).toBe("s2");
    });

    it("Middle post: both prev/next exist, order from seriesOrder not pubDate", () => {
        // s3 has latest pubDate but seriesOrder=3; middle must be its own before/after, not date neighbors
        const context = seriesContextOf(posts, "s2");
        expect(context?.index).toBe(1);
        expect(context?.prev?.id).toBe("s1");
        expect(context?.next?.id).toBe("s3");
    });

    it("Last post: no next", () => {
        const context = seriesContextOf(posts, "s3");
        expect(context?.index).toBe(2);
        expect(context?.prev?.id).toBe("s2");
        expect(context?.next).toBeNull();
    });

    it("Single-post series: both prev/next null (no empty pager)", () => {
        const solo = [post("only", { pubDate: "2026-02-01", series: "solo" })];
        const context = seriesContextOf(solo, "only");
        expect(context?.total).toBe(1);
        expect(context?.prev).toBeNull();
        expect(context?.next).toBeNull();
    });

    it("Grouping matches list page: names/members same as collectSeries", () => {
        const context = seriesContextOf(posts, "s2");
        const group = collectSeries(posts)[0];
        // Each call creates new group objects, can only compare content — key is order and members fully same-origin
        expect(context?.group.slug).toBe(group.slug);
        expect(context?.group.name).toBe("Self Hosted");
        expect(context?.group.posts.map((entry) => entry.id)).toEqual(
            group.posts.map((entry) => entry.id),
        );
    });
});

describe("URL / sequence number", () => {
    it("zh no prefix, en with /en", () => {
        expect(seriesIndexHref("zh")).toBe("/series/");
        expect(seriesHref("zh", "homelab")).toBe("/series/homelab/");
        expect(seriesIndexHref("en")).toBe("/en/series/");
        expect(seriesHref("en", "homelab")).toBe("/en/series/homelab/");
    });

    it("STEP number zero-padded two digits from 01", () => {
        expect(seriesStepLabel(0)).toBe("01");
        expect(seriesStepLabel(9)).toBe("10");
    });

    it('Total also zero-padded two digits (avoid "03 / 3")', () => {
        expect(seriesTotalLabel(3)).toBe("03");
        expect(seriesTotalLabel(12)).toBe("12");
    });
});
