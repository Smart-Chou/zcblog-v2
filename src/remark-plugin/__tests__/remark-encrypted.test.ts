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
    children.push({
        type: "paragraph",
        children: [{ type: "text", value: "Confidential content" }],
    });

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

/** hProperties data-* converted to camelCase by hastscript (dataPassword), both keys read. */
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

    it("Read node.attributes password / hint", () => {
        const tree: any = encryptedTree({ password: "attr-pw", hint: "attr-hint" });
        plugin(tree);

        const wrapper = tree.children[0];
        expect(wrapper.data.hName).toBe("div");
        expect(dataProp(wrapper.data.hProperties, "data-password")).toBe("attr-pw");
        expect(dataProp(wrapper.data.hProperties, "data-hint")).toBe("attr-hint");
    });

    it("Attribute password takes precedence over ENCRYPTION_PASSWORD", () => {
        process.env.ENCRYPTION_PASSWORD = "env-pw";
        const tree: any = encryptedTree({ password: "attr-pw" });
        plugin(tree);

        expect(dataProp(tree.children[0].data.hProperties, "data-password")).toBe("attr-pw");
    });

    it("Only label present: hint uses label, password falls back to env var", () => {
        process.env.ENCRYPTION_PASSWORD = "env-pw";
        const tree: any = encryptedTree({}, "My birthday");
        plugin(tree);

        const props = tree.children[0].data.hProperties;
        expect(dataProp(props, "data-password")).toBe("env-pw");
        expect(dataProp(props, "data-hint")).toBe("My birthday");
    });

    it("Label does not override existing attribute values", () => {
        const tree: any = encryptedTree(
            { password: "attr-pw", hint: "attr-hint" },
            '{password="label-pw" hint="label-hint"}',
        );
        plugin(tree);

        const props = tree.children[0].data.hProperties;
        expect(dataProp(props, "data-password")).toBe("attr-pw");
        expect(dataProp(props, "data-hint")).toBe("attr-hint");
    });

    it("Legacy label attribute string still works", () => {
        const tree: any = encryptedTree({}, '{password="label-pw" hint="label-hint"}');
        plugin(tree);

        const props = tree.children[0].data.hProperties;
        expect(dataProp(props, "data-password")).toBe("label-pw");
        expect(dataProp(props, "data-hint")).toBe("label-hint");
    });

    it("Throws when no password and no env var", () => {
        const tree: any = encryptedTree({});
        expect(() => plugin(tree)).toThrow();
    });
});
