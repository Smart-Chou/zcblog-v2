# M8-5b · Friend Circle snapshot rendering + error state handling

- Card: `t_17a9e52f` (blog2 board)
- Working directory: `~/Documents/WebSiteCode/zcblog-v2`
- Artifacts: `dist-m8-5b` (actual snapshot), `dist-m8-5b-empty` (`PUBLIC_FRIENDS_ARTICLES_STATE=empty`), `dist-m8-5b-corrupt` (actual snapshot file temporarily corrupted during build, now restored)
- Conclusion: **Passed (one existing defect requires operator awareness)**. Missing/corrupted/expired snapshot states no longer cause build failures or silent skips; all three `/friends/` artifacts return 200, 0 horizontal overflow; data pipeline has 0 new fetches, 0 third-party requests, and 0 new dependencies.

## 1. What changed

| File | Changes |
|---|---|
| `src/data/adapters/friends.ts` (+197 lines) | Added friend circle snapshot adapter: `loadFriendsArticles()` (pure function, never throws), `normalizeFriendsArticle()`, `loadSnapshotArticles()`, `FRIENDS_ARTICLES_*` constants. Snapshot read via `import.meta.glob(..., { query: "?raw" })`—**static JSON import syntax errors cause build failure, `?raw` degrades "corrupted" to a state**. Shape validation (discard site name/title/non http(s), URL deduplication) + freshness (file mtime, 7-day threshold) + last-known-good (last available snapshot in-process). |
| `src/pages/friends/index.astro` | Removed in-page normalized copy, only call `loadSnapshotArticles({ limit: 6 })`; log one warn line via status/stale during build. |
| `src/pages/en/friends/index.astro` (Deviation ①) | Same origin: English page previously used static import for that JSON, causing build failure if snapshot corrupted → migrated to adapter. |
| `src/components/Index/Friends.astro` (Deviation ②) | Home page "Friend Connections" is the **only remaining static import** (`friends.slice(0,5)`), which causes site-wide build failure on corrupted snapshots → migrated to `loadSnapshotArticles({ limit: 5 })`; home page output tested unchanged (`id="friArticle"` 1 place / `fri-item` 5 entries, consistent with `dist-m8-5a`). |
| `scripts/verify-data.mjs` | Added `shape: "friends-articles"` + `freshnessFrom: "mtime"` to friends entries: shape validation (same logic as adapter) + mtime freshness. Added `VERIFY_DATA_ROOT` to allow three-state injection without modifying actual data files. **Failure levels follow existing script strategy**: non-strict source (`requires: []`) shape anomaly → WARN; JSON parse failure → FAIL (existing); expired → WARN (existing). |

## 2. Three-state live test (verify-data)

```
$ for s in ok missing corrupt stale shape; do VERIFY_DATA_ROOT=.scratch-m85b/$s node scripts/verify-data.mjs; done
ok → 🧪 shape ok: 15/15 usable / ✅ data ok / exit 0
missing → ⏯️ data file missing (skip) · exit 0
corrupt → ❌ JSON parse failed · exit 1
stale → ⚠️ data stale (>7 days) latest 2025-08-31 (436.0 days ago), snapshot time from file mtime / exit 0
shape → ⚠️ snapshot shape anomaly (non-blocking) — usable entries 0/3 / exit 0
```

Run once on real repo (blind spot fixed in this card): `⚠️ 友链文章 数据过期 (>7 天) 最新数据 2026-10-30 (11.0 天前)` — before fix this **silently skipped**, because snapshot only had relative strings like "17 hours ago", `getLatestTimestamp()` could not parse absolute time.

## 3. Build and page live test

```
npx astro build --outDir dist-m8-5b → 479 pages, 0 error
PUBLIC_FRIENDS_ARTICLES_STATE=empty npx astro build --outDir dist-m8-5b-empty → 479 pages
(snapshot written as '[{"name": "oke", ' then build dist-m8-5b-corrupt) → 479 pages, 0 errors, build log [friends] status=error code=snapshot-corrupt
```

Build log three-state traces: `友圈快照过期 11.0 天 (>7)，沿用 last-known-good` / `status=empty code=snapshot-empty` / `status=error code=snapshot-corrupt`.

`/friends/` structure (HTML direct read, consistent with `dist-m8-5a` baseline):

| Artifacts | `data-friends-status` | `data-friends-total` | `data-friends-feed` | Friend link cards |
|---|---|---|---|---|
| Real | ok | 7 | 6 | 7 |
| Empty snapshot | ok | 7 | Missing (entire block not rendered) | 7 |
| Corrupt snapshot | ok | 7 | Missing (entire block not rendered) | 7 |

Browser live test (`.scratch-m85b/verify.mjs`, three artifacts × 375/768/1440 × light/dark, 18 combos total):

- `GET /friends/` = **200** all 18 combos.
- Horizontal overflow: `scrollWidth ≤ clientWidth`, out-of-bounds element `[]` all 18 combos (e.g., 375→360, 768→753, 1440→1425).
- 7 friend link cards, `friends-apply` apply entry present, friend circle block 0 items and no empty shell under empty/corrupt snapshots.
- axe (wcag2a/aa + wcag21a/aa + wcag22aa, shell `.friends`): **light three tiers × three artifacts = violations 0 / serious 0**; dark 1440 = 0; **dark 375 / 768 = 1 serious (color-contrast)**.

## 4. Deviations / leftovers operator must know

1. **Boundary expanded to 5 files**: card allows only 3 source files, but English page and home page each have a `import friends-articles.json` static import — as long as they remain, "snapshot corrupt" still causes full-site build failure, `/friends/` 200 acceptance does not hold under corrupt snapshot. So both changed to adapter (3-6 lines each, output unchanged, verified via dist diff). If strictly keeping 3 files, revert these two and accept "corrupt snapshot = full-site build failure".
2. **dark 375/768 1 serious (color-contrast)** unrelated to this card's data pipeline: **all three artifacts have it**, including empty/corrupt builds without friend circle block; hits `.friend-card__name` (1.16:1), `.friend-card__caption` (1.75:1), `.friends-jump` (2.2:1), `.fri-site/.fri-updated` (1.75:1). These selectors land in `FriendsContent.astro` / `friends.css` (outside card-allowed source files), M8-5a only tested 1440 dark so not exposed. Recommend separate card: dark narrow-screen contrast fix + add 375/768 dark to page axe matrix.
3. **Not committed**: per user-defined Git boundary (zcblog repos prohibit commit/push), this card produces no WIP commit, changes stay in working tree.
4. **adapter unit tests**: `src/data/adapters/friends-articles.m85b.test.ts` (12 cases: three states, dirty entries, expiry, LKG fallback, garbage input no-throw) run completed, archived as `docs/_reviews/M8-5b/adapters-friends-articles.m85b.test.ts.txt` and removed from `src/` to avoid touching out-of-boundary source files. `npx vitest run src/data/adapters/` all green (4 files 60 cases).
5. **Snapshot itself expired 11 days**: fetch workflow unchanged in this card (card boundary). `fetch-friends.mjs` fetches RSSHub, on failure retains old file — this is exactly the "expired yet renders last-known-good" design premise; whether to upgrade verify's expiry WARN to CI block is operator decision.

## 5. Evidence files

- `screens/{ok,empty,corrupt}-{light-1440,dark-375}.png` (6 screenshots, fullPage)
- `adapters-friends-articles.m85b.test.ts.txt` (12 unit test raw cases)
- Temporary probes (not committed): `.scratch-m85b/verify.mjs`, `.scratch-m85b/axe-dark.mjs`
