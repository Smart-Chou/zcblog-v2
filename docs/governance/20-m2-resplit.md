# 20 · M2 Reorder (M2-6 – M2-12 Fine-grained Split)

> **Status**: v1.0 · 2026-11-04 · Decision D-0112; **2026-11-05 All Complete, M2 Exit PASS (D-0114)**
> **Replacement Scope**: Card granularity and IDs for M2-6 – M2-12 in `19-m2-plan.md` §3 / §10; M2-0 – M2-5 remain as originally recorded.
> **Execution Kanban**: `blog2`; old cards archived, original body snapshots in `_reviews/M2-resplit/old-cards.json`.
> **Principle**: One card = one session = one independently verifiable vertical slice; no longer cramming 4–5 person-days into a 150-round budget.

---

## 1. Why reorder

Actual runtime of M2-3 / M2-5 proves that splitting cards by "page/artifact" is not granular enough:

| Card | Planned estimate | Actual |
|---|---|---|
| M2-3 Article Detail | 2 person-days | First 150/150 timed out, retry completed |
| M2-4 Archive/Tag/404 | 3 person-days | Completed in 38 minutes, nearing budget limit |
| M2-5 Overlay group | 4 person-days | First run 49 minutes, 150/150 timed out; code completed but not committed, finished in second round |

Root cause is not the model, but the mismatch between card granularity and budget:

- The dispatcher has a hard limit of 150 rounds per worker session; 4–5 person-day cards will inevitably hit this wall.
- Old cards lacked "mid-way commit" checkpoints; upon timeout, implementations were complete but not persisted, requiring retries to re-read diffs.
- Old cards merged multiple independent subsystems (Overlay six-piece set, three-page module, four-page C-layer, 23 component docs), making single-pass acceptance within budget impossible.

## 2. New Card Granularity Rules (Mandatory)

Each card must simultaneously satisfy:

1. **≤ 2 person-days**
2. **≤ 10 source files**
3. **One subsystem** (one page family / one data domain / one gate theme)
4. **An e2e spec** (or a clear a11y/perf spec)
5. **Must `git commit` WIP before 60% milestone; commit + card handoff comments before 85% milestone**

If any are exceeded, split the card before starting; no scope creep within a card.

## 3. New card chain (14 cards, serial WIP=1)

| # | Card id | Title | owner | Parent card |
|---|---|---|---|---|
| 1 | `t_cbb905a4` | M2-6a · P-05 Friends adapter + empty/error states | blog-fe | M2-5 `t_3548e4a5` |
| 2 | `t_776bd105` | M2-6b · P-06/P-07 Essays + Sponsorship (talks/donate adapter) | blog-fe | M2-6a |
| 3 | `t_37b42f82` | M2-7a · C-1 Projects / Skills (entity schema + two pages) | blog-fe | M2-6b |
| 4 | `t_7c497b5e` | M2-7b · C-1 Devices / Games (two pages + schema extension) | blog-fe | M2-7a |
| 5 | `t_dc9138e7` | M2-8a · C-2 Timeline (yearly grouping/sorting/empty state) | blog-fe | M2-7b |
| 6 | `t_1bc1c1f5` | M2-8b · C-2 Music (on-demand player loading / zero requests when closed) | blog-fe | M2-8a |
| 7 | `t_537e3b8f` | M2-8c · C-2 Albums (masonry / lightbox reuse / three viewports) | blog-fe | M2-8b |
| 8 | `t_7a4e1fc2` | M2-9 · P-08 `/culture/` Aggregation (conditional entry + legacy route retention) | blog-fe | M2-8c |
| 9 | `t_44d927ac` | M2-10a · Docs site skeleton + first 12 legacy component docs | blog-pm | M2-9 |
| 10 | `t_63c2cdc0` | M2-10b · Remaining 11 components + 3 tutorials + docs homepage | blog-pm | M2-10a |
| 11 | `t_24e0d650` | M2-11a · i18n registry/fallback + first 4 locales + 5 template routes | blog-platform | M2-10b |
| 12 | `t_35542b10` | M2-11b · i18n last 4 locales + full build/fallback acceptance | blog-platform | M2-11a |
| 13 | `t_93d8239b` | M2-12a · P6 Performance CI gate (list/article/page budget) | blog-qa | M2-11b |
| 14 | `t_3e5510f9` | M2-12b · V-01 Dark mode page-by-page + P-09 Mobile + export audit | blog-qa | M2-12a |

## 4. Legacy card handling

- Old M2-6 – M2-12 seven cards have been **archived** and will not be reassigned:
  `t_b2ed7ec0`、`t_44ab039f`、`t_1577776e`、`t_f3ea8874`、`t_7c791297`、`t_f430dc56`、`t_25f81fe8`。
- Original body snapshot: `_reviews/M2-resplit/old-cards.json` (17,616 bytes).
- New card body file: `~/.hermes/cache/scratch/m2-resplit/*.md` (build-time cache, rebuildable).
- Archiving is not deletion; to rollback, restore body from snapshot and recreate card.

## 5. Impact on original plan

- **Scope unchanged**: P-05–P-08, C-1/C-2, P4 doc site, P8 i18n, P6/V-01/P-9 gates all retained.
- **Order unchanged**: M2-5 → M2-6 →... → M2-12 serial dependencies unchanged, only intermediate nodes increase.
- **Card count**: M2 total cards 12 → 19 (M2-0 – M2-5 6 cards + M2-6a – M2-12b 14 cards).
- **Time**: per-card shorter, session overhead up; estimated total wall-clock +10–15%, trading for lower timeout rate and recoverability.
- **M2-10a/10b** completes, then doc site syncs `DESIGN.md` page-organism 12→11 (R-42) and `18-stitch-coverage.md` home counts (D-0110).

## 6. Definition of Done (per card)

- All in-card acceptance commands pass; evidence posted in the card comment;
- `git commit` committed and pushed (or explicitly state why not pushed);
- No uncommitted source files left behind; temporary scripts moved out of the repo;
- If a cross-card issue is found, create a new card; do not expand scope in this card.
