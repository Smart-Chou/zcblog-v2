# G5 Release Preparation Log (2026-10-30)

The key takeaways for G5 are two things: the **301 matrix** and **rollback drills**. V1 declares "URLs 100% unchanged," so the 301 matrix is empty—but the empty table itself must be verifiable.

## 1 · 301 Matrix: Empty, but falsifiable

| Item | Conclusion | Evidence |
|---|---|---|
| Old URL list | 399 items (`docs/_data/url-manifest.txt`, independent sources combined: production sitemap ∪ fixed routes ∪ pagination ∪ non-post endpoints) | A4 |
| New deployment live test | **399/399 = HTTP 200** (`https://zcblog-v2.pages.dev`, 8 concurrent, 2026-10-30) | See below |
| Entries needing 301 | **0** | Path sets identical |
| sitemap URL count | 94 (`/article/` 85 + other 9, `/tags/` excluded by plugin, matches old site) | `dist/sitemap-0.xml` |
| RSS guid | 85 = production 85, sets exactly equal | A5 |

Health-check command (note: Chinese tags in manifest are already `%E4..` form, **do not quote again**, otherwise `%` becomes `%25` site-wide false 404):

```python
url = "https://zcblog-v2.pages.dev" + path   # path uses raw string from manifest directly
```

> Hit this pitfall twice same day: first local filesystem check without decode → false 152; second preview health-check double-quote → false 152 again. Both script bugs, not site issues.

## 2 · Rollback drill (Cloudflare Pages)

| Steps | Action | Duration |
|---|---|---|
| 0 | Starting point: `zcblog-v2.pages.dev` is usable deployment A (`bdaa3e91`) | — |
| 1 | Create observable diff: `public/rollback-probe.txt` write timestamp, rebuild + deploy B (`a8d3453d`) | Build 1m50s + upload 19s |
| 2 | Verify B live: `/rollback-probe.txt` → 200, content `rollback-probe 2026-10-31T03:02:11Z` | Instant |
| 3 | Rollback to A: `POST /accounts/{acct}/pages/projects/zcblog-v2/deployments/{A}/rollback` | **0.6s** |
| 4 | Verify A live: `/rollback-probe.txt` → **404** (file absent in A), home → 200 | Instant after cache bypass |

**RTO conclusion**: from "decide rollback" to "site serves old version" = **API 0.6s + edge propagation seconds**, well under 30-min ceiling.
(The 2-min build/upload is "create diff" cost; real rollback needs no rebuild.)

### Two real issues found during drill

1. **Edge caches deleted static files**. After rollback, direct request to `/rollback-probe.txt` still returns **200** (stale edge object), adds `?x=<ts>` bypass → 404.
   → Post-rollback acceptance must include cache-bypass param or wait TTL; otherwise misjudge "rollback not effective".
2. **Rollback does not rebuild, but also does not purge HTML cache**. CF Pages HTML is `DYNAMIC`, goes to origin directly, so home page instantly shows new (old) version; static assets keyed by content hash naming, rollback reverts to old hash, naturally consistent.

## 3 · Production cutover: **switch to "v2 code merged back to main repo"** (executed 2026-11-02 00:04)

Original plan was "Pages project add custom domain + change DNS", user rejected same day:
Production already on `Smart-Chou/zcblog` **GitHub Pages** (`build_type=workflow`, custom domain
`marxchou.com`, HTTPS enforced), **keeping the release path unchanged is the minimal change** — so merge the v2 code back into the main repo,
Domain, DNS, cache rules, and certificates all stay untouched.

### 3.1 Facts (verified before merge)

| Item | Conclusion |
|---|---|
| Branch relationship | `zcblog/main` **is** an ancestor of `zcblog-v2/main` → **fast-forward merge**, no conflicts, history intact |
| Tree after merge | Identical to `zcblog-v2/main` (`git diff --stat` is empty) |
| v1-only directories | `workers/` exists only on the `feature/paid-reading` branch, `main` never existed → unaffected |
| Main repo secrets | ARTICLES_PAT / BLINKO / UMAMI / DOUBAN / ENCRYPTION / FOREVERBLOG / INDEXNOW all present; the two CF purge ones are missing (see 3.3) |
| Visibility | `zcblog` is public → the v2 code becomes public as well (user has confirmed acceptance) |

### 3.2 Execution log (2026-11-02)

| # | Action | Results |
|---|---|---|
| 1 | Content repo backfilled `features` (3 posts, v1 boolean keys kept) | Commit `ae9b79d`, pushed |
| 2 | Main repo fast-forwarded to v2 (+ removed the mistakenly committed `__pycache__/*.pyc`) | Commit `39a3938`, `72ab64d..39a3938` pushed |
| 3 | `deploy.yml` restored production trigger conditions (push main/theme, `repository_dispatch: articles-updated`, daily 21:30 UTC cron, manual) | Same commit as above |
| 4 | Triggered deploy | Deploy `41324446132` (dispatch) / `41324450777` (push) both success; CI `41324450815` success |
| 5 | Production verification (datacenter route) | Checklist **399/399 = 200**; `/`, article pages, `/blog/2/`, `/tags/DOCKER/`, `/archives/`, `/rss.xml` all **200**; RSS **85** guid; 404 page is a real 404; `/en/*` still 404 (same as the old site); umami / pagefind / waline all present |
| 6 | Full-site purge | `purge_everything` → success；`cf-cache-status: HIT`、`age: 0` |

### 3.3 leftovers

1. ~~`CF_ZONE_ID` / `CF_PURGE_TOKEN` not added to the main repo~~ → **added 2026-11-02 00:14** (`gh secret set` to `Smart-Chou/zcblog`),
   The purge step in the next deploy will take effect automatically.
2. **`zcblog-v2` repo kept as archive**, no longer the release source; `main` on both sides are now in sync; don't keep developing on v2.
3. **Paid-reading branch**: v1 `feature/paid-reading` is based on the old main and now behind after the merge; it and v2's `feature/paid-reading` need separate reconciliation, not part of G5.
4. **Rollback**: GH Pages can re-release via `git revert`; or rerun with the artifact from the last successful Actions run. RTO is one full build (about 4–7 minutes), slower than CF Pages' 0.6s rollback, but a simpler path.

## 4 · Where we are now

- ✅ 301 matrix 399/399 equivalent (preview site)
- ✅ Rollback drill complete (CF Pages path, RTO in seconds)
- ✅ G4 verdict PASS (2026-11-01)
- ✅ **v2 is live in production** (2026-11-02 00:04, GitHub Pages + Cloudflare, domain unchanged)
- ⏭ TODO: add purge secrets to the main repo; 7-day postmortem; read CrUX at day 28 to judge A7
