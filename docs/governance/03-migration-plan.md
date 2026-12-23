# 03 · Migration Plan (G2)

- Gate: G2
- Date: 2026-10-30
- Script: `scripts/migrate-frontmatter.py` (defaults to dry-run, writes to disk only with `--apply`)
- Migration Target: **New v2 content repo `~/Documents/WebSiteCode/zcblog-content-v2`** (no changes to production content repo `zcblog-articles`)
- Test Results: **81 posts need modification / 89 posts** (v2 repo); production content repo count is 78 / 86

## 0. Migration Target: How v2 repo was created

Production content repo has 86 posts, knowledge base (`~/Documents/Obsidian-MIFSH/博客/articles`) has 88 posts. After post-by-post comparison, merged into v2 repo (89 posts: **85 published + 4 drafts**) per the table below:

| Scenario | Fix | Basis |
|---|---|---|
| 84 same-name (body identical, only frontmatter differs) | Use **knowledge-base version** (more complete with `upDate`: 84 vs 38) | User specified knowledge base as source of truth |
| `typoraimg-tool` same name, different content on both sides | **Use production version** (PicList version), filenames unified lowercase | Live title verified as "Typora + PicList Image Hosting Integration"; knowledge base has old version |
| `hermes-agent-memory-optimization` only in content repo | **Backfill from content repo** | Live 200, in sitemap, missing from knowledge base |
| 3 articles have `pubDate` but production 404, not in sitemap | **Mark `draft: true`** | `custom-arch-deploy-image`, `nuc9-opencore-arch-linux`, `vps-rebuild-recovery` verified 404 |
| 5 articles have two `upDate` entries in frontmatter | **Dedupe, keep newer value** | Knowledge-base data defect; YAML parser would error on duplicate keys |

> All four steps auditable: `git log` in v2 repo are 4 independent commits (sync / mark drafts / dedupe / migrate).

---

## 1. What we do, what we don't

**Do**: migrate frontmatter from old schema to v4 — drop legacy keys, convert render switches to `features[]`.

**Don't**:
- No changes to slug, URL, or a single word of body text (URL contract = equivalent replacement)
- No batch edits to description (12 posts need manual writing; script truncation would destroy semantics)
- No changes to image paths (22 relative paths kept, backed by A3 + build assertions as fallback)

---

## 2. Per-item impact

| Changes | Post count | Script action | Verification |
|---|---|---|---|
| `sticky: 0` | 77 | Delete | A2 / `.strict()` |
| 6 render keys (mermaid/mathjax/katex/plantuml/chart/markmap) | **73 posts contain the key**: 70 are all false (delete key only), 3 generate `features[]` | true → `features: [...]`, false deleted outright | A13 render sampling |
| `category` | 1 | Delete | `.strict()` |
| `tabs` / `fancybox` / `reveal` | 0 | No action needed (never present) | — |
| `description` < 60 chars | 12 | **Manual rewrite** (latter part of G2) | lint report |
| `summary` > 200 chars | 5 | Keep (cap of 300) | A11 |
| Relative path images | 22 | **No change** | A3 script |
| **Total files changed** | **78** | dry-run verification | — |

> After migration **57** posts still contain `image.url: ""` — the script never touches `image` blocks; this is not debt: the schema legalizes empty strings and falls back to the site default image.

> **Premise of the 78/86 figure**: counts only **posts with `pubDate`** (86 posts; 1 is a draft but still counted in the migration). If future md files without `pubDate` (asset files) are added, the denominator stays fixed while the numerator may change — just rerun the dry-run.

---

## 3. Execution order (each step has verification)

> **Preconditions (red team G2-round5 I-01/I-02)**: step 5b/6 of this plan assumes **the code repo already has v4 schema installed and `features[]` rendering implemented**.
> Current code repo `src/content.config.ts` still on old schema (no `.strict()`, doesn't recognize `features`); templates only read legacy keys like `frontmatter.mermaid`.
> Therefore: **Migration (steps 0–5) can be done now; 5b/6 must wait until G4 lands `docs/schema/article.schema.ts` into `src/content.config.ts`**, otherwise 5b will use old schema to validate false green, step 6 will see charts disappear.

```bash
# 0. Backup + clean working tree (content repo is git, but keep a workspace snapshot first)
cd ~/Documents/WebSiteCode/zcblog-articles && git status --short && git stash list
#    If there are untracked article/ directories (C-01: 2 zero-byte files), **must delete**:
rm -rf article/          # 2 zero-byte files, no content loss
#    ⚠️ Do not use `git add` to commit them: that only turns 'untracked' into 'tracked',
#       2 empty files remain, counts as giving gate an unreported loophole (red team G2-round4 M05).
#    ⚠️ Not handling will cause step 3's --apply to be rejected due to 'working tree not clean';
#       Also do not add --force to bypass—it also disables 'non-git directory' and 'dirty working tree' two protections.

# 1. dry-run, confirm scope of changes
cd ~/Documents/hermes-desktop-files/blog2.0
python3 scripts/migrate-frontmatter.py ~/Documents/WebSiteCode/zcblog-articles \
  --json docs/_data/migration-dryrun.json
#    Expected: 78 articles need changes

# 2. Sample diff (at least 10 articles, covering 5 shapes; named list below)
#    Shape list: only sticky / all 6 switches / partial switches / has category / no legacy keys
for f in blog-feature-demo.md expressive-code.md beszel-server-monitoring-guide.md \
         pagefind-search-practice.md handsome-beautify-record.md reset-network.md \
         php-random-picture.md vps-command.md docker-proxy-migration.md \
         hermes-memory-cleanup-backup.md; do
  python3 scripts/migrate-frontmatter.py ~/Documents/WebSiteCode/zcblog-articles \
    --doc "$f" --diff
done
#    Expected: articles with legacy keys diff ≤ 8 lines; reset-network type should be 0 changes

# 3. apply (content repo is git, changes can be reviewed per article)
python3 scripts/migrate-frontmatter.py ~/Documents/WebSiteCode/zcblog-articles --apply

# 4. Structure validation
python3 scripts/check-legacy-keys.py ~/Documents/WebSiteCode/zcblog-articles   # Expected 0
python3 scripts/check-relative-assets.py ~/Documents/WebSiteCode/zcblog-articles # Expected 22 (unchanged)

# 5. Sync to code repo copy (local build reads src/content/article/, not content repo!)
rsync -a ~/Documents/WebSiteCode/zcblog-articles/*.md \
  ~/Documents/WebSiteCode/zcblog/src/content/article/
#    Note: without --delete, `paid-demo-local.md` will remain in copy;
#    Must manually remove before V1 equivalence test, otherwise A1's 85 becomes 86

# 5b. Schema validation (⚠️ must first land docs/schema/article.schema.ts into src/content.config.ts,
#     otherwise old schema lacks.strict(), doesn't recognize features, guaranteed false green)
cd ~/Documents/WebSiteCode/zcblog && pnpm exec astro sync && pnpm exec astro build

# 6. Render equivalence (A13): inspect 3 feature pages one by one
#    ⚠️ Depends on G4 implementing features[] consumer; running before will only see mermaid/mathjax disappear
# 7. URL equivalence (A4): probe each of new site's 399-item list
#    New site (static) handles high concurrency; current site must run serial or gets rate-limited (R-19)
python3 scripts/build-url-manifest.py ~/Documents/WebSiteCode/zcblog-articles \
  --check https://<新站域名> --workers 8
#    Only look at [HTTP] lines in output; [Network] re-test with scripts/reprobe.py low concurrency
```

---

## 4. Rollback

| Z-index | Method | Duration |
|---|---|---|
| per post | `git checkout -- <file>` | sub-second |
| All | `git reset --hard <migration-start-sha>` | sub-second |
| site | redeploy previous commit | ≈ 1 min (build measured 63s) |

> Migration only edits frontmatter, **no irreversible actions triggered**, which is why it can run in batches.

---

## 5. Manual tasks (scripts don't touch)

| Task | Quantity | Time estimate | Description |
|---|---|---|---|
| Rewrite description | 12 posts (7 posts <20 chars) | 25 min | Target 60–160 chars, refer to post summary |
| Posts without cover | 60 posts | **Do not do** | Use text card + site default OG (D-0016) |
| `kind` annotation | 0 posts | 0 | Field removed (D-0028) |

---

## 6. dry-run measured output

```
$ python3 scripts/migrate-frontmatter.py ~/Documents/WebSiteCode/zcblog-articles \
    --json docs/_data/migration-dryrun.json
Will modify 78 posts | Written 0 | Target /Users/chowcong/Documents/WebSiteCode/zcblog-articles
[saved] docs/_data/migration-dryrun.json
(dry-run, no files written; add --apply to persist)
```

Sample diff (`pagefind-search-practice.md`):

```diff
@@ -14,5 +14,4 @@
   - Frontend
   - Tinkering Log
-sticky: 0
 ---
```

Sample diff (`blog-feature-demo.md`, 6 switches all true; output as-is):

```diff
--- a/blog-feature-demo.md
+++ b/blog-feature-demo.md
@@ -11,12 +11,6 @@
   - Astro
   - Technology
-sticky: 0
+features: [mermaid, mathjax, katex, plantuml, chart, markmap]
 waline: true
-mathjax: true
-mermaid: true
-plantuml: true
-katex: true
-chart: true
-markmap: true
 image:
   url: ""
```

Changes are all 'delete a key / merge a line', no YAML reordering, no quote style changes — meets R-16 'per-file diff ≤ 20 lines'.

---

## 7. Mapping to risks

| Risks | Mitigation |
|---|---|
| R-07 full rewrite of frontmatter | Quantified: 78/86, script + sampling |
| R-11 schema incompatible → secondary migration | Hard constraints only ensure survival; `description` min(1), empty cover valid |
| R-12 default value semantic fallback | `toc/donate/author` retained; tabs/fancybox uses site config |
| R-16 migration breaks YAML format | Only modify necessary keys, preserve order and quotes; dry-run + sampled diff |
