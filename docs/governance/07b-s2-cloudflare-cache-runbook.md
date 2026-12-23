# S2 · Cloudflare cache HTML — operation manual

- Goal: make `marxchou.com` HTML hit at CF edge, push CrUX p75 **TTFB 1.5s** down to ≤0.8s
- Current (measured): `cf-cache-status: DYNAMIC` → **HTML not cached at all**, every request falls back to GitHub Pages
- Risk Level: **Production Change** (affects live site cache behavior) | Rollback ≤30s

---

## 0. Current Status: **HTML was manually disabled** (tested 2026-10-30, zone `3b5c39c5…`)

`cache_level = aggressive`, `edge_cache_ttl = 7200`, `browser_cache_ttl = 14400`, `ssl = strict`. There are already **6 rules** in Cache Rules (from the 2026-10-01 batch):

| # | Description | Action | TTL |
|---|---|---|---|
| 1 | Legacy unhashed images (note/rss) | cache | 30d |
| 2 | Hashed static assets (`/_astro/`, `/assets/` except note/rss) | cache | 1y |
| 3 | Pagefind index (`/pagefind/`) | cache | 7d |
| **4** | **HTML & feeds: bypass cache** | **`cache: false`** | — |
| 5 | R2 images (`s3.marxchou.com`) | cache | 1y |
| 6 | Douban covers (`/images/`) | cache | 30d |

**Rule 4 is the source of `cf-cache-status: DYNAMIC`.** This is not CF default behavior; it is a bypass added on 10-01 to ensure "immediate visibility after release."

Current expression for Rule 4:

```
(http.host eq "marxchou.com" or http.host eq "www.marxchou.com")
and (ends_with(http.request.uri.path, "/") or ends_with(http.request.uri.path, ".html") or ends_with(http.request.uri.path, ".xml"))
```

### Proposed Change: Split Rule 4 into two rules

**4a · HTML: Cache for 300s** (replaces the original HTML bypass)

```
(http.host eq "marxchou.com" or http.host eq "www.marxchou.com")
and (ends_with(http.request.uri.path, "/") or ends_with(http.request.uri.path, ".html"))
```

| Parameter | Value |
|---|---|
| Cache eligibility | Eligible for cache |
| Edge TTL | Override origin → **300s** |
| Browser TTL | Respect origin (GH Pages default 600s)|

**4b · feeds: Continue bypass**

```
(http.host eq "marxchou.com" or http.host eq "www.marxchou.com")
and ends_with(http.request.uri.path, ".xml")
```
→ `cache: false` (RSS readers poll; serving stale feeds is worse than slow updates)

> Why 300s instead of 2h: **Current MCP token lacks `cache.purge` permissions** (tested 403 `insufficient_scope`). Without purge access, we must wait for the edge TTL after a release. 300s is the acceptable worst-case window; increase it once purge is fixed.

---

## Method A: Dashboard (Recommended, 5 steps)

1. **Cloudflare Dashboard → Select `marxchou.com` → Caching → Cache Rules → Create rule**
2. **Rule name**：`HTML edge cache 2h`
3. **When incoming requests match → Custom filter expression**, enter:

```
(http.host eq "marxchou.com" or http.host eq "www.marxchou.com")
and (ends_with(http.request.uri.path, "/") or ends_with(http.request.uri.path, ".html"))
```

> Use path instead of `content-type`: `http.response.content_type` is unavailable in Cache Rules for some plans; path expressions work across all plans.
> This site's URLs are all directory-style (`/article/xxx/`) or `.html`, ensuring full coverage.

4. **Cache settings**：
   | Item | Value | Description |
   |---|---|---|
   | Cache eligibility | **Eligible for cache** | Critical toggle; rule is ineffective without this selection |
   | Edge TTL | **Override origin → 1800s (30 minutes)** | Start conservative; increase to 7200 after one week of stability |
   | Browser TTL | **Respect origin (10 minutes)** | GH Pages is already `max-age=600`, no change needed |

5. **Deploy**

---

## Method B: API (Scriptable)

```bash
# 1) Read first
CUR=$(curl -s "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/rulesets/phases/http_request_cache_settings/entrypoint" \
  -H "Authorization: Bearer $CF_TOKEN")

# 2) Append to existing rules (jq merge, don't hand-stitch)
echo "$CUR" | jq '.result.rules + [{
  "action": "set_cache_settings",
  "description": "HTML edge cache 30m",
  "expression": "(http.host eq \"marxchou.com\" or http.host eq \"www.marxchou.com\") and (ends_with(http.request.uri.path, \"/\") or ends_with(http.request.uri.path, \".html\"))",
  "action_parameters": {
    "cache": true,
    "edge_ttl": {"mode": "override_origin", "default": 1800},
    "browser_ttl": {"mode": "respect_origin"}
  }
}]' > /tmp/rules.json

# 3) PUT entire set back
jq '{rules: .}' /tmp/rules.json | curl -s -X PUT \
  "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/rulesets/phases/http_request_cache_settings/entrypoint" \
  -H "Authorization: Bearer $CF_TOKEN" -H "Content-Type: application/json" -d @- | jq '.success'
```

> ⚠️ If no entrypoint existed (404), step 2's `.result.rules` will be null — change to directly construct `[{...}]`.

---

## Required: purge after deploy (otherwise old pages persist for up to 30 min)

**Without this step, live HTML will lag**; two approaches:

**① Add a step in GH Actions** (recommended, zero maintenance):

```yaml
# .github/workflows/deploy.yml, after deploy-pages
- name: Purge Cloudflare cache
  if: always()
  run: |
    curl -s -X POST "https://api.cloudflare.com/client/v4/zones/${{ secrets.CF_ZONE_ID }}/purge_cache" \
      -H "Authorization: Bearer ${{ secrets.CF_PURGE_TOKEN }}" \
      -H "Content-Type: application/json" \
      -d '{"purge_everything":true}' | jq '.success'
```

> Free tier supports `purge_everything`. For small blog scale, full purge is simplest and most reliable.
> Token only requires **Zone → Cache Purge → Purge** permissions; create a dedicated token instead of reusing high-privilege tokens.

**② Manual**: After updating articles, go to Dashboard → Caching → Configuration → Purge Everything.

---

## Verification

```bash
# First request: MISS, second request: HIT
curl -sI https://marxchou.com/ | grep -iE 'cf-cache-status|cache-control|age'
curl -sI https://marxchou.com/ | grep -iE 'cf-cache-status|age'

# Change cache key to immediately verify new config without polluting main cache
curl -sI "https://marxchou.com/?v=$(date +%s)" | grep -i cache-control
```

**Pass criteria**: Second request `cf-cache-status: HIT`, `age` > 0, TTFB significantly decreases.

> Note: Both `DYNAMIC` and `BYPASS` indicate "not cached"; the distinction is unimportant; the key is whether it becomes `HIT`.
> This site uses Service Worker prefetching; **returning visitors may hit SW instead of CF**—use incognito or clear site data for testing.

---

## Rollback (≤30s)

**Dashboard**: **Disable** or Delete the rule in Cache Rules.

**API**: PUT the original rule array, or clear it:

```bash
curl -X PUT ".../rulesets/phases/http_request_cache_settings/entrypoint" \
  -H "Authorization: Bearer $CF_TOKEN" -H "Content-Type: application/json" \
  -d '{"rules": []}'
```

> Clearing will also delete the "hashed static assets 1 year" rule. To **only remove the HTML rule**, use jq to filter it out before PUTting.

---

## 9. Execution log (2026-10-30 22:24 UTC, **live**)

**Credentials**: Bitwarden `cloudflare` entry field `marxchou.com Cache Rules API 令牌` (Zone: Cache Rules Edit + Zone Settings Read)

**Change**: `PUT /zones/{zone_id}/rulesets/phases/http_request_cache_settings/entrypoint`

| | Before change | After change |
|---|---|---|
| Rule count | 6 | **7** |
| Rule 4 | `HTML & feeds: bypass cache`（`cache:false`） | Split into → `HTML: edge cache 300s` (`cache:true`, edge 300s, browser respect_origin) <br>+ `feeds: bypass cache` (`cache:false`)|
| Remaining 5 rules | — | Kept as-is (order unchanged)|

**Persisted evidence**: `docs/_data/cf-cache-rules-before-20261030.json` / `…-after-20261030.json`

**Verification (via proxy, 2026-10-30 16:24 UTC):**

| Goal | Results |
|---|---|
| `https://marxchou.com/` ×3 | `MISS` → `HIT`（age 1）→ `HIT`（age 3）✅ |
| `https://marxchou.com/article/beszel-server-monitoring-guide/` | `HIT`，age 9，`x-cache: HIT`（Fastly）✅ |
| `https://marxchou.com/rss.xml` | `DYNAMIC` (still not cached) ✅ |

**Not achieved:**

- ~~purge permission missing~~ → **2026-10-30 23:5x available**: same token `POST /purge_cache` returns 200 (both `files` and `purge_everything` tested). Previous 401 was permission not yet effective
- **CI not yet integrated**: `deploy.yml` added `Purge Cloudflare cache` step (uncommitted), needs `CF_ZONE_ID` / `CF_PURGE_TOKEN` two secrets
- **TTFB not measured**: local direct connection throttled by CF (0.000 / 14.3s), via proxy hysteria→hostdzire path takes 1.5–3.0s, no statistical difference between cached and uncached pages. **Only `cf-cache-status` can prove cache works; real TTFB pending CrUX 28-day window**

**Rollback** (30 seconds):

```bash
curl -X PUT "https://api.cloudflare.com/client/v4/zones/3b5c39c50c608ef57d15495b23c86a74/rulesets/phases/http_request_cache_settings/entrypoint" \
  -H "Authorization: Bearer $CF_TOKEN" -H "Content-Type: application/json" \
  -d @~/Documents/hermes-desktop-files/blog2.0/docs/_data/cf-cache-rules-before-20261030.json
```

> Note `-d @` reads full GET response (including `result` wrapper), rollback uses `jq '{rules: .result.rules}'` to flatten first.

**Next steps**: add `Zone → Cache Purge → Purge` to token, integrate `deploy.yml`, then raise TTL to 3600s.

---

## Conditions to switch to 2h

Meet for 7 consecutive days, then raise `edge_ttl` from 1800 to 7200:

- Purge step `success: true` after each deploy
- No "article published but page still old" feedback
- CrUX TTFB drops within the 28-day window

---

## Expected effects and limitations

| Item | Now | After caching (expected) |
|---|---|---|
| TTFB p75 | 1.5s | 0.1–0.3s |
| LCP p75 | 3.1s | 2.0–2.5s (around CWV turning green)|
| Origin fetches | 100% | Hit rate depends on traffic; low-traffic sites still hit the origin |

> This zone doesn't get much traffic, so the edge cache hit rate won't be as high as a large site's — but **CrUX p75 is computed from real visits**, so even a 50% hit rate will noticeably bring the TTFB median down.

---

## Where I'm stuck

- `bw status` = **locked**, can't get the CF API Token
- `hermes mcp list` shows cloudflare MCP **enabled but 34 groups excluded**, `tool_search` can't get the cache rules tools

So if I'm to execute it, pick one of two:

1. You unlock BW (`bw unlock`), I use the API Token to read existing rules → merge → PUT → verify
2. You click through the 5 steps of option A in the Dashboard, and I'll supply verification commands alongside
