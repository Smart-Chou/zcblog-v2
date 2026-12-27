/**
 * Radio data (M8-4 sole data source for SitePlayer).
 *
 * Spec requires "source must be data; hard-coded URL inside component is a violation" (26-m8-4-player-spec §1.4).
 * This is that data: add a station by editing only this file; no literal URLs appear in components or scripts.
 *
 * `live: true` = infinite stream (no duration, not seekable). Player therefore **does not render progress bar**
 *  — spec §4.3 progress bar contract only holds for tracks with length.
 *
 * **Empty array is a valid state**: `radioStations = []` means no player rendered site-wide (compliant shutdown,
 * or temporarily no licensed stations). At this point `astro build` must still succeed: `/radio/` renders
 * empty state, 0 `site-player` nodes site-wide, player chunk never requested.
 * Therefore, **any derived value exported from this file must not dereference an empty array** (`radioStations[0].id` was once in
 * Throw `TypeError` on empty array, causing the entire site build to fail during the config module phase — D-0172.
 *
 * Build-time preview empty state: `PUBLIC_RADIO_STATE=empty pnpm build` (same build-time hook as games / culture
 * dataset unchanged, used only for acceptance and screenshots). Regression probe: `pnpm probe:radio-empty`.
 */

export interface RadioStation {
    /** Stable id (used by localStorage and API, does not change with display name). */
    id: string;
    /** Display name. */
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
    /** Infinite stream. */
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

// Nightride FM removed (D-0170 / D-0169): no authorization text found for that station
//  — /terms, /tos, /terms-of-use, /about all return same 31,011-byte homepage,
// old terms page nightridefm.creator-spring.com/terms-of-use now HTTP 410 Gone.
// "Stream reachable" ≠ "licensed to play", so not in data source; CSP also narrowed to only RP origin.
// To add a new station: first log an approval in decision-log (origin must be exact; no `*` or broad `https:`).

/**
 * Default station id; **empty list yields `null`** (not `undefined`, not non-null assertion).
 *
 * Contract: caller receiving `null` treats it as "no playable station" — player not mounted, `/radio/`
 * renders empty state. Never use `radioStations[0]!` here to erase this slot (D-0172).
 */
export const radioDefaultStation: string | null = radioStations[0]?.id ?? null;
