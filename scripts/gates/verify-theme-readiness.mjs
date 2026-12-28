#!/usr/bin/env node
/**
 * verify-theme-readiness.mjs — Theme exit five gates (P1 installable / P2 configurable / P3 upgradable / P7 quality / P10 customer-zero)
 *
 * Based on `docs/governance/21-m3-plan.md` §6.2 (exit item → executable criteria) + §6.4 (minor upgrade drill).
 * This script only evaluates criteria; does not implement theme/overlay semantics: classification truth comes from `site.manifest.json` +
 * `scripts/gates/verify-overlay.mjs` (same as theme-sync / create-site), assembly and upgrade invoked separately
 * `scripts/create-site.mjs` / `scripts/theme-sync.mjs`.
 *
 *  P1 INSTALLABLE assemble(theme + apps/demo) + real `pnpm install --frozen-lockfile` + `astro build`
 *  Timing scope: fresh out dir (no node_modules) → install deps → build, wall-clock ≤ 30:00; dist HTML ≥ 8.
 *  P2 CONFIGURABLE overlay site.ts change title/domain → reassemble build; `git status --porcelain -- src/components packages`
 *  Must be empty (theme 0 file changes), and new title appears in dist/index.html.
 *  P3 UPGRADABLE 1 dry-run: `theme-sync --from <drill-from> --to <drill-to>` prints
 *                      `theme_changed>0 overlay_changed=0 unclassified_changed=0`;
 *  2 real apply: clean clone on drill-from `pnpm install` + `--apply` + `build:ci`
 *  + check-tokens + perf-budget + verify-overlay, wall-clock ≤ 30:00; O path `git diff` 0 lines;
 *  drill copy into artifact; finally `git reset --hard <drill-from>` rollback and assert clean workspace.
 *  P7 QUALITY clean clone (`git clone file://<repo>`, tracked local articles) `pnpm install --frozen-lockfile`
 *                    + `pnpm build:ci` + verify-overlay + verify-package-boundary + check-tokens
 *  + perf-budget, all exit 0.
 *  P10 CUSTOMER-ZERO `site.manifest.json` `theme.ref` (release tag) must exist;
 *  1 `git diff <ref>..HEAD` T side 0 changes;
 *  2 Every T file in assembly artifact byte-identical to `<ref>` blob
 *  (exception: `package.json` rewritten by create-site per design name/description;
 *  baseline layer `theme-template/{src,public}` covered same-name T files compare against that layer's own blob;
 *  symlinks not compared by content).
 *
 * Usage
 *  node scripts/gates/verify-theme-readiness.mjs --all # run all five (equiv. to no args)
 *  node scripts/gates/verify-theme-readiness.mjs P1 P7 # run only specified items
 *  node scripts/gates/verify-theme-readiness.mjs --all --work /tmp/x # temp dir (default os.tmpdir()/dogeared-readiness)
 *  node scripts/gates/verify-theme-readiness.mjs --all --keep # keep temp dir for forensics
 *   node scripts/gates/verify-theme-readiness.mjs P3 --drill-from drill/pre-upgrade --drill-to drill/v2.1.0
 *
 * Env prerequisites: `pnpm` in PATH (script tries `~/.nvm/versions/node/<ver>/bin` fallback and errors explicitly if missing);
 * Require `git` / `node` / `python3`. P3 needs upgrade drill refs (see docs/upgrade.md §6).
 *
 * Exit code: 0 = all PASS; 1 = any FAIL (including individual failures); 2 = argument error.
 * Summary line is fixed as `RESULT PASS  p1=PASS p2=PASS p3=PASS p7=PASS p10=PASS` for card acceptance / CI to grep directly.
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
    cpSync,
    existsSync,
    lstatSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { classifyWith, compileManifest, loadManifest } from "./verify-overlay.mjs";

/* ───────────────────────── Parameters ───────────────────────── */

const argv = process.argv.slice(2);
const argValue = (name) => {
    const index = argv.indexOf(name);
    return index >= 0 ? argv[index + 1] : undefined;
};
const has = (flag) => argv.includes(flag);

const scriptRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const repoRoot = path.resolve(argValue("--root") ?? scriptRoot);

const CHECKS = ["P1", "P2", "P3", "P7", "P10"];
const selected = argv
    .filter((arg) => CHECKS.includes(arg.toUpperCase()))
    .map((a) => a.toUpperCase());
const wantAll = has("--all") || selected.length === 0;
const todo = wantAll ? CHECKS : CHECKS.filter((id) => selected.includes(id));
if (!todo.length) {
    console.error(`unknown option. available:${CHECKS.join(" ")}(or no args / --all run all)`);
    process.exit(2);
}

const TIMEOUT_MS = Number(argValue("--timeout") ?? 1800) * 1000;
const BUDGET_MS = Number(argValue("--budget") ?? 1800) * 1000;
const WORK = path.resolve(argValue("--work") ?? path.join(os.tmpdir(), "dogeared-readiness"));
const KEEP = has("--keep");
const DRILL_FROM = argValue("--drill-from") ?? "drill/pre-upgrade";
const DRILL_TO = argValue("--drill-to") ?? "drill/v2.1.0";
/** One copy string that must be included in the rehearsal branch (step 1 of §6.4: '1 component copy string'), used to assert that the content of to ref actually landed. */
const DRILL_MARKER = "minor-drill";
/** Marker value used to change P2 to title/url */
const P2_TITLE = "DOGEARED-P2 config drill site";
const P2_URL = "https://p2.example.test";

/* ───────────────────────── Tools ───────────────────────── */

const toPosix = (value) => value.replaceAll(path.sep, "/");
const secs = (ms) => `${(ms / 1000).toFixed(1)}s`;
const mmss = (ms) => {
    const total = Math.round(ms / 1000);
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

function walkFiles(root, relBase = "") {
    const out = [];
    let entries;
    try {
        entries = readdirSync(path.join(root, relBase), { withFileTypes: true });
    } catch {
        return out;
    }
    for (const entry of entries) {
        const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
        if (entry.isDirectory()) out.push(...walkFiles(root, rel));
        else if (entry.isFile() || entry.isSymbolicLink()) out.push(rel);
    }
    return out;
}

const countHtml = (dir) => walkFiles(dir).filter((file) => file.endsWith(".html")).length;

let VERBOSE = has("--verbose");
function run(cmd, args, { cwd = repoRoot, timeout = TIMEOUT_MS, label = null } = {}) {
    const started = Date.now();
    const res = spawnSync(cmd, args, {
        cwd,
        encoding: "utf8",
        maxBuffer: 128 * 1024 * 1024,
        timeout,
        env: process.env,
    });
    const ms = Date.now() - started;
    const out = `${res.stdout ?? ""}${res.stderr ?? ""}`;
    const code = res.status ?? 1;
    if (label) console.log(`  · ${label}  exit=${code} ${secs(ms)}`);
    if (VERBOSE || (code !== 0 && !VERBOSE)) {
        const lines = out.split("\n").filter(Boolean);
        const tail = lines.slice(-(code === 0 ? 6 : 24));
        for (const line of tail) console.log(`      ${line}`);
    }
    return { code, out, ms, error: res.error };
}

/** Extract the 'criterion row' directly from the subprocess output for display (RESULT / Result: / SUMMARY). */
function digest(out, limit = 6) {
    return out
        .split("\n")
        .filter((line) => /^RESULT |^\s*Result:|^SUMMARY /.test(line))
        .slice(0, limit);
}

/** `pnpm` Fallback: if missing from PATH, scan nvm / homebrew / common directories; prepend to PATH when found. */
function ensurePnpm() {
    const probe = spawnSync("pnpm", ["-v"], { encoding: "utf8" });
    if (probe.status === 0) return probe.stdout.trim();
    const home = os.homedir();
    const dirs = [];
    const nvmRoot = path.join(home, ".nvm", "versions", "node");
    if (existsSync(nvmRoot)) {
        for (const version of readdirSync(nvmRoot).sort().reverse())
            dirs.push(path.join(nvmRoot, version, "bin"));
    }
    dirs.push("/opt/homebrew/bin", "/usr/local/bin", path.join(home, ".local/bin"), "/usr/bin");
    for (const dir of dirs) {
        if (!existsSync(path.join(dir, "pnpm"))) continue;
        process.env.PATH = `${dir}:${process.env.PATH ?? ""}`;
        const again = spawnSync("pnpm", ["-v"], { encoding: "utf8" });
        if (again.status === 0) return again.stdout.trim();
    }
    return null;
}

const git = (args, opts = {}) => run("git", args, opts);
const gitOut = (args) =>
    spawnSync("git", args, { cwd: repoRoot, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
        .stdout ?? "";

const sha1Blob = (buffer) =>
    createHash("sha1").update(`blob ${buffer.length}\0`).update(buffer).digest("hex");

function loadClassifier() {
    const loaded = loadManifest(repoRoot);
    if (!loaded.ok) return { ok: false, problems: loaded.problems };
    const compiled = compileManifest(loaded.manifest);
    if (compiled.overrideConflicts.length)
        return { ok: false, problems: compiled.overrideConflicts };
    return { ok: true, manifest: loaded.manifest, compiled };
}

const resetWork = (...parts) => {
    const dir = path.join(WORK, ...parts);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    return dir;
};

/* ───────────────────────── P1 Installable ───────────────────────── */

function checkP1(pnpmVersion) {
    const problems = [];
    const info = [];
    const outDir = path.join(resetWork("p1"), "site");
    const res = run(
        process.execPath,
        [
            path.join(repoRoot, "scripts/create-site.mjs"),
            "--overlay",
            "apps/demo",
            "--out",
            outDir,
            "--build",
            "--install",
        ],
        {
            label: "create-site --overlay apps/demo --build --install (including real dependency install)",
        },
    );
    const html = countHtml(path.join(outDir, "dist"));
    const modules = path.join(outDir, "node_modules");
    const realInstall = existsSync(modules) && !lstatSync(modules).isSymbolicLink();
    const resultLine = res.out.split("\n").find((line) => line.startsWith("RESULT PASS")) ?? "";

    info.push(
        `timing spec rm -rf node_modules && time...: new out dir + pnpm install(--frozen-lockfile) + astro build`,
    );
    info.push(
        `wall clock ${secs(res.ms)} (budget ${mmss(BUDGET_MS)}) · dist HTML=${html} · node_modules real install=${realInstall}`,
    );
    info.push(`pnpm ${pnpmVersion ?? "?"} · out=${toPosix(path.relative(repoRoot, outDir))}`);
    if (resultLine) info.push(resultLine.trim());

    if (res.code !== 0) problems.push(`create-site exit code ${res.code}`);
    if (!realInstall)
        problems.push("node_modules is not a real directory (indicates no real install)");
    if (html < 8) problems.push(`dist HTML=${html} < 8`);
    if (res.ms > BUDGET_MS) problems.push(`wall clock ${secs(res.ms)} Exceeds 30-minute budget`);
    if (!/html=\d+/.test(resultLine)) problems.push("Did not get create-site RESULT PASS line");
    return { problems, info, metrics: { ms: res.ms, html } };
}

/* ───────────────────────── P2 Configurable ───────────────────────── */

function checkP2(pnpmVersion) {
    const problems = [];
    const info = [];
    const work = resetWork("p2");
    const overlay = path.join(work, "overlay");
    cpSync(path.join(repoRoot, "apps/demo"), overlay, { recursive: true });

    /* Change title / url in overlay (only edit the overlay copy, do not touch repo files) */
    const siteConfig = path.join(overlay, "src/config/site.ts");
    const source = readFileSync(siteConfig, "utf8");
    const patched = source
        .replace(/title:\s*"[^"]*"/, `title: "${P2_TITLE}"`)
        .replace(/url:\s*"[^"]*"/, `url: "${P2_URL}"`);
    if (patched === source) {
        problems.push("Failed to replace title/url in overlay's site.ts (regex mismatch)");
        return { problems, info };
    }
    writeFileSync(siteConfig, patched);

    const outDir = path.join(work, "site");
    const res = run(
        process.execPath,
        [
            path.join(repoRoot, "scripts/create-site.mjs"),
            "--overlay",
            overlay,
            "--out",
            outDir,
            "--build",
            "--install",
        ],
        { label: "create-site reassembles + builds with modified title/url overlay copy" },
    );
    const indexHtml = path.join(outDir, "dist/index.html");
    const hits = existsSync(indexHtml)
        ? readFileSync(indexHtml, "utf8").split(P2_TITLE).length - 1
        : 0;
    const themeDirty = gitOut(["status", "--porcelain", "--", "src/components", "packages"])
        .split("\n")
        .filter(Boolean);
    const repoOverlayDirty = gitOut(["status", "--porcelain", "--", "apps/demo"])
        .split("\n")
        .filter(Boolean);

    info.push(`Overlay copy: title="${P2_TITLE}" url=${P2_URL}`);
    info.push(`Theme-side git status (src/components packages): ${themeDirty.length} Line`);
    info.push(`dist/index.html matches new title ${hits} times · pnpm ${pnpmVersion ?? "?"}`);

    if (res.code !== 0) problems.push(`create-site exit code ${res.code}`);
    if (hits < 1) problems.push(`dist/index.html new title not present (overlay not effective)`);
    if (themeDirty.length) problems.push(`Theme files modified:${themeDirty.join(" / ")}`);
    if (repoOverlayDirty.length)
        problems.push(`Repo's apps/demo modified:${repoOverlayDirty.join(" / ")}`);
    return { problems, info, metrics: { title_hits: hits } };
}

/* ───────────────────────── P3 Upgradable ───────────────────────── */

function checkP3(pnpmVersion) {
    const problems = [];
    const info = [];
    const fromSha = gitOut(["rev-parse", "--verify", "--quiet", `${DRILL_FROM}^{commit}`]).trim();
    const toSha = gitOut(["rev-parse", "--verify", "--quiet", `${DRILL_TO}^{commit}`]).trim();
    if (!fromSha || !toSha) {
        problems.push(
            [
                `Missing rehearsal ref:${DRILL_FROM}=${fromSha ? "ok" : "missing"} ${DRILL_TO}=${toSha ? "ok" : "missing"}`,
                `  Run docs/upgrade.md §6 rehearsal first (git tag ${DRILL_FROM} + branch ${DRILL_TO}), or pass --drill-from/--drill-to`,
            ].join("\n"),
        );
        return { problems, info };
    }
    info.push(
        `from ${DRILL_FROM} @ ${fromSha.slice(0, 7)} · to ${DRILL_TO} @ ${toSha.slice(0, 7)}`,
    );

    /* ① dry-run: contract criteria (0 changes on the O side, no unclassified) */
    const dry = run(
        process.execPath,
        [
            path.join(repoRoot, "scripts/theme-sync.mjs"),
            "--from",
            DRILL_FROM,
            "--to",
            DRILL_TO,
            "--dry-run",
        ],
        { label: "theme-sync --dry-run (contract criteria)" },
    );
    const num = (key) => Number((dry.out.match(new RegExp(`${key}=(\\d+)`)) ?? [])[1] ?? -1);
    const themeChanged = num("theme_changed");
    const overlayChanged = num("overlay_changed");
    const unclassifiedChanged = num("unclassified_changed");
    info.push(
        `dry-run: theme_changed=${themeChanged} overlay_changed=${overlayChanged} unclassified_changed=${unclassifiedChanged}`,
    );
    if (dry.code !== 0)
        problems.push(
            `dry-run exit code ${dry.code}(zero changes or contract violation both count as failure)`,
        );
    if (!(themeChanged > 0))
        problems.push(
            `theme_changed=${themeChanged}, no theme changes in range (rehearsal branch not created)`,
        );
    if (overlayChanged !== 0)
        problems.push(`overlay_changed=${overlayChanged}, theme upgrade touched overlay`);
    if (unclassifiedChanged !== 0)
        problems.push(`unclassified_changed=${unclassifiedChanged}(R-47 allowlist missing rule)`);

    /* ② real apply: install dependencies + apply + build + gate on a clean clone (without local cache/posts) */
    const work = resetWork("p3");
    const clone = path.join(work, "site");
    const cloned = run("git", ["clone", "--branch", DRILL_FROM, `file://${repoRoot}`, clone], {
        label: `git clone --branch ${DRILL_FROM}`,
    });
    if (cloned.code !== 0) {
        problems.push("Clone failed, skip apply timing");
        return { problems, info };
    }
    /* Create a local branch from to ref (clone only has origin/*) */
    let toRef = DRILL_TO;
    if (
        spawnSync("git", ["rev-parse", "--verify", "--quiet", `${DRILL_TO}^{commit}`], {
            cwd: clone,
        }).status !== 0
    ) {
        const tracking = spawnSync(
            "git",
            ["rev-parse", "--verify", "--quiet", `origin/${DRILL_TO}^{commit}`],
            { cwd: clone, encoding: "utf8" },
        );
        if (tracking.status === 0) toRef = `origin/${DRILL_TO}`;
        else {
            problems.push(`Not found in clone ${DRILL_TO}(origin doesn't have it either)`);
            return { problems, info };
        }
    }

    const t0 = Date.now();
    const install = run("pnpm", ["install", "--frozen-lockfile"], {
        cwd: clone,
        label: "pnpm install --frozen-lockfile",
    });
    const apply = run(
        process.execPath,
        [
            path.join(clone, "scripts/theme-sync.mjs"),
            "--from",
            DRILL_FROM,
            "--to",
            toRef,
            "--apply",
        ],
        { cwd: clone, label: `theme-sync --apply --to ${toRef}` },
    );
    const build = run("pnpm", ["build:ci"], { cwd: clone, label: "pnpm build:ci" });
    const tokens = run(process.execPath, [path.join(clone, "scripts/gates/check-tokens.mjs")], {
        cwd: clone,
        label: "check-tokens",
    });
    const perf = run("python3", [path.join(clone, "scripts/gates/perf-budget.py"), "dist"], {
        cwd: clone,
        label: "perf-budget dist",
    });
    const overlayGate = run(
        process.execPath,
        [path.join(clone, "scripts/gates/verify-overlay.mjs")],
        {
            cwd: clone,
            label: "verify-overlay",
        },
    );
    const elapsed = Date.now() - t0;

    const applied = (apply.out.match(/applied written=(\d+) removed=(\d+)/) ?? []).slice(1);
    const overlayDiff = spawnSync(
        "git",
        [
            "diff",
            "--stat",
            "--",
            "src/config",
            "src/content",
            "src/data",
            "src/assets",
            "public/assets/note",
            "public/images",
        ],
        { cwd: clone, encoding: "utf8" },
    )
        .stdout?.split("\n")
        .filter(Boolean);
    const distDir = path.join(clone, "dist");
    const html = countHtml(distDir);
    const markerHits = existsSync(distDir) ? grepDist(distDir, DRILL_MARKER) : 0;

    info.push(
        `Apply timing scope: clean clone with rm -rf node_modules -> install + apply + build + gate · wall-clock ${secs(elapsed)} (budget ${mmss(BUDGET_MS)})`,
    );
    info.push(
        `applied written=${applied[0] ?? "?"} removed=${applied[1] ?? "?"} · Artifact matches "${DRILL_MARKER}" ${markerHits} HTMLs · dist HTML=${html} · pnpm ${pnpmVersion ?? "?"}`,
    );
    info.push(
        `O side git diff (src/config src/content src/data src/assets public/assets/note public/images): ${overlayDiff.length} Line`,
    );
    for (const line of digest(build.out)) info.push(line.trim());
    for (const line of digest(perf.out)) info.push(line.trim());

    if (install.code !== 0) problems.push(`install exit code ${install.code}`);
    if (apply.code !== 0) problems.push(`apply exit code ${apply.code}`);
    if (build.code !== 0) problems.push(`build exit code ${build.code}`);
    if (tokens.code !== 0) problems.push(`check-tokens exit code ${tokens.code}`);
    if (perf.code !== 0) problems.push(`perf-budget exit code ${perf.code}`);
    if (overlayGate.code !== 0) problems.push(`verify-overlay exit code ${overlayGate.code}`);
    if (overlayDiff.length)
        problems.push(
            `overlay side appears ${overlayDiff.length} line diff (upgrade must not touch O)`,
        );
    if (markerHits < 1)
        problems.push(
            `artifact does not contain "${DRILL_MARKER}", meaning to ref copy never landed`,
        );
    if (elapsed > BUDGET_MS)
        problems.push(`upgrade wall clock ${secs(elapsed)} Exceeds 30-minute budget`);

    /* ③ Rollback criterion (§6.4 step 7): reset back to drill-from; working tree must be clean */
    const reset = run("git", ["reset", "--hard", fromSha], {
        cwd: clone,
        label: "git reset --hard <drill-from> (rollback)",
    });
    const dirty = spawnSync("git", ["status", "--porcelain"], { cwd: clone, encoding: "utf8" })
        .stdout?.split("\n")
        .filter(Boolean);
    info.push(`after rollback git status:${dirty.length} Line`);
    if (reset.code !== 0) problems.push(`rollback exit code ${reset.code}`);
    if (dirty.length)
        problems.push(`workspace not clean after rollback:${dirty.slice(0, 5).join(" / ")}`);

    return {
        problems,
        info,
        metrics: { ms: elapsed, theme_changed: themeChanged, overlay_changed: overlayChanged },
    };
}

/** In a directory, grep a literal; return the matching file count. */
function grepDist(dir, needle) {
    let hits = 0;
    for (const rel of walkFiles(dir)) {
        if (!rel.endsWith(".html")) continue;
        if (readFileSync(path.join(dir, rel), "utf8").includes(needle)) hits += 1;
    }
    return hits;
}

/* ───────────────────────── P7 Quality ───────────────────────── */

function checkP7() {
    const problems = [];
    const info = [];
    const work = resetWork("p7");
    const clone = path.join(work, "cc");
    const cloned = run("git", ["clone", "--depth", "1", `file://${repoRoot}`, clone], {
        label: "git clone --depth 1 (clean clone)",
    });
    if (cloned.code !== 0) return { problems: ["clean clone failed"], info };

    const articles = walkFiles(path.join(clone, "src/content/article")).length;
    const install = run("pnpm", ["install", "--frozen-lockfile"], {
        cwd: clone,
        label: "pnpm install --frozen-lockfile",
    });
    const build = run("pnpm", ["build:ci"], {
        cwd: clone,
        label: "pnpm build:ci (local articles)",
    });
    const html = countHtml(path.join(clone, "dist"));
    const gates = [
        [
            "verify-overlay",
            process.execPath,
            [path.join(clone, "scripts/gates/verify-overlay.mjs")],
        ],
        [
            "verify-package-boundary",
            process.execPath,
            [path.join(clone, "scripts/gates/verify-package-boundary.mjs")],
        ],
        ["check-tokens", process.execPath, [path.join(clone, "scripts/gates/check-tokens.mjs")]],
        ["perf-budget", "python3", [path.join(clone, "scripts/gates/perf-budget.py"), "dist"]],
    ];
    const results = {};
    for (const [name, cmd, args] of gates) {
        const res = run(cmd, args, { cwd: clone, label: `${name}(inside clone)` });
        results[name] = res;
        for (const line of digest(res.out, 2)) info.push(line.trim());
        if (res.code !== 0) problems.push(`${name} Exit code ${res.code}`);
    }

    info.push(`clean clone post count=${articles}(tracked local articles) · dist HTML=${html}`);
    info.push(`install ${secs(install.ms)} · build ${secs(build.ms)}`);
    if (install.code !== 0) problems.push(`install exit code ${install.code}`);
    if (build.code !== 0)
        problems.push(
            `build exit code ${build.code}(local articles build must exit 0, see plan §6.3)`,
        );
    if (html < 8) problems.push(`dist HTML=${html} < 8`);
    return { problems, info, metrics: { html, articles } };
}

/* ───────────────────────── P10 Customer Zero ───────────────────────── */

function checkP10(classifier) {
    const problems = [];
    const info = [];
    if (!classifier.ok)
        return {
            problems: [`site.manifest.json unavailable:${classifier.problems.join(" / ")}`],
            info,
        };
    const { manifest, compiled } = classifier;
    const ref = manifest.theme?.ref;
    if (!ref) return { problems: ["site.manifest.json missing theme.ref"], info };
    const refSha = gitOut(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]).trim();
    if (!refSha) {
        problems.push(`release tag does not exist: ${ref} (first git tag ${ref} <release commit>)`);
        return { problems, info };
    }
    info.push(`release baseline ${ref} @ ${refSha.slice(0, 7)}`);

    /* ① T-side changes in ref..HEAD must be 0 */
    const changed = gitOut(["diff", "--name-only", `${ref}..HEAD`])
        .split("\n")
        .filter(Boolean);
    const themeChanged = changed.filter((file) => {
        const classes = classifyWith(compiled, file).classes;
        return classes.length === 1 && classes[0] === "T";
    });
    info.push(
        `ref..HEAD changes ${changed.length} files, of which T side ${themeChanged.length} items`,
    );
    if (themeChanged.length)
        problems.push(
            `theme files in ${ref} modified again after (${themeChanged.length} ):${themeChanged.slice(0, 6).join(", ")}`,
        );

    /* ② T files in the assembled artifact are byte-for-byte identical to the corresponding blobs in ref */
    const outDir = path.join(resetWork("p10"), "site");
    const assemble = run(
        process.execPath,
        [path.join(repoRoot, "scripts/create-site.mjs"), "--overlay", "apps/demo", "--out", outDir],
        { label: "create-site assembly (no build)" },
    );
    if (assemble.code !== 0) {
        problems.push(`Assembly failed, exit code ${assemble.code}`);
        return { problems, info };
    }
    const tree = gitOut(["ls-tree", "-r", ref])
        .split("\n")
        .filter(Boolean)
        .map((line) => {
            const [meta, file] = line.split("\t");
            const [mode, , sha] = meta.split(/\s+/);
            return { mode, sha, file };
        });
    const byPath = new Map(tree.map((entry) => [entry.file, entry]));
    /* create-site's baseline layer (`theme-template/{src,public}` → strip prefix and write to disk) overwrites same-named T files by design
       (Placeholder logo/favicon is the demo site identity, D-E ①). These paths are not compared against theme blobs, but against **the same-named files under theme-template in the tag**. */
    const baselineMap = new Map();
    for (const entry of tree) {
        if (!entry.file.startsWith("theme-template/")) continue;
        const rel = entry.file.slice("theme-template/".length);
        if (!rel.startsWith("src/") && !rel.startsWith("public/")) continue;
        baselineMap.set(rel, entry);
    }
    let compared = 0;
    let skippedSymlink = 0;
    let skippedRetag = 0;
    let baselineOverridden = 0;
    const mismatches = [];
    for (const rel of walkFiles(outDir)) {
        const entry = byPath.get(rel);
        if (!entry) continue;
        const classes = classifyWith(compiled, rel).classes;
        if (!(classes.length === 1 && classes[0] === "T")) continue;
        if (entry.mode === "120000") {
            skippedSymlink += 1;
            continue;
        }
        if (rel === "package.json") {
            /* create-site rewrites name/description (§4.4) by design; byte-for-byte comparison is invalid. */
            skippedRetag += 1;
            continue;
        }
        const expected = baselineMap.get(rel) ?? entry;
        if (expected !== entry) baselineOverridden += 1;
        if (expected.mode === "120000") {
            skippedSymlink += 1;
            continue;
        }
        const abs = path.join(outDir, rel);
        const actual = sha1Blob(readFileSync(abs));
        compared += 1;
        if (actual !== expected.sha) mismatches.push(rel);
    }
    info.push(
        `Assembly artifact T files byte-by-byte comparison: compared=${compared} mismatch=${mismatches.length} (baseline layer overlay ${baselineOverridden}, skip symlinks ${skippedSymlink}, package.json rewrite ${skippedRetag})`,
    );
    if (compared < 100)
        problems.push(
            `Comparison sample only has ${compared}  T files, assembly artifact incomplete`,
        );
    if (mismatches.length)
        problems.push(
            `and ${ref} inconsistent T files (${mismatches.length}): ${mismatches.slice(0, 6).join(", ")}`,
        );
    return { problems, info, metrics: { compared, mismatches: mismatches.length } };
}

/* ───────────────────────── Main Flow ───────────────────────── */

function main() {
    const pnpmVersion = ensurePnpm();
    console.log(
        "M3 exit gate (P1 installable / P2 configurable / P3 upgradable / P7 quality / P10 customer zero)",
    );
    console.log(`root: ${repoRoot}`);
    console.log(`work: ${WORK}${KEEP ? " (keep)" : ""}   pnpm: ${pnpmVersion ?? "not found"}`);
    console.log(
        `head: ${gitOut(["rev-parse", "--short", "HEAD"]).trim()} · checks: ${todo.join(" ")}`,
    );
    console.log("");

    if (!pnpmVersion) {
        console.log(
            'RESULT FAIL pnpm_not_found (add pnpm to PATH, e.g.: export PATH="$HOME/.nvm/versions/node/v22.22.0/bin:$PATH")',
        );
        process.exit(1);
    }
    mkdirSync(WORK, { recursive: true });

    const classifier = loadClassifier();
    const runners = {
        P1: () => checkP1(pnpmVersion),
        P2: () => checkP2(pnpmVersion),
        P3: () => checkP3(pnpmVersion),
        P7: () => checkP7(),
        P10: () => checkP10(classifier),
    };
    const titles = {
        P1: "Installable (assemble + real deps + build ≤30 min)",
        P2: "Configurable (change overlay, 0 theme file changes)",
        P3: "Upgradable (minor upgrade real apply ≤30 min, O side 0 changes)",
        P7: "Quality (clean clone install+build+gate all green)",
        P10: "Customer zero (site theme files byte-identical to release tag)",
    };

    const results = {};
    for (const id of todo) {
        console.log(`── ${id} ${titles[id]}`);
        const started = Date.now();
        let result;
        try {
            result = runners[id]();
        } catch (error) {
            result = { problems: [`Uncaught exception:${error?.stack ?? error}`], info: [] };
        }
        const state = result.problems.length === 0 ? "PASS" : "FAIL";
        results[id] = state;
        for (const line of result.info ?? []) console.log(`  · ${line}`);
        for (const problem of result.problems ?? []) console.log(`  - ${problem}`);
        console.log(`  ${state}  ${id}  ${secs(Date.now() - started)}`);
        console.log("");
    }

    const failed = Object.entries(results).filter(([, state]) => state !== "PASS");
    const line = todo.map((id) => `${id.toLowerCase()}=${results[id]}`).join(" ");
    if (failed.length) {
        console.log(`RESULT FAIL  ${line}`);
        console.log(
            `(temp dir retained at ${WORK} for forensics; delete manually after confirmation)`,
        );
        process.exit(1);
    }
    if (!KEEP) {
        rmSync(WORK, { recursive: true, force: true });
        console.log("Temporary directory cleaned (--keep retained)");
    } else {
        console.log(`Temp dir retained at ${WORK} (--keep)`);
    }
    console.log(`RESULT PASS  ${line}`);
    process.exit(0);
}

main();
