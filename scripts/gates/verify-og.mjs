#!/usr/bin/env node
/**
 * Share-image gate: an article's og:image is either its own cover (absolute URL pointing at the
 * original asset Astro emits under `/_astro/`) or, for cover-less articles, the generated
 * `/og/<slug>.png` card (1200×630). O1–O4 verify that contract against the built HTML and the
 * files it references; O5–O7 keep probing the `packages/og-image` public interface; exit 0 all
 * green / 1 any red.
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
import sharp from "sharp";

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

/** Read one meta tag content by exact property/name (won't match prefixed siblings like og:image:width). */
function metaContent(html, prop) {
    const escaped = prop.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matcher = new RegExp(`(?:property|name)\\s*=\\s*["']?${escaped}["']?(?![\\w:-])`, "i");
    for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
        if (!matcher.test(tag)) continue;
        const content = /content\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
        if (content) return (content[1] ?? content[2] ?? content[3] ?? "").trim();
    }
    return null;
}

/** Article pages under dist/article and, when English routes exist, dist/en/article. */
function articlePages() {
    const pages = [];
    for (const root of [ARTICLE_DIR, path.join(DIST, "en", "article")]) {
        for (const slug of subdirs(root)) {
            const file = path.join(root, slug, "index.html");
            if (existsSync(file)) pages.push({ slug, file });
        }
    }
    return pages;
}

async function imageInfo(file) {
    try {
        const meta = await sharp(file).metadata();
        return {
            ok: true,
            width: meta.width ?? 0,
            height: meta.height ?? 0,
            format: meta.format ?? "",
        };
    } catch (error) {
        return { ok: false, reason: String(error?.message ?? error) };
    }
}

/* ───────────────────────── O1 ~ O4: Share image contract ───────────────────────── */

const pages = articlePages();
const pngs = pngSlugs();
const fallback = [];
const covers = [];

if (pages.length === 0) {
    for (const id of ["O1", "O2", "O3", "O4"]) {
        record(id, "Share image contract", false, "dist/article is missing or empty", [
            "Build dist before running the gate",
        ]);
    }
} else {
    const o1 = [];
    const o2 = [];
    const o3 = [];

    for (const page of pages) {
        const html = readFileSync(page.file, "utf8");
        const image = metaContent(html, "og:image");
        if (!image) {
            o1.push(`${page.slug}: no og:image`);
            continue;
        }
        let url;
        try {
            url = new URL(image);
        } catch {
            o1.push(`${page.slug}: og:image is not an absolute URL: ${image}`);
            continue;
        }
        if (url.protocol !== "http:" && url.protocol !== "https:") {
            o1.push(`${page.slug}: og:image protocol ${url.protocol}`);
            continue;
        }
        const pathname = decodeURIComponent(url.pathname);
        const file = path.join(DIST, pathname);
        if (
            !pathname.startsWith("/") ||
            !file.startsWith(DIST + path.sep) ||
            !existsSync(file) ||
            !statSync(file).isFile()
        ) {
            o1.push(`${page.slug}: og:image target missing in dist: ${pathname}`);
            continue;
        }

        const info = await imageInfo(file);
        const declaredWidth = Number(metaContent(html, "og:image:width"));
        const declaredHeight = Number(metaContent(html, "og:image:height"));
        const declaredType = metaContent(html, "og:image:type");
        if (!info.ok) {
            o2.push(`${page.slug}: unreadable image ${pathname}: ${info.reason}`);
        } else {
            const type = `image/${info.format}`;
            if (
                declaredWidth !== info.width ||
                declaredHeight !== info.height ||
                declaredType !== type
            ) {
                o2.push(
                    `${page.slug}: meta ${declaredWidth}×${declaredHeight} ${declaredType} vs file ${info.width}×${info.height} ${type}`,
                );
            }
        }

        const fallbackMatch = pathname.match(/^\/og\/([^/]+)\.png$/);
        if (fallbackMatch) {
            fallback.push({ page: page.slug, png: fallbackMatch[1] });
            const meta = pngMeta(file);
            if (!meta.ok) o3.push(`${page.slug}: ${meta.reason}`);
            else if (meta.width !== EXPECTED_WIDTH || meta.height !== EXPECTED_HEIGHT)
                o3.push(`${page.slug}: ${fallbackMatch[1]}.png ${meta.width}×${meta.height}`);
            // zh pages generate /og/<id>.png where id == page slug; a future en tree adds the -en suffix
            if (fallbackMatch[1] !== page.slug && fallbackMatch[1] !== `${page.slug}-en`)
                o3.push(`${page.slug}: fallback points to ${pathname}`);
        } else {
            covers.push(page.slug);
        }
    }

    record(
        "O1",
        "Article og:image is absolute and exists in dist",
        o1.length === 0,
        `pages=${pages.length} ok=${pages.length - o1.length}`,
        o1.slice(0, 10),
    );
    record(
        "O2",
        "og:image width/height/type match the real file",
        o2.length === 0,
        `checked ${pages.length} pages`,
        o2.slice(0, 10),
    );
    record(
        "O3",
        `Cover-less pages use own /og PNG ${EXPECTED_WIDTH}×${EXPECTED_HEIGHT}`,
        o3.length === 0,
        `fallback=${fallback.length} cover=${covers.length}`,
        o3.slice(0, 10),
    );

    const referenced = new Set(fallback.map((entry) => entry.png));
    const missing = fallback.filter((entry) => !existsSync(path.join(OG_DIR, `${entry.png}.png`)));
    const orphan = pngs.filter((slug) => !referenced.has(slug));
    const duplicated = fallback.length !== referenced.size;
    record(
        "O4",
        "dist/og PNG set == cover-less page set (missing / orphan)",
        missing.length === 0 && orphan.length === 0 && !duplicated,
        `png=${pngs.length} fallback_pages=${fallback.length}`,
        [
            ...missing.slice(0, 10).map((entry) => `${entry.page}: /og/${entry.png}.png missing`),
            ...orphan.slice(0, 10).map((slug) => `Orphan /og/${slug}.png`),
            ...(duplicated ? ["Two pages reference the same /og card"] : []),
        ],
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
 * Package source is TS; its relative imports use ESM `.js` specifiers (bundlers map them back to `.ts`),
 * which bare Node cannot resolve. Copy to `.astro/og-probe` and rewrite every relative specifier to its
 * `.ts` file, leaving source untouched (verify-i18n same method).
 */
function prepareProbeModule() {
    const srcDir = path.join(PKG_DIR, "src");
    const files = walkTs(srcDir).filter((file) => file.endsWith(".ts"));
    rmSync(PROBE_DIR, { recursive: true, force: true });
    mkdirSync(PROBE_DIR, { recursive: true });
    for (const file of files) {
        const text = readFileSync(file, "utf8").replace(
            /(from\s+|import\s*\(\s*)(["'])(\.\/[^"']+?)\2/g,
            (whole, lead, quote, specifier) => {
                const base = specifier.replace(/\.js$/, "");
                const resolved = /\.(ts|json)$/.test(base) ? base : `${base}.ts`;
                return `${lead}${quote}${resolved}${quote}`;
            },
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
    `RESULT PASS  og_pages ${pages.length} (cover ${covers.length} / fallback ${fallback.length}) · gates=${results.length}/${results.length}`,
);
process.exit(0);
