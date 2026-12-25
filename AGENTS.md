# AGENTS.md · zcblog-v2

## Summary

zcblog-v2 is the Astro theme and component system for Chinese content-oriented personal sites (theme name Dogeared, package `@marxchou/dogeared-*`); first customer marxchou.com, current production site https://zcblog-v2.pages.dev (automatic deployment on `push main`, D-0175). Daily integration happens on the `dev` branch in the main workspace; changes merge into `main` via PR and only then deploy (D-0275).
Tech stack = **Astro 7 + native CSS (`tokens.json` → `tokens.css` + `src/styles/`) + pnpm**. **Not** Tailwind (removed: prohibit utility class / `@apply` / `@theme`, D-0100), **not** Svelte (no `.svelte`, no framework `client:*` components).
Dual repo + in-repo governance: article source of truth is in private repo `Smart-Chou/zcblog-articles`, this repo `src/content/article/` is a gitignored build cache (manual edits will be overwritten on next deploy); governance docs merged into this repo `docs/governance/`, `docs/DESIGN.md` is the single source of truth for design contract.
Three-tier guidance system: this file (master guide) → `rules/` + `docs/` (hard rules and contracts) → `.claude/skills/` (entry points triggered by tasks, do not repeat lower-level content; `.agents/skills/` is a soft link pointing to it, for other tools). `.claude/roles/` is the Orca bot team executing these entry points (role definitions, playbook, gate quick reference `gates.md`, `souls/` and `soul-sync.py`).

## Must-follow rules

- Colors only via semantic tokens: `--palette-*` only allowed in `tokens.css`; appearance of `src/components` / `src/pages` / other stylesheets containing `--palette-*`, hex, `rgb()/hsl()` is a violation. <!-- DESIGN §3.12.3 G-T4 / §6.1 N2 · D-0109 -->
- No literal sizes: except for `0` / `1px` / `2px` / percentage / `auto`, always use `--space-*` `--text-*` `--radius-*` `--shadow-*`; A7 scans 12 core components line-by-line (DESIGN §5.6 has 15 specs total = §5.6.1–12 these 12 + §5.6.13–15 three structural pieces PageHero / SectionHead / DataState, the latter outside A7 scan scope). <!-- DESIGN §5.6 A7 -->
- Component layering unidirectional: atom cannot import molecule/organism/page, component cannot import `layouts/`, L1–L3 cannot import `~/config` `~/data` `~/content`; `packages/*` cannot use `~/` alias to read site code backwards. <!-- DESIGN §4.2 D1–D4 · docs/package-boundary.md -->
- atom/molecule keeps 0 JS (no `<script>`, no `client:*`). For interactions requiring lifecycle or cross-page singleton, promote to organism and write spec in DESIGN §5.7 first. <!-- DESIGN §5.6 A5 / §5.7 -->
- User-visible copy not hard-coded: 10 dictionaries in `src/data/i18n/*.json`, fallback chain in `src/utils/i18n.ts`; Chinese literals in components flagged red by A8. <!-- DESIGN §5.6 A8 -->
- Visual baselines are generated per platform (macOS / Linux), CI only recognizes Linux's `maxDiffPixels: 0`; before updating baselines, confirm differences one by one to ensure they are intentional - the old baseline once solidified an icon defect as "correct". <!-- D-0173 · playwright.config.ts -->
- Visual changes must pass screenshot baseline, new features must not exceed JS/CSS budget; when conflicting, cut feature, not budget. <!-- D-0133 · DESIGN §7 -->
- Card granularity = one route or one component family + one e2e spec; source files ≤4, net new lines ≤300, touch only one subsystem. Foundation cards (`base.css` / `components.css` / tokens / shell) done first, leaf cards parallel. <!-- D-0149 -->
- frontmatter normalization only via script: v1 boolean keys in content repo converted to `features[]` by `pnpm normalize:content`. Manual change to v2 key bypasses contract; must re-run build after incremental sync articles. <!-- D-0167 · D-0174 -->
- Gate failures in `build-and-deploy` interrupt deployment: steps in this job must not be commented out, nor bypassed with `|| true`; parallel `e2e-series` does not block deployment, but also must not comment out steps to create false green; only `fetch:all` / `fetch:verify` two steps in `build` script are explicitly tolerated. <!-- D-0175 -->
- New theme files (new components, new sprites, new public resources) first `git add` then run `gates:all` — O1 of `verify-overlay` only scans `git ls-files`, untracked files are neither classified nor counted as violations, wait until commit then `unclassified=N` red. <!-- D-0144 -->
- New decisions written into `docs/governance/decision-log.md` (D-xxxx, append-only); numbers must come from command output or CI run, 'I tried locally' not accepted. <!-- docs/governance/12-product-charter.md §5 -->
- Clean unnecessary comments before commit (only keep Why explanations, contract references, tool instructions and test anchors; see `.claude/skills/zcblog-orchestration/references/comment-cleanup.md` for scope); commit message in English. <!-- rules/project-rules.md §5 -->
- Branch flow fixed as `card/*` → `dev` → PR → `main`: daily checkout branch in main workspace is `dev`, commit push `origin/dev` (trigger no workflow, no deploy); release via `dev` → `main` PR, merge triggers `main` auto-deploy (D-0175), then align `dev` to `main` (`git fetch origin && git merge --ff-only origin/main && git push origin dev`; PR uses merge commit, not squash).`main` Only accept PR merge, do not push local commits directly; merge `main` and `git push` still require owner approval. Keep the release PR draft while `dev` still moves; PR workflows skip draft runs and rerun on `ready_for_review`. <!-- D-0275 · D-0297 -->

## Session renewal and multi-agent

- At session start, after compression, and before switching hands on each card, read `.claude/state/CURRENT.md` (local machine scene state, already gitignore); template in `.claude/skills/zcblog-orchestration/references/state.md`.
- Card split, dispatch, acceptance via `.claude/skills/zcblog-orchestration/SKILL.md`; one card one worker + one worktree, worker only commits, does not push.
- Manager is Orca bot "Manager" (`bot:Manager`, claude); main thread is entry point for direct owner dialogue, tasks with cards transferred to Manager. When owner decision or authorization needed (merge main / push / deploy / update baseline / write D-xxxx / scope change etc.), Manager sends Orca needs-you card (`orca bot item set <n> --status needs-you --ask ... --option 'Approve' --option 'Reject'`) waiting for owner answer, do nothing before agreement.
- Only Manager can send needs-you cards: other bots must not set item to `needs-you` (including `orca bot item set ... --status needs-you`); when owner decision/authorization needed, hand to Manager using `orca orchestration send --to bot:Manager --type question|handoff`, keep own item as `in-progress` or `waiting` (`--note` states waiting for Manager reply).
- Role definitions in `.claude/roles/`: `team.json` + `specs/<role>.md` + `playbook.md` + `gates.md` (gate quick reference) + `souls/*.md` (`bin/soul-sync.py --apply` generates `~/.orca/bots/<bot>/SOUL.md`). Local runtime state (`.claude/state/team-run/`) gitignored.
- Patrol boundaries: pipeline/coordinator bots (Planner / Builder / Content-ops / Reviewer / Gate-runner / Manager) turn off Look around; patrol bots divide by domain (security check / CI failure / deploy monitoring / PR review / workspace cleanup / doc freshness / comment cleanup / reference project tracking), submit only domain suggestions per round and deduplicate first. Deployment failure root cause attributed to CI failure, deploy monitoring only does production impact verification; Dependabot merge patrol merged into security check; unreviewed agent work merged into workspace cleanup; PR review excludes dependabot[bot]. Reference project tracking submits max 1 upstream feature candidate per round, Manager sends owner needs-you card, after owner approval hands to Planner. Full table see `.claude/skills/zcblog-orchestration/references/team-roster.md`.
- Key conclusions written to `docs/governance/decision-log.md`; `CURRENT.md` only holds expiring scene data, ≤40 lines.
- This file target <200 lines; for new content first judge whether it belongs in `rules/`, `docs/` or skill, do not write master guide as manual.

## Operations / Management requests

- Clear open suggestions fixed process: first `.claude/roles/bin/reconcile-tasks.py --json`, only close entries in `open_suggestions` where `stale_evidence` non-empty (`.claude/roles/bin/dismiss-stale-suggestions.mjs` default dry-run, `--apply` execute); items without expiry evidence listed for owner, do not close. Details see `.claude/skills/zcblog-orchestration/references/suggestions-cleanup.md`.
- Stop-loss: find existing entry points first, try at most two candidate routes; stop and report candidates if no status change for 2 consecutive rounds. Write judgment criteria before acting, do not expand scope while doing.
- Model tiers: operations/management dialogues turn off `ultracode`, `effort` use `medium` or `low`; `ultracode` / `high` reserved for code dev cards. No "no progress / round limit" switch on Orca side.
- Do not modify `/opt/stably-orca`; Orca suggested closure goes through in-repo RuntimeClient wrapper, no GUI coordinate clicking.

## Required documents

In-repo (valid when cloned to any machine, prioritize reading these):

- `rules/project-rules.md` — Project hard rules, commit conventions and gate master list. required before any commit.
- `rules/component-api.md` — Correspondence between component props/API surface and §5.6 specs. required before modifying or adding `src/components/**`.
- `rules/ci-gates.md` — Criteria for each gate, failure meaning and "do not bypass" list. required before adding run, skip or troubleshoot gate.
- `rules/a11y.md` — Five WCAG tags for axe, serious/critical flag red, `contrast incomplete` not considered pass, keyboard and focus ring hard requirements, `axe-known.json` ratchet (currently empty array, i.e., 0 serious/critical for whole site). required before modifying interactive components, focus styles or `--color-ring-focus`.
- `rules/css-important.md` — Five legal scenarios for `!important`, six prohibited categories and three-question admission criteria, plus this repo's practice of "add `html` prefix to increase specificity first, hard override if insufficient". required before writing `!important` in any CSS.
- `rules/visual-regression.md` — Platform / threshold / update and re-verification process for the baseline. Required before modifying the visual baseline or tokens that affect appearance.
- `rules/content-contract.md` — Content model contract v6 (`.strict()`) and normalize rules. Required before modifying `src/content.config.ts` or processing articles.
- `rules/pitfalls.md` — Known pitfalls (caching, false positives, platform differences). Required before treating a single failure as a new issue to troubleshoot.
- `.claude/skills/zcblog-orchestration/SKILL.md` — Multi-agent card splitting, dispatching, independent review, gate re-runs, and compression extension protocols. Required before handing a card to sub-agents, Orca, or Codex.
- `docs/DESIGN.md` — Sole source of truth for visual and component contracts (v1.2.0, 2973 lines; §3 tokens / §4 layers / §5 component specs / §6 prohibitions / §7 budgets). Required before modifying tokens/components/levels/animations. G-S6 validates parseability; G-T3 compares against the §3.4 key set.
- `docs/overlay-contract.md` — Path ownership: T (theme-overridable) / O (site identity, immutable) / X (cache, excluded from inventory). Required before modifying `site.manifest.json` or `theme-sync`.
- `docs/package-boundary.md` — `packages/*` three-package boundaries B1–B4 and criteria. Required before modifying `packages/*` or cross-package imports.
- `docs/deploy-matrix.md` — Adaptation layer for GitHub Pages / Cloudflare Pages / Vercel producing the same artifact. Required before modifying `astro.config.mjs` deployment-related items, `_redirects`, `vercel.json`.
- `docs/06-performance-budget.md` — `BUDGET` / `TARGET` two-level thresholds, ratchet convention (downward only), `--scale` negative verification, and JS following static import chain conventions. Required before modifying `perf-budget.py` thresholds, changing above-the-fold scripts, or introducing new dependencies.
- `docs/release.md` — Changesets lockstep release chain (releases only triggered by tag pushes or manual dispatch). Required before releasing or modifying `release.yml`.
- `docs/upgrade.md` — Site maintainer upgrade manual: which files are overwritten and which must remain untouched. Required before upgrading the theme or migrating the site.
- `docs/npm-consumer.md` — Integration and rollback matrix for consumers using only the npm package (not forked theme). Required before supporting external consumers.
- `docs/component-inventory.json` — The sole denominator for the component inventory (`gates:inventory` consumption; do not manually copy a second count in documentation or instructions).

Repository governance documents (`docs/governance/`):

- `docs/governance/decision-log.md` — 4,200+ lines of append-only decision records. Required before any "I want to change a rule" action: first search if your change already has a D-xxxx entry.
- `docs/governance/12-product-charter.md` — Product boundaries, tech stack prohibitions, licenses (code MIT + NOTICE). Required before introducing dependencies or expanding scope.
- `docs/governance/deferred-items-20261113.md` — Known gaps registry (H-01...H-22, including completed and obsolete items). Required before treating a phenomenon as a "new bug" to fix.

## Validation

- Modifying source code: `pnpm build` (`normalize:content` → `fetch:all` → `fetch:verify` → `astro build` → compressed HTML; currently `dist/` 766 `index.html`s).
- Changed TS / utility functions: `pnpm test:unit` (vitest, **24 files (23 run + 1 skip) / 248 test cases (248 passed + 4 skip, missing encrypted artifact)**, ~1s).
- Modifying pages / components: `pnpm test:e2e` (Playwright, **56 specs**; it includes its own `astro preview` service `dist/`, so start with `pnpm build`).
- Modifying tokens / styles: `pnpm gates:tokens` (10 token contracts, actual test 10/10 PASS) and `pnpm gates:surfaces` (P5 ratchet, colors decrease only).
- Pre-commit: `pnpm gates:all` (serializes 12 permanent gates; under `scripts/gates/` there are 21 scripts, others run individually based on change type, see `rules/ci-gates.md` for details) + `pnpm lint` (= `prettier --check .`, read-only) + `pnpm type-check` (`tsc --noEmit`, covering `src/` + `e2e/` + two configs). `pnpm format` comes with `-w`, do not use it as a check.
- Pre-deployment extras: `node scripts/verify-build.mjs` (A1/A11/A13 + pagefind) and `python3 scripts/gates/perf-budget.py dist`.
- Content: `python3 scripts/gates/check-content-contract.py src/content/article` — Must run **before** normalize (normalize consumes v1 boolean keys; running after makes such violations invisible, D-0179).
- Visual: `pnpm test:visual:pages` / `pnpm test:visual:states`; regenerating baselines runs only `pnpm visual:build:pages` / `pnpm visual:build:states` on that platform.
- Adding theme files: First `git add` then run `gates:all` (see Must-follow rules item 11, D-0144).
- Local-first test flow (pnpm env, sandbox `EPERM`, ports, container visual run, a11y smoke): `rules/ci-gates.md` §7. <!-- D-0298 -->

# Compact instructions

Retain during compression: current card goals and acceptance commands, modified/pending files, executed gates and exit codes, original failure errors, pending issues and next steps; discard duplicate exploration logs and full output of passed gates. Keep code paths, command names, and error text verbatim.
