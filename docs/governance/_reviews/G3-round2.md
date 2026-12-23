# G3 Gate Review Records · Round 2

- Date: 2026-10-30
- **Conclusion: `REQUEST_CHANGES`** (1 blocking / 0 important / 11 minor)

## Only blocking: B-01 not closed, and fails same way as first round

First round I said "v2 repo needs assets", added 165 files — **numbers true for both v2 and content repo**, bidirectional unique 0.

But I placed the assertion in `src/assets`. In CI that location is a **union**:

```
Code repos tracked 52 ∪ content repos 165 = 171
```

While `cp` is **merge** semantics (same name overwrite, different name keep), not sync. Tested `git archive HEAD` simulation: 171 after copy; code-repo exclusives are exactly `404.svg`, `logo.svg`, `logo.webp`, `qr/*.jpg|png` six items.

Worse: my own `02-ia-and-urls.md:117` **already wrote** "code repo has 6 assets content repo lacks", while 04 §3 says "cp would overwrite code repo images" — two errors together exactly covered up this difference set.

### Fix (not choosing between 165 and 171)

Step 5 assertion of 171 is also wrong: 171 contains 92 `assets/note/` (body 0 local refs); missing images still make up the count.

Correct approach is **split assertions to correct timepoints**:

```bash
# Pre-copy: assert on checked-out _articles (content repo integrity)
test "$(find _articles/assets -type f ! -name .DS_Store | wc -l)" -eq 165
test "$(ls _articles/*.md | wc -l)" -eq 89

cp -r _articles/assets/* src/assets/

# Post-copy: code repo's 6 exclusive assets must remain
for f in 404.svg logo.svg logo.webp qr/alipay.jpg qr/paypal.png qr/wechat-pay.png; do
  test -f "src/assets/$f" || exit 1
done

# Union 171 (52 + 165 − 46 overlap)
test "$(find src/assets -type f ! -name .DS_Store | wc -l)" -eq 171
```

**Already run in simulated CI**: all five assertions PASS.

## 11 minor (all fixed)

| Item | Issue | Fix method |
|---|---|---|
| B-04 | 06 mentions PWA/SW 0 times | Budget table add two rows: first-visit precache ≤6MB (now 25.2MB), entries ≤80 (now 478)|
| M-03a | 06 §2 writes "max 195.7KB", actual max is `expressive-code` **212.2KB** | Change to 212.2, note "worst page must cut 112KB"|
| B-02r | 04 still describes build as 63s without scope | §3 Note: "feature/paid-reading + 8 cores + skip fetch; CI measured 135–136s"|
| M-03b | 04 states dist 89MB | 90M |
| M-02 | 04 §8 states 95%, ADR-0003 states <5KB | Unified 94% / 5.9KB |
| M-01 | ADR-0001 states "10 integrations" | 11; plugin changed to "remark 12 files"|
| D-0038 | "9/10 has no timestamp" | Actually 8/10 (`site-stats.json` has `updatedAt`, but that is generated at build time)|
| T-08 | "85" lacks a counting basis | State `ls -d dist/article/*/ \| wc -l` explicitly, and note it is 86 on the paid branch |
| I-03r | SAMPLES in perf-budget.py is dead code | Delete |
| I-07r | 06 §3 "155 body paragraphs" | Actually 62 (`t.count('<p')` also counted `<pre>/<path>/<picture>`)|
| B-04n | SW precaches 415 / 31MB | 414 / 25.2MB (HTML accounts for 23.8MB)|

## Lessons learned this round

**"Source repo is true" does not equal "target is true".**
I verified the 165 figure twice — v2 has 165, the production content repo also has 165, 0 unique on either side. But what I verified was the **source**; the assertion runs against the **target** (`src/assets`), and the target is a union.

This is the second recurrence of that G2 lesson: **the verifier must share a source with what it verifies**. Last time the URL list and the probed site were from different sources; this time the assertion figure and the assertion location are from different sources.

If it still fails next round, I suggest writing this class of check as "each assertion must carry a negative control that can prove it currently false" — e.g., deliberately delete an asset and confirm the assertion actually goes red.
