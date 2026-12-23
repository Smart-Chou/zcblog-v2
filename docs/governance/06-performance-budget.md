# 06 · Performance budget (G3)

- Gate: G3
- Criteria script: `scripts/perf-budget.py` (reads `dist/`, no network or browser needed)
- Baseline snapshot: `docs/_data/perf-baseline-20261030.json`

---

## 1. Measured baseline (**source must be stated, otherwise numbers lie**)

| Item | Value |
|---|---|
| Build | `feature/paid-reading` branch, **local 8-core**, **skip `fetch:all`** (direct `astro build`) |
| Artifacts | 411 `index.html` / 414 HTML / 90MB |
| Snapshot | `docs/_data/perf-baseline-20261030.json` + `build-baseline-20261030.txt` |

> ⚠️ All three methodologies differ from production: different branch (includes paid demo), different concurrency (CI is `BUILD_CONCURRENCY=1`), skipped fetch.
> **Real CI Build step measured 135s / 136s / 73s / 136s** (four scheduled deploys), not 62.97s.
> Draft labeled 62.97s as "current main build ≤120s ✅" — contradicted by own CI records (red-team G3-round1 B-02).

| Page type | Page count | HTML median | HTML max | JS(gz) median | CSS(gz) median |
|---|---|---|---|---|---|
| Article page | 86 | **116.3KB** | 212KB | **104.4KB** | 41.8KB |
| List/tag/pagination | 288 | 38.1KB | — | **99.7KB** | 33.7KB |
| Other pages | 37 | 50.4KB | — | **99.7KB** | 33.7KB |

### 1.5 Lab data (**mobile and desktop separate**, 2026-10-30)

Full breakdown: **`docs/_data/psi-20261030.md`** (including measurement protocol §9); PSI original page text: `psi-desktop-rawtext-20261030.txt`

| Metrics | Mobile lab (PSI 13.6 / Slow 4G / CPU 1.2x) | Desktop lab (PSI 13.6 / no throttling) | **Desktop field (CrUX p75, 28 days)** |
|---|---|---|---|
| Performance | 95 | **100** | **CWV failed** |
| FCP | 1.7s | 0.3s | 2.3s |
| **LCP** | 2.3s | **0.6s** | **3.1s ❌** (threshold 2.5)|
| TBT / INP | 20ms | 0ms | INP 69ms ✅ |
| CLS | 0.006 | 0.002 | 0.04 ✅ |
| SI | 4.6s | 0.9s | — |
| **TTFB** | 0ms (CDN hit) | 610ms | **1.5s ❌** (only 45% good)|

> **Three numbers tell three stories**:
> ① Mobile lab 2.3s — front-end render blocking (fixable, G4 has the list)
> ② Desktop lab 0.6s + 100 score — **not representative of users**, because the lab has no throttling and a single-page cold start
> ③ **Desktop field 3.1s with CWV failed** — this is what real users see; the entry point is **TTFB 1.5s**

### 1.6 Three iron rules (hard-won lessons, see `psi-20261030.md` §9)

1. **PSI is unreliable**: the API now returns 429 (anonymous daily quota exhausted), and the page can't even parse `example.com` → **usable only as an external reference, not as a gate**
2. **Use only one set of conditions within the same comparison**: LH13.6's 1.2x CPU vs LH12's 4x CPU differ by 2x; numbers across versions cannot be mixed
3. **Must test through a proxy**: our direct IP is rate-limited by CF (consecutive requests to the same page: 1.0s → 34.7s → 90s timeout), and running Lighthouse directly will `NO_FCP`

**JS composition** (article page: 9 files, 104.4KB gz total):

| File | gz | Proportion |
|---|---|---|
| `ClientRouter...js` | **98.5KB** | **94%** |
| waline entry | 2.2KB | 2% |
| pagefind / ec / toc / donate / base | ~3.7KB | 4% |

> Plus **25KB inline `<script>`** (median) — it counts toward the HTML budget, not the JS budget; when reading JS numbers, remember these are still embedded in the HTML.

> In one sentence: **94% of the site-wide JS budget goes to page transition animations** (ADR-0003).

---

## 2. Budget (G4 must be met)

| Metrics | Budget | Current | Gap |
|---|---|---|---|
| **Article page JS (gz)** | **≤ 15KB** | 104.4KB | After removing ClientRouter, the residual is 5.9KB; the 15KB budget leaves 2.5x headroom for Waline/pagefind's lazy-loaded entry |
| List page JS (gz) | ≤ 15KB | 99.7KB | Same as above |
| Article page HTML (raw) | **≤ 100KB** | 116.3KB (median) /**212.2KB** (max, `article/expressive-code/`) | Need to reduce 16KB+, **means see §3 (required)**; worst page must reduce 112KB |
| List page HTML (raw) | ≤ 60KB | 38.1KB | ✅ Met target |
| Other pages HTML (raw) | ≤ 90KB | 50.4KB | ✅ Met target |
| CSS（gz） | ≤ 45KB | 41.8KB | ✅ Met target (near limit) |
| **LCP (mobile, Slow 4G)** | **≤ 2.0s** | **2.3s**（PSI lab） | **Must reduce 0.3s**: render delay 1.3s is the bulk |
| **LCP (desktop, no throttling)** | **≤ 1.0s** | **0.6s**（PSI lab） | ✅ Met |
| **LCP (desktop, field p75)** | **≤ 2.5s** (CWV threshold) | **3.1s** | **❌ Failed**, exceeds by 0.6s |
| **TTFB (field p75)** | **≤ 0.8s** | **1.5s** | **❌ Only 45% of requests meet target** |
| INP (field p75) | ≤ 200ms | 69ms | ✅ |
| CLS (field p75 / lab) | < 0.1 | 0.04 / 0.006 / 0.002 | ✅ |
| Performance score (mobile / desktop lab) | ≥95 / ≥90 | 95 / 100 | ✅ |
| Above-the-fold critical CSS | ≤ 25KB | 42.1KB (4 blocking files) | Inline critical CSS, rest async |
| Build time (**local**) | ≤ 120s | 62.97s | ✅ |
| Build time (**CI**) | ≤ 180s | **135–136s** | ✅ (margin 44s, not the draft's "62.97s passed")|
| **First-visit precache (SW install fetch size)** | **≤ 6MB** | **25.2MB** (478 entries, including 414 HTML / 23.8MB) | Strategy changed to NetworkFirst for HTML + cache only offline shell |
| Pre-cache entry count | ≤ 80 | 478 | Same as above |

### 2.1 Formal definition of A6 (revised on 2026-10-30 · D-0051)

The A6 original "single-page JS ≤100KB" is kept as the **target line**; the "15KB" before G4 is voided — it was set under a scope that omitted vendor.

**Measurement scope (must be consistent, or the numbers are meaningless)**
1. Unit: post-gzip bytes, measured directly on build artifacts
2. Scope: starting from `<script src>` in the HTML, **recursively follow static `import`**; dynamic `import()` is lazy-loaded and not counted
3. Excludes: external CDN links (mermaid 3.3MB listed separately in R-23), the Service Worker precache manifest

**Two-tier budget**

| Type | Gate (CI must go red) | Target (before G5) | Current p95 | state |
|---|---|---|---|---|
| article | **40KB** | 100KB | **38.5KB** | ✅ Pass (1.5KB headroom)|
| list | **28KB** | 100KB | **24.5KB** | ✅ Pass (3.5KB / 12.5% headroom)|
| page | **30KB** | 100KB | **24.5KB** | ✅ Pass (5.5KB headroom)|

The gate is set at "current p95 + 25% headroom": its purpose is **regression prevention**. **The budget is a ratchet — downward adjustments only**; on 2026-10-30 it was tightened from 128/122/122 to 40/28/30 in a single day.

> **2026-11-07 (M5-7a / D-0137) R-44 closure**: list p95 dropped **from 27.3KB (0.0KB headroom) to 24.5KB**,
> Largest page `/blog/1/` 28.0 → 25.2KB. The fix was not a budget adjustment but switching `redirect-handler` from the config bucket file
> (`~/config`, which bundles site-wide site copy into a 3.89KB gz chunk) to directly importing `~/config/feature`
> (1.05KB gz) — the client only needs the three values `redirect` / `redirectIncludeClass` / `redirectExcludeClass`.
> All 746 pages scanned, 0 over budget; article 38.2 → 38.5KB is a +0.3KB from the same split (a few article pages pull both
> the bucket file and the feature chunk), still well within 40KB. The gate value stays **unchanged** this round; ratchet tightening (candidate 26KB) is left to the budget workstream.

### 2.2 What the 121.6KB is (measured per package, 2026-10-30)

Used a `manualChunks` probe to break vendor down and measure it package by package (the probe has been rolled back; used only for forensics):

| Package | gz | Who uses it | Lazy-loadable? |
|---|---|---|---|
| `@fancyapps/ui` | **37.9** | Image lightbox | ✅ Load on image click |
| `@vue/*`（core 16.5 + reactivity 8.1 + dom 4.4） | **29.0** | **Waline comments** (the `waline` chunk statically imports it) | ✅ Load comments when entering viewport |
| `marked` | 13.3 | Waline comment rendering | ✅ Same as above |
| swup family | 16.7 | Internal navigation (a11y 9.6 / astro 2.5 / scroll 2.4 / head 1.3 / fade 0.9) | ❌ Required on first screen |
| `webc-site-math` | 4.6 | Formula rendering | ✅ |
| `tocbot` | 4.0 | Directory | ✅ |
| `recaptcha-v3` | 2.3 | Comment anti-spam | ✅ |
| `astro` runtime + entry/component scripts | ~12 | — | ❌ |

**Conclusion**: In the initial 121.6KB, **approximately 90KB belongs to "unnecessary immediate execution for article pages"** — Vue for comment system (29), lightbox (37.9), comment renderer (13.3), formulas (4.6), table of contents (4). This isn't about "how much JS a blog should have," but about **loading timing**.

### 2.3 Compliance path (S3 final items, sorted by KB gain)

~~The table below shows the originally planned four paths~~ — **replaced by actual solutions**:

| # | Action | Results |
|---|---|---|
| ✅ | **Remove `return "vendor"` fallback for `manualChunks`** | 121.6 → **32.1KB** (−89.5), achieved in one step |
| ⏸ | Lazy load Waline/Vue and fancybox | Code is **already** `await import()`, no changes needed |
| ⏸ | Disable `swup accessibility` (−9.6) | Still possible, but unrelated to main cause |
| ⏸ | Load tocbot / math on demand | Same as above |

**Root cause**: `manualChunks` stuffs all `node_modules` into the same `vendor` chunk. Once lazy-load-only packages (fancybox / Vue / marked / recaptcha) land in the same chunk as the first-screen package, Rollup has no choice but to load the whole first-screen block—**the dynamic `import()` is negated by its own chunking strategy**. After removing the fallback and letting Rollup split automatically, the first screen keeps only the few of the 24 chunks it actually needs.

Original text kept for the record:

| # | Action | Estimated −KB | Risks |
|---|---|---|---|
| 1 | Waline component (including Vue/marked) changed to `import()` only when entering the viewport | −42.3 | Comment expansion delayed |
| 2 | fancybox changed to `import()` on first image click | −37.9 | One extra request on first click |
| 3 | Disable `swup accessibility` (this site already has a skip-link) | −9.6 | Screen reader announcement lost on page change |
| 4 | tocbot / webc-site-math on demand | −8.6 | TOC/formulas flash briefly |

> These are **package size caps**; actual gains are measured by `perf-budget.py` after rebuilding with the changes—no passing on estimates.

`perf-budget.py` contains two corresponding tables: `BUDGET` (gate) and `TARGET` (target); gate overage triggers a non-zero exit, while targets only report the gap.

---

## 3. What makes up the article page's 116KB HTML (why it's large)

Breakdown of the extracted `beszel-server-monitoring-guide` (**195.7KB**):

| Constituent | Amount | Description |
|---|---|---|
| Inline `<svg>` | **44** | Icons inlined into HTML (1–3KB each)|
| Inline `<style>` | **2 blocks / 6.0KB** | Critical CSS |
| `<script>` tags | **29** (12 with src, 17 inline) | JSON-LD, configuration, and small script snippets from each component |
| Main content `<p>` | 62 segments | Content itself, incompressible (note: `t.count('<p')` counts `<pre>/<path>/<picture>` together as 155, don't use that caliber)|

**Weight reduction direction (G4 mandatory, not optional)**: switch icons to `<use href="/icons.svg#id">` or build-time sprite; expected savings 30–50KB/page, the **only effective lever** to compress 195.7KB under 100KB.

---

## 4. Data Sources and Known Gaps

- **Artifact Side (Available):** `perf-budget.py` full scan of 411 pages, deterministic, suitable for hard gate
- **Lab Side (Available):** PSI mobile Slow 4G, LCP 2.3s / CLS 0.006 / TBT 20ms (see §1.5)
- **Field Side (Unavailable):** CrUX reports "insufficient traffic" for this page, unable to obtain real user distribution

**Still Needed:**
1. Local PSI connection fails (`www.googleapis.com` TLS handshake error), **cannot automatically retest in G4** → either run Lighthouse in CI (overseas network) or manually paste PSI results
2. Monitor 28-day CrUX after switch to confirm lab data matches field data

> Conclusion: Lab data sufficient for G4 optimization goal (LCP 2.3 → 2.0), **but does not guarantee "real user experience meets standards"**.

---

## 5. How budget becomes gate

```bash
# G4 step in CI (script must first be copied to repo: cp ../blog2.0/scripts/perf-budget.py scripts/)
pnpm exec astro build
python3 scripts/perf-budget.py dist --json perf.json   # Excess or missing references cause failure
node scripts/pagefind.mjs
```

> ⚠️ Script currently resides in `blog2.0/scripts/`, while CI only checks out repo—G4 must be **copied to `zcblog/scripts/`** (or made into git submodule), otherwise path does not exist in CI. Initial draft `../blog2.0/scripts/...` will fail in CI (Red Team G3-round1 I-03).

Three figures (JS / HTML / CSS) are **deterministic artifact properties**, network-independent, suitable for hard gate.
Missing references also count as failure—worse resources, smaller figures, such gates must check both ways.
LCP/CLS/INP relies on real devices and network, only for **observation**, not in hard gate—otherwise CI will fail without clear reason.

---


> **Metric Explanation:** JS figures follow §2.1 metric (static import chain). D-0050 fixes script algorithm, D-0051 redefines budget.

## 6. G4 Optimization List (**by endpoint + field/lab split**)

### 6.0 Field Priority (CrUX failed, only item affecting real users)

| # | Action | Basis |
|---|---|---|
| **0** | **Enable Cloudflare HTML Caching** | Actual response headers: `cf-cache-status: **DYNAMIC**` — **CF not caching HTML**, every request hits GitHub Pages origin (lab 610ms, field p75 1.5s). This is the direct cause of CWV failure |

**Specific Steps (G4 Step 1)**

1. CF → Cache Rules → New: `(http.response.content_type.media_type eq "text/html")` → **Eligible for cache**, Edge TTL 1–4h, Browser TTL as is
2. After deployment, call CF API to purge by URL (or add purge step to `deploy.yml`), avoid serving old HTML
3. Retest `cf-cache-status` should change from `DYNAMIC` to `HIT`, CrUX TTFB should drop within 28-day window

> Effect limit: TTFB 1.5s → ~0.1–0.3s, LCP 3.1s expected to return within 2.5s.
> **This item outweighs 1–12 combined** — the rest are lab dimensions; finishing them may not turn CWV green.

### 6.1 Shared by both ends (lab dimension, pure gain)

| # | Action | Estimated gain | Basis |
|---|---|---|---|
| 1 | **Remove ClientRouter** + refactor 36 hooks | Both ends -86KB JS, -109ms reflow | Unused code 85.6KiB (86.5%)|
| 2 | **Responsive images**: `srcset` + multi-size | Cover single image -309KB; desktop gallery total -480KB | `blog-as-a-product.png` 2829×1600 displayed at 305×171 |
| 3 | **Modern image formats** (PNG→AVIF/WebP) | Desktop -164KB | LH `modern-image-formats` |
| 4 | **Icons to sprite** | Article page HTML -30~50KB | 44 inline SVGs |

### 6.2 Mobile-specific

| # | Action | Estimated gain | Basis |
|---|---|---|---|
| 5 | **Umami counter lazy-load** (idle or scroll to footer) | Critical path **-8.2s** | PSI longest item |
| 6 | **Pagefind on-demand load** (CSS non-blocking, JS injected when search opened) | Per page -48KB, render-blocking -180ms half | pagefind CSS 8.1 + JS 40 |
| 7 | **Font cache 1y immutable** | Repeat visits -47KB | PSI cache lifetimes (currently 4h)|
| 8 | Critical CSS inline, non-critical async | -180ms | 4 blocking files 42.1KB |

### 6.3 Desktop-specific / minor items

| # | Action | Estimated gain | Basis |
|---|---|---|---|
| 9 | Origin TTFB 610ms | Not addressing (GH Pages); G5 evaluate CF Pages | LH `server-response-time` |
| 10 | Remove unused preconnect (pic-api / bootcdn) | Minor | PSI flags Unused |
| 11 | Fix `aria-hidden` focusable elements in navigation | Accessibility + Agentic | PSI Agentic failures |
| 12 | `.loading-intro__rule` non-composited animations | Minor | PSI non-composited animations |

> 1–4 cover both ends; 5–8 only affect mobile (desktop has no render-blocking, TBT already 0); 9–12 are edge cases.
> **Do 1–6 first**, they cover the three biggest items on both ends.

### Retest method (**must follow protocol, otherwise numbers aren't comparable**)

```bash
# Desktop
npx lighthouse@12 https://marxchou.com/ --preset=desktop \
  --only-categories=performance --output=json --output-path=./lh-desktop.json \
  --max-wait-for-load=150000 --quiet \
  --chrome-flags="--headless=new --no-first-run --proxy-server=socks5://127.0.0.1:10808"

# Mobile (same ruler: LH12 + default 4x CPU; note it's ~2x more pessimistic than PSI's 1.2x)
npx lighthouse@12 https://marxchou.com/ \
  --only-categories=performance --output=json --output-path=./lh-mobile.json \
  --max-wait-for-load=150000 --quiet \
  --chrome-flags="--headless=new --no-first-run --proxy-server=socks5://127.0.0.1:10808"
```

Three hard rules:

1. **Must include `--proxy-server`**: direct IP gets rate-limited by CF (measured same page 1.0s → 34.7s → 90s timeout)
2. **Must include `--max-wait-for-load=150000`**: otherwise this site cold start directly `NO_FCP`
3. **PSI only as external reference**: its API returns 429 (anonymous daily quota), pages even `example.com` 'cannot parse' — cannot serve as gate

Criteria priority: **LCP (gate see D-0077 / homepage adjusted to 3.2 after D-0095: mobile 5 pages 3.2/3.8/3.8/3.2/2.8s; targets mobile ≤2.0s, desktop ≤1.0s)** > Performance (95 / 90) > others.

**Measurement location is also part of the spec (D-0077)**: A7 numbers must come from the datacenter line (hostdzire) Lighthouse 12 mobile preset;
Direct local connection to production site causes HTML transfer to halt midway (measured 3 curl runs, 2 timed out at 30s), proxy chain drags each image to 1.4s+,
Neither can serve as baseline.
