/**
 * fetch-popular.mjs
 * Fetch "last 30 full calendar days, aggregated by path" pageviews from Umami stats API,
 * map to currently published articles, generate homepage "Recent Popular" ranking data src/data/popular.json.
 *
 * Environment variables (silently skip and retain old data when unset; recommend Umami read-only/view-only account):
 * UMAMI_API_URL Umami service address (e.g. https://umami.example.com)
 *  UMAMI_WEBSITE_ID Umami website ID
 *  UMAMI_USERNAME Read-only account username
 *  UMAMI_PASSWORD Read-only account password
 *
 * Usage: node scripts/fetch-popular.mjs
 */

import { readdir, readFile, writeFile } from "node:fs/promises";
import { loadEnvFile } from "./lib/env.mjs";
import { failFetch, okFetch, skipFetch } from "./lib/fetch-status.mjs";

const OUTPUT = "src/data/popular.json";
const ARTICLE_DIR = "src/content/article";
const WINDOW_DAYS = 30; // Full calendar day window (excludes today)
const TOP_N = 8; // Number of entries written; display count controlled by src/config/feature.ts popular.limit
const PAGE_LIMIT = 500;
const REQUEST_TIMEOUT = 15000;
const CN_OFFSET_MS = 8 * 3600 * 1000;

/** Instant corresponding to today 00:00 (Asia/Shanghai) */
function startOfTodayCN() {
    const now = new Date();
    const cn = new Date(now.getTime() + CN_OFFSET_MS);
    const utcMidnight = Date.UTC(cn.getUTCFullYear(), cn.getUTCMonth(), cn.getUTCDate());
    return new Date(utcMidnight - CN_OFFSET_MS);
}

async function main() {
    loadEnvFile();

    const base = (process.env.UMAMI_API_URL ?? "").replace(/\/+$/, "");
    const websiteId = process.env.UMAMI_WEBSITE_ID ?? "";
    const username = process.env.UMAMI_USERNAME ?? "";
    const password = process.env.UMAMI_PASSWORD ?? "";

    if (!base || !websiteId || !username || !password) {
        skipFetch(
            OUTPUT,
            "UMAMI_API_URL / UMAMI_WEBSITE_ID / UMAMI_USERNAME / UMAMI_PASSWORD are not configured",
        );
    }

    try {
        // 1) Login (read-only account; token expires, re-login each run)
        const loginRes = await fetch(`${base}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password }),
            signal: AbortSignal.timeout(REQUEST_TIMEOUT),
        });
        if (!loginRes.ok) throw new Error(`login failed with HTTP ${loginRes.status}`);
        const { token } = await loginRes.json();
        if (!token) throw new Error("login response is missing token");

        // 2) Fixed window: last WINDOW_DAYS full calendar days (closed window, avoids drift during pagination)
        const endAt = startOfTodayCN();
        const startAt = new Date(endAt.getTime() - WINDOW_DAYS * 86400000);

        // 3) Paginated fetch of pageviews aggregated by path
        //    Note: expanded endpoint pageviews are views (regular /metrics y is visitors)
        const rows = [];
        for (let offset = 0; ; offset += PAGE_LIMIT) {
            const url = new URL(`${base}/api/websites/${websiteId}/metrics/expanded`);
            url.searchParams.set("startAt", String(startAt.getTime()));
            url.searchParams.set("endAt", String(endAt.getTime()));
            url.searchParams.set("type", "path");
            url.searchParams.set("limit", String(PAGE_LIMIT));
            url.searchParams.set("offset", String(offset));

            const res = await fetch(url, {
                headers: { Authorization: `Bearer ${token}` },
                signal: AbortSignal.timeout(REQUEST_TIMEOUT),
            });
            if (!res.ok) throw new Error(`metrics request failed with HTTP ${res.status}`);

            const data = await res.json();
            const batch = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
            rows.push(...batch);
            if (batch.length < PAGE_LIMIT) break;
        }

        // 4) Map to currently published articles (match by real URL path; CN/EN separate, URL rules see src/utils/article-url.ts)
        const files = await readdir(ARTICLE_DIR);
        const pathToItem = new Map(); // "/article/foo/" | "/en/article/foo/" → { slug, lang }
        for (const f of files) {
            if (!/\.(md|mdx)$/.test(f)) continue;
            const id = f.replace(/\.(md|mdx)$/, "");
            // Language determined by frontmatter lang field (default zh); filename -en suffix only used to trim base slug
            let isEn = false;
            try {
                const text = await readFile(`${ARTICLE_DIR}/${f}`, "utf8");
                const langMatch = text.slice(0, 2000).match(/^lang:\s*([A-Za-z-]+)/m);
                isEn = langMatch ? langMatch[1] === "en" : false;
            } catch {
                /* Treat as Chinese on read failure */
            }
            const base = isEn ? id.replace(/-en$/, "") : id;
            pathToItem.set(`${isEn ? "/en" : ""}/article/${base}/`, {
                slug: id,
                lang: isEn ? "en" : "zh",
            });
        }

        const bySlug = new Map(); // slug → { pv, lang }
        for (const row of rows) {
            const name = typeof row?.name === "string" ? row.name : "";
            const match = name.match(/^((?:\/en)?\/article\/[^/]+)\/?$/);
            if (!match) continue;
            let pathKey = `${match[1]}/`;
            try {
                pathKey = `${decodeURIComponent(match[1])}/`;
            } catch {
                /* Retain raw value on decode failure */
            }
            const item = pathToItem.get(pathKey);
            if (!item) continue;
            const pv = Number(row.pageviews) || 0;
            const prev = bySlug.get(item.slug);
            bySlug.set(item.slug, { pv: (prev?.pv ?? 0) + pv, lang: item.lang });
        }

        if (bySlug.size === 0) {
            // Zero matches: likely config or API change (not truly zero traffic), retain old data
            throw new Error("no published article paths matched within the window");
        }

        const items = [...bySlug.entries()]
            .map(([slug, value]) => ({ slug, pv: value.pv, lang: value.lang }))
            .sort((a, b) => b.pv - a.pv)
            .slice(0, TOP_N);

        const payload = {
            syncedAt: new Date().toISOString(),
            windowStart: startAt.toISOString(),
            windowEnd: endAt.toISOString(),
            items,
        };

        await writeFile(OUTPUT, JSON.stringify(payload, null, 4) + "\n");
        okFetch(OUTPUT, `${items.length} entries · ${payload.windowEnd.slice(0, 10)}`);
        console.log(
            `✅ Popular article data updated: ${items.length} entries (window ${payload.windowStart.slice(0, 10)} ~ ${payload.windowEnd.slice(0, 10)})`,
        );
    } catch (err) {
        failFetch(OUTPUT, `Popular article fetch failed: ${err.message}`);
    }
}

await main();
