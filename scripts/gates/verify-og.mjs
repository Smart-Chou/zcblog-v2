#!/usr/bin/env node
/**
 * Background: OG image rendering extracted from verify-og.mjs into M3-4
 *
 * Background: OG image rendering moved from `src/integrations/og-image-route.ts` into `packages/og-image`
 * (route factory). Acceptance cannot just be "build passes" — OG images are **static artifacts**,
 * referenced by the article page's `dist/`. So criteria are artifact-first plus two interface-contract behavior probes.
 * `og:image` points to. So verify by artifact, plus two interface-contract behavioral probes.
 *
 * Criteria:
 *  O1 dist artifact count: `dist/og/*.png` count == `dist/article/<slug>/index.html` count (png == article_pages)
 *  O2 slug set bidirectional consistency: list any article without image, any image without article
 *  O3 Each image is a **real PNG** and 1200×630 (read width/height from IHDR; 0 bytes/truncated = fail)
 *  O5 package-internal `og:image` alias imports = 0 (`/og/<slug>.png` "must sever coupling" criterion on package side)
 *  O5 Package-internal `~/` alias imports = 0 (§3.3 "must-break coupling" criterion on package side)
 *  O6 Font contract (behavioral probe, real import of package source):
 *  a) `fonts` given local file → produces 1200×630 PNG (overridable, no CDN dependency)
 *  b) `fonts` given non-existent file → must **throw** with message showing override hint (no silent fallback)
 *  O7 Unknown slug → 404 (not serving another article's image / not 500)
 *
 * Usage
 * Exit codes: 0 all green / 1 any red. Summary line node scripts/gates/verify-og.mjs.
 *
 * Exit code: 0 all green / 1 any red. Summary line `RESULT PASS  png==article_pages 85/85`.
 */
import {
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    rmSync,
    statSync,
    writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIST = path.resolve(ROOT, process.argv[2] ?? "dist");
const OG_DIR = path.join(DIST, "og");
const ARTICLE_DIR = path.join(DIST, "article");
const PKG_DIR = path.join(ROOT, "packages", "og-image");
const EXPECTED_WIDTH = 1200;
const EXPECTED_HEIGHT = 630;

const results = [];
const record = (id, title, pass, detail, problems = []) =>
    results.push({ id, title, pass, detail, problems });

/* ───────────────────────── Tools ───────────────────────── */

const subdirs = (dir) =>
    existsSync(dir)
        ? readdirSync(dir, { withFileTypes: true })
              .filter((entry) => entry.isDirectory())
              .map((entry) => entry.name)
              .sort()
        : [];

const pngSlugs = () =>
    existsSync(OG_DIR)
        ? readdirSync(OG_DIR)
              .filter((name) => name.endsWith(".png"))
              .map((name) => name.slice(0, -4))
              .sort()
        : [];
const articleSlugs = () =>
    subdirs(ARTICLE_DIR).filter((slug) => existsSync(path.join(ARTICLE_DIR, slug, "index.html")));

/** Read PNG dimensions and size from the IHDR header; rejects files that are not PNG. */
function pngMeta(file) {
    const size = statSync(file).size;
    if (size < 24) return { ok: false, reason: `${size} B, less than one PNG header` };
    const head = readFileSync(file).subarray(0, 24);
    const signature = head.subarray(0, 8).toString("hex");
    if (signature !== "89504e470d0a1a0a")
        return { ok: false, reason: `Signature not PNG (${signature})` };
    return {
        ok: true,
        width: head.readUInt32BE(16),
        height: head.readUInt32BE(20),
        size,
    };
}

/** Extract the og:image content from the HTML (tolerating unquoted attributes after HTML collapsing). */
function ogImageOf(html) {
    for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
        if (!/property\s*=\s*["']?og:image["']?(?![:\w-])/i.test(tag)) continue;
        const content = /content\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
        if (content) return (content[1] ?? content[2] ?? content[3] ?? "").trim();
    }
    return null;
}

/* ───────────────────────── O1 ~ O4: Artifacts ───────────────────────── */

const pngs = pngSlugs();
const articles = articleSlugs();

if (!existsSync(OG_DIR) || !existsSync(ARTICLE_DIR)) {
    record("O1", "dist artifact count (png == article_pages)", false, "Dir missing", [
        `${!existsSync(OG_DIR) ? "dist/og is missing" : ""} ${!existsSync(ARTICLE_DIR) ? "dist/article is missing" : ""}`.trim(),
    ]);
} else {
    record(
        "O1",
        "dist artifact count (png == article_pages)",
        pngs.length === articles.length && pngs.length > 0,
        `png=${pngs.length} article_pages=${articles.length} → ${pngs.length}/${articles.length}`,
        pngs.length === 0 ? ["No PNG under dist/og"] : [],
    );
}

/* O2 — slug set bidirectional consistency */
if (existsSync(OG_DIR) && existsSync(ARTICLE_DIR)) {
    const pngSet = new Set(pngs);
    const articleSet = new Set(articles);
    const missing = articles.filter((slug) => !pngSet.has(slug));
    const orphan = pngs.filter((slug) => !articleSet.has(slug));
    record(
        "O2",
        "Slug sets bidirectional consistent (missing images / orphan images)",
        missing.length === 0 && orphan.length === 0,
        `missing=${missing.length} orphans=${orphan.length}`,
        [
            ...missing.slice(0, 10).map((slug) => `Articles without OG image:${slug}`),
            ...orphan.slice(0, 10).map((slug) => `OG images without article:${slug}`),
        ],
    );

    /* O3 — real PNG + 1200×630 */
    const bad = [];
    for (const slug of pngs) {
        const file = path.join(OG_DIR, `${slug}.png`);
        const meta = pngMeta(file);
        if (!meta.ok) bad.push(`${slug}.png: ${meta.reason}`);
        else if (meta.width !== EXPECTED_WIDTH || meta.height !== EXPECTED_HEIGHT)
            bad.push(
                `${slug}.png: ${meta.width}×${meta.height}, expected ${EXPECTED_WIDTH}×${EXPECTED_HEIGHT}`,
            );
    }
    record(
        "O3",
        `Each image is true PNG and ${EXPECTED_WIDTH}×${EXPECTED_HEIGHT}`,
        bad.length === 0,
        `Check ${pngs.length} count`,
        bad.slice(0, 10),
    );

    /* O4 — post og:image points to its own image */
    const mismatched = [];
    let checked = 0;
    for (const slug of articles) {
        const html = readFileSync(path.join(ARTICLE_DIR, slug, "index.html"), "utf8");
        const image = ogImageOf(html);
        checked += 1;
        if (!image) {
            mismatched.push(`${slug}: no og:image`);
            continue;
        }
        let pathname = image;
        try {
            pathname = new URL(image, "https://example.invalid").pathname;
        } catch {
            /* Relative paths compared as-is */
        }
        if (pathname !== `/og/${slug}.png`) mismatched.push(`${slug}: og:image=${image}`);
    }
    record(
        "O4",
        "Article page og:image points to /og/<slug>.png",
        mismatched.length === 0 && checked > 0,
        `Check ${checked} article pages`,
        mismatched.slice(0, 10),
    );
}

/* ───────────────────────── O5: Package-internal `~/` Aliases ───────────────────────── */

const ALIAS_RE = /(?:from\s*|import\s*\(\s*|require\s*\(\s*)["'](~\/[^"']+)["']/g;
const aliasHits = [];
const walkTs = (dir, out = []) => {
    if (!existsSync(dir)) return out;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === "node_modules") continue;
        const abs = path.join(dir, entry.name);
        if (entry.isDirectory()) walkTs(abs, out);
        else if (/\.(ts|tsx|mts|js|mjs)$/.test(entry.name)) out.push(abs);
    }
    return out;
};
for (const file of walkTs(PKG_DIR)) {
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(ALIAS_RE))
        aliasHits.push(`${path.relative(ROOT, file)}  ${match[1]}`);
}
record(
    "O5",
    "Package `~/` alias imports = 0 (§3.3 decoupled)",
    aliasHits.length === 0,
    `${walkTs(PKG_DIR).length} source files`,
    aliasHits.slice(0, 10),
);

/* ───────────────────────── O6 / O7: Behavioral Probes ───────────────────────── */

const FONT_REGULAR = path.join(ROOT, ".astro", "fonts", "NotoSansSC-Regular.otf");
const FONT_BOLD = path.join(ROOT, ".astro", "fonts", "NotoSansSC-Bold.otf");
const PROBE_DIR = path.join(ROOT, ".astro", "og-probe");

/**
 * Package source is TS + extensionless relative imports (Vite/tsc bundler resolution), Node direct import
 * Need to add extensions — copy to `.astro/og-probe` and rewrite, leaving source untouched (verify-i18n same method).
 */
function prepareProbeModule() {
    const srcDir = path.join(PKG_DIR, "src");
    const files = walkTs(srcDir).filter((file) => file.endsWith(".ts"));
    rmSync(PROBE_DIR, { recursive: true, force: true });
    mkdirSync(PROBE_DIR, { recursive: true });
    for (const file of files) {
        const text = readFileSync(file, "utf8").replace(
            /(from\s+|import\s*\(\s*)["'](\.\/[^"']+?)["']/g,
            (whole, lead, specifier) =>
                /\.[a-z]+$/.test(specifier) ? whole : `${lead}"${specifier}.ts"`,
        );
        writeFileSync(path.join(PROBE_DIR, path.basename(file)), text, "utf8");
    }
    return pathToFileURL(path.join(PROBE_DIR, "index.ts")).href;
}

const PROBE_THEME = {
    background: "#0d1117",
    foreground: "#f0f0f0",
    accent: "#d4a040",
    muted: "#8b949e",
    subtle: "#5c6370",
    divider: "rgba(255,255,255,0.08)",
    gradient: "linear-gradient(135deg, #0d1117 0%, #161b22 40%, #0f1419 100%)",
};
const PROBE_SITE = {
    title: "og-image gate",
    author: "gate",
    url: "https://example.invalid",
    description: "probe",
};
const PROBE_POSTS = [
    {
        slug: "probe",
        title: "Font override probe: local OTF renders directly",
        tags: ["gate"],
        pubDate: new Date("2026-01-01T00:00:00Z"),
        description:
            "O6 renders with local font file, proving fonts overridable, no CDN dependency.",
    },
];

async function probeFonts() {
    if (!existsSync(FONT_REGULAR) || !existsSync(FONT_BOLD)) {
        record(
            "O6",
            "Font contract (overridable / explicit failure)",
            true,
            "SKIP: .astro/fonts no local font, skip behavior probe",
        );
        return;
    }
    let mod;
    try {
        mod = await import(prepareProbeModule());
    } catch (error) {
        const reason = String(error?.message ?? error);
        record(
            "O6",
            "Font contract (overridable / explicit failure)",
            false,
            "Cannot import package source",
            [`Probe module load failed:${reason}`],
        );
        record("O7", "Unknown slug → 404", false, "Untested (probe module failed to load)");
        return;
    }
    const problems = [];
    let unknownStatus = null;

    try {
        const route = mod.createOgImageRoute({
            posts: PROBE_POSTS,
            site: PROBE_SITE,
            theme: PROBE_THEME,
            fonts: { regular: FONT_REGULAR, bold: FONT_BOLD },
        });
        const response = await route({ params: { og: "probe" } });
        if (!(response instanceof Response)) problems.push("a) GET did not return Response");
        else if (response.status !== 200)
            problems.push(`a) Local font render status code ${response.status}`);
        else {
            const buffer = Buffer.from(await response.arrayBuffer());
            const head = buffer.subarray(0, 24);
            if (head.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a")
                problems.push("a) Local font render artifact is not PNG");
            else if (
                head.readUInt32BE(16) !== EXPECTED_WIDTH ||
                head.readUInt32BE(20) !== EXPECTED_HEIGHT
            )
                problems.push(
                    `a) Artifact dimensions ${head.readUInt32BE(16)}×${head.readUInt32BE(20)}`,
                );
            else if (!/image\/png/.test(response.headers.get("content-type") ?? ""))
                problems.push("a) Content-Type is not image/png");
        }

        const badRoute = mod.createOgImageRoute({
            posts: PROBE_POSTS,
            site: PROBE_SITE,
            theme: PROBE_THEME,
            fonts: {
                regular: path.join(PROBE_DIR, "missing-regular.otf"),
                bold: path.join(PROBE_DIR, "missing-bold.otf"),
            },
        });
        let thrown = null;
        try {
            await badRoute({ params: { og: "probe" } });
        } catch (error) {
            thrown = error;
        }
        if (!thrown) problems.push("b) No error thrown when font file missing (silent fallback)");
        else {
            const message = String(thrown.message ?? thrown);
            if (!/font/i.test(message))
                problems.push(`b) Error message does not mention font:${message}`);
            if (!/options\.fonts/.test(message))
                problems.push(
                    `b) Error message does not give override hint (options.fonts):${message}`,
                );
        }

        const unknown = await route({ params: { og: "no-such-post" } });
        unknownStatus = unknown.status;
    } catch (error) {
        problems.push(`Probe execution failed:${String(error?.message ?? error)}`);
    }

    record(
        "O6",
        "Font contract (overridable / explicit failure)",
        problems.length === 0,
        problems.length === 0
            ? "Local OTF produces 1200×630 + missing font throws error"
            : "Violations found",
        problems,
    );
    record(
        "O7",
        "Unknown slug → 404",
        unknownStatus === 404,
        unknownStatus === null ? "Untested" : `status=${unknownStatus}`,
        unknownStatus === null || unknownStatus === 404
            ? []
            : [`Expected 404, got ${unknownStatus}`],
    );
}

try {
    await probeFonts();
} catch (error) {
    record(
        "O6",
        "Font contract (overridable / explicit failure)",
        false,
        "Probe threw uncaught exception",
        [String(error?.message ?? error)],
    );
} finally {
    rmSync(PROBE_DIR, { recursive: true, force: true });
}

/* ───────────────────────── Output ───────────────────────── */

const pad = (text, width) => {
    const visual = [...text].reduce((sum, char) => sum + (/[\u4e00-\u9fff]/.test(char) ? 2 : 1), 0);
    return text + " ".repeat(Math.max(0, width - visual));
};

console.log("M3-4 OG image gate (packages/og-image + dist artifacts)");
console.log(`  root ${ROOT}`);
console.log(`  dist ${DIST}`);
console.log("");
for (const result of results) {
    console.log(
        `${result.pass ? "PASS" : "FAIL"}  ${result.id}  ${pad(result.title, 44)} ${result.detail}`,
    );
    for (const problem of result.problems) console.log(`        · ${problem}`);
}

const failed = results.filter((result) => !result.pass).length;
console.log("");
if (failed > 0) {
    console.log(`RESULT FAIL  gates=${results.length - failed}/${results.length} fail=${failed}`);
    process.exit(1);
}
console.log(
    `RESULT PASS  png==article_pages ${pngs.length}/${articles.length} · gates=${results.length}/${results.length}`,
);
process.exit(0);
