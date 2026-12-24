# ADR-0004 · Deploy target: V1 keeps GitHub Pages

- Status: **Accepted** (2026-10-30)
- Gate: G3
- Related: `04-architecture.md` §3

## Context

Current site deploy is **GitHub Actions → GitHub Pages** (`upload-pages-artifact` + `deploy-pages` in `deploy.yml`). The repo still contains a `vercel.json` (4 301 rules), a historical leftover.

V1's 301 matrix is an **empty table** (URLs identical), so "can we do server-side 301" is not urgent for now — but the threat model's CSP needs response headers.

## Alternative

> **Key fact (tested)**: the response headers for `marxchou.com` are `server: cloudflare` + `cf-ray`, while the origin is GitHub Pages (`x-github-request-id`, `x-served-by: cache-bur-*`). That means **the site is already behind the Cloudflare proxy**—the statement "GH Pages cannot emit custom response headers" only holds for the origin and **does not hold** for the final response: Cloudflare Transform Rules / Worker can rewrite response headers directly.

| Solution | 301/response headers | Cost | Migration risk |
|---|---|---|---|
| **A. GitHub Pages + Cloudflare Transform Rules (recommended)** | Response headers injectable (CSP/HSTS/X-Frame-Options); 301 still only possible via `_redirects` not working → use Rules Redirect feature | 0 (CF proxy in place + cache rules configured) | **0 (no origin changes)** |
| B. Cloudflare Pages | `_redirects` + `_headers` native | 0 | Medium (build and domain reconfiguration) |
| C. Vercel | Full feature (`vercel.json` has only 4 301s, indicating it wasn't really used back then) | Free tier + bandwidth limits | Medium |

## Decision

**A: Keep GitHub Pages as origin, use Cloudflare layer for V1 response headers.**

- 301 matrix is empty; V1 does not require redirection capabilities
- Delivered via CF Transform Rules in CSP/HSTS, **no hosting migration required**
- Only upgrade to B if "heavy 301 usage" or "CF rules are insufficient" occurs

> Original draft stated "V1 retains GH Pages, accepts no CSP" — misinterpreting "origin restrictions" as "final response restrictions." Corrected after testing response headers.

## Consequences

- `vercel.json` is a static config; **delete G4** (otherwise the next person will assume production is on Vercel)
- Cloudflare rules become part of the release surface; must be added to the G5 switch runbook
- Start CSP with `Content-Security-Policy-Report-Only` baseline, tighten after one week of observation

## Reversibility

**Medium**. Switching CDNs does not affect content or URLs, but requires re-running A4 health checks and cache verification.
