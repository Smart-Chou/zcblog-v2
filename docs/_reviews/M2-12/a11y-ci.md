# A11y CI Wiring (2026-11-05)

> Source: M2-12b Export audit known boundary "Full site axe not wired to CI" (`audit.md` §10 point 6).
> Goal: Don't stuff 586 pages into every PR, while not letting new serious/critical slip through silently.

## Layering

| Layer | workflow | Trigger | Scope | Budget |
|---|---|---|---|---|
| PR Smoke Test | `.github/workflows/a11y-pr.yml` | `pull_request` / `push` main, theme / Manual | Fixed 11 representative routes + first built article | Approx. 2-4 minutes |
| Nightly Full Scan | `.github/workflows/a11y-nightly.yml` | Daily UTC 19:00 (HKT 03:00) / Manual | `dist/` All HTML (current 586 pages), 8 locales | Approx. 15-20 minutes |
| Release Gate | Manual / Reuse nightly | Pre-release | Full strict | Same as nightly |

Both layers use `AUDIT_BASELINE=0`, not dependent on `axe-known.json`; baseline currently cleared to 0.

## PR Smoke Test Routes

```text
/ /en/ /blog/1/ /archives/ /tags/ /culture/ /bangumi/ /douban/
/cookies/ /design/components/author/ /404.html
+ First real article under dist/article (dynamic slug, not hardcoded)
```

Coverage: Shared Header/Footer, Home, List, Archive, Tag, Culture, Panyu/Douban tab, Legal inline links, Doc component example, 404, Article share overlay. Mobile matrix still runs 24 combinations (`p09-mobile-matrix` fixed 4 pages).

## Key Commands

```bash
# PR Smoke Test (Local Equivalent)
pnpm run build:ci
AUDIT_BASELINE=0 \
AUDIT_ROUTES='/ /en/ /blog/1/ /archives/ /tags/ /culture/ /bangumi/ /douban/ /cookies/ /design/components/author/ /404.html' \
pnpm exec playwright test e2e/export-audit.spec.ts --reporter=list --retries=0

# Nightly Full Scan (Local Equivalent)
I18N_LOCALES=all pnpm run build:ci
AUDIT_BASELINE=0 pnpm exec playwright test e2e/export-audit.spec.ts --reporter=list --retries=0
```

## Local Verification (2026-11-05)

- PR Smoke Test: **36 passed / 2 skipped / 35.0s** (12 routes + 24 mobile combinations).
- Dynamic Article Routes: **26 passed / 2 skipped / 1.4m** (Single article + fixed mobile matrix).
- Negative Probe: After injecting low-contrast node into `dist/index.html`, `AUDIT_ROUTES='/' AUDIT_BASELINE=0` → **exit 1**, proving strict gate fails; restored `dist/index.html` after test.
- YAML: Ruby YAML parsing passed; `prettier --check` passed.

## Known Boundaries

- PR smoke test is not full scan; serious issues in content/long-tail pages are covered by nightly, with a worst-case delay of 24 hours.
- Nightly not yet wired to Lark/Issue auto-notification; rely on GitHub failure notifications and job summary for now, can add later.
- `export-audit.spec.ts` full scan single worker approx. 15 minutes; if nightly window is tight, split into 4 jobs per `--shard` (requires shared dist artifact).
- `AUDIT_SHOTS` disabled by default; CI does not write screenshots, screenshots are still manually enabled when needed.

## CI Actual Run Evidence (2026-11-05, commit `6b17686`)

| Run | Results | Description |
|---|---|---|
| [CI](https://github.com/Smart-Chou/zcblog-v2/actions/runs/41990663638) | success | lint/type/unit/contract/gates All green |
| [A11y PR smoke](https://github.com/Smart-Chou/zcblog-v2/actions/runs/41990663519) | success | 11 representative routes + article, 36 passed |
| [Perf](https://github.com/Smart-Chou/zcblog-v2/actions/runs/41990663417) | success | Dist budget 0 overspent |
| [A11y nightly](https://github.com/Smart-Chou/zcblog-v2/actions/runs/41990680450) | success | 586 pages full strict, 600+ passed |

**Three issues fixed during wiring** (see `blog2.0/docs/decision-log.md` D-0115 for details):

1. Linux axe exposed pagefind search shortcut chip with low contrast in dark mode → `src/styles/search-global.css` added dark token.
2. `verify-component-inventory` I7b and I4 rules conflict (page-organism must be debt, 0 references must be dead) → I7b only judges UI/layout.
3. Quote component crossfade transiently triggered false positive by axe → `export-audit.spec.ts` blocks `v1.hitokoto.cn`, only testing steady state.
