# Dogeared Radio · Site-level SitePlayer (M8-4)

> 2026-11-12 · Site-level floating player. Contract merged into **DESIGN.md §5.7.1** on 2026-11-12 (v1.2.0, D-0164); `blog2.0/docs/26-m8-4-player-spec.md` demoted to working design draft; §5.7.1 takes precedence in conflicts.
> Routes: `/radio/` (zh) · `/en/radio/` (en) · added to main nav and sidebar, indexable (D-0163)

## 1. Status: upgraded from "page-level Dock" to "site-level SitePlayer"

Previous version: `/radio/`-exclusive `RadioDock` (removed). Now:

- Player mounted by `SitePlayer.astro` in **BaseLayout**, with its node outside `#app` → swup replaces only `main`, player identity unchanged → **playback continues across pages**.
- **arm-on-play**: before a visitor presses play, site-wide **0 `.site-player` nodes, 0 media requests, 0 bytes of player chunk** (spec §2.2 S0 'not hidden, absent', §3.3 'zero visual change on pages without a player'). After play is pressed, write `localStorage.dogeared-radio-armed=1`; every page then includes it; pressing close clears it.
- The `/radio/` page is the only exception: it ships with its own trigger button, so the player is always mounted there (otherwise clicking the button does nothing).

## 2. Radio station (data source `src/config/radio.ts`)

| Radio station | Stream | Description |
|---|---|---|
| **Radio Paradise · Main Mix** (only) | `https://stream.radioparadise.com/mp3-128` | Manually curated, ad-free; official stream links page explicitly targets third-party players. |

**Only one station kept** (D-0171, work `f8f82510`): Nightride FM removed—the site has no citable authorization text (`/terms` `/tos` `/terms-of-use` `/about` all return the same homepage; old terms page 410 Gone). A reachable stream does not grant the right to play. `Devs.fm` was excluded earlier: the client hangs on the startup animation, and neither the page nor JS chunk contains an audio source.

CSP: `media-src 'self' https://stream.radioparadise.com` (exact origin, no wildcards; `dist/` site-wide `grep -rl nightride` = 0 files).

## 3. Differences from spec (3 items, all with rationale)

| spec | Implementation | Reason |
|---|---|---|
| §4.3 Progress bar + `aria-valuetext` | **Do not render the progress bar** | The current source is an **unbounded live stream** (no duration, cannot seek). Rendering a bar that stays at 0 is a false state. Restore it per spec when switching to an on-demand source. |
| §2.1 S3b `ended` substate | Handling retained in code; not actually triggered. | Same as above: live stream does not `ended`. |
| §3.2 card height formula: 132 / 100 | Use `ResizeObserver` to write actual height to `--site-player-block-size` | Copy length and state both vary in practice; hard-coded formula values break under i18n or long station names. Avoidance invariants (V1–V3) remain unchanged. |

## 4. Measured (Playwright / Chromium, local preview)

| # | Criterion | Results |
|---|---|---|
| A | Site-wide player node count for cold visitors (without pressing play) | **0** |
| A | Whether cold visitors load the player chunk | **false** |
| A | Cold visitor media request count | **0** |
| B | `/radio/` click "Open player" | `data-state=expanded`、`data-playing=true`、`readyState=4`、`paused=false`、`aria-label="暂停：Radio Paradise"` |
| B | Play button has `aria-pressed` | **false**（spec §4.2 A3） |
| C | swup page transition → `/archives/` | Player node count **1**; `sameNode=true`, `paused=false`, `currentTime`: 0.88 → 2.34 monotonic increase |
| D | Click close | Node count **0**; `armed` marker cleared; audio source removed |
| D | media requests throughout | Only 1 `stream.radioparadise.com/mp3-128` |
| E | 375 expanded state | Player `bottom=728` vs BottomTabs `top=751` → **23px spacing**; no horizontal overflow |
| F | Article page + player + scroll to bottom | Last paragraph body text and footer do not intersect the player (V3 PASS), `--site-player-block-size=108px` |
| — | axe 375 light/dark、1440 dark | serious/critical **0** |
| — | axe 1440 light | Only pre-existing site `pf-trigger-text` / `nav-menu-btn-label` (4.4:1), not player content |
| — | Page-level visual baseline (macOS, 42 snapshots) | **42 passed** (zero changes for non-playing visitors under the arm strategy; pass if no baseline was regenerated) |
| — | `type-check` | 0 |
| — | `gates:all` | 8/8 PASS (18/18, 10/10, 14/14 all green) |

JS budget (spec §6.3): gating script **294 B (uncompressed) / 294 B gz** (budget ≤0.5KB), player chunk **3025 B gz** (budget ≤4KB).

## 5. Extra rule: only one audio stream plays site-wide.

spec §6.2 item 12 requires "Must not play audio at the same time as the `/music/` in-page player." Implementation: listen on document (capture) for any `play` event from `HTMLMediaElement` and call `pause()` on itself first — so regardless of how the in-page player is written or what audio components are added later, only one stream plays.

## 6. File

- `src/components/UI/organism/SitePlayer.astro` — global styles + gate script (**no DOM output**)
- `src/scripts/site-player.ts` — player chunk (on-demand import)
- `src/config/radio.ts` — radio data (sole URL source)
- `src/config/radio-flags.ts` — gate constants (so only a few hundred bytes of the gate script are inlined)
- `src/components/Radio/RadioPageContent.astro` — `/radio/` page content (only emit `radio-open` / `radio-station` events)
- `src/pages/radio/index.astro` / `src/pages/en/radio/index.astro` — page shell
- `src/styles/pages/radio.css` — page layout
- `src/layouts/BaseLayout.astro` — mount `<SitePlayer />`
- `src/components/BaseHead/ContentSecurityPolicy.astro` — `media-src`
- Removed: `src/components/Layout/RadioDock.astro`, `src/scripts/radio-dock.ts`

Acceptance script: `docs/_reviews/radio-dock/site-player-check.cjs` (A–F: six real-run assertion groups).
Screenshot: `docs/_reviews/radio-dock/shots/site-player-*.png`.

## 7. Navigation entry (D-0163)

- In `navLinks`, add 'Radio' after 'Music'; in `sidebarConfig`, add 'Radio' to the 'Projects' group.
- Copy uses i18n key `nav.radio` (added to all 10 dictionaries); no Chinese is hard-coded in components (§5.6.0 G1).
- In `/radio/` and `/en/radio/`, remove `noindex`; pages are already in sitemap and indexable.
- Tested: desktop menu: 17 items in one row ('Radio' between 'Music' and 'Culture'; two rows come from 'Shortcuts' wrapping to the second row, existing layout behavior); 375 menu: 4 rows, no overflow.

## 8. Acceptance

- `e2e/pages-radio.spec.ts`: **11 passed / 1 skipped** (Category IV real-audio test cases skipped by default); **12 passed** with `RADIO_LIVE=1`.
- `verify-i18n`: **8/8** (I4: 120 keys × 8 languages, all literal translations).
- `gates:all`: **8/8** (unclassified=0, total=51; unchanged).
- macOS page baseline: **42 passed** (not regenerated—no change for visitors without playback under the arm policy).

## 9. Explicitly not implemented

- No dedicated page baseline for `/radio/` (zero visual change evidenced by 42 screenshots from `pages`).
- No now-playing metadata (Radio Paradise API has no CORS headers; direct fetch is blocked by the browser; the player only declares actual LIVE status and links out to the official page).
- No HLS, no station directory, no playlist.
- Doesn't change `#back-to-top`'s base value (`bottom: 40px; right: 30px; z-index: 100` is a registered drift): only overrides its position via `:has()` when the player exists; pages without the player see zero changes.
