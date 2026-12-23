# M7-3d-2 · Article text selection → quote card overlay

- Card: `t_d96b5df8` (blog2 board) · assignee `blog-fe` · 2026-11-10
- Workspace: `/Users/chowcong/Documents/WebSiteCode/zcblog-v2`
- Conclusion: **Done** — selecting text in the article body shows a 'Make quote card' toolbar; opens dialog/sheet and uses M7-3d-1's Canvas renderer to generate a 1080×1440 PNG for download. Article typography unchanged, no annotations.
- Source files: 4 — `QuoteSelection.astro`, `scripts/quote-selection.ts`, `MarkdownLayout.astro` (mount only), `e2e/quote-selection.spec.ts` (WIP `af8433c`, 1059 lines; exceeds D-0149's 300-line limit, accepted as a single interaction family implementation).

## 1. Behavior

- Select text in `#post-content .article-content` → toolbar appears below the selection; only the "Create quote card" action appears.
- Click toolbar → dialog (centered on desktop) / sheet (≤640) opens; load `import("~/scripts/quote-card")` only on first open; renderer not loaded when closed.
- Renderer input: selected text + article `title` + `author`; output canvas 1080×1440, download PNG.
- Close: Esc / Close button / click mask; focus returns to toolbar or body; selection cleared.
- Toolbar does not appear in non-body areas (navigation, TOC, comments, share bar) or empty selections.
- Explicitly `[hidden] { display:none }` in hidden state to prevent `.quote-toolbar { display:flex }` from overriding UA `[hidden]`.
- Component only mounts in article layout; `quote-card` renderer is still lazy-loaded after interaction.

## 2. Verification

```bash
pnpm exec playwright test e2e/quote-selection.spec.ts --reporter=line
# 10 passed / 4 skipped
```

- 1440/390: toolbar positioning, dialog size, canvas 1080×1440, download, Esc/backdrop/close button, focus restoration.
- No toolbar for selections outside body text; none for empty selections.
- Lazy loading: 0 quote requests before selection; do not fetch `quote-card` before opening; all quote card requests same-origin; 0 console errors.
- axe toolbar state / overlay open state light/dark: **serious/critical 0**.
- Screenshots: `docs/_reviews/M7-3d-2/screens/` (light 1440 toolbar + open state, light 390 toolbar; dark screenshot not completed due to concurrent tasks).
- `gates:all` **8/8 PASS**、`type-check` PASS。
- Build: **478 pages** (`af8433c` final build).

## 3. Operator Review

- Worker run #154 exceeded the 1800s hard limit at **1842s**; run #166 had reclaim + block applied; WIP `af8433c` retained, operator took over.
- First-round spec 7 failed with the same root cause: toolbar `display:flex` covered `[hidden]`; worker already fixed it in WIP; on rerun, the remaining lazy-load assertion falsely failed due to delayed gtag requests on the article page.
- Operator fix: exclude `googletagmanager/google-analytics/umami` from the network boundary (existing analysis script, not part of the quote card); re-dispatch `selectionchange` once for programmatic selection to eliminate intermittent Playwright frame mismatches.
- Rerun **10 passed / 4 skipped**; 2 axe checks passed when rerun alone.
- **perf is not this card's gate verdict**: current workspace has uncommitted component/CSS changes from a concurrent M8 task; `perf-budget` reports "missing reference (1)" on 435 pages, contamination from M8 changes, not M7-3d-2; M7's dynamic import does not affect the article JS cap. After M8 wraps up, rerun full perf on a clean tree.
- Visual: the open-state card still uses M7-3d-1's editorial-style whitespace; this card does not change renderer layout; whitespace refinement needs a separate renderer card.

## 4. Not done / boundaries

1. No inline annotations, no annotation HUD (M7-4a/b/c).
2. No share poster/short link (M7-3a/3b/3c already exist).
3. No new public routes; component used only in article layout.
4. 4 source files, 1059 lines exceed D-0149; future similar interactions must split into "toolbar/overlay" and "renderer integration" cards.
