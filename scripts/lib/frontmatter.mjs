const FRONTMATTER_FENCE = /^---[ \t]*\r?$/;
const DRAFT_LINE = /^draft:[ \t]*true(?:[ \t]+#.*)?[ \t]*\r?$/i;

/**
 * Parse the Markdown frontmatter block (only recognizes the `---` delimiter block at the start of the file).
 * Return each line inside the block; return null when a complete frontmatter is absent.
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
 * Determine whether a post is a draft: match `draft: true` only inside frontmatter,
 * Allow CRLF and trailing comments; same-named lines inside body code blocks do not count.
 */
export function isDraftMarkdown(text) {
    const lines = frontmatterLines(text);
    return lines !== null && lines.some((line) => DRAFT_LINE.test(line));
}
