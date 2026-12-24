# 04 · System Architecture (G3)

- Gate: G3
- Date: 2026-10-30
- Basis: G2 contract (`02-ia-and-urls.md`, `schema/article.schema.ts`) + v2 content repo field test
- Accompanying docs: `adr/` (7 decisions), `05-threat-model.md`, `06-performance-budget.md`

---

## 1. System boundary

This is a **build-time system**; no server at runtime (V1).

```
Build-time (Node, one-off) Runtime (edge + browser)
─────────────────────────         ────────────────────────────────────────
Markdown + Assets Browser
      ↓ ↓ ① Request
  Astro Build ──→ dist/ ──→ GitHub Pages (origin, Fastly)
      ↑ ↑ ② Origin pull
  External Data Fetch (7) Cloudflare (proxy layer, response headers/cache rules here)
                                     ↓ ③ Response → Service Worker (PWA precache 25.2MB)
```

**Explicitly out of scope**: payment gateway (`workers/paid-gateway`, in unmerged branch), comment backend (Waline hosted elsewhere), search backend (Pagefind is pure static index).

---

## 2. Component diagram

```
                        ┌──────────────────────────┐
                        │ zcblog-content-v2 (content)│ 89 md + assets
                        └────────────┬─────────────┘
                                     │ CI: cp *.md + cp -r assets/*
                                     ▼
┌────────────────────────────────────────────────────────────────────┐
│ zcblog (Astro 7.3.6 / Vite 7 / Native CSS, M1 remove Tailwind) │
│                                                                    │
│ content layer ── zod schema v4 (.strict, 14 fields) │
│        │                                                           │
│ ├── remark chain: gfm / math / directive / custom plugins (src/remark-plugin 12 files)│
│ ├── rehype chain: slug / autolink / katex / callouts / custom 2 (rehype-encrypted, rehype-paid)│
│ └── Render: MarkdownLayout (TOC / Donate / Author Card / Comment Slot) │
│                                                                    │
│ integrations (11): sitemap · sitemapPreviewStylesheet · icon · mdx │
│                · expressive-code · partytown · vtbot · pagefind           │
│                · og-image · redirect · PWA                                │
│                                                                    │
│ External data: talks / douban / friends / bangumi / popular / stats / icons │
└────────────────────────────────┬───────────────────────────────────┘
                                 │ astro build (62.97s / 411 pages)
                                 ▼
                        ┌──────────────────┐
                        │ dist/ │ 90MB total
                        └────────┬─────────┘
                    ┌────────────┼─────────────┐
                    ▼            ▼             ▼
              GitHub Pages Pagefind Index OG Images (generated at build)
```

---

## 3. Build pipeline (field-tested)

| Step | Action | Duration / Result | Failure behavior |
|---|---|---|---|
| 1 | checkout code repo | — | — |
| 2 | checkout content repo (private, PAT) | **89 posts** (85 published + 4 drafts)| build produces 0 posts |
| 3 | `cp *.md`、`cp *.mdx` → `src/content/article/` | Overwrite mode | — |
| 4 | `cp -r assets/*` → `src/assets/` | **Merge semantics**: same-name overwrite, different-name kept → 52 ∪ 165 = **171** | Deleting images in the content repo does not sync the deletion (stale images remain) |
| 5 | `fetch:all` (7 scripts in parallel) | `|| true`, **failures silent** | Pages use stale data from `src/data/*.json` |
| 6 | `astro build` | **62.97s / 411 page(s)** (`feature/paid-reading` + local 8-core + fetch skipped; **CI measured 135–136s**, see 06 §1)| deploy interrupted |
| 7 | pagefind builds index | 414 HTML files → index | search returns empty results |
| 8 | upload artifact → deploy-pages | — | live site unchanged |
| 9 | IndexNow submission | `|| echo` | does not affect deploy |

**Observation**: the `|| true` in step 5 and the fallback in step 9 are the same kind of design—**swallowing failures of optional dependencies**. The cost is that "data silently going stale" goes unnoticed (ADR-0007).

---

## 4. Runtime shape

Pages are pre-rendered HTML; the client loads only 4 kinds of scripts (measured ~100KB gz per page):

| Scripts | Size (gz) | Load scope | Purpose |
|---|---|---|---|
| **ClientRouter** | **98.5KB** | **Every page** | View Transitions + routing (ADR-0003)|
| Waline | 2.2KB entry (lazy-loads 66KB main bundle) | Article page | Comments |
| pagefind | 6 files total **104.7KB** (`-ui.js` 29.1 + `component-ui.js` 38.0 + worker 11.6 + rest) | **Every page** (originally thought only on search page — wrong) | Site search |
| Umami analytics | 1 XHR | Every page (footer view count) | Site stats, **measured 8.2s** (PSI longest critical path item)|
| partytown | ~1KB entry (46KB worker) | Site-wide | Third-party script isolation |
| **Service Worker** | — | Site-wide | **Precache 414 HTML + static assets, manifest 478 entries, total 25.2MB** (HTML 23.8MB) |

> **Key fact**: In 100KB single-page JS, **ClientRouter accounts for 94%**, all others sum to 5.9KB.
> **PWA is another cost not in budget**: `workbox.globPatterns` includes `**/*.html`, SW install pulls 414 HTML; daily cron rebuild means this cache invalidates daily.
> **Search UI is not 'on-demand' either**: `<head>` has a render-blocking `pagefind-component-ui.css` (8.1KB), plus an inline script injecting `pagefind-component-ui.js` (40KB) — **every page pays 48KB for search**, both in PSI critical path (`docs/_data/psi-20261030.md`).

---

## 5. Data flow and source of truth

| Data | Source of truth | How it enters at build time | Replica risk |
|---|---|---|---|
| Articles | `zcblog-content-v2` | CI copy | Local copy stale → R-18 |
| Images | Same `assets/` (**165 files, identical set to production content repo**) | CI copy (**merge**: same-name overwrite, different-name keep) | Same as above |
| Site config | `src/config/*.ts` (code repo) | import | none |
| External data | Upstream APIs | 7 fetch scripts → `src/data/*.json` | **Silent staleness** |
| Comments | Waline backend | Runtime XHR | none |
| Search index | Build artifact | pagefind | none |

---

## 6. Failure modes (by impact)

| Failure | Current behavior | Expected behavior | Owner |
|---|---|---|---|
| Content repo checkout fails | Builds 0 articles, but CI still passes | Assert count = 89, else fail | G4 |
| Image copy fails | Pages show empty images | Assert **pre-copy** `_articles/assets` = 165; post-copy assert 6 code-repo assets still present; union = 171 | G4 |
| Fetch script fails | `|| true` swallows error, uses stale JSON | Warn + data freshness assertion (`fetchedAt`) | G4（ADR-0007） |
| **Fetch vs build race** | First 6 scripts `&` run in background, not awaited; `writeFile` non-atomic | Change to `Promise.all` await + temp file + rename | G4 |
| pagefind fails | Search page blank | Post-build assert index files exist | G4 |
| **Schema violation** | **Not reported now** — repo `src/content.config.ts` is old schema (24 fields, no `.strict()`), `features` gets stripped | Move `docs/schema/article.schema.ts` into content.config (14 fields + `.strict()`) | **G4 required** |
| **PWA caches wrong version** | Old HTML may reference hash resources deleted by new deploy → **404** | Keep previous artifacts / purge after deploy; or make SW `NetworkFirst` for HTML | **G4 assessment** |

> On the common claim "hash filename = cache safety": **it only solves half the problem**. New HTML gets new hash resources fine; but **old HTML** (in SW cache) references old hash, while old files are deleted on deploy → 404. So SW HTML precache and "daily rebuild + hash" are **mutually exclusive**, must pick one or change strategy.

---

## 7. Extension points (V1 skip, but architecture must reserve slots)

| Capability | Current slots | Trigger Conditions |
|---|---|---|
| `features[]` rendering | Schema has fields, **template not consuming yet** | G4 required (A13) |
| Paid content | `remark-paid` + gateway (branch) | Before merge need "no body render at build time" solution |
| Images to CDN | 22 relative paths + 59 s3 images | V2 |
| New content type (Project/Gallery) | none | When the 3rd real instance appears |

---

## 8. One-page summary

- **Single-source content + build-time validation + static-only distribution**, no server at runtime
- Build: 63s (local) / 135s (CI) is the current ceiling, and **scales linearly with post count** — beyond ~200 posts, incremental build is required.
- 100KB gz JS per page is the largest performance liability; root cause: ClientRouter accounts for 94% (ADR-0003).
- All "silent failures" are concentrated in build step 5 and content copying; G4 use assertions to turn them into red builds
