#!/usr/bin/env node
/**
 * Normalize v1 legacy frontmatter fields into v2 schema syntax (build-time only, content repo untouched).
 *
 * Background: `Smart-Chou/zcblog-articles` in content repo has 78/86 posts still carrying v1 boolean switches
 * (`mathjax` / `mermaid` / `plantuml` / `katex` / `chart` / `markmap` / `reveal`) and `sticky`.
 * v2 content schema is `.strict()` (D-0020); these keys are treated as unknown fields and cause build failure;
 * but a few `true` are meaningful — dropping them equals "articles that should render mermaid silently stop rendering" (D-0045).
 *
 * Approach:
 *  - `xxx: true` → merge into `features: [...]` (dedupe, in v2 fixed order)
 *  - delete all seven boolean keys
 *  - `sticky` retained (schema has same-named field for pin sorting)
 * Idempotent: running twice yields the same result.
 *
 * Usage: node scripts/normalize-frontmatter.mjs <content-directory>
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const FEATURE_KEYS = ["mermaid", "mathjax", "katex", "plantuml", "chart", "markmap", "reveal"];
const DIR = process.argv[2];
// --add-only: only backfill boolean keys into features, do not delete any legacy keys.
// For "content repo migration": old site schema still declares these seven boolean keys; deleting would lose features on old site,
// and old site treats unknown keys as "strip" not error, so both can coexist (add features first, delete boolean keys after cutover).
const ADD_ONLY = process.argv.includes("--add-only");

if (!DIR) {
    console.error("Usage: node scripts/normalize-frontmatter.mjs <content-dir>");
    process.exit(2);
}

/** Process only the first frontmatter block; return body unchanged */
function splitFrontmatter(text) {
    if (!text.startsWith("---")) return null;
    const end = text.indexOf("\n---", 3);
    if (end === -1) return null;
    return {
        // head from start `---` to line before closing delimiter (no trailing newline), rest from "\n---"
        head: text.slice(0, end),
        rest: text.slice(end),
    };
}

function mergeFeatures(existing, added) {
    const set = new Set(existing);
    for (const f of added) set.add(f);
    // Output in schema's fixed order for clean diffs
    return FEATURE_KEYS.filter((k) => set.has(k));
}

function normalizeFile(path) {
    const raw = readFileSync(path, "utf8");
    const parts = splitFrontmatter(raw);
    if (!parts) return false;

    const lines = parts.head.split("\n");
    const enabled = [];
    const kept = [];

    for (const line of lines) {
        const m = line.match(/^([A-Za-z0-9_-]+):\s*(\S*)\s*$/);
        if (m && FEATURE_KEYS.includes(m[1])) {
            if (m[2] === "true") enabled.push(m[1]);
            if (ADD_ONLY) kept.push(line); // Migration mode: keep original keys, old site still needs them
            continue; // Default (CI copy): delete all seven boolean keys
        }
        // v1 single-value category: v2 collects `category` into schema from M8-7a onward (optional kebab slug).
        // Valid v2 slugs are kept as-is; legacy localized values are dropped in the v2 build.
        // Mapping them to tags would create an unintended localized tag page.
        // `--add-only` is old-site migration mode; unknown values kept as-is.
        if (/^category:/.test(line)) {
            const value = line
                .replace(/^category:\s*/, "")
                .trim()
                .replace(/^["']|["']$/g, "");
            if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 24) {
                kept.push(`category: ${value}`);
            } else if (ADD_ONLY) {
                kept.push(line);
            }
            continue;
        }
        kept.push(line);
    }

    // Find existing features syntax (flow or block)
    let featuresIdx = kept.findIndex((l) => /^features:/.test(l));
    let existing = [];
    if (featuresIdx !== -1) {
        const inline = kept[featuresIdx].replace(/^features:\s*/, "").trim();
        if (inline.startsWith("[")) {
            existing = inline
                .replace(/^\[|\]$/g, "")
                .split(",")
                .map((s) => s.trim().replace(/^["']|["']$/g, ""))
                .filter(Boolean);
            kept.splice(featuresIdx, 1);
            featuresIdx = -1;
        } else {
            // block style: consume the immediately following " - xxx" lines
            let j = featuresIdx + 1;
            while (j < kept.length && /^\s*-\s*\S/.test(kept[j])) {
                existing.push(kept[j].replace(/^\s*-\s*/, "").trim());
                j++;
            }
            kept.splice(featuresIdx, j - featuresIdx);
            featuresIdx = -1;
        }
    }

    const merged = mergeFeatures(existing, enabled);
    if (merged.length) {
        // Trim trailing blank lines then append, ensuring features is the last line of frontmatter
        while (kept.length && kept[kept.length - 1].trim() === "") kept.pop();
        kept.push(`features: [${merged.join(", ")}]`);
    }

    const out = `${kept.join("\n")}${parts.rest}`;
    if (out === raw) return false;
    writeFileSync(path, out, "utf8");
    return true;
}

let changed = 0;
let scanned = 0;
for (const name of readdirSync(DIR)) {
    if (!/\.(md|mdx)$/.test(name)) continue;
    const p = join(DIR, name);
    if (!statSync(p).isFile()) continue;
    scanned++;
    if (normalizeFile(p)) changed++;
}
console.log(
    `Normalization complete: scanned ${scanned} posts, rewritten ${changed} posts (directory ${DIR})`,
);
