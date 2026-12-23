#!/usr/bin/env node
/**
 * Package smoke test (M4-6 · F6): locks down which files actually get published and the "bare Node cannot import" rule.
 * Documented limitation.
 *
 *   pnpm --filter ./packages/ui test
 *
 * The package's visible API is `.astro` components; only Astro/Vite's compiler can consume them—no "compile to plain JS".
 * This is the case. Therefore, assertions here are split into two categories:
 *  1. Release shape: every entry in the manifest points to a real file in dist, and component bodies (.astro) are indeed in the package;
 *  2. Constraint verification: bare Node imports of barrel files will fail due to `.astro` extensions (exactly what the README
 *  "Requirements" section specifies) — tests lock this constraint to prevent someone from assuming it works and silently releasing a broken package.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(here, "..");
const pkgJson = JSON.parse(readFileSync(path.join(pkgRoot, "package.json"), "utf8"));
const read = (rel) => readFileSync(path.join(pkgRoot, rel), "utf8");
const COMPONENTS = ["Badge.astro", "Button.astro"];

/* ───────────────────────── 1. Release Shape ───────────────────────── */

test("package: all entries point to dist, none to.ts", () => {
    assert.equal(pkgJson.main, "./dist/index.js");
    assert.equal(pkgJson.types, "./dist/index.d.ts");
    assert.equal(
        "module" in pkgJson,
        false,
        "module field removed (misleading for modern resolvers)",
    );

    const targets = [];
    const collect = (value) => {
        if (typeof value === "string") {
            if (value.startsWith("./")) targets.push(value);
        } else if (value && typeof value === "object") Object.values(value).forEach(collect);
    };
    collect(pkgJson.exports);
    for (const t of targets) {
        assert.ok(
            !t.endsWith(".ts") || t.endsWith(".d.ts"),
            `exports still has.ts source entries:${t}`,
        );
        assert.ok(existsSync(path.join(pkgRoot, t)), `exports target missing:${t}`);
    }
});

test("package: self-import resolves to dist/index.js", () => {
    const resolved = import.meta.resolve(pkgJson.name);
    assert.ok(resolved.endsWith("/dist/index.js"), `actually resolves to ${resolved}`);
    assert.ok(
        import.meta.resolve(`${pkgJson.name}/Badge.astro`).endsWith("/dist/Badge.astro"),
        "subpath Badge.astro should point to dist",
    );
});

test("package: both component bodies in dist and src (no more no less)", () => {
    for (const file of COMPONENTS) {
        assert.ok(existsSync(path.join(pkgRoot, "dist", file)), `dist/${file} Missing`);
        assert.ok(existsSync(path.join(pkgRoot, "src", file)), `src/${file} Missing`);
        assert.equal(read(`dist/${file}`), read(`src/${file}`), `dist/${file} differs from source`);
    }
});

test("package: bucket file re-exports all components (pure ESM, no TS syntax)", () => {
    const barrel = read("dist/index.js");
    for (const file of COMPONENTS) assert.match(barrel, new RegExp(`from "./${file}"`));
    assert.doesNotMatch(
        barrel,
        /:\s*[A-Z][A-Za-z<>\[\]|\s]*[=;,)]/,
        "bucket file has suspected leftover type annotations",
    );
});

/* ───────────────────────── 2. Component Contract ───────────────────────── */

test("components: each.astro has Props interface + scoped style", () => {
    for (const file of COMPONENTS) {
        const text = read(`src/${file}`);
        assert.match(text, /^---[\s\S]*?---/, `${file} missing frontmatter`);
        assert.match(text, /interface Props/, `${file} missing Props interface`);
        assert.match(text, /<style[^>]*>/, `${file} missing scoped style`);
        assert.doesNotMatch(text, /from\s+["']~\//, `${file} must not import site alias ~/`);
    }
});

/* ───────────────────────── 3. Documented Limitations (Bare Node Cannot Import)───────────────────────── */

test("limitation: bare Node import bucket file fails due to.astro (README notes, not a bad package)", async () => {
    const entry = path.join(pkgRoot, "dist", "index.js");
    await assert.rejects(
        () => import(entry),
        (error) => {
            // Both legitimate failure modes count as "fail per docs":
            //   ERR_UNKNOWN_FILE_EXTENSION — node does not recognize.astro
            //   ERR_MODULE_NOT_FOUND — resolver treats it as a regular module and cannot find it
            assert.match(
                String(error.code),
                /ERR_UNKNOWN_FILE_EXTENSION|ERR_MODULE_NOT_FOUND/,
                `unexpected error code ${error.code}: ${error.message}`,
            );
            return true;
        },
    );
});

test('limitation: README "Requirements" explicitly states only usable in Astro/Vite', () => {
    const readme = read("README.md");
    const section = readme.split(/^## Requirements$/m)[1] ?? "";
    assert.ok(section.length > 0, "README missing Requirements section");
    const requirements = section.split(/^## /m)[0];
    assert.match(requirements, /Astro/);
    assert.match(requirements, /bare Node/i, "Must state bare Node is not supported");
    assert.match(requirements, /\.astro/, "Must state components are.astro files");
});

/* ───────────────────────── 4. Dependency Ownership ───────────────────────── */

test("package: zero runtime deps, astro is optional peer, no devDependencies", () => {
    assert.equal(pkgJson.dependencies ?? undefined, undefined);
    assert.deepEqual(Object.keys(pkgJson.peerDependencies), ["astro"]);
    assert.equal(pkgJson.peerDependenciesMeta?.astro?.optional, true);
    assert.equal(pkgJson.devDependencies ?? undefined, undefined);
});

test("package: engines covers current Node (no more EBADENGINE)", () => {
    assert.equal(pkgJson.engines.node, ">=22");
    assert.ok(Number(process.versions.node.split(".")[0]) >= 22);
});

/* ───────────────────────── 5. Release Ready (M5-8)───────────────────────── */
// Release status shifts from "verbal decision" to criteria: once someone flips private back or removes publishConfig,
// these cases will fail first, rather than being caught only at release.yml preflight.

test("publish: private:false + publishConfig.access=public (can enter public registry)", () => {
    assert.equal(pkgJson.private, false, "Published package must be private:false");
    assert.equal(
        pkgJson.publishConfig?.access,
        "public",
        "Scoped packages must explicitly set access=public",
    );
});

test("publish: files manifest covers all files required for publishing", () => {
    const files = pkgJson.files ?? [];
    for (const entry of ["dist", "src", "README.md", "CHANGELOG.md", "LICENSE", "NOTICE"]) {
        assert.ok(files.includes(entry), `files missing ${entry}`);
    }
    for (const entry of ["dist", "README.md", "CHANGELOG.md", "LICENSE", "NOTICE"]) {
        assert.ok(
            existsSync(path.join(pkgRoot, entry)),
            `files declared ${entry} does not exist on disk`,
        );
    }
});

test("publish: peer astro and theme's own astro version converge in same range", () => {
    const themePkg = JSON.parse(readFileSync(path.join(pkgRoot, "../../package.json"), "utf8"));
    // Theme places astro in dependencies (site runtime/builder), not devDependencies
    const themeAstro = themePkg.dependencies?.astro ?? themePkg.devDependencies?.astro;
    assert.ok(themeAstro, "Root package.json does not declare astro");
    assert.equal(
        pkgJson.peerDependencies.astro,
        themeAstro,
        `peer astro=${pkgJson.peerDependencies.astro} differs from theme ${themeAstro} inconsistent: components only truly built on this Astro version`,
    );
    const installed = JSON.parse(
        readFileSync(path.join(pkgRoot, "../../node_modules/astro/package.json"), "utf8"),
    ).version;
    const floor = String(themeAstro).replace(/^[\^~>=]+/, "");
    const cmp = (a, b) => {
        const pa = a.split(".").map(Number);
        const pb = b.split(".").map(Number);
        for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
        return 0;
    };
    assert.ok(cmp(installed, floor) >= 0, `astro installed ${installed} below ${themeAstro}`);
});
