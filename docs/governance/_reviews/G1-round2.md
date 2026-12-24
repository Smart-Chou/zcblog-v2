# G1 Gate Review Records · Round 2

- Date: 2026-10-29
- Review Role: New Red Team (different session and different producers than Round 1)
- Input: All G1 artifacts + Round 1 rectification ledger; required item-by-item verification of 17 fixes
- **Conclusion: `REQUEST_CHANGES`**

## Fix status of Round 1's 17 items

| Item | Result | Description |
|---|---|---|
| B-01 | **Not fixed** | `description.min(20)` rejected 7 articles (4–13 words); A11 hard-coded "86/86" which was flagged during writing |
| B-02 | Partially fixed | Doc counting is aligned, but 27 uses the raw string; after the code buckets by `normalizeTag` it's **29** |
| B-03 | Partially fixed | The path fix is correct, but the A3 regex misses the HTML `<img>` and the "non-../../assets" form |
| B-04 | Partially fixed | The number 85 is correct, but `ls dist/article/*.html` is always 0 under the TOC-format artifact |
| B-05 | Partially fixed | A11 was added, but the pass line can never hold; `z.object` strips unknown keys by default, and the A2 key list doesn't include the deleted fields |
| I-01 | **Fixes introduced new problems** | The fix was extended to toc/donate/author; the three fields previously defaulted to true and templates check truthiness → removing them means 86 article pages lose TOC/tip/author card |
| I-02～I-08 | Fixed | kind now required, OG moved out of V1, C-06 switched to manual, 84-article counting, NFRs carry numbers, risk register rewritten, import fixed |
| I-09 | Partially fixed | The baseline definition is correct, but A4's comparison set can't reach P0 (see NEW-02) |
| M-01～M-03 | Fixed | Number errata, series/paid removed, performance baseline moved into G2 |

## Round 2 new findings

| ID | Level | Issue |
|---|---|---|
| NEW-01 | blocking | Deleting toc/donate/author → 86 article pages silently fall back (same class as I-01, and this time it will actually happen) |
| NEW-02 | blocking | A4 uses the production sitemap as the comparison set, 96/414 pages; 272 tag pages + 10 pagination pages are all in the blind spot |
| A12 | important | None of the three assertions can pass as written (`ls` counts entries, `grep -c` counts lines, and 27 in the sitemap conflicts with current site behavior) |
| DATA-01 | important | `type/palette/rendering/references` isn't in any article, only in one asset file |
| DATA-02 | important | The checked-in `summary.json` still shows the old count (63 without cover) |
| A3 | important | Misses the HTML `<img>` and the "other relative" form |
| A14 | minor | `guide ≤70%` is a one-sided threshold, satisfiable by arbitrary relabeling |
| R-07/R-14 | minor | The trigger never fires in the 86-article project; the denominator uses an old count that includes the paid demo |
| M5 | minor | 411 pages vs 414 html files in dist, and 62.97s has no kept record |

## This round's remediation (all landed on disk)

- **schema v3**: restore `toc/donate/author` (default true), `description.min(1)`, `.strict()`; D-0020 / D-0023
- **tag counting**: unified by `normalizeTag`, 272 pages, 29 with ≥3 articles; V1 keeps the current site's "all noindex + excluded from sitemap"; D-0019
- **A4**: comparison set changed to production sitemap (96) ∪ all built pages (≈414); D-0021
- **A1/A2/A3/A11/A12/A14** all replaced with commands that actually run; `scripts/check-relative-assets.py` added
- **Image scope**: 22 relative refs (16 covers + 6 body), body remote 59 all on s3; **C-05 disabled** (those 3 are code-block examples); D-0022
- **Raw data regeneration**: `summary.json` now matches documentation (no cover 60, body 65, 22 relative)
- **Build baseline archiving**: `docs/_data/build-baseline-20261030.txt` (includes spec clarification for 411 vs 414)

## Lessons learned this round

1. **"Zero usage" is not a valid reason to delete default fields**—the fact that no one writes them proves the defaults are working.
2. **Statistics scripts must exclude code blocks**, otherwise tutorial examples will be treated as real data, driving incorrect migration actions.
3. **Fixing one blocking often creates another**: I applied the lesson from I-01 to fields with different semantics (`!== false` vs `&&`).
