/**
 * fetch-site-stats.mjs
 * Fetch "site-wide cumulative" stats from Umami public Share link, generate src/data/site-stats.json,
 * for footer Umami counter (build-time number; frontend script catches up in real-time on visit).
 *
 * All data links are public; no credentials required:
 *   1) GET {UMAMI_API_URL}/api/share/{UMAMI_SHARE_SLUG} → { token, shareId }
 *   2) GET /api/websites/{UMAMI_WEBSITE_ID}/stats?startAt=0&endAt=now
 * (with x-umami-share-token / x-umami-share-context headers)
 *
 * Environment variables (silently skipped and old data retained when unset):
 * UMAMI_API_URL Umami service URL (e.g. https://umami.example.com)
 *  UMAMI_WEBSITE_ID Umami website ID
 *  UMAMI_SHARE_SLUG Public share link slug for the website (Umami dashboard → Website → Share URL)
 *
 * Usage: node scripts/fetch-site-stats.mjs
 */

import { writeFile } from "node:fs/promises";
import { loadEnvFile } from "./lib/env.mjs";
import { failFetch, okFetch, skipFetch } from "./lib/fetch-status.mjs";

const OUTPUT = "src/data/site-stats.json";
const REQUEST_TIMEOUT = 15000;

async function main() {
    loadEnvFile();

    const base = (process.env.UMAMI_API_URL ?? "").replace(/\/+$/, "");
    const websiteId = process.env.UMAMI_WEBSITE_ID ?? "";
    const shareSlug = process.env.UMAMI_SHARE_SLUG ?? "";

    if (!base || !websiteId || !shareSlug) {
        skipFetch(OUTPUT, "UMAMI_API_URL/UMAMI_WEBSITE_ID/UMAMI_SHARE_SLUG are not configured");
    }

    try {
        // 1) Public share metadata (token + shareId)
        const shareRes = await fetch(`${base}/api/share/${shareSlug}`, {
            signal: AbortSignal.timeout(REQUEST_TIMEOUT),
        });
        if (!shareRes.ok) throw new Error(`share request failed with HTTP ${shareRes.status}`);
        const share = await shareRes.json();
        if (!share?.token || !share?.shareId)
            throw new Error("share response is missing token/shareId");

        // 2) All-time aggregated stats (startAt=0 means since the site first had data)
        const url = new URL(`${base}/api/websites/${websiteId}/stats`);
        url.searchParams.set("startAt", "0");
        url.searchParams.set("endAt", String(Date.now()));

        const statsRes = await fetch(url, {
            headers: {
                "x-umami-share-token": share.token,
                "x-umami-share-context": share.shareId,
            },
            signal: AbortSignal.timeout(REQUEST_TIMEOUT),
        });
        if (!statsRes.ok) throw new Error(`stats request failed with HTTP ${statsRes.status}`);
        const stats = await statsRes.json();

        const pageviews = Number(stats?.pageviews);
        const visitors = Number(stats?.visitors);
        if (!Number.isFinite(pageviews) || pageviews < 0)
            throw new Error("unexpected stats response");

        await writeFile(
            OUTPUT,
            JSON.stringify(
                {
                    pageviews,
                    visitors: Number.isFinite(visitors) ? visitors : 0,
                    updatedAt: new Date().toISOString(),
                },
                null,
                4,
            ) + "\n",
        );
        okFetch(OUTPUT, `pageviews ${pageviews} / visitors ${visitors}`);
        console.log(`✅ Site statistics updated: pageviews ${pageviews} / visitors ${visitors}`);
    } catch (err) {
        failFetch(OUTPUT, `Site statistics fetch failed: ${err.message}`);
    }
}

await main();
