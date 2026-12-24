#!/usr/bin/env node
/**
 * create-site.mjs — M3-6 site assembler (theme T + overlay O → a buildable site)
 *
 * Based on `docs/governance/21-m3-plan.md` §4.4 (minimal runnable directory tree) + §6.2 (P1 installable) + D-E ①
 * (`theme-template/` downgraded to "example overlay baseline", replaced by this tool instead of `snapshot-theme.mjs`).
 *
 * Usage
 *   node scripts/create-site.mjs --overlay apps/demo --out /tmp/zcd --build
 *   node scripts/create-site.mjs --overlay apps/demo --out /tmp/zcd --build --install
 *   node scripts/create-site.mjs --check-overlay apps/demo
 *
 * `--install` detects package manager in order `pnpm` → `corepack pnpm`; only machines with corepack need no manual enable.
 *
 * Assembly layers (bottom-up, later layers override earlier per file, all written by relative path)
 *  1 theme `site.manifest.json` files classified as T, skipping NON_RUNTIME (docs / e2e / CI / baseline snapshots)
 *  2 baseline `theme-template/{src,public}` — placeholder overlay baseline (35 files, D-E ①)
 *  3 shim `src/data/{adapters,entities}/**` — imported directly by theme pages, manifest belongs to O but no baseline copy;
 *  build fails if missing, so a copy is taken from repo root (divergence logged in this card comment)
 *  4 overlay `--overlay <dir>` (apps/demo): site identity, highest priority
 *
 * Classification source of truth is unique: T file list comes from `scripts/gates/verify-overlay.mjs` classifier (consistent with theme-sync),
 * this tool does not re-implement wildcard semantics (R-47). overlay field integrity also reuses `validateOverlay()` from this module.
 *
 * Exit codes: 0 = assembly (+ build) success; 1 = overlay invalid / assembly or build failed; 2 = parameter error.
 * Summary line: `RESULT PASS  out=<dir> html=<n> …`, for card acceptance / CI grep.
 */

import { execFileSync } from "node:child_process";
import {
    copyFileSync,
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
    classifyWith,
    compileManifest,
    loadManifest,
    readTrackedFiles,
    validateOverlay,
} from "./gates/verify-overlay.mjs";

const scriptRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const argValue = (name) => {
    const index = argv.indexOf(name);
    return index >= 0 ? argv[index + 1] : undefined;
};
const has = (flag) => argv.includes(flag);

const die = (code, lines) => {
    console.error([].concat(lines).join("\n"));
    process.exit(code);
};

/* ───────────────────────── Assembly Strategy (Unique; changes here affect semantics) ───────────────────────── */

/** Paths in theme layer that do not enter site runtime: docs, e2e baseline, CI, theme distribution snapshots. */
const NON_RUNTIME = [
    "e2e/",
    "theme-template/",
    "docs/",
    ".github/",
    "playwright.config.ts",
    "vitest.config.ts",
];

/** Files in `theme-template/` that are distribution instructions and not part of the site tree (discarded during assembly). */
const BASELINE_DROP = [
    "package.json",
    "README.md",
    ".gitignore",
    "docs/",
    "screenshots/",
    ".github/",
];

/** Files in overlay directory not assembled: README is overlay documentation, not a site file. */
const OVERLAY_DROP = ["README.md"];

/**
 * Paths directly imported by theme pages but belonging to O's manifest (shape implementation / entity manifest).
 * No baseline copy available; must fetch from repo root, otherwise `src/pages/{projects,skills,devices,games,music,timeline}`
 * references to `~/data/adapters` in `src/config/ui.ts` will fail to resolve during build.
 */
const SHIM_RULES = [/^src\/data\/(?:adapters|entities)\//];

/* ───────────────────────── Tools ───────────────────────── */

const toPosix = (value) => value.replaceAll(path.sep, "/");

function walkFiles(root, relBase = "") {
    const out = [];
    for (const entry of readdirSync(path.join(root, relBase), { withFileTypes: true })) {
        const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
        if (entry.isDirectory()) out.push(...walkFiles(root, rel));
        else if (entry.isFile()) out.push(rel);
    }
    return out;
}

const isDropped = (rel, dropList) =>
    dropList.some((drop) => (drop.endsWith("/") ? rel.startsWith(drop) : rel === drop));

function slugOf(dir) {
    return path
        .basename(dir)
        .replace(/[^a-z0-9-]/gi, "-")
        .toLowerCase();
}

/* ───────────────────────── Layers ───────────────────────── */

function buildLayers({ overlayRel }) {
    const loaded = loadManifest(scriptRoot);
    if (!loaded.ok)
        die(1, [`site.manifest.json unavailable:`, ...loaded.problems.map((p) => `  ${p}`)]);
    const manifest = loaded.manifest;
    const compiled = compileManifest(manifest);
    if (compiled.overrideConflicts.length) die(1, compiled.overrideConflicts);
    const tracked = readTrackedFiles(scriptRoot);
    if (!tracked.ok) die(1, `git ls-files failed:${tracked.error}`);

    const classOf = (file) => classifyWith(compiled, file).classes;

    const theme = [];
    const shim = [];
    const baseline = [];
    for (const file of tracked.files) {
        const classes = classOf(file);
        if (classes.length !== 1) continue; // Unclassified / ambiguous items are flagged red by verify-overlay; skipped here.
        const cls = classes[0];
        if (cls === "T") {
            // `theme-template/**` is the "example overlay baseline" (D-E ①), not a site runtime file:
            // Saved to baseline layer after removing prefix (only src/ and public/ are taken).
            if (file.startsWith("theme-template/")) {
                const rel = file.slice("theme-template/".length);
                if (!rel.startsWith("src/") && !rel.startsWith("public/")) continue;
                if (isDropped(rel, BASELINE_DROP)) continue;
                baseline.push({ from: path.join(scriptRoot, file), to: rel });
                continue;
            }
            if (isDropped(file, NON_RUNTIME)) continue;
            theme.push({ from: path.join(scriptRoot, file), to: file });
            continue;
        }
        if (cls === "O" && SHIM_RULES.some((re) => re.test(file)))
            shim.push({ from: path.join(scriptRoot, file), to: file });
    }

    const overlayAbs = path.join(scriptRoot, overlayRel);
    const overlay = walkFiles(overlayAbs)
        .filter((rel) => !isDropped(rel, OVERLAY_DROP))
        .map((rel) => ({ from: path.join(overlayAbs, rel), to: rel }));

    return {
        manifest,
        layers: [
            { name: "theme", entries: theme },
            { name: "baseline", entries: baseline },
            { name: "shim", entries: shim },
            { name: "overlay", entries: overlay },
        ],
    };
}

/* ───────────────────────── Assembly ───────────────────────── */

function prepareOut(outDir, force) {
    if (!existsSync(outDir)) {
        mkdirSync(outDir, { recursive: true });
        return "created";
    }
    const marker = path.join(outDir, ".zcd-site.json");
    const empty = readdirSync(outDir).length === 0;
    if (!force && !empty && !existsSync(marker)) {
        die(1, [
            `Output directory exists and is not a create-site artifact:${outDir}`,
            "  Refuse to delete (may be someone else's directory). Use a different --out, or manually confirm and add --force.",
        ]);
    }
    rmSync(outDir, { recursive: true, force: true });
    mkdirSync(outDir, { recursive: true });
    return "recreated";
}

function assemble(outDir, layers) {
    const written = new Map(); // Target relative path → layer name (last writer)
    for (const layer of layers) {
        for (const entry of layer.entries) {
            const dest = path.join(outDir, entry.to);
            mkdirSync(path.dirname(dest), { recursive: true });
            copyFileSync(entry.from, dest);
            written.set(entry.to, layer.name);
        }
    }
    const stats = {};
    for (const layer of layers) stats[layer.name] = layer.entries.length;
    stats.unique = written.size;
    stats.overridden = layers.reduce((sum, l) => sum + l.entries.length, 0) - written.size;
    return stats;
}

function retagPackageJson(outDir, { overlayRel, overlayName, manifest }) {
    const file = path.join(outDir, "package.json");
    if (!existsSync(file)) return null;
    const pkg = JSON.parse(readFileSync(file, "utf8"));
    const themeBase = String(pkg.name ?? "site")
        .split("/")
        .pop();
    const base = overlayName ? slugOf(overlayName) : slugOf(overlayRel);
    pkg.name = `${themeBase}-${base}`;
    pkg.description = `${overlayRel} Assembling artifact (theme ${manifest.theme?.name ?? "?"} ${manifest.theme?.version ?? "?"})`;
    writeFileSync(file, `${JSON.stringify(pkg, null, 4)}\n`);
    return pkg.name;
}

function writeMarker(outDir, { overlayRel, manifest, stats }) {
    const marker = {
        generatedBy: "scripts/create-site.mjs",
        assembledAt: new Date().toISOString(),
        theme: {
            name: manifest.theme?.name ?? null,
            version: manifest.theme?.version ?? null,
            ref: manifest.theme?.ref ?? null,
        },
        overlay: overlayRel,
        layers: stats,
    };
    writeFileSync(path.join(outDir, ".zcd-site.json"), `${JSON.stringify(marker, null, 4)}\n`);
    return marker;
}

/* ───────────────────────── Dependency + Build ───────────────────────── */

function pnpmInvocation() {
    // Clean machines might only have corepack (provided by pnpm via `corepack enable`, or not enabled at all).
    // Direct spawnSync("pnpm") will cause ENOENT; follows pnpm → corepack pnpm sequential probe.
    for (const [command, prefix] of [
        ["pnpm", []],
        ["corepack", ["pnpm"]],
    ]) {
        try {
            execFileSync(command, [...prefix, "--version"], { stdio: "ignore" });
            return { command, prefix };
        } catch {
            // Continue probing next candidate
        }
    }
    die(
        1,
        "pnpm not found (nor usable corepack): run `corepack enable` first, or install pnpm then retry.",
    );
}

function ensureDeps(outDir, { install }) {
    const outModules = path.join(outDir, "node_modules");
    if (existsSync(outModules)) return "present";
    const repoModules = path.join(scriptRoot, "node_modules");
    if (!install && existsSync(repoModules)) {
        symlinkSync(repoModules, outModules, "dir");
        return "symlink → repo node_modules (--install can switch to real install)";
    }
    const pnpm = pnpmInvocation();
    execFileSync(pnpm.command, [...pnpm.prefix, "install", "--frozen-lockfile"], {
        cwd: outDir,
        stdio: "inherit",
    });
    return `${[pnpm.command, ...pnpm.prefix].join(" ")} install --frozen-lockfile`;
}

function runBuild(outDir) {
    const astro = path.join(outDir, "node_modules/astro/bin/astro.mjs");
    if (!existsSync(astro)) die(1, `Not found ${astro}(deps not ready)`);
    execFileSync(process.execPath, [astro, "build"], { cwd: outDir, stdio: "inherit" });
    const collapse = path.join(outDir, "scripts/postbuild/collapse-html-whitespace.mjs");
    if (existsSync(collapse))
        execFileSync(process.execPath, [collapse, "dist"], { cwd: outDir, stdio: "inherit" });
}

const countHtml = (dir) =>
    existsSync(dir) ? walkFiles(dir).filter((file) => file.endsWith(".html")).length : 0;

/** Get title from overlay's site.ts (used only for artifact assertion: "does overlay actually take effect"). */
function overlayTitle(overlayRel) {
    const file = path.join(scriptRoot, overlayRel, "src/config/site.ts");
    if (!existsSync(file)) return null;
    const source = readFileSync(file, "utf8");
    const block = source.match(/export const site[\s\S]*?=\s*\{([\s\S]*?)\n\};/);
    const title = (block?.[1] ?? "").match(/\btitle:\s*"([^"]+)"/);
    return title?.[1] ?? null;
}

/* ───────────────────────── Main Flow ───────────────────────── */

function main() {
    const overlayArg = argValue("--overlay") ?? argValue("--check-overlay");
    if (!overlayArg) die(2, "Missing --overlay <dir> (e.g. --overlay apps/demo)");

    const overlayAbs = path.resolve(scriptRoot, overlayArg);
    const overlayRel = toPosix(path.relative(scriptRoot, overlayAbs));
    if (!existsSync(overlayAbs)) die(2, `overlay does not exist:${overlayAbs}`);

    /* 0. overlay field integrity (same criterion as verify-overlay O7) */
    const validated = validateOverlay(scriptRoot, overlayRel);
    console.log("create-site · assembler (theme T + overlay O)");
    console.log(`overlay: ${overlayRel}`);
    console.log("");
    console.log(`overlay field validation:${validated.ok ? "PASS" : "FAIL"}`);
    for (const line of validated.info) console.log(`  · ${line}`);
    for (const problem of validated.problems) console.log(`  - ${problem}`);
    if (!validated.ok) die(1, "RESULT FAIL overlay fields incomplete (fix overlay then assemble)");
    if (has("--check-overlay") && !has("--out")) {
        console.log("");
        console.log(
            `RESULT PASS  overlay=${overlayRel} configs=4 articles=${validated.summary.articles} data=${validated.summary.data} files=${validated.summary.files}`,
        );
        process.exit(0);
    }

    /* 1. Layers */
    const { manifest, layers } = buildLayers({ overlayRel });
    const outArg = argValue("--out");
    if (!outArg) die(2, "Missing --out <dir> (e.g. --out /tmp/zcd)");
    const outDir = path.resolve(outArg);
    if (outDir === scriptRoot || outDir === path.dirname(scriptRoot))
        die(2, `--out cannot be repo root or its parent:${outDir}`);

    /* 2. Write to disk */
    const outState = prepareOut(outDir, has("--force"));
    const stats = assemble(outDir, layers);
    const overlayName = existsSync(path.join(overlayAbs, "package.json"))
        ? JSON.parse(readFileSync(path.join(overlayAbs, "package.json"), "utf8")).name
        : null;
    const siteName = retagPackageJson(outDir, { overlayRel, overlayName, manifest });
    writeMarker(outDir, { overlayRel, manifest, stats });

    console.log("");
    console.log(`out: ${outDir} (${outState})`);
    for (const layer of layers)
        console.log(`  ${layer.name.padEnd(9)} ${String(stats[layer.name]).padStart(4)} File`);
    console.log(
        `  ${"total".padEnd(9)} ${String(stats.unique).padStart(4)} files (overwritten ${stats.overridden} times)`,
    );
    console.log(`  site name: ${siteName ?? "(no package.json)"}`);

    if (!has("--build")) {
        console.log("");
        console.log(`RESULT PASS  out=${outDir} mode=assemble-only files=${stats.unique}`);
        process.exit(0);
    }

    /* 3. Deps + build */
    const deps = ensureDeps(outDir, { install: has("--install") });
    console.log(`  node_modules: ${deps}`);
    const startedAt = Date.now();
    runBuild(outDir);
    const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);

    /* 4. Artifact assertions */
    const dist = path.join(outDir, "dist");
    const html = countHtml(dist);
    const minHtml = Number(argValue("--min-html") ?? 8);
    const title = overlayTitle(overlayRel);
    const indexHtml = path.join(dist, "index.html");
    const hits =
        title && existsSync(indexHtml)
            ? readFileSync(indexHtml, "utf8").split(title).length - 1
            : 0;

    console.log("");
    console.log("Artifacts");
    console.log(` dist HTML: ${html}(threshold ${minHtml})`);
    console.log(` Home page contains overlay title "${title ?? "?"}": ${hits} Run`);
    console.log(`  Build time: ${elapsed}s`);

    const failures = [];
    if (html < minHtml) failures.push(`dist HTML=${html} < ${minHtml}`);
    if (!existsSync(indexHtml)) failures.push("dist/index.html does not exist");
    if (title && hits < 1)
        failures.push(`dist/index.html overlay title "${title}" not found (overlay not applied)`);

    console.log("");
    if (failures.length) {
        for (const failure of failures) console.log(`  - ${failure}`);
        die(1, `RESULT FAIL  out=${outDir} html=${html} build=${elapsed}s`);
    }
    console.log(
        `RESULT PASS  out=${outDir} html=${html} overlay=${overlayRel} title_hits=${hits} build=${elapsed}s layers=theme:${stats.theme}/baseline:${stats.baseline}/shim:${stats.shim}/overlay:${stats.overlay}`,
    );
    process.exit(0);
}

main();
