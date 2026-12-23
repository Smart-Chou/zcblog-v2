# M2-13b · ARIA semantics and accessible-name fixes (share-pop / pagination / anime tabs / task list / link-name / footer / hit areas)

> Source: M2-12b exit audit (`docs/_reviews/M2-12/audit.md` §6.1 second half + §6.2) and M2-13a contrast closure (`docs/_reviews/M2-13/report.md`).
> This card only changes **ARIA semantics / accessible name / hit area**, zero color changes.

## 1. Conclusion

`AUDIT_BASELINE=0` (strict zero-tolerance) full run **586 pages × dark**:

```
611 passed (14.7M) · 2 skipped (AUDIT_SHOTS not open, skip two screenshots)
violations: 0 rules / 0 pages / 0 nodes ← before 6 rules / 139 nodes, including 2 critical rules
incomplete: color-contrast 551 pages / 3437 nodes · aria-required-children 1 page / 1 node
dark structural layer: 586/586 theme active · bg >0.010 on 0 pages · 1440 horizontal overflow 0 · HTTP all 200
P-09 mobile: 24 combos (4 pages × 2 themes × 3 viewports) overflow 0
```

`axe-known.json`: **7 → 0** (`M2-12/audit-data`, `M2-13/audit-data`, `M2-13b/audit-data` three locations synced to `[]`).
After baseline cleared, default run (no `AUDIT_BASELINE=0` set) also equals strict mode—any new serious/critical directly fails.

Raw data: `docs/_reviews/M2-13b/audit-data/{axe,dark-pages,mobile}.jsonl` + `denominator.json` (586 pages / 2 meta refresh redirect stubs: `/blog/`, `/en/blog/`).

## 2. Fix item by item

| # | Item | Before fix (M2-12b data) | Fix method | Fix location |
|---|---|---|---|---|
| 1 | `.share-pop` closed state focusable | `aria-hidden-focus` serious · 85 pages / 85 nodes | Closed state `visibility: hidden` (+ open state `visibility: visible`), `visibility` uses `0s linear <duration>` to delay until fade-out ends, animation unchanged | `src/styles/article.css` |
| 2 | Pagination disabled state | `aria-prohibited-attr` serious · 19 pages / 19 nodes | Two nav `<a>` add `role="link"`: disabled state lacks `href` (Astro omits `undefined`) → falls to generic, `aria-label`/`aria-disabled` ignored; when `href` present `role="link"` matches implicit role | `src/components/UI/Pagination.astro` |
| 3 | Bangumi tab | `aria-allowed-attr` **critical** · 2 pages / 10 nodes | `nav role="tablist"`; button `role="tab"` + `id="tab-<id>"` + `aria-selected` + `aria-controls="panel-<id>"`; region `role="tabpanel"` + `id="panel-<id>"` + `aria-labelledby` | `Bangumi/TabNav.astro`、`Bangumi/BangumiSection.astro` |
| 4 | Douban tab (same pattern) | Same pattern, not in red before fix | Same as above (`data-tab`'s `aria-selected` written by `tab-nav.ts`, missing role = same violation) | `src/components/Pages/DoubanContent.astro` |
| 5 | Task list checkbox | `label` **critical** · 1 page / 8 nodes | Add rehype plugin: for `input[type=checkbox]` inside `li.task-list-item` add `aria-label` = that list item text (collapse whitespace + truncate to 80 chars), no structure/style/`checked` changes | `src/rehype-plugin/rehype-task-list-a11y.ts` (new) + `astro.config.mjs` |
| 6 | Body image links | `link-name` serious · 2 pages / 8 nodes | When a lightbox wraps `<a class="img-link">`, add `aria-label`: if `alt` is present, use `alt`; otherwise `查看大图` (zh) / `View full-size image` (all other languages) | `src/utils/fancybox.ts` |
| 7 | Footer stats | `aria-prohibited-attr` incomplete · 546 pages / 546 nodes | `.footer-stats` add `role="group"` (`aria-label` is not supported on `div` without a role) | `src/components/Layout/Footer.astro` |
| 8 | Social icon hit area | `target-size` serious · 1 page / 9 nodes (`/design/components/author/`) | Doc page example area gives `.author-links a` 24×24 minimum (`display:inline-flex` + `min-width/height`). Production page's 34px comes from global `article.css`, unaffected | `src/pages/design/_docs/DemoFrame.astro` |

## 3. Three judgments worth noting

1. **share-pop uses `visibility` instead of `inert`.** Turning off focusability has three routes: `inert` / `hidden` / `tabindex="-1"` — `hidden` loses the transition, `inert` requires reverse removal in the open state (the overlay base's `open/close`, `ovl:close`, and outside-click/Esc all need handling, a behavior change), `tabindex` must be flipped per element. `visibility: hidden` one line of CSS removes it from both the Tab order and the screen reader tree, and pairing it with `visibility 0s linear <duration>` pushes its effective point past the fade-out. Verified: in the closed state the button `focus()` has no effect, focus lands on the close button in the open state, it becomes unfocusable again after Esc, and within 0.1s of closing it still `visible` (the fade-out isn't cut off).
2. **Image link copy cannot be in ten languages.** This code sits in `BaseLayout`'s common chunk, every page loads it: ten-language copy measured pushes blog list page JS to 28.2KB (budget 28KB), pages 9-19 over budget. Compressed to zh/en two lines returns to 28.0KB (exactly on budget). Non-zh/en pages fall back to English—those 8 languages currently only have fallback body, consistent with content facts.
3. **Hit area fix on doc page, not in component.** Violation only appears in `/design/components/author/` (doc page doesn't load `article.css`, example area is raw layout). Putting rule in `Author.astro` scoped style would add ~0.5KB inline styles to **every page with author card** (measured archives 105.3KB, exceeds HTML budget)—`target-size` is a doc example issue, so fix lands in `DemoFrame`.

## 4. Cost and regression surface

**Performance (`perf-budget.py dist`, 586 pages)**: `0 页超支`, exit 0.

| Page type | HTML p95 | JS p95 | CSS p95 | Tightest headroom |
|---|---|---|---|---|
| article (85) | 177.5KB | 38.2KB | 31.8KB | +0.8KB html |
| list (286) | 67.1KB | 27.3KB | 25.9KB | +0.0KB js（`/blog/1/`） |
| page (215) | 92.7KB | 28.0KB | 27.8KB | +0.0KB html（`/ja/archives/`） |

Vs M2-13a baseline: JS p95 per page type **+0.1KB** (lightbox copy into common chunk), HTML roughly flat (`/archives/` +11B, `/blog/1/` +40B, home +11B, from footer `role="group"` and pagination `role="link"`). **List page JS headroom now zero**—next card adding anything to common chunk will immediately overrun, this is the real risk left by this card, written here not buried in data.

**Functional probes (5, final dist actual run)**:

- `.share-pop`: closed state `visibility:hidden` + button `focus()` ineffective; open state `visible`/`aria-hidden=false`/`data-overlay=share`/focus on close button; after Esc falls back to closed state; fade-out still present (0.1s after close `visible`, 0.4s `hidden`).
- Bangumi: `tablist` + 5 tabs (`aria-selected` only one true) + `aria-controls` all hit targets + 5 `tabpanel`'s `aria-labelledby` correspond; click 2nd tab → `panel-book` shows, others `display:none`.
- Douban: 3 tabs / 3 panels, after switch only one `aria-selected=true`.
- Task list: 8 checkboxes all have `aria-label` (e.g. `AFFiNE 容器已重启`), `checked=false` / `disabled=true` unchanged.
- Image links: 4 `.img-link`'s `aria-label` all are `查看大图`.
- No duplicate ids: `/bangumi/`, `/en/bangumi/` (19), `/douban/`, `/en/douban/` (15) per-page dedup check 0 conflicts.

**Gate**: `prettier --check .` 0 · `astro check` 0 errors / 0 warnings / 6 hints · `verify-atoms` 18/18 · `verify-atom-docs` 8/8 · `verify-doc-drift` PASS (mismatch=0) · `check-tokens` 10/10 · `verify-surface-tokens` PASS (new_hits=0) · `verify-entities` 9/9 · `verify-i18n` 8/8 · `perf-budget` 0 overrun · `verify-component-inventory` **FAIL 1/8** (I7b `albumscontent` 0 refs, M2-11b recorded known-red, not introduced by this card).

## 5. Not done / boundaries

- **Color/contrast**: untouched (M2-13a boundary). In this card's retest `color-contrast` still incomplete (551 pages / 3437 nodes, non-text content and obscured backgrounds undeterminable), same nature as M2-12b, not a new issue.
- **`aria-required-children` incomplete (1 page)**: `/design/components/donatorslist/`'s `ul.donators[role=list]` child node shape pending; incomplete not red, left for future a11y card.
- **Overlay behavior logic**: zero changes, only modify closed state CSS visibility.
- **Not wired to CI**: `export-audit.spec.ts` full ~15 min + needs `I18N_LOCALES=all` build, CI prerequisite remains "scan subset by diff routes" or nightly full (M2-12b recorded).

## 6. Re-run

```bash
# Denominator: must pass I18N_LOCALES=all, otherwise only zh+en 474 pages
I18N_LOCALES=all npx astro build

# Full strict zero-tolerance (586 pages + 24 mobile combos, measured 14.7 min)
AUDIT_BASELINE=0 AUDIT_DATA_DIR=docs/_reviews/M2-13b/audit-data \
  npx playwright test e2e/export-audit.spec.ts

# Only run affected routes (for iteration)
AUDIT_BASELINE=0 AUDIT_ROUTES='/bangumi/ /douban/ /blog/1/ /design/components/author/ /article/affine-selfhost-ai-config/' \
  npx playwright test e2e/export-audit.spec.ts -g v01-all-pages
```

## 7. Commits

- `e3325d8` fix(a11y): M2-13b ARIA semantics and accessible names (7 fixes, 10 source files)
- `f1c608e` fix(a11y): M2-13b closure (img-link copy compressed to bilingual fallback / hit area minimum moved to DemoFrame)
