/**
 * fetch-douban.mjs
 * Fetch book/movie/music updates from Douban RSS Feed (RSS 2.0), parse, and generate local JSON data files.
 * Parse literals below are Unicode escapes for the Chinese strings Douban emits in its source HTML;
 * the escape form keeps the matching logic intact while the file stays ASCII.
 *
 * Env var: DOUBAN_USER_ID (Douban user ID, see.env)
 * Usage: node scripts/fetch-douban.mjs
 */

import { writeFile, mkdir, readdir, unlink, access } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { loadEnvFile } from "./lib/env.mjs";
import { emptyFetch, failFetch, okFetch, skipFetch } from "./lib/fetch-status.mjs";

const RSS_URL = (userId) => `https://www.douban.com/feed/people/${userId}/interests`;

const OUTPUT_DIR = "src/data";
const DATA_FILE = "src/data/douban.json";
const COVER_DIR = "public/images/douban";
const COVER_WIDTH = 300;
const FETCH_TIMEOUT = 10000;
const UA = "zcblog/1.0";

// Status prefix → status mapping

const STATUS_PREFIXES = [
    { prefix: "\u60f3\u8bfb", status: "wish", type: "book" },
    { prefix: "\u5728\u8bfb", status: "reading", type: "book" },
    { prefix: "\u8bfb\u8fc7", status: "read", type: "book" },
    { prefix: "\u60f3\u770b", status: "wish", type: "movie" },
    { prefix: "\u5728\u770b", status: "watching", type: "movie" },
    { prefix: "\u770b\u8fc7", status: "watched", type: "movie" },
    { prefix: "\u60f3\u542c", status: "wish", type: "music" },
    { prefix: "\u5728\u542c", status: "listening", type: "music" },
    { prefix: "\u542c\u8fc7", status: "listened", type: "music" },
    { prefix: "\u6700\u8fd1\u5728\u8bfb", status: "reading", type: "book" },
    { prefix: "\u6700\u8fd1\u5728\u770b", status: "watching", type: "movie" },
    { prefix: "\u6700\u8fd1\u5728\u542c", status: "listening", type: "music" },
];

/** Douban rating text → star rating */
const RATING_MAP = {
    "\u529b\u8350": 5,
    "\u63a8\u8350": 4,
    "\u8fd8\u884c": 3,
    "\u8f83\u5dee": 2,
    "\u5f88\u5dee": 1,
};

// ── Utility Functions ──

function extractSubjectId(url) {
    const m = url?.match(/\/subject\/(\d+)/);
    return m?.[1] ?? null;
}

export function getType(url) {
    let hostname = "";
    try {
        hostname = new URL(url).hostname;
    } catch {
        return "unknown";
    }
    if (hostname === "movie.douban.com") return "movie";
    if (hostname === "book.douban.com") return "book";
    if (hostname === "music.douban.com") return "music";
    return "unknown";
}

export function sanitizeComment(raw) {
    let out = String(raw ?? "");
    while (/<[^>]*>/.test(out)) {
        out = out.replace(/<[^>]*>/g, "");
    }
    return out.replace(/[<>]/g, "").trim();
}

/** Extract status and clean title from title */
function parseTitle(rawTitle, linkType) {
    for (const { prefix, status, type } of STATUS_PREFIXES) {
        if (rawTitle.startsWith(prefix) && type === linkType) {
            return {
                status,
                title: rawTitle.slice(prefix.length),
            };
        }
    }
    // Fallback: assign default status by link type
    return { status: "", title: rawTitle };
}

/** Extract rating, short review, cover image from description HTML */
function parseDescription(descHtml) {
    // CDATA content is already an HTML fragment
    const imgMatch = descHtml.match(/<img[^>]+src="([^"]+)"/);
    const coverUrl = imgMatch?.[1] ?? "";

    // Rating: "Recommend: Recommend"
    const ratingMatch = descHtml.match(/\u63a8\u8350:\s*([^<\s]+)/);
    let rating = 0;
    if (ratingMatch) {
        rating = RATING_MAP[ratingMatch[1]] ?? 0;
    }

    // Short review: "Note: xxx"
    const commentMatch = descHtml.match(/\u5907\u6ce8:\s*([\s\S]+?)(?:<\/p>|$)/);
    let comment = "";
    if (commentMatch) {
        comment = sanitizeComment(commentMatch[1]);
    }

    return { coverUrl, rating, comment };
}

/** Parse RSS <item> */
function parseItem(itemXml) {
    try {
        const linkMatch = itemXml.match(/<link>([^<]+)<\/link>/);
        const titleMatch = itemXml.match(/<title>([^<]+)<\/title>/);
        const descMatch = itemXml.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/);
        const dateMatch = itemXml.match(/<pubDate>([^<]+)<\/pubDate>/);

        const url = linkMatch?.[1]?.trim() ?? "";
        const subjectId = extractSubjectId(url);
        const type = getType(url);

        if (!subjectId || type === "unknown") return null;

        const rawTitle = titleMatch?.[1]?.trim() ?? "";
        const { status, title } = parseTitle(rawTitle, type);

        let rawCoverUrl = "";
        let rating = 0;
        let comment = "";
        if (descMatch?.[1]) {
            const parsed = parseDescription(descMatch[1]);
            rawCoverUrl = parsed.coverUrl;
            rating = parsed.rating;
            comment = parsed.comment;
        }

        const date = dateMatch?.[1] ? new Date(dateMatch[1]).toISOString() : "";

        return {
            title,
            url,
            subjectId,
            rawCoverUrl,
            cover: "",
            rating,
            status,
            tags: [],
            comment,
            type,
            date,
        };
    } catch {
        return null;
    }
}

// Cover download

async function downloadCover(imageUrl, subjectId) {
    await mkdir(COVER_DIR, { recursive: true });
    const filePath = `${COVER_DIR}/${subjectId}.webp`;
    const publicPath = `/images/douban/${subjectId}.webp`;

    // Skip if already exists
    try {
        await access(filePath);
        return publicPath;
    } catch {
        /* File missing, continue download */
    }

    try {
        const res = await fetch(imageUrl, {
            headers: { Referer: "https://www.douban.com", "User-Agent": UA },
            signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) return "";

        const buffer = Buffer.from(await res.arrayBuffer());
        await sharp(buffer).resize(COVER_WIDTH).webp({ quality: 80 }).toFile(filePath);

        return publicPath;
    } catch {
        return "";
    }
}

// ── Clean up orphaned covers ──

async function cleanOrphanCovers(validSubjectIds) {
    const idSet = new Set(validSubjectIds);
    try {
        const files = await readdir(COVER_DIR);
        for (const f of files) {
            const id = f.replace(/\.webp$/, "");
            if (!idSet.has(id)) {
                await unlink(`${COVER_DIR}/${f}`);
            }
        }
    } catch {
        /* Ignore if directory does not exist */
    }
}

// Write JSON

async function writeJson(filename, data) {
    await mkdir(OUTPUT_DIR, { recursive: true });
    await writeFile(`${OUTPUT_DIR}/${filename}`, JSON.stringify(data, null, 2) + "\n", "utf-8");
}

// ── Main Logic ──

async function main() {
    loadEnvFile();

    const userId = process.env.DOUBAN_USER_ID;
    if (!userId) {
        skipFetch(DATA_FILE, "DOUBAN_USER_ID is not set");
    }

    // 1. Fetch RSS
    const rssUrl = RSS_URL(userId);
    let xml;
    try {
        const res = await fetch(rssUrl, {
            headers: { "User-Agent": UA },
            signal: AbortSignal.timeout(FETCH_TIMEOUT),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        xml = await res.text();
    } catch (err) {
        failFetch(DATA_FILE, `RSS fetch failed: ${err.message}`);
        process.exit(0);
    }

    // 2. Parse items (RSS 2.0 uses <item>, not Atom <entry>)
    const itemCount = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].length;
    if (itemCount === 0) {
        emptyFetch(DATA_FILE, "RSS returned 0 items (no new upstream content)");
        process.exit(0);
    }

    const raw = [];
    for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
        const entry = parseItem(m[1]);
        if (entry) raw.push(entry);
    }

    if (raw.length === 0) {
        failFetch(
            DATA_FILE,
            `RSS returned ${itemCount} items but no valid entries could be parsed`,
        );
        process.exit(0);
    }

    // 3. Bucket by type
    const movies = raw.filter((e) => e.type === "movie");
    const books = raw.filter((e) => e.type === "book");
    const music = raw.filter((e) => e.type === "music");

    // 4. Download covers (skip existing)
    let downloaded = 0;
    for (const e of raw) {
        if (e.rawCoverUrl) {
            e.cover = await downloadCover(e.rawCoverUrl, e.subjectId);
            if (e.cover) downloaded++;
        }
    }

    // 5. Clean up orphan covers
    await cleanOrphanCovers(raw.map((e) => e.subjectId));

    // 6. Merge into single file after removing internal fields
    const clean = (arr) => arr.map(({ subjectId, rawCoverUrl, ...rest }) => rest);

    const sortByDate = (arr) => arr.sort((a, b) => (b.date > a.date ? 1 : -1));

    const all = sortByDate([...clean(books), ...clean(movies), ...clean(music)]);

    await writeJson("douban.json", all);
    okFetch(DATA_FILE, `books:${books.length} movies:${movies.length} music:${music.length}`);

    // 7. Statistics
    console.log(
        `✅ Douban data updated (books:${books.length} movies:${movies.length} music:${music.length} | covers:${downloaded}/${raw.length})`,
    );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
