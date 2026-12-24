# ADR-0007 · External fetching during build: retain scripts, but make silent failures visible

- Status: **Accepted** (2026-10-30)
- Gate: G3
- Related: `04-architecture.md` §3 step 5, R-18

## Context

The actual command for `pnpm build` is:

```
pnpm run fetch:all || true && pnpm run fetch:verify || true && astro build
```

7 fetch scripts (talks / douban / friends / bangumi / popular / stats / icons) run concurrently; **failures are swallowed by `|| true`**, and pages fallback to old data in `src/data/*.json`.

Pros: upstream outage doesn't block release. Cons: **data silently goes stale, zero signal**.

## Alternative

| Solution | Reliability | Complexity | Notes |
|---|---|---|---|
| **A. Retain + freshness assertion** | Medium | Low | Add only one check |
| B. Fetch to disk → build reads frozen disk | High | Medium | Split fetch and build into two jobs |
| C. Runtime fetch (client request) | Low | Low | Shift failure to reader, worst |

## Decision

**A (V1), B logged for V2.**

Concrete approach (**corrected draft**): draft said "check `src/data/*.json` mtime, warn if > 7 days" — **this always passes in CI**: GitHub Actions fresh clone every run, all file mtimes = checkout time. Check forever shows "fresh", more dangerous than no check (red team G3-round1 B-03).

Correct method: **use internal `fetchedAt` field when reading JSON**, treat missing as stale.

```js
// scripts/verify-data.mjs Riga: missing fetchedAt or older than 7 days → warn and list
const age = (j.fetchedAt ? Date.now() - Date.parse(j.fetchedAt) : Infinity) / 86400000
```

**Current assessment**: only **2** of 10 `src/data/*.json` Riga have timestamp fields — `popular.json`'s `syncedAt` (2026-10-09, stale 21 days) and `site-stats.json`'s `updatedAt` (**build-time generated, not fetch time**); the remaining **8** have no timestamps at all. So this check in G4 must also: add `fetchedAt` to 7 fetch scripts.

Rationale: V1 goal is parity replacement; fetch decoupling is an architectural optimization that would touch CI structure (two jobs + artifact passing). The gain is "data freshness observable" — `fetchedAt` + one check delivers 80% of the value.

## Consequences

- Data may still be stale, but **no longer silent** (provided G4 actually adds `fetchedAt`; otherwise this mitigation is void)
- **Known unmodeled race (red-team G3-round1 I-06)**: `fetch:all` uses `&` to background first 6 scripts and only awaits the last; `astro build` may read JSON before fetch completes; and `fetch-popular.mjs` directly `writeFile(OUTPUT, ...)` overwrites, non-atomic write → can theoretically read partial file
- True decoupling deferred to V2; then fetch failures won't pollute build duration

## Reversibility

**High**.
