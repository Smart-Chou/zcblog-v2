/**
 * Music entity data (M2-8b)
 * -----------------------------------------------------------------
 * Handwritten typed data; schema at `src/types/entities.ts` (musicSpec).
 *
 * Data integrity: the four works are not fabricated playlists; all come from the site's existing Douban music snapshots
 * (`src/data/douban.json`'s `type: "music"` 4 entries). Album name / performer / release year /
 * Douban ratings all cross-checked against Douban entry pages (2026-05 snapshot, `note` notes headcount):
 *  Timeless 2018 · 30385142 · 9.1 (2065 people)
 *  Bare Face 2010 · 5064190 · 8.4 (14195 people)
 *  Mist Quest 2010 · 4913704 · 8.5 (9131 people)
 *  Custom 2009 · 3711014 · 8.8 (18439 people)
 * Covers are the same images already downloaded to `public/images/douban/` in the snapshot; no extra scraping.
 *
 * Regarding `audio`: **none of the four have it**. M2's boundary is no Meting / NetEase Cloud API, no self-hosted audio,
 * so this relation only has external links (go to Douban entry). Missing `audio` directly means no `<audio>` on page,
 * no audio requests — player loads on-demand only when someone actually clicks "Preview" and the entry has a source.
 * To add preview sources later, only add `audio: "https://…"` on that entry (must be absolute http(s) URL; gate blocks relative paths).
 * One more prerequisite: site CSP is `default-src 'self'`, no `media-src`, **cross-origin audio will be blocked by browser**
 * (tested: goes straight to error state). To actually enable preview sources, platform must allow media sources in CSP (M3 decides);
 * until then this page's player is just a shell — that's why these four don't write `audio`.
 *
 * New work = append an object, ordered by release year descending (page renders in file order, no self-sorting).
 * `id` is a stable key; do not change with title.
 */
import type { EntityMeta, MusicTrack } from "~/types/entities";

export const musicMeta: EntityMeta = {
    updated: "2026-11-04",
    owner: "MarxChou",
    // Hand-copied from Douban music snapshot (douban.json) + Douban entry verification; not imported from third-party API.
    source: "manual · douban music snapshot (douban.json) + music.douban.com subject pages",
};

export const music: MusicTrack[] = [
    {
        id: "jue-dai-feng-hua",
        title: "绝代风华",
        artist: "许嵩",
        format: "single",
        year: "2018",
        cover: "/images/douban/30385142.webp",
        note: {
            zh: "2018 年的单曲，豆瓣 9.1（2065 人评价，2026-05 快照）。四张里最晚的一张。",
            en: "A 2018 single, rated 9.1 on Douban (2,065 ratings, May 2026 snapshot) — the newest of the four.",
        },
        links: [{ label: "Douban", href: "https://music.douban.com/subject/30385142/" }],
        updated: "2026-11-04",
    },
    {
        id: "su-yan",
        title: "素颜",
        artist: "许嵩 / 何曼婷",
        format: "single",
        year: "2010",
        cover: "/images/douban/5064190.webp",
        note: {
            zh: "2010 年的对唱单曲，豆瓣 8.4（14195 人评价）。",
            en: "A 2010 duet single, rated 8.4 on Douban (14,195 ratings).",
        },
        links: [{ label: "Douban", href: "https://music.douban.com/subject/5064190/" }],
        updated: "2026-11-04",
    },
    {
        id: "xun-wu-qi-shi",
        title: "寻雾启示",
        artist: "许嵩 / VAE",
        format: "album",
        year: "2010",
        cover: "/images/douban/4913704.webp",
        note: {
            zh: "2010 年的专辑，豆瓣 8.5（9131 人评价）。",
            en: "A 2010 album, rated 8.5 on Douban (9,131 ratings).",
        },
        links: [{ label: "Douban", href: "https://music.douban.com/subject/4913704/" }],
        updated: "2026-11-04",
    },
    {
        id: "zi-ding-yi",
        title: "自定义",
        artist: "许嵩 / Vae",
        format: "album",
        year: "2009",
        cover: "/images/douban/3711014.webp",
        note: {
            zh: "2009 年的首张专辑，豆瓣 8.8（18439 人评价）。四张里最早的一张。",
            en: "The 2009 debut album, rated 8.8 on Douban (18,439 ratings) — the earliest of the four.",
        },
        links: [{ label: "Douban", href: "https://music.douban.com/subject/3711014/" }],
        updated: "2026-11-04",
    },
];
