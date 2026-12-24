/**
 * rehype-task-list-a11y — add accessible name to Markdown task list checkboxes (M2-13b).
 *
 * GFM (remark-gfm) renders `- [ ] text` as:
 *  <li class="task-list-item"><input type="checkbox" disabled> text...</li>
 * This input has neither <label> nor aria-label, screen reader only says "checkbox" without telling which item,
 * axe `label` rule flags critical (1 article × 8 nodes).
 *
 * Here we only add an aria-label = list item text (collapse whitespace + truncate) on the AST,
 * no structure change, no style change, no checked/disabled state change, and no visual impact in any build artifact.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

interface HastNode {
    type: string;
    tagName?: string;
    value?: string;
    properties?: Record<string, unknown>;
    children?: HastNode[];
}

/** Reading full long text pointless, first 80 chars enough to identify "which item". */
const MAX_LABEL_LENGTH = 80;
/**
 * Fallback name when list item has no text (e.g. only image).
 * rehype phase can't get frontmatter.lang: write zh fallback first, then inline script switches
 * `<html lang>` to zh/en; other template languages same fallback to zh as `contentLocaleOf()`.
 */
function readTaskListFallback(locale: "zh" | "en"): string {
    const file = join(process.cwd(), "src/data/i18n", `${locale}.json`);
    return JSON.parse(readFileSync(file, "utf8")).plugin.taskListFallback as string;
}

const FALLBACK_LABEL = readTaskListFallback("zh");
const FALLBACK_SCRIPT = `(function(){var l=(document.documentElement.lang||"").toLowerCase();var v=l.indexOf("en")===0?${JSON.stringify(readTaskListFallback("en")).replace(/</g, "\\u003c")}:${JSON.stringify(FALLBACK_LABEL).replace(/</g, "\\u003c")};var n=document.querySelectorAll("[data-task-list-fallback]");for(var i=0;i<n.length;i++)n[i].setAttribute("aria-label",v)})();`;

function classNames(node: HastNode): string[] {
    const raw = node.properties?.className;
    if (Array.isArray(raw)) return raw.map(String);
    if (typeof raw === "string") return raw.split(/\s+/).filter(Boolean);
    return [];
}

/** Collect plain text under node; add space at block boundaries to avoid "prev para next para" merging into one word. */
function textOf(node: HastNode, out: string[] = []): string[] {
    if (node.type === "text") {
        if (node.value) out.push(node.value);
        return out;
    }
    if (node.tagName === "br") {
        out.push(" ");
        return out;
    }
    for (const child of node.children ?? []) textOf(child, out);
    return out;
}

function labelOf(item: HastNode): { value: string; fallback: boolean } {
    const text = textOf(item)
        .join("")
        .replace(/[\s\u00a0]+/g, " ")
        .trim();
    if (!text) return { value: FALLBACK_LABEL, fallback: true };
    return {
        value: text.length > MAX_LABEL_LENGTH ? `${text.slice(0, MAX_LABEL_LENGTH - 1)}…` : text,
        fallback: false,
    };
}

function findCheckbox(node: HastNode): HastNode | undefined {
    for (const child of node.children ?? []) {
        if (
            child.type === "element" &&
            child.tagName === "input" &&
            String(child.properties?.type) === "checkbox"
        )
            return child;
        const nested = findCheckbox(child);
        if (nested) return nested;
    }
    return undefined;
}

function walk(node: HastNode): boolean {
    let hasFallback = false;
    if (
        node.type === "element" &&
        node.tagName === "li" &&
        classNames(node).includes("task-list-item")
    ) {
        const input = findCheckbox(node);
        const props = input?.properties;
        if (input && props && !props["aria-label"] && !props["aria-labelledby"]) {
            const label = labelOf(node);
            input.properties = {
                ...props,
                "aria-label": label.value,
                ...(label.fallback ? { "data-task-list-fallback": "" } : {}),
            };
            hasFallback ||= label.fallback;
        }
    }
    for (const child of node.children ?? []) hasFallback = walk(child) || hasFallback;
    return hasFallback;
}

/** Astro `markdown.processor` rehype plugin (unified attacher). */
export function rehypeTaskListA11y() {
    return (tree: HastNode): void => {
        if (!walk(tree)) return;
        tree.children = tree.children ?? [];
        tree.children.push({ type: "raw", value: `<script>${FALLBACK_SCRIPT}</script>` });
    };
}
