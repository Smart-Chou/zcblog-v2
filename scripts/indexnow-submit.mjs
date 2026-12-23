/**
 * indexnow-submit.mjs
 * Proactively push URLs for 'new/updated posts' to search engines (IndexNow protocol, via api.indexnow.org,
 * fanning out to Bing / Yandex / Seznam / Naver / Yep); optionally also push to Baidu 'normal inclusion'.
 *
 * Usage:
 *  node scripts/indexnow-submit.mjs # Window mode: pubDate/upDate posts within the last N hours
 *  node scripts/indexnow-submit.mjs --all # Full bootstrap: submit all URLs in the dist sitemap
 *  node scripts/indexnow-submit.mjs --dry-run # Print plan only; do not send
 *
 * Environment variables:
 *  SITE_URL Site root URL (takes precedence over src/config/site.ts)
 *  INDEXNOW_KEY IndexNow key (silently skip if missing; verification file public/<key>.txt must already be deployed)
 *  INDEXNOW_SINCE_HOURS Time window for window mode (default 26 hours)
 *  BAIDU_TOKEN Baidu standard indexing token (optional; skip Baidu if missing)
 *
 * Design: run as a post-deploy step (submit only after the GitHub Pages deployment completes to avoid crawlers fetching the old site);
 * Any network failure is warning-only and does not block deploy. See src/utils/article-url.ts for post URL rules.
 * (zh: /article/<slug>/, en: /en/article/<slug>/).
 */

import { readdir, readFile, access } from "node:fs/promises";
import { loadEnvFile } from "./lib/env.mjs";

const SITE_CONFIG = "src/config/site.ts";
const ARTICLE_DIR = "src/content/article";
const DIST_ARTICLE_DIR = "dist/article";
const DIST_EN_ARTICLE_DIR = "dist/en/article";
const SINCE_HOURS_DEFAULT = 26;
const REQUEST_TIMEOUT = 15000;

/**
 * Read the site root URL: on deploy, deploy.yml passes the production domain as SITE_URL;
 * Local / legacy calls without it fall back to src/config/site.ts (same policy as friend-link.mjs).
 */
async function readSiteUrl() {
    const fromEnv = (process.env.SITE_URL || "").trim().replace(/\/+$/, "");
    if (fromEnv) return fromEnv;
    try {
        const text = await readFile(SITE_CONFIG, "utf8");
        const m = text.match(/url:\s*"([^"]+)"/);
        if (m) return m[1].replace(/\/+$/, "");
    } catch {
        /* fallthrough */
    }
    return "";
}

function parseDate(value) {
    if (!value) return null;
    const cleaned = value.replace(/["']/g, "").trim().replace(/\//g, "-");
    const d = new Date(cleaned);
    return isNaN(d.getTime()) ? null : d;
}

/** Minimum fields required to parse frontmatter: lang/draft/pubDate/upDate */
function parseFrontmatter(text) {
    const fm = text.split(/^---\s*$/m)[1] || "";
    const pick = (key) => {
        const m = fm.match(new RegExp(`^${key}:\\s*(.+)$`, "m"));
        return m ? m[1].trim() : "";
    };
    return {
        lang: pick("lang").replace(/["']/g, ""),
        draft: pick("draft").toLowerCase() === "true",
        pubDate: parseDate(pick("pubDate")),
        upDate: parseDate(pick("upDate")),
    };
}

async function exists(p) {
    try {
        await access(p);
        return true;
    } catch {
        return false;
    }
}

/** Window mode: collect URLs for new/updated posts (and confirm corresponding build artifacts exist; draft/unbuilt posts are excluded automatically) */
async function collectWindowUrls(sinceHours) {
    const files = await readdir(ARTICLE_DIR);
    const cutoff = Date.now() - sinceHours * 3600 * 1000;
    const urls = [];
    for (const f of files) {
        if (!/\.(md|mdx)$/.test(f)) continue;
        const id = f.replace(/\.(md|mdx)$/, "");
        const text = await readFile(`${ARTICLE_DIR}/${f}`, "utf8");
        const meta = parseFrontmatter(text);
        if (meta.draft) continue;
        const latest = Math.max(meta.pubDate?.getTime() ?? 0, meta.upDate?.getTime() ?? 0);
        if (!latest || latest < cutoff) continue;
        const isEn = meta.lang === "en";
        const base = isEn ? id.replace(/-en$/, "") : id;
        const distPath = isEn
            ? `${DIST_EN_ARTICLE_DIR}/${base}/index.html`
            : `${DIST_ARTICLE_DIR}/${base}/index.html`;
        if (!(await exists(distPath))) continue;
        urls.push(isEn ? `/en/article/${base}/` : `/article/${base}/`);
    }
    return urls;
}

/** --all mode: extract all indexable URLs from the dist sitemap (for initial bootstrap) */
async function collectAllUrls() {
    for (const file of ["dist/sitemap-0.xml", "dist/sitemap.xml"]) {
        if (!(await exists(file))) continue;
        const xml = await readFile(file, "utf8");
        return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    }
    return [];
}

async function main() {
    loadEnvFile();
    const args = new Set(process.argv.slice(2));
    const dryRun = args.has("--dry-run");
    const all = args.has("--all");

    const key = (process.env.INDEXNOW_KEY || process.env.INDEXNOW_API_KEY || "").trim();
    if (!key) {
        console.log("⚠ INDEXNOW_KEY not configured, skipping SEO active push");
        return;
    }

    const siteUrl = await readSiteUrl();
    if (!siteUrl) {
        console.warn(
            "⚠ SITE_URL not configured and cannot read site URL from src/config/site.ts, skipping push",
        );
        return;
    }

    const sinceHours = Number(process.env.INDEXNOW_SINCE_HOURS) || SINCE_HOURS_DEFAULT;
    const urls = all
        ? await collectAllUrls()
        : (await collectWindowUrls(sinceHours)).map((p) => siteUrl + p);

    if (urls.length === 0) {
        console.log(`ℹ ${all ? "--all" : `last ${sinceHours} hours`} No pending URLs, skipping`);
        return;
    }

    console.log(`→ IndexNow planning to submit ${urls.length} URLs${dryRun ? " (dry-run)" : ""}`);
    if (dryRun) {
        for (const u of urls.slice(0, 200)) console.log(`  ${u}`);
        return;
    }

    // IndexNow (api.indexnow.org fans out to all participating engines; all 200/202 are accepted)
    try {
        const res = await fetch("https://api.indexnow.org/indexnow", {
            method: "POST",
            headers: { "Content-Type": "application/json; charset=utf-8" },
            body: JSON.stringify({
                host: new URL(siteUrl).host,
                key,
                keyLocation: `${siteUrl}/${key}.txt`,
                urlList: urls,
            }),
            signal: AbortSignal.timeout(REQUEST_TIMEOUT),
        });
        console.log(`✓ IndexNow submission complete: HTTP ${res.status} (${urls.length} items)`);
    } catch (err) {
        console.warn(`⚠ IndexNow submission failed:${err.message}`);
    }

    // Baidu regular indexing (optional)
    const baiduToken = (process.env.BAIDU_TOKEN || "").trim();
    if (baiduToken) {
        try {
            const res = await fetch(
                `http://data.zz.baidu.com/urls?site=${encodeURIComponent(siteUrl)}&token=${baiduToken}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "text/plain" },
                    body: urls.join("\n"),
                    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
                },
            );
            const body = await res.text();
            console.log(`✓ Baidu submission complete: HTTP ${res.status} ${body.slice(0, 200)}`);
        } catch (err) {
            console.warn(`⚠ Baidu submission failed:${err.message}`);
        }
    }
}

await main();
