#!/usr/bin/env node
// M4-4 · Pre-publish check (read-only, no registry writes, no package content modifications)
//
//   node scripts/release/preflight.mjs # Check mode: known prohibitions downgraded to WARN
//   node scripts/release/preflight.mjs --mode=publish        # publish mode: private / prohibitions / empty publish-plan → hard failure
//   node scripts/release/preflight.mjs --tag v2.1.0 --json
//
// Criteria sources: M4-1 (metadata/legal), M4-2 (tokens consumption), M4-3 (og-image consumption).
// Note: This script does not modify packages/** — prohibitions are reported only; fixing is the responsibility of the package gate.
import { readFileSync, mkdirSync, writeFileSync, chmodSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
    PACKAGE_DIRS,
    PUBLISH_DIRS,
    REPO_ROOT,
    checkVersions,
    exists,
    fileSize,
    isPublishTarget,
    loadPackages,
    makeCollector,
    npmPackDryRun,
    pnpmEnv,
    report,
    runSync,
} from "./lib.mjs";

const argv = process.argv.slice(2);
const json = argv.includes("--json");
const getArg = (name) => {
    const inline = argv.find((a) => a.startsWith(`${name}=`));
    if (inline) return inline.slice(name.length + 1);
    const i = argv.indexOf(name);
    return i === -1 ? null : (argv[i + 1] ?? null);
};
const mode = getArg("--mode") ?? "check";
const tag = getArg("--tag");

if (!["check", "publish"].includes(mode)) {
    console.error(`--mode can only be check or publish, got:${mode}`);
    process.exit(2);
}

const c = makeCollector();
const isPublish = mode === "publish";
// Prohibitions: hard failure in publish mode, downgraded to WARN in check mode (prevents PR gate from being blocked by known gaps)
const blocker = (id, msg, detail) =>
    isPublish ? c.fail(id, msg, detail) : c.warn(id, msg, detail);
// Recommendation: always treated as WARN regardless of mode
const advisory = (id, msg, detail) => c.warn(id, msg, detail);

const packages = loadPackages();

// ---------------------------------------------------------------- V: Version / Config
checkVersions(c, { packages, tag });

// ---------------------------------------------------------------- P1: private gate (per publish list)
// Criteria apply only to packages within the "publish list" (lib.mjs's PUBLISH_DIRS):
//   - In list + private:true → hard failure (publish mode) / INFO (check mode) — private under publish will silently no-op;
//   - In list + private:false → PASS;
//   - Out of list + private:true → INFO (per D-0120, not publishing this stage, private allowed; no longer blocking);
//   - Out of list + private:false → WARN (suspected accidental flip: packages outside the list should not enter registry).
// Note: "out of list" does not mean ignored—version lockstep / build / pack still checks all three packages in PACKAGE_DIRS.
for (const dir of PUBLISH_DIRS) {
    if (!PACKAGE_DIRS.includes(dir))
        c.fail(
            "P1",
            `Release manifest entry ${dir} is not in PACKAGE_DIRS (manifest inconsistent with three-package scope)`,
            `PUBLISH_DIRS=${PUBLISH_DIRS.join(", ")}\nPACKAGE_DIRS=${PACKAGE_DIRS.join(", ")}`,
        );
}
for (const p of packages) {
    if (isPublishTarget(p.dir)) {
        if (p.private) {
            if (isPublish)
                c.fail(
                    "P1",
                    `${p.name} still private:true, release prohibited`,
                    "Flipping private is a publish-gate concern; private down changeset publish will silently no-op",
                );
            else
                c.info(
                    "P1",
                    `${p.name} private:true (allowed in check mode; must flip before publish)`,
                );
        } else {
            c.pass("P1", `${p.name} private:false, can publish`);
        }
    } else if (p.private) {
        c.info(
            "P1",
            `${p.name} not in release manifest; private is allowed in the current phase`,
            `Release manifest:${PUBLISH_DIRS.join(", ")}\nPackage continues in fixed group version bump, but changesets filters it out of publish-plan`,
        );
    } else {
        c.warn(
            "P1",
            `${p.name} is outside the release manifest but private:false (suspected accidental flip; please verify)`,
            `Release manifest:${PUBLISH_DIRS.join(", ")}\nEither add to PUBLISH_DIRS (real publish) or flip back to private:true`,
        );
    }
}

// ---------------------------------------------------------------- P2: LICENSE / NOTICE
for (const p of packages) {
    const dir = path.join(REPO_ROOT, p.dir);
    for (const f of ["LICENSE", "NOTICE"]) {
        const fp = path.join(dir, f);
        if (!exists(fp)) {
            c.fail(`P2:${p.name}`, `Missing ${f}`, p.dir);
            continue;
        }
        const size = fileSize(fp);
        if (size < 200)
            c.warn(`P2:${p.name}`, `${f} only ${size} B, suspected placeholder/incomplete`);
        else c.pass(`P2:${p.name}`, `${f} exists (${size} B)`);
        const body = readFileSync(fp, "utf8");
        if (
            /<[^>\n]*(year|name|copyright holder)[^>\n]*>/i.test(body) ||
            /\bTODO\b|\bFIXME\b|\bplaceholder\b|<占位>/i.test(body)
        )
            c.warn(
                `P2:${p.name}`,
                `${f} Still has placeholders, manual confirmation before publish`,
            );
    }
    if (!(p.pkg.files ?? []).includes("LICENSE") || !(p.pkg.files ?? []).includes("NOTICE"))
        c.warn(
            `P2:${p.name}`,
            `files field does not explicitly list LICENSE/NOTICE (relies on npm default rules, pack manifest falls back)`,
        );
}

// ---------------------------------------------------------------- P3: npm pack list
const packResults = [];
for (const p of packages) {
    const { ok, meta, error, raw } = npmPackDryRun(p.dir);
    if (!ok || !meta) {
        c.fail(`P3:${p.name}`, "npm pack --dry-run failed", error ?? raw ?? "");
        continue;
    }
    const files = (meta.files ?? []).map((f) => f.path);
    packResults.push({
        name: meta.name ?? p.name,
        version: meta.version ?? p.version,
        filename: meta.filename,
        size: meta.size,
        unpackedSize: meta.unpackedSize,
        fileCount: files.length,
        files,
    });
    const required = ["package.json", "README.md", "LICENSE", "NOTICE"];
    const missing = required.filter((f) => !files.includes(f));
    if (missing.length)
        c.fail(
            `P3:${p.name}`,
            `Pack manifest missing files:${missing.join(", ")}`,
            files.join("\n"),
        );
    else
        c.pass(
            `P3:${p.name}`,
            `Pack manifest complete (${files.length} file / ${meta.size} B packed / ${meta.unpackedSize} B unpack)`,
            files.join("\n"),
        );

    const forbidden = [
        [/node_modules\//, "node_modules"],
        [/(^|\/)\.env($|\.)/, ".env"],
        [/(^|\/)\.git\//, ".git"],
        [/^\/Users\//, "Local absolute path"],
        [/\.tgz$/, "Nested tarball"],
        [/(^|\/)test(s)?\//, "Test directory"],
        [/\.(spec|test)\.[cm]?[jt]s$/, "Test file"],
    ];
    const hits = files.flatMap((f) =>
        forbidden.filter(([re]) => re.test(f)).map(([, label]) => `${label} → ${f}`),
    );
    if (hits.length)
        c.fail(
            `P3b:${p.name}`,
            `Pack manifest contains path that should not be published`,
            hits.join("\n"),
        );
    else c.pass(`P3b:${p.name}`, "Pack manifest lacks node_modules/.env/test/local path");

    // Content level: prohibit local absolute path leaks (scans text files only, skips binaries)
    const leaks = [];
    for (const f of (meta.files ?? []).filter((f) =>
        /\.(md|json|css|mjs|js|ts|astro|txt)$/.test(f.path),
    )) {
        if (!exists(path.join(REPO_ROOT, p.dir, f.path))) continue; // npm packaged synthetic files
        const body = readFileSync(path.join(REPO_ROOT, p.dir, f.path), "utf8");
        const m = /\/Users\/[A-Za-z0-9._-]+/.exec(body);
        if (m) leaks.push(`${f.path}: ${m[0]}`);
    }
    if (leaks.length)
        c.fail(`P3c:${p.name}`, "Packed text contains local absolute path", leaks.join("\n"));
    else c.pass(`P3c:${p.name}`, "Packed text lacks local absolute path");
}

// ---------------------------------------------------------------- P4: publish prohibitions (M4-2/M4-3 findings)
for (const p of packages) {
    const exportsMap = p.pkg.exports ?? {};
    const dot = exportsMap["."];
    const dotImport = typeof dot === "string" ? dot : (dot?.import ?? dot?.default);
    const hasBuild = Boolean(p.pkg.scripts?.build);

    if (!dot) {
        blocker(
            `P4a:${p.name}`,
            `Export lacks '.' entry: bare import raises ERR_PACKAGE_PATH_NOT_EXPORTED (M4-2 F1)`,
            "Fix: add minimal CSS/JSON entry or explicitly document that only subpaths are supported",
        );
    } else if (typeof dotImport === "string" && dotImport.endsWith(".ts") && !hasBuild) {
        blocker(
            `P4b:${p.name}`,
            `"exports[\\".\\"]" points to TS source (${dotImport}) and no build script: bare Node import will always error ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING (M4-3 F1)`,
            'Fix: add build output dist/*.js + d.ts and make exports point to dist; or README explicitly states "bundler env only"',
        );
    } else {
        c.pass(
            `P4b:${p.name}`,
            `Entry points ${dotImport ?? "(not a string)"} can be resolved by bare Node${hasBuild ? " (build script present)" : ""}`,
        );
    }

    // Do engines cover current Node?
    const range = p.pkg.engines?.node;
    if (range) {
        const cur = Number(process.versions.node.split(".")[0]);
        // Supports common `>=22`, `^22 || ^24`, `22` syntax; checks major version only for pre-publish warnings.
        const covers = String(range)
            .split("||")
            .some((part) => {
                const s = part.trim();
                const m = s.match(/^(>=|>|<=|<|\^|~)?\s*v?(\d+)/);
                if (!m) return false;
                const op = m[1] ?? "";
                const major = Number(m[2]);
                if (op === ">=") return cur >= major;
                if (op === ">") return cur > major;
                if (op === "<=") return cur <= major;
                if (op === "<") return cur < major;
                // `^22` / `~22` / bare `22`: tool purpose is "is current major within range,"
                // does not perform full semver resolution; use npm/engines itself for precise checks.
                return cur === major;
            });
        if (!covers)
            advisory(
                `P4c:${p.name}`,
                `engines.node="${range}" does not include current Node ${cur}, consumers hit EBADENGINE on every install (M4-3 F2)`,
                'Fix: relax to ">=22" (same decision as M4-2 F4)',
            );
        else c.pass(`P4c:${p.name}`, `engines.node="${range}" covers current Node ${cur}`);
    } else {
        c.info(`P4c:${p.name}`, "No engines field (usable, but recommend declaring >=22)");
    }

    if (p.pkg.bin) {
        c.info(
            `P4d:${p.name}`,
            `Bundled bin:${Object.keys(p.pkg.bin).join(", ")}(may exit 1 directly on consumer machine when depending on repo-internal files, M4-2 F2)`,
        );
    }
    if (p.pkg.peerDependencies && !p.pkg.peerDependenciesMeta) {
        c.info(
            `P4e:${p.name}`,
            `peer ${Object.keys(p.pkg.peerDependencies).join(", ")} Not marked optional (M4-3 F5)`,
        );
    }
    if (p.pkg.main?.endsWith(".ts") || p.pkg.module?.endsWith(".ts"))
        advisory(
            `P4f:${p.name}`,
            "main/module points to.ts, misleading for non-bundler consumers (M4-3 F3)",
        );
}

// ---------------------------------------------------------------- P5: changeset publish-plan (silent no-op gate)
let planJson = null;
{
    const { env, cleanup } = pnpmEnv();
    try {
        const r = runSync(
            "npx",
            [
                "changeset",
                "publish-plan",
                "--output",
                path.join(os.tmpdir(), "dogeared-publish-plan.json"),
            ],
            {
                env,
                allowFail: true,
            },
        );
        const planPath = path.join(os.tmpdir(), "dogeared-publish-plan.json");
        planJson = exists(planPath) ? JSON.parse(readFileSync(planPath, "utf8")) : null;
        // Criteria based on publish-plan JSON: empty plan array = no packages will enter registry this release
        const planned = Array.isArray(planJson?.plan) ? planJson.plan : null;
        const empty = planned
            ? planned.length === 0
            : /No projects to publish or tag/i.test(r.combined);
        if (mode === "publish") {
            if (empty)
                c.fail(
                    "P5",
                    "changeset publish-plan empty: this release will publish no packages to registry (typical cause: packages in publish list still private, or no pending changesets)",
                    `plan=${JSON.stringify(planJson ?? null).slice(0, 300)}\nThis is the "silent no-op" scenario; release pipeline must stop here`,
                );
            else
                c.pass(
                    "P5",
                    `publish-plan has ${planned?.length ?? "?"} items, publish will not no-op`,
                    JSON.stringify(planJson ?? {}).slice(0, 800),
                );
        } else if (empty) {
            c.warn(
                "P5",
                "publish-plan empty (three packages private or no pending changesets); check mode does not block",
                r.combined.split("\n").filter(Boolean).slice(0, 4).join("\n"),
            );
        } else {
            c.pass(
                "P5",
                `publish-plan has ${planned?.length ?? "?"} item`,
                JSON.stringify(planJson ?? {}).slice(0, 800),
            );
        }
    } catch (e) {
        c.warn("P5", `publish-plan execution error:${e.message.split("\n")[0]}`);
    } finally {
        cleanup();
    }
}

// ---------------------------------------------------------------- Summary
const ok = report(
    isPublish ? "Pre-publish check (publish mode)" : "Pre-publish check (check mode)",
    c.results,
    {
        json,
        extra: {
            mode,
            tag,
            version: packages[0]?.version ?? null,
            publishSet: PUBLISH_DIRS,
            privatePackages: packages.filter((p) => p.private).map((p) => p.name),
            pack: packResults.map((p) => ({
                name: p.name,
                version: p.version,
                filename: p.filename,
                size: p.size,
                fileCount: p.fileCount,
            })),
            publishPlan: planJson,
        },
    },
);
process.exit(ok ? 0 : 1);
