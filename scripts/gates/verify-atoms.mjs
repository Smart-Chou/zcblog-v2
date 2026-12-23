#!/usr/bin/env node
/**
 * verify-atoms.mjs — DESIGN.md §5.6 self-check gate (P1–P10) + component landing checks (A1–A8)
 *
 * Usage:
 *   node scripts/gates/verify-atoms.mjs
 *
 * Exit codes: 0 = all PASS; 1 = any FAIL
 *
 * Doc gate (DESIGN.md §5.6.13-C's P1–P10, all reproducible in repo, no worker scratch dependency):
 *  P1 All 12 component sections present
 *  P2 Five fields each appear 12 times
 *  P3 No literal colors in this section
 *  P4 No palette references in this section
 *  P5 Token names all from tokens.json
 *  P6 Size literals only allowlist (1px / 2px)
 *  P7 State words are §5.4 closed set (8 words)
 *  P8 No Tailwind syntax (D-0100)
 *  P9 No utility class names in this section
 *  P10 Allowlist self-consistent (per-component non-prohibited tokens − component allowlist = ∅)
 *
 * Component gate (M1-3 12 landed components, also hard constraints of §5.6.0):
 *  A1 All 12 component files present (10 atom + 2 molecule)
 *  A2 0 literal colors in components (N1)
 *  A3 0 Tailwind syntax in components (N1/D-0100)
 *  A4 Component-referenced --token all exist in tokens.json
 *  A5 0 JS in components (G8: no <script>, no client:* directives)
 *  A6 Interactive components have unified focus ring (G4: outline 2px + ring-focus)
 *  A7 Component size literals only in allowlist (G3: 0 / 1px / 2px / percentage / auto)
 *  A8 No hard-coded natural language in components (G1)
 *
 * Differences from the few shell one-liners in DESIGN.md (all doc bugs, not leniency):
 *  - P2: Full grep yields 13 (§5.1 template also has a set of five fields); this script counts only §5.6.1–§5.6.12 → 12.
 *  - P4: Full grep yields 2, both are the "prohibit palette" rule text (G2 line and P4 self-check line);
 *  This script excludes those two lines, and also prints raw counts for audit.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const designDocRel = "docs/DESIGN.md";
const tokensRel = "src/styles/tokens/tokens.json";

const ATOM_DIR = "src/components/UI/atom";
const MOLECULE_DIR = "src/components/UI/molecule";

const SPECS = [
    { n: 1, name: "Button", file: `${ATOM_DIR}/Button.astro` },
    { n: 2, name: "Link", file: `${ATOM_DIR}/Link.astro` },
    { n: 3, name: "Tag", file: `${ATOM_DIR}/Tag.astro` },
    { n: 4, name: "Input", file: `${ATOM_DIR}/Input.astro` },
    { n: 5, name: "Card", file: `${ATOM_DIR}/Card.astro` },
    { n: 6, name: "Icon", file: `${ATOM_DIR}/Icon.astro` },
    { n: 7, name: "Avatar", file: `${ATOM_DIR}/Avatar.astro` },
    { n: 8, name: "Divider", file: `${ATOM_DIR}/Divider.astro` },
    { n: 9, name: "Breadcrumb", file: `${MOLECULE_DIR}/Breadcrumb.astro` },
    { n: 10, name: "Pagination", file: `${MOLECULE_DIR}/Pagination.astro` },
    { n: 11, name: "Alert", file: `${ATOM_DIR}/Alert.astro` },
    { n: 12, name: "Skeleton", file: `${ATOM_DIR}/Skeleton.astro` },
];

const FIELDS = ["Props", "Slots", "States", "Accessibility", "consumed tokens"];
const STATE_WORDS = new Set([
    "default",
    "hover",
    "active",
    "focus-visible",
    "disabled",
    "loading",
    "selected",
    "invalid",
]);
const SIZE_WHITELIST = new Set(["1px", "2px"]);

const results = [];
const add = (r) => results.push(r);
const rel = (p) => path.relative(repoRoot, p);

/* ───────────────────────── Parse DESIGN.md ───────────────────────── */

const md = readFileSync(path.join(repoRoot, designDocRel), "utf8");
const lines = md.split(/\r?\n/);

function headingIndex(re, from = 0) {
    for (let i = from; i < lines.length; i += 1) if (re.test(lines[i])) return i;
    return -1;
}

const start56 = headingIndex(/^###\s+5\.6\s/);
// §5.6 right boundary must be "next ### subsection" or §6, whichever comes first:
// M8-4 added §5.7 (organism spec family) after §5.6; if still only recognizing `## 6.`,
// §5.7's 60px / rgb() would be attributed to §5.6, causing P3/P6 false positives.
const end56BySection = start56 < 0 ? -1 : headingIndex(/^###\s+5\.7\s/, start56 + 1);
const end56ByChapter = start56 < 0 ? -1 : headingIndex(/^##\s+6\./, start56 + 1);
const end56Candidates = [end56BySection, end56ByChapter].filter((i) => i > start56);
const end56 = end56Candidates.length > 0 ? Math.min(...end56Candidates) : -1;
const section56 = start56 >= 0 ? lines.slice(start56, end56).join("\n") : "";

const startComponents = headingIndex(/^####\s+5\.6\.1\s/, start56);
const endComponents = headingIndex(/^####\s+5\.6\.13\s/, startComponents);
const componentRegion =
    startComponents >= 0 ? lines.slice(startComponents, endComponents).join("\n") : "";

/** Each component subsection body (from its #### heading to before the next ####) */
function componentSlice(n) {
    const start = headingIndex(new RegExp(`^####\\s+5\\.6\\.${n}\\s`), start56);
    if (start < 0) return "";
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i += 1) {
        if (/^####\s+5\.6\.\d+\s/.test(lines[i]) || /^##\s+/.test(lines[i])) {
            end = i;
            break;
        }
    }
    return lines.slice(start, end).join("\n");
}

/* ───────────────────────── token set ───────────────────────── */

const tokens = JSON.parse(readFileSync(path.join(repoRoot, tokensRel), "utf8"));
const tokenKeys = new Set([
    ...Object.keys(tokens.semantic?.light ?? {}),
    ...Object.keys(tokens.semantic?.dark ?? {}),
    ...Object.keys(tokens.primitive ?? {}),
    ...Object.keys(tokens.responsive ?? {}),
]);

/**
 * Extract token names. Expand `--space-2 / 3 / 4` per §5.6.13 compact notation convention,
 * And exclude backtick-wrapped `--color-*`-style wildcards (only appear in G2 rule lines) from comparison.
 */
function extractTokens(text) {
    const out = new Set();
    for (const line of text.split(/\r?\n/)) {
        let rest = line;
        const compact = /(--[a-z][a-z0-9-]*?-)(\d+(?:\.\d+)?)((?:\s*\/\s*\d+(?:\.\d+)?)+)/g;
        let m;
        while ((m = compact.exec(line)) !== null) {
            const [, prefix, first, tail] = m;
            out.add(prefix + first);
            for (const num of tail
                .split("/")
                .map((s) => s.trim())
                .filter(Boolean)) {
                out.add(prefix + num);
            }
            rest = rest.replace(m[0], " ");
        }
        for (const token of rest.match(/--[a-z][a-z0-9-]*/g) ?? []) {
            if (token.endsWith("-")) continue; // Prefix wildcards like `--color-*` / `--shadow-*`
            out.add(token);
        }
    }
    return out;
}

/* ───────────────────────── P1–P10 ───────────────────────── */

function gateP1() {
    const found = [];
    const problems = [];
    for (const spec of SPECS) {
        const re = new RegExp(`^####\\s+5\\.6\\.${spec.n}\\s+${spec.name}\\s*$`);
        if (!lines.some((line) => re.test(line)))
            problems.push(`missing §5.6.${spec.n} ${spec.name}`);
        else found.push(spec.n);
    }
    const count = section56
        .split(/\r?\n/)
        .filter((line) => /^####\s+5\.6\.(1|2|3|4|5|6|7|8|9|10|11|12)\s+/.test(line)).length;
    if (count !== 12) problems.push(`§5.6.1–§5.6.12 total ${count} subsections, expected 12`);
    return {
        id: "P1",
        title: "All 12 subsections present",
        ok: problems.length === 0,
        detail: `Found ${found.length}/12 component subsections (§5.6 under #### total ${count} )`,
        problems,
    };
}

function gateP2() {
    const counts = {};
    const problems = [];
    for (const field of FIELDS) {
        const c = componentRegion
            .split(/\r?\n/)
            .filter((line) => line.toLowerCase().startsWith(`**${field}`.toLowerCase())).length;
        counts[field] = c;
        if (c !== 12) problems.push(`**${field}** Occurrences ${c} times, expected 12`);
    }
    return {
        id: "P2",
        title: "Five fields each 12 times",
        ok: problems.length === 0,
        detail: FIELDS.map((f) => `${f}=${counts[f]}`).join(" · "),
        problems,
    };
}

function gateP3() {
    const hits = [];
    section56.split(/\r?\n/).forEach((line, i) => {
        if (/#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\(/.test(line)) {
            hits.push(`L${start56 + i + 1}: ${line.trim().slice(0, 100)}`);
        }
    });
    return {
        id: "P3",
        title: "No literal colors in this section",
        ok: hits.length === 0,
        detail: `§5.6 hex/rgb()/hsl() hits ${hits.length}`,
        problems: hits.slice(0, 10),
    };
}

function gateP4() {
    const raw = (section56.match(/--palette-/g) ?? []).length;
    const hits = [];
    section56.split(/\r?\n/).forEach((line, i) => {
        if (!line.includes("--palette-")) return;
        // Rule text (G2 lines, P4 self-check lines) says "prohibit palette", not reference
        if (/违规|本节无 palette 引用|violations?|no palette references/i.test(line)) return;
        hits.push(`L${start56 + i + 1}: ${line.trim().slice(0, 100)}`);
    });
    return {
        id: "P4",
        title: "No palette references in this section",
        ok: hits.length === 0,
        detail: `§5.6 --palette- raw hits ${raw}(2 lines are rule source) · actual refs ${hits.length}`,
        problems: hits.slice(0, 10),
    };
}

function gateP5() {
    const used = extractTokens(componentRegion);
    const missing = [...used].filter((t) => !tokenKeys.has(t)).sort();
    return {
        id: "P5",
        title: "All token names come from tokens.json",
        ok: missing.length === 0,
        detail: `§5.6.1–§5.6.12 refs ${used.size} tokens · diff ${missing.length}`,
        problems: missing.map((t) => `Not in tokens.json:${t}`),
    };
}

function gateP6() {
    const all = section56.match(/\d+(?:\.\d+)?(?:px|rem|em)\b/g) ?? [];
    const unexpected = [...new Set(all)].filter((v) => !SIZE_WHITELIST.has(v));
    const tally = {};
    for (const v of all) tally[v] = (tally[v] ?? 0) + 1;
    return {
        id: "P6",
        title: "Size literals limited to allowlist",
        ok: unexpected.length === 0,
        detail: Object.entries(tally)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([v, c]) => `${v}×${c}`)
            .join(" · "),
        problems: unexpected.map((v) => `Size literals outside allowlist:${v}`),
    };
}

function gateP7() {
    const seen = new Set();
    const problems = [];
    for (const spec of SPECS) {
        const body = componentSlice(spec.n);
        const at = body.split(/\r?\n/).findIndex((line) => line.startsWith("**States**"));
        if (at < 0) {
            problems.push(`§5.6.${spec.n} Cannot find **States** section`);
            continue;
        }
        const rows = [];
        for (let i = at + 1; i < body.split(/\r?\n/).length; i += 1) {
            const line = body.split(/\r?\n/)[i];
            if (line.startsWith("|")) rows.push(line);
            else if (rows.length > 0 && line.trim() !== "") break;
        }
        for (const row of rows) {
            const first = row.split("|")[1]?.replace(/`/g, "").replace(/\s+/g, " ").trim();
            if (!first || /^-+$/.test(first) || first === "state") continue;
            seen.add(first);
            if (!STATE_WORDS.has(first)) {
                problems.push(`§5.6.${spec.n} State words not in §5.4 closed set:${first}`);
            }
        }
    }
    return {
        id: "P7",
        title: "State terms form a closed set (§5.4)",
        ok: problems.length === 0,
        detail: `Sampled ${seen.size} state words:${[...seen].sort().join(" / ")}`,
        problems,
    };
}

function gateP8() {
    const roots = ["src/components", "src/styles"].map((d) => path.join(repoRoot, d));
    const hits = [];
    const walk = (dir) => {
        if (!existsSync(dir)) return;
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                if (["node_modules", "dist", ".astro"].includes(entry.name)) continue;
                walk(full);
            } else if (/\.(astro|css|scss|js|mjs|ts|tsx|jsx)$/.test(entry.name)) {
                const text = readFileSync(full, "utf8");
                text.split(/\r?\n/).forEach((line, i) => {
                    // Same caliber as DESIGN.md single-line command: case-sensitive, "Tailwind" in comments doesn't count as syntax
                    if (/tailwind|@apply|@theme/.test(line)) {
                        hits.push(`${rel(full)}:${i + 1}: ${line.trim().slice(0, 100)}`);
                    }
                });
            }
        }
    };
    roots.forEach(walk);
    return {
        id: "P8",
        title: "No Tailwind syntax",
        ok: hits.length === 0,
        detail: "Scanning src/components + src/styles (.astro/.css/.js/.ts)",
        problems: hits.slice(0, 10),
    };
}

const UTILITY_RE =
    /^(?:[-a-z0-9]+:)*(?:gap|gap-x|gap-y|px|py|pt|pb|pl|pr|p|mt|mb|ml|mr|mx|my|m|w|h|size|text|bg|border|rounded|font|leading|tracking|flex|grid|items|justify|space-x|space-y|divide|shadow|opacity|z|top|left|right|bottom|inset|overflow)-(?:\[[^\]]+\]|[a-z0-9./-]+)$/;

/** Tailwind value forms: number / t-shirt size / color-number / fraction. `bg-surface` is color-pair shorthand, not a utility. */
const UTILITY_VALUES = [
    /^\d+(\.\d+)?$/,
    /^(xs|sm|md|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|base|full|screen|min|max|fit|none|auto|px|prose|tight|snug|normal|relaxed|loose)$/,
    /^[a-z]+-\d{2,3}$/,
    /^\d+\/\d+$/,
    /^\[.+\]$/,
];

function isUtilityName(fragment) {
    if (!UTILITY_RE.test(fragment)) return false;
    const value = fragment.slice(fragment.lastIndexOf("-") + 1);
    const full = fragment.replace(/^.*?:/, "");
    const valuePart = full.slice(full.indexOf("-") + 1);
    return UTILITY_VALUES.some((re) => re.test(valuePart) || re.test(value));
}

function gateP9() {
    const hits = [];
    componentRegion.split(/\r?\n/).forEach((line, i) => {
        for (const m of line.matchAll(/`([^`]+)`/g)) {
            const fragment = m[1].trim();
            if (fragment.startsWith("--")) continue;
            if (isUtilityName(fragment)) {
                hits.push(`L${startComponents + i + 1}: ${fragment}`);
            }
        }
    });
    return {
        id: "P9",
        title: "No utility class names in this section",
        ok: hits.length === 0,
        detail: `Utility name hits in backtick fragments ${hits.length}`,
        problems: hits.slice(0, 10),
    };
}

function gateP10() {
    const problems = [];
    const rows = [];
    for (const spec of SPECS) {
        const body = componentSlice(spec.n);
        const whitelistStart = body
            .split(/\r?\n/)
            .findIndex((line) => line.toLowerCase().startsWith("**consumed tokens"));
        if (whitelistStart < 0) {
            problems.push(`§5.6.${spec.n} Consumed token allowlist section not found`);
            continue;
        }
        const bodyLines = body.split(/\r?\n/);
        let whitelistEnd = bodyLines.length;
        for (let i = whitelistStart + 1; i < bodyLines.length; i += 1) {
            if (bodyLines[i].startsWith("**")) {
                whitelistEnd = i;
                break;
            }
        }
        const whitelist = extractTokens(bodyLines.slice(whitelistStart, whitelistEnd).join("\n"));
        const allowed = new Set([...whitelist]);
        const used = new Set();
        // "Prohibited (component-exclusive)" is one entire numbered list, not a single heading line
        const banStart = bodyLines.findIndex((line) => /^\*\*prohibitions?\b/i.test(line));
        const banEnd =
            banStart < 0
                ? -1
                : bodyLines.findIndex((line, i) => i > banStart && line.startsWith("**"));
        bodyLines.forEach((line, i) => {
            if (i >= whitelistStart && i < whitelistEnd) return;
            if (banStart >= 0 && i >= banStart && (banEnd < 0 || i < banEnd)) return;
            if (
                /不采用|不用|不能用|禁止|不要|\b(?:do not|don't|must not|never|prohibit(?:ed)?|forbidden|not allowed)\b/i.test(
                    line,
                )
            )
                return;
            for (const token of extractTokens(line)) used.add(token);
        });
        const extra = [...used].filter((t) => !allowed.has(t));
        rows.push(
            `${spec.name}: allowlist ${whitelist.size} / body ${used.size} / excess ${extra.length}`,
        );
        for (const token of extra)
            problems.push(`§5.6.${spec.n} ${spec.name} Used tokens outside allowlist:${token}`);
    }
    return {
        id: "P10",
        title: "Whitelist self-consistency",
        ok: problems.length === 0,
        detail: rows.join(" · "),
        problems: problems.slice(0, 20),
    };
}

/* ───────────────────────── A1–A8 ───────────────────────── */

function readComponent(file) {
    const abs = path.join(repoRoot, file);
    return existsSync(abs) ? readFileSync(abs, "utf8") : null;
}

function gateA1() {
    const problems = SPECS.filter((s) => !existsSync(path.join(repoRoot, s.file))).map(
        (s) => `Missing files:${s.file}`,
    );
    return {
        id: "A1",
        title: "All 12 component files present",
        ok: problems.length === 0,
        detail: `${SPECS.length - problems.length}/12 (10 atom + 2 molecule)`,
        problems,
    };
}

function gateA2() {
    const hits = [];
    for (const spec of SPECS) {
        const text = readComponent(spec.file);
        if (text === null) continue;
        text.split(/\r?\n/).forEach((line, i) => {
            if (/^\s*(\*|\/\*|\/\/|<!--)/.test(line)) return; // Comment
            if (/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(line)) {
                hits.push(`${spec.file}:${i + 1}: ${line.trim().slice(0, 100)}`);
            }
        });
    }
    return {
        id: "A2",
        title: "0 literal colors in components",
        ok: hits.length === 0,
        detail: `Scanning 12 components · hex/rgb()/hsl() hits ${hits.length}`,
        problems: hits.slice(0, 10),
    };
}

function gateA3() {
    const hits = [];
    for (const spec of SPECS) {
        const text = readComponent(spec.file);
        if (text === null) continue;
        text.split(/\r?\n/).forEach((line, i) => {
            if (/tailwind|@apply|@theme/.test(line)) {
                hits.push(`${spec.file}:${i + 1}: ${line.trim().slice(0, 100)}`);
            }
        });
    }
    return {
        id: "A3",
        title: "0 Tailwind syntax in components",
        ok: hits.length === 0,
        detail: `Scanning 12 components · hits ${hits.length}`,
        problems: hits.slice(0, 10),
    };
}

function gateA4() {
    const missing = new Map();
    for (const spec of SPECS) {
        const text = readComponent(spec.file);
        if (text === null) continue;
        // Only recognize genuine custom property usage: var(--x) and `--x: value` declarations.
        // The `--loading` inside BEM modifier `button--loading` is not a token.
        const refs = new Set();
        for (const m of text.matchAll(/var\(\s*(--[a-z][a-z0-9-]*)/g)) refs.add(m[1]);
        for (const m of text.matchAll(/^\s*(--[a-z][a-z0-9-]*)\s*:/gm)) refs.add(m[1]);
        for (const token of refs) {
            if (!tokenKeys.has(token)) {
                if (!missing.has(token)) missing.set(token, []);
                missing.get(token).push(spec.file);
            }
        }
    }
    return {
        id: "A4",
        title: "All component-referenced tokens exist",
        ok: missing.size === 0,
        detail: `tokens.json total ${tokenKeys.size} keys`,
        problems: [...missing].map(([t, files]) => `${t} (${files.join(", ")})`),
    };
}

function gateA5() {
    const hits = [];
    for (const spec of SPECS) {
        const text = readComponent(spec.file);
        if (text === null) continue;
        text.split(/\r?\n/).forEach((line, i) => {
            if (/<script\b|client:(load|idle|visible|only|media)/.test(line)) {
                hits.push(`${spec.file}:${i + 1}: ${line.trim().slice(0, 100)}`);
            }
        });
    }
    return {
        id: "A5",
        title: "Component 0 JS",
        ok: hits.length === 0,
        detail: `Scanning 12 components · <script>/client:* hits ${hits.length}`,
        problems: hits.slice(0, 10),
    };
}

// Alert has no interactive elements of its own (dismiss uses nested Button, focus ring handled by Button), not in this check.
const FOCUS_COMPONENTS = ["Button", "Link", "Tag", "Input", "Pagination"];

function gateA6() {
    const problems = [];
    const rows = [];
    for (const name of FOCUS_COMPONENTS) {
        const spec = SPECS.find((s) => s.name === name);
        const text = readComponent(spec.file);
        if (text === null) {
            problems.push(`Missing files:${spec.file}`);
            continue;
        }
        const style = text.slice(text.indexOf("<style>"));
        // Input ring drawn on.field__control (:focus-within), covers border + leading icon, counts as equivalent replacement
        const hasFocus = /:focus-visible|:focus-within/.test(style);
        const hasRing = /outline:\s*2px\s+solid\s+var\(--color-ring-focus\)/.test(style);
        rows.push(`${name}${hasFocus && hasRing ? "✓" : "✗"}`);
        if (!hasFocus) problems.push(`${name} No:focus-visible /:focus-within rules`);
        else if (!hasRing)
            problems.push(`${name} focus ring is not outline 2px solid var(--color-ring-focus)`);
    }
    return {
        id: "A6",
        title: "Unified focus ring for interactive components",
        ok: problems.length === 0,
        detail: rows.join(" "),
        problems,
    };
}

function gateA7() {
    const whitelist = /^(?:0|1px|2px)$/;
    const hits = [];
    for (const spec of SPECS) {
        const text = readComponent(spec.file);
        if (text === null) continue;
        text.split(/\r?\n/).forEach((line, i) => {
            if (/^\s*(\*|\/\/)/.test(line)) return; // Comment
            for (const m of line.matchAll(/\b(\d+(?:\.\d+)?(?:px|rem|em))\b/g)) {
                if (!whitelist.test(m[1])) hits.push(`${spec.file}:${i + 1}: ${m[1]}`);
            }
        });
    }
    return {
        id: "A7",
        title: "Component size literals only in allowlist",
        ok: hits.length === 0,
        detail: `Allowlist 0 / 1px / 2px · hits ${hits.length}`,
        problems: hits.slice(0, 10),
    };
}

function gateA8() {
    const hits = [];
    for (const spec of SPECS) {
        const text = readComponent(spec.file);
        if (text === null) continue;
        text.split(/\r?\n/).forEach((line, i) => {
            if (/"[\u4e00-\u9fa5]|>[\u4e00-\u9fa5]/.test(line)) {
                hits.push(`${spec.file}:${i + 1}: ${line.trim().slice(0, 100)}`);
            }
        });
    }
    return {
        id: "A8",
        title: "No hard-coded natural language in components",
        ok: hits.length === 0,
        detail: `Scanning 12 components · Chinese literal hits ${hits.length}`,
        problems: hits.slice(0, 10),
    };
}

/* ───────────────────────── Main Flow ───────────────────────── */

function main() {
    if (start56 < 0 || end56 < 0) {
        console.log(`FAIL Cannot find DESIGN.md §5.6 / §6 boundaries (${designDocRel})`);
        return 1;
    }

    add(gateP1());
    add(gateP2());
    add(gateP3());
    add(gateP4());
    add(gateP5());
    add(gateP6());
    add(gateP7());
    add(gateP8());
    add(gateP9());
    add(gateP10());
    add(gateA1());
    add(gateA2());
    add(gateA3());
    add(gateA4());
    add(gateA5());
    add(gateA6());
    add(gateA7());
    add(gateA8());

    console.log("zcblog-v2 · atom gates (DESIGN.md §5.6.13 P1–P10 + component landing A1–A8)");
    console.log(`  repo        ${repoRoot}`);
    console.log(`  designDoc   ${designDocRel} · §5.6 L${start56 + 1}–L${end56}`);
    console.log(`  tokens.json ${tokensRel} · ${tokenKeys.size} keys`);
    console.log("");

    for (const r of results) {
        console.log(`  ${r.ok ? "PASS" : "FAIL"}  ${r.id.padEnd(4)} ${r.title}  —  ${r.detail}`);
        if (!r.ok) for (const p of r.problems.slice(0, 12)) console.log(`          · ${p}`);
    }

    const passed = results.filter((r) => r.ok).length;
    const failed = results.length - passed;
    console.log("");
    console.log(`  result:${passed}/${results.length} PASS · ${failed} FAIL`);
    return failed === 0 ? 0 : 1;
}

process.exit(main());
