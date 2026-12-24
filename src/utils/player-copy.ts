import { getLocale, t } from "~/utils/i18n";

/**
 * SitePlayer UI copy (server-side lookup, M8-4 / DESIGN §5.7.1 prohibition item 11).
 *
 * Why this layer:
 *  1. Player static copy must come from i18n dictionary, not hard-coded in component (G1); see
 *  `docs/governance/decision-log.md`'s D-0172.
 *  2. **Cannot import dictionary in client chunk** (`src/scripts/site-player.ts` is lazy-loaded on-demand
 *  import block, stuffing 10 dictionaries would blow the 4KB gz budget registered by §7), so copy
 *  resolved server-side, written as 13+1 key JSON onto page mount marker, script reads.
 *  3. Same idea as `music-player.ts`'s `data-copy-*` (page provides copy, module locale-agnostic), just all 14 keys at once, saves 14 attrs.
 *  unrelated), just supplies all 14 keys here at once, saving 14 attributes.
 *
 * Key set matches item 9 of `docs/26-m8-4-player-spec.md` §7; `seek` currently has no consumers
 * (live streams do not render a progress bar), reserved for future on-demand sources.
 *
 * Runs only on the server (build time): referenced by `SitePlayerCopy.astro`'s frontmatter,
 * never enters any client bundle.
 */
export const playerCopyKeys = [
    "player",
    "play",
    "pause",
    "seek",
    "volume",
    "mute",
    "unmute",
    "close",
    "collapse",
    "expand",
    "error",
    "playing",
    "paused",
    "ended",
] as const;

export type PlayerCopy = Record<(typeof playerCopyKeys)[number], string>;

/** Fetch 14 keys by locale; unknown/missing translations fall back to zh via `t()`'s fallback chain (consistent with the rest of the site's copy). */
export function playerCopy(locale: string | undefined): PlayerCopy {
    const resolved = getLocale(locale);
    const entries = playerCopyKeys.map((key) => [key, t(resolved, `player.${key}`)] as const);
    return Object.fromEntries(entries) as PlayerCopy;
}
