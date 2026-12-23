#!/usr/bin/env node
// Package build: src/ `.astro` components + TS barrel files → dist/
//
// Why build (M4-6 · F1): when `exports["."]` references `.ts` source, bare Node `import` throws
// ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING. Published components in this package are `.astro`—they only compile in
// Astro/Vite pipeline, **never** importable in bare Node (see README "Requirements").
// Build does two things:
//   1. Copy `src/*.astro` verbatim into `dist/` (component bodies, read by Astro compiler);
//   2. Use tsc to compile `src/index.ts` barrel files into `dist/index.js` + `dist/index.d.ts`.
// This way `exports` references are all real files, and no entry point is `.ts`—the "installed but import explodes" kind of bad package won't be silently published.
// That kind of bad package won't be silently shipped.
//
// Compiler source: workspace root devDependency `typescript` (this package declares no devDependencies,
// Package boundary whitelist B3 allows only runtime dependencies.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(pkgRoot, "src");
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

// 1) Component bodies (.astro) go into dist unchanged: the package foundation, missing one component package breaks it
const components = readdirSync(src).filter((f) => f.endsWith(".astro"));
if (components.length === 0) fail("no.astro components in src/");
for (const file of components) {
    cpSync(path.join(src, file), path.join(dist, file), { preserveTimestamps: true });
}

// 2) Barrel files → dist/index.js + dist/index.d.ts
const run = spawnSync(process.execPath, [tsc, "-p", path.join(pkgRoot, "tsconfig.build.json")], {
    cwd: pkgRoot,
    encoding: "utf8",
});
const out = `${run.stdout ?? ""}${run.stderr ?? ""}`.trim();
if (out) console.log(out);
if (run.status !== 0) fail(`tsc (TypeScript compiler) exits with error. ${run.status})`);

// 3) Self-verification: every export target in the manifest must exist (exposing mismatched entries before release).
const {
    exports: exportsMap = {},
    main,
    types,
} = JSON.parse(readFileSync(path.join(pkgRoot, "package.json"), "utf8"));
const targets = [];
const collect = (value) => {
    if (typeof value === "string") {
        if (value.startsWith("./")) targets.push(value);
    } else if (value && typeof value === "object") Object.values(value).forEach(collect);
};
collect(exportsMap);
for (const extra of [main, types]) if (typeof extra === "string") targets.push(extra);

const missing = targets.filter((t) => !existsSync(path.join(pkgRoot, t)));
if (missing.length) fail(`manifest declared entry missing:${missing.join(", ")}`);

// 4) Barrel files must point to actual components in dist (to prevent tsc from silently stripping.astro files).
const barrel = readFileSync(path.join(dist, "index.js"), "utf8");
const notReexported = components.filter(
    (file) => !barrel.includes(`./${file.replace(/\.astro$/, ".astro")}`),
);
if (notReexported.length) fail(`dist/index.js does not re-export:${notReexported.join(", ")}`);

const size = (dir) =>
    readdirSync(dir, { recursive: true })
        .map((f) => path.join(dir, String(f)))
        .filter((f) => existsSync(f) && statSync(f).isFile())
        .reduce((sum, f) => sum + statSync(f).size, 0);

console.log(
    `BUILD_OK ${components.length} .astro + bucket files · ${targets.length}/${targets.length} entry exists · ${size(dist)} B → ${path.relative(pkgRoot, dist)}/`,
);
