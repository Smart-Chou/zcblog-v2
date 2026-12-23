/**
 * rich() — renders lightweight markup in document data to safe HTML (M1-6).
 *
 * Conventions (consistent with DESIGN.md):
 *  `code` → <code class="tok"> (content inside backticks preserved verbatim, token names no longer parsed)
 *  bare token → <code class="tok"> (token names outside backticks auto-styled as code)
 *  other → HTML-escaped and output as-is
 *
 * Only for this repo's own JSON data, no user input; still escape first then wrap tags,
 * to prevent `<button>`-like strings in data from being parsed as tags.
 */

const TOKEN_RE = /(--[a-z][a-z0-9-]*)/g;

export function escapeHtml(value: string): string {
    return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function rich(value: string): string {
    // After split, odd indices = content inside backticks
    return value
        .split("`")
        .map((part, index) => {
            if (index % 2 === 1) return `<code class="tok">${escapeHtml(part)}</code>`;
            return escapeHtml(part).replace(TOKEN_RE, '<code class="tok">$1</code>');
        })
        .join("");
}
