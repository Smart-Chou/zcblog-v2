# G2 gate review record · Round 3

- Date: 2026-10-30 (**written after round 4** — same class of issue repeated after one round)
- Reviewer role: Red Team (independent session)
- **Conclusion: `REQUEST_CHANGES`**

## Blocking

**A3 and D-0029 mutually exclusive: same command two pass criteria.**

`01-requirements.md` A3 pass line writes '0 occurrences', while D-0029 / 03 step 4 writes 'expect 22 occurrences (unchanged)'. Per D-0029 running A3 inevitably red; per A3 running violates D-0029.

Root cause: I only updated decision log and migration plan, didn't go back to update acceptance criteria table. **When decision changes, all criteria referencing it must change** — this occurred three times in G2 (kind, image.url, relative images).

Changed to: A3 = **22 occurrences and all build-parseable, new relative image triggers red**.

## Important

| ID | Issue |
|---|---|
| I01 | 03 step 3 (actual write) fails in real content repo: untracked `article/` causes target protection to refuse execution; workaround `--force` would remove both protections simultaneously |
| I02 | `G2-round2` ledger missing, but decision-log and script comments already reference it |

## Minor

D-0027 not marked 'updated by D-0033', `391` remains in D-0031 basis, 03 §2 still writes 71–73 (inconsistent with 02 73/70/3), `--diff` only in docs not parsed, C-11 row has extra column, R-19 self-assessment says exists but risk register lacks it, `--check` would overwrite baseline, 02 §7 missing `.mdx`, 'read-back verify' actually pre-write verify.

## Remediation

A3/C-04 terminology unified; 03 step 0 add cleanup and forbid `--force`; C-01 ownership changed to before G2 execution; add `G2-round2.md`; D-0027 annotated, D-0031 changed to 399; R-11 84→78; implement `--diff <file>`; `--check` changed to read-only; actual read-back after write.

## Lessons learned this round

**Decisions are a graph, not a list.** When changing a decision, must find all "criteria referencing it" and change together; changing only the decision leaves two conflicting rule sets, and the executor hits only one.
