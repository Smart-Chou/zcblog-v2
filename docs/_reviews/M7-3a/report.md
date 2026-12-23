# M7-3a · Share entry + WeChat QR overlay visuals (no poster generation)

- Card: `t_29c35d53` (blog2 board) · assignee `blog-fe` · 2026-11-09
- Workspace: `/Users/chowcong/Documents/WebSiteCode/zcblog-v2`
- Conclusion: **Complete** — Share entry bar and WeChat QR overlay reskinned per `selection.md` §4.17 modal/sheet direction; preserved all `share.ts` behaviors. **This card does not generate 3:4 posters**; poster generation is split into M7-3b.
- Source files: 3 — `src/components/Article/PostShare.astro`, `src/styles/pages/share.css`, `e2e/share.spec.ts`; `share.ts` / `overlay.ts` / `article.css` / `overlays.css` / `package.json` unchanged.

## 1. What was done

### Share entry bar

- Desktop: "Share to" on left + real share count (terracotta bar), 9 icons in white tray on right; platform order, links, and `target/rel` preserved.
- Mobile (≤640): entry bar changed to **2-column grid**; each cell has a fixed 3.25rem height to prevent Chromium from clipping the second row when `aspect-ratio` infers content height.
- Still keeps three actions: WeChat Official Account / Copy / System Share; share count comes from existing site data, not fabricated.

### WeChat QR Overlay

- Desktop 1440: Centered card (`min(22rem,100%)`), top WECHAT QR label + close button, segmented QR, description, and article URL; overlay covers viewport.
- Mobile 390: Same DOM becomes a bottom sheet; QR area and entry bar share the same token grid; focus returns to previous element after closing.
- QR is still **`import("uqr")` only after clicking WeChat**; HTML in closed state does not inline QR or download overlay base.
- Fixed issue where transform transition caused "overlay only covering half screen, unable to close via click-outside for first 150ms": only fade-in is kept when in position.

## 2. Acceptance

```bash
pnpm exec playwright test e2e/share.spec.ts --reporter=line
```

- **6 passed / 4 skipped** (screenshot cases gated by `SHOTS=1`); 1440 closed state has 7 external anchors with unchanged order and real URLs; overlay/QR chunk loads only after opening WeChat; copied link writes current article URL.
- axe share overlay: light/dark **serious=0 / violations=0**.
- 390 entry bar grid has no horizontal overflow; sheet width ≥ viewport − 20 (accounting for scrollbar-gutter), bottom-aligned, toggleable with focus return.
- Evidence screenshots (`docs/_reviews/M7-3a/screens/`):
  - `bar-light-1440.png` / `bar-dark-1440.png`
  - `bar-light-390.png` / `bar-dark-390.png`
  - `modal-light-1440.png` / `modal-dark-1440.png`
  - `sheet-light-390.png` / `sheet-dark-390.png`

## 3. Operator Review

- `type-check` PASS、`gates:all` **8/8 PASS**、`gates:surfaces` PASS。
- `build:ci` **477 pages**; `perf-budget` **over=0** (article CSS p95 39.3/45, JS p95 38.7/40; page JS max 30.0/30).
- Local `pages.visual` **42 passed** (share entry bar skinning introduced no page baseline drift; article page 375/768/1280 all passed).
- Worker run 137 timed out at 30m hard limit (1833s); run 138 reclaimed and finalized by operator. Final commit split into two: `5908f71` (main) + operator's `fix(share)` (grid height, transitions, assertions).

## 4. Explicitly Out of Scope

1. **3:4 Share Poster Generation**: Satori / `@marxchou/dogeared-og-image` build-time generation is not in this card; current overlay is WeChat QR, not poster preview.
2. **Poster Download / Short Link Fallback**: M7-3c.
3. **Quote Card Canvas**: M7-3d.
4. Share bar retains existing site platform collection; no new platforms or fake share counts added.

## 5. Known Boundaries

- Mobile entry bar icon grid depends on `scrollbar-gutter: stable`'s 15px slot, so tests allow 20px margin for sheet width; this is a browser geometry difference, not layout overflow.
- QR overlay follows "WeChat scan-to-share" semantics and does not serve as OG poster preview; it should not be accepted as a share poster before M7-3b/3c integrates generation.
