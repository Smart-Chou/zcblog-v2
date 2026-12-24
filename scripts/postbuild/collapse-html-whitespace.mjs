#!/usr/bin/env node
/**
 * Build wrap-up: HTML whitespace collapsing (M2-11a).
 *
 * ── Why it's needed ─────────────────────────────────────────────────────────────
 * `perf-budget.py`'s list bucket is 105 KB (raw bytes) for `archives/index.html`,
 * archives page grows linearly with posts; after this card (i18n switcher +4 languages) it's 106.1–106.3 KB, over the line.
 *
 * Measured conclusion (measure first, don't trust "indentation costs 5 KB" intuition):
 *  Astro defaults `compressHTML: true`; that kind of indentation in `>\n\s+<` **does not exist in the artifact at all**,
 *  so literally "collapse whitespace between tags" saves 0 bytes. Real redundancy is three other categories:
 *  ① HTML comments (e.g. `<!-- Global Meta -->`, ~800 B/page);
 *  ② Superfluous quotes on attribute values (`class="foo"` → `class=foo`, ~1.7 KB/page);
 *  ③ Astro scope markers `data-astro-cid-xxx="true"`'s `="true"`
 *  (scoped CSS uses `[data-astro-cid-xxx]` existence selector; value is meaningless).
 *
 * ── Safety boundary (each item maps to an assertion/test) ─────────────────────────────────────
 * 1. `script/style/pre/textarea/code` internals: **not a single byte touched**; block-by-block diff before/after,
 *  mismatch → exit 1, no write (machine guarantee that JSON-LD, inline script bytes unchanged).
 * 2. Only collapse **entirely whitespace** text nodes, and collapse them to a single space (rather than removing them)—
 *  This keeps word spacing unchanged even when inline elements are on both sides. Mixed text nodes are left untouched.
 * 3. Remove quotes only when the value contains only conservative characters + is not in a self-closing tag + does not end with /,
 *  to avoid `<img src=x/>` absorbing `/` into the value (a classic HTML5 unquoted attribute-value pitfall).
 * 4. Keep conditional comments (`<!--[if`, `<!--<`, `<!--!`); remove all other comments.
 * 5. Idempotence: a second run for the same artifact reports 0 bytes changed (in the build chain, integration and
 *  package.json each run once and must not conflict with each other).
 *
 *  Usage:
 *   node scripts/postbuild/collapse-html-whitespace.mjs [dist] [--dry-run] [--verbose]
 *   import { collapseDist } from "./collapse-html-whitespace.mjs";
 *   await collapseDist("dist", { logger });
 *
 * Elements whose internal bytes must be preserved verbatim (allowlist: only these elements' content copied as-is).
 */
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, relative } from "node:path";

/** Charset for attributes allowed to drop quotes: no spaces/quotes/backticks/angle brackets/equals/&. */
const PROTECTED_ELEMENTS = new Set(["script", "style", "pre", "textarea", "code"]);

/** Allowed unquoted attribute-value characters: no spaces/quotes/backticks/angle brackets/equals signs/&. */
const UNQUOTABLE = /^[A-Za-z0-9._:\/#?~+@!$%-]+$/;

/**
 * Quotes for these attributes **must be kept**: the repo has 5 checks that make string assertions on the artifact HTML,
 * Removing quotes would cause false failures (not real breakage; the assertions are written in a literal form like `class="x"`):
 *   · scripts/gates/verify-atom-docs.mjs:333 · verify-component-docs.mjs:551/578 → `id="props"`
 *   · e2e/pages-article.spec.ts:552-560 → `class="toc-list"` / `class="toc-link"` / `id="<slug>"`
 *   · e2e/pages-friends.spec.ts:520/522 → `class="friend-card"` / `class="friends-apply"`
 *   · e2e/pages-talks-donate.spec.ts:613/641 → `class="essay-card"` / `class="donator"`
 * and "artifact shape changed → update gates together" must be explicit once, not slipped in.
 * Also, the point that artifact shape changes require corresponding gate updates should be stated clearly once, not slipped in incidentally.
 * `lang`/`hreflang`/`rel` also stay: assertions in the i18n gate and SeoLinks compare string semantics directly.
 */
const UNQUOTE_SKIP = new Set([
    "class",
    "id",
    "href",
    "src",
    "lang",
    "hreflang",
    "rel",
    "aria-label",
    "aria-labelledby",
]);

/** ` name = "value"` — matches only inside tags; value must not contain `"` (HTML disallows unescaped quotes). */
const ATTRIBUTE_RE = /\s([A-Za-z_:][A-Za-z0-9_.:-]*)\s*=\s*"([^"]*)"/g;

/** Preserved comment prefix (conditional comment / minifier convention). */
const KEEP_COMMENT = /^<!--(\[if|<!|!)/i;

/**
 * Starting at `i` (pointing after `<`), find the `>` that ends the tag, skipping `>` inside quotes.
 * Get `>` end position (case-insensitive); -1 if not found.
 */
function findTagEnd(html, i) {
    let quote = null;
    for (let j = i; j < html.length; j++) {
        const c = html[j];
        if (quote) {
            if (c === quote) quote = null;
        } else if (c === '"' || c === "'") {
            quote = c;
        } else if (c === ">") {
            return j;
        }
    }
    return -1;
}

/** Get the end position of `</name ...>` (case-insensitive); return -1 if not found. */
function findCloseTag(html, from, name) {
    const lower = html.toLowerCase();
    const needle = `</${name}`;
    let at = lower.indexOf(needle, from);
    while (at !== -1) {
        const after = html[at + needle.length];
        // `</script>` must be followed by whitespace or `>` to avoid matching `</scriptx>`
        if (after === undefined || after === ">" || /\s/.test(after)) {
            const end = findTagEnd(html, at + 2);
            return end === -1 ? -1 : end + 1;
        }
        at = lower.indexOf(needle, at + needle.length);
    }
    return -1;
}

/** Collect raw bytes of all protected blocks (to compare before and after folding). */
export function collectProtected(html) {
    const blocks = [];
    let i = 0;
    for (;;) {
        const lt = html.indexOf("<", i);
        if (lt === -1) break;
        if (html.startsWith("<!--", lt)) {
            const close = html.indexOf("-->", lt + 4);
            i = close === -1 ? html.length : close + 3;
            continue;
        }
        const end = findTagEnd(html, lt + 1);
        if (end === -1) break;
        const raw = html.slice(lt + 1, end);
        const m = /^\s*([A-Za-z][A-Za-z0-9:-]*)/.exec(raw);
        const name = m ? m[1].toLowerCase() : "";
        i = end + 1;
        if (!m || raw.startsWith("/") || !PROTECTED_ELEMENTS.has(name)) continue;
        const close = findCloseTag(html, i, name);
        const stop = close === -1 ? html.length : close;
        blocks.push(html.slice(lt, stop));
        i = stop;
    }
    return blocks;
}

/** Rewrite a single tag: remove `="true"` and extra quotes. Return non-tags as-is. */
function rewriteTag(tag, stats) {
    if (tag.startsWith("</") || tag.startsWith("<!")) return tag;
    let out = tag.replace(/(\sdata-astro-cid-[A-Za-z0-9]+)="true"/g, (match, attr) => {
        stats.cidBytes += match.length - attr.length;
        stats.cidCount += 1;
        return attr;
    });
    // Do not remove quotes in self-closing tags: in `<img src=x/>`, `/` would be swallowed into the attribute value
    if (/\/\s*>$/.test(out)) return out;
    out = out.replace(ATTRIBUTE_RE, (match, name, value) => {
        if (!value || UNQUOTE_SKIP.has(name.toLowerCase())) return match;
        if (!UNQUOTABLE.test(value) || value.endsWith("/")) return match;
        stats.quoteBytes += 2;
        stats.quoteCount += 1;
        return ` ${name}=${value}`;
    });
    return out;
}

/**
 * Fold an HTML document.
 * @param {string} html
 * @returns {{ html: string, stats: object }}
 */
export function collapseHtml(html) {
    const stats = {
        comments: 0,
        commentBytes: 0,
        cidCount: 0,
        cidBytes: 0,
        quoteCount: 0,
        quoteBytes: 0,
        wsCount: 0,
        wsBytes: 0,
    };
    const parts = [];
    let lastWasTag = false;
    let i = 0;

    while (i < html.length) {
        const lt = html.indexOf("<", i);

        // ── Text nodes between tags ──────────────────────────────────────────────
        const text = lt === -1 ? html.slice(i) : html.slice(i, lt);
        if (text) {
            if (/^[ \t\r\n\f]+$/.test(text)) {
                // All-whitespace: collapse to single space (preserve inline word spacing), drop at doc start/end
                if (lastWasTag && lt !== -1) {
                    parts.push(" ");
                    stats.wsCount += 1;
                    stats.wsBytes += text.length - 1;
                } else {
                    stats.wsBytes += text.length;
                }
            } else {
                parts.push(text); // Don't touch a single byte inside mixed text nodes
            }
        }
        if (lt === -1) break;

        // ── Doctype / CDATA / Processing instructions: copy verbatim ──────────────────────────────
        if (html.startsWith("<!--", lt)) {
            const close = html.indexOf("-->", lt + 4);
            const end = close === -1 ? html.length : close + 3;
            const comment = html.slice(lt, end);
            if (KEEP_COMMENT.test(comment)) {
                parts.push(comment);
            } else {
                stats.comments += 1;
                stats.commentBytes += comment.length;
            }
            lastWasTag = true;
            i = end;
            continue;
        }

        // ── Declarations / CDATA / Processing Instructions: copy verbatim ──────────────────────────────
        if (html.startsWith("<![CDATA[", lt)) {
            const close = html.indexOf("]]>", lt + 9);
            const end = close === -1 ? html.length : close + 3;
            parts.push(html.slice(lt, end));
            lastWasTag = true;
            i = end;
            continue;
        }
        if (html[lt + 1] === "!" || html[lt + 1] === "?") {
            const end = html.indexOf(">", lt + 2);
            const stop = end === -1 ? html.length : end + 1;
            parts.push(html.slice(lt, stop));
            lastWasTag = true;
            i = stop;
            continue;
        }

        // ── Regular Tags ───────────────────────────────────────────────────────
        const end = findTagEnd(html, lt + 1);
        if (end === -1) {
            parts.push(html.slice(lt)); // Malformed tags: keep as-is, no guessing
            break;
        }
        const tag = html.slice(lt, end + 1);
        i = end + 1;

        const inner = html.slice(lt + 1, end);
        const m = /^\s*([A-Za-z][A-Za-z0-9:-]*)/.exec(inner);
        const name = m ? m[1].toLowerCase() : "";

        // Protected elements: copy verbatim from opening to closing tag (no internal processing)
        if (m && !inner.startsWith("/") && PROTECTED_ELEMENTS.has(name) && !/\/\s*$/.test(inner)) {
            const close = findCloseTag(html, i, name);
            const stop = close === -1 ? html.length : close;
            parts.push(html.slice(lt, stop));
            lastWasTag = true;
            i = stop;
            continue;
        }

        parts.push(rewriteTag(tag, stats));
        lastWasTag = true;
    }

    const out = parts.join("");
    return { html: out, stats };
}

/** Recursively collect.html files under directory. */
async function walk(dir, acc = []) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
        const p = join(dir, entry.name);
        if (entry.isDirectory()) await walk(p, acc);
        else if (entry.isFile() && entry.name.endsWith(".html")) acc.push(p);
    }
    return acc;
}

/**
 * Collapse the build artifact directory.
 * @param {string} dist artifact directory
 * @param {{ dryRun?: boolean, verbose?: boolean, logger?: Console }} [opts]
 */
export async function collapseDist(dist, opts = {}) {
    const { dryRun = false, verbose = false, logger = console } = opts;
    const dir = dist.replace(/\/+$/, "");
    if (!existsSync(dir)) throw new Error(`[collapse-html] directory not found: ${dir}`);

    const files = (await walk(dir)).sort();
    const total = {
        files: files.length,
        before: 0,
        after: 0,
        changed: 0,
        comments: 0,
        commentBytes: 0,
        cidCount: 0,
        cidBytes: 0,
        quoteCount: 0,
        quoteBytes: 0,
        wsCount: 0,
        wsBytes: 0,
    };
    const failures = [];

    for (const file of files) {
        const before = await readFile(file, "utf8");
        const sizeBefore = Buffer.byteLength(before);
        const { html: after, stats } = collapseHtml(before);
        const sizeAfter = Buffer.byteLength(after);

        // ① Protected blocks must remain byte-for-byte identical
        const protectedBefore = collectProtected(before);
        const protectedAfter = collectProtected(after);
        if (
            protectedBefore.length !== protectedAfter.length ||
            protectedBefore.some((block, idx) => block !== protectedAfter[idx])
        ) {
            failures.push(
                `${relative(dir, file)}: protected block (script/style/pre/textarea/code) modified`,
            );
            continue;
        }
        // ② Artifacts may only shrink
        if (sizeAfter > sizeBefore) {
            failures.push(
                `${relative(dir, file)}: expands when folded ${sizeBefore} → ${sizeAfter}`,
            );
            continue;
        }

        total.before += sizeBefore;
        total.after += sizeAfter;
        for (const key of [
            "comments",
            "commentBytes",
            "cidCount",
            "cidBytes",
            "quoteCount",
            "quoteBytes",
            "wsCount",
            "wsBytes",
        ]) {
            total[key] += stats[key];
        }
        if (sizeAfter !== sizeBefore) {
            total.changed += 1;
            if (verbose)
                logger.log(
                    `  ${relative(dir, file).padEnd(46)} ${sizeBefore} → ${sizeAfter} (-${sizeBefore - sizeAfter})`,
                );
            if (!dryRun) await writeFile(file, after, "utf8");
        }
    }

    const saved = total.before - total.after;
    const pct = total.before ? ((saved / total.before) * 100).toFixed(2) : "0.00";
    logger.log(
        `[collapse-html] ${total.files} page · ${total.changed} pages changed · ${total.before} → ${total.after} B (-${saved} B / -${pct}%)` +
            ` | comment -${total.commentBytes} (${total.comments} occurrences) · quotes -${total.quoteBytes} (${total.quoteCount} occurrences)` +
            ` · cid -${total.cidBytes} (${total.cidCount} occurrences) · empty nodes -${total.wsBytes} (${total.wsCount} occurrences)`,
    );
    if (failures.length) {
        for (const f of failures) logger.error(`[collapse-html] ✗ ${f}`);
        throw new Error(`[collapse-html] ${failures.length} files failed validation, not written`);
    }
    return { ...total, saved, pct, dryRun };
}

// ── CLI ───────────────────────────────────────────────────────────────────────
const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
    const args = process.argv.slice(2);
    const target = args.find((a) => !a.startsWith("--")) ?? "dist";
    const dryRun = args.includes("--dry-run");
    const verbose = args.includes("--verbose");
    collapseDist(target, { dryRun, verbose })
        .then(() => process.exit(0))
        .catch((err) => {
            console.error(err.message);
            process.exit(1);
        });
}
