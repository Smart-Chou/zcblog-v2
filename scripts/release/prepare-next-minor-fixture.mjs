#!/usr/bin/env node
// M5-6 · "next minor" upgrade preview package (local build, no registry entry)
//
// Registry currently has 2.1.0 / 2.1.1 / 2.1.2; next minor (2.2.0) is not yet released.
// To prove upgrade doc steps are not just theoretical for "minor upgrades," this script copies two packages
// from the repo to a temp directory, changes version to target minor, and `npm pack --ignore-scripts` builds them as local
// tarballs for consumer-probe.mjs to run a real upgrade via `npm install <tgz>`.
//
// Boundary: does not write to packages/** (copies to temp then modifies), does not publish, does not modify repo version.
//
// Usage:
//   node scripts/release/prepare-next-minor-fixture.mjs --version=2.2.0 --out=/tmp/fx
// Output (stdout JSON + final INSTALL command):
//   {"version":"2.2.0","tarballs":{...}}

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = Object.fromEntries(
    process.argv
        .slice(2)
        .filter((a) => a.startsWith("--"))
        .map((a) => {
            const [k, ...rest] = a.replace(/^--/, "").split("=");
            return [k, rest.join("=")];
        }),
);

const version = args.version || "2.2.0";
const outDir = path.resolve(args.out || path.join(repoRoot, ".tmp-next-minor"));
if (!/^\d+\.\d+\.\d+$/.test(version)) {
    console.error(`Version must be x.y.z:${version}`);
    process.exit(2);
}

const packages = [
    { dir: "tokens", name: "@marxchou/dogeared-tokens", tarName: "tokens" },
    { dir: "og-image", name: "@marxchou/dogeared-og-image", tarName: "og-image" },
];

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const tarballs = {};
for (const p of packages) {
    const src = path.join(repoRoot, "packages", p.dir);
    const dst = path.join(outDir, "src", p.dir);
    cpSync(src, dst, { recursive: true, filter: (s) => !s.includes(`${path.sep}node_modules`) });

    const pkgPath = path.join(dst, "package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
    const from = pkg.version;
    pkg.version = version;
    writeFileSync(pkgPath, JSON.stringify(pkg, null, 4) + "\n");

    // og-image dist must be pre-built in repo (scripts/build.mjs depends on root typescript;
    // it won't run if copied out), --ignore-scripts uses existing artifacts directly.
    if (p.dir === "og-image" && !existsSync(path.join(dst, "dist", "index.js"))) {
        console.error(
            "packages/og-image/dist missing: run `pnpm --filter @marxchou/dogeared-og-image build` at repo root first",
        );
        process.exit(2);
    }

    const res = spawnSync("npm", ["pack", "--ignore-scripts", "--pack-destination", outDir], {
        cwd: dst,
        encoding: "utf8",
    });
    if (res.status !== 0) {
        console.error(res.stdout, res.stderr);
        process.exit(1);
    }
    const file = path.join(outDir, res.stdout.trim().split("\n").pop().trim());
    const packed = spawnSync("tar", ["-xzOf", file, "package/package.json"], { encoding: "utf8" });
    const packedVersion = packed.status === 0 ? JSON.parse(packed.stdout).version : null;
    if (packedVersion !== version) {
        console.error(`Tarball version mismatch:${file} → ${packedVersion}`);
        process.exit(1);
    }
    tarballs[p.tarName] = { package: p.name, from, file, bytes: readFileSync(file).length };
}

const result = { version, tarballs };
console.log(JSON.stringify(result, null, 2));
console.log(`INSTALL ${tarballs.tokens.file} ${tarballs["og-image"].file}`);
