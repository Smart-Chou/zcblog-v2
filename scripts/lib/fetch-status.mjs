/**
 * fetch-status.mjs
 * Fetch scripts → **minimum reporting channel** for freshness report.
 *
 * Why needed: `fetch-*.mjs` in cases of "missing env var / upstream failure / empty parse" all are
 * `process.exit(0)`, so CI always green, no one knows data not updated. Here we append reasons for "skip", "no new content"
 * and "failure" to a JSONL status log (no exit code change), by
 * `scripts/report-data-freshness.mjs` summarizes into human-readable.
 *
 * Conventions:
 *  - Log path: `$FETCH_STATUS_FILE`, default `.cache/data-fetch-status.jsonl`
 *  - Only write log, do not change exit code (skip/no new content/failure still exit 0, build not blocked)
 *  - Always sync write: call site immediately followed by `process.exit(0)`, async write buffers may be lost
 *  - cwd must be repo root (fetch scripts all use relative paths to write src/data/*.json)
 */

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export const STATUS_FILE = process.env.FETCH_STATUS_FILE || ".cache/data-fetch-status.jsonl";

/** Current script name (fetch-douban.mjs), only used in report to indicate who reported */
function currentScript() {
    const arg = process.argv[1] ?? "";
    return arg.split(/[\\/]/).pop() || "unknown";
}

function record(status, output, reason, extra = {}) {
    const entry = {
        ts: new Date().toISOString(),
        status,
        output,
        reason,
        script: currentScript(),
        pid: process.pid,
        ...extra,
    };
    try {
        mkdirSync(dirname(STATUS_FILE), { recursive: true });
        appendFileSync(STATUS_FILE, JSON.stringify(entry) + "\n", "utf-8");
    } catch {
        /* Reporting failure does not affect fetching itself */
    }
    return entry;
}

/**
 * In CI, additionally emit a GitHub annotation so "skip" appears in Actions summary,
 * instead of buried in thousands of log lines. Local runs do not output, to avoid polluting terminal.
 */
function annotate(level, output, message) {
    if (process.env.GITHUB_ACTIONS !== "true") return;
    const command = level === "failed" ? "warning" : "notice";
    const title =
        level === "empty"
            ? "Data fetch: no new content"
            : level === "failed"
              ? "Data fetch failed"
              : "Data fetch skipped";
    console.log(`::${command} title=${title} (${output})::${message}`);
}

/**
 * Record "successful refresh". No extra print needed — call site already has a ✅ log line.
 * @param {string} output Artifact path, e.g., "src/data/douban.json"
 * @param {string} [detail] Human-readable stats, e.g., "books:10 movies:20 music:3"
 */
export function okFetch(output, detail = "") {
    return record("ok", output, detail, { detail });
}

/**
 * Record "skip": missing config/input, belongs to **expected silent skip**, not a failure.
 * Print ⚠ log then immediately `process.exit(0)` (preserve original behavior).
 * @param {string} output Artifact path (report uses it to align with file)
 * @param {string} reason Human-readable reason, e.g., "DOUBAN_USER_ID env var not set"
 */
export function skipFetch(output, reason) {
    console.warn(`⚠ [fetch:skip] ${reason}(skipping fetch, retaining old data: ${output})`);
    record("skipped", output, reason);
    annotate("skipped", output, reason);
    process.exit(0);
}

/**
 * Record "failure": config complete but fetch/parse failed (upstream down, field renamed, rate limited, RSS 404).
 * Recorded separately from skip because the two require completely different fixes. **No exit**; the caller decides what happens next.
 * @param {string} output artifact path
 * @param {string} reason human-readable reason, e.g. "RSS fetch failed: HTTP 404"
 */
export function failFetch(output, reason) {
    console.warn(`⚠ [fetch:fail] ${reason}(not updated ${output}, retaining old data)`);
    record("failed", output, reason);
    annotate("failed", output, reason);
}

/**
 * Record "no new content": upstream returned normally but with 0 entries; this is an **expected empty result**, not a failure.
 * **No exit**; the caller decides what happens next.
 * @param {string} output artifact path
 * @param {string} reason human-readable reason, e.g. "RSS returned 0 entries (upstream has no new content)"
 */
export function emptyFetch(output, reason) {
    console.warn(`⏭ [fetch:empty] ${reason}(not updated ${output}, retaining old data)`);
    record("empty", output, reason);
    annotate("empty", output, reason);
}
