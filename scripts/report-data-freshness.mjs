#!/usr/bin/env node
/**
 * report-data-freshness.mjs
 * Build-time data freshness report — **visibility only, never blocks build**.
 *
 * Background: `src/data/*.json` pulled at build time by a bunch of fetch scripts from external sources. Those scripts
 * Missing env vars, upstream down, field renamed, rate-limited, RSS 404 — all take the same silent path
 * (`process.exit(0)`), so CI stays green while production may serve months-old stale data.
 * This script surfaces "which file is how stale and why it didn't update this run".
 *
 * Judgment Criteria:
 *  - Time baseline **prefers git commit time** (`git log -1 --format=%ct`). Using mtime lies: CI checkout refreshes
 * Deceptive: every CI checkout refreshes mtime of all files to "just now", which is exactly why
 * old data can hide long-term. Fall back to mtime only when git record (new files not yet checked in) is absent.
 *  - Thresholds: ≤7 days OK; 8–30 days WARN; >30 days STALE.
 *  (`scripts/lib/fetch-status.mjs`), distinguishing "skipped (missing config)", "no new content (upstream returned
 *  (`.cache/data-fetch-status.jsonl`), distinguish "skipped (missing config)" from "no new content (upstream returned
 *  No logs (local run) degrades to inferring missing config from env vars.
 *  no logs (local run) degrade to inferring missing config from env vars.
 *
 * Usage:
 *  node scripts/report-data-freshness.mjs # Human-readable table + CI step summary
 *  node scripts/report-data-freshness.mjs --json # Machine-readable (for future gate)
 *   node scripts/report-data-freshness.mjs --dir src/data --status-file .cache/x.jsonl
 *
 * Exit code is always 0 (even on its own errors): visibility tool, not a gate. Whether to escalate to blocking is up to the PO.
 */

import { execFile } from "node:child_process";
import { appendFile, readFile, readdir, stat } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

// ── Tiered Thresholds (days) ──
const OK_MAX_DAYS = 7;
const WARN_MAX_DAYS = 30;

// ── CLI ──
const argv = process.argv.slice(2);
const argOf = (flag, fallback) => {
    const i = argv.indexOf(flag);
    return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};
const AS_JSON = argv.includes("--json");
const DATA_DIR = argOf("--dir", process.env.FRESHNESS_DATA_DIR || "src/data");
const STATUS_FILE = argOf(
    "--status-file",
    process.env.FETCH_STATUS_FILE || ".cache/data-fetch-status.jsonl",
);

/**
 * Used to say "skipped because X not configured" even without fetch logs.
 * If script/var names drift, runtime does a source diff and prints drift (no silent staleness).
 * // If scripts/variable names change, a source code comparison is performed at runtime to report any discrepancies (no silent failures).
 */
const PRODUCERS = [
    {
        output: "douban.json",
        script: "scripts/fetch-douban.mjs",
        requires: ["DOUBAN_USER_ID"],
    },
    {
        output: "bangumi.json",
        script: "scripts/fetch-bangumi.mjs",
        requires: ["BANGUMI_USER_ID"],
    },
    {
        output: "talks.json",
        script: "scripts/fetch-talks.mjs",
        requires: ["BLINKO_API_URL", "BLINKO_API_TOKEN"],
    },
    {
        output: "friends-articles.json",
        script: "scripts/fetch-friends.mjs",
        requires: [],
        optional: ["FOREVERBLOG_RSS_URL"],
    },
    {
        output: "popular.json",
        script: "scripts/fetch-popular.mjs",
        requires: ["UMAMI_API_URL", "UMAMI_WEBSITE_ID", "UMAMI_USERNAME", "UMAMI_PASSWORD"],
    },
    {
        output: "site-stats.json",
        script: "scripts/fetch-site-stats.mjs",
        requires: ["UMAMI_API_URL", "UMAMI_WEBSITE_ID", "UMAMI_SHARE_SLUG"],
    },
    { output: "friends.json", static: true, note: "friend links (manual maintenance)" },
    { output: "albums.json", static: true, note: "gallery (manual / external pipeline generated)" },
    { output: "donators.json", static: true, note: "donor list (manual maintenance)" },
    { output: "typewriter.json", static: true, note: "typewriter copy (manual maintenance)" },
];

const PRODUCER_BY_OUTPUT = new Map(PRODUCERS.map((p) => [p.output, p]));

// ── Utilities ──

const DAY_MS = 86_400_000;

function pad(text, width) {
    const s = String(text);
    const w = displayWidth(s);
    return w >= width ? s : s + " ".repeat(width - w);
}

/** Days → "168.3 days" / "5.2 hours" (<1 day uses hours, avoids screen full of 0.x days) */
function displayWidth(text) {
    let width = 0;
    for (const ch of String(text)) {
        const cp = ch.codePointAt(0);
        const wide =
            (cp >= 0x1100 && cp <= 0x115f) ||
            (cp >= 0x2e80 && cp <= 0xa4cf) ||
            (cp >= 0xac00 && cp <= 0xd7a3) ||
            (cp >= 0xf900 && cp <= 0xfaff) ||
            (cp >= 0xfe30 && cp <= 0xfe6f) ||
            (cp >= 0xff00 && cp <= 0xff60) ||
            (cp >= 0xffe0 && cp <= 0xffe6) ||
            (cp >= 0x1f300 && cp <= 0x1f9ff);
        width += wide ? 2 : 1;
    }
    return width;
}

function fmtStamp(ms) {
    const d = new Date(ms);
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Days → "168.3 days" / "5.2 hours" (use hours when <1 day to avoid walls of 0.x days) */
function fmtSpan(ms) {
    const days = ms / DAY_MS;
    if (!Number.isFinite(days)) return "Unknown";
    if (days < 1) return `${(days * 24).toFixed(1)} hours`;
    return `${days.toFixed(1)} days`;
}

function gradeOf(ms) {
    const days = ms / DAY_MS;
    if (!Number.isFinite(days) || days < 0) return "STALE";
    if (days <= OK_MAX_DAYS) return "OK";
    if (days <= WARN_MAX_DAYS) return "WARN";
    return "STALE";
}

function truncate(text, max) {
    const s = String(text ?? "");
    return s.length <= max ? s : `${s.slice(0, max - 1)}…`;
}

/** `|` cannot appear directly in markdown tables */
const mdCell = (text) =>
    String(text ?? "")
        .replace(/\|/g, "\\|")
        .replace(/\n/g, " ");

// ── Scan ──

/** Recursively collect.json; skip i18n/ (that's dictionary, not fetched data) */
async function listJsonFiles(root) {
    const files = [];
    async function walk(dir) {
        let entries;
        try {
            entries = await readdir(dir, { withFileTypes: true });
        } catch {
            return;
        }
        entries.sort((a, b) => a.name.localeCompare(b.name));
        for (const entry of entries) {
            if (entry.isDirectory()) {
                if (entry.name === "i18n") continue;
                await walk(join(dir, entry.name));
            } else if (entry.isFile() && entry.name.endsWith(".json")) {
                files.push(join(dir, entry.name));
            }
        }
    }
    await walk(root);
    return files;
}

/** Last commit time of the file (ms); null if not tracked / not git repo returns */
async function gitLastCommitMs(file) {
    try {
        const { stdout } = await run("git", ["log", "-1", "--format=%ct", "--", file], {
            cwd: process.cwd(),
        });
        const seconds = Number(stdout.trim());
        return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : null;
    } catch {
        return null;
    }
}

/** Bad lines ignored; logs must not affect report */
async function readStatusRecords(file) {
    const latest = new Map();
    let raw;
    try {
        raw = await readFile(file, "utf-8");
    } catch {
        return latest;
    }
    for (const line of raw.split("\n")) {
        if (!line.trim()) continue;
        let rec;
        try {
            rec = JSON.parse(line);
        } catch {
            continue; // Ignore bad lines; logs must not affect the report
        }
        if (!rec?.output || !rec?.status) continue;
        const key = basename(rec.output);
        const prev = latest.get(key);
        const ts = Date.parse(rec.ts) || 0;
        if (!prev || ts >= (Date.parse(prev.ts) || 0)) latest.set(key, rec);
    }
    return latest;
}

/** Files actually modified in the workspace (use git to determine: checkout also refreshes mtime, so mtime cannot be relied on) */
async function gitDirtyFiles(root) {
    try {
        const { stdout } = await run(
            "git",
            ["status", "--porcelain", "--untracked-files=no", "--", root],
            {
                cwd: process.cwd(),
            },
        );
        return new Set(
            stdout
                .split("\n")
                .map((line) => line.slice(3).trim().replace(/^"|"$/g, ""))
                .filter(Boolean)
                .map((p) => basename(p)),
        );
    } catch {
        return new Set();
    }
}

/** ── Main flow ── */
async function checkProducerDrift() {
    const warnings = [];
    for (const p of PRODUCERS) {
        if (!p.script) continue;
        let source;
        try {
            source = await readFile(p.script, "utf-8");
        } catch {
            warnings.push(
                `${p.script} does not exist (listed in manifest as ${p.output} producer)`,
            );
            continue;
        }
        if (!source.includes(p.output)) {
            warnings.push(`${p.script} output name not found in source ${p.output}`);
        }
        for (const key of p.requires ?? []) {
            if (!source.includes(key)) {
                warnings.push(`${p.script} env var not found in source ${key}`);
            }
        }
    }
    return warnings;
}

// ── Main flow ──

const now = Date.now();
const rows = [];
const missingEnvNotes = [];

const statusRecords = await readStatusRecords(STATUS_FILE);
const files = await listJsonFiles(DATA_DIR);
const dirtyFiles = await gitDirtyFiles(DATA_DIR);

for (const file of files) {
    const name = basename(file);
    const info = await stat(file);
    const gitMs = await gitLastCommitMs(file);
    const mtimeMs = info.mtimeMs;

    // Fetch status is independent dimension: git prioritized observed "all tiers OK but 3 fetches failing" —
    const touchedMs = gitMs ?? mtimeMs;
    const timeSource = gitMs ? "git" : "mtime";
    // Uncommitted workspace changes: content newer than commit time, remind me (judgment criteria still based on commit time)
    const dirty = dirtyFiles.has(name);

    const producer = PRODUCER_BY_OUTPUT.get(name);
    const record = statusRecords.get(name);
    let buildStatus;
    let buildKind;
    let buildReason = "";

    if (record) {
        const recAge = now - (Date.parse(record.ts) || now);
        const stale = recAge > 12 * 3_600_000 ? " · legacy record" : "";
        if (record.status === "ok") {
            buildKind = "ok";
            const detail = record.detail || record.reason;
            buildStatus = `✅ success${detail ? ` (${truncate(detail, 40)})` : ""} · ${fmtSpan(recAge)}Before${stale}`;
        } else if (record.status === "empty") {
            buildKind = "empty";
            buildReason = record.reason;
            buildStatus = `⏭ No new content (${truncate(record.reason, 60)})${stale}`;
        } else if (record.status === "skipped") {
            buildKind = "skipped";
            buildReason = record.reason;
            buildStatus = `⏭ Skipped (${truncate(record.reason, 60)})${stale}`;
        } else {
            buildKind = "failed";
            buildReason = record.reason;
            buildStatus = `❌ Failed (${truncate(record.reason, 60)})${stale}`;
        }
    } else if (producer?.static) {
        buildKind = "static";
        buildStatus = `— Static/manual maintenance${producer.note ? `: ${producer.note}` : ""}`;
    } else if (producer?.requires?.length) {
        const missing = producer.requires.filter((key) => !process.env[key]);
        if (missing.length > 0) {
            buildKind = "skipped";
            buildReason = `Not configured ${missing.join(", ")}`;
            buildStatus = `⏭ Presumed skipped (not configured ${missing.join(", ")})`;
            missingEnvNotes.push({ file: name, missing });
        } else {
            buildKind = "unknown";
            buildStatus = "? No fetch record (script not run or not integrated with reporting)";
        }
    } else {
        buildKind = "unknown";
        buildStatus = producer ? "? No fetch record" : "? No fetch script registered";
    }

    rows.push({
        file: name,
        path: file,
        producer: producer?.script
            ? basename(producer.script)
            : producer?.static
              ? "(static)"
              : "—",
        static: Boolean(producer?.static),
        touchedAt: new Date(touchedMs).toISOString(),
        touchedMs: Math.round(touchedMs),
        timeSource,
        dirty,
        ageDays: Number(((now - touchedMs) / DAY_MS).toFixed(1)),
        ageText: fmtSpan(now - touchedMs),
        grade: gradeOf(now - touchedMs),
        buildKind,
        buildStatus,
        buildReason,
    });
}

// Highest priority shown first: STALE → WARN → OK, same level sorted by older first
const GRADE_ORDER = { STALE: 0, WARN: 1, OK: 2 };
rows.sort((a, b) => GRADE_ORDER[a.grade] - GRADE_ORDER[b.grade] || b.ageDays - a.ageDays);

const counts = { STALE: 0, WARN: 0, OK: 0 };
for (const row of rows) counts[row.grade] += 1;
const staticCount = rows.filter((r) => r.static).length;
// CI refreshes D-0181 on every commit, so failures can also show as "just now". Freshness ≠ fetch health.
// CI refreshes git time on every commit, so failures can also show as "just now". Freshness does not indicate fetch health.
const buildCounts = { ok: 0, skipped: 0, empty: 0, failed: 0, static: 0, unknown: 0 };
for (const row of rows) buildCounts[row.buildKind] = (buildCounts[row.buildKind] || 0) + 1;
const driftWarnings = await checkProducerDrift();

// ── Terminal output ──

function renderText() {
    const lines = [];
    lines.push("");
    lines.push(`📊 Data Freshness Report · ${fmtStamp(now)}`);
    lines.push(
        `   Directory: ${DATA_DIR}(skip i18n/) · Files: ${rows.length}  · ` +
            `Time baseline: git commit time (fallback to mtime if no record)`,
    );
    lines.push(
        `   Threshold: ≤${OK_MAX_DAYS} days OK · ${OK_MAX_DAYS + 1}~${WARN_MAX_DAYS} days WARN · >${WARN_MAX_DAYS} days STALE`,
    );
    lines.push("");
    lines.push(
        `   ${pad("Tier", 5)}  ${pad("File", 22)} ${pad("Last update", 19)} ${pad("Age", 9)} ${pad("Source", 24)} This build`,
    );
    lines.push(
        `   ${"-".repeat(5)}  ${"-".repeat(22)} ${"-".repeat(19)} ${"-".repeat(9)} ${"-".repeat(24)} ${"-".repeat(40)}`,
    );
    for (const r of rows) {
        const stamp = `${fmtStamp(r.touchedMs)} ${r.timeSource === "git" ? "git" : "mt"}`;
        lines.push(
            `   ${pad(r.grade, 5)}  ${pad(r.file, 22)} ${pad(stamp, 19)} ${pad(r.ageText, 9)} ${pad(r.producer, 24)} ${r.buildStatus}`,
        );
    }
    lines.push("");
    lines.push(
        `   Summary: OK ${counts.OK} · WARN ${counts.WARN} · STALE ${counts.STALE}` +
            `(including static/manual ${staticCount} )`,
    );
    lines.push(
        `   Fetch: ✅ Success ${buildCounts.ok} · ⏭ Skipped ${buildCounts.skipped} · ⏭ No new content ${buildCounts.empty} · ` +
            `❌ Failed ${buildCounts.failed} · — Static ${buildCounts.static}` +
            (buildCounts.failed > 0 ? "  ← Failure needs manual review" : ""),
    );

    const stale = rows.filter((r) => r.grade === "STALE" && !r.static);
    if (stale.length > 0) {
        lines.push("");
        lines.push(
            `   ⛔ Fetch data stale (>${WARN_MAX_DAYS} days) — live site shows this old data:`,
        );
        for (const r of stale)
            lines.push(` · ${r.file}: ${r.ageText}Not updated (${fmtStamp(r.touchedMs)})`);
    }
    const skipped = rows.filter((r) => r.buildKind === "skipped");
    if (skipped.length > 0) {
        lines.push("");
        lines.push("   ⏭ Skipped this build (missing config, expected):");
        for (const r of skipped)
            lines.push(`      · ${r.file}: ${r.buildReason || "missing config; fetch skipped"}`);
    }
    const empty = rows.filter((r) => r.buildKind === "empty");
    if (empty.length > 0) {
        lines.push("");
        lines.push(
            "   ⏭ No new content from data source this build (upstream returned 0 items, retained old data):",
        );
        for (const r of empty)
            lines.push(`      · ${r.file}: ${r.buildReason || "no new upstream content"}`);
    }
    const failed = rows.filter((r) => r.buildKind === "failed");
    if (failed.length > 0) {
        lines.push("");
        lines.push(
            "   ❌ Fetch failed this build (config complete but upstream/parsing issue, needs human review):",
        );
        for (const r of failed) lines.push(`      · ${r.file}: ${r.buildReason || "fetch failed"}`);
    }
    const dirty = rows.filter((r) => r.dirty);
    if (dirty.length > 0) {
        lines.push("");
        lines.push(
            "   ✎ Workspace has uncommitted changes (mtime newer than commit time, judgment still uses commit time):",
        );
        for (const r of dirty) lines.push(`      · ${r.file}`);
    }
    if (driftWarnings.length > 0) {
        lines.push("");
        lines.push("   ⚠ PRODUCERS manifest out of sync with source (manifest may be stale):");
        for (const w of driftWarnings) lines.push(`      · ${w}`);
    }
    lines.push("");
    lines.push("   (Read-only report, does not modify any JSON, will not fail the build)");
    lines.push("");
    return lines.join("\n");
}

// ── GitHub step summary ──

function renderMarkdown() {
    const lines = [];
    lines.push("## 📊 Data Freshness Report");
    lines.push("");
    lines.push(
        `> Time baseline: **Git commit time** (falls back to mtime for untracked files). Threshold: ≤${OK_MAX_DAYS} days OK · ` +
            `${OK_MAX_DAYS + 1}~${WARN_MAX_DAYS} days WARN · >${WARN_MAX_DAYS} days STALE.` +
            `Scanned ${DATA_DIR} (skipping i18n/), total **${rows.length}** files.`,
    );
    lines.push("");
    lines.push("| Tier | File | Last Updated | Age | Fetcher | This Build |");
    lines.push("| --- | --- | --- | --- | --- | --- |");
    for (const r of rows) {
        const grade = r.grade === "STALE" ? "⛔ STALE" : r.grade === "WARN" ? "⚠️ WARN" : "✅ OK";
        const stamp = `${fmtStamp(r.touchedMs)}${r.timeSource === "git" ? "" : " (mtime)"}`;
        lines.push(
            `| ${grade} | \`${mdCell(r.file)}\` | ${stamp} | ${r.ageText} | ${mdCell(r.producer)} | ${mdCell(r.buildStatus)} |`,
        );
    }
    lines.push("");
    lines.push(
        `**Summary**: OK **${counts.OK}** · WARN **${counts.WARN}** · STALE **${counts.STALE}**` +
            ` (including static/manual ${staticCount} )`,
    );
    lines.push(
        `**Fetch**: ✅ Success **${buildCounts.ok}** · ⏭ Skipped **${buildCounts.skipped}** · ⏭ No new content **${buildCounts.empty}** · ` +
            `❌ Failed **${buildCounts.failed}** · — Static **${buildCounts.static}**` +
            (buildCounts.failed > 0 ? " ← Failure needs manual review" : ""),
    );

    const stale = rows.filter((r) => r.grade === "STALE" && !r.static);
    if (stale.length > 0) {
        lines.push("");
        lines.push(`### ⛔ Fetch data stale (>${WARN_MAX_DAYS} days)`);
        for (const r of stale) {
            lines.push(`- \`${r.file}\`: ${r.ageText}Not updated (last ${fmtStamp(r.touchedMs)})`);
        }
    }
    const failed = rows.filter((r) => r.buildKind === "failed");
    if (failed.length > 0) {
        lines.push("");
        lines.push("### ❌ Fetch failed in this build");
        for (const r of failed)
            lines.push(`- \`${r.file}\`: ${mdCell(r.buildReason || "fetch failed")}`);
    }
    const empty = rows.filter((r) => r.buildKind === "empty");
    if (empty.length > 0) {
        lines.push("");
        lines.push(
            "<details><summary>⏭ No new content from data source this build (upstream returned 0 items, retaining old data)</summary>",
        );
        lines.push("");
        for (const r of empty)
            lines.push(`- \`${r.file}\`: ${mdCell(r.buildReason || "no new upstream content")}`);
        lines.push("");
        lines.push("</details>");
    }
    const skipped = rows.filter((r) => r.buildKind === "skipped");
    if (skipped.length > 0) {
        lines.push("");
        lines.push("<details><summary>⏭ Skipped this build (missing config, expected)</summary>");
        lines.push("");
        for (const r of skipped)
            lines.push(
                `- \`${r.file}\`: ${mdCell(r.buildReason || "missing config; fetch skipped")}`,
            );
        lines.push("");
        lines.push("</details>");
    }
    if (driftWarnings.length > 0) {
        lines.push("");
        lines.push("### ⚠️ Manifest inconsistent with source");
        for (const w of driftWarnings) lines.push(`- ${mdCell(w)}`);
    }
    lines.push("");
    lines.push(
        "<sub>This report is read-only and does not block the build. Data sources and config see `scripts/lib/fetch-status.mjs` and `scripts/verify-data.mjs`.</sub>",
    );
    lines.push("");
    return lines.join("\n");
}

async function main() {
    if (AS_JSON) {
        console.log(
            JSON.stringify(
                {
                    generatedAt: new Date(now).toISOString(),
                    dataDir: DATA_DIR,
                    thresholds: { okMaxDays: OK_MAX_DAYS, warnMaxDays: WARN_MAX_DAYS },
                    counts,
                    buildCounts,
                    files: rows,
                    driftWarnings,
                },
                null,
                2,
            ),
        );
        return;
    }

    const text = renderText();
    console.log(text);

    const summaryPath = process.env.GITHUB_STEP_SUMMARY;
    if (summaryPath) {
        try {
            await appendFile(summaryPath, renderMarkdown(), "utf-8");
            console.log(`   → Appended to GITHUB_STEP_SUMMARY: ${summaryPath}`);
        } catch (err) {
            console.warn(
                `   ⚠ Failed to write step summary (does not affect build): ${err.message}`,
            );
        }
    } else {
        console.log("   → GITHUB_STEP_SUMMARY not detected (local run), output to terminal only");
    }
    console.log("");
}

try {
    await main();
} catch (err) {
    // Visibility tooling must never break the build: error out loudly, but exit code remains 0
    console.warn(
        `⚠ [freshness] Report generation failed (does not block build): ${err?.stack ?? err}`,
    );
}

process.exit(0);
