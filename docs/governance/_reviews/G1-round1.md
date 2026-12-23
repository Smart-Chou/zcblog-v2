# G1 gate review record · Round 1

- Date: 2026-10-29
- Review role: Red-team architecture review (independent session, not involved in production)
- Input: files only (README / charter / inventory / requirements / schema / decision-log / risks), required to run commands to verify numbers
- **Conclusion: `REQUEST_CHANGES`**

## Verified numbers (reviewer self-recounted)

| Claimed | Recheck result |
|---|---|
| 86 real articles / 282 tags / 221 singletons / top8 counts | Consistent |
| summary never read by code (74 articles) | Established |
| No cover: 63 posts | **Wrong, actually 60** (57 empty strings + 3 missing field) |
| render toggles: 8 | **Wrong, actually 6** (tabs/fancybox/reveal each 0 posts) |
| ≥3 posts per tag: 26 | **Wrong, actually 27** (≥2 posts actually 61) |
| A1 uses dist/article=86 | **Wrong, wrong set** (includes paid-demo-local, missing draft posts) |

## Issues raised and remediation

| ID | Level | Issue | Remediation |
|---|---|---|---|
| B-01 | blocking | Schema would break build on 57 empty covers / 12 short descriptions / 5 summaries over limit; old default cover fallback removed | Contract v2: hard constraints layered (desc 20–200, summary ≤300, empty-string preprocessor + site default image fallback); D-0014 |
| B-02 | blocking | Whether `/tags/` generates all, two definitions in requirements and D-0012 | Requirements §1.1 changed to "generate all + 27 in nav + rest noindex" |
| B-03 | blocking | A2/A3 points to non-existent `content/`, grep exit 2 gives false green | Change to real path + override frontmatter and body relative paths |
| B-04 | blocking | A1's 86 is coincidence (includes paid demo, missing draft) | Change to = 85 and explicitly assert paid-demo absent; D-0017 |
| B-05 | blocking | No acceptance criteria verifying "new schema ingests 86 posts" | Add A11 (astro sync + build zero schema errors); also add A12–A15 |
| I-01 | important | 8 toggle list is fabricated, tabs/fancybox default true silently disabled, reveal vanished | D-0015: features keep only 6; tabs/fancybox/reveal moved to site-level config |
| I-02 | important | Rejected category ruler not applied to self: kind default guide → 77% single bucket; "~20 posts" unsourced | D-0013: kind required + A14 distribution rule (guide ≤ 70%) |
| I-03 | important | C-03 says V1 does OG generation, P2 says it doesn't | D-0016: V1 does not do OG generation |
| I-04 | important | C-06 "use summary to fill description" conflicts with max(160) | C-06 changed to 12 posts manual rewrite, no auto-truncate |
| I-05 | important | Reason "86/86 all must change" (every post has a toggle) invalid | Change to 84 posts (deduped) → after kind required 86/86 |
| I-06 | important | All NFRs with numbers are fake: A10 no pass line, M5 still TBD, A7 no named pages | M5 measured 62.97s; A10 = ≤2 min; A7/A8 fixed 5 pages; add A15 rollback RTO ≤30 min |
| I-07 | important | Risk register all generic PM risks, no project risks, no triggers | Rewrite: Added R-11–R-17 with "Trigger / Owner / Review" columns |
| I-08 | important | `z` is not an export of `astro:content`; direct copy fails compilation | Corrected to `import { z } from "astro/zod"` |
| I-09 | important | Undefined baseline: working tree is on feature branch, artifacts include paid demo | D-0017: baseline = production domain, production sitemap snapshot stored |
| M-01～M-03 | minor | Numerical discrepancy / V1 contract includes series+paid / no current performance baseline | D-0018 errata; removed series+paid from schema; performance baseline added to G2 Day 1 tasks |

## Lessons learned this round (to be codified)

1. **Do not self-check your own boxes**: G0 I checked "M1–M7 numbers no longer TBD," but M5 was still TBD at the time. Red team caught it immediately.
2. **"Machine-verifiable" does not mean "verified the correct object"**: A1/A2/A3 both are executable commands, but A1 used the wrong set, and A2/A3 pointed to an empty directory. Criteria must be falsifiable.
3. **Default values are implicit functional promises**: `tabs: default(true)` changing to `features: default([])` seems like mere field cleanup, but it actually changes site-wide fallback behavior.
