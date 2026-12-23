#!/usr/bin/env node
/**
 * verify-doc-drift.mjs — R-40: DESIGN.md §5.6 ↔ Component Doc Data Drift Gate
 *
 * Determine `docs/governance/19-m2-plan.md` §7.2 / §3 M2-1:
 * Change DESIGN.md §5.6 (props / states / contrast) without syncing `_docs/data/*.json` → red;
 * This card only validates **machine-decidable parts**: contrast numbers and token names; does not validate copy semantics (semantics via M2-10 review).
 *
 * Criterion
 *  D1 spec parseable: each JSON's `spec` points to DESIGN.md's §5.6.N, and subsection titles match `name`
 *  D2 source consistent: `data.source` file exists, and directory level (atom / molecule) matches `layer`
 *  D3 contrast numbers: every light / dark number must be in §5.6.13-B table's measured column (incl. "≥" threshold values via threshold column);
 *  "—"/"N/A" are explicit exemptions; values tagged with decision ID (D-XXXX) not booked in §5.6.13-B, listed separately as exemptions
 *  D4 token names: JSON token allowlist must be findable in corresponding §5.6 subsection (supports `--space-1 / 3 / 4`
 *  compact syntax and `--color-status-{info|success}-{bg|fg}` brace expansion); known gaps frozen in FROZEN_TOKEN_GAPS,
 *  new gap → red, gap resolved → print "can tighten"
 *
 * Usage
 *   node scripts/gates/verify-doc-drift.mjs
 * node scripts/gates/verify-doc-drift.mjs --root <dir> # Run on temporary copy (negative test use)
 *
 * Exit codes: 0 = all PASS; 1 = any FAIL
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* ───────────────────────── Parameters ───────────────────────── */

const argv = process.argv.slice(2);
const argValue = (name) => {
    const index = argv.indexOf(name);
    return index >= 0 ? argv[index + 1] : undefined;
};
const scriptRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const repoRoot = path.resolve(argValue("--root") ?? scriptRoot);
const rel = (p) => path.relative(repoRoot, p);

const DESIGN_REL = "docs/DESIGN.md";
const DATA_DIR_REL = "src/pages/design/_docs/data";

/**
 * 2026-11-04 actual token name gap (JSON wrote, DESIGN.md section didn't write verbatim).
 * These are M2-10 rewrite 23 documents while adding DESIGN.md work; this card border is not allowed to modify DESIGN.md.
 * Only decrease, not increase: adding one will FAIL; after resolution, delete from this table (script will prompt).
 */
const FROZEN_TOKEN_GAPS = {
    "breadcrumb.json": ["--ease-standard"],
    "button.json": ["--space-11"],
    "card.json": ["--leading-snug", "--ease-standard"],
    "input.json": ["--font-weight-regular", "--ease-standard"],
    "link.json": ["--space-1", "--space-2"],
    "pagination.json": ["--ease-standard"],
    "skeleton.json": ["--font-sans"],
    "tag.json": ["--color-fg-muted", "--font-sans", "--ease-standard"],
};

/** Mark the contrast row with decision number (value from decision-log, not in §5.6.13-B table). Freeze 1 row. */
const FROZEN_DECISION_ROWS = 1;

/**
 * Only in §5.6 body, not in §5.6.13-B table's measured values (6 measured 2026-11-04).
 * Table is "rows actually referenced by spec"; body-supplemented rows only booked in body for now; M2-10 rewrites docs to complete table.
 * Only subtract, never add: adding a "not in table, only in body" value → FAIL.
 */
const FROZEN_SECTION_ONLY = 4;

/* ───────────────────────── Tools ───────────────────────── */

const problems = [];
const rows = [];
const addCheck = (id, title, ok, detail, detailProblems = []) => {
    rows.push({ id, title, ok, detail, problems: detailProblems });
    if (!ok) problems.push(...detailProblems.map((problem) => `${id} ${problem}`));
};

const designPath = path.join(repoRoot, DESIGN_REL);
if (!existsSync(designPath)) {
    console.error(`FATAL missing ${DESIGN_REL} (root=${repoRoot})`);
    process.exit(1);
}
const design = readFileSync(designPath, "utf8");

/* ───────────────────────── Parse DESIGN.md ───────────────────────── */

const sectionRe = /^#### 5\.6\.(\d+) ([^\n]+)$/gm;
const starts = [];
let match;
while ((match = sectionRe.exec(design)) !== null)
    starts.push({ n: Number(match[1]), name: match[2].trim(), index: match.index });
const sections = new Map();
for (let i = 0; i < starts.length; i++) {
    const end = i + 1 < starts.length ? starts[i + 1].index : design.length;
    sections.set(starts[i].n, { ...starts[i], text: design.slice(starts[i].index, end) });
}

const tableStart = design.indexOf("**B · Contrast measurement");
const tableEnd = design.indexOf("**C · Machine gate", tableStart);
if (tableStart < 0 || tableEnd < 0) {
    console.error(
        "FATAL §5.6.13-B contrast table not found in DESIGN.md (**B · Contrast measurement**... **C · Machine gate**)",
    );
    process.exit(1);
}
const tableText = design.slice(tableStart, tableEnd);
const tableRows = tableText
    .split(/\r?\n/)
    .filter((line) => line.startsWith("|"))
    .filter((line) => !/^\|\s*:?-+/.test(line))
    .map((line) =>
        line
            .split("|")
            .slice(1, -1)
            .map((cell) => cell.trim()),
    )
    .filter((cells) => cells.length >= 5 && cells[0] !== "Scenario");

const measuredNumbers = new Set();
const thresholdNumbers = new Set();
for (const cells of tableRows) {
    for (const number of `${cells[1]} ${cells[2]}`.match(/\d+\.\d+/g) ?? [])
        measuredNumbers.add(number);
    for (const number of cells[3].match(/\d+(?:\.\d+)*/g) ?? []) thresholdNumbers.add(number);
}

/** Extract tokens from a text segment: brace expansion + compact numeric syntax + plain syntax. */
function extractTokens(text) {
    const out = new Set();
    for (const brace of text.matchAll(/--[a-z][a-z0-9-]*(?:\{[^{}\n]+\}[a-z0-9-]*)+/g)) {
        let forms = [brace[0]];
        let changed = true;
        while (changed) {
            changed = false;
            const next = [];
            for (const form of forms) {
                const block = form.match(/\{([^{}]+)\}/);
                if (!block) {
                    next.push(form);
                    continue;
                }
                changed = true;
                for (const alternative of block[1].split("|")) {
                    next.push(
                        form.slice(0, block.index) +
                            alternative +
                            form.slice(block.index + block[0].length),
                    );
                }
            }
            forms = next;
        }
        for (const form of forms) out.add(form);
    }
    for (const line of text.split(/\r?\n/)) {
        const compact = /(--[a-z][a-z0-9-]*?-)(\d+(?:\.\d+)?)((?:\s*\/\s*\d+(?:\.\d+)?)+)/g;
        let compactMatch;
        while ((compactMatch = compact.exec(line)) !== null) {
            out.add(compactMatch[1] + compactMatch[2]);
            for (const number of compactMatch[3]
                .split("/")
                .map((value) => value.trim())
                .filter(Boolean)) {
                out.add(compactMatch[1] + number);
            }
        }
        for (const token of line.match(/(?<![\w{-])--[a-z][a-z0-9-]*/g) ?? []) {
            if (!token.endsWith("-")) out.add(token);
        }
    }
    return out;
}

/* ───────────────────────── D1–D4 ───────────────────────── */

const dataDir = path.join(repoRoot, DATA_DIR_REL);
if (!existsSync(dataDir)) {
    console.error(`FATAL missing ${DATA_DIR_REL} (root=${repoRoot})`);
    process.exit(1);
}
const dataFiles = readdirSync(dataDir)
    .filter((name) => name.endsWith(".json"))
    .sort();

const specProblems = [];
const sourceProblems = [];
const numberProblems = [];
const tokenProblems = [];
const decisionRows = [];
const sectionOnly = [];
const visitedGaps = new Set();
const rowsSummary = [];

let mismatch = 0;

for (const file of dataFiles) {
    const data = JSON.parse(readFileSync(path.join(dataDir, file), "utf8"));
    const specMatch = /§5\.6\.(\d+)/.exec(data.spec ?? "");
    const section = specMatch ? sections.get(Number(specMatch[1])) : undefined;

    if (!section) {
        specProblems.push(`${file}: spec "${data.spec}" cannot parse §5.6.N`);
        mismatch += 1;
        continue;
    }
    if (section.name.toLowerCase() !== String(data.name).toLowerCase()) {
        specProblems.push(
            `${file}: spec points to §5.6.${section.n} ${section.name}, but name=${data.name}`,
        );
        mismatch += 1;
    }
    const sourcePath = path.join(repoRoot, data.source ?? "");
    if (!data.source || !existsSync(sourcePath)) {
        sourceProblems.push(`${file}, but source file does not exist ${data.source}`);
        mismatch += 1;
    } else {
        const expectedLayer = data.source.includes("/atom/")
            ? "atom"
            : data.source.includes("/molecule/")
              ? "molecule"
              : null;
        if (expectedLayer && data.layer !== expectedLayer) {
            sourceProblems.push(
                `${file}: layer=${data.layer}, but source in /${expectedLayer}/ directory`,
            );
            mismatch += 1;
        }
    }

    const sectionTokens = extractTokens(section.text);
    const sectionNumbers = new Set(section.text.match(/\d+\.\d+/g) ?? []);

    let contrastRows = 0;
    for (const row of data.a11y?.contrast ?? []) {
        contrastRows += 1;
        if (/\bD-\d{4}\b/.test(row.threshold ?? "")) {
            decisionRows.push(`${file}: [${row.pair}] (${row.threshold})`);
            continue;
        }
        for (const key of ["light", "dark"]) {
            const raw = String(row[key] ?? "");
            if (raw.trim().length === 0) {
                numberProblems.push(`${file}: [${row.pair}] ${key} is empty`);
                continue;
            }
            if (
                /[—–]|不适用|未单独测量|not applicable|not measured separately/i.test(raw) &&
                !/\d/.test(raw)
            )
                continue;
            const numbers = raw.match(/\d+\.\d+/g) ?? [];
            const isThreshold = /[≥≤<>]/.test(raw);
            for (const number of numbers) {
                const inTable = isThreshold
                    ? thresholdNumbers.has(number)
                    : measuredNumbers.has(number);
                if (inTable) continue;
                if (sectionNumbers.has(number)) {
                    sectionOnly.push(
                        `${file}: [${row.pair}] ${key}="${raw}" → ${number}(only in §5.6.)${section.n} Body)`,
                    );
                    continue;
                }
                numberProblems.push(
                    `${file}: [${row.pair}] ${key}="${raw}" → ${number} not in §5.6.13-B ${isThreshold ? "threshold" : "measured"} list, nor in §5.6.${section.n} body text`,
                );
            }
        }
    }

    const declared = [
        ...(data.tokens?.color ?? []),
        ...(data.tokens?.metric ?? []),
        ...(data.tokens?.other ?? []),
    ];
    const gaps = declared.filter((token) => !sectionTokens.has(token));
    const frozen = new Set(FROZEN_TOKEN_GAPS[file] ?? []);
    for (const token of gaps) {
        visitedGaps.add(`${file}:${token}`);
        if (!frozen.has(token))
            tokenProblems.push(
                `${file}: ${token} Not in §5.6.${section.n} token allowlist (new drift)`,
            );
    }
    for (const token of frozen) {
        if (!gaps.includes(token))
            tokenProblems.push(
                `${file}: freeze gap ${token} resolved — removed from FROZEN_TOKEN_GAPS (baseline only shrinks)`,
            );
    }

    rowsSummary.push(
        `${file.replace(/\.json$/, "").padEnd(11)} §5.6.${String(section.n).padStart(2, "0")} contrast=${String(contrastRows).padStart(2)} tokens=${String(declared.length).padStart(2)} gaps=${gaps.length}`,
    );
}

mismatch += numberProblems.length + tokenProblems.length + specProblems.length;

addCheck(
    "D1",
    "spec ↔ §5.6.N sections one-to-one",
    specProblems.length === 0,
    `${dataFiles.length} documents · §5.6 sections ${sections.size} items`,
    specProblems,
);
addCheck(
    "D2",
    "source file exists and layer matches directory",
    sourceProblems.length === 0,
    `${dataFiles.length} documents`,
    sourceProblems,
);
const sectionOnlyProblems =
    sectionOnly.length > FROZEN_SECTION_ONLY
        ? sectionOnly.map((row) => `New "body-only" values:${row}`)
        : [];
addCheck(
    "D3",
    "All contrast numbers found in §5.6.13-B / §5.6 body",
    numberProblems.length === 0 && sectionOnlyProblems.length === 0,
    `Measured column ${measuredNumbers.size} values · threshold column ${thresholdNumbers.size} values · body-only ${sectionOnly.length}/${FROZEN_SECTION_ONLY} · decision-number exemptions ${decisionRows.length} Line`,
    [...numberProblems, ...sectionOnlyProblems],
);
addCheck(
    "D4",
    "Token names do not drift (freeze gaps only shrink)",
    tokenProblems.length === 0,
    `Freeze gaps ${Object.values(FROZEN_TOKEN_GAPS).flat().length} items · matched ${visitedGaps.size} items`,
    tokenProblems,
);
if (decisionRows.length > FROZEN_DECISION_ROWS) {
    addCheck(
        "D5",
        "Decision-number exemption rows do not increase",
        false,
        `${decisionRows.length} rows > frozen ${FROZEN_DECISION_ROWS}`,
        decisionRows.map((row) => `New decision-number rows:${row}`),
    );
}

/* ───────────────────────── Output ───────────────────────── */

console.log("R-40 doc drift gate (DESIGN.md §5.6 ↔ _docs/data/*.json)");
console.log(`root: ${repoRoot}`);
console.log(
    `§5.6.13-B table ${tableRows.length} rows · measured values ${measuredNumbers.size} threshold values ${thresholdNumbers.size} items`,
);
console.log("");
for (const line of rowsSummary) console.log(`  ${line}`);
console.log("");
const pad = (text, width) => {
    const visual = [...text].reduce((sum, char) => sum + (/[\u4e00-\u9fff]/.test(char) ? 2 : 1), 0);
    return text + " ".repeat(Math.max(0, width - visual));
};
for (const row of rows) {
    console.log(
        `${row.id.padEnd(4)} ${pad(row.title, 46)} ${row.ok ? "PASS" : "FAIL"}  ${row.detail}`,
    );
    for (const problem of row.problems) console.log(`     - ${problem}`);
}
if (sectionOnly.length) {
    console.log("");
    console.log(
        "Only in §5.6 body text, measured values not yet in §5.6.13-B table (M2-10 filled in):",
    );
    for (const row of sectionOnly) console.log(`  · ${row}`);
}
if (decisionRows.length) {
    console.log("");
    console.log("Decision-number exemptions (values from decision-log, not in §5.6.13-B):");
    for (const row of decisionRows) console.log(`  · ${row}`);
}

const failed = rows.filter((row) => !row.ok);
console.log("");
if (failed.length) {
    console.log(`RESULT FAIL  mismatch=${mismatch}`);
    process.exit(1);
}
console.log(
    `RESULT PASS mismatch=0 docs=${dataFiles.length} Contrast rows=${rowsSummary.reduce((sum, line) => sum + Number(/contrast=\s*(\d+)/.exec(line)?.[1] ?? 0), 0)}`,
);
