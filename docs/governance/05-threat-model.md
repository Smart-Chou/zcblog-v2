# 05 · Threat Model (G3)

- Gate: G3
- Method: STRIDE classification + this project's actual attack surface
- Scope: **V1 static site + build pipeline**; the payment gateway is out of V1 scope (on an unmerged branch), listed separately §4

> Principle: only list threats that actually exist in this system. Textbook-style full coverage is worthless for a one-person blog; **only what maps to a specific file or a single command line counts**.

---

## 1. Assets (what to protect)

| Asset | Where | Impact if leaked/damaged |
|---|---|---|
| Article content | v2 repo (private) | Unreleased content leaks; drafts published by mistake |
| CI secrets | GitHub Secrets | Content repo written to; third-party API abused |
| Reader data | Waline database (self-hosted) | Email/IP leaks |
| Site availability | GitHub Pages + CDN | Readers can't open the site |
| Domain and certificate | Cloudflare DNS | Phishing/hijacking |

## 2. Threat table

| ID | Category | Threat | Likelihood | Impact | Mitigation | state |
|---|---|---|---|---|---|---|
| **T-01** | Tampering | Malicious md written into the content repo (containing `<script>`), enters HTML after build | Low (private repo + PAT) | High (site-wide XSS) | Article body is **author-controlled**, `sanitize-html` **used only for feed generation** (verified 4 files: `src/pages/rss.xml.ts`, `feed.json.ts`, `en/rss.xml.ts`, `en/feed.json.ts`), body rendering completely unfiltered; PAT minimal permissions + 2FA | Accepted (single author) |
| **T-02** | Spoofing | Comment API flooded by bots | **High** | Low (noise) | Waline-side captcha/moderation; no change in V1 | Awaiting G4 to confirm configuration |
| **T-03** | Information disclosure | CI logs leaking secrets (`echo $TOKEN`, error stacks with URL parameters) | Medium | High | secrets injected only via `env:`; check whether fetch script failure logs print full URLs | **G4 review each script one by one** |
| **T-04** | Tampering | XSS via third-party scripts / insufficient CSP | Medium | High | **Meta CSP already in place** (verified `default-src 'self'; script-src 'self' 'unsafe-inline' …`), but `'unsafe-inline'` renders the script policy ineffective, and meta cannot govern `frame-ancestors` / `report-to`; the site sits behind a **Cloudflare proxy** (verified `cf-ray` + `x-github-request-id`), so Transform Rules can deliver a **response-header-level** CSP | **Mitigable in V1** (ADR-0004) |
| **T-05** | Elevation | Supply chain: dependency poisoning (40+ direct dependencies, including `sanitize-html`, `sharp`) | Low | High | `pnpm-lock.yaml` + `--frozen-lockfile`; no auto-upgrade bot | Accepted |
| **T-06** | DoS | Build-time fetching overwhelming the upstream, or the upstream restricting us | Medium | Medium | 7 scripts running concurrently, no retry backoff | ADR-0007 only adds a freshness check, **decouple in V2** |
| **T-07** | Availability | `s3.marxchou.com` (R2) failure → all 59 body images break | Low | High | Custom domain + immutable cache; no local fallback | Accepted (monitoring owned by G6) |
| **T-08** | Tampering | Draft accidentally published (`draft` field left unmarked) | **Medium** | Medium | v2 repo has fixed 3 posts; **artifact assertions can catch this**: `ls -d dist/article/*/ \| wc -l` = **85** (main; `feature/paid-reading` adds one more `paid-demo-local`, so 86). Note ADR-0002's "md file count = 89" cannot catch this — an unmarked draft does not change the file count; the two assertions each cover one thing | Mitigated |
| **T-09** | Information disclosure | Private content repo PAT leak → all drafts leaked | Low | Medium | Single-repo fine-grained token preferred; currently `ARTICLES_PAT` | **G4 verify scope** |
| **T-10** | Repudiation | Migration/switch lacks audit (who changed what when) | Medium | Medium | v2 repo git history + decision-log append-only | Mitigated |
| **T-11** | Tampering | Service Worker caches stale pages/paid content | Low | Medium | PWA precaches 414 HTML / 25.2MB total (see 06 §2 budget); `/api/` uses NetworkOnly | Accepted (V1 no paid) |
| **T-12** | Spoofing | Domain hijacking / DNS poisoning | Low | High | Cloudflare + 2FA (`cloudflare` token in BW) | Accepted (G6 annual review)|

---

## 3. G4 must-do (add to checklist)

1. **T-03**: Review error output of 7 fetch scripts, confirm no token-bearing URLs printed (Blinko/Umami URLs may have query params)
2. **T-09**: Confirm `ARTICLES_PAT` is fine-grained token, only for `Smart-Chou/zcblog-articles`'s `contents: read`
3. **T-02**: Confirm Waline backend has comment moderation or CAPTCHA enabled
4. **T-04**: Use **Cloudflare Transform Rules** to deliver `Content-Security-Policy-Report-Only` (ADR-0004 confirms site behind CF proxy); **must have `report-to` endpoint first**, otherwise "observe for a week" sees nothing — endpoint via CF Worker or third-party collect service
5. **T-04 fallback**: Even if CF rules misconfigured, can use `<meta http-equiv="Content-Security-Policy">` for weak mitigation (can't cover `frame-ancestors`), and add this gap to G5's list

## 4. Paid gateway (not in V1, but architecture must reserve slot)

| ID | Threat | Description |
|---|---|---|
| P-01 | Body goes into build artifact | If paid article renders full body at build time, anyone `curl` can fetch it — must strip body at build, leave only shell |
| P-02 | Key leakage | If article decryption key generated and cached client-side, clearing cache loses access; design must specify re-verification path |
| P-03 | API flooded | `/api/` must bypass SW cache (done), but needs rate limiting |

**Conclusion: Paid capability not merged before G5.** Merge precondition: P-01 has verifiable implementation (no paid body grep-able in build artifacts).

---

## 5. Explicit non-goals

- No WAF / DDoS protection (static site + GH Pages have baseline protection)
- No content encryption (except paid branch)
- No CSP nonce (pure static pages cannot generate nonce for inline scripts; only hash or permissive policy)
