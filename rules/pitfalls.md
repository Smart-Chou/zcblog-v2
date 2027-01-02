# Pitfall records (Pitfalls)

> The sole source of truth for this document is code repository `rules/pitfalls.md`; the archived governance-repository copy is no longer maintained.
> Fixed order for adding pitfalls: first append `docs/governance/decision-log.md` (get `D-xxxx`), then categorize—reversing leaves pitfalls without decision numbers.
> When referencing, cite the decision number, not the section number (section numbers shift with categorization).
> Full text: 10 chapters, 42 items: Visual Baseline / Content Contract / Astro Build / CI Gates & Probes / Containers / Deployment Domains / macOS & Git Toolchain / Service Credentials / Retrospectives & Promotions / Governance Documents.
> The commonality among these pitfalls is not "wrong commands," but that **the verification methods themselves are deceptive** (false green / false red / false success); confirm the criteria are not broken before fixing business logic. <!-- D-0178 -->

> This document is the retrieval layer for `decision-log.md`, not its replacement. The decision-log appends by timestamp to answer "why was this decided then"; this document categorizes by domain to answer "what should I check when I encounter X now".
> Each entry has three parts: **Phenomenon / Root Cause / Solution**, with the source decision ID in parentheses at the end.
> Every entry can be found in its original form in `decision-log.md` (D-0178 backfilled 4 toolchain pitfalls that previously only existed in chat sessions).
> New pitfalls must first be appended to the decision-log before being categorized here to avoid divergence between the two sources.

---

## 1. visual baseline

### 1.1 Old visual baselines might encode defects: after adding icons, all 36 turned red; the red indicates the baseline is wrong, not the code.

**Phenomenon**: State-level visual baseline shows 36/36 all red on current code; all 36 images have identical dimensions, with total difference only 1.691%, clustered into 11 vertical bands (navigation icon group, chips, explanatory text, footer), with zero difference in the core content area.

**Root Cause**: The old baseline images encoded the visual state of the "skills page `tabler:category` icon missing" bug. When `icon-markup.ts:52` encounters an unregistered icon name `return ""`, the icon width is 0, causing elements to the right within the same flex container to shift left by 15px. After adding the icons, the page changed correctly, and the baseline correctly turned red—**these images are not "outdated," they treated a defect as correct**.

**Solution**: Use controlled experiments to isolate (remove `36727a20` icon fix, leave others unchanged → 36 passed); re-export 36 images per platform for a total of 72 images into the repository; simultaneously add S8 to `verify-icon-sprite.mjs` to scan both `<Icon name="...">` and `icon: "..."` source code reference forms, filling the gap where "list → sprite" and "sprite → list" are both checked, but the intermediate source code reference is ignored. During investigation, score difference bands by displacement (dx=+15px consistency 99.96%, dx=0 only 55.27%) before concluding. (D-0173)

### 1.2 If baseline artifacts are not committed, marking a card as done is equivalent to the gate being ineffective.

**Phenomenon**: One card marked state-level baseline as "done" and `done`, but `git ls-files` tracking status for `build-state-baseline.mjs` / `pages-states.visual.spec.ts` is 0/2, with 34 other items pending in the workspace; during review, this spec shows 36/36 all red on current code.

**Root Cause**: Card status only proves "implementation passed," not "artifacts committed to repository." CI cannot access the spec and baseline images, making the gate non-existent in the pipeline, even though the local workspace appears normal.

**Solution**: Split into three independent commits—icon fix + S8, gate script and spec (excluding images), and 72 baseline images; each commit can be rolled back independently. Rolling back `edaaec11` is "removing CI gates," and rolling back `71400eb2` is "having gates but no baselines." When accepting gate-related work, check `git ls-files` instead of card status. (D-0173)

### 1.3 Visual baselines regenerated on Linux only while docs still require both platforms

**Phenomenon**: `75adba78` regenerated 12 `e2e/__screenshots__/pages-linux/{albums,projects}-*` baselines for the English entity labels, while the same 12 macOS `e2e/__screenshots__/pages/` images stayed at the old copy (last changed `cd2e9d1b`, 2026-11-11). `rules/visual-regression.md:53` still said "both platforms must re-generate" and `README.md:448` said "regenerate both platforms", while `rules/visual-regression.md:31` and `:39` already recorded macOS `pages/` as non-gate since H-11. CI was green, so the contradiction stayed invisible.

**Root Cause**: After macOS `pages/` stopped being a gate (H-11), the update procedure and README were not updated; only Linux is a CI criterion, so regenerating Linux alone passes every gate and the stale macOS images produce no signal.

**Solution**: CI criteria are the four Linux suites only (`rules/visual-regression.md` §1). macOS `pages/` is a non-gate since H-11 and is not regenerated for copy changes; update only `pages-linux/`. Docs and procedure must say so; do not treat a green CI run as proof that macOS baselines match.

Seen: 1 time (2026-12-24).

---

## 2. Content contract and frontmatter

### 2.1 Adding undeclared fields to the content repo can cause production builds to fail silently for days.

**Phenomenon**: The source site's scheduled deployments failed 4 consecutive times since 2026-11-10; site content is frozen at the 11-09 artifact; errors `InvalidContentEntryDataError`, `Unrecognized keys: "series", "seriesOrder"`.

**Root Cause**: Content repo `9af2c09` wrote `series` / `seriesOrder` to 6 articles, but the production repo `src/content.config.ts` still uses the v4 contract, which does not recognize these two keys under `.strict()`. `normalize-frontmatter.mjs` only deletes the 6 boolean keys and `category` from v1, without handling `series`, causing the build to crash. CI did not catch this because it builds using fixed fixtures and never touches the real content repo.

**Solution**: Add two optional fields to the production schema via addition (`series` uses ASCII lowercase kebab regex, ≤48; `seriesOrder` is `int 0..999`) to ensure contract compatibility without creating `/series/` routes; do not change `.strict()` to `.passthrough()` (which would allow future typos to pass silently); establish a separate A2b content contract gate (see 2.3). (D-0166)

### 2.2 build does not call normalize-frontmatter, first sync of legacy posts explodes

**Symptom**: After adding a `1panel-v1-to-v2-cli-migration.md` from content repo, `pnpm build` reports `InvalidContentEntryDataError`, scattered fields `mathjax`/`mermaid`/`plantuml`/`katex`/`chart`/`markmap` judged as unknown keys by `.strict()`.

**Root cause**: `scripts/normalize-frontmatter.mjs` existed in v2 repo, but `build` / `build:ci` never called it; prod repo `smart-chou/zcblog`'s `deploy.yml` ran same-named script long ago. v2's `src/content/article/` is gitignored, existing 89 posts happened to be normalized, creating a latent gap where "first sync of new content explodes".

**Fix**: `package.json` adds `normalize:content`, prepended to `build` / `build:ci` start; tolerable fetches each wrapped in `(fetch:all || true)`, normalize keeps hard fail — it guards content format contract, silent fail equals pushing schema error to astro build. Verify by running twice to confirm idempotent (90 posts changed 4, second run 0). (D-0174 addendum)

### 2.3 Schema keys can only be collected by "indent baseline": neither balancing nor regex alone collects correctly

**Symptom**: Content contract gate (A2b) initial version extracted allowed keys from `content.config.ts`, only recognized 2, and treated `url` / `alt` inside `image` as frontmatter keys.

**Root cause (2026-11-14 measured final, overturned three attributions in D-0167)**:

1. **"Counting braces misled by `image`" — balancing itself is correct, error was missing indent filter**. Object boundary location can only rely on brace balancing (only viable method); missing keys because key collection gathered all `X:` in outer object. Measured without indent filter yields **22~28 keys**, 5 fake: `url`, `alt`, `loader`, `schema`, `message` (`message` from `.regex(…, { message: "…" })` option object, easiest to miss). **Add 16-space indent filter and get exactly 18**.
2. **"Regex finding the first `z.object(` lands inside `image`" — misattribution**. prettier splits `z` and `.object(` onto two lines. The **literal** `z.object(` appears only once in the whole file, in the `pages` set (`src/content.config.ts:139`), while `pages` has exactly `title`/`description` **2 keys**. So the "only 2 keys recognized" **symptom is real, but the cause is not image; it mis-locked onto pages**. The real fix is to match `\.\s*object\s*\(` (allow a newline between the dot and `object`), not to guard against image.
3. **"Not stripping comments misses half the keys" — false for this implementation**. Tested: the current config yields 18 keys with or without stripping. That line refers to the "split keys by comma" approach. But stripping comments is still required, for the real reason: **commented-out field lines in block comments without the `*` prefix (e.g. `retiredField: z.string(),`) look identical to real keys; not stripping effectively widens the allowlist** (Case: comment out a field, mention it in content → no stripping: false-green 0; stripping: 1).

**Solution**: Skip structural keys `loader`/`schema`, use the indentation of the first non-structural key (`title`) as the baseline, collect only same-level indentation, stop at smaller indentation (prettier preserves same-level indentation, so stable); strip comments before detection; **also** blank out string literal contents before balancing (`{`/`}` in strings break balancing; keep quotes and newlines); allow the key set to be parsed from source files, not hand-copied in the gate. Exit codes: `0` all keys recognized / `1` unknown keys / `2` gate itself failed; **empty content directory exits 2, not green**—"content not synced" and "content clean" produce the same false green in output. (D-0167 · D-0179 errata)

### 2.4 Deleting optional fields by "usage 0" disables the entire site for consumers that branch on `&&`

**Symptom**: If `toc` / `donate` / `author` are deleted by "measured usage 0", all 86 article pages simultaneously lose TOC, appreciation, and author card.

**Root cause**: `MarkdownLayout.astro:169-172` uses a truthiness check (`frontmatter.toc && <Toc/>`); after the field is removed, it becomes `undefined`, so the entire block no longer renders. The old schema's `default(true)` still applies within `optional` (tested with zod 4.6.5). **Not explicitly set ≠ default not applied**; `tabs` / `fancybox` use `!== false`, `undefined` is safe by contrast, cases like `toc` use `&&`, and deleting it disables it site-wide.

**Fix**: keep the field and default it to `true`; before changing the schema, first `grep` consumers and evaluate the two categories separately: "`&&` truthiness check" and "`!== false`"; do not just check whether anyone in the content repo explicitly sets this key. (D-0020)

### 2.5 uses file mtime to determine whether data is stale; in CI, the check always passes.

**Symptom**: `scripts/verify-data.mjs` sets `freshnessFrom: "mtime"` for `friends-articles.json`; local run reports "3.5 days ago", everything normal; that file's actual git commit time shows **144.8 days ago**.

**Root cause**: `git clone` / `actions/checkout` **reset all files' mtime to checkout time**. In CI, mtime is always 'just now', so any mtime-based freshness check is always green in the pipeline. This compounds with the fetch script silently `exit 0`, leaving `albums.json` 6 months stale and `douban.json` 5.5 months stale, unnoticed — both lines of defense failed at once.

**Solution**: switch the freshness baseline to **git commit time** (`git log -1 --format=%ci -- <file>`), fall back to mtime only when the file is untracked, and report which baseline was used in the output. **Criterion level**: any time check based on file mtime is unreliable in CI; use either git time or a timestamp field in the file content. (D-0180 addendum)

---

## 3. Astro build

### 3.1 `manualChunks`: putting all dependencies into vendor completely breaks dynamic `import()`

**Symptom**: Waline (Vue 29KB), fancybox (37.9KB), and marked (13.3KB), which were already `await import()` in the source, all appear above the fold, and initial JS on article pages reaches 121.6KB.

**Root cause**: `astro.config.mjs`'s `manualChunks` treats all `node_modules` uniformly as `return "vendor"`. Once lazy-load-only packages are merged into the same chunk, Rollup can only load the entire chunk on initial load—**the chunking strategy negates dynamic import**.

**Solution**: Remove the `return "vendor"` fallback (keep the pageview split for `@waline` and the existing `astro-icon` rules), and let Rollup split the rest automatically. Measured: article 121.6→32.1, list 114.7→21.7, page 116.5→23.5 (gzip); then tightened the A6 gate to 40/28/30 and verified the comments and lightbox lazy-load paths match the old build item by item. (D-0052)

### In 3.2, inserting a rule before `@import` silently invalidates the entire downstream style chain.

**Phenomenon**: The preview site shows "base styles still present, but component-specific bound styles missing" — cards lack background and grid, body lacks background color; build does not error, page does not 404.

**Root cause**: While fixing Expressive Code line-number contrast, inserted `:root { --ec-lineNumbers-fg: … !important }` at the first line of `src/styles/global.css`. The CSS spec requires `@import` before all rules; any ordinary rule ahead of it causes all subsequent `@import` to be ignored—all 8 stylesheets, including `components.css`, pagefind, transitions, and loading, were omitted from the build entirely.

**Solution**: Move regular rules before `@import`. The artifact CSS recovered from 34.6KB to 106.9KB, and variable declarations went from 92 to 495. When modifying such files, use `grep -n '@import'` first to confirm the position and check for abnormal shrinkage in artifact size; additionally, add A17 "Global Style Chain Integrity" gate (total CSS >60KB, must include `--color-bg:`/`--pf-`/`--search-text-subtle`). Note that the build actually produced 17 CSS warnings; relying on manual log inspection is not a gate. (D-0063, D-0065)

### 3.3 `persistAssets: true` leaves CSS from the previous page in the head, causing shared class name leakage across pages.

**Phenomenon**: Navigating from the home SPA to `/blog/` results in article card titles being 18px/400 with a card height of 562px; opening `/blog/1/` directly results in 30px/600 with a card height of 660px. Hard refresh fixes it.

**Root Cause**: To prevent "flash of unstyled content," `updateHead` was set to `{awaitAssets:false, persistAssets:true}`. `persistAssets` leaves the previous page's stylesheet in `<head>`, causing the home page's `HomeContent.css` `.post-card-title{font-size:var(--text-lg);font-weight:400}` to continue matching elements on the list page.

**Solution**: Change to `{awaitAssets:true, persistAssets:false}`, replace content and remove the old stylesheet only after the new page styles are ready; retain `preload`/`progress`/0.2s fade-in, adding only 50–70ms to page transitions. Troubleshooting method: compare the computed style of the same element between "direct open" and "SPA navigation," then enumerate the matching rules and their source sheets. Shared class names must be scoped (e.g., `.home-page`) before being merged into global scope to prevent leakage during direct opens. (D-0081, D-0083)

### 3.4 CSP and script loading methods are not maintained in sync, causing analytics scripts to be silently blocked.

**Phenomenon**: Two CSP violations appear in the console on both the home and article pages; the Umami script (`UMAMI_API_URL/script.js`) and `www.googletagmanager.com/gtag/js` are both blocked by `script-src`. The production site v1 CSP is identical, meaning analytics for both sites are likely empty.

**Root Cause**: `Analytics.astro` uses `type="text/partytown"`, but partytown still initiates requests on the main thread, which must be added to `script-src`; however, the CSP component only added umami to `connect-src`. When changing loading methods (standard → partytown/dynamic injection), `script-src` is easily missed.

**Solution**: Dynamically construct `script-src` based on configuration, allowing `umami.umamiBaseUrl` and `www.googletagmanager.com` (only when the toggle is on); add GA collection endpoints to `connect-src`; add `worker-src 'self' blob:` (partytown's worker is a blob URL). These errors only appear in the browser console and are invisible to build, Lighthouse, or gates—every acceptance should include a "console 0 error" assertion. (D-0076)

---

## 4. CI gates and probes

### 4.1 Performance budget only accumulates `<script src>`, missing entire vendor chunks (5.8KB vs 121.6KB)

**Phenomenon**: After removing ClientRouter, `scripts/gates/perf-budget.py` reports only 5.8KB for the article page's first-screen JS, passing the gate; the actual first-screen JS is 121.6KB.

**Root Cause**: Scripts only accumulate direct references to `<script src>` in the HTML, **missing entire vendor chunks**. After removing ClientRouter, the entry script is small, but the vendor code pulled in via static imports is not counted, rendering the measurement tool ineffective.

**Solution**: Recursively follow **static** imports (`from"./x.js"` / `import"./x.js"`) from each entry; dynamic `import()` is treated as lazy-loaded and not counted, and external CDN links are excluded. After correction: article 121.6 / list 114.7 / page 115.8 KB. The A6 15KB target was based on incorrect metrics and must be redefined accordingly. (D-0050)

### 4.2 Upstream lint failures cause subsequent gates to be skipped without showing red in the GitHub UI.

**Symptom**: The CI `test` job for `origin/main` has failed at the Lint step since `83d6e86`, with the subsequent type-check, unit, Atom gate, and Inventory gate **all skipped**—four gates are effectively down, but GitHub UI does not show them as red.

**Root cause**: The repo has no pre-commit hook (no husky/lint-staged); `format:check` only runs in CI. Each card worker uses write_file/patch to write directly to `.astro`/`.ts`; finalization only runs node gate scripts; formatting debt has accumulated across 38 files.

**Solution**: `prettier -w .` zero-out (per-file diff confirmed 37 files with no logic changes); pin `format` as the first rule on every card gate; record R-43 "skipped cannot count as PASS" in the ledger; no pre-commit hook (`.git/hooks` not in repo, multi-clone out of sync, creates "local green, CI red"). (D-0113)

### 4.3 e2e written but not in any workflow, equals no regression guard

**Symptom**: `e2e/pages-radio.spec.ts` 11 assertions all pass, but player deterministic assertions only ran locally; `/radio/` has zero coverage in CI.

**Root cause**: `ci.yml` only runs `design-atoms.*` / `pages.visual` / `pages-states.visual`, `a11y-pr.yml` route list also lacks `/radio/`. This does not contradict the literal claim "has e2e coverage", but fails on **regression guard**.

**Solution**: Treat "spec present in workflow command or route list" as the coverage criterion, not "file exists in repo"; either wire into CI (CI cost decision, needs PO) or explicitly document as "local-only, no regression guard", do not write as covered. (D-0172)

### 4.4 Probe uses bare string to judge element existence, misflags 439 files as red

**Symptom**: Probe checks page for feature by bare string; result 439 files all false-positive red (false red), investigation steered to "element everywhere on site".

**Root cause**: Bare string hits copy JSON, comments, `id`/`class` names, inline script variable names, **does not equal DOM node exists**. E.g. `site-player` string only appears in copy block `id="site-player-copy"`, while real `<site-player>` element count is 0.

**Solution**: Use DOM node regex (e.g. `<(site-player)\b`) to assert element, not bare string; split "element count" and "copy appearance" into two assertions. Reusable example is D-0174 artifact self-check: `<site-player` node 0, string only in `id="site-player-copy"` copy; production acceptance should also dual-check status code + content signature, not string search. (D-0178; criterion example see D-0174)

### 4.5 `A && B || true && C` left-associative, lets A failure be swallowed by `|| true`

**Symptom**: Build step A fails but whole command continues to C, pipeline looks normal, A error actually swallowed.

**Root cause**: Shell `&&` and `||` same precedence and left-associative, `A && B || true && C` actually parses as `((A && B) || true) && C`; `|| true` rewrites A failure to success, subsequent steps run normally.

**Solution**: Only add fault tolerance to explicitly tolerable steps, and group explicitly — e.g. D-0174 supplement note's `(fetch:all || true)` each wrapped in parentheses; contract-guarding normalize stays hard-fail. Complex conditions write stepwise with `if A; then B; fi`, don't rely on single-line `&&`/`||` chaining. (D-0178; fix example see D-0174 supplement)

### 4.6 Dependabot bumping `@playwright/test` does not sync the Playwright image tag or Linux visual baselines

**Phenomenon**: PR #77 (merge `00c31be5`) bumped `@playwright/test` from 1.66.0 to 1.66.1 (`9562e270`), but `.github/workflows/ci.yml:168` and `.github/workflows/visual-baseline-linux.yml:41` still pinned `mcr.microsoft.com/playwright:v1.66.0-noble`; follow-up `60c711b6` changed the image tag to v1.66.1 in workflows, docs and config, and `7d4923da` regenerated 78 Linux baseline PNGs (`e2e/__screenshots__/pages-linux/` 42 + `pages-states-linux/` 36).

**Root Cause**: Dependabot PRs only edit `package.json` and the lockfile; the Playwright image tag and the Linux baseline PNGs are maintained by hand elsewhere. The browser build follows the npm version and Linux baselines are compared pixel by pixel (`maxDiffPixels: 0`), so a bumped version leaves the image tag and baselines from the old browser build.

**Solution**: A dependabot PR that bumps `@playwright/test` is not merge-ready on its own. Sync every Playwright image tag in `.github/workflows/ci.yml`, `.github/workflows/visual-baseline-linux.yml`, docs and config, then regenerate the Linux baselines inside the matching image via `visual-baseline-linux.yml` (see `rules/visual-regression.md` §4.1).

Seen: 1 time (2026-12-25).

### 4.7 After switching to local articles and English-only routes, e2e, workflows and gates still hardcode the old content-repo snapshot

**Phenomenon**: `b07e98ed` changed `e2e/pages-archives.spec.ts:53`, `e2e/pages-tags.spec.ts` and `scripts/gates/perf-budget.py:45` from `/tags/DOCKER/` to `/tags/MARKDOWN/` and rewrote `e2e/pages-404.spec.ts:103-117` to intersect `popular.json` with local articles and skip on an empty intersection; `5f728309` removed the legacy `/en/` route from `.github/workflows/a11y-pr.yml` `ROUTES` and `package.json:79` `audit:a11y:smoke`; `0d786741` deleted `src/pages/en/**` and enabled tracked local articles under `src/content/article/`.

**Root Cause**: e2e specs, workflows and gate scripts encoded concrete tags, route lists and counts from the old private content repo. After the content source moved to local articles and the default locale became `en`, those expectations no longer hold, so gates judge against a false premise.

**Solution**: Derive expectations from the current build or the local content (or skip when the expected intersection is empty) instead of hardcoding old content-repo tags, route lists or post counts. After changing the content source or language routes, scan `e2e/`, `.github/workflows/` and `scripts/gates/` for old content and route references. (Also seen on 2026-12-22 for `verify-build` post-count snapshots; one more date reaches the §9 promotion threshold.)

Seen: 2 times (2026-12-22, 2026-12-25).

### 4.8 Export rewrite rules match Chinese full-width parentheses and wording, leaving markers after documents are translated to English

**Phenomenon**: `aeb061b9` changed `scripts/export-public.mjs:312` from `/≥ 4\.5(D-0104)/g` to `/≥ 4\.5\s*[(]D-0104[)]/g` and added rule `doc-drift-decision-marker-note` at `:318` for `` `--color-fg-default` `` with `(D-0104)`. The English docs use half-width `(D-0104)` (`src/pages/design/_docs/data/alert.json:136,144`), which the old regex did not match, so the decision marker survived in the public export (`D-xxxx` is a residual category, `scripts/export-public.mjs:1600`).

**Root Cause**: The rewrite regexes were written against the Chinese source wording and full-width punctuation; translating the document changes the text while the rules stay, and no test covers the English form.

**Solution**: Do not depend on full-width punctuation or a single language in export rewrite and de-personalization rules; accept both full-width and half-width parentheses (or match structurally), cover both Chinese and English wording, add tests for the rules, and re-check the rules whenever the source documents are translated or reworded.

Seen: 1 time (2026-12-25).

### 4.9 Quote toolbar hides on `selectionchange` fired during `pointerdown`, and the click action is lost

**Phenomenon**: `41837cd0`; `src/scripts/quote-selection.ts:210` adds a `holding` flag, `:230` returns early in `onSelectionChange` while `holding` is true, `:242-248` set `holding` in `onPointerDown` when the pointer lands inside the toolbar and clear it in `onPointerUp`, and `onViewportChange` (`:251-260`) re-shows the toolbar while a selection exists instead of always hiding it; `e2e/pages-article.spec.ts:52` adds `animation:none !important` to the no-transition style injected before theme switches.

**Root Cause**: The browser fires `selectionchange` during the `pointerdown` phase; `onSelectionChange` saw a changed or empty selection and called `hideToolbar` before `click`, so the toolbar disappeared and the click action was lost. Viewport scroll or resize also hid the toolbar while the selection was still intact, and theme transition animation affected axe timing in the same spec.

**Solution**: For a floating toolbar driven by selection state, keep it visible when `pointerdown` lands inside the toolbar (hold flag, released on `pointerup`) so `selectionchange` cannot hide it before `click`; on viewport changes, show the toolbar again when a selection still exists and hide it only when the selection is gone.

Seen: 1 time (2026-12-25).

### 4.10 axe `color-contrast` cannot judge transparent HTML labels inside SVG `foreignObject`; mermaid labels turn pages-article axe red

**Phenomenon**: `d3fde8a6`; `src/components/Layout/MermaidRenderer.astro:49-63` sets the background of every `foreignObject > div` label to the computed `fill` of its node shape (`getComputedStyle(shape).fill`).

**Root Cause**: mermaid label divs are transparent and sit inside an SVG `foreignObject`; axe cannot infer the real background behind the label and reports `color-contrast incomplete`, so the pages-article axe check fails on the mermaid diagram.

**Solution**: When axe reports `color-contrast incomplete` for HTML labels inside an SVG `foreignObject`, set the label background to the computed fill of the node shape underneath. This does not change the rendering, and do not use site tokens (they conflict with mermaid's default light nodes in dark theme); skip shapes whose fill is empty, `none` or `transparent`.

Seen: 1 time (2026-12-25).

### 4.11 HTML tag sanitization does a single replacement pass; strip nested tags in a loop until stable and remove residual `<>`

**Phenomenon**: `2b46cd72` added `sanitizeComment` in `scripts/fetch-douban.mjs` with one `.replace(/<[^>]*>/g, "").replace(/[<>]/g, "").trim()` pass; follow-up `c3fe2be4` changed it (`scripts/fetch-douban.mjs:72-78`) to `while (/<[^>]*>/.test(out)) { out = out.replace(/<[^>]*>/g, ""); }` before `.replace(/[<>]/g, "").trim()`.

**Root Cause**: A single replacement pass states no fixed-point guarantee: sanitization is only safe when re-running the pattern on the output changes nothing. With the current `<[^>]*>` global pattern one pass already happens to produce the same output as the loop, so the loop guards against future pattern narrowing (for example stripping only known tag names) or regex-engine differences that let nested input like `<scr<script>ipt>` leave a fragment that re-forms into a tag; no regression case pins nested input today.

**Solution**: Sanitize untrusted HTML fragments by stripping tags in a loop until the intermediate output contains no match, then remove any residual `<`/`>` characters; add a regression case with nested tag input (`<scr<script>ipt>`) so a later pattern change cannot silently reopen the bypass. (D-0313)

Seen: 1 time (2027-01-01).

### 4.12 URL validation checks only protocol and same-origin; the returned URL still needs `<>` stripping before it enters a DOM sink

**Phenomenon**: `774505f0` added `safeResultUrl` in `src/utils/search-template.js:125-134` (checks `http:`/`https:` and same origin, then returns `target.pathname + target.search + target.hash`) and `e2e/security-url-guard.spec.ts`; follow-up `8580fc87` changed the return at `src/utils/search-template.js:131` to `(target.pathname + target.search + target.hash).replace(/[<>]/g, "")`.

**Root Cause**: Scheme and origin checks reject `javascript:` and cross-origin URLs, but they are not HTML/JS sanitizers: `safeResultUrl` results come from DOM `data-url` attributes and are assigned to `window.location.href` / `window.open`, so code scanning `js/xss-through-dom` kept flagging the flow even though `new URL` percent-encodes literal `<`/`>` in `pathname`/`search`. Adding the global `<>` strip on the return value gives the query the metacharacter sanitizer it recognizes and makes the returned string safe to splice into attributes.

**Solution**: When a validator's output is written into HTML attributes or DOM sinks, besides scheme and same-origin checks strip or encode attribute-breaking characters (`<`, `>`, quotes) in the returned string itself, so callers can splice it without extra escaping; keep the guard spec covering the search `data-url` and bangumi `data-src` paths (`e2e/security-url-guard.spec.ts`). (D-0314)

Seen: 1 time (2027-01-01).

### 4.13 Escaping separators in generated Markdown or JS text without escaping backslashes first

**Phenomenon**: `04feda66` fixed three generators in one commit: `scripts/export-public.mjs:2380` runs `e.sample.replace(/\\/g, "\\\\")` before `.replace(/\|/g, "\\|")`; `scripts/generate-icons.js:283` runs `svg.replace(/\\/g, "\\\\")` before `.replace(/'/g, "\\'")`; `scripts/report-data-freshness.mjs:155-159` `mdCell` runs `.replace(/\\/g, "\\\\")` at `:157` before `.replace(/\|/g, "\\|")` at `:158`.

**Root Cause**: Escaping only the delimiter (`|` in a Markdown table cell, `'` in a JS string literal) turns an existing backslash plus the newly inserted escape into `\\|` or `\\'`, which changes the rendered table cell or the string literal value; gates check generated files' structure and counts, not the decoded text semantics, so the corruption is invisible.

**Solution**: When writing a value into generated Markdown or a JS string literal, escape backslashes first (`\` → `\\`) and then the delimiter (`|` → `\|`, `'` → `\'`); verify generators with a sample containing backslashes and check the decoded output. (D-0315)

Seen: 1 time (2027-01-01).

### 4.14 `actions/cache` in a `contents: write` workflow caches default-branch-scoped files, triggering cache poisoning alerts

**Phenomenon**: `0f17ba76` removed the `Cache OG image fonts` step (`actions/cache@v6`, `path: .astro/fonts`, `key: og-fonts-v1-${{ hashFiles('packages/og-image/src/route.ts') }}`, `restore-keys: og-fonts-v1-`) from `.github/workflows/visual-baseline-linux.yml`, which declares `permissions: contents: write` at `:27-28`; the step had been added by `34754ce7` and was the target of code scanning alert #1 (`actions/cache-poisoning/direct-cache`).

**Root Cause**: `actions/cache` entries can be written from a low-privilege branch or PR and restored by a privileged workflow; in a `contents: write` workflow the restored cache content (here fonts under `.astro/fonts`) becomes trusted input to a job that can write to the repository, and the `restore-keys` prefix widens restore beyond the exact key. The tree still caches `.astro/fonts` with `actions/cache@v6` in `a11y-nightly.yml`, `a11y-pr.yml`, `ci.yml`, `deploy-matrix.yml`, `deploy.yml` and `perf.yml`, none of which has `contents: write`.

**Solution**: Do not use `actions/cache` to restore default-branch-scoped writable cache directories (such as `.astro/fonts`) in a workflow or job with `contents: write`; fetch the files from a fixed source, verify them read-only, or move the cache use to a job without write permission. Check the workflow's `permissions` block before adding `actions/cache`. (D-0316)

Seen: 1 time (2027-01-01).

### 4.15 Gate regexes parsing HTML miss whitespace/attributes in closing tags and case variants, undercounting inline script bytes

**Phenomenon**: `986023cf` changed the inline script regex in `scripts/gates/perf-budget.py` (now `:116`) from `</script>` to `</script[^>]*>`, and follow-up `a543b8f5` added `re.I` to the same line; in the same PR `cab98bae` replaced the dynamic status-marker regex in `scripts/visual/build-state-baseline.mjs` with literal matching (`hasUnquotedMarker` / `hasStateMarker` at `:76-91`, called at `:128`).

**Root Cause**: HTML end tags may carry whitespace or attributes (`</script >`) and tag names are case-insensitive (`</SCRIPT>`); a pattern matching only the exact lowercase `</script>` skips those closing tags, so the measured `inline_js` bytes are undercounted and the perf-budget gate runs looser than the real payload.

**Solution**: When a gate script parses HTML with regex (for example counting inline `<script>` content), allow attributes and whitespace in the closing tag (`</script[^>]*>`) and add the case-insensitive flag (`re.I`); prefer an HTML parser when the measurement is load-bearing, or at least pin fixtures for uppercase, attribute-bearing and whitespace-bearing closing tags so the regex cannot silently loosen. (D-0317)

Seen: 1 time (2027-01-01).

---

## 5. Docker and build environment

### 5.1 Mount host `node_modules` in Linux container, rolldown native binary crashes directly

**Symptom**: In `mcr.microsoft.com/playwright:v1.63.0-noble` container generating Linux visual baseline, reusing host `node_modules` makes the build fail directly with `✗ empty build failed`.

**Root cause**: `rolldown` is native binary, macOS build cannot execute in Linux container; platform-specific optional deps in `node_modules` also won't reinstall just because container changed.

**Solution**: Use named volume for Linux deps — `-v zcblog-linux-nm:/work/node_modules`, run `pnpm install --frozen-lockfile` inside container (35.6s); don't mount host dir. After generation, run second pass without `--update-snapshots` to verify stability (36 passed / maxDiffPixels 0). (D-0173)

### 5.2 After rollback, direct request for deleted static file still returns 200 because edge object cache remains

**Symptom**: In rollback drill, switch deployment from B back to A, then directly request static file only B had — still returns 200, looks like "rollback didn't take effect".

**Root cause**: CF Pages rollback only switches deployment pointer; edge node object cache still holds old file; status code cannot prove which artifact is current.

**Solution**: Add `?x=<ts>` to acceptance URL to bypass cache, confirm deleted file becomes 404; measure rollback RTO via API (measured 0.6s, edge seconds to take effect). Deployments involving "delete file" must include cache-bypass param in acceptance. (D-0060)

---

### 5.3 Regenerate Linux visual baseline locally: host locale and content cache make "unchanged pages" also turn red

**Symptom**: In `mcr.microsoft.com/playwright:v1.65.0-noble` regenerate `pages-linux` baseline, only `/projects/` has expected change, `/archives/` 6 images also report diff. Delete `.astro` content cache and rerun, archive still red; diff concentrated in "popular tag cloud", tag order changed (same-count tags relative order different).

**Root cause**: Two things stack. ① Tag cloud same-count sort uses `a[0].localeCompare(b[0])`, result depends on build process locale: local `LANG=zh_CN.UTF-8`, CI container is `C.UTF-8`, so same data sorts two ways; ② `node_modules/.astro/data-store.json` persists entries across `CONTENT_ARTICLE_BASE` switches, fixture build and full build cross-contaminate (measured full build once dropped to 481 pages, tag stub 0).

**Solution**: Local baseline must do both steps — first `rm -f node_modules/.astro/data-store.json`, then build fixture with `LANG=C.UTF-8 LC_ALL=C.UTF-8 pnpm visual:build:pages`; container also carries same `LANG/LC_ALL`. After fix check `git status`: only target page PNG should change, archive/home etc. unrelated pages must be byte-identical. Before full build, delete data-store again, else fixture content leaks into `dist/`. (D-0144 `git add` preflight and D-0173 platform rules unchanged)

---

## 6. Deployment and domain

### 6.1 `SITE_URL` set only for IndexNow not for Build, canonical/sitemap silently points to old site

**Symptom**: After site switches to `zcblog-v2.pages.dev`, every page's `<link rel="canonical">`, `robots.txt` Sitemap, `sitemap-0.xml` 114 `<loc>` all point to the canonical origin; pages themselves accessible, HTTP all 200.

**Root cause**: In `deploy.yml` `SITE_URL` only set in IndexNow step, **Build step didn't pass it**; `astro.config` canonical / sitemap / robots all read it, fallback to `src/config/site.ts:78` default `https://example.com` when missing. `demo.yml` is actually correct (`SITE_URL: ${{ env.DEMO_URL }}`).

**Solution**: Build step explicitly add `SITE_URL: https://zcblog-v2.pages.dev`; acceptance checklist must include `<head>` meta (canonical / og:url / robots / sitemap), not just HTTP 200 and DOM nodes. Consequence is not "wrong links" but "new site actively hands authority to old site", search engines treat as duplicate content and don't index. (D-0175 supplement)

### 6.2 Acceptance only checks status code and DOM nodes, misses "node present but content months old"

**Symptom**: Home, article, `/radio/` six key paths all 200, DOM features match, but `douban.json` (5-29), `albums.json` (5-07), `bangumi.json` (6-22) are months-old static snapshots.

**Root cause**: Acceptance criteria only "HTTP status + page has node", no time dimension; worse, six fetch scripts (talks/douban/friends/bangumi/popular/site-stats) all `process.exit(0)` when missing env vars, CI forever green. This failure mode **no error, no blank, no fail**, can persist indefinitely.

**Solution**: Site acceptance three questions — ① accessible (status) ② page correct (DOM/text feature) ③ **content fresh (`src/data/*.json` git date/timestamp vs upstream)**. Skip third, first two all green can still be rotten site; also separate "section empty" from "section has content but stale", fix priority completely different. (D-0175 supplement)

### 6.3 Production site only builds zh/en, treating 8 locales' 404 as fault would misjudge

**Symptom**: `https://zcblog-v2.pages.dev/ko/`, `/ja/`, `/de/` 8 locale paths all return 404, looks like deployment missing artifacts.

**Root Cause**: `deploy.yml` does not set `I18N_LOCALES`, and `src/utils/i18n.ts:49`'s `defaultBuildLocales = ["zh","en"]` determines production only builds routes for these two languages; `I18N_LOCALES=all` only appears in `a11y-nightly.yml:95`. Three pieces of evidence corroborate this: the production sitemap contains 36 en `<loc>` entries out of 115 total, with 0 for other languages; the homepage `<link rel="alternate">` only serves zh / en / x-default; and the response body MD5 for `/` and `/en/` matches this deployment's alias.

**Solution**: Deploy acceptance checks only `/` and `/en/`; 404 for other languages is expected. To verify all languages, use `I18N_LOCALES=all pnpm build:ci` for a local build or check a11y-nightly artifacts; do not treat production 404s as defects.

---

## 7. macOS/BSD and Git toolchain

### 7.1 macOS's built-in BSD grep does not support `-P`; `\u` is treated as a literal.

**Symptom**: On macOS, using `grep -P` for Unicode/Chinese matching does not work as expected: `-P` is unsupported, `\uXXXX` is treated as the literal `uXXXX`, and matches are empty or the command errors out.

**Root cause**: macOS ships with BSD grep, compiled without PCRE support, so `-P` does not exist; `\uXXXX` is not a POSIX regex escape, so it treats `\u` as the literal `u`.

**Solution**: Use portable syntax such as `rg` (ripgrep), `perl -CSD -ne`, or POSIX character classes `[[:alpha:]]`. Do not assume GNU grep in gate scripts or one-off probes; commands verified locally must also run on CI Linux. (D-0178)

### 7.2 `.gitignore` only recognizes `#` comments; writing `/* */` will cause files to be incorrectly matched as patterns.

**Phenomenon**: Writing `/* ... */` comments following standard coding practices in `.gitignore` results in the commented paths still being ignored, or the comment block itself being treated as a match pattern, incorrectly affecting files that should be tracked.

**Root cause**: `.gitignore` comments only support line-start `#`; `*`, `/`, `?` are all pattern syntax, `/* */` gets parsed as a match rule, not a comment.

**Fix**: Use `#` for all comments; after changes, use `git check-ignore -v <path>` to see which rule actually matched, don't guess. Same issue applies to `.dockerignore`, `.prettierignore` and other ignore files. (D-0178)

### 7.3 macOS case-insensitive, Git case-sensitive, Astro slug lowercases; mixed-case filenames misjudged as missing and collide URLs

**Symptom**: Content repo's `typoraImg-tool.md` (uppercase I) and v2's `typoraimg-tool.md` (lowercase i) treated as "missing one article", actually same file; also, two filenames differing only in case collide into same URL.

**Root cause**: macOS filesystem case-insensitive, locally appears as one file; Git case-sensitive, index can have two paths. Meanwhile Astro glob loader lowercases filenames when generating slugs (`dist/article/` and production sitemap both all-lowercase), so `typoraImg-tool` and `typoraimg-tool` end up as same URL.

**Fix**: When checking "missing articles", first `git ls-files` to see actual case, don't rely on Finder or local paths; standardize new article filenames to lowercase to avoid misjudgment and URL conflicts from mixed case. (D-0174; D-0036)

### 7.4 Symlink root `node_modules` into temp monorepo, `pnpm exec` purges real repo via realpath

**Symptom**: To let `changeset pack` in temp monorepo find deps, symlinked root `node_modules` into it; `pnpm exec` then cleaned via realpath, purging **real repo**'s `node_modules` (happened and recovered).

**Root cause**: pnpm resolves symlinks to the real path then runs cleanup/install; operations in temp dir actually affect real repo; symlink looks like "borrowing" but exposes target dir to writes.

**Fix**: In temp copy, modify `package.json` to remove `prepack`, don't symlink deps; ensure real repo has three packages `dist/tokens.css` present (run `build-packages.mjs` if missing). Added to `docs/release.md` known limitations — don't symlink writable dirs into temp workspaces. (D-0122)

---

## 8. Services & Credentials

### 8.1 `DISPATCH_PAT` only covers one repo, dispatch to another repo fails

**Symptom**: After adding `notify.yml` to article repo, dispatching `repository_dispatch` to `zcblog-v2` fails; v2 auto-sync never actually triggered.

**Root cause**: `DISPATCH_PAT` (created 2026-05-30) only covers `smart-chou/zcblog`, lacks `zcblog-v2` permissions; `notify.yml` only dispatched to old repo. Superficially "auto-notify configured", but target repo receives nothing.

**Fix (2026-12-19 done)**: Owner creates fine-grained PAT `DISPATCH_PAT_V2` (only `zcblog-v2`, Contents: Read and write), sets as content repo `zcblog-articles` secret; content repo `notify.yml` restores zcblog-v2 dispatch step (content repo commit `5a9da39`, token uses `secrets.DISPATCH_PAT_V2`), step `exit 1` if secret empty or dispatch fails (failure now visible post-fix, no longer swallowed by warning). Verified content repo re-run `Notify sites` succeeds, zcblog-v2 `repository_dispatch (articles-updated)` Deploy run publishes to `zcblog-v2.pages.dev`. Historically (D-0175) v2 could only rely on its own `push main` auto-deploy, manual `gh workflow run deploy.yml` after article updates; that's now covered by above fix; an article repo push now also dispatches the legacy site and zcblog-v2.

**Renewal reminder**: fine-grained PAT has expiry; after expiry `Notify sites` step 2 will `exit 1`; renewal only needs expiry change on PAT page, secret value unchanged. If token recreated, must re-`gh secret set DISPATCH_PAT_V2`.

### 8.2 CF API token lacks purge permissions, so HTML edge cache can only be set to 300s.

**Phenomenon**: Attempting to follow the zone default of setting HTML edge cache to 7200s results in `POST /purge_cache` returning **401**; without purge capability, readers may see old pages for an extended period after a release.

**Root Cause**: The API token lacks purge permissions, preventing active cache clearing; without purge, the worst-case stale window must be reduced to a level that can be managed manually.

**Solution**: Use 300s edge cache for HTML and continue to bypass cache for feeds; treat 300s as the only safe value under current constraints until purge permissions are resolved (before increasing to 3600s). Save a JSON snapshot (`docs/_data/cf-cache-rules-before-*.json`) before changing cache rules to allow a single PUT to restore it. (D-0047)

---

## 9. Retrospectives and Promotion (Seen)

- **Record Format**: Add one line of `Seen: N times (YYYY-MM-DD, YYYY-MM-DD, …)` at the end of each new issue; use the actual observed date; if multiple occurrences on the same day, count as 1 date and note frequency as "Same day ×k"; for the first record, use the first seen date + `Seen 1×`.
- **Promotion Threshold**: Once a pattern appears on **3 different dates**, it is promoted to a rule (written to `rules/<domain>.md` or implemented as a machine gate), and `Promoted → <target>` is appended to the original entry; if the threshold is not met, only record Seen in the original entry without promotion.
- **Historical Entries**: Existing 28 entries without Seen records remain unchanged; do not retroactively add dates or counts. New issues from this decision forward must follow the above format.
- **Writer**: Before daily retrospective automation is implemented, `Seen` is filled manually when new issues arise; after automation is implemented, maintain it according to automation standards.

---

## 10. Governance documents

### 10.1 Writing transient state (uncommitted / not pushed / draft / `Implemented on dev`) into the append-only decision log

**Phenomenon**: Decision-log entries record branch, commit, push, PR draft or local-workspace state at the moment of writing (e.g. D-0297 Status `Implemented on dev; PR #76 was converted to draft before the first push`, D-0293–D-0295 `uncommitted` / `not pushed`). Once the branch merges or the PR is marked ready, the recorded state is permanently wrong because the log is append-only.

**Root Cause**: The decision log has no rule separating settled decisions from transient delivery state, and no gate checks entry wording, so authors copy the live status into the record.

**Solution**: Write only decisions and landed outcomes that will not change; put transient state in Orca items or status files (`CURRENT.md`). Correct an existing entry only by appending a new record that references it; never edit the old entry. See `rules/project-rules.md` §10.

Seen: 3 times (2026-12-21, 2026-12-22, 2026-12-24).
Promoted → `rules/project-rules.md` §10 (2026-12-24).

### 10.2 Bulk translation or comment cleanup rewrites append-only decision-log history entries

**Phenomenon**: PR #76 (merge `9d56cb07`) rewrote `docs/governance/decision-log.md` history entries wholesale into English (+4252 / −4227 lines against its first parent `ff0c1c3f`), and `d1547ab4` also changed old entries (e.g. `:137`). Build, lint and every gate stay green because no gate compares old entries.

**Root Cause**: The append-only rule lives only in the file header (`decision-log.md:3`); bulk translation and comment-cleanup passes treat the log as ordinary Markdown prose, and no gate detects edits to existing lines.

**Solution**: Never translate, clean up or reword existing decision-log entries. Correct an old decision only by appending a new record that references the entry it overturns. When an English rendering is needed, add a new note or appendix instead of rewriting the original. Any bulk translation pass must exclude `docs/governance/decision-log.md` and check `git diff` for edits to existing lines before commit.

Seen: 1 time (2026-12-24).

### 10.3 Bulk translation rewrites technical literals and standard terms in comments and docs

**Phenomenon**: Translation of comments and docs silently replaced technical literals: `src/styles/global.css:23` changed `(AA)` (WCAG contrast level) to `(A8)`, and `docs/governance/decision-log.md:137` changed `"noindex, nofollow"` to `"not indexed, not linked"`. Prettier and every gate stay green because comments and prose are not asserted.

**Root Cause**: Translation treated technical literals, standard terms and directives as prose; no protected-term list exists to check them, and CI cannot detect semantic drift in comments or Markdown.

**Solution**: Keep technical literals, standard terms and directives verbatim during translation — WCAG levels (`AA`, `AAA`), robots directives (`noindex, nofollow`), code identifiers, commands, attribute and property names — and check each file against a protected-term list instead of relying on prettier/CI. Correcting a mistranslated comment is allowed; a mistranslated historical decision-log entry is corrected only by appending a new record (see 10.2).

Seen: 1 time (2026-12-24).
