---
name: zcblog-content-ops
description: Content operations for zcblog-v2 - editing articles in the private content repo, the strict frontmatter contract, normalize, the A2b contract gate, and build-time data freshness. Use when adding or editing articles, changing frontmatter, or diagnosing stale site data.
---

# Content operations: articles, frontmatter, and build-time data

This repository is the **code** repo; the source of truth for articles is in the private repo `Smart-Chou/zcblog-articles` (local checkout: `~/agent-workspace/code/own/zcblog-articles`, flat structure `*.md` + `article/` + `assets/`).

**Deployment only recognizes `_articles` checkout**: `deploy.yml` (along with `deploy-matrix.yml`, `ci.yml`) uses `actions/checkout` to pull `Smart-Chou/zcblog-articles` into `_articles/` (token is `secrets.ARTICLES_PAT`), then `cp _articles/*.md src/content/article/`, `cp -r _articles/assets/* src/assets/`, and during build `ARTICLE_REPO_PATH: _articles`. This repository's `src/content/article/` is ignored by `.gitignore`; it serves only as a local build cache/preview copy, **deployment does not read it**; manual changes will be overwritten on the next deployment. If `deploy.yml` cannot fetch articles (0 articles), it fails directly without falling back to local cache or fixtures.

## Correct path to modify an article

1. Modify in the content repository (`git` commit + push to `main`).
2. Local preview: Sync the content repository's `*.md` (and `assets/`) `cp` into this repository's `src/content/article/` (and `src/assets/`), then `pnpm dev` or `pnpm build`. The local copy is for verification only, not the source of truth.
3. Site auto-rebuilds after article updates: After content repository push to `main`, its `notify.yml` simultaneously sends `repository_dispatch (articles-updated)` to the old site `marxchou.com` (`DISPATCH_PAT`) and `zcblog-v2` (`DISPATCH_PAT_V2`, fine-grained, only `zcblog-v2`'s Contents: Read and write); `deploy.yml` listens for this event to automatically build and deploy to `zcblog-v2.pages.dev`. The two steps are independent; if `DISPATCH_PAT_V2` is empty or dispatch fails, that step `exit 1` (no longer swallowing warnings). `DISPATCH_PAT_V2` has an expiration time; upon expiry, step 2 of `Notify sites` will fail, requiring the owner to renew it on the PAT page (secret value remains unchanged). Manual resends can still be executed by the Manager or owner via `gh workflow run deploy.yml -R Smart-Chou/zcblog-v2`; content-ops does not execute deployment commands in this repository.

`pnpm new-post` unavailable: it points to a non-existent `scripts/new-post.js`. `scripts/new-post.sh` exists, but it writes files into `src/content/article/` (cache directory); create new articles in the content repository.

## Frontmatter contract v6 (`.strict()`)

`src/content.config.ts` is the sole criterion. `.strict()` means **an extra key causes build failure**.

| Key | Rules |
|---|---|
| `title` | Required, non-empty. 60 characters is a soft SEO spec, not a build constraint |
| `description` | Required, 1–200 characters |
| `pubDate` | Required, `z.coerce.date()` accepts `2026-11-09` |
| `summary` | Optional, ≤300; rendered at the beginning of the body and in list cards |
| `upDate` | Optional, date |
| `series` | Optional, **URL slug**: ASCII lowercase kebab, ≤48. Display name derived from slug, do not create separate `seriesTitle` |
| `seriesOrder` | Optional, int 0–999; duplicate numbering does not break the build, falls back to pubDate |
| `category` | Optional, slug rules same as series, ≤24; Chinese `category` in v1 is discarded by normalize, no automatic mapping |
| `lang` | `zh` / `en`, default `zh`. English version naming `<slug>-en.md`, **do not** use `.en.md` (content layer swallows periods)|
| `image` | Optional `{ url, alt }`; `url: ""` is valid (falls back to site default image), relative paths are valid but adding relative images should turn red |
| `features` | `["mermaid"｜"mathjax"｜"katex"｜"plantuml"｜"chart"｜"markmap"]`, default `[]` |
| `draft` / `sticky` | Default `false` / `0`; `sticky` participates in pinning sort order |
| `waline` / `toc` / `donate` / `author` | Default `true`, per-article override switch — deleting these keys causes the article page to lose TOC / appreciation / author card simultaneously |

## Normalize: script-only

`pnpm normalize:content` = `node scripts/normalize-frontmatter.mjs src/content/article`。

- Purpose: Normalize legacy v1 boolean keys in the content repository (`mermaid` / `mathjax` / `katex` / `plantuml` / `chart` / `markmap`) `true` merge into `features[]`, then delete these six keys; `sticky` preserved.
- Idempotent: running twice yields the same result.
- Only touch the passed-in directory (this repo's cache); **never modify the content repo**.
- `--add-only`: only add `features`, do not delete legacy keys; used for the migration window where "the old site still reads these boolean keys".
- Hand-writing `features[]` instead of running a script = bypassing the contract: after incremental sync of articles, you must re-run build once (`build` already includes normalize, and `build:ci` also includes it).

## A2b Content Contract Gate

```bash
python3 scripts/gates/check-content-contract.py src/content/article
```

- The criterion is "**first calculate the currently recognized keys**, then check if there are unrecognized ones in the content": recognized keys = article schema from `src/content.config.ts` ∪ keys consumed by the normalizer. Both lists are parsed from source files; manual copying is prohibited.
- **Must run before normalize** (`deploy.yml` follows this order). If you run it after normalize deletes v1 boolean keys, that class of violations becomes invisible — resulting in a false green.
- Related but distinct gates: A2 (`scripts/gates/check-legacy-keys.py`) checks known legacy fields; A2b checks unknown new fields. Historically, `series` / `seriesOrder` were items that slipped through because the A2 list was outdated (D-0166).

## Build-time Data Fetching & Freshness

- `pnpm fetch:all` = `talks` + `douban` + `friends` + `bangumi` + `popular` + `stats` + `icons`; artifacts land in `src/data/*.json` and sprite.
- When environment variables are missing, the six fetch scripts **silently `process.exit(0)`**: no error, no blank output, no failure. Thus CI always stays green, while the live site may hang on snapshots from months ago. In `build`, steps `fetch:all` and `fetch:verify` with `|| true` are consequences of this design and the only tolerated exceptions.
- `pnpm fetch:verify` = `node scripts/verify-data.mjs`: if the data source is configured, validate for missing/empty/corrupt data; if not configured, skip; freshness issues only generate warnings.
- `pnpm report:freshness` = `node scripts/report-data-freshness.mjs`: ≤7 days OK, 8–30 days WARN, >30 days STALE. Prefer using the commit time from `git log` as the time baseline (using mtime gets overwritten to 'just now' by CI checkout). **Exit code is always 0**; it is a visibility tool, not a gate.
- To determine the reason for "no update this time": check `.cache/data-fetch-status.jsonl` (reported by `scripts/lib/fetch-status.mjs`), distinguishing between "skipped due to missing config" and "upstream failure".

## Content Acceptance Three Questions

1. Is it accessible (HTTP status code)?
2. Is the page correct (DOM / text features)?
3. **Is the content fresh** (commit time from `src/data/*.json` vs upstream)?

If question 3 is ignored, even passing the first two can result in a bad site (actual test conclusion recorded in D-0175).

## Must Read

- `rules/content-contract.md` — The body of Contract v6 and normalize rules.
- `docs/DESIGN.md` §5.6 — Rendering contracts for articles/list cards (view before redesign).
- The Validation section of `AGENTS.md` — Complete list of content-related commands.
