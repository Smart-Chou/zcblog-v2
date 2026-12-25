/**
 * fetch-talks.mjs
 * Fetch public notes from Blinko REST API, generate talks.json
 *
 * Environment variables: BLINKO_API_URL (Blinko service URL, e.g. https://memos.example.com)
 *  BLINKO_API_TOKEN (Blinko Settings → API Token)
 * Usage: node scripts/fetch-talks.mjs
 */

import { writeFile } from "node:fs/promises";
import { loadEnvFile } from "./lib/env.mjs";
import { failFetch, okFetch, skipFetch } from "./lib/fetch-status.mjs";

// Blinko service URL initialized in main() from BLINKO_API_URL
// (Module top-level runs before.env loads; cannot read env vars directly here)
let BLINKO_BASE = "";
let BLINKO_API = "";
const OUTPUT = "src/data/talks.json";

// ── Utility Functions ──

function relativeTime(iso) {
    const diff = (Date.now() - new Date(iso).getTime()) / 1000;
    if (diff < 60) return "just now";
    const units = [
        [3600, 60, "minute"],
        [86400, 3600, "hour"],
        [2592000, 86400, "day"],
        [31104000, 2592000, "month"],
        [Infinity, 31104000, "year"],
    ];
    for (const [max, div, unit] of units) {
        if (diff < max) return `${Math.floor(diff / div)} ${unit} ago`;
    }
}

function formatDate(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Complete protocol + complete domain */
const fullUrl = (raw) => {
    if (raw.startsWith("http://") || raw.startsWith("https://")) {
        return raw.replace(/^http:/, "https:");
    }
    return BLINKO_BASE + (raw.startsWith("/") ? "" : "/") + raw;
};

/** Extract all image URLs from notes */
function extractImages(note) {
    const urls = [];

    // Structured attachments
    for (const a of note.attachments || []) {
        if (
            a.mimeType?.startsWith("image/") ||
            /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(a.fileName || a.path || "")
        ) {
            urls.push(fullUrl(a.url || a.path));
        }
    }

    // Markdown fallback
    for (const [, url] of (note.content || "").matchAll(/!\[.*?\]\(([^)\s]+)\)/g)) {
        urls.push(fullUrl(url));
    }

    return [...new Set(urls)];
}

// ── Main Logic ──

async function main() {
    loadEnvFile();

    BLINKO_BASE = (process.env.BLINKO_API_URL ?? "").replace(/\/+$/, "");
    BLINKO_API = `${BLINKO_BASE}/api/v1/note/list`;

    const TOKEN = process.env.BLINKO_API_TOKEN;
    if (!TOKEN || !BLINKO_BASE) {
        skipFetch(OUTPUT, "BLINKO_API_URL or BLINKO_API_TOKEN is not set");
    }

    // Paginated fetch of all public notes
    const allNotes = [];
    let page = 1;
    const PAGE_SIZE = 50;

    try {
        while (true) {
            const res = await fetch(BLINKO_API, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${TOKEN}`,
                },
                body: JSON.stringify({
                    isShare: true,
                    isRecycle: false,
                    isArchived: false,
                    orderBy: "desc",
                    size: PAGE_SIZE,
                    page,
                }),
                signal: AbortSignal.timeout(10000),
            });

            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const pageData = await res.json();

            if (!Array.isArray(pageData) || pageData.length === 0) break;
            allNotes.push(...pageData);

            if (pageData.length < PAGE_SIZE) break;
            page++;
        }
    } catch (err) {
        failFetch(OUTPUT, `Blinko API fetch failed: ${err.message}`);
        process.exit(0);
    }

    if (allNotes.length === 0) {
        failFetch(OUTPUT, "Unexpected API response shape (no notes returned)");
        process.exit(0);
    }

    // Keep only truly public notes (no password, not expired)
    const publicNotes = allNotes.filter(
        (n) =>
            n.isShare &&
            !n.sharePassword &&
            (!n.shareExpiryDate || new Date(n.shareExpiryDate) > new Date()),
    );

    if (publicNotes.length === 0) {
        failFetch(OUTPUT, "No valid public notes found");
        process.exit(0);
    }

    const items = publicNotes.map((n) => {
        const iso = n.createdAt || n.updatedAt;
        const images = extractImages(n);

        return {
            datetime: formatDate(iso),
            display: relativeTime(iso),
            url: `${BLINKO_BASE}/share/${n.shareEncryptedUrl || n.id}`,
            content: n.content || "",
            sortDate: new Date(iso).toISOString(),
            ...(images.length > 0 && { images }),
        };
    });

    items.sort((a, b) => new Date(b.sortDate).getTime() - new Date(a.sortDate).getTime());

    // Remove internal fields used only for sorting
    for (const item of items) delete item.sortDate;

    await writeFile(OUTPUT, JSON.stringify(items, null, 2) + "\n", "utf-8");
    okFetch(OUTPUT, `${items.length} entries`);
    console.log(`✅ talks.json updated (${items.length} entries)`);
}

main();
