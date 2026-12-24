#!/usr/bin/env node
// Package build: src/*.ts → dist/*.js + dist/*.d.ts
//
// Why build (M4-6 · F1): when `exports["."]` points to.ts source, bare Node `import` will error
// ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING (node only strips types in its own source tree, no node_modules stripping).
// After dist output, `exports`/`main`/`types` point to dist; bare Node, bundler, tsc all resolve.
//
// Compiler source: workspace root devDependency `typescript` (resolved upward per Node resolution,
// no hard-coded paths). This package declares no devDependencies — package boundary allowlist (verify-package-boundary B3) permits only runtime dependencies.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(pkgRoot, "dist");

function fail(message) {
    console.error(`[build] ${message}`);
    process.exit(1);
}

let tsc;
try {
    tsc = createRequire(path.join(pkgRoot, "package.json")).resolve("typescript/bin/tsc");
} catch {
    fail(
        "TypeScript not installed; run from repository root with `pnpm install` (no devDependencies in this package).",
    );
}

rmSync(dist, { recursive: true, force: true });

const run = spawnSync(process.execPath, [tsc, "-p", path.join(pkgRoot, "tsconfig.build.json")], {
    cwd: pkgRoot,
    encoding: "utf8",
});
const out = `${run.stdout ?? ""}${run.stderr ?? ""}`.trim();
if (out) console.log(out);
if (run.status !== 0) fail(`tsc (TypeScript compiler) exits with error. ${run.status})`);

// Artifact self-check: entry and type declarations must exist and not be empty files.
const required = ["index.js", "index.d.ts", "route.js", "route.d.ts", "types.d.ts"];
const missing = required.filter((f) => !existsSync(path.join(dist, f)));
const empty = required.filter(
    (f) => existsSync(path.join(dist, f)) && statSync(path.join(dist, f)).size === 0,
);
if (missing.length) fail(`Missing dist artifact.${missing.join(", ")}`);
if (empty.length) fail(`Dist artifact is an empty file.${empty.join(", ")}`);

const total = readdirSync(dist, { recursive: true })
    .map((f) => path.join(dist, String(f)))
    .filter((f) => existsSync(f) && statSync(f).isFile())
    .reduce((sum, f) => sum + statSync(f).size, 0);

console.log(
    `BUILD_OK ${required.length}/${required.length} Required artifact. ${readdirSync(dist, { recursive: true }).length} Each entry required. ${total} B → ${path.relative(pkgRoot, dist)}/`,
);
