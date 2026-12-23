#!/usr/bin/env node
/**
 * verify-icon-sprite.mjs — icon sprite & manifest drift gate (M5-10 / N-3)
 *
 * Background: icon graphics moved from per-page HTML to build-time generated `public/icons.svg`,
 * `DynamicIcon` only outputs `<use href="/icons.svg?v=<hash>#id">`. Thus there are two places
 * (SPRITE_VERSION / ICON_VIEWBOXES / ICON_INLINE_ONLY). Forgot to run `src/components/Icons/sprite.ts` after changing icon refs,
 * symptom: "missing icons in prod" or "cache not invalidated", build passes silently.
 * `node scripts/generate-icons.js`, symptoms are "missing images in production" or "cache not invalidating", and the build does not error.
 *
 * Criterion
 *  S1 public/icons.svg exists, and its content is `<svg>` root + several `<g id="...">`
 *  S3 every icon in manifest (non inlineOnly) has same-named icons.svg in sprite
 *  S4 every `<g id>` in sprite resolvable in manifest (orphan = stale manifest)
 *  S5 manifest ids unique, no ':' (`<g id>` fragment semantics easy to trip)
 *  S5 manifest id unique, no ':' (`<use href="#a:b">` fragment semantics are easy to trip over)
 *  S6 icons in ICON_INLINE_ONLY are not in the sprite (they must use inline fallback)
 *  S7 _headers has `/icons.svg` immutable rule
 *
 * Usage: node scripts/gates/verify-icon-sprite.mjs [--json]
 * Parse manifest
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SPRITE = path.join(ROOT, "public/icons.svg");
const MANIFEST = path.join(ROOT, "src/components/Icons/sprite.ts");
const HEADERS = path.join(ROOT, "public/_headers");

const checks = [];
const add = (id, ok, detail) => checks.push({ id, ok, detail });

/* S1 */
const sprite = existsSync(SPRITE) ? readFileSync(SPRITE, "utf-8") : "";
add(
    "S1 sprite file exists",
    sprite.trim().length > 0,
    `${path.relative(ROOT, SPRITE)} ${sprite.length} B`,
);
const gIds = [...sprite.matchAll(/<g id="([^"]+)"/g)].map((m) => m[1]);
add(
    "S1 sprite is SVG root + <g id> list",
    /^<svg[\s>]/.test(sprite) && gIds.length > 0,
    `${gIds.length} <g> items`,
);

/* S2 */
const manifestSrc = existsSync(MANIFEST) ? readFileSync(MANIFEST, "utf-8") : "";
const version = (manifestSrc.match(/SPRITE_VERSION\s*=\s*"([^"]+)"/) ?? [])[1] ?? "";
const actual = createHash("sha256").update(sprite).digest("hex").slice(0, 8);
add(
    "S2 SPRITE_VERSION = sprite content hash",
    version === actual,
    `manifest=${version || "missing"} actual=${actual}`,
);

/* S8 — source-referenced icons must exist in manifest */
const manifestBlock = (manifestSrc.match(/ICON_VIEWBOXES[^{]*\{([\s\S]*?)\n\};/) ?? [])[1] ?? "";
const manifestIds = [...manifestBlock.matchAll(/"([^"]+)":\s*"([^"]+)"/g)].map((m) => ({
    name: m[1],
    viewBox: m[2],
}));
const inlineBlock = (manifestSrc.match(/ICON_INLINE_ONLY[^[]*\[([\s\S]*?)\];/) ?? [])[1] ?? "";
const inlineOnly = [...inlineBlock.matchAll(/"([^"]+)"/g)].map((m) => m[1]);

/* S3 */
const spriteSet = new Set(gIds);
const sid = (name) => name.replace(/[:/]/g, "-");
const missing = manifestIds.filter(
    (m) => !inlineOnly.includes(m.name) && !spriteSet.has(sid(m.name)),
);
add(
    "S3 manifest icons all in sprite",
    missing.length === 0,
    missing.map((m) => m.name).join(", ") || "All hit",
);

/* S4 */
const known = new Set(manifestIds.map((m) => sid(m.name)));
const orphans = gIds.filter((id) => !known.has(id));
add("S4 sprite has no orphan <g>", orphans.length === 0, orphans.join(", ") || "none");

/* S5 */
const dupes = gIds.filter((id, i) => gIds.indexOf(id) !== i);
add(
    "S5 id unique and no ':'",
    dupes.length === 0 && !gIds.some((id) => id.includes(":")),
    dupes.join(", ") || "OK",
);

/* S6 */
const wronglyInSprite = inlineOnly.filter((name) => spriteSet.has(sid(name)));
add(
    "S6 inlineOnly icons not in sprite",
    wronglyInSprite.length === 0,
    `inlineOnly=[${inlineOnly.join(", ")}]`,
);

/* S7 */
const headers = existsSync(HEADERS) ? readFileSync(HEADERS, "utf-8") : "";
const headerOk = /^\/icons\.svg\n\s+Cache-Control:.*immutable/m.test(headers);
add("S7 _headers has /icons.svg immutable", headerOk, headerOk ? "Hits" : "Missing rule");

/* Why needed: S3 only checks "manifest → sprite", S4 only checks "sprite → manifest".
 *
 * Both sides are generated artifacts, so "source uses icon name not in manifest" slips through:
 * Both sides are generated artifacts, so "source code used an icon name not in the manifest" passes through the entire net:
 * `icon-markup.ts:52` encounters unknown name and directly `return ""`, page silently misses an icon,
 * Build, gate, e2e all green. `tabler:category` thus misses an entire section on the skills page.
 *
 * Both reference forms must be scanned (measured 105 / 26 occurrences respectively):
 *  - data: `<Icon name="tabler:category" />`
 *  - Data: `icon: "mingcute:code-line"`
 */
const SRC_DIR = path.join(ROOT, "src");
const walk = (dir, out = []) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full, out);
        else if (/\.(astro|ts|tsx|js|mjs)$/.test(entry.name)) out.push(full);
    }
    return out;
};
const referenced = new Set();
for (const file of walk(SRC_DIR)) {
    // The manifest itself does not count as a "reference": it is the object being queried
    if (
        file.endsWith(path.join("Icons", "index.ts")) ||
        file.endsWith(path.join("Icons", "sprite.ts"))
    ) {
        continue;
    }
    const text = readFileSync(file, "utf-8");
    for (const m of text.matchAll(/<Icon\b[^>]*\bname="([^"]+)"/g)) referenced.add(m[1]);
    for (const m of text.matchAll(/\bicon:\s*"([^"]+)"/g)) referenced.add(m[1]);
}
// Only recognizes `collection:name` shape, excludes favicon.svg / code and other non-icon strings
const iconish = [...referenced].filter((n) => /^[a-z-]+:[a-z0-9-]+$/.test(n));
const notInManifest = iconish.filter(
    (n) => !manifestIds.some((m) => m.name === n) && !inlineOnly.includes(n),
);
add(
    "S8 source-referenced icons all in manifest",
    notInManifest.length === 0,
    notInManifest.length === 0
        ? `references ${iconish.length} total, all hit`
        : `Unregistered:${notInManifest.join(", ")}`,
);

/* Report */
const json = process.argv.includes("--json");
let failed = 0;
for (const c of checks) {
    if (!c.ok) failed++;
    console.log(`${c.ok ? "PASS" : "FAIL"} ${c.id} — ${c.detail}`);
}
if (json) {
    console.log(JSON.stringify({ checks, failed }, null, 2));
}
console.log(`\n${checks.length - failed}/${checks.length} PASS${failed ? " ❌" : " ✅"}`);
process.exitCode = failed === 0 ? 0 : 1;
