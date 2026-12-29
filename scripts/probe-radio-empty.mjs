#!/usr/bin/env node
/**
 * Build-time regression probe for "0 stations": `radioStations = []` is a valid state and must not
 * crash `astro build` at config evaluation; rebuilds with `PUBLIC_RADIO_STATE=empty` and checks `dist/`.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const DIST = join(ROOT, "dist");
const SKIP_BUILD = process.argv.includes("--no-build");

let failed = 0;
const pass = (msg) => console.log(`  ✓ ${msg}`);
const fail = (msg) => {
    failed++;
    console.log(`  ✗ ${msg}`);
};
const skip = (msg) => console.log(`  – ${msg}`);

/* ───────────────────────── 1. Real build ───────────────────────── */
console.log("E1 `PUBLIC_RADIO_STATE=empty` real build");
if (SKIP_BUILD) {
    skip("--no-build: skip build, only verify existing dist");
    if (!existsSync(join(DIST, "radio", "index.html"))) {
        fail(
            "dist/radio/index.html does not exist — use PUBLIC_RADIO_STATE=empty pnpm build:ci first",
        );
    }
} else {
    const started = Date.now();
    const build = spawnSync("pnpm", ["exec", "astro", "build"], {
        cwd: ROOT,
        env: { ...process.env, PUBLIC_RADIO_STATE: "empty" },
        encoding: "utf-8",
        // Build log may be long, only replay tail on failure
        maxBuffer: 64 * 1024 * 1024,
    });
    const seconds = ((Date.now() - started) / 1000).toFixed(0);
    if (build.status === 0) {
        const pages = /(\d+)\s+page\(s\)\s+built/.exec(build.stdout ?? "")?.[1];
        pass(`astro build succeeded (${seconds}s${pages ? ` · ${pages} pages` : ""})`);
        // This is the arrow that used to break: an empty array throws a TypeError during config module evaluation
        if (/Cannot read properties of undefined/.test(build.stderr ?? "")) {
            fail(
                "`Cannot read properties of undefined` appears in build log — derived value dereferences empty array again",
            );
        }
    } else {
        fail(
            `astro build failed (exit ${build.status}, ${seconds}s) — empty array remains fatal error`,
        );
        const tail = `${build.stdout ?? ""}\n${build.stderr ?? ""}`.trim().split("\n").slice(-25);
        console.log(tail.map((line) => `      │ ${line}`).join("\n"));
        console.log(`\\n❌ \"0 stations\" no longer buildable (${failed} items failed)`);
        process.exit(1);
    }
}

/* ───────────────────────── Traverse dist ───────────────────────── */

function walk(dir, out = []) {
    if (!existsSync(dir)) return out;
    for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) walk(full, out);
        else out.push(full);
    }
    return out;
}

const allFiles = walk(DIST);
const htmlFiles = allFiles.filter((file) => file.endsWith(".html"));

/* ─────────────────── 2. Site-wide 0 site-player ─────────────────── */

console.log('E2 dist site-wide no site-player (S0: "not hidden, but absent")');
/* Only real DOM shape counts, not bare strings.
 *
 * Cause: component/variable names like `SitePlayerCopy.astro` contain `site-player`; using
 * `.includes("site-player")` would flag all 439 pages as "still rendering the player",
 * whereas actual `<site-player` elements and `class="*site-player*"` nodes are both 0.
 * The criterion should check "whether the page contains this node", not "whether the artifact contains this word". */
const PLAYER_NODE = /<site-player[\s>]|class="[^"]*\bsite-player\b[^"]*"|id="[^"]*\bsite-player\b/;
const withPlayer = htmlFiles.filter((file) => PLAYER_NODE.test(readFileSync(file, "utf-8")));
if (withPlayer.length === 0) {
    pass(`${htmlFiles.length} HTML files, 0 rendering site-player nodes`);
} else {
    fail(`${withPlayer.length} HTML files still rendering site-player nodes:`);
    for (const file of withPlayer.slice(0, 8)) console.log(`      · ${relative(DIST, file)}`);
}

/* ─────────────────── 3. Player chunk 0 references ─────────────────── */

console.log("E3 player chunk unreferenced");
const chunks = allFiles.filter(
    (file) => file.endsWith(".js") && /site-player/i.test(file) && file.includes("_astro"),
);
if (chunks.length === 0) {
    pass("_astro has no site-player chunk (tree-shaken clean)");
} else {
    // The chunk itself remaining on disk isn't fatal (it won't be downloaded as long as nothing references it), but it's cleaner not to emit it at all
    const referencedBy = htmlFiles.filter((file) => {
        const html = readFileSync(file, "utf-8");
        return chunks.some((chunk) => html.includes(chunk.split("/").pop()));
    });
    if (referencedBy.length === 0) {
        pass(`${chunks.length} chunks on disk but 0 pages reference them (unreachable via HTTP)`);
    } else {
        fail(`${referencedBy.length} pages still referencing player chunk`);
    }
}

/* ─────────────────── 4. /radio/ empty state ─────────────────── */

console.log("E4 `/radio/` and `/en/radio/` render empty state, no trigger button");
for (const [route, lang] of [
    [["radio", "index.html"], "zh"],
    [["en", "radio", "index.html"], "en"],
]) {
    const file = join(DIST, ...route);
    const label = `/${route.slice(0, -1).join("/")}/`;
    if (!existsSync(file)) {
        fail(`${label} artifact missing`);
        continue;
    }
    const html = readFileSync(file, "utf-8");
    const checks = [
        [
            /<button[^>]*\bdata-radio-open\b/,
            0,
            "trigger button not rendered (non-functional elements shouldn't exist)",
        ],
        [
            /<button[^>]*\bdata-radio-station=/g,
            0,
            "station select button not rendered (no stations to switch)",
        ],
        [/<ul[^>]*class="radio-page__stations"/, 0, "no 0-item station grid"],
        [/\bdata-radio-empty\b/, 1, "empty state container exists"],
        [/\bdata-state--empty\b/, 1, "Reuse DataState empty state, no new component created"],
    ];
    for (const [pattern, expected, why] of checks) {
        const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
        const actual = [...html.matchAll(new RegExp(pattern.source, flags))].length;
        const ok = expected === 0 ? actual === 0 : actual >= expected;
        if (ok) pass(`${label} ${why}`);
        else
            fail(
                `${label} /${pattern.source}/ hit ${actual} times, expected ${expected === 0 ? "0" : `≥${expected}`}`,
            );
    }
    // The status line must not still say things like "0 stations", which treats an empty set as data
    if (/0\s*stations/.test(html))
        fail(`${label} still renders "0 stations" stat (empty set!= 0 stations)`);
    else pass(`${label} does not render "0 stations" stat`);
    if (lang === "zh" && !html.includes("No stations playing at the moment"))
        fail(`${label} Missing Chinese empty state title`);
    if (lang === "en" && !html.includes("No station is on air"))
        fail(`${label} Missing English empty state title`);
}

/* ───────────────────────── Summary ───────────────────────── */

if (failed > 0) {
    console.log(`\n❌ "0 stations" probe failed ${failed} Item`);
    process.exit(1);
}
console.log(
    "\n✅ Empty array = valid stopped state: build passes, 0 player nodes, page renders empty state",
);
console.log(
    "   After verification, remember to `pnpm build` rebuild normal dist (dist is now empty-state artifact)",
);
