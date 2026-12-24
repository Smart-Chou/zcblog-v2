#!/usr/bin/env node
// M4-4 · Negative self-check: prove these gates actually fail (not just assertions that never trigger)
//
//   node scripts/release/verify-guards.mjs [--json]
//
// Each case feeds a "broken copy" to the same script, asserts exit!= 0.
// All done in a temp directory; real repo is read-only.
import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { PACKAGE_DIRS, PUBLISH_DIRS, REPO_ROOT, makeCollector, report, runSync } from "./lib.mjs";

const argv = process.argv.slice(2);
const json = argv.includes("--json");
const c = makeCollector();
const tmpRoot = path.join(os.tmpdir(), `dogeared-guards-${process.pid}`);
rmSync(tmpRoot, { recursive: true, force: true });
mkdirSync(tmpRoot, { recursive: true });

const realVerify = path.join(REPO_ROOT, "scripts/release/verify-versions.mjs");
const realPreflight = path.join(REPO_ROOT, "scripts/release/preflight.mjs");
const realWorkflowCheck = path.join(REPO_ROOT, "scripts/release/verify-workflow.mjs");
const realTagCi = path.join(REPO_ROOT, "scripts/release/verify-tag-ci.mjs");
const realWf = path.join(REPO_ROOT, ".github/workflows/release.yml");

const expectFail = (id, label, res, mustMention) => {
    const mentioned = mustMention ? mustMention.test(res.combined) : true;
    if (res.code !== 0 && mentioned) c.pass(id, `${label} → exit ${res.code}(Gate enforced)`);
    else if (res.code === 0)
        c.fail(id, `${label} → exit 0 (Gate didn't block!)`, res.combined.slice(-800));
    else
        c.fail(
            id,
            `${label} → Turned red but error text not matched ${mustMention}`,
            res.combined.slice(-800),
        );
};

// ---- G1 tag and version mismatch ----
expectFail(
    "G1",
    "Tag v9.9.9 inconsistent with three-package version 2.1.0",
    runSync("node", [realVerify, "--tag", "v9.9.9"], { allowFail: true }),
    /inconsistent/i,
);

// ---- G2 version lockstep broken ----
{
    const dir = path.join(tmpRoot, "drift");
    mkdirSync(path.join(dir, "scripts"), { recursive: true });
    cpSync(path.join(REPO_ROOT, "scripts/release"), path.join(dir, "scripts/release"), {
        recursive: true,
    });
    cpSync(path.join(REPO_ROOT, "package.json"), path.join(dir, "package.json"));
    mkdirSync(path.join(dir, ".changeset"), { recursive: true });
    cpSync(
        path.join(REPO_ROOT, ".changeset/config.json"),
        path.join(dir, ".changeset/config.json"),
    );
    for (const p of ["tokens", "ui", "og-image"]) {
        mkdirSync(path.join(dir, "packages", p), { recursive: true });
        cpSync(
            path.join(REPO_ROOT, "packages", p, "package.json"),
            path.join(dir, "packages", p, "package.json"),
        );
    }
    const uiPkgPath = path.join(dir, "packages/ui/package.json");
    const uiPkg = JSON.parse(readFileSync(uiPkgPath, "utf8"));
    const baseVersion = JSON.parse(
        readFileSync(path.join(dir, "packages/tokens/package.json"), "utf8"),
    ).version;
    const [major, minor, patch] = baseVersion.split(".").map(Number);
    uiPkg.version = `${major}.${minor}.${patch + 1}`; // Only ui advances → lockstep breaks
    writeFileSync(uiPkgPath, JSON.stringify(uiPkg, null, 4));

    expectFail(
        "G2",
        `Only ui advanced to ${uiPkg.version}(Lockstep broken)`,
        runSync("node", [path.join(dir, "scripts/release/verify-versions.mjs")], {
            allowFail: true,
        }),
        /inconsistent/i,
    );

    // ---- G3 fixed group deleted ----
    const cfgPath = path.join(dir, ".changeset/config.json");
    const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
    cfg.fixed = [];
    writeFileSync(cfgPath, JSON.stringify(cfg, null, 4));
    expectFail(
        "G3",
        ".changeset/config.json's fixed group cleared",
        runSync("node", [path.join(dir, "scripts/release/verify-versions.mjs")], {
            allowFail: true,
        }),
        /fixed/,
    );
}

// ---- G4 publish manifest (PUBLISH_DIRS) semantics: private in manifest must reject / private outside manifest must allow ----
// Create state with a temp workspace; do not depend on whether real repo is currently private or already published;
// Otherwise, after a real publish is completed (version already in registry), these negative use cases will become invalid.
{
    const check = runSync("node", [realPreflight], { allowFail: true });
    if (check.code === 0)
        c.pass("G4c", "Same criteria pass in check mode (exit 0), blocking items only report WARN");
    else
        c.fail(
            "G4c",
            "Check mode blocked by known-blocker (will block PR gate)",
            check.combined.slice(-600),
        );
}

// ---- G4d‑G4g temporary workspace: publish state (packages in publish manifest private:false + pending changeset) ----
// M5-8 (D-0139) onward the publish manifest is three packages; repo no longer has any "outside manifest" packages. In legacy cases
// "outside manifest private → INFO + D-0120" and "outside manifest non-private → WARN suspected mistranslation" branches
// remain P1 semantics; they must not become dead code just because no real samples exist now: negative cases use publishSet param
// to revert copy's PUBLISH_DIRS to M4 two-package scope, then run those combos.
const p1Lines = (out) =>
    out
        .split("\n")
        .filter((l) => /^\[(PASS|FAIL|WARN|INFO|SKIP)\]\s+P1\s/.test(l))
        .map((l) => l.trim());

const buildPublishWorkspace = (
    name,
    { flipPrivate = [], unflip = [], privatize = [], version = null, publishSet = null } = {},
) => {
    const ws = path.join(tmpRoot, name);
    mkdirSync(path.join(ws, "scripts"), { recursive: true });
    cpSync(path.join(REPO_ROOT, "scripts/release"), path.join(ws, "scripts/release"), {
        recursive: true,
    });
    for (const f of ["package.json", "pnpm-workspace.yaml", "LICENSE", "NOTICE"]) {
        cpSync(path.join(REPO_ROOT, f), path.join(ws, f));
    }
    mkdirSync(path.join(ws, ".changeset"), { recursive: true });
    cpSync(path.join(REPO_ROOT, ".changeset/config.json"), path.join(ws, ".changeset/config.json"));
    for (const dir of PACKAGE_DIRS) {
        cpSync(path.join(REPO_ROOT, dir), path.join(ws, dir), {
            recursive: true,
            filter: (src) => !src.includes("/node_modules"),
        });
    }
    // node_modules via symlinks: copy's `npx changeset` resolves to locally installed CLI, no network installs
    symlinkSync(path.join(REPO_ROOT, "node_modules"), path.join(ws, "node_modules"), "dir");
    // Swap copy's publish manifest to specified scope (modify copy only; real repo read-only)
    if (publishSet) {
        const libPath = path.join(ws, "scripts/release/lib.mjs");
        const before = readFileSync(libPath, "utf8");
        const after = before.replace(
            /export const PUBLISH_DIRS = \[[^\]]*\];/,
            `export const PUBLISH_DIRS = ${JSON.stringify(publishSet)};`,
        );
        if (after === before)
            throw new Error(
                `Replica ${libPath} No PUBLISH_DIRS declaration found inside (publishSet ineffective)`,
            );
        writeFileSync(libPath, after);
    }
    for (const dir of [...flipPrivate, ...unflip, ...privatize]) {
        const p = path.join(ws, dir, "package.json");
        const pkg = JSON.parse(readFileSync(p, "utf8"));
        if (flipPrivate.includes(dir)) pkg.private = false;
        else if (unflip.includes(dir)) delete pkg.private;
        else pkg.private = true;
        writeFileSync(p, `${JSON.stringify(pkg, null, 4)}\n`);
    }
    // publish-plan filters by existing registry versions; real publish state must simulate "next version not yet on registry".
    if (version) {
        for (const p of [
            path.join(ws, "package.json"),
            ...PACKAGE_DIRS.map((dir) => path.join(ws, dir, "package.json")),
        ]) {
            const pkg = JSON.parse(readFileSync(p, "utf8"));
            pkg.version = version;
            writeFileSync(p, `${JSON.stringify(pkg, null, 4)}\n`);
        }
    }
    return ws;
};
const flipTargets = [...PUBLISH_DIRS];
const nameOf = (dir) =>
    JSON.parse(readFileSync(path.join(REPO_ROOT, dir, "package.json"), "utf8")).name;
// M4 two-package scope (D-0120): used only as "outside manifest package" samples for negative cases, does not represent current publish scope.
const LEGACY_PUBLISH_SET = ["packages/tokens", "packages/og-image"];

// G4a: Package in manifest still private → publish mode must reject (using copy, independent of real repo state).
{
    const ws = buildPublishWorkspace("private-block", {
        privatize: flipTargets,
        version: "2.1.1",
    });
    expectFail(
        "G4a",
        "Preflight --mode=publish (packages in publish manifest still private)",
        runSync("node", [path.join(ws, "scripts/release/preflight.mjs"), "--mode=publish"], {
            allowFail: true,
        }),
        /still private:true, release prohibited/i,
    );
}

// G4b: Package in manifest already flipped, but version already on registry (2.1.0) and no pending changeset
// → publish-plan empty, must stop to avoid "looks successful but nothing published".
// ui has never appeared on registry (publishable from D-0139 onward), so keep it outside manifest + private,
// otherwise plan always contains ui and "empty plan" state cannot be produced.
{
    const ws = buildPublishWorkspace("empty-plan", {
        flipPrivate: LEGACY_PUBLISH_SET,
        privatize: ["packages/ui"],
        publishSet: LEGACY_PUBLISH_SET,
        version: "2.1.0",
    });
    expectFail(
        "G4b",
        "Preflight --mode=publish (publish-plan empty → silent no-op)",
        runSync("node", [path.join(ws, "scripts/release/preflight.mjs"), "--mode=publish"], {
            allowFail: true,
        }),
        /publish-plan empty/i,
    );
}

const releaseWs = buildPublishWorkspace("publish-set", {
    flipPrivate: flipTargets,
    // Use a version that will never hit registry, so G4e does not become empty plan due to "version already exists" after real 2.1.1 publish.
    version: "9.9.9",
});
writeFileSync(
    path.join(releaseWs, ".changeset/pending-release.md"),
    `---\n"@marxchou/dogeared-tokens": patch\n---\n\nguards: pending changeset for publish mode\n`,
);
const releaseWsRun = runSync(
    "node",
    [path.join(releaseWs, "scripts/release/preflight.mjs"), "--mode=publish"],
    { allowFail: true },
);
{
    const p1 = p1Lines(releaseWsRun.out);
    const fails = p1.filter((l) => l.startsWith("[FAIL]"));
    const missing = flipTargets
        .map((dir) => ({ dir, name: nameOf(dir) }))
        .filter(({ name }) => !p1.some((l) => l.startsWith("[PASS]") && l.includes(name)));
    if (fails.length === 0 && missing.length === 0)
        c.pass(
            "G4d",
            `Publish state (${flipTargets.join(" + ")} All private:false) → P1 all green, manifest packages ${flipTargets.length} Packages all PASS (${p1.length} Conditions P1`,
            p1.join("\n"),
        );
    else
        c.fail(
            "G4d",
            fails.length
                ? "In publish state P1 still has FAIL"
                : `Packages in manifest did not reach PASS:${missing.map((m) => m.name).join(", ")}`,
            `${p1.join("\n")}\n${releaseWsRun.combined.slice(-800)}`,
        );

    const summaryLine = releaseWsRun.out
        .split("\n")
        .reverse()
        .find((l) => l.startsWith("RELEASE_SUMMARY "));
    let summary = null;
    try {
        summary = summaryLine ? JSON.parse(summaryLine.slice("RELEASE_SUMMARY ".length)) : null;
    } catch {
        summary = null;
    }
    const planNames = (Array.isArray(summary?.publishPlan?.plan) ? summary.publishPlan.plan : [])
        .flat()
        .map((e) => e?.name)
        .filter(Boolean);
    const expectNames = flipTargets.map(nameOf);
    const sameSet =
        planNames.length === expectNames.length && expectNames.every((n) => planNames.includes(n));
    if (releaseWsRun.code === 0 && sameSet)
        c.pass(
            "G4e",
            `Preflight --mode=publish exit 0, publish-plan exactly contains publish manifest packages ${planNames.length} Package`,
            `plan=${JSON.stringify(planNames)}`,
        );
    else
        c.fail(
            "G4e",
            "In release mode, preflight not passed, or publish-plan!= packages in release manifest",
            `exit=${releaseWsRun.code}\nplan=${JSON.stringify(planNames)}\nexpect=${JSON.stringify(expectNames)}\n${releaseWsRun.combined.slice(
                -900,
            )}`,
        );
}

// ---- G4f Package outside manifest flipped to private:false → WARN (suspected mistranslation, must not pass silently) ----
// Current manifest is three packs, so shrink the replica's PUBLISH_DIRS back to M4 two-pack scope, creating an "off-manifest" sample.
{
    const ws = buildPublishWorkspace("misflip", {
        publishSet: LEGACY_PUBLISH_SET,
        unflip: ["packages/ui"],
        version: "9.9.9",
    });
    const run = runSync(
        "node",
        [path.join(ws, "scripts/release/preflight.mjs"), "--mode=publish"],
        {
            allowFail: true,
        },
    );
    const uiLine = p1Lines(run.out).find((l) => l.includes(nameOf("packages/ui"))) ?? "";
    if (/^\[WARN\]/.test(uiLine) && /suspected accidental flip/i.test(uiLine))
        c.pass("G4f", `Non-manifest package set to private:false -> WARN ${uiLine}`);
    else
        c.fail(
            "G4f",
            "Non-manifest packages set to private:false without WARN (silently publishes extra package)",
            `${p1Lines(run.out).join("\n")}\n${run.combined.slice(-600)}`,
        );
}

// ---- G4g off-manifest packs remain private → INFO + D-0120 (not FAIL, not silent) ----
{
    const ws = buildPublishWorkspace("out-of-set-private", {
        publishSet: LEGACY_PUBLISH_SET,
        privatize: ["packages/ui"],
        flipPrivate: LEGACY_PUBLISH_SET,
        version: "9.9.9",
    });
    const run = runSync(
        "node",
        [path.join(ws, "scripts/release/preflight.mjs"), "--mode=publish"],
        {
            allowFail: true,
        },
    );
    const uiLine = p1Lines(run.out).find((l) => l.includes(nameOf("packages/ui"))) ?? "";
    if (/^\[INFO\]/.test(uiLine) && /D-0120/.test(uiLine))
        c.pass("G4g", `Non-manifest private packages -> INFO and note D-0120${uiLine})`);
    else
        c.fail(
            "G4g",
            "Non-manifest private packages not landing in INFO/D-0120 (either mistakenly blocked or silent)",
            `${p1Lines(run.out).join("\n")}\n${run.combined.slice(-600)}`,
        );
}

// ---- G5 workflow contract negative test case ----
// Create a "token-like" string for mutation testing: concatenated to avoid a token literal in the repo (secret scanner would false-positive).
const fakeToken = `npm_${"A".repeat(36)}`;
const wfRaw = readFileSync(realWf, "utf8");
const mutations = [
    {
        id: "G5a",
        label: "Give push branches: [main] (normal push can enter release chain)",
        text: wfRaw.replace(
            '    push:\n        tags: ["v*"]',
            '    push:\n        branches: [main]\n        tags: ["v*"]',
        ),
        mustMention: /push trigger surface/i,
    },
    {
        id: "G5b",
        label: "Change release command to npm publish (inconsistent with local verification literal)",
        text: wfRaw.replaceAll("changeset publish --from-pack-dir", "npm publish"),
        mustMention: /command literal|cannot find .*changeset publish/i,
    },
    {
        id: "G5c",
        label: "Add continue-on-error to non-provenance steps (silently swallow failures)",
        text: wfRaw.replace(
            "            - name: Download pack dir",
            "            - name: Download pack dir\n              continue-on-error: true",
        ),
        mustMention: /continue-on-error/,
    },
    {
        id: "G5d",
        label: "Remove confirm_publish manual confirmation (dispatch to allow direct real publish)",
        text: wfRaw.replace(
            'elif [ "$INPUT_DRY_RUN" = "false" ] && [ "$INPUT_CONFIRM" = "PUBLISH" ]; then',
            "elif true; then",
        ),
        mustMention: /confirm_publish/,
    },
    {
        id: "G5e",
        label: "Write token directly into workflow",
        text: wfRaw.replace(
            "            - name: OIDC gate",
            `            - name: OIDC gate\n              env:\n                  LEAK_TOKEN: ${fakeToken}`,
        ),
        mustMention: /hard-coded/i,
    },
    {
        id: "G5f",
        label: "Remove OIDC gate scan for literal.npmrc token",
        text: wfRaw.replaceAll("_authToken", "auth-token"),
        mustMention: /does not check \.npmrc/i,
    },
    {
        id: "G5g",
        label: "Lower npm CLI floor from 11.15.0 (Trusted Publishing fails silently)",
        text: wfRaw.replace("                  NEED=11.15.0", "                  NEED=11.0.0"),
        mustMention: /11\.15\.0/,
    },
];
for (const m of mutations) {
    const p = path.join(tmpRoot, `mut-${m.id}.yml`);
    writeFileSync(p, m.text);
    if (m.text === wfRaw) {
        c.fail(
            m.id,
            `${m.label} → Mutation ineffective (replacement string did not match), test case invalid`,
        );
        continue;
    }
    expectFail(
        m.id,
        m.label,
        runSync("node", [realWorkflowCheck, "--workflow", p], { allowFail: true }),
        m.mustMention,
    );
}

// ---- G5h tag CI verification two-step workflow contract (deleting a step must turn red) ----
{
    const doc = parseYaml(wfRaw);
    const steps = doc?.jobs?.preflight?.steps ?? [];
    const kept = steps.filter((s) => !/Verify (tag commit CI|pack artifacts)/.test(s?.name ?? ""));
    if (kept.length !== steps.length - 2) {
        c.fail("G5h", "Mutation did not remove two verification steps");
    } else {
        doc.jobs.preflight.steps = kept;
        const p = path.join(tmpRoot, "mut-G5h.yml");
        writeFileSync(p, stringifyYaml(doc));
        const res = runSync("node", [realTagCi, "--workflow", p, "--workflow-only"], {
            allowFail: true,
        });
        expectFail("G5h", "Remove verification steps", res, /Verify tag commit CI/);
    }
}

// ---- In G6 dry-run script every npm publish must carry --dry-run ----
{
    const src = readFileSync(path.join(REPO_ROOT, "scripts/release/publish-dry-run.mjs"), "utf8");
    const publishCalls = src.match(/\["publish"[^\]]*\]/g) ?? [];
    const unprotected = publishCalls.filter((call) => !call.includes("--dry-run"));
    if (publishCalls.length >= 2 && unprotected.length === 0)
        c.pass(
            "G6",
            `In publish-dry-run.mjs ${publishCalls.length} Handle publish calls all with --dry-run`,
        );
    else
        c.fail(
            "G6",
            "publish-dry-run.mjs has publish call without --dry-run",
            unprotected.join("\n"),
        );
}

// ---- G7 tag CI verification offline negative case (only feed local JSON / replica, no network) ----
{
    const fix = (n, d) => {
        const p = path.join(tmpRoot, n);
        writeFileSync(p, JSON.stringify(d));
        return p;
    };
    const baseOk = { status: "completed", conclusion: "success" };
    const cr = (xs) => xs.map((name) => ({ name, ...baseOk, app: { slug: "github-actions" } }));
    const wr = (xs) => xs.map((path) => ({ path, ...baseOk, event: "push" }));
    const names = "test,contract,visual,gates,build-and-deploy,perf budget,a11y smoke".split(",");
    const paths = ["ci", "deploy", "perf", "a11y-pr"].map((x) => `.github/workflows/${x}.yml`);
    const base = ["--tag", "v9.9.9", "--tag-commit", "1".repeat(40), "--main-tip", "2".repeat(40)];
    const run = (args) => runSync("node", [realTagCi, ...args], { allowFail: true });
    const full = (anc, checks, runs) =>
        run([...base, "--is-ancestor", anc, "--checks-file", checks, "--runs-file", runs]);
    const checksOk = fix("g7-checks-ok.json", { check_runs: cr(names) });
    const runsOk = fix("g7-runs-ok.json", { workflow_runs: wr(paths) });
    expectFail(
        "G7a",
        "is-ancestor=0",
        full("0", checksOk, runsOk),
        /not ancestor of origin\/main/i,
    );

    const g7b = cr(names);
    g7b.find((r) => r.name === "gates").conclusion = "skipped";
    expectFail("G7b", "gates", full("1", fix("g7b.json", { check_runs: g7b }), runsOk), /skipped/);

    const g7c = cr(names.filter((n) => n !== "test"));
    expectFail(
        "G7c",
        "no test",
        full("1", fix("g7c.json", { check_runs: g7c }), runsOk),
        /test.*missing/i,
    );

    const g7d = wr(paths);
    g7d.find((r) => r.path.endsWith("/ci.yml")).conclusion = "cancelled";
    expectFail(
        "G7d",
        "ci",
        full("1", checksOk, fix("g7d.json", { workflow_runs: g7d })),
        /cancelled/,
    );

    const pdir = path.join(tmpRoot, "g7e");
    mkdirSync(pdir, { recursive: true });
    const pp = { plan: [[{ kind: "publish" }, { kind: "publish" }]] };
    writeFileSync(path.join(pdir, "publish-plan.json"), JSON.stringify(pp));
    writeFileSync(path.join(pdir, "a.tgz"), "x");
    const art = [
        "--artifacts-only",
        "--pack-dir",
        pdir,
        "--strict-artifacts",
        "--workflow",
        realWf,
    ];
    expectFail("G7e", "2 publish 1 tgz", run(art), /artifacts.*tgz/i);

    const g7f = parseYaml(wfRaw);
    if (!g7f?.permissions?.checks) c.fail("G7f", "release.yml missing checks: read");
    else {
        delete g7f.permissions.checks;
        const p = path.join(tmpRoot, "g7f.yml");
        writeFileSync(p, stringifyYaml(g7f));
        expectFail("G7f", "no checks", run(["--workflow", p, "--workflow-only"]), /checks: read/);
    }
}

rmSync(tmpRoot, { recursive: true, force: true });
report("Negative self-check (gate must actually turn red)", c.results, {
    json,
    extra: { cases: c.results.length },
});
process.exit(c.results.some((r) => r.level === "FAIL") ? 1 : 0);
