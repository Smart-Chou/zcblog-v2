#!/usr/bin/env node
// Release tag CI status verification (offline: read local JSON / git / workflow only; exit 0/1/2)
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { parse as parseYaml } from "yaml";
import { REPO_ROOT, makeCollector, report, runSync } from "./lib.mjs";

const die = (m) => {
    console.error(`Parameter error:${m}`);
    process.exit(2);
};
const USAGE = `Usage: node scripts/release/verify-tag-ci.mjs [options]
T1 tag position / T2 check-runs / T3 workflow runs / T4 pack artifacts / T5 workflow contract
--tag --tag-commit --main-tip --is-ancestor <0|1> --checks-file --runs-file --pack-dir
[--strict-artifacts] --workflow <path> --workflow-only --artifacts-only --json --help`;
const V = "tag tag-commit main-tip is-ancestor checks-file runs-file pack-dir workflow".split(" ");
const B = "strict-artifacts workflow-only artifacts-only json help".split(" ");
const opts = (list, type) => Object.fromEntries(list.map((k) => [k, { type }]));
let o;
try {
    o = parseArgs({
        args: process.argv.slice(2),
        options: { ...opts(V, "string"), ...opts(B, "boolean") },
        allowPositionals: false,
    }).values;
} catch (e) {
    die(e.message);
}
if (o.help) {
    console.log(USAGE);
    process.exit(0);
}
if (o["is-ancestor"] !== undefined && !["0", "1"].includes(o["is-ancestor"]))
    die("is-ancestor must be 0 or 1");
if (o["workflow-only"] && o["artifacts-only"])
    die("workflow-only and artifacts-only are mutually exclusive");
const tag = o.tag ?? "";
if (tag && !o["workflow-only"] && !o["artifacts-only"]) {
    if (!o["tag-commit"]) die("--tag-commit required when --tag is non-empty");
    if (!o["main-tip"]) die("--main-tip required when --tag is non-empty");
}

const c = makeCollector();
const CHECKS = "test,contract,visual,gates,build-and-deploy,perf budget,a11y smoke".split(",");
const RUNS = ["ci", "deploy", "perf", "a11y-pr"].map((x) => `.github/workflows/${x}.yml`);
const readJson = (p) => {
    try {
        return { v: JSON.parse(readFileSync(p, "utf8")) };
    } catch (e) {
        return { e: e.message };
    }
};
const bad = (r) => `${r.name ?? r.path ?? "?"}: status=${r.status} conclusion=${r.conclusion}`;
const skip = (ids, msg) => ids.forEach((id) => c.skip(id, msg));
const green = (id, key, pick, keep, groups, okMsg) => {
    if (!o[key]) return c.info(id, `Not provided ${key} Data (offline or non-CI)`);
    const { v, e } = readJson(o[key]);
    if (e) return c.fail(id, `${key} JSON read failed:${e}`);
    const rows = keep(pick(v));
    const fails = [];
    for (const [label, match, missing] of groups) {
        const hit = rows.filter(match);
        const badRows = hit.filter((r) => r?.status !== "completed" || r?.conclusion !== "success");
        if (!hit.length || badRows.length)
            fails.push([
                `${label} ${hit.length ? "not all green" : missing}`,
                badRows.map(bad).join("\n"),
            ]);
    }
    if (!fails.length) return c.pass(id, okMsg);
    for (const [m, d] of fails) c.fail(id, m, d);
};

const t1 = () => {
    const tc = o["tag-commit"];
    const mt = o["main-tip"];
    const g = runSync("git", ["merge-base", "--is-ancestor", tc, mt], { allowFail: true });
    const anc = o["is-ancestor"] ?? (g.code === 0 ? "1" : "0");
    const detail = `tag=${tag}\ntag-commit=${tc}\nmain-tip=${mt}\nis-ancestor=${anc}`;
    if (anc === "1") c.pass("T1", "Tag commit is ancestor of origin/main (or is main tip)", detail);
    else c.fail("T1", "Tag commit is not ancestor of origin/main", detail);
};

const t2 = () =>
    green(
        "T2",
        "checks-file",
        (v) => v?.check_runs ?? [],
        (rows) => rows.filter((r) => r?.app?.slug === "github-actions"),
        CHECKS.map((ctx) => [
            `Required contexts ${ctx}`,
            (r) => String(r.name ?? "").startsWith(ctx),
            "Missing (missing check-run)",
        ]),
        `All required check-runs completed + success (${CHECKS.length}  contexts)`,
    );

const t3 = () =>
    green(
        "T3",
        "runs-file",
        (v) => v?.workflow_runs ?? [],
        (rows) => rows,
        RUNS.map((p) => [
            `workflow run ${p}`,
            (r) => r?.path === p && r?.event === "push",
            "Missing push run",
        ]),
        "All push runs for four release workflows completed + success",
    );

const t4 = () => {
    if (!o["pack-dir"]) return c.skip("T4", "--pack-dir not provided (skip artifact verification)");
    const dir = path.resolve(o["pack-dir"]);
    const { v, e } = readJson(path.join(dir, "publish-plan.json"));
    if (e)
        return c.fail("T4", `Artifacts incomplete: missing publish-plan.json or unparsable (${e})`);
    const pub = (v?.plan ?? []).flat(Infinity).filter((x) => x?.kind === "publish");
    let files = [];
    try {
        files = readdirSync(dir, { recursive: true })
            .map(String)
            .filter((f) => f.endsWith(".tgz"));
    } catch (err) {
        return c.fail("T4", `Artifacts incomplete: pack directory unreadable (${err.message})`);
    }
    const empty = files.filter((f) => statSync(path.join(dir, f)).size <= 0);
    const fails = [];
    if (!pub.length) {
        if (o["strict-artifacts"])
            fails.push(
                "Artifacts incomplete: publish-plan empty (strict mode requires at least 1 entry)",
            );
        else c.warn("T4", "Publish-plan empty (non-strict mode logs WARN only, no block)");
    }
    if (files.length !== pub.length)
        fails.push(
            `Artifacts incomplete: publish-plan ${pub.length} entries, pack directory ${files.length} .tgz files`,
        );
    if (empty.length)
        fails.push(
            `Artifacts incomplete:${empty.length} .tgz files are empty\n${empty.join("\n")}`,
        );
    if (fails.length) fails.forEach((m) => c.fail("T4", m));
    else if (pub.length)
        c.pass(
            "T4",
            `Artifacts complete:${pub.length} entries map to ${files.length} non-empty.tgz files`,
        );
};

const t5 = () => {
    const wf = path.resolve(o.workflow ?? path.join(REPO_ROOT, ".github/workflows/release.yml"));
    let doc;
    try {
        doc = parseYaml(readFileSync(wf, "utf8"));
    } catch (e) {
        return c.fail("T5", `Release workflow read or parse failed:${e.message}`, wf);
    }
    const steps = doc?.jobs?.preflight?.steps ?? [];
    const runOf = (n) => String(steps.find((s) => String(s?.name ?? "").includes(n))?.run ?? "");
    const fails = [];
    if (doc?.permissions?.checks !== "read")
        fails.push("Workflow-level permissions missing checks: read");
    const tagRun = runOf("Verify tag commit CI");
    if (!tagRun.includes("verify-tag-ci.mjs") || !tagRun.includes('--tag "${RELEASE_TAG}"'))
        fails.push('Missing Verify tag commit CI step or --tag "${RELEASE_TAG}"');
    const packRun = runOf("Verify pack artifacts");
    if (!packRun.includes("verify-tag-ci.mjs") || !packRun.includes('--pack-dir "$PACK_DIR"'))
        fails.push('Missing Verify pack artifacts step or --pack-dir "$PACK_DIR"');
    if (fails.length) fails.forEach((m) => c.fail("T5", m));
    else c.pass("T5", "release.yml includes checks: read and two verification steps");
};

if (o["workflow-only"]) {
    skip(["T1", "T2", "T3", "T4"], "Only --workflow-only");
    t5();
} else if (o["artifacts-only"]) {
    skip(["T1", "T2", "T3", "T5"], "Only --artifacts-only");
    t4();
} else if (tag) {
    [t1, t2, t3, t4, t5].forEach((fn) => fn());
} else skip(["T1", "T2", "T3", "T4", "T5"], "No --tag, skip tag CI verification");

const mode = o["workflow-only"] ? "workflow-only" : o["artifacts-only"] ? "artifacts-only" : "full";
const ok = report("Release tag CI status verification", c.results, {
    json: Boolean(o.json),
    extra: { tag: o.tag ?? null, mode },
});
process.exit(ok ? 0 : 1);
