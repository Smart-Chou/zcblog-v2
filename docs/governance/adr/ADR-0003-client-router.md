# ADR-0003 · Remove ClientRouter (View Transitions)

- Status: **Recommended for acceptance** (2026-10-30) — pending real-world transition testing by G4 before finalization
- Gate: G3
- Related: A6 single-page JS ≤100KB, `06-performance-budget.md`

## Context

Tested: **Every page** loads `ClientRouter.astro...js`, 278KB raw / **98.5KB gzipped**. This is the site's main JS—all other scripts combined **5.9KB**.

It provides: cross-page View Transitions animation, scroll position restoration. (**not** prefetch—`astro.config.mjs`'s `prefetch` is configured separately.)

**PSI Lab Data (2026-10-30): three empirical results** (`docs/_data/psi-20261030.md`):

| Metrics | Value | Meaning |
|---|---|---|
| Transfer size | 99.0 KiB | Matches gz measurement |
| **Unused code** | **85.6 KiB（86.5%）** | Lighthouse's only recommendation is to remove it |
| **Forced reflow** | **109ms** | It is the only source of reflow across the site |
| Long tasks | 74ms | Main contributor to TBT 20ms |

> In other words: **86KB of the 99KB has never been executed**. It is not 'used but heavy'; it is 'downloaded but unused'.

## Alternative

| Solution | JS per page (gz) | Experience | Risks |
|---|---|---|---|
| **A. Keep (as-is)** | ~100KB | Page transitions are animated. | First screen JS is 10× necessary for text blog |
| B. Remove | ~6KB | Standard MPA navigation (browser-native) | **Change 36 event hooks** (see below) |
| C. Enable only on list pages | List ~100KB / Article ~6KB | Mixed | Two navigation behaviors; users perceive them inconsistently. |

**Actual removal cost (measured; corrects initial draft)**:

- `astro:page-load` **28 occurrences**, `astro:after-swap` **8 occurrences**, across 20+ files (`Toc.astro`, `WalineComment.astro`, `MermaidRenderer.astro`, `chart-renderer.ts`, `ToggleTheme.astro`, `Donate.astro`, `Bangumi/TabNav.astro`, etc.)
- Initial draft wrote "One line component in BaseHead, add back"—**that's adding back, not removing**. Removal requires reverting these 36 hooks to plain DOM initialization (`DOMContentLoaded` / direct execution)

**On prefetch (correction)**: The initial draft listed "losing prefetch" as a cost of B — **does not hold**. In `astro.config.mjs`, `prefetch: { defaultStrategy: 'hover' }` is native prefetch independent of ClientRouter; removing the router does not affect it.

## Decision

**B: Remove.** Reason: this is a text-first blog; **98.5KB gz of JS for page transition animations** is a net loss; on mobile 4G, 98.5KB is roughly 0.4–0.8s of parse/execute time, while above-the-fold content was already readable with 0 JS.

**Status**: `建议接受，G4 实测后定稿`. This is the only "decision made but unverified" item in G3 — if G4 finds that the 36 hook changes introduced a regression, fall back to plan C (enable only on list pages).

## Consequences

- A6's 100KB budget will be **almost free to meet** (actually ~2KB)
- Lose View Transitions visual continuity—intentional trade-off, note in `decision-log`
- `astro-vtbot` integration needs evaluation as part of this to see whether it is still needed (it depends on View Transitions)

## Verification method (G4)

1. After removal, run A12/A13 sample pages; confirm TOC anchors, comment loading, code block folding, chart rendering, and theme switching still work (these 5 items exactly cover the 36 hooks)
2. Re-test with `perf-budget.py`: post page JS should drop from 104.4KB to <15KB
3. Manually test 3 pages: Home → Post → Back to list, check scroll position behavior (browser default restores scroll under MPA, usually more reliable than ClientRouter)

## Reversibility

**Medium**. Not a 'one-line add-back' — adding the component back takes one line, but **removing** it requires changing 36 hooks; conversely, re-enabling it to restore the transition animation means reverting those 36 hooks to `astro:page-load` all over again. The real reversibility point is git revert.
