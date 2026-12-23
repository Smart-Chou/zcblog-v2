#!/usr/bin/env node
/**
 * Series frontmatter backfill (M5-13 · N-1b)
 *
 * `Smart-Chou/zcblog-articles` route therefore doesn't exist. This script per `series` editorial plan
 * adds `/series/` / `scripts/series/series-map.json` two keys to specified articles.
 * Add `series` / `seriesOrder` keys to specified posts.
 *
 * Four hard rules:
 *  2. **Idempotent**: an already written matching value is a `noop`; the second run must produce 0 changes (the script re-verifies).
 *  3. **Never overwrite**: existing `series`/`seriesOrder` mismatching plan → `conflict`,
 *  report only, do not modify, exit with 1 (human decides, don't let script decide post ownership).
 *  4. **Only touch frontmatter**: insert two lines; body, other keys, key order unchanged.
 *
 * Usage
 *   node scripts/series/backfill-series.mjs <content-directory>                 # dry-run
 *  node scripts/series/backfill-series.mjs <content-directory> --apply # write
 *  node scripts/series/backfill-series.mjs <directory> --map <map.json> # change plan
 *
 * Exit codes: 0 = all add/noop; 1 = conflict / missing / post-write re-verification not idempotent; 2 = usage error.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SERIES_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const args = process.argv.slice(2);
let mapPath = join(ROOT, "scripts/series/series-map.json");
const mapFlagIndex = args.indexOf("--map");
if (mapFlagIndex !== -1) {
    mapPath = resolve(args[mapFlagIndex + 1] ?? "");
}
const mapValueIndex = mapFlagIndex === -1 ? -1 : mapFlagIndex + 1;
const positional = args.filter((arg, index) => !arg.startsWith("--") && index !== mapValueIndex);
const flags = new Set(args.filter((arg) => arg.startsWith("--")));
const dirArg = positional[0];

if (!dirArg || flags.has("--help") || flags.has("-h")) {
    console.error(
        "Usage: node scripts/series/backfill-series.mjs <content-dir> [--apply] [--map <map.json>]",
    );
    process.exit(2);
}

const APPLY = flags.has("--apply");
const DIR = resolve(dirArg);

/* ───────────────────────── Plan validation ───────────────────────── */

const map = JSON.parse(readFileSync(mapPath, "utf8"));
const plan = new Map(); // fileBase → { slug, order, series }

for (const entry of map.series ?? []) {
    const slug = String(entry.slug ?? "");
    if (!SERIES_SLUG_RE.test(slug)) {
        console.error(`✗ Invalid series slug in plan (must be ASCII lowercase kebab):${slug}`);
        process.exit(2);
    }
    for (const [article, order] of Object.entries(entry.articles ?? {})) {
        if (!Number.isInteger(order) || order < 0 || order > 999) {
            console.error(
                `✗ ${slug}/${article}: seriesOrder must be an integer 0–999, got ${order}`,
            );
            process.exit(2);
        }
        if (plan.has(article)) {
            console.error(
                `✗ ${article} appears twice in plan (${plan.get(article).slug} / ${slug})——` +
                    "A post can belong to only one series, fix the plan first",
            );
            process.exit(2);
        }
        plan.set(article, { slug, order });
    }
}

/* ───────────────────────── frontmatter read/write ───────────────────────── */

/** Same split as scripts/normalize-frontmatter.mjs: head up to the line before the closing delimiter, rest from "\n---" */
function splitFrontmatter(text) {
    if (!text.startsWith("---")) return null;
    const end = text.indexOf("\n---", 3);
    if (end === -1) return null;
    return { head: text.slice(0, end), rest: text.slice(end) };
}

/** Get the raw value of a top-level key in head (single-line `key: value` only; sufficient and won't corrupt body) */
function readKey(lines, key) {
    const pattern = new RegExp(`^${key}:\\s*(.*)$`);
    for (const line of lines) {
        const match = line.match(pattern);
        if (match) return match[1].trim().replace(/^["']|["']$/g, "");
    }
    return null;
}

/** Insert after `upDate:` (or after `pubDate:` if missing, else at head end), preserving the familiar key order */
function insertKeys(lines, slug, order) {
    const added = [`series: ${slug}`, `seriesOrder: ${order}`];
    for (const anchor of ["upDate", "pubDate"]) {
        const index = lines.findIndex((line) => new RegExp(`^${anchor}:`).test(line));
        if (index !== -1) {
            lines.splice(index + 1, 0, ...added);
            return lines;
        }
    }
    lines.push(...added);
    return lines;
}

function planFile(article) {
    const target = plan.get(article);
    const candidates = [`${article}.md`, `${article}.mdx`];
    const file = candidates.map((name) => join(DIR, name)).find((path) => existsSync(path));
    if (!file) return { article, status: "missing", target };

    const raw = readFileSync(file, "utf8");
    const parts = splitFrontmatter(raw);
    if (!parts) return { article, file, status: "no-frontmatter", target };

    const lines = parts.head.split("\n");
    const currentSeries = readKey(lines, "series");
    const currentOrder = readKey(lines, "seriesOrder");

    // Already written: same value = noop; different = conflict (never overwrite)
    if (currentSeries !== null || currentOrder !== null) {
        const same =
            currentSeries === target.slug &&
            (currentOrder === null ? false : String(target.order) === String(Number(currentOrder)));
        return {
            article,
            file,
            status: same ? "noop" : "conflict",
            target,
            current: { series: currentSeries, seriesOrder: currentOrder },
        };
    }

    const nextHead = insertKeys(lines, target.slug, target.order).join("\n");
    const next = nextHead + parts.rest;
    return { article, file, status: "add", target, next, raw };
}

/* ───────────────────────── execution ───────────────────────── */

const results = [...plan.keys()].sort().map(planFile);

const width = Math.max(...results.map((row) => row.article.length), 8);
console.log(`▶ Series backfill ${APPLY ? "APPLY (writes files)" : "DRY-RUN (no writes)"} · ${DIR}`);
console.log(`  Plan:${mapPath}`);
for (const row of results) {
    const detail =
        row.status === "add"
            ? `series=${row.target.slug} seriesOrder=${row.target.order}`
            : row.status === "conflict"
              ? `Existing series=${row.current.series ?? "∅"} seriesOrder=${row.current.seriesOrder ?? "∅"} ≠ plan ${row.target.slug}/${row.target.order}`
              : row.status === "noop"
                ? "Already matches plan value"
                : "File not found in content directory";
    console.log(`  ${row.article.padEnd(width)}  ${row.status.padEnd(7)}  ${detail}`);
}

const count = (status) => results.filter((row) => row.status === status).length;
const summary = `add=${count("add")} noop=${count("noop")} conflict=${count("conflict")} missing=${count("missing")}`;
console.log(`  Summary:${summary}`);

let failed = count("conflict") > 0 || count("missing") > 0;

if (APPLY) {
    for (const row of results) {
        if (row.status !== "add") continue;
        writeFileSync(row.file, row.next);
        // Idempotence self-proof: re-compute immediately after write; must become noop (otherwise insert position/value logic is wrong)
        const again = planFile(row.article);
        if (again.status !== "noop") {
            console.error(
                `✗ Idempotency check failed:${row.article} Second computation yields ${again.status}`,
            );
            failed = true;
        }
    }
    // Second full dry-run: expect 0 add
    const rerun = [...plan.keys()].sort().map(planFile);
    const stillAdd = rerun.filter((row) => row.status === "add").length;
    console.log(`  Idempotency recheck: second dry-run add=${stillAdd}(must be 0)`);
    if (stillAdd !== 0) failed = true;
}

if (failed) {
    console.error(
        "✗ Conflicts / missing / idempotency failures present, resolve manually then rerun",
    );
    process.exit(1);
}
console.log("✅ Done");
