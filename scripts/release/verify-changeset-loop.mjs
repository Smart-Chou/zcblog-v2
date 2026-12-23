#!/usr/bin/env node
// M4-4 · changeset closed-loop verification (run in a temporary monorepo, **without touching the repo or registry**)
//
//   node scripts/release/verify-changeset-loop.mjs [--keep] [--json]
//
// Verifies: changeset configuration drives "add changeset → status → version (three-package lockstep) → pack (after private is enabled) → publish-plan (all three packages aligned)"
// the entire chain. In the temporary replica, the private status of the three packages is flipped to false to prove that the chain can actually produce tarballs and a publish plan after flipping;
// The private status in the real repo is determined by the publish manifest (lib.mjs's PUBLISH_DIRS, starting with the three packages from M5-8), which L8 will verify.
import {
    cpSync,
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import {
    PUBLISH_DIRS,
    REPO_ROOT,
    loadPackages,
    makeCollector,
    pnpmEnv,
    report,
    runSync,
} from "./lib.mjs";

const argv = process.argv.slice(2);
const json = argv.includes("--json");
const keep = argv.includes("--keep");

const c = makeCollector();
const tmp = path.join(os.tmpdir(), `dogeared-changeset-loop-${process.pid}`);
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });

const changedDir = "packages/ui"; // Changes are applied to ui to verify that "the fixed group bumps the other two together"

const cli = path.join(REPO_ROOT, "node_modules", "@changesets", "cli", "bin.js");
const { env: pnpmPathEnv, cleanup } = pnpmEnv();
// changesets v3's add/version/pack/publish-plan will internally spawn `pnpm`;
// Local machine lacks pnpm; use corepack shim to wrap the PATH (CI has pnpm action, which is a no-op)
const runCli = (args) =>
    runSync("node", [cli, ...args], { cwd: tmp, env: pnpmPathEnv, allowFail: true });

try {
    if (!existsSync(cli)) {
        c.fail("L0", `changesets CLI not found:${cli}`, "Run pnpm install first");
        report("changeset loop", c.results, { json });
        process.exit(1);
    }

    // ---- 1. Create temp monorepo (copy only metadata + package contents, not node_modules) ----
    // L6 only validates the pack/publish-plan chain of changesets; package build handled by build-packages.mjs and package's own
    // test coverage. prepack needs workspace root tsc, but copy deliberately lacks node_modules; therefore:
    //   1) First ensure dist exists in real repo (build once if missing);
    //   2) After copying into replica, remove prepack, just pack the already-built dist.
    const requiredDist = [
        ["packages/tokens", "tokens.css"],
        ["packages/ui", "dist/index.js"],
        ["packages/og-image", "dist/index.js"],
    ];
    const missingDist = requiredDist.filter(
        ([dir, file]) => !existsSync(path.join(REPO_ROOT, dir, file)),
    );
    if (missingDist.length) {
        const built = runSync(
            process.execPath,
            [path.join(REPO_ROOT, "scripts/release/build-packages.mjs")],
            {
                cwd: REPO_ROOT,
                allowFail: true,
            },
        );
        if (built.code !== 0) {
            c.fail(
                "L1",
                "Package dist missing and build-packages failed, cannot verify pack",
                built.combined.slice(-800),
            );
            report("changeset loop", c.results, { json });
            process.exit(1);
        }
    }
    cpSync(path.join(REPO_ROOT, "pnpm-workspace.yaml"), path.join(tmp, "pnpm-workspace.yaml"));
    mkdirSync(path.join(tmp, ".changeset"), { recursive: true });
    cpSync(
        path.join(REPO_ROOT, ".changeset", "config.json"),
        path.join(tmp, ".changeset", "config.json"),
    );
    for (const dir of ["packages/tokens", "packages/ui", "packages/og-image"]) {
        cpSync(path.join(REPO_ROOT, dir), path.join(tmp, dir), {
            recursive: true,
            filter: (src) => !src.includes("/node_modules"),
        });
        // Remove prepack in replica: no node_modules, prepack would ELIFECYCLE; dist already copied from real repo.
        const manifestPath = path.join(tmp, dir, "package.json");
        const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
        if (manifest.scripts?.prepack) {
            delete manifest.scripts.prepack;
            writeFileSync(manifestPath, JSON.stringify(manifest, null, 4));
        }
    }
    writeFileSync(
        path.join(tmp, "package.json"),
        JSON.stringify(
            { name: "dogeared-release-loop", version: "0.0.0", private: true, type: "module" },
            null,
            4,
        ),
    );
    const git = (...a) =>
        runSync("git", ["-c", "user.email=loop@local", "-c", "user.name=loop", ...a], {
            cwd: tmp,
            allowFail: true,
        });
    git("init", "-q");
    git("add", "-A");
    const commit = git("commit", "-q", "-m", "loop: baseline");
    if (commit.code !== 0)
        c.warn(
            "L1",
            "git commit failed (changesets version may need clean workspace)",
            commit.combined.slice(0, 400),
        );
    else c.pass("L1", `Temporary monorepo ready (${tmp})`);

    // ---- 2. Add changeset (only bump one package, fixed group should bring all three) ----
    const added = runCli(["--patch", "@marxchou/dogeared-ui", "-m", "M4-4 loop: lockstep smoke"]);
    const files = existsSync(path.join(tmp, ".changeset"))
        ? readdirSync(path.join(tmp, ".changeset")).filter((f) => f.endsWith(".md"))
        : [];
    if (added.code === 0 && files.length > 0)
        c.pass("L2", `changeset add produced ${files.join(", ")}`);
    else c.fail("L2", "changeset add produced no changeset files", added.combined.slice(0, 800));

    // ---- 3. status can be read ----
    const st = runCli(["status", "--verbose"]);
    if (st.code === 0)
        c.pass(
            "L3",
            "changeset status runnable",
            st.combined.split("\n").filter(Boolean).slice(-6).join("\n"),
        );
    else c.fail("L3", "changeset status failed", st.combined.slice(0, 600));

    // ---- 4. version: three packages lockstep to 2.1.1 + CHANGELOG ----
    const ver = runCli(["version"]);
    const after = ["packages/tokens", "packages/ui", "packages/og-image"].map((dir) => ({
        dir,
        pkg: JSON.parse(readFileSync(path.join(tmp, dir, "package.json"), "utf8")),
    }));
    const versions = [...new Set(after.map((p) => p.pkg.version))];
    if (ver.code === 0 && versions.length === 1 && versions[0] !== "2.1.0")
        c.pass(
            "L4",
            `After version, three packages still lockstep, all at ${versions[0]}`,
            after.map((p) => `${p.pkg.name}@${p.pkg.version}`).join("\n"),
        );
    else
        c.fail(
            "L4",
            "After version, versions did not lockstep forward",
            `${ver.combined.slice(-600)}\nVersions:${JSON.stringify(versions)}`,
        );

    const changelogs = after.filter((p) => existsSync(path.join(tmp, p.dir, "CHANGELOG.md")));
    if (changelogs.length === after.length)
        c.pass("L5", `All three packages generated CHANGELOG.md (${after.length}/${after.length})`);
    else c.warn("L5", `only ${changelogs.length}/${after.length} packages generated CHANGELOG.md`);

    // ---- 5. After flipping private: pack produces three tarballs, publish-plan lists three ----
    for (const p of after) {
        p.pkg.private = false;
        writeFileSync(path.join(tmp, p.dir, "package.json"), JSON.stringify(p.pkg, null, 4));
    }
    git("add", "-A");
    git("commit", "-q", "-m", "loop: flip private");

    const packDir = path.join(tmp, "pack-out");
    const pack = runCli(["pack", "--out-dir", packDir]);
    const tgz = existsSync(packDir)
        ? readdirSync(packDir, { recursive: true })
              .filter((f) => String(f).endsWith(".tgz"))
              .map(String)
        : [];
    if (pack.code === 0 && tgz.length === 3)
        c.pass("L6", `changeset pack produced ${tgz.length} tarballs`, tgz.join("\n"));
    else
        c.fail(
            "L6",
            "changeset pack did not produce three-package tarballs",
            `${tgz.join("\n")}\n${pack.combined.slice(-600)}`,
        );

    const planPath = path.join(tmp, "plan.json");
    const plan = runCli(["publish-plan", "--output", planPath]);
    let planJson = null;
    if (existsSync(planPath)) planJson = JSON.parse(readFileSync(planPath, "utf8"));
    // changesets v3 plan is a "group array": plan: [[{kind,name,version,access,tag},...]]
    const flat = (Array.isArray(planJson?.plan) ? planJson.plan : []).flat();
    const publishes = flat.filter((e) => e && e.kind === "publish");
    const tanames = publishes.map((e) => e.name);
    const expect = [
        "@marxchou/dogeared-tokens",
        "@marxchou/dogeared-ui",
        "@marxchou/dogeared-og-image",
    ];
    const covered = expect.every((n) => tanames.includes(n));
    if (plan.code === 0 && publishes.length === 3 && covered)
        c.pass(
            "L7",
            `publish-plan lists all ${publishes.length} packages to publish (including registry existence check)`,
            JSON.stringify(flat).slice(0, 900),
        );
    else
        c.fail(
            "L7",
            "publish-plan did not list all three packages (publish chain will no-op)",
            `${JSON.stringify(planJson).slice(0, 600)}\n${tanames.join(", ")}\n${plan.combined.slice(-400)}`,
        );

    // ---- 6. Real repo config unchanged (everything done in temp dir does not flow back) ----
    const real = loadPackages();
    const themeVersion = JSON.parse(
        readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"),
    ).version;
    const realVersionsOk = real.every((p) => p.version === themeVersion);
    // Real repo private state must match publish manifest (M5-8 manifest is three packages)
    const publishStateOk = real.every((p) =>
        PUBLISH_DIRS.includes(p.dir) ? !p.private : p.private,
    );
    if (realVersionsOk && publishStateOk)
        c.pass(
            "L8",
            `Real repo three packages same as root ${themeVersion}; private status consistent with publish list (${PUBLISH_DIRS.join(", ")}), temp copy changes not synced back`,
        );
    else
        c.fail(
            "L8",
            "Real repo version or private status modified",
            `${real.map((p) => `${p.name}@${p.version} private=${p.private}`).join("\n")}\nPublish list:${PUBLISH_DIRS.join(", ")}`,
        );

    report("changeset loop (temporary monorepo)", c.results, {
        json,
        extra: {
            tmp,
            bumpedTo: versions[0] ?? null,
            packages: after.map((p) => p.pkg.name),
            tarballs: tgz,
            publishPlanEntries: publishes.length,
            planNames: tanames,
        },
    });
} finally {
    cleanup();
    if (!keep) rmSync(tmp, { recursive: true, force: true });
    else console.log(`Temporary directory retention:${tmp}`);
}

process.exit(c.results.some((r) => r.level === "FAIL") ? 1 : 0);
