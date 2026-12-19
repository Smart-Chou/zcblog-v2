#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RECONCILE = path.join(HERE, "reconcile-tasks.py");
const DEFAULT_ORCA_INSTALL_DIR = "/opt/stably-orca";
const CLIENT_REL = path.join(
    "resources",
    "app.asar.unpacked",
    "out",
    "cli",
    "runtime",
    "client.js",
);
const VERSION_REL = path.join("resources", "app.asar.unpacked", "out", "package.json");

const USAGE = `Usage: node .claude/roles/bin/dismiss-stale-suggestions.mjs [options]

Default mode is --dry-run: run reconcile-tasks.py --json and list open
suggestions whose stale_evidence is non-empty. Only --apply calls
bots.suggestions.dismiss through Orca's RuntimeClient.

Options:
  --dry-run              list targets without changing Orca state (default)
  --apply                dismiss selected open suggestions
  --id <suggestion-id>   select explicit open suggestion(s); repeatable or comma-separated
  --report <path>        read an existing reconcile JSON report instead of running reconcile-tasks.py
  --repo <path>          forwarded to reconcile-tasks.py
  --state-dir <path>     forwarded to reconcile-tasks.py
  --items-db <path>      forwarded to reconcile-tasks.py
  --look-around <path>   forwarded to reconcile-tasks.py
  --bots-dir <path>      forwarded to reconcile-tasks.py
  --base <ref>           forwarded to reconcile-tasks.py (default: main)
  -h, --help             show this help

Environment:
  ORCA_INSTALL_DIR       Orca install directory containing resources/app.asar.unpacked
                         (default: ${DEFAULT_ORCA_INSTALL_DIR})
  PYTHON                 Python executable for reconcile-tasks.py (default: python3)
`;

class CliError extends Error {}

function parseCli(argv) {
    let parsed;
    try {
        parsed = parseArgs({
            args: argv,
            allowPositionals: false,
            options: {
                "dry-run": { type: "boolean", default: false },
                apply: { type: "boolean", default: false },
                id: { type: "string", multiple: true, default: [] },
                report: { type: "string" },
                repo: { type: "string" },
                "state-dir": { type: "string" },
                "items-db": { type: "string" },
                "look-around": { type: "string" },
                "bots-dir": { type: "string" },
                base: { type: "string" },
                help: { type: "boolean", short: "h", default: false },
            },
        });
    } catch (err) {
        throw new CliError(`${err.message}\n\n${USAGE}`);
    }
    const values = parsed.values;
    if (values.help) return { values, help: true };
    if (values.apply && values["dry-run"]) {
        throw new CliError("use either --dry-run or --apply, not both");
    }
    const ids = [];
    for (const raw of values.id) {
        for (const id of String(raw).split(",")) {
            const trimmed = id.trim();
            if (trimmed && !ids.includes(trimmed)) ids.push(trimmed);
        }
    }
    return { values, ids, apply: Boolean(values.apply), help: false };
}

function probeInstall() {
    const installDir = process.env.ORCA_INSTALL_DIR?.trim() || DEFAULT_ORCA_INSTALL_DIR;
    const clientPath = path.join(installDir, CLIENT_REL);
    try {
        if (!existsSync(clientPath) || !statSync(clientPath).isFile()) {
            throw new CliError(
                `Orca RuntimeClient not found at ${clientPath}; set ORCA_INSTALL_DIR to the Orca install directory (default ${DEFAULT_ORCA_INSTALL_DIR})`,
            );
        }
    } catch (err) {
        if (err instanceof CliError) throw err;
        throw new CliError(
            `cannot access Orca RuntimeClient at ${clientPath}: ${err.message}; set ORCA_INSTALL_DIR to the Orca install directory`,
        );
    }
    let version = "unknown";
    try {
        const pkg = JSON.parse(readFileSync(path.join(installDir, VERSION_REL), "utf8"));
        if (typeof pkg.version === "string" && pkg.version.trim()) {
            version = pkg.version.trim();
        }
    } catch {
        // Version is diagnostic only; client.js presence is the hard requirement.
    }
    return { installDir, clientPath, version };
}

function loadReport(values) {
    if (values.report) {
        try {
            return JSON.parse(readFileSync(values.report, "utf8"));
        } catch (err) {
            throw new CliError(`could not read reconcile report ${values.report}: ${err.message}`);
        }
    }
    const args = [RECONCILE, "--json"];
    for (const [key, flag] of [
        ["repo", "--repo"],
        ["state-dir", "--state-dir"],
        ["items-db", "--items-db"],
        ["look-around", "--look-around"],
        ["bots-dir", "--bots-dir"],
        ["base", "--base"],
    ]) {
        if (values[key]) args.push(flag, values[key]);
    }
    const python = process.env.PYTHON?.trim() || "python3";
    const result = spawnSync(python, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (result.error) {
        throw new CliError(`failed to run ${python} ${RECONCILE}: ${result.error.message}`);
    }
    if (result.status !== 0) {
        const detail = (result.stderr || result.stdout || "").trim();
        throw new CliError(
            `reconcile-tasks.py exited ${result.status}${detail ? `: ${detail}` : ""}`,
        );
    }
    try {
        return JSON.parse(result.stdout);
    } catch (err) {
        throw new CliError(`invalid JSON from reconcile-tasks.py: ${err.message}`);
    }
}

function selectTargets(report, ids) {
    const open = Array.isArray(report.open_suggestions) ? report.open_suggestions : [];
    if (ids.length > 0) {
        const byId = new Map(open.map((entry) => [entry.id, entry]));
        const missing = ids.filter((id) => !byId.has(id));
        if (missing.length > 0) {
            throw new CliError(`--id not found among open_suggestions: ${missing.join(", ")}`);
        }
        return ids.map((id) => ({ entry: byId.get(id), manual: true }));
    }
    return open
        .filter((entry) => Array.isArray(entry.stale_evidence) && entry.stale_evidence.length > 0)
        .map((entry) => ({ entry, manual: false }));
}

function formatEvidence(list) {
    return Array.isArray(list) && list.length > 0 ? list.join("；") : "—";
}

function printTarget({ entry, manual }) {
    console.log(`- id=${entry.id} bot=${entry.bot} (bot_id=${entry.bot_id})`);
    console.log(`  title: ${entry.title}`);
    console.log(`  stale_evidence: ${formatEvidence(entry.stale_evidence)}`);
    console.log(`  active_evidence: ${formatEvidence(entry.active_evidence)}`);
    if (manual && !(Array.isArray(entry.stale_evidence) && entry.stale_evidence.length > 0)) {
        console.log("  note: selected manually with --id; stale_evidence is empty");
    }
}

async function dismissAll(probe, targets) {
    let RuntimeClient;
    try {
        const require = createRequire(import.meta.url);
        ({ RuntimeClient } = require(probe.clientPath));
    } catch (err) {
        throw new CliError(`failed to load ${probe.clientPath}: ${err.message}`);
    }
    if (typeof RuntimeClient !== "function") {
        throw new CliError(`RuntimeClient export not found in ${probe.clientPath}`);
    }
    // Null pairing/environment selectors keep this a local-only call even when
    // ambient ORCA_PAIRING_CODE / ORCA_ENVIRONMENT are set in the shell.
    const client = new RuntimeClient(undefined, undefined, null, null);
    let succeeded = 0;
    let failed = 0;
    for (const { entry, manual } of targets) {
        try {
            await client.call("bots.suggestions.dismiss", {
                botId: entry.bot_id,
                suggestionId: entry.id,
            });
            succeeded += 1;
            console.log(
                `dismissed id=${entry.id} bot=${entry.bot} title=${entry.title}${manual ? " (manual)" : ""}`,
            );
        } catch (err) {
            failed += 1;
            const message = err instanceof Error ? err.message : String(err);
            console.error(
                `failed id=${entry.id} bot=${entry.bot} title=${entry.title}: ${message}`,
            );
        }
    }
    console.log(`dismissed=${succeeded} failed=${failed}`);
    return failed === 0 ? 0 : 1;
}

async function main() {
    const cli = parseCli(process.argv.slice(2));
    if (cli.help) {
        process.stdout.write(USAGE);
        return 0;
    }
    const probe = probeInstall();
    console.log(`Orca ${probe.version} · ${probe.clientPath}`);
    const report = loadReport(cli.values);
    const targets = selectTargets(report, cli.ids);
    if (targets.length === 0) {
        console.log(
            cli.apply
                ? "no open suggestions to dismiss"
                : "dry-run: no open suggestions with stale_evidence",
        );
        return 0;
    }
    if (!cli.apply) {
        console.log(`dry-run: ${targets.length} open suggestion(s) selected`);
        for (const target of targets) printTarget(target);
        console.log("no state changed; rerun with --apply to dismiss");
        return 0;
    }
    console.log(`apply: dismissing ${targets.length} open suggestion(s)`);
    for (const target of targets) printTarget(target);
    return dismissAll(probe, targets);
}

main()
    .then((code) => {
        process.exitCode = code;
    })
    .catch((err) => {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`error: ${message}`);
        process.exitCode = 2;
    });
