# M6-5a · 404 single-page visual (404_1 / 404_2 pick one)

- Card: `t_d52eafc8` · assignee `blog-fe` · 2026-11-09
- Workspace: `/Users/chowcong/Documents/WebSiteCode/zcblog-v2`
- Conclusion: **Pass** (this card spec 12 passed; axe serious/critical = 0; no horizontal overflow)

## 1. Selection rationale (why not 'pick one of two')

Card requires per `selection.md` §4.16 to pick one between `404_1` (terminal narrative, existing impl) and `404_2` (main draft).
`selection.md` measured conclusion is **pick-one-of-two does not hold**:

> Measured **does not hold** — both are two breakpoints of same narrative: both use 'beacon/signal loss + simulated terminal + route recommendation',
> Desktop adds 'restore beacon 3 cards + popular waves 3 cards + broken link report', mobile adds 'previous normal node'. → **both retained**, 
> Split by breakpoint, no pick-one-of-two, nor maintain two narratives.

Therefore this card implements per that conclusion: **one narrative, one DOM, two forms** (not maintaining two implementations):

| Breakpoints | Form | Correspondence with design |
| --- | --- | --- |
| ≥1025 | Large 404 ID (two `4` Terracotta / `0` Ink Black) + coordinate chip + terminal diagnostic card + 3-column beacon cards + broken link reporting | `marx_s_blog_404_2` Desktop |
| ≤640 | 404 becomes a translucent watermark behind the title, full-width buttons, single-column beacon cards | `marx_s_blog_404_1` Mobile |

N/A (following §4.16 "N/A" item): "Injectable commands" (`cat random_quote.txt` / `roll d20`) in the terminal are visual only,
no real commands — the 404 page will not load JS modules for fake commands. Terminal footer changed to honest copy:
"Waiting for commands · Static build, above is a build-time snapshot", instead of fake clickable command capsules.

Retain all three essential recovery paths: **Return Home** (primary), **Search Entry** (pagefind trigger in header + in-page
`⌘K`/`Ctrl K` prompt), and **3 Recent Beacons** (`getAllArticles` latest 3, zero new data sources).

Deviations from design and reasons:

- **Fake GPS coordinates** (`LAT: 22.5428" N … Shenzhen Bay`): Do not fabricate data; changed to real runtime chip status:
  "Edge Node · Static route miss · TTL 0 expired".
- **"Mystery Shuffle"**: Requires build-time or runtime randomness; the former breaks visual baseline determinism, the latter requires JS.
  Changed to 3 deterministic recent beacon cards.
- **"Return to previous healthy node"** (`history.back()`): Pure JS behavior; not implemented for static zero-runtime sites;
  same intent handled by `浏览归档`.
- **Broken link reporting**: Retained, pointing to real repo `https://github.com/Smart-Chou/zcblog/issues/new`.

## 2. Source file list (3 source files, no scope creep)

```
src/pages/404.astro 230 lines (rewrite)
src/styles/pages/404.css 662 lines (rewrite)
e2e/pages-404.spec.ts 191 lines (new)
```

Unchanged: `src/pages/redirect.astro`, `src/styles/redirect.css`, `src/styles/components.css`,
`src/styles/base.css`, content schema, palette (`tokens.css`), dependencies (`package.json` no diff).

`404.css` compliance: 0 hex / rgb() / hsl(), consume semantic tokens only; px literals used only in `1px` / `2px` and breakpoints;
all rules contained within `.not-found` scope.

## 3. Acceptance commands and testing

```bash
pnpm run build:ci
# ✓ 477 pages built; [collapse-html] 751 pages · 0 changed · 25,743,186 B
# dist/404.html = 43,387 B; 2 <img> within page (both in shell header/footer, 0 bitmaps in body)

NF404_SHOTS=1 pnpm exec playwright test e2e/pages-404.spec.ts --reporter=line
# 12 passed (14.5s)
```

Itemized verification:

| Criterion | Results |
| --- | --- |
| `/404/` 200 | ✅ |
| Exactly 1 `<h1>`, no heading level skipping | ✅（h1 → h2） |
| 1440 horizontal overflow | 0px（light / dark） |
| 1024 horizontal overflow | 0px（light / dark） |
| 390 horizontal overflow | 0px（light / dark） |
| axe (wcag2a/aa + wcag21a/aa + wcag22aa, scope `.not-found`) | 0 violations (0 for both light and dark) |
| Zero JS readable | ✅ Terminal `HTTP/2 404`, 3 beacons, `/` and `/archives/` buttons, `⌘K` prompts, and pagehead pagefind trigger are all present |
| Zero bitmaps (body) | ✅ `.not-found img` = 0 |
| `prefers-reduced-motion` | Runtime animation 0 (cursor breathing only exists under `no-preference`) |
| Breakpoint-specific forms | 1440 beacon 3-col / 390 single-col; 390 `.nf-code` `position: absolute` (watermark) |

## 4. Screenshots (`docs/_reviews/M6-5a/screens/`)

`NF404_SHOTS=1` generates, 1440 / 1024 / 390 × light / dark total 6 images, all fullPage + `animations:"disabled"`:

| File | size |
| --- | --- |
| `404-light-1440.png` | 184K |
| `404-light-1024.png` | 180K |
| `404-light-390.png` | 152K |
| `404-dark-1440.png` | 184K |
| `404-dark-1024.png` | 180K |
| `404-dark-390.png` | 152K |

## 5. A hard pitfall hit during debugging (now codified in spec)

Theme switch must first disable `transition` then sample colors: site provides `color` / `background-color` with
`--duration-fast` transition, running axe immediately after `setAttribute("data-theme")` captures "foreground already switched to dark,
background still stuck in light" half-state, reporting `#ffffff` bg + `#c8c3b8` fg combos that **do not exist on real pages**
(4 serious found in practice). In `open404()` inject `*{transition:none!important}` first then switch theme,
axe then stabilizes at 0. Same reason: running single axe test in isolation yields false green, running full suite yields false red — now eliminated.

## 6. Leftovers (explicitly handed off, not fixed in this card)

1. **Shell light contrast 4.4:1 (M6-1 shared file)**: `document`-level axe flags `.pf-trigger-text` (search placeholder
   `搜索文章…`) and `.nav-menu-btn-label` (`菜单`) report `color-contrast` serious: `--color-fg-muted`
   (#866b66) is only 4.4:1 on `--color-bg-canvas` (#f7f3ec). Belongs to `src/styles/components.css` /
   boundary of `Header.astro`; files in this card cannot be changed. The spec therefore limits the axe scope to the existing page-level definition
   of `.not-found` (consistent with M6-4's "page body serious=0"). Suggest handling this uniformly when closing the M6-6 shell.
2. **In-page search entry is a "hint", not a button**: `pagefind-modal-trigger` is a site-wide singleton (for `Search.astro`'s
   swup re-mount logic uses `document.querySelector("pagefind-modal-trigger")` to locate and replace the first),
   mounting another instance on the 404 page would cause a reference conflict with the header after page transitions. Therefore, the in-page hint "Site search in header · ⌘K / Ctrl K"
   points to the actual trigger in the header. If the PO requires an in-page button, the shell must first support multiple instances (requires modifying shared components),
   which belongs to another card.
3. **Terminal card is light in dark theme**: The terminal uses `--color-bg-inverse`, which semantically inverts to a cream background with dark text in dark mode
   (contrast ~16:1). This is the established behavior for the site-wide inverse semantic, not an error; if "always dark terminal" is required,
   a constant dark surface token must be provided at the palette layer (requires modifying the tokens package, which is out of scope).
4. **Visual baseline not in repository**: `e2e/__screenshots__/pages{,-linux}/`'s dual-platform baseline is run in batch by operator/CI
   (see card §budget and stop points); this card only provides 6 evidence screenshots. `404` is already included in `pages.visual.spec.ts`'s
   page collection and must be re-recorded during the baseline refresh.
5. **Budget**: This card took approximately 28 minutes (25 minute budget, ~3 minute overrun), with about 20 iterations (limit 60).
   Reason for overrun: three `build:ci` cycles (CSS requires a rebuild to preview in `dist`) + locating the axe theme transition issue.
   Did not reach the 85% stop point, so no block handoff was performed.

## 7. Commits

```
11d5f48 feat(m6-5a): 404 single page redone per Stitch v2 (404_2 desktop / 404_1 mobile, one narrative two breakpoints)
+ Follow-up docs(m6-5a): report and screenshots (this file)
```

`git status` contains only files from this card: `src/pages/404.astro`, `src/styles/pages/404.css`,
`e2e/pages-404.spec.ts`, `docs/_reviews/M6-5a/`. Not pushed.
