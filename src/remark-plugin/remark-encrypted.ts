/**
 * remark-encrypted — marks:::encrypted[hint] container directives as encrypted containers,
 * for handling by EncryptedComponent in the rehype phase.
 *
 * New syntax (unified to:::[] system):
 * :::encrypted[My Birthday]
 * Markdown content to encrypt...
 * :::
 *
 * Legacy syntax compatibility:
 * :::encrypted{password="secret" hint="My Birthday"}
 * Markdown content to encrypt...
 * :::
 *
 * Password priority: explicit {password="x"} attribute > environment variable ENCRYPTION_PASSWORD (build errors if both missing)
 */
import { h as _h } from "hastscript";
import { remove } from "unist-util-remove";
import { visit } from "unist-util-visit";

// Deferred env var read (must wait for.env to load before reading)
function resolveDefaultPassword(): string {
    return (typeof process !== "undefined" && process.env?.ENCRYPTION_PASSWORD) || "";
}

function h(el: any, attrs: any = {}, children: any = []) {
    const { tagName, properties }: any = _h(el, attrs);
    if (properties.className && Array.isArray(properties.className)) {
        properties.class = properties.className.join(" ");
        delete properties.className;
    }
    return {
        type: "paragraph",
        data: { hName: tagName, hProperties: properties },
        children,
    };
}

export function remarkEncrypted() {
    return (tree: any) => {
        visit(tree, (node, index, parent) => {
            if (
                !parent ||
                index === undefined ||
                node.type !== "containerDirective" ||
                node.name !== "encrypted"
            ) {
                return;
            }

            let password: string | null = null;
            let hint = "";

            // Attribute syntax:::encrypted{password="..." hint="..."}
            // remark-directive stores {} key-values in node.attributes; [label] text goes to directiveLabel child.
            const attrs = node.attributes as Record<string, unknown> | undefined;
            if (attrs) {
                if (typeof attrs.password === "string" && attrs.password) {
                    password = attrs.password;
                }
                if (typeof attrs.hint === "string" && attrs.hint) hint = attrs.hint;
            }

            // Extract label and/or attributes from directive
            remove(node, (child) => {
                if (child.data && "directiveLabel" in child.data && child.data.directiveLabel) {
                    if (
                        "children" in child &&
                        Array.isArray(child.children) &&
                        child.children[0] &&
                        "value" in child.children[0]
                    ) {
                        const raw = child.children[0].value || "";

                        // Try old-style attributes: {password="xxx" hint="yyy"}
                        const pwMatch = raw.match(/password="([^"]*)"/);
                        const hintMatch = raw.match(/hint="([^"]*)"/);

                        if (pwMatch || hintMatch) {
                            // Old syntax: parse key="val" pairs
                            if (!password && pwMatch) password = pwMatch[1];
                            if (!hint && hintMatch) hint = hintMatch[1];
                        } else {
                            // New syntax: entire label text is the hint
                            if (!hint) hint = raw.trim();
                        }
                    }
                    return true;
                }
                return false;
            });

            // Falls back to site default password when no explicit password; build errors if both missing
            if (!password) password = resolveDefaultPassword();
            if (!password) {
                throw new Error(
                    '[remark-encrypted]:::encrypted content present but no password provided: set ENCRYPTION_PASSWORD env var, or use {password="..."} in directive',
                );
            }

            const wrapper = h(
                "div",
                {
                    class: `encrypted-container-wrapper`,
                    "data-password": password,
                    "data-hint": hint,
                },
                node.children,
            );

            parent.children[index] = wrapper;
        });
    };
}
