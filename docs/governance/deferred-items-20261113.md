# Deferred Items Log (2026-11-13)

PO clarified: **these are logged only, no changes made**, pending future decision.

This file is the single entry point; read the status and prerequisites here before modifying any item.

## Index

| Numbering | Item | Priority | Prerequisites |
| --- | --- | --- | --- |
| ~~H-01~~ | **✅ Done**: All 6 secrets written and verified in CI. | — | none |
| ~~H-02~~ | **✅ Fixed & verified**: canonical / og:url / robots / sitemap all point to zcblog-v2.pages.dev. | — | none |
| ~~H-03~~ | **✅ Done (2026-11-18)**: `0.0.0-stage` deleted; direct query returns 404. | — | none |
| H-04 | ui Trusted Publisher registration | Low | Awaiting real release window (48h deadlock) |
| H-05 | Article updates do not auto-sync to pages.dev | Low | Requires PATs covering both repos (**PO 2026-11-18: ignore for now**) |
| ~~H-06~~ | **✅ Done**: Freshness report integrated into CI (step 18, `if: always()`). | — | none |
| ~~H-07~~ | **✅ Done**: `docs/pitfalls.md` 238 lines / 25 items / 8 chapters. | — | Pending PO acceptance |
| ~~H-08~~ | **✅ Done**: `zcblog-v2/AGENTS.md` 48 lines, four-part structure. | — | Pending PO acceptance |
| ~~H-09~~ | ~~Node unit tests only 4~~ **Void: actually 163 cases, all green** | — | Initial Version Conclusion Error |
| ~~H-10~~ | **✅ Completed**: A2b gate integrated into CI (step 4, before normalize) | — | none |
| H-11 | Page-level visual baseline drift on local/CI dual-track (discovered 2026-11-18) | Low | Non-blocking (CI green) |
| ~~H-12~~ | **Closed**: Multi-provider comments (Twikoo deployed, Giscus unsupported, D-0197) | — | none |
| ~~H-13~~ | **Closed**: 55 of 56 e2e specs in CI (tested 2026-12-22, dev `6dce796`, 1548 of 1562 cases in CI; 1 not connected, 14 unprotected); H-13 main work (three specs into deploy + pages-music empty state isolation) merged into main `9c61096`/`be83b31`, item #97 completed; remaining 12 specs wired by D-0281–D-0284, `pages-comments` depends on real Waline not in CI | Low | none |
| H-14 | Full review of 135 findings governance backlog (P0 ticket opened, P1–P3 pending triage) | High | See `_reviews/full-review-2026-12-07*.md` |
- ~~H-15~~ | **Closed (2026-12-21)**: Root cause identified as shared shell `Notice.astro` announcement bar race condition after first paint (not spec isolation/font/third-party); fix card `h15-notice-pre-paint` merged into main `29f7fd4` via PR #59 (fix commit `352e74a` / original commit `0a7f846`), CLS long run 120 all green, Linux container visual zero change | — | none |

**Suggested order**: ~~H-03~~ (deleted) → ~~H-02~~ (fixed) → H-04 / H-05 (both deferred).

**2026-11-18 Update**: H-02 verified fixed (production site canonical/og:url/robots/sitemap all point to new site); H-03 deleted `0.0.0-stage` (version table only 2.1.2 left, direct query 404); H-04 confirmed no pending changeset; H-05 PO decided "ignore for now", manual `gh workflow run deploy.yml -R Smart-Chou/zcblog-v2` on article update.

**Integrated into CI (2026-11-14)**: A2b gate at step 4 (before normalize), freshness report at step 18 (`if: always()`). run `43565061942` four workflows all success.

**Completed**: H-07 (pitfalls.md), H-08 (AGENTS.md); ~~H-09~~ invalidated (initial version conclusion error).

---

## H-01 · ~~missing 6 build secrets~~ → **Completed (2026-11-14)**

**Status**: **Completed**. All 6 secrets written, CI verified effective (run `43563022186` success).

**Written 6**: `BLINKO_API_TOKEN`, `UMAMI_USERNAME`, `UMAMI_PASSWORD`, `DOUBAN_USER_ID`, `ENCRYPTION_PASSWORD` (independent random 40 chars), `FOREVERBLOG_RSS_URL` (default source, verified 200).

**Key correction**: Originally thought "missing 6 secrets + need to change deploy.yml". Actually `deploy.yml` env **already fully written** (14 variables), only secret values empty. So only need to write secrets, no workflow changes. Also note `UMAMI_API_URL` / `UMAMI_WEBSITE_ID` / `UMAMI_SHARE_SLUG` / `BANGUMI_USER_ID` are **plaintext inline** in workflow, no secrets needed.

**Pitfall (my own mistake)**: Used Bitwarden Douban entry **phone login name** (`18538383923`) as Douban UID. Douban RSS requires UID, phone number returns 404. Tested `185383839` (one digit shorter) returns 200 and is user "k." collection. **Login name ≠ UID, don't mix them.**

**Actual effect (CI run `43563022186`, all green):**

| Data sources | Before | After |
| --- | --- | --- |
| talks (Blinko) | ⏭ Skipped | ✅ 10 items |
| bangumi | ⏭ Skipped | ✅ 31 items |
| Site-wide stats (Umami) | ⏭ Skipped | ✅ Views 24961 / Visitors 8924 |
| Friend links articles | ❌ RSS Timeout | ✅ 15 items (same-day data) |

**douban Still Shows May Stale Data — Not a Bug**: UID correct, feed returns 200, but `<item>` has 0 items. Control test `1000001` has 10, `122531719` has 0, confirming **the account simply has no recent public collections**, Douban side normal.

**Original Description (Archived)**: Deferred (Priority Raised, Retest 2026-11-13)

**Fact**: `Smart-Chou/zcblog-v2` Currently Has 4 Secrets:

```
ARTICLES_PAT     2026-10-31
CF_PAGES_TOKEN   2026-11-06
CF_PURGE_TOKEN   2026-11-01
CF_ZONE_ID       2026-11-01
```

Compared to `Smart-Chou/zcblog` (marxchou.com) Extra 6 Items, v2 Lacks:

| secret | Affected Live Sections |
| --- | --- |
| `BLINKO_API_TOKEN` | Flash Thoughts / Memos (`https://memos.marxchou.com`) |
| `UMAMI_USERNAME` | Access stats (`https://umami.marxchou.com`) |
| `UMAMI_PASSWORD` | Same as above |
| `DOUBAN_USER_ID` | Douban books/movies |
| `ENCRYPTION_PASSWORD` | Encrypted posts (currently 0 on site, configured but no effect yet) |
| `FOREVERBLOG_RSS_URL` | Friends circle RSS |

**Actual impact (2026-11-13 retest, overturned initial assessment):**

Initial version said "blocks empty", **this is wrong**. Live homepage memos, Douban, anime blocks **all have real content**, look completely normal.
Truth is more insidious: `src/data/*.json` is git tracked static snapshot, CI fetch silently `exit 0` when vars missing, so live shows **months-old stale data**:

| Data files | Last update | Staleness (as of 11-13) |
| --- | --- | --- |
| `douban.json` | 2026-05-29 | **~5.5 months** |
| `albums.json` | 2026-05-07 | **~6 months** |
| `bangumi.json` | 2026-06-22 | ~4.7 months |
| `friends-articles.json` | 2026-06-22 | ~4.7 months |
| `popular.json` | 2026-10-09 | ~1 month |
| `site-stats.json` | 2026-11-01 | ~12 days |

Six fetch scripts (`fetch-talks` / `fetch-douban` / `fetch-friends` / `fetch-bangumi` / `fetch-popular` / `fetch-site-stats`) **each have 'skip if var unset `exit 0`' guard**, so CI always green, nobody notices.

**Why this isn't 'non-fatal'**: no error, no failure, page not blank—**precisely why nobody notices**. Site keeps running on stale data, a failure mode harder to detect than errors.

**How to fix**: `gh secret set <NAME> -R Smart-Chou/zcblog-v2`. Value only from marxchou repo plaintext or Bitwarden—`gh` cannot read existing secret values.

**Note**: If `ENCRYPTION_PASSWORD` uses same value as marxchou, both sites' encrypted posts become mutually decryptable; if v2 needs different content later, suggest separate value.

---

## H-02 · Duplicate content across two sites, no 301

**Status**: **Verified fixed (2026-11-18 verified)**. Production site `https://zcblog-v2.pages.dev/`'s `<link rel="canonical">`, `<meta property=og:url>`, `<meta name=robots content="index, follow">`, `/sitemap-index.xml`, `/robots.txt`'s `Sitemap:` all point to `zcblog-v2.pages.dev`, no old site `marxchou.com` residue. This is result after `rules/pitfalls.md` §6.1 (`SITE_URL` not passed to Build) fixed, no 301 needed: both sites now independent content entities (marxchou.com code frozen, posts still update), each canonical self-referencing, search engines won't dedupe.

**Facts**:

| | marxchou.com | zcblog-v2.pages.dev |
| --- | --- | --- |
| Articles | 86 posts | 86 posts (same-source content repo) |
| sitemap | 95 URL | 114 URLs (19 extra for 10-language i18n routes) |
| canonical | `https://marxchou.com/` | `https://zcblog-v2.pages.dev/` (2026-11-13 `f08439d0` correction before mistakenly pointed to marxchou.com) |
| `/radio/` | 404 | 200 |

Both Sites Now **Each Canonical Points to Self**, Content Highly Duplicated. Search Engines Will Treat One as Duplicate Content.

**Optional Dispositions** (Pick One, Both Need PO Sign-off):

- **A. Old Site 301 to New Site**: `marxchou.com/article/*` → `zcblog-v2.pages.dev/article/*`. Change in Cloudflare (Redirect Rules or Worker), No DNS Record Changes. Cleanest Benefit, Authority Consolidates to New Site.
- **B. Old site `noindex`**: marxchou.com full site plus `<meta name="robots" content="noindex">`. Gentler than A, but old site's existing rankings will slowly drop.
- **C. Do nothing**: Accept two copies of content coexisting, weights diluting each other. PO has explicitly stated marxchou.com is just "frozen, ignore it", which is actually the current state.

**Why no action today**: PO explicitly "marxchou.com DNS and site remain as-is"; 301/noindex are all externally visible traffic behavior changes.

---

## H-03 · npm `@marxchou/dogeared-ui@0.0.0-stage` unpublish

**Status**: **Completed (2026-11-18)**. User WebAuthn authorization then delete succeeded:
- `npm view @marxchou/dogeared-ui versions` → `["2.1.2"]` (original `["0.0.0-stage","2.1.2"]`)
- Direct query `registry.npmjs.org/@marxchou%2Fdogeared-ui/0.0.0-stage` → **HTTP 404**
- `dist-tags` = `{"latest":"2.1.2"}`, unaffected

**Process pitfalls (worth noting)**: `npm unpublish` writes one-time auth link as `***` on **non-TTY** output (log original `b'***'`, length 3), once misjudged as Hermes echo masking. Correct way is run with `terminal(pty=true)`, link is plaintext. Also: that account is WebAuthn not TOTP, `--otp` not applicable, entry is `npm login --auth-type web`.

**Facts** (2026-11-13 12:2x measured):

```
last-week downloads = 338 (window 11-05 ~ 11-11)
npm policy: packages with >300 downloads in 7 days may not be unpublished
```

Precise window tracking:

| Window | Downloads |
| --- | --- |
| 11-05 ~ 11-11 | 338 |
| 11-06 ~ 11-12 | 338 |
| 11-07 ~ 11-13 | 338 |
| **11-08 ~ 11-14** | **39** |

→ **2026-11-15 onwards can execute successfully**.

**Prerequisite**: PO must be present to complete WebAuthn (npm 2FA is `auth-and-writes`). Agent must not read recovery code / TOTP to auto-complete.

**Command**: `npx npm@11.15.0 unpublish @marxchou/dogeared-ui@0.0.0-stage --force` (needs pty, otherwise auth URL masked to `.../cli/***`).

**Login state**: `npm whoami` → `mifsh`, `~/.npmrc` token valid (re-login 2026-11-13), 11-15 no re-login needed.

**Board**: `t_17326587` (scheduled, `SCHEDULED_UNTIL=2026-11-15T00:00:00+08:00`).

---

## H-04 · ui Trusted Publisher registration

**Status**: Deferred, **waiting for real release window**

**Why not register now**: npm requires new trust config requires first successful publish within 2 days of registration, else expires and **cannot edit**. Currently all three packages `2.1.2`, no pending changeset, no `v2.1.2` tag.

**When to do**: Next time there's an actual version to release, add ui provenance in same publish (fix R6 "ui no provenance").

---

## H-05 · Article updates not auto-synced to pages.dev

**Status**: Deferred (**PO 2026-11-18 decided "record, ignore for now"**)

**Root cause**: `Smart-Chou/zcblog-articles` repo has only one secret `DISPATCH_PAT`, that PAT created 2026-05-30 **only covers `Smart-Chou/zcblog` (old site), no `zcblog-v2` permission**. `notify.yml` zcblog-v2 dispatch already commented (only visible place: `rules/pitfalls.md` §8.1). `zcblog-v2` workflow **has nowhere** referencing `DISPATCH_PAT`.

**Current state acceptable**: Manual run after article update
`gh workflow run deploy.yml -R Smart-Chou/zcblog-v2`, or wait for next `push main` in this repo.

**To automate (not done)**: Create fine-grained PAT granting `Smart-Chou/zcblog` + `Smart-Chou/zcblog-v2` Actions:write, write into `zcblog-articles` `DISPATCH_PAT` secret, then uncomment commented block in `notify.yml`. Credential ops require PO personally, agent won't do.

**Fact**: `DISPATCH_PAT` (created 2026-05-30) only covers `Smart-Chou/zcblog`, dispatch `repository_dispatch` to `zcblog-v2` **measured fail**.

**Current practice**: When article updates need to be deployed to pages.dev, manually run

```bash
gh workflow run deploy.yml -R Smart-Chou/zcblog-v2
```

**`notify.yml` current state**: v2 dispatch commented with reason noted (article repo `73cbffd`). Don't make it "print one failure log per run" — alert fatigue erodes trust in alerts.

**To restore auto-sync**: Issue PAT covering both repos (`repo` + `workflow`), write into article repo `DISPATCH_PAT`, uncomment commented block in `notify.yml`.

---

## H-06 · ~~Build-time data freshness no visibility~~ → **Completed (2026-11-14)**

**Status**: **Code complete, awaiting CI integration** (`zcblog-v2@15ddc5bd`)

**Output**: `scripts/report-data-freshness.mjs` (541 lines, read-only, exit code always 0) + `scripts/lib/fetch-status.mjs` (90 lines) + 6 `fetch-*.mjs` each add ~10 lines reporting.

**Measured output (real run, not example)**:
```
   Tier File Last Updated Age Fetcher This Build
   STALE albums.json 2026-05-07 23:20 git 190.6 days (static) — static/manual maintenance
   STALE douban.json 2026-05-29 22:23 git 168.6 days fetch-douban.mjs ⏭ Skip (DOUBAN_USER_ID not set)
   STALE bangumi.json 2026-06-22 17:14 git 144.8 days fetch-bangumi.mjs ⏭ Skip (BANGUMI_USER_ID not set)
   STALE friends-articles.json 2026-06-22 17:06 git 144.8 days fetch-friends.mjs ❌ Failed (RSS timeout)
   STALE talks.json 2026-06-22 17:28 git 144.8 days fetch-talks.mjs ⏭ Skip (BLINKO_API_TOKEN not set)
   STALE popular.json 2026-10-09 23:10 git 35.6 days fetch-popular.mjs ⏭ Skip (UMAMI_* not configured)
   WARN site-stats.json 2026-11-01 15:20 git 12.9 days fetch-site-stats ⏭ Skip
   OK donators.json 2026-11-11 13:21 git 3.0 days (static)
   Summary: OK 1 · WARN 1 · STALE 8 (4 static/manual)
```

**Core problem it solves**: Not just show stale days, but **separate "skip" from "fail" and write specific reasons**. Previously `console.warn` one line into log then `exit 0`, now summary table shows "skipped due to missing DOUBAN_USER_ID" and "RSS timeout failed" are different — latter is real fault.

**Audit verification**: Exit code always 0 (non-blocking), run `git status src/data/` no changes (read-only), `GITHUB_STEP_SUMMARY` supported, prettier passes, 163 unit tests still all green.

**Not done**: Did not change `deploy.yml`. CI integration is production change, needs PO sign-off.

**Original description (archived)**: Deferred (new 2026-11-13. H-01 root cause facility, fix-at-source item)

**Problem**: H-01 six fetch scripts all `exit 0` when missing vars, CI therefore **always green**. Data rotten 6 months triggers zero alerts — not hypothetical, `albums.json` already stale 6 months, `douban.json` 5.5 months, nobody noticed until manual diff git date.

**Why not just "add secrets and done"**: After adding secrets, same class of faults returns in other forms — upstream API down, field rename, rate limit, RSS 404, **each takes same silent path**. Missing is "data staleness must be visible" itself, not a few variables.

**Suggested approach (not implemented, pending PO decision)**:

1. **Build-time freshness report**: After `fetch:*` runs, stat each `src/data/*.json` last write time, exceed threshold (e.g. 7 days) mark yellow in `$GITHUB_STEP_SUMMARY`. Non-blocking, just show once in every deploy summary.
2. **Extend `fetch:verify` into freshness check**: Now `scripts/verify-data.mjs` only validates structure; add layer "not allowed exceed N days" assertion, block or not PO decides (suggest: warning no block, external sources uncontrollable).
3. **Distinguish "skip" vs "fail"**: Now both `exit 0`. At least make "skipped because no secret configured" write into summary ("⚠ Skip douban: DOUBAN_USER_ID not configured"), turn silent into visible line.

**Dependency**: Independent of H-01 — do H-06 first prevents next silent rot; do H-01 first makes data fresh now but invisible hand stays invisible. Suggest H-06 priority.

**Cost**: ~half day. Modify `scripts/verify-data.mjs` + `package.json` fetch summary, don't touch build main path.

---

## H-07 · ~~Missing `pitfalls.md`~~ → **Completed (2026-11-13)**

**Status**: **Done**, pending PO acceptance

**Output**: `docs/pitfalls.md` — 238 lines, **25 items**, 8 chapters (visual baseline / content contract / Astro build / CI gate / Docker & build env / deploy & domain / macOS-BSD & Git toolchain / services & credentials).

**Audit conclusion (I measured each item, not trusting sub-agent claims)**:
- ✅ **All 19 referenced decision numbers are valid** (`comm -23` compared against 175 real D numbers, with an empty difference set)
- ✅ Spot check matches: D-0167 that "Counting curly braces treats inner `image` `url`/`alt` as frontmatter keys, but only 2 keys are recognized in practice" corresponds exactly to the decision log text
- ✅ All 6 mandatory acceptance items are met (`grep -P` / `.gitignore 注释` / probe false positives / rolldown / `A && B || true` / `SITE_URL`)
- ✅ Title as conclusion, three sections per entry (phenomenon/root cause/solution), with decision number at the end

**Original description (archived)**

**Problem**: `decision-log.md` 2,544 lines bury **61** "root cause / pitfall / lesson / trap" records (`grep -ciE` measured). Sorted by **time**, so:
- To find "what pitfalls were encountered in visual baseline" → requires scrolling 2,544 lines
- To find "why Docker builds failed three times" → scattered across multiple locations
- Same pitfall encountered twice → likely to be repeated

**Versus Shirone**: `rules/pitfalls.md` 696 lines / 60 items, organized by domain 8 chapters, item titles **are conclusions**:

```
### 1.1 cssHash by filename causes SSR/Client Styles Missing
### 1.6 Svelte 5 unused-CSS analysis strips conditional class selectors
### 2.3 iframe color-scheme narrowing forces Chromium dark canvas
```

**Proposed approach**: Create new `blog2.0/docs/pitfalls.md`, divided into chapters by domain (visual baseline / Docker build / content contract / CI gate / Astro build / macOS toolchain / git details), migrating from decision-log. Each entry: **title as conclusion** + phenomenon + root cause + solution.

**Why not duplicate**: decision-log answers "why was it decided this way at the time" (timeline, append-only); pitfalls answers "what should I search for when encountering X" (search layer, refactorable). Two questions, two indexes.

**Known migratable samples** (generated in this session, can be used as the first 6 entries):
1. `grep -P` not supported on macOS BSD grep, `\u` treated as literal
2. `.gitignore` does not support `/* */` comments, causing false matches
3. Probes using raw strings cause false positives (439 file misreports), should use DOM node regex
4. Mounting host `node_modules` in Docker causes rolldown macOS native binary crashes, should use named volumes
5. `A && B || true && C` is left-associative, causing failures in A to be swallowed
6. When changing domains, `SITE_URL` must be passed to build, otherwise canonical/sitemap silently points to old site

---

## H-08 · ~~No `AGENTS.md` in code repo~~ → **Completed (2026-11-13)**

**Status**: **Done**, pending PO acceptance

**Output**: `zcblog-v2/AGENTS.md` — 48 lines, four sections (Summary / Must-follow rules 12 items / Required documents / Validation).

**Audit conclusion (verified line-by-line)**:
- ✅ All 12 ironclad rules include supporting comments (`<!-- D-xxxx -->` or DESIGN section numbers)
- ✅ All commands in Validation **actually exist**: `pnpm lint` (= `format:check`), `gates:all`, `gates:tokens`, `gates:surfaces`, `normalize:content`, `visual:build:pages/states` verified against `package.json`
- ✅ Numerical verification: `gates:tokens` ran **10/10 PASS** (the "10 token contract gate" in text is accurate); `test:unit` ran **14 files / 163 test cases** (accurate)
- ✅ `prettier --check AGENTS.md` passed

**Issues found and fixed during audit (not foreseeable by sub-agents)**: Adding `AGENTS.md` makes it a tracked file once `git add`, which O1 in `verify-overlay.mjs` would flag as "unclassified". Fixed in `site.manifest.json`'s `classes.T.rules` by adding `"AGENTS.md"` (grouped with `README.md` / `CONTRIBUTING.md`). Verification: `classified` 1736 → 1737, unclassified count remains the same 2 items.

**Original description (archived)**

**Problem**: `blog2.0/docs/` contains 37 documents, but they are all **outside the code repo**. Anyone (including AI coding tools) entering the `zcblog-v2` repo sees: no `AGENTS.md`, no `rules/`, and only 7 deployment documents in `docs/`.

**Consequence**: When Claude Code / Codex enters this repo to modify code, they cannot read ironclad rules like "prohibit direct palette imports", "card granularity", or "validation separation". Constraints exist only in human and Hermes memory.

**Comparison with Shirone**: `AGENTS.md`'s 58 lines only handle **indexing + rules**, without touching details, with each rule pointing to a specific rules/docs. Lines 40-58 ("Required documents") explicitly state "Read Y before modifying X".

**Challenges (require PO decision)**: `blog2.0` (governance docs) and `zcblog-v2` (code) are **two separate git repos**. Shirone stores all in one repo. Options:
- **A. Copy core rules into the code repo**, marking both "blog2.0 takes precedence", relying on `sync` scripts for consistency
- **B. Keep only one 60-line `AGENTS.md` in the code repo**, pointing to the absolute path of `~/Documents/hermes-desktop-files/blog2.0/docs/` (works locally, fails for external clones)
- **C. Merge blog2.0/docs into the code repo** (changes repo structure; highest cost but cleanest)

**My preference**: A. Rules in the code repo must be self-contained and cannot depend on external paths.

---

## H-09 · ~~Node unit tests only 4~~ → **Deprecated (initial conclusion was incorrect)**

**Status**: **Withdrawn** (deprecated after re-testing on 2026-11-13)

**Root cause**: Only `**/*.test.mjs` was counted (4 files, all in `packages/*/test/`'s smoke test), **missing vitest tests under `src/`**. The actual unit test system is in `src/**/__tests__/*.test.ts`.

**Actual test (running `vitest run`)**:

```
Test Files  14 passed (14)
     Tests  163 passed (163)
  Duration  2.44s
```

163 test cases vs Shirone's 80 node test — **Your unit test count is actually higher, and all green**. This gap does not exist.

**What still holds**: The 4 `packages/*/test/*.test.mjs` files use `node:test`, which are **separate from `src/`'s vitest** (`pnpm test:unit` only runs vitest; those node:test files are not in vitest's include, and `vitest.config.ts` only matches `src/**`). This is a minor system inconsistency, not a "lack of tests".

**Lesson**: Before counting any "quantity" metrics, confirm the retrieval pattern covers all actual paths. `find -name '*.test.mjs'` looked reasonable but missed the mainstream setup.

---

## H-10 · ~~A2b content contract gate not implemented~~ → **Completed (2026-11-14)**

**Status**: **Code complete, awaiting CI integration** (`zcblog-v2@15ddc5bd`)

**Output**: `scripts/gates/check-content-contract.py` (375 lines) + `gates:content-contract` of `package.json`.

**Actual verification (run by myself, not relying on sub-agent reports)**:

| Case | Expected | Measured |
| --- | --- | --- |
| Current 90 articles | 0 unknown keys | `扫描文章: 90 \| 含未知键: 0` ✅ |
| Extracted allowed keys | 18 schema + 6 normalize | `--show-keys` outputs **18 + 6 = 24**, matches my independent baseline parse one-by-one ✅ |
| Contains `fooBar: 1` | exit 1 | exit=1 ✅ |
| Contains `seriesTitle` (simulate D-0166 same type) | exit 1 | exit=1 ✅ |
| Only `image: {url, alt}` | exit 0 (no false positive) | exit=0 ✅ nested object trap not triggered |
| config missing | exit 2 | exit=2 ✅ |
| empty content directory | **non-zero** (anti-fake-green) | exit=2 ✅ design correct |

**original description (archived)**: deferred (added 2026-11-14. real functional gap, not a doc issue)

**how discovered**: reviewing H-08 (AGENTS.md) when sub-agent reported "D-0167 references missing `scripts/gates/check-content-contract.py`", verified true.

**Verified evidence**:

```
$ ls scripts/gates/check-content-contract.py
does not exist

$ git log --all --diff-filter=A -- 'scripts/gates/check-content-contract.py'
(empty — never committed)

$ grep -nE 'content-contract' .github/workflows/deploy.yml
(none)

$ grep -nE 'check-legacy-keys' .github/workflows/deploy.yml
124:  python3 scripts/gates/check-legacy-keys.py src/content/article

$ grep -cE 'indentation|indent' scripts/gates/check-legacy-keys.py
0
```

**What actually happened**: D-0167 (2026-11-12) records "decided to add `check-content-contract.py`", written as if done. But the real commit that day `45bfdf1e` changed **`check-legacy-keys.py` (A2 gate)**, not A2b.

**Why this is a real gap**:

| | A2 (`check-legacy-keys.py`, existing) | A2b (not implemented) |
| --- | --- | --- |
| Criterion | Hard-coded `LEGACY` known list | Parse allowed keys from `content.config.ts` |
| Questions it can answer | "Are there known legacy fields?" | "Are there **unknown** fields the schema has never seen?" |
| For the D-0166 incident | ❌ Cannot answer | ✅ Can block |

The D-0166 incident was content repo writing `series`/`seriesOrder` — **brand-new keys not in any list**. A2 compares against known list, inherently invisible. So the guard 'content repo adds field, production schema doesn't recognize' **is currently empty**, `deploy.yml` runs A2 not A2b.

**Risk level**: Similar incidents will silently recur. D-0166 failed 4 consecutive days, site content frozen until discovered. Now only relies on 'after discovering issue, add new key to `LEGACY` list' — i.e., **always one step late**.

**Suggested approach** (not implemented, pending PO decision):
1. Write `scripts/gates/check-content-contract.py`: allowed keys = schema declared keys ∪ normalize consumer keys, both parsed from source files (no manual copy); use D-0167's **indent baseline** to extract keys, don't count braces; exit code 0/1/2 tiered.
2. Integrate after `deploy.yml`'s normalize, before dependency installation.
3. Use actual content from `series`/`seriesOrder` as negative test case (should fail).

**Cost**: ~half day (D-0167 already documented implementation details, just follow, including pitfalls).

---

## Fixed, no further action needed (archived for reference).

| Item | Commit / Deploy | Description |
| --- | --- | --- |
| Integrate frontmatter normalization into build | `zcblog-v2@812ebbb3` | Content repo has 73/87 posts in v1 format, v2's `.strict()` schema breaks; script already in repo but not invoked. |
| push main auto-deploy production | `zcblog-v2@4eb64ab4` | Previously `deploy.yml` only manual trigger targeting GitHub Pages |
| canonical / sitemap point to pages.dev | `zcblog-v2@f08439d0` | Add `SITE_URL` at build time; before fix, all 114 live `<loc>` pointed to marxchou.com |
| Format article repo notify.yml | `zcblog-articles@dcdaf3a` | Article repo's yml constrained by marxchou pipeline's `prettier --check .`; edit this file and run prettier. |

---

## H-11 · Page-level visual baseline drifts between local/CI dual-track (discovered 2026-11-18)

**Status**: Logged, **unhandled** (non-blocking, CI green)

**Observation**: Running `e2e/pages.visual.spec.ts --project=chromium-pages` locally on macOS
**18 failed / 24 passed** (`home` / `archives` / `404` × 3 viewports × 2 themes),
But **CI (Linux container `mcr.microsoft.com/playwright:v1.65.0-noble`) same commit is success**.

**Three ruled-out root causes** (all my initial wrong guesses, noted to avoid rework):

1. ~~"Baseline expired"~~ — `git log fd484168..main -- src/components/Article/ src/styles/pages/article.css`
   src/layouts/MarkdownLayout.astro` before N-7 **empty**, no one touched article pages after baseline commit.
   *N-7 (`bf4c0a36`) first to change, yet CI visual still success.*
2. ~~"My N-7 changes broke rendering"~~ — Rebuild with `git checkout` original code, run same spec,
   **Same 6 failed / 36 passed (wrong build method at the time)**; switch to `build-pages-baseline.mjs`
   After **article pages no longer fail either way**, remaining 18 all `home/archives/404`.
3. ~~"Running `chromium-pages` that time was platform mix-up (ran linux project on mac)"~~ — **false**.
   `playwright.config.ts:24` is
   `process.env.PLAYWRIGHT_BASELINE_PLATFORM ?? (process.platform === "linux" ? "linux" : "macos")`，
   on darwin without env **default is `macos`**. So the two runs with/without env
   **Platform identical, results per-snapshot identical** (both 18 failed / 24 passed, snapshot names match).
   Real cause is font rasterization difference between macOS and CI Linux container (see below), **not config error**.

**Two real pitfalls**:

```bash
# Pitfall 1: Running page visuals must use this script to build, **cannot** use pnpm run build:ci.
# build:ci uses real articles (90, changing); visual gate uses fixed 6 fixtures.
node scripts/visual/build-pages-baseline.mjs

# Pitfall 2: Local (darwin) default platform is already macos, explicit env is just defensive coding,
# writing it won't hurt, but **not writing isn't a bug either**. Don't treat this as "must" to troubleshoot platform mixing.
PLAYWRIGHT_BASELINE_PLATFORM=macos \
  ./node_modules/.bin/playwright test e2e/pages.visual.spec.ts --project=chromium-pages
```

**why local still red while CI green**: `scripts/visual/build-pages-baseline.mjs` already pinned
content (fixture) and date (`upDate`), but **macOS font rasterization differs from CI container**.
`pages` project's `maxDiffPixelRatio` is **0.001** (10x stricter than atoms' 0.01,
because page screenshots are large, 1% would miss entire card shifts), mac font AA drift alone exceeds limit.

**impact**: doesn't block delivery (CI is the judge), but **local cannot predict if page-level visual will go red**, 
must push to find out. `design-atoms`'s 72 shots are green locally, so issue only at page level.

**if fixing** (verified by re-test, 2026-11-20 update, see below):

### re-test verification (2026-11-20): plan B infeasible, A is the only correct fix

re-run `node scripts/visual/build-pages-baseline.mjs` + `playwright test e2e/pages.visual.spec.ts
--project=chromium-pages`，复现 **18 failed / 24 passed**，全部是 `home` / `archives` / `404`
(consistent with symptoms at registration). But **actual diff ratio differs from registered estimate by two orders of magnitude**:

| Item | registered estimate | Measured |
|---|---|---|
| diff ratio | "font AA drift", thought slightly over 0.001 | **1% – 17%** (per case: 0.01 / 0.02 / 0.03 / 0.04 / 0.05 / 0.06 / 0.13 / 0.15 / 0.17) |
| required threshold | 0.002–0.003 "relax 2–3x" | **need to relax 30–170x**, effectively disabling the gate |

**root cause is not "font AA" (subpixel noise), but font substitution**:

- page height measured `expected 3270px` vs `actual 3296px`, **diff 26px** — cumulative layout shift of entire page content flow,
  not edge noise. diff image shows "same element appears with upper and lower outlines".
- using `vision_analyze` to view Linux container generated `expected.png`: Chinese and English **both serif**
  (DejaVu Serif + Noto Serif CJK). While site font stack specifies `PingFang SC` / `Microsoft YaHei`
  such sans-serif Chinese fonts — **none installed in CI container**, all fallback to system serif.
- So this isn't "same font different antialiasing", it's **both sides using completely different fonts**, line-height and glyph-width both differ.

**Conclusion**:

- ❌ **plan B void**: relaxing to 0.002–0.003 far from enough (actual diff 1%–17%), need 30x+ to pass,
  that's no longer a gate. Original registration wrote "relax 2–3x" as **estimation error, corrected in place here**.
- ✅ **plan A (adopted)**: page-level visual is **CI-only gate**. Local run only produces 18 reds unrelated to code,
  and would induce the next person to tweak threshold (exactly what I almost did this time).
- ⏸ **plan C**: identical stack to CI, but requires Docker; only worth it when "must predict page-level visual locally".
  Not adopted now, logged as alternative.

**landed (plan A)**: see `docs/_reviews/M5-15/h11-ci-only-visual.md`.
criteria not relaxed — `maxDiffPixelRatio` remains **0.001**, changed "who runs it".

## H-12 · multi-provider comments: closed (registered 2026-11-18, closed 2026-11-20)

**status**: **closed**. Twikoo landed (N-2b, `7c010510`); Giscus **explicitly unsupported**, 
`frame-src` keeps `'self'`. Decision see **D-0197** (PO approved "go with your suggestion" on 2026-11-20).

> closure note: this item produces no code change (`frame-src 'self'` was already status quo). Landing action is to put
> Add "Do not remove" to the comment in `ContentSecurityPolicy.astro` to prevent future maintainers from treating it as an oversight and removing it.

### Important correction: Twikoo is not blocked by this decision

Recorded Twikoo and Giscus side by side as 'both need CSP relaxation', **this is inaccurate**. Twikoo has two integration methods:

| Method | CSP cost | Adopt |
|---|---|---|
| Official CDN `<script src="cdn.jsdelivr.net/...">` | Relax `script-src` (= allow arbitrary third-party JS + require SRI) | ❌ |
| **npm package + `import("twikoo")`** | Scripts are bundled into `'self'` by Vite, `script-src` remains **unchanged**, only adding cloud function domain to `connect-src` | ✅ |

Twikoo has been implemented in `7c010510`: `script-src` identical to pre-change, article JS p95 32.5 KB (gate 40).
So **H-12 now only blocks Giscus**.

### Giscus CSP cost (verified 2026-11-20 via official docs, not stale knowledge)

From `https://giscus.app/` 'Enable giscus' original text: it must inject
`<script src="https://giscus.app/client.js">`, the script **creates an iframe** to host the comment area.
So `frame-src` must be relaxed from current `'self'` to `https://giscus.app`.

**Self-hosting cannot avoid this cost**: check `SELF-HOSTING.md` confirms self-hosting requires building a GitHub App,
deploy a **Next.js application** (not static hosting), while iframe mechanism unchanged — just replace
origin in `frame-src` from `giscus.app` to your own domain. **`frame-src` still must be relaxed.**

**Two non-technical prerequisites** (from giscus.app original text, not something I can satisfy for them):
- Repository must be **public** + enable Discussions + install giscus app;
- Visitor comments must go through **GitHub OAuth authorization**, binding comment identity to GitHub account.

### Three options → **Option 1 selected**

1. ✅ **Disallow third-party iframes, Giscus not supported** — `frame-src` stays `'self'`. **Adopted (D-0197)**.
2. ❌ **Allow but restrict origin** — rejected: relaxing `frame-src` doesn't gain capabilities Twikoo can't provide.
3. ❌ **Allow, unrestricted** — conflicts with existing iron law (ban `*` and broad `https:`), not recommended.

**My recommendation remains 1**: Twikoo already covers comment needs with zero CSP relaxation; Giscus benefit (no server)
trades for 'comments depend on GitHub availability + visitors must have GitHub account', a hard barrier for Chinese blog readers.
And relaxing `frame-src` from `'self'` is the only change in this project that truly weakens the isolation surface, not worth paying for an optional feature.
**But this is a security decision, per iron law must be approved by PO, I won't decide unilaterally.**

### Implemented parts

- **N-2a** (`5ccc8f61`): `comments.provider: 'none' | 'waline'`, `waline.enable` derived,
  `PUBLIC_COMMENTS_PROVIDER` build-time coverage, `e2e/comments-provider.spec.ts`.
- **N-2b** (`7c010510`): `+ 'twikoo'`, npm package + dynamic import, `connect-src` only adds cloud function domain, 
  When unconfigured, renders 'self-deploy' guide. Three providers each 2 passed / 2 skipped.
- **Not done**: Cloud function not deployed (user decided not to build it themselves, changed to prompt on the theme side "If you want to use it, deploy it yourself according to the official documentation").

## H-13 · e2e spec CI coverage gap (found 2026-11-18, closed 2026-12-19; 2026-12-22 latest: 55/56)

**Status**: **Main work closed (2026-12-19; 2026-12-22 re-verified latest coverage 55/56)**. Five steps landed — `c21de20e` (5 spec) → `f23ea4d2` (11 spec) → `3e1a5d62` (series standalone job) → **2026-12-12: 7 fixture-safe specs into `ci.yml` visual (93 cases, hard assertions 77 passed / 16 skipped) + `spa-singletons` into `deploy.yml` (2 cases), see D-0246** → **2026-12-19: `back-to-top` (3) / `pages-music` (17) / `pages-bangumi` (8) integrated into `deploy.yml` content-level e2e (explicitly listed 15 specs), `pages-music` empty-state real build changed to isolated `--outDir` + `startStaticServer` (port 4403), see `9c61096`, `be83b31` and D-0270 / D-0272**. Current state (`pnpm exec playwright test --list` measured, 2026-12-22, dev `6dce796`): 56 specs / 1562 cases; 55 in CI (1548 cases): `ci.yml` 26 (576 cases), `deploy.yml` 26 content-level (439 cases), `spa-singletons` (2 cases), `e2e-series`'s `series.spec.ts` (15 cases, standalone job), `export-audit.spec.ts` (516 cases, `a11y-nightly.yml` / `a11y-pr.yml`); 1 not in CI (14 cases): `pages-comments.spec.ts` depends on real Waline server, excluded from CI per established scope. The 12 unconnected specs from 2026-12-21 have been connected by D-0281 (`pages-albums` / `pages-culture` / `pages-devices-games` / `pages-projects-skills` / `pages-timeline` into deploy content-level, 19 → 24), D-0282 card 4 (`pages-archives` / `pages-tags` into deploy content-level, 24 → 26), D-0283 (`pages-friends-visual` / `pages-friends-apply` / `shortcuts` into `ci.yml` visual), D-0284 (`pages-friends` / `pages-talks-donate` into `ci.yml` visual). Compared to `890fc05` (2026-12-19: 56 / 1553 / 32 / 1045 / 24 / 508), 11 new specs connected (ci 7: `design-component-docs.a11y`, `annotations`, `quote-card`, `lightbox-album`, `pages-albums-detail-grid`, `pages-albums-grid`, `pages-albums-lightbox`; deploy 4: `poster-assets`, `i18n`, `unlock-redirect`, `pages-404`); total cases increased from 1553 to 1559. At `b14ac8e`: 1548 / 1043 / 505; after merging M2 seven sheets (added 5 e2e cases: `pages-friends` +2, `pages-albums` +1, `smoke` +1, `interactions` +1) became `890fc05` 1553 / 1045 / 508. At `9e44f19` was 54 / 25; after merging `e0c31b9` `back-to-top.spec.ts` (3 cases) became 55 / 26; 2026-12-12's 55 / 1528 / 29 / 1007 / 26 / 521 and 2026-12-19 earlier draft's 32 / 1040 / 24 / 501 were per contemporaneous scope or counting variance; `6dce796` measured data prevails. Coverage scope: `e2e/*.spec.ts` appearing in workflow YAML (including `pnpm series:e2e`, `pnpm audit:a11y` and other script indirect calls).

### Done: 5 real-content spec into `deploy.yml` (before **deploy**)

```
pages-article · comments-provider · article · smoke · overlays
→ 78 cases · 68 passed / 10 skipped · local 101s / CI 1.1min · zero failures
```

Why not into `ci.yml`: it runs `build-pages-baseline.mjs`'s **6 fixture posts**,
Measured `dist/article/` has only 6 posts, `/article/bitwarden/` **404**, and this batch of spec all depend on
real slugs. `deploy` is the only place in this repo that checks out the full content repo and builds 86 posts.

Why not after deploy: bad artifacts pushed to pages.dev count as released; post-facto alerts = making users discover regressions.

**This step immediately produced value**: found `overlays.spec.ts` had 2 red on baseline `b8803a0a` at integration time.
There are 2 red (`search @light/@dark`, `axe incomplete: color-contrast`).
Diagnosis confirmed zero violations, all incomplete are `<kbd>↑</kbd>/<kbd>↓</kbd>/<kbd>↵</kbd>` three keycaps,
Exactly the M2-12 §6.2 recorded "content too short to determine"; while project policy (same file line 14) already states
"incomplete listed separately, **not treated as red**". Assertion conflicts with policy, assertion fixed (kept serious=0).

### Step 2: 6 real-content spec added to same job (`f23ea4d2`)

```
encrypted-unlock · share-poster · share · quote-selection
annotations-article · annotations-hud
→ 11 specs total 115 passed / 22 skipped / 1 flaky · local 195s
```

**Incidentally fixed a persistent red**: `share.spec.ts`'s `accentRule` assertion reads
`getComputedStyle(el, "::before").width` already changed to real `"auto"` long ago, same file line 40 comment states
`share.css:35` was already changed to real `border-inline-start: 2px`, same file line 40 comment states
"Using real border instead of absolute-position pseudo-element — pseudo-element covers label, **axe reports color-contrast
incomplete**". The assertion tested an abandoned approach, so it was always red. Change it to read `borderInlineStartWidth`,
Criteria not relaxed (still `2px`). After fix: 6 passed / 0 failed.

### Step 3: `series.spec.ts` into standalone `e2e-series` job (`3e1a5d62`)

```
15 passed · 17.3s · Zero Failures (CI Measured 9.7s)
```

**Why standalone job required**: `series:build:e2e` will `astro build` **overwrite `dist/`** (5 fixture posts),
while `build-and-deploy` job's `wrangler pages deploy dist` deploys exactly that directory. Written as same
Overturn initial judgment (corrected in place)
standalone job = standalone workspace, physical isolation.

### Overturn initial judgment (corrected in place)

Initial version wrote: "`series.spec.ts` etc. 8 measured 30 failed, of which
`/series/self-hosted/`, `/series/astro-notes/` are **content no longer exists** — content debt,
Decide whether to add content or delete the spec first.

**This judgment is wrong, disproven by actual testing.** Reality:

- `series.spec.ts` line 7 notes it uses `scripts/series/build-e2e-fixture.mjs` +
  `e2e/fixtures/series/`'s 5 fixed posts to build;
- The script header comment: "`/series/` is a content-generated route. **Production content repo currently has 0 posts writing series**, 
  the real build never has this route, e2e assertions have no target";
- Fact check: spec asserts `self-hosted`/`astro-notes`/`content`; real content repo only has
  `sing-box`(3 posts), `hermes-agent`(3 posts); those three slugs **only ever existed in fixtures**.

So 13 of the 30 failed are **run the wrong way** (running against 86 real artifacts), not content debt.
Running 15/15 with `pnpm series:e2e` passes all green. The choice "add content or delete spec" does not exist.

**Same root error dragged down 6 more**: after `series:e2e` runs, `dist/` is overwritten to 5 fixture posts,
continuing to run specs that depend on real posts yields 128 404s + many 2-minute timeouts.
Rebuilding real artifacts makes `annotations-article` instantly 10 passed. **Lesson: when e2e fails, ask
"who produced `dist/`" first, then ask about code.**

### Still pending (2026-12-22 update)

- ~~**`lazy-load-n7.spec.ts`** not yet in any workflow~~ — now integrated by `6794db9` into `deploy.yml`.
- ~~**The fixture-runnable batch** (`pages-archives` etc.) can go into `ci.yml`~~ — 7 integrated (`theme` / `navigation` / `interactions` / `search` / `pages-redirect` / `notice` / `pages-home`, D-0246). Remaining fixture candidates excluded by cost/drift: `pages-archives` 42 cases fixed to 272 tags, `pages-tags` 19 items fixed `DOCKER`, `shortcuts` CLS assertions red both times. (No longer applicable from 2026-12-21: `pages-archives` / `pages-tags` integrated into `deploy.yml` content-level e2e, `shortcuts` integrated into `ci.yml` visual, see D-0282 / D-0283.)
- **`pages-comments.spec.ts`** (503 lines) depends on a real Waline server, requires external network.
- ~~**All three specs added/extended on 2026-12-12 were not wired into CI**: `e2e/back-to-top.spec.ts` (3 test cases, created in `back-to-top-motion-i18n`), `e2e/pages-music.spec.ts` (17 test cases, extended in `music-track-play-labels`), `e2e/pages-bangumi.spec.ts` (8 test cases, extended in `bangumi-tabs-keyboard`).~~ — now wired into `deploy.yml` content-level e2e by `9c61096` (15 spec; `pages-music` empty-state real build moved to isolated `--outDir` + `startStaticServer` started 4403 static server, not covering deployment use `dist/`; see D-0175, D-0270); after integration, 15-spec local run: 158 passed / 23 skipped / 0 failed / 0 flaky (at `890fc05`, 15-spec had 183 test cases; the three old 181-based counts `deploy.yml:231` "15 spec / 181 test cases", `:244` "1541 tests", and `rules/ci-gates.md:171` "15 spec / 181 test cases" were corrected by card `docs-e2e-counts-sync-20261219` to 183 / 1553 / 183; Builder commit `9bf83bb` was cherry-picked into main `2dd7f3a` and pushed to `origin/main` (2026-12-20; based on `739d0e1`, no conflicts, kept `739d0e1`'s Deployment summary changes)).
- **Only 1 spec not wired** (tested 2026-12-22, 14 cases): `pages-comments` (14) depends on a live Waline server, requires external network access, and is not wired into CI per established convention. The remaining 12 were wired on 2026-12-21: `pages-albums` / `pages-culture` / `pages-devices-games` / `pages-projects-skills` / `pages-timeline` / `pages-archives` / `pages-tags` into `deploy.yml` content-level e2e (D-0281 / D-0282), `pages-friends-visual` / `pages-friends-apply` / `shortcuts` / `pages-friends` / `pages-talks-donate` into `ci.yml` visual (D-0283 / D-0284).
- **Two timing-sensitive assertions** (flaky observed after wiring, not deterministic failures):
  `annotations-hud.spec.ts:298` (drawer scroll-lock restore) and
  `encrypted-unlock.spec.ts:147` ("0 requests" count window) occasionally goes red then green under `retries=1`.
  Handle as a separate card; **do not make incidental product code changes while wiring up CI** — testing yields `annotation-layer.ts`
  Adding `safeRange()` turns intermittent failures into 100% failures (`hide()` backfills focus, breaking scroll restoration),
  By contrast, the clean baseline passes 7/7 reliably.
- **A real but low-severity product defect**: `annotation-layer.ts` has two occurrences
  `document.getSelection()?.getRangeAt(0)`, `?.` cannot block `rangeCount === 0`,
  Opening drawer throws `IndexSizeError` (CI pageerror has three consecutive evidences). Just console noise, doesn't affect assertions; should fix in separate card, not during CI integration.
  Noise, doesn't affect assertions; should fix in separate card, not during CI integration.

### Two Deploy e2e flakes exposed after integration and handling (2026-12-19)

- **`pages-music.spec.ts:386` "No requests after close"**: After integrating `deploy.yml` on 12-18, Deploy failed repeatedly (run `50467675956` passed on retry after attempt 1; `50471630711` failed twice; after merging `b14ac8e`, both `50495270947` attempt 1 and retry failed, `Expected 55 / Received 56`). Two root-cause layers: ① gtag/umami analytics beacon arriving late (probe 8/40 round reproduced GA `/g/collect`); ② swup `preload: { hover: true, visible: true }` (`astro.config.mjs`) uses `X-Requested-With: swup` to prefetch 17 same-origin links 500ms after links become visible (including footer `/rss.xml`, `/sitemap-0.xml`); on slow machines this falls into the 400ms post-close window (Gate-runner `msg_dd5655bccb5b` reproduced `fetch .../rss.xml`, `.../sitemap-0.xml`). First fix `ec3e2ee` (same-origin filter + abort third-party requests) Reviewer PASS, Gate FAIL, **not merged** (branch `card/pages-music-close-request-flake` deleted). **Closed out (2026-12-19 23:05–23:40)**: Rework `151de0e` (branch `card/pages-music-close-request-flake-2`, based on `b14ac8e`, only `e2e/pages-music.spec.ts` +22/−4: `page.route` allows localhost/127.0.0.1, aborts the rest; request log includes `swup: request.headers()["x-requested-with"] === "swup"`; `siteRequests()` filters to same-origin non-swup prefetches) Reviewer PASS `msg_6976566155c1`, Gate-runner PASS `msg_dd27a432903a` (lint/type-check exit 0, `build:ci` 489 pages + `MUSIC_OK`, whole-file 17 passed, `-g "点『试听』才加载播放器" --repeat-each=100` 100 passed, `gates:all` PASS, negative injection `fetch("/music/?probe=1")` 3 failed and reverted). Merged into main as `7930b4e` (tree identical to `151de0e`, parent `b14ac8e`), shipped with `890fc05` into `origin/main`; integration tree rerun lint/type-check/`gates:all` exit 0 (`classified=1845 unclassified=0`), `build:ci` 489 pages + `MUSIC_OK`, whole-file 17 passed, `--repeat-each=100` 100 passed. On `890fc05`, Deploy run `50503485227` success (same-batch CI `50503485159` / Perf `50503485150` / Deploy matrix `50503485139` / Demo site `50503485225` / A11y PR smoke `50503485132` all success); on `b14ac8e`, Deploy `50495270947` failed pre-rework. Rework worktree and old worktree cleaned up; branches `card/pages-music-close-request-flake-2` and `card/pages-music-close-request-flake` deleted.
- **`quote-selection.spec.ts:173`"390: toolbar falls near the selection area"**: Waline page view 1.0–1.35s later backfill (`—` → `6344`), 390 width `.post-meta` line break becomes high → scroll anchor trigger `scroll` → `quote-selection` `hideToolbar` → geometric assertion failure or `toBeVisible` timeout (run `50440430617`, `50471630711`). Fix `3cd8040` (only `e2e/quote-selection.spec.ts` +5 lines: before this test case goto `page.route("https://waline.marxchou.com/**", abort)`), Reviewer PASS `msg_55617a623d12`, Gate PASS `msg_56d67998c84c` (lint/type-check/build 489 pages/10 passed·4 skipped/390×20 all pass/1440×10 all pass/gates:all PASS), already merged into main in this batch (cherry-pick is `b14ac8e`), both `50495270947` in 390/1440 passed.


**Fact**: `e2e/` under **51** of `.spec.ts`, but only appeared in all workflows:

```
design-atoms.visual / design-atoms.a11y / design-atom-docs.a11y
pages.visual / pages-states.visual / pages-radio(.visual)
export-audit
```

`pages-article` / `pages-comments` / `pages-archives` / `lazy-load-n7` / `comments-provider`
**All not run in CI**. That is, those `pnpm test:e2e` 45 spec currently only have 'local manual run' this
One execution path, regression protection equals zero.

**Why did it miss like this**: e2e single file takes 1–2 minutes (`pages-comments` 503 lines, `lazy-load-n7`
1 minute), 51 chained far exceeds runner budget; visual gate only uses fixed fixtures, unrelated to real article content,
Thus 'content e2e' gradually squeezed out of workflow, no systematic inventory.

**Impact**: Any 'command passes' e2e conclusion must first ask 'does this spec actually run in CI?'. N-7's
`lazy-load-n7.spec.ts` (3 items) currently only run locally.

**To fix**: Split into two batches by 'depends on real article content' —
- Runnable with fixed fixtures (article / comments / archives structure and interactions) → into `visual` job
  Or new `e2e-pages` job, run in container;
- Requires real articles → into `deploy.yml` post-deploy smoke, or nightly.

---

## H-14 · Full review of 135 items reveals governance backlog

**Status**: P0 (security 3) card `security-redirect-guard` opened for fix; P1–P3 pending scheduling.

Entry: `docs/_reviews/full-review-2026-12-07.md` (135 full list) + `full-review-2026-12-07-p0.md` (P0 fix-first list).

- **P0 (3 security issues)** → immediate, card `security-redirect-guard`: `javascript:` XSS + open redirect in `redirect.astro`, `unlock.astro` backslash bypass.
- **P1 (10 user-visible failures)** → This round: `en/index` undefined Words, Bangumi/Douban full-page Chinese regression, SPA shell not updating on navigation, player never mounts + cold-start mute, heatmap/copy button broken, hreflang 404, `douban.status.` leak, Talks build broken, Umami domain (TBD), chart/plantuml severed.
- **P2 (4 batches of systemic remediation)** → i18n leak batch / unify swup lifecycle / extend gate blind spots / adjudicate contract conflicts.
- **P3 (cleanup)** → Standing: dead code, build-time hex, crypto AAD hardening, etc.

---

## H-15 · `/donate/` @390 CLS exceeds threshold (discovered 2026-12-07, corrected page attribution 2026-12-07)

**Status**: **Closed (2026-12-21)**. Originally a deferred pending-triage card; root cause determined by investigation card `h15-donate-friends-cls-diagnose` as shared-shell announcement-bar first-paint race. Fix card `h15-notice-pre-paint` merged to main after Builder + Reviewer + Gate-runner dual PASS and owner approval (PR #59 → merge commit `29f7fd4`, fix commit `352e74a`, original branch `card/h15-notice-pre-paint` commit `0a7f846`). `src/components/UI/Notice.astro` changed to SSR injection + `</aside>` then single-segment sync `is:inline data-swup-ignore-script` script decides visibility before first paint and writes `--notice-height`, add `@media (scripting: none)` to maintain "no JS no show"; `e2e/notice.spec.ts` added 3 regression tests. Acceptance: `notice.spec.ts` red first (0.0067) then green 5 passed / `--repeat-each=10` 50 passed; `/talks/`, `/donate/`, `/friends/` CLS long run 20 rounds × 2 viewports 120 tests all green (@390 all 0.0000, @1440 all 0.0001); Linux container visual 4 suites 72/42/36/12 passed, `e2e/__screenshots__` zero changes; integration trees `pnpm gates:all` / `pnpm lint` / `pnpm type-check` / `pnpm build:ci` all exit 0, `notice.spec.ts` 5 passed. Behavior change: when storage unavailable, changed from "never show" to "show but not persist". Worktree and local branches cleaned up.

**Correction record (gate-runner review, 2026-12-07)**: Initial version incorrectly recorded as `/talks/` @390; actual red item is **`/donate/` @390**. `/talks/` both CLS tests green (@1440=0.0021, @390=0.0042), `/donate/` is @1440=0.0297, @390=**0.0653**.

**Observation**: `e2e/pages-talks-donate.spec.ts` CLS assertion (2s after load) measured **0.0653 > 0.05** at `/donate/` @390 viewport. Remaining 38 items in same spec all pass.

**Key classification: context-sensitive, not a fixed regression**: Gate-runner ran `-g "/donate/ CLS"` twice with minimal repro command, both green (@1440=0.0025, @390=0.0042). `0.0653` occurs only during **full spec serial execution** (same context back-to-back runs yield consistent values, not random flakiness). Indicates CLS exceedance depends on full spec execution context / resource load (suspected residual page state from prior tests or resource contention amplifying layout shift), not a fixed defect in `/donate/` page code itself.

**Criteria unrelated to this card**: `git diff --quiet main...HEAD -- src/components/Pages/DonateContent.astro` holds — this card only changes `TalksContent.astro` and spec, `/donate/` page source code zero changes.

**Impact**: Mobile `/donate/` in full e2e suite context exhibits ~6.5% viewport height layout shift within 2s of load; because e2e-series runs in parallel and doesn't block deploy (D-0175), never caught by deploy gate.

**TODO**: Spin off a separate card, first determine whether it's "spec-internal state leak / lack of isolation between tests" or "genuine intermittent performance issue", then decide to fix spec isolation or fix page; don't opportunistically change product code in other cards.

**Addendum (2026-12-08, archives-friends-spa-scripts card acceptance)**: `/friends/` @390 CLS assertion (`e2e/pages-friends.spec.ts:387`) is **same-context sensitive flakiness** — archives worktree solo run `-g "CLS ≤ 0.05 @390"` measured 0.0058 green, full batch same commit occasional red (different runs same commit different results: gate-runner once all green, lead integration tree re-run occasional red CLS@1440/@390), confirming non-fixed regression, non-specific card introduced. H-15 scope should be understood as "`/donate/` and `/friends/` @390 (and @1440) CLS occasional exceedance in full e2e context", root cause same: test isolation/resource load, pending joint investigation fix.

**Closure Record (2026-12-21)**: Investigation card `h15-donate-friends-cls-diagnose` actual run determined root cause is shared shell `Notice.astro` display timing race — announcement bar CSS default `display:none`, processed deferred module inserted after first paint, `div#app` pushed down overall 57.6px (@390) / 40.6px (@1440) stacked with header `top` transition yielding CLS 0.0653 (non-spec state leak, non-font swap, non-third-party script). Fix card `h15-notice-pre-paint` eliminates shift via SSR streaming + pre-paint sync inline script (see this section status), `/donate/`, `/friends/`, `/talks/` same shell same fix.

---

## H-16 · `pages-friends.spec.ts` empty/error state assertions conflict with HTML minification quote stripping (forever red 2 cases)

**Status**: **Closed** (2026-12-20 verified; originally existing test bug, not introduced by any card). `550f2d6` (2026-12-17, `test(e2e): 修复 friends 状态断言与 /blog/2/ 偶发超时（H-16 / H-17）`) changed `e2e/pages-friends.spec.ts:552-554` to regex quote-tolerant assertion `toMatch(new RegExp(\`data-friends-status\\s*=\\s*"?${state}"?\`))`, matching both `html-collapse` quote-stripped output and quoted output; `550f2d6` is current main (`e7eb2e9`) ancestor. 2026-12-20 ran `PW_SKIP_PREVIEW=1 ./node_modules/.bin/playwright test e2e/pages-friends.spec.ts -g "态：整页构建成功"` on main upstream → 2 passed (both empty and error cases green).

**Phenomenon**: `e2e/pages-friends.spec.ts:526` "empty state" "error state" two cases use fixture build (`PUBLIC_FRIENDS_STATE=empty/error`) then assert output contains `data-friends-status="empty"` / `data-friends-status="error"` (**with double quotes**). But build chain `[html-collapse]` minification strips attribute value quotes, actual output is `data-friends-status=empty` (no quotes), `toContain('data-friends-status="empty"')` never matches → these 2 **always red**.

**Classification**: Pre-existing red, not introduced by any card. Same fail on main `728c477`; `git diff main...HEAD` has no `data-friends-status` output changes. gate-runner uses `grep -o 'data-friends-status=[^ >]*' dist/friends/index.html` independent evidence confirming output is quote-less.

**Impact**: Every run of `e2e/pages-friends.spec.ts` guaranteed red 2 cases, creating false red noise, interfering with subsequent card acceptance (archives-friends-spa-scripts card got tangled by these 2).

**TODO**: Separate standalone card. Two options — (a) change assertion to regex quote-tolerant (like `/data-friends-status\s*=\s*"?empty"?/`); (b) make `html-collapse` preserve quotes for `data-*`. Prefer (a) (fix test, don't touch minification output). **Do not** fix incidentally in other cards.

---

## H-17 · `i18n.spec.ts` `/blog/2/` test case occasional 120s timeout (external resources + waitUntil:load)

**Status**: **Closed** (2026-12-20 verified; originally existing test fragility, not introduced by any card). Fix merged with `550f2d6` (`test(e2e): 修复 friends 状态断言与 /blog/2/ 偶发超时（H-16 / H-17）`, 2026-12-17) into `main`: `e2e/i18n.spec.ts:77` changed to `await page.goto("/blog/2/", { waitUntil: "domcontentloaded" });` (option (a) first half, without `page.route` interception). Commit already in `origin/main` (at verification `e7eb2e9`); CI failure bot instability ledger recent window no further `i18n.spec.ts` hits recorded.

**Phenomenon**: `e2e/i18n.spec.ts:76` "no English hreflang alternate when beyond English pagination range" uses `page.goto("/blog/2/")` (default `waitUntil: "load"`). `/blog/2/` page references many third-party resources (googletagmanager, google-analytics, umami.marxchou.com, cdn.jsdelivr.net, cdn.bootcdn.net, v1.hitokoto.cn, pic-api.marxchou.com random images, etc.), network slow causes `load` event delayed → occasional `Test timeout of 120000ms exceeded`.

**Classification**: Occasional, environment-related. `section-page-i18n` gate three evidences — first run full spec 1 failed (120s timeout), solo run `-g "超出英文分页范围"` twice (once 120s, once 5.9s pass), full spec re-run 13 passed / 18.3s. Test case added by already-merged seo-hreflang-en card, unrelated to this card changes (this card only touches Bangumi/Douban section page).

**Impact**: `i18n.spec.ts` occasional false red, interferes with subsequent card acceptance; may also slow CI.

**TODO**: Separate standalone card. Two options — (a) use `waitUntil: "domcontentloaded"` or `page.route` to block third-party domain requests (faster, more deterministic); (b) only adjust wait strategy for that test case. Prefer (a). **Do not** fix incidentally in other cards.

---

## H-18 · Header search area light theme color-contrast and `.status-badge` contrast incomplete not tracked by gate (discovered 2026-12-12)

**Status**: **Resolved** (verified 2026-12-21; pre-existing debt, not introduced by any card). Header light theme 3 serious contrast issues fixed by `9a66fbd` (2026-12-18, `fix(header)`): `Header.astro` only switches `--pf-text-muted` / `--pf-text-secondary` to `--shell-fg` locally in header; `Nav.astro` only in light and when not expanded switches `.nav-menu-btn` text color to `--shell-fg`; `e2e/navigation.spec.ts` adds light/dark computed color and expanded state assertions. `.status-badge` axe incomplete fixed by `9214cfd` (2026-12-18, `fix(douban)`): `DoubanCard.astro` status badge background changed to opaque `#000`; `e2e/pages-culture.spec.ts` `#main-content` axe assertion tightened to incomplete=0 and verifies background alpha=1, pure black, pure white text, and contrast ≥4.5. Both commits present in current `main` `d1532f2` history.

**Phenomenon A (light theme header 3 serious)**: `/douban/` full-page axe (1440, light, five WCAG tags, `violations+incomplete`) measured 3 serious `color-contrast`, nodes are `.pf-trigger-text`, `span[data-mod-key=""]`, `.nav-menu-btn-label`, all in header search area; same page dark theme 0 issues. Failure summary gives foreground `#866b66`, background `#f7f3ec` / `#f2ede4`, contrast ratio 4.17–4.4 (below 4.5).

**Phenomenon B (`.status-badge` incomplete)**: `/douban/`'s `#main-content` has 0 violations and 1 `color-contrast` incomplete × 2 nodes in both light and dark modes, both targeting `.douban-card > .cover-wrap > .status-badge`. axe summary: "Element's background color could not be determined because element contains an image node" — the logo overlaps the cover image, preventing axe from determining the background color.

**Why not detected**: `export-audit.spec.ts` defaults to `AUDIT_THEME=dark` (`:162`), light theme full-page axe not in any standing gates; `axe-known.json` is empty array, only flags "new serious", while in dark these two are not violations. `pages-culture.spec.ts` existing axe test cases only scan `.entities--culture` or `#main-content`, header not in scan scope.

**Impact**: The search trigger and menu button text contrast in the light theme header fails standards (4.17–4.4 vs 4.5), affecting low-vision users beyond screen reader users; `.status-badge`'s actual contrast has never been verified by any gate.

**To Do**: Create a separate card. First, determine if the header's three nodes use the wrong token (which semantic color `#866b66` expands to) or if the background color is unique to the search area; for `.status-badge`, choose one: change the background to a solid color independent of the image to provide axe with determinable context, or add a light theme pass to `export-audit` and register known items by H-number. **Do not simply dump `.status-badge` into `axe-known.json`.**

**Relationship with `douban-tabs-keyboard`**: The axe test case for this card has been restricted to `#main-content` based on this conclusion, with an explicit whitelist for `incomplete` allowing only `.status-badge` color-contrast (other incomplete items are flagged). The 3 header items remain out of scan scope.

---

## H-19 · `CardGrid`'s `.rating-badge` was never visible (missing positioning, clipped by `.media-cover`) (Discovered 2026-12-12)

**Status**: **Closed** (Verified 2026-12-17; originally an existing defect, not introduced by any card). `ac9ce16` added `position: absolute` + `--space-2` top-left offset to `.rating-badge` and added geometric assertions to `pages-home.spec.ts`; `7fae1ab` changed the background from `rgba(0,0,0,0.6)` to opaque `#000` (`#ffd700` / `#000` = 14.97:1), removed the axe incomplete narrow exception for `.rating-badge`, and restored strict assertions for `pageScope.incomplete` on the homepage as `[]` (see D-0266).

**Phenomenon**: `src/components/UI/CardGrid.astro`'s `.rating-badge` (`:56`) only has `display: inline-block` and margins, lacking `position`; the parent `.media-cover` (`Card.astro:130`) is `position: relative; overflow: hidden` with height locked by `aspect-ratio`. The logo, as a standard inline element, follows the cover image and actually falls **below** the cover rectangle, getting clipped by `overflow: hidden`. Testing on `/` (1440) with 5 logos: logo top≈1653, cover bottom≈1642, all outside the viewport; baseline pixel scans before the fix also confirmed the badge never rendered.

**Impact**: The rating badge for book/film/music cards in the homepage "Culture & Life" panel never displayed; `media-cards-a11y`'s fix for "do not render 0.0 if no rating" only applies to the DOM layer, resulting in zero visual change (hence this card does not modify the `pages-linux` baseline).

**To Do**: Create a separate card. Add `position: absolute` + `inset-block-start` / `inset-inline-start` (using `--space-*`) to the logo and re-release the relevant homepage visual baseline. After fixing positioning, **must** confirm actual visibility before fixing with `pages.visual.spec.ts`.

---

## H-20 · `pages-culture.spec.ts`'s heatmap metric assertion still uses year-end full aggregation (Discovered 2026-12-12)

**Status**: **Resolved** (verified 2026-12-21; originally test fragility, next cross-year record would turn red). Fix merged via PR #48 into `main` `e73253d` (2026-12-19, `test(culture): 热力图期望值改为按最新年份聚合 (#48)`): `e2e/pages-culture.spec.ts:550-569` first gets latest year `HEAT_YEAR`, `HEAT_DAYS` / `HEAT_TOTAL` aggregate after filtering by that year, consistent with `src/pages/culture/index.astro:438-442` `heatmapYear` scope; `e73253d` already in current `main` `d1532f2` history.

**Phenomenon**: `e2e/pages-culture.spec.ts:548-555` `HEAT_DAYS` / `HEAT_TOTAL` derived from `douban.json` full `reduce`, but page since `media-cards-a11y` only counts **latest year** (`src/pages/culture/index.astro` first determines `heatmapYear` then filters). Current `douban.json` 10 items all in 2026, both values match, assertion passes; once 2025 or 2027 records appear, assertion fails due to scope mismatch not regression.

**TODO**: Create separate card, or in next card touching `pages-culture.spec.ts` change to "filter by latest year then aggregate", expected value unchanged. **Do not** change in unrelated cards.

---

## H-22 · PageHeader doc page narrative contradicts implementation (since 2026-12-12)

**Status**: **Resolved** (verified 2026-12-17). `1acbbc4` corrected `src/pages/design/components/pageheader.astro` and `src/pages/design/_docs/data/components/pageheader.json` narrative, contrast table, and `tokens.color`. W7 `gate-surface-token-scope` changed two lines of `src/components/UI/PageHeader.astro` to `background: var(--color-accent-solid)` / `color: var(--color-fg-on-accent)`; icon box now accent solid background + contrasting icon; original doc page described this as "missing old key → transparent → white text on paper background invisible", corrected with `1acbbc4`.

**Affected files** (neither in W7 whitelist):

- `src/pages/design/components/pageheader.astro:6` (header comment), `:25` (buildTime example caption writes "light theme measured 3.12:1 (debt)"), `:36` (caption "icon box background failure (missing old key) → white icon on paper background invisible")
- `src/pages/design/_docs/data/components/pageheader.json:50 / :57 / :114 / :115 / :122`: still reads `color-accent` / `color-title` / `color-text` three old keys, `color: white` is literal, `tokens.color` is `[]`. After fix page actually uses two tokens (`--color-accent-solid`, `--color-fg-on-accent`), `tokens.color` should no longer be empty.

**Why gate didn't block**: `node scripts/gates/verify-component-docs.mjs` → 10/10 PASS, `verify-doc-drift.mjs` → `mismatch=0`, both only validate data structure and token list, not narrative text. W7 review run confirmed exit 0.

**Another independent error**: `:57` / `:115` claim about `--color-title` missing is itself wrong — `packages/tokens/variables.css:73` / `:98` both defined (W7 card §Key Facts 8 recorded).

**TODO**: Open separate docs card, fix narrative and `tokens` fields in these two files; after fix re-run `verify-component-docs --dist` and `verify-doc-drift`, and confirm `tokens.color` list per `verify-component-docs` scope.

---

## H-21 · DESIGN re-vendor pending fixes accumulation (since 2026-12-12)

**Status**: **completed** (verified on 2026-12-17). Governance repository `bb7fe0e` corrected six places in `docs/DESIGN.md` (Tag selected-state ARIA, the `--color-text-invert` consumption point, the §4.4 component table removing `Sidebar` / `Content`, the LIVE badge rationale, and Playwright image `v1.66.0`); code repository `fae068c` syncs the DESIGN snapshot, `docs/DESIGN.vendor.json`, and component counts (`AGENTS.md` / `README.md` / `rules/component-api.md`). Both repositories have matching `docs/DESIGN.md` md5 (`5825fd2b7341b0f98dd01f85a30ed933`, 2973 lines). The original owner criterion "no card in this batch may touch `docs/DESIGN.md`" has landed with the re-vendor.

**Why single column**: `docs/DESIGN.md` is a byte-for-byte snapshot of the external source of truth `blog2.0/docs/DESIGN.md`, md5 recorded in `docs/DESIGN.vendor.json`, G-S6 verifies that pointer. Any §5 changes must be synced on both sides and md5 recomputed; doing so scattered across cards would overwrite each other. So each card only records the "doc vs implementation deviation" in its own handoff, aggregated by the closing card.

**Current accumulation**:

1. **`DESIGN:1324` Tag's States table ARIA column** (D-0255, `atom-a11y-guards`): the table only lists `<a>` (`aria-current="true"`) and `<button>` (`aria-pressed="true"`) two forms, but this repo has no `<button>` form of Tag, yet static demo must show `selected`. Implementation adopts "static `<span>` also emits `aria-current="true"`". During re-vendor, this cell should become "`<a>`: `aria-current="true"`; static `<span>`: `aria-current="true"`; `<button>` form not provided by this component".

2. **`DESIGN:752`'s `--color-text-invert` row** (`sidebar-logo-removal`): reads "only Sidebar, with accent bottom", but `Sidebar.astro` is deleted (D-0252). This row is an alias table entry; whether to delete mapping or change usage note, decide together with re-vendor.
3. **`DESIGN:922`'s `Layout/` component table** (`sidebar-logo-removal` + `dead-code-inventory`): body lists `Sidebar`, but this repo no longer has this file; same table `11` this count includes Sidebar.
4. **`DESIGN:925`'s `Content/` row** (`dead-code-inventory`): only `TableOfContents` row, component deleted (D-0250), entire row should be removed.
5. **`DESIGN:2466`'s LIVE badge rationale** (`site-player-css-drift`): realised implementation follows DESIGN taking `calc(var(--text-xs) * 0.85)`, matches recorded value, but the rationale "`--text-xs` full doc would stretch `--layout-sidebar`-wide card to a line" was not regression-tested this batch; during re-vendor confirm, if outdated change rationale, not value.
6. **`README.md:124` and `rules/component-api.md:77`'s old numbers**: not in DESIGN, but both are "doc falsification". `component-api.md:77`'s `page-organism 11 / total 53` appears also in `rules/ci-gates.md:18`, W7 whitelist includes latter but not former; `README.md:124` still writes deleted `TableOfContents` as "directory component", both files must be fixed separately, not covered by W7.

**TODO**: when closing card opens, `grep -rn "re-vendor" .claude/state/cards/*.md` aggregates all similar touchpoints into this section, then once more edit `blog2.0/docs/DESIGN.md` + copy back + update `docs/DESIGN.vendor.json`'s md5/bytes/lines/syncedAt + run `node scripts/gates/check-tokens.mjs`.

7. **`DESIGN` §5.6 PageHeader example description** (`gate-surface-token-scope`, W7): implementation changed to `--color-accent-solid` + `--color-fg-on-accent`, doc-side falsification recorded in **H-22**; during re-vendor if DESIGN body also repeats "missing old key → invisible", fix together.

---

## H-23 · `/` home `.rating-badge` axe color-contrast incomplete narrow exception logged (found 2026-12-16, draft)

**Status**: **Draft (closed)** (added 2026-12-17). `46abdb7` previously followed H-18's `.status-badge` precedent, in `e2e/pages-home.spec.ts` allowing only incomplete where "`color-contrast` and all nodes target hit `.rating-badge`"; `7fae1ab` switched to background-color direction and removed that exception, restoring `pageScope.incomplete` as strict assertion for `[]` (see H-19, D-0266). This entry is a draft supplement to the registration copy attached to `home-axe-rating-badge-exception` card handoff.

**Observation**: After H-19 made `CardGrid`'s rating badge visible, `pages-home.spec.ts`'s `.home` axe scan reported 1 `color-contrast` incomplete × 2 nodes each in light/dark (text `"4"`, axe `shortTextContent`). Badge background `rgba(0,0,0,0.6)` overlays cover image; contrast varies with image (`#ffd700` on `rgba(0,0,0,0.6)` forced-white ≈ 4.09, light below 4.5, logged in `cardgrid.json` contrast row).

**Original draft copy**: Decided to "follow H-18's `.status-badge` precedent, in `e2e/pages-home.spec.ts`'s axe assertions allow only incomplete where "`color-contrast` and all nodes target hit `.rating-badge`", rest still fail; no badge style changes, no `axe-known.json` changes, no visual baseline changes". That direction was implemented by `46abdb7`, then replaced by `7fae1ab`.

**Final disposition**: `7fae1ab` changed `.rating-badge` background to opaque `#000` (`#ffd700` / `#000` = 14.97:1, light/dark consistent), removed narrow exception and restored `pageScope.incomplete` `toEqual([])`; synced `src/pages/design/_docs/data/components/cardgrid.json`, `docs/surface-token-baseline.json` with 4 home Linux visual baselines (`home-{dark,light}-{1280,375}.png`).

**Todo**: None.
