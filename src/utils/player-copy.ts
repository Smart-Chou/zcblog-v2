import { getLocale, t } from "~/utils/i18n";

/**
 * Resolve 14 SitePlayer strings from i18n server-side and serialize them into the page marker; importing dictionaries into the lazy client chunk would exceed the 4KB gzipped budget.
 * Keep the module locale-agnostic like `music-player.ts`; `seek` is reserved for future on-demand sources, and this utility must remain server-only.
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
