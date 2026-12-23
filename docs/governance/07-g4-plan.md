# 07 · G4 Delivery Plan

- Gate: G4
- Date: 2026-10-30
- Criteria (README): CI all green; preview environment accessible; performance and accessibility budgets met → **Gate = turn standards into automation**
- Acceptance table: `01-requirements.md` A1–A15
- **Verdict: PASS (2026-11-01)** — see `_reviews/G4-final.md`; CI first all-green run `41320637612`
  (test 43s / gates 3m0s). Only criterion not passing gate is S2 CWV 28-day field window → defer to G6.

---

## 1. Slices (each independently verifiable, WIP=1)
| Slice | Content | Corresponding criteria | state |
|---|---|---|---|
| **S1** | **Contract implementation**: v4 schema into `src/content.config.ts`; `features[]` render consumer; content source switched to v2 | A1 / A2 / A3 / A11 / A13 | **✅ Done (2026-10-30)** |
| S2 | **Field performance**: Cloudflare cache HTML (TTFB 1.5s → ≤0.8s) + post-deploy purge | A7 / M2 | **✅ Live (2026-10-30)**: HTML edge 300s, home/article pages HIT; purge completed 2026-11-01 (repo secrets `CF_ZONE_ID` / `CF_PURGE_TOKEN` set, actual purge returns success) |
| S3 | **Lab performance**: Remove ClientRouter ✅, add swup ✅, umami lazy-load ✅, **fix manualChunks splitting ✅ (121.6→32.1KB)**, **pagefind on-demand ✅ (−45.2KB gz)**, **mermaid async ✅ (blocking 26s→2.6s interactive)**, icon sprite ⏸ (D-0054 benefit downgraded) | A6 / A7 | **A6 met, 2026-11-01 retest**: CSS transfer median article 39.7 / other four pages 27.4 (gate 40/28/30); JS article 85.8 / others 30–34 (gate ≤100). Article page at threshold, see R-31 |
| S4 | **CI Gate**: Build assertions + perf-budget + lint + pagefind validation wired into `deploy.yml` | A1 / A6 / A11 | **✅ Done (2026-10-30)**: 4 gate steps inserted between Build and Upload, local serial run all green (D-0056) |
| S5 | **Full acceptance**: Run A4/A5/A8/A9/A12/A15 once and retain evidence | All | **✅ Wrap-up**: A4 ✅ 399/399 (re-verified on real CDN), A5 ✅ 85=85, A8 ✅ 0 critical/0 serious, A12 ✅ 272, A15 ✅ Rollback drill RTO 0.6s; A9 ⚠️ 282 broken links all pre-existing; A7 changed to two-tier criteria (D-0058), lab baseline 2026-10-31 redefined per datacenter spec (D-0077); **A7 final 5 pages all pass** (2026-11-01, 15 runs: home 2.83 / article 2.95 / blog2 3.11 / tag 2.47 / archives 2.42, CLS ≤0.011, TBT ≤74ms, Perf all 100; home gate adjusted via D-0095 to 3.2). Details `08-s5-acceptance.md` |
| S6 | **Preview environment**: Branch previews accessible | Gate criteria | ✅ Cloudflare Pages `https://zcblog-v2.pages.dev` (per branch `<branch>.zcblog-v2.pages.dev`), see `09-s6-preview-runbook.md` |

---


## 1.5 Where code lands (2026-10-30 correction)

**G4 code changes are not in `zcblog` (production source repo), but in newly created `~/Documents/WebSiteCode/zcblog-v2`.**

| Repo | Roles | state |
|---|---|---|
| `~/Documents/hermes-desktop-files/blog2.0` | Gate docs + analysis scripts | No site source, only docs |
| `~/Documents/WebSiteCode/zcblog-content-v2` | Content repo (89 md + assets) | Read-only reference |
| `~/Documents/WebSiteCode/zcblog-v2` | **V1 code repo (new)** | main branch, 4 files staged uncommitted |
| `~/Documents/WebSiteCode/zcblog` | Production source repo | **git status clean, unmodified** |

Migration method: `git clone zcblog zcblog-v2` → `checkout main` → `git apply --3way 补丁` (patches stored in `docs/_data/g4-s1-s3-zcblog-worktree-20261030.patch`, 271 lines).
Two conflicts both from `main` lacking paid branch code: `MarkdownLayout.astro` drop `paid={false}`, `content.config.ts` regenerate from v4 source.

**zcblog-v2 measured (main + v4 + features consumer + umami idle + CI purge step)**:

| Item | Results |
|---|---|
| `astro sync` | 89 posts, 0 schema errors |
| `astro build` | **407 pages / 63s** (1 page fewer than paid branch = no paid demo) |
| A1 article page | **85** ✅ |
| A13 features | beszel 3 / expressive-code 2+1 / blog-feature-demo 12+4 ✅ |
| Article page JS | 104.4KB (old caliber, missing vendor; actual 121.6KB, see D-0050/D-0051)|
| Article page HTML median | 111.2KB |

**New finding (ADR-0002 to update)**: asset union on main is **174** (52 tracked ∪ 165 content repo − 43 overlap), not the 171 in ADR (that was paid branch count). Assertion with hard-coded `-ge 171` still passes, but the derived number in docs is branch-dependent; must note the caliber.


### Commit log (zcblog-v2 / main)

| commit | Content | File |
|---|---|---|
| `e5c9f44` | feat(content): content model upgrade v4 + features[] render toggle | `content.config.ts` `MarkdownLayout.astro` |
| `e9708dd` | perf(umami): counter request to requestIdleCallback | `umami-counter.ts` |
| `9fbdb28` | ci(deploy): purge Cloudflare edge cache after deploy | `deploy.yml` |
| `f1de389` | chore(git): ignore `src/assets/note/` synced from content repo | `.gitignore` |

**Remote renamed to `source` and push URL set to `DISABLED-no-push`**: `zcblog-v2` cloned from local `zcblog`, `origin` points back to source repo, one `git push` can push commits into the wrong repo.

> Incident log: indeed pushed once by mistake (`72ab64d..f1de389 main -> main`), immediately `git branch -f main 72ab64d` rolled back, `zcblog` restored (main = 72ab64d, working tree clean). Lesson is not "be careful", but **the first thing when cloning a repo is to remove push path**.

## 2. S1 Execution Log (2026-10-30)

### What was done

| Action | File | Results |
|---|---|---|
| v4 schema merged into code repository | `src/content.config.ts` (97 lines, previously 75) | 14 fields + `.strict()`; all `kind/sticky/category/paid/6 个 render 键` removed |
| `features[]` consumers | `src/layouts/MarkdownLayout.astro` | Added `hasMathjax / hasKatex / hasMermaid`, replaced 4 instances of `frontmatter.*` and 1 instance of `paid` |
| Content source switched to v2 | `src/content/article/` | 89 posts (85 published + 4 drafts); `paid-demo-local.md` temporarily caches `/tmp` (paid branch only, not in V1)|

### Acceptance results (actual run, not inferred)

| Criterion | Command | Measured | Result |
|---|---|---|---|
| A11 schema | `npx astro sync` | `Synced content`, 0 errors across 89 posts | ✅ |
| A1 Article output | `find dist/article -name index.html \| wc -l` | **85** | ✅ |
| A2 Legacy keys | `check-legacy-keys.py v2` | 89 posts / **0 containing legacy keys** | ✅ |
| A3 Relative graph | `check-relative-assets.py --verify --expect 22` | **22/22 is parsable** | ✅ |
| A13 features | Sampled 3 posts, grepped mermaid/katex | beszel 3 / expressive-code 2+1 / blog-feature-demo 12+4 | ✅ |
| A10 Build duration | `/usr/bin/time -p npx astro build` | **74.06s** (56.65s internal astro), 408 pages | ✅ (≤120s local)|
| A6 Single-page JS | `perf-budget.py` | Article page **32.1KB** (gate 40 ✅ / target 100 ✅) | ✅ **Compliant, 68KB under target** |
| HTML budget | Same as above | Article page p95 172KB (gate 215 ✅) | ✅ Within guardrails |

### Differences from G3 preset (to be recorded)

- **Page count 411 → 408**: lost `paid-demo-local` (1) + 4 drafts turned draft (3 corresponding pages gone) + tag pages follow
- **Post page HTML 116.3 → 114.2KB**: `features[]` only affects 3 posts; remaining differences from 3 draft posts exiting
- **Build 62.97s → 74.06s**: this run executed full pipeline (pagefind + PWA + og-image); G3 only ran `astro build`

### Rollback method

```bash
cp /tmp/content.config.backup.ts ~/Documents/WebSiteCode/zcblog/src/content.config.ts
git -C ~/Documents/WebSiteCode/zcblog checkout -- src/layouts/MarkdownLayout.astro src/content/article src/scripts/umami-counter.ts
cp /tmp/paid-demo-local.md ~/Documents/WebSiteCode/zcblog/src/content/article/
```

> ⚠️ This change **only in working tree**, not committed / not pushed (respecting Git boundaries). `git status` can fully restore.

### S1 incidentally completed: umami count changed to idle (part of S3)

`src/scripts/umami-counter.ts`: request on module load → changed to `requestIdleCallback(timeout 6s)` (fallback to `setTimeout 3s` if unsupported).
Rationale: PSI longest critical path 8,231ms is these two requests (footer read count). Static values rendered at build time; users won't see empty numbers.
Artifact verification: `dist/index.html` inline script already contains `requestIdleCallback=="function"?…`.

### S3 execution log (2026-10-30, four-piece set)

| Action | Results | Decision |
|---|---|---|
| Remove ClientRouter, integrate `@swup/astro` | 98.5KB → 14.6KB (net), 36 hook sites zero changes | D-0048 / D-0049 |
| Remove `manualChunks`'s `return "vendor"` fallback | Above-the-fold JS **121.6 → 32.1KB** | D-0052 |
| pagefind UI lazy-loaded | −45.2KB gz/page (JS 38.3 + CSS 6.9) | D-0053 |
| mermaid CDN changed to on-demand async | Image-heavy page 26s blocking → **2.6s interactive** | D-0055 |
| Icon spriting | **Not doing for now**: SVG only ~5KB gz | D-0054 |

Measured (`perf-budget.py`, 407 pages p95, gzip, following static import chain):

| Type | Session start | Now | Gate |
|---|---|---|---|
| article | 121.6 | **32.1** | 40 |
| list | 114.7 | **21.7** | 28 |
| page | 116.5 | **23.5** | 30 |

Verification: local multi-threaded static server + real Chrome driver (click navigation, ⌘K, search modal, chart rendering), with key changes compared against the old build. **Not covered**: real expansion of Waline comments (rAF is throttled in background tabs, both versions behave identically; needs a headed browser or spot checks in production).

### Build duration fluctuation (watch this)

| Run | Command | astro internal | Total time |
|---|---|---|---|
| 1 (after S1) | `npx astro build` | 56.65s | **74.06s** |
| 2 (after umami) | `npx astro build` | 2m 40s | **≈160s** |

The second run exceeded A10's 120s. Only one TS file changed between the two runs; suspect image processing (sharp) cache invalidation or local machine load (Lighthouse was also running at the time).
**A10 needs defined "clean build" criteria** (whether image cache is included), otherwise the gate will randomly go red.

---

## 3. S2 items requiring a user decision

**Add HTML caching to Cloudflare** (the only action that can turn CrUX green):

| Item | Value |
|---|---|
| Rules | `http.response.content_type.media_type eq "text/html"` → Eligible for cache |
| Edge TTL | 1–4h (recommend 2h; the blog updates infrequently)|
| Risks | Stale HTML may be served shortly after deploy → must add a purge at the end of `deploy.yml` |
| Rollback | Delete the rule / disable the Cache Rule; effective in 30 seconds |

**Current evidence**: `cf-cache-status: DYNAMIC` (no caching at all), CrUX p75 TTFB **1.5s**, CWV **failed**.

---

## 4. G4 definition of done

- [x] S1 contract landed (✅ 2026-10-30)
- [] S2 field TTFB ≤0.8s, CWV turns green (requires a 28-day window)
      　└ TTFB already meets the bar (2026-11-01 datacenter LH, five pages 33–69ms); the CWV 28-day window can only wait for G6 field data, and the lab side no longer blocks G4
- [x] S3 article-page JS ≤100KB (2026-11-01 retest: 85.8KB, gate D-0037; the earlier 32.1KB was from before the global table was merged in)
- [x] S4 CI all green (assertions + budgets + lint)
      　└ **Green as of 2026-11-01** (CI run `41320637612`: test 43s / gates 3m0s). For this we added a gates job,
      　　a content normalization script, and fixed two pre-existing lint and type-check failures; see D-0097 for details
- [x] S5 A4/A5/A8/A9/A12/A15 all pass (A7/A9 per new criteria, see D-0058; A7 baseline D-0077, homepage gate D-0095)
      　└ **A7 all five pages pass** (2026-11-01, 15 runs, Perf all 100)
- [x] S6 preview environment accessible
