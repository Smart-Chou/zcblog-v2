#!/usr/bin/env node
/**
 * In-package smoke test: keep the consumer-side direct-call assertions inside the package.
 *
 *   pnpm --filter ./packages/og-image test
 *
 * Subject is the **release artifact** (`dist/` build output), not `src/` — so tests and consumers see identical code.
 * Image assertions need real font files: search order `DOGEARED_OG_FONT_DIR` → repo `.astro/fonts`,
 * if missing, SKIP entire suite (clean CI checkout has no font cache; must not redden release pipeline), and log reason in output.
 *
 * Fixed input + fixed font produce a PNG byte-identical to consumer verification (sha256 hard-coded in GOLDEN).
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(here, "..");
const distEntry = path.join(pkgRoot, "dist", "index.js");

const pkg = await import(distEntry);
const pkgJson = JSON.parse(readFileSync(path.join(pkgRoot, "package.json"), "utf8"));

/* ───────────────────────── Fixed Input (Identical to Consumer Fixture) ───────────────────────── */

const POST = {
    slug: "hello-dogeared",
    title: "Dogear test: OG image grown from a tarball",
    tags: ["fixture", "og-image"],
    pubDate: new Date("2026-11-06T00:00:00Z"),
    description:
        "This fixed summary verifies that satori layout and sharp rendering stay identical in a clean consumer.",
};
const SITE = {
    title: "Dogeared Fixture",
    author: "Fixture Author",
    url: "https://dogeared-fixture.test",
    description: "Consumer verification site identity.",
};
const THEME = { background: "#0d1117", foreground: "#f0f0f0", accent: "#d4a040" };

/**
 * Fixed-input PNG: byte count + sha256. Layout/font/dependency version changes alter it; when switching satori
 * versions, render under both via `DOGEARED_OG_FONT_DIR=<repo .astro/fonts> node --test` and compare advance widths/positions to confirm glyph drift, not layout collapse.
 */
const GOLDEN = {
    bytes: 60779,
    sha256: "81a46b84c576751fd0f7645271f5923eef99b2746fb8d64b99ee5304c9b759f3",
};

/**
 * Font source: explicit env → repo `.astro/fonts` (build cache, not committed). Return null = skip image assertions.
 */
function resolveFonts() {
    const candidates = [
        process.env.DOGEARED_OG_FONT_DIR,
        path.resolve(pkgRoot, "..", "..", ".astro", "fonts"),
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

const route = pkg.createOgImageRoute({
    posts: [POST],
    site: SITE,
    theme: THEME,
    ...(fonts ? { fonts: { regular: fonts.regular, bold: fonts.bold } } : {}),
    fontCacheDir: path.join(os.tmpdir(), "dogeared-og-image-test-fonts"),
});

/* ───────────────────────── 1. Release Artifact Shape ───────────────────────── */

test("exports: package self-reference resolves to dist, not src", () => {
    const resolved = import.meta.resolve(pkgJson.name);
    assert.ok(
        resolved.endsWith("/dist/index.js"),
        `exports["."] must point to dist/index.js, got ${resolved}`,
    );
});

test("exports: only the runtime function createOgImageRoute is exposed", () => {
    assert.equal(typeof pkg.createOgImageRoute, "function");
    assert.deepEqual(Object.keys(pkg), ["createOgImageRoute"]);
});

test("exports: main / types point to existing dist files", () => {
    assert.equal(pkgJson.main, "./dist/index.js");
    assert.equal(pkgJson.types, "./dist/index.d.ts");
    assert.ok(existsSync(path.join(pkgRoot, pkgJson.main)));
    assert.ok(existsSync(path.join(pkgRoot, pkgJson.types)));
    assert.equal(
        "module" in pkgJson,
        false,
        "module field is removed because it misleads modern resolvers",
    );
});

test("factory: returns a callable APIRoute", () => {
    assert.equal(typeof route, "function");
});

/* ───────────────────────── 2. Missing Required Fields → Throw Immediately (No Font Needed) ───────────────────────── */

test("factory: missing required fields throw and list the missing keys", () => {
    assert.throws(
        () => pkg.createOgImageRoute({ posts: [], site: { title: "t" }, theme: {} }),
        (error) => {
            assert.match(error.message, /site\.url/);
            assert.match(error.message, /theme\.accent/);
            return true;
        },
    );
});

/* ───────────────────────── 3. Unknown slug → 404 (returned before loading font)───────────────────────── */

test("route: unknown slug returns plain-text 404 without throwing", async () => {
    const res = await route({ params: { og: "nope" } });
    assert.equal(res.status, 404);
    assert.match(res.headers.get("content-type") ?? "", /text\/plain/);
    assert.match(await res.text(), /unknown post slug/);
});

/* ───────────────────────── 4. Image output (requires font)───────────────────────── */

test(
    "route: 1200x630 PNG is byte-identical to the fixed-input golden",
    { skip: needsFonts },
    async () => {
        const res = await route({ params: { og: POST.slug } });
        assert.equal(res.status, 200);
        assert.equal(res.headers.get("content-type"), "image/png");
        assert.match(res.headers.get("cache-control") ?? "", /immutable/);

        const body = Buffer.from(await res.arrayBuffer());
        // PNG signature + IHDR dimensions (no third-party image library)
        assert.deepEqual(
            [...body.subarray(0, 8)],
            [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
            "PNG signature",
        );
        assert.equal(body.subarray(12, 16).toString("latin1"), "IHDR", "first chunk must be IHDR");
        assert.equal(body.readUInt32BE(16), 1200, "width");
        assert.equal(body.readUInt32BE(20), 630, "height");
        assert.equal(body.length, GOLDEN.bytes, `byte count differs from golden (${body.length})`);
        assert.equal(
            createHash("sha256").update(body).digest("hex"),
            GOLDEN.sha256,
            "PNG is no longer byte-identical to the fixed-input golden (layout, font, or dependency drift)",
        );
    },
);

test("route: array-shaped rest params resolve the same way", { skip: needsFonts }, async () => {
    const res = await route({ params: { og: [POST.slug] } });
    assert.equal(res.status, 200);
});

/* ───────────────────────── 5. Dependency direction (package does not read site)───────────────────────── */

test("package: runtime depends only on satori/sharp, with astro as an optional peer", () => {
    assert.deepEqual(Object.keys(pkgJson.dependencies), ["satori", "sharp"]);
    assert.deepEqual(Object.keys(pkgJson.peerDependencies), ["astro"]);
    assert.equal(pkgJson.peerDependenciesMeta?.astro?.optional, true);
});

test("package: engines covers the current Node version without EBADENGINE", () => {
    assert.equal(pkgJson.engines.node, ">=22");
    const major = Number(process.versions.node.split(".")[0]);
    assert.ok(major >= 22, `current Node ${process.versions.node}`);
});
