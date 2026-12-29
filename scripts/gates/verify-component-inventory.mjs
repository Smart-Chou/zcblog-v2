#!/usr/bin/env node
/**
 * Component inventory gate: `docs/component-inventory.json` is the sole denominator; list vs source mismatch = red.
 * Usage: `node scripts/gates/verify-component-inventory.mjs [--update] [--root <dir>]`; exit 0 = all PASS, 1 = any FAIL.
 */

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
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
const update = argv.includes("--update");
const rel = (p) => path.relative(repoRoot, p);

const INVENTORY_REL = "docs/component-inventory.json";
const REGISTRY_REL = "src/pages/design/_docs/index.ts";
const DATA_DIR_REL = "src/pages/design/_docs/data";
const ATOM_PAGE_DIR_REL = "src/pages/design/atoms";
const UI_DIR_REL = "src/components/UI";
const PAGES_DIR_REL = "src/components/Pages";
const CONTENT_DIR_REL = "src/components/Content";
const LEGACY_UI_SLUG_PREFIX = "ui-";

/** Frozen denominator: change here = change P9 caliber, must go through decision-log. */
/**
 * Frozen denominator: change = one explicit denominator change, must state what was added/removed.
 * `UI/Comments.astro` / `UI/TwikooComment.astro` are runtime assembly shells: status=pending, no atom ownership.
 */
const FROZEN_COUNTS = { atom: 11, molecule: 4, ui: 25, layout: 1, "page-organism": 10, total: 51 };

/**
 * Explicit allowlist for 0-ref but still registered as page-organism.
 * Add one entry = one explicit booking; 0-ref page-organism not in table = auto red.
 */
const PENDING_PAGE_ORGANISMS = new Set();

/** Only UI file not in UI doc denominator: pure slot container, no props / states / styles. */
const LAYOUT_SHELLS = {
    "src/components/UI/PostCardShell.astro":
        "Pure slot container (post-card shell), no props / state / styles, does not constitute a documentable UI component (M2-1 accounting)",
};

/**
 * `design_layer` is the layer a component should belong to, distinct from `layer` (the inventory bucket);
 * documented atom/molecule entries come from `data.layer`, and any other UI/Pages component must be listed here.
 */
const DESIGN_LAYERS = {
    "src/components/UI/Archive.astro": ["atom", "Single-line date + title (Q4)"],
    "src/components/UI/Author.astro": ["organism", "~/config + Icon; D4 pending props"],
    "src/components/UI/Badge.astro": ["atom", "Single span + slot (Q4)"],
    "src/components/UI/Button.astro": ["atom", "Single a + slot; duplicates an atom"],
    "src/components/UI/Card.astro": ["atom", "Single-card surface; duplicates an atom"],
    "src/components/UI/CardGrid.astro": ["molecule", "Composite Card (Q3)"],
    "src/components/UI/Comments.astro": ["organism", "Routing + two implementations; D4"],
    "src/components/UI/Donate.astro": ["organism", "script + ~/config; D4"],
    "src/components/UI/DonatorsList.astro": ["organism", "~/data adapter; D4"],
    "src/components/UI/EmptyState.astro": ["atom", "Pure props rendering (Q4)"],
    "src/components/UI/EssayItem.astro": ["organism", "~/data adapter; D4"],
    "src/components/UI/FriendApply.astro": ["organism", "Form script + config; D4"],
    "src/components/UI/FriendCard.astro": ["atom", "Pure props rendering (Q4)"],
    "src/components/UI/FriendPill.astro": ["atom", "Single card + Icon (Q3)"],
    "src/components/UI/Heatmap.astro": ["atom", "Container; behavior at page layer"],
    "src/components/UI/Hitokoto.astro": ["organism", "Script fetch (Q2)"],
    "src/components/UI/Notice.astro": ["organism", "script + ~/config; D4"],
    "src/components/UI/PageHeader.astro": ["atom", "Title/Subtitle (Q4)"],
    "src/components/UI/QrCard.astro": ["atom", "Single card + Icon (Q3)"],
    "src/components/UI/Search.astro": ["organism", "Script modal (Q2)"],
    "src/components/UI/ServiceCard.astro": ["organism", "config + Icon; D4"],
    "src/components/UI/TwikooComment.astro": ["organism", "Comment script + config; D4"],
    "src/components/UI/TypewriterText.astro": ["organism", "Script animation (Q2)"],
    "src/components/UI/WalineComment.astro": ["organism", "Comment script + config; D4"],
    "src/components/UI/Watermark.astro": ["organism", "canvas script + config; D4"],
    "src/components/UI/PostCardShell.astro": ["layout", "Pure slot container"],
    "src/components/Pages/ArchivesContent.astro": [
        "page",
        "Route name = component name, pending resolution",
    ],
    "src/components/Pages/BangumiContent.astro": [
        "page",
        "Route name = component name, pending resolution",
    ],
    "src/components/Pages/BlogContent.astro": [
        "page",
        "Route name = component name, pending resolution",
    ],
    "src/components/Pages/DonateContent.astro": [
        "page",
        "Route name = component name, pending resolution",
    ],
    "src/components/Pages/DoubanContent.astro": [
        "page",
        "Route name = component name, pending resolution",
    ],
    "src/components/Pages/FriendsContent.astro": [
        "page",
        "Route name = component name, pending resolution",
    ],
    "src/components/Pages/ServicesContent.astro": [
        "page",
        "Route name = component name, pending resolution",
    ],
    "src/components/Pages/TagPostsContent.astro": [
        "page",
        "Route name = component name, pending resolution",
    ],
    "src/components/Pages/TagsIndexContent.astro": [
        "page",
        "Route name = component name, pending resolution",
    ],
    "src/components/Pages/TalksContent.astro": [
        "page",
        "Route name = component name, pending resolution",
    ],
};
const DESIGN_LAYER_VALUES = new Set(["atom", "molecule", "organism", "page", "layout"]);
const designFor = (file) => {
    const entry = DESIGN_LAYERS[file];
    return entry ? { layer: entry[0], basis: entry[1] } : null;
};

const SKIP_DIRS = new Set([
    "node_modules",
    "dist",
    ".git",
    ".astro",
    "test-results",
    "playwright-report",
    ".vite-cache",
    ".wrangler",
]);
const SOURCE_EXT = /\.(astro|ts|tsx|js|mjs)$/;

/* ───────────────────────── Tools ───────────────────────── */

const problems = [];
const rows = [];
const addCheck = (id, title, ok, detail, detailProblems = []) => {
    rows.push({ id, title, ok, detail, problems: detailProblems });
    if (!ok) problems.push(...detailProblems.map((p) => `${id} ${p}`));
};

function walk(dir, out = []) {
    for (const name of readdirSync(dir)) {
        if (SKIP_DIRS.has(name)) continue;
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) walk(full, out);
        else out.push(full);
    }
    return out;
}

/** .astro files under the directory (repo-relative paths); returns an empty array if the directory does not exist or is empty. */
function astroFilesIn(dirRel) {
    const dir = path.join(repoRoot, dirRel);
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
        .filter((name) => name.endsWith(".astro"))
        .map((name) => `${dirRel}/${name}`)
        .sort();
}

const toPosix = (p) => p.split(path.sep).join("/");

/** Generated artifacts must be compatible with CI's `prettier --check .`: format in place after writing. */
function formatWithPrettier(file) {
    const bin = path.join(repoRoot, "node_modules/.bin/prettier");
    if (!existsSync(bin)) return;
    const result = spawnSync(bin, ["--write", "--log-level", "warn", file], {
        cwd: repoRoot,
        stdio: "inherit",
    });
    if (result.status !== 0)
        console.error(
            "prettier --write failed: gate values are unaffected, but the CI lint step will fail",
        );
}

/** Parse registry: import order + DOCS array order + slug from each data/*.json. */
function parseRegistry() {
    const file = path.join(repoRoot, REGISTRY_REL);
    if (!existsSync(file)) return { error: `${REGISTRY_REL} does not exist` };
    const source = readFileSync(file, "utf8");

    const imports = [
        ...source.matchAll(/import\s+([A-Za-z_$][\w$]*)\s+from\s+"\.\/data\/([a-z0-9-]+)\.json";/g),
    ].map((match) => ({ binding: match[1], slug: match[2] }));
    const docsBlock = source.match(
        /export const DOCS: DocEntry\[\] = \[([\s\S]*?)\] as unknown as DocEntry\[\];/,
    );
    if (!docsBlock)
        return {
            error: "index.ts missing `export const DOCS: DocEntry[] = [...] as unknown as DocEntry[];`",
        };
    const docOrder = docsBlock[1]
        .split("\n")
        .map((line) => line.trim().replace(/,$/, ""))
        .filter((line) => line.length > 0 && !line.startsWith("//"));

    const bindingToSlug = new Map(imports.map((item) => [item.binding, item.slug]));
    const order = docOrder.map((binding) => bindingToSlug.get(binding)).filter(Boolean);

    const slugProblems = [];
    if (imports.length !== 15)
        slugProblems.push(`data/*.json import ${imports.length} items (expected 15)`);
    if (order.length !== docOrder.length) {
        slugProblems.push(
            `DOCS array has ${docOrder.length - order.length} items missing corresponding data/*.json import`,
        );
    }
    const dup = order.filter((slug, index) => order.indexOf(slug) !== index);
    if (dup.length) slugProblems.push(`registry slug duplicates:${[...new Set(dup)].join(", ")}`);

    const dataProblems = [];
    const docs = [];
    for (const slug of order) {
        const dataFile = path.join(repoRoot, DATA_DIR_REL, `${slug}.json`);
        if (!existsSync(dataFile)) {
            dataProblems.push(`missing data file ${DATA_DIR_REL}/${slug}.json`);
            continue;
        }
        const data = JSON.parse(readFileSync(dataFile, "utf8"));
        if (data.slug !== slug) dataProblems.push(`${slug}.json slug is "${data.slug}"`);
        docs.push({ slug, data, file: toPosix(path.relative(repoRoot, dataFile)) });
    }
    const extra = existsSync(path.join(repoRoot, DATA_DIR_REL))
        ? readdirSync(path.join(repoRoot, DATA_DIR_REL))
              .filter((name) => name.endsWith(".json"))
              .map((name) => name.replace(/\.json$/, ""))
              .filter((slug) => !order.includes(slug))
        : [];
    if (extra.length) dataProblems.push(`unregistered JSON under data/:${extra.join(", ")}`);

    return { source, order, docs, problems: [...slugProblems, ...dataProblems] };
}

/** Import specifier → repo-relative path (handles only ~/ and relative paths). */
function resolveSpecifier(specifier, importerRel) {
    if (specifier.startsWith("~/"))
        return toPosix(path.posix.normalize(`src/${specifier.slice(2)}`));
    if (specifier.startsWith("./") || specifier.startsWith("../")) {
        const base = path.posix.dirname(importerRel);
        return toPosix(path.posix.normalize(path.posix.join(base, specifier)));
    }
    return null;
}

/** Component references under src/: number of files importing it (usage_count) + tag occurrences (usage_tags). */
function buildUsageIndex() {
    const index = new Map(); // targetRel → { files: Set, tags: number }
    const files = walk(path.join(repoRoot, "src")).filter((file) => SOURCE_EXT.test(file));
    for (const file of files) {
        const importerRel = toPosix(path.relative(repoRoot, file));
        const source = readFileSync(file, "utf8");
        const imports = [
            ...source.matchAll(
                /import\s+([A-Za-z_$][\w$]*)\s*(?:,\s*\{[^}]*\})?\s+from\s+["']([^"']+)["']/g,
            ),
        ];
        for (const [, binding, specifier] of imports) {
            const target = resolveSpecifier(specifier, importerRel);
            if (!target || target === importerRel) continue;
            const tags = (source.match(new RegExp(`<${binding}(?=[\\s/>])`, "g")) ?? []).length;
            const entry = index.get(target) ?? { files: new Set(), tags: 0 };
            entry.files.add(importerRel);
            entry.tags += tags;
            index.set(target, entry);
        }
    }
    return index;
}

const usageIndex = buildUsageIndex();
const usageOf = (fileRel) => {
    const entry = usageIndex.get(fileRel);
    return { usage_count: entry ? entry.files.size : 0, usage_tags: entry ? entry.tags : 0 };
};

const componentName = (fileRel) => path.posix.basename(fileRel, ".astro");
const slugFor = (name, atomSlugs) => {
    const base = name.toLowerCase();
    return atomSlugs.has(base) ? `${LEGACY_UI_SLUG_PREFIX}${base}` : base;
};

/* ───────────────────────── Generation Manifest ───────────────────────── */

function buildInventory(registry) {
    const atomSlugs = new Set(registry.order);
    const components = [];

    for (const { slug, data } of registry.docs) {
        const file = data.source;
        components.push({
            slug,
            name: data.name,
            kind: data.layer,
            layer: data.layer,
            file,
            spec: data.spec,
            design_layer: data.layer,
            design_layer_basis: `${data.spec.replace(/^DESIGN\.md /, "")} · §4.5 Layer Table`,
            doc_url: `/design/atoms/${slug}/`,
            doc_page: `${ATOM_PAGE_DIR_REL}/${slug}.astro`,
            status: "documented",
            ...usageOf(file),
        });
    }

    const uiFiles = readdirSync(path.join(repoRoot, UI_DIR_REL))
        .filter((name) => name.endsWith(".astro"))
        .sort()
        .map((name) => `${UI_DIR_REL}/${name}`);

    for (const file of uiFiles) {
        if (LAYOUT_SHELLS[file]) continue;
        const name = componentName(file);
        const slug = slugFor(name, atomSlugs);
        const design = designFor(file);
        components.push({
            slug,
            name,
            kind: "ui",
            layer: "ui",
            file,
            design_layer: design?.layer ?? null,
            design_layer_basis: design?.basis ?? null,
            doc_url: `/design/components/${slug}/`,
            doc_page: null,
            status: "pending",
            ...usageOf(file),
        });
    }

    for (const file of Object.keys(LAYOUT_SHELLS).sort()) {
        const name = componentName(file);
        const design = designFor(file);
        components.push({
            slug: slugFor(name, atomSlugs),
            name,
            kind: null,
            layer: "layout",
            file,
            design_layer: design?.layer ?? null,
            design_layer_basis: design?.basis ?? null,
            doc_url: null,
            doc_page: null,
            status: "excluded",
            reason: LAYOUT_SHELLS[file],
            ...usageOf(file),
        });
    }

    const organismFiles = readdirSync(path.join(repoRoot, PAGES_DIR_REL))
        .filter((name) => name.endsWith(".astro"))
        .sort()
        .map((name) => `${PAGES_DIR_REL}/${name}`);

    for (const file of organismFiles) {
        const name = componentName(file);
        const design = designFor(file);
        components.push({
            slug: slugFor(name, atomSlugs),
            name,
            kind: null,
            layer: "page-organism",
            file,
            design_layer: design?.layer ?? null,
            design_layer_basis: design?.basis ?? null,
            doc_url: null,
            doc_page: null,
            status: "debt",
            ...usageOf(file),
        });
    }

    const counts = {};
    for (const component of components)
        counts[component.layer] = (counts[component.layer] ?? 0) + 1;
    counts.total = components.length;

    return {
        version: 1,
        generated_by: "node scripts/gates/verify-component-inventory.mjs --update",
        note: "The sole denominator of P9. Component set, slug, doc_url, design_layer are frozen by verify-component-inventory.mjs; usage_count/usage_tags is a snapshot, only --update may rewrite it.",
        counts,
        slug_rules: {
            atom: "atom/molecule keeps short names: button / card / pagination (15 entries = 12 from M1-6 + 3 from M8-6-0)",
            ui: "When legacy UI shares a name with an atom, add the `ui-` prefix: ui-button / ui-card; otherwise same rules as atoms",
            layout: "Pure slot containers under UI/ with no props / state / styles are excluded from the UI doc denominator, marked status=excluded with a reason",
            doc_url: { atom: "/design/atoms/<slug>/", ui: "/design/components/<slug>/" },
        },
        components,
    };
}

/** Ignore usage snapshots when comparing manifests (they are variable measurements). */
const withoutUsage = (inventory) => ({
    ...inventory,
    components: inventory.components.map(({ usage_count, usage_tags, ...rest }) => rest),
});

/* ───────────────────────── Read Registry + Manifest ───────────────────────── */

const registry = parseRegistry();
if (registry.error) {
    console.error(`FATAL ${registry.error}`);
    process.exit(1);
}

const generated = buildInventory(registry);
const inventoryPath = path.join(repoRoot, INVENTORY_REL);

if (update) {
    writeFileSync(inventoryPath, `${JSON.stringify(generated, null, 4)}\n`, "utf8");
    formatWithPrettier(inventoryPath);
    console.log(`updated ${INVENTORY_REL}: ${generated.components.length} components`);
    for (const [layer, count] of Object.entries(generated.counts))
        console.log(`  ${layer.padEnd(14)} ${count}`);
    process.exit(0);
}

if (!existsSync(inventoryPath)) {
    console.error(
        `FATAL missing ${INVENTORY_REL}; run node scripts/gates/verify-component-inventory.mjs --update first`,
    );
    process.exit(1);
}
const inventory = JSON.parse(readFileSync(inventoryPath, "utf8"));
const components = Array.isArray(inventory.components) ? inventory.components : [];

/* ───────────────────────── I1 registry ───────────────────────── */

addCheck(
    "I1",
    "registry 15 entries resolvable (DOCS ↔ data/*.json)",
    registry.problems.length === 0 && registry.order.length === 15,
    `docs=${registry.order.length}/15`,
    registry.problems,
);

/* ───────────────────────── I2 atoms ───────────────────────── */

const atomProblems = [];
const atoms = components.filter(
    (component) => component.layer === "atom" || component.layer === "molecule",
);
for (const { slug, data } of registry.docs) {
    const entry = atoms.find((component) => component.slug === slug);
    if (!entry) {
        atomProblems.push(`manifest missing atom records:${slug}`);
        continue;
    }
    if (entry.kind !== data.layer)
        atomProblems.push(`${slug}: kind=${entry.kind}, data.layer=${data.layer}`);
    if (entry.file !== data.source)
        atomProblems.push(`${slug}: file=${entry.file}, data.source=${data.source}`);
    if (entry.doc_url !== `/design/atoms/${slug}/`)
        atomProblems.push(`${slug}: doc_url should be /design/atoms/${slug}/`);
    if (!existsSync(path.join(repoRoot, entry.doc_page ?? "")))
        atomProblems.push(`${slug}: doc page does not exist ${entry.doc_page}`);
}
for (const entry of atoms) {
    if (!registry.order.includes(entry.slug))
        atomProblems.push(`manifest extra atom records:${entry.slug}`);
}
const atomCount = atoms.filter((component) => component.layer === "atom").length;
const moleculeCount = atoms.filter((component) => component.layer === "molecule").length;
addCheck(
    "I2",
    "atoms = registry 15 (11 atom + 4 molecule), doc_url matches pages",
    atomProblems.length === 0 && atoms.length === 15 && atomCount === 11 && moleculeCount === 4,
    `atom=${atomCount} molecule=${moleculeCount} total=${atoms.length}`,
    atomProblems,
);

/* ───────────────────────── I3 legacy UI + layout ───────────────────────── */

const uiProblems = [];
const uiFiles = readdirSync(path.join(repoRoot, UI_DIR_REL))
    .filter((name) => name.endsWith(".astro"))
    .map((name) => `${UI_DIR_REL}/${name}`)
    .sort();
const registeredUi = components.filter(
    (component) => component.layer === "ui" || component.layer === "layout",
);
const registeredUiFiles = new Set(registeredUi.map((component) => component.file));
for (const file of uiFiles) {
    if (!registeredUiFiles.has(file))
        uiProblems.push(
            `unregistered UI files:${file}(new components must enter manifest, P9 denominator sync)`,
        );
}
for (const component of registeredUi) {
    if (!uiFiles.includes(component.file))
        uiProblems.push(`manifest files no longer exist:${component.file}`);
}
for (const component of registeredUi.filter((entry) => entry.layer === "ui")) {
    for (const key of ["slug", "file", "layer", "usage_count", "doc_url", "status"]) {
        if (component[key] === undefined || component[key] === null || component[key] === "") {
            uiProblems.push(`${component.slug ?? component.file}: missing field ${key}`);
        }
    }
    if (component.doc_url !== `/design/components/${component.slug}/`) {
        uiProblems.push(
            `${component.slug}: doc_url should be /design/components/${component.slug}/`,
        );
    }
    if (component.status !== "pending" && component.status !== "dead") {
        uiProblems.push(
            `${component.slug}: status must be pending / dead, tested in practice "${component.status}"`,
        );
    }
}
for (const component of registeredUi.filter((entry) => entry.layer === "layout")) {
    if (!LAYOUT_SHELLS[component.file])
        uiProblems.push(`${component.file}: not in layout shell whitelist, cannot layer=layout`);
    if (component.status !== "excluded" || !component.reason)
        uiProblems.push(`${component.file}: layout must have status=excluded and reason`);
    if (component.doc_url !== null)
        uiProblems.push(`${component.file}: layout has no docs, doc_url must be null`);
}
const contentFiles = astroFilesIn(CONTENT_DIR_REL);
for (const file of contentFiles) {
    uiProblems.push(
        `src/components/Content/ no longer accepts components:${file}(move to src/components/UI/ or Pages/, and sync P9 denominator)`,
    );
}
const uiCount = registeredUi.filter((entry) => entry.layer === "ui").length;
const layoutCount = registeredUi.filter((entry) => entry.layer === "layout").length;
addCheck(
    "I3",
    `legacy UI ${FROZEN_COUNTS.ui} entries + 1 layout shell, UI/ files 100% registered, Content/ must be empty`,
    uiProblems.length === 0 &&
        uiCount === FROZEN_COUNTS.ui &&
        layoutCount === 1 &&
        registeredUiFiles.size === uiFiles.length,
    `ui=${uiCount} layout=${layoutCount} files=${uiFiles.length} content=${contentFiles.length}`,
    uiProblems,
);

/* ───────────────────────── I4 page-organism ───────────────────────── */

const organismProblems = [];
const organismFiles = readdirSync(path.join(repoRoot, PAGES_DIR_REL))
    .filter((name) => name.endsWith(".astro"))
    .map((name) => `${PAGES_DIR_REL}/${name}`)
    .sort();
const organisms = components.filter((component) => component.layer === "page-organism");
const registeredOrganismFiles = new Set(organisms.map((component) => component.file));
for (const file of organismFiles) {
    if (!registeredOrganismFiles.has(file))
        organismProblems.push(`unregistered page-organism:${file}`);
}
for (const component of organisms) {
    if (!organismFiles.includes(component.file))
        organismProblems.push(`manifest files no longer exist:${component.file}`);
    if (component.status !== "debt")
        organismProblems.push(`${component.slug}: page-organism status must be debt`);
    if (component.doc_url !== null)
        organismProblems.push(`${component.slug}: page-organism has no docs, doc_url must be null`);
}
addCheck(
    "I4",
    `page-organism debt ${FROZEN_COUNTS["page-organism"]} entries all registered (count only, no docs)`,
    organismProblems.length === 0 && organisms.length === FROZEN_COUNTS["page-organism"],
    `page-organism=${organisms.length}`,
    organismProblems,
);

/* ───────────────────────── I5 Slug Conflict Rules ───────────────────────── */

const slugProblems = [];
const seenSlugs = new Map();
for (const component of components) {
    if (seenSlugs.has(component.slug)) {
        slugProblems.push(
            `slug duplicates:${component.slug} (${seenSlugs.get(component.slug)} / ${component.file})`,
        );
    }
    seenSlugs.set(component.slug, component.file);
}
const atomSlugs = new Set(registry.order);
for (const component of components.filter((entry) => entry.layer === "ui")) {
    if (atomSlugs.has(component.name.toLowerCase())) {
        if (!component.slug.startsWith(LEGACY_UI_SLUG_PREFIX)) {
            slugProblems.push(
                `${component.name}: same name as atom, legacy UI must add ui- prefix (actual ${component.slug})`,
            );
        }
    } else if (component.slug !== component.name.toLowerCase()) {
        slugProblems.push(
            `${component.name}: slug should be ${component.name.toLowerCase()}, actual ${component.slug}`,
        );
    }
}
for (const slug of ["ui-button", "ui-card"]) {
    if (!components.some((component) => component.slug === slug))
        slugProblems.push(`missing conflict rule example ${slug}`);
}
for (const slug of ["button", "card", "pagination"]) {
    const entry = components.find((component) => component.slug === slug);
    if (!entry || !["atom", "molecule"].includes(entry.layer)) {
        slugProblems.push(
            `short name ${slug} must be reserved for atom/molecule (actual ${entry ? entry.layer : "missing"})`,
        );
    }
}
addCheck(
    "I5",
    "slug unique + same-name conflict rule (ui-button / ui-card)",
    slugProblems.length === 0,
    `slug total=${seenSlugs.size} duplicates=${seenSlugs.size === components.length ? 0 : components.length - seenSlugs.size}`,
    slugProblems,
);

/* ───────────────────────── I6 counts ───────────────────────── */

const countProblems = [];
const measured = {};
for (const component of components)
    measured[component.layer] = (measured[component.layer] ?? 0) + 1;
measured.total = components.length;
for (const [layer, expected] of Object.entries(FROZEN_COUNTS)) {
    if (measured[layer] !== expected)
        countProblems.push(`${layer}: measured ${measured[layer] ?? 0}, frozen value ${expected}`);
}
for (const [layer, expected] of Object.entries(inventory.counts ?? {})) {
    if (measured[layer] !== expected)
        countProblems.push(
            `manifest self-reported ${layer}=${expected}, actual ${measured[layer] ?? 0}`,
        );
}
const expectedDetail = Object.entries(FROZEN_COUNTS)
    .map(([layer, count]) => `${layer}=${count}`)
    .join(" ");
addCheck(
    "I6",
    "denominator frozen (counts = measured = manifest)",
    countProblems.length === 0,
    expectedDetail,
    countProblems,
);

/* ───────────────────────── I7 Manifest Freshness + Usage ───────────────────────── */

const freshnessProblems = [];
const expected = withoutUsage(generated);
const actual = withoutUsage(inventory);
if (JSON.stringify(expected) !== JSON.stringify(actual)) {
    const expectedBySlug = new Map(
        expected.components.map((component) => [component.slug, component]),
    );
    const actualBySlug = new Map(actual.components.map((component) => [component.slug, component]));
    for (const slug of expectedBySlug.keys()) {
        if (!actualBySlug.has(slug)) freshnessProblems.push(`manifest missing ${slug}`);
        else if (
            JSON.stringify(expectedBySlug.get(slug)) !== JSON.stringify(actualBySlug.get(slug))
        ) {
            freshnessProblems.push(
                `${slug}: manifest inconsistent with source (run --update to recalc)`,
            );
        }
    }
    for (const slug of actualBySlug.keys()) {
        if (!expectedBySlug.has(slug)) freshnessProblems.push(`manifest extra ${slug}`);
    }
    if (JSON.stringify(expected.slug_rules) !== JSON.stringify(actual.slug_rules)) {
        freshnessProblems.push("slug_rules inconsistent with script rules");
    }
}
addCheck(
    "I7a",
    "manifest consistent with source (component set / slug / doc_url / status)",
    freshnessProblems.length === 0,
    `${components.length} items`,
    freshnessProblems,
);

const usageProblems = [];
const staleUsage = [];
for (const component of generated.components) {
    const stored = components.find((entry) => entry.slug === component.slug);
    if (!stored) continue;
    if (
        stored.usage_count !== component.usage_count ||
        stored.usage_tags !== component.usage_tags
    ) {
        staleUsage.push(
            `${component.slug}: ${stored.usage_count}/${stored.usage_tags} → ${component.usage_count}/${component.usage_tags}`,
        );
    }
    // page-organism is a "debt list", not a usage list; status=debt only indicates missing documentation.
    // Unwired shells must be explicitly added to the allowlist; zero references and not on the allowlist = error.
    if (component.layer === "page-organism" && PENDING_PAGE_ORGANISMS.has(component.slug)) continue;
    if (component.usage_count === 0 && component.status !== "dead") {
        const fix =
            component.layer === "page-organism"
                ? "delete, or add to PENDING_PAGE_ORGANISMS whitelist"
                : "delete or mark status dead then register";
        usageProblems.push(`${component.slug}: 0 references (${component.file})——${fix}`);
    }
}
addCheck(
    "I7b",
    "usage snapshot (0 refs = red)",
    usageProblems.length === 0,
    `0 refs =${usageProblems.length} snapshot expired =${staleUsage.length}${staleUsage.length ? " (run --update)" : ""}`,
    [...usageProblems, ...staleUsage.map((item) => `snapshot expired ${item}`)],
);

/* ───────────────────────── I8 Design Layer ───────────────────────── */

const designProblems = [];
const designCounts = {};
const registeredFiles = new Set(components.map((component) => component.file));
for (const file of Object.keys(DESIGN_LAYERS)) {
    if (!registeredFiles.has(file))
        designProblems.push(`layer table has unregistered components:${file}`);
}
for (const component of components) {
    const designLayer = component.design_layer;
    if (!designLayer || !DESIGN_LAYER_VALUES.has(designLayer)) {
        designProblems.push(
            `${component.slug}: design_layer missing or invalid (${designLayer ?? "null"}) — add a row in DESIGN_LAYERS`,
        );
        continue;
    }
    if (!component.design_layer_basis?.trim())
        designProblems.push(`${component.slug}: missing design_layer_basis (layering criteria)`);
    designCounts[designLayer] = (designCounts[designLayer] ?? 0) + 1;
    if (component.layer === "atom" || component.layer === "molecule") {
        if (designLayer !== component.kind)
            designProblems.push(
                `${component.slug}: design_layer=${designLayer}, documented level =${component.kind}`,
            );
    }
    if (component.layer === "page-organism" && designLayer !== "page")
        designProblems.push(`${component.slug}: page-organism design level must be page`);
    if (component.layer === "layout" && designLayer !== "layout")
        designProblems.push(`${component.slug}: layout shell design level must be layout`);
}
const designDetail = ["atom", "molecule", "organism", "page", "layout"]
    .map((layer) => `${layer}=${designCounts[layer] ?? 0}`)
    .join(" ");
addCheck(
    "I8",
    "design level covered (§4.2 four questions)",
    designProblems.length === 0,
    designDetail,
    designProblems,
);

/* ───────────────────────── Output ───────────────────────── */

const pad = (text, width) => {
    const visual = [...text].reduce((sum, char) => sum + (/[\u4e00-\u9fff]/.test(char) ? 2 : 1), 0);
    return text + " ".repeat(Math.max(0, width - visual));
};

console.log("M2-1 component inventory gate (P9 denominator)");
console.log(`root: ${repoRoot}`);
console.log("");
for (const row of rows) {
    console.log(
        `${row.id.padEnd(4)} ${pad(row.title, 46)} ${row.ok ? "PASS" : "FAIL"}  ${row.detail}`,
    );
    for (const problem of row.problems) console.log(`     - ${problem}`);
}
if (staleUsage.length) {
    console.log("");
    console.log(
        "usage snapshot update (node scripts/gates/verify-component-inventory.mjs --update):",
    );
    for (const item of staleUsage) console.log(`  · ${item}`);
}

const failed = rows.filter((row) => !row.ok);
console.log("");
if (failed.length) {
    console.log(`RESULT FAIL  ${failed.length}/${rows.length} item failed`);
    process.exit(1);
}
console.log(
    `RESULT PASS  atoms=${atoms.length} ui=${uiCount} page-organisms=${organisms.length} layout=${layoutCount} dup=0 total=${components.length}`,
);
