# M2-13a · Dark contrast fixes (report)

> Card: `t_0ed1c793` | Source: M2-12b exit audit axe results (`docs/_reviews/M2-12/audit.md` §6.1 / §6.3)
> Date: 2026-11-05 | Baseline: `1d59e93` / `ae61207`

## 1. Conclusion

- Site-wide 586 pages (dark): **`color-contrast` 0 pages, `link-in-text-block` 0 pages** (548 pages / 3 pages before the fix).
- axe serious/critical: **8 rules / 661 findings / 833 nodes → 6 rules / 139 nodes**; the remaining 6 rules are all in `M2-13b`'s scope (ARIA semantics, hit areas).
- Zero structural and mobile regressions: 586/586 theme applied + background luminance ≤0.010 + no overflow at 1440; P-09 24 combinations, 0 overflow.
- `axe-known.json` 16 → **7 entries** (only M2-13b entries kept); baseline only shrinks, never grows.

## 2. What changed (colors / underlines only, zero structural changes)

| Group | Symptoms (measured in dark) | Fix | token / target |
|---|---|---|---|
| Search trigger placeholder (546 pages) | `#767676` on `#1e1e2e` = 3.61 | `--pf-text-muted` maps to `--search-text-muted` in dark (`#9ca3af` = 6.46); light unchanged (4.54 already passes) | `src/styles/search-global.css` |
| Search box placeholder | `#6b7280` on `#1e1e2e` = 3.39 | Same source, same fix (same `--pf-text-muted`) | Same as above (`pagefind-modal`) |
| Hitokoto attribution (91 pages) | `#6b6762` on `#1c1917` = 3.11 | Dark `--color-muted` (6.7–6.9) | `src/components/UI/Hitokoto.astro` |
| Anime/Douban status badges | White text on viz light = 1.91–3.52 | Badge text color per state gets dark ink `--status-badge-fg` (4.7–9.3); unknown gray keeps white in reverse (4.83) | `variables.css` + `Bangumi/Card.astro` |
| Tab / filter counts | `opacity:.7` blend = 3.53 / 2.17 | Remove opacity, solid `--color-muted` / `inherit` (6.9 / 6.0) | `Bangumi/TabNav.astro`、`Bangumi/FilterControls.astro`、`Pages/DoubanContent.astro` |
| Docs site `.build-time` (40 pages) | `--color-text` + `opacity:.6` = 4.32 | Remove opacity, `--color-muted` (6.68) | `UI/PageHeader.astro` |
| EC line numbers (diff inserted lines) | `#8b949e` on `#254025` = 3.71 | `--ec-lineNumbers-fg: #b0b4bb`（5.49） | `src/styles/global.css` |
| remark-aside internal links | accent on tint = 3.90 (light 3.88 / 4.36) | Change to `--color-code-accent` (dark 5.97 / light 5.80) | `src/styles/remark-aside.css` |
| `/redirect/` tooltip | `opacity:.4` blend = 3.17 | Remove opacity (12.37) | `src/styles/redirect.css` |
| `/500.html` primary button | White text on `#e8736a` = 2.96 | Add `--color-on-accent` (light paper-white / dark deep-ink), `.btn-primary` defaults to it | `variables.css` + `UI/Button.astro` |
| Inline links on the three legal pages | Distinguished by color only (2.32:1) | Persistent underline on body links (non-color cue) | `src/pages/[...custom].astro` |

New tokens: `--color-on-accent` (light `#fffcf8` / dark `#15181e`), `--status-badge-fg`, `--status-badge-fg-inverse`. No new component color literals (surface baseline 42 → 41, tightened).

## 3. Evidence (reproducible)

```bash
# Build (must include I18N_LOCALES=all, otherwise the denominator is not 586)
I18N_LOCALES=all ./node_modules/.bin/astro build

# Full retest (~16–22 minutes, includes 586 pages + 24 mobile combinations)
AUDIT_DATA_DIR=docs/_reviews/M2-13/audit-data npx playwright test e2e/export-audit.spec.ts
# → 611 passed / 2 skipped / 0 failed

# Run only the affected 15 routes (for iteration, ~40 seconds)
AUDIT_ROUTES='/ /blog/1/ /bangumi/ /douban/ /design/components/pageheader/ /design/components/hitokoto/ /article/expressive-code/ /redirect/ /500.html /cookies/ /copyright/ /privacy-policy/' \
  AUDIT_DATA_DIR=/tmp/m2-13a npx playwright test e2e/export-audit.spec.ts -g v01-all-pages
```

Artifacts: `docs/_reviews/M2-13/audit-data/{axe,dark-pages,mobile}.jsonl`, `denominator.json` (586 pages / 2 meta-refresh redirect stubs), `axe-known.json` (7 entries).

## 4. Gate (run on this tree)

`check-tokens` 10/10 · `verify-atoms` 18/18 · `verify-atom-docs` 8/8 · `verify-surface-tokens` PASS（41/84，new_hits=0）· `verify-i18n` 8/8 · `verify-entities` 9/9 · `verify-doc-drift` PASS · `astro check` 0 errors / 6 hints · `prettier --check .` exit 0。

## 5. Not done / remaining (outside this card's boundary)

- `AUDIT_BASELINE=0` full run still goes red on 6 ARIA rules (`aria-hidden-focus` 85 pages, `aria-prohibited-attr` 19, `aria-allowed-attr` 10 + critical, `label` 8 + critical, `link-name` 8, `target-size` 9)—all deliverables of `t_79c616b4` (M2-13b).
- No pixel baseline for this card (locking pixels now would freeze the unfixed appearance; and this card is exactly a color change).
- Light theme only got attribution sampling (affected routes × light), no new violations; light full run is not part of this card's acceptance criteria.

## 6. Rollback

Single-commit revert: `git revert <M2-13a commit>`; restoring `axe-known.json`'s 16 entries from `docs/_reviews/M2-12/audit-data/axe-known.json@{1d59e93}` recovers the pre-fix baseline.
