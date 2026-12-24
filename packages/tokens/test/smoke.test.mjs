#!/usr/bin/env node
/**
 * Package smoke tests (M4-6 · F6 / M4-2 F1)
 *
 *   pnpm --filter ./packages/tokens test
 *
 * This package exports **files** (CSS + JSON) without runtime code; assertions focus on two things:
 *  1. Every entry point in `exports` points to a real file, and `.` resolves to `tokens.css` (not
 * ERR_PACKAGE_PATH_NOT_EXPORTED);
 *  2. `tokens.css` and `tokens.json` compiled results are **byte-for-byte identical** (no artifact drift).
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(here, "..");
const pkgJson = JSON.parse(readFileSync(path.join(pkgRoot, "package.json"), "utf8"));

/* ───────────────────────── 1. exports Shape ───────────────────────── */

test("exports: `.` points to tokens.css (bare import no longer PACKAGE_PATH_NOT_EXPORTED)", () => {
    assert.equal(pkgJson.exports["."], "./tokens.css");
    const resolved = import.meta.resolve(pkgJson.name);
    assert.ok(resolved.endsWith("/tokens.css"), `actually resolves to ${resolved}`);
});

test("exports: every entry is a real file, and root entry is not fake JS", () => {
    const targets = [];
    const collect = (value) => {
        if (typeof value === "string") {
            if (value.startsWith("./")) targets.push(value);
        } else if (value && typeof value === "object") Object.values(value).forEach(collect);
    };
    collect(pkgJson.exports);
    assert.ok(targets.length >= 4);
    for (const t of targets) {
        assert.ok(existsSync(path.join(pkgRoot, t)), `exports target missing:${t}`);
    }
    // Root entry must be a style/data file: this package has no runnable JS API; do not use an empty JS file to bypass the parser
    assert.doesNotMatch(
        pkgJson.exports["."],
        /\.(js|mjs|cjs|ts)$/,
        `root entry must not be JS/TS:${pkgJson.exports["."]}`,
    );
    assert.equal("main" in pkgJson, false, "must not declare main: no JS entry");
    assert.equal("module" in pkgJson, false, "must not declare module: no JS entry");
});

test("exports: tokens.json resolvable by Node via subpath", () => {
    const resolved = import.meta.resolve(`${pkgJson.name}/tokens.json`);
    assert.ok(resolved.endsWith("/tokens.json"), `actually resolves to ${resolved}`);
});

/* ───────────────────────── 2. Artifact Consistency ───────────────────────── */

test("tokens.css and tokens.json byte-identical (compiler --check passes)", () => {
    const run = spawnSync(
        process.execPath,
        [path.join(pkgRoot, "scripts", "build-tokens.mjs"), "--check"],
        {
            cwd: pkgRoot,
            encoding: "utf8",
        },
    );
    assert.equal(run.status, 0, `--check failed:\n${run.stdout}${run.stderr}`);
    const css = readFileSync(path.join(pkgRoot, "tokens.css"));
    assert.ok(css.length > 1000, `tokens.css only has ${css.length} B, suspected incomplete`);
    assert.match(css.toString("utf8"), /:root/);
});

test("tokens.json: structure usable (palette / primitive / semantic three parts)", () => {
    const tokens = JSON.parse(readFileSync(path.join(pkgRoot, "tokens.json"), "utf8"));
    for (const key of ["palette", "primitive", "semantic"]) {
        assert.equal(typeof tokens[key], "object", `tokens.json missing ${key}`);
    }
    assert.ok(Object.keys(tokens.semantic.light ?? {}).length > 0, "semantic.light empty");
});

/* ───────────────────────── 3. Package Shape ───────────────────────── */

test("package: zero deps, CSS sideEffects flag, engines covers current Node", () => {
    assert.equal(pkgJson.dependencies ?? undefined, undefined);
    assert.equal(pkgJson.peerDependencies ?? undefined, undefined);
    assert.deepEqual(pkgJson.sideEffects, ["**/*.css"]);
    assert.equal(pkgJson.engines.node, ">=22");
    assert.ok(Number(process.versions.node.split(".")[0]) >= 22);
});

test("package: all three deliverables in files allowlist", () => {
    for (const f of ["tokens.json", "tokens.css", "variables.css", "LICENSE", "NOTICE"]) {
        assert.ok(pkgJson.files.includes(f), `files allowlist missing ${f}`);
        assert.ok(existsSync(path.join(pkgRoot, f)), `${f} does not exist`);
    }
});

test("sha256 record (for tarball compare)", () => {
    const digest = (rel) =>
        createHash("sha256")
            .update(readFileSync(path.join(pkgRoot, rel)))
            .digest("hex");
    console.log(
        `SHA256 tokens.css=${digest("tokens.css")} variables.css=${digest("variables.css")} tokens.json=${digest("tokens.json")}`,
    );
});
