#!/usr/bin/env node
/**
 * 3:4 share poster (1200×1600) render variant test.
 *
 *   node --test test/poster.test.mjs
 *
 * Note: `package.json`'s `test` script still `node --test test/smoke.test.mjs` (this card forbids changing
 * package.json), so this case must run separately; `pnpm --filter ./packages/og-image test`
 * still only runs smoke (default OG golden baseline on that chain).
 *
 * Test subject is **release artifact** `dist/`, same as smoke. Image assertions require real fonts:
 * `DOGEARED_OG_FONT_DIR` → repo `.astro/fonts`, skip entire set if not found.
 *
 * Assertions in three layers:
 *  1. Dimensions/baseline: default branch still 1200×630, byte-identical to smoke golden sha256;
 *  2. Variant: `poster: true` is 1200×1600, strict 3:4;
 *  3. Pixel structure (sharp decode then scan rows/cols): footer within bottom padding, text not exceeding right padding,
 *  top padding clean, middle has flexGrow gap (indicates no block squeezed/clipped), tags pill row present.
 *
 * Also write poster.png / og-1200x630.png to `docs/_reviews/poster/`, and print
 * `POSTER_METRICS` (elapsed / RSS / bytes / sha256) for evidence.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(here, "..");
const repoRoot = path.resolve(pkgRoot, "..", "..");
const outDir = path.join(repoRoot, "docs", "_reviews", "poster");

const pkg = await import(path.join(pkgRoot, "dist", "index.js"));
const { default: sharp } = await import("sharp");

/* ───────────────────────── FIXED INPUT ───────────────────────── */

const SITE = {
    title: "Dogeared Fixture",
    author: "Fixture Author",
    url: "https://dogeared-fixture.test",
    description: "Consumer verification site identity.",
};
const THEME = { background: "#0d1117", foreground: "#f0f0f0", accent: "#d4a040" };

/** Input identical to smoke — proves default branch pixel baseline untouched by this refactor. */
const SMOKE_POST = {
    slug: "hello-dogeared",
    title: "Dogear test: OG image grown from a tarball",
    tags: ["fixture", "og-image"],
    pubDate: new Date("2026-11-06T00:00:00Z"),
    description:
        "This fixed summary verifies that satori layout and sharp rendering stay identical in a clean consumer.",
};

/** smoke's golden (`test/smoke.test.mjs`'s GOLDEN constant, same source; satori 0.64.3 re-baselined). */
const GOLDEN = {
    bytes: 60779,
    sha256: "81a46b84c576751fd0f7645271f5923eef99b2746fb8d64b99ee5304c9b759f3",
};

/**
 * Poster's **worst-case** input: title long enough to require truncation (38-character budget), summary long enough to require truncation
 * (220-character budget ≈ 7 lines), tags numerous enough to require wrapping. Layout is valid only if all fit.
 */
const LONG_POST = {
    slug: "poster-worst-case",
    title: "Dogear poster: compressing a long article onto a 3:4 sheet, from build-time Satori rendering to QR-code sharing tradeoffs and pixel budget review",
    tags: ["Engineering", "Astro", "AI-Pair", "Systems", "Longform", "Satori"],
    pubDate: new Date("2026-11-09T00:00:00Z"),
    description:
        "A portrait poster must fit a title, a summary, tags and the site mark onto a 3:4 canvas at once, and the " +
        "browser should not bundle satori for that. So rendering stays at build time and the site only downloads the " +
        "finished PNG. This fixture deliberately pushes the title past truncation, the summary past truncation and " +
        "the tags past wrapping, proving the footer still sits inside its own bottom padding in the worst case, " +
        "with no text hitting an edge or overflowing the canvas; it also proves the default 1200x630 OG image did " +
        "not move a single pixel during this variant refactor.",
};

/* ───────────────────────── Fonts ───────────────────────── */

function resolveFonts() {
    const candidates = [
        process.env.DOGEARED_OG_FONT_DIR,
        path.join(repoRoot, ".astro", "fonts"),
    ].filter(Boolean);
    for (const dir of candidates) {
        const regular = path.join(dir, "NotoSansSC-Regular.otf");
        const bold = path.join(dir, "NotoSansSC-Bold.otf");
        if (existsSync(regular) && existsSync(bold)) return { regular, bold, dir };
    }
    return null;
}

const fonts = resolveFonts();
const needsFonts = fonts
    ? false
    : "No local fonts found (DOGEARED_OG_FONT_DIR or repo .astro/fonts); image assertions will be skipped";

const common = {
    posts: [SMOKE_POST, LONG_POST],
    site: SITE,
    theme: THEME,
    ...(fonts ? { fonts: { regular: fonts.regular, bold: fonts.bold } } : {}),
    fontCacheDir: path.join(pkgRoot, ".astro", "test-font-cache"),
};

const ogRoute = pkg.createOgImageRoute(common);
const ogExplicitRoute = pkg.createOgImageRoute({ ...common, poster: false });
const posterRoute = pkg.createOgImageRoute({ ...common, poster: true });

const render = async (route, slug) => {
    const res = await route({ params: { og: slug } });
    return { res, body: Buffer.from(await res.arrayBuffer()) };
};

/* ───────────────────────── 1. Package shape (no fonts required) ───────────────────────── */

test("exports: poster is an optional switch on options and adds no runtime export", () => {
    assert.deepEqual(
        Object.keys(pkg),
        ["createOgImageRoute"],
        "top-level exports must remain the factory only",
    );
    assert.equal(typeof pkg.createOgImageRoute, "function");
    // Poster uses options, not the second factory: proves "same template + toggle" instead of "second template set".
    assert.equal(pkg.createOgImageRoute.length, 1);
});

test("dist: satori/sharp appear only in the route module", () => {
    const distDir = path.join(pkgRoot, "dist");
    const files = readdirSync(distDir).filter((f) => f.endsWith(".js"));
    const importsOf = (needle) =>
        files.filter((f) => readFileSync(path.join(distDir, f), "utf8").includes(needle));
    assert.deepEqual(importsOf('from "satori"'), ["route.js"]);
    assert.deepEqual(importsOf('from "sharp"'), ["route.js"]);
});

/* ───────────────────────── 2. Dimensions and default baseline (fonts required) ───────────────────────── */

test(
    "default branch: 1200×630, byte-identical to the smoke golden",
    { skip: needsFonts },
    async () => {
        const { res, body } = await render(ogRoute, SMOKE_POST.slug);
        assert.equal(res.status, 200);
        assert.equal(res.headers.get("content-type"), "image/png");
        assert.equal(body.readUInt32BE(16), 1200, "width");
        assert.equal(body.readUInt32BE(20), 630, "height");
        assert.equal(body.length, GOLDEN.bytes, `byte count drift (${body.length})`);
        assert.equal(
            createHash("sha256").update(body).digest("hex"),
            GOLDEN.sha256,
            "default OG image is no longer byte-identical to the smoke golden",
        );
    },
);

test("poster:false is exactly equivalent to omitting poster", { skip: needsFonts }, async () => {
    const a = await render(ogRoute, LONG_POST.slug);
    const b = await render(ogExplicitRoute, LONG_POST.slug);
    const [ha, hb] = [a, b].map((r) => createHash("sha256").update(r.body).digest("hex"));
    assert.equal(ha, hb, "explicit poster:false must use the same render tree as the default");
});

test("poster:true: 1200×1600, exactly 3:4", { skip: needsFonts }, async () => {
    const { res, body } = await render(posterRoute, LONG_POST.slug);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "image/png");
    // PNG signature + IHDR
    assert.deepEqual(
        [...body.subarray(0, 8)],
        [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
        "PNG signature",
    );
    assert.equal(body.subarray(12, 16).toString("latin1"), "IHDR");
    const width = body.readUInt32BE(16);
    const height = body.readUInt32BE(20);
    assert.equal(width, 1200, "width");
    assert.equal(height, 1600, "height");
    assert.equal(width * 4, height * 3, "aspect ratio must be exactly 3:4");
});

/* ───────────────────────── 3. Pixel Structure (No Glyph Clipping / No Overflow) ───────────────────────── */

/** Layout constants (aligned with src/route.ts POSTER_LAYOUT; changing this triggers tests first). */
const P = { width: 1200, height: 1600, paddingX: 96, paddingBottom: 80, borderLeft: 6 };

test(
    "poster pixel structure: footer inside bottom whitespace, text inside right whitespace, tags row present",
    { skip: needsFonts },
    async () => {
        const { body } = await render(posterRoute, LONG_POST.slug);
        const { data, info } = await sharp(body)
            .removeAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true });
        assert.equal(info.width, 1200);
        assert.equal(info.height, 1600);
        assert.equal(info.channels, 3, "removeAlpha must leave three RGB channels");
        const { width, height } = info;
        const at = (x, y) => data[(y * width + x) * 3];
        const px = (x, y) => {
            const i = (y * width + x) * 3;
            return [data[i], data[i + 1], data[i + 2]];
        };

        // Background sampled from canvas top-left inset (avoids 6px left accent bar and top decorative circle).
        const bg = at(400, 10);
        const isInk = (x, y) => at(x, y) > bg + 45; // Glyph/accent colors far brighter than background; 7% decorative circle only +10.

        // (a) Clean bottom whitespace: last 30 rows must have no glyphs (footer pushed off canvas hits here first).
        let bottomInk = 0;
        for (let y = height - 30; y < height; y++) {
            for (let x = P.borderLeft; x < width; x++) if (isInk(x, y)) bottomInk++;
        }
        assert.equal(
            bottomInk,
            0,
            `${bottomInk} ink pixels in bottom whitespace: footer overflow or clipping`,
        );

        // (b) Clean right whitespace (y > 320 avoids top-right decorative circle): ink dots appear here first when text hits right edge.
        let rightInk = 0;
        for (let y = 320; y < height; y++) {
            for (let x = width - 30; x < width; x++) if (isInk(x, y)) rightInk++;
        }
        assert.equal(rightInk, 0, `${rightInk} ink pixels in right whitespace: content overflow`);

        // (c) Row/column ink profile: footer must land above bottom whitespace, and top must actually have drawn content.
        // Column range narrowed to x < width-130: bottom-right accent decorative dots are intentional (isomorphic with OG),
        // must not be treated as "text overflow", so they are pinned inside whitespace and assessed separately (see (a) and lastInkRow tolerance).
        const rowInk = new Array(height).fill(0);
        const colInk = new Array(width).fill(0);
        for (let y = 0; y < height; y++) {
            for (let x = P.borderLeft; x < width - 130; x++) {
                if (isInk(x, y)) {
                    rowInk[y]++;
                    colInk[x]++;
                }
            }
        }
        const firstInkRow = rowInk.findIndex((n) => n > 0);
        const lastInkRow = height - 1 - [...rowInk].reverse().findIndex((n) => n > 0);
        const lastInkCol = width - 1 - [...colInk].reverse().findIndex((n) => n > 0);

        assert.ok(
            firstInkRow >= 60,
            `insufficient top whitespace (first ink at row ${firstInkRow})`,
        );
        assert.ok(
            firstInkRow <= 130,
            `first ink at row ${firstInkRow}: top metadata or title moved upward unexpectedly`,
        );
        const footerBottom = height - P.paddingBottom;
        assert.ok(
            lastInkRow <= footerBottom + 2,
            `last ink at row ${lastInkRow} crosses footer bottom ${footerBottom}: footer overflow`,
        );
        assert.ok(
            lastInkRow >= footerBottom - 60,
            `last ink at row ${lastInkRow}: footer is not anchored to the bottom region (${footerBottom})`,
        );
        assert.ok(
            lastInkCol <= width - P.paddingX + 4,
            `last ink at column ${lastInkCol} crosses the right whitespace`,
        );

        // (d) Middle must have flexGrow gap: proves summary/tags not squeezed into overlap by footer.
        const bandStart = Math.round(height * 0.72);
        const bandEnd = footerBottom - 40;
        let best = 0;
        let run = 0;
        for (let y = bandStart; y < bandEnd; y++) {
            run = rowInk[y] === 0 ? run + 1 : 0;
            best = Math.max(best, run);
        }
        assert.ok(
            best >= 24,
            `no gap between summary and footer (longest blank run: ${best} rows)`,
        );

        // (e) Tags capsule row actually drawn: accent background (14%) horizontal color block, row >= 300 px to register.
        const chipRow = (y) => {
            let n = 0;
            for (let x = P.borderLeft; x < width; x++) {
                const [r, g, b] = px(x, y);
                if (r >= 35 && r - b >= 8) n++;
            }
            return n;
        };
        let chipRows = 0;
        let chipFirst = -1;
        for (let y = 0; y < footerBottom; y++) {
            if (chipRow(y) >= 300) {
                chipRows++;
                if (chipFirst < 0) chipFirst = y;
            }
        }
        assert.ok(chipRows >= 24, `tags pill row was not drawn (${chipRows} matching rows)`);
        assert.ok(
            chipFirst > height * 0.6,
            `tags row starts at ${chipFirst}: expected in the bottom track (>${Math.round(height * 0.6)})`,
        );
        assert.ok(
            chipFirst < lastInkRow - 40,
            `tags row (${chipFirst}) and footer (${lastInkRow}) overlap or are out of order`,
        );
    },
);

/* ───────────────────────── 4. Artifacts + Metrics ───────────────────────── */

test(
    "writes poster.png / og-1200x630.png and reports timing and memory",
    { skip: needsFonts },
    async () => {
        mkdirSync(outDir, { recursive: true });

        const measure = async (route) => {
            await render(route, LONG_POST.slug); // Warm-up: font loads once, second run is pure render cost.
            const rss0 = process.memoryUsage().rss;
            const t0 = performance.now();
            const { body } = await render(route, LONG_POST.slug);
            const ms = performance.now() - t0;
            const rss1 = process.memoryUsage().rss;
            return {
                ms: Math.round(ms),
                rssDeltaMB: Number(((rss1 - rss0) / 1048576).toFixed(1)),
                rssMB: Number((rss1 / 1048576).toFixed(1)),
                bytes: body.length,
                sha256: createHash("sha256").update(body).digest("hex").slice(0, 16),
                body,
            };
        };

        const og = await measure(ogRoute);
        const poster = await measure(posterRoute);

        writeFileSync(path.join(outDir, "poster.png"), poster.body);
        writeFileSync(path.join(outDir, "og-1200x630.png"), og.body);

        console.log(
            `POSTER_METRICS ${JSON.stringify({
                generatedAt: new Date().toISOString(),
                node: process.version,
                fixture: {
                    slug: LONG_POST.slug,
                    titleChars: LONG_POST.title.length,
                    descChars: LONG_POST.description.length,
                    tags: LONG_POST.tags.length,
                },
                og: {
                    size: "1200x630",
                    ms: og.ms,
                    rssDeltaMB: og.rssDeltaMB,
                    rssMB: og.rssMB,
                    bytes: og.bytes,
                    sha256_16: og.sha256,
                },
                poster: {
                    size: "1200x1600",
                    ms: poster.ms,
                    rssDeltaMB: poster.rssDeltaMB,
                    rssMB: poster.rssMB,
                    bytes: poster.bytes,
                    sha256_16: poster.sha256,
                },
            })}`,
        );

        assert.ok(og.bytes > 4096 && poster.bytes > 4096, "artifacts must not be empty images");
        assert.ok(poster.bytes > og.bytes, "a 1200×1600 PNG should be larger than 1200×630");
    },
);
