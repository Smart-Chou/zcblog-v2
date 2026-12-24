# G1 gate review record · Round 4

- Date: 2026-10-30
- Review role: Round 4 red team (new session)
- **Conclusion: `REQUEST_CHANGES`** (4 of 9 items truly fixed, 5 half-fixed/unfixed)

## What it did this round

It didn't just read docs — **HEAD-checked all 382 A4 URLs one by one, 382/382 = 200**, then pointed out where the checklist members were wrong. Highest review quality of the four rounds.

## Key findings

**G4-01 (blocking): `/blog/` is a redirect stub, the real first page is `/blog/1/`.**
`/blog/` is only 300 bytes, content is `meta refresh → /blog/1/`; `/blog/1/` is a 16KB content page, canonical points to itself, and is linked by `/blog/2/`'s `rel="prev"`.
My checklist wrote "10 pagination = `/blog/` + `/blog/2..10`" — **the redirect stub was counted as a page, the actual first page indexed by search engines isn't in the checklist**. If a new site doesn't emit `/blog/1/`, A4 still passes all green, while the indexed page in production 404s.

**G4-02: A4 misses non-article endpoints in P0.**
`/atom.xml`, `/feed.json`, `/robots.txt`, `/sitemap-index.xml`, `/en/blog/`, `/en/tags/` all 200, but none in the 382. Dropping the atom feed still passes A4.

**G4-03: The attribution arithmetic for 282→272 is wrong.**
I wrote "282 raw − 4 case-merge groups = 272". Actual: 85 published posts normalize to 272, 86 posts including drafts normalize to 278, raw strings 282. **Put the 86-post numerator and 85-post denominator in one sentence**, 282−4=278≠272, the missing 6 are draft-exclusive tags.

## This round of remediation

- **A4 refactored into A4a/A4b two segments**: A4a pages 383 (incl. `/blog/1..10` + redirect stubs), A4b endpoints 9, deduped **391 entries**; no more handwritten numbers, instead `scripts/build-url-manifest.py` generates from "sitemap snapshot + probe routes + content repo projection" → `docs/_data/url-manifest.txt`
- **Scope unification** (G4-03/06/07): tag 272/211/29/61, DOCKER 31, orphan fields only category 1 (other 4 are 0), `article/` are 0-byte empty files not copies
- **Void markers**: D-0010 points to D-0015; D-0018 entire table marked "do not cite"; D-0021 marked "voided by D-0024"
- **Freeze order raised to v3**, references schema v3; removed §5.4 "pending snapshot" (done)
- **R-02 trigger condition** changed to "any of the 391 entries in A4 list returns non-200", with note in parentheses that tag/pagination not in sitemap
- **A13 sampling** hardcoded 3 posts per real distribution (only 3 posts site-wide have feature; 4 categories share same demo post)
- **A12 adds precondition**: must run on V1 build before paid demo merge; otherwise count is 274 not 272

## Incidentally found (entered G5)

Production site `/robots.txt` single response **8.5 s**, causing serial probe of 391 entries to time out. Pre-cutover full verification **must be concurrent** (~8 workers), otherwise verification itself takes 10+ minutes.

## Lessons learned this round

**"List has 382 entries" and "these 382 entries cover everything required" are two different things.**
List members came from my own assumption: I thought `/blog/` was page 1. Actual curl revealed it's a 300-byte redirect stub. **Criterion coverage depends on whether you actually opened every single entry.**
