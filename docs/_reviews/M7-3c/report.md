# M7-3c · Share overlay adds poster preview + download / short-link fallback

- Card: `t_a6bc6d7e` (blog2 board) · assignee `blog-fe` · 2026-11-09
- Workspace: `/Users/chowcong/Documents/WebSiteCode/zcblog-v2`
- Conclusion: **Done** — the share overlay now uses build-time `/poster/<slug>.png`; desktop is two columns (left 3:4 poster + right QR/platforms/actions), mobile single column; downloads the static poster; 'Copy short link' copies the canonical URL when no backend exists and shows fallback copy.
- Source files: 4 — `PostShare.astro`, `share.ts`, `share.css`, `e2e/share-poster.spec.ts`.

## 1. Behavior

- In the closed state `<img data-share-poster>` has **no src** and does not request `/poster/*.png`; src is written only when the overlay opens, and it waits for real pixels.
- Poster is 1200×1600 (3:4), previewed on the left on desktop; download link `href=/poster/<slug>.png` + `download`.
- Mobile 390: `.share-modal` is flex column, single column; platforms become a list; poster does not overflow horizontally; after closing, focus returns to the WeChat/share entry.
- Short link: this site has no short-link service, so none is faked; copies the canonical URL, status line shows 'No short-link service yet; full article link copied'; shows a manual-copy hint when the clipboard denies access.
- Keeps M7-3a's QR lazy loading, platform links, outside click/Esc, and Umami.

## 2. Acceptance

```bash
SHARE_POSTER_SHOTS=1 pnpm exec playwright test e2e/share-poster.spec.ts e2e/share.spec.ts --reporter=line
# 15 passed / 4 skipped
```

- 1440/390 share overlay axe light/dark: **serious/critical 0**.
- Closed-state requests: `/poster/*.png` 0, overlay base 0.
- Poster preview: `naturalWidth=1200`, `naturalHeight=1600`; download href points to the current slug.
- `share.spec.ts` no regression in existing share behavior.
- Evidence: `docs/_reviews/M7-3c/screens/{modal,sheet}-{light,dark}-*.png` (including shortlink status).

## 3. Operator Review

- `gates:all` **8/8 PASS**、`gates:surfaces` PASS、`type-check` PASS。
- `build:ci` 477 pages; `perf-budget` **over=0** (article JS p95 39.0/40, CSS 39.9/45; page JS max 30.0/30).
- `pages.visual` **42 passed** (article 375/768/1280 all passing; the share bar/overlay introduced no page baseline drift).
- Worker run 143 timed out at the 30-minute hard cap (1848s) and run 144 was reclaimed; after the WIP commit `e4923df`, the operator fixed the 390 single-column assertion (CSS was already flex column; the test misread leftover `gridTemplateColumns`) and completed the report/screenshots.

## 4. Not done / boundaries

1. Does not generate posters and does not change `packages/og-image/**`; posters come from M7-3b-2.
2. No third-party short-link service; the fallback copy is deliberate product behavior.
3. On mobile, the QR code is hidden under `[data-share-mode="poster"]` (scanning on the same device is pointless); platform and download remain available; desktop/non-touch devices keep the QR when scanning is needed.
