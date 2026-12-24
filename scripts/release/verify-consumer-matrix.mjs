#!/usr/bin/env node
// M5-6 · Consumer Compatibility Matrix Aggregator
//
// Responsibilities:
//   1. Use prepare-next-minor-fixture.mjs to run a local dry-run of the "next minor" package (default 2.2.0)
//   2. Run consumer-probe.mjs on locally available Node 22 / 24 (one timeline per Node)
//   3. Merge externally collected cell JSON (`--include=`, e.g., produced by docker on Linux),
//      validate key assertions per cell, output JSON + Markdown table (for direct use by docs/npm-consumer.md)
//
// Missing Node major versions on the local machine are not faked: the script runs only what it finds, marks missing cells in output,
// to be filled in by `--include=`.
//
// Usage:
//   node scripts/release/verify-consumer-matrix.mjs \
//     --out=docs/_reviews/consumer-matrix/matrix.json \
//     --include=/tmp/consumer-matrix/node22-linux.json \
//     --include=/tmp/consumer-matrix/node24-linux.json

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = Object.fromEntries(
    process.argv
        .slice(2)
        .filter((a) => a.startsWith("--"))
        .map((a) => {
            const [k, ...rest] = a.replace(/^--/, "").split("=");
            return [k, rest.join("=") || "true"];
        }),
);

const NEXT_VERSION = args["next-version"] || "2.2.0";
const outPath = path.resolve(
    args.out || path.join(repoRoot, "docs/_reviews/consumer-matrix/matrix.json"),
);
const fixtureDir = path.resolve(args.fixtures || path.join(os.tmpdir(), "consumer-matrix-fixture"));
const runDir = path.resolve(args["run-dir"] || path.join(os.tmpdir(), "consumer-matrix"));
const includes = process.argv
    .slice(2)
    .filter((a) => a.startsWith("--include="))
    .map((a) => path.resolve(a.slice("--include=".length)));
const majorWanted = (args.majors || "22,24").split(",").map((s) => Number(s.trim()));

mkdirSync(path.dirname(outPath), { recursive: true });
mkdirSync(runDir, { recursive: true });

// ---------------------------------------------------------------- fixture

const fx = spawnSync(
    process.execPath,
    [
        path.join(repoRoot, "scripts/release/prepare-next-minor-fixture.mjs"),
        `--version=${NEXT_VERSION}`,
        `--out=${fixtureDir}`,
    ],
    { encoding: "utf8" },
);
if (fx.status !== 0) {
    console.error(fx.stdout, fx.stderr);
    process.exit(1);
}
const fixture = JSON.parse(fx.stdout.slice(0, fx.stdout.lastIndexOf("}") + 1));
const nextTokens = fixture.tarballs.tokens.file;
const nextOg = fixture.tarballs["og-image"].file;
console.log(`fixture: ${NEXT_VERSION} → ${path.dirname(nextTokens)}`);

// ---------------------------------------------------------------- local node discovery

function findLocalNode(major) {
    const candidates = [];
    const nvmRoot = path.join(os.homedir(), ".nvm", "versions", "node");
    if (existsSync(nvmRoot)) {
        for (const dir of readdirSync(nvmRoot)) {
            if (dir.startsWith(`v${major}.`))
                candidates.push(path.join(nvmRoot, dir, "bin", "node"));
        }
    }
    if (Number(process.versions.node.split(".")[0]) === major) candidates.push(process.execPath);
    candidates.sort().reverse();
    return candidates.find((c) => existsSync(c)) || null;
}

const cells = [];
for (const major of args["skip-local"] === "true" ? [] : majorWanted) {
    if (args.docker === "true") {
        const cell = `node${major}-linux`;
        const cellOut = path.join(runDir, `${cell}.json`);
        const image = process.env.CONSUMER_MATRIX_IMAGE_NODE || `node:${major}-bookworm-slim`;
        console.log(`[docker] ${image} → ${cell}`);
        const res = spawnSync(
            "docker",
            [
                "run",
                "--rm",
                "-v",
                `${path.join(repoRoot, "scripts/release")}:/probe:ro`,
                "-v",
                `${path.dirname(nextTokens)}:/fx:ro`,
                "-v",
                `${runDir}:/out`,
                image,
                "node",
                "/probe/consumer-probe.mjs",
                `--cell=${cell}`,
                `--next-tokens=/fx/${path.basename(nextTokens)}`,
                `--next-og=/fx/${path.basename(nextOg)}`,
                `--out=/out/${cell}.json`,
            ],
            { encoding: "utf8", stdio: "inherit", timeout: 30 * 60 * 1000 },
        );
        if (res.status !== 0) console.error(`[FAIL] ${cell} docker exit=${res.status}`);
        if (existsSync(cellOut)) cells.push(JSON.parse(readFileSync(cellOut, "utf8")));
        else cells.push({ cell, ok: false, node: null, error: `docker probe exit ${res.status}` });
        continue;
    }
    const nodeBin = findLocalNode(major);
    if (!nodeBin) {
        console.log(`[SKIP] node${major}: local machine lacks executable for that major version`);
        cells.push({
            cell: `node${major}-${process.platform}`,
            node: null,
            ok: false,
            missing: true,
        });
        continue;
    }
    const cell = `node${major}-${process.platform}`;
    const cellOut = path.join(runDir, `${cell}.json`);
    const res = spawnSync(
        nodeBin,
        [
            path.join(repoRoot, "scripts/release/consumer-probe.mjs"),
            `--cell=${cell}`,
            `--next-tokens=${nextTokens}`,
            `--next-og=${nextOg}`,
            `--out=${cellOut}`,
        ],
        { encoding: "utf8", stdio: "inherit" },
    );
    if (res.status !== 0) {
        console.error(`[FAIL] ${cell} exit=${res.status}`);
    }
    if (existsSync(cellOut)) cells.push(JSON.parse(readFileSync(cellOut, "utf8")));
    else cells.push({ cell, ok: false, node: null, error: `probe exit ${res.status}` });
}

// ---------------------------------------------------------------- merge external cells

for (const file of includes) {
    if (!existsSync(file)) {
        console.error(`[FAIL] include missing:${file}`);
        process.exitCode = 1;
        continue;
    }
    const ext = JSON.parse(readFileSync(file, "utf8"));
    const list = Array.isArray(ext) ? ext : [ext];
    for (const item of list) {
        const dup = cells.findIndex((c) => c.cell === item.cell);
        if (dup >= 0) cells[dup] = item;
        else cells.push(item);
        console.log(`include: ${item.cell} ok=${item.ok}`);
    }
}

// ---------------------------------------------------------------- validate + render

const STAGE_ASSERT = {
    "install-2.1.1": (s) => s.versions.tokens === "2.1.1" && s.versions.ogImage === "2.1.1",
    "build-2.1.1": (s) => s.verify?.ok === true,
    "upgrade-2.1.2": (s) => s.versions.tokens === "2.1.2" && s.versions.ogImage === "2.1.2",
    "build-2.1.2": (s) => s.verify?.ok === true,
    "next-minor-rehearsal": (s) => s.versions.tokens === NEXT_VERSION,
    "build-next-minor": (s) => s.verify?.ok === true,
    "rollback-pin-2.1.2": (s) => s.versions.tokens === "2.1.2",
    "build-rollback-pin": (s) => s.verify?.ok === true,
    "rollback-lockfile-ci": (s) => s.versions.tokens === "2.1.2",
    "build-rollback-lock": (s) => s.verify?.ok === true,
};

const problems = [];
const rendered = [];
for (const cell of cells) {
    if (cell.missing) {
        problems.push(`${cell.cell}: missing Node major version, skipped`);
        continue;
    }
    if (!cell.ok) problems.push(`${cell.cell}: probe ok=false`);
    for (const [name, assert] of Object.entries(STAGE_ASSERT)) {
        const stage = (cell.stages || []).find((s) => s.name === name);
        if (!stage) {
            problems.push(`${cell.cell}: missing stage ${name}`);
            continue;
        }
        if (!stage.ok) problems.push(`${cell.cell}: stage ${name} Failure`);
        else if (!assert(stage))
            problems.push(`${cell.cell}: stage ${name} Assertion not satisfied`);
    }
    rendered.push(cell);
}

const table = [
    "| Cell | Node | npm | OS | First install `2.1.1` (s) | Upgrade `2.1.2` (s) | Minor dry-run (s) | Pin rollback (s) | Lockfile rollback (s) | Peer warning | Other npm warnings | Result |",
    "| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
];
for (const c of rendered) {
    const ms = c.installMs || {};
    const s = (k) => ((ms[k] || 0) / 1000).toFixed(1);
    table.push(
        `| \`${c.cell}\` | ${c.node} | ${c.npm} | ${c.platform} ${c.osRelease} | ${s("install-2.1.1")} | ` +
            `${s("upgrade-2.1.2")} | ${s("next-minor-rehearsal")} | ${s("rollback-pin-2.1.2")} | ` +
            `${s("rollback-lockfile-ci")} | ${(c.peerWarnings || []).length} | ` +
            `${(c.otherWarnings || []).length} | ${c.ok ? "PASS" : "FAIL"} |`,
    );
}

const summary = {
    card: "M5-6",
    generatedAt: new Date().toISOString(),
    registry: {
        base: "2.1.1",
        current: "2.1.2",
        nextMinorRehearsal: NEXT_VERSION,
        note: `Not in registry ${NEXT_VERSION}: that column uses locally packaged same-source tarball for dry-run`,
    },
    fixture,
    ok: problems.length === 0,
    problems,
    cells: rendered,
    markdown: table.join("\n"),
};

writeFileSync(outPath, JSON.stringify(summary, null, 2) + "\n");
console.log(`\n${table.join("\n")}\n`);
console.log(`MATRIX ${summary.ok ? "PASS" : "FAIL"}  cells=${rendered.length}  → ${outPath}`);
if (problems.length) {
    for (const p of problems) console.error(` - ${p}`);
}
process.exit(summary.ok ? 0 : 1);
