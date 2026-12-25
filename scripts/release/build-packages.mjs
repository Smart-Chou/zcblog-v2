#!/usr/bin/env node
// Site build (M4-4) not in release chain: depends on the local articles in this repo, emits dist/ static site,
//
//   node scripts/release/build-packages.mjs [--json]
//
// and `pnpm build:ci`, handled by deploy-matrix / deploy workflow. Release chain only cares "what shipped in packages".
// And npm package artifacts are handled by deploy-matrix / deploy workflow. The release chain only cares about "what the package ships".
//
// None of the three packages currently has a build script (source only); this script states that explicitly,
// and validates that every exports / main / types target actually exists on disk—once build is in place (M4-6), this automatically starts the build.
import { existsSync } from "node:fs";
import path from "node:path";
import { loadPackages, makeCollector, pnpmEnv, report, runSync } from "./lib.mjs";

const argv = process.argv.slice(2);
const json = argv.includes("--json");

const c = makeCollector();
const packages = loadPackages();
const { env, cleanup } = pnpmEnv();
const built = [];

try {
    for (const p of packages) {
        const buildScript = p.pkg.scripts?.build;
        if (!buildScript) {
            c.info(
                `B1:${p.name}`,
                "No build script: publish from source (publish mode blocked by preflight P4b)",
            );
            continue;
        }
        const r = runSync("pnpm", ["run", "build"], {
            cwd: path.join(path.dirname(p.pkgPath)),
            env,
            allowFail: true,
        });
        if (r.code === 0) {
            built.push(p.name);
            c.pass(`B1:${p.name}`, `build succeeded (${buildScript})`);
        } else {
            c.fail(
                `B1:${p.name}`,
                `build failed (${buildScript}), release chain stops here`,
                r.combined.slice(-1200),
            );
        }
    }

    // exports / main / types targets must actually exist (build artifact mismatches surface here, not after release)
    for (const p of packages) {
        const dir = path.dirname(p.pkgPath);
        const targets = new Set();
        const collect = (v) => {
            if (typeof v === "string") {
                if (v.startsWith("./")) targets.add(v);
            } else if (v && typeof v === "object") Object.values(v).forEach(collect);
        };
        collect(p.pkg.exports ?? {});
        for (const k of ["main", "module", "types"])
            if (typeof p.pkg[k] === "string") targets.add(p.pkg[k]);
        const missing = [...targets].filter((t) => !existsSync(path.join(dir, t)));
        if (missing.length)
            c.fail(
                `B2:${p.name}`,
                `Declared entry does not exist on disk:${missing.join(", ")}`,
                `Package directory ${p.dir}`,
            );
        else
            c.pass(
                `B2:${p.name}`,
                `${targets.size} declaration entries all exist (${[...targets].slice(0, 3).join(", ")}${targets.size > 3 ? " …" : ""})`,
            );
    }
} finally {
    cleanup();
}

report("Package build (packages/*)", c.results, { json, extra: { built } });
process.exit(c.results.some((r) => r.level === "FAIL") ? 1 : 0);
