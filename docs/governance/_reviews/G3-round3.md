# G3 gate review record · Round 3 (wrap-up)

- Date: 2026-10-30
- **Verdict: `PASS`** (0 blocking / 2 important / 5 minor)

## B-01 closed, and this time it's a "can turn red" closure

The review itself ran 6 negative controls:

| Negative control | Results |
|---|---|
| Delete an asset unique to the content repo | A1 FAIL(164) / A5 FAIL(170) ✅ |
| **Delete content-repo assets with same name as code repo** | **A1 FAIL(164), A5 still PASS(171)** — union shows no missing |
| Delete `logo.svg` | A4 FAIL / A5 FAIL(170) ✅ |
| Delete one md file | A2 FAIL(88) ✅ |
| Copy then delete assets | A5 FAIL(170) ✅ |
| No checkout | All four FAIL (fail-closed) ✅ |

Second point most valuable: **union assertion is blind to "same-name overwrite-type missing"**, only the pre-copy 165 assertion can see it. This proves "cannot just change 165 to 171 and call it done".

## 2 important items

**I-1**: 04 §1 sequence diagram still says "PWA precache 31MB", but §4 is already 25.2MB — 31MB came from an outdated comment in `astro.config.mjs:59`. Fixed.

**I-2**: ADR-0002's "89 posts" implies an unwritten step — **G4 must first change `deploy.yml`'s checkout from `zcblog-articles` to `zcblog-content-v2`**. Current workflow pulls prod repo with only 86 posts; copying assertions would cause startup red. Easiest "fix" is changing 89 back to 86, effectively not switching source silently. Added that yaml to ADR.

## 5 minor items

- `02:117` and D-0030 still say "overwrite-style, manual edits get wiped" (opposite of merge semantics) → fixed `02`, and added **D-0039** documenting merge semantics and three assertions
- Code repo assets two counts: 79 (worktree) / 52 (git tracked) → ADR notes "171 only holds on clean checkout"
- Plugin split: 12.ts files are 10 remark + 2 rehype (I wrote 12 + 1) → fixed
- `04 §5` still says "CI copy (overwrite)" → changed to merge
- decision-log missing merge semantics entry → **D-0039**

## G3 final tally

| Item | Numbers |
|---|---|
| Review round | 3（R1: 4 blocking / R2: 1 blocking / R3: PASS） |
| Produced ADRs | 7 items, alternatives 4/3/3/3/3/2+3/3 |
| Critical issues identified by Red Team | 19 items (including 5 blocking) |
| Including "assumed current state" category | **4 items** (branch source, v2 missing assets, mtime, merge semantics) |

## Three lessons learned (added to D-0040)

1. **Fact verification must be against code/artifacts**, not against "what I remember" (G2 4 items + G3 4 items, same root cause)
2. **"Source is truth" ≠ "Target is truth"**: 165 source pairs are accurate, but assertions run on union 171
3. **Assertions must include negative controls**: An assertion that doesn't fail when broken is no assertion at all
