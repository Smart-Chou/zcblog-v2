const FRONTMATTER_FENCE = /^---[ \t]*\r?$/;
const DRAFT_LINE = /^draft:[ \t]*true(?:[ \t]+#.*)?[ \t]*\r?$/i;

/**
 * 解析 Markdown 的 frontmatter 块（只认文件开头的 `---` 分隔块）。
 * 返回块内各行；没有完整 frontmatter 时返回 null。
 */
export function frontmatterLines(text) {
    const lines = text.replace(/^\uFEFF/, "").split("\n");
    if (lines.length < 2 || !FRONTMATTER_FENCE.test(lines[0])) return null;
    for (let i = 1; i < lines.length; i++) {
        if (FRONTMATTER_FENCE.test(lines[i])) return lines.slice(1, i);
    }
    return null;
}

/**
 * 判断文章是否为草稿：只在 frontmatter 内匹配 `draft: true`，
 * 允许 CRLF 与行尾注释，正文代码块里的同名行不算。
 */
export function isDraftMarkdown(text) {
    const lines = frontmatterLines(text);
    return lines !== null && lines.some((line) => DRAFT_LINE.test(line));
}
