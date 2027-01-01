/**
 * rehype-encrypted matching and encryption behavior.
 *
 * Regression context: remark stage `h()` writes class as string (`properties.class`),
 * while rehype stage only read `properties.className` (array), key name mismatch caused
 * match to always fail — encryption silently skipped, **plaintext body and password both went into artifact**.
 * This test locks that behavior; any revert will turn red.
 */
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { articleIdentifier, rehypeEncrypted } from "../rehype-encrypted";

const ARTICLE_PATH = "src/content/article/blog-as-a-product.md";

/** Construct node shape actually produced by remark stage: properties contains `class` string. */
function treeWithWrapper(password: string, innerText = "Confidential content") {
    return {
        type: "root",
        children: [
            {
                type: "element",
                tagName: "div",
                properties: {
                    class: "encrypted-container-wrapper",
                    "data-password": password,
                    "data-hint": "Hint",
                },
                children: [
                    {
                        type: "element",
                        tagName: "p",
                        properties: {},
                        children: [{ type: "text", value: innerText }],
                    },
                ],
            },
        ],
    };
}

function findAll(node: any, pred: (n: any) => boolean, out: any[] = []): any[] {
    if (pred(node)) out.push(node);
    for (const c of node.children || []) findAll(c, pred, out);
    return out;
}

/** Simulate Astro content layer: rehype stage always has vfile, path is CI absolute path. */
function run(tree: any, filePath = `${process.cwd()}/${ARTICLE_PATH}`) {
    rehypeEncrypted()(tree, { path: filePath });
}

describe("rehype-encrypted", () => {
    const original = process.env.ENCRYPTION_PASSWORD;
    beforeEach(() => {
        process.env.ENCRYPTION_PASSWORD = "env-password";
    });
    afterEach(() => {
        if (original === undefined) delete process.env.ENCRYPTION_PASSWORD;
        else process.env.ENCRYPTION_PASSWORD = original;
    });

    it("properties.class matches when string (regression: previously only className)", () => {
        const tree: any = treeWithWrapper("pw");
        run(tree);
        const blocks = findAll(tree, (n) => n.properties?.["data-encrypted"] !== undefined);
        expect(blocks.length).toBe(1);
    });

    it("className matches when array", () => {
        const tree: any = treeWithWrapper("pw");
        const wrapper = tree.children[0];
        wrapper.properties = {
            className: ["encrypted-container-wrapper"],
            "data-password": "pw",
            "data-hint": "Hint",
        };
        wrapper.children[0].children = [{ ...wrapper.children[0].children[0] }];
        run(tree);
        const blocks = findAll(tree, (n) => n.properties?.["data-encrypted"] !== undefined);
        expect(blocks.length).toBe(1);
    });

    it("Plaintext must disappear from tree after encryption", () => {
        const secret = "Body that must not appear in the artifact";
        const tree: any = treeWithWrapper("pw", secret);
        run(tree);
        const json = JSON.stringify(tree);
        expect(json).not.toContain(secret);
    });

    it("Encrypted artifact contains no plaintext password", () => {
        const pw = "my-secret-password";
        const tree: any = treeWithWrapper(pw);
        run(tree);
        const json = JSON.stringify(tree);
        expect(json).not.toContain(pw);
        expect(json).not.toContain("data-password");
    });

    it("data-version set by encryptor, currently 2", () => {
        const tree: any = treeWithWrapper("pw");
        run(tree);
        const block = findAll(tree, (n) => n.properties?.["data-encrypted"] !== undefined)[0];
        expect(String(block.properties["data-version"])).toBe("2");
    });

    it("Throws when no password and no env var; must not emit unencrypted content", () => {
        delete process.env.ENCRYPTION_PASSWORD;
        const tree: any = treeWithWrapper("");
        expect(() => run(tree)).toThrow();
    });

    it("Throws when vfile.path missing; no site-wide AAD fallback", () => {
        const tree: any = treeWithWrapper("pw");
        expect(() => rehypeEncrypted()(tree, {} as never)).toThrow(/vfile\.path/);
    });

    it("data-slug is article identifier relative to content root, no build-machine absolute paths", () => {
        const tree: any = treeWithWrapper("pw");
        run(tree);
        const block = findAll(tree, (n) => n.properties?.["data-encrypted"] !== undefined)[0];
        expect(block.properties["data-slug"]).toBe("blog-as-a-product");

        const json = JSON.stringify(tree) + JSON.stringify(block.properties);
        expect(json).not.toContain(homedir());
        expect(json).not.toContain(process.cwd());
    });

    it("Cache key unrelated to article; AAD still uses article-level slug", () => {
        const scripts = ["src/content/article/a.md", "src/content/article/b.md"].map((p) => {
            const tree: any = treeWithWrapper("same-pw");
            run(tree, `${process.cwd()}/${p}`);
            return findAll(tree, (n) => n.type === "raw" && String(n.value).includes("cacheGet"))
                .map((n) => String(n.value))
                .join("\n");
        });

        // Cached password is site-wide, key must not follow slug, otherwise users re-enter per post
        const keys = scripts.map((script) => script.match(/var ck=[^;]+;/)?.[0]);
        expect(keys).toEqual(['var ck="pw:"+location.host;', 'var ck="pw:"+location.host;']);
        // Decryption still bound to post
        for (const script of scripts) {
            expect(script).toContain("gp.additionalData=enc.encode(s)");
        }
    });

    it("Same password, different articles produce different data-slug (ciphertext not portable across articles)", () => {
        const slugs = ["src/content/article/a.md", "src/content/article/b.md"].map((p) => {
            const tree: any = treeWithWrapper("same-pw");
            run(tree, `${process.cwd()}/${p}`);
            const block = findAll(tree, (n) => n.properties?.["data-encrypted"] !== undefined)[0];
            return block.properties["data-slug"];
        });

        expect(slugs).toEqual(["a", "b"]);
        expect(new Set(slugs).size).toBe(2);
    });

    it("Artifact contains no password hash prefix (old AAD leaked exactly this value)", () => {
        const pw = "pw-for-hash-check";
        const tree: any = treeWithWrapper(pw);
        run(tree);
        const json = JSON.stringify(tree);
        const hash = createHash("sha256").update(pw).digest("hex");

        expect(json).not.toContain(hash.slice(0, 8));
        expect(json).not.toContain("ctx-");
    });

    it("articleIdentifier normalizes to forward slashes and strips extension", () => {
        const root = "/repo/src/content/article";
        expect(articleIdentifier(`${root}/nested/post.mdx`, root)).toBe("nested/post");
        expect(articleIdentifier(`${root}/plain.md`, root)).toBe("plain");
    });

    it("articleIdentifier falls back to repo-relative path for files outside content root, never returns absolute path", () => {
        const cwd = process.cwd();
        const id = articleIdentifier(`${cwd}/src/content/pages/about.md`);
        expect(id).toBe("src/content/pages/about");
        expect(id.startsWith("/")).toBe(false);
    });

    it("Deterministic block ids: ec-1, ec-2 per tree, stable across builds", () => {
        const buildTree = () => {
            const first = treeWithWrapper("pw", "First secret");
            const second = treeWithWrapper("pw", "Second secret");
            return { type: "root", children: [first.children[0], second.children[0]] };
        };
        const collectIds = () => {
            const tree: any = buildTree();
            run(tree);
            return findAll(
                tree,
                (n) =>
                    typeof n.properties?.id === "string" &&
                    n.properties.id.startsWith("encrypted-container-"),
            ).map((n) => n.properties.id);
        };

        const firstIds = collectIds();
        expect(firstIds).toEqual(["encrypted-container-ec-1", "encrypted-container-ec-2"]);
        expect(collectIds()).toEqual(firstIds);
    });

    it("Regular nodes unaffected", () => {
        const tree: any = {
            type: "root",
            children: [
                {
                    type: "element",
                    tagName: "p",
                    properties: {},
                    children: [{ type: "text", value: "Regular" }],
                },
            ],
        };
        const before = JSON.stringify(tree);
        run(tree);
        expect(JSON.stringify(tree)).toBe(before);
    });
});
