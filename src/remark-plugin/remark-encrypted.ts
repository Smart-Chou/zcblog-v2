/**
 * remark-encrypted — 将 :::encrypted[提示] 容器指令标记为加密容器，
 * 供 rehype 阶段的 EncryptedComponent 处理。
 *
 * 新语法 (统一到 :::[] 体系):
 * :::encrypted[我的生日]
 * 要加密的 Markdown 内容...
 * :::
 *
 * 兼容旧语法:
 * :::encrypted{password="secret" hint="我的生日"}
 * 要加密的 Markdown 内容...
 * :::
 *
 * 密码优先级: 显式 {password="x"} 属性 > 环境变量 ENCRYPTION_PASSWORD（两者都缺失时构建报错）
 */
import { h as _h } from "hastscript";
import { remove } from "unist-util-remove";
import { visit } from "unist-util-visit";

// 延迟读取环境变量（须等 .env 加载完成后再取值）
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

            // 属性语法 :::encrypted{password="..." hint="..."}
            // remark-directive 把 {} 键值存在 node.attributes，[label] 文本才走 directiveLabel child。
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

            // 无显式密码时回退到站点默认密码；两者都缺失则构建报错
            if (!password) password = resolveDefaultPassword();
            if (!password) {
                throw new Error(
                    '[remark-encrypted] 存在 :::encrypted 加密内容但未提供密码：请设置 ENCRYPTION_PASSWORD 环境变量，或在指令中使用 {password="..."}',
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
