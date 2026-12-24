# G1 gate review record · Round 5 (closing)

- Date: 2026-10-30
- Review role: Round 5 red team (new session)
- Verdict standard: PASS if no blocking; important/minor only writes remarks
- **Conclusion: `PASS`**

## Key conclusions

Of 11 items from first four rounds, 7 fully fixed, 4 partially fixed; none would make A4/A12/A13 criteria wrong, and no P0 pages missed.

It independently recalculates and passes:

| Item | Recheck result |
|---|---|
| Production sitemap snapshot = online collection | 94 entries, fully consistent |
| 391 = 383 + 9 − 1 (`/en/` duplicate) | Arithmetic self-consistent, and manifest 391 lines, still 391 after dedup |
| manifest reproducible | Zero difference between rerun scripts and database files; data source is read-only sitemap snapshot + content repo, **no touching dist/** |
| tag criteria | All hit: 272 / 211 / 29 / 61 / DOCKER 31 / self-hosted 37; 4 groups of case-insensitive merges and 6 draft-exclusive tags also match |
| Sampled 18 URLs | All 200 (including 6 percent-encoded Chinese tags) |
| `/blog/11/` | 404, confirming pagination has only 10 pages |

## 9 leftover notes (all cleaned up after this round)

| ID | Level | Issue | Fix |
|---|---|---|---|
| I-01 | important | A13's feature attribution was wrong (expressive-code is actually mermaid+mathjax; blog-feature-demo enables all 6 categories) | Rewritten based on actual frontmatter |
| I-02 | important | R-02 says 392, inconsistent with A4's 391 | Changed to 391 |
| I-03 | important | Decision log lacked a record of the 391-item list | Added D-0027; D-0024 marked void |
| I-04 | important | Charter still says "2 duplicate copies" | Changed to 0-byte empty file |
| I-05 | important | Health check used a single HEAD, 20s, no retries, causing widespread false reds | Changed to GET + 45s + 2 retries + 8 concurrent |
| I-06 | minor | §4 red-team status stale | Changed to "rounds 1–4 REQUEST_CHANGES, round 5 PASS" |
| I-07 | minor | `/404` is in P0 but not in the list | Added A4c to separately assert the 404 status code |
| I-08 | minor | inventory §7 table columns misaligned; gate ownership conflicts with the freeze order | Rewritten as 4 columns, gate ownership aligned with G4 |
| I-09 | minor | 282/221 missing the "including drafts" base count | D-0006 / D-0026 added |

## Five-round ledger (what this system actually caught)

| Round | Conclusion | The most valuable one |
|---|---|---|
| 1 | REQUEST_CHANGES | The contract would make 57 posts with empty covers fail the build outright, yet none of the 10 acceptance criteria could catch it |
| 2 | REQUEST_CHANGES | When fixing I-01, I deleted three default value fields, effectively silently disabling TOC/Appreciation/Author card site-wide |
| 3 | REQUEST_CHANGES | A4's "96 produced" is actually a local branch number—a self-defined baseline drift |
| 4 | REQUEST_CHANGES | `/blog/` is a jump stub; the included `/blog/1/` is not in the list |
| 5 | **PASS** | 391 list items are reproducible and traceable, no longer dependent on the artifact under test |

**Summary**: The reason for rejection in every round was not "not being pretty enough," but **failing to actually test a specific number**.
