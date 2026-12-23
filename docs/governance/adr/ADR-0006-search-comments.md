# ADR-0006 · Search & Comments: V1 retains Pagefind + Waline

- Status: **Accepted** (2026-10-30)
- Gate: G3

## Context

- Search: Pagefind (build-time index, fully static, no backend)
- Comments: Waline (hosted on `waline` service, client lazy-loads 66KB)

Both are "already working" infrastructure. G3's question: whether to swap them during refactor.

## Alternative

**Search**

| Solution | Operating cost | Index quality | Migration cost |
|---|---|---|---|
| **A. Pagefind (status quo)** | 0 (static) | Chinese tokenization is average, acceptable | 0 |
| B. Algolia DocSearch | Free tier | Good | Application + data sync + external dependency |
| C. Self-host Meilisearch | One server | Good | Ops cost + back to "having a server" |

**Comments**

| Solution | Data ownership | Ops | Migration cost |
|---|---|---|---|
| **A. Waline (current state)** | Self (database on self-hosted service) | Low | 0 |
| B. giscus | GitHub Discussions | none | Historical comments lost |
| C. Self-host | Self | High | High |

## Decision

**Keep both.**

- Switching search to Algolia yields "Chinese search quality" but costs external dependencies + data sync pipelines; V1 goal is equivalent replacement, **not search optimization**
- Switching comments to giscus loses historical comments (registered in R-09), and Waline data is under self-control, aligning with "data ownership" principle

## Consequences

- Maintain current Chinese search quality (known deficiency)
- Pagefind index currently includes 272 tag pages (R-14); G4 must be excluded

## Reversibility

**High** (search) / **Low** (comments, involves data migration)
