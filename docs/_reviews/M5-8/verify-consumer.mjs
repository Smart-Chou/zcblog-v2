#!/usr/bin/env node
// M5-8 · Clean consumer acceptance (testing npm pack tarball without touching registry)
//
//   node verify-consumer.mjs [--dist dist] [--root <consumer dir>]
//
// Criteria: Installed version is 2.1.2 from tarball, release metadata is public, both pages correctly render Badge/Button,
// scoped styles and token variables are included in the artifact. RESULT PASS/FAIL summary line provided for direct grep in reports.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";

const argv = process.argv.slice(2);
const opt = (name, fallback = null) => {
    const i = argv.indexOf(name);
    return i === -1 ? fallback : (argv[i + 1] ?? fallback);
};
const root = path.resolve(opt("--root", process.cwd()));
const dist = path.resolve(root, opt("--dist", "dist"));
const fails = [];
const oks = [];
const ok = (msg) => oks.push(msg);
const bad = (msg) => fails.push(msg);

// ---- 1. Content in node_modules is the tarball content ----
const installed = path.join(root, "node_modules/@marxchou/dogeared-ui/package.json");
if (!existsSync(installed)) bad("@marxchou/dogeared-ui not found in node_modules");
else {
    const pkg = JSON.parse(readFileSync(installed, "utf8"));
    if (pkg.version === "2.1.2") ok(`installed version = ${pkg.version}`);
    else bad(`installed version = ${pkg.version}(expected 2.1.2)`);
    if (pkg.private === false) ok("installed private = false");
    else bad(`installed private = ${JSON.stringify(pkg.private)}`);
    if (pkg.publishConfig?.access === "public") ok("installed publishConfig.access = public");
    else bad("installed missing publishConfig.access=public");
    for (const f of [
        "dist/Badge.astro",
        "dist/Button.astro",
        "dist/index.js",
        "LICENSE",
        "NOTICE",
        "CHANGELOG.md",
    ]) {
        const p = path.join(root, "node_modules/@marxchou/dogeared-ui", f);
        if (existsSync(p)) ok(`tarball contains ${f}`);
        else bad(`tarball missing ${f}`);
    }
}

// ---- 2. Page correctly renders components ----
const cssFiles = existsSync(path.join(dist, "_astro"))
    ? readdirSync(path.join(dist, "_astro"))
          .filter((f) => f.endsWith(".css"))
          .map((f) => path.join(dist, "_astro", f))
    : [];
const css = cssFiles.map((f) => readFileSync(f, "utf8")).join("\n");

const indexHtml = readFileSync(path.join(dist, "index.html"), "utf8");
const subHtml = readFileSync(path.join(dist, "subpath/index.html"), "utf8");

const badgeVariants = ["default", "note", "tip", "danger", "success", "warning"];
for (const v of badgeVariants) {
    if (indexHtml.includes(`badge badge--${v}`)) ok(`index renders badge--${v}`);
    else bad(`index missing badge--${v}`);
}
for (const size of ["sm", "md", "lg"]) {
    if (indexHtml.includes(`badge--${size}`)) ok(`index renders badge--${size}`);
    else bad(`index missing badge--${size}`);
}
if (indexHtml.includes("btn btn-primary")) ok("index renders btn-primary");
else bad("index missing btn-primary");
if (indexHtml.includes("btn btn-secondary")) ok("index renders btn-secondary");
else bad("index missing btn-secondary");
if (
    /<a href="https:\/\/example\.com\/"[^>]*class="[^"]*btn-secondary[^"]*"[^>]*target="_blank"/.test(
        indexHtml,
    )
)
    ok("Button forwards href/target");
else bad("Button does not forward href/target to <a>");

if (subHtml.includes("badge badge--tip") && subHtml.includes("btn btn-primary"))
    ok("Subpath page renders via subpath export");
else bad("Subpath page did not render Badge/Button (subpath export broken)");

// ---- 3. Scoped styles and token variables are included in the artifact ----
for (const sel of [
    ".badge[data-astro-cid",
    ".badge--tip",
    ".btn-primary[data-astro-cid",
    ".btn-secondary",
]) {
    if (css.includes(sel)) ok(`Artifact CSS contains ${sel}`);
    else bad(`Artifact CSS missing ${sel}`);
}
for (const v of ["--radius-full", "--color-accent"]) {
    if (css.includes(v)) ok(`Artifact CSS contains tokens variables ${v}`);
    else bad(`Artifact CSS missing tokens variables ${v}(tokens layer not included in build)`);
}

console.log(`consumer root: ${root}`);
for (const line of oks) console.log(`  PASS  ${line}`);
for (const line of fails) console.log(`  FAIL  ${line}`);
console.log(
    `\nRESULT ${fails.length === 0 ? "PASS" : "FAIL"}  checks=${oks.length + fails.length} fails=${fails.length}`,
);
process.exit(fails.length === 0 ? 0 : 1);
