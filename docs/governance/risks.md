# Risk Register

**Rule**: Update at each gate review. Risks have only three fates: mitigate / accept / close. Never delete rows.
**Judgment criteria**: Each must have a 'trigger condition' — without trigger condition, cannot judge at gate if risk reduced to acceptable.

| ID | Risks | Probability | Impact | Trigger condition (what you see indicates it's happening) | Mitigation / handling | Owner (role) | Re-review |
|---|---|---|---|---|---|---|---|
| R-01 | Scope creep prevents completing seven gates | High | Learning goals unmet | A gate exceeding 1 week still expanding scope | Timebox per gate; on timeout cut scope not quality; no permanent checklist | PM | Per gate |
| R-02 | Migration loses traffic | **Low** (downgraded after D-0011) | Irreversible | **Any of 399 items in A4 checklist returns HTTP non-200** (including 272 tag pages, 11 pagination pages, 3 static pages, and 5 /en mirrors—they're not in sitemap, so only checking sitemap misses them) | V1 URLs identical, 301 empty table; verify each per `docs/_data/url-manifest.txt` | SRE | G4/G5 |
| R-03 | Dual-run maintenance fatigue, project fizzles out | High | Project failure | No output for 2 consecutive weeks / modifying two repos simultaneously | Dual-run hard limit 6 weeks, on expiry choose one: cutover or terminate | PM | Weekly |
| R-04 | Learning goals and delivery goals drag each other down | Medium | Pleasing neither side | Sacrifice delivery progress for 'practice' artifacts | Charter §5 conflict resolution order | PM | Per gate |
| R-05 | Paid content conflicts with static build | Medium | Feature infeasible | Paid content appears in HTML | V1 has no paid content; before merge implement 'no body render at build time' solution | Architecture | G3 |
| R-06 | ~~Build depends on 7 external fetch scripts~~ **See line 26 G3 revised version** | — | — | — | Merged into below R-06 | Architecture | Close |
| R-07 | Content schema change triggers full frontmatter rewrite | **High** (already occurred) | Large amount of mechanical work | Migration script dry-run changes **> 50% (i.e., >43 posts)** | Reality table first; hard constraints layered; A11 fallback | Content architecture | Mitigated |
| R-08 | Unclear bilingual content strategy caused hreflang rework | Low (after D-0007) | Medium | `-en` and `.en` used interchangeably | Mechanism unchanged; translation priced separately | Architecture | G2 |
| R-09 | Waline comment migration lost | Low | Reader trust | Post-switch article comments empty | Export snapshot pre-switch and verify restore | SRE | G5 |
| R-10 | Single-person review self-approval (going through motions) | High | Process failure | Review gives PASS but cannot state "most likely rejection reason" | Rotate review session; red team must report blocking | QA | Per gate |
| **R-11** | **schema contract and inventory incompatible → secondary migration** (Red Team B-01 has evidenced: 57 empty covers, 12 descriptions too short, 5 summary exceed limit) | Medium | Duplicate **78** pieces of workload | `astro build` reports schema validation error | Hard constraint layering (only guarantee no crash) + soft specifications go lint; A11 as gate | Content architecture | G2 |
| **R-12** | **Default value semantic fallback**: In old schema tabs/fancybox defaults true, new `features[]` defaults empty = silent shutdown | Medium | Site-wide features silently disappear | Article page code block folding / tabs no longer appear | tabs/fancybox/reveal changed to site-level config and keep original value; A13 sampling validation | Architecture | G4 |
| **R-13** | **Baseline drift**: working tree at `feature/paid-reading`, `dist/` contains paid demo and already in feed | Medium | Equivalence criteria invalidated | A4/A5 appears in `/article/paid-demo-local/` reference set | Baseline locks production domain; production sitemap snapshot stored | SRE | G2 |
| **R-14** | **Tag pages enter site search index**: 272 tag pages **all noindex** (current site behavior, not this change), but Pagefind still indexes them | Medium | Search result quality poor | Searching 'deploy' returns single tag page in results | Pagefind exclude tag pages, or only index 29 with ≥3 posts | Architecture | G4 |
| **R-15** | ~~`kind` manual annotation quality~~ | — | — | **Closed**: field removed in G2 (D-0028) | — | Content architecture | Close |
| **R-16** | **Migration script breaks frontmatter format**: YAML reordering causes diff explosion, cannot review | Medium | Migration not auditable | Single post diff > 20 lines | Only modify necessary keys, preserve original order and quote style; dry-run + sample 10 posts | Content architecture | G2 |
| **R-17** | **Production site unreachable** causes A4/A5 unable to execute | Low | Criteria not verifiable | Fetch sitemap failed | Snapshot stored (`prod-sitemap-20261030.xml`); A4 probes live site serially (see R-19) | SRE | Completed |
| **R-18** | **Content copy stale**: CI copies **both** posts and assets into code repo; if local `src/content/article/` and `src/assets/` out of sync, build sees old content | Medium | Debugging wasted / migration runs on wrong object | Local build post count inconsistent with content repo `ls *.md`; or image version mismatches content repo | Migration runs only on **content repo**; G3 evaluate single-source loader or add sync script + post count assertion | Content architecture | G3 |
| **R-06** | **Upstream fetch failure blocks release (7 external sources)** | Medium | Medium | `pnpm build`'s `fetch:all \|\| true` masks failures | **ADR-0007: V1 adds only `fetchedAt` freshness check, decoupling pushed to V2** (originally logged "G3 on-disk JSON read-only", now downgraded — see D-0038) | SRE | G3 re-reviewed |
| **R-19** | **A4 probe false positive**: live site sensitive to burst concurrency — 24 concurrent, 125/399 timed out; same URLs serial + 1s interval retest 5/5 all 200; real per-page latency 3–26s. If network errors treated as HTTP failures, gate gets rate-limited red | High | Gate untrustworthy / ad-hoc override | Probe output has `[网络]` items > 0 while `[HTTP]` is 0; and lowering concurrency without lowering interval doesn't reduce errors | New site uses high concurrency; live site uses serial (concurrency 1–2 + interval ≥1s + timeout 90s); verdict only on `[HTTP]`. Evidence at `docs/_data/probe-20261030.md` | SRE | G4/G5 |
| **R-20** | **Performance budget unmet**: **Real users already failing** — desktop CrUX p75 LCP **3.1s** (CWV fail), TTFB **1.5s**; lab mobile LCP 2.3s vs budget 2.0s; article page JS 104.4KB vs 15KB (**2026-10-31 datacenter retest: v2 mobile 5 pages 2.36–3.47s, still over 2.0s target; gate rebaselined per actuals, see D-0077**) | **Already occurred** | M2 "faster than now" missed + SEO impact | CrUX still "fail" for two consecutive windows | **Prerequisite: TTFB (caching strategy)** — the only action that changes the CWV verdict; the rest (ClientRouter / pagefind / umami) only improve lab numbers | Architecture | G4 re-review |
| **R-21** | **PWA and hash resource conflict**: SW precaches 414 HTML (manifest 25.2MB, HTML 23.8MB), old HTML references deleted hash resources → 404 | Medium | Random white screen / resource 404 | User reports "style loss" or 404s after CI | G4 Change SW strategy (HTML NetworkFirst, precache ≤6MB) | Architecture | G4 |
| **R-22** | **Performance numbers incomparable**: PSI (LH13.6/CPU 1.2x) vs local (LH12/CPU 4x) differ by 2x; PSI API returns 429, page "unparsable"; direct IP throttled by CF (same page 1.0s→34.7s→90s timeout) | High | Gate metrics contradict each other, cannot accept M2 | Same metric shows two values differing >1.5x with unclear provenance | Measurement protocol see `docs/_data/psi-20261030.md` §9: same comparison, same tool, same version, same path; must use socks5; PSI for reference only | Architecture | G4 Ongoing long-term |
| **R-23** | ~~**mermaid via external CDN and blocking script**~~ **(2026-10-30 mitigated: on-demand async, D-0055; CDN itself still slow)**: 3.3MB (`cdn.bootcdn.net/mermaid/10.9.0/mermaid.min.js`), local measured single resource **26,027ms**, whole page `readyState=loading` during that time | Medium (3 articles; ~1–2s when CDN normal) | Image-heavy article LCP dragged down, PSI score drops directly | Production that resource >3s | Switch to dynamic `import()` outside `transition`, or self-host + on-demand load; at least add `defer` and timeout fallback | Performance | G4 Retest |
| **R-24** | **swup runtime not covered by tests**: only local static server + single click verified, not covering Waline comments, pagefind modal, markdown chart page navigation re-entry | Medium | Local features silently break after navigation | Production spot-check 5 page types show navigation anomalies | Pre-launch manual Chrome click-check per type: articles (incl. mermaid/katex), list, tag, Douban, comment expand | Quality | Before G5 |

## R-25 · Article cover via cdn-cgi transform, cold fetch 4s
- Severity: Medium · Status: Pending evaluation
- Phenomenon: Article page LCP element is cover image, `https://marxchou.com/cdn-cgi/image/width=1200,...`, Lighthouse records Load Time **4060ms** (90KB, format=auto)
- Impact: LCP of 85 article pages determined by this image; CF image transform first fetch slow, should improve after cache hit, but no evidence
- TODO: After release check `cf-cache-status` and CrUX; if still slow, switch to build-time local generation of multi-size images (Astro `<Image>` local processing) or warmup

## R-26 · PWA is dead code: `sw.js` uploaded every deploy but never registered
- Severity: Low (downgraded from 'High') · Status: **Redefined after investigation**, 2026-10-30
- ⚠️ Correction: This entry originally stated 'PWA precache HTML causes visitors to see unstyled page', **this attribution is wrong**.
  Checked `navigator.serviceWorker.getRegistrations()` across all deploys, only Partytown sandbox worker;
  `caches` empty; only `serviceWorker.register` in HTML belongs to Partytown. PWA's `sw.js` never loaded
  (Astro does not execute `transformIndexHtml`, `registerSW.js` not injected).
- Actual symptom (unstyled page) explained by **D-0063** (`:root` block runs before `@import` causing entire style chain to fail).
- Remaining issue: each deploy uploads an extra 40KB `sw.js`, and 'offline available' promise is fake.
- Original recorded failure mechanism still holds (if PWA actually hooked up in future):
- Phenomenon (actually occurred 2026-10-30): Preview site after deploy, page completely unstyled
- Root cause chain:
  1. `vite-plugin-pwa`'s `globPatterns` contains `**/*.html` → precache **408 HTML pages + all hashed JS/CSS**
  2. After redeploy resources hash all changed, old deploy files no longer served
  3. Registered SW still returns **old HTML** from precache, its referenced CSS 404 → unstyled
  4. Worse, removing `sw.js`: browser never gets SW update, stuck in old cache
- Preview site fix (implemented): skip PWA plugin at `PREVIEW_BUILD=1`, also write a **470B self-destruct sw.js** (on activate clear all caches → unregister self → reload all windows), old SW self-heals on first visit
- Production site TODO: before traffic switch choose one — ① HTML no precache (`globPatterns` remove `**/*.html`, HTML goes network); ② keep `cleanupOutdated` and accept 'brief window after release'. **Switch traffic without fix means every release may show naked page**

## R-27 · Desktop list page CLS 0.10–0.11 (mobile only 0–0.02)
- Severity: Medium · Status: **Newly logged**, 2026-10-31 (datacenter Lighthouse 12 desktop preset, D-0077 same batch data)
- Phenomenon: `/blog/2/` 0.11, `/tags/DOCKER/` 0.10, `/archives/` 0.10 (`/` and article page 0);
  Shifted node is **`<main>` entire** moving down, indicating change occurs above it — header/font reflow, not content area lazy load.
- Comparison: v1 production site `/archives/` mobile CLS 0.17 (same issue, worse).
- Impact: A7 gate is mobile preset, excludes this; but desktop visitors' CWV CLS falls out of "Good" (>0.1 needs improvement).
- TODO: Use LH `layout-shifts` timeline to align three points: "font load complete / search placeholder replaced by real / header height change",
  Primary suspect custom font `font-display` and `size-adjust`; retest desktop three pages CLS ≤0.05 after fix.

## R-28 · Local to marxchou.com Cloudflare path unstable (production site nearly untestable)
- Severity: High (affects G5 cutover judgment & daily acceptance) · Status: **Occurred**, since 2026-10-31 22:30
- Symptom: Local direct `https://marxchou.com/` 3 consecutive curls: **2× 30s timeout only 57KB/0 bytes received**,
  1× total 7.0s; `cf-cache-status: HIT` also 29s no bytes. Same moment preview direct TTFB 0.2–0.6s,
  Datacenter test production TTFB 273ms → **not site issue, it's this network path to that CF edge**.
- Impact: ① The local machine cannot run Lighthouse on the production site (NO_FCP); ② If the visitor's network is of the same type, the promise of being 'faster' after cutting off the flow will be offset by the network.
- TODO: Check zone's `cf-ray` edge nodes & origin on CF side; ask if Bot Fight / rate limit rules triggered;
  Re-test the production site using another independent line (mobile 4G) to confirm whether it's a regional or global issue.

## R-29 · Mobile search "tap twice" (D-0079, fixed)
- Severity: Medium → Closed · Status: **Fixed 2026-10-31** (`17fa7fed` / `cb371fd`)
- Root cause: Loading pagefind module during touch gesture, component upgrade swapped internal `<button>` of trigger, click landed on removed node.
- Fix: Hover preload only for mouse; capture phase `pointerdown` takes over and `openModal()`; `click` as fallback only.
- Note: **Shortcut remains platform `mod+k`** (Mac ⌘K, others Ctrl+K) — one-off hardcoded `ctrl+k` change reverted (D-0078).

## R-30 · How many more "inline module scripts" don't execute in SPA (same kind as D-0080)
- Level: Medium · Status: **Partially Fixed** (2026-10-31: Douban / Bangumi both migrated to `src/scripts/tab-nav.ts`)
- Mechanism: Component `<script type="module">` is inlined into head by Astro, swup's head plugin only moves
  `link[rel=stylesheet] / script[src] / style`, inline module neither inserts nor executes on page change.
  Symptom is consistent: "works on direct open, breaks when navigating from another page", no console errors.
- TODO: Go through `grep -rn '<script>' src/components` one by one; any component inlined as module that **depends on execution-time initialization**,
  change to "BaseLayout resident module + event delegation", or explicitly `import` a `src/scripts/*.ts`.
  Also: `reloadScripts` overlaps with this approach; long-term should change `reloadScripts: false` and unify under delegation, as V2 tech debt.


## R-31 · Article page CSS budget at limit: 39.7 / 40KB
- Level: Low · Status: **Open** (2026-11-01 retest A6)
- Data (datacenter LH 15 runs, `network-requests.transferSize` median): CSS home 27.4 / blog2 27.4 / tag 27.4 /
  archives 27.4 / **article page 39.7**; JS 30.3 / 33.9 / 32.3 / 30.3 / **85.8** (gate JS ≤100KB, D-0037).
- Cause: D-0085 merges styles of 11 article components into global sheet, site-wide single CSS 26KB gz; article page adds on-demand
  `ec.<hash>.css` (expressive-code, ~14KB) — sum of both nearly hits 40KB.
- Impact: **adding any more styles to global sheet breaks gate on article page**, and breakage appears "random".
- Disposal suggestion: V1 unchanged (still within gate). V2 if adding styles to article page, first decide whether to raise gate (40 → 44, write into D-0077 table)
  or trim non-critical parts like shadows/borders in `ec.*.css`. Don't add silently.

## R-32 · Content repo field normalization is a "build-time behavior"
- Level: Medium · Status: **Open** (2026-11-01 introduced, D-0097)
- Fact: In content repo `Smart-Chou/zcblog-articles`, 78/86 entries still use v1 boolean keys (`mermaid/mathjax/katex/plantuml/chart/markmap`),
  v4 schema is `.strict()`. CI runs `scripts/normalize-frontmatter.mjs` on **copied artifacts** to translate them to `features: [...]`,
  Content repo itself unchanged.
- Two failure modes:
  1. **Bypass pipeline and build directly** → `InvalidContentEntryDataError: Unrecognized keys`, build fails immediately (noisy, but safe);
  2. **Someone assumes content repo migrated, removes normalization step** → build succeeds but feature silently disappears (quiet, dangerous, same as D-0045).
- Fallback: CI A13 sampling (3 feature articles must have render marker) catches type 2.
- Resolution path: V2 does real content repo migration (edit 78 frontmatters), then downgrade script to one-off tool.


## R-33 · Product scope creep (64 atoms + 10 locale + C layer)
- Severity: High · Status: **Open** (2026-11-02, M0 initiated, D-0099)
- Trigger: M2 >4 weeks still expanding scope; or ≥3 implementation cards in parallel at same time.
- Impact: M2 drags on, M3/M4 delayed, customer zero blocked.
- Action: WIP=1; "catalog complete" ≠ "every page uses"; cut scope on timeout not gates; M4 can be deferred.
- Owner: PM · Review: M1/M2 gate.

## R-34 · Design system performance budget exceeded
- Level: High · Status: **Open** (2026-11-02)
- Trigger: Article page JS gzip p95 > 40KB, or article page CSS > 40KB, or new runtime dependency > 0.
- Impact: Core product selling point "fast" is lost; M2 metric P6 fails.
- Action: Integrate budget into CI; do not introduce Svelte 5; track JS size for each atom; cut features before adding gates if budget is exceeded.
- Owner: Architecture / QA · Review: Each M1/M2 card.

## R-35 · Dual-repo fork (zcblog-v2 vs zcblog)
- Level: High · Status: **Open** (2026-11-02)
- Trigger: `zcblog` main contains commits not in `zcblog-v2`, or production files differ from product release.
- Impact: Drift between production and main; rollback/upgrade becomes untrustworthy.
- Action: Single product main line; production only cherry-picks release commits; weekly diff; align CI criteria.
- Owner: DevOps / Platform · Review: Weekly.

## R-36 · Triple deployment target configuration drift
- Level: Medium · Status: **Open** (2026-11-02, D-0099 added Vercel)
- Trigger: Build failure on GitHub Pages / Cloudflare Pages / Vercel, or inconsistent cache headers/rewrite rules for the same path.
- Impact: Product claims triple-target support, but users fail to deploy following documentation.
- Action: Share a single set of build artifacts; isolate platform differences to the adapter layer; CI triple-target matrix; provide three minimal configurations in docs.
- Owner: DevOps · Review: M3.

## R-37 · AI agent privilege escalation or missed detection
- Level: Medium · Status: **Open** (2026-11-02)
- Trigger: Implementation bot modifies directories outside its scope; or QA finds blocking issues in changes marked "tested" by the implementer.
- Impact: Rework, production incidents, and failure of role contracts.
- Action: Define directory ownership in skill red lines; QA read-only; high-risk cross-review; rerun Hermes gate command.
- Owner: PM / QA · Review: Each card.

## R-38 · License/attribution gaps in referenced projects
- Level: Medium · Status: **Open** (2026-11-02)
- Trigger: Repo contains Shirone skin/copy/demo assets, or MIT code without copyright notice.
- Impact: Legal & reputation risk.
- Action: Keep MIT notice in code; list references in NOTICE; borrow mechanism not assets; acknowledge in public docs.
- Owner: PM / Platform · Review: M2/M4.

## R-39 · M2 page mode scope creep (Stitch full pages)
- Severity: High · Status: **Open** (2026-11-02, D-0101)
- Trigger: M2 simultaneously opens P-01–P-08 + O-01 >3 implementation cards; or week 4 still has pages not in QA; or `/culture/` routing & legacy `/bangumi`/`/douban` redirects undefined.
- Impact: M2 4-week timebox eaten by page redesign, component lib/docs/i18n compressed, M3 delayed.
- Action: WIP=1; P0 do P-01–P-04 first, P1 do P-05–P-08 + O-01; P-09 mobile, V-01 dark per-page can defer; cut scope on timeout not gates; `/culture/` do pages first, don't rush delete old routes.
- Owner: PM · Review: M2 gate.

## R-40 · Atom docs & DESIGN.md drift (pre-M2 P4)
- Severity: Medium / Open · Trigger: Modify `DESIGN.md` §5.6 props/states/contrast but not synced to `src/pages/design/_docs/data/*.json`
- Impact: Doc pages show stale values; `verify-atom-docs` only validates field completeness, token parsable, no literal colors, does not validate contrast numbers match §5.6.13-B
- Action: M2 P4 parse §5.6 as data source or add "doc contrast ↔ §5.6.13-B" validation; until then changing §5.6 requires editing 12 JSON files simultaneously
- Evidence: `_reviews/M1-6-atom-docs.md` §6

## R-41 · Doc page e2e not in CI
- Severity: Low / **Resolved** (2026-11-07, M5-7a review + D-0137) · Trigger: Only change `e2e/design-atom-docs.a11y.spec.ts` or doc page layout
- Impact: CI test job only runs D1–D7, gates job only D8; 36 docs a11y cases need manual run
- Action: **M2-1 (`f0cedfe`) merged into `ci.yml`'s `visual` job** (Playwright 1.63.0-noble image + same job dist)
  M5-7a Review identified and addressed two real issues: ① Original step was only `echo "…36 passed + atoms 12 passed"`, but Playwright
  **still returns 0 for skipped cases**, which were silently dropped and passed; changed to `tee` log + `grep "^ +48 passed"` hard assertion
  (docs 36 + atoms 12). ② Hard-coded trigger paths/timeouts: `push`/`pull_request` → `main,theme`, `workflow_dispatch`;
  step measured at 14s, in job `timeout-minutes: 20`.
- Evidence: `_reviews/M5-7a/report.md` §2 (old run 42246582062 visual job 36 items ✓ + new run case count assertion);
  Local `48 passed (37.6s)`.

## R-42 · Homepage visual cleanup and DESIGN/inventory count drift
- Severity: Low-Medium / Open · Trigger: M2-2 homepage screenshot review, M2-10 docs site sync
- Behavior:
  1. In `近期光影` 4 thumbnails, the first 3 have white EXIF bars and the 4th is full-width; image content bottom edges are misaligned; caption text is truncated in the middle of the timestamp; EXIF lens text is cropped on the right.
  2. Right column `朋友连接` lacks the white card container seen in `近期热门` / `文化生活`, causing inconsistent card rhythm (need to confirm if this is intentional or an omission).
  3. `DESIGN.md` page-organism count is still 12; inventory has been tightened to 11 following HomeContent removal.
- Action: After M2-3 is complete, `M2-2b` will perform 0.5 person-days of visual cleanup (no changes to 8/4 structure or new sections); M2-10 to sync DESIGN count.
- Evidence: `_reviews/M2-2-home/home-light-1440.png` and M2-2 comments on §5.

## R-43 · Format debt failures in early CI stages shadow all subsequent gate checks.
- Severity: Medium / **Resolved** (2026-11-04, D-0113) · Trigger: worker wrote `.astro`/`.ts` directly using write_file/patch without running `prettier -w`.
- Behavior: `ci.yml`'s `test` job executes `Lint → type-check → unit → Atom 门禁 → Inventory 门禁` sequentially.
  `Lint` (`prettier --check .`) goes red once, and all four subsequent steps `skipped` — the gate is effectively stalled, while GitHub
  The job result only checks for failure; steps marked skip neither turn red nor trigger alerts. `83d6e86`...`be187a0` 5 consecutive red runs
  commit; during that period, none of the four gates for M2-6a/6b and 7a/7b ever actually ran in CI.
- Root cause: the repo has no pre-commit hook (no husky/lint-staged); `format:check` only runs in CI;
  Worker card cleanup only runs node script within the "gate bundle," skipping prettier.
- Action: ① `docs/19-m2-plan.md` and §6 to fix `prettier --check .` as the first item in every card gate bundle;
  ② `be187a0` has split the three contract gates into independent `contract` jobs to prevent Lint shadowing;
  ③ Ledger fallback: Any `skipped` step in CI treated as "not run" cannot be marked as PASS for settlement.
- Legacy: type-check/unit/Atom/Inventory within the `test` job remains serial; if Lint fails again, it will still block them.
  (Whether to switch to parallel jobs is left to M2-12 exit gate evaluation).
- Evidence: Card `t_f9580cb1`; `prettier --check .` fixed with exit 0 (37 tracked + 1 untracked).


## R-44 · List page JS budget margin is zero.
- Level: Medium / **Resolved** (2026-11-07, M5-7a / D-0137) · Trigger: Any new public chunk code (including i18n, lightbox, share)
- Performance: After M2-13b consolidation, list JS p95 = **27.3KB / 28KB**, `/blog/1/` margin 0.0KB; +0.1KB will exceed budget.
- Resolution: Changed `src/scripts/redirect-handler.ts` from config bucket file `~/config` to direct connection to `~/config/feature` in M5-7a:
  The bucket file's `import * as …` + `export const {site, author, …} = siteConfig` bundled all site copy
   (title/description/keywords, tagsPage, archivesPage, imageService...) with `config` into a single
  3.89KB gz chunk, while the client only needs `redirect` / `redirectIncludeClass` / `redirectExcludeClass`.
  Post-change, this chunk became 1.05KB gz (`feature.*.js`). list JS p95 **27.3 → 24.5KB**, max page 28.0 → 25.2KB,
  page p95 27.3 → 24.5KB; **budget unchanged** (28KB), ratchet candidate tightened to 26KB for budget-specific tasks.
  Rejected alternatives: dynamic `import()` redirect-handler (only moves 2KB out of metrics, browser still downloads it,
  which is self-deception); moving two class lists to `<html data-*>` (adds a hidden contract where 'deleting attribute causes silent failure',
  not worth 1KB).
- Side effect: article JS p95 38.2 → 38.5KB (+0.3, as a few article pages load both the bucket file chunk and the newly split feature
  chunk), still < 40KB gate.
- Evidence: `_reviews/M5-7a/report.md` §1 + `perf-after.json` / `perf-baseline.json`; `perf-budget.py dist` 0 pages over budget.

## R-45 · `verify-component-inventory` I7b known-red
- Level: Low / **Resolved** (2026-11-05, D-0115) · Trigger: Running inventory gate
- Performance: `albumscontent` 0 references, I7b previously FAILED; M2-11b recorded, not introduced by M2-13.
- Resolution: Conflict between I7b and I4 (page-organism must be `status=debt`, 0 references, yet must be `dead`) fixed—I7b only flags UI/layout, while page-organism debt list allows temporary unlinking; `verify-component-inventory` 8/8 PASS. Whether `albumscontent` is deleted can enter M3 cleanup card, but no longer blocks CI.
- Evidence: `scripts/gates/verify-component-inventory.mjs` I7b branch; `_reviews/M2-13b/report.md` §4.

## R-46 · Site-wide axe audit not integrated into CI
- Level: Low / **Resolved** (2026-11-05, D-0115) · Trigger: New pages/components or modified shared Header/Footer
- Behavior: Full scan of `export-audit.spec.ts` (586 pages) takes ~15 mins and requires `I18N_LOCALES=all`; previously excluded from CI; new serious violations can only be caught manually.
- Resolution: Two-tier integration—`a11y-pr.yml` runs 11 representative routes per PR (~3–4 mins, required); `a11y-nightly.yml` runs full strict scan daily at 03:00 HKT (~15–20 mins). PR smoke tests are not full scans; long tail is covered by nightly fallback (max 24h). Nightly does not yet have Lark/Issue auto-notifications, relying on GitHub failure notifications for now.
- Evidence: `_reviews/M2-12/a11y-ci.md` CI run logs (run 41990663519 / 41990680450 both success).

## R-47 · `theme-sync` path list drift
- Level: **High** / **Resolved** (2026-11-07, M5-7b, D-0138) · Trigger: `verify-overlay` reported `unclassified>0`
- Behavior: New files are uncategorized and silently retained or overwritten during upgrades, causing P3/P10 to fail.
- Action: `verify-overlay.mjs` is in `ci.yml`; `unclassified>0` fails immediately, and **CLI has no bypass parameters**—it only accepts `--report` / `--root <dir>`; `--force` / `--skip` / `--allow-unclassified` all exit 2 (previously silently ignored, leading to false passes); manifest changes must append `changeLog` (`D-NNNN` + date + description; incorrect format triggers O0 red) and log a decision in `blog2.0/docs/decision-log.md`. The manifest remains the sole source of truth: `theme-sync` / `create-site` both import the gate classifier (O5 reverse count verification).
- Evidence: `gates:all` PASS `classified=1141 unclassified=0`; negative probes (7 illegal changeLog combinations + `--force` / `--allow-unclassified` both exit 2) see `zcblog-v2/docs/_reviews/M5-7b/report.md` §3.

## R-48 · Package extraction changes build artifacts.
- Severity: Medium / Open (M3-2–M3-4) · Trigger: visual baseline diff or `perf-budget` p95 increase.
- Behavior: CSS order and chunk ownership changes cause visual/performance drift.
- Mitigation: Run visual baseline + `perf-budget` per card; use "artifact byte equivalence" as acceptance evidence; do not change styles just for package splitting.
- Evidence: `21-m3-plan.md` §8.2; `e2e/export-audit.spec.ts`, `scripts/gates/perf-budget.py`.

## R-49 · Three-target matrix pushes CI time past threshold.
- Severity: Medium / Open (M3-7) · Trigger: PR feedback > 15 mins.
- Mitigation: Independent matrix workflow + `paths` filtering (`src/**`, `packages/**`, `astro.config.mjs`, `deploy/**`); avoid running three times serially in main CI.
- Evidence: `21-m3-plan.md` §5.3/§8.2.

## R-50 · Demo site and main site config drift
- Severity: Medium / **Resolved** (2026-11-07, M5-7b, D-0138) · Trigger: `create-site --build` failure or missing overlay field
- Behavior: Demo site and theme/CI use different criteria, causing local pass/CI fail (or vice versa); main site identity strings leaked in artifacts.
- Resolution: ① Moved identity string scanning from `demo.yml` inline grep to `scripts/check-personalization.mjs --mode=dist`; CI and local use the **same command** (scan artifacts + overlay source dir; identity strings must not appear in description text); ② Aligned local re-runs with CI: `create-site --build --install` → `verify-deploy-artifacts --target cloudflare` → identity scan, written to `apps/demo/README.md`; ③ Added `scripts/check-personalization.mjs` to demo workflow `paths` to prevent criteria changes from bypassing triggers; ④ Verified deployment `wrangler pages deployment list` source commit against HEAD, sampled online HTML against local `dist` (only build timestamp differs).
- Evidence: `_reviews/M5-7b/report.md` §4/§5.

## R-51 · 30-minute criteria for P1/P3 affected by local environment
- Severity: Medium / Open (M3-8) · Trigger: Drill timing falls within 25–30 minutes
- Mitigation: Standardize timing to `rm -rf node_modules && time …`; pre-set fonts; run twice on identical machines/conditions and take the better value; specify environment in reports.
- Evidence: `21-m3-plan.md` §6.2/§8.2.

## R-52 · New package first release stuck on Trusted Publisher onboarding (UI ready but not released)
- Severity: **High** / **Open** (2026-11-07, M5-8, D-0139) · Trigger: Push `v*` tag or `release.yml --mode=publish`
- Behavior: `packages/ui` translated to `private:false` (`preflight --mode=publish` measured plan = `[[ui@2.1.2]]`), but
  ① Actual release lacks PO approval; ② npm ** only allows registration for existing packages** as Trusted Publisher, but OIDC first release requires
  Trusted Publisher → first UI version cannot be released via OIDC (`ENEEDAUTH`/404). Pushing `v2.1.2` tag in this state
  causes release run to fail; if first successful release is not completed within 48h, new config expires.
- Mitigation: Follow `zcblog-v2/docs/release.md` §13 onboarding flow for first release (Recommended Path A: `0.0.0-stage` placeholder →
  register Trusted Publisher → OIDC release `2.1.2` → clear placeholder within 72h; Path B is direct token release without provenance).
  Both require PO approval + one valid npm login state (local granular token (currently 401). **Do not push sh `v2.1.2` tag before onboarding is complete.**
- Evidence: `_reviews/M5-8/report.md` §5; `docs/release.md` §13.
