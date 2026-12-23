/**
 * Presentation-layer entity contract (M2-7a; M2-7b only adds devices / games)
 * ------------------------------------------------------------------
 * Why a separate type layer: presentation pages (projects / skills / devices / games / timeline...) do not go through
 * content collections (`src/content.config.ts` is the article contract; mixing is not allowed); data is hand-written
 * typed files (`src/data/entities/*.ts`). So "where is the schema" must have a definitive answer:
 * It is this file — **type + validation + normalization** all share one source; pages and gates both read from here.
 *
 * Three-state semantics (following the M2-6a/M2-6b adapter convention):
 * ok Data available
 * empty File exists but has no entries (including site explicitly disabled) → Page shows empty state, route returns 200
 * error Invalid data shape (or all entries discarded) → Page shows error state + reason code
 * normalize **never throws exceptions**: bad entries are discarded and counted in `dropped`; a single dirty entry will not cause a 500 error for the entire page.
 * gate (`scripts/gates/verify-entities.mjs`) is the opposite—`dropped > 0` means FAIL.
 * This boundary is the core of this contract: runtime tolerance, CI strictness.
 *
 * This file imports nothing: data files only `import type` them, and the gate transpiles both into
 * ESM in node runs directly, so functions here must be pure.
 */

/**
 * Contract version; increment +1 on breaking schema changes; the gate will log this.
 * v2 (M8-1a) is additive only: 17 optional fields for Project / Device / Skill + `EntityLink.kind?`,
 * all present-only—missing fields default to v1 behavior, old data passes as-is (`dropped = 0` is a hard assertion).
 * Two subtractions: no `Device.yearPurchased` (`since` now calculates years), and `links` does not change shape.
 */
export const ENTITY_CONTRACT_VERSION = 2;

/** Data freshness threshold (days). Exceeding this triggers a warning, not a fail (14 §7 hard rule 3). */
export const ENTITY_FRESHNESS_DAYS = 180;

/**
 * Language of entity data (`LocalizedText` only contains zh / en fields).
 *
 * ⚠️ M2-11a: Relaxed from `"zh" | "en"` to **any UI language string**. Reason: entity page
 * `locale` parameters come from `getLocale()`; after registry adds zh-TW / ja / ko / fr, it becomes 6
 * values; M2-11b expands to 10 (+ de / es / pt-BR / ru) similarly. Meanwhile, `pick()` and each
 * `*Label()` implementation already follow "non-en defaults to zh".
 * Relaxing types does not change rendering (zh/en is byte-for-byte consistent; new languages fallback to Chinese).
 * Data side still only has zh/en bilingual fields—`LocalizedText` and validation logic remain unchanged.
 */
export type EntityLocale =
    "zh" | "en" | "zh-TW" | "ja" | "ko" | "fr" | "de" | "es" | "pt-BR" | "ru";

/** Site bilingual fields: both languages are required; missing one triggers a gate failure (prevents en pages from falling back to Chinese). */
export interface LocalizedText {
    zh: string;
    en: string;
}

export type EntityKind =
    "projects" | "skills" | "devices" | "games" | "timeline" | "music" | "albums";

export type EntityStatus = "ok" | "empty" | "error";

export type EntityIssueCode =
    | "source-missing"
    | "source-empty"
    | "source-invalid"
    | "entry-dropped"
    | "forced-empty"
    | "forced-error";

export interface EntityIssue {
    code: EntityIssueCode;
    detail?: string;
}

/** normalize artifact: the page reads this exclusively, not the raw data file. */
export interface EntityCollection<T> {
    kind: EntityKind;
    status: EntityStatus;
    items: T[];
    /** Number of entries passing validation (= items.length, used for page data-* and gate). */
    total: number;
    /** Number of discarded bad entries; gate FAILs if > 0. */
    dropped: number;
    /** Discard reasons (max 8, for gate logging, not for the page). */
    problems: string[];
    /** Data "last updated": uses meta.updated; if missing, falls back to the latest updated field in all entries. */
    updated: string | null;
    /** Days since update; null if unparseable. */
    ageDays: number | null;
    /** ageDays > ENTITY_FRESHNESS_DAYS (warning only, does not block build). */
    stale: boolean;
    issue?: EntityIssue;
}

/* ───────────────────────── Project ───────────────────────── */

export type ProjectStatus = "active" | "maintained" | "archived";

/** Link semantic tag (v2, optional): visual grouping only; defaults to plain external link. Closed set is intentionally small. */
export type EntityLinkKind = "github" | "demo" | "docs" | "other";

export interface EntityLink {
    /** Link text; technical/site names are not translated; displays exactly as provided. */
    label: string;
    /** Accepts http(s) absolute URLs only; validated by the gate. */
    href: string;
    /** v2 semantic tag; defaults to plain external link. */
    kind?: EntityLinkKind;
}

/** Project KPI (v2): `value` is a pre-formatted numeric string; no unit conversion here. */
export interface ProjectMetric {
    label: LocalizedText;
    /** Display value, ≤12 characters (`99.9` / `1.2k` / `40h`). */
    value: string;
    unit?: string;
}

export interface Project {
    /** Stable key (slug format, lowercase hyphenated); used as page anchor, do not change with title. */
    id: string;
    title: LocalizedText;
    summary: LocalizedText;
    status: ProjectStatus;
    /** Start year/month `YYYY-MM`. */
    started: string;
    /** End year/month `YYYY-MM`; `null` = ongoing. */
    ended?: string | null;
    role?: LocalizedText;
    /** Tech stack (not translated). */
    stack: string[];
    highlights?: LocalizedText[];
    links?: EntityLink[];
    /** v2 content classification: **open collection**, only card kebab slug shape (≤24px); default = not render category chip. */
    category?: string;
    /** v2: home/list top; default = false. */
    featured?: boolean;
    /** v2: Cover (internal `/images/…` or https absolute URL); defaults to v1 no-cover layout. */
    coverImage?: string;
    /** v2: KPI block (≤6 items); defaults to page fallback derived from "status / stack / start year". */
    metrics?: ProjectMetric[];
    /** Entry last updated `YYYY-MM-DD`; freshness is based on it. */
    updated: string;
}

/* ───────────────────────── Skills ───────────────────────── */

/** Four-tier closed set; does not start at 0 to avoid treating "knows a little" as a skill. */
export type SkillLevel = "exploring" | "working" | "solid" | "deep";

export interface Skill {
    name: string;
    level: SkillLevel;
    /** Start year (`YYYY`), optional. */
    since?: string;
    note?: LocalizedText;
    /** v2 displays percentage 0–100: **display aid only, does not replace `level` four tiers**. */
    percent?: number;
    /** v2: tenure 0–60; when absent, page computes from `since` on the fly, not stored. */
    years?: number;
    /** v2: icon sprite id (`collection:name`, e.g. `mingcute:code-line`); hit check runs in gate. */
    icon?: string;
    /** v2: highlight (pinned/bold on skill page); default = false. */
    highlight?: boolean;
    /** v2: related projects (elements must be real `Project.id`); dangling ids cause gate E10 FAIL. */
    relatedProjects?: string[];
    /** v2: related article slug; article lives in private content repo, gate can only WARN, not FAIL. */
    relatedArticles?: string[];
}

export interface SkillGroup {
    id: string;
    title: LocalizedText;
    summary?: LocalizedText;
    items: Skill[];
    updated: string;
}

/* ───────────────────────── Devices ───────────────────────── */

/** Six-category closed set; display order per `DEVICE_CATEGORY_ORDER`. */
export type DeviceCategory = "computer" | "display" | "audio" | "peripheral" | "network" | "other";

/** Three states — no "broken"; device is only in-use / spare / retired. */
export type DeviceStatus = "in-use" | "backup" | "retired";

/** Device spec pairs (v2): `label` is key (untranslated, e.g. `CPU`), `value` is value. */
export interface DeviceSpecPair {
    label: string;
    value: string;
}

export interface Device {
    /** Stable key (slug shape, lowercase hyphen). */
    id: string;
    /** Model or hostname; technical name untranslated (`Intel NUC9` written same in both languages). */
    name: string;
    category: DeviceCategory;
    status: DeviceStatus;
    /** Spec short label (untranslated): CPU / GPU / Memory / OS. At least one. */
    specs: string[];
    /** Why this machine is kept / why replaced — only human sentence on page. */
    note: LocalizedText;
    /** Acquired year-month `YYYY-MM`. */
    since?: string;
    /** Retired year-month `YYYY-MM`; `null` / absent = still in service. Retired must be filled. */
    until?: string | null;
    links?: EntityLink[];
    /** v2: exact model (≤48 chars); default shows `name` when absent. */
    model?: string;
    /** v2: device image (internal `/images/…` or https absolute URL); default = no-image layout. */
    image?: string;
    /** v2: personal rating 1–5, 0.5 step; default = no rating shown (not 0). */
    rating?: number;
    /** v2: affiliate/referral link, **https only**; if present, `affiliateDisclosure` required (compliance). */
    affiliateLink?: string;
    /** v2: affiliate disclosure copy (bilingual, required visible); omit field if no affiliate relationship. */
    affiliateDisclosure?: LocalizedText;
    /** v2: key-value specs (≤8 entries); default = continue rendering `specs[]`. */
    specPairs?: DeviceSpecPair[];
    /** v2: pinned; default = false. */
    featured?: boolean;
    /** Entry last updated `YYYY-MM-DD`. */
    updated: string;
}

/* ───────────────────────── Games ───────────────────────── */

export type GamePlatform = "pc" | "switch" | "playstation" | "xbox" | "mobile" | "vr";

/** Four states; "dropped" not separate — use shelved + note for honesty. */
export type GameStatus = "playing" | "finished" | "shelved" | "backlog";

export interface Game {
    id: string;
    /** Bilingual title: Chinese and original names may both appear on page; bilingual required to prevent EN page falling back to Chinese. */
    title: LocalizedText;
    /** Platforms played, at least one. */
    platforms: GamePlatform[];
    status: GameStatus;
    /** Start/completion year `YYYY`; year only, games don't need day precision. */
    year?: string;
    /** Total hours (integer 1–9999); omit if not tracked, don't write 0. */
    hours?: number;
    /** Integer rating 1–5; omit if not rated (not 0). */
    rating?: number;
    /** One-sentence review (why completed / why shelved). */
    note: LocalizedText;
    updated: string;
}

/* ───────────────────────── Timeline ───────────────────────── */

/**
 * Four closed tags; only visual badges for "what kind of event", not used for grouping (grouped by year).
 * Fewer tiers more stable: no "other" fallback bucket; events that don't fit shouldn't be on timeline.
 */
export type TimelineKind = "build" | "site" | "infra" | "life";

export interface TimelineEvent {
    /** Stable key (slug shape, lowercase hyphen); page anchors and sort fallback both rely on it. */
    id: string;
    /**
     * Event date: `YYYY-MM-DD` (known day) or `YYYY-MM` (known month only).
     * Both precisions valid because chronicles have "project started in year-month" and "cutover at 00:04 on day" at different granularities;
     * If date unknown, write month; don't fake 1st (timeline's easiest fabrication spot).
     */
    date: string;
    title: LocalizedText;
    /** One sentence stating what happened; no emotion, facts only. */
    detail: LocalizedText;
    kind: TimelineKind;
    /** Technical name / version / number (untranslated), e.g. `Astro`, `D-0098`. */
    tags?: string[];
    links?: EntityLink[];
    /** Entry last verified `YYYY-MM-DD`. */
    updated: string;
}

/* ───────────────────────── Music ───────────────────────── */

/** Work type: album / single. EP, live, compilation etc. not included yet — fewer tiers more stable. */
export type MusicFormat = "album" | "single";

/**
 * Playlist entry (work-level, not per-track) —
 * An album or single can be stably tracked (release year, Douban entry); per-track duration/arrangement data unavailable would be fabricated.
 * Playback is **optional capability**: `audio` written enables preview source; absent = only external link, page never loads audio.
 */
export interface MusicTrack {
    /** Stable key (slug shape, lowercase hyphen); used for anchors and e2e assertions. */
    id: string;
    /** Work title (Chinese name as-is, untranslated — translated title isn't the same work). */
    title: string;
    /** Performer(s) (untranslated); multiple separated by ` / `. */
    artist: string;
    format: MusicFormat;
    /** Release year `YYYY`; write year only if only year known. */
    year: string;
    /** Site-internal cover path (`/images/...`, static image existing at build); default = no cover rendered. */
    cover?: string;
    /** One sentence "why it's on this playlist". */
    note: LocalizedText;
    /**
     * Optional preview source: **https absolute URL only**.
     * Site does not self-host audio (M2 boundary), so default = this relation has only external link;
     * Presence of this field directly decides whether `<audio>` appears on page — zero requests in closed state rely on it.
     */
    audio?: string;
    links?: EntityLink[];
    /** Entry last verified `YYYY-MM-DD`. */
    updated: string;
}

/* ───────────────────────── Album ───────────────────────── */

/**
 * Location keys (closed set): only cities that actually appear in the data; each additional entry must have a corresponding image.
 * Display name follows `ALBUM_PLACE_LABEL`; Chinese names written as-is, English uses standard spelling.
 */
export type AlbumPlace = "shenzhen" | "guangzhou" | "huizhou" | "wuhan" | "qingyuan";

/**
 * Album entry — one album = one trip (or one street walk).
 *
 * Photos store only **image-host relative paths** (no extension, no width): thumbnails and originals are computed on the page by
 * `getPicImageUrl(path, width)`. Storing any width in the data equals hard-coding the "thumbnail address"
 * when the original is already stored — that's fake separation, not real separation.
 */
export interface Album {
    /**
     * Stable key: reuse existing album id from URLs (`shenzhen_feng-huang-shan`),
     * so this entity's id may contain underscores — changing the slug rule equals changing the live URL.
     */
    id: string;
    /** Album name: Chinese written as-is, English uses common translation (Fenghuang Mountain → Fenghuang Mountain). */
    name: LocalizedText;
    place: AlbumPlace;
    /**
     * Image-host path list (order = list order = page order). Cover = `photos[0]`,
     * count = `photos.length`, shoot date = filename timestamp; none of the three stored as separate fields.
     */
    photos: string[];
    /** Entry last verified `YYYY-MM-DD`. */
    updated: string;
}

/* ───────────────────────── Collection Meta ───────────────────────── */

/**
 * Each data file exports exactly one meta.
 * `owner` is Rule 4 of 14 §7 "assigned to person"; `source` explains data provenance (hand-written / imported / imported then manually edited).
 */
export interface EntityMeta {
    /** `YYYY-MM-DD`; freshness gate anchor. */
    updated: string;
    /**
     * **Required** (M2-7b co-sign requirement): broken data must have someone who can be @-mentioned.
     * Optional would let "two copies written, new data missed" rely forever on conscience; E2 now judges directly.
     */
    owner: string;
    source?: string;
}

/** Meta required fields; gate E8 per-field deletion self-check must stay in sync with `validateMeta`. */
export const META_REQUIRED_FIELDS = ["updated", "owner"] as const;

/* ───────────────────────── Validators ───────────────────────── */

const ISO_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const ISO_DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const YEAR = /^\d{4}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HTTP = /^https?:\/\/[^\s]+$/;
const HTTPS = /^https:\/\/[^\s]+$/;
/** Site-internal static image path: present under public/ at build time, with extension; blocks `/assets/x.mp3`-style sloppy writes. */
const SITE_IMAGE = /^\/[a-z0-9][a-z0-9/_.-]*\.(?:webp|avif|png|jpe?g|svg)$/i;
/** Icon sprite id (`collection:name` shape); closed-set membership checked by gate, contract zero-dependency. */
const ICON_ID = /^[a-z0-9][a-z0-9-]*:[a-z0-9][a-z0-9-]*$/;

/** v2 display cap; same source as docs/28 §2.1, changing here requires doc update (gate report quotes these numbers verbatim). */
const CATEGORY_MAX = 24;
const METRIC_MAX = 6;
const METRIC_VALUE_MAX = 12;
const MODEL_MAX = 48;
const SPEC_PAIR_MAX = 8;
/**
 * Image-host photo path: starts with `/`, **no extension**, `..` not allowed (image-host address is extensionless key).
 * Uppercase letters are real (camera-exported `CRnall_` / `IMG_` / `MVIMG_`), cannot be forced lowercase.
 */
const PIC_PATH =
    /^\/(?!.*\.\.)(?!.*\.(?:jpe?g|png|webp|avif|heic|gif)$)[A-Za-z0-9][A-Za-z0-9/_.-]*$/;
/** Album id: reuse existing URL, underscores allowed (slug shape + `_`). */
const ALBUM_ID = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

const PROJECT_STATUSES: readonly ProjectStatus[] = ["active", "maintained", "archived"];
const SKILL_LEVELS: readonly SkillLevel[] = ["exploring", "working", "solid", "deep"];
const DEVICE_CATEGORIES: readonly DeviceCategory[] = [
    "computer",
    "display",
    "audio",
    "peripheral",
    "network",
    "other",
];
const DEVICE_STATUSES: readonly DeviceStatus[] = ["in-use", "backup", "retired"];
const GAME_PLATFORMS: readonly GamePlatform[] = [
    "pc",
    "switch",
    "playstation",
    "xbox",
    "mobile",
    "vr",
];
const GAME_STATUSES: readonly GameStatus[] = ["playing", "finished", "shelved", "backlog"];
const TIMELINE_KINDS: readonly TimelineKind[] = ["build", "site", "infra", "life"];
const MUSIC_FORMATS: readonly MusicFormat[] = ["album", "single"];
const ALBUM_PLACES: readonly AlbumPlace[] = [
    "shenzhen",
    "guangzhou",
    "huizhou",
    "wuhan",
    "qingyuan",
];

export const PROJECT_REQUIRED_FIELDS = [
    "id",
    "title",
    "summary",
    "status",
    "started",
    "stack",
    "updated",
] as const;

export const SKILL_GROUP_REQUIRED_FIELDS = ["id", "title", "items", "updated"] as const;

export const DEVICE_REQUIRED_FIELDS = [
    "id",
    "name",
    "category",
    "status",
    "specs",
    "note",
    "updated",
] as const;

export const GAME_REQUIRED_FIELDS = [
    "id",
    "title",
    "platforms",
    "status",
    "note",
    "updated",
] as const;

export const TIMELINE_REQUIRED_FIELDS = [
    "id",
    "date",
    "title",
    "detail",
    "kind",
    "updated",
] as const;

export const MUSIC_REQUIRED_FIELDS = [
    "id",
    "title",
    "artist",
    "format",
    "year",
    "note",
    "updated",
] as const;

export const ALBUM_REQUIRED_FIELDS = ["id", "name", "place", "photos", "updated"] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
    typeof value === "string" && value.trim() !== "";

export function isLocalizedText(value: unknown): value is LocalizedText {
    return isRecord(value) && isNonEmptyString(value.zh) && isNonEmptyString(value.en);
}

export function isIsoMonth(value: unknown): value is string {
    return typeof value === "string" && ISO_MONTH.test(value);
}

export function isIsoDay(value: unknown): value is string {
    // Format-only validation insufficient: `2026-02-31` passes regex, but Date.parse silently normalizes to 2026-03-03,
    // so "displayed date" and "freshness-calculation date" drift by days and never error. One round-trip locks it down.
    if (typeof value !== "string" || !ISO_DAY.test(value)) return false;
    const time = Date.parse(`${value}T00:00:00Z`);
    return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function isHttpUrl(value: unknown): value is string {
    return typeof value === "string" && HTTP.test(value);
}

/** Site-internal static image (`/images/…`) or **https** absolute URL; blocks `data:`, relative paths, and plain http. */
export function isImageRef(value: unknown): value is string {
    return typeof value === "string" && (SITE_IMAGE.test(value) || HTTPS.test(value));
}

/** Finite values + closed interval; explicitly rejects `NaN` / `Infinity`. */
const isNumberIn = (value: unknown, min: number, max: number): value is number =>
    typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;

/** Non-empty string and ≤max chars (v2 `model` / `category` length caps shared). */
const isBoundedString = (value: unknown, max: number): value is string =>
    isNonEmptyString(value) && value.length <= max;

/** Lowercase hyphen slug and ≤max chars (`category` such open sets only check shape, not enum). */
const isKebabSlug = (value: unknown, max: number): value is string =>
    isBoundedString(value, max) && SLUG.test(value);

/** 1–5, 0.5 step; `*2` integer check avoids floating-point `% 0.5` noise (`4.3 * 2 = 8.6` fails immediately). */
const isRating = (value: unknown): value is number =>
    isNumberIn(value, 1, 5) && (value * 2) % 1 === 0;

/** Only https absolute URLs (affiliate links; images go through `isImageRef`). */
const isHttpsUrl = (value: unknown): value is string =>
    typeof value === "string" && HTTPS.test(value);

/** String array with slug elements (shared by v2 `relatedProjects` / `relatedArticles`). */
const isSlugArray = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every((item) => isNonEmptyString(item) && SLUG.test(item));

/** Link semantic label closed set (v2); only these values may enter `EntityLink.kind`. */
const LINK_KINDS: readonly EntityLinkKind[] = ["github", "demo", "docs", "other"];

/** `EntityLink` shape: label + http(s) href + optional kind (four `links` validations share one copy). */
export function isEntityLink(value: unknown): value is EntityLink {
    if (!isRecord(value)) return false;
    if (!isNonEmptyString(value.label) || !isHttpUrl(value.href)) return false;
    return value.kind === undefined || LINK_KINDS.includes(value.kind as EntityLinkKind);
}

/** Structural issue of a single item; returning empty array = valid. */
export function validateProject(value: unknown): string[] {
    if (!isRecord(value)) return ["Not an object"];

    const problems: string[] = [];
    const at = (field: string) => `projects[${String(value.id ?? "?")}].${field}`;

    if (!isNonEmptyString(value.id) || !SLUG.test(value.id))
        problems.push(`${at("id")} must be a lowercase hyphenated slug`);
    if (!isLocalizedText(value.title))
        problems.push(`${at("title")} requires zh and en non-empty strings`);
    if (!isLocalizedText(value.summary))
        problems.push(`${at("summary")} requires zh and en non-empty strings`);
    if (!PROJECT_STATUSES.includes(value.status as ProjectStatus))
        problems.push(`${at("status")} must be ${PROJECT_STATUSES.join(" / ")}`);
    if (!isIsoMonth(value.started)) problems.push(`${at("started")} must be YYYY-MM`);
    if (value.ended !== undefined && value.ended !== null && !isIsoMonth(value.ended))
        problems.push(`${at("ended")} must be YYYY-MM or null`);
    if (value.role !== undefined && !isLocalizedText(value.role))
        problems.push(`${at("role")} requires zh and en non-empty strings`);
    if (
        !Array.isArray(value.stack) ||
        value.stack.length === 0 ||
        !value.stack.every(isNonEmptyString)
    )
        problems.push(`${at("stack")} must be a non-empty string array (at least one item)`);
    if (
        value.highlights !== undefined &&
        (!Array.isArray(value.highlights) || !value.highlights.every(isLocalizedText))
    )
        problems.push(`${at("highlights")} must be a bilingual entry array`);
    //    v2 optional field: present-only (default always passes, validation shape/range only when present)
    if (value.category !== undefined && !isKebabSlug(value.category, CATEGORY_MAX))
        problems.push(
            `${at("category")} must be a lowercase hyphenated slug (≤${CATEGORY_MAX} characters)`,
        );
    if (value.featured !== undefined && typeof value.featured !== "boolean")
        problems.push(`${at("featured")} Must be a boolean (default false).`);
    if (value.coverImage !== undefined && !isImageRef(value.coverImage))
        problems.push(
            `${at("coverImage")} Must be a station internal image path starting with '/' and containing an extension, or an https:// absolute URL.`,
        );
    if (value.metrics !== undefined) {
        const ok =
            Array.isArray(value.metrics) &&
            value.metrics.length <= METRIC_MAX &&
            value.metrics.every(
                (metric) =>
                    isRecord(metric) &&
                    isLocalizedText(metric.label) &&
                    isNonEmptyString(metric.value) &&
                    metric.value.length <= METRIC_VALUE_MAX &&
                    (metric.unit === undefined || isNonEmptyString(metric.unit)),
            );
        if (!ok)
            problems.push(
                `${at("metrics")} Value must be ≤ (upper bound not specified).${METRIC_MAX} Entries require a label (Chinese+English) and a value ≤ (bound unspecified).${METRIC_VALUE_MAX} Character and unit required (unit unspecified).`,
            );
    }
    if (value.links !== undefined) {
        const ok = Array.isArray(value.links) && value.links.every(isEntityLink);
        if (!ok)
            problems.push(`${at("links")} Each item needs a label and a non‑empty http(s) href.`);
    }
    if (!isIsoDay(value.updated))
        problems.push(`${at("updated")} Date must be in YYYY-MM-DD format.`);

    return problems;
}

/** Single skill-group structural issues; empty array return = valid. */
export function validateSkillGroup(value: unknown): string[] {
    if (!isRecord(value)) return ["Not an object"];

    const problems: string[] = [];
    const at = (field: string) => `skills[${String(value.id ?? "?")}].${field}`;

    if (!isNonEmptyString(value.id) || !SLUG.test(value.id))
        problems.push(`${at("id")} must be a lowercase hyphenated slug`);
    if (!isLocalizedText(value.title))
        problems.push(`${at("title")} requires zh and en non-empty strings`);
    if (value.summary !== undefined && !isLocalizedText(value.summary))
        problems.push(`${at("summary")} requires zh and en non-empty strings`);
    if (!isIsoDay(value.updated))
        problems.push(`${at("updated")} Date must be in YYYY-MM-DD format.`);

    if (!Array.isArray(value.items) || value.items.length === 0) {
        problems.push(`${at("items")} Field must be a non‑empty array.`);
        return problems;
    }
    value.items.forEach((item, index) => {
        const where = `${at("items")}[${index}]`;
        if (!isRecord(item)) {
            problems.push(`${where} Not an object`);
            return;
        }
        if (!isNonEmptyString(item.name)) problems.push(`${where}name must be a non‑empty string.`);
        if (!SKILL_LEVELS.includes(item.level as SkillLevel))
            problems.push(`${where}level must be a valid enum value. ${SKILL_LEVELS.join(" / ")}`);
        if (item.since !== undefined && !(typeof item.since === "string" && YEAR.test(item.since)))
            problems.push(`${where}since must be a four‑digit year (YYYY).`);
        if (item.note !== undefined && !isLocalizedText(item.note))
            problems.push(`${where}note must contain two non‑empty strings (Chinese and English).`);
        // ── v2 optional fields: present-only (absent always passes, present triggers validation) ──
        if (item.percent !== undefined && !isNumberIn(item.percent, 0, 100))
            problems.push(
                `${where}percent must be a numeric value between 0 and 100 (helper shown, not substitute for level).`,
            );
        if (item.years !== undefined && !isNumberIn(item.years, 0, 60))
            problems.push(`${where}years must be a number between 0 and 60.`);
        if (item.icon !== undefined && !(typeof item.icon === "string" && ICON_ID.test(item.icon)))
            problems.push(`${where}icon must be a sprite ID shaped like 'mingcute:code-line'.`);
        if (item.highlight !== undefined && typeof item.highlight !== "boolean")
            problems.push(`${where}highlight must be a boolean (default false).`);
        if (item.relatedProjects !== undefined && !isSlugArray(item.relatedProjects))
            problems.push(
                `${where}relatedProjects must be an array of project IDs (lowercase hyphenated slugs).`,
            );
        if (item.relatedArticles !== undefined && !isSlugArray(item.relatedArticles))
            problems.push(
                `${where}relatedArticles must be an array of article slugs (lowercase hyphenated).`,
            );
    });

    return problems;
}

/** Single device structural issues; empty array return = valid. */
export function validateDevice(value: unknown): string[] {
    if (!isRecord(value)) return ["Not an object"];

    const problems: string[] = [];
    const at = (field: string) => `devices[${String(value.id ?? "?")}].${field}`;

    if (!isNonEmptyString(value.id) || !SLUG.test(value.id))
        problems.push(`${at("id")} must be a lowercase hyphenated slug`);
    if (!isNonEmptyString(value.name)) problems.push(`${at("name")} Must be a non‑empty string.`);
    if (!DEVICE_CATEGORIES.includes(value.category as DeviceCategory))
        problems.push(`${at("category")} must be ${DEVICE_CATEGORIES.join(" / ")}`);
    if (!DEVICE_STATUSES.includes(value.status as DeviceStatus))
        problems.push(`${at("status")} must be ${DEVICE_STATUSES.join(" / ")}`);
    if (
        !Array.isArray(value.specs) ||
        value.specs.length === 0 ||
        !value.specs.every(isNonEmptyString)
    )
        problems.push(`${at("specs")} must be a non-empty string array (at least one item)`);
    if (!isLocalizedText(value.note))
        problems.push(`${at("note")} requires zh and en non-empty strings`);
    if (value.since !== undefined && !isIsoMonth(value.since))
        problems.push(`${at("since")} must be YYYY-MM`);
    if (value.until !== undefined && value.until !== null && !isIsoMonth(value.until))
        problems.push(`${at("until")} must be YYYY-MM or null`);
    // Retired but missing retirement date: page displays "Retired · 2024.05 — Present", which is contradictory.
    if (value.status === "retired" && !isIsoMonth(value.until))
        problems.push(
            `${at("until")} When status is retired, must include retirement date (year‑month).`,
        );
    if (isIsoMonth(value.since) && isIsoMonth(value.until) && value.until < value.since)
        problems.push(`${at("until")} Not earlier than since (${value.until} < ${value.since})`);
    //    v2 optional field: present-only (default always passes, validation shape/range only when present)
    if (value.model !== undefined && !isBoundedString(value.model, MODEL_MAX))
        problems.push(
            `${at("model")} Must be a non‑empty string and ≤ (some bound).${MODEL_MAX} character`,
        );
    if (value.image !== undefined && !isImageRef(value.image))
        problems.push(
            `${at("image")} Must be a station internal image path starting with '/' and containing an extension, or an https:// absolute URL.`,
        );
    // 0.5 step see `isRating`: `4.3 * 2 = 8.6` is not an integer → fail validation.
    if (value.rating !== undefined && !isRating(value.rating))
        problems.push(
            `${at("rating")} Must be a number between 1 and 5 inclusive, stepping by 0.5 (do not populate if ungraded).`,
        );
    if (value.affiliateLink !== undefined && !isHttpsUrl(value.affiliateLink))
        problems.push(
            `${at("affiliateLink")} Must be an https:// absolute URL (affiliate links must not use plain HTTP).`,
        );
    if (value.affiliateDisclosure !== undefined && !isLocalizedText(value.affiliateDisclosure))
        problems.push(`${at("affiliateDisclosure")} requires zh and en non-empty strings`);
    // Compliance hard constraint: promotional links must have disclosure copy (must be visible on page); missing either results in failure.
    if (value.affiliateLink !== undefined && value.affiliateDisclosure === undefined)
        problems.push(
            `${at("affiliateDisclosure")} If an affiliateLink exists, must also provide disclosure copy.`,
        );
    if (value.specPairs !== undefined) {
        const ok =
            Array.isArray(value.specPairs) &&
            value.specPairs.length <= SPEC_PAIR_MAX &&
            value.specPairs.every(
                (pair) =>
                    isRecord(pair) && isNonEmptyString(pair.label) && isNonEmptyString(pair.value),
            );
        if (!ok)
            problems.push(
                `${at("specPairs")} Value must be ≤ (upper bound not specified).${SPEC_PAIR_MAX} Provide non‑empty label/value pairs.`,
            );
    }
    if (value.featured !== undefined && typeof value.featured !== "boolean")
        problems.push(`${at("featured")} Must be a boolean (default false).`);
    if (value.links !== undefined) {
        const ok = Array.isArray(value.links) && value.links.every(isEntityLink);
        if (!ok)
            problems.push(`${at("links")} Each item needs a label and a non‑empty http(s) href.`);
    }
    if (!isIsoDay(value.updated))
        problems.push(`${at("updated")} Date must be in YYYY-MM-DD format.`);

    return problems;
}

/** Structure issue for single game record; returning an empty array is valid. */
export function validateGame(value: unknown): string[] {
    if (!isRecord(value)) return ["Not an object"];

    const problems: string[] = [];
    const at = (field: string) => `games[${String(value.id ?? "?")}].${field}`;

    if (!isNonEmptyString(value.id) || !SLUG.test(value.id))
        problems.push(`${at("id")} must be a lowercase hyphenated slug`);
    if (!isLocalizedText(value.title))
        problems.push(`${at("title")} requires zh and en non-empty strings`);
    if (
        !Array.isArray(value.platforms) ||
        value.platforms.length === 0 ||
        !value.platforms.every((platform) => GAME_PLATFORMS.includes(platform as GamePlatform))
    )
        problems.push(
            `${at("platforms")} must be ${GAME_PLATFORMS.join(" / ")} Provide a non‑empty subset of the above label/value pairs.`,
        );
    if (!GAME_STATUSES.includes(value.status as GameStatus))
        problems.push(`${at("status")} must be ${GAME_STATUSES.join(" / ")}`);
    if (value.year !== undefined && !(typeof value.year === "string" && YEAR.test(value.year)))
        problems.push(`${at("year")} Year must be in YYYY format.`);
    if (
        value.hours !== undefined &&
        !(
            typeof value.hours === "number" &&
            Number.isInteger(value.hours) &&
            value.hours >= 1 &&
            value.hours <= 9999
        )
    )
        problems.push(
            `${at("hours")} must be an integer between 1 and 9999 (omit if not counted).`,
        );
    if (
        value.rating !== undefined &&
        !(
            typeof value.rating === "number" &&
            Number.isInteger(value.rating) &&
            value.rating >= 1 &&
            value.rating <= 5
        )
    )
        problems.push(`${at("rating")} integer must be between 1 and 5 inclusive (exclude 0).`);
    if (!isLocalizedText(value.note))
        problems.push(`${at("note")} requires zh and en non-empty strings`);
    if (!isIsoDay(value.updated))
        problems.push(`${at("updated")} Date must be in YYYY-MM-DD format.`);

    return problems;
}

/** `YYYY-MM` or `YYYY-MM-DD`; both precisions are valid (see TimelineEvent.date). */
export function isTimelineDate(value: unknown): value is string {
    return isIsoMonth(value) || isIsoDay(value);
}

/** Structure issue for single timeline event; returning an empty array is valid. */
export function validateTimelineEvent(value: unknown): string[] {
    if (!isRecord(value)) return ["Not an object"];

    const problems: string[] = [];
    const at = (field: string) => `timeline[${String(value.id ?? "?")}].${field}`;

    if (!isNonEmptyString(value.id) || !SLUG.test(value.id))
        problems.push(`${at("id")} must be a lowercase hyphenated slug`);
    if (!isTimelineDate(value.date))
        problems.push(
            `${at("date")} Must be YYYY-MM or YYYY-MM-DD (use month only if day unknown)`,
        );
    if (!isLocalizedText(value.title))
        problems.push(`${at("title")} requires zh and en non-empty strings`);
    if (!isLocalizedText(value.detail))
        problems.push(`${at("detail")} requires zh and en non-empty strings`);
    if (!TIMELINE_KINDS.includes(value.kind as TimelineKind))
        problems.push(`${at("kind")} must be ${TIMELINE_KINDS.join(" / ")}`);
    if (
        value.tags !== undefined &&
        (!Array.isArray(value.tags) ||
            value.tags.length === 0 ||
            !value.tags.every(isNonEmptyString))
    )
        problems.push(`${at("tags")} must be a non-empty string array (at least one item)`);
    if (value.links !== undefined) {
        const ok = Array.isArray(value.links) && value.links.every(isEntityLink);
        if (!ok)
            problems.push(`${at("links")} Each item needs a label and a non‑empty http(s) href.`);
    }
    if (!isIsoDay(value.updated))
        problems.push(`${at("updated")} Date must be in YYYY-MM-DD format.`);

    return problems;
}

/** Structure issue for single playlist work; returning an empty array is valid. */
export function validateMusicTrack(value: unknown): string[] {
    if (!isRecord(value)) return ["Not an object"];

    const problems: string[] = [];
    const at = (field: string) => `music[${String(value.id ?? "?")}].${field}`;

    if (!isNonEmptyString(value.id) || !SLUG.test(value.id))
        problems.push(`${at("id")} must be a lowercase hyphenated slug`);
    if (!isNonEmptyString(value.title)) problems.push(`${at("title")} Must be a non‑empty string.`);
    if (!isNonEmptyString(value.artist))
        problems.push(`${at("artist")} Must be a non‑empty string.`);
    if (!MUSIC_FORMATS.includes(value.format as MusicFormat))
        problems.push(`${at("format")} must be ${MUSIC_FORMATS.join(" / ")}`);
    if (!(typeof value.year === "string" && YEAR.test(value.year)))
        problems.push(`${at("year")} Must be YYYY (use year only if only year known)`);
    if (value.cover !== undefined && !SITE_IMAGE.test(String(value.cover)))
        problems.push(
            `${at("cover")} Must be a site-internal image path (starts with /, includes extension); relative paths or external links not accepted`,
        );
    if (!isLocalizedText(value.note))
        problems.push(`${at("note")} requires zh and en non-empty strings`);
    // Audio sources only accept http(s): relative paths cause `<audio src>` to hit the site's static directory,
    // effectively becoming "self-hosted audio," conflicting with M2 boundaries.
    if (value.audio !== undefined && !isHttpUrl(value.audio))
        problems.push(
            `${at("audio")} Must be an absolute http(s) URL (site does not self-host audio; omit if no source)`,
        );
    if (value.links !== undefined) {
        const ok = Array.isArray(value.links) && value.links.every(isEntityLink);
        if (!ok)
            problems.push(`${at("links")} Each item needs a label and a non‑empty http(s) href.`);
    }
    if (!isIsoDay(value.updated))
        problems.push(`${at("updated")} Date must be in YYYY-MM-DD format.`);

    return problems;
}

/** Structure issue for album entries; returning an empty array is valid. */
export function validateAlbum(value: unknown): string[] {
    if (!isRecord(value)) return ["Not an object"];

    const problems: string[] = [];
    const at = (field: string) => `albums[${String(value.id ?? "?")}].${field}`;

    // id allows underscores: URLs already follow this format (`shenzhen_feng-huang-shan`), so do not change live addresses.
    if (!isNonEmptyString(value.id) || !ALBUM_ID.test(value.id))
        problems.push(
            `${at("id")} Must be a lowercase slug (underscores allowed, preserves existing URLs)`,
        );
    if (!isLocalizedText(value.name))
        problems.push(`${at("name")} requires zh and en non-empty strings`);
    if (!ALBUM_PLACES.includes(value.place as AlbumPlace))
        problems.push(`${at("place")} must be ${ALBUM_PLACES.join(" / ")}`);
    if (!Array.isArray(value.photos) || value.photos.length === 0) {
        problems.push(
            `${at("photos")} Must be a non-empty array (do not create entry for empty gallery)`,
        );
    } else {
        if (!value.photos.every((photo) => PIC_PATH.test(String(photo))))
            problems.push(
                `${at("photos")} Each item must be an image-hosting path starting with / (no extension, no width, no..)`,
            );
        if (new Set(value.photos).size !== value.photos.length)
            problems.push(`${at("photos")} Duplicate photos present`);
    }
    if (!isIsoDay(value.updated))
        problems.push(`${at("updated")} Date must be in YYYY-MM-DD format.`);

    return problems;
}

export function validateMeta(value: unknown): string[] {
    if (!isRecord(value)) return ["meta is not an object"];
    const problems: string[] = [];
    if (!isIsoDay(value.updated)) problems.push("meta.updated must be YYYY-MM-DD");
    // Attribution to person (14 §7 rule 4): M2-7b is mandatory; cannot rely on "just writing it down".
    if (!isNonEmptyString(value.owner))
        problems.push("meta.owner required (Rule 14 §7 4: assign to a person)");
    if (value.source !== undefined && !isNonEmptyString(value.source))
        problems.push("meta.source must be a non-empty string");
    return problems;
}

/* ───────────────────────── Entity Spec ───────────────────────── */

/**
 * Optional field declaration (v2, for gate E2b / E9), symmetric with `requiredFields`: contract only declares boundaries and bad values,
 * gate assembles fixtures based on this — mandatory "must fail if deleted", optional "must pass if missing + must validate if present". */
export interface OptionalField {
    /** Field name (for reporting). */
    name: string;
    /** Location path in example; default = name (skill field is under `items[0].`). */
    path?: string;
    /** Value-level boundary: must fail after backfilling (enum out of range / regex / numeric overflow). */
    invalid?: readonly unknown[];
    /** Conditional mandatory / at least one must coexist: E9 generates cross-field contradiction examples based on this. */
    requires?: readonly string[];
    alternatives?: readonly string[];
}

export interface EntitySpec<T> {
    kind: EntityKind;
    /** Structure validation; empty array = pass. */
    validate(value: unknown): string[];
    /** Entry-level last updated date (gate checks freshness per entry based on this). */
    updatedOf(value: T): string | null;
    /** Locate an entry (used by gate for printing and deduplication). */
    keyOf(value: T): string;
    /**
     * Mandatory fields (for gate E8): **must be the ones actually blocked by validate**.
     * Gate deletes fields one by one before validating; if it passes after deletion, this list is out of sync with the validator.
     */
    requiredFields: readonly string[];
    /** v2 optional fields (E2b: default must pass / E9: value-level and cross-field must fail); entities without optional fields use `[]`. */
    optionalFields: readonly OptionalField[];
    /**
     * Minimal valid example (negative baseline for gate E8, not rendered on page).
     * E8 does not hard-code examples: entity contributors write here once, and negative coverage is automatically generated.
     */
    sample(): Record<string, unknown>;
    /**
     * Value-level bad examples (enum out of range / date format / missing nested fields / cross-field contradictions).
     * "Mandatory field deleted" is automatically generated by the gate; no need to repeat here.
     */
    negatives(): ReadonlyArray<readonly [string, Record<string, unknown>]>;
}

/* ───────────────────────── Examples (for gate) ───────────────────────── */

const projectMetricList = (count: number, value = "42"): Record<string, unknown>[] =>
    Array.from({ length: count }, (_, index) => ({
        label: { zh: `Metrics ${index}`, en: `Metric ${index}` },
        value,
    }));

const projectSample = (): Record<string, unknown> => ({
    id: "demo",
    title: { zh: "example", en: "Demo" },
    summary: { zh: "Description", en: "Summary" },
    status: "active",
    started: "2026-01",
    ended: null,
    stack: ["Astro"],
    // v2 optional fields also in examples: E8 deletes non-required fields one by one, still valid; both directions auto-covered.
    category: "site-infra",
    featured: true,
    coverImage: "/images/projects/demo.webp",
    metrics: [{ label: { zh: "Page", en: "Pages" }, value: "42", unit: "Page" }],
    updated: "2026-01-01",
});

const skillGroupSample = (): Record<string, unknown> => ({
    id: "demo",
    title: { zh: "example", en: "Demo" },
    items: [
        {
            name: "Astro",
            level: "solid",
            percent: 85,
            years: 3,
            icon: "mingcute:code-line",
            highlight: true,
            relatedProjects: ["demo"],
            relatedArticles: ["demo-post"],
        },
    ],
    updated: "2026-01-01",
});

const skillItem = (overrides: Record<string, unknown>): Record<string, unknown> => ({
    name: "Astro",
    level: "solid",
    ...overrides,
});

/** Bad-example base for skills: only covers the one field that should be bad in the entry. */
const skillNeg = (overrides: Record<string, unknown>): Record<string, unknown> => ({
    ...skillGroupSample(),
    items: [skillItem(overrides)],
});

/** Bad-example base for devices. */
const deviceNeg = (overrides: Record<string, unknown>): Record<string, unknown> => ({
    ...deviceSample(),
    ...overrides,
});

const nineSpecPairs = (): Record<string, unknown>[] =>
    Array.from({ length: SPEC_PAIR_MAX + 1 }, () => ({ label: "CPU", value: "Demo" }));

/** Promotion disclosure copy ("legal half" in negative examples: link wrong, disclosure correct, to prove link is flagged). */
const DISCLOSURE: LocalizedText = {
    zh: "Contains affiliate link; I may earn a commission after purchase",
    en: "Affiliate link — I may earn a commission",
};

const deviceSample = (): Record<string, unknown> => ({
    id: "demo-box",
    name: "Demo Box",
    category: "computer",
    status: "in-use",
    specs: ["Demo CPU", "16GB"],
    note: { zh: "Example device", en: "Demo device" },
    since: "2024-01",
    // Conditional required fields in **pairs** into examples: missing disclosure alone flagged by `requires`,
    // so E8 "delete non-required fields still valid" exempts these two fields via optionalFields.requires (E2b/E9 both sides verified).
    affiliateLink: "https://example.com/demo-box?tag=demo",
    affiliateDisclosure: DISCLOSURE,
    model: "Demo Box 1",
    image: "/images/devices/demo.webp",
    rating: 4.5,
    specPairs: [{ label: "CPU", value: "Demo CPU" }],
    featured: true,
    updated: "2026-01-01",
});

const gameSample = (): Record<string, unknown> => ({
    id: "demo-game",
    title: { zh: "Example game", en: "Demo Game" },
    platforms: ["pc"],
    status: "finished",
    year: "2025",
    hours: 30,
    rating: 4,
    note: { zh: "Example review", en: "Demo note" },
    updated: "2026-01-01",
});

export const projectSpec: EntitySpec<Project> = {
    kind: "projects",
    validate: validateProject,
    updatedOf: (project) => (isIsoDay(project.updated) ? project.updated : null),
    keyOf: (project) => project.id,
    requiredFields: PROJECT_REQUIRED_FIELDS,
    optionalFields: [
        { name: "category", invalid: ["Site Infra", "a".repeat(25)] },
        { name: "featured", invalid: ["yes"] },
        { name: "coverImage", invalid: ["images/a.webp", "data:image/png;base64,AA"] },
        { name: "metrics", invalid: [projectMetricList(7), projectMetricList(1, "1".repeat(13))] },
    ],
    sample: projectSample,
    negatives: () => [
        ["en is empty string", { ...projectSample(), title: { zh: "example", en: "" } }],
        ["status out of range", { ...projectSample(), status: "doing" }],
        ["started is not YYYY-MM", { ...projectSample(), started: "2026/01" }],
        ["ended is not YYYY-MM", { ...projectSample(), ended: "2026" }],
        ["stack is empty array", { ...projectSample(), stack: [] }],
        [
            "links not http",
            { ...projectSample(), links: [{ label: "x", href: "javascript:alert(1)" }] },
        ],
        ["id is not a slug", { ...projectSample(), id: "Demo Project" }],
        // ── v2 optional fields: present-only value-level bad examples (default direction covered by E8 "delete field still valid") ──
        ["category is not a slug", { ...projectSample(), category: "Site Infra" }],
        ["category exceeds 24 characters", { ...projectSample(), category: "a".repeat(25) }],
        ["featured is not boolean", { ...projectSample(), featured: "yes" }],
        ["coverImage is a relative path", { ...projectSample(), coverImage: "images/a.webp" }],
        [
            "coverImage is a data: URI",
            { ...projectSample(), coverImage: "data:image/png;base64,AA" },
        ],
        ["metrics exceeds 6 items", { ...projectSample(), metrics: projectMetricList(7) }],
        [
            "metric value exceeds 12 characters",
            { ...projectSample(), metrics: projectMetricList(1, "1".repeat(13)) },
        ],
        [
            "metrics label missing en",
            { ...projectSample(), metrics: [{ label: { zh: "Page" }, value: "1" }] },
        ],
        // Regex passes, calendar date invalid: Date.parse silently normalizes to 03-03, must be caught
        ["updated not a real calendar date", { ...projectSample(), updated: "2026-02-31" }],
    ],
};

export const skillGroupSpec: EntitySpec<SkillGroup> = {
    kind: "skills",
    validate: validateSkillGroup,
    updatedOf: (group) => (isIsoDay(group.updated) ? group.updated : null),
    keyOf: (group) => group.id,
    requiredFields: SKILL_GROUP_REQUIRED_FIELDS,
    optionalFields: [
        { name: "percent", path: "items[0].percent", invalid: [101, -1] },
        { name: "years", path: "items[0].years", invalid: [61, -1] },
        { name: "icon", path: "items[0].icon", invalid: ["code", "Mingcute:Code"] },
        { name: "highlight", path: "items[0].highlight", invalid: [1] },
        { name: "relatedProjects", path: "items[0].relatedProjects", invalid: [["Demo"], "demo"] },
        { name: "relatedArticles", path: "items[0].relatedArticles", invalid: [[" "]] },
    ],
    sample: skillGroupSample,
    negatives: () => [
        ["items empty array", { ...skillGroupSample(), items: [] }],
        [
            "level out of bounds",
            { ...skillGroupSample(), items: [{ name: "Astro", level: "master" }] },
        ],
        ["entry missing name", { ...skillGroupSample(), items: [{ level: "solid" }] }],
        [
            "entry since not YYYY",
            { ...skillGroupSample(), items: [{ name: "Astro", level: "solid", since: "26" }] },
        ],
        // ── v2 optional fields: present-only value-level bad examples ──
        ["percent out of bounds (101)", skillNeg({ percent: 101 })],
        ["years out of bounds (61)", skillNeg({ years: 61 })],
        ["icon not a sprite id", skillNeg({ icon: "code" })],
        ["highlight not boolean", skillNeg({ highlight: 1 })],
        ["relatedProjects not a slug", skillNeg({ relatedProjects: ["Demo"] })],
        ["relatedArticles empty string", skillNeg({ relatedArticles: [" "] })],
    ],
};

export const deviceSpec: EntitySpec<Device> = {
    kind: "devices",
    validate: validateDevice,
    updatedOf: (device) => (isIsoDay(device.updated) ? device.updated : null),
    keyOf: (device) => device.id,
    requiredFields: DEVICE_REQUIRED_FIELDS,
    optionalFields: [
        { name: "model", invalid: ["M".repeat(49), "  "] },
        { name: "image", invalid: ["images/a.webp", "data:image/png;base64,AA"] },
        { name: "rating", invalid: [6, 4.3, 0] },
        // Compliant pair: affiliateLink requires disclosure; specPairs and specs cannot both be missing
        { name: "affiliateLink", invalid: ["http://a.co/buy"], requires: ["affiliateDisclosure"] },
        { name: "affiliateDisclosure", invalid: [{ zh: "disclosure" }] },
        { name: "specPairs", invalid: [nineSpecPairs()], alternatives: ["specs"] },
        { name: "featured", invalid: ["yes"] },
    ],
    sample: deviceSample,
    negatives: () => [
        ["category out of bounds", { ...deviceSample(), category: "tablet" }],
        ["status out of range", { ...deviceSample(), status: "dead" }],
        ["name empty string", { ...deviceSample(), name: "   " }],
        ["specs empty array", { ...deviceSample(), specs: [] }],
        ["note missing en", { ...deviceSample(), note: { zh: "example" } }],
        ["retired but missing until", { ...deviceSample(), status: "retired" }],
        ["until before since", { ...deviceSample(), since: "2024-06", until: "2024-01" }],
        ["since not YYYY-MM", { ...deviceSample(), since: "2024" }],
        // ── v2 optional fields: present-only value-level bad examples (including cross-field contradictions) ──
        ["model exceeds 48 characters", deviceNeg({ model: "M".repeat(49) })],
        ["image relative path", deviceNeg({ image: "images/a.webp" })],
        ["rating not 0.5 step", deviceNeg({ rating: 4.3 })],
        ["rating out of bounds (6)", deviceNeg({ rating: 6 })],
        // Compliant: has rebate link but no disclosure copy, must flag (pair in example, so disclosure explicitly removed)
        [
            "affiliateLink missing disclosure",
            deviceNeg({ affiliateLink: "https://a.co/buy", affiliateDisclosure: undefined }),
        ],
        [
            "affiliateLink not https",
            deviceNeg({ affiliateLink: "http://a.co/buy", affiliateDisclosure: DISCLOSURE }),
        ],
        [
            "affiliateDisclosure missing en",
            deviceNeg({ affiliateDisclosure: { zh: "disclosure" } }),
        ],
        ["specPairs exceeds 8 entries", deviceNeg({ specPairs: nineSpecPairs() })],
        ["featured is not boolean", deviceNeg({ featured: 1 })],
        [
            "links kind out of bounds",
            deviceNeg({ links: [{ label: "x", href: "https://a.co", kind: "repo" }] }),
        ],
        ["links not http", { ...deviceSample(), links: [{ label: "x", href: "/relative" }] }],
        ["updated not a real calendar date", { ...deviceSample(), updated: "2026-02-31" }],
    ],
};

export const gameSpec: EntitySpec<Game> = {
    kind: "games",
    validate: validateGame,
    updatedOf: (game) => (isIsoDay(game.updated) ? game.updated : null),
    keyOf: (game) => game.id,
    requiredFields: GAME_REQUIRED_FIELDS,
    optionalFields: [],
    sample: gameSample,
    negatives: () => [
        ["platforms empty array", { ...gameSample(), platforms: [] }],
        ["Platform boundary exceeded.", { ...gameSample(), platforms: ["pc", "dreamcast"] }],
        ["status out of range", { ...gameSample(), status: "dropped" }],
        ["hours = 0", { ...gameSample(), hours: 0 }],
        ["Hours not an integer.", { ...gameSample(), hours: 12.5 }],
        ["rating out of bounds (6)", { ...gameSample(), rating: 6 }],
        ["rating = 0", { ...gameSample(), rating: 0 }],
        ["Year is not YYYY.", { ...gameSample(), year: "2025-03" }],
        ["English title is empty string.", { ...gameSample(), title: { zh: "example", en: "" } }],
        ["updated not a real calendar date", { ...gameSample(), updated: "2026-02-31" }],
    ],
};

const timelineSample = (): Record<string, unknown> => ({
    id: "demo-event",
    date: "2026-01-01",
    title: { zh: "Example event.", en: "Demo event" },
    detail: { zh: "Example explanation.", en: "Demo detail" },
    kind: "build",
    tags: ["Astro"],
    updated: "2026-01-01",
});

export const timelineSpec: EntitySpec<TimelineEvent> = {
    kind: "timeline",
    validate: validateTimelineEvent,
    updatedOf: (event) => (isIsoDay(event.updated) ? event.updated : null),
    keyOf: (event) => event.id,
    requiredFields: TIMELINE_REQUIRED_FIELDS,
    optionalFields: [],
    sample: timelineSample,
    negatives: () => [
        ["Date is neither month nor day (MM/DD).", { ...timelineSample(), date: "2026/01" }],
        // Regex passes, calendar date invalid: month validation `2026-02-31` mismatch, day validation round-trip fails
        ["Date is not a real calendar day.", { ...timelineSample(), date: "2026-02-31" }],
        ["Kind boundary exceeded.", { ...timelineSample(), kind: "release" }],
        ["Title missing English.", { ...timelineSample(), title: { zh: "Example event." } }],
        ["detail empty string", { ...timelineSample(), detail: { zh: "", en: "" } }],
        ["tags empty array", { ...timelineSample(), tags: [] }],
        ["tags contains empty string", { ...timelineSample(), tags: ["Astro", " "] }],
        ["links not http", { ...timelineSample(), links: [{ label: "x", href: "/relative" }] }],
        ["id is not a slug", { ...timelineSample(), id: "Demo Event" }],
        ["updated not a real calendar date", { ...timelineSample(), updated: "2026-02-31" }],
    ],
};

const musicSample = (): Record<string, unknown> => ({
    id: "demo-track",
    title: "Demo Track",
    artist: "Demo Artist",
    format: "album",
    year: "2026",
    cover: "/images/demo/demo.webp",
    note: { zh: "Example explanation.", en: "Demo note" },
    audio: "https://example.com/demo.mp3",
    links: [{ label: "Douban", href: "https://music.douban.com/subject/1/" }],
    updated: "2026-01-01",
});

export const musicSpec: EntitySpec<MusicTrack> = {
    kind: "music",
    validate: validateMusicTrack,
    updatedOf: (track) => (isIsoDay(track.updated) ? track.updated : null),
    keyOf: (track) => track.id,
    requiredFields: MUSIC_REQUIRED_FIELDS,
    optionalFields: [],
    sample: musicSample,
    negatives: () => [
        ["format out of range (ep)", { ...musicSample(), format: "ep" }],
        ["year written as YYYY-MM", { ...musicSample(), year: "2026-01" }],
        ["title empty string", { ...musicSample(), title: "   " }],
        ["artist missing field", { ...musicSample(), artist: undefined }],
        ["note missing en", { ...musicSample(), note: { zh: "Example explanation." } }],
        ["id is not a slug", { ...musicSample(), id: "Demo Track" }],
        // Relative path = covert self-hosted audio; site boundary is no hosting, must flag
        ["audio is site-relative path", { ...musicSample(), audio: "/assets/demo.mp3" }],
        [
            "audio is javascript: pseudo-protocol",
            { ...musicSample(), audio: "javascript:alert(1)" },
        ],
        ["cover is relative path", { ...musicSample(), cover: "images/demo/demo.webp" }],
        ["cover has no extension", { ...musicSample(), cover: "/images/demo/demo" }],
        ["links not http", { ...musicSample(), links: [{ label: "x", href: "/relative" }] }],
        ["updated not a real calendar date", { ...musicSample(), updated: "2026-02-31" }],
    ],
};

const albumSample = (): Record<string, unknown> => ({
    id: "demo_album",
    name: { zh: "example album", en: "Demo album" },
    place: "shenzhen",
    photos: [
        "/travel/demo/IMG_20260101_120000-abcdef12",
        "/travel/demo/IMG_20260101_120500-12345678",
    ],
    updated: "2026-01-01",
});

export const albumSpec: EntitySpec<Album> = {
    kind: "albums",
    validate: validateAlbum,
    updatedOf: (album) => (isIsoDay(album.updated) ? album.updated : null),
    keyOf: (album) => album.id,
    requiredFields: ALBUM_REQUIRED_FIELDS,
    optionalFields: [],
    sample: albumSample,
    negatives: () => [
        ["place out of range (beijing)", { ...albumSample(), place: "beijing" }],
        ["photos empty array", { ...albumSample(), photos: [] }],
        [
            "photos not an array",
            { ...albumSample(), photos: "/travel/demo/IMG_20260101_120000-abcdef12" },
        ],
        // Relative path = typical shape of mistyped image-host prefix
        [
            "photos is relative path",
            { ...albumSample(), photos: ["travel/demo/IMG_20260101_120000-abcdef12"] },
        ],
        // With extension = stored a rendered image of a specific size as image-host key
        [
            "photos with extension",
            { ...albumSample(), photos: ["/travel/demo/IMG_20260101_120000.jpg"] },
        ],
        [
            "photos contains..",
            { ...albumSample(), photos: ["/travel/../secret/IMG_20260101_120000"] },
        ],
        [
            "photos duplicate",
            { ...albumSample(), photos: ["/travel/demo/a-1", "/travel/demo/a-1"] },
        ],
        ["name missing en", { ...albumSample(), name: { zh: "example album" } }],
        ["name empty string", { ...albumSample(), name: { zh: "  ", en: "Demo" } }],
        ["id contains uppercase", { ...albumSample(), id: "Demo_Album" }],
        ["id contains space", { ...albumSample(), id: "demo album" }],
        ["updated not a real calendar date", { ...albumSample(), updated: "2026-02-31" }],
    ],
};

/* ───────────────────────── Normalization ───────────────────────── */

export interface NormalizeOptions {
    /**
     * Build-time enforced state (`PUBLIC_*_STATE`).
     * Only for acceptance/screenshots: `empty` / `error`. Other values ignored.
     */
    force?: string | null;
    /** Time baseline (`YYYY-MM-DD`); defaults to today. Tests use it to pin freshness. */
    now?: string;
}

const MAX_PROBLEMS = 8;

/** `YYYY-MM-DD` → milliseconds; invalid returns null (no Date.parse, it would accept `2026-1-1`). */
function parseDay(value: string | null | undefined): number | null {
    if (typeof value !== "string" || !ISO_DAY.test(value)) return null;
    const time = Date.parse(`${value}T00:00:00Z`);
    return Number.isNaN(time) ? null : time;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Normalize raw data into three-state artifacts ready for page rendering.
 *
 * - `raw` not an array → `error / source-invalid`
 * - Array empty → `empty / source-empty`
 * - Has entries but all dropped → `error / source-invalid`
 * - Some dropped → `ok`, but with `issue: entry-dropped` (gate will FAIL)
 */
export function normalizeCollection<T>(
    raw: unknown,
    meta: EntityMeta | undefined | null,
    spec: EntitySpec<T>,
    options: NormalizeOptions = {},
): EntityCollection<T> {
    const base: EntityCollection<T> = {
        kind: spec.kind,
        status: "empty",
        items: [],
        total: 0,
        dropped: 0,
        problems: [],
        updated: null,
        ageDays: null,
        stale: false,
    };

    const force = options.force ?? null;
    if (force === "empty") {
        return { ...base, issue: { code: "forced-empty" } };
    }
    if (force === "error") {
        return {
            ...base,
            status: "error",
            issue: { code: "forced-error", detail: "build-time override" },
        };
    }

    if (!Array.isArray(raw)) {
        return {
            ...base,
            status: "error",
            issue: { code: "source-invalid", detail: "exported value not an array" },
        };
    }

    const items: T[] = [];
    const problems: string[] = [];
    for (const entry of raw) {
        const entryProblems = spec.validate(entry);
        if (entryProblems.length === 0) {
            items.push(entry as T);
            continue;
        }
        for (const problem of entryProblems) {
            if (problems.length < MAX_PROBLEMS) problems.push(problem);
        }
    }

    const dropped = raw.length - items.length;

    // Freshness: meta.updated preferred; otherwise take **latest** updated from entries (page only reports overall data-file
    // last maintenance time). Per-entry expiry criteria in gate E7: list WARN per entry, not merged here.
    const metaUpdated = meta && isIsoDay(meta.updated) ? meta.updated : null;
    const itemUpdated =
        items
            .map((item) => spec.updatedOf(item))
            .filter((value): value is string => typeof value === "string")
            .sort()
            .at(-1) ?? null;
    const updated = metaUpdated ?? itemUpdated;
    const updatedTime = parseDay(updated);
    const nowTime = parseDay(options.now ?? new Date().toISOString().slice(0, 10));
    const ageDays =
        updatedTime === null || nowTime === null
            ? null
            : Math.floor((nowTime - updatedTime) / DAY_MS);

    const collection: EntityCollection<T> = {
        ...base,
        items,
        total: items.length,
        dropped,
        problems,
        updated,
        ageDays,
        stale: ageDays !== null && ageDays > ENTITY_FRESHNESS_DAYS,
    };

    if (items.length === 0) {
        return raw.length === 0
            ? { ...collection, status: "empty", issue: { code: "source-empty" } }
            : {
                  ...collection,
                  status: "error",
                  issue: {
                      code: "source-invalid",
                      detail: `${dropped} all items invalid:${problems[0] ?? "unknown cause"}`,
                  },
              };
    }

    if (dropped > 0) {
        return {
            ...collection,
            status: "ok",
            issue: {
                code: "entry-dropped",
                detail: `${dropped} items dropped:${problems[0] ?? "unknown cause"}`,
            },
        };
    }

    return { ...collection, status: "ok" };
}

/* ───────────────────────── Display Helpers ───────────────────────── */

/** Get bilingual fields by locale; missing falls back to other language, then empty string (no throw). */
export function pick(text: LocalizedText | undefined | null, locale: EntityLocale): string {
    if (!text) return "";
    const primary = locale === "en" ? text.en : text.zh;
    if (typeof primary === "string" && primary.trim() !== "") return primary;
    const fallback = locale === "en" ? text.zh : text.en;
    return typeof fallback === "string" ? fallback : "";
}

/** `2025-10` + `null` → `2025.10 — Now`. */
export function formatPeriod(project: Project, locale: EntityLocale): string {
    const from = project.started.replace("-", ".");
    if (!project.ended) return locale === "en" ? `${from} — now` : `${from} — present`;
    return `${from} — ${project.ended.replace("-", ".")}`;
}

const SKILL_LEVEL_LABEL: Record<SkillLevel, LocalizedText> = {
    exploring: { zh: "exploring", en: "Exploring" },
    working: { zh: "common", en: "Working" },
    solid: { zh: "proficient", en: "Solid" },
    deep: { zh: "Deep Dive", en: "Deep" },
};

/** Four tiers → 1–4 step scale (visual only, aria-hidden; semantics carried by text labels). */
export const SKILL_LEVEL_RANK: Record<SkillLevel, number> = {
    exploring: 1,
    working: 2,
    solid: 3,
    deep: 4,
};

export function skillLevelLabel(level: SkillLevel, locale: EntityLocale): string {
    return pick(SKILL_LEVEL_LABEL[level] ?? SKILL_LEVEL_LABEL.exploring, locale);
}

const PROJECT_STATUS_LABEL: Record<ProjectStatus, LocalizedText> = {
    active: { zh: "In progress", en: "Active" },
    maintained: { zh: "maintaining", en: "Maintained" },
    archived: { zh: "archived", en: "Archived" },
};

export function projectStatusLabel(status: ProjectStatus, locale: EntityLocale): string {
    return pick(PROJECT_STATUS_LABEL[status] ?? PROJECT_STATUS_LABEL.active, locale);
}

/** Readable definition of data freshness: `2026-11-02 · 2 days ago`. */
export function formatUpdated(
    updated: string | null,
    ageDays: number | null,
    locale: EntityLocale,
): string {
    if (!updated) return "";
    if (ageDays === null) return updated;
    if (locale === "en") return `${updated} · ${ageDays} days ago`;
    return `${updated} · ${ageDays} days ago`;
}

/* ───────────────────────── Device / Game Display Helpers ───────────────────────── */

/** `2024-05` + empty → `2024.05 — now`; show only the side that exists when only one is present (do not fabricate the other half). */
export function formatSpan(
    start: string | null | undefined,
    end: string | null | undefined,
    locale: EntityLocale,
): string {
    const from = isIsoMonth(start) ? start.replace("-", ".") : "";
    const to = isIsoMonth(end) ? end.replace("-", ".") : "";
    if (!from && !to) return "";
    if (!to) return `${from} — ${locale === "en" ? "now" : "至今"}`;
    return from ? `${from} — ${to}` : to;
}

const DEVICE_CATEGORY_LABEL: Record<DeviceCategory, LocalizedText> = {
    computer: { zh: "computer", en: "Computers" },
    display: { zh: "Show", en: "Displays" },
    audio: { zh: "audio", en: "Audio" },
    peripheral: { zh: "peripheral", en: "Peripherals" },
    network: { zh: "Network", en: "Network" },
    other: { zh: "other", en: "Other" },
};

/** Page grouping order (fixed, does not change with data order): computers first, then network. */
export const DEVICE_CATEGORY_ORDER: readonly DeviceCategory[] = [
    "computer",
    "display",
    "network",
    "audio",
    "peripheral",
    "other",
];

export function deviceCategoryLabel(category: DeviceCategory, locale: EntityLocale): string {
    return pick(DEVICE_CATEGORY_LABEL[category] ?? DEVICE_CATEGORY_LABEL.other, locale);
}

const DEVICE_STATUS_LABEL: Record<DeviceStatus, LocalizedText> = {
    "in-use": { zh: "In use", en: "In use" },
    backup: { zh: "backup", en: "Backup" },
    retired: { zh: "retired", en: "Retired" },
};

/** Sort weight: in-use items first, retired items last. */
export const DEVICE_STATUS_RANK: Record<DeviceStatus, number> = {
    "in-use": 0,
    backup: 1,
    retired: 2,
};

export function deviceStatusLabel(status: DeviceStatus, locale: EntityLocale): string {
    return pick(DEVICE_STATUS_LABEL[status] ?? DEVICE_STATUS_LABEL["in-use"], locale);
}

const GAME_STATUS_LABEL: Record<GameStatus, LocalizedText> = {
    playing: { zh: "playing", en: "Playing" },
    finished: { zh: "completed", en: "Finished" },
    shelved: { zh: "On hold", en: "Shelved" },
    backlog: { zh: "backlog", en: "Backlog" },
};

/** Page grouping order: Playing → Completed → Backlog → On Hold. */
export const GAME_STATUS_ORDER: readonly GameStatus[] = [
    "playing",
    "finished",
    "backlog",
    "shelved",
];

export function gameStatusLabel(status: GameStatus, locale: EntityLocale): string {
    return pick(GAME_STATUS_LABEL[status] ?? GAME_STATUS_LABEL.playing, locale);
}

const GAME_PLATFORM_LABEL: Record<GamePlatform, LocalizedText> = {
    pc: { zh: "PC", en: "PC" },
    switch: { zh: "Switch", en: "Switch" },
    playstation: { zh: "PlayStation", en: "PlayStation" },
    xbox: { zh: "Xbox", en: "Xbox" },
    mobile: { zh: "phone", en: "Mobile" },
    vr: { zh: "VR", en: "VR" },
};

export function gamePlatformLabel(platform: GamePlatform, locale: EntityLocale): string {
    return pick(GAME_PLATFORM_LABEL[platform] ?? GAME_PLATFORM_LABEL.pc, locale);
}

/* ───────────────────────── Timeline Display Helpers ───────────────────────── */

const TIMELINE_KIND_LABEL: Record<TimelineKind, LocalizedText> = {
    build: { zh: "engineering", en: "Build" },
    site: { zh: "site", en: "Site" },
    infra: { zh: "infrastructure", en: "Infra" },
    life: { zh: "life", en: "Life" },
};

export function timelineKindLabel(kind: TimelineKind, locale: EntityLocale): string {
    return pick(TIMELINE_KIND_LABEL[kind] ?? TIMELINE_KIND_LABEL.build, locale);
}

/** `YYYY-MM-DD` = day precision; `YYYY-MM` = month precision only. */
export function timelinePrecision(date: string): "day" | "month" {
    return date.length === 7 ? "month" : "day";
}

/**
 * Sort key: `YYYY-MM` padded to `YYYY-MM-00`.
 * Pad with 0 instead of 1st — events that only have a month sort before specific days within the same month,
 * sorting will not place "an event in a certain month" onto a fake `-01` (padding with 1st would misreport precision and collide with a real 1st).
 */
export function timelineSortKey(date: string): string {
    return timelinePrecision(date) === "month" ? `${date}-00` : date;
}

export interface TimelineGroup {
    /** Year (`YYYY`), grouping key. */
    year: string;
    /** Group entries: date descending. */
    items: TimelineEvent[];
}

/**
 * Group by year, entries sorted by date descending.
 *
 * - Between year groups: newest → oldest (reader sees most recent events first).
 * - Within group: `timelineSortKey` descending; **same day** entries tie-break by id ascending —
 *  sort must be uniquely deterministic, otherwise two entries on the same day would swap between builds, breaking e2e and screenshot reproducibility.
 * - Do not mutate inputs; invalid dates (validation rejects them) do not throw here either, only string comparison.
 */
export function groupTimeline(events: readonly TimelineEvent[]): TimelineGroup[] {
    const buckets = new Map<string, TimelineEvent[]>();
    for (const event of events) {
        const year = typeof event.date === "string" ? event.date.slice(0, 4) : "";
        const bucket = buckets.get(year);
        if (bucket) bucket.push(event);
        else buckets.set(year, [event]);
    }

    return [...buckets.entries()]
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([year, items]) => ({
            year,
            items: [...items].sort((a, b) => {
                const byDate = timelineSortKey(b.date).localeCompare(timelineSortKey(a.date));
                return byDate !== 0 ? byDate : a.id.localeCompare(b.id);
            }),
        }));
}

/** Left rail date: `11.02` (day precision) / `11` (month precision; precision difference announced via screen-reader text). */
export function timelineRailLabel(date: string): string {
    const parts = date.split("-");
    if (parts.length === 3) return `${parts[1]}.${parts[2]}`;
    return parts[1] ?? date;
}

/** `<time datetime>` and screen-reader: `2026.11.02` / `2026.11`. */
export function timelineDateLabel(date: string): string {
    return date.split("-").join(".");
}

/* ───────────────────────── Music Display Helpers ───────────────────────── */

const MUSIC_FORMAT_LABEL: Record<MusicFormat, LocalizedText> = {
    album: { zh: "album", en: "Album" },
    single: { zh: "single", en: "Single" },
};

export function musicFormatLabel(format: MusicFormat, locale: EntityLocale): string {
    return pick(MUSIC_FORMAT_LABEL[format] ?? MUSIC_FORMAT_LABEL.album, locale);
}

/**
 * Work year span: `2009–2018`; single year returns that year; no entries returns empty string.
 * Page does not sort / deduplicate itself — this only computes the chip shown at the top of the page; sort definition is separate.
 */
export function musicYearSpan(tracks: readonly MusicTrack[]): string {
    const years = tracks
        .map((track) => track.year)
        .filter((year) => typeof year === "string" && YEAR.test(year))
        .sort();
    const first = years.at(0);
    const last = years.at(-1);
    if (!first || !last) return "";
    return first === last ? first : `${first}–${last}`;
}

/** Primary artist count: `Artist A / VAE` and `Artist A / Artist B` count as the same artist (take the segment before `/`). */
export function musicArtistCount(tracks: readonly MusicTrack[]): number {
    return new Set(
        tracks
            .map(
                (track) =>
                    String(track.artist ?? "")
                        .split("/")[0]
                        ?.trim() ?? "",
            )
            .filter((name) => name !== ""),
    ).size;
}

/* ───────────────────────── Gallery Display Helpers ───────────────────────── */

const ALBUM_PLACE_LABEL: Record<AlbumPlace, LocalizedText> = {
    shenzhen: { zh: "Shenzhen", en: "Shenzhen" },
    guangzhou: { zh: "Guangzhou", en: "Guangzhou" },
    huizhou: { zh: "Huizhou", en: "Huizhou" },
    wuhan: { zh: "Wuhan", en: "Wuhan" },
    qingyuan: { zh: "Qingyuan", en: "Qingyuan" },
};

export function albumPlaceLabel(place: AlbumPlace, locale: EntityLocale): string {
    return pick(ALBUM_PLACE_LABEL[place] ?? ALBUM_PLACE_LABEL.shenzhen, locale);
}

/**
 * Extract capture date `YYYY-MM-DD` from image-hosting path filename (camera export name `CRnall_20260124_161504998`
 * / `IMG_20260321_131257` / `MVIMG_20260418_153204` all carry the same `_YYYYMMDD_` segment).
 * Return null if not extractable — page omits date rather than fabricating one.
 */
export function albumPhotoTakenOn(photo: string): string | null {
    const match = /_(\d{4})(\d{2})(\d{2})_/.exec(photo);
    if (!match) return null;
    const date = `${match[1]}-${match[2]}-${match[3]}`;
    return isIsoDay(date) ? date : null;
}

/** Album capture date range: a single day returns that day; a multi-day range returns `start – end`. */
export function albumSpan(album: Album): string {
    const days = album.photos
        .map(albumPhotoTakenOn)
        .filter((day): day is string => typeof day === "string")
        .sort();
    const first = days.at(0);
    const last = days.at(-1);
    if (!first || !last) return "";
    return first === last ? first : `${first} – ${last}`;
}

/** Total photo count across all albums (used for page data-* and e2e reconciliation). */
export function albumPhotoTotal(albums: readonly Album[]): number {
    return albums.reduce((sum, album) => sum + album.photos.length, 0);
}

/**
 * Photo alt / lightbox caption: `Fenghuang Mountain · 2026-01-24`.
 * Composed from album name + filename timestamp; no separate human-written description stored — nothing fabricated that isn't in the data.
 */
export function albumPhotoAlt(album: Album, photo: string, locale: EntityLocale): string {
    const day = albumPhotoTakenOn(photo);
    const name = pick(album.name, locale);
    return day ? `${name} · ${day}` : name;
}
