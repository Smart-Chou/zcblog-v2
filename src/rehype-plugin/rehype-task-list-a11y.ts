/**
 * rehype-task-list-a11y —— 给 Markdown 任务列表的 checkbox 补可访问名（M2-13b）。
 *
 * GFM（remark-gfm）把 `- [ ] 文本` 渲染成：
 *   <li class="task-list-item"><input type="checkbox" disabled> 文本…</li>
 * 这个 input 既没有 <label> 也没有 aria-label，读屏只会念「复选框」而不说是哪一项，
 * axe `label` 规则判 critical（1 篇文章 × 8 个节点）。
 *
 * 这里只在 AST 上补一个 aria-label = 该列表项的文本（压空白 + 截断），
 * 不改结构、不改样式、不改 checked/disabled 状态，也不影响任何构建产物里的视觉。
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

/** 读屏念完整段长文本没有意义，取前 80 个字符足够识别「哪一项」。 */
const MAX_LABEL_LENGTH = 80;
/**
 * 列表项没有任何文本（例如只有图片）时的兜底名。
 * rehype 阶段拿不到 frontmatter.lang：先写 zh 兜底，再由内联脚本按
 * `<html lang>` 改为 zh/en；其余模板语言与 `contentLocaleOf()` 一样回退 zh。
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

/** 收集节点下的纯文本；块级边界补空格，避免「上一段下一段」粘成一个词。 */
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

/** Astro `markdown.processor` 的 rehype 插件（unified attacher）。 */
export function rehypeTaskListA11y() {
    return (tree: HastNode): void => {
        if (!walk(tree)) return;
        tree.children = tree.children ?? [];
        tree.children.push({ type: "raw", value: `<script>${FALLBACK_SCRIPT}</script>` });
    };
}
