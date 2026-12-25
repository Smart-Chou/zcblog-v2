/**
 * Friends adapter -- sole entry point for friend link data (M2-6a · P-05)
 *
 * Responsibility boundaries (D-0101-1 "built-in page + data adapter"):
 * - Only perform shape normalization and state judgment, **do not throw exceptions**: any dirty data during build time degrades to status,
 * The page will therefore always return 200 (empty state/error state is page state, not build failure).
 * - Contains no site/private data: the site places its own JSON in `src/data/<friendsPage.dataFile>`
 * (default `friends.json`), taken by `loadSiteFriends()` by slot; missing slot = empty state.
 * - Compatible with two historical shapes:
 *  · Site friend links: `{ id, link, avatar, style }` (style is old inline colors, deprecated, not read)
 *  · Generic/injected: `{ name, url, avatar?, description? }`, also accepts `{ items: [...] }` wrapper
 *
 * Why status is "three-state" not "present/absent": error state must be visually distinct from empty state (ops can tell data is broken,
 * Not that the site hasn't made friends yet, but neither may affect the rest of the page (apply entry, comments still render).
 *
 * M8-5b Apply the same criteria to the "Friends Circle Article Snapshots" (`friends-articles.json` produced by fetch-friends.mjs):
 * Snapshot missing/corrupted/expired must not blow up the build; expiry and failure degrade to state (see end of file).
 */

import { statSync } from "node:fs";
import { resolve } from "node:path";

/** One friend link (minimum contract after adapter normalization; page only consumes these fields). */
export interface FriendLink {
    /** Site name; historical data's `id` may be `@handle`, keep as-is. */
    name: string;
    /** Absolute http(s) URL; protocol-relative form gets upgraded to https. */
    url: string;
    /** Avatar: http(s) / data:image / site-internal absolute path; invalid values discarded (page falls back to initial). */
    avatar?: string;
    /** One-line description; usually absent in site data, page falls back to showing host. */
    description?: string;
}

export type FriendsStatus = "ok" | "empty" | "error";

/** Machine-readable status reason (page picks copy by code, does not show raw English/stack). */
export type FriendsIssueCode =
    "slot-disabled" | "source-missing" | "source-empty" | "source-not-array" | "no-valid-entries";

export interface FriendsFeed {
    status: FriendsStatus;
    items: FriendLink[];
    /** Available item count (= items.length, convenient for templates to avoid recomputing length). */
    total: number;
    /** Dropped item count (missing fields / non-http(s) / duplicate URL). */
    dropped: number;
    /** Reason when not ok, for page copy selection and log troubleshooting. */
    issue?: { code: FriendsIssueCode; detail?: string };
}

/** Site data slot filename (under `src/data/`). Only this slot is registered during build. */
export const FRIENDS_SLOT = "friends.json";

/** Build-time only registers this one slot for site friend links: glob is static, cannot expand by runtime string. */
const SITE_SLOTS = import.meta.glob<{ default: unknown }>("../friends.json", { eager: true });

const SLOT_PREFIX = "../";
const LIST_KEYS = ["default", "items", "friends", "list"] as const;
const HTTP_PROTOCOLS = new Set(["http:", "https:"]);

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

/** Avatar can be remote image, inline SVG (data:image/...), or site-internal absolute path; other shapes discarded. */
function toAvatar(value: string | undefined): string | undefined {
    if (!value) return undefined;
    if (value.startsWith("/") && !value.startsWith("//")) return value;
    if (/^data:image\/[a-z+.-]+[;,]/i.test(value)) return value;
    return toHttpUrl(value);
}

/** Dedup key: host + path (ignore case and trailing slash), query/hash not included. */
function dedupeKey(url: string): string {
    try {
        const parsed = new URL(url);
        const path = parsed.pathname.replace(/\/+$/, "");
        return `${parsed.host.toLowerCase()}${path.toLowerCase()}`;
    } catch {
        return url.toLowerCase();
    }
}

/**
 * Single normalization: missing name/missing URL/non-http(s) → null (caller counts as dropped).
 * Do not read `style`: old data's inline colors bypass theme and contrast checks; from P-05 unified coloring by token.
 */
export function normalizeFriend(raw: unknown): FriendLink | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const record = raw as Record<string, unknown>;

    const name = readText(record.name) ?? readText(record.id) ?? readText(record.title);
    const rawUrl = readText(record.url) ?? readText(record.link);
    if (!name || !rawUrl) return null;

    const url = toHttpUrl(rawUrl);
    if (!url) return null;

    const avatar = toAvatar(
        readText(record.avatar) ?? readText(record.avatarUrl) ?? readText(record.image),
    );
    // title already used for name fallback; description only accepts explicit field to avoid RSS entry article titles becoming description.
    const description =
        readText(record.description) ?? readText(record.desc) ?? readText(record.intro);

    return {
        name,
        url,
        ...(avatar ? { avatar } : {}),
        ...(description ? { description } : {}),
    };
}

type ListRead =
    { list: unknown[]; code?: undefined } | { list: null; code: FriendsIssueCode | null };

/** Unwrap: array used directly; object finds an array by default/items/friends/list. */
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
        // Empty object / unrecognized object: treated as "site hasn't placed data yet", not an error.
        return { list: null, code: null };
    }
    return { list: null, code: "source-not-array" };
}

function emptyFeed(code: FriendsIssueCode = "source-missing"): FriendsFeed {
    return { status: "empty", items: [], total: 0, dropped: 0, issue: { code } };
}

function errorFeed(code: FriendsIssueCode, detail?: string): FriendsFeed {
    return {
        status: "error",
        items: [],
        total: 0,
        dropped: 0,
        issue: { code, ...(detail ? { detail } : {}) },
    };
}

/**
 * Pure function entry: consumes arbitrary site-injected value, emits one of three states. Never throws.
 *
 * @param raw Site data (usually JSON module default)
 * @param options.minItems Below this count treated as empty state (default 1)
 */
export function loadFriends(raw: unknown, options: { minItems?: number } = {}): FriendsFeed {
    const minItems = options.minItems ?? 1;
    const { list, code } = readList(raw);

    if (code) return errorFeed(code, `expected an array, got ${typeof raw}`);
    if (!list) return emptyFeed("source-missing");
    if (list.length === 0) return emptyFeed("source-empty");

    const seen = new Set<string>();
    const items: FriendLink[] = [];
    let dropped = 0;

    for (const entry of list) {
        const friend = normalizeFriend(entry);
        if (!friend) {
            dropped += 1;
            continue;
        }
        const key = dedupeKey(friend.url);
        if (seen.has(key)) {
            dropped += 1;
            continue;
        }
        seen.add(key);
        items.push(friend);
    }

    if (items.length === 0) {
        return errorFeed(
            "no-valid-entries",
            `${list.length} entr${list.length === 1 ? "y" : "ies"} rejected`,
        );
    }
    if (items.length < minItems) return emptyFeed("source-empty");

    return { status: "ok", items, total: items.length, dropped };
}

/** Build-time fixture: CI/acceptance need to preview empty and error states, but must not modify site data. */
export function staticFeed(state: "empty" | "error"): FriendsFeed {
    return state === "error"
        ? errorFeed("no-valid-entries", "PUBLIC_FRIENDS_STATE=error (build-time fixture)")
        : emptyFeed("source-empty");
}

/**
 * Build-time state switch (for acceptance/preview): `PUBLIC_FRIENDS_STATE=empty|error`.
 * Only affects page state, not data files, so both states can be screenshotted/axe-tested in real builds.
 */
function previewState(): "empty" | "error" | null {
    const env = (import.meta as ImportMeta & { env?: Record<string, unknown> }).env;
    const value = env?.PUBLIC_FRIENDS_STATE;
    return value === "empty" || value === "error" ? value : null;
}

/**
 * Read from site-configured slots:
 * - `file` is empty string -> slot not enabled (empty state), build passes;
 * - Slot file missing (glob no match) -> empty state, build passes;
 * - File exists but content bad → error state.
 */
export function loadSiteFriends(file: string | undefined = FRIENDS_SLOT): FriendsFeed {
    const forced = previewState();
    if (forced) return staticFeed(forced);
    if (!file) return emptyFeed("slot-disabled");

    const module = SITE_SLOTS[`${SLOT_PREFIX}${file}`];
    return loadFriends(module?.default);
}

/* ──────────────────────────── Friends Circle Article Snapshot (M8-5b) ──────────────────────────── */

/** One friends circle article (minimum contract after `friends-articles.json` normalization, same shape as FriendCard props). */
export interface FriendsArticle {
    site: string;
    title: string;
    url: string;
    updated: string;
    avatar?: string;
}

export type FriendsArticlesIssueCode =
    | "snapshot-missing"
    | "snapshot-empty"
    | "snapshot-corrupt"
    | "snapshot-not-array"
    | "no-valid-articles"
    | "snapshot-fallback";

export interface FriendsArticlesFeed {
    /** Three-state semantics aligned with friend links: ok=usable entries exist (stale counts), empty=snapshot missing/empty, error=snapshot present but unusable. */
    status: FriendsStatus;
    articles: FriendsArticle[];
    total: number;
    dropped: number;
    /** Data itself still usable but exceeds freshness threshold: render normally (last-known-good), do not turn into empty shell. */
    stale: boolean;
    /** Snapshot age (days); null when timestamp unavailable (no freshness judgment). */
    ageDays: number | null;
    maxAgeDays: number;
    source: "snapshot" | "last-known-good" | "none";
    issue?: { code: FriendsArticlesIssueCode; detail?: string };
}

export const FRIENDS_ARTICLES_SLOT = "friends-articles.json";
/** Same caliber as `scripts/verify-data.mjs`'s `maxAgeDays` (7 days). */
export const FRIENDS_ARTICLES_MAX_AGE_DAYS = 7;
export const FRIENDS_ARTICLES_LIMIT = 6;

/**
 * `?raw` instead of static JSON import: static import is a **build failure** when JSON syntax breaks,
 * page cannot get "error state"; `?raw` lets corruption degrade to string → loadFriendsArticles judges.
 */
const ARTICLE_SLOTS = import.meta.glob<string>("../friends-articles.json", {
    eager: true,
    query: "?raw",
    import: "default",
});

/** Single normalization: missing site name/title/non-http(s) URL → null (discard, no half-card). */
export function normalizeFriendsArticle(raw: unknown): FriendsArticle | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const record = raw as Record<string, unknown>;
    const site = readText(record.name) ?? readText(record.site);
    const title = readText(record.title);
    const url = toHttpUrl(readText(record.url) ?? "");
    if (!site || !title || !url) return null;
    const avatar = toAvatar(readText(record.avatar));
    const updated = readText(record.updated) ?? "";
    return { site, title, url, updated, ...(avatar ? { avatar } : {}) };
}

function articlesFeed(
    status: FriendsStatus,
    code: FriendsArticlesIssueCode,
    extra: Partial<FriendsArticlesFeed> = {},
): FriendsArticlesFeed {
    return {
        status,
        articles: [],
        total: 0,
        dropped: 0,
        stale: false,
        ageDays: null,
        maxAgeDays: FRIENDS_ARTICLES_MAX_AGE_DAYS,
        source: "none",
        issue: { code },
        ...extra,
    };
}

/** Snapshot age: file mtime (snapshot only has relative strings like "17 hours ago", no refresh after fetch). */
function snapshotMtimeMs(): number | null {
    try {
        return statSync(resolve(process.cwd(), "src/data", FRIENDS_ARTICLES_SLOT)).mtimeMs;
    } catch {
        return null;
    }
}

/** Last in-process good snapshot: used to top up when current snapshot breaks, otherwise empty/error state. */
let articlesLastGood: FriendsArticlesFeed | null = null;

/**
 * Pure function entry: consumes snapshot raw (string or parsed JSON), emits three states + freshness. Never throws.
 *
 * - Missing / corrupted / non-array / all items illegal → if last-known-good exists reuse (source=last-known-good),
 *  otherwise return explicit empty or error state; neither renders empty shell.
 * - Expired (ageDays > maxAgeDays) → status still ok, `stale=true`, render normally.
 */
export function loadFriendsArticles(
    raw: unknown,
    options: { maxAgeDays?: number; now?: number; snapshotAt?: number | null; limit?: number } = {},
): FriendsArticlesFeed {
    const maxAgeDays = options.maxAgeDays ?? FRIENDS_ARTICLES_MAX_AGE_DAYS;
    const now = options.now ?? Date.now();
    const limit = options.limit ?? FRIENDS_ARTICLES_LIMIT;

    let value = raw;
    let code: FriendsArticlesIssueCode | null = null;
    if (typeof value === "string") {
        try {
            value = JSON.parse(value);
        } catch {
            code = "snapshot-corrupt";
        }
    }
    if (!code && (value === undefined || value === null)) code = "snapshot-missing";
    if (!code && !Array.isArray(value)) code = "snapshot-not-array";

    const seen = new Set<string>();
    const articles: FriendsArticle[] = [];
    let dropped = 0;
    let listLength = 0;

    if (!code) {
        const list = value as unknown[];
        listLength = list.length;
        if (listLength === 0) code = "snapshot-empty";
        for (const entry of list) {
            const article = normalizeFriendsArticle(entry);
            if (!article) {
                dropped += 1;
                continue;
            }
            const key = dedupeKey(article.url);
            if (seen.has(key)) {
                dropped += 1;
                continue;
            }
            seen.add(key);
            articles.push(article);
        }
        if (!code && articles.length === 0) code = "no-valid-articles";
    }

    if (code) {
        if (articlesLastGood) {
            return {
                ...articlesLastGood,
                source: "last-known-good",
                issue: { code: "snapshot-fallback", detail: code },
            };
        }
        const emptyish = code === "snapshot-missing" || code === "snapshot-empty";
        return articlesFeed(emptyish ? "empty" : "error", code, {
            maxAgeDays,
            ...(listLength > 0 ? { dropped } : {}),
        });
    }

    const snapshotAt = options.snapshotAt !== undefined ? options.snapshotAt : snapshotMtimeMs();
    const ageDays = snapshotAt ? Math.max(0, (now - snapshotAt) / 86_400_000) : null;
    const feed: FriendsArticlesFeed = {
        status: "ok",
        articles: articles.slice(0, limit),
        total: Math.min(articles.length, limit),
        dropped,
        stale: ageDays !== null && ageDays > maxAgeDays,
        ageDays,
        maxAgeDays,
        source: "snapshot",
    };
    articlesLastGood = feed;
    return feed;
}

/** Build-time fixture (`PUBLIC_FRIENDS_ARTICLES_STATE=empty|error|stale`): screenshot/axe without modifying data files. */
function articlesPreviewState(): "empty" | "error" | "stale" | null {
    const env = (import.meta as ImportMeta & { env?: Record<string, unknown> }).env;
    const value = env?.PUBLIC_FRIENDS_ARTICLES_STATE;
    return value === "empty" || value === "error" || value === "stale" ? value : null;
}

/**
 * Page single entry: reads `src/data/friends-articles.json` snapshot.
 * Slot missing (glob miss) / build-time fixture will not make `/friends/` fail.
 */
export function loadSnapshotArticles(
    options: { maxAgeDays?: number; now?: number; limit?: number } = {},
): FriendsArticlesFeed {
    const forced = articlesPreviewState();
    const maxAgeDays = options.maxAgeDays ?? FRIENDS_ARTICLES_MAX_AGE_DAYS;
    if (forced === "empty") return articlesFeed("empty", "snapshot-empty", { maxAgeDays });
    if (forced === "error") return articlesFeed("error", "snapshot-corrupt", { maxAgeDays });
    const slot = `${SLOT_PREFIX}${FRIENDS_ARTICLES_SLOT}`;
    if (forced === "stale") {
        const now = options.now ?? Date.now();
        return loadFriendsArticles(ARTICLE_SLOTS[slot], {
            ...options,
            now,
            snapshotAt: now - (maxAgeDays + 1) * 86_400_000,
        });
    }
    return loadFriendsArticles(ARTICLE_SLOTS[slot], options);
}
