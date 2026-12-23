#!/usr/bin/env node
// M4-4 · dry-run evidence for publish commands (**never writes to registry**)
//
//   node scripts/release/publish-dry-run.mjs [--out <dir>] [--json]
//
// Method: npm pack produces real tarballs → run `npm publish --dry-run` against the same tarballs.
// dry-run does not initiate write requests; it only proves that the "publish command works, and identifies which files are sent and their size".
// The real `changeset publish` requires npm login state and registry writes, which this card does not perform (see docs/release.md).
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadPackages, makeCollector, report, runSync } from "./lib.mjs";

const argv = process.argv.slice(2);
const json = argv.includes("--json");
const getArg = (name) => {
    const inline = argv.find((a) => a.startsWith(`${name}=`));
    if (inline) return inline.slice(name.length + 1);
    const i = argv.indexOf(name);
    return i === -1 ? null : (argv[i + 1] ?? null);
};
const outDir = path.resolve(getArg("--out") ?? path.join(os.tmpdir(), "dogeared-publish-dryrun"));

const c = makeCollector();
const packages = loadPackages();
mkdirSync(outDir, { recursive: true });

const evidence = [];
for (const p of packages) {
    const pkgDir = path.join(path.dirname(p.pkgPath));
    const dest = path.join(outDir, p.dir.replace("/", "-"));
    mkdirSync(dest, { recursive: true });

    // 1) Real packaging (dry-run input must be a real tarball, not a directory)
    const pack = runSync("npm", ["pack", "--pack-destination", dest, "--ignore-scripts"], {
        cwd: pkgDir,
        allowFail: true,
    });
    const tgzName = pack.out.trim().split("\n").filter(Boolean).pop() ?? "";
    const tgz = path.join(dest, tgzName);
    const packed = pack.code === 0 && tgzName.endsWith(".tgz") && readFileSync(tgz).length > 0;
    if (!packed) {
        c.fail(`D0:${p.name}`, `npm pack failed`, pack.combined.slice(0, 800));
        continue;
    }
    const bytes = readFileSync(tgz);
    const sha512 = createHash("sha512").update(bytes).digest("base64");
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    c.pass(
        `D0:${p.name}`,
        `npm pack produced ${tgzName} (${bytes.length} B, sha256 ${sha256.slice(0, 12)}…)`,
    );

    // 2a) Direct publish --dry-run (M4-3 in the package directory. Note: it exits 0 without reporting EPRIVATE when private
    const inDir = runSync("npm", ["publish", "--dry-run", "--ignore-scripts"], {
        cwd: pkgDir,
        allowFail: true,
    });
    // 2b) Explicit publish --dry-run (with access/tag on the tarball, equivalent to the npm argument called by changeset in CI
    const fromTgz = runSync(
        "npm",
        ["publish", tgz, "--dry-run", "--access", "public", "--tag", "latest", "--ignore-scripts"],
        { cwd: pkgDir, allowFail: true },
    );

    const variants = [
        { variant: "in-dir", r: inDir, cmd: "npm publish --dry-run" },
        {
            variant: "tarball",
            r: fromTgz,
            cmd: "npm publish <tgz> --dry-run --access public --tag latest",
        },
    ];
    const record = {
        name: p.name,
        version: p.version,
        tgz: tgzName,
        bytes: bytes.length,
        sha256,
        sha512,
        variants: [],
    };
    let anyOk = false;
    let allAlreadyPublished = true;
    for (const v of variants) {
        const ok = v.r.code === 0 && !/npm (err|ERR)/i.test(v.r.combined);
        // "You cannot publish over the previously published versions" = this version already exists in the registry.
        // This is not a package failure or a command failure—it means there are no new versions to publish in this round (e.g., the repo version was just published, waiting for the first package release).
        const alreadyPublished =
            v.r.code !== 0 &&
            /cannot publish over the previously published version/i.test(v.r.combined);
        if (!alreadyPublished) allAlreadyPublished = false;
        const publishLine =
            (v.r.combined.match(/npm notice Publishing to .*/g) ?? []).join("\n") ||
            (v.r.combined.match(/^\+ .*/gm) ?? []).join("\n") ||
            "";
        record.variants.push({
            variant: v.variant,
            cmd: v.cmd,
            exit: v.r.code,
            ok,
            alreadyPublished,
            publishLine,
        });
        if (ok) anyOk = true;
        else if (!alreadyPublished)
            c.warn(
                `D1:${p.name}:${v.variant}`,
                `${v.cmd} exit ${v.r.code}(this variant cannot serve as publish evidence)`,
                v.r.combined
                    .split("\n")
                    .filter((l) => /err|EPRIVATE|E404|ENEEDAUTH/i.test(l))
                    .slice(0, 4)
                    .join("\n"),
            );
    }
    if (anyOk)
        c.pass(
            `D1:${p.name}`,
            `At least one publish --dry-run variant succeeded (${record.variants
                .filter((v) => v.ok)
                .map((v) => v.variant)
                .join(", ")})`,
            record.variants
                .map(
                    (v) =>
                        `${v.variant}: exit ${v.exit}${v.publishLine ? ` | ${v.publishLine.split("\n")[0]}` : ""}`,
                )
                .join("\n"),
        );
    else if (allAlreadyPublished)
        c.skip(
            `D1:${p.name}`,
            `${p.name}@${p.version} Already on registry: same version cannot be republished, this package produces no dry-run publish evidence this round (normal when version not bumped)`,
            record.variants
                .map((v) => `${v.variant}: exit ${v.exit} (already published)`)
                .join("\n"),
        );
    else
        c.fail(
            `D1:${p.name}`,
            "All publish --dry-run variants failed, publish command unavailable",
        );

    // 3) Proving "nothing was actually sent": the dry-run output must contain the "dry-run" string, and no real successful 201/200 receipt should exist
    const allOut = variants.map((v) => v.r.combined).join("\n");
    if (/\+ (?:@?[a-z0-9-]+\/)?[a-z0-9-]+@\d+\.\d+\.\d+/.test(allOut) && /dry-run/i.test(allOut))
        c.pass(
            `D2:${p.name}`,
            "Output contains dry-run receipt (+ pkg@version + dry-run marker), no registry write",
        );
    else if (allAlreadyPublished)
        c.skip(
            `D2:${p.name}`,
            `${p.name}@${p.version} Already on registry, dry-run receipt absent (same as D1)`,
        );
    else
        c.info(
            `D2:${p.name}`,
            "Dry-run receipt text incomplete, archived as-is",
            allOut.split("\n").slice(-6).join("\n"),
        );

    evidence.push(record);
}
report("publish --dry-run (does not write registry", c.results, {
    json,
    extra: { outDir, evidence },
});
writeFileSync(
    path.join(outDir, "dry-run-evidence.json"),
    JSON.stringify({ outDir, evidence }, null, 2),
);
console.log(`\nEvidence persisted:${path.join(outDir, "dry-run-evidence.json")}`);
process.exit(c.results.some((r) => r.level === "FAIL") ? 1 : 0);
