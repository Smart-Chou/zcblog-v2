# 12 · Product Charter (M0)

> **Status**: v1.0 · M0 PASS (2026-11-02) · PO signed: Zhou Cong
> **Date**: 2026-11-02
> **Relation**: `00-charter.md` is the project charter for "Rebuild marxchou.com" (G0 PASS); this doc is the product charter for "Productize zcblog-v2" (M0). No conflict: former delivers a site, latter delivers a reusable product suite.
> **Principle**: This document defines only "what to do, what not to do, and how to measure success"; see `11-team-org.md` and `15-tool-routing.md` for tools and roles.

---

## 1. One-sentence product definition

> **zcblog is an Astro theme and component system for Chinese content-driven personal sites: one content schema, one set of M3E design tokens, a set of reusable pages/components, and a gated build pipeline.**
>
> The first customer is marxchou.com; the first version does not aim to serve hundreds of users, but to ensure "strangers can install, configure, and upgrade."

Three keywords:

- **Theme**: Pages, layouts, navigation, and C-layer display pages are ready to use out of the box.
- **Component system**: 64 atoms + UI components, with documentation, contracts, and dependency prohibitions.
- **Product infrastructure**: Content schema, i18n, search, RSS, comments, image pipeline, build gates, and upgrade notes.

**It is not**: A CMS, SaaS, multi-tenant platform, multi-author submission system, mobile app, or community product.

---

## 2. Why now

Factual baseline (2026-11):

| Item | Current |
|---|---|
| Production Site | marxchou.com runs v2 code; releases via GitHub Pages, with Cloudflare cache/purge |
| Content | 86 real articles, ~407 pages built |
| Quality | `astro check` 0 errors; build passes; all CI gates green |
| Performance | Article page JS p95 34.9KB (gate 40KB) |
| Code | `zcblog-v2` is the development mainline; `zcblog` is the production release repo; v1 is read-only |

The site has passed the "can it run" stage. Two paths forward:

1. Continue as a personal fork: every style change or page addition serves only marxchou.com, making the code increasingly hard to reuse.
2. Productize: Extract pages, components, tokens, schema, and gates into contracted artifacts, making marxchou.com the first customer.

Pick 2. Reason isn't "want to go big", but **only productization forces docs, contracts, upgrade paths, verifiable quality** — the exact line between "real engineering project" and "personal project".

---

## 3. Users & scenarios

### 3.1 First user (Customer Zero)

- Zhou Cong: writes Chinese long-form, maintains C-layer showcase pages, cares about performance & design consistency.
- Workflow: content in `zcblog-articles`, code in `zcblog-v2`, publish to marxchou.com.

### 3.2 Second user (Product user)

- Chinese individual site owners with 50–500 pieces of content.
- Want `git`, can run `pnpm`, don't want to build Astro from scratch.
- Care about: Chinese typesetting, dark mode, search, RSS, comments, image optimization, SEO, accessibility.
- Don't need: CMS backend, multi-user collaboration, membership system, complex e-commerce.

### 3.3 Non-users

- People who want zero-code, out-of-the-box (those are WordPress/Notion's customers).
- Teams needing multi-tenant/multi-author.
- People who just want a single-page portfolio (use a lighter template).

---

## 4. Value Proposition

| Pain | zcblog's answer |
|---|---|
| Themes look good but aren't maintainable | Design tokens as single source of truth; component dependency prohibitions; upgrades have changelog |
| Content gets messy at scale | Typed content schema + normalization scripts + migration checklist |
| Chinese typesetting by feel | M3E typesetting baseline + executable font/line-height/spacing tokens |
| Performance optimized after the fact | Build-time budget gate (JS/CSS/LCP/CLS); over budget turns CI red |
| Switching languages means redoing it | i18n skeleton for 10 locales + fallback rules |
| Showcase pages hand-written each time | Productize C-layer pages (projects/skills/devices/games/timeline/music/gallery) |

---

## 5. Success metrics

Product-grade metrics, not "the site opens":

| # | dimension | Metrics | Goal | Verification phase |
|---|---|---|---|---|
| P1 | Installable | From template to locally buildable (content migration excluded) | ≤ 30 minutes | M3 |
| P2 | Configurable | New sites launch by changing only config/content, no component source edits | Established | M3 |
| P3 | Upgradable | Upgrade across one minor version + migration notes | ≤ 30 minutes, no manual diff | M3 |
| P4 | Documentation | 100% of exported components have doc pages (props/slots/a11y/examples) | 100% | M2 |
| P5 | Design contract | Hard-coded colors/spacing/radius within `src/components` | 0 (gate check) | M1 |
| P6 | Performance | Article page JS gzip p95; LCP p75 mobile; CLS | ≤ 40KB；< 2.0s；< 0.05 | M2 |
| P7 | Quality | `install + build + gates` on a clean clone | All green | M3 |
| P8 | i18n | 10-locale build; missing locales fall back to zh-CN without breaking layout | 100% build pass | M2 |
| P9 | Atom library | 64 atoms directory complete; 0 dependency prohibition violations | 100% | M2 |
| P10 | Customer zero | marxchou.com uses product release; site-specific content via overlay | No private fork divergence | M3 |
| P11 | Time | M1–M4 total duration | 12 weeks | M0 |
| P12 | deployable | Same build artifact passes on GitHub Pages / Cloudflare Pages / Vercel; platform differences only in config layer | 3/3 | M3 |

> QA owns metric interpretation: numbers must come from command output, CI run, or screenshot; "I tested locally" not accepted.

---

## 6. Scope & milestones

### M0 · Initiation & planning (current)

Deliverables: this document, `11-team-org.md`, `15-tool-routing.md`, `13/14` baseline audit, `blog2` board, 6 role bots and entry skill.

**Not doing**: design, code, packaging.

### M1 · Design system skeleton (suggested 3 weeks) — ✅ PASS 2026-11-03

> Exit 9/9 met; visual gate CI wired (`41671558318` / `41677155120`). Evidence at `16-m1-brief.md` §5, `_reviews/M1-5-gate.md`, `_reviews/M1-6-atom-docs.md`, `decision-log.md` D-0107.

- `DESIGN.md`: visual narrative, token table, component hierarchy, prohibitions.
- Tokens: color, font, font size, line height, spacing, radius, shadow, motion, breakpoint.
- 12 core atoms (button, link, tag, input, card, icon, avatar, divider, breadcrumb, pagination, tooltip, skeleton).
- Visual regression baseline (Playwright `toHaveScreenshot`); a11y contrast/focus/reduced-motion.
- **Not doing**: full site redesign, 64 atoms, npm.

**Exit**: tokens compilable; 12 atoms have docs and screenshot baselines; 0 hard-coded design values; user signs off visual direction.

### M2 · Component library completion (suggested 4 weeks) ✅ PASS (2026-11-05)

- 64 atoms + 23 UI components, all with doc pages.
- C layer 7 showcase pages: projects / skills / devices / games / timeline / music / gallery.
- **Core page patterns**: home / post / archive+tags / 404 / links / notes / sponsor, unified per Stitch v1.1 (see `18-stitch-coverage.md` §5 P-01–P-07).
- **`/culture/` aggregation page**: Bangumi / Douban / music unified entry; legacy routes retained or redirected at M2 design time (D-0101).
- **Overlay group**: search / share / navigation guard / shortcuts / gestures / lightbox (O-01); encrypted unlock deferred to paid feature initiation, not in M2.
- 10 locale i18n skeleton + fallback; `zh-CN` / `en` manually maintained, rest best-effort.
- Doc site skeleton (component pages + 3 tutorials: getting started, writing content, deployment).
- Performance budget in CI.

**Exit**: P4–P6, P8, P9 met; marxchou.com key pages pass QA in preview; P-01–P-08 + O-01 have page-level acceptance (mobile P-09 / dark mode per-page V-01 can be deferred).

**M2 Exit Evidence (2026-11-05, D-0114; CI wiring added D-0115)**: `I18N_LOCALES=all` builds **586 pages**; full strict audit `AUDIT_BASELINE=0` → **611 passed / 0 failed**, axe serious/critical **0 rules / 0 nodes**; V-01 586/586 dark structure PASS; P-09 24 combos 0 overflow; `perf-budget` 0 pages over budget. **axe audit now in CI**: PR smoke + nightly full (run 41990663519 / 41990680450 both green); I7b gate conflict fixed (R-45 closed). Remaining boundaries: list JS p95 27.3KB / 28KB (headroom 0), nightly lacks auto-notification.

### M3 · Dual-repo productization (suggested 3 weeks)

- pnpm workspace: `packages/tokens`, `packages/ui`, `packages/og-image` (internal packages first).
- Packaging contract: what goes into packages, what must stay in the theme, versioning and dependency rules.
- Content overlay: separate site content from theme code; override via config, not fork.
- Demo site + upgrade guide + changelog.
- Deploy adapters: three sets of configs and docs for GitHub Pages / Cloudflare Pages / Vercel; CI builds at least three targets.
- **Not doing**: public npm release (M4).

**Exit**: P1–P3, P7, P10 pass; clean clone builds; one minor upgrade drill passes.

### M4 · npm publish (suggested 2 weeks, deferrable)

- Publish 2–3 packages (prioritize `tokens` and `og-image`; `ui` depends on consumer count).
- semver, Changesets, release workflow, install test, LICENSE/NOTICE.
- **Exit**: release dry-run + third-party install test pass; otherwise keep GitHub template distribution, no forced release.

> Timeout rule: **cut scope, not gates**. M4 can be deferred; M1's tokens and M2's docs cannot be skipped.

---

## 7. Constraints

1. **Solo + AI**: no external team; WIP = 1, only one M in progress at a time.
2. **Production site must stay up**: marxchou.com online first; don't touch the v1 branch; v2 code is production code.
3. **Tech stack**: Astro + native CSS (CSS variables + `src/styles/` modular split); **no Tailwind**; **no Svelte 5 for now**, unless real interaction tests show it can't cope and the 40KB budget stays intact.
4. **Build budget**: 300 posts ≤ 2 minutes; currently 86 posts / 407 pages ≈ 63s.
5. **Design authority**: the user (PO) has final judgment on aesthetics; the design bot only offers options and evidence.
6. **License**: code under MIT (keep existing LICENSE); site content licensed separately; mechanisms borrowed from Shirone require NOTICE and attribution—do not copy its skin/copy/examples.
7. **Tools are replaceable**: role contracts don't bind to tools; implementer ≠ acceptor; see `15-tool-routing.md`.
8. **Deploy targets**: three targets—GitHub Pages (marxchou.com production), Cloudflare Pages (preview/backup), Vercel (official support); share one build artifact, keep platform differences in config/adapter layers only, don't hard-code vendor-specific features. Waline stays on Vercel.

---

## 8. Governance

| Roles | Who | Key responsibilities |
|---|---|---|
| PO / Initiator | Zhou Cong (human) | Scope, aesthetics, release, high-risk sign-off |
| Manager | Main-thread Claude session | Sets goals, assigns work, accepts, merges, logs D-xxxx; does not write card specs (D-0261) |
| Planner | Orca bot `Planner`（claude） | Sole author of card specs: breaks down cards and writes `.claude/state/cards/<slug>.md` |
| Builder | Orca bot `Builder`（codex） | Implements per card spec, commits in isolated worktree, commit only no push |
| Content-ops | Orca bot `Content-ops`（claude） | Content ops: articles, frontmatter, content repo |
| Reviewer | Orca bot `Reviewer`（kimi） | Independent review: against card spec and hard rules, read-only in builder worktree |
| Gate-runner | Orca bot `Gate-runner`（dsh） | Gate rerun: provides commands and exit codes in builder worktree, run first then conclude |
| Patrol bots (9 total, 1 disabled) | Security check / workspace cleanup / doc freshness / comment cleanup / deploy monitoring / CI failure / PR review / unreviewed agent work / reference project tracking | Triggered per automation; do not pick up cards. Except workspace cleanup (delete with owner auth), all are read-only or write only to own bot home (D-0260); reference project tracking submits max 1 upstream feature candidate per round, owner approves via needs-you then Manager assigns to Planner |

- One builder worktree per card; Builder implements, Reviewer and Gate-runner run read-only in same worktree; Lead handles cherry-pick and final merge, no merge until Gate reply (D-0261).
- Team source of truth: `.claude/roles/` (`team.json`, `specs/`, `playbook.md`, `gates.md`, `souls/`, `bin/soul-sync.py`); roster and patrol bot duties in `.claude/skills/zcblog-orchestration/references/team-roster.md`.
- Handoff trio: diff + command output/screenshots + rollback point; missing one = reject.
- High-risk (secrets, production release, payments, cache rules) not outsourced to fully automated mode.

---

## 9. Risks

| Risks | Impact | Probability | Mitigation |
|---|---|---|---|
| 64 atoms + 10 i18n + C layer together, scope creep | M2 unfinished | High | Proceed via M gate; "complete directory" does not equal "used on every page"; WIP=1 |
| Performance budget crushed by features | Product selling points lost | High | Budget into CI; no Svelte 5; test JS/CSS per card |
| Dual-repo fork (zcblog-v2 vs zcblog) | Production and main drift | High | Single product main line; production only cherry-picks release commits; unified CI |
| Configuration drift across three deployment targets | Inconsistent build/cache behavior in certain targets | Medium | Shared build artifacts; CI matrix for three targets; platform differences isolated to adaptation layer |
| Premature npm packaging | Maintenance cost outweighs benefits | Medium | M4 can be deferred; start with GitHub template, wait for second consumer |
| Design system detached from real content | Tokens look good but are hard to use | Medium | Zero early customers; validate each iteration with real articles/albums |
| 10 locales unmaintainable | Translation rot | Medium | zh/en manual; others best-effort + fallback; no commitment to full manual coverage |
| Unstable AI agent quality | Rework/bug leaks | Medium | Implementation/Review/Gate triangle; high-risk cross-reviews; QA read-only |
| License/attribution for referenced projects | Legal and reputation | Medium | MIT notice retained; NOTICE; no copying skin or copy |
| Solo time insufficient | Project stalled | High | 12-week timebox; cut scope on timeout; M4 cuttable |

---

## 10. M0 pending items

| # | Decision | Recommend default | Deadline |
|---|---|---|---|
| D1 | Public product name | Working name `zcblog`; public name M1 pre-set | M1 |
| D2 | License | Code MIT; content CC BY-NC-SA 4.0; third-party NOTICE (M0 adopted) | M0 |
| D3 | Distribution method | GitHub template first, M4 then npm (M0 adopted) | M0 |
| D4 | Deployment targets | **Decided**: GitHub Pages prod + Cloudflare Pages preview/fallback + Vercel official support; shared build artifacts, platform diffs only in adapter layer | M0 |
| D5 | 10 locale list | `zh-CN, zh-TW, en, ja, ko, fr, de, es, pt-BR, ru`; zh/en manual (M0 adopted) | M1 |
| D6 | Docs site | `docs.marxchou.com` or `marxchou.com/docs`, M2 decides | M2 |
| D7 | Paid reading | Site feature first, not in product core; M2 evaluate | M2 |
| D8 | 64 atoms list | `blog-design` produce list, M1 freeze | M1 |
| D9 | C layer page ownership | Built-in product + closable; M2 decides which stay in theme | M2 |
| D10 | Support policy | Astro last two majors; Node 22 LTS | M3 |

> Deferred items do not block M0 sign-off; however, they must be moved into `decision-log.md` before the start of the corresponding phase.

---

## 11. M0 Exit Criteria

- [x] PO sign-off (2026-11-02): Product definition + prohibitions + 12-week timebox.
- [x] 6 role bots + entry skills created (visible in desktop "Blog Design" section).
- [x] `blog2` Kanban created, default working directory `zcblog-v2`.
- [x] `15-tool-routing.md` Acceptance: Hermes control plane, Claude Code/Codex implementation plane, cross-review + gate.
- [x] `13-package-boundaries.md`, `14-feature-parity.md` baseline acceptance (with M0 sign-off).
- [x] D1 extended to M1; D2/D3/D4 decided; D5 adopted (D6–D10 follow phases).
- [x] M1 brief written: `16-m1-brief.md` (12 atoms, token schema, DESIGN.md outline, visual baseline).
- [x] `decision-log.md` recorded D-0099.
- [x] `risks.md` added R-33–R-38 (productization risks).
- [x] First M1 card created on Kanban: `t_ed3d642f` (M1-1 · DESIGN.md + token schema, triage).

**M0 conclusion: PASS (2026-11-02)**. PO sign-off: Zhou Cong. Charter v1.0 effective; subsequent changes follow `decision-log.md`.

---

## 12. References

- `00-charter.md` — Site Reconstruction Charter (G0 PASS)
- `01-requirements.md` — Requirements & NFR
- `04-architecture.md` — Architecture & Layering
- `06-performance-budget.md` — Performance Budget
- `11-team-org.md` — 6 Role Staffing & Directory Ownership
- `13-package-boundaries.md` — Package Boundary Audit
- `14-feature-parity.md` — Shirone Feature Mapping (42 items)
- `15-tool-routing.md` — Tool Routing & Acceptance
- `16-m1-brief.md` — M1 Design System Skeleton Kickoff Instructions
- `decision-log.md` — Append-only Decision Log (D-0099 = M0 PASS)

---

## 13. Sign-off

| Roles | People | Conclusion | Date |
|---|---|---|---|
| PO / Initiator | Zhou Cong | **M0 PASS** (Chat confirmed, including Vercel supplement) | 2026-11-02 |
| Record | Hermes（default） | Charter finalized, decision log, first M1 card | 2026-11-02 |
