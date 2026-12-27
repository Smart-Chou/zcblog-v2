/**
 * fetch-friends.mjs
 * Fetch friend-circle articles from RSSHub foreverblog route, generate friends-articles.json
 *
 * Environment variables (optional):
 *  FOREVERBLOG_RSS_URL — RSS source URL, defaults to rsshub.rssforever.com
 * Usage: node scripts/fetch-friends.mjs
 */

import { writeFile, readFile, mkdir } from "node:fs/promises";
import { loadEnvFile } from "./lib/env.mjs";
import { failFetch, okFetch } from "./lib/fetch-status.mjs";

const DEFAULT_RSS = "https://rsshub.rssforever.com/foreverblog/feeds";
const OUTPUT = "src/data/friends-articles.json";
const FETCH_TIMEOUT = 15000;
const UA = "zcblog/1.0";
const MAX_ITEMS = 20;

// ── Relative time ──

function relativeTime(iso) {
    const diff = (Date.now() - new Date(iso).getTime()) / 1000;
    if (diff < 60) return "just now";
    const mins = Math.floor(diff / 60);
    if (mins < 60) return `${mins} min ago`;
    const hours = Math.floor(diff / 3600);
    if (hours < 24) return `${hours} hours ago`;
    const days = Math.floor(diff / 86400);
    if (days < 30) return `${days} days ago`;
    const months = Math.floor(diff / 2592000);
    return `${months} months ago`;
}

// ── Author name → avatar color (based on name hash) ──

function avatarForName(name) {
    const hue = [...name].reduce((h, c) => h + c.charCodeAt(0), 0) % 360;
    const initial = name.charAt(0);
    const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48">` +
        `<rect width="48" height="48" rx="24" fill="hsl(${hue},55%,60%)"/>` +
        `<text x="24" y="32" text-anchor="middle" fill="white" font-size="22" font-family="sans-serif">${initial}</text>` +
        `</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

// ── Parse RSS <item> ──

function parseItem(itemXml) {
    try {
        const rawTitle =
            (itemXml.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/) ||
                [])[1]?.trim() ?? "";
        const url =
            (itemXml.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/) ||
                [])[1]?.trim() ?? "";
        const dateStr =
            (itemXml.match(/<pubDate>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/pubDate>/) ||
                [])[1]?.trim() ?? "";
        const date = dateStr ? new Date(dateStr).toISOString() : "";

        if (!rawTitle || !url) return null;

        // Author name prefers <dc:creator> (current RSSHub format); falls back to legacy format "Author: Article Title" when missing
        const creator =
            (itemXml.match(/<dc:creator>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/dc:creator>/) ||
                [])[1]?.trim() ?? "";
        let name = "";
        let title = rawTitle;
        if (creator) {
            name = creator;
        } else {
            const sepIdx = rawTitle.search(/[\uFF1A:]\s/);
            if (sepIdx > 0) {
                name = rawTitle.slice(0, sepIdx).trim();
                title = rawTitle
                    .slice(sepIdx + 1)
                    .replace(/^[\uFF1A:]\s*/, "")
                    .trim();
            }
        }

        return { name, title, url, date };
    } catch {
        return null;
    }
}

// ── Main Logic ──

async function main() {
    loadEnvFile();

    const rssUrl = process.env.FOREVERBLOG_RSS_URL || DEFAULT_RSS;

    // Read old data, build name → avatar mapping
    let oldAvatarMap = {};
    try {
        const oldRaw = await readFile(OUTPUT, "utf-8");
        const oldData = JSON.parse(oldRaw);
        for (const item of oldData) {
            if (item.name && item.avatar && !item.avatar.startsWith("data:")) {
                oldAvatarMap[item.name] = item.avatar;
            }
        }
    } catch {
        /* No legacy data, start from scratch */
    }

    // 1. Fetch RSS
    let xml;
    try {
        const res = await fetch(rssUrl, {
            headers: { "User-Agent": UA },
            signal: AbortSignal.timeout(FETCH_TIMEOUT),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        xml = await res.text();
    } catch (err) {
        failFetch(OUTPUT, `RSS fetch failed: ${err.message}`);
        process.exit(0);
    }

    // 2. Parse items
    const raw = [];
    for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
        const item = parseItem(m[1]);
        if (item) raw.push(item);
    }

    if (raw.length === 0) {
        failFetch(OUTPUT, "No valid entries could be parsed");
        process.exit(0);
    }

    // 3. Convert to output format
    const items = raw.slice(0, MAX_ITEMS).map((item) => ({
        name: item.name,
        avatar: oldAvatarMap[item.name] || avatarForName(item.name),
        title: item.title,
        url: item.url,
        updated: relativeTime(item.date),
    }));

    // 4. Write JSON
    await mkdir("src/data", { recursive: true });
    await writeFile(OUTPUT, JSON.stringify(items, null, 4) + "\n", "utf-8");

    okFetch(OUTPUT, `${items.length} entries`);
    console.log(`✅ friends-articles.json updated (${items.length} entries)`);
}

main();
