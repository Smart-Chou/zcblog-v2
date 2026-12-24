# M8-6-4 · Sponsor page visual redo

- Card: `t_b0c45ba9` (M8-6 batch 1 · sponsor)
- Spec: `docs/_reviews/M8-6/acceptance-standard.md` §2.4 (P4-01...P4-06) + §1 common items + §4 V-06
- Conclusion: **structure, five states, a11y, CLS all closed**; implementation commit `fdf10a7` + two overflow fixes, operator review adds 3 more.

## 1. Implementation

| Sections | Results |
|---|---|
| Header | `PageHero` (kicker / h1 / lede / meta); h1 retains `.donations-title#donate-title` |
| Payment methods | `SectionHead` + 3-column payment cards (wechat / alipay / paypal); real QR code assets, 0 empty `src` |
| Annual ledger | Added `<table>` + `<caption>` + `th[scope]`; without real settlement data, **amounts/progress are not rendered** — no 0s, no numbers copied from the design mockup; switches to a card list at 375 |
| Honor roll | `DonatorsList` (ok) / `DataState` (empty / error); the 4 placeholder names in `donators.json` are cleared |
| Sponsorship Q&A | Added 3 entries, copy taken from `donate_supporters_2/code.html` L521+ |
| Visual closeout | `radius-xl → lg`; added `prefers-reduced-motion`; payment grid collapses to 1 column ≤768 / 3 columns ≥1024 |

## 2. Operator review fixes

Full e2e (32 items) first run exposed 3 real issues, all fixed:

1. **G-08 false red**: a literal `placeholder` in the English ledger description was hit by the "0 placeholder fake data" assertion. Changed to `stand-in`; semantics unchanged.
2. **axe light contrast**: ledger table header `--color-fg-muted` on `--color-bg-muted` is only **3.86:1** (12px); 2 `th` flagged serious; changed to `--color-fg-heading`.
3. **CLS @390 = 0.2231**: with QR code `img` unloaded, `block-size:auto` made the card height jump from 272→325px; added `aspect-ratio:1` to the frame of `QrCard` and fixed the image at `10rem × 10rem`; measured `/donate/` @1440 and @390 CLS both **0.0000**.

Also: `PageHero` gained an optional `titleClass` (needed by the page's existing contract selectors); added to `DESIGN.md §5.6.13` and `pagehero.json`; `DESIGN.md` snapshot, blog2.0 source of truth, and `DESIGN.vendor.json`'s md5/bytes/lines are synced.

## 3. Verification

| Item | Results |
|---|---|
| `astro build` | **482 pages / Complete!** |
| `tsc --noEmit` | **0** |
| `gates:all` | **8/8 PASS** |
| `verify-atom-docs` | **8/8 PASS** |
| Full `pages-talks-donate.spec.ts` | **32 passed (11.2m)**，exit 0 |
| axe donate（light/dark） | serious = 0、incomplete = 0 |
| CLS | `/donate/` @1440 **0.0000**、@390 **0.0000** |
| 375 ledger | Card-based, 0 horizontal overflow, clickable area ≥44 |
| G-08 | 0 placeholder names / 0 empty `src` |

## 4. Evidence

`shots/`：`donate-light-1440.png`、`donate-dark-1440.png`、`donate-light-390.png`、`donate-375-light.png`。
