# G3 gate review record · Round 1

- Date: 2026-10-30
- Review role: red team (independent session, veto power)
- **Conclusion: `REQUEST_CHANGES`**

## 4 blocking items

**B-01 · v2 repo has zero images.**
When syncing knowledge base I only synced 89 `.md`; `assets/` never copied. Yet ADR-0002 says "v2 is sole content source", 04 §5 says "image source of truth = v2", assertion writes `-ge 159` — all three rest on the false premise "v2 has assets". G4 executed as-is yields only two outcomes: red build, or silently swallowed by `2>/dev/null || true`.

**B-02 · Performance baseline from wrong branch and config.**
I used `feature/paid-reading` local build (8-core, skipping `fetch:all`), but wrote in 06 "current main build". Real CI Build step is **135/136/136/73s**, not 62.97s — yet 06 marks "build time ≤120s" as the only ✅.

**B-03 · ADR-0007's mtime check always passes in CI.**
GitHub Actions performs a fresh clone on every checkout, so all file mtimes = now. "Check if data exceeds 7 days" always shows fresh. **This is worse than no check**: it creates the illusion of "monitored".

**B-04 · PWA precache not in any budget, and 04 §6 reasoning is reversed.**
SW precaches 415 HTML / 31MB, rebuilt daily via cron. In 04 §6 I wrote "hash filename → cache wrong version satisfied" — opposite: old HTML references old hash, but old files deleted on deploy, resulting in **404**.

## 9 important items (summary)

| ID | Issue |
|---|---|
| I-01 | ADR-0001 weighted score miscalculated two lines (Astro 4.55 not 4.70, Hugo 2.90 not 3.05)|
| I-02 | 04 §6 writes `.strict()` as "implemented", but code has none |
| I-03 | perf-budget.py inconsistent with docs: missing page/html spec, missing references count as 0, inline JS not counted |
| I-04 | ADR-0003 underestimates removal cost: 36 event hooks, not "one line"; "lose prefetch" also wrong |
| I-05 | Threat model §3.4 conflicts with ADR-0004 corrected conclusion; Report-Only has no reporting endpoint |
| I-06 | Race between fetch and build (`&` background no wait, `writeFile` non-atomic) not modeled |
| I-07 | 06 §3 breakdown numbers wrong (195.7 not 185; 2 style blocks not 6.0KB; 29 scripts not 17)|
| I-08 | A6=100KB vs 06=15KB tightened 6.7x but no change record |
| I-09 | Risk register not updated; R-06 commitment downgraded with no record |

## Remediation

- **B-01**: v2 copies assets (168 files / net 165, identical to production content repo set), A3 adds `--verify-content` for v2 self-parsing 22/22; assertion changed to `-eq 165`
- **B-02**: 06 §1 specifies three scopes (branch / concurrency / skip fetch), adds actual CI duration 135–136s, build budget split into "local ≤120s / CI ≤180s"
- **B-03**: ADR-0007 switches to JSON internal `fetchedAt`; audit finds 9 of 10 data files have no timestamps
- **B-04**: 04 §1 diagram adds Cloudflare + SW layer; 04 §6 rewritten (hash only solves half) + add PWA failure modes + R-21
- I-01 through I-09 corrected individually; added D-0037 (A6 tightened), D-0038 (R-06 downgraded)

## Lessons learned this round

**Between "I thought it was current" and "I tested current", lies a branch name.**
Three of G3's four blockings are different facets of the same issue: **I took convenient data and treated it as authoritative**. Local `dist/` is this branch's artifact, knowledge base is the most complete copy I have, mtime is the simplest signal I could think of — none are "truth".

Same lesson as G2: **Fact determination must accept against code/artifacts**, not against "what I remember".
