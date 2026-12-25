/**
 * fetch-bangumi.mjs
 * Fetch user collection data from Bangumi API and generate local JSON cache.
 *
 * Environment variable: BANGUMI_USER_ID (Bangumi user ID; skip fetching if unset)
 * Usage: node scripts/fetch-bangumi.mjs
 */

import { writeFile, readFile, mkdir } from "node:fs/promises";
import { loadEnvFile } from "./lib/env.mjs";
import { failFetch, okFetch, skipFetch } from "./lib/fetch-status.mjs";

const API_BASE = "https://api.bgm.tv";
const OUTPUT = "src/data/bangumi.json";
const FETCH_TIMEOUT = 15000;
const RETRIES = 2;
const RETRY_DELAY_MS = 1000;
const UA = "zcblog/1.0";

const CATEGORIES = [
    { key: "anime", name: "Anime", subjectType: 2 },
    { key: "book", name: "Books", subjectType: 1 },
    { key: "music", name: "Music", subjectType: 3 },
    { key: "game", name: "Games", subjectType: 4 },
    { key: "tv", name: "TV", subjectType: 6 },
];

// ── Utility Functions ──

async function fetchWithRetry(url, retries, retryDelayMs) {
    let lastError;
    for (let attempt = 0; attempt <= retries; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
        try {
            return await fetch(url, {
                headers: { "User-Agent": UA, Accept: "application/json" },
                signal: controller.signal,
            });
        } catch (err) {
            lastError = err;
            if (attempt < retries) {
                await new Promise((r) => setTimeout(r, retryDelayMs));
            }
        } finally {
            clearTimeout(timer);
        }
    }
    throw lastError;
}

async function fetchCategory(subjectType, userId) {
    const limit = 50;
    let offset = 0;
    let allData = [];

    while (true) {
        if (allData.length >= 1000) break;

        const url = `${API_BASE}/v0/users/${userId}/collections?subject_type=${subjectType}&limit=${limit}&offset=${offset}`;

        const res = await fetchWithRetry(url, RETRIES, RETRY_DELAY_MS);
        if (!res.ok) {
            // Failure on the first request is treated as a total failure (defer to upper layer to retain old data); failure during pagination retains already fetched data
            if (allData.length === 0) throw new Error(`HTTP ${res.status}`);
            break;
        }

        const data = await res.json();
        const batch = data.data || [];

        if (batch.length > 0) {
            allData = allData.concat(batch);
            offset += limit;
            if (batch.length < limit) break;
        } else {
            break;
        }

        await new Promise((r) => setTimeout(r, 50));
    }

    return allData;
}

// ── Main Logic ──

async function main() {
    loadEnvFile();

    const BANGUMI_USER_ID = process.env.BANGUMI_USER_ID;
    if (!BANGUMI_USER_ID) {
        skipFetch(OUTPUT, "BANGUMI_USER_ID is not set");
    }

    // Read old cache for merging on partial failure
    let oldCache = {};
    try {
        const raw = await readFile(OUTPUT, "utf-8");
        oldCache = JSON.parse(raw);
    } catch {
        /* Old cache does not exist */
    }

    const bangumiData = {};
    let freshCount = 0;
    let failCount = 0;

    for (const cat of CATEGORIES) {
        try {
            const data = await fetchCategory(cat.subjectType, BANGUMI_USER_ID);
            bangumiData[cat.key] = data;
            freshCount++;
            console.log(`  ${cat.name}: ${data.length} entries`);
        } catch (err) {
            failCount++;
            console.warn(`  ⚠ ${cat.name} fetch failed: ${err.message}`);
        }
    }

    if (freshCount === 0) {
        failFetch(OUTPUT, "all categories failed");
        process.exit(0);
    }

    // On partial failure, fill gaps with old cache
    if (failCount > 0) {
        for (const cat of CATEGORIES) {
            if (!bangumiData[cat.key] || bangumiData[cat.key].length === 0) {
                bangumiData[cat.key] = oldCache[cat.key] || [];
            }
        }
    }

    await mkdir("src/data", { recursive: true });
    await writeFile(OUTPUT, JSON.stringify(bangumiData, null, 2) + "\n", "utf-8");

    const total = Object.values(bangumiData).reduce((sum, arr) => sum + arr.length, 0);
    okFetch(OUTPUT, `${total} entries`);
    console.log(`✅ bangumi.json updated (${total} entries)`);
}

main();
