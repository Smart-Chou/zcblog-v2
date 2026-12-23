/**
 * verify-data.mjs
 * Validate data file contents after all fetch scripts complete.
 *
 * Rules (per data source config awareness):
 *  - Data source configured (corresponding env vars complete) and validation required: file missing/empty/JSON corrupt -> error (exit code 1)
 *  - Data source not configured (or not required, e.g. friends): skip check (build doesn't depend on that source, suitable for theme users/empty config)
 *  - Freshness check is warning-level (does not block build)
 *
 * Usage: node scripts/verify-data.mjs
 */

import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { loadEnvFile } from "./lib/env.mjs";

loadEnvFile();

/** Data directory root (default `src/data`); acceptance injection three-state uses `VERIFY_DATA_ROOT` to point to fixture directory. */
const DATA_ROOT = process.env.VERIFY_DATA_ROOT ?? "";

const DATA_FILES = [
    {
        path: "src/data/douban.json",
        label: "Douban",
        requires: ["DOUBAN_USER_ID"],
        maxAgeDays: 30,
    },
    {
        path: "src/data/talks.json",
        label: "Talks (Blinko)",
        requires: ["BLINKO_API_URL", "BLINKO_API_TOKEN"],
        maxAgeDays: 7,
    },
    {
        path: "src/data/friends-articles.json",
        label: "Friend links articles",
        requires: [],
        maxAgeDays: 7,
        /** M8-5b: shape validated per adapter spec; snapshot only has "17 hours ago" relative strings, freshness by file mtime. */
        shape: "friends-articles",
        freshnessFrom: "mtime",
    },
    {
        path: "src/data/bangumi.json",
        label: "Bangumi",
        requires: ["BANGUMI_USER_ID"],
        maxAgeDays: 7,
    },
    {
        path: "src/data/popular.json",
        label: "Popular posts (Umami)",
        requires: ["UMAMI_API_URL", "UMAMI_WEBSITE_ID", "UMAMI_USERNAME", "UMAMI_PASSWORD"],
        maxAgeDays: 7,
    },
];

/**
 * Extract the most recent timestamp from a JSON data file.
 * Supports common patterns: `date`, `pubDate`, `created`, `updated`, `time_stamp`, `timestamp`.
 */
function getLatestTimestamp(data) {
    // Object-shaped data files: support top-level sync timestamp (e.g. popular.json syncedAt)
    if (data && !Array.isArray(data) && typeof data === "object") {
        for (const key of ["syncedAt", "updatedAt"]) {
            const raw = data[key];
            if (typeof raw === "string" || typeof raw === "number") {
                const d = new Date(raw);
                if (!isNaN(d.getTime())) return d;
            }
        }
    }
    const records = Array.isArray(data) ? data : data.data || data.items || [];
    if (records.length === 0) return null;

    let latest = null;
    for (const record of records) {
        const ts =
            record.date ||
            record.pubDate ||
            record.created ||
            record.updated ||
            record.time_stamp ||
            record.timestamp;
        if (!ts) continue;
        const d = new Date(ts);
        if (!isNaN(d.getTime()) && (!latest || d > latest)) {
            latest = d;
        }
    }
    return latest;
}

function getRecordCount(data) {
    if (Array.isArray(data)) return data.length;
    if (Array.isArray(data.data)) return data.data.length;
    if (Array.isArray(data.items)) return data.items.length;
    // If it's a record-style JSON (e.g., friends-articles.json with keyed entries)
    if (typeof data === "object" && data !== null && !Array.isArray(data)) {
        const keys = Object.keys(data);
        if (keys.length > 0) return keys.length;
    }
    return 0;
}

const isConfigured = (requires) => requires.every((key) => Boolean(process.env[key]));

/**
 * Friends snapshot shape validation (M8-5b), same caliber as `src/data/adapters/friends.ts` normalizeFriendsArticle:
 * Top level must be an array; entries need non-empty name/title and url must be http(s), otherwise they count as "discarded" dirty entries.
 */
function validateFriendsArticles(data) {
    if (!Array.isArray(data)) {
        return {
            ok: false,
            total: 0,
            usable: 0,
            dropped: 0,
            reason: `Top level not an array (${typeof data})`,
        };
    }
    const isText = (value) => typeof value === "string" && value.trim() !== "";
    const usable = data.filter(
        (row) =>
            row &&
            typeof row === "object" &&
            !Array.isArray(row) &&
            isText(row.name) &&
            isText(row.title) &&
            /^https?:\/\//i.test((row.url ?? "").trim()),
    ).length;
    return { ok: true, total: data.length, usable, dropped: data.length - usable, reason: "" };
}

const SHAPE_VALIDATORS = { "friends-articles": validateFriendsArticles };

let hasError = false;

for (const entry of DATA_FILES) {
    const { path: declaredPath, label, requires, maxAgeDays = 7, shape, freshnessFrom } = entry;
    const path = DATA_ROOT ? join(DATA_ROOT, declaredPath.split("/").pop()) : declaredPath;
    const configured = isConfigured(requires);
    // Only data sources that "have required env vars AND are configured" get hard validation; unconstrained sources (e.g., friend links) with empty data only warn.
    const strict = configured && requires.length > 0;
    const skip = (reason) => {
        if (strict) {
            console.warn(`❌ [fetch:verify] ${label} ${reason}(data source configured): ${path}`);
            hasError = true;
        } else {
            console.log(
                `⏭️  [fetch:verify] ${label} ${reason}(data source not configured or not required, skipped): ${path}`,
            );
        }
    };

    let s;
    try {
        s = await stat(path);
    } catch {
        skip("Data file missing");
        continue;
    }

    if (s.size === 0) {
        skip("Data file empty");
        continue;
    }

    let raw;
    try {
        raw = await readFile(path, "utf-8");
    } catch {
        skip("Data file read failed");
        continue;
    }

    let data;
    try {
        data = JSON.parse(raw);
    } catch {
        console.warn(`❌ [fetch:verify] ${label} JSON parse failed: ${path}`);
        hasError = true;
        continue;
    }

    const shapeResult = shape && SHAPE_VALIDATORS[shape] ? SHAPE_VALIDATORS[shape](data) : null;
    if (shapeResult) {
        if (!shapeResult.ok || shapeResult.usable === 0) {
            const detail = shapeResult.reason || `Usable entries 0/${shapeResult.total}`;
            if (strict) {
                console.warn(
                    `❌ [fetch:verify] ${label} Snapshot shape anomaly (data source configured) — ${detail}: ${path}`,
                );
                hasError = true;
            } else {
                console.warn(
                    `⚠️  [fetch:verify] ${label} Snapshot shape anomaly (non-blocking) — ${detail}: ${path}`,
                );
            }
            continue;
        }
        if (shapeResult.dropped > 0) {
            console.warn(
                `⚠️  [fetch:verify] ${label} Snapshot has ${shapeResult.dropped}/${shapeResult.total} dirty entries (pages will drop): ${path}`,
            );
        }
        console.log(
            `🧪 [fetch:verify] ${label} Shape normal: usable ${shapeResult.usable}/${shapeResult.total} items`,
        );
    }

    const count = getRecordCount(data);
    if (count === 0) {
        if (strict) {
            console.warn(
                `❌ [fetch:verify] ${label} Data is empty array/object (data source configured): ${path}`,
            );
            hasError = true;
        } else {
            console.log(
                `⏭️  [fetch:verify] ${label} Data empty (data source not configured or not required, skipped): ${path}`,
            );
        }
        continue;
    }

    // Freshness check: warning only, does not block.
    let ageInfo = "";
    // Snapshot updated is a relative string like "17 hours ago" (frozen at fetch time); cannot parse absolute time →
    // That source judges freshness by file mtime (how long since snapshot refreshed = how long since data updated).
    let latest = getLatestTimestamp(data);
    if (!latest && freshnessFrom === "mtime") {
        latest = s.mtime;
        ageInfo = ", snapshot time from file mtime";
    }
    if (latest) {
        const ageDays = (Date.now() - latest.getTime()) / (1000 * 60 * 60 * 24);
        ageInfo = `, latest data: ${latest.toISOString().slice(0, 10)} (${ageDays.toFixed(1)} days ago)${ageInfo}`;
        if (ageDays > maxAgeDays) {
            console.warn(
                `⚠️  [fetch:verify] ${label} Data stale (>${maxAgeDays} days)${ageInfo}: ${path}`,
            );
        }
    } else {
        ageInfo = ", no timestamp field (skip freshness check)";
    }

    console.log(
        `✅ [fetch:verify] ${label} Data normal: ${count} records (${(s.size / 1024).toFixed(1)} KB)${ageInfo}`,
    );
}

if (hasError) {
    console.warn(
        '⚠️ [fetch:verify] Found "data source configured but no data produced", check fetch script.',
    );
    process.exit(1);
}

console.log("✅ [fetch:verify] Data verification passed.");
process.exit(0);
