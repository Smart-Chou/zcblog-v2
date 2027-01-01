import { describe, expect, it } from "vitest";
import { GithubCardComponent } from "../rehype-github-card";

function render(properties: Record<string, any>, children: any[] = []) {
    return GithubCardComponent(properties, children) as any;
}

describe("GithubCardComponent", () => {
    it("Valid repo returns an anchor with deterministic id", () => {
        const first = render({ repo: "withastro/astro" });
        const second = render({ repo: "withastro/astro" });
        const other = render({ repo: "LyraVoid/Shirone" });

        expect(first.tagName).toBe("a");
        expect(first.properties.id).toMatch(/^GC[0-9a-z]+-card$/);
        expect(second.properties.id).toBe(first.properties.id);
        expect(other.properties.id).not.toBe(first.properties.id);
    });

    it("Valid repo from label child text", () => {
        const first = render({}, [{ type: "text", value: "owner/repo" }]);
        const second = render({}, [{ type: "text", value: "owner/repo" }]);

        expect(first.tagName).toBe("a");
        expect(first.properties.id).toMatch(/^GC[0-9a-z]+-card$/);
        expect(second.properties.id).toBe(first.properties.id);
    });

    it.each([
        "noslash",
        "a/b/c",
        "javascript:alert(1)/x",
        "owner/ repo",
        "owner/repo<script>",
        "owner/repo?x=1",
    ])("Invalid repo %j returns hidden placeholder without api.github.com", (repo) => {
        const node = render({ repo });

        expect(node.tagName).toBe("div");
        const classes = Array.isArray(node.properties.className)
            ? node.properties.className
            : String(node.properties.class ?? "").split(/\s+/);
        expect(classes).toContain("hidden");
        expect(JSON.stringify(node)).not.toContain("api.github.com");
    });
});
