# M2-2 · P-01 homepage finalization — PO version-selection materials (manual gate)

> Card: `t_d8abb8a1` · Executor: `blog-fe` · 2026-11-04
> Plan: `19-m2-plan.md` §3 M2-2 ("choose 1 of 3 layouts")
> Status: **PO has selected A (2026-11-04), M2-2 started**

---

## 1. First, a scoping issue: Stitch has only 1 homepage

The plan's "choose 1 of 3 homepages" **does not hold** in the baseline directory. Verified `_design/stitch-baseline/*/code.html`'s h1–h3 and sections file by file:

| Directory | Actual page | Result | Basis (code.html heading hierarchy) |
|---|---|---|---|
| `marx_s_blog_1` | **Article detail page** (dark long-form + TOC sidebar) | ❌ Not a homepage | Why treat the blog as a product / zero-CSS-dependency architecture choice / batch development workflow model... |
| `marx_s_blog_2` | **Home** (light two-column) | ✅ Only home screen | Recent posts / Recent shots / Recent popular / Culture life / Friends connect |
| `marx_s_blog_3` | **Media aggregation page** (`/culture/`) | ❌ Not a homepage | Serial updates in progress / Culture life check-in heatmap / Stay in sync... |
| `marx_s_blog_mobile_home` | **Mobile home** | ✅ Same layout mobile breakpoint | Recent posts / Latest notes / Recent shots + bottom bar |

Cross-check: only `marx_s_blog_2` and `marx_s_blog_mobile_home` contain the "Recent posts" block among 34 screens; `17-stitch-baseline.md` §1 also label `marx_s_blog_2` as "(home)".

→ Same as M2-1's case (planned count mismatches measurement, see `t_1d4d4d4d`'s measurement_corrections). **M2-2's version selection cannot be done within the 3 sets; only between "Stitch home layout" and "current site single-column order"**.

Reference image: `po-pick-candidates.png` (4-panel, labels as per table above).

---

## 2. Two realistic options

### Option A (recommended) — Adopt `marx_s_blog_2`'s two-column layout

Desktop `lg` breakpoint 8/4 two-column, mobile single-column:

```
[Hero: site title(h1) + tagline + stats + author card + quick entries] ← current HeroMasthead + Author merged into one block
┌──────────────────────── 8 cols ─────────────┐┌──── 4 cols ────┐
│ Recent posts (1 featured large card + vertical list) ││ Recent popular TOP5 │
│ Recent light & shadow (4-col photo grid) ││ Culture & life (books & films) │
│ Latest notes (Blinko) ││ Friends links │
└───────────────────────────────────────────┘└──────────────┘
```

- Basis: `marx_s_blog_2`'s `lg:col-span-8` / `lg:col-span-4`; Talk position from `mobile_home` (hero → posts → notes → photos).
- No new section types: existing layout fully covered (`Index/` 7 components + `TypewriterText` + `Author`), just reorder + column split.
- Cost: desktop info density increases; above-the-fold must place featured large card (LCP element); watch D-0095's 3.2s gate.

### Option B — Keep current site single-column order, only token/atom conversion

`Hero → Typewriter → Author → Talk → Posts → Popular → Friends → Photos → Media×2` order unchanged; only replace hard-coded values with tokens, replace cards with M1 atoms.

- Basis: no layout change introduced, lowest regression risk; `verify-surface-tokens` page hit count unchanged.
- Cost: equals abandoning P-01's "finalized" meaning; home decouples from Stitch baseline; M2-3/M2-4 layout rhythm lacks a unified sample to copy.

### Option C — You specify another screen

If you think home should be `marx_s_blog_3` (culture aggregation) or another combo, indicate source directory; this will also modify `18-stitch-coverage.md` §1 page mappings (file not in this card boundary, needs separate card). **"Assembling a 4th set" is explicitly not done in this card.**

---

## 3. Shared constraints for both options (already decided; no decision needed from you)

- No fourth layout; no new section types beyond Stitch.
- Leave `BaseHead` / SEO meta, `BaseLayout`, and swup config (D-0084 / D-0092) untouched.
- `HomeContent.astro` is only a template shell for 'fetch data + pass to section' → fold into `src/pages/index.astro` and remove from the card (page-organism debt -1).
- The "AI NOTICE" banner at the top of the Stitch homepage **is outside this card's scope** (site-level layout; do not modify `BaseLayout`).
- New styles go only in `src/styles/pages/home.css`; do not modify `src/styles/home.css` or other shared files.
- Page-level acceptance runs the 8 checks in §3.0 (routing / single h1 / no overflow across six combinations / axe in both themes / keyboard focus ring / reduced-motion/CLS ≤0.05 / 0 requests when closed), with ≥12 e2e tests.

---

## 4. Sign-off area

> **One-sentence conclusion** (completion counts as sign-off; `blog-fe` is written to `decision-log.md` accordingly):
>
> Variant: ☑ A `marx_s_blog_2` 8/4 two-column　☐ B current site single-column
>
> Conclusion: Adopt A; desktop 8/4 two-column (left: recent posts / recent photos / latest essays; right: recently popular / cultural life / friend links), mobile single-column; no 4th variant.
>
> PO: user (confirmed in chat)　Date: 2026-11-04
>
> Record: `decision-log.md` **D-0110** (D-0109 is already taken by the M2-1 measured correction).
