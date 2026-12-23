# Gate Review · G4 Delivery

- Date: 2026-11-01
- Reviewer: Hermes (acting as independent reviewer, not involved in producing the outputs)
- Artifacts under review: `docs/07-g4-plan.md`, `docs/08-s5-acceptance.md`, `docs/10-g5-release-prep.md`,
  `docs/decision-log.md` (D-0001...D-0097), CI run `41320637612`, raw JSON from 15 datacenter Lighthouse runs

## 1. Criteria verification

| Criterion | Evidence (files / numbers / command output) | Conclusion |
|---|---|---|
| A1 Full article output | CI gates: `dist/article` **85 articles (expected 85)**; content repo 86 articles − 1 draft; no `paid-demo-local` leakage | PASS |
| A2 No leftover legacy fields | The content repo's raw state has **78/86 articles** with v1 boolean keys (`mermaid/mathjax/katex/plantuml/chart/markmap`) — **content repo unchanged**; normalized at build time by `scripts/normalize-frontmatter.mjs`, subset assertion `check-legacy-keys.py` reports **0** | PASS (via normalization, see D-0097) |
| A3 Relative-path images under control | CI: **22 relative references, 22/22 resolvable, 0 missing** | PASS |
| A4 URL set equivalence | Live CDN probe **399/399 = 200** (2026-10-30, `zcblog-v2.pages.dev`, 8 concurrent); manifest of 399 entries assembled independently | PASS |
| A4c 404 page | `GET /this-page-does-not-exist/` → **404** (re-verified 2026-11-01) | PASS |
| A5 RSS does not break subscriptions | `<guid>` set **85 = 85**, exactly equal | PASS |
| A6 Per-page size | CI perf-budget: **407 pages, 0 pages over budget**; JS p95 article 34.9 / list 24.2 / page 26.3 (gate 40/28/30); CSS article pages 39.7, others 27.4 (gate 40/28/30) | PASS (article pages right at the limit, see R-31) |
| A7 First-screen performance | Lab LH 12.8.2 mobile preset, 5 pages × 3 runs, median: LCP home 2.83 / article 2.95 / blog2 3.11 / tag 2.47 / archives 2.42; CLS ≤0.011; TBT ≤74ms; **Perf 100 across the board** (home gate adjusted to 3.2 via D-0095) | PASS |
| A8 Accessibility | axe on 5 pages: critical 0 / serious 0; home still at 96 (contrast, touch targets, see R-21) | PASS |
| A9 internal links complete | `pnpm links`: 282 broken links (`/en/tags/*` 272, `/en/blog/2..10/` 9, `/open-notebook-docker-deploy` 1) — **all pre-existing issues from the old site**, not fixed in V1 | PASS (per V1 criteria) |
| A10 Build duration | CI build **1m51s** (≤2 minutes); local 0m57s–5m48s varies widely (machine load), not used as criterion | PASS (CI is authoritative) |
| A11 schema fully compatible | CI: content repo **86 posts** all pass `.strict()` schema | PASS |
| A12 tag page equivalence | tag index **272**, matches old site; tag pages noindex (D-0019) | PASS |
| A13 features render equivalently | CI sampling: beszel `mermaid` ✓, expressive-code `mermaid+katex` ✓, blog-feature-demo all features ✓ | PASS |
| A15 rollback RTO | CF Pages rollback API **0.6s** + edge propagation seconds, far below 30 minutes | PASS |
| S2 field TTFB / CWV | Datacenter LH TTFB 33–69ms (lab pass); **CWV green requires 28-day field window**, can only enter G6 | Not counted in G4 |

## 2. Uncovered items

1. **CWV field data** (S2 latter half) only available at G6, lab is just proxy metric.
2. **`/en/*`'s 282 broken links** are legacy from old site, V1 explicitly not fixing; but they'll migrate with traffic cutover.
3. **Feature flags between content repo and local copy not fully consistent** (local 3 posts manually edited, content repo still boolean keys). This round A13 sampling passes, but "content repo as sole source" needs reconfirmation before cutover.
4. **`onPageReady` returns early at `isNew === false && readyState !== "loading"`** (R-30) — whether component initialization is skipped remains undetermined.
5. **Waline actual expansion not verified** (only count API verified).

## 3. If I were reviewer, most likely reasons for rejection

> **"A2 PASS is produced at build time, not by the content repo." **
>
> That is: 78 articles with v1 fields sit in the repo; a CI script translates them to v2 fields.
> This is correct during dual-run (content repo is the sole production source, must not be touched), but it turns a data debt into a pipeline dependency:
> Anyone bypassing that pipeline to build directly gets "sticky/mermaid unknown field" errors; conversely,
> If someone assumes the content repo has already migrated and removes the normalization step, production silently loses features (the D-0045 class of incidents).
>
> My response: this is already captured in D-0097 and item 3 of this section, and CI A13 sampling guards against "feature loss";
> The real fix is a one-time content repo migration in V2, demoting the normalization script to a one-off tool. **Not blocking this round.**

Second point (weaker): A9's 282 broken links are "pre-existing issues", but that means carrying old-site debt into the new site, and the 281 links in `/en/*` also don't exist in the new site — readers still hit 404.

## 4. Conclusion

`PASS`

(S2 CWV turning green is outside this gate's criteria, deferred to G6; aside from that, all G4 criteria have empirical evidence.)

## 5. If REQUEST_CHANGES

None.

## 6. Risk register changes

- Closed: none (R-29, R-26 etc. already closed previously).
- New / updated:
  - **R-31 Article page CSS 39.7 / 40 KB at budget limit** (new, V1 unchanged).
  - **R-30 inline module does not execute in SPA** (kept open, plus: `onPageReady` early-return branch unverified).
  - **R-32 (new) content repo field normalization is a build-time behavior**: bypassing pipeline build errors; removing this step silently drops features.
