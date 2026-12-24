# G2 gate review record · Round 1

- Date: 2026-10-30
- Reviewer role: Red Team (independent session, files only)
- **Conclusion: `REQUEST_CHANGES`**

## Two blocking issues caught

**B-01 · "CI only copies md" is false.**
I cited `deploy.yml:37-46`; red team dug up `48-50`:

```yaml
mkdir -p src/assets
cp -r _articles/assets/* src/assets/
```

Same file, and I only read to line 46. The conclusion is entirely reversed: assets also go through the content repo, and `src/assets` in the code repo is a build cache—manual edits get overwritten.

**B-02 · The contract file describes things the script doesn't do.**
The schema v4 migration mapping table says "`image.url` empty string 57 → script deletes url key" and "relative 16 → script converts to stable reference". The script never touches image, while D-0029 explicitly requires relative paths unchanged. Whoever implements per the contract violates the decision. The "72 posts still contain empty url" in 03 is also wrong (actually 57).

## The remaining 12 items

| ID | Level | Issue |
|---|---|---|
| I-01 | important | 02 §8 "6 switches → features[], 71–73 posts" reads as if 71–73 posts gain features; actually 70 posts only get keys deleted and 3 get generated |
| I-02 | important | Contract A's "391/391 all 200" is not stably reproducible: slow pages 38–45s, ~10% timeouts at 8 concurrency |
| I-03 | important | The script has 5 silent failure modes: BOM skipped, CRLF rewrites the whole file, inline comments misjudged as false, existing features writes duplicate keys, comment before the first key deleted |
| I-04 | important | `--apply` has no target protection; running it against a code repo copy silently modifies 87 files that will be overwritten |
| I-05 | important | content-inventory's C-11 still requires G4 to route by kind |
| I-06 | important | Contract B says "13 fields"; actually 14 |
| M-01 | minor | "Chinese not used in URLs" contradicts 151 percent-encoded tag URLs |
| M-02 | minor | Site tree missing `/unlock`; `/privacy-policy` source not written |
| M-03 | minor | 03 step 7 says "manifest 398"; the sampling says 10 posts but gives only 3 commands |
| M-04 | minor | The pasted diff is not the verbatim output |
| M-05 | minor | The script keeps a dead kind branch |
| M-06 | minor | Missing G2 self-review |

## This round of remediation

- **B-01**: §7 rewritten (both posts and assets copied, overwrite mode; 165 vs 79, set difference 92, `assets/note/` 0 local references); D-0030 corrected
- **B-02**: schema migration table's two image rows changed to "no change"; 03 §2's 72 → 57
- **I-01**: §8 split into "73 with key / 70 delete-only / 3 generated"
- **I-02**: script separates `[HTTP]` and `[网络]`; contract A and A4 spell out the judgment criteria
- **I-03**: precheck rejects BOM/CRLF/inline comments/duplicate features; read-back verification after write
- **I-04**: `--apply` rejects code repo copies, code repo root, non-git, dirty working tree
- **I-05/06, M-01–M-06**: corrected item by item

## Lessons learned this round

**"I have read this file" and "I have finished reading this file" are two different things.**
`deploy.yml` I did read it, but concluded at line 46—while asset copying starts at line 47. **Citing line numbers is a commitment**: writing `:37-46` is equivalent to claiming "there is no relevant content after line 46."
