# ADR-0002 · Content source: v2 repo as sole source, CI copy + post-count assertion

- Status: **Accepted** (2026-10-30)
- Gate: G3
- Related: R-18, D-0030

## Context

Status: Articles and assets in private repo `zcblog-articles`, CI overlays into code repo. Two issues:

1. **Local builds read a copy**; content repo changes aren't visible until synced (R-18)
2. Now there's an extra v2 repo (migration artifact), **copy count went from 2 to 3**

## Alternative

| Solution | Approach | Cost |
|---|---|---|
| **A. CI copy (current setup) + assertion** | Keep `cp`, assert post count and asset count before build | Local still requires manual sync |
| B. direct loader connection | `glob({ base: "../zcblog-content-v2" })` | Need to verify Vite allows paths outside the project; CI still needs to checkout into a sibling directory; the path becomes an implicit contract |
| C. git submodule | Content repo as a submodule | Heavier update flow and more complex conflict handling |

## Decision

**A**. Reason:

- B's only benefit is saving one `cp`; the cost is moving "where content lives" from CI config into source-code path strings—more opaque and carrying a high risk of conflict with Astro Content Layer asset resolution (`image()` requires files within the project).
- Assertions catch the actual damage from R-18: **wrong post count fails CI**, exposing issues better than "auto sync".
- Of the 3 copies, v2 is **the only target used for migration and build**; production repo `zcblog-articles` stays read-only until cutover, then is archived.

## Implementation (G4)

**Critical premise (miswritten in round one, caught in round two)**: `cp -r assets/* src/assets/` is **merge**, not sync—overwrite same names, **retain different names**. So in CI, `src/assets` is "code repo's own 52" ∪ "content repo's 165" = **171**. Asserting if written as `-eq 165`, G4 would fail on first CI run.

> 52 is **git tracked** count; local working tree has 79 (27 are untracked leftovers from prior `cp`). **171 only holds on a clean checkout**—running locally gives 198; don't assume the assertion is wrong (red team G3-round3 I-4).

**One more step can't be missed**: the current `deploy.yml` pulls `Smart-Chou/zcblog-articles` (86 posts, 1 draft), while this ADR asserts **89 posts in the v2 repo**. So G4 must first change the workflow:

```yaml
# .github/workflows/deploy.yml
repository: Smart-Chou/zcblog-content-v2   # Originally zcblog-articles
```

If this line isn't changed, the assertion goes red on day one (89 vs 86), and the easiest "fix" is to change 89 back to 86—that silently returns to the production repo and defeats the source switch (red team G3-round3 I-2).

Correct approach: **Assert checkout directory before copy, assert code repo's own assets remain after copy**.

```bash
# 1) Content repo integrity: assert checked-out _articles (=165, excluding.DS_Store)
test "$(find _articles/assets -type f ! -name .DS_Store | wc -l)" -eq 165 || exit 1

# 2) Post integrity (=89: 85 published + 4 drafts)
test "$(ls _articles/*.md | wc -l)" -eq 89 || exit 1

# 3) Copy (merge semantics)
cp -r _articles/assets/* src/assets/

# 4) Code repo's own assets must remain (logo / 404 / donation QR code, not in content repo)
for f in 404.svg logo.svg logo.webp qr/alipay.jpg qr/paypal.png qr/wechat-pay.png; do
  test -f "src/assets/$f" || { echo "missing code-repo asset: $f"; exit 1; }
done

# 5) Union = 171 (52 tracked + 165 − 46 overlapping same names)
test "$(find src/assets -type f ! -name .DS_Store | wc -l)" -eq 171 || exit 1
```

> Why not assert 165 directly after the copy: that would require the code repo to have no assets of its own, conflicting with the actual usage of `logo.svg` / `404.svg` / tip QR codes.
> Why not just change 165 to 171: 171 includes **92 `assets/note/` (0 local references in post bodies)**, so missing images can still pad the count—the assertion must target 'content repo completeness', so Step 1 must assert `_articles`.
> Measured (`git archive HEAD` + `cp` simulated CI): 52 → 171 after copy; code-repo-only items are exactly the six listed above (red team G3-round2 B-01).

## Consequences

- Local development still needs one sync command (add it to README, no hacks).
- During migration/switch, "modify which repo" must be hard-coded: **modify only v2**

## Reversibility

**High**. Switching to B only changes one line of loader config.
