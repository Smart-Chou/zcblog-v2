# Production cutover plan: v2.1.0 preview first

- Status: preview live (2026-11-06); **production site not switching (PO decision, 2026-11-06)**; this phase and subsequent **do not touch production**
- Date: 2026-11-06
- Theme version: `v2.1.0` (release point `7c57b92`, code HEAD `7b19ca6`)
- Applicable repos: dev `Smart-Chou/zcblog-v2`; content `Smart-Chou/zcblog-articles`; prod `Smart-Chou/zcblog` (**read-only, keep as-is**)

## 0. Not in this phase

- No push `Smart-Chou/zcblog` of `main` / `v2-merge`;
- No changes to `marxchou.com` DNS, GitHub Pages, Cloudflare production cache rules;
- No deployment of Cloudflare Pages **production branch**, only preview branch;
- No merge of M4 npm release.

## 1. Starting facts (verified)

| Item | Fact |
| --- | --- |
| Production repo `zcblog/main` | `1d6843b` (lightbox fix, legacy v2 baseline) |
| Dev repo `zcblog-v2/main` | `7b19ca6`, tag `v2.1.0` points to `7c57b92` |
| Code gap | `git rev-list --count main..v2/main` = **95**；`git diff --stat` = **533 files / +61,867 / −3,284** |
| Content conflict | `src/content` / `src/assets` changes **0** (content injected by `zcblog-articles` at build time) |
| Preview site | `https://zcblog-v2.pages.dev` accessible (Cloudflare Pages project `zcblog-v2`) |
| Production Site | `https://marxchou.com` normal (GitHub Pages + CF edge cache) |

## 2. Preview policy

**No merge in `zcblog` repo**. Preview builds only from dev repo `v2.1.0`, using production content repo, artifacts pushed directly to Cloudflare Pages preview branch:

```text
zcblog-v2 @ v2.1.0
  + zcblog-articles (read-only checkout, copied at build time)
  + SITE_URL=https://<preview-branch>.zcblog-v2.pages.dev
  → pnpm build:ci
  → wrangler pages deploy dist --project-name zcblog-v2 --branch preview/v2.1.0
```

- Preview branch deployment does not replace `zcblog-v2.pages.dev` production version;
- Production repo, production domain, GH Pages unchanged;
- Preview URL as sole review entry; production merge discussed only after acceptance.

### 2.1 Credential Prerequisites

Direct upload requires one of the following:

1. `CLOUDFLARE_API_TOKEN` (Pages:Edit, minimum scope `Cloudflare Pages:Edit`); or
2. Interactive `npx wrangler login` (OAuth, current `~/.wrangler/config/default.toml` token expired).

Local machine currently only has CF token with DNS/Cache permissions, which **cannot** be used for Pages deployment; must supplement with Pages:Edit token or complete one OAuth before execution. Do not commit tokens to repositories, chats, or `.env` commits.

## 3. Execution Steps

### P0 · Pre-check (Read-only)

```bash
cd ~/Documents/WebSiteCode/zcblog-v2
git fetch origin --tags
git status -sb
git rev-parse v2.1.0^{}
git show -s --format='%H %s' v2.1.0
```

- Working tree must be clean; `v2.1.0^{}` should be `7c57b92`;
- If main has advanced, record the new HEAD, but preview still follows the tag.

### P1 · Assemble Production Content

```bash
# In scratch directory to avoid polluting the development repo
git clone --depth 1 --branch v2.1.0 https://github.com/Smart-Chou/zcblog-v2.git /tmp/zcblog-preview
cd /tmp/zcblog-preview
# Fetch content following production deploy.yml methods:
#   zcblog-articles checkout → src/content/article/*.md + src/assets
# Note: Do not commit local copies of src/content/article and src/assets
```

Content copying must align with `.github/workflows/deploy.yml` steps; confirm article count matches production (currently ~89), not 0, before build.

### P2 · Build + Local Gatekeeping

```bash
SITE_URL="https://preview-v2-1-0.zcblog-v2.pages.dev" \
NODE_OPTIONS=--max-old-space-size=4096 \
pnpm build:ci

node scripts/gates/verify-deploy-artifacts.mjs dist --target cloudflare \
  --expect-site "https://preview-v2-1-0.zcblog-v2.pages.dev"
node scripts/gates/verify-package-boundary.mjs
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-overlay.mjs
```

Gatekeeping must be all green; archive the `RESULT PASS` line of `verify-deploy-artifacts`.

### P3 · Deploy Preview Branch

```bash
npx wrangler pages deploy dist \
  --project-name zcblog-v2 \
  --branch preview/v2.1.0 \
  --commit-dirty=true
```

- Only `--branch preview/...` is allowed; **prohibited** to deploy to production without a branch;
- Record the preview URL and deployment id from wrangler output;
- If the project is managed by Git integration and CLI direct upload is rejected, use Git push sh preview branch and wait for Pages build; still prohibited from pushing `main`.

### P4 · Preview Acceptance

Must cover at least:

| Category | Check |
| --- | --- |
| Homepage | `/`, `/en/` 200; title/navigation/theme switching working normally |
| Articles | Random 5 Chinese + 2 English articles; verify body, TOC, code blocks, images, and comment placeholders |
| List | `/blog/1/`、`/archives/`、`/tags/`、`/culture/` |
| Routing | `/tag/<tag>/` → `/tags/<tag>/`, `/blog`, `/en/blog` redirect |
| Mobile | 375px home, article, nav no horizontal scroll |
| Quality | `AUDIT_ROUTES` 11 axe strict; `perf-budget` 0 over budget; 72 visual baselines |
| SEO | canonical、sitemap origin、RSS/Atom、404 |

Acceptance evidence: screenshots, axe output, perf table, curl headers, preview URL.

### P5 · Rollback / Cleanup

- Preview failed: delete preview deployment or rollback that preview in CF Pages console; no production impact;
- Production untouched, no production rollback needed;
- Scratch clone and temp content cleaned up after acceptance.

## 4. Production phase (cancelled)

> 2026-11-06 PO decision: **Do not switch production site**. Retain the following steps as historical contingency only, no longer execute;
> Production repo, DNS, GitHub Pages, and Cloudflare production cache remain unchanged.

Only proceed if PO re-initiates the project and explicitly states "go live":

1. Merge v2.1.0 into `zcblog`'s `v2-merge` worktree (per `references/release-v2-merge.md`, without modifying the main working tree);
2. Tag `prod-pre-2.1.0` for rollback before building;
3. `git push origin v2-merge:main`, monitor GitHub Pages deploy + CF purge;
4. Spot-check live site + monitor for 24h; rollback to `prod-pre-2.1.0` on anomalies.

## 5. Risks

| Risks | Mitigation |
| --- | --- |
| 533 large file diff causes merge conflicts in production repo | Do not merge during preview; use separate worktree + conflict list for production |
| CF Pages project auto-builds production via Git integration | Use preview branch only; verify deployment environment |
| Content repo is private, preview builds lack articles | Follow deploy.yml checkout steps, assert article count before building |
| Preview URL cached/old version | Use deployment ID for URL; purge preview if needed |
| Unpurged production cache causes "deploy not live" | Execute CF purge per release runbook during production phase |

## 6. Exit criteria

- [] Preview URL accessible, article count matches production;
- [ ] `verify-deploy-artifacts` PASS（cloudflare）；
- [] axe 11 routes strict 0 violations;
- [] Perf 0 overspend, no horizontal scroll on mobile;
- [] Preview screenshots + acceptance records archived;
- [] Production repo `git ls-remote origin main` unchanged.

## 7. Preview execution log (2026-11-06)

- Source: `zcblog-v2` `main` `7b19ca6` (content matches `v2.1.0`), 89 local articles
- Build: `SITE_URL=https://preview-m3.zcblog-v2.pages.dev corepack pnpm build:ci` → **748 HTML**, exit 0
- Artifact gate: `verify-deploy-artifacts.mjs --target cloudflare` → `RESULT PASS ... stubs=272/272 fails=0`; `verify-package-boundary` PASS; `check-tokens` 10/10; `verify-overlay` PASS
- Deploy: `npx wrangler pages deploy dist --project-name zcblog-v2 --branch preview-m3` → deployment `3092cd1f`
- Preview URL: <https://preview-m3.zcblog-v2.pages.dev>
- Live spot-check: `/`, `/blog/1/`, `/culture/` 200; `/tag/docker/` → 301 `/tags/docker/`; canonical points to preview domain
- Production unchanged: `Smart-Chou/zcblog` `origin/main` still `1d6843b`
- Credentials: used `wrangler login` OAuth (written to no files); subsequent CI push needs Pages:Edit token

**Conclusion**: Preview site ready; **production site not switching (PO 2026-11-06 decision)**, production repo and domain remain as-is. v2 continues as independent preview/product theme.
