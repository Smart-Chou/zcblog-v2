import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { remarkEncrypted } from "../remark-encrypted.ts";

function encryptedTree(attributes: Record<string, string>, label?: string) {
    const children: any[] = [];
    if (label !== undefined) {
        children.push({
            type: "paragraph",
            data: { directiveLabel: true },
            children: [{ type: "text", value: label }],
        });
    }
    children.push({ type: "paragraph", children: [{ type: "text", value: "机密内容" }] });

    return {
        type: "root",
        children: [
            {
                type: "containerDirective",
                name: "encrypted",
                attributes,
                children,
            },
        ],
    };
}

/** hProperties 里 data-* 会被 hastscript 转成驼峰（dataPassword），两种键都读。 */
function dataProp(props: Record<string, unknown>, name: string): unknown {
    const camel = name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    return props[name] ?? props[camel];
}

describe("remarkEncrypted", () => {
    const plugin = remarkEncrypted();
    const original = process.env.ENCRYPTION_PASSWORD;

    beforeEach(() => {
        delete process.env.ENCRYPTION_PASSWORD;
    });
    afterEach(() => {
        if (original === undefined) delete process.env.ENCRYPTION_PASSWORD;
        else process.env.ENCRYPTION_PASSWORD = original;
    });

    it("读取 node.attributes 的 password / hint", () => {
        const tree: any = encryptedTree({ password: "attr-pw", hint: "attr-hint" });
        plugin(tree);

        const wrapper = tree.children[0];
        expect(wrapper.data.hName).toBe("div");
        expect(dataProp(wrapper.data.hProperties, "data-password")).toBe("attr-pw");
        expect(dataProp(wrapper.data.hProperties, "data-hint")).toBe("attr-hint");
    });

    it("属性密码优先于 ENCRYPTION_PASSWORD", () => {
        process.env.ENCRYPTION_PASSWORD = "env-pw";
        const tree: any = encryptedTree({ password: "attr-pw" });
        plugin(tree);

        expect(dataProp(tree.children[0].data.hProperties, "data-password")).toBe("attr-pw");
    });

    it("只有 label 时 hint 取 label、password 回退环境变量", () => {
        process.env.ENCRYPTION_PASSWORD = "env-pw";
        const tree: any = encryptedTree({}, "我的生日");
        plugin(tree);

        const props = tree.children[0].data.hProperties;
        expect(dataProp(props, "data-password")).toBe("env-pw");
        expect(dataProp(props, "data-hint")).toBe("我的生日");
    });

    it("label 不覆盖已有属性值", () => {
        const tree: any = encryptedTree(
            { password: "attr-pw", hint: "attr-hint" },
            '{password="label-pw" hint="label-hint"}',
        );
        plugin(tree);

        const props = tree.children[0].data.hProperties;
        expect(dataProp(props, "data-password")).toBe("attr-pw");
        expect(dataProp(props, "data-hint")).toBe("attr-hint");
    });

    it("旧式 label 属性串仍可用", () => {
        const tree: any = encryptedTree({}, '{password="label-pw" hint="label-hint"}');
        plugin(tree);

        const props = tree.children[0].data.hProperties;
        expect(dataProp(props, "data-password")).toBe("label-pw");
        expect(dataProp(props, "data-hint")).toBe("label-hint");
    });

    it("无密码且无环境变量时抛错", () => {
        const tree: any = encryptedTree({});
        expect(() => plugin(tree)).toThrow();
    });
});
