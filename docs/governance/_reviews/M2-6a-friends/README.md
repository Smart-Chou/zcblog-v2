# M2-6a · P-05 Friends page acceptance record

Card `t_cbb905a4` · 2026-11-04 · Parent card M2-5 `t_3548e4a5`

## 1. What was done

| Layer | File | Description |
| --- | --- | --- |
| Data contract | `src/data/adapters/friends.ts` (new, 236 lines) | Three states (ok / empty / error) + normalization + deduplication + never throws |
| Data injection | `src/config/ui.ts` | `friendsPage.dataFile` only holds **slot pointers**, no friend link content |
| Page routing | `src/pages/{,en/}friends/index.astro` | Only does "fetch data → pass to component", same data both sides |
| Page body | `src/components/Pages/FriendsContent.astro` | 761 → 353 lines; hero / three states / application two-column / notes |
| Cards | `src/components/UI/FriendPill.astro` | Redesigned as design system card (0 color literals, avatar `alt=""`, focus ring) |
| Styles | `src/styles/pages/friends.css` (new, 590 lines) | 0 hex/rgb/hsl; px only 1px/2px and breakpoints |
| unit test | `src/data/adapters/friends.test.ts` (new, 213 lines) | 23 cases: normal / empty / error three fixture sets |
| e2e | `e2e/pages-friends.spec.ts` (new, 556 lines) | 17 cases |

`FriendCard.astro` **unchanged**: it serves homepage right column "Friends Connect" (`Index/Friends.astro`, styles in `pages/home.css`),
Changing it would cross boundary and modify homepage. Friends page now uses `FriendPill` (redesigned card).

## 2. Three-state semantics (core of this card)

```
undefined / null / [] / {} / {items: []} → empty (empty state)
String / number / {items: "oops"} / entire batch invalid → error (error state)
Remaining → ok (card grid)
```

- Page always 200: empty and error states are **page states**, application entry, template, comment area render as usual.
- Missing slot (`dataFile` empty string / file not found) is detected by glob at build time as `undefined` → empty state, build does not fail.
- Error state and empty state are visually distinct: error state is `Alert(tone=warning)` + reason code, empty state is dashed border + apply CTA.
- Legacy shape compatibility: `{id, link, avatar, style}` → `{name, url, avatar}`; `style` (old inline colors) **discarded, not read**,
  Otherwise each card carries its own hex, bypassing theme and contrast validation.

## 3. Empty state / error state are verified via real build, not mock.

Adapter supports build-time toggle `PUBLIC_FRIENDS_STATE=empty|error` (only affects page state, does not modify data files).
In e2e, two real `astro build --outDir test-results/friends-<state>` runs, then directly read artifact HTML to assert:

| Assertion | empty | error |
| --- | --- | --- |
| Both zh / en routes are built. | ✅ | ✅ |
| `data-friends-status` | `empty` | `error` |
| `class="friend-card"` occurrence count | 0 | 0 |
| h1 / apply entry / copy button | in | in |
| status block | `[data-friends-empty]` + CTA | `[data-friends-error]` + `.alert--warning` + reason code |

Re-run:

```bash
PUBLIC_FRIENDS_STATE=empty npx astro build --outDir test-results/friends-empty
PUBLIC_FRIENDS_STATE=error npx astro build --outDir test-results/friends-error
```

> Build time variance is large (measured 47s ~ 3.7min, images use sharp cache, preview server running concurrently);
> e2e sets single build timeout to 420s, test timeout to 600s — prefer slow over false red when machine busy.

## 4. axe (scope = `.friends` subtree, dual theme)

```
friends @light  serious=0 critical=0 incomplete=0
friends @dark   serious=0 critical=0 incomplete=0
```

tags: wcag2a/aa + wcag21a/aa + wcag22aa. Document-level legacy issues: light serious=0 / incomplete=2,
dark serious=1 / incomplete=2 (all fall on shared Header/Footer, same debt as M2-5, attributed to M2-12).

Three axe criteria addressed and fixed at the source in this card:

1. **`--color-fg-muted` fails on small font size + light background**: `bg-muted` 4.17(light)/4.34(dark), `bg-sunken`
   4.41/4.24, dark `bg-raised` 4.01 — diff 0.16~0.49, all stuck at 4.5. Changed 4 instances of 12~14px small text to
   `--color-fg-default` (8.49/8.73); hierarchy is handled by font size and weight.
   → Whether to adjust the token itself belongs to M2-12 token review; this card does not modify `tokens.json`.
2. **`aria-label` attached to bare `<span>`** → `aria-prohibited-attr` (incomplete): removed aria-label from count badge,
   as visible text "7 Friends" is self-explanatory.
3. **Text nodes with 1~2 characters** → color-contrast `incomplete` ("content is too short"): changed step numbers from
   `<span aria-hidden>1</span>` to native `<ol>` `::marker`; no longer contains single-character text in DOM,
   improving semantic completeness (screen reader reads "List, 3 items").

## 5. Page criteria (§3.0 eight rules + this card's specific fixes)

| Criterion | Measured |
| --- | --- |
| Route 200 (zh/en) | ✅ `/friends/`、`/en/friends/` |
| Exactly one h1, no heading level skipping | ✅ 1 h1 / 3 h2 / 4 h3, 0 skips (dual language) |
| light/dark × 390/768/1440 no horizontal overflow | ✅ 6 combinations, 0 overflowing elements |
| axe (dual theme) | ✅ See §4 |
| Keyboard Tab + focus ring ≥2px = `--color-ring-focus` | ✅ Tabbed through all 14 focusable elements within the shell; all have rings |
| reduced-motion: 0 active animations, displacement <0.5px | ✅ |
| CLS (2s after load) | ✅ 0.0000 @1440 / 0.0000 @390 |
| Closed state: 0 extra requests | ✅ No overlay on page; copy button uses inline event delegation, no extra chunk loaded |
| Card contract | ✅ 7 cards: all http(s), `target=_blank`, `rel` includes `noopener`, avatar `alt=""` + 48×48 |
| Copy button | ✅ 5 (4 fields + template), have aria-label, click toggles 'copied' and reverts in 1.5s |

## 6. Size

| Artifacts | Values |
| --- | --- |
| `dist/friends/index.html` | 65.8 KB raw / 16.4 KB gz (incl. inline page CSS) |
| `src/styles/pages/friends.css` | 3867 B gz, 0 color literals |
| page-level JS | 0 new chunks (copy logic inlined in existing page scripts) |
| perf-budget | 420 pages, 0 over budget; page p95 HTML 80.2KB (gate 105), JS 29.1KB (gate 30) |

## 7. Gate

```
check-tokens        10/10 PASS
verify-atoms        18/18 PASS
verify-surface PASS pages_hits=7(legacy frozen, new=0) baseline=61/84 (tightened from 74)
astro check         0 errors / 0 warnings / 6 hints
astro build         420 page(s)
perf-budget 0 pages over budget
vitest 23 passed (friends adapter three states)
e2e pages-friends   17 passed
design-atoms.visual 72 passed
```

`docs/surface-token-baseline.json` was tightened by `--update` (74 → 61): `FriendsContent.astro` (4 items)
hex/rgba in `FriendPill.astro` (2 items): all zeroed out; the file disappeared from the baseline entirely. The ratchet only decreases, never increases; this is tightening, not loosening.

## 8. Evidence

| File | Description |
| --- | --- |
| `friends-light-1440.png` | 1440 light full page |
| `friends-dark-1440.png` | 1440 dark full page |
| `friends-light-390.png` | 390 light full page |

Additional `e2e` runtime artifact: `test-results/axe-friends/friends-{light,dark}.json` (raw axe result).

## 9. Legacy (out of scope for this card)

- `scripts/fetch-friends.mjs` still writes `src/data/friends.json` in the old shape (the card explicitly states "do not migrate the scrape script");
  adapter already supports the legacy shape, so the fetch script works without changes.
- The 4-column grid leaves empty slots in the last row when "item count % 4 ≠ 0" (7 items → 4+3). Changing `auto-fit` or centering the last row is a visual decision,
  left for joint review during V-01 page-by-page acceptance.
- Waline "Expand comments" button (`article.css`, shared) lacks a ≥2px focus ring; because it is placed outside `.friends`,
  This card's focus ring criterion is unaffected, but it is site-wide shared debt.
