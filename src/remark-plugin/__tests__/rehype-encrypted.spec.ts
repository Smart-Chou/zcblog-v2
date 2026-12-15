/**
 * rehype-encrypted 的匹配与加密行为。
 *
 * 回归背景：remark 阶段的 `h()` 把 class 写成字符串（`properties.class`），
 * 而 rehype 阶段曾只读 `properties.className`（数组），两边键名不一致导致
 * 匹配永远失败——加密静默跳过，**明文正文与密码一起进了产物**。
 * 这个测试锁住那个行为，谁改回去都会红。
 */
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { articleIdentifier, rehypeEncrypted } from "../rehype-encrypted";

const ARTICLE_PATH = "src/content/article/blog-as-a-product.md";

/** 构造 remark 阶段实际产出的节点形态：properties 里是 `class` 字符串。 */
function treeWithWrapper(password: string, innerText = "机密内容") {
    return {
        type: "root",
        children: [
            {
                type: "element",
                tagName: "div",
                properties: {
                    class: "encrypted-container-wrapper",
                    "data-password": password,
                    "data-hint": "提示",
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

/** 模拟 Astro content layer：rehype 阶段一定带 vfile，路径是构建机绝对路径。 */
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

    it("properties.class 是字符串时也能匹配（回归：曾只认 className）", () => {
        const tree: any = treeWithWrapper("pw");
        run(tree);
        const blocks = findAll(tree, (n) => n.properties?.["data-encrypted"] !== undefined);
        expect(blocks.length).toBe(1);
    });

    it("className 是数组时同样能匹配", () => {
        const tree: any = treeWithWrapper("pw");
        const wrapper = tree.children[0];
        wrapper.properties = {
            className: ["encrypted-container-wrapper"],
            "data-password": "pw",
            "data-hint": "提示",
        };
        wrapper.children[0].children = [{ ...wrapper.children[0].children[0] }];
        run(tree);
        const blocks = findAll(tree, (n) => n.properties?.["data-encrypted"] !== undefined);
        expect(blocks.length).toBe(1);
    });

    it("加密后明文必须从树里消失", () => {
        const secret = "不该出现在产物里的正文";
        const tree: any = treeWithWrapper("pw", secret);
        run(tree);
        const json = JSON.stringify(tree);
        expect(json).not.toContain(secret);
    });

    it("加密后产物不含明文密码", () => {
        const pw = "my-secret-password";
        const tree: any = treeWithWrapper(pw);
        run(tree);
        const json = JSON.stringify(tree);
        expect(json).not.toContain(pw);
        expect(json).not.toContain("data-password");
    });

    it("data-version 由加密端决定，当前为 2", () => {
        const tree: any = treeWithWrapper("pw");
        run(tree);
        const block = findAll(tree, (n) => n.properties?.["data-encrypted"] !== undefined)[0];
        expect(String(block.properties["data-version"])).toBe("2");
    });

    it("未提供密码且无环境变量时抛错，不能产出未加密内容", () => {
        delete process.env.ENCRYPTION_PASSWORD;
        const tree: any = treeWithWrapper("");
        expect(() => run(tree)).toThrow();
    });

    it("没有 vfile.path 时不产出全站同值 AAD，直接抛错", () => {
        const tree: any = treeWithWrapper("pw");
        expect(() => rehypeEncrypted()(tree, {} as never)).toThrow(/vfile\.path/);
    });

    it("data-slug 是相对内容根的文章标识，不含构建机绝对路径", () => {
        const tree: any = treeWithWrapper("pw");
        run(tree);
        const block = findAll(tree, (n) => n.properties?.["data-encrypted"] !== undefined)[0];
        expect(block.properties["data-slug"]).toBe("blog-as-a-product");

        const json = JSON.stringify(tree) + JSON.stringify(block.properties);
        expect(json).not.toContain(homedir());
        expect(json).not.toContain(process.cwd());
    });

    it("缓存键与文章无关，AAD 仍按文章级 slug", () => {
        const scripts = ["src/content/article/a.md", "src/content/article/b.md"].map((p) => {
            const tree: any = treeWithWrapper("same-pw");
            run(tree, `${process.cwd()}/${p}`);
            return findAll(tree, (n) => n.type === "raw" && String(n.value).includes("cacheGet"))
                .map((n) => String(n.value))
                .join("\n");
        });

        // 缓存的是全站共用的口令，键不能跟着 slug 走，否则用户逐篇重输
        const keys = scripts.map((script) => script.match(/var ck=[^;]+;/)?.[0]);
        expect(keys).toEqual(['var ck="pw:"+location.host;', 'var ck="pw:"+location.host;']);
        // 解密仍绑定文章
        for (const script of scripts) {
            expect(script).toContain("gp.additionalData=enc.encode(s)");
        }
    });

    it("同一密码、不同文章产出不同的 data-slug（密文不能跨文章搬运）", () => {
        const slugs = ["src/content/article/a.md", "src/content/article/b.md"].map((p) => {
            const tree: any = treeWithWrapper("same-pw");
            run(tree, `${process.cwd()}/${p}`);
            const block = findAll(tree, (n) => n.properties?.["data-encrypted"] !== undefined)[0];
            return block.properties["data-slug"];
        });

        expect(slugs).toEqual(["a", "b"]);
        expect(new Set(slugs).size).toBe(2);
    });

    it("产物不含密码哈希前缀（旧 AAD 泄露的正是这个值）", () => {
        const pw = "pw-for-hash-check";
        const tree: any = treeWithWrapper(pw);
        run(tree);
        const json = JSON.stringify(tree);
        const hash = createHash("sha256").update(pw).digest("hex");

        expect(json).not.toContain(hash.slice(0, 8));
        expect(json).not.toContain("ctx-");
    });

    it("articleIdentifier 统一正斜杠并去掉扩展名", () => {
        const root = "/repo/src/content/article";
        expect(articleIdentifier(`${root}/nested/post.mdx`, root)).toBe("nested/post");
        expect(articleIdentifier(`${root}/plain.md`, root)).toBe("plain");
    });

    it("articleIdentifier 对内容根之外的文件退回仓库相对路径，绝不返回绝对路径", () => {
        const cwd = process.cwd();
        const id = articleIdentifier(`${cwd}/src/content/pages/about.md`);
        expect(id).toBe("src/content/pages/about");
        expect(id.startsWith("/")).toBe(false);
    });

    it("普通节点不受影响", () => {
        const tree: any = {
            type: "root",
            children: [
                {
                    type: "element",
                    tagName: "p",
                    properties: {},
                    children: [{ type: "text", value: "普通" }],
                },
            ],
        };
        const before = JSON.stringify(tree);
        run(tree);
        expect(JSON.stringify(tree)).toBe(before);
    });
});
