# 24 · M5 plan: productionization ops and release wrap-up (v1.1)

> **Status**: v1.1 · 2026-11-06 · Gate: from M5-4 (D-0133 extends ui release and new feature/visual topic selection)
> **Upstream**: `12-product-charter.md` (M0–M4), `23-m4-plan.md`, D-0125 (production site does not switch)
> **Baseline**: `zcblog-v2` `main` @ `24b8ec8`; npm `tokens` / `og-image` `2.1.1`; `ui` private
> **Timebox**: M5-4–M5-7b totals about **5–6 person-days**; M5-8 (ui release) about 1.5 person-days; M5-9 (new feature/visual topic selection) about 0.5 person-days, implementation split into separate cards. WIP=1 serial

> **⚠️ 2026-11-18 field-test correction**: this plan's card-chain status **does not match** the facts; PO needs to re-sequence.
>
> - **All seven cards (M5-4 ~ M5-9) lack a `docs/_reviews/<卡号>/` artifact directory** — per the project's own
>   Spec: "artifact missing = card not done". But the two exits below **are already met**:
> - **M5-5's `0.0.0-stage` deleted** (2026-11-18, PO WebAuthn authorization): the version table only has
>   `2.1.2`; direct lookup returns 404.
> - **M5-8's "ui public, installable" achieved**: `@marxchou/dogeared-ui@2.1.2` at
>   `registry.npmjs.org` **anonymously readable (HTTP 200)**; clean directory `npm i` verified
>   `added 1 package in 3s`, `exports` includes `.` / `./Badge.astro` / `./Button.astro` /
>   `./package.json`. But this plan still says "`ui` private", and the `M5-8` exit requires
>   "release requires PO approval" — **whether approval was obtained and when it was released is not recorded in the docs**.
> - **M5-4's real OIDC release acceptance**: `2.1.2` is indeed on the registry (three packages at the same version, with
>   dist-tag), but the `docs/_reviews/M5-4/` report is missing, so there is no proof it went through OIDC rather than some other manual path.
> - **M5-7a's R-41 docs gate**: already integrated `ci.yml:195` "Docs a11y · atom docs + atoms (R-41)",
>   Earlier than planned "into CI", but still no M5-7a report.
>
> **Conclusion**: M5's "actual completeness" exceeds "documentation completeness". PO needs to decide:
> ① Add seven retrospective reports? ② Or confirm M5 substantially done, proceed directly to M5-9 topic?

---

## 0. Positioning

M4 already proved "package can publish"; M5 only addresses three things:

1. **Publish chain trustworthy**: real OIDC publish once, not just config exists.
2. **Post-publish operable**: registry recheck, placeholder cleanup, token retirement.
3. **Consumer maintainable**: upgrades/docs/matrix, and perf and docs gates no longer in debt.

**Not doing**: production site cutover (D-0125), new features, `ui` release, visual redesign, pricing/billing.

---

## 1. Card chain

| Card | Content | Owner | Budget | Dependency | Exit |
|---|---|---|---:|---|---|
| **M5-4** | Real OIDC publish acceptance | blog-platform | 0.5 person-days + PO approval | M5-3 | `2.1.2` publish success + provenance + clean install |
| **M5-5** | Publish ops closure | blog-ops | 1 person-day | M5-4 | 24h registry review; stage placeholder conclusion; token deprecation plan |
| **M5-6** | Consumer upgrade and documentation commitment | blog-pm | 1.5 person-days | M5-5 | Upgrade guide, consumer matrix, demo rebuild |
| **M5-7a** | List JS budget + documentation e2e gate | blog-fe | 1 person-day | M5-6 | R-44 margin recovery; R-41 CI integration |
| **M5-7b** | overlay checklist + demo drift resolution | blog-platform | 1 person-day | M5-7a | R-47/R-50 closed; `gates:all` PASS |
| **M5-8** | `@marxchou/dogeared-ui` release preparation | blog-platform | 1.5 person-days | M5-7b | ui public, installable, docs consistent with token package; release requires PO approval |
| **M5-9** | New feature / visual redesign topics | blog-pm | 0.5 person-days | M5-8 | Candidate list, cost, acceptance criteria; implementation card split after PO selection |

> WIP=1: Start next card only after previous card is done; do not parallelize `src/**` and `release.yml` changes.

---

## 2. Card acceptance

### M5-4 · Real OIDC release acceptance

- Version: `2.1.2` (tokens + og-image lockstep; ui remains private)
- Trigger: `release.yml` workflow_dispatch
  - `dry_run=false`
  - `confirm_publish=PUBLISH`
  - `npm-publish` environment manual approval
- Acceptance:
  - run success; both `2.1.2` packages installable
  - npm registry shows provenance
  - workflow contains no `NPM_TOKEN` / `NODE_AUTH_TOKEN`
  - Clean directory `npm i @marxchou/dogeared-tokens@2.1.2` success
- **Checkpoint**: PO explicit approval required before actual release; card starts as blocked, does not run automatically.

### M5-5 · Release operations wrap-up

- 24h registry review: version, dist-tag, 404, permissions
- `0.0.0-stage` placeholder: read-only audit only; if unpublish needed, request PO separately
- `NPM_TOKEN`: after confirming workflow doesn't read, provide delete/retain 30-day recommendation and runbook
- Deliverables: `docs/_reviews/M5-5/report.md` + ops checklist

### M5-6 · Consumer upgrades and documentation commitments

- `docs/npm-consumer.md` Add: steps to upgrade from `2.1.x` to next minor, rollback methods
- Consumer Matrix: Node 22 / 24, macOS / Linux; record installation time and peer warnings
- Rebuild `apps/demo` once with current registry version; `demo.zcblog-v2.pages.dev` update
- Do not modify theme source; only modify docs, examples, and verification scripts

### M5-7a · List JS budget + docs e2e gate

- **R-44**: `perf-budget.py` measured list JS p95 reduced from 27.3KB to **≤26.0KB**; prioritize dynamic import / route splitting, no direct budget increases
- **R-41**: `e2e/design-atom-docs.a11y.spec.ts` integrated into CI (standalone job or existing a11y job), 36 test cases runnable
- Acceptance: `perf-budget` PASS, target e2e green in CI

### M5-7b · overlay checklist + demo drift closure

- **R-47**: `verify-overlay` has no `unclassified`; `site.manifest.json` is the sole source of truth; `--force` prohibited
- **R-50**: `create-site --overlay apps/demo --build` aligned with demo CI; 0 identity string scans
- Acceptance: `gates:all` PASS, demo workflow green

### M5-8 · `@marxchou/dogeared-ui` release preparation

- Remove D-0120 "do not release" restriction, but initial scope remains only current `packages/ui` Badge / Button; no temporary primitive expansion
- Complete `private:false`, `publishConfig.access=public`, LICENSE/NOTICE, README, exports, and peer `astro`
- Register `@marxchou/dogeared-ui` GitHub Trusted Publisher; same `release.yml` / `npm-publish` as tokens/og-image
- Clean consumer install + build + render Badge/Button
- **Checkpoint**: Actual publish requires PO approval; initial card is blocked, no auto-run

### M5-9 · New feature / visual redesign topics

- Topic selection only, no feature code:
  - New feature candidates: target users, scope, dependencies, performance/JS budget impact
  - Visual redesign candidates: baseline pages, change scope, visual regression cost
- Each item provides: person-days, risk, acceptance criteria, whether new decision needed
- Produce `docs/_reviews/M5-9/options.md`; after PO selects, split implementation cards separately, do not stuff into M5 mainline
- **Constraint**: Any visual change must pass existing screenshot baseline; new features must not exceed 40KB JS budget (article page) and 28KB list budget

---

## 3. Explicitly not doing / deferred

- **Production switch**: D-0125 cancelled; only reopen if PO re-initiates.
- **`@marxchou/dogeared-ui` publish**: Unblocked by PO (overrides D-0120 "not publishing for now"), but initial scope still only Badge/Button; actual publish still requires PO approval.
- **R-40 / R-42 doc drift**: candidates after M5-9, not in this round's 7 cards.
- **`0.0.0-stage` unpublish**: involves registry write op, separate confirmation, not put into regular cards.
- **New feature / visual revamp implementation**: M5-9 only does topic selection; implementation cards opened separately after PO selection, not put into M5 mainline.
- **Paid reading**: still not in M5; per original charter, evaluate separately as site feature first.

---

## 4. Exit

M5 exit does not require production switch; only requires:

- [] `2.1.2` real OIDC publish success (or PO decides to defer publish, and record exception)
- [] registry 24h recheck has record
- [] consumer can complete an upgrade from docs
- [] `perf-budget`, docs e2e, `verify-overlay`, demo CI all green
- [ ] `gates:all` PASS，`unclassified=0`
- [] `@marxchou/dogeared-ui` publish (or PO records deferral reason)
- [] new feature/visual revamp has a decidable candidate list (M5-9)


---

## 5. M5-9 topic selection results and implementation cards (v1.2, 2026-11-07)

PO selected **Combo A**: `N-3 图标 sprite + V-0 页面基线 + N-1 系列`, total 6.5 person-days.
To satisfy WIP=1 and card granularity ≤2 person-days, split into 4 serial cards:

| Card | Scope | Man-days | Dependency | Executor |
| --- | --- | ---: | --- | --- |
| `t_196b2d0c` M5-10 | N-3 icon sprite + article HTML weight reduction | 2 | — | blog-fe |
| `t_eadb50e3` M5-11 | V-0 page-level screenshot baseline (6 pages × 2 themes × 3 viewports) | 1.5 | M5-10 | blog-qa |
| `t_46b4923a` M5-12 | N-1a series schema + index/list page | 1.5 | M5-11 | blog-fe |
| `t_3943016c` M5-13 | N-1b article series nav + content backfill | 1.5 | M5-12 | blog-fe |

- Sequence frozen: N-3 → V-0 → N-1a → N-1b; only one card at a time.
- N-3 must first compress article HTML p95 to ≤150KB, so subsequent series nav has headroom.
- V-0 only adds baseline, no visual changes; N-1a does schema/list first, N-1b then does article nav and content backfill.
- **npm read-only window**: no registry write ops before 2026-11-10 12:18 CST; none of the above cards need npm write.
- Exit addition: 4 cards `done` + respective reports; M5-8a's trust/stage remains independent blocked item.
