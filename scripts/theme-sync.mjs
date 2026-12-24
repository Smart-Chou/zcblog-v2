#!/usr/bin/env node
/**
 * theme-sync.mjs — M3-5 Theme upgrade tool (T overwrite / O unchanged)
 *
 * Based on `docs/governance/21-m3-plan.md` §4.1 (T/O/X three path categories) + §6.2 (P3 upgradable / P10 customer zero).
 * Single source of truth for classification: `site.manifest.json`, compiled and imported by `scripts/gates/verify-overlay.mjs`.
 * Tool does not reimplement glob semantics — mismatch between gate and tool scope is the direct cause of R-47.
 *
 * Usage
 *   node scripts/theme-sync.mjs --from v2.0.0 --to HEAD --dry-run
 *   node scripts/theme-sync.mjs --from v2.0.0 --to v2.1.0 --apply
 *   node scripts/theme-sync.mjs --from v2.0.0 --to drill/v2.1.0 --dry-run --overlay apps/demo
 *   node scripts/theme-sync.mjs --list theme|overlay|exclude
 *
 * Semantic
 *  1. `git diff --name-status -M <from> <to>` gets all changed paths in range, classifies each against manifest.
 *  2. `theme_changed` = count of changes landing in T (to be overwritten on upgrade); `overlay_changed` = count landing in O.
 *  3. dry-run: report only, no writes. `overlay_changed>0` treated as **contract violation** (theme upgrade modified site data),
 *  exit code 1; `unclassified_changed>0` likewise exits 1 (R-47: unclassified changes must not pass silently).
 *  4. apply: write only T-side changes from `<to>` tree into workspace; requires these paths have no local uncommitted changes beforehand.
 *  O side not a single byte written — tool does not modify `site.manifest.json` itself (manifest belongs to O),
 *  post-upgrade `theme.ref` edits require human confirmation (tool only prints NEXT).
 *  5. `--overlay <dir>`: entire directory treated as site overlay (M3-6's `apps/demo`),
 *  all changes under it count as overlay_changed, ignoring manifest rules.
 *
 * Exit codes: 0 = pass / apply succeeded; 1 = contract violation or apply rejected; 2 = parameter or git ref error.
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
    classifyWith,
    compileManifest,
    loadManifest,
    readTrackedFiles,
} from "./gates/verify-overlay.mjs";

const scriptRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const argValue = (name) => {
    const index = argv.indexOf(name);
    return index >= 0 ? argv[index + 1] : undefined;
};
const repoRoot = path.resolve(argValue("--root") ?? scriptRoot);
const has = (flag) => argv.includes(flag);

const die = (code, message) => {
    console.error(message);
    process.exit(code);
};

const git = (args, options = {}) =>
    execFileSync("git", args, {
        cwd: repoRoot,
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
        ...options,
    });

const gitBuffer = (args) =>
    execFileSync("git", args, { cwd: repoRoot, maxBuffer: 128 * 1024 * 1024 });

function resolveRef(ref) {
    try {
        return git(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]).trim();
    } catch {
        return null;
    }
}

/** `--overlay <dir>` normalized to `<dir>/` prefix (relative to repo root, forward slashes). */
function overlayPrefix() {
    const dir = argValue("--overlay");
    if (!dir) return null;
    const abs = path.resolve(repoRoot, dir);
    const rel = path.relative(repoRoot, abs).replaceAll(path.sep, "/");
    if (rel.startsWith("..")) die(2, `--overlay ${dir} Not in repo (${abs})`);
    if (!existsSync(abs)) die(2, `--overlay ${dir} Does not exist:${abs}`);
    return rel === "." ? "" : `${rel}/`;
}

function loadClassifier() {
    const loaded = loadManifest(repoRoot);
    if (!loaded.ok)
        die(
            1,
            [`${loaded.file ?? "site.manifest.json"} Unavailable:`, ...loaded.problems].join(
                "\n  ",
            ),
        );
    const compiled = compileManifest(loaded.manifest);
    if (compiled.overrideConflicts.length) die(1, compiled.overrideConflicts.join("\n"));
    return { manifest: loaded.manifest, compiled };
}

/** Changes in range: return [{status, path, fromPath?}], status letters from A/M/D/R/C/T. */
function diffRange(from, to) {
    const parts = git(["diff", "--name-status", "-z", "-M", from, to]).split("\0");
    const entries = [];
    for (let i = 0; i < parts.length; i += 1) {
        const status = parts[i];
        if (!status) continue;
        if (/^[RC]\d*$/.test(status)) {
            entries.push({ status: status[0], fromPath: parts[i + 1], path: parts[i + 2] });
            i += 2;
        } else {
            entries.push({ status: status[0], path: parts[i + 1] });
            i += 1;
        }
    }
    return entries;
}

/** Archive range changes by T/O/X/uncategorized (--overlay directory priority counts as O). */
function bucket(entries, compiled, prefix) {
    const result = { T: [], O: [], X: [], "?": [] };
    for (const entry of entries) {
        const normalized = entry.path.replaceAll(path.sep, "/");
        const classes =
            prefix !== null && prefix !== "" && normalized.startsWith(prefix)
                ? ["O"]
                : classifyWith(compiled, normalized).classes;
        const cls = classes.length === 1 ? classes[0] : "?";
        result[cls].push(entry);
    }
    return result;
}

function listMode(flag) {
    const map = { theme: "T", overlay: "O", exclude: "X" };
    const cls = map[flag];
    if (!cls) die(2, `--list only accepts theme|overlay|exclude (received ${flag})`);
    const loaded = loadManifest(repoRoot);
    if (!loaded.ok) die(1, loaded.problems.join("\n"));
    const compiled = compileManifest(loaded.manifest);
    const tracked = readTrackedFiles(repoRoot);
    if (!tracked.ok) die(2, `git ls-files failed:${tracked.error}`);
    const lines = tracked.files.filter((file) => {
        const classes = classifyWith(compiled, file).classes;
        return classes.length === 1 && classes[0] === cls;
    });
    process.stdout.write(`${lines.join("\n")}\n`);
    process.exit(0);
}

function describe(entry) {
    const detail = entry.fromPath ? ` → ${entry.path}` : "";
    return `  ${entry.status}  ${entry.fromPath ?? entry.path}${detail}`;
}

function main() {
    const listFlag = argValue("--list");
    if (listFlag) listMode(listFlag);

    const { manifest, compiled } = loadClassifier();
    const prefix = overlayPrefix();
    const fromRef = argValue("--from") ?? manifest.theme?.ref;
    const toRef = argValue("--to") ?? "HEAD";
    if (!fromRef) die(2, "Missing --from (manifest has no theme.ref fallback either)");

    const fromSha = resolveRef(fromRef);
    const toSha = resolveRef(toRef);
    if (!fromSha)
        die(
            2,
            [
                `git ref does not exist:${fromRef}`,
                `  Available tags: ${git(["tag", "-l"]).trim().split("\n").filter(Boolean).join(" ") || "(none)"}`,
                `  If theme current version is ${manifest.theme?.version ?? "2.0.0"}, baseline first: git tag ${manifest.theme?.ref ?? "v2.0.0"} <commit>`,
            ].join("\n"),
        );
    if (!toSha) die(2, `git ref does not exist:${toRef}`);

    const dryRun = has("--dry-run");
    const apply = has("--apply");
    if (dryRun && apply) die(2, "--dry-run and --apply are mutually exclusive");
    if (!dryRun && !apply) {
        // Safe default: no disk writes.
        console.error("(--dry-run / --apply not specified, handled as --dry-run)\n");
    }

    const entries = diffRange(fromSha, toSha);
    const buckets = bucket(entries, compiled, prefix);
    const themeChanged = buckets.T.length;
    const overlayChanged = buckets.O.length;
    const excludeChanged = buckets.X.length;
    const unclassifiedChanged = buckets["?"].length;

    console.log(
        `theme-sync · ${manifest.theme?.name ?? "theme"} ${manifest.theme?.version ?? "?"}`,
    );
    console.log(`from ${fromRef} @ ${fromSha.slice(0, 7)}`);
    console.log(`to   ${toRef} @ ${toSha.slice(0, 7)}`);
    if (prefix !== null) console.log(`overlay tree: ${prefix || "./ (repository root)"}`);
    console.log(`range files=${entries.length}`);
    console.log("");
    console.log(`theme_changed=${themeChanged}`);
    console.log(`overlay_changed=${overlayChanged}`);
    console.log(`exclude_changed=${excludeChanged}`);
    console.log(`unclassified_changed=${unclassifiedChanged}`);

    if (themeChanged) {
        console.log("");
        console.log("T · Theme (upgrade overwrites)");
        for (const entry of buckets.T) console.log(describe(entry));
    }
    if (overlayChanged) {
        console.log("");
        console.log("O · Site overlay (upgrade must not touch)");
        for (const entry of buckets.O) console.log(describe(entry));
    }
    if (unclassifiedChanged) {
        console.log("");
        console.log("? · Unclassified (add site.manifest.json first, then rerun)");
        for (const entry of buckets["?"]) console.log(`  ${entry.status}  ${entry.path}`);
    }

    const violating = overlayChanged > 0 || unclassifiedChanged > 0;
    if (violating) {
        console.log("");
        console.log(
            `RESULT FAIL  theme_changed=${themeChanged} overlay_changed=${overlayChanged} unclassified_changed=${unclassifiedChanged}`,
        );
        console.error(
            [
                "Contract violation: O-side or unclassified changes appeared in range.",
                '  · O-side changes = this "upgrade" is not a pure theme upgrade (may have modified site data), aborting.',
                "  · Unclassified = site.manifest.json missing rule (R-47), add rule then rerun, do not bypass with flags.",
            ].join("\n"),
        );
        process.exit(1);
    }

    if (apply) {
        const targets = buckets.T.filter((entry) => entry.path);
        const touched = [
            ...new Set(targets.flatMap((entry) => [entry.path, entry.fromPath].filter(Boolean))),
        ];
        const dirty = touched.length
            ? git(["status", "--porcelain", "-z", "--", ...touched])
                  .split("\0")
                  .filter(Boolean)
            : [];
        if (dirty.length) {
            console.error("");
            console.error(
                "Refusing to apply: the following T paths have uncommitted changes, commit / stash before upgrade",
            );
            for (const line of dirty) console.error(`  ${line}`);
            process.exit(1);
        }
        let written = 0;
        let removed = 0;
        for (const entry of targets) {
            const abs = path.join(repoRoot, entry.path);
            if (entry.fromPath) {
                const oldAbs = path.join(repoRoot, entry.fromPath);
                if (existsSync(oldAbs)) {
                    unlinkSync(oldAbs);
                    removed += 1;
                }
            }
            if (entry.status === "D") {
                if (existsSync(abs)) {
                    unlinkSync(abs);
                    removed += 1;
                }
                continue;
            }
            const buffer = gitBuffer(["show", `${toSha}:${entry.path}`]);
            mkdirSync(path.dirname(abs), { recursive: true });
            writeFileSync(abs, buffer);
            written += 1;
        }
        console.log("");
        console.log(`applied written=${written} removed=${removed}`);
    } else {
        console.log("");
        console.log("(dry-run: no writes. Add --apply to overwrite T paths)");
    }

    console.log("");
    console.log(`RESULT PASS  theme_changed=${themeChanged} overlay_changed=${overlayChanged}`);
    if (apply) {
        console.log("");
        console.log("NEXT");
        console.log(
            "  1. Review diff: git diff --stat (O paths must be 0 lines, T side allows any)",
        );
        console.log(
            "  2. After manual confirmation, update site.manifest.json theme.ref / version to new version (manifest is O, tool does not write)",
        );
        console.log("  3. node scripts/gates/verify-overlay.mjs && pnpm build:ci");
    }
    process.exit(0);
}

main();
