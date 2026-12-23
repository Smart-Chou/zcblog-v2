#!/usr/bin/env node
/**
 * verify-entities.mjs — Presentation Layer Entity Contract Gate (M2-7a; M2-7b extended to devices / games)
 *
 * Usage
 *  node scripts/gates/verify-entities.mjs # validate
 *  node scripts/gates/verify-entities.mjs --json # with machine-readable summary (for CI archive)
 *  VERIFY_ENTITIES_TODAY=2027-01-01 node … # pin freshness baseline (negative self-test / demo)
 *
 * Exit codes: 0 = all PASS (warnings don't affect); 1 = any FAIL
 *
 * Gate checklist
 *  E1 data file exists and exports array + meta
 *  E2 schema passes (`src/types/entities.ts` validate for that entity; meta must include owner)
 *  E2b optional fields present-only: `spec.optionalFields` per-field defaults must still be valid (conditional required fields deleted together with trigger fields)
 *  E2c contract version assertion: `ENTITY_CONTRACT_VERSION` must equal gate expected value; `--json` summary includes `contractVersion`
 *  E3 entry id unique (prerequisite for page anchors and dedup)
 *  E4 page route exists (both zh + en required)
 *  E5 nav entry exists (`src/config/ui.ts`'s navLinks)
 *  E6 empty data buildable: [] → empty state, no exception
 *  E7 freshness warning: meta or any entry > 180 days → WARN (**not fail**, rule 3 of 14 §7)
 *  E8 negative self-check (data-driven): auto-generate "per-field deletion" samples from registry + each spec's `requiredFields`,
 *  then layer each spec's built-in `negatives()` value-level bad samples; legacy data must be judged stale and not fail
 *  E9 optional field negative self-check (gate-generated): type error / enum out of range / regex / numeric overflow / cross-field contradiction,
 *  samples assembled from `sample()` + `optionalFields` declarations; no hard-coded samples in gate
 *  E10 referential integrity: `Skill.relatedProjects ⊂ projects.id` dangling = FAIL; `relatedArticles` content repo unavailable → WARN
 *  E11 real data `dropped = 0` hard assertion (per entity into `--json` and report header)
 *
 * E8 why data-driven (M2-7a co-signed): old version hard-coded bad samples in two validators; new entity passed even if
 * validator was a no-op. Now add entity = one line in ENTITIES + spec provides requiredFields
 * and sample(), negative coverage auto-grows; missing → red.
 *
 * Design trade-off: runtime (pages) tolerant of bad entries (drop + error state), CI strict on bad entries (dropped > 0 → red).
 * Both share same validator, avoiding "page runs, gate says ok, data actually rotten".
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import ts from "typescript";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const rel = (p) => path.relative(repoRoot, p);
const argv = process.argv.slice(2);
const asJson = argv.includes("--json");

const TYPES_REL = "src/types/entities.ts";
const UI_CONFIG_REL = "src/config/ui.ts";
const FRESHNESS_DAYS = 180; // Aligned with src/types/entities.ts's ENTITY_FRESHNESS_DAYS (E8 cross-checks)
const EXPECTED_CONTRACT_VERSION = 2; // M8-1b: contract v2 is prerequisite for data contract v2; downgrade must make gate red first

/** Entity registry: add entity only here + provide corresponding spec in contract. */
const ENTITIES = [
    {
        kind: "projects",
        label: "Projects",
        file: "src/data/entities/projects.ts",
        dataExport: "projects",
        metaExport: "projectsMeta",
        specExport: "projectSpec",
        pages: ["src/pages/projects/index.astro", "src/pages/en/projects/index.astro"],
        nav: "/projects/",
    },
    {
        kind: "skills",
        label: "Skill",
        file: "src/data/entities/skills.ts",
        dataExport: "skills",
        metaExport: "skillsMeta",
        specExport: "skillGroupSpec",
        pages: ["src/pages/skills/index.astro", "src/pages/en/skills/index.astro"],
        nav: "/skills/",
    },
    {
        kind: "devices",
        label: "Devices",
        file: "src/data/entities/devices.ts",
        dataExport: "devices",
        metaExport: "devicesMeta",
        specExport: "deviceSpec",
        pages: ["src/pages/devices/index.astro", "src/pages/en/devices/index.astro"],
        nav: "/devices/",
    },
    {
        kind: "games",
        label: "Games",
        file: "src/data/entities/games.ts",
        dataExport: "games",
        metaExport: "gamesMeta",
        specExport: "gameSpec",
        pages: ["src/pages/games/index.astro", "src/pages/en/games/index.astro"],
        nav: "/games/",
    },
    {
        kind: "timeline",
        label: "Timeline",
        file: "src/data/entities/timeline.ts",
        dataExport: "timeline",
        metaExport: "timelineMeta",
        specExport: "timelineSpec",
        pages: ["src/pages/timeline/index.astro", "src/pages/en/timeline/index.astro"],
        nav: "/timeline/",
    },
    {
        kind: "music",
        label: "Music",
        file: "src/data/entities/music.ts",
        dataExport: "music",
        metaExport: "musicMeta",
        specExport: "musicSpec",
        pages: ["src/pages/music/index.astro", "src/pages/en/music/index.astro"],
        nav: "/music/",
    },
    {
        kind: "albums",
        label: "Album",
        file: "src/data/entities/albums.ts",
        dataExport: "albums",
        metaExport: "albumsMeta",
        specExport: "albumSpec",
        pages: ["src/pages/albums/index.astro", "src/pages/en/albums/index.astro"],
        nav: "/albums/",
    },
];

const results = [];
const warnings = [];
const add = (...items) => results.push(...items);
const check = (id, title, detail, problems) => ({
    id,
    title,
    ok: problems.length === 0,
    detail,
    problems,
});
const today = process.env.VERIFY_ENTITIES_TODAY ?? new Date().toISOString().slice(0, 10);

/* ───────────────────────── TS → ESM (run data files directly in node) ───────────────────────── */

const TMP_DIR = path.join(repoRoot, ".astro", "verify-entities");

function transpile(source, fileName) {
    const { outputText } = ts.transpileModule(source, {
        fileName,
        compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2022,
            isolatedModules: true,
            verbatimModuleSyntax: false,
            removeComments: false,
        },
    });
    // Data files use `~/types/entities` for types; transpiled points to same-dir entities.mjs.
    return outputText.replace(/["']~\/types\/entities["']/g, '"./entities.mjs"');
}

async function loadContract() {
    if (!existsSync(path.join(repoRoot, TYPES_REL))) {
        return { ok: false, error: `missing ${TYPES_REL}` };
    }
    rmSync(TMP_DIR, { recursive: true, force: true });
    mkdirSync(TMP_DIR, { recursive: true });

    const typesSource = readFileSync(path.join(repoRoot, TYPES_REL), "utf8");
    writeFileSync(
        path.join(TMP_DIR, "entities.mjs"),
        transpile(typesSource, "entities.ts"),
        "utf8",
    );

    const modules = new Map();
    try {
        const contract = await import(pathToFileURL(path.join(TMP_DIR, "entities.mjs")).href);
        modules.set("entities", contract);

        for (const entity of ENTITIES) {
            const file = path.join(repoRoot, entity.file);
            if (!existsSync(file)) continue;
            const out = path.join(TMP_DIR, `${entity.kind}.mjs`);
            writeFileSync(out, transpile(readFileSync(file, "utf8"), `${entity.kind}.ts`), "utf8");
            modules.set(entity.kind, await import(`${pathToFileURL(out).href}?v=${Date.now()}`));
        }
    } catch (error) {
        return { ok: false, error: `Transform/load failed:${error.message}`, modules };
    }
    return { ok: true, modules };
}

/* ───────────────────────── Per-Entity Validation ───────────────────────── */

function checkEntity(entity, contract, module) {
    const problems = [];
    const stats = { kind: entity.kind, total: 0, dropped: 0, stale: false, ageDays: null };

    if (!module) {
        return {
            ...stats,
            id: `E1-${entity.kind}`,
            problems: [`Missing data file ${entity.file}`],
        };
    }

    const raw = module[entity.dataExport];
    const meta = module[entity.metaExport];
    const spec = contract[entity.specExport];

    if (!spec) problems.push(`Not in contract ${entity.specExport}`);
    if (!Array.isArray(raw)) problems.push(`${entity.dataExport} Not an array`);
    if (!meta || typeof meta !== "object") problems.push(`${entity.metaExport} Missing`);

    if (problems.length > 0) return { ...stats, id: `E1-${entity.kind}`, problems };

    const metaProblems = contract.validateMeta(meta);
    if (metaProblems.length > 0) problems.push(...metaProblems);

    const collection = contract.normalizeCollection(raw, meta, spec, { now: today });
    stats.total = collection.total;
    stats.dropped = collection.dropped;
    stats.stale = collection.stale;
    stats.ageDays = collection.ageDays;
    stats.status = collection.status;
    stats.updated = collection.updated;

    // E2 schema
    if (collection.status === "error") {
        problems.push(
            `Normalization failed (${collection.issue?.code}): ${collection.issue?.detail ?? "unknown"}`,
        );
    }
    if (collection.dropped > 0) {
        problems.push(
            `dropped=${collection.dropped}; bad entries must fix data, not rely on runtime discard`,
        );
        problems.push(...collection.problems.slice(0, 6));
    }

    // E3 id unique
    const seen = new Map();
    for (const item of collection.items) {
        const key = spec.keyOf(item);
        seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    for (const [key, count] of seen) {
        if (count > 1) problems.push(`Duplicate id:${key} (${count} times)`);
    }

    // E4 page
    for (const page of entity.pages) {
        if (!existsSync(path.join(repoRoot, page))) problems.push(`Missing page ${page}`);
    }

    // E5 nav
    const uiConfig = existsSync(path.join(repoRoot, UI_CONFIG_REL))
        ? readFileSync(path.join(repoRoot, UI_CONFIG_REL), "utf8")
        : "";
    if (!uiConfig.includes(`href: "${entity.nav}"`)) {
        problems.push(`${UI_CONFIG_REL} not in navLinks ${entity.nav}`);
    }

    // E7 freshness (warning)
    const staleEntries = [];
    for (const item of collection.items) {
        const updated = spec.updatedOf(item);
        if (!updated) {
            warnings.push(`${entity.kind}[${spec.keyOf(item)}] missing updated date`);
            continue;
        }
        const age = Math.floor(
            (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${updated}T00:00:00Z`)) / 86400000,
        );
        if (age > FRESHNESS_DAYS) staleEntries.push(`${spec.keyOf(item)} ${updated} (${age} days)`);
    }
    if (collection.stale) {
        warnings.push(
            `${entity.kind} overall data ${collection.updated} done ${collection.ageDays} days not updated (threshold ${FRESHNESS_DAYS} days)`,
        );
    }
    for (const entry of staleEntries) warnings.push(`${entity.kind} entries expired:${entry}`);

    return {
        ...stats,
        id: `E1-${entity.kind}`,
        title: `${entity.label} schema`,
        problems,
        detail: `${stats.total} items${stats.dropped ? ` · dropped ${stats.dropped}` : ""} · updated ${collection.updated ?? "—"}${
            collection.ageDays === null ? "" : ` (${collection.ageDays} days)`
        }`,
    };
}

/* ───────────────────────── E6 Empty Data Buildable ───────────────────────── */

function checkEmptyBuild(contract) {
    const problems = [];
    for (const entity of ENTITIES) {
        const spec = contract[entity.specExport];
        if (!spec) continue;
        try {
            const empty = contract.normalizeCollection([], { updated: today }, spec, {
                now: today,
            });
            if (empty.status !== "empty")
                problems.push(`${entity.kind}: [] expected empty, got ${empty.status}`);
            if (empty.total !== 0)
                problems.push(`${entity.kind}: [] total should be 0, got ${empty.total}`);
            const missing = contract.normalizeCollection(undefined, null, spec, { now: today });
            if (missing.status !== "error")
                problems.push(`${entity.kind}: undefined expected error, got ${missing.status}`);
        } catch (error) {
            problems.push(
                `${entity.kind}: empty data normalization throws (${error.message}) — empty data must build`,
            );
        }
    }
    return {
        id: "E6",
        title: "empty data builds",
        ok: problems.length === 0,
        detail: `${ENTITIES.length} entity · [] → empty · undefined → error (no throws)`,
        problems,
    };
}

/* ───────────────────────── E2c Contract Version ───────────────────────── */

function checkContractVersion(contract) {
    const actual = contract.ENTITY_CONTRACT_VERSION;
    return check(
        "E2c",
        "contract version assertion",
        `ENTITY_CONTRACT_VERSION = ${actual}(expected ${EXPECTED_CONTRACT_VERSION}) · --json with contractVersion`,
        actual === EXPECTED_CONTRACT_VERSION
            ? []
            : [
                  `Version ${actual} ≠ ${EXPECTED_CONTRACT_VERSION}: align entities.ts with docs/28 §2.3 first`,
              ],
    );
}

/* ───────────────────────── E2b / E9 Optional Fields ───────────────────────── */

/** `items[0].percent` → `["items", 0, "percent"]`; path syntax only `.` and `[n]`. */
const splitPath = (p) =>
    p
        .replace(/\[(\d+)\]/g, ".$1")
        .split(".")
        .filter(Boolean);
const pathOf = (field) => field.path ?? field.name;
const conditionalNames = (spec) =>
    new Set((spec.optionalFields ?? []).flatMap((field) => field.requires ?? []));

function locate(root, path) {
    const parts = splitPath(path);
    const key = parts.pop();
    const node = parts.reduce((current, part) => current?.[part], root);
    return { node, key, ok: Boolean(node) && typeof node === "object" && key !== undefined };
}

/** Backfill or delete (`undefined` = delete) one/multiple optional fields; fixes clone, sample itself unchanged. */
function settle(fixture, paths, value) {
    const copy = structuredClone(fixture);
    for (const path of paths) {
        const { node, key, ok } = locate(copy, path);
        if (!ok) continue;
        if (value === undefined) delete node[key];
        else node[key] = structuredClone(value);
    }
    return copy;
}

/** Replacement values differing from valid value type: type-error samples auto-generated from current value, not written in contract. */
const WRONG_TYPE = { string: 12345, number: "not-a-number", boolean: "not-a-boolean" };
const wrongType = (value) => WRONG_TYPE[typeof value] ?? "not-an-object";

/**
 * E2b: missing values must be green (conditional required pairs must be deleted together to count as missing); E9: existing values must be validated (type / value boundaries /
 * cross-field contradictions). Bad samples are assembled by the gate, not hard-coded.
 */
function checkOptionalFields(contract) {
    const present = [];
    const negative = [];
    let checked = 0;
    let generated = 0;
    for (const entity of ENTITIES) {
        const spec = contract[entity.specExport];
        const fields = spec?.optionalFields ?? [];
        if (!spec || fields.length === 0) continue;
        const sample = spec.sample();
        const sampleProblems = spec.validate(sample);
        if (sampleProblems.length > 0) {
            present.push(`${entity.kind}: full samples false positive — ${sampleProblems[0]}`);
            continue;
        }
        const conditional = conditionalNames(spec);
        const pathByName = (name) => pathOf(fields.find((item) => item.name === name) ?? { name });
        for (const field of fields) {
            const path = pathOf(field);
            const { node, key, ok } = locate(sample, path);
            if (!ok || node[key] === undefined) {
                present.push(
                    `${entity.kind}: sample() missing optional fields ${path}(E2b/E9 no baseline)`,
                );
                continue;
            }
            const name = field.name;
            const triggers = fields.filter((f) => (f.requires ?? []).includes(name)).map(pathOf);
            const paths = conditional.has(field.name) ? [path, ...triggers] : [path];
            const missing = spec.validate(settle(sample, paths, undefined));
            if (missing.length > 0)
                present.push(
                    `${entity.kind}: default ${paths.join(" + ")} still flagged — ${missing[0]}`,
                );
            checked += 1;

            const alternatives = field.alternatives ?? [];
            const cases = [
                ["type error", settle(sample, [path], wrongType(node[key]))],
                ...(field.invalid ?? []).map((bad) => [
                    `bad value ${JSON.stringify(bad)?.slice(0, 40)}`,
                    settle(sample, [path], bad),
                ]),
                ...(field.requires ?? []).map((name) => [
                    `Missing ${name}`,
                    settle(sample, [pathByName(name)], undefined),
                ]),
                ...(alternatives.length === 0
                    ? []
                    : [
                          [
                              `and ${alternatives.join("+")} both missing`,
                              settle(sample, [path, ...alternatives.map(pathByName)], undefined),
                          ],
                      ]),
            ];
            for (const [label, fixture] of cases) {
                generated += 1;
                if (spec.validate(fixture).length === 0)
                    negative.push(`${entity.kind}: ${field.name} allow "${label}"`);
            }
        }
    }
    return [
        check(
            "E2b",
            "optional field present-only (default must be valid)",
            `${checked} optional fields · default no error`,
            present,
        ),
        check(
            "E9",
            "optional field negative self-check (gate generation)",
            `${generated} generated bad samples all caught`,
            negative,
        ),
    ];
}

/* ───────────────────────── E8 Negative Self-test (Data-driven) ───────────────────────── */

/**
 * Negative samples are no longer hard-coded: each entity's bad sample consists of three parts
 *  ① Delete each field in `requiredFields` once (missing required fields must be detected)
 * ② Also delete fields in the example that are **not** listed in `requiredFields` (deletion must still result in valid syntax)
 *  — Reverse check: fields that are factually required but missing from registration will trigger errors here
 *  ③ `negatives()` for each spec: value-level bad samples like enum out-of-bounds, date formats, and cross-field contradictions
 * ② is the key to this data-driven change: if only ① is checked, a missing field in `requiredFields` will never be discovered.
 */
function checkNegative(contract) {
    const problems = [];
    let generated = 0;

    for (const entity of ENTITIES) {
        const spec = contract[entity.specExport];
        if (!spec) {
            problems.push(`${entity.kind}: not in contract ${entity.specExport}`);
            continue;
        }
        if (typeof spec.sample !== "function" || !Array.isArray(spec.requiredFields)) {
            problems.push(
                `${entity.kind}: ${entity.specExport} : missing sample() or requiredFields (E8 cannot generate negative samples)`,
            );
            continue;
        }

        const sample = spec.sample();
        const sampleProblems = spec.validate(sample);
        if (sampleProblems.length !== 0) {
            problems.push(`${entity.kind}: valid sample false positive — ${sampleProblems[0]}`);
            continue;
        }

        const required = [...spec.requiredFields];
        if (required.length === 0) problems.push(`${entity.kind}: requiredFields empty`);

        for (const field of required) {
            const fixture = { ...sample };
            delete fixture[field];
            generated += 1;
            if (spec.validate(fixture).length === 0)
                problems.push(
                    `${entity.kind}: remove required field ${field} still passes validation (requiredFields and validate disconnected)`,
                );
        }

        const conditional = conditionalNames(spec);
        for (const field of Object.keys(sample)) {
            if (required.includes(field)) continue;
            // Conditional required pairs (affiliateLink ↔ affiliateDisclosure) will trigger errors if deleted individually: positive validation is handled by E2b (paired missing values)
            // and E9 (cross-field contradictions); skipped here to prevent E8 from misidentifying disclosure as 'factually required'.
            if (conditional.has(field)) continue;
            const fixture = { ...sample };
            delete fixture[field];
            generated += 1;
            if (spec.validate(fixture).length !== 0)
                problems.push(
                    `${entity.kind}: field ${field} actually required but not in requiredFields`,
                );
        }

        if (typeof spec.negatives !== "function") {
            problems.push(
                `${entity.kind}: ${entity.specExport} : missing negatives() (value-level bad samples)`,
            );
            continue;
        }
        for (const [name, fixture] of spec.negatives()) {
            generated += 1;
            if (spec.validate(fixture).length === 0)
                problems.push(`${entity.kind}: allow "${name}"`);
        }
    }

    // meta is required (Rule 4 of 14 §7 rules: attribution to person)
    const metaRequired = contract.META_REQUIRED_FIELDS ?? [];
    const validMeta = { updated: today, owner: "someone" };
    const metaProblems = contract.validateMeta(validMeta);
    if (metaProblems.length > 0)
        problems.push(`validateMeta false positive valid meta — ${metaProblems[0]}`);
    if (!metaRequired.includes("owner"))
        problems.push("META_REQUIRED_FIELDS must include owner (14 §7 rule 4)");
    for (const field of metaRequired) {
        const fixture = { ...validMeta };
        delete fixture[field];
        generated += 1;
        if (contract.validateMeta(fixture).length === 0)
            problems.push(
                `meta missing ${field} still passes (META_REQUIRED_FIELDS and validateMeta disconnected)`,
            );
    }

    // Old data must be flagged as stale, but status remains ok (warning, not fail) — validate four entities one by one
    for (const entity of ENTITIES) {
        const spec = contract[entity.specExport];
        if (!spec || typeof spec.sample !== "function") continue;
        const stale = contract.normalizeCollection(
            [spec.sample()],
            { updated: "2020-01-01", owner: "someone" },
            spec,
            {
                now: today,
            },
        );
        if (!stale.stale) problems.push(`${entity.kind}: 2020-01-01 data not flagged stale`);
        if (stale.status !== "ok")
            problems.push(
                `${entity.kind}: stale data status should be ok (warning not fail), got ${stale.status}`,
            );
    }

    if (contract.ENTITY_FRESHNESS_DAYS !== FRESHNESS_DAYS) {
        problems.push(
            `contract threshold ${contract.ENTITY_FRESHNESS_DAYS} and gate threshold ${FRESHNESS_DAYS} inconsistent (both must share source)`,
        );
    }

    return {
        id: "E8",
        title: "negative self-check (data-driven)",
        ok: problems.length === 0,
        detail: `${ENTITIES.length} entity · ${generated} auto-generated bad samples caught · meta required ${metaRequired.join("+")} · stale not fail`,
        problems,
    };
}

/* ───────────────────────── E10 Referential Integrity ───────────────────────── */

/** Reference check: real data and self-test samples share the same logic (= will it 404 if clicked on the page?) */
function checkSkillRefs(groups, projectIds, articleSlugs) {
    const problems = [];
    const warnings = [];
    for (const group of groups) {
        for (const item of group.items ?? []) {
            const where = `skills[${group.id}].${item.name}`;
            for (const id of item.relatedProjects ?? [])
                if (!projectIds.has(id)) problems.push(`${where}.relatedProjects dangling:${id}`);
            for (const slug of item.relatedArticles ?? []) {
                if (articleSlugs === null)
                    warnings.push(
                        `${where}.relatedArticles not validated (content repo unavailable)`,
                    );
                else if (!articleSlugs.has(slug))
                    warnings.push(`${where}.relatedArticles points to missing article:${slug}`);
            }
        }
    }
    return { problems, warnings };
}

function checkReferences(modules) {
    const problems = [];
    const projects = modules.get("projects")?.projects ?? [];
    const projectIds = new Set(projects.map((project) => project.id));
    const dir = path.join(repoRoot, "src/content/article"); // Private content in.gitignore
    const files = existsSync(dir) ? readdirSync(dir).filter((file) => /\.mdx?$/.test(file)) : [];
    const articleSlugs =
        files.length > 0 ? new Set(files.map((file) => file.replace(/\.mdx?$/, ""))) : null;
    const real = checkSkillRefs(modules.get("skills")?.skills ?? [], projectIds, articleSlugs);
    problems.push(...real.problems);
    warnings.push(...real.warnings);

    // Self-test: dangling references must be detected, valid ones must not be misidentified, and bad article slugs must WARN — otherwise, this gate is useless.
    const probe = (extra) =>
        checkSkillRefs(
            [{ id: "probe", items: [{ name: "probe", level: "solid", ...extra }] }],
            projectIds,
            articleSlugs,
        );
    if (probe({ relatedProjects: ["no-such-project"] }).problems.length === 0)
        problems.push("self-check failed: dangling relatedProjects not caught");
    if (projectIds.size > 0 && probe({ relatedProjects: [projects[0].id] }).problems.length > 0)
        problems.push(
            `self-check failed: valid relatedProjects false positive (${projects[0].id})`,
        );
    if (
        articleSlugs !== null &&
        probe({ relatedArticles: ["no-such-article"] }).warnings.length === 0
    )
        problems.push("Self-check failed: non-existent relatedArticles not WARNed");

    const source =
        articleSlugs === null
            ? "Content repo unavailable → relatedArticles downgraded to WARN"
            : `${articleSlugs.size} articles verifiable`;
    return check(
        "E10",
        "Referential integrity (relatedProjects ⊂ projects.id)",
        `${projectIds.size} project.id entries · ${source}`,
        problems,
    );
}

/* ───────────────────────── E11 dropped = 0 ───────────────────────── */

function checkDropped(contract, entityResults) {
    const problems = entityResults
        .filter((result) => result.dropped !== 0)
        .map((result) => `${result.kind}: dropped=${result.dropped}(real data must be 0 per item)`);

    const spec = contract.deviceSpec;
    const probe = contract.normalizeCollection(
        [spec.sample(), { ...spec.sample(), id: "Bad Id" }],
        { updated: today, owner: "someone" },
        spec,
        { now: today },
    );
    if (probe.dropped !== 1)
        problems.push(
            `Self-check failed: after injecting 1 bad entry dropped=${probe.dropped}(expected 1)`,
        );

    const detail = entityResults.map((result) => `${result.kind} ${result.dropped}`).join(" · ");
    return check(
        "E11",
        "Real data dropped = 0 (hard assertion)",
        `${detail} · Self-check counters mutable`,
        problems,
    );
}

/* ───────────────────────── Main Flow ───────────────────────── */

async function main() {
    console.log("zcblog-v2 · Presentation-layer entity gate (M2-7a; M8-1b plus E2b/E2c/E9–E11)");
    console.log(`  repo   ${repoRoot}`);
    console.log(`  Baseline date ${today}(VERIFY_ENTITIES_TODAY overridable)`);
    console.log("");

    const loaded = await loadContract();
    if (!loaded.ok) {
        console.log(`  FAIL E0 Contract load —  ${loaded.error}`);
        rmSync(TMP_DIR, { recursive: true, force: true });
        return 1;
    }
    const contract = loaded.modules.get("entities");
    const entityResults = ENTITIES.map((entity) => {
        const result = checkEntity(entity, contract, loaded.modules.get(entity.kind));
        return { ...result, ok: result.problems.length === 0 };
    });
    console.log(`  Contract version v${contract.ENTITY_CONTRACT_VERSION} · ${TYPES_REL}`);
    console.log(
        `  Real data dropped  ${entityResults.map((r) => `${r.kind} ${r.dropped}`).join(" · ")}`,
    );
    console.log("");

    add(checkContractVersion(contract));
    for (const result of entityResults) add(result);
    add(...checkOptionalFields(contract));
    add(checkEmptyBuild(contract));
    add(checkNegative(contract));
    add(checkReferences(loaded.modules));
    add(checkDropped(contract, entityResults));

    for (const r of results) {
        const mark = r.ok ? "PASS" : "FAIL";
        console.log(`  ${mark}  ${r.id.padEnd(5)} ${r.title}  —  ${r.detail ?? ""}`);
        if (!r.ok) for (const p of r.problems.slice(0, 12)) console.log(`          · ${p}`);
    }

    if (warnings.length > 0) {
        console.log("");
        for (const w of warnings) console.log(`  WARN  ${w}`);
    }

    const passed = results.filter((r) => r.ok).length;
    const failed = results.length - passed;
    console.log("");
    console.log(
        `  result:${passed}/${results.length} PASS · ${failed} FAIL · ${warnings.length} WARN`,
    );
    console.log(
        "  warning does not block build (14 §7 rules 3); only FAIL means data must be fixed.",
    );

    const summary = {
        today,
        contractVersion: contract.ENTITY_CONTRACT_VERSION,
        freshnessDays: FRESHNESS_DAYS,
        entities: results
            .filter((r) => r.kind)
            .map((r) => ({
                kind: r.kind,
                total: r.total,
                dropped: r.dropped,
                updated: r.updated ?? null,
                ageDays: r.ageDays ?? null,
                stale: Boolean(r.stale),
                ok: r.ok,
            })),
        warnings,
        droppedTotal: results.filter((r) => r.kind).reduce((sum, r) => sum + (r.dropped ?? 0), 0),
        passed,
        failed,
    };
    if (asJson) console.log(`\nSUMMARY ${JSON.stringify(summary)}`);

    rmSync(TMP_DIR, { recursive: true, force: true });
    return failed > 0 ? 1 : 0;
}

process.exit(await main());
