# Gate Review · G3 Architecture Gate (Self-assessment)

- Date: 2026-10-30
- Reviewer: Producer self-assessment
- Reviewee: `04-architecture.md`, `adr/ADR-0001..0007`, `05-threat-model.md`, `06-performance-budget.md`, `scripts/perf-budget.py`

## 1. Criteria check (README §2)

| Criterion | Evidence | Conclusion |
|---|---|---|
| Red Team review passed (AI has veto power) | Pending this round | ⏳ |
| Each ADR ≥ 2 alternatives | 0001:4 / 0002:3 / 0003:3 / 0004:3 / 0005:3 / 0006:2+3 / 0007:3 | PASS |
| Architecture diagrams | `04-architecture.md` §2 component diagrams + §3 pipeline table | PASS |
| Threat model | `05-threat-model.md`, 12 threats + 3 paid specialized items | PASS |
| performance budget | `06-performance-budget.md` + `perf-budget.py` executable | PASS (except LCP, see §2)|

## 2. Not covered (known but not implemented)

| Item | Reason | Owner |
|---|---|---|
| **LCP / CLS / INP missing all data** | Google PSI unreachable locally (TLS handshake failed); Lighthouse not running in CI | G4（Lighthouse CI） |
| **ClientRouter removal untested** | Only bundle-size measured; did not verify TOC / comments / scroll position after removal | G4 (required before ADR-0003 finalization) |
| **Cloudflare Transform Rules not configured** | Only confirmed 'site behind CF' in response headers, didn't verify rules take effect | G4 |
| **Incremental build strategy not evaluated** | 63s / 411 pages acceptable now; only needed beyond 200 posts | V2 |
| **Whether `sitemap` filter-excluded tags/pagination affect A12** | Already covered by G1's A12, belongs to requirements layer | — |

## 3. If I were reviewer, most likely reasons for rejection

1. **"ADR-0003 cuts a feature solely on size, no UX evaluation"** — 98.5KB is a hard metric, but "whether View Transitions are worth it" is subjective. My defense: "text blog first screen readable with 0 JS", but this lacks data support (no LCP comparison).
2. **"Threat model T-01 directly 'accepted', but body HTML not sanitized"** — single-author control is true, but do plugins like `remark-include` introduce external content? Not checked.
3. **"Performance budget 15KB pulled out of thin air"** — measured ~6KB after removing ClientRouter, 15KB has 2.5x headroom, but no rationale for 15 vs 10.
4. **"ADR-0002 says the loader direct connection 'has high conflict risk with image()' — never verified"** — a classic case of "treating guesses as reasons".

## 4. Self-corrections found during self-review (already fixed)

**ADR-0004 originally stated "GH Pages cannot serve custom response headers → V1 accepts no CSP".**
Testing actual response headers revealed the site sits behind a **Cloudflare proxy** (`server: cloudflare` + `x-github-request-id`); the origin is GH Pages, but the final response can be rewritten by CF. **Mistook "origin limitation" for "final-response limitation"** — corrected to "origin unchanged, CSP injected at the CF layer", and threat model T-04 moved from "accepted" to "mitigatable in V1".

## 5. Conclusion

`PASS` (self-assessment). Awaiting red-team review. Expect 1–2 points to be pushed back, most likely ADR-0003's UX argument and ADR-0002's guess-based rationale.

## 6. Risk register changes (G3 review)

| Risks | Change |
|---|---|
| **R-06** (external fetch dependency) | **Downgraded**: originally logged as "G3 writes JSON to disk, build reads disk only"; ADR-0007 changed to "V1 only adds `fetchedAt` check, decoupling deferred to V2". Downgrade reason and cost recorded (D-0038) |
| **R-13** (baseline drift) | Review: G3's performance baseline hit the same pitfall again (used `feature/paid-reading`'s artifact); source documented in 06 §1 |
| **R-18** (stale content copy) | Review: ADR-0002 set "CI copy + post-count assertion" and backfilled the 165 assets missing from the v2 repo |
| **New R-20** (performance budget unattainable) | Both solutions (removing ClientRouter / icon sprite) have their own dependencies; G4 needs re-verification mid-term |
| **New R-21** (PWA and hash conflict) | Old HTML + deleted hash assets = 404; G4 change SW strategy |

## 7. This round's self-corrections

1. ADR-0004: Treating the "origin restriction" as the "final response restriction" — after testing actual response headers, switched to injecting CSP at the CF layer
2. ADR-0002: The assertion number `-ge 159` could not be satisfied on any repo, and the v2 repo **had no assets directory** at the time — assets added and changed to `-eq 165`
3. 06 §1: Labeling `feature/paid-reading`'s local build as the "current main build" — three measurement-basis differences documented
