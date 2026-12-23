# M2-2b · Homepage visual polish evidence

Card: `t_c67107cc` (M2-2b, 0.5 person-day, no reopening of M2-2 / D-0110 option A's 8/4 structure)
Repo: `~/Documents/WebSiteCode/zcblog-v2` (local commit, no push)
Screenshots: 6 in this directory, `home-light|dark-390|768|1440.png` (overwrites the same-named file in M2-2)

## 1. Recent light and shadow: 4 thumbnails all use "no EXIF bar"

**Root cause (measured, not guessed)**: the gallery source image is "4:3 frame + 223px camera watermark bar at the bottom",
1920×1663 (the portrait one at 1920×2778 also has the bar, just cropped out by cover). After the old style set square images to
`object-fit: cover`: landscape scaled by width → the full 1663px height fits in frame, leaving the white bar in view;
portrait scaled by height → the white bar is exactly cropped out. So "first 3 have the white bar, 4th is full-bleed", and the 4 images' content bottom edges don't line up.

**Change**: `.photo-frame` square image + `overflow: hidden`; `.photo-image` image frame made with
`133.334% × 100%` (= 4:3 width × square height) centered, `object-fit: cover` + `object-position: center top`.
4:3 content fills the box; white bars fall outside and are cropped; cropping only occurs horizontally, no vertical overflow.
(Vertical overflow would overlap figcaption, causing axe to flag color-contrast incomplete — verified in testing, now avoided).

**Pixel Forensics** (measuring near-white pixel ratio in the bottom 8–12px strip of thumbnails, `lum > 247` counts as white):

| Location | Before | After |
|---|---|---|
| Image 1 (landscape) | 86.5% near-white, mean brightness 250.5 | 1.4% near-white, mean brightness 174.6 |
| Image 2 | 86.3% / 250.6 | 1.4% / 121.8 |
| Image 3 | 86.0% / 250.7 | 1.4% / 97.2 |
| Image 4 (portrait) | 0% / 142.1 (no white bar present) | 1.1% / 181.9 |

Pre-change data from old `home-light-1440.png` in this directory; post-change data from new image (1440 light).

**Caption Text**: Previously, the entire alt text (`深圳湾照片 2026-02-08 16:07:00`) was crammed into a 176px cell,
`overflow: 205/176` → ellipsis appeared in the middle of the timestamp (`2026-02-08 16:…`). Now split into
`地点` (collapsible, ellipsis) + `<time>` date (`flex: none`, tabular-nums),
all 6 viewport/theme combinations are `placeClipped=false / dateClipped=false`, displaying as
`深圳湾 ⋯ 2026-02-08`. `alt` still retains the full description including HH:mm:ss.

## 2. Right Column Card Rhythm

**Root Cause**: The rule "sidebar card uniform padding 24px" in `home.css` never took effect.
`.home .home-side > .card > .card__body` (0,3,0) was flattened by the Card atom scoped
`.card--pad-none .card__body[data-astro-cid-*]` (0,3,0), losing to the component's
`padding: 0` due to loading order. Consequently, content in all three cards touched the borders: title is **1px** from the left border (pixel-verified),
and dividers/list rows hit the border radius—"Friend Connections" has so few lines that the card boundary is invisible,
leading reviewers to describe it as "floating directly on the page." Similarly, `文化生活` titles/links lack indentation and misalign with the other two blocks.

**Fix**: Added `.card--pad-none` to the selector to reach (0,5,0).

**Verified after change** (all 6 viewport × theme combinations match exactly):

| Cards | Padding | title left indent | link right indent | Heading font size/font | accent underline |
|---|---|---|---|---|---|
| Recently Popular | 24px | 25px | 25px | 20px / Newsreader | 40px |
| Cultural Life | 24px | 25px | 25px | 20px / Newsreader | 40px |
| Friend links | 24px | 25px | 25px | 20px / Newsreader | 40px |

(25 = 1px border + 24px padding; pixel-measured "card left border → title first dark pixel column": 
1px before, 26.5 CSS px after.)

**Regression fixed along the way**: after padding was restored, the 4th friend link's title had less space, parent `.fri-title`'s
`text-overflow` does not apply to `inline-block` child elements → title is hard-clipped by half a character (`…在等` swallows `人`).
Apply ellipsis to `<a>`'s own box (`display: block` + `overflow: hidden`),
Now displays `生日那三天，我终于承认自己在…`, with no timestamp overlap (8px spacing).

## 3. Gate

| Gate | Results |
|---|---|
| `astro check` | **0 errors / 0 warnings** (241 files, 6 hints as baseline) |
| `astro build` | **420 page(s)** |
| `playwright test e2e/pages-home.spec.ts --retries=0` | **15 passed / 6 skipped** (skip = evidence test cases, requires `HOME_SHOTS=1`) |
| `node scripts/gates/verify-surface-tokens.mjs` | **PASS** `pages_hits=7(legacy frozen, new=0) new_hits=0 baseline=84/84` |
| `node scripts/gates/verify-component-inventory.mjs` | **PASS** `atoms=12 ui=23 page-organisms=11 layout=1 dup=0 total=47` |
| `node scripts/gates/check-tokens.mjs` | **10/10 PASS** |
| `node scripts/gates/verify-atoms.mjs` | **18/18 PASS** |
| `python3 scripts/gates/perf-budget.py dist` | **420 pages / 0 pages over budget** (page JS p95 27.5KB vs gate 30) |

Page-level: axe `.home` both themes serious/critical **0**, incomplete **0** (2 items from the whole-page document
are still pre-existing shared Header/Footer issues, outside the file boundary → M2-12/V-01); Tab 52/52 reachable, focus ring on page content
Color deviation 0; reduced-motion 7 probes · 0 animations · 0 shifts; CLS 0.0000; 6 viewport groups, 0 horizontal overflow.

## 4. Differences from M2-2 screenshots

1. The four thumbnails no longer have white EXIF bars; image content bottom edges are aligned (in M2-2, the first 3 have white bars, the 4th is full-frame).
2. The caption below the thumbnails changed from `深圳湾照片 2026-02-08 16:…` to `深圳湾  +  2026-02-08`, with no truncation.
3. The three right-column cards now inset content uniformly by 24px; title/accent/"View all" positions align across all three
   (in M2-2, content hugged the edges and the cards read as having no container).
4. Thumbnail framing is "closer" than before: the square keeps only the middle 75% width of the original 4:3 frame (an inevitable result of removing the watermark).
5. The 4th friend-link title switched from hard clipping to ellipsis truncation.

## 5. Boundaries and known items

- Only 2 files changed: `src/components/Index/Photos.astro`, `src/styles/pages/home.css`.
  Untouched: `index.astro` / `en/index.astro` / `Posts.astro` / `Popular.astro` / `Talk.astro` /
  `src/components/UI/**` / `tokens.json` / `DESIGN.md` / `BaseLayout.astro` / shared `src/styles/**`.
  Not one character of `e2e/pages-home.spec.ts` was changed.
- The top-right of `文化生活` still reads "Douban" (source attribution), not "View all" — that link's copy lives in
  `src/pages/index.astro` (outside this card's file boundary). Position/font size/baseline now fully match the other two blocks;
  To unify the copy, separate authorization is needed to change one line in `index.astro`.
- The 6 screenshots were retaken with the same logic as `HOME_SHOTS=1`, but this machine's direct connection to the `marxchou.com` image host is unstable
  (when the spec runs directly, a single thumbnail occasionally renders blank). **The 6 final screenshots saved to disk (14:18)** were instead retaken with a same-logic script: "first locally cache 4
  CDN thumbnails → use `page.route` to fulfill same-named requests with local bytes",
  6 `brokenImgs=0` groups; the `HOME_SHOTS=1` channel on the spec side itself still works; it's just that on this machine, with its unstable direct connection,
  the image host needs pre-warming.

## 6. Independent verification (this round run 31, 2026-11-04 14:18)

The working tree is clean after `cbeb19b` (comments only); screenshot timestamps are later than the last visual change,
so the evidence visually matches HEAD. The verification script injects 4 CDN thumbnails offline and measures pixel-by-pixel/element-by-element:

**Photos (6 viewport groups × themes, all consistent)**
- All 4 images `loaded=true`; natural 480×415 ×3 + 480×694 ×1 (matches 'content 4:3 + 221px white strip').
- Near-white pixel share in the bottom 8px / 1px strip of the viewfinder (`r,g,b > 247`): **0.00%**; mean luminance 76.4–176.2
  (the two dark-sky images are naturally lower); no white EXIF strip.
- 1440/768 single row, four columns: `frameBottom` all 2134.80 / 2263.19 (strictly equal within the same row);
  At 390: 2 columns, 2 rows; each row's columns match at 2553.91 / 2766.20 respectively.
- Image does not overflow the frame (`imgBottom - frameBottom = 0`); 8px gap to caption (`imgBottom - captionTop = -8`).
- `placeEllipsis=false`, `dateOverflowRight=0`; caption text is `深圳湾` + `2026-02-08` for all 4.

**Right-column cards (all 6 groups identical)**
- Three cards `background` are respectively fixed as `rgb(255,255,255)` (light) / `rgb(26,28,34)` (dark),
  `border` is always `1px rgb(235,228,216)` / `1px rgb(42,46,56)`, with consistent radius.
- `card__body padding = 24px`; title is 25px from the card's left/top edges; top-right link is 25px from the right edge;
  `section-header` height 42.8px, accent decorative bar **40×2px** (light `rgb(200,75,49)` /
  dark `rgb(224,93,67)`) — identical values across all three cards.
- The "View all" links in the two sub-panels of "Cultural Life" are also 25px from the card's right edge, matching the outer link baseline.
- Card spacing: 24px at 1440, 32px at 390/768 (breakpoint values); no residual margin jitter between the three cards.
- All 6 groups `scrollWidth - clientWidth = -15` (no horizontal overflow), `brokenImgs = 0`.

**Gate re-run (this round)**
- `astro check` 0 errors / 0 warnings / 6 hints (241 files)
- `astro build` **420 page(s)**
- `npx playwright test e2e/pages-home.spec.ts --retries=0` → **15 passed / 6 skipped**
  (skip = the 6 entries of `evidence screenshots`, `test.skip` when `HOME_SHOTS !== "1"`; screenshots produced separately)
- `verify-surface-tokens` PASS（`new_hits=0`，baseline 84/84）
- `verify-component-inventory` PASS (47; usage snapshot drift hint tag/card is pre-existing, file outside the boundary)
- axe re-run: `.home` scope light/dark all `serious/critical=0 incomplete=0`;
  Full-page document: light `serious=0 + incomplete 2`, dark `serious=1 + incomplete 2`
  — all are shared Header/Footer pre-existing issues (outside boundary → M2-12/V-01), matching the baseline recorded in M2-3.
- `git status --porcelain` is empty (the measurement script only covers `~/.hermes/profiles/blog-fe/cache/scratch/`).
