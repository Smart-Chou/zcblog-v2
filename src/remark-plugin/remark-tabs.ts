/**
 * Remark Tabs plugin
 *
 * Converts `:::tabs` containers into interactive tab components.
 *
 * Syntax:
 * ```md
 * :::tabs
 * @tab:Tab One
 * Content of Tab One
 *
 * @tab:Tab Two
 * Content of Tab Two
 * :::
 * ```
 */
import { h as _h } from "hastscript";
import { visit } from "unist-util-visit";

function h(el: any, attrs: any = {}, children: any[] = []) {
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

function splitByTabs(children: any) {
    const tabs = [];
    let currentTitle = "";
    let currentChildren = [];
    let hasAnyTab = false;

    for (const child of children) {
        const tabMarker = extractTabMarker(child);
        if (tabMarker !== null) {
            hasAnyTab = true;
            if (currentTitle || currentChildren.length > 0) {
                tabs.push({
                    title: currentTitle || `Tab ${tabs.length + 1}`,
                    children: currentChildren,
                });
            }
            currentTitle = tabMarker;
            currentChildren = [];
        } else {
            currentChildren.push(child);
        }
    }

    if (!hasAnyTab) return null;

    tabs.push({
        title: currentTitle || `Tab ${tabs.length + 1}`,
        children: currentChildren,
    });

    return tabs;
}

function extractTabMarker(node: any) {
    if (node.type === "paragraph" && node.children) {
        for (const child of node.children) {
            if (child.type === "text") {
                const text = child.value || "";
                const match = text.match(/^@tab:(.+)/);
                if (match) return match[1].trim();
            }
        }
    }
    return null;
}

function isConsumedTabMarker(node: any) {
    if (node.type !== "paragraph" || !node.children || node.children.length !== 1) {
        return false;
    }
    const child = node.children[0];
    if (child.type === "text" && child.value.trim().match(/^@tab:.+/)) {
        return true;
    }
    return false;
}

function normalizeTabParagraph(node: any): any[] {
    if (node.type !== "paragraph" || !Array.isArray(node.children)) return [node];

    const children = node.children;
    const hasTabDirective = children.some(
        (child: any, i: number) =>
            child.type === "textDirective" &&
            i > 0 &&
            children[i - 1].type === "text" &&
            /(?:^|\n)@tab$/.test(children[i - 1].value),
    );
    const hasTabText = children.some(
        (child: any) => child.type === "text" && /(?:^|\n)@tab:/.test(child.value),
    );
    if (!hasTabDirective && !hasTabText) return [node];

    const merged: any[] = [];
    for (const child of children) {
        let piece = child;
        if (child.type === "textDirective") {
            const prev = merged[merged.length - 1];
            if (prev && prev.type === "text" && /(?:^|\n)@tab$/.test(prev.value)) {
                piece = { type: "text", value: `:${child.name}` };
            }
        }
        if (
            piece.type === "text" &&
            merged.length > 0 &&
            merged[merged.length - 1].type === "text"
        ) {
            merged[merged.length - 1] = {
                ...merged[merged.length - 1],
                value: merged[merged.length - 1].value + piece.value,
            };
        } else {
            merged.push(piece);
        }
    }

    const lines: any[][] = [[]];
    for (const n of merged) {
        if (n.type !== "text") {
            lines[lines.length - 1].push(n);
            continue;
        }
        const parts = n.value.split("\n");
        for (let i = 0; i < parts.length; i++) {
            if (i > 0) lines.push([]);
            if (parts[i].length > 0) {
                lines[lines.length - 1].push({ type: "text", value: parts[i] });
            }
        }
    }

    const out: any[] = [];
    let contentLines: any[][] = [];
    const flushContent = () => {
        if (contentLines.length === 0) return;
        const contentChildren: any[] = [];
        contentLines.forEach((line, i) => {
            if (i > 0) contentChildren.push({ type: "text", value: "\n" });
            contentChildren.push(...line);
        });
        out.push({ type: "paragraph", children: contentChildren });
        contentLines = [];
    };

    for (const line of lines) {
        if (line.length === 0) continue;
        const first = line[0];
        const match = first.type === "text" ? first.value.match(/^@tab:(.+)/) : null;
        if (match) {
            flushContent();
            out.push({
                type: "paragraph",
                children: [{ type: "text", value: `@tab:${match[1]}` }],
            });
            if (line.length > 1) contentLines.push(line.slice(1));
        } else {
            contentLines.push(line);
        }
    }
    flushContent();
    return out;
}

let tabCounter = 0;

export function remarkTabs() {
    return (tree: any) => {
        visit(tree, "containerDirective", (node, index, parent) => {
            if (!parent || index === undefined || node.name !== "tabs") return;

            const tabs = splitByTabs(node.children.flatMap(normalizeTabParagraph));
            if (!tabs || tabs.length === 0) return;

            tabCounter++;
            const tabId = `tabs-${tabCounter}`;

            const navButtons = tabs.map((tab, i) => {
                const isActive = i === 0;
                return h(
                    "button",
                    {
                        class: `tabs-nav-btn${isActive ? " active" : ""}`,
                        id: `${tabId}-tab-${i}`,
                        "data-tabs-target": tabId,
                        "data-tabs-index": String(i),
                        type: "button",
                        role: "tab",
                        "aria-selected": isActive ? "true" : "false",
                        "aria-controls": `${tabId}-panel-${i}`,
                        tabindex: isActive ? 0 : -1,
                    },
                    [{ type: "text", value: tab.title }],
                );
            });

            const panels = tabs.map((tab, i) => {
                const isActive = i === 0;
                const filtered = tab.children.filter((child) => !isConsumedTabMarker(child));
                return h(
                    "div",
                    {
                        class: `tabs-panel${isActive ? " active" : ""}`,
                        id: `${tabId}-panel-${i}`,
                        role: "tabpanel",
                        "aria-labelledby": `${tabId}-tab-${i}`,
                        hidden: isActive ? undefined : "true",
                    },
                    filtered,
                );
            });

            parent.children[index] = h("div", { class: "tabs-container", "data-tabs-id": tabId }, [
                h(
                    "div",
                    { class: "tabs-nav", role: "tablist", "aria-orientation": "horizontal" },
                    navButtons,
                ),
                h("div", { class: "tabs-panels" }, panels),
            ]);
        });
    };
}
