// Shared tools: for scripts/release/*.mjs, using pure Node stdlib (no third-party dependencies).
// Boundary: read-only access to package.json file list in repository; never modify package content.
import {
    chmodSync,
    existsSync,
    mkdirSync,
    readFileSync,
    rmSync,
    statSync,
    writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// Single source of truth for three-package lockstep: the fixed group in config must match this list (preflight will cross-verify).
export const PACKAGE_DIRS = ["packages/tokens", "packages/ui", "packages/og-image"];

// Publish manifest (**single source of truth for publish scope**). Semantic and PACKAGE_DIRS differ; do not merge them:
//   - PACKAGE_DIRS defines the scope for "three-package lockstep / build / pack check" — includes all three packages;
//   - PUBLISH_DIRS defines "packages actually entering the registry this time/stage" — only packages listed here must be private:false.
// Background: M4-8 decision D-0120 — M4 initial release only includes tokens + og-image, packages/ui remains private:true
//(Continues participating in fixed group version progression but never publishes; changesets automatically filters private packages out of the publish-plan).
// M5-8 (D-0139): PO authorized ui release, manifest expanded to three packages; initial release scope remains Badge/Button only.
// Modify only this location when adding/removing publish packages: preflight P1 and verify-guards test cases both derive scope from here.
export const PUBLISH_DIRS = ["packages/tokens", "packages/ui", "packages/og-image"];

export function isPublishTarget(dir) {
    return PUBLISH_DIRS.includes(dir);
}

// The actual command executed by the release workflow. scripts/release/verify-workflow.mjs will assert
// the same literal appears in release.yml — ensuring the "command verified via local dry-run" and the "command run in CI" are identical.
export const PUBLISH_COMMAND = "changeset publish --from-pack-dir";

export const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/;

export function readJson(p) {
    return JSON.parse(readFileSync(p, "utf8"));
}

export function loadPackages() {
    return PACKAGE_DIRS.map((dir) => {
        const pkgPath = path.join(REPO_ROOT, dir, "package.json");
        const pkg = readJson(pkgPath);
        return {
            dir,
            pkgPath,
            pkg,
            name: pkg.name,
            version: pkg.version,
            private: pkg.private === true,
        };
    });
}

export function runSync(cmd, args, { cwd = REPO_ROOT, env = {}, allowFail = false } = {}) {
    const r = spawnSync(cmd, args, {
        cwd,
        encoding: "utf8",
        env: { ...process.env, ...env },
        maxBuffer: 32 * 1024 * 1024,
    });
    const res = {
        code: r.status === null ? -1 : r.status,
        out: r.stdout ?? "",
        err: r.stderr ?? "",
        signal: r.signal ?? null,
    };
    res.combined = `${res.out}${res.err}`;
    if (r.error) {
        res.code = -1;
        res.err += `\n${r.error.message}`;
        res.combined = `${res.out}${res.err}`;
    }
    if (res.code !== 0 && !allowFail) {
        const e = new Error(
            `Command failed (exit ${res.code}): ${cmd} ${args.join(" ")}\n${res.combined.slice(-2000)}`,
        );
        e.result = res;
        throw e;
    }
    return res;
}

// ---- Result Collection ----
export function makeCollector() {
    const results = [];
    const push = (level, id, msg, detail) => {
        results.push({ level, id, msg, ...(detail === undefined ? {} : { detail }) });
        return level;
    };
    return {
        results,
        pass: (id, msg, detail) => push("PASS", id, msg, detail),
        info: (id, msg, detail) => push("INFO", id, msg, detail),
        warn: (id, msg, detail) => push("WARN", id, msg, detail),
        fail: (id, msg, detail) => push("FAIL", id, msg, detail),
        skip: (id, msg, detail) => push("SKIP", id, msg, detail),
    };
}

export function report(title, results, { json = false, extra = {} } = {}) {
    const counts = results.reduce((a, r) => ((a[r.level] = (a[r.level] ?? 0) + 1), a), {
        PASS: 0,
        FAIL: 0,
        WARN: 0,
        INFO: 0,
        SKIP: 0,
    });
    const ok = counts.FAIL === 0;
    if (!json) {
        console.log(`\n== ${title} ==`);
        for (const r of results) {
            console.log(`[${r.level}] ${r.id.padEnd(10)} ${r.msg}`);
            if (r.detail !== undefined && r.detail !== null) {
                const text = typeof r.detail === "string" ? r.detail : JSON.stringify(r.detail);
                for (const line of text.split("\n").slice(0, 14)) console.log(`           ${line}`);
            }
        }
    }
    const summary = { title, ok, counts, ...extra };
    console.log(`\nRELEASE_SUMMARY ${JSON.stringify(summary)}`);
    return ok;
}

export function exists(p) {
    return existsSync(p);
}

export function fileSize(p) {
    return existsSync(p) ? statSync(p).size : -1;
}

export function parseTag(tag) {
    const m = /^v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/.exec(String(tag).trim());
    return m ? m[1] : null;
}

// ---- Version lockstep / tag consistency (verify-versions and preflight share the same criteria) ----
export function checkVersions(c, { packages = loadPackages(), tag = null } = {}) {
    const versions = [...new Set(packages.map((p) => p.version))];

    if (versions.length === 1) c.pass("V1", `Three packages lockstep same version ${versions[0]}`);
    else
        c.fail(
            "V1",
            "Three package versions inconsistent (lockstep broken)",
            packages.map((p) => `${p.name}@${p.version}`).join("\n"),
        );

    for (const p of packages) {
        if (SEMVER.test(p.version)) c.pass(`V2:${p.name}`, `${p.version} Is valid semver`);
        else c.fail(`V2:${p.name}`, `${p.version} Is not valid semver`);
        if (/^@marxchou\/dogeared-/.test(p.name))
            c.pass(`V3:${p.dir}`, `Name ${p.name} In expected scope`);
        else c.fail(`V3:${p.dir}`, `Name ${p.name} Not in @marxchou/dogeared-* scope`);
    }

    try {
        const cfg = readJson(path.join(REPO_ROOT, ".changeset", "config.json"));
        const groups = Array.isArray(cfg.fixed) ? cfg.fixed : [];
        const names = packages.map((p) => p.name);
        const hit = groups.find((g) => names.every((n) => g.includes(n)));
        if (hit)
            c.pass(
                "V4",
                ".changeset/config.json fixed group covers three packages",
                hit.join(", "),
            );
        else
            c.fail(
                "V4",
                "Fixed group does not cover three packages (versions will drift independently)",
                JSON.stringify(groups),
            );
        if (cfg.privatePackages?.version !== true)
            c.warn(
                "V4b",
                "privatePackages.version not true: private packages do not participate in version/lockstep",
            );
    } catch (e) {
        c.fail("V4", `.changeset/config.json read failed:${e.message}`);
    }

    const rootPkg = readJson(path.join(REPO_ROOT, "package.json"));
    if (rootPkg.version === versions[0])
        c.pass("V5", `Root package.json (site) version also ${rootPkg.version}`);
    else
        c.warn(
            "V5",
            `Site version ${rootPkg.version} ≠ three-package version ${versions[0]}: v* tag semantics are "three-package release", site version evolves independently`,
        );

    if (!tag) {
        c.skip("V6", "No tag provided, skip tag=version consistency check");
    } else {
        const fromTag = parseTag(tag);
        if (!fromTag) c.fail("V6", `tag"${tag}" does not match v<semver> format`);
        else if (fromTag !== versions[0])
            c.fail(
                "V6",
                `tag ${tag} With three-package version ${versions[0]} mismatch`,
                `Expected v${versions[0]}`,
            );
        else c.pass("V6", `tag ${tag} Consistent with three-package version`);
    }

    return { versions, rootPkg };
}

// ---- npm pack manifest (does not write to registry, only allows npm to report manifest) ----
export function pnpmEnv() {
    const probe = spawnSync("pnpm", ["-v"], { encoding: "utf8" });
    if (probe.status === 0) return { env: {}, cleanup: () => {} };
    // If pnpm is not installed locally, use corepack as a shim (writes only to temporary directory, no system changes).
    const dir = path.join(tmpdir(), "dogeared-release-bin");
    mkdirSync(dir, { recursive: true });
    const shim = path.join(dir, "pnpm");
    writeFileSync(shim, '#!/bin/sh\nexec corepack pnpm "$@"\n');
    chmodSync(shim, 0o755);
    return {
        env: { PATH: `${dir}${path.delimiter}${process.env.PATH ?? ""}` },
        cleanup: () => rmSync(shim, { force: true }),
    };
}

export function npmPackDryRun(pkgDir) {
    const r = runSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], {
        cwd: path.join(REPO_ROOT, pkgDir),
        allowFail: true,
    });
    // npm 11 will emit warnings (Unknown project config) during --json; truncate from the first [.
    const start = r.out.indexOf("[");
    if (start === -1) return { ok: false, error: r.combined.slice(0, 1200), result: r };
    try {
        const arr = JSON.parse(r.out.slice(start));
        const meta = arr[0];
        return { ok: r.code === 0, meta, result: r };
    } catch (e) {
        return {
            ok: false,
            error: `JSON parse failed:${e.message}`,
            raw: r.out.slice(0, 1200),
            result: r,
        };
    }
}
