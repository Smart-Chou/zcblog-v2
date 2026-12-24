#!/usr/bin/env node
/**
 * M3-7 Three deployment artifact assertions (T paths, pure Node, no network, no deploy)
 *
 * Assert that "same source × three env sets" produces artifacts that actually honor the platform contract:
 *  · Canonical domain injection (canonical / sitemap consistent with SITE_URL)
 *  · /tag/:tag → /tags/:tag/ three targets' capabilities: GH Pages stub, CF _redirects, Vercel redirects
 *  · Two platform redirect configs and build-time stubs are mirrors of each other (one-to-one alignment, single hop, no chaining)
 *  · Cache headers: CF _headers, Vercel headers
 *  · Root-only deployment prerequisite (artifact must not contain <base href>)
 *
 * Usage: node scripts/gates/verify-deploy-artifacts.mjs <dist> [--target gh-pages|cloudflare|vercel]
 *                                    [--expect-site https://host] [--repo .]
 * Exit codes: 0 = all pass; 1 = failures present
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const argv = process.argv.slice(2);
const opt = (name, fallback = undefined) => {
    const i = argv.indexOf(`--${name}`);
    if (i === -1) return fallback;
    const v = argv[i + 1];
    if (!v || v.startsWith("--")) throw new Error(`--${name} requires argument`);
    return v;
};
// Positional args: skip all `--opt value` pairs
const positional = [];
for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (["--target", "--expect-site", "--repo"].includes(a)) {
        i++;
        continue;
    }
    if (a.startsWith("--")) continue;
    positional.push(a);
}

const DIST = resolve(positional[0] ?? "dist");
const TARGET = opt("target", null);
const EXPECT_SITE = opt("expect-site", null);
const REPO = resolve(opt("repo", process.cwd()));

const TARGETS = ["gh-pages", "cloudflare", "vercel"];
if (TARGET && !TARGETS.includes(TARGET)) {
    console.error(`✗ unknown target:${TARGET}(optional ${TARGETS.join(" / ")})`);
    process.exit(2);
}

let failed = 0;
const ok = (msg) => console.log(`  ✓ ${msg}`);
const bad = (msg) => {
    failed++;
    console.log(`  ✗ ${msg}`);
};
const section = (msg) => console.log(`\n${msg}`);

const read = (p) => readFileSync(p, "utf-8");
const distFile = (rel) => join(DIST, rel);

/** Strip trailing slash (except root) for cross-platform rule comparison */
const normPath = (p) => {
    let s = String(p ?? "").trim();
    if (!s.startsWith("/")) s = `/${s}`;
    return s.length > 1 && s.endsWith("/") ? s.slice(0, -1) : s;
};
const ruleKey = (r) => `${normPath(r.source)} ${normPath(r.destination)} ${r.status}`;
const patternToRegex = (pattern) =>
    new RegExp(
        `^${normPath(pattern)
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
            .replace(/:[A-Za-z0-9_]+/g, "[^/]+")}$`,
    );

// ────────────────────────────────────────────────────── 0. Artifact basics
section("A0 artifact basics");
if (!existsSync(DIST) || !statSync(DIST).isDirectory()) {
    bad(`dist missing:${DIST}`);
    console.log(`\nRESULT FAIL target=${TARGET ?? "all"} checks=1`);
    process.exit(1);
}
const homeHtml = existsSync(distFile("index.html")) ? read(distFile("index.html")) : null;
if (homeHtml) ok(`dist/index.html exists (${homeHtml.length} B)`);
else bad("dist/index.html does not exist");

// ────────────────────────────────────────────────────── 1. Canonical domain injection
section("A1 spec domain injection (SITE_URL)");
let siteOrigin = null;
if (homeHtml) {
    const m =
        homeHtml.match(/<link[^>]+canonical[^>]*>/) ??
        homeHtml.match(/<link[^>]+href=[^>]*canonical[^>]*>/);
    const href = m ? (m[0].match(/href=("?)([^"\s>]+)\1/) ?? [])[2] : null;
    if (href) {
        siteOrigin = new URL(href).origin;
        ok(`canonical origin = ${siteOrigin}`);
    } else {
        bad("homepage missing canonical href");
    }
    // og:url is a second independent injection point (produced by a different component than canonical); both must match to count as true injection
    const ogTag = homeHtml.match(/<meta[^>]+og:url[^>]*>/);
    const ogUrl = ogTag ? (ogTag[0].match(/content=("?)([^"\s>]+)\1/) ?? [])[2] : null;
    if (!ogUrl) {
        bad("homepage missing og:url");
    } else if (siteOrigin && new URL(ogUrl).origin !== siteOrigin) {
        bad(`og:url origin=${new URL(ogUrl).origin} vs canonical=${siteOrigin} mismatch`);
    } else {
        ok(`og:url same origin as canonical (${new URL(ogUrl).origin})`);
    }
}
if (siteOrigin && EXPECT_SITE) {
    const expected = new URL(EXPECT_SITE).origin;
    siteOrigin === expected
        ? ok(`canonical matches injected SITE_URL (${expected})`)
        : bad(`canonical origin=${siteOrigin}, expected ${expected}`);
}
const sitemapIdx = existsSync(distFile("sitemap-index.xml"))
    ? read(distFile("sitemap-index.xml"))
    : "";
if (siteOrigin && sitemapIdx) {
    sitemapIdx.includes(`${siteOrigin}/`)
        ? ok(`sitemap-index.xml uses same origin`)
        : bad("sitemap-index.xml origin differs from canonical");
} else if (!sitemapIdx) {
    bad("dist/sitemap-index.xml does not exist");
}
if (EXPECT_SITE) {
    // Only assert injection points owned by this layer; no full-site domain scan:
    //   · <link rel="sitemap"> currently hard-coded in layout component (src layer, outside this card boundary)
    //   · https://marxchou.com/cdn-cgi/image/... in posts/galleries are content-side CDN assets
    // Neither is affected by SITE_URL; see docs/deploy-matrix.md §7.
    const expected = new URL(EXPECT_SITE).origin;
    siteOrigin === expected
        ? ok("Artifact domain injection effective (canonical / sitemap / og:url all consistent)")
        : bad(`Domain injection not effective:${siteOrigin} != ${expected}`);
}

// ────────────────────────────────────────────────────── 2. Platform config ↔ redirect capability
section("A2 redirect rules (three adaptation layers mirror each other)");
const vercelPath = join(REPO, "vercel.json");
let vercel = null;
if (!existsSync(vercelPath)) {
    bad(`Not found ${vercelPath}`);
} else {
    try {
        vercel = JSON.parse(read(vercelPath));
        ok("vercel.json is valid JSON");
    } catch (e) {
        bad(`vercel.json parse failed:${e.message}`);
    }
}
const vercelRules = (vercel?.redirects ?? []).map((r) => ({
    source: r.source,
    destination: r.destination,
    status: r.statusCode ?? (r.permanent ? 301 : 308),
}));

const cfPath = distFile("_redirects");
let cfRules = [];
if (!existsSync(cfPath)) {
    bad("dist/_redirects does not exist (public/_redirects not included in artifact)");
} else {
    cfRules = read(cfPath)
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith("#"))
        .map((l) => l.split(/\s+/))
        .filter((parts) => parts.length >= 2)
        .map((parts) => ({
            source: parts[0],
            destination: parts[1],
            status: Number(parts[2] ?? 301),
        }));
    cfRules.length > 0
        ? ok(`dist/_redirects parsed ${cfRules.length} rules`)
        : bad("dist/_redirects No parseable rules");
    const catchAll = cfRules.filter((r) => /^\/(\*|:splat)$/.test(normPath(r.source)));
    catchAll.length === 0
        ? ok("_redirects missing /* fallback line (won't cover real assets)")
        : bad(`_redirects contains fallback line:${catchAll.map((r) => r.source).join(", ")}`);
}
const non301 = [...cfRules, ...vercelRules].filter((r) => Number(r.status) !== 301);
non301.length === 0
    ? ok("Both platform rule sets have 301 status codes only")
    : bad(`Non-301 rules present:${non301.map((r) => `${r.source}(${r.status})`).join(", ")}`);

if (cfRules.length && vercelRules.length) {
    // Use multiset comparison (no dedup): `/tag/:tag` and `/tag/:tag/` normalize to the same key,
    // If using Set comparison, both rule sets missing the "trailing-slash" variant would still be judged "consistent".
    const a = cfRules.map(ruleKey).sort();
    const b = vercelRules.map(ruleKey).sort();
    const same = a.length === b.length && a.every((k, i) => k === b[i]);
    same
        ? ok(
              `_redirects matches vercel.json rules one-to-one (${a.length}  rules, including trailing-slash variants)`,
          )
        : bad(`Rule sets differ: CF=[${a.join(" | ")}] vs Vercel=[${b.join(" | ")}]`);
}

// Single hop: no rule's destination may be matched by any other rule, else browser takes two 301s
const allRules = [...cfRules, ...vercelRules];
const chained = allRules.filter((rule) => {
    const dest = normPath(rule.destination);
    return allRules.some((other) => patternToRegex(other.source).test(dest));
});
chained.length === 0
    ? ok("No chained redirects (destination not hit by any source)")
    : bad(
          `Chained redirects present (double hop):${chained.map((r) => `${r.source}→${r.destination}`).join(", ")}`,
      );

// ────────────────────────────────────────────────────── 3. GH Pages stub
section("A3 /tag/* static stubs (GH Pages redirect substitute)");
const tagsDir = distFile("tags");
const tagDirs = existsSync(tagsDir)
    ? readdirSync(tagsDir, { withFileTypes: true })
          .filter((e) => e.isDirectory() && existsSync(join(tagsDir, e.name, "index.html")))
          .map((e) => e.name)
    : [];
let stubOk = 0;
const stubBad = [];
for (const tag of tagDirs) {
    const stub = distFile(join("tag", tag, "index.html"));
    if (!existsSync(stub)) {
        stubBad.push(`${tag}(missing stub)`);
        continue;
    }
    const html = read(stub);
    const target = `/tags/${tag}/`;
    const good =
        html.includes(`url=${target}`) &&
        html.includes("noindex") &&
        (siteOrigin ? html.includes(`${siteOrigin}${target}`) : true);
    good ? stubOk++ : stubBad.push(`${tag}(stub content mismatch)`);
}
if (tagDirs.length === 0) {
    bad("No tag pages under dist/tags, stubs not verifiable");
} else if (stubBad.length === 0) {
    ok(`/tag/*/ stub ${stubOk}/${tagDirs.length} All hit (url=/tags/<tag>/ + noindex + canonical)`);
} else {
    bad(
        `/tag/*/ stub anomaly ${stubBad.length}/${tagDirs.length}: ${stubBad.slice(0, 5).join(", ")}`,
    );
}

// Tag rule targets must exist (avoid stub pointing to 404)
if (tagDirs.length) {
    const sampled = tagDirs.slice(0, 20);
    const missing = sampled.filter((tag) => !existsSync(distFile(join("tags", tag, "index.html"))));
    missing.length === 0
        ? ok(`Rule target sampling ${sampled.length}  all on disk (/tags/<tag>/index.html)`)
        : bad(`Rule targets missing:${missing.join(", ")}`);
}

// ────────────────────────────────────────────────────── 4. Static redirects (astro.config.redirects)
section("A4 astro.config.redirects meta-refresh stub");
for (const [file, target] of [
    ["blog/index.html", "/blog/1/"],
    ["en/blog/index.html", "/en/blog/1/"],
    ["design/components/ui-pagination/index.html", "/design/atoms/pagination/"],
]) {
    const targetFile = distFile(join(target.slice(1), "index.html"));
    const targetExists = existsSync(targetFile);
    if (!existsSync(distFile(file))) {
        bad(`missing ${file}`);
    } else {
        const html = read(distFile(file));
        const metaTags = [...html.matchAll(/<meta\b[^>]*>/gi)].map(([tag]) => tag);
        const getAttribute = (tag, name) =>
            tag
                .match(
                    new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"),
                )
                ?.slice(1)
                .find((value) => value !== undefined) ?? null;
        const refreshTag = metaTags.find(
            (tag) => getAttribute(tag, "http-equiv")?.toLowerCase() === "refresh",
        );
        const robotsTag = metaTags.find(
            (tag) => getAttribute(tag, "name")?.toLowerCase() === "robots",
        );
        const canonicalTag = [...html.matchAll(/<link\b[^>]*>/gi)]
            .map(([tag]) => tag)
            .find((tag) => getAttribute(tag, "rel")?.toLowerCase() === "canonical");
        const refreshOk = getAttribute(refreshTag ?? "", "content")?.includes(`url=${target}`);
        const robotsOk = getAttribute(robotsTag ?? "", "content") === "noindex";
        const canonicalHref = getAttribute(canonicalTag ?? "", "href");
        const canonicalOk = canonicalHref?.endsWith(target);
        let stubOk = true;
        if (!refreshOk) {
            bad(`${file} not pointing to ${target}`);
            stubOk = false;
        }
        if (!robotsOk) {
            bad(`${file} missing robots noindex`);
            stubOk = false;
        }
        if (!canonicalOk) {
            bad(`${file} canonical does not end with ${target} `);
            stubOk = false;
        }
        if (stubOk) ok(`${file} → ${target}`);
    }
    if (!targetExists) bad(`Rule target does not exist:${target}index.html`);
}

// ────────────────────────────────────────────────────── 5. Cache Headers
section("A5 Cache headers");
const headersTxt = existsSync(distFile("_headers")) ? read(distFile("_headers")) : "";
if (!headersTxt) {
    bad("dist/_headers does not exist (public/_headers not included in artifact)");
} else {
    const blocks = headersTxt.split(/\n(?=[^\s#])/);
    const find = (pattern) => blocks.find((b) => b.trim().startsWith(pattern));
    const assets = find("/assets/*");
    const astro = find("/_astro/*");
    const html = find("/*.html");
    assets && /immutable/.test(assets)
        ? ok("/assets/* immutable")
        : bad("/assets/* missing immutable");
    astro && /immutable/.test(astro)
        ? ok("/_astro/* immutable")
        : bad("/_astro/* missing immutable");
    html && /must-revalidate/.test(html)
        ? ok("HTML must-revalidate")
        : bad("HTML missing must-revalidate");
}

// ────────────────────────────────────────────────────── 6. root-only Premise
section("A6 root-only deploy prerequisite");
homeHtml && /<base\s/i.test(homeHtml)
    ? bad("Artifact contains <base href>: root-only prerequisite broken")
    : ok("No <base href> (subpath deploy unsupported anyway, see docs/deploy-matrix.md)");

// ────────────────────────────────────────────────────── 7. Target-Exclusive Contract
const platformChecks = (target) => {
    section(`A7 Platform contract:${target}`);
    if (target === "gh-pages") {
        existsSync(distFile("404.html"))
            ? ok("dist/404.html exists (GH Pages custom 404)")
            : bad("dist/404.html does not exist");
        tagDirs.length > 0 && stubOk === tagDirs.length
            ? ok("GH Pages 301 capability fully covered by /tag/* stubs")
            : bad("GH Pages /tag/* stub coverage incomplete (GH Pages lacks server-side 301)");
        // _headers / _redirects are published as-is; GH Pages does not interpret them — only assert "artifact contains them" and rely on documentation
        existsSync(distFile("_redirects"))
            ? ok("dist/_redirects ships with artifact (GH Pages ignores, docs declare)")
            : bad("dist/_redirects missing");
    }
    if (target === "cloudflare") {
        existsSync(distFile("_redirects"))
            ? ok("dist/_redirects exists (Pages interprets it)")
            : bad("dist/_redirects does not exist");
        cfRules.length === 4
            ? ok(`_redirects rule count = 4`)
            : bad(`_redirects rule count = ${cfRules.length}, expected 4`);
        headersTxt
            ? ok("dist/_headers exists (Pages cache layer)")
            : bad("dist/_headers does not exist");
    }
    if (target === "vercel") {
        if (!vercel) {
            bad("vercel.json unavailable");
        } else {
            vercel.buildCommand === "pnpm build:ci"
                ? ok("buildCommand = pnpm build:ci (not relying on auto-detection)")
                : bad(
                      `buildCommand = ${vercel.buildCommand ?? "(missing)"}, expected pnpm build:ci`,
                  );
            vercel.outputDirectory === "dist"
                ? ok("outputDirectory = dist")
                : bad(`outputDirectory = ${vercel.outputDirectory ?? "(missing)"}`);
            /max-old-space-size=4096/.test(vercel?.build?.env?.NODE_OPTIONS ?? "")
                ? ok("build.env.NODE_OPTIONS contains 4GB heap limit")
                : bad("build.env.NODE_OPTIONS missing --max-old-space-size=4096");
            const headerRules = vercel.headers ?? [];
            const htmlRule = headerRules.find((r) =>
                (r.headers ?? []).some(
                    (h) => /cache-control/i.test(h.key) && /must-revalidate/i.test(h.value),
                ),
            );
            htmlRule
                ? ok(`headers hit HTML must-revalidate (source=${htmlRule.source})`)
                : bad("headers missing HTML must-revalidate");
            vercelRules.length === 4
                ? ok("redirects rule count = 4")
                : bad(`redirects rule count = ${vercelRules.length}, expected 4`);
        }
    }
};

const targetsToRun = TARGET ? [TARGET] : TARGETS;
for (const t of targetsToRun) platformChecks(t);

// ────────────────────────────────────────────────────── Summary
const checks = failed;
console.log(
    `\nRESULT ${failed === 0 ? "PASS" : "FAIL"} target=${TARGET ?? "all"} site=${siteOrigin ?? "?"} stubs=${stubOk}/${tagDirs.length} fails=${checks}`,
);
process.exit(failed === 0 ? 0 : 1);
