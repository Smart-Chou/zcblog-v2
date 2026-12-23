# M2-6b · P-06 Essays / P-07 Tips acceptance package

> Card ID: `t_776bd105` (M2-6b) · Parent card M2-6a (P-05 Friend links)
> Conclusion: Both pages are wired into the "built-in product page + data adapter" chain, all three states are covered, and all 7 gates are green.
> Evidence directory: 6 screenshots at the same level as this README (`talks-*` / `donate-*`).

---

## 1. What was done

| Layer | File | Description |
| --- | --- | --- |
| Data | `src/data/adapters/talks.ts` (new) | Blinko / memos: normalize three shapes — site shape (`datetime`+`content`+`images`), API as-is (`createdAt`+`attachments[].url`), wrapped shape (`{items|data|notes|talks}`). Never throws; sort by time descending; unparseable times sink to bottom; extract `#话题` and remove from body; stable id (data source id or djb2 hash). |
| Data | `src/data/adapters/donate.ts` (new) | Two input types: ledger slot (`donators.json`) + payment method injection (`donatePage.accounts`). Payment methods: keep only entries with a QR code or an http(s) link — empty-string QR codes and targetless shells are dropped in adapter. |
| Testing | `src/data/adapters/talks.test.ts`, `donate.test.ts` (new) | 25 cases (13 + 12): three states, dirty data does not throw, stable id and deduplication, time pinned to bottom, `¥`/slash date normalization, **No QR code image, no payment method**. |
| Configuration | `src/config/ui.ts` (+ injection point) | `talksPage { dataFile, sourceUrl, sourceName }`, `donatePage { dataFile, accounts[] }`. Only slot pointer and payment method description, no page copy; `config/feature.ts`, `donators.json` unchanged. |
| Component | `Pages/TalksContent.astro`、`Pages/DonateContent.astro` | Reordered into hero / timeline / topics, hero / support methods / list / acknowledgments; all three states live in the component and it does not crash when `feed` is missing. |
| Component | `UI/EssayItem.astro`、`UI/DonatorsList.astro`、`UI/QrCard.astro` | Legacy version reset to design system: 0 color literals, all sizing via tokens, 2px focus ring, dates no longer hover-only, no image rendered without a QR code image. |
| Styles | `src/styles/pages/talks.css`, `donate.css` (new) | Editorial layout language (mono kicker + serif heading + short accent rule + date rail). 0 hex/rgb/hsl, px only for 1px and breakpoints. |
| Routing | `src/pages/{,en/}talks/index.astro`、`src/pages/{,en/}donate/index.astro` | Only handle data fetching + QR code asset parsing + handoff to component. |
| Gate | `e2e/pages-talks-donate.spec.ts` (new) | 25 cases: routing / h1 hierarchy / overflow / axe / keyboard focus ring / reduced-motion / CLS / two-page contract / closed icon set / empty and error states in a real build / 6 screenshots. |

URLs unchanged: `/talks/`, `/en/talks/`, `/donate/`, `/en/donate/`.

## 2. How the three states are verified (not mock)

`PUBLIC_TALKS_STATE=empty|error`, `PUBLIC_DONATE_STATE=empty|error` only switch page state; do not change data files;
e2e uses the same `astro build` chain and outputs to `test-results/m26b-*`, then reads the artifact HTML and asserts:

| state | Assertion |
| --- | --- |
| talks empty | `data-talks-status="empty"`, 0 `.essay-card`, `[data-talks-empty]`, no topic cloud, h1 present, zh/en dual routes |
| talks error | `data-talks-status="error"`, `alert--warning`, reason code, empty state block not rendered |
| donate empty | `data-donate-status="empty"`, `data-donate-accounts="0"`, **no `.donations-methods`, no `src=""`**, acknowledgments section still present |
| donate error | Same as above + `[data-donate-error]` + reason code; payment methods area unaffected |

Equivalent verification: "Delete site data → still returns 200". Pages do not depend on build-time data existence.

## 3. Acceptance data

| Item | Results |
| --- | --- |
| `check-tokens` | 10/10 PASS |
| `verify-atoms` | 18/18 PASS |
| `verify-surface-tokens` | PASS · Component color literals 61 → **47** (EssayItem 1 / DonatorsList 10 / DonateContent 3 items zeroed out after tokenization) |
| `vitest`（talks + donate） | **25 passed** |
| `astro check` | 0 errors / 0 warnings / 6 hints |
| `astro build` | 420 pages |
| `playwright` (this card's spec) | 25 passed |
| `perf-budget` | page 0 exceeds budget; page class p95 HTML 80.2KB (gate 105) / JS 29.3KB (gate 30) |
| `design-atoms.visual` | 72 passed (no regressions) |
| axe (page body) | light serious=0 incomplete=0；dark serious=0 incomplete=0 |
| axe (full page, record only) | dark serious=1 (pre-existing issue shared with Header/Footer, → M2-12), incomplete=2 |
| CLS | `/talks/` 0.0000@1440 · 0.0000@390；`/donate/` 0.0000@1440 · 0.0000@390 |
| Keyboard | 9 focusable elements in the talks shell, 1 in donate; focus rings all ≥2px and = `--color-ring-focus` |
| reduced-motion | Both pages: 0 running animations, 0 displacement |

Size (gzip): `/talks/` HTML 16.7KB, page-level CSS 1.76KB; `/donate/` HTML 16.3KB, page-level CSS 1.63KB;
Shared `tokens.css` 2.09KB + `BaseLayout.css` 23.3KB (no new JS chunk in this card).

## 4. Evidence screenshots

| File | Theme / width |
| --- | --- |
| `talks-light-1440.png` / `talks-dark-1440.png` / `talks-light-390.png` | Essays |
| `donate-light-1440.png` / `donate-dark-1440.png` / `donate-light-390.png` | Donate |

> The essay image is an empty placeholder in local screenshots: image source `memos.marxchou.com` is unreachable from the local network (curl HEAD 15s timeout),
> Unrelated to the page. The artifact contains all of `<img>`'s `src/width/height/alt` (asserted by e2e); loads normally on an external network.

## 5. Decisions in this card

1. **The track line is drawn with real elements, not `::before`**: axe flags absolutely positioned pseudo-elements as "background color undetermined",
   downgrading the contrast check for the entire timeline to `incomplete` (measured 40+ nodes). Switched to `<span class="talks-rail">`.
2. **Contrast is measured only after transitions settle**: theme switching triggers `color` / `background-color` transitions (up to 350ms),
   `getComputedStyle` returns interpolated mid-transition colors, so axe computes contrast on the mid colors → false failures (measured 2.89 / 1.5).
   e2e waits 420ms after switching themes and injects `transition:none` during the axe run.
3. **Payment methods are injection points, not data**: `donatePage.accounts` describes "id/icon/QR filename/link",
   QR codes are parsed by the page with `astro:assets`; **empty array = render none**, the default never produces an empty `<img>`.
4. **No avatar, no initial**: A single-character text string also downgrades axe contrast checks to `incomplete`;
   Switch to closed-set icons `tabler:user-circle` (also prevents "Zheng Shiyi" from rendering as "Zheng Shi").
5. **Topic counts include units** (`5 次` / `5×`): Similarly, pure single-digit numbers trigger axe's "content too short" downgrade.
6. **Icons must come from the closed set**: Names not in `Icons/index.ts` render as the `?` fallback; added e2e test cases
   Asserting 0 instances of `?` in the two page shells (this card encountered missing `tabler:message-2` / `tabler:hash`).
7. **`data-*` state attributes**: `data-talks-status/total`, `data-donate-status/total/accounts/enabled`,
   Allowing e2e and ops to read state directly from artifacts without parsing text.

## 6. Scope and deviations

- Modified **17 source files** + `docs/surface-token-baseline.json` (gate artifacts: 61 → 47, only decreases, never increases).
  The "10 source files" budget in the card contradicts the 17 files listed in the "File Boundary" section—executed per the boundary list,
  No boundary violations into `FriendsContent` / `friends.ts` / `atom/**` / `scripts/fetch-*` / `tokens.json` / `DESIGN.md` /
  `config/feature.ts` / `data/i18n` / `UI/Donate.astro` (verified item-by-item with `git diff --name-only`).
- Tests placed in `src/data/adapters/{talks,donate}.test.ts`, not the `__tests__/` subdirectory specified in the boundary:
  The acceptance command path is the former (same trade-off as M2-6a).
- Single e2e build measured at 40~150s (longer when machine is busy); 4 fixture states make this spec take 4~8 minutes to run alone;
  Timeouts set to 420s/case and 600s/build to avoid false reds.

## 7. Not doing / Deferred to later

- Not migrating Blinko scraping scripts (`scripts/fetch-*` untouched)—scraping remains a site-side concern; pages only consume slot artifacts.
- No real ledger data (`donators.json` unchanged).
- `--color-fg-muted` contrast on `bg-muted` / `bg-sunken` (4.0~4.4) remains a token-level issue → M2-12;
  This card avoids it at the page layer by using small text for `--color-fg-default`; tokens were not modified.
- Shared Header/Footer full-page axe legacy issues (dark serious=1) → M2-12.
