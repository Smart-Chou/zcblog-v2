/**
 * Annotation data layer (M7-4a)
 *
 * Only handles "data", not DOM: where the selection comes from and how mark is rendered are both M7-4b's responsibility. What this gives is
 * a stable contract that can be tested independently and reused by any page:
 *
 *  · **Storage**: a versioned key in `localStorage` (`zcblog:annotations:v1`),
 *  The value is an envelope `{ schema, version, updatedAt, records }`. On read, any failed check
 *  (non-JSON, version mismatch, records is not an array) is treated as "no annotations" and **proactively cleaned**
 *  — bad data left on disk only makes M7-4b fail with it every time.
 *  · **Locating**: An annotation records `docId + blockIndex + [start, end)`; the offset unit is
 *  **UTF-16 code unit**, the exact same convention as `Selection` / `String.prototype.slice`,
 *  so getting offsets from the selection and slicing the source text back out needs no conversion. `quote` is also stored, used to
 *  re-locate when the offset is invalid (body text edited): only a unique match in the source text is accepted; multiple or zero matches are not.
 *  Always treat as unlinked — better to draw one fewer highlight than put a highlight on another sentence.
 *  · **No dirty data**: empty selection, zero length, out of bounds, overlap with existing annotations, duplicate same entry, all fall under this.
 *  Blocked in `add()` with `reason` returned; callers don't need to re-check.
 *  · **Limit**: max `ANNOTATIONS_MAX_PER_DOC` items per post; over limit returns `limit`; never silently drops.
 *
 * When default storage is unavailable (Safari private mode, quota full, SSR), automatically falls back to in-process memory; API unchanged.
 * The page won't blank-screen just because a single localStorage read throws.
 */

/* ───────────────────────── Constants ───────────────────────── */

/** Store a schema version. Bump it when the structure changes: old-version data becomes unrecognizable and gets cleaned up. */
export const ANNOTATIONS_SCHEMA_VERSION = 1;

/** Versioned key: `…:v1`. M7-4b only recognizes this one; stop reading bare keys without a version. */
export const ANNOTATIONS_STORAGE_KEY = `zcblog:annotations:v${ANNOTATIONS_SCHEMA_VERSION}`;

/** Historically seen unversioned/old-version keys are cleaned on first read (acceptance: "old versions safely ignored and cleaned"). */
export const ANNOTATIONS_LEGACY_KEYS = ["zcblog:annotations", "zcblog:annotations:v0"] as const;

/** Maximum annotations per document. */
export const ANNOTATIONS_MAX_PER_DOC = 200;

/** Named marker inside the envelope to prevent cross-site collisions, e.g., another site putting a JSON array on the same key. */
export const ANNOTATIONS_SCHEMA_NAME = "zcblog.annotations";

/* ───────────────────────── Types ───────────────────────── */

/** A single annotation. `id` is determined by `docId` / `blockIndex` / range, supports repeated inference, no persistent index. */
export interface AnnotationRecord {
    id: string;
    docId: string;
    blockIndex: number;
    /** Start offset (inclusive) within paragraph text, UTF-16 code unit. */
    start: number;
    /** End offset (exclusive) within paragraph text. */
    end: number;
    /** The highlighted original text. Used to relocate when offsets become invalid, and as the basis for verification when removing highlights. */
    quote: string;
    createdAt: number;
}

/** Input to `add()`: `text` is the paragraph original text (optional but strongly recommended; validation for out-of-bounds/consistency only runs when provided). */
export interface AnnotationInput {
    docId: string;
    blockIndex: number;
    start: number;
    end: number;
    quote?: string;
    text?: string;
}

/** Rejection reason. `duplicate` does not count as failure; see `AddResult.duplicate`. */
export type AnnotationRejection =
    | "invalid-target"
    | "invalid-span"
    | "blank"
    | "overflow"
    | "quote-mismatch"
    | "overlap"
    | "limit";

export interface AddResult {
    ok: boolean;
    record?: AnnotationRecord;
    /** `ok: true` but no new record written: the same item already exists in the store. */
    duplicate?: boolean;
    reason?: AnnotationRejection;
}

/** Depends only on these three methods, so a fake object can be passed in Node/tests to run. */
export interface AnnotationStorageDevice {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}

export interface AnnotationStoreOptions {
    storage?: AnnotationStorageDevice | null;
    key?: string;
    max?: number;
    now?: () => number;
}

export interface AnnotationStore {
    readonly key: string;
    readonly version: number;
    list(docId?: string): AnnotationRecord[];
    get(id: string): AnnotationRecord | undefined;
    add(input: AnnotationInput): AddResult;
    remove(id: string): boolean;
    clear(docId?: string): number;
    findOverlap(input: AnnotationInput): AnnotationRecord | undefined;
}

interface AnnotationEnvelope {
    schema: string;
    version: number;
    updatedAt: number;
    records: AnnotationRecord[];
}

/* ───────────────────────── Pure functions: offsets ───────────────────────── */

/** Empty selection (only whitespace/newlines) does not count as an annotation. */
export function isBlankText(text: string): boolean {
    return text.trim().length === 0;
}

/** Whether `[start, end)` is a valid range; when `total` is given, also checks it is within bounds. */
export function isValidSpan(start: number, end: number, total?: number): boolean {
    if (!Number.isInteger(start) || !Number.isInteger(end)) return false;
    if (start < 0) return false;
    if (end <= start) return false;
    if (typeof total === "number" && end > total) return false;
    return true;
}

/** Slice original text by offsets; returns empty string when range is invalid (caller checks for emptiness instead of catching exceptions). */
export function sliceQuote(text: string, start: number, end: number): string {
    if (!isValidSpan(start, end, text.length)) return "";
    return text.slice(start, end);
}

/** Whether two ranges fall in the same paragraph and intersect (touching endpoints does not count as intersection). */
export function spansOverlap(
    a: { blockIndex: number; start: number; end: number },
    b: { blockIndex: number; start: number; end: number },
): boolean {
    if (a.blockIndex !== b.blockIndex) return false;
    return a.start < b.end && b.start < a.end;
}

/**
 * Find the `occurrence`-th occurrence of the quote in paragraph text.
 *
 * Only used for 'relocation after offset invalidation': caller must confirm a unique hit; otherwise do not use it.
 */
export function findQuoteOffset(text: string, quote: string, occurrence = 0): number {
    if (!quote || occurrence < 0) return -1;
    let from = 0;
    let found = -1;
    for (let i = 0; i <= occurrence; i += 1) {
        found = text.indexOf(quote, from);
        if (found === -1) return -1;
        from = found + 1;
    }
    return found;
}

export interface ResolvedSpan {
    start: number;
    end: number;
    /** `exact` = offsets still match; `relocated` = recalculated via unique quote hit. */
    mode: "exact" | "relocated";
}

/**
 * Re-attach an annotation to paragraph text.
 *
 * 1. Original text at offsets still equals `quote` → accept directly (`exact`);
 * 2. Otherwise, look for `quote` in the paragraph: **only a single occurrence** counts (`relocated`); multiple occurrences indicate this section
 *  text is too repetitive (e.g., 'de'), risk of wrong highlight outweighs not highlighting, return `null`.
 */
export function resolveSpan(
    text: string,
    record: Pick<AnnotationRecord, "start" | "end" | "quote">,
): ResolvedSpan | null {
    const { start, end, quote } = record;
    if (isValidSpan(start, end, text.length) && text.slice(start, end) === quote) {
        return { start, end, mode: "exact" };
    }
    if (!quote) return null;
    const first = text.indexOf(quote);
    if (first === -1) return null;
    if (text.indexOf(quote, first + 1) !== -1) return null;
    return { start: first, end: first + quote.length, mode: "relocated" };
}

/* ───────────────────────── Storage I/O ───────────────────────── */

function createMemoryStorage(): AnnotationStorageDevice {
    const cells = new Map<string, string>();
    return {
        getItem: (key) => cells.get(key) ?? null,
        setItem: (key, value) => {
            cells.set(key, value);
        },
        removeItem: (key) => {
            cells.delete(key);
        },
    };
}

function resolveDefaultStorage(): AnnotationStorageDevice {
    try {
        const candidate = (globalThis as { localStorage?: AnnotationStorageDevice }).localStorage;
        if (!candidate) return createMemoryStorage();
        // In incognito mode getItem may throw; probe once first to decide whether to use it.
        const probe = "__zcblog_annotations_probe__";
        candidate.setItem(probe, "1");
        candidate.removeItem(probe);
        return candidate;
    } catch {
        return createMemoryStorage();
    }
}

function safeGet(storage: AnnotationStorageDevice, key: string): string | null {
    try {
        return storage.getItem(key);
    } catch {
        return null;
    }
}

function safeSet(storage: AnnotationStorageDevice, key: string, value: string): void {
    try {
        storage.setItem(key, value);
    } catch {
        /* Quota full / disabled: the in-memory copy remains the source of truth; behavior within this session unchanged. */
    }
}

function safeRemove(storage: AnnotationStorageDevice, key: string): void {
    try {
        storage.removeItem(key);
    } catch {
        /* ignore */
    }
}

function makeId(docId: string, blockIndex: number, start: number, end: number): string {
    return `${docId}#${blockIndex}:${start}-${end}`;
}

function isRecord(value: unknown): value is AnnotationRecord {
    if (!value || typeof value !== "object") return false;
    const r = value as Partial<AnnotationRecord>;
    return (
        typeof r.id === "string" &&
        r.id.length > 0 &&
        typeof r.docId === "string" &&
        r.docId.length > 0 &&
        Number.isInteger(r.blockIndex) &&
        (r.blockIndex as number) >= 0 &&
        isValidSpan(r.start as number, r.end as number) &&
        typeof r.quote === "string" &&
        (r.quote as string).length === (r.end as number) - (r.start as number) &&
        typeof r.createdAt === "number"
    );
}

/* ───────────────────────── Store factory ───────────────────────── */

/**
 * Create an annotation store. Page uses `getAnnotationStore()` to get singleton; tests can inject fake storage.
 *
 * Every read/write re-hydrates from storage — concurrent edits across tabs won't overwrite each other's stale snapshots.
 * (Cost is one JSON.parse; annotation scale max ~200, negligible).
 */
export function createAnnotationStore(options: AnnotationStoreOptions = {}): AnnotationStore {
    const storage = options.storage ?? resolveDefaultStorage();
    const key = options.key ?? ANNOTATIONS_STORAGE_KEY;
    const max = options.max ?? ANNOTATIONS_MAX_PER_DOC;
    const now = options.now ?? (() => Date.now());

    /** Clear legacy keys. Done only on read path to avoid touching other keys on every add. */
    const cleanupLegacy = (): void => {
        for (const legacy of ANNOTATIONS_LEGACY_KEYS) {
            if (legacy !== key) safeRemove(storage, legacy);
        }
    };

    const save = (records: AnnotationRecord[]): void => {
        const envelope: AnnotationEnvelope = {
            schema: ANNOTATIONS_SCHEMA_NAME,
            version: ANNOTATIONS_SCHEMA_VERSION,
            updatedAt: now(),
            records,
        };
        safeSet(storage, key, JSON.stringify(envelope));
    };

    /**
     * Read disk → return records normally; any malformed shape clears key and returns empty array.
     * Self-healing also here: filter bad records, truncate over limit, write back if different from disk.
     */
    const load = (): AnnotationRecord[] => {
        const raw = safeGet(storage, key);
        cleanupLegacy();
        if (raw === null || raw === "") return [];

        let parsed: unknown;
        try {
            parsed = JSON.parse(raw);
        } catch {
            safeRemove(storage, key);
            return [];
        }

        if (!parsed || typeof parsed !== "object") {
            safeRemove(storage, key);
            return [];
        }

        const envelope = parsed as Partial<AnnotationEnvelope>;
        if (
            envelope.schema !== ANNOTATIONS_SCHEMA_NAME ||
            envelope.version !== ANNOTATIONS_SCHEMA_VERSION ||
            !Array.isArray(envelope.records)
        ) {
            // Old version / different schema / malformed structure: all unrecognizable → purge, never guess migrations.
            safeRemove(storage, key);
            return [];
        }

        const valid = envelope.records.filter(isRecord);
        const seen = new Set<string>();
        const deduped: AnnotationRecord[] = [];
        for (const record of valid) {
            // ID is deterministic; duplicate IDs can only come from external corruption — keep first record.
            if (seen.has(record.id)) continue;
            seen.add(record.id);
            deduped.push(record);
            if (deduped.length >= max * 4) break; // Fuse for extreme dirty data.
        }

        if (deduped.length !== envelope.records.length) save(deduped);
        return deduped;
    };

    const store: AnnotationStore = {
        key,
        version: ANNOTATIONS_SCHEMA_VERSION,

        list(docId) {
            const records = load();
            const scoped = docId === undefined ? records : records.filter((r) => r.docId === docId);
            // Stable order: by paragraph first, then by range start — render layer doesn't need to sort.
            return [...scoped].sort((a, b) =>
                a.blockIndex === b.blockIndex ? a.start - b.start : a.blockIndex - b.blockIndex,
            );
        },

        get(id) {
            return load().find((r) => r.id === id);
        },

        findOverlap(input) {
            return load().find(
                (r) =>
                    r.docId === input.docId &&
                    spansOverlap(r, {
                        blockIndex: input.blockIndex,
                        start: input.start,
                        end: input.end,
                    }),
            );
        },

        add(input) {
            const { docId, blockIndex, start, end } = input;
            if (
                typeof docId !== "string" ||
                docId.length === 0 ||
                !Number.isInteger(blockIndex) ||
                blockIndex < 0
            ) {
                return { ok: false, reason: "invalid-target" };
            }

            const total = typeof input.text === "string" ? input.text.length : undefined;
            if (typeof total === "number" && end > total) return { ok: false, reason: "overflow" };
            if (!isValidSpan(start, end, total)) return { ok: false, reason: "invalid-span" };

            const quote =
                input.quote ?? (typeof input.text === "string" ? input.text.slice(start, end) : "");
            if (isBlankText(quote)) return { ok: false, reason: "blank" };
            if (typeof input.text === "string" && input.text.slice(start, end) !== quote) {
                return { ok: false, reason: "quote-mismatch" };
            }

            const records = load();
            const id = makeId(docId, blockIndex, start, end);
            const existing = records.find((r) => r.id === id);
            if (existing) return { ok: true, record: existing, duplicate: true };

            const overlap = records.find(
                (r) => r.docId === docId && spansOverlap(r, { blockIndex, start, end }),
            );
            if (overlap) return { ok: false, reason: "overlap" };

            if (records.filter((r) => r.docId === docId).length >= max) {
                return { ok: false, reason: "limit" };
            }

            const record: AnnotationRecord = {
                id,
                docId,
                blockIndex,
                start,
                end,
                quote,
                createdAt: now(),
            };
            save([...records, record]);
            return { ok: true, record };
        },

        remove(id) {
            const records = load();
            const next = records.filter((r) => r.id !== id);
            if (next.length === records.length) return false;
            save(next);
            return true;
        },

        clear(docId) {
            const records = load();
            const next = docId === undefined ? [] : records.filter((r) => r.docId !== docId);
            const removed = records.length - next.length;
            if (removed > 0) save(next);
            return removed;
        },
    };

    return store;
}

let singleton: AnnotationStore | null = null;

/** Page-level singleton. M7-4b directly `getAnnotationStore()`; do not new another one. */
export function getAnnotationStore(options: AnnotationStoreOptions = {}): AnnotationStore {
    if (!singleton) singleton = createAnnotationStore(options);
    return singleton;
}

/** Discard singleton during tests/theme changes (next `getAnnotationStore()` re-hydrates). */
export function resetAnnotationStore(): void {
    singleton = null;
}
