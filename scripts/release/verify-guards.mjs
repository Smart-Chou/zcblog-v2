#!/usr/bin/env node
// M4-4 · 负向自检：证明这些闸门真的会红（不是只写了不生效的断言）
//
//   node scripts/release/verify-guards.mjs [--json]
//
// 每个用例都拿「改坏的副本」喂给同一个脚本，断言它 exit != 0。
// 全部在临时目录里做，真仓库只读。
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
    if (res.code !== 0 && mentioned) c.pass(id, `${label} → exit ${res.code}（闸门生效）`);
    else if (res.code === 0)
        c.fail(id, `${label} → exit 0（闸门没拦住！）`, res.combined.slice(-800));
    else c.fail(id, `${label} → 红了但报错文本没命中 ${mustMention}`, res.combined.slice(-800));
};

// ---- G1 tag 与版本不一致 ----
expectFail(
    "G1",
    "tag v9.9.9 与三包版本 2.1.0 不一致",
    runSync("node", [realVerify, "--tag", "v9.9.9"], { allowFail: true }),
    /不一致/,
);

// ---- G2 版本 lockstep 破了 ----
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
    uiPkg.version = `${major}.${minor}.${patch + 1}`; // 只有 ui 前进 → lockstep 破
    writeFileSync(uiPkgPath, JSON.stringify(uiPkg, null, 4));

    expectFail(
        "G2",
        `只有 ui 前进到 ${uiPkg.version}（lockstep 破裂）`,
        runSync("node", [path.join(dir, "scripts/release/verify-versions.mjs")], {
            allowFail: true,
        }),
        /不一致/,
    );

    // ---- G3 fixed 组被删 ----
    const cfgPath = path.join(dir, ".changeset/config.json");
    const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
    cfg.fixed = [];
    writeFileSync(cfgPath, JSON.stringify(cfg, null, 4));
    expectFail(
        "G3",
        ".changeset/config.json 的 fixed 组被清空",
        runSync("node", [path.join(dir, "scripts/release/verify-versions.mjs")], {
            allowFail: true,
        }),
        /fixed/,
    );
}

// ---- G4 发布清单（PUBLISH_DIRS）语义：清单内 private 必拒 / 清单外 private 放行 ----
// 用临时 workspace 造状态，不依赖真仓库当前是 private 还是已经发布过；
// 否则真发布完成后（版本已在 registry）这些负向用例会失效。
{
    const check = runSync("node", [realPreflight], { allowFail: true });
    if (check.code === 0) c.pass("G4c", "同一套判据在 check 模式下放行（exit 0），阻断项只报 WARN");
    else
        c.fail(
            "G4c",
            "check 模式被 known-blocker 拦住了（会挡住 PR 门禁）",
            check.combined.slice(-600),
        );
}

// ---- G4d–G4g 临时 workspace：发布态（发布清单内的包 private:false + 有 pending changeset）----
// M5-8（D-0139）起发布清单是三包，仓库里已经没有「清单外」的包了。旧用例里
// 「清单外 private → INFO + D-0120」「清单外非 private → WARN 疑似误翻转」这两条分支
// 仍然是 P1 的语义，不能因为当下没有真实样本就变成死代码：负向用例用 publishSet 参数
// 把副本的 PUBLISH_DIRS 改回 M4 的两包口径，再把这些组合跑一遍。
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
    // node_modules 走软链：副本里的 `npx changeset` 解析到本仓已装的 CLI，不联网装包
    symlinkSync(path.join(REPO_ROOT, "node_modules"), path.join(ws, "node_modules"), "dir");
    // 把副本的发布清单换成指定口径（只改副本，真仓库只读）
    if (publishSet) {
        const libPath = path.join(ws, "scripts/release/lib.mjs");
        const before = readFileSync(libPath, "utf8");
        const after = before.replace(
            /export const PUBLISH_DIRS = \[[^\]]*\];/,
            `export const PUBLISH_DIRS = ${JSON.stringify(publishSet)};`,
        );
        if (after === before)
            throw new Error(`副本 ${libPath} 里没找到 PUBLISH_DIRS 声明（publishSet 失效）`);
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
    // publish-plan 会按 registry 上的现有版本过滤；真实发布态要模拟「下一版尚未上 registry」。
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
// M4 的两包口径（D-0120）：只给负向用例当「清单外的包」样本用，不代表当前发布范围。
const LEGACY_PUBLISH_SET = ["packages/tokens", "packages/og-image"];

// G4a：清单内的包仍 private → publish 模式必拒（用副本，不依赖真仓状态）。
{
    const ws = buildPublishWorkspace("private-block", {
        privatize: flipTargets,
        version: "2.1.1",
    });
    expectFail(
        "G4a",
        "preflight --mode=publish（发布清单内的包仍 private）",
        runSync("node", [path.join(ws, "scripts/release/preflight.mjs"), "--mode=publish"], {
            allowFail: true,
        }),
        /仍是 private:true，禁止发布/,
    );
}

// G4b：清单内已翻转，但版本已经在 registry（2.1.0）且没有待发布 changeset
// → publish-plan 为空，必须停住，避免「看起来成功、其实没发包」。
// ui 从没在 registry 上出现过（D-0139 起才可发布），所以这里把它留在清单外+private，
// 否则 plan 里永远有 ui，就造不出「空 plan」这个状态。
{
    const ws = buildPublishWorkspace("empty-plan", {
        flipPrivate: LEGACY_PUBLISH_SET,
        privatize: ["packages/ui"],
        publishSet: LEGACY_PUBLISH_SET,
        version: "2.1.0",
    });
    expectFail(
        "G4b",
        "preflight --mode=publish（publish-plan 为空 → 静默空转）",
        runSync("node", [path.join(ws, "scripts/release/preflight.mjs"), "--mode=publish"], {
            allowFail: true,
        }),
        /publish-plan 为空/,
    );
}

const releaseWs = buildPublishWorkspace("publish-set", {
    flipPrivate: flipTargets,
    // 用一个永远不会上 registry 的版本，避免真发 2.1.1 后 G4e 又因“版本已存在”变成空 plan。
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
            `发布态（${flipTargets.join(" + ")} 全部 private:false）→ P1 全绿，清单内 ${flipTargets.length} 包均 PASS（${p1.length} 条 P1）`,
            p1.join("\n"),
        );
    else
        c.fail(
            "G4d",
            fails.length
                ? "发布态下 P1 仍有 FAIL"
                : `清单内的包没有落到 PASS：${missing.map((m) => m.name).join(", ")}`,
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
            `preflight --mode=publish exit 0，publish-plan 恰好含发布清单的 ${planNames.length} 包`,
            `plan=${JSON.stringify(planNames)}`,
        );
    else
        c.fail(
            "G4e",
            "发布态下 preflight 没放行，或 publish-plan 不等于「发布清单内的包」",
            `exit=${releaseWsRun.code}\nplan=${JSON.stringify(planNames)}\nexpect=${JSON.stringify(expectNames)}\n${releaseWsRun.combined.slice(
                -900,
            )}`,
        );
}

// ---- G4f 清单外的包被翻成 private:false → WARN（疑似误翻转，不能静默通过）----
// 当前清单是三包，所以把副本的 PUBLISH_DIRS 缩回 M4 两包口径，制造一个「清单外」样本。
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
    if (/^\[WARN\]/.test(uiLine) && /疑似误翻转/.test(uiLine))
        c.pass("G4f", `清单外的包被误翻成 private:false → WARN（${uiLine}）`);
    else
        c.fail(
            "G4f",
            "清单外的包被翻成 private:false 时没有 WARN（会静默多发一个包）",
            `${p1Lines(run.out).join("\n")}\n${run.combined.slice(-600)}`,
        );
}

// ---- G4g 清单外的包仍 private → INFO + D-0120（不是 FAIL，也不静默）----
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
        c.pass("G4g", `清单外 private 的包 → INFO 且注明 D-0120（${uiLine}）`);
    else
        c.fail(
            "G4g",
            "清单外 private 的包没有落到 INFO/D-0120（要么被误拦，要么静默）",
            `${p1Lines(run.out).join("\n")}\n${run.combined.slice(-600)}`,
        );
}

// ---- G5 workflow 契约的负向用例 ----
// 造一个「形如 token」的字符串用于变异测试：拼出来的，避免仓库里出现 token 字面量（密钥扫描会误报）
const fakeToken = `npm_${"A".repeat(36)}`;
const wfRaw = readFileSync(realWf, "utf8");
const mutations = [
    {
        id: "G5a",
        label: "给 push 加上 branches: [main]（普通 push 就能进发布链）",
        text: wfRaw.replace(
            '    push:\n        tags: ["v*"]',
            '    push:\n        branches: [main]\n        tags: ["v*"]',
        ),
        mustMention: /push 触发面/,
    },
    {
        id: "G5b",
        label: "把发布命令换成 npm publish（与本地验证的字面量不一致）",
        text: wfRaw.replaceAll("changeset publish --from-pack-dir", "npm publish"),
        mustMention: /命令字面量|找不到 changeset publish/,
    },
    {
        id: "G5c",
        label: "给非 provenance 步骤加 continue-on-error（静默吞失败）",
        text: wfRaw.replace(
            "            - name: Download pack dir",
            "            - name: Download pack dir\n              continue-on-error: true",
        ),
        mustMention: /continue-on-error/,
    },
    {
        id: "G5d",
        label: "去掉 confirm_publish 人工确认（dispatch 可直接真发）",
        text: wfRaw.replace(
            'elif [ "$INPUT_DRY_RUN" = "false" ] && [ "$INPUT_CONFIRM" = "PUBLISH" ]; then',
            "elif true; then",
        ),
        mustMention: /confirm_publish/,
    },
    {
        id: "G5e",
        label: "把 token 直接写进 workflow",
        text: wfRaw.replace(
            "            - name: OIDC gate",
            `            - name: OIDC gate\n              env:\n                  LEAK_TOKEN: ${fakeToken}`,
        ),
        mustMention: /硬编码/,
    },
    {
        id: "G5f",
        label: "删掉 OIDC 闸门里对 .npmrc 字面 token 的扫描",
        text: wfRaw.replaceAll("_authToken", "auth-token"),
        mustMention: /没有检查 \.npmrc/,
    },
    {
        id: "G5g",
        label: "把 npm CLI 下限从 11.15.0 降下来（Trusted Publishing 会静默失效）",
        text: wfRaw.replace("                  NEED=11.15.0", "                  NEED=11.0.0"),
        mustMention: /11\.15\.0/,
    },
];
for (const m of mutations) {
    const p = path.join(tmpRoot, `mut-${m.id}.yml`);
    writeFileSync(p, m.text);
    if (m.text === wfRaw) {
        c.fail(m.id, `${m.label} → 变异没生效（替换串没匹配上），该用例无效`);
        continue;
    }
    expectFail(
        m.id,
        m.label,
        runSync("node", [realWorkflowCheck, "--workflow", p], { allowFail: true }),
        m.mustMention,
    );
}

// ---- G5h tag CI 校验的两步 workflow 契约（删步骤必须红）----
{
    const doc = parseYaml(wfRaw);
    const steps = doc?.jobs?.preflight?.steps ?? [];
    const kept = steps.filter((s) => !/Verify (tag commit CI|pack artifacts)/.test(s?.name ?? ""));
    if (kept.length !== steps.length - 2) {
        c.fail("G5h", "变异没删掉两个校验步骤");
    } else {
        doc.jobs.preflight.steps = kept;
        const p = path.join(tmpRoot, "mut-G5h.yml");
        writeFileSync(p, stringifyYaml(doc));
        const res = runSync("node", [realTagCi, "--workflow", p, "--workflow-only"], {
            allowFail: true,
        });
        expectFail("G5h", "删掉校验步骤", res, /Verify tag commit CI/);
    }
}

// ---- G6 dry-run 脚本里每个 npm publish 都必须带 --dry-run ----
{
    const src = readFileSync(path.join(REPO_ROOT, "scripts/release/publish-dry-run.mjs"), "utf8");
    const publishCalls = src.match(/\["publish"[^\]]*\]/g) ?? [];
    const unprotected = publishCalls.filter((call) => !call.includes("--dry-run"));
    if (publishCalls.length >= 2 && unprotected.length === 0)
        c.pass(
            "G6",
            `publish-dry-run.mjs 里 ${publishCalls.length} 处 publish 调用全部带 --dry-run`,
        );
    else
        c.fail(
            "G6",
            "publish-dry-run.mjs 里有不带 --dry-run 的 publish 调用",
            unprotected.join("\n"),
        );
}

// ---- G7 tag CI 校验的离线负向用例（只喂本地 JSON / 副本，不联网）----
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
    expectFail("G7a", "is-ancestor=0", full("0", checksOk, runsOk), /不是 origin\/main 祖先/);

    const g7b = cr(names);
    g7b.find((r) => r.name === "gates").conclusion = "skipped";
    expectFail("G7b", "gates", full("1", fix("g7b.json", { check_runs: g7b }), runsOk), /skipped/);

    const g7c = cr(names.filter((n) => n !== "test"));
    expectFail(
        "G7c",
        "no test",
        full("1", fix("g7c.json", { check_runs: g7c }), runsOk),
        /test.*缺/,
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
    expectFail("G7e", "2 publish 1 tgz", run(art), /产物.*tgz/);

    const g7f = parseYaml(wfRaw);
    if (!g7f?.permissions?.checks) c.fail("G7f", "release.yml 缺 checks: read");
    else {
        delete g7f.permissions.checks;
        const p = path.join(tmpRoot, "g7f.yml");
        writeFileSync(p, stringifyYaml(g7f));
        expectFail("G7f", "no checks", run(["--workflow", p, "--workflow-only"]), /checks: read/);
    }
}

rmSync(tmpRoot, { recursive: true, force: true });
report("负向自检（闸门必须真的会红）", c.results, { json, extra: { cases: c.results.length } });
process.exit(c.results.some((r) => r.level === "FAIL") ? 1 : 0);
