/**
 * Radio data, the sole SitePlayer data source: add a station by editing only this file; no literal URLs appear in
 * components or scripts.
 *
 *
 * `live` streams render no progress bar.
 *
 * Empty `radioStations` is valid (no player site-wide, build still succeeds); any derived export must not dereference it.
 *
 * Preview with `PUBLIC_RADIO_STATE=empty`; probe `pnpm probe:radio-empty`.
 */

export interface RadioStation {
    /** Stable id (used by localStorage and API, does not change with display name). */
    id: string;
    name: string;
    /** One-line subtitle (shown in expanded state). */
    detail: string;
    /** Description copy (shown on /radio/ page). */
    note: string;
    /** English version of description copy; falls back to zh `note` when template language has no body of its own. */
    noteEn?: string;
    /** Live stream URL, must be https absolute address (CSP allowlist synced). */
    url: string;
    /** Station's own page, for "official site" external link fallback. */
    home: string;
    live: boolean;
}

/** Dataset itself. **Do not import this directly** — use `radioStations` below (it carries the build-time empty-state hook). */
const ALL_STATIONS: RadioStation[] = [
    {
        id: "radioparadise",
        name: "Radio Paradise",
        detail: "Human-curated · Main Mix",
        note: "Human-curated and ad-free; the public 128 kbps stream is meant for players like this one.",
        noteEn: "Human-curated and ad-free; the public 128 kbps stream is meant for players like this one.",
        url: "https://stream.radioparadise.com/mp3-128",
        home: "https://radioparadise.com/music/what-is-playing",
        live: true,
    },
];

export const radioStations: RadioStation[] =
    import.meta.env.PUBLIC_RADIO_STATE === "empty" ? [] : ALL_STATIONS;

/**
 * Whether any playable station exists. For **gate script**: empty list means player chunk not imported at all
 * (S0's "0-byte player" thus upgraded from data fact to code guarantee).
 *
 * Deliberately export boolean not array: gate script is inlined into every page; exporting array would pull stream URLs
 * into site-wide HTML. At build time this ternary and `ALL_STATIONS` are both constant-folded / shaken off.
 */
export const radioHasStations = radioStations.length > 0;

// Nightride FM removed: no authorization text found for that station
//  — /terms, /tos, /terms-of-use, /about all return same 31,011-byte homepage,
// old terms page nightridefm.creator-spring.com/terms-of-use now HTTP 410 Gone.
// "Stream reachable" ≠ "licensed to play", so not in data source; CSP also narrowed to only RP origin.
// To add a new station: first log an approval in decision-log (origin must be exact; no `*` or broad `https:`).

/**
 * Default station id; empty list yields `null` (not `undefined`).
 *
 * Caller treats `null` as "no playable station": no player mounted, `/radio/` renders empty state. Never use
 * `radioStations[0]!` here.
 */
export const radioDefaultStation: string | null = radioStations[0]?.id ?? null;
