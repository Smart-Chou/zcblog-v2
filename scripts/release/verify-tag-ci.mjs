#!/usr/bin/env node
// 发布 tag 的 CI 状态校验（离线：只读本地 JSON / git / workflow；exit 0/1/2）
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { parse as parseYaml } from "yaml";
import { REPO_ROOT, makeCollector, report, runSync } from "./lib.mjs";

const die = (m) => {
    console.error(`参数错误：${m}`);
    process.exit(2);
};
const USAGE = `用法：node scripts/release/verify-tag-ci.mjs [选项]
T1 tag 位置 / T2 check-runs / T3 workflow runs / T4 pack 产物 / T5 workflow 契约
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
    die("is-ancestor 只能 0 或 1");
if (o["workflow-only"] && o["artifacts-only"]) die("workflow-only 与 artifacts-only 只能选一");
const tag = o.tag ?? "";
if (tag && !o["workflow-only"] && !o["artifacts-only"]) {
    if (!o["tag-commit"]) die("--tag 非空时 --tag-commit 必填");
    if (!o["main-tip"]) die("--tag 非空时 --main-tip 必填");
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
    if (!o[key]) return c.info(id, `未提供 ${key} 数据（离线或非 CI）`);
    const { v, e } = readJson(o[key]);
    if (e) return c.fail(id, `${key} JSON 读取失败：${e}`);
    const rows = keep(pick(v));
    const fails = [];
    for (const [label, match, missing] of groups) {
        const hit = rows.filter(match);
        const badRows = hit.filter((r) => r?.status !== "completed" || r?.conclusion !== "success");
        if (!hit.length || badRows.length)
            fails.push([
                `${label} ${hit.length ? "未全绿" : missing}`,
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
    if (anc === "1") c.pass("T1", "tag 提交是 origin/main 祖先（或就是 main tip）", detail);
    else c.fail("T1", "tag 提交不是 origin/main 祖先", detail);
};

const t2 = () =>
    green(
        "T2",
        "checks-file",
        (v) => v?.check_runs ?? [],
        (rows) => rows.filter((r) => r?.app?.slug === "github-actions"),
        CHECKS.map((ctx) => [
            `必需上下文 ${ctx}`,
            (r) => String(r.name ?? "").startsWith(ctx),
            "缺失（缺 check-run）",
        ]),
        `必需 check-runs 全部 completed + success（${CHECKS.length} 个上下文）`,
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
            "缺 push run",
        ]),
        "四个 release 相关 workflow 的 push runs 全部 completed + success",
    );

const t4 = () => {
    if (!o["pack-dir"]) return c.skip("T4", "未提供 --pack-dir（跳过产物校验）");
    const dir = path.resolve(o["pack-dir"]);
    const { v, e } = readJson(path.join(dir, "publish-plan.json"));
    if (e) return c.fail("T4", `产物不齐全：缺 publish-plan.json 或无法解析（${e}）`);
    const pub = (v?.plan ?? []).flat(Infinity).filter((x) => x?.kind === "publish");
    let files = [];
    try {
        files = readdirSync(dir, { recursive: true })
            .map(String)
            .filter((f) => f.endsWith(".tgz"));
    } catch (err) {
        return c.fail("T4", `产物不齐全：pack 目录不可读（${err.message}）`);
    }
    const empty = files.filter((f) => statSync(path.join(dir, f)).size <= 0);
    const fails = [];
    if (!pub.length) {
        if (o["strict-artifacts"]) fails.push("产物不齐全：publish-plan 为空（严格模式至少 1 条）");
        else c.warn("T4", "publish-plan 为空（非严格模式只记 WARN，不拦）");
    }
    if (files.length !== pub.length)
        fails.push(`产物不齐全：publish-plan ${pub.length} 条，pack 目录 ${files.length} 个 .tgz`);
    if (empty.length)
        fails.push(`产物不齐全：${empty.length} 个 .tgz 是空文件\n${empty.join("\n")}`);
    if (fails.length) fails.forEach((m) => c.fail("T4", m));
    else if (pub.length) c.pass("T4", `产物齐全：${pub.length} 条对应 ${files.length} 个非空 .tgz`);
};

const t5 = () => {
    const wf = path.resolve(o.workflow ?? path.join(REPO_ROOT, ".github/workflows/release.yml"));
    let doc;
    try {
        doc = parseYaml(readFileSync(wf, "utf8"));
    } catch (e) {
        return c.fail("T5", `release workflow 读取或解析失败：${e.message}`, wf);
    }
    const steps = doc?.jobs?.preflight?.steps ?? [];
    const runOf = (n) => String(steps.find((s) => String(s?.name ?? "").includes(n))?.run ?? "");
    const fails = [];
    if (doc?.permissions?.checks !== "read")
        fails.push("workflow 级 permissions 缺少 checks: read");
    const tagRun = runOf("Verify tag commit CI");
    if (!tagRun.includes("verify-tag-ci.mjs") || !tagRun.includes('--tag "${RELEASE_TAG}"'))
        fails.push('缺 Verify tag commit CI 步骤或 --tag "${RELEASE_TAG}"');
    const packRun = runOf("Verify pack artifacts");
    if (!packRun.includes("verify-tag-ci.mjs") || !packRun.includes('--pack-dir "$PACK_DIR"'))
        fails.push('缺 Verify pack artifacts 步骤或 --pack-dir "$PACK_DIR"');
    if (fails.length) fails.forEach((m) => c.fail("T5", m));
    else c.pass("T5", "release.yml 含 checks: read 与两个校验步骤");
};

if (o["workflow-only"]) {
    skip(["T1", "T2", "T3", "T4"], "仅 --workflow-only");
    t5();
} else if (o["artifacts-only"]) {
    skip(["T1", "T2", "T3", "T5"], "仅 --artifacts-only");
    t4();
} else if (tag) {
    [t1, t2, t3, t4, t5].forEach((fn) => fn());
} else skip(["T1", "T2", "T3", "T4", "T5"], "无 --tag，跳过 tag CI 校验");

const mode = o["workflow-only"] ? "workflow-only" : o["artifacts-only"] ? "artifacts-only" : "full";
const ok = report("发布 tag 的 CI 状态校验", c.results, {
    json: Boolean(o.json),
    extra: { tag: o.tag ?? null, mode },
});
process.exit(ok ? 0 : 1);
