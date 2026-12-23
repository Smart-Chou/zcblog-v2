#!/usr/bin/env node
/**
 * verify-overlay.mjs — M3-5 overlay gate contract (criteria + classifier)
 *
 * Turn the three path categories (T / O / X) in `docs/governance/21-m3-plan.md` §4.1 from docs into runnable criteria:
 * Every rule in site manifest `site.manifest.json` must map to a real file; any tracked file
 * must not be missed (unclassified) nor claimed by two categories at once (ambiguous).
 *
 *  O0 manifest self-consistency: `site.manifest.json` parseable; manifestVersion / theme / classes / anchors present;
 *  theme.version lockstep with root `package.json` version; `changeLog` each entry is
 *  `D-NNNN` + valid date + non-empty description (manifest changes leave trace, R-47 "write decision log" criterion).
 *  O1 full coverage: every file in `git ls-files` hits exactly one category → `classified=N unclassified=0`.
 *  O2 unique ownership: same path must not match both T/O/X → `ambiguous=0`.
 *  O3 rule liveness: every `rules` in T/O hits at least 1 tracked file (dead rule = contract drift, fail);
 *  `reserved` allows 0 hits (reserved for "future" paths, info only).
 *  O4 anchors: each `anchors` in manifest exists and classification matches declaration (covers representative paths for all three sides of T/O/X).
 *  O5 tool parity: `scripts/theme-sync.mjs --list theme|overlay` matches gate counts exactly
 *  (upgrading tool and gate must not each hold a separate source of truth).
 *  O6 probes: 7 synthetic paths (T / O / override / X / unclassified / build dir) must land in expected categories.
 *  O7 example overlay: `apps/<site>/` each overlay field completeness (config 4-piece export set isomorphic with
 *  `theme-template/src/config/*`, ≥1 frontmatter v4 post, ≥1 valid JSON,
 *  no theme code paths) — criteria shared with `scripts/create-site.mjs` via this file's `validateOverlay()` (R-50).
 *
 * Usage
 *  node scripts/gates/verify-overlay.mjs # run O0–O7
 *  node scripts/gates/verify-overlay.mjs --report # extra: print category distribution & planned baseline diff
 *  node scripts/gates/verify-overlay.mjs --root <dir> # run against temp copy (negative tests)
 *
 * Exports (`scripts/theme-sync.mjs` reuses same classifier, `scripts/create-site.mjs` reuses overlay validation):
 *   loadManifest / compileManifest / classifyWith / readTrackedFiles / classifyTracked / validateOverlay
 *
 * Exit codes: 0 = all PASS; 1 = any violation.
 * Summary line fixed as `RESULT PASS  classified=N unclassified=0`, for CI / card acceptance grep.
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const CLASSES = ["T", "O", "X"];
export const MANIFEST_FILE = "site.manifest.json";

/* ───────────────────────── glob → RegExp ───────────────────────── */

const escapeLiteral = (text) => text.replace(/[.+^${}()|[\]\\]/g, "\\$&");

/**
 * Supports `**` (cross-segment), `*` (any within segment, excl. `/`), `?` (single char) wildcards,
 * all anchored at repo root: `src/*.ts` does not match `src/a/b.ts`, `src/**` matches any depth.
 */
export function globToRegExp(glob) {
    const segments = glob.split("/");
    let source = "^";
    segments.forEach((segment, index) => {
        const last = index === segments.length - 1;
        if (segment === "**") {
            source += last ? ".*" : "(?:[^/]+/)*";
            return;
        }
        source += escapeLiteral(segment).replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]");
        if (!last) source += "/";
    });
    return new RegExp(`${source}$`);
}

/* ───────────────────────── Manifest → Build Artifacts ───────────────────────── */

export function loadManifest(root) {
    const file = path.join(root, MANIFEST_FILE);
    if (!existsSync(file)) return { ok: false, problems: [`${MANIFEST_FILE} does not exist`] };
    let manifest;
    try {
        manifest = JSON.parse(readFileSync(file, "utf8"));
    } catch (error) {
        return { ok: false, problems: [`${MANIFEST_FILE} not valid JSON:${error.message}`] };
    }
    const problems = [];
    if (manifest.manifestVersion !== 1)
        problems.push(
            `manifestVersion=${manifest.manifestVersion}, criteria script only accepts 1`,
        );
    for (const field of ["theme", "planBaseline", "classes", "overrides", "anchors", "changeLog"]) {
        if (!(field in manifest)) problems.push(`Missing field ${field}`);
    }
    for (const cls of CLASSES) {
        if (!(cls in (manifest.classes ?? {}))) problems.push(`classes.${cls} does not exist`);
    }
    problems.push(...checkChangeLog(manifest.changeLog));
    return { ok: problems.length === 0, problems, manifest, file };
}

/**
 * `changeLog` criteria (R-47): manifest is sole source of truth, so every manifest change must leave a
 * `{decision, date, summary}` in the file, `decision` pointing to `docs/governance/decision-log.md` entry.
 * Here we only validate shape (template cannot judge "is conclusion correct"), but missing/malformed entries fail hard.
 */
export function checkChangeLog(entryList) {
    const problems = [];
    if (!Array.isArray(entryList) || entryList.length === 0) {
        return ["changeLog missing or empty (every manifest change must leave a decision record)"];
    }
    const seen = new Set();
    let lastDate = "";
    entryList.forEach((entry, index) => {
        const where = `changeLog[${index}]`;
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
            problems.push(`${where} Not an object`);
            return;
        }
        for (const field of ["decision", "date", "summary"]) {
            if (typeof entry[field] !== "string" || !entry[field].trim())
                problems.push(`${where} Missing field ${field}`);
        }
        if (typeof entry.decision === "string" && entry.decision.trim()) {
            if (!/^D-\d{4}$/.test(entry.decision))
                problems.push(`${where}.decision=${entry.decision} Not in D-NNNN format`);
            else if (seen.has(entry.decision))
                problems.push(
                    `${where}.decision=${entry.decision} Duplicate (decision cannot be reused)`,
                );
            seen.add(entry.decision);
        }
        if (typeof entry.date === "string" && entry.date.trim()) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date))
                problems.push(`${where}.date=${entry.date} Not YYYY-MM-DD`);
            else if (lastDate && entry.date < lastDate)
                problems.push(
                    `${where}.date=${entry.date} Earlier than previous entry ${lastDate}(append chronologically)`,
                );
            else lastDate = entry.date;
        }
        if (typeof entry.summary === "string" && entry.summary.trim().length < 8)
            problems.push(`${where}.summary too short, describe what changed in the manifest`);
    });
    return problems;
}

export function compileManifest(manifest) {
    const rules = [];
    for (const cls of CLASSES) {
        const bucket = manifest.classes?.[cls] ?? {};
        for (const glob of bucket.rules ?? [])
            rules.push({ class: cls, glob, re: globToRegExp(glob), required: true });
        for (const glob of bucket.reserved ?? [])
            rules.push({ class: cls, glob, re: globToRegExp(glob), required: false });
    }
    const overrides = new Map();
    const overrideConflicts = [];
    for (const entry of manifest.overrides ?? []) {
        if (overrides.has(entry.path))
            overrideConflicts.push(`In overrides ${entry.path} Duplicate declaration`);
        if (!CLASSES.includes(entry.class))
            overrideConflicts.push(`overrides ${entry.path} of class=${entry.class} Illegal`);
        overrides.set(entry.path, entry.class);
    }
    return { rules, overrides, overrideConflicts };
}

/** Return all categories matching the path (normally exactly 1). */
export function classifyWith(compiled, filePath) {
    const normalized = filePath.replaceAll(path.sep, "/");
    if (compiled.overrides.has(normalized))
        return { classes: [compiled.overrides.get(normalized)], source: "override", matches: [] };
    const matchedClasses = new Set();
    const matches = [];
    for (const rule of compiled.rules) {
        if (!rule.re.test(normalized)) continue;
        matchedClasses.add(rule.class);
        matches.push(rule);
    }
    return { classes: [...matchedClasses], source: matches.length ? "rule" : "none", matches };
}

export function readTrackedFiles(root) {
    try {
        const out = execFileSync("git", ["ls-files", "-z"], {
            cwd: root,
            encoding: "utf8",
            maxBuffer: 64 * 1024 * 1024,
        });
        return { ok: true, files: out.split("\0").filter(Boolean) };
    } catch (error) {
        return { ok: false, error: String(error.message ?? error) };
    }
}

/** Run classification over tracked file set; return counts, unclassified/ambiguous/dead-rule details. */
export function classifyTracked(root, manifest, compiled) {
    const tracked = readTrackedFiles(root);
    if (!tracked.ok) return { ok: false, error: tracked.error };
    const counts = { T: 0, O: 0, X: 0 };
    const unclassified = [];
    const ambiguous = [];
    const ruleHits = new Map(compiled.rules.map((rule) => [rule.glob, 0]));
    let overrideHits = 0;

    for (const file of tracked.files) {
        const result = classifyWith(compiled, file);
        if (result.source === "override") overrideHits += 1;
        for (const rule of result.matches)
            ruleHits.set(rule.glob, (ruleHits.get(rule.glob) ?? 0) + 1);
        if (result.classes.length === 0) {
            unclassified.push(file);
            continue;
        }
        if (result.classes.length > 1) {
            ambiguous.push({ file, classes: result.classes });
            continue;
        }
        counts[result.classes[0]] += 1;
    }

    const deadRules = compiled.rules
        .filter((rule) => rule.required && (ruleHits.get(rule.glob) ?? 0) === 0)
        .map((rule) => `${rule.class} ${rule.glob}`);
    const reservedUnused = compiled.rules
        .filter((rule) => !rule.required && (ruleHits.get(rule.glob) ?? 0) === 0)
        .map((rule) => `${rule.class} ${rule.glob}`);

    return {
        ok: true,
        tracked: tracked.files.length,
        counts,
        classified: counts.T + counts.O + counts.X,
        unclassified,
        ambiguous,
        deadRules,
        reservedUnused,
        overrideHits,
        files: tracked.files,
        manifest,
    };
}

/* ───────────────────────── Overlay Field Completeness (O7 / create-site shared) ───────────────────────── */

/** Site overlay must include 4 config files (§4.2: theme reads only the **values** of these 4 objects). */
export const OVERLAY_CONFIGS = ["site.ts", "feature.ts", "ui.ts", "services.ts"];

/** Theme code paths forbidden inside overlay (overlay holds identity/content/data only, no implementation). */
const OVERLAY_FORBIDDEN = [
    [
        /^src\/(?:components|layouts|pages|utils|scripts|integrations)\//,
        "Theme implementation directory",
    ],
    [/^src\/(?:remark-plugin|rehype-plugin)\//, "Theme markdown pipeline"],
    [/^src\/(?:schemas|types|data\/i18n)\//, "Theme contract / dictionary"],
    [/^src\/content\.config\.ts$/, "Content model contract"],
    [/^src\/config\/index\.ts$/, "Config aggregation entry"],
    [/^packages\//, "Theme package"],
];

/** frontmatter v4 required fields (the three with min(1) in `src/content.config.ts`). */
const ARTICLE_REQUIRED = ["title", "description", "pubDate"];

function walkAll(root, relBase = "") {
    const out = [];
    let entries;
    try {
        entries = readdirSync(path.join(root, relBase), { withFileTypes: true });
    } catch {
        return out;
    }
    for (const entry of entries) {
        const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
        if (entry.isDirectory()) out.push(...walkAll(root, rel));
        else if (entry.isFile()) out.push(rel);
    }
    return out;
}

const exportNames = (source) =>
    [...source.matchAll(/export\s+(?:const|interface|type|function|class)\s+([A-Za-z0-9_]+)/g)].map(
        (match) => match[1],
    );

/**
 * Validate whether an overlay directory is "field-complete": 4 configs isomorphic, ≥1 post, ≥1 data JSON, no theme code.
 * Return { ok, problems, info, summary } — non-empty problems means fail (exit code decided by caller).
 */
export function validateOverlay(root, overlayRel) {
    const overlayDir = path.join(root, overlayRel);
    const problems = [];
    const info = [];
    const summary = { configs: 0, articles: 0, data: 0, files: 0 };
    if (!existsSync(overlayDir)) {
        return {
            ok: false,
            problems: [`Overlay directory does not exist:${overlayRel}`],
            info,
            summary,
        };
    }
    const files = walkAll(overlayDir);
    summary.files = files.length;
    if (!files.length) problems.push("Overlay empty (must have at least 4 config files)");

    /* ① Config 4-piece set + isomorphic to baseline (swap values only, no interface / export set changes) */
    for (const name of OVERLAY_CONFIGS) {
        const rel = `src/config/${name}`;
        const abs = path.join(overlayDir, rel);
        if (!existsSync(abs)) {
            problems.push(`Missing config file:${rel}`);
            continue;
        }
        summary.configs += 1;
        // Shape truth value takes the current theme version (`src/config/<name>`, the theme code is imported from it);
        // `theme-template/` is a distribution snapshot, possibly older than the theme code (drift source of R-50), used only as a fallback when the root file is missing.
        const baseline = [
            path.join(root, "src/config", name),
            path.join(root, "theme-template/src/config", name),
        ].find((candidate) => existsSync(candidate));
        if (!baseline) continue; // The theme side also has no = not an overlay error
        const want = exportNames(readFileSync(baseline, "utf8"));
        const got = new Set(exportNames(readFileSync(abs, "utf8")));
        const missing = want.filter((symbol) => !got.has(symbol));
        if (missing.length)
            problems.push(
                `${rel} Missing export ${missing.join(", ")}(the theme still imports them)`,
            );
    }

    /* ② Identity value of site.ts: title non-empty, url is absolute http(s), domains non-empty */
    const siteFile = path.join(overlayDir, "src/config/site.ts");
    if (existsSync(siteFile)) {
        const source = readFileSync(siteFile, "utf8");
        const title = source.match(/\btitle:\s*"([^"]*)"/)?.[1] ?? "";
        const url = source.match(/\burl:\s*"([^"]*)"/)?.[1] ?? "";
        const domains = source.match(/\bdomains:\s*\[([^\]]*)\]/)?.[1] ?? "";
        if (!title.trim()) problems.push("src/config/site.ts site.title is empty");
        if (!/^https?:\/\/\S+$/.test(url))
            problems.push(
                `src/config/site.ts site.url is not an absolute address:${url || "(empty)"}`,
            );
        if (!domains.trim()) problems.push("src/config/site.ts site.domains is empty");
        info.push(`site: title="${title}" url=${url}`);
    }

    /* ③ Articles: ≥1 article, and frontmatter has v4 required fields */
    const articles = files.filter((rel) => /^src\/content\/article\/.+\.mdx?$/.test(rel));
    summary.articles = articles.length;
    if (!articles.length)
        problems.push("no posts under src/content/article/ (demo site requires at least 1)");
    for (const rel of articles) {
        const source = readFileSync(path.join(overlayDir, rel), "utf8");
        const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
        if (!frontmatter) {
            problems.push(`${rel} no frontmatter block`);
            continue;
        }
        const missing = ARTICLE_REQUIRED.filter(
            (key) => !new RegExp(`^${key}:\\s*\\S`, "m").test(frontmatter),
        );
        if (missing.length)
            problems.push(`${rel} frontmatter missing required fields:${missing.join(", ")}`);
    }

    /* ④ Data: ≥1 src/data/*.json, and must be valid JSON */
    const dataFiles = files.filter((rel) => /^src\/data\/[^/]+\.json$/.test(rel));
    summary.data = dataFiles.length;
    if (!dataFiles.length)
        problems.push("no *.json under src/data/ (placeholder data requires at least 1)");
    for (const rel of dataFiles) {
        try {
            JSON.parse(readFileSync(path.join(overlayDir, rel), "utf8"));
        } catch (error) {
            problems.push(`${rel} not valid JSON:${error.message}`);
        }
    }

    /* ⑤ No theme code copied into overlay (fork, don't overlay) */
    for (const rel of files) {
        for (const [re, why] of OVERLAY_FORBIDDEN) {
            if (re.test(rel))
                problems.push(
                    `${rel} belongs to${why}, overlay may only change values, not move implementations`,
                );
        }
        if (rel.startsWith("src/styles/") && rel !== "src/styles/site.css")
            problems.push(`${rel}: overlay only allows adding new src/styles/site.css (§4.2)`);
    }

    info.push(
        `files=${summary.files} configs=${summary.configs} articles=${summary.articles} data=${summary.data}`,
    );
    return { ok: problems.length === 0, problems, info, summary };
}

/* ───────────────────────── CLI ───────────────────────── */

const scriptRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function pad(text, width) {
    const visual = [...text].reduce((sum, char) => sum + (/[\u4e00-\u9fff]/.test(char) ? 2 : 1), 0);
    return text + " ".repeat(Math.max(0, width - visual));
}

function main() {
    const argv = process.argv.slice(2);
    /* R-47: no parameter bypass. Only recognizes --report / --root <dir>; all others (incl. --force / --skip /
       --allow-unclassified) exit 2 — prevents "a parameter looks accepted" from becoming a pass. */
    const allowedFlags = new Set(["--report"]);
    const allowedValued = new Map([["--root", "<dir>"]]);
    const unknown = [];
    const parsed = new Map();
    for (let i = 0; i < argv.length; i += 1) {
        const token = argv[i];
        if (allowedFlags.has(token)) {
            parsed.set(token, true);
            continue;
        }
        if (allowedValued.has(token)) {
            const value = argv[i + 1];
            if (!value || value.startsWith("--")) {
                console.error(`${token} missing argument:${allowedValued.get(token)}`);
                process.exit(2);
            }
            parsed.set(token, value);
            i += 1;
            continue;
        }
        unknown.push(token);
    }
    if (unknown.length) {
        console.error(`unsupported argument:${unknown.join(" ")}`);
        console.error(
            "only accepts --report / --root <dir>. R-47: when manifest lacks rules, add rules first," +
                "no bypass flags like --force / --skip / --allow-unclassified.",
        );
        process.exit(2);
    }
    const repoRoot = path.resolve(parsed.get("--root") ?? scriptRoot);
    const report = parsed.get("--report") === true;

    const checks = [];
    const addCheck = (id, title, problems, info = []) => checks.push({ id, title, problems, info });

    /* O0 checklist self-consistent */
    const loaded = loadManifest(repoRoot);
    const o0 = [...loaded.problems];
    let manifest = loaded.manifest ?? null;
    let compiled = null;
    if (manifest) {
        compiled = compileManifest(manifest);
        o0.push(...compiled.overrideConflicts);
        const pkgFile = path.join(repoRoot, "package.json");
        const pkg = existsSync(pkgFile) ? JSON.parse(readFileSync(pkgFile, "utf8")) : null;
        if (!pkg) o0.push("root package.json does not exist (version lockstep cannot determine)");
        else {
            if (!manifest.theme?.version) o0.push("theme.version missing");
            else if (manifest.theme.version !== pkg.version)
                o0.push(
                    `theme.version=${manifest.theme.version} ≠ root package.json version=${pkg.version}`,
                );
            if (manifest.theme?.package && manifest.theme.package !== pkg.name)
                o0.push(
                    `theme.package=${manifest.theme.package} ≠ root package.json name=${pkg.name}`,
                );
        }
        if (!manifest.theme?.ref) o0.push("theme.ref missing (theme-sync default baseline)");
    }
    const o0info = [];
    const lastEntry = Array.isArray(manifest?.changeLog)
        ? manifest.changeLog[manifest.changeLog.length - 1]
        : null;
    if (lastEntry?.decision)
        o0info.push(
            `changeLog ${manifest.changeLog.length} entries, latest ${lastEntry.decision} ${lastEntry.date ?? "?"}`,
        );
    addCheck("O0", `${MANIFEST_FILE} self-consistent + version lockstep`, o0, o0info);

    /* O1 / O2 / O3 — depend on build artifacts; skip uniformly when checklist broken (don't hide O0 red) */
    let classification = null;
    if (compiled && manifest) {
        classification = classifyTracked(repoRoot, manifest, compiled);
        if (!classification.ok) {
            addCheck("O1", "tracked files fully covered (unclassified=0)", [
                `git ls-files failed:${classification.error}`,
            ]);
            addCheck("O2", "unique ownership (ambiguous=0)", ["skipped: classification failed"]);
            addCheck("O3", "rule liveness (T/O has no dead rules)", [
                "skipped: classification failed",
            ]);
            classification = null;
        } else {
            addCheck(
                "O1",
                "tracked files fully covered (unclassified=0)",
                classification.unclassified.map((file) => `unclassified:${file}`),
            );
            addCheck(
                "O2",
                "unique ownership (ambiguous=0)",
                classification.ambiguous.map(
                    (item) => `ambiguous:${item.file} → ${item.classes.join("/")}`,
                ),
                classification.overrideHits
                    ? [`override matched ${classification.overrideHits} count (valid)`]
                    : [],
            );
            addCheck(
                "O3",
                "rule liveness (T/O has no dead rules)",
                classification.deadRules.map((rule) => `dead rules:${rule}`),
                classification.reservedUnused.map((rule) => `reserved unmatched:${rule}`),
            );
        }
    } else {
        for (const [id, title] of [
            ["O1", "tracked files fully covered (unclassified=0)"],
            ["O2", "unique ownership (ambiguous=0)"],
            ["O3", "rule liveness (T/O has no dead rules)"],
        ])
            addCheck(id, title, ["skipped: manifest unavailable"]);
    }

    /* O4 anchor */
    const o4 = [];
    let anchorsOk = 0;
    if (manifest) {
        for (const anchor of manifest.anchors ?? []) {
            if (!anchor.path || !anchor.class) {
                o4.push(`anchor missing path/class:${JSON.stringify(anchor)}`);
                continue;
            }
            if (!existsSync(path.join(repoRoot, anchor.path))) {
                o4.push(`anchor path does not exist:${anchor.path}`);
                continue;
            }
            const result = classifyWith(compiled, anchor.path);
            if (result.classes.length !== 1) {
                o4.push(
                    `anchor ${anchor.path} Hits ${result.classes.join("/") || "0"} class, expected ${anchor.class}`,
                );
                continue;
            }
            if (result.classes[0] !== anchor.class) {
                o4.push(
                    `anchor ${anchor.path} classification=${result.classes[0]}, manifest declares ${anchor.class}`,
                );
                continue;
            }
            anchorsOk += 1;
        }
        if (!(manifest.anchors ?? []).length)
            o4.push("anchors empty (contract lacks representative samples)");
        for (const cls of CLASSES) {
            if (!(manifest.anchors ?? []).some((anchor) => anchor.class === cls))
                o4.push(`anchors not covered ${cls} Category`);
        }
    } else o4.push("skipped: manifest unavailable");
    addCheck("O4", `anchor classification matches declaration (${anchorsOk} )`, o4);

    /* O5 tool consistency */
    const o5 = [];
    const toolFile = path.join(repoRoot, "scripts/theme-sync.mjs");
    if (!existsSync(toolFile)) o5.push("scripts/theme-sync.mjs does not exist");
    else if (classification) {
        for (const [flag, cls] of [
            ["theme", "T"],
            ["overlay", "O"],
            ["exclude", "X"],
        ]) {
            try {
                const out = execFileSync(process.execPath, [toolFile, "--list", flag], {
                    cwd: repoRoot,
                    encoding: "utf8",
                    maxBuffer: 64 * 1024 * 1024,
                });
                const listed = out.split("\n").filter(Boolean).length;
                if (listed !== classification.counts[cls])
                    o5.push(
                        `--list ${flag} Output ${listed} lines, gate ${cls}=${classification.counts[cls]}`,
                    );
            } catch (error) {
                o5.push(
                    `--list ${flag} execution failed:${String(error.message ?? error).split("\n")[0]}`,
                );
            }
        }
    } else o5.push("skipped: classification failed");
    addCheck("O5", "theme-sync --list aligns with gate", o5);

    /* O6 synthesis probe */
    const o6 = [];
    if (compiled) {
        const probes = [
            ["src/components/Probe.astro", "T", "component belongs to theme"],
            ["src/pages/index.astro", "T", "route belongs to theme"],
            ["src/config/site.ts", "O", "site identity belongs to overlay"],
            ["src/styles/site.css", "O", "override: site may only add new styles"],
            ["docs/_reviews/probe.md", "X", "review artifacts excluded"],
            ["dist/probe.html", "X", "build artifacts excluded"],
            ["src/__probe__/unknown.ts", null, "unclassified must be identified"],
        ];
        for (const [probe, expected, why] of probes) {
            const result = classifyWith(compiled, probe);
            const actual =
                result.classes.length === 1 ? result.classes[0] : result.classes.join("/") || null;
            if (actual !== expected)
                o6.push(
                    `Probe ${probe} → ${actual ?? "unclassified"}, expected ${expected ?? "unclassified"} (${why})`,
                );
        }
    } else o6.push("skipped: manifest unavailable");
    addCheck("O6", "classification probe (includes override / unclassified)", o6);

    /* O7 example overlay field completeness (apps/<site>/) */
    const o7 = [];
    const o7info = [];
    let overlaysChecked = 0;
    const appsDir = path.join(repoRoot, "apps");
    if (existsSync(appsDir)) {
        for (const entry of [...readdirSync(appsDir, { withFileTypes: true })].sort((a, b) =>
            a.name.localeCompare(b.name),
        )) {
            if (!entry.isDirectory()) continue;
            const rel = `apps/${entry.name}`;
            if (!existsSync(path.join(repoRoot, rel, "src/config/site.ts"))) continue;
            const result = validateOverlay(repoRoot, rel);
            overlaysChecked += 1;
            for (const problem of result.problems) o7.push(`${rel}: ${problem}`);
            o7info.push(
                `${rel} files=${result.summary.files} configs=${result.summary.configs} articles=${result.summary.articles} data=${result.summary.data} → ${result.ok ? "PASS" : "FAIL"}`,
            );
        }
        if (!overlaysChecked) o7info.push("no overlay directory under apps/ (skipped)");
    } else o7info.push("apps/ does not exist (no demo site before M3-6)");
    addCheck("O7", `demo overlay fields complete (${overlaysChecked} )`, o7, o7info);

    /* Output */
    console.log("M3-5 overlay contract gate (T / O / X)");
    console.log(`root: ${repoRoot}`);
    console.log("");
    for (const check of checks) {
        const state = check.problems.length === 0 ? "PASS" : "FAIL";
        console.log(
            `${check.id.padEnd(3)} ${pad(check.title, 44)} ${state}  ${check.problems.length} Item`,
        );
        for (const problem of check.problems) console.log(`    - ${problem}`);
        for (const line of check.info) console.log(`    · ${line}`);
    }

    if (report && classification) {
        console.log("");
        console.log("classification distribution");
        const total = classification.tracked || 1;
        for (const cls of CLASSES) {
            const count = classification.counts[cls];
            const pct = ((count / total) * 100).toFixed(1);
            console.log(
                `  ${cls}  ${String(count).padStart(5)}  ${pct.padStart(5)}%  ${manifest.classes[cls].label}`,
            );
        }
        const baseline = manifest.planBaseline?.files;
        const delta = baseline ? classification.classified - baseline : null;
        console.log(
            `  planned baseline ${baseline}(§4.1) · actual ${classification.classified} · delta ${delta >= 0 ? "+" : ""}${delta}`,
        );
        const groups = new Map();
        for (const file of classification.files) {
            const result = classifyWith(compiled, file);
            const cls = result.classes.length === 1 ? result.classes[0] : "?";
            const top = file.split("/").length > 1 ? file.split("/").slice(0, 2).join("/") : file;
            const key = `${cls} ${top}`;
            groups.set(key, (groups.get(key) ?? 0) + 1);
        }
        console.log("");
        console.log("by directory (first 24 lines, descending)");
        for (const [key, count] of [...groups.entries()].sort((a, b) => b[1] - a[1]).slice(0, 24))
            console.log(`  ${key.padEnd(46)} ${String(count).padStart(4)}`);
    }

    const violations = checks.reduce((sum, check) => sum + check.problems.length, 0);
    console.log("");
    if (!classification && violations === 0) {
        console.log(
            "RESULT FAIL classified=0 unclassified=0 (manifest unavailable, empty pass rejected)",
        );
        process.exit(1);
    }
    if (violations > 0) {
        console.log(
            `RESULT FAIL  classified=${classification?.classified ?? 0} unclassified=${classification?.unclassified.length ?? "?"} violations=${violations}`,
        );
        process.exit(1);
    }
    const baseline = manifest.planBaseline?.files;
    const delta = baseline ? classification.classified - baseline : 0;
    console.log(
        `RESULT PASS  classified=${classification.classified} unclassified=0 theme=${classification.counts.T} overlay=${classification.counts.O} exclude=${classification.counts.X} plan_baseline=${baseline ?? "?"} delta=${delta >= 0 ? "+" : ""}${delta}`,
    );
    process.exit(0);
}

const invokedDirectly =
    process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) main();
