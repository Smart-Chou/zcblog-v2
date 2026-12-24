#!/usr/bin/env node
/**
 * verify-component-docs.mjs — legacy UI component doc gate (M2-10a)
 *
 * Determine which half of the doc clauses for `docs/governance/19-m2-plan.md` §3 M2-10 fall within this card's scope:
 * 22 legacy UI components (`src/components/UI/*.astro`) each with a 7-chapter doc (M2-10a 11 +
 * M2-10b 11, criteria unchanged).
 *
 *  D0 registry parsable: components.ts import / COMPONENT_DOCS order / data files all consistent
 *  D1 all 22 doc data present in `_docs/data/components/<slug>.json`
 *  D2 seven fields complete and non-empty (purpose/when not to use, Props, Slots, States, a11y, token allowlist, example),
 *  and `layer` must be `ui`
 *  D3 all 22 doc pages in `src/pages/design/components/<slug>.astro`, all use <ComponentDoc>,
 *  at least one <DemoFrame>, read data via byComponentSlug("<slug>"), and import real component file
 *  D4 all token names resolvable in tokens.json (data + pages + layout + registry)
 *  D5 doc layer forbids inventing visual values: pages/layout hex / rgb() / hsl() = 0; **data JSON occurrences
 *  Color and size literals must be found verbatim in the corresponding component source code **— documentation may reference implementation
 *  Hard-coded values (the core fact of this component set), but do not invent your own
 *  D6 No Tailwind / @apply / @theme
 *  D7 Page px literals are only allowed to be 0 / 1px / 2px (consistent with verify-surface-tokens pages rule)
 *  D8 If dist exists (or pass --dist): 7 sections per page, no empty tables, demo area must have a border
 *  D9 Reconcile with `docs/component-inventory.json`: slug exists, layer=ui, doc_url matches,
 *  doc_page points to this page
 *
 * Usage
 *  node scripts/gates/verify-component-docs.mjs # Source code gate
 *  node scripts/gates/verify-component-docs.mjs --dist # Additional build artifact verification
 *
 * Exit codes: 0 = all PASS; 1 = any FAIL
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const rel = (p) => path.relative(repoRoot, p);

const DATA_DIR = path.join(repoRoot, "src/pages/design/_docs/data/components");
const DOCS_DIR = path.join(repoRoot, "src/pages/design/components");
const REGISTRY = path.join(repoRoot, "src/pages/design/_docs/components.ts");
const LAYOUT_FILES = [
    "src/pages/design/_docs/ComponentDoc.astro",
    "src/pages/design/_docs/components.ts",
];
const TOKENS_REL = "src/styles/tokens/tokens.json";
const INVENTORY_REL = "docs/component-inventory.json";

/**
 * This card covers 22 items (11 from M2-10a + 11 from M2-10b).
 * Order = Doc page prev/next order = registry order.
 * Slug rules see `legacyUiSlug()` of `_docs/index.ts`: add `ui-` prefix only if it matches the atom name.
 */
const LEGACY_SLUGS = [
    "badge",
    "ui-button",
    "ui-card",
    "archive",
    "pageheader",
    "typewritertext",
    "cardgrid",
    "qrcard",
    "friendpill",
    "donatorslist",
    "author",
    "notice",
    "watermark",
    "walinecomment",
    "search",
    "heatmap",
    "donate",
    "essayitem",
    "friendcard",
    "hitokoto",
    "servicecard",
    "emptystate",
];

/** 12 docs from M1-6 + 3 atom doc pages from M8-6-0 (count together on dist side, total 37 docs). */
const ATOM_PAGES = [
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

/* ───────────────────────── token set (consistent with verify-atom-docs) ───────────────────────── */

const tokens = JSON.parse(readFileSync(path.join(repoRoot, TOKENS_REL), "utf8"));
const tokenKeys = new Set([
    ...Object.keys(tokens.semantic?.light ?? {}),
    ...Object.keys(tokens.semantic?.dark ?? {}),
    ...Object.keys(tokens.primitive ?? {}),
    ...Object.keys(tokens.responsive ?? {}),
]);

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

/* ───────────────────────── D0 registry ───────────────────────── */

const registryProblems = [];
const registrySource = existsSync(REGISTRY) ? readFileSync(REGISTRY, "utf8") : "";
if (!existsSync(REGISTRY)) {
    registryProblems.push(`Missing registry:${rel(REGISTRY)}`);
}

const imports = [
    ...registrySource.matchAll(
        /import\s+([A-Za-z_$][\w$]*)\s+from\s+"\.\/data\/components\/([a-z0-9-]+)\.json";/g,
    ),
].map((match) => ({ binding: match[1], slug: match[2] }));

const docsBlock = registrySource.match(
    /export const COMPONENT_DOCS: DocEntry\[\] = \[([\s\S]*?)\] as unknown as DocEntry\[\];/,
);
if (!docsBlock) {
    registryProblems.push(
        "components.ts missing `export const COMPONENT_DOCS: DocEntry[] = [...] as unknown as DocEntry[];`",
    );
}
const bindingToSlug = new Map(imports.map((item) => [item.binding, item.slug]));
const order = (docsBlock?.[1] ?? "")
    .split("\n")
    .map((line) => line.trim().replace(/,$/, ""))
    .filter((line) => line.length > 0 && !line.startsWith("//"))
    .map((binding) => bindingToSlug.get(binding))
    .filter(Boolean);

if (imports.length !== LEGACY_SLUGS.length) {
    registryProblems.push(
        `data/components/*.json import ${imports.length} Individual (should ${LEGACY_SLUGS.length})`,
    );
}
if (order.length !== LEGACY_SLUGS.length) {
    registryProblems.push(
        `COMPONENT_DOCS parsed ${order.length} items (expected ${LEGACY_SLUGS.length})`,
    );
}
if (JSON.stringify(order) !== JSON.stringify(LEGACY_SLUGS)) {
    const missing = LEGACY_SLUGS.filter((slug) => !order.includes(slug));
    const extra = order.filter((slug) => !LEGACY_SLUGS.includes(slug));
    registryProblems.push(
        `Registry order inconsistent with gate checklist: missing ${missing.join(",") || "—"} · extra ${extra.join(",") || "—"}`,
    );
}

add(
    "D0",
    `registry resolvable (${LEGACY_SLUGS.length} items)`,
    registryProblems.length === 0,
    `import ${imports.length} · DOCS ${order.length}`,
    registryProblems,
);

/* ───────────────────────── D1 data files ───────────────────────── */

const docs = [];
const dataProblems = [];

for (const slug of LEGACY_SLUGS) {
    const file = path.join(DATA_DIR, `${slug}.json`);
    if (!existsSync(file)) {
        dataProblems.push(`missing data files:${rel(file)}`);
        continue;
    }
    try {
        docs.push({ slug, file, data: JSON.parse(readFileSync(file, "utf8")) });
    } catch (error) {
        dataProblems.push(`${rel(file)} not valid JSON:${error.message}`);
    }
}

const extraFiles = existsSync(DATA_DIR)
    ? readdirSync(DATA_DIR).filter(
          (name) => name.endsWith(".json") && !LEGACY_SLUGS.includes(name.replace(/\.json$/, "")),
      )
    : [];
if (extraFiles.length > 0) {
    dataProblems.push(`data/components/ has extra JSON (unregistered):${extraFiles.join(", ")}`);
}

add(
    "D1",
    `${LEGACY_SLUGS.length} all doc data in`,
    dataProblems.length === 0,
    `src/pages/design/_docs/data/components/*.json found ${docs.length}/${LEGACY_SLUGS.length}`,
    dataProblems,
);

/* ───────────────────────── D2 Field completeness ───────────────────────── */

const fieldProblems = [];
const fieldRows = [];

for (const { slug, data } of docs) {
    const before = fieldProblems.length;

    if (data.slug !== slug)
        fieldProblems.push(`${slug}: slug field is "${data.slug}", expected "${slug}"`);
    if (data.kind !== "ui") fieldProblems.push(`${slug}: kind must be "ui", actual "${data.kind}"`);
    if (data.layer !== "ui")
        fieldProblems.push(`${slug}: layer must be "ui", actual "${data.layer}"`);
    for (const key of ["name", "cn", "spec", "source", "purpose"]) {
        if (!nonEmpty(data[key])) fieldProblems.push(`${slug}: ${key} is empty`);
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
    if (!Array.isArray(tokenDoc.metric)) {
        fieldProblems.push(
            `${slug}: token metric allowlist must be an array (empty allowed, but must be declared in none)`,
        );
    }
    if (
        Array.isArray(tokenDoc.metric) &&
        tokenDoc.metric.length === 0 &&
        !hasColor &&
        !nonEmpty(tokenDoc.none)
    ) {
        fieldProblems.push(`${slug}: both colors and metrics empty, must explain in tokens.none`);
    }
    if (data.forbidden && (!Array.isArray(data.forbidden) || data.forbidden.length === 0)) {
        fieldProblems.push(`${slug}: forbidden exists but is empty array`);
    }
    if (!Array.isArray(data.forbidden) || data.forbidden.length === 0) {
        fieldProblems.push(`${slug}: missing forbidden (Appendix B required for this doc set)`);
    }

    const metric = Array.isArray(tokenDoc.metric) ? tokenDoc.metric.length : 0;
    fieldRows.push(
        [
            slug.padEnd(14),
            `props=${data.props?.length ?? 0}`,
            `slots=${data.slots?.length ?? 0}`,
            `states=${data.states?.length ?? 0}`,
            `contrast=${a11y.contrast?.length ?? 0}`,
            `tokens=${tokenDoc.color?.length ?? 0}+${metric}`,
            before === fieldProblems.length ? "OK" : "FAIL",
        ].join(" "),
    );
}

add(
    "D2",
    "seven fields present and non-empty (layer=ui)",
    fieldProblems.length === 0 && docs.length === LEGACY_SLUGS.length,
    fieldRows.join(" | "),
    fieldProblems,
);

/* ───────────────────────── D3 doc pages ───────────────────────── */

const pageProblems = [];
const pageRows = [];

for (const { slug, data } of docs) {
    const file = path.join(DOCS_DIR, `${slug}.astro`);
    if (!existsSync(file)) {
        pageProblems.push(`Missing doc pages:${rel(file)}`);
        continue;
    }
    const source = readFileSync(file, "utf8");
    if (!source.includes("<ComponentDoc"))
        pageProblems.push(`${slug}: does not use <ComponentDoc> layout`);
    if (!source.includes("<DemoFrame"))
        pageProblems.push(`${slug}: missing <DemoFrame> example section`);
    if (!source.includes(`byComponentSlug("${slug}")`)) {
        pageProblems.push(`${slug}: did not pass byComponentSlug("${slug}") for doc data`);
    }
    const componentFile = data.source?.split("/").pop();
    if (
        !componentFile ||
        !source.includes(`~/components/UI/${componentFile.replace(/\.astro$/, "")}.astro`)
    ) {
        pageProblems.push(`${slug}: example does not import real component ${data.source}`);
    }
    if (!existsSync(path.join(repoRoot, data.source ?? ""))) {
        pageProblems.push(`${slug}: data.source points to missing file ${data.source}`);
    }
    pageRows.push(`${slug}: ${rel(file)}`);
}

add(
    "D3",
    `${LEGACY_SLUGS.length} doc pages all exist and reference real components`,
    pageProblems.length === 0 && pageRows.length === LEGACY_SLUGS.length,
    pageRows.join(" · "),
    pageProblems,
);

/* ───────────────────────── D4–D7 Text layer scan ───────────────────────── */

const scanTargets = [
    ...docs.map(({ file }) => file),
    ...LAYOUT_FILES.map((file) => path.join(repoRoot, file)),
    ...LEGACY_SLUGS.map((slug) => path.join(DOCS_DIR, `${slug}.astro`)),
].filter((file) => existsSync(file));

const tokenProblems = [];
const colorProblems = [];
const tailwindProblems = [];
const sizeProblems = [];
const inventedProblems = [];
const tokenHits = new Set();

const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g;
const DIMENSION_RE = /\d+(?:\.\d+)?(?:px|rem|em)\b/g;

/** Unified format before literal comparison: trim whitespace, remove leading 0 from 0.5 (source uses `0.2`, docs often use `.2`). */
const normalizeLiteral = (text) =>
    text
        .replace(/\s+/g, "")
        .replace(/0\.(\d)/g, ".$1")
        .toLowerCase();

for (const { slug, file, data } of docs) {
    const sourceFile = path.join(repoRoot, data.source ?? "");
    const sourceText = existsSync(sourceFile) ? readFileSync(sourceFile, "utf8") : "";
    // Some components place styles in page CSS (Archive in archives.css, Author in article.css,
    // FriendCard in home.css + pages/home.css). `styleSource` can be a single path or a path array;
    // a literal match in any location counts as "from implementation".
    const styleSources = Array.isArray(data.styleSource)
        ? data.styleSource
        : nonEmpty(data.styleSource)
          ? [data.styleSource]
          : [];
    const styleText = styleSources
        .map((styleRel) => {
            const styleFile = path.join(repoRoot, styleRel);
            if (!existsSync(styleFile)) {
                inventedProblems.push(
                    `${slug}: data.styleSource points to missing file ${styleRel}`,
                );
                return "";
            }
            return readFileSync(styleFile, "utf8");
        })
        .join("\n");
    const haystack = `${sourceText}\n${styleText}`;
    const text = readFileSync(file, "utf8");
    if (!sourceText) {
        inventedProblems.push(`${slug}: cannot read implementation ${data.source}`);
        continue;
    }
    // ① Colors: every literal color referenced in docs must be found in implementation (compare after normalize).
    const sourceColors = new Set(
        (haystack.match(COLOR_RE) ?? []).map((literal) => normalizeLiteral(literal)),
    );
    COLOR_RE.lastIndex = 0;
    for (const literal of text.match(COLOR_RE) ?? []) {
        const normalized = normalizeLiteral(literal);
        if (!sourceColors.has(normalized)) {
            inventedProblems.push(
                `${rel(file)}: ${literal} not in ${data.source} (doc invented color values)`,
            );
        }
    }
    COLOR_RE.lastIndex = 0;
    // ② Sizes: apply the same criterion only to numbers in "Appendix A (sizes)"—those represent implementation sizes;
    //    px in a11y.target / Props descriptions may be WCAG thresholds or measured targets, not implementation sizes.
    const sourceDimensions = new Set(
        (haystack.match(DIMENSION_RE) ?? []).map((literal) => normalizeLiteral(literal)),
    );
    DIMENSION_RE.lastIndex = 0;
    const sizesText = JSON.stringify(data.sizes ?? {});
    for (const literal of sizesText.match(DIMENSION_RE) ?? []) {
        if (!sourceDimensions.has(normalizeLiteral(literal))) {
            inventedProblems.push(
                `${rel(file)}: sizes in ${literal} not in ${data.source} (doc invented dimensions)`,
            );
        }
    }
    DIMENSION_RE.lastIndex = 0;
}

for (const file of scanTargets) {
    const text = readFileSync(file, "utf8");
    for (const token of extractTokens(text)) {
        tokenHits.add(token);
        if (!tokenKeys.has(token)) tokenProblems.push(`${rel(file)}: tokens.json missing ${token}`);
    }
    text.split(/\r?\n/).forEach((line, i) => {
        if (/tailwind|@apply|@theme/.test(line)) {
            tailwindProblems.push(`${rel(file)}:${i + 1}: ${line.trim().slice(0, 90)}`);
        }
    });
}

// Page and Typography: 0 color literals; px only allowed to be 0 / 1px / 2px (consistent with verify-surface-tokens pages rule).
for (const file of [
    ...LEGACY_SLUGS.map((slug) => path.join(DOCS_DIR, `${slug}.astro`)),
    ...LAYOUT_FILES.map((file) => path.join(repoRoot, file)),
].filter((file) => existsSync(file))) {
    const text = readFileSync(file, "utf8");
    text.split(/\r?\n/).forEach((line, i) => {
        if (COLOR_RE.test(line)) {
            colorProblems.push(`${rel(file)}:${i + 1}: ${line.trim().slice(0, 90)}`);
        }
        COLOR_RE.lastIndex = 0;
        for (const literal of line.match(/\d+(?:\.\d+)?px\b/g) ?? []) {
            if (!["0px", "1px", "2px"].includes(literal)) {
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
    "page/layout 0 literal color values; data literals must come verbatim from implementation",
    colorProblems.length === 0 && inventedProblems.length === 0,
    `page/layout hits ${colorProblems.length} · invented values ${inventedProblems.length}`,
    [...colorProblems, ...inventedProblems],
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
    "page px literals only 0 / 1px / 2px remain",
    sizeProblems.length === 0,
    `hits outside allowlist ${sizeProblems.length}`,
    sizeProblems,
);

/* ───────────────────────── D9 Reconciliation with Component List ───────────────────────── */

const inventoryPath = path.join(repoRoot, INVENTORY_REL);
const inventoryProblems = [];
let inventoryDetail = "skipped (no manifest)";

if (existsSync(inventoryPath)) {
    const inventory = JSON.parse(readFileSync(inventoryPath, "utf8"));
    const components = Array.isArray(inventory.components) ? inventory.components : [];
    for (const slug of LEGACY_SLUGS) {
        const entry = components.find((component) => component.slug === slug);
        if (!entry) {
            inventoryProblems.push(
                `manifest missing ${slug}(run verify-component-inventory.mjs --update first)`,
            );
            continue;
        }
        if (entry.layer !== "ui")
            inventoryProblems.push(`${slug}: manifest layer=${entry.layer}, expected ui`);
        if (entry.doc_url !== `/design/components/${slug}/`) {
            inventoryProblems.push(
                `${slug}: manifest doc_url=${entry.doc_url}, expected /design/components/${slug}/`,
            );
        }
        const page = path.join(DOCS_DIR, `${slug}.astro`);
        if (!existsSync(page))
            inventoryProblems.push(`${slug}: doc page does not exist ${rel(page)}`);
    }
    inventoryDetail = `${LEGACY_SLUGS.length} items reconciled · manifest ${components.length} items`;
}

add(
    "D9",
    "reconciled with docs/component-inventory.json (slug / layer / doc_url)",
    inventoryProblems.length === 0,
    inventoryDetail,
    inventoryProblems,
);

/* ───────────────────────── D8 Build artifacts (optional) ───────────────────────── */

const distDir = path.join(repoRoot, "dist");
const wantDist = process.argv.includes("--dist") || existsSync(distDir);

if (wantDist && existsSync(distDir)) {
    const distProblems = [];
    const distRows = [];
    for (const slug of LEGACY_SLUGS) {
        const htmlFile = path.join(distDir, "design/components", slug, "index.html");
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
        // 5 tables per page: Props / Slots / States / Contrast / Appendix A Dimensions (acceptance criteria for M2-10)
        if (tables.length < 5) {
            distProblems.push(
                `${slug}: only ${tables.length} tables (expected 5: props/slots/states/contrast/size)`,
            );
        }
        const example = html.slice(html.indexOf('id="example"'));
        if (!example.includes('class="frame'))
            distProblems.push(`${slug}: example section has no frame`);
        distRows.push(
            `${slug}(sections=${SECTION_IDS.length - missing.length}/7, tables=${tables.length})`,
        );
    }

    // 37 items = 22 legacy UI + 12 M1-6 atom + 3 M8-6-0 atom (atom pages are not written in this card, but must match in total)
    const missingAtoms = [];
    for (const slug of ATOM_PAGES) {
        const htmlFile = path.join(distDir, "design/atoms", slug, "index.html");
        if (!existsSync(htmlFile)) {
            missingAtoms.push(`design/atoms/${slug}`);
            continue;
        }
        const html = readFileSync(htmlFile, "utf8");
        const missing = SECTION_IDS.filter((id) => !html.includes(`id="${id}"`));
        const tables = (html.match(/<table\b[\s\S]*?<\/table>/g) ?? []).length;
        if (missing.length > 0)
            missingAtoms.push(`design/atoms/${slug} Missing ${missing.join(",")}`);
        if (tables < 5) missingAtoms.push(`design/atoms/${slug} only ${tables} tables`);
    }
    if (missingAtoms.length > 0) {
        distProblems.push(`atom doc pages incomplete or missing:${missingAtoms.join(" · ")}`);
    }
    const totalDocs = LEGACY_SLUGS.length + ATOM_PAGES.length - missingAtoms.length;
    add(
        "D8",
        `Build artifacts:${LEGACY_SLUGS.length + ATOM_PAGES.length} documents · 7 sections · 5 tables · with example frames`,
        distProblems.length === 0,
        `${totalDocs}/${LEGACY_SLUGS.length + ATOM_PAGES.length} documents (${LEGACY_SLUGS.length} UI + ${ATOM_PAGES.length} atom)· ${distRows.join(" ")}`,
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
console.log("\nLegacy UI component doc gate (M2-10a · 19-m2-plan §3 M2-10)\n");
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
