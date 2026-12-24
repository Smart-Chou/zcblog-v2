# ADR-0005 · Image References: V1 retains relative paths; all new content must use absolute URLs

- Status: **Accepted** (2026-10-30)
- Gate: G3
- Related: D-0029, A3

## Context

Out of 89 posts, there are **22 relative paths** (16 covers + 6 body), parsed from `src/content/article/` to `src/assets/`; another 59 body images use `s3.marxchou.com` (R2 custom domain, `cache-control: immutable`).

Relative path issue: changing directory structure breaks images; benefit is "local previewable, no network dependency."

## Alternative

| Solution | Migration cost | Broken image risk | Portability |
|---|---|---|---|
| **A. Retain relative paths + build assertions (D-0029)** | 0 | Low (build fails if unresolvable) | Medium (depends on directory conventions) |
| B. Convert all to `s3.marxchou.com` absolute URLs | 22 changes + 22 images uploaded to R2 | Low | High (but locks R2 domain) |
| C. Move local images to R2 during build | Requires writing upload logic + handling incremental updates | Medium (build depends on network) | High |

## Decision

**A + one new rule**:

- Existing 22 occurrences **unchanged** (A3 = 22/22 parsable, verified)
- **New images must use `s3.marxchou.com` absolute URLs**, relative paths prohibited; A3's `--expect 22` therefore becomes `--expect 22` unchanged (new relative image → count mismatch → red)

## Consequences

- Relative paths won't break as long as directory structure stays the same; if changed, must sync A3's parse base
- R2 domain becomes de facto standard, must ensure domain remains valid long-term (threat model T-07)

## Reversibility

**High**. 22 occurrences can be batch-converted to absolute URLs anytime (one regex + upload script).
