#!/usr/bin/env node
// M4-4 · Release workflow contract check (parse YAML, do not execute workflow)
//
//   node scripts/release/verify-workflow.mjs [--json]
//
// Answer four things:
//   1. Trigger surface: only tag `v*` and workflow_dispatch, normal push cannot enter;
//   2. Real publish gate: publish job depends on preflight, uses npm-publish environment, requires dry_run=false;
//   3. Command consistency: publish command in workflow equals lib.mjs PUBLISH_COMMAND literal (what local dry-run validated is what CI runs);
//   4. Failures not silent: continue-on-error only allowed on provenance step, and must have::warning:: log step.
import { readFileSync } from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { PUBLISH_COMMAND, REPO_ROOT, makeCollector, report } from "./lib.mjs";

const argv = process.argv.slice(2);
const json = argv.includes("--json");
const getArg = (name) => {
    const inline = argv.find((a) => a.startsWith(`${name}=`));
    if (inline) return inline.slice(name.length + 1);
    const i = argv.indexOf(name);
    return i === -1 ? null : (argv[i + 1] ?? null);
};
// --workflow used for negative tests (feed mutated replica to prove these assertions actually turn red)
const wfPath = path.resolve(
    getArg("--workflow") ?? path.join(REPO_ROOT, ".github/workflows/release.yml"),
);
const raw = readFileSync(wfPath, "utf8");

const c = makeCollector();
let doc;
try {
    doc = parseYaml(raw);
    c.pass("W1", "release.yml YAML parsable");
} catch (e) {
    c.fail("W1", `release.yml YAML parse failed:${e.message}`);
    report("release workflow contract", c.results, { json });
    process.exit(1);
}

const on = doc.on ?? doc.true ?? {};
const jobs = doc.jobs ?? {};
const stepsOf = (job) =>
    (jobs[job]?.steps ?? []).map((s) => ({ name: s.name ?? "", run: s.run ?? "", ...s }));
const runText = (job) =>
    stepsOf(job)
        .map((s) => s.run)
        .join("\n");

// ---- W2/W3/W4 trigger surface ----
const triggers = Object.keys(on).sort();
if (triggers.length === 2 && triggers[0] === "push" && triggers[1] === "workflow_dispatch")
    c.pass("W2", `trigger surface only push + workflow_dispatch (${triggers.join(", ")})`);
else
    c.fail(
        "W2",
        `trigger surface exceeds expectation:${triggers.join(", ")}`,
        "only push:tags and workflow_dispatch allowed",
    );

const push = on.push ?? {};
if (
    !push.branches &&
    !push["branches-ignore"] &&
    Array.isArray(push.tags) &&
    push.tags.includes("v*")
)
    c.pass(
        "W3",
        `push only by tag trigger (tags: ${push.tags.join(", ")}), no branches filter`,
        "regular push (branch) does not trigger this workflow",
    );
else c.fail("W3", 'push trigger surface is not "only tag v*"', JSON.stringify(push));

const inputs = on.workflow_dispatch?.inputs ?? {};
if (inputs.dry_run?.type === "boolean" && inputs.dry_run?.default === true)
    c.pass("W4a", "dispatch dry_run defaults to true (no real publish by default)");
else
    c.fail(
        "W4a",
        "dispatch dry_run is not a boolean defaulting to true",
        JSON.stringify(inputs.dry_run),
    );
if (inputs.confirm_publish && inputs.provenance)
    c.pass("W4b", "dispatch exposes confirm_publish and provenance input");
else
    c.fail(
        "W4b",
        "dispatch missing confirm_publish / provenance input",
        Object.keys(inputs).join(", "),
    );

// ---- W5 job structure ----
for (const job of ["preflight", "dry-run", "publish"]) {
    if (jobs[job]) c.pass(`W5:${job}`, `job exists (${jobs[job].name ?? job})`);
    else c.fail(`W5:${job}`, "job missing");
}

// ---- W6 real release gate ----
const publishIf = String(jobs.publish?.if ?? "");
const needs = [].concat(jobs.publish?.needs ?? []);
if (needs.includes("preflight")) c.pass("W6a", "publish depends on preflight");
else c.fail("W6a", "publish has no needs: preflight");
if (/dry_run\s*==\s*'false'/.test(publishIf))
    c.pass("W6b", "publish only runs when dry_run=false", publishIf.trim());
else c.fail("W6b", "publish if not bound to dry_run=false", publishIf.trim());

const preflightModeRun =
    stepsOf("preflight").find((s) => /Resolve publish mode/i.test(s.name))?.run ?? "";
// Only recognize gates in "conditional judgment lines": comments, echo text mentioning confirm_publish does not count
const gateLines = preflightModeRun
    .split("\n")
    .filter((l) => /^\s*(el)?if\s/.test(l))
    .join("\n");
if (/INPUT_CONFIRM/.test(gateLines) && /PUBLISH/.test(gateLines) && /INPUT_DRY_RUN/.test(gateLines))
    c.pass(
        "W6c",
        "dispatch real publish requires dry_run=false && confirm_publish=PUBLISH (both checked in condition)",
        gateLines.trim(),
    );
else
    c.fail(
        "W6c",
        "missing confirm_publish manual confirmation logic (conditional lines do not simultaneously validate confirm_publish=PUBLISH)",
        gateLines.trim(),
    );

const env = jobs.publish?.environment;
const envName = typeof env === "string" ? env : env?.name;
if (envName === "npm-publish")
    c.pass("W6d", "publish goes through npm-publish environment (configurable required reviewers");
else c.fail("W6d", "publish not bound to npm-publish environment", String(envName));

const perms = jobs.publish?.permissions ?? {};
if (perms["id-token"] === "write")
    c.pass("W6e", "publish has id-token: write (provenance needs OIDC)");
else c.fail("W6e", "publish missing id-token: write");

if ((doc.permissions ?? {}).contents === "read")
    c.pass("W6f", "workflow default permissions read-only (least privilege)");
else c.warn("W6f", "workflow-level permissions not contents: read");

// ---- W7 command consistency ----
const publishRuns = stepsOf("publish").filter((s) => s.run.includes(PUBLISH_COMMAND));
if (publishRuns.length >= 2)
    c.pass(
        "W7a",
        `publish has ${publishRuns.length} at ${PUBLISH_COMMAND}(provenance + fallback path), same literal as lib.mjs PUBLISH_COMMAND`,
        publishRuns.map((s) => `${s.name}: ${s.run.trim()}`).join("\n"),
    );
else
    c.fail(
        "W7a",
        `publish cannot find ${PUBLISH_COMMAND}(command literal inconsistent with local verification)`,
    );

const dryRuns = runText("dry-run");
if (/publish-dry-run\.mjs/.test(dryRuns))
    c.pass("W7b", "dry-run job runs scripts/release/publish-dry-run.mjs (npm publish --dry-run)");
else c.fail("W7b", "dry-run job does not run publish-dry-run.mjs");
if (!/changeset publish/.test(dryRuns))
    c.pass("W7c", "dry-run job contains no real publish command (will not accidentally publish)");
else c.fail("W7c", "dry-run job contains changeset publish");
if (/dry_run\s*==\s*'true'/.test(String(jobs["dry-run"]?.if ?? "")))
    c.pass("W7d", "dry-run job runs only when dry_run=true");
else c.fail("W7d", "dry-run job if not bound to dry_run=true");

// ---- W8 no silent failures ----
const coe = stepsOf("publish").filter((s) => s["continue-on-error"] === true);
const badCoe = coe.filter((s) => !/provenance/i.test(s.name));
if (coe.length === 1 && badCoe.length === 0)
    c.pass("W8a", "continue-on-error appears only on provenance step");
else
    c.fail(
        "W8a",
        "continue-on-error used on non-provenance step (silently swallows failure)",
        coe.map((s) => s.name).join(", "),
    );

const provRecord = stepsOf("publish").find((s) => /Record provenance outcome/i.test(s.name));
if (provRecord && /::warning::/.test(provRecord.run) && /GITHUB_STEP_SUMMARY/.test(provRecord.run))
    c.pass("W8b", "provenance failure emits::warning:: + writes step summary (explicit record)");
else c.fail("W8b", "provenance failure has no explicit step record");

const fallbackSteps = stepsOf("publish").filter((s) => /without provenance/i.test(s.name));
const fallback = fallbackSteps.find((s) => /provenance_failed/.test(String(s.if ?? "")));
if (fallback && /changeset publish/.test(fallback.run))
    c.pass("W8c", "provenance failure has explicit fallback republish step (not silent skip)");
else c.fail("W8c", "missing provenance failure fallback republish step");

// When provenance=false the main release step is skipped by if; there must be another explicit publish step;
// Otherwise the workflow will "record as closed" but not write to registry (M4 hit in real release dry-run).
const disabledPublish = stepsOf("publish").find((s) => /explicitly disabled/i.test(s.name));
if (
    disabledPublish &&
    /inputs\.provenance == false/.test(String(disabledPublish.if ?? "")) &&
    /changeset publish/.test(disabledPublish.run)
)
    c.pass(
        "W8d",
        "explicit publish step (will not only record without publishing when provenance=false)",
    );
else c.fail("W8d", "missing explicit publish step when provenance=false");

// ---- W9 auth (Trusted Publishing / OIDC) ----
const oidc = stepsOf("publish").find((s) => /OIDC gate/i.test(s.name));
if (
    oidc &&
    /ACTIONS_ID_TOKEN_REQUEST_URL/.test(oidc.run) &&
    /ACTIONS_ID_TOKEN_REQUEST_TOKEN/.test(oidc.run) &&
    /NODE_AUTH_TOKEN/.test(oidc.run) &&
    /NPM_TOKEN/.test(oidc.run) &&
    /exit 1/.test(oidc.run)
)
    c.pass(
        "W9a",
        "publish has OIDC gate before it (URL+TOKEN both required, rejects long-lived token env var)",
    );
else c.fail("W9a", "missing complete Trusted Publishing OIDC gate (URL/TOKEN any missing fails)");
const tokenRefsOutsideOidc = raw.replace(oidc?.run ?? "", "");
if (
    !/secrets\.NPM_TOKEN/.test(tokenRefsOutsideOidc) &&
    !/NODE_AUTH_TOKEN:\s*\$\{\{/.test(tokenRefsOutsideOidc)
)
    c.pass(
        "W9b",
        "workflow no longer references long-lived NPM_TOKEN (Trusted Publishing uses OIDC)",
    );
else
    c.fail("W9b", "workflow still references NPM_TOKEN/NODE_AUTH_TOKEN, OIDC migration incomplete");
if (!/npm_[A-Za-z0-9]{20,}/.test(raw) && !/ghp_[A-Za-z0-9]{20,}/.test(raw))
    c.pass("W9c", "no hard-coded token in workflow");
else c.fail("W9c", "workflow appears to have hard-coded token");
// setup-node registry-url is ${NODE_AUTH_TOKEN} placeholder (official example same shape); literal tokens must be blocked.
if (oidc && /_authToken/.test(oidc.run) && /\.npmrc/.test(oidc.run))
    c.pass("W9d", "OIDC gate scans .npmrc for literal _authToken (placeholder allowed)");
else c.fail("W9d", "OIDC gate does not check .npmrc for literal token");
const npmFloor = stepsOf("publish").find((s) =>
    /npm CLI supports Trusted Publishing/i.test(s.name),
);
if (npmFloor && /11\.15\.0/.test(npmFloor.run))
    c.pass(
        "W9e",
        "publish job ensures npm CLI >= 11.15.0 (hard requirement for Trusted Publishing / --allow-publish)",
    );
else c.fail("W9e", "publish job does not ensure npm CLI >= 11.15.0");

// ---- W10 preflight job substantive steps ----
const pfRun = runText("preflight");
const required = [
    ["pnpm install --frozen-lockfile", /pnpm install --frozen-lockfile/],
    ["gates:all", /pnpm gates:all/],
    ["build-packages.mjs", /build-packages\.mjs/],
    ["verify-versions.mjs", /verify-versions\.mjs/],
    ["preflight.mjs", /preflight\.mjs/],
    ["verify-workflow.mjs", /verify-workflow\.mjs/],
    ["changeset pack", /changeset pack/],
];
const missing = required.filter(([, re]) => !re.test(pfRun)).map(([n]) => n);
if (missing.length === 0)
    c.pass("W10", `preflight sequence covers:${required.map(([n]) => n).join(" → ")}`);
else c.fail("W10", `preflight missing steps:${missing.join(", ")}`);

report("release workflow contract", c.results, {
    json,
    extra: {
        triggers,
        pushTags: push.tags ?? [],
        publishCommand: PUBLISH_COMMAND,
        publishIf: publishIf.trim(),
        environment: envName,
    },
});
process.exit(c.results.some((r) => r.level === "FAIL") ? 1 : 0);
