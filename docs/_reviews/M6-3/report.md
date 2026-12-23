# M6-3 · Article detail page rework (toc + mobile_article_detail)

- Card: `t_5080b864` (blog2 board) · 2026-11-08
- Baseline: `main` @ `49581a6` (M6-2 finalized)
- Inputs: `selection.md` §4.2; desktop `screens/marx_s_blog_toc`, mobile `screens/marx_s_blog_mobile_article_detail`, dark reference `screens/marx_s_blog_1`, drawer `screens/marx_s_blog_slide_over_toc_sheet`
- Commit: `48e30e9` feat(m6-3) · this report; operator patch `2f6fb32`
- Note: attempt 1 timed out at 150 iteration budget (changes landed in workspace), attempt 2 took over: **re-ran all remaining gates in acceptance list** (build/perf-budget, gates, type-check, pages-article, macOS+Linux visual baselines), and completed three unfinished items from attempt 1 — Linux baseline, 1024 dark evidence screenshots, mobile drawer e2e. attempt 3 (operator) reviewed CI, found and fixed shell dark contrast + full-width overflow, regenerated four visual baseline sets; figures in this report reflect final state after operator review.

## 1. Changes (7 source files ≤ stop 10)

| File | Content |
|---|---|
| `src/layouts/MarkdownLayout.astro` | `.post-layout` 8/4 skeleton (`.post-main` / `.post-rail`); mobile `.post-toolbar` "TOC N" trigger button (`popovertarget="post-toc-drawer"`); comment shell moved to main column bottom; related reads `<RelatedPosts variant="rail">` placed at content end; right column `.post-rail__sticky` = TOC card + author card |
| `src/components/Article/Toc.astro` | TOC card (build-time render, D-0082 unchanged) + right `popover` drawer; remove script's "fixed/absolute bottom-stick" positioning logic (switch to pure CSS sticky). Class name fingerprints `.toc` / `.toc-content` / `.toc-list(-item)` / `.toc-link` / `.post-toc__title` all retained (tocbot, axe scope, e2e depend on them) |
| `src/components/Article/RelatedPosts.astro` | Add `variant="rail"`: vertical entries (thumbnail + title + date), same DOM for desktop/mobile |
| `src/utils/toc.ts` (new, 39 lines) | `tocNodes()`: single source of truth for TOC tree and section count, desktop card and mobile button share count, avoid duplicate calculation |
| `src/styles/pages/article.css` | +506 lines: 8/4 layout, TOC card, drawer (incl. overlay, animation), author card, related reads vertical, breakpoint 1023/1024 seamless |
| `src/styles/toc.css` | `.toc` removes `position: fixed` and `≤1280 隐藏` (sticky handled by layout) |
| `src/styles/base.css` | operator fix: dark `--shell-fg-muted` raised to ink-200 (header/footer semi-transparent bg 4.24→5.1:1); `.content--full` width `100%` fixed `/douban/` 24px overflow |

Test/baseline side (not in source file count): `e2e/pages-article.spec.ts` (+119), `e2e/pages.visual.spec.ts` (KNOWN_OVERFLOW cleared), `e2e/__screenshots__/pages{,-linux}/article-*.png` (12 regenerated).

No changes to `src/pages/**`, routing, content schema, `packages/tokens/tokens.json`, fonts, `package.json` (0 new deps).

## 2. Layout highlights (measured, incl. scrollbar delta)

| Viewport | Main column | Right column | TOC card | Document-level horizontal overflow |
|---|---|---|---|---|
| 1440 | **707** @x=167 | **353** @x=905 | 353×501, sticky top=**88** (still 88 after scrolling 4000px) | −15 (= classic scrollbar) |
| 1024 | **619** @x=24 | **310** @x=675 (no collapse) | Visible | −15 |
| 390 | **355** @x=10 (single-column) | Static TOC card **0×0** (invisible, DOM remains) | Trigger button 99×36 "TOC 8" | −9 |
| 375 (visual gate viewport) | 340 | — | — | **−2** (M5-11 frozen `article@375: 16` cleared to zero) |

- **Long table**: widest table in body 640px, inside 340px container — table itself `overflow-x: auto` (client 340 / scroll 640), ancestor box `scroll 363 / client 340` only extra 23px falls in page right padding, document `scrollWidth` still less than `clientWidth`. Code blocks same measure (`pre` overflow-x auto). Therefore `KNOWN_OVERFLOW` changed from `{article@375: 16}` to `{}`, gate requires ≤1px for all pages/viewports.
- **Mobile drawer**: at 390 `popover` panel x=**32**, width **343**, right edge flush with available viewport (diff 15px = headless classic scrollbar; real device overlay scrollbar 0), overlay is `::backdrop`. After Esc close `document.activeElement` returns to `.post-toc-trigger` (e2e assertion), click overlay light-dismiss, **0 lines new JS** (all declarative HTML `popover` behavior).
- **Related Reading Position**: Remains at the end of the article (rail layout), not in the right sidebar — a 900px viewport cannot fit the sticky "Table of Contents + Author + Related" cards, and the draft itself places related reading after the article body.

## 3. Verification (attempt 2 on macOS 15.7.7 / node 26.0.0)

```text
pnpm run gates:all          exit 0
  atoms=12 ui=23 page-organisms=11 layout=1 dup=0 total=47
  Doc contrast line 49 · packages=3 violations=0 · overlay unclassified=0 (1279)
  icons 8/8 PASS（sprite 70 <g>）
pnpm run gates:surfaces     PASS  new_hits=0 · pages_hits=2(legacy frozen) · baseline 41/84
pnpm run type-check         exit 0
pnpm run build:ci 477 pages (2m39s)
python3 scripts/gates/perf-budget.py dist
  749 pages scanned · over=0 · a7_missing=[]
  p95  HTML 149.6/60.3/55.1 · JS 38.4/24.5/24.5 · CSS 36.6/28.9/30.4 KB
pnpm exec playwright test e2e/pages-article.spec.ts        23 passed / 5 skipped
pnpm exec playwright test e2e/design-atoms.visual.spec.ts e2e/pages.visual.spec.ts
  macOS 108 passed (72 atoms + 36 pages, consecutive x2)
docker playwright:v1.63.0-noble pages.visual 36 passed (consecutive x2)
```

- **JS delta 0**: JS p95 for the three page types is on the same order of magnitude as `38.6 / 24.5 / 24.5` for `38.4 / 24.5 / 24.5 KB` and M6-2 (no new scripts, the 4 `<script>` in `MarkdownLayout` are all existing markmap/chart/reveal/tabs conditional scripts); drawer Esc, focus restoration, and overlay closing are all handled by native browser `popover`; `Toc.astro` has no new client-side code.
- **Readable without JS**: Under `javaScriptEnabled:false`, the desktop TOC card is visible and navigable (original D-0082 use case), the mobile **drawer can also open** (`popovertarget` is declarative), 29 `.toc-link` items, and clicking `#准备工作` lands on `top=99.9px` (new use case).
- **Mobile Drawer e2e (2 new cases)**: ① 390 static TOC card is invisible (any of 0×0 / display:none / visibility:hidden) + trigger button has `popovertarget` + 29 TOC items after opening + flush to right edge + Esc to close + focus return + click overlay to close; ② Drawer opens and anchor navigation works without JS.
- **Linux baseline is not macOS spoofing**: `pages-linux` inside the container is **identical** to the 36 PNG `diff -rq` in the repo (0 pixel difference, matches CI `maxDiffPixels 0`). The baseline was generated in `mcr.microsoft.com/playwright:v1.63.0-noble` and **re-run with the same PNGs** after formatting, still resulting in 36 passed.
- **Only article-* baselines changed**: All 6 macOS + 6 Linux `git status` are `article-*`, and home/archives/albums/culture/projects has not moved a single pixel — this card did not leak to other pages.
- **Prettier/Formatting**: All modified files in `prettier --check` are green (re-ran type-check, pages-article, and 108 macOS visuals after formatting; no pixel drift).

## 3.1 Operator Review Patch (2026-11-08 22:50)

CI `A11y PR smoke` failed 8 dark routes on `06880de`; nodes are `.pf-trigger-text`, `span[data-mod-key=""]`, `.nav-menu-btn-label`: `#8c867a` on the dark semi-transparent header against `#22252c` is only **4.24:1**. This is a legacy of the M6-1 shell token, not the M6-3 layout itself.

- Add `html[data-theme="dark"] { --shell-fg-muted: var(--color-fg-subtle, #a39d91) }` to `src/styles/base.css`; only change shell aliases, do not touch palette/body text.
- In the same file, change `.content--full` from `width: var(--content-width-max)` to `width: 100%` to fix the 24px horizontal overflow of `/douban/` at 1440 (`scrollWidth` 1464 → 1440).
- Re-tested strict a11y (including `/douban/`, `/article/debian-sing-box-proxy-pitfalls/`): **37 passed / 2 skipped / 0 failed**.
- Due to dark text color changes, all 72 macOS `design-atoms` + 36 `pages` baselines were regenerated and reviewed; CI will judge based on the new baselines.

## 4. Deviations from `selection.md` §4.2 / card body

1. **Card claims "retaining existing no-JS `<details>` fallback for `Toc.astro`" — but `<details>` does not exist in the original code**: `git show HEAD:src/components/Article/Toc.astro | grep -c '<details'` = 0. The 7 `<details>` on the page come from expressive-code's code folding, not the TOC. The no-JS fallback is now handled by "rendering the full TOC tree at build time + declarative `popover`," with new no-JS e2e coverage (desktop + mobile). This was also identified in attempt 1 and is now confirmed and implemented as a test.
2. **No custom JS for the drawer**: The slide-out drawer in the draft is implemented via `popover` + CSS transitions; Esc / focus return / overlay closing are all native browser behaviors. The trade-off is that drawer animations can only be expressed via `@starting-style`/`transition` of `popover` and cannot support horizontal drag-to-close — in exchange for the hard constraint of "JS Increment 0."
3. **Related reading at article end, not sidebar**: see §2 note (900px viewport can't fit three sticky cards, and article itself is after body).
4. **No mobile bottom tab bar or A-/A+ font size tool**: both are new components (font tool needs localStorage + modify `--text-base`), exceeds "reskin + reuse M6-1 atoms" scope; mobile retains M6-1 header menu + footer entry. Repo currently has no font size switching implementation (`grep -rn "text-base\|A+" src/components/Article src/layouts` empty).
5. **Comments only moved**: `.post-comments` moved to main column bottom, `WalineComment` component and provider unchanged (interaction owned by M7-2).
6. **Two test-side fixes (both in M6-3 scope)**:
   - `KNOWN_OVERFLOW` zeroed (card explicitly requires "M6-3 responsible for reducing KNOWN_OVERFLOW to 0").
   - Fix `分享弹层关闭态` test false positive: it only excludes `http://localhost:4321`, but baseURL is `127.0.0.1`, same-origin chunk `feature.DkFqrIlh.js` hash contains `qr` misclassified as third-party QR service. Changed to exclude same-origin by `page.url()` origin, criterion (zero third-party QR services) unchanged.

## 5. Screenshots

`docs/_reviews/M6-3/screens/` (real content build, `reducedMotion: reduce`, all third-party requests blocked):

- `m63-{1440,1024,390}-{light,dark}.png` — 6 above-fold screenshots
- `m63-drawer-{light,dark}.png` — 390 drawer open
- `m63-scroll.png` — 1440 TOC still stuck at 88px after 4000px scroll
- `m63-end.png` — 1440 footer (related reading vertical + comment shell)

## 6. Remaining

- Mobile bottom tab bar, font size A-/A+, TOC/archive/series entries: per plan belong to later page cards or M7.
- Sidebar still shows at 1024 (article also two-column); to collapse to single column at 768, need separate card to decide breakpoint semantics (now 1023/1024 strictly aligns with M6-1 shell breakpoints).
- `perf-budget` article JS headroom only +1.1KB (2.8%): this card adds no JS, but next card touching article page scripts must watch this.

## 7. Final CI (operator)

- `2f6fb32` · CI **42493287438**: test / gates / visual (atoms 72 + pages 36 · linux) / contract all success.
- `2f6fb32` · A11y PR smoke **42493287379**：strict 11 routes success。
