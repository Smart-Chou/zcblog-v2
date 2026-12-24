# G2 gate review record · Round 4

- Date: 2026-10-30 (**written after Round 5 PASS** — same class of issue third time)
- Reviewer role: Red Team (independent session)
- **Conclusion: `REQUEST_CHANGES`**

## Blocking

**"Switch to stable refs" execution instruction not cleaned up.**

`content-inventory.md` §5 still say "G2 migration **must first convert them to stable refs**", `schema` comment still says "relative paths violate migration spec, **lint errors**". Yet C-04 table, D-0029, 03 all say "no change".

Same file: §5 conclusion and C-04 table contradict each other. Last round I fixed the table but missed the conclusion paragraph — **edit docs by scanning "all places mentioning the same fact", not "the few I remember".**

## Important

**`scripts/lint-frontmatter.mjs` does not exist at all**, but schema writes "execute as warning in CI".

D-0014 "cost" column itself says "need to write a lint script" — decision record honest, schema comment fictional. "Hard constraint saves life + soft spec via lint" layering; the soft half has always been empty; 12 short descriptions have no machine gate.

This round documented it; actual run 86 posts / 12 warnings, matches ledger "12 posts description <60".

## Minor

Self-assessment still has a 391 scope, D-0032 "7 steps" vs actual 9 blocks mismatch, [material] waline written as 73 true (actual 72 true + 1 false), contract C points to non-existent A4b, 03 step 0 `git add` option doesn't count as cleanup.

## Remediation

- Change inventory §5 and schema comments to "no change"
- Added `scripts/lint-frontmatter.mjs` (actual run 86 posts / 12 warnings)
- Self-assessment, D-0032, Waline count, Contract C pointer, Step 0 of 03 item-by-item correction

## Lessons learned this round

**"Documentation says done" must be falsifiable by a single command.**
If a statement cannot be verified true/false by a command, it should not be written in past tense in the contract—either write as a "plan" with ownership, or do it immediately. `lint-frontmatter.mjs` is the latter: writing it took ten minutes, far cheaper than repeatedly explaining "why not done yet" across five review rounds.
