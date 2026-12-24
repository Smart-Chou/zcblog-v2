# 18 · Stitch page coverage audit (against M0–M4)

> Question: Are all pages in Stitch design included in the plan?
> Conclusion: **Not all were included at audit time; after PO sign-off (D-0101), all page targets except encrypted unlock enter M2 schedule.** 33 `screen.png` are not 33 pages; M1 still explicitly no page redesign, pages start from M2.
> Audit date: 2026-11-02 · Input: `_design/stitch-baseline/` (33 screens)

---

## 1. First break down: what are the 33 files

| Category | Quantity | Description |
|---|---:|---|
| Desktop page screen | 15 | Home 3 sets, 404 2 sets, Archive/Tag 2 sets, Sponsor 2 sets, Links 2 sets, Notes 2 sets, Album, Redirect guard |
| Article/In-page state screen | 5 | Article share poster, Encryption unlock modal, Lightbox, Search spotlight, TOC |
| Mobile page screen | 4 | Home, Article, Album, Book/Film/Music aggregation |
| Overlay/Sheet screen | 8 | Encryption unlock sheet, Gesture cheatsheet, GitHub link application modal/sheet, Keyboard cheatsheet, Search spotlight 2, Redirect guard modal, Share sheet |
| Theme spec screen | 1 | Dark mode comparison |
| **Total** | **33** | Many are second layouts of same page or desktop/mobile forms of same overlay |

After consolidation: **11 page targets**: Home, Article detail, Archive, Tag, Album, Links/RSS, Notes, Sponsor, 404, Redirect guard, Book/Film/Music aggregation; plus **12 overlays/states** and **2 spec/component states**.

---

## 2. Coverage matrix

Legend: ✅ Explicitly planned · ⚠️ Only covered generically by "Key page QA/Component library", no page card · ⛔ Not in plan

| Stitch target | Representative screens | Current site routes | Planned location | Result |
|---|---|---|---|---|
| Homepage | `marx_s_blog_1/2`、`mobile_home` | `/` | **M2-P0 · P-01** | ✅ Scheduled |
| Article detail + TOC | `mobile_article_detail`、`toc` | `/article/*` | **M2-P0 · P-02**; TOC/Share/Encryption already present | ✅ Scheduled |
| Archive | `archives_tags_1` | `/archives/` | **M2-P0 · P-03** | ✅ Scheduled |
| Tag map | `archives_tags_2` | `/tags/` | **M2-P0 · P-03** | ✅ Scheduled |
| Gallery + lightbox | `albums`、`mobile_albums_gallery`、`fancybox` | `/albums/` | **M2 C-layer page 7 of 7 (gallery)**; lightbox exists | ✅ Partial |
| Friend Links / RSS Hub | `friends_rss_hub_1/2`, GitHub Application modal/sheet | `/friends/` | **M2-P1 · P-05**, Product Built-in Page (D-0101) | ✅ Scheduled |
| Notes / Blinko | `talks_blinko_1/2` | `/talks/` | **M2-P1 · P-06**, Product Built-in Page (D-0101) | ✅ Scheduled |
| Sponsorship / Acknowledgments | `donate_supporters_1/2` | `/donate/` | **M2-P1 · P-07**, Product Built-in Page; QR Code/Account Still Site-Injected (D-0101) | ✅ Scheduled |
| 404 | `404_1/2` | `/404` | **M2-P0 · P-04** | ✅ Scheduled |
| Navigation Guard | `redirect_guard`、`redirect_guard_modal` | `/redirect/` | **M2-P1 · O-01** | ✅ Scheduled |
| Books/Movies/Music / Anime Aggregation | `blog_3`、`mobile_culture_hub` | **`/culture/` (New)** | **M2-P1 · P-08**; Legacy `/bangumi/`, `/douban/` Retained or Redirect Pending Design (D-0101) | ✅ Scheduled |
| Search Spotlight | `pagefind_k_spotlight_1/2` | Pagefind Modal | **M2-P1 · O-01** | ✅ Scheduled |
| Share / Unlock / Shortcuts / Gestures | `share_satori_*`、`encrypted_*`、`keyboard_*`、`gesture_*` | Article page | Share/Shortcuts/Gestures Into **O-01**; **Encryption Unlock Deferred to Paid Feature Initiation** (D-0101) | ✅ Partial / ⛔ Unlock |
| Dark Mode | `dark_mode` | Site-wide | M1 token + dark variables; M1-4 atom baseline; **M2 V-01 page-by-page acceptance** | ✅ token / ✅ scheduled |
| C layer: projects / skills / devices / games / timeline / music | **Stitch doesn't have these screens** | Some routes not built | M2 C-layer 7 pages (excluding gallery) | ✅ In the plan, but not Stitch input |

---

## 3. What the plan actually says

- **M1**: 12 atoms, tokens, `/design/atoms` experiment pages; explicitly states "**no full-site redesign, no C-layer showcase pages**". Stitch's page-level design was **never meant to land** in M1.
- **M2**: 64 atoms + 23 UI components, C-layer 7 pages (projects/skills/devices/games/timeline/music/gallery), **core page patterns P-01–P-07**, **`/culture/` aggregation pages P-08**, **Overlay group O-01**, i18n, docs site, performance budget (D-0101 update).
- **M3**: pnpm workspace, packaging contract, content overlay, three-target deploy. **No page visuals involved**.
- **M4**: npm publish. **No page visuals involved**.

---

## 4. Gap list (mapped to M2 batches)

### P0 · Core reading paths
1. Home (3 layouts, desktop + mobile)
2. Article detail (body, TOC, share, encrypted unlock, copyright/related)
3. Archive + tag graph
4. 404

### P1 · Site modules and overlays
5. Blogroll / RSS Hub (incl. GitHub request modal/sheet)
6. Notes / Blinko
7. Sponsorship / Acknowledgments
8. Search spotlight, share sheet, navigation guard, keyboard/gesture cheat sheet, lightbox (can be one group of overlay components)
9. Books/films/music / anime aggregation (incl. mobile culture hub)
10. Layout acceptance for the 4 mobile pages (M1 only validates tokens/breakpoints, not pages)

### P2 · Visual acceptance
11. Page-by-page comparison in dark mode (M1-4 only covers atom/experiment-page baselines, not production-page acceptance)

---

## 5. How to fill the gaps without splitting into 33 cards

Split by "page pattern" rather than screen files:

| Batch | Card | Scope | Dependency |
|---|---|---|---|
| M2-P0 | P-01 Home page | Pick 1 of the 3 layouts as the official version + mobile breakpoints | M1 atoms/tokens |
| M2-P0 | P-02 Article Detail | TOC/share/encryption/copyright/related, keep existing behavior | P-01 |
| M2-P0 | P-03 archive + tags | Archive list + tag graph, shared filter/pagination | P-01 |
| M2-P0 | P-04 404 | CLI terminal version + editor version, choose one | P-01 |
| M2-P1 | P-05 links/RSS | Link cards, RSS aggregation, application modal/sheet | P-01 |
| M2-P1 | P-06 notes | Blinko list/filter/detail | P-01 |
| M2-P1 | P-07 sponsorship | Sponsorship tiers, ledger, acknowledgments; decide site-exclusive first | P-01 |
| M2-P1 | O-01 Overlay group | Search/share/unlock/navigate/shortcuts/gestures/lightbox | M1 modal base |
| M2-P1 | P-08 book/movie/music aggregation | **Create new `/culture/`**, Bangumi/Douban/music unified entry; legacy routes retained or redirect TBD | C layer data contract |
| M2-P2 | P-09 mobile acceptance | 4 pages × 2 themes × 3 viewports | P-01–P-08 |
| M2-P2 | V-01 dark mode page-by-page acceptance | Production pages light/dark screenshot baseline | All pages |

C layer 7 pages continue independent scheduling; don't mix them with Stitch's 11 page targets in one card.

---

## 6. PO approved (D-0101)

1. **Friend Links / Notes / Sponsorship = Product Built-in Pages**: Page Layout, Empty State, Error State, a11y Into Theme; Friend Links Data, Blinko Data, Sponsorship Account/QR Code Injected via Site Config or Data Adapter, Not Hard-coded Into Package.
2. **Encryption Unlock = Pending Paid Feature Initiation**: Not Into M2; Existing Paid Branch Continues Unmerged. Stitch's Unlock modal/sheet Retained as Design Reference, No Implementation Card Filed.
3. **Books/Movies/Music = `/culture/` Aggregation Page**: M2 New Aggregation Entry, Unify Bangumi / Douban / Music; Legacy `/bangumi/`, `/douban/` Retained or Redirect Decided During M2 Design, No 301 For Now.

---

## 7. Conclusion

- **Stitch visual values scheduled**: palette, font, font size, radius, container, shadow, and dark tokens included in `tokens.json` / `DESIGN.md`.
- **Stitch pages now scheduled for M2**: P-01–P-08 + O-01 + P-09 + V-01; M1 remains atoms only, without modifying production pages prematurely.
- **The only explicit out-of-scope item is encrypted unlock**: Wait until the paid feature project is approved to avoid introducing unmerged paid branch scope into M2.
- Next step: After completion of the M1 atom spec and PM acceptance, `blog-pm` will split M2 cards according to P-01–P-09; do not create 9 cards in advance to avoid WIP inflation.
