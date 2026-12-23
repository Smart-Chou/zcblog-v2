# M4-7 · `site.manifest.json` classification completion report (NOTICE + 3 release chain paths)

- Card: `t_36fea29e` (parent `t_6f55211b` / M4-4)
- Baseline: `HEAD = 10cf92b`, working tree contains uncommitted artifacts for M4-4 (`.changeset/**`, `.github/workflows/release.yml`, `docs/release.md`, `scripts/release/**`)
- Conclusion: **Existing red lights for O1 (unclassified `NOTICE`) are cleared; the 3 release chain paths are correctly classified under both pre- and post-commit criteria**. Source of truth `verify-overlay.mjs` `RESULT PASS classified=1046 unclassified=0`; source of truth `pnpm gates:all` **exit 0** (9/9), `verify-workflow.mjs` 24/24.
- Boundary: Only modify `site.manifest.json`, `docs/overlay-contract.md`, and add `docs/_reviews/M4-7/report.md`. **No commit, no push, no changes to `packages/**`, no changes to release workflow, no publish.**

---

## 1. Acceptance comparison

| Acceptance item | Results | Evidence |
| --- | --- | --- |
| `verify-overlay.mjs` RESULT PASS，`unclassified=0` | ✅ | `RESULT PASS classified=1046 unclassified=0 theme=694 overlay=299 exclude=53 plan_baseline=998 delta=+48` (source of truth, exit 0) |
| `pnpm gates:all` exit 0 (all 9 gates passed) | ✅ | Source of truth `corepack pnpm gates:all` → **exit 0**, all 9 items PASS (`atoms 18/18`, `component-inventory total=47`, `doc-drift mismatch=0`, `check-tokens 10/10`, `surface-tokens`, `entities 9/9`, `boundary packages=3 violations=0`, `overlay classified=1046 unclassified=0`); also re-ran the same 9/9 on a clean snapshot (HEAD + current card changes, excluding files in progress from parallel cards), see §5.3 |
| `node scripts/release/verify-workflow.mjs` still 24/24 PASS | ✅ | `RELEASE_SUMMARY {"ok":true,"counts":{"PASS":24,"FAIL":0,"WARN":0,"INFO":0,"SKIP":0}}`, exit 0 (not a single byte changed in release.yml) |
| Report + comparison of `--report` before and after refactoring | ✅ | This file §4 (three sections of measured output) and §5 (negative self-check) |

---

## 2. What changed

### 2.1 `site.manifest.json` (the only functional change in this card, 6 lines in `git diff`)

```diff
                 "CONTRIBUTING.md",
-                "LICENSE"
+                "LICENSE",
+                "NOTICE"
             ],
-            "reserved": []
+            "reserved": [".changeset/**", "docs/release.md", ".github/workflows/release.yml"]
@@
         { "path": "astro.config.mjs", "class": "T" },
+        { "path": "NOTICE", "class": "T" },
         { "path": "package.json", "class": "T" },
```

- `NOTICE` enters **T.rules** (hit, belongs to "active rules")
- 3 release chain paths enter **T.reserved** (currently 0 hits in `git ls-files`; writing `rules` would cause O3 to flag rules as dead)
- Add `NOTICE` to **anchors** (30 → 31), pinning this judgment as a contract sample: if anyone deletes `NOTICE` from the list later, O4 will trigger instead of just O1.

> Why `reserved` is not `rules`: The ground truth of the gate is `git ls-files`. `.changeset/config.json`, `.changeset/README.md`, `docs/release.md`, `.github/workflows/release.yml` are **on-disk but uncommitted** artifacts of M4-4 (user's git boundary: zcblog repo is read-only); for the gate, they "do not exist yet". Contract §5 item 3 describes this exact scenario → `reserved`. The rules for `reserved` **still participate in classification** (`compileManifest` treats `rules`/`reserved` equally; only O3's activity check differentiates), so the classification result after commit is identical to what is written in `rules`, requiring no further list updates.

### 2.2 `docs/overlay-contract.md` (judgment document, +37/−10 lines)

| Location | Changes |
| --- | --- |
| Header | Add "Revision (M4-7)" note: only the list and documentation were modified, **not a single line of the judgment script was changed** |
| §2 table | Measured count 1016 (677/290/49) → **1046 (694/299/53)**, and paste the `RESULT PASS` line exactly as is |
| §2.2 (new) | The 30 additions from 1016 → 1046 split by card (M3-6 8 / M3-7 5 / M3-8 4 / M4-1 11 / M4-2+4-3 2), noting "29 were classified at the time; only the root `NOTICE` was missed" |
| §4 table | 3 new classification lines (`NOTICE`, `.changeset/**`, `docs/release.md`) + 1 amended line (`release.yml`); `deploy-matrix.yml` added to an existing workflow line; `docs/_reviews` count 47 → 51 |
| §5 | Two new disciplines: **"written to disk but not yet committed" = appears only in the future** (writing `rules` would be judged a dead rule); **for directories whose files keep growing, use wildcards, don't enumerate file by file** (`LICENSE` wrote `NOTICE` and missed one — exactly this error) |
| §6 | "3 judgments requiring PO confirmation" → **5**, adding #4 (`NOTICE` as T) and #5 (release chain as T), with the cost of "flipping to the other side" |

---

## 3. Classification rationale (open to the challenge "on what grounds")

### 3.1 Root `NOTICE` → **T** (not O)

1. **The content belongs to the theme, not the site.** `NOTICE` states the MIT license for "Dogeared (dog-eared) — Astro blog theme and companion packages", Shirone's **mechanism-borrowing statement**, and the licenses of the three dependencies `astro`/`satori`/`sharp`. Not one word mentions the articles, images, or font ownership of the MarxChou site — that part is instead explicitly excluded from MIT ("site content assets such as articles, images, and fonts are outside the MIT scope").
2. **It is byte-for-byte identical to the in-package copy, and that copy is already T.**

   ```
   $ shasum -a 256 NOTICE packages/*/NOTICE
   9ad03bd5f8aa9190…  NOTICE
   9ad03bd5f8aa9190…  packages/og-image/NOTICE
   9ad03bd5f8aa9190…  packages/tokens/NOTICE
   9ad03bd5f8aa9190…  packages/ui/NOTICE
   ```

   All three packages' `files` whitelists list `"NOTICE"` (M4-1's artifact), and `scripts/release/preflight.mjs`'s P2 gate lists `NOTICE` and `LICENSE` side by side as required files. If the root file is classified **O**, then on theme upgrade the three in-package copies update with T while the root file stays put → the two legal texts diverge, and the published packages and the repo root no longer say the same thing.
3. **It pairs with `LICENSE`, and `LICENSE` has long been T** (listed item by item in T.rules). Measuring the same kind of material with two rulers is exactly what caused this red light.

Cost of the reverse: classifying as O amounts to admitting "the site may modify the theme's third-party attribution statement" — the site has no such right.

### 3.2 Release chain, 3 paths (`.changeset/**`, `docs/release.md`, `.github/workflows/release.yml`) → **T**

Contract §4.1's exact wording is "`.github/workflows/**` (except site-specific)", and the only "site-specific" item is `deploy.yml` — it hard-codes this repo's publishing to a CF Pages project / GitHub Pages / `ARTICLES_PAT`. `release.yml` is the opposite:

- Its trigger surface is only `push: tags: [v*]` and `workflow_dispatch`, dry-run by default;
- Its content is entirely version-consistency checks for the three packages → preflight → `changeset publish --from-pack-dir`;
- **Not one line of site identity** (no site domain, no CF project name, no `ARTICLES_PAT`).

Swap in another site on the same theme and this file needs not one word changed. Likewise `.changeset/config.json` declares the three packages' `fixed` lockstep versioning mechanism, and `docs/release.md` is the release-criteria document for the three packages (same kind as `docs/package-boundary.md` and `docs/overlay-contract.md`). All three are **theme engineering**, not some site's deploy config.

`.changeset/**` uses a **directory wildcard** instead of enumerating `config.json`+`README.md`: every suggestion `pnpm changeset` writes adds a `.changeset/<name>.md`, so file-by-file enumeration would immediately miss the next changeset — the same class of error as `LICENSE` writing `NOTICE` and missing one. Probe run: `.changeset/some-change.md` → `T` (§5.2).

---

## 4. `--report` actual runs before and after the rework

Same machine, same session, Node v22.23.1.

### 4.1 Before the rework (= HEAD's `site.manifest.json`, tracked 1046)

```
O0: site manifest.json self-consistent + version lockstep: PASS (0 items)
O1 tracked files fully covered (unclassified=0) FAIL 1 item
    - Uncategorized: NOTICE
O2 unique ownership (ambiguous=0) PASS 0 items
O3 rule liveness (T/O no dead rules) PASS 0 items
O4 anchor classification matches declaration (30) PASS 0 items
O5 theme-sync --list consistent with gate PASS 0 items
O6 classification probe (incl. override / unclassified) PASS 0 items
O7 demo overlay fields complete (1) PASS 0 items

classification distribution
  T    693   66.3%  theme
  O    299   28.6%  overlay
  X     53    5.1%  exclude
  Planned baseline 998 (§4.1) · actual 1045 · delta +47

RESULT FAIL  classified=1045 unclassified=1 violations=1
```

### 4.2 After the rework (real repo, this card's changes landed)

```
O0: site manifest.json self-consistent + version lockstep: PASS (0 items)
O1 tracked files fully covered (unclassified=0) PASS 0 items
O2 unique ownership (ambiguous=0) PASS 0 items
O3 rule liveness (T/O no dead rules) PASS 0 items
    · reserved no-hit: T.changeset/**
    · reserved no-hit: T docs/release.md
    · reserved no-hit: T .github/workflows/release.yml
    (below are existing O/X reserved no-hits, omitted)
O4 anchor classification matches declaration (31) PASS 0 items
O5 theme-sync --list consistent with gate PASS 0 items
O6 classification probe (incl. override / unclassified) PASS 0 items
O7 demo overlay fields complete (1) PASS 0 items

classification distribution
  T    694   66.3%  theme
  O    299   28.6%  overlay
  X     53    5.1%  exclude
  Planned baseline 998 (§4.1) · actual 1046 · delta +48

RESULT PASS  classified=1046 unclassified=0 theme=694 overlay=299 exclude=53 plan_baseline=998 delta=+48
```

delta goes from `+47` to `+48`, T from 693 to 694: **the only change is `NOTICE` falling from "unclassified" into T**, and not one O/X number moved on either side. O3's three `reserved 未命中` entries are expected (those three paths aren't committed yet), not an alert escalation — `reserved` with 0 hits only logs info; `rules` is what counts as a dead rule.

### 4.3 Simulate after"M4-4's four files are committed" (another perspective after `git add`)

Real repo cannot commit (user git boundary), so reproduce post-commit index in temp snapshot: tracked files 1046 + `.changeset/{config.json,README.md}` + `.github/workflows/release.yml` + `docs/release.md` + `scripts/release/*.mjs` (8) + `docs/_reviews/M4-4/report.md` = **1059**.

```
O0–O7: all pass (O4 anchor 31)

classification distribution
  T    706   66.7%  theme
  O    299   28.2%  overlay
  X     54    5.1%  exclude
  Planned baseline 998 (§4.1) · actual 1059 · delta +61

RESULT PASS  classified=1059 unclassified=0 theme=706 overlay=299 exclude=54 plan_baseline=998 delta=+61
```

T +12 = `scripts/release/**` (8) + `release.yml` (1) + `docs/release.md` (1) + `.changeset/{config.json,README.md}` (2); X +1 = M4-4 report; O unchanged. **This is the evidence that"`gates:all` won't turn red again after commit".**

---

## 5. Negative self-check (prove green light isn't a false pass)

### 5.1 Must be red when it should be red

| # | Approach | Results |
| --- | --- | --- |
| N1 | Run with HEAD's `site.manifest.json` (i.e., pre-refactor state) | `O1 FAIL 1 项 - 未分类：NOTICE` → `RESULT FAIL classified=1045 unclassified=1 violations=1` |
| N2 | Clear `T.reserved` in the 1059 snapshot | `O1 FAIL 4 项：.changeset/README.md、.changeset/config.json、.github/workflows/release.yml、docs/release.md` → `RESULT FAIL classified=1055 unclassified=4 violations=4` |

N2 shows those three `reserved` are **load-bearing**: they exactly cover 4 files, no more no less.

### 5.2 Classification probes (using gate's own exported classifier, not hand-copied)

```
path                                   class tracked
NOTICE                                 T     yes
.changeset/config.json T yes ← after commit
.changeset/README.md T yes ← after commit
.changeset/some-change.md T no ← future pnpm changeset entries
docs/release.md T yes ← after commit
.github/workflows/release.yml T yes ← after commit
.github/workflows/deploy.yml O yes ← only site-specific workflow, not mis-caught
scripts/release/preflight.mjs T yes ← already covered by scripts/**
packages/tokens/NOTICE T yes ← in-package copy, for reference
LICENSE T yes ← Original rule, not regressed
```

### 5.3 `gates:all`'s 9 commands (clean snapshot: HEAD's tracked files + this card's two changes)

```
scripts/gates/verify-atoms.mjs exit=0 Result: 18/18 PASS · 0 FAIL
scripts/gates/verify-atom-docs.mjs             exit=0
scripts/gates/verify-component-inventory.mjs   exit=0  RESULT PASS  atoms=12 ui=23 page-organisms=11 layout=1 dup=0 total=47
scripts/gates/verify-doc-drift.mjs exit=0 RESULT PASS mismatch=0 docs=12 contrast-lines=49
scripts/gates/check-tokens.mjs exit=0 Result: 10/10 PASS · 0 FAIL
scripts/gates/verify-surface-tokens.mjs        exit=0  RESULT PASS  pages_hits=2(legacy frozen, new=0) new_hits=0 baseline=41/84
scripts/gates/verify-entities.mjs exit=0 Result: 9/9 PASS · 0 FAIL · 0 WARN
scripts/gates/verify-package-boundary.mjs      exit=0  RESULT PASS  packages=3 violations=0 theme_version=2.1.0
scripts/gates/verify-overlay.mjs               exit=0  RESULT PASS  classified=1046 unclassified=0 …
---
gates_failed=0 / 9
```

Same batch of commands runs `corepack pnpm gates:all` on **real repo** (`package.json`'s `gates:all` is these 9 in sequence `&&`) → **exit 0**, per-command summary lines:

```
Result: 18/18 PASS · 0 FAIL (verify-atoms)
RESULT PASS  atoms=12 ui=23 page-organisms=11 layout=1 dup=0 total=47   (component-inventory)
RESULT PASS mismatch=0 docs=12 contrast-lines=49 (doc-drift)
Result: 10/10 PASS · 0 FAIL (check-tokens)
RESULT PASS  pages_hits=2(legacy frozen, new=0) new_hits=0 baseline=41/84 (surface-tokens)
Result: 9/9 PASS · 0 FAIL · 0 WARN (entities)
RESULT PASS  packages=3 violations=0 theme_version=2.1.0      (package-boundary)
RESULT PASS  classified=1046 unclassified=0 theme=694 overlay=299 exclude=53 plan_baseline=998 delta=+48  (overlay)
```

---

## 6. Midway collision with parallel card M4-6 (self-resolved, archived)

During closure `gates:all` briefly `exit 1`, red on **B2 package-internal site identity string**, while `packages/**` not in this card's boundary:

```
B2: internal site identity string (marxchou/mcc.im/zcily/73b29141) = 0, FAIL (1 item)
    - packages/og-image/test/smoke.test.mjs:5  [marxchou] *   pnpm --filter @marxchou/dogeared-og-image test
```

Timeline evidence (same worktree, two workers in parallel):

| Time | Event |
| --- | --- |
| 03:12 | This card's first `gates:all` → **exit 0** (9/9, when `packages/**` still at HEAD state) |
| 03:13 | `packages/og-image/test/smoke.test.mjs` persists (parallel card M4-6 `t_20a7ac2a`, state `running`) |
| 03:14 | `gates:all` → exit 1: B2 reports 1 item (`pnpm --filter @marxchou/… test` in that file's comment) |
| 03:17 | Run again → B2 reports 3 items (M4-6 wrote tokens/ui's smoke test again, comment also carries `@marxchou/`) |
| 03:21 | This card switches to"clean snapshot"for evidence (§5.3), proving overlay dimension unrelated to `packages/**` |
| 03:24 | M4-6 clears scope string in comment itself → real repo `gates:all` **exit 0**, B2 `PASS 0 项` |

Conclusion: that red was triggered by M4-6's in-flight files (B2 only exempts `package.json`'s `"name"`), unrelated to `site.manifest.json`; this card didn't touch `packages/**`, wait for it to clear itself, whole chain naturally turns green. Reason for archiving — **when two cards share a worktree, `gates:all`'s green/red is a whole-repo signal, not a per-card signal**, evidence must distinguish these two things.

---

## 7. Deviations and undone items

| Item | state | Description |
| --- | --- | --- |
| commit / push | **N/A** | User git boundary: zcblog repo is read-only. Keep changes in worktree for manual commit |
| `packages/**` | Unchanged | Boundaries |
| `.github/workflows/release.yml` | Unchanged | Boundary; `verify-workflow.mjs` 24/24 re-run passed |
| 4 paths including release.yml / docs/release.md remain in `reserved` | Intentional | Can be upgraded to `rules` after commit (only affects O3 activity alerts, not classification results; no red flag if not upgraded). Specified in contract §5 |
| Judgment script | No changes | This card only modifies the list and documentation; `git diff` of `scripts/gates/verify-overlay.mjs` is empty |
| Historical counts of other lines in contract §4 (`e2e/**` 168, `packages/**` 13, etc.) | Not batch refreshed | Those are M3-5 era numbers, unrelated to this card's judgment; only refreshed `docs/_reviews` (47→51) and total §2 touched by this card to avoid inconsistencies from partial refreshes |

## 8. Rollback

```bash
cd ~/Documents/WebSiteCode/zcblog-v2
git checkout -- site.manifest.json docs/overlay-contract.md   # Discard two changes from this card
# Archive report (optional)
rm -r docs/_reviews/M4-7
```

After rollback, `verify-overlay.mjs` will return to the existing red status of `unclassified=1（NOTICE）`—exactly as it was when this card started, with no side effects or data migration.
