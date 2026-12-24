# Gate Review · G2 Contract Gate (Self-assessment)

- Date: 2026-10-30
- Reviewer: Producer self-assessment (per README §4: self-assess first, then hand to red team)
- Artifacts under review: `02-ia-and-urls.md`, `03-migration-plan.md`, `docs/redirects.csv`, `docs/schema/article.schema.ts` (v4), `scripts/migrate-frontmatter.py`, `scripts/build-url-manifest.py`, `docs/_data/url-manifest.txt`

## 1. Criteria verification

| Criteria (README §2) | Evidence | Conclusion |
|---|---|---|
| Three irreversible contract sign-offs | 02 §3: all three columns have sign-off dates and decision numbers | PASS |
| Contract A verifiable | 399 checklist items stored, re-runnable, each probeable (verdict: only HTTP non-200) | PASS |
| Contract B verifiable | schema v4 + `.strict()`; 86 posts zero violations under v4 hard constraints | PASS |
| Contract C verifiable | `/en/`, `/en/blog/`, `/en/tags/` measured 200; 0 English content posts | PASS |
| Migration impact scope quantified | 78/86 posts, sticky 77, render 73 (3 produce features), category 1, desc 12, summary 5, images 22 | PASS |
| 301 matrix | `redirects.csv` only has header (V1 does not change URLs) | PASS |

## 2. Uncovered items (known but not done)

| Item | Reason | Owner |
|---|---|---|
| 12 posts with too-short descriptions not rewritten | Requires manual writing, not part of contract design | G2 tail / G4 |
| C-01 (2 zero-byte empty files under `article/`) not deleted | Content repo operation; G2 must clean up before execution (03 §3 step 0) | Before G2 execution |
| Build-time image assertions not implemented | Need to modify `content.config.ts`, belongs to G4 | G4 |
| Production performance baseline (LCP/CLS/JS size) not captured | Need to run Lighthouse | G2 tail |
| Single-source content loader solution not verified | Requires technical verification, architectural decision | G3 |
| 7 external fetch scripts not decoupled | Same as above | G3 |

## 3. If I were reviewer, most likely reasons for rejection

1. **"Contract A verification cannot be stably reproduced"** — production slow page measured worst 59s (`/en/blog/`), ~10% timeout under 8 concurrency. Changed to "only HTTP non-200 counts as failure, network errors listed separately for retest", timeout raised to 90s; but distinction is subtle, easy to get bitten again. 399 full liveness artifacts see `docs/_data/probe-20261030.txt`.
2. **"Migration script edge cases not covered by tests"** — BOM / CRLF / inline comments / existing features: I would reject execution rather than fix, zero hits in corpus, but "reject execution" itself is a failure mode (migration stalls).
3. **"78/86 this number depends on pubDate filter"** — if an article is later marked draft, number changes; docs don't state this precondition.

## 4. Conclusion

`PASS` (self-assessment). Awaiting red-team review, expected first round will `REQUEST_CHANGES`.

Known high-risk items fixed after last red-team round:
- 02 §7 / D-0030 'CI only copies md' factual error (actually lines 48–50 also copy assets)
- Schema migration table describes 'script deletes url key / converts to stable reference' — script doesn't touch image at all
- `--apply` lacks target protection (now rejects code repo copy, dirty worktree, non-git directory)
- Script 5 silent failure modes (now pre-check rejects execution directly)

## 5. Risk register changes

| Risks | Change |
|---|---|
| R-07 full rewrite of frontmatter | Downgraded from 'medium/high' to 'mitigated': 78 articles scripted, idempotent, ≤8 lines each |
| R-16 migration breaks YAML format | Mitigated: pre-check rejects BOM/CRLF/comments/duplicate features; wrote read-back verification |
| R-18 content copy expired | Keep open, clarified further by B-01 correction (assets also via content repo) |
| Added R-19 | "Production slow page causes A4 probe false positive" → written into risks.md; script now distinguishes HTTP vs network errors |
