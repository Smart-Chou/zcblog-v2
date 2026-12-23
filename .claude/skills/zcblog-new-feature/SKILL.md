---
name: zcblog-new-feature
description: Adding a new feature, page, route, or component family to zcblog-v2 - decision-log check, DESIGN chapter mapping, card sizing, gates, visual baselines, and the decision record. Use when adding or reshaping functionality, routes, tokens, or component specs.
---

# New Features / Pages / Components

The unit of change in zcblog-v2 is the 'card', not the 'requirement'. One card = one route or one component family + one e2e spec, **source files ≤4, net additions ≤300 lines, touching only one subsystem** (D-0149). If exceeded, split: Foundation cards (`tokens.json` / `base.css` / `components.css` / shell) land first, then leaf cards run in parallel.

## 0. Check for existing decisions first

Search keywords in `docs/governance/decision-log.md`. Execute established practices as-is; do not reinvent. To overturn an old decision, write a new D-xxxx and explicitly cite the overturned one. Check product boundaries and tech stack prohibitions in `docs/governance/12-product-charter.md`, and known gaps in `docs/governance/deferred-items-20261113.md` — do not treat registered gaps as new bugs.

## 1. Read the corresponding chapter

| What you want to add | Read first |
|---|---|
| New tokens / Color value changes / Metric changes | `docs/DESIGN.md` §3 (§3.4 is a table of 52 semantic keys)|
| New components / Component API changes | §5.6 (15 core components) or §5.7 (organism: lifecycle / cross-page singleton / third-party network)|
| New pages / New routes | §4 (hierarchy and layering table), `docs/overlay-contract.md` (whether this page belongs to T or O)|
| Interactions / Animations / JS | §5.7, §7 (JS/CSS budget), `docs/governance/12-product-charter.md` |
| New package-level capabilities | `docs/package-boundary.md`（B1–B4）、`docs/release.md` |

`docs/DESIGN.md` is the single source of truth for design contracts, not scratch paper: modify `docs/DESIGN.md` directly when changing contracts; sync `tokens.json` when involving tokens; finally run `pnpm gates:tokens` (G-S6 validates parsability, G-T3 compares §3.4 key sets).

## 2. Define card granularity and placement

- One page = one `src/pages/**` route file (zh + `/en/` mirror added symmetrically according to existing directory structure) + one spec.
- One component family = sibling files under `src/components/**` + `src/pages/design/atoms/<slug>/` documentation page + `src/pages/design/_docs/` registry entry (`gates:inventory`'s I1/I2 verifies one-to-one correspondence between registry and `data/*.json`).
- Theme-level capabilities (cloned/upgraded by others) must be categorized as **T** in `site.manifest.json`; site identity, content, data, and assets are **O**, untouched; cache and review archives are **X**, excluded from both lists. Criteria in `docs/overlay-contract.md`, gates in `node scripts/gates/verify-overlay.mjs`.

## 3. Hard constraints during implementation

- Colors must use semantic tokens only (using `--palette-*` / hex / `rgb()` / `hsl()` in components is a violation); sizes must use `--space-*` `--text-*` `--radius-*` `--shadow-*` except for `0 / 1px / 2px / percentages / auto`.
- Keep atom / molecule at 0 JS: If you need `<script>`, `client:*`, or cross-page singletons, upgrade to organism, specify in DESIGN §5.7, then implement.
- Copy goes into `src/data/i18n/*.json` (existing 10 dictionaries); fallback chain in `src/utils/i18n.ts`; adding only Chinese keys causes silent fallback for other 9 languages, and A8 also monitors literal Chinese text within components.
- Dependency direction is unidirectional: L1–L3 do not import `~/config` `~/data` `~/content`; components do not import `layouts/`; `packages/*` does not reverse-read site code using `~/`.
- New dependencies must pass license and scope red lines in `docs/governance/12-product-charter.md`, then pass JS/CSS budget in §7; cut functionality if budget conflicts with features.

## 4. Exit gates

```bash
pnpm type-check                                  # tsc --noEmit
pnpm test:unit                                   # 21 files (20 running + 1 skip) / 225 cases (221 passed + 4 skipped)
pnpm build                                       # normalize → fetch → astro build → compress
git add <new-file>                                  # Must add first; O1 only counts tracked (D-0144)
pnpm gates:all                                   # 12 persistent gates
pnpm lint                                        # prettier --check. (read-only)
pnpm test:e2e                                    # 56 spec
node scripts/verify-build.mjs                    # A1/A11/A13 + pagefind
python3 scripts/gates/perf-budget.py dist        # Budget, mandatory only before deployment
```

New components also require separate confirmation of `pnpm gates:atoms` (P1–P10 + A1–A8, actual test 18/18 PASS); new icons must be registered in the sprite manifest first, otherwise all three fronts of S3/S4/S8 in `gates:icons` will fail.

## 5. Update visual baseline

1. First run `pnpm test:visual:pages` (7 pages × 2 themes × 3 viewports, 42 items) and `pnpm test:visual:states` (state-level), confirming the difference list.
2. **Review each image** to see if differences are intentional. Lesson from D-0173: Old baselines once encoded 'icons missing causing overall right shift of 15px' as correct; no one should blindly apply `--update-snapshots`.
3. After confirmation, regenerate baseline **only on the current platform**: `pnpm visual:build:pages` / `pnpm visual:build:states`. CI only recognizes Linux `maxDiffPixels: 0`; macOS images do not substitute for Linux images.
4. Adding pages/components constitutes 'visual surface expansion'; baselines must be provided simultaneously, otherwise regression protection is permanently lost.

## 6. Write decision record

Append `## D-xxxx · One-line title (YYYY-MM-DD)` to `docs/governance/decision-log.md`: **Trigger reason → Trade-off process → Decision → Evidence (command output / CI run link) → Known costs**. Add only, do not modify; do not change a single character of old entries. Numbers appearing in decisions must be reproducible via command output or CI runs; 'I tested locally' is not accepted.

Simultaneously update the affected entry in `AGENTS.md` / `rules/` / `docs/`, and (if introducing new concepts) assess in `.agents/skills/README.md`'s skill checklist whether new skills are needed.

## Anti-patterns

- Writing code first then supplementing DESIGN and decisions — contract documents degrade into post-hoc descriptions.
- Refactoring unrelated modules casually within one card — when gates fail, you can't distinguish whose fault it is.
- Shoving literals into components because 'it's just a little off' — A7 uses line-by-line regex; there is no 'just a little off'.
- Using macOS baselines to patch Linux CI — this buys long-term false positives.
