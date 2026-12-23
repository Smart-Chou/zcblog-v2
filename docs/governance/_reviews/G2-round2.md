# G2 Gate Review Records · Round 2

- Date: 2026-10-30 (**written after round 3**: conclusions for this round existed only in the session and were not persisted in time, which the round 3 Red Team flagged as important—I tripped over my own rule: "only persisted items count")
- Reviewer role: Red Team (independent session)
- **Conclusion: `REQUEST_CHANGES`**

## Blocking

**B-01b · 8 real routes missing from the 399-item list.**

`/cookies/`, `/copyright/`, `/redirect/`, `/en/friends/`, `/en/donate/`, `/en/albums/`, `/en/talks/`, `/en/bangumi/` — All 200 produced items are missing from the list.

02 §6 states "keep `/redirect/` V1," but it is missing from the list. **V1 drops all 8 pages, yet A4 still shows 391/391 all green**—the validator and the validated object are not from the same source.

## Important

| ID | Issue |
|---|---|
| B-01a | Incorrect set difference: 165−79=86 is subtraction, but the set difference is **92**; also note/ is not a build input (0 local references, all use remote s3) |
| I-02b | Only the script was changed, but contract A's signature block still says "391/391 all 200"—signing is a false statement |
| R-18 | Risk register still says "CI only cp *.md," contradicting the corrected 02 §7 / D-0030 |
| I-04b | `--apply` protection can be bypassed: running from the code repo root wrote 78 articles at once |
| A11-step5 | 03 Step 5's `astro sync/build` validates the code repo copy **before migration**, causing a false green |

## Minor

M-04a (03 §6 output is not verbatim), M-04b (`--diff` unimplemented), M-05b (C-11 has one extra column), R-19 (self-assessment claims addition but not in risk register), manifest-write (`--check` overwrites baseline), M-02b (missing `.mdx`), I-03b ("read-back" is actually pre-write validation).

## Remediation

- Manifest adds 8 entries → **399** (D-0033), rerun zero diff vs baseline
- Diff set corrected to 92, added 'code repo has 6 unique assets' 'note/ 0 local refs'
- Contract A / A4 states 'only HTTP non-200 counts as failure, network errors listed separately for retest'
- R-18 rewritten; added R-19
- `--apply` adds code repo root flag check (`src/pages`, `src/content.config.ts`, `astro.config.mjs`)
- 03 step 5 prepend `rsync` sync; step 0 add working tree cleanup note
- `--check` changed to read-only, does not overwrite baseline
- After write, actually read back and verify; `--diff <file>` implemented as alias

## Lessons learned this round

**Same fact written twice, must cross-check twice.**
'`/redirect/` must be kept' written in §6, 'manifest 391 entries' written in §7, both written by me, yet I only verified the latter. Manifest is A4's sole evidence; **missing one entry equals giving 'drop this page' a free pass**.

**Diff set cannot do subtraction.** When bidirectional diff exists, must use set operations, not total count subtraction.
