# Performance budget (06 · performance-budget)

> This article covers: the meaning of the `BUDGET` / `TARGET` levels, why these thresholds were chosen, how to use the `--scale` negative validation, and the most expensive lesson learned: "JS must be calculated with the static import chain".
> **Mandatory read when**: changing `perf-budget.py` thresholds, modifying above-the-fold scripts, introducing new dependencies, adding pages, or when the `perf budget (dist)` gate turns red.
> Division of labor with `rules/ci-gates.md` §4: they state which rank this gate holds in CI, while we explain how the criteria themselves were derived.
> The source of truth for parameters is the `scripts/gates/perf-budget.py` at the top of the `BUDGET`; this article is its explanation, with the script taking precedence in case of conflict.

---

## 1. Two-level thresholds: the gate turns red, the target only reports the difference

| Level | Variable | Purpose | What happens when it turns red |
|---|---|---|---|
| Gate | `BUDGET` | Prevent regressions. Takes current p95 + approx. 3-5% | **CI must fail** |
| Goal | `TARGET` | Signed requirement A6: 100KB | Report only, do not block |

`TARGET = {"article": 100, "list": 100, "page": 100}` — All three page types are capped at 100KB. This is the acceptance number for A6, not derived backwards from current artifacts. <!-- perf-budget.py:37 -->

The two-tier separation exists because one thing serves a dual purpose: **the gate enforces 'do not regress', while the target indicates 'how far we still have to go'**. If we hardcode the gate at 100KB, it would already be red; a perpetually red gate is effectively no gate. Conversely, if we only keep the target without a gate, there is nothing to prevent regression.

## 2. Actual numbers (after two revisions on 2026-10-30)

```python
BUDGET = {
    "article": {"html": 215, "js": 40, "css": 45},
    "list":    {"html": 105, "js": 28, "css": 40},
    "page":    {"html": 105, "js": 30, "css": 40},
}
```

Units: `js` / `css` are **post-gzip**, while `html` represents **raw bytes**. <!-- perf-budget.py:31-35 -->

Article pages reach 215KB while list pages are only 105KB because article pages include full body text, table of contents, prev/next links, and related recommendations; list pages contain only summary cards. The CSS tiers are close (40/45) due to shared tokens and global styles; differences arise solely from article-specific layout classes.

**Current measured headroom** (2026-11-14, `python3 scripts/gates/perf-budget.py dist`, 765 pages / 0 over budget):

| Page type | Page count | HTML p95 | JS p95 | CSS p95 | Gate h/j/c | Tightest headroom |
|---|---|---|---|---|---|---|
| article | 86 | 166.0 | 36.3 | 43.4 | 215/40/45 | +1.6 KB (3.6%) · css |
| list | 290 | 64.8 | 25.0 | 31.1 | 105/28/40 | +2.5 KB (2.4%) · html |
| page | 389 | 60.8 | 25.0 | 33.3 | 105/30/40 | +4.7 KB (4.5%) · html |

**CSS headroom for articles is only 3.6% (1.6 KB)** — this is the tightest constraint across the repo, making article style changes most likely to trigger a failure. JS has ample space across all tiers (article 36.3/40 = 9% headroom), indicating the current bottleneck lies in CSS, not scripts.

**Page type determination** (`classify()`):

- `article/` prefix → article
- `index.html` / `blog/` / `tags/` / `archives/` → list
- Others → page

Determination relies on relative paths in `dist`, not route configurations. <!-- perf-budget.py:59-64 -->

## 3. Budgets may only decrease, never increase

This is a ratchet convention: <!-- perf-budget.py:29-30 -->

- If optimization reduces artifact size → **allowed** to lower `BUDGET` within the same commit, locking in gains
- If artifact size increases and it's not an optimization → investigate root cause first; do not raise thresholds directly
- If raising is truly necessary (e.g., official library adds features) → must document in decision-log as D-xxxx, explaining why and impact in KB

**Raising a threshold is a one-time, recorded, persuasive action; not a means to make CI green.**

## 4. `--scale` is a negative verification switch, not a configuration item

```bash
python3 scripts/gates/perf-budget.py dist                # Normal gate
PERF_BUDGET_SCALE=0.4 python3 scripts/gates/perf-budget.py dist   # Must fail
```

`--scale <f>` (or env var `PERF_BUDGET_SCALE`) multiplies `BUDGET` by factor f, default 1.0. <!-- perf-budget.py:13-14, 154-173 -->

**Its sole purpose is to prove the gate actually fails.** A perpetually green gate is indistinguishable from having no gate, so there must be a way to artificially tighten it and observe alerts. Do not set this variable after testing — leave it unset in CI so it does not take effect.

## 5. Most expensive lesson: JS must account for static import chains

Old versions only summed files referenced via `<script src>` in HTML, missing vendor chunks entirely — **actual article page report showed 5.8KB, while real above-the-fold JS was 100KB+**, off by an order of magnitude. <!-- perf-budget.py:75-80 · G4 fix 2026-10-30 -->

Current algorithm (`js_total()`):

1. Extract all local `<script src>` references from HTML as entries
2. For each entry, read the file and use regex to extract `from "./x.js"` and `import "./x.js"`
3. Recursively traverse the entire dependency chain, deduplicating using a `seen` set
4. **Only count static imports** — `import("./x.js")` denotes lazy loading, which does not enter above-the-fold

The criterion is "is this JS file on the above-the-fold load path?", not "does it appear in HTML?". **Before modifying this code, consider carefully: will your change mistakenly include lazy-loaded modules in above-the-fold calculations, or again miss vendor chains?**

## 6. Missing references equal failure, not zero

```python
if os.path.exists(p):
    b += gz(p)
else:
    missing.append(u)      # Missing references equal failure, not zero
```

If HTML references a non-existent JS/CSS, counting it as 0 bytes makes the gate **appear greener** — a typical case where broken artifacts pass. Missing refs go into `missing`, ultimately counted in `over`, triggering failure. <!-- perf-budget.py:106-114 · red team G3-round1 I-03 -->

This aligns with the principle in `rules/ci-gates.md` regarding A13: "fail if nothing extracted" — **idle runs and passes must be distinguishable.**

## 7. A7 fixes five pages: preventing "gate losing its object"

```python
A7_PAGES = [
    "index.html",
    "article/self-hosted-git-platform-guide/index.html",
    "blog/2/index.html",
    "tags/DOCKER/index.html",
    "archives/index.html",
]
```

The dist layer does not measure LCP (on-site metrics follow server room standards per D-0077), but verifies whether these 5 URLs still exist in the artifacts. <!-- perf-budget.py:39-47 -->

Rationale: Lab-layer LCP gates test these 5 pages. If route names change or content checks fail causing them to disappear, the LCP gate would **silently lose its targets** — testing 0 pages also results in "pass". This step reports such issues early.

## 8. Headroom < 1% logged as "boundary warning"

`TIGHT_RATIO = 0.01`: Pages with budget headroom under 1% enter the "boundary warning" list, **reported only, not flagged as failures**. <!-- perf-budget.py:49, 222-234 -->

It doesn't block anything, but provides early warning: when a page's headroom drops to 0.3%, unrelated changes next time might push it over. At that point, decide whether to optimize it or allocate more space.

## 9. Output contract

- `--json out.json` → machine-readable per-page details (including `budget_base` / `scale`, for reproducibility)
- `--summary <path>` or `GITHUB_STEP_SUMMARY` → markdown table appended to job summary
- Last line of stdout `SUMMARY {...}` → CI can grep for archiving

Exit codes: `0` all within budget / `1` some over budget / `2` usage error or dist missing. <!-- perf-budget.py:17, 317-347 -->

**The format of `SUMMARY` matches the convention used by `verify-entities`**; do not alter it — CI side parses based on this prefix.

## 10. What to do when it fails

1. Check which page and metric exceeded limits: the `Pages over budget` table lists exactly which `html / js / css` item failed
2. First confirm it's not a **missing reference** masquerading as over-budget (`missing` non-empty will separately flag `missing refs (N)`)
3. Determine if it's "introduced by this change" or "already on the edge" – check git history for that page's previous values.
4. If introduced → revert; if on the edge → decide to optimize or allocate budget, if allocating budget, write D number

**Do not**: directly raise `BUDGET` to make it green. This will invalidate this gate for all subsequent commits.
