#!/usr/bin/env node
/**
 * verify-atom-docs.mjs — M1-6 component documentation gate
 *
 * Determine 16-m1-brief §5 item 5 (15 atom documentation pages: props/slots/states/a11y/example)
 * Acceptance terms for M1-6 card. Pure node + repository files, no browser needed:
 *
 * D1 15 document data points are in (src/pages/design/_docs/data/<slug>.json)
 *  D2 All seven fields present and non-empty: purpose/when not to use, Props, Slots, States, a11y, token allowlist, example
 *  D3 All 15 doc pages present (src/pages/design/atoms/<slug>.astro), and all use <AtomDoc> + <DemoFrame>
 *  D4 All token names resolvable in tokens.json (data + doc pages + _docs layout)
 *  D5 No hex / rgb() / hsl() literal colors in doc layer
 *  D6 No Tailwind / @apply / @theme in doc layer
 *  D7 Doc layer size literals only allow 0 / 1px / 2px / percentage / auto
 *  D8 If dist exists (build artifacts): every doc page rendered 7 sections, and no empty tables
 *
 * Usage:
 *  node scripts/gates/verify-atom-docs.mjs # source gate (CI test job also uses this)
 *  node scripts/gates/verify-atom-docs.mjs --dist # extra verification of build artifacts (requires astro build first)
 *
 * Exit codes: 0 = all PASS; 1 = any FAIL
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const rel = (p) => path.relative(repoRoot, p);

const DATA_DIR = path.join(repoRoot, "src/pages/design/_docs/data");
const DOCS_DIR = path.join(repoRoot, "src/pages/design/atoms");
const LAYOUT_FILES = [
    "src/pages/design/atoms.astro",
    "src/pages/design/_docs/AtomDoc.astro",
    "src/pages/design/_docs/DemoFrame.astro",
    "src/pages/design/_docs/DocTable.astro",
    "src/pages/design/_docs/index.ts",
    "src/pages/design/_docs/rich.ts",
    "src/pages/design/_docs/types.ts",
];
const TOKENS_REL = "src/styles/tokens/tokens.json";

const SLUGS = [
    "button",
    "link",
    "tag",
    "input",
    "card",
    "icon",
    "avatar",
    "divider",
    "breadcrumb",
    "pagination",
    "alert",
    "skeleton",
    "pagehero",
    "sectionhead",
    "datastate",
];

const SECTION_IDS = ["purpose", "props", "slots", "states", "a11y", "tokens", "example"];

const results = [];
const add = (id, title, ok, detail, problems = []) =>
    results.push({ id, title, ok, detail, problems });

const nonEmpty = (value) => typeof value === "string" && value.trim().length > 0;
const rowsComplete = (rows, columns) =>
    Array.isArray(rows) &&
    rows.length > 0 &&
    rows.every((row) => columns.every((column) => nonEmpty(row?.[column])));

/* ───────────────────────── token set ───────────────────────── */

const tokens = JSON.parse(readFileSync(path.join(repoRoot, TOKENS_REL), "utf8"));
const tokenKeys = new Set([
    ...Object.keys(tokens.semantic?.light ?? {}),
    ...Object.keys(tokens.semantic?.dark ?? {}),
    ...Object.keys(tokens.primitive ?? {}),
    ...Object.keys(tokens.responsive ?? {}),
]);

/** Same scope as verify-atoms.mjs: expand `--space-2 / 3 / 4` compact form, skip `--color-*` wildcard. */
function extractTokens(text) {
    const out = new Set();
    for (const line of text.split(/\r?\n/)) {
        let rest = line;
        const compact = /(--[a-z][a-z0-9-]*?-)(\d+(?:\.\d+)?)((?:\s*\/\s*\d+(?:\.\d+)?)+)/g;
        let match;
        while ((match = compact.exec(line)) !== null) {
            const [, prefix, first, tail] = match;
            out.add(prefix + first);
            for (const num of tail
                .split("/")
                .map((s) => s.trim())
                .filter(Boolean)) {
                out.add(prefix + num);
            }
            rest = rest.replace(match[0], " ");
        }
        for (const token of rest.match(/(?<![\w-])--[a-z][a-z0-9-]*/g) ?? []) {
            if (token.endsWith("-")) continue;
            out.add(token);
        }
    }
    return out;
}

/* ───────────────────────── Read doc data ───────────────────────── */

const docs = [];
const dataProblems = [];

for (const slug of SLUGS) {
    const file = path.join(DATA_DIR, `${slug}.json`);
    if (!existsSync(file)) {
        dataProblems.push(`missing data files:${rel(file)}`);
        continue;
    }
    try {
        const data = JSON.parse(readFileSync(file, "utf8"));
        docs.push({ slug, file, data });
    } catch (error) {
        dataProblems.push(`${rel(file)} not valid JSON:${error.message}`);
    }
}

const extraFiles = existsSync(DATA_DIR)
    ? readdirSync(DATA_DIR).filter(
          (name) => name.endsWith(".json") && !SLUGS.includes(name.replace(/\.json$/, "")),
      )
    : [];
if (extraFiles.length > 0) {
    dataProblems.push(
        `data/ contains extra JSON (not registered in 15 docs):${extraFiles.join(", ")}`,
    );
}

add(
    "D1",
    "All 15 doc data present",
    dataProblems.length === 0,
    `src/pages/design/_docs/data/*.json found ${docs.length}/15`,
    dataProblems,
);

/* ───────────────────────── D2 Field completeness ───────────────────────── */

const fieldProblems = [];
const fieldRows = [];

for (const { slug, data } of docs) {
    const before = fieldProblems.length;

    if (data.slug !== slug)
        fieldProblems.push(`${slug}: slug field is "${data.slug}", expected "${slug}"`);
    for (const key of ["name", "cn", "spec", "source", "purpose"]) {
        if (!nonEmpty(data[key])) fieldProblems.push(`${slug}: ${key} is empty`);
    }
    if (!["atom", "molecule"].includes(data.layer)) {
        fieldProblems.push(`${slug}: layer must be atom / molecule, actual "${data.layer}"`);
    }
    if (
        !rowsComplete(
            data.notFor?.map((item) => ({ item })),
            ["item"],
        )
    ) {
        fieldProblems.push(`${slug}: Purpose/When not to use at least 1 item`);
    }
    if (!rowsComplete(data.props, ["name", "type", "default", "values", "notes"])) {
        fieldProblems.push(
            `${slug}: Props table empty or missing columns (name/type/default/values/description)`,
        );
    }
    if (!rowsComplete(data.slots, ["name", "required", "notes"])) {
        fieldProblems.push(
            `${slug}: Slots table empty or missing columns (name/required/description)`,
        );
    }
    if (!rowsComplete(data.states, ["state", "trigger", "visual", "aria"])) {
        fieldProblems.push(
            `${slug}: States table empty or missing columns (state/trigger/visual/ARIA)`,
        );
    }
    const a11y = data.a11y ?? {};
    for (const key of ["semantics", "keyboard", "aria", "focusRing", "target", "reducedMotion"]) {
        if (!nonEmpty(a11y[key])) fieldProblems.push(`${slug}: a11y.${key} is empty`);
    }
    if (!rowsComplete(a11y.contrast, ["pair", "light", "dark", "threshold"])) {
        fieldProblems.push(
            `${slug}: Contrast table empty or missing columns (color pair/light/dark/threshold)`,
        );
    }
    const tokenDoc = data.tokens ?? {};
    const hasColor = Array.isArray(tokenDoc.color) && tokenDoc.color.length > 0;
    if (!hasColor && !nonEmpty(tokenDoc.none)) {
        fieldProblems.push(`${slug}: token color allowlist empty and no tokens.none note`);
    }
    if (!Array.isArray(tokenDoc.metric) || tokenDoc.metric.length === 0) {
        fieldProblems.push(`${slug}: token measure allowlist empty`);
    }
    if (data.forbidden && (!Array.isArray(data.forbidden) || data.forbidden.length === 0)) {
        fieldProblems.push(`${slug}: forbidden exists but is empty array`);
    }

    fieldRows.push(
        [
            slug.padEnd(11),
            `props=${data.props?.length ?? 0}`,
            `slots=${data.slots?.length ?? 0}`,
            `states=${data.states?.length ?? 0}`,
            `contrast=${a11y.contrast?.length ?? 0}`,
            `tokens=${tokenDoc.color?.length ?? 0}+${tokenDoc.metric?.length ?? 0}`,
            before === fieldProblems.length ? "OK" : "FAIL",
        ].join(" "),
    );
}

add(
    "D2",
    "All 7 fields present and non-empty",
    fieldProblems.length === 0 && docs.length === 15,
    fieldRows.join(" | "),
    fieldProblems,
);

/* ───────────────────────── D3 Doc page exists and interactive ───────────────────────── */

const pageProblems = [];
const pageRows = [];

for (const { slug, data } of docs) {
    const file = path.join(DOCS_DIR, `${slug}.astro`);
    if (!existsSync(file)) {
        pageProblems.push(`Missing doc pages:${rel(file)}`);
        continue;
    }
    const source = readFileSync(file, "utf8");
    if (!source.includes("<AtomDoc")) pageProblems.push(`${slug}: does not use <AtomDoc> layout`);
    if (!source.includes("<DemoFrame"))
        pageProblems.push(`${slug}: missing <DemoFrame> example section`);
    if (!source.includes(`bySlug("${slug}")`)) {
        pageProblems.push(`${slug}: not read via bySlug("${slug}") for doc data`);
    }
    const componentFile = data.source
        .split("/")
        .pop()
        ?.replace(/\.astro$/, "");
    if (componentFile && !new RegExp(`/${componentFile}\\.astro`).test(source)) {
        pageProblems.push(`${slug}: example does not reference real component ${data.source}`);
    }
    pageRows.push(`${slug}: ${rel(file)}`);
}

const layoutMissing = LAYOUT_FILES.filter((file) => !existsSync(path.join(repoRoot, file)));
if (layoutMissing.length > 0) pageProblems.push(`Missing layout files:${layoutMissing.join(", ")}`);

add(
    "D3",
    "All 15 doc pages present and use real components",
    pageProblems.length === 0 && pageRows.length === 15,
    `src/pages/design/atoms/*.astro found ${pageRows.length}/15`,
    pageProblems,
);

/* ───────────────────────── D4–D7 Text layer scan ───────────────────────── */

const scanTargets = [
    ...docs.map(({ file }) => file),
    ...LAYOUT_FILES.map((file) => path.join(repoRoot, file)),
    ...SLUGS.map((slug) => path.join(DOCS_DIR, `${slug}.astro`)),
].filter((file) => existsSync(file));

const tokenProblems = [];
const colorProblems = [];
const tailwindProblems = [];
const sizeProblems = [];
const tokenHits = new Set();

for (const file of scanTargets) {
    const text = readFileSync(file, "utf8");
    for (const token of extractTokens(text)) {
        tokenHits.add(token);
        if (!tokenKeys.has(token)) tokenProblems.push(`${rel(file)}: tokens.json missing ${token}`);
    }
    text.split(/\r?\n/).forEach((line, i) => {
        if (/#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\(/.test(line)) {
            colorProblems.push(`${rel(file)}:${i + 1}: ${line.trim().slice(0, 90)}`);
        }
        if (/tailwind|@apply|@theme/.test(line)) {
            tailwindProblems.push(`${rel(file)}:${i + 1}: ${line.trim().slice(0, 90)}`);
        }
        for (const literal of line.match(/\d+(?:\.\d+)?(?:px|rem|em)\b/g) ?? []) {
            if (!["1px", "2px"].includes(literal)) {
                sizeProblems.push(`${rel(file)}:${i + 1}: ${literal}`);
            }
        }
    });
}

add(
    "D4",
    "token names all resolvable in tokens.json",
    tokenProblems.length === 0,
    `scan ${scanTargets.length} files · deduped tokens ${tokenHits.size}  · unresolved ${tokenProblems.length}`,
    tokenProblems,
);
add(
    "D5",
    "no hex / rgb() / hsl()",
    colorProblems.length === 0,
    `literal color hits ${colorProblems.length}`,
    colorProblems,
);
add(
    "D6",
    "no Tailwind / @apply / @theme",
    tailwindProblems.length === 0,
    `syntax hits ${tailwindProblems.length}`,
    tailwindProblems,
);
add(
    "D7",
    "Size literals only 1px / 2px remain",
    sizeProblems.length === 0,
    `hits outside allowlist ${sizeProblems.length}`,
    sizeProblems,
);

/* ───────────────────────── D8 Build artifacts (optional) ───────────────────────── */

const wantDist = process.argv.includes("--dist") || existsSync(path.join(repoRoot, "dist"));
const distDir = path.join(repoRoot, "dist");

if (wantDist && existsSync(distDir)) {
    const distProblems = [];
    const distRows = [];
    for (const slug of SLUGS) {
        const htmlFile = path.join(distDir, "design/atoms", slug, "index.html");
        if (!existsSync(htmlFile)) {
            distProblems.push(`Missing build artifacts:${rel(htmlFile)}`);
            continue;
        }
        const html = readFileSync(htmlFile, "utf8");
        const missing = SECTION_IDS.filter((id) => !html.includes(`id="${id}"`));
        if (missing.length > 0) distProblems.push(`${slug}: missing section ${missing.join(", ")}`);
        const tables = html.match(/<table\b[\s\S]*?<\/table>/g) ?? [];
        const empty = tables.filter((table) => (table.match(/<tr\b/g) ?? []).length < 2).length;
        if (empty > 0) distProblems.push(`${slug}: has ${empty} empty tables`);
        distRows.push(
            `${slug}(sections=${SECTION_IDS.length - missing.length}/7, tables=${tables.length})`,
        );
    }
    add(
        "D8",
        "Build artifacts: 7 sections + no empty tables",
        distProblems.length === 0,
        distRows.join(" "),
        distProblems,
    );
} else {
    add(
        "D8",
        "Build artifact check",
        true,
        "Skipped (no dist; run astro build first or pass --dist)",
        [],
    );
}

/* ───────────────────────── Output ───────────────────────── */

let failed = 0;
console.log("\nComponent docs gate (M1-6 · 16-m1-brief §5 #5)\n");
for (const result of results) {
    const mark = result.ok ? "PASS" : "FAIL";
    if (!result.ok) failed += 1;
    console.log(`${mark}  ${result.id}  ${result.title}`);
    console.log(`      ${result.detail}`);
    for (const problem of result.problems.slice(0, 20)) console.log(`      - ${problem}`);
    if (result.problems.length > 20) {
        console.log(`      ... plus ${result.problems.length - 20} items`);
    }
}
console.log(`\n${results.length - failed}/${results.length} PASS\n`);

process.exit(failed === 0 ? 0 : 1);
