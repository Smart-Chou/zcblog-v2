#!/usr/bin/env node
// M5-5 · Post-release registry recheck (read-only; no registry writes, no npm credentials needed)
//
// Usage:
//   node scripts/release/verify-registry.mjs # Immediate check (T+0 baseline)
//   node scripts/release/verify-registry.mjs --min-age-hours=24 # 24h recheck: exit 3 if not yet due
//   node scripts/release/verify-registry.mjs --json # Print RELEASE_SUMMARY only
//   node scripts/release/verify-registry.mjs --out=registry.json # Extra persisted result
//
// What to judge: version, whether dist-tag drifts, tarball reachability with integrity recomputed, provenance,
//         maintainer / deprecated, whether off-manifest packages remain 404, 0.0.0-stage placeholder status.
//
// Exit codes: 0 = pass (WARN/INFO does not block); 1 = drift; 3 = less than --min-age-hours since latest release (not a failure).
//
// This is the M5-5 24h recheck command: everything on the registry is the source of truth, no local cache, no guessing.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { loadPackages, makeCollector, PUBLISH_DIRS, report } from "./lib.mjs";

const REGISTRY = "https://registry.npmjs.org";
const EXPECTED_PROVENANCE = "https://slsa.dev/provenance/v1";

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const opt = (name, fallback = null) => {
    const inline = argv.find((a) => a.startsWith(`--${name}=`));
    if (inline) return inline.slice(name.length + 3);
    const i = argv.indexOf(`--${name}`);
    return i === -1 ? fallback : (argv[i + 1] ?? fallback);
};

const json = flag("json");
const outPath = opt("out");
const minAgeHours = Number(opt("min-age-hours", "0"));

const c = makeCollector();
const facts = { packages: {}, nonPublish: {}, placeholder: {} };

// Placeholder version name: one-off version published before first release to reserve the package name (M4 stage legacy).
const PLACEHOLDER = "0.0.0-stage";
const PLACEHOLDER_UNPUBLISH_WINDOW_H = 72;

const hoursBetween = (fromIso, toMs = Date.now()) => (toMs - Date.parse(fromIso)) / 3_600_000;

const fmtHours = (h) => (h >= 1 ? `${h.toFixed(1)}h` : `${(h * 60).toFixed(0)}min`);

async function getJson(url) {
    const res = await fetch(url, { headers: { accept: "application/json" } });
    const text = await res.text();
    let body = null;
    try {
        body = JSON.parse(text);
    } catch {
        body = null;
    }
    return { status: res.status, body, text };
}

async function sha512OfTarball(url) {
    const res = await fetch(url);
    if (!res.ok) return { status: res.status, integrity: null, bytes: 0 };
    const buf = Buffer.from(await res.arrayBuffer());
    return {
        status: res.status,
        integrity: `sha512-${createHash("sha512").update(buf).digest("base64")}`,
        bytes: buf.length,
    };
}

// ---- R1..R8: For each pack in the release manifest ----
const packages = loadPackages();
const publishNames = new Set(
    packages.filter((p) => PUBLISH_DIRS.includes(p.dir)).map((p) => p.name),
);

const publishTimes = [];

for (const p of packages.filter((x) => publishNames.has(x.name))) {
    const meta = await getJson(`${REGISTRY}/${encodeURIComponent(p.name).replace("%40", "@")}`);
    const key = `${p.name}@${p.version}`;
    const f = (facts.packages[p.name] = {
        localVersion: p.version,
        httpStatus: meta.status,
        latest: null,
        versions: [],
        publishedAt: null,
        tarball: null,
        integrityOk: null,
        provenance: null,
        maintainers: [],
    });

    if (meta.status !== 200 || !meta.body) {
        c.fail("R1", `${p.name} Registry unreachable (HTTP ${meta.status})`);
        continue;
    }
    c.pass("R1", `${p.name} Registry reachable (HTTP 200)`);

    const latest = meta.body["dist-tags"]?.latest ?? null;
    f.latest = latest;
    f.versions = Object.keys(meta.body.versions ?? {});
    f.publishedAt = meta.body.time?.[latest ?? ""] ?? null;
    f.maintainers = (meta.body.maintainers ?? []).map((m) => m.name ?? m);

    // R2 version match: registry latest == repo package.json version
    if (latest === p.version)
        c.pass("R2", `${p.name} latest = ${latest}(consistent with repo ${p.dir}/package.json)`);
    else
        c.fail(
            "R2",
            `${p.name} latest=${latest} ≠ repo version ${p.version}`,
            "Common causes: local artifact not published, or published but not written back to package.json / version commit not made",
        );

    // R3 dist-tag no drift: only latest allowed
    const tags = Object.keys(meta.body["dist-tags"] ?? {});
    const strayTags = tags.filter((t) => t !== "latest");
    if (strayTags.length === 0)
        c.pass("R3", `${p.name} dist-tags only latest (no next/beta/stage stray tag)`);
    else
        c.warn(
            "R3",
            `${p.name} Extra dist-tag present`,
            strayTags.map((t) => `${t} -> ${meta.body["dist-tags"][t]}`).join("\n") +
                "\n (non-blocker; confirm if anyone manually npm dist-tag add)",
        );

    const version = meta.body.versions?.[latest];
    if (!version) {
        c.fail("R4", `${p.name}@${latest} Version metadata missing`);
        continue;
    }

    // R4 tarball reachable + R5 integrity recomputed
    const tar = version.dist?.tarball ?? null;
    f.tarball = tar;
    if (!tar) {
        c.fail("R4", `${p.name}@${latest} No dist.tarball`);
    } else {
        const dl = await sha512OfTarball(tar);
        if (dl.status === 200 && dl.bytes > 0) {
            c.pass("R4", `${p.name}@${latest} Tarball downloadable (HTTP 200, ${dl.bytes} B)`);
            const declared = version.dist?.integrity ?? null;
            f.integrityOk = declared === dl.integrity;
            if (f.integrityOk)
                c.pass(
                    "R5",
                    `${p.name}@${latest} Integrity computed match (${declared.slice(0, 24)}…)`,
                );
            else
                c.fail(
                    "R5",
                    `${p.name}@${latest} Integrity mismatch`,
                    `Declaration ${declared}\nComputed ${dl.integrity}`,
                );
        } else {
            c.fail("R4", `${p.name}@${latest} Tarball not downloadable (HTTP ${dl.status})`, tar);
        }
    }

    // R6 provenance (SLSA v1) + attestation endpoint reachable
    const att = version.dist?.attestations;
    f.provenance = att?.provenance?.predicateType ?? null;
    if (!att?.url) {
        c.fail(
            "R6",
            `${p.name}@${latest} No attestations (provenance missing)`,
            "Republish version or check if publish carries provenance",
        );
    } else {
        const bundle = await getJson(att.url);
        const types = (bundle.body?.attestations ?? []).map((a) => a.predicateType);
        if (
            bundle.status === 200 &&
            f.provenance === EXPECTED_PROVENANCE &&
            types.includes(EXPECTED_PROVENANCE)
        ) {
            c.pass("R6", `${p.name}@${latest} Provenance = SLSA v1 (attestation bundle reachable)`);
        } else {
            c.fail(
                "R6",
                `${p.name}@${latest} Provenance non-conformant`,
                `Declaration ${f.provenance}\nattestation HTTP ${bundle.status}\npredicateTypes ${JSON.stringify(types)}`,
            );
        }
    }

    // R7 ownership: maintainer + not deprecated
    const maint = f.maintainers.join(",");
    if (f.maintainers.length > 0 && !version.deprecated)
        c.pass("R7", `${p.name}@${latest} maintainers = ${maint}, not deprecated`);
    else
        c.warn(
            "R7",
            `${p.name}@${latest} Maintainer empty or version deprecated`,
            `maintainers=${maint} deprecated=${version.deprecated ?? "no"}`,
        );

    // R8 time since release (24h recheck clock)
    if (f.publishedAt) {
        const h = hoursBetween(f.publishedAt);
        publishTimes.push({ name: p.name, version: latest, at: f.publishedAt, hours: h });
        c.pass("R8", `${p.name}@${latest} Published on ${f.publishedAt}(age ${fmtHours(h)})`);
    } else {
        c.warn("R8", `${p.name}@${latest} Registry has no publish time`);
    }
}

// ---- R9: Off-manifest packs must remain 404 (UI does not publish per D-0120) ----
for (const p of packages.filter((x) => !publishNames.has(x.name))) {
    const probe = await getJson(`${REGISTRY}/${encodeURIComponent(p.name).replace("%40", "@")}`);
    facts.nonPublish[p.name] = { httpStatus: probe.status, private: p.private };
    if (probe.status === 404) {
        c.pass("R9", `${p.name} Registry 404 (outside publish manifest, expected)`);
    } else if (probe.status === 200) {
        const l = probe.body?.["dist-tags"]?.latest ?? "?";
        c.warn(
            "R9",
            `${p.name} Already on registry (latest=${l})`,
            "Package outside publish manifest published: update PUBLISH_DIRS and docs, or roll back per §6",
        );
    } else {
        c.warn("R9", `${p.name} Probe returned HTTP ${probe.status}(non-200/404)`);
    }
}

// ---- R10: 0.0.0-stage placeholder read-only check (this card does not delete; unpublish requires PO approval) ----
for (const name of publishNames) {
    const meta = await getJson(`${REGISTRY}/${encodeURIComponent(name).replace("%40", "@")}`);
    if (meta.status !== 200) continue;
    const exists = Boolean(meta.body.versions?.[PLACEHOLDER]);
    const at = meta.body.time?.[PLACEHOLDER] ?? null;
    const tagsOnIt = Object.entries(meta.body["dist-tags"] ?? {})
        .filter(([, v]) => v === PLACEHOLDER)
        .map(([t]) => t);
    const ageH = at ? hoursBetween(at) : null;
    facts.placeholder[name] = {
        exists,
        publishedAt: at,
        ageHours: ageH,
        unpublishWindowHours: PLACEHOLDER_UNPUBLISH_WINDOW_H,
        unpublishableSelfServe: ageH !== null && ageH <= PLACEHOLDER_UNPUBLISH_WINDOW_H,
        distTagsPointingToIt: tagsOnIt,
        unpackedSize: meta.body.versions?.[PLACEHOLDER]?.dist?.unpackedSize ?? null,
        fileCount: meta.body.versions?.[PLACEHOLDER]?.dist?.fileCount ?? null,
        dependents: null,
    };
    if (!exists) {
        c.pass("R10", `${name} None ${PLACEHOLDER} Placeholder`);
    } else if (tagsOnIt.length > 0) {
        c.fail("R10", `${name} of ${PLACEHOLDER} Pointed to by dist-tag`, tagsOnIt.join(", "));
    } else {
        c.info(
            "R10",
            `${name} Still has ${PLACEHOLDER} Placeholder (${fmtHours(ageH ?? 0)} before, no tag points to it)`,
            `unpublish window:${PLACEHOLDER_UNPUBLISH_WINDOW_H}h (post-publish ${fmtHours(ageH ?? 0)} → ${
                facts.placeholder[name].unpublishableSelfServe
                    ? "still self-service deletable"
                    : "past the window; only deprecate or contact npm support"
            })\nDeletion requires separate PO approval (M5-5 only verifies, does not execute)`,
        );
    }
}

// ---- R11: 24h clock ----
const newest = publishTimes.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0] ?? null;
let tooEarly = false;
if (!newest) {
    c.warn("R11", "No publish time available, cannot assess 24h window");
} else if (minAgeHours > 0) {
    if (newest.hours < minAgeHours) {
        tooEarly = true;
        c.info(
            "R11",
            `Only ${fmtHours(newest.hours)} < ${minAgeHours}h since last publish, this run not a 24h recheck`,
            `${newest.name}@${newest.version} Published on ${newest.at}\n24h elapsed:${new Date(
                Date.parse(newest.at) + minAgeHours * 3_600_000,
            ).toISOString()}`,
        );
    } else {
        c.pass(
            "R11",
            `Since last publish ${fmtHours(newest.hours)} ≥ ${minAgeHours}h (24h window satisfied)`,
        );
    }
}

const output = {
    checkedAt: new Date().toISOString(),
    minAgeHours,
    newestPublish: newest,
    facts,
    results: c.results,
};
if (outPath) {
    try {
        writeFileSync(outPath, `${JSON.stringify(output, null, 2)}\n`);
        if (!json) console.log(`\nResult persisted:${outPath}`);
    } catch (e) {
        console.error(`Write ${outPath} Failed:${e.message}`);
    }
}

const ok = report("Post-publish registry recheck (read-only)", c.results, {
    json,
    extra: {
        checkedAt: output.checkedAt,
        minAgeHours,
        newestPublish: newest
            ? `${newest.name}@${newest.version} @ ${newest.at} (${fmtHours(newest.hours)})`
            : null,
        placeholder: Object.fromEntries(
            Object.entries(facts.placeholder).map(([k, v]) => [
                k,
                v.exists
                    ? v.unpublishableSelfServe
                        ? "present/window-open"
                        : "present/window-closed"
                    : "absent",
            ]),
        ),
    },
});

if (tooEarly) process.exit(3);
process.exit(ok ? 0 : 1);
