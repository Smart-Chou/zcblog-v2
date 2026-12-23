/**
 * Game entity data (M2-7b; M8-6-1 data consolidation)
 * ------------------------------------------------------------------
 * Handwritten typed data; schema at `src/types/entities.ts` (gameSpec).
 *
 * From M8-6-1 onward is the **real empty state**: the original 4 `sample-*` (titles containing "(example)",
 * `meta.source = seed`) were structural samples that would cause the page to fail at G-08. Since only the site owner
 * knows what they've played, leave it empty so the page follows the designed empty-state branch instead of filling with fake records.
 *
 * When adding real records, append `title` / `platforms` / `status` / `note` per entry;
 * If `hours` / `rating` / `year` lack stats, **delete the field** — do not fill 0 (0 is a false fact).
 */
import type { EntityMeta, Game } from "~/types/entities";

export const gamesMeta: EntityMeta = {
    updated: "2026-11-11",
    owner: "MarxChou",
    source: "manual",
};

export const games: Game[] = [];
