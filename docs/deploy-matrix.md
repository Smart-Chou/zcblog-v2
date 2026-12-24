# Three-deployment matrix (M3-7)

Same source code, built and artifact-asserted on three targets: **GitHub Pages / Cloudflare Pages / Vercel**.
This article only describes "how the same artifact adapts to three platforms", no actual deployment, secrets, or platform project setup involved.

- Matrix scope source: `docs/governance/21-m3-plan.md` §5 (v1.0, D-0116 frozen)
- Adaptation layer implementation: `scripts/deploy-matrix.sh`, `scripts/gates/verify-deploy-artifacts.mjs`, 
  `public/_redirects`、`vercel.json`、`astro.config.mjs`（`SITE_URL` + `tagRedirectStubs`）
- CI: `.github/workflows/deploy-matrix.yml` (matrix three jobs, build + assert only, **no deploy**)

## 1. One command

```bash
bash scripts/deploy-matrix.sh                  # Run all three targets → print 3/3 target PASS at end
bash scripts/deploy-matrix.sh --target vercel  # Single target (used by each CI job)
```

Script does identical things for each target, only env vars differ:

```bash
SITE_URL=https://<host> NODE_OPTIONS=--max-old-space-size=4096 pnpm build:ci
node scripts/gates/verify-deploy-artifacts.mjs dist --target <target> --expect-site "$SITE_URL"
cp -R dist "$MATRIX_OUT_DIR/<target>/dist"      # Three builds share dist, assertion evidence must be archived
```

At end, each of the three archived artifacts runs gate again, so `3/3 target PASS` means "three different dists all pass",
Not "same dist checked three times".

Domain can be overridden via env var (in CI it's repo Variables):

| Goal | Variable | default |
| --- | --- | --- |
| GitHub Pages | `GH_PAGES_HOST` | `example.github.io` |
| Cloudflare Pages | `CF_PAGES_HOST` | `example.pages.dev` |
| Vercel | `VERCEL_HOST` | `example.vercel.app` |

## 2. Matrix

| Item | GitHub Pages | Cloudflare Pages | Vercel |
| --- | --- | --- | --- |
| Build command | `pnpm build:ci` | Same as left | Same as left (explicitly specify `buildCommand` of `vercel.json`) |
| Build-time differences | `SITE_URL` | Same as left | Same as left |
| base path | `/` | `/` | `/` |
| Artifact directory | `dist` | `dist` | `dist`（`outputDirectory`） |
| Cache capability | **None** (Pages does not support custom response headers) | Strong (`public/_headers`) | Medium (`vercel.json` `headers`) |
| 301 capability | None (build-time meta-refresh stub only) | `public/_redirects` | `vercel.json` `redirects` |
| Deployed this time | No | No | No |

The three target artifacts share the **same structure**: `dist/_headers`, `dist/_redirects`, `dist/tag/<tag>/index.html`
The stubs are all present because they are a source-level adaptation layer (`public/` and `astro.config.mjs`), not platform project configuration;
Each platform only interprets the parts it recognizes; the rest is served as static files (harmless).

## 3. Three implementations of `/tag/:tag` → `/tags/:tag/`

The canonical address is `/tags/<tag>/`; `/tag/<tag>/` is the legacy entry point. The capability differences between the three platforms are most visible here:

1. **GitHub Pages**: no server-side redirect capability at all. `astro.config.mjs`'s `tagRedirectStubs`
   Integrated after `astro:build:done`, it reads the produced `dist/tags/<tag>/` and writes one per tag
   `dist/tag/<tag>/index.html`（`<meta http-equiv="refresh">` + `rel=canonical` +
   `robots=noindex`). Stubs are not in the sitemap and not in the pagefind index.
2. **Cloudflare Pages**: `public/_redirects`, 4 rules, `301`.
3. **Vercel**: `vercel.json`'s `redirects`, the same set of 4 rules, `301`.

**Consistency is enforced by the gate** (`verify-deploy-artifacts.mjs`):

- Rules in `_redirects` and `vercel.json` are compared one by one (source, target, status code, after normalizing trailing slashes);
- No rule's target may be matched by any other rule — otherwise it is a double hop (two 301s);
- The stub for every tag must exist, with `url=/tags/<tag>/`, `noindex`, `canonical` pointing to the injected domain;
- Target addresses of tag rules are spot-checked on disk (to avoid rules pointing to 404s).

> Semantic difference (must know): HTTP 301 is a permanent migration recognized by search engines; meta-refresh is page-level only
> Redirect hint, weight transfer is much weaker. `/tag/*` on GH Pages is this floor, accept it or don't use GH Pages.

## 4. Platform limitations that must be documented

### 4.1 Only supports root-path deployment (no `user.github.io/repo/` subpath)

Static links are **root-absolute path** style, did not go through Astro's `BASE_URL`:

```bash
grep -rn 'import.meta.env.BASE_URL' src | wc -l   # Measured 0
grep -rn 'href="/' src --include=*.astro | wc -l  # Measured 46 (varies with theme evolution)
grep -rn 'url("/' src --include=*.css | wc -l     # Measured 4
```

To support subpath, need to change these ~50 places to `BASE_URL` concatenation and re-run build/axe/visual baseline;
M3 explicitly not doing (D-D decision ①). Gate has an assertion for `无 <base href>` to prevent someone from thinking they fixed it
by changing `base` config — that would only misalign all site-internal absolute links.

GH Pages prod uses custom domain, CF Pages and Vercel are all root domains, so subpath is not a prerequisite for any real target.

### 4.2 GitHub Pages has no response headers and no 301

- `dist/_headers` will be published as-is, but GH Pages **does not interpret** it: `/assets/*`'s
  `immutable` long cache, HTML's `must-revalidate` both do not take effect on GH Pages.
- `/tag/*` can only rely on stubs (see §3), `/blog`, `/en/blog` likewise rely on `astro.config.redirects`
  Generated meta-refresh stub.
- Conclusion: GH Pages is just an "accessible" target, not an "optimal cache/redirect" target.

### 4.3 Waline comments still on Vercel

Comments are runtime cross-origin requests (`@waline/client` direct connect to waline service on Vercel), unrelated to static artifacts:
Switching hosting targets doesn't require migrating the comment service, and the three-target build doesn't produce three copies of comment data.

## 5. Gate checks (`verify-deploy-artifacts.mjs`)

```
node scripts/gates/verify-deploy-artifacts.mjs dist --target gh-pages|cloudflare|vercel \
     [--expect-site https://host] [--repo .]
```

| Group | Assertion |
| --- | --- |
| A0 | `dist/index.html` exists |
| A1 | canonical origin matches the injected `SITE_URL`; `sitemap-index.xml` same origin; no residual default domain in artifacts |
| A2 | `_redirects` resolvable, no `/*` fallback, all 301s, matches `vercel.json` item by item, no chained redirects |
| A3 | `/tag/*/` stub count = tag page count, each entry's content (target / noindex / canonical) correct; rule targets sampled to disk |
| A4 | `astro.config.redirects`'s `/blog`, `/en/blog` meta-refresh stub exists and target is correct |
| A5 | `dist/_headers`：`/assets/*`、`/_astro/*` immutable，HTML must-revalidate |
| A6 | No `<base href>` (root-only premise) |
| A7 | Target-specific: GH Pages → `404.html` + full stub coverage; CF → `_redirects` 4 rules + `_headers`; Vercel → `buildCommand`/`outputDirectory`/`NODE_OPTIONS`/`headers`/4 rules `redirects` |

Any ✗ → exit 1; the last line is `RESULT PASS|FAIL target=... site=... stubs=n/m fails=n`.

## 6. CI

`.github/workflows/deploy-matrix.yml`：`matrix.target: [gh-pages, cloudflare, vercel]`，
Each job runs only its own target (`--target`), so on success it prints `1/1 target PASS`; three jobs
All green means "the three-target matrix holds". `fail-fast: false`; one platform going red doesn't affect the other two's conclusions.

Cost (measured locally on 2026-11-05, `/usr/bin/time -p`): cold cache single run 6m06s, warm cache 1m16s–4m02s;
A full-matrix run `real 445s` (255s / 102s / 88s); archived re-verification adds ~3s per target. Three CI jobs in parallel,
Wall clock roughly equals the slowest job. `paths` only includes inputs that change artifacts
（`src/**`、`packages/**`、`apps/**`、`public/**`、`astro.config.mjs`、`vercel.json`、
dependency list, the two scripts on this card); pure documentation changes don't trigger (R-49).

Known limitation: content lives in the private repo `Smart-Chou/zcblog-articles`, so the job needs `ARTICLES_PAT`.
Fork PRs can't get the secret and fail at the checkout stage — this repo's PRs all come from branches, not forks, so not handled for now.

## 7. Known gaps (out of scope for this card)

1. `/en/tags/<tag>/` detail pages aren't currently generated (English tags only have index pages), so `/en/tag/:tag`'s
   two rule targets point to 404 for now. The rules are kept to align with historical URLs; adding English tag pages is content-side work.
2. Vercel's `headers` only writes the HTML `must-revalidate` (plan wording: "M3 only writes this one").
   Moving the immutable rules of `/assets/*` and `/_astro/*` to Vercel as well is platform tuning — separate card.
3. Platform-side project settings (build commands, environment variables, domains) are never automated in this repo: this card doesn't touch CF/Vercel
   project settings, nor performs any actual deploys.
4. `<link rel="sitemap" href="https://marxchou.com/sitemap-index.xml">` currently hard-coded in layout
   component (`src/` layer), not covered by `SITE_URL` overlay; article's `https://marxchou.com/cdn-cgi/image/...`
   Same applies to content-side CDN resources. Neither affects whether the artifact can meet the three targets, but after switching to a custom domain
   sitemap links will point back to the production domain — belongs to the subsequent card of layer `src/`, not within this card's file boundary.
