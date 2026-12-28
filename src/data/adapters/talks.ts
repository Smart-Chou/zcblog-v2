/**
 * talks adapter — sole entry for notes data (M2-6b · P-06)
 *
 * Responsibility boundaries (D-0101-1 "built-in page + data adapter"):
 * - Only perform shape normalization and state judgment, **do not throw exceptions**: any dirty data during build time degrades to status,
 * The page will therefore always return 200 (empty state/error state is page state, not build failure).
 * - Contains no site/private data: site places fetch artifact in `src/data/<talksPage.dataFile>`
 * (default `talks.json`), taken by `loadSiteTalks()` by slot; missing slot = empty state.
 * - Compatible with three historical shapes of Blinko / memos family:
 *  · List: `[ { datetime, content, images[], url } ]` (current site fetch artifact)
 *  · Wrapper: `{ items: [...] }` / `{ data: [...] }` / `{ notes: [...] }`
 *  · API as-is: `{ id, content, createdAt, attachments: [{ url }] }`
 *
 * Why status is "three-state" not "present/absent": error state must be visually distinct from empty state (ops can tell data is broken,
 * Nor the author not having written essays yet), but neither must affect the rest of the page (tag cloud, comments work as usual).
 */

/** One essay (the minimal contract after adapter normalization; the page only consumes these fields). */
export interface TalkEntry {
    /** Stable id: prefer source id, otherwise hash of "time + body" (for anchors and dedup). */
    id: string;
    /** ISO time; if time cannot be parsed, keep the original string (display as-is on page, no guessing). */
    time: string;
    /** Parsed millisecond timestamp; null = time unparsable (sorts to the end). */
    ts: number | null;
    /** Body (topic tags removed). */
    text: string;
    /** Topic tags (`#travel/zhuhai` preserve hierarchy and order, dedup). */
    tags: string[];
    /** Images: absolute http(s) or site-absolute paths; other shapes discarded. */
    images: string[];
    /** Original link (Blinko share page); non-http(s) discarded. */
    url?: string;
}

export type TalksStatus = "ok" | "empty" | "error";

/** Machine-readable status reason (page picks copy and logs by code, does not show raw English/stack). */
export type TalksIssueCode =
    "slot-disabled" | "source-missing" | "source-empty" | "source-not-array" | "no-valid-entries";

/** One item in the tag cloud (passed to page after count sort). */
export interface TalksTag {
    name: string;
    count: number;
}

export interface TalksFeed {
    status: TalksStatus;
    items: TalkEntry[];
    /** Available item count (= items.length, convenient for templates to avoid recomputing length). */
    total: number;
    /** Number of dropped entries (missing body / invalid time / duplicate). */
    dropped: number;
    /** Tag aggregation (count desc, name asc for ties). */
    tags: TalksTag[];
    /** Time of the latest entry (ISO); null for empty state. */
    newest: string | null;
    /** Reason when not ok, for page copy selection and log troubleshooting. */
    issue?: { code: TalksIssueCode; detail?: string };
}

/** Site data slot filename (under `src/data/`). Only this slot is registered during build. */
export const TALKS_SLOT = "talks.json";

/** Build-time registers only the site essays slot: glob is static, cannot expand by runtime string. */
const SITE_SLOTS = import.meta.glob<{ default: unknown }>("../talks.json", { eager: true });

const SLOT_PREFIX = "../";
const LIST_KEYS = ["default", "items", "data", "notes", "talks", "list", "results"] as const;
const HTTP_PROTOCOLS = new Set(["http:", "https:"]);
const HASHTAG_RE = /#([^\s#]+)/g;

function readText(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed === "" ? undefined : trimmed;
}

/** Only accept http(s); protocol-relative (`//host/x`) upgraded to https, other protocols (javascript:/data:) rejected outright. */
function toHttpUrl(value: string): string | undefined {
    const candidate = value.startsWith("//") ? `https:${value}` : value;
    try {
        const parsed = new URL(candidate);
        if (!HTTP_PROTOCOLS.has(parsed.protocol)) return undefined;
        if (!parsed.hostname) return undefined;
        return parsed.toString();
    } catch {
        return undefined;
    }
}

/** Images can be remote or site-absolute paths; `data:` and relative paths are always discarded (render as empty image). */
function toImageSource(value: string | undefined): string | undefined {
    if (!value) return undefined;
    if (value.startsWith("/") && !value.startsWith("//")) return value;
    return toHttpUrl(value);
}

/**
 * Time parsing: first manually parse "YMD + optional HMS" (`2026/6/21 19:58:48` such non-ISO forms
 * rely on V8 engine leniency, cannot depend on it), on failure fall back to `Date.parse` (ISO / RFC).
 * Return ts=null for unparsable — entry is kept, just sorted last and displayed as-is.
 */
function parseTalkTime(value: unknown): { ts: number | null; text: string } {
    if (value instanceof Date) {
        const ts = value.getTime();
        return Number.isFinite(ts) ? { ts, text: value.toISOString() } : { ts: null, text: "" };
    }

    if (typeof value === "number") {
        if (!Number.isFinite(value) || value <= 0) return { ts: null, text: "" };
        // Second-level timestamps (memos/partial Blinko exports) and millisecond-level both accepted
        const ts = value < 1e11 ? value * 1000 : value;
        return { ts, text: new Date(ts).toISOString() };
    }

    const raw = readText(value);
    if (!raw) return { ts: null, text: "" };

    const parts = raw.match(
        /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/,
    );
    if (parts) {
        const date = new Date(
            Number(parts[1]),
            Number(parts[2]) - 1,
            Number(parts[3]),
            Number(parts[4] ?? 0),
            Number(parts[5] ?? 0),
            Number(parts[6] ?? 0),
        );
        const ts = date.getTime();
        if (Number.isFinite(ts)) return { ts, text: date.toISOString() };
    }

    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) return { ts: parsed, text: new Date(parsed).toISOString() };
    return { ts: null, text: raw };
}

/** Stable id: djb2 variant, short and stable (same data built twice must hit same anchor). */
function hashId(input: string): string {
    let hash = 5381;
    for (let index = 0; index < input.length; index += 1) {
        hash = ((hash << 5) + hash + input.charCodeAt(index)) >>> 0;
    }
    return `talk-${hash.toString(36)}`;
}

/** Extract `#topic`: preserve hierarchy (`#travel/zhuhai`), dedup and keep order. */
function extractTags(text: string): string[] {
    const tags: string[] = [];
    for (const match of text.matchAll(HASHTAG_RE)) {
        const tag = match[1]
            ?.replace(/[)\uFF09\]\u3011,\uFF0C\u3002.!\uFF01?\uFF1F:\uFF1A;\uFF1B"']+$/u, "")
            .trim();
        if (!tag) continue;
        if (!tags.includes(tag)) tags.push(tag);
    }
    return tags;
}

/** Body after removing topic tags: collapse extra blank lines to avoid large blank areas in cards. */
function stripTags(text: string): string {
    return text
        .replace(HASHTAG_RE, "")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

/** Image field may be string array, or `{ url }` / `{ path }` / `{ src }` object arrays. */
function readImages(record: Record<string, unknown>): string[] {
    const raw =
        record.images ??
        record.attachments ??
        record.files ??
        record.photos ??
        record.media ??
        null;
    if (!raw) return [];

    const list = Array.isArray(raw) ? raw : [raw];
    const images: string[] = [];
    for (const entry of list) {
        let candidate: string | undefined;
        if (typeof entry === "string") candidate = entry;
        else if (entry && typeof entry === "object") {
            const item = entry as Record<string, unknown>;
            candidate =
                readText(item.url) ??
                readText(item.src) ??
                readText(item.path) ??
                readText(item.preview) ??
                readText(item.name);
        }
        const image = toImageSource(candidate);
        if (image && !images.includes(image)) images.push(image);
    }
    return images;
}

/** Explicit tags field (string or `{ name }`) merged with body topics. */
function readExplicitTags(record: Record<string, unknown>): string[] {
    const raw = record.tags ?? record.tag ?? null;
    if (!raw) return [];
    const list = Array.isArray(raw) ? raw : [raw];
    const tags: string[] = [];
    for (const entry of list) {
        const candidate =
            typeof entry === "string"
                ? entry
                : entry && typeof entry === "object"
                  ? readText((entry as Record<string, unknown>).name)
                  : undefined;
        const tag = candidate?.replace(/^#/, "").trim();
        if (tag && !tags.includes(tag)) tags.push(tag);
    }
    return tags;
}

/**
 * Single normalization: missing body → null (caller counts as dropped).
 * Missing time not fatal: keep entry, sort last, better than silently swallowing an essay.
 */
export function normalizeTalk(raw: unknown, index = 0): TalkEntry | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const record = raw as Record<string, unknown>;

    const content =
        readText(record.content) ??
        readText(record.text) ??
        readText(record.body) ??
        readText(record.note);
    if (!content) return null;

    const rawTime =
        record.datetime ??
        record.createdAt ??
        record.created_at ??
        record.time ??
        record.date ??
        record.publishedAt ??
        record.pubDate;
    const { ts, text: time } = parseTalkTime(rawTime);

    const tags = [...readExplicitTags(record)];
    for (const tag of extractTags(content)) if (!tags.includes(tag)) tags.push(tag);

    const text = stripTags(content) || content.trim();
    const id =
        readText(record.id) ??
        readText(record.key) ??
        readText(record.slug) ??
        hashId(`${time}|${text}|${index}`);

    const url = toHttpUrl(
        readText(record.url) ??
            readText(record.shareUrl) ??
            readText(record.link) ??
            readText(record.sourceUrl) ??
            "",
    );

    return {
        id,
        time,
        ts,
        text,
        tags,
        images: readImages(record),
        ...(url ? { url } : {}),
    };
}

type ListRead = { list: unknown[]; code?: undefined } | { list: null; code: TalksIssueCode | null };

/** Unwrap: array used directly; object finds an array by default/items/data/.... */
function readList(raw: unknown): ListRead {
    if (raw === undefined || raw === null) return { list: null, code: null };
    if (Array.isArray(raw)) return { list: raw };
    if (typeof raw === "object") {
        const record = raw as Record<string, unknown>;
        for (const key of LIST_KEYS) {
            if (!(key in record)) continue;
            const value = record[key];
            if (Array.isArray(value)) return { list: value };
            if (value === undefined || value === null) return { list: null, code: null };
            return { list: null, code: "source-not-array" };
        }
        // Empty object / unrecognized object: treated as "site hasn't fetched data yet", not an error
        return { list: null, code: null };
    }
    return { list: null, code: "source-not-array" };
}

/** Tag aggregation: count desc, same count name asc (stable build result, no engine sort variance). */
function summarizeTags(items: TalkEntry[]): TalksTag[] {
    const counts = new Map<string, number>();
    for (const item of items) {
        for (const tag of item.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return [...counts.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function emptyFeed(code: TalksIssueCode = "source-missing"): TalksFeed {
    return {
        status: "empty",
        items: [],
        total: 0,
        dropped: 0,
        tags: [],
        newest: null,
        issue: { code },
    };
}

function errorFeed(code: TalksIssueCode, detail?: string): TalksFeed {
    return {
        status: "error",
        items: [],
        total: 0,
        dropped: 0,
        tags: [],
        newest: null,
        issue: { code, ...(detail ? { detail } : {}) },
    };
}

/**
 * Pure function entry: consumes arbitrary site-injected value, emits one of three states. Never throws.
 *
 * @param raw Site data (usually JSON module default)
 * @param options.minItems Below this count treated as empty state (default 1)
 */
export function loadTalks(raw: unknown, options: { minItems?: number } = {}): TalksFeed {
    const minItems = options.minItems ?? 1;
    const { list, code } = readList(raw);

    if (code) return errorFeed(code, `expected an array, got ${typeof raw}`);
    if (!list) return emptyFeed("source-missing");
    if (list.length === 0) return emptyFeed("source-empty");

    const seen = new Set<string>();
    const items: TalkEntry[] = [];
    let dropped = 0;

    list.forEach((entry, index) => {
        const talk = normalizeTalk(entry, index);
        if (!talk) {
            dropped += 1;
            return;
        }
        if (seen.has(talk.id)) {
            dropped += 1;
            return;
        }
        seen.add(talk.id);
        items.push(talk);
    });

    if (items.length === 0) {
        return errorFeed(
            "no-valid-entries",
            `${list.length} entr${list.length === 1 ? "y" : "ies"} rejected`,
        );
    }
    if (items.length < minItems) return emptyFeed("source-empty");

    // Time desc; unparsable-time entries sink to bottom but keep input order (stable sort)
    const sorted = items
        .map((item, index) => ({ item, index }))
        .sort((a, b) => {
            if (a.item.ts === null && b.item.ts === null) return a.index - b.index;
            if (a.item.ts === null) return 1;
            if (b.item.ts === null) return -1;
            return b.item.ts - a.item.ts || a.index - b.index;
        })
        .map((entry) => entry.item);

    const newest = sorted.find((item) => item.ts !== null)?.time ?? null;

    return {
        status: "ok",
        items: sorted,
        total: sorted.length,
        dropped,
        tags: summarizeTags(sorted),
        newest,
    };
}

/** Build-time fixture: CI/acceptance need to preview empty and error states, but must not modify site data. */
export function staticFeed(state: "empty" | "error"): TalksFeed {
    return state === "error"
        ? errorFeed("no-valid-entries", "PUBLIC_TALKS_STATE=error (build-time fixture)")
        : emptyFeed("source-empty");
}

/**
 * Build-time state switch (for acceptance/preview): `PUBLIC_TALKS_STATE=empty|error`.
 * Only affects page state, not data files, so both states can be screenshotted/axe-tested in real builds.
 */
function previewState(): "empty" | "error" | null {
    const env = (import.meta as ImportMeta & { env?: Record<string, unknown> }).env;
    const value = env?.PUBLIC_TALKS_STATE;
    return value === "empty" || value === "error" ? value : null;
}

/**
 * Read from site-configured slots:
 * - `file` is empty string -> slot not enabled (empty state), build passes;
 * - Slot file missing (glob no match) -> empty state, build passes;
 * - File exists but content bad → error state.
 */
export function loadSiteTalks(file: string | undefined = TALKS_SLOT): TalksFeed {
    const forced = previewState();
    if (forced) return staticFeed(forced);
    if (!file) return emptyFeed("slot-disabled");

    const module = SITE_SLOTS[`${SLOT_PREFIX}${file}`];
    return loadTalks(module?.default);
}
