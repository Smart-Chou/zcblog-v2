# AGENTS.md · zcblog-v2

## Summary

Astro theme/component system for Chinese content personal sites (theme Dogeared, package `@marxchou/dogeared-*`; first customer marxchou.com; production https://zcblog-v2.pages.dev, auto-deploy on `push main`, D-0175). Daily integration on `dev` in main workspace; release merges `dev` → PR → `main`, then deploys (D-0275).
Stack: **Astro 7 + native CSS (`tokens.json` → `tokens.css` + `src/styles/`) + pnpm**. No Tailwind (no utility class / `@apply` / `@theme`, D-0100), no Svelte (no `.svelte`, no framework `client:*`).
Article source of truth: `src/content/article/` tracked in this repository; production deploy builds directly from local articles. Governance: in-repo `docs/governance/`; `docs/DESIGN.md` is the sole design contract.
Guidance tiers: this file (master) → `rules/` + `docs/` (hard rules/contracts) → `.claude/skills/` (task entry points; no lower-level repetition; `.agents/skills/` symlinks to it). `.claude/roles/`: Orca bot team (role definitions, playbook, `gates.md`, `souls/`, `soul-sync.py`).

## Must-follow rules

- Colors only via semantic tokens: `--palette-*` only in `tokens.css`; `--palette-*`, hex, `rgb()/hsl()` in `src/components` / `src/pages` / other stylesheets is a violation. <!-- DESIGN §3.12.3 G-T4 / §6.1 N2 · D-0109 -->
- No literal sizes: except `0` / `1px` / `2px` / percentage / `auto`, use `--space-*` `--text-*` `--radius-*` `--shadow-*`; A7 scans 12 core components line-by-line (DESIGN §5.6 has 15 specs; §5.6.13–15 PageHero / SectionHead / DataState are outside A7 scope). <!-- DESIGN §5.6 A7 -->
- Unidirectional layering: atom cannot import molecule/organism/page; components cannot import `layouts/`; L1–L3 cannot import `~/config` `~/data` `~/content`; `packages/*` cannot use `~/` alias to read site code backwards. <!-- DESIGN §4.2 D1–D4 · docs/package-boundary.md -->
- atom/molecule keeps 0 JS (no `<script>`, no `client:*`); interactions needing lifecycle or cross-page singleton become organism with spec in DESIGN §5.7 first. <!-- DESIGN §5.6 A5 / §5.7 -->
- User-visible copy not hard-coded: 10 dictionaries in `src/data/i18n/*.json`, fallback chain `src/utils/i18n.ts`; Chinese literals in components flagged red by A8. <!-- DESIGN §5.6 A8 -->
- Visual baselines are per platform (macOS / Linux); CI recognizes only Linux `maxDiffPixels: 0`; confirm differences one by one before updating (an old baseline once solidified an icon defect as "correct"). <!-- D-0173 · playwright.config.ts -->
- Visual changes must pass screenshot baseline; new features stay within JS/CSS budget; on conflict cut feature, not budget. <!-- D-0133 · DESIGN §7 -->
- Card granularity = one route or component family + one e2e spec; source files ≤4, net new lines ≤300, one subsystem. Foundation cards (`base.css` / `components.css` / tokens / shell) first; leaf cards parallel. <!-- D-0149 -->
- frontmatter normalization only via script: v1 boolean keys in local articles become `features[]` via `pnpm normalize:content`; manual v2 key edits bypass contract. <!-- D-0167 · D-0174 -->
- Gate failures in `build-and-deploy` interrupt deployment: never comment out steps or bypass with `|| true`; parallel `e2e-series` does not block deployment but must not be commented out for false green; only `fetch:all` / `fetch:verify` in `build` are tolerated. <!-- D-0175 -->
- New theme files (components, sprites, public resources): `git add` first, then `gates:all` — O1 of `verify-overlay` scans only `git ls-files`; untracked files count as neither classified nor violations until commit turns `unclassified=N` red. <!-- D-0144 -->
- New decisions go into `docs/governance/decision-log.md` (D-xxxx, append-only); numbers must come from command output or CI run, not "I tried locally". <!-- docs/governance/12-product-charter.md §5 -->
- Clean unnecessary comments before commit (only code-adjacent Why, tool instructions, test anchors; drop governance/card/decision metadata; scope in `.claude/skills/zcblog-orchestration/references/comment-cleanup.md`); commit message in English. <!-- rules/project-rules.md §5 -->
- Branch flow: `card/*` → `dev` → PR → `main`; main workspace daily checkout `dev`, commit/push `origin/dev` (no workflow/deploy); release via `dev` → `main` PR auto-deploys `main` (D-0175), then align `dev` to `main` (`git fetch origin && git merge --ff-only origin/main && git push origin dev`; merge commit, not squash). `main` accepts only PR merges, never direct local pushes; merging `main` and `git push` require owner approval. Keep release PR draft while `dev` moves; draft PR workflows skip and rerun on `ready_for_review`. <!-- D-0275 · D-0297 -->

## Session renewal and multi-agent

- At session start, after compression, and before switching hands on each card, read `.claude/state/CURRENT.md` (local machine scene state, gitignored; template `.claude/skills/zcblog-orchestration/references/state.md`).
- Card split, dispatch, acceptance via `.claude/skills/zcblog-orchestration/SKILL.md`; one card one worker + one worktree; worker only commits, never pushes.
- Manager is Orca bot `Manager` (`bot:Manager`, claude); main thread handles direct owner dialogue, transfers card work to Manager. For owner decisions/authorization (merge main / push / deploy / update baseline / write D-xxxx / scope change), Manager sends an Orca needs-you card (`orca bot item set <n> --status needs-you --ask ... --option 'Approve' --option 'Reject'`) and waits; do nothing before agreement.
- Only Manager sends needs-you cards: other bots never set item `needs-you` (including `orca bot item set ... --status needs-you`); hand owner decisions to Manager via `orca orchestration send --to bot:Manager --type question|handoff`, keep own item `in-progress` or `waiting` (`--note` states waiting for Manager reply).
- Roles: `.claude/roles/` (`team.json`, `specs/<role>.md`, `playbook.md`, `gates.md`, `souls/*.md`; `bin/soul-sync.py --apply` generates `~/.orca/bots/<bot>/SOUL.md`). Runtime state `.claude/state/team-run/` is gitignored.
- Patrol boundaries: pipeline/coordinator bots (Planner / Builder / Content-ops / Reviewer / Gate-runner / Manager) turn off Look around; patrol bots divide by domain (security check / CI failure / deploy monitoring / PR review / workspace cleanup / doc freshness / comment cleanup / reference project tracking), submit only domain suggestions per round and deduplicate. Deployment failure root cause goes to CI failure; deploy monitoring verifies production impact only; Dependabot merge patrol is in security check; unreviewed agent work in workspace cleanup; PR review excludes dependabot[bot]; reference project tracking submits max 1 upstream feature candidate per round, Manager sends owner needs-you card, then hands to Planner after approval. Full table: `.claude/skills/zcblog-orchestration/references/team-roster.md`.
- Key conclusions → `docs/governance/decision-log.md`; `CURRENT.md` holds only expiring scene data, ≤40 lines.
- Keep this file <200 lines; new content belongs in `rules/`, `docs/` or a skill, not this master guide.

## Operations / Management requests

- Clear open suggestions: run `.claude/roles/bin/reconcile-tasks.py --json` first; only close `open_suggestions` entries with non-empty `stale_evidence` (`.claude/roles/bin/dismiss-stale-suggestions.mjs` dry-run by default, `--apply` executes); list items without expiry evidence for owner, don't close. Details: `.claude/skills/zcblog-orchestration/references/suggestions-cleanup.md`.
- Stop-loss: find existing entry points first, try at most two candidate routes; stop and report candidates if no status change for 2 consecutive rounds. Write judgment criteria before acting; don't expand scope while doing.
- Model tiers: operations/management dialogues turn off `ultracode` with `effort` `medium`/`low`; `ultracode`/`high` reserved for code dev cards. No "no progress / round limit" switch on Orca side.
- Do not modify `/opt/stably-orca`; Orca suggested closure goes through in-repo RuntimeClient wrapper, no GUI coordinate clicking.

## Required documents

In-repo (valid in any clone; read these first):

- `rules/project-rules.md` — hard rules, commit conventions, gate master list; before any commit.
- `rules/component-api.md` — component props/API ↔ §5.6 specs; before modifying/adding `src/components/**`.
- `rules/ci-gates.md` — gate criteria, failure meaning, "do not bypass"; before adding/running/skipping/troubleshooting gates.
- `rules/a11y.md` — axe WCAG tags, serious/critical = red, `contrast incomplete` not pass, keyboard/focus-ring rules, `axe-known.json` ratchet (currently empty, 0 serious/critical site-wide); before interactive components, focus styles, or `--color-ring-focus`.
- `rules/css-important.md` — 5 legal `!important` scenarios, 6 prohibited categories, 3-question admission criteria; add `html` prefix for specificity first, hard override if insufficient; before any CSS `!important`.
- `rules/visual-regression.md` — baseline platform/threshold/update/re-verification; before visual baselines or appearance-affecting tokens.
- `rules/content-contract.md` — content model contract v6 (`.strict()`) and normalize rules; before `src/content.config.ts` or article processing.
- `rules/pitfalls.md` — known pitfalls (caching, false positives, platform differences); before treating a single failure as a new issue.
- `.claude/skills/zcblog-orchestration/SKILL.md` — card splitting/dispatch/independent review/gate reruns/compression extension; before handing a card to sub-agents, Orca, or Codex.
- `docs/DESIGN.md` — sole visual/component contract (v1.2.0, 2973 lines; §3 tokens / §4 layers / §5 component specs / §6 prohibitions / §7 budgets); before tokens/components/levels/animations. G-S6 checks parseability; G-T3 compares §3.4 key set.
- `docs/overlay-contract.md` — path ownership T (theme-overridable) / O (site identity, immutable) / X (cache, excluded from inventory); before `site.manifest.json` or `theme-sync`.
- `docs/package-boundary.md` — `packages/*` three-package boundaries B1–B4 and criteria; before `packages/*` or cross-package imports.
- `docs/deploy-matrix.md` — GitHub Pages / Cloudflare Pages / Vercel adaptation layer producing the same artifact; before deployment-related `astro.config.mjs`, `_redirects`, `vercel.json`.
- `docs/06-performance-budget.md` — `BUDGET`/`TARGET` thresholds, downward-only ratchet, `--scale` negative verification, JS static import chain conventions; before `perf-budget.py` thresholds, above-the-fold scripts, or new dependencies.
- `docs/release.md` — Changesets lockstep release chain (only tag push or manual dispatch); before releasing or modifying `release.yml`.
- `docs/upgrade.md` — site maintainer upgrade manual (overwritten vs untouched files); before upgrading/migrating.
- `docs/npm-consumer.md` — npm-package-only integration and rollback matrix; before supporting external consumers.
- `docs/component-inventory.json` — sole component inventory denominator (`gates:inventory`; never copy a second count into docs/instructions).

Governance (`docs/governance/`):

- `docs/governance/decision-log.md` — 4,200+ lines of append-only decisions; before changing a rule, search for an existing D-xxxx entry.
- `docs/governance/12-product-charter.md` — product boundaries, tech stack prohibitions, licenses (code MIT + NOTICE); before dependencies or scope expansion.
- `docs/governance/deferred-items-20261113.md` — known gaps registry (H-01...H-22, incl. completed/obsolete); before treating a phenomenon as a new bug.

## Validation

- Source code: `pnpm build` (`normalize:content` → `fetch:all` → `fetch:verify` → `astro build` → compressed HTML; currently 766 `index.html` in `dist/`).
- TS/utilities: `pnpm test:unit` (vitest, 24 files = 23 run + 1 skip / 248 cases = 248 passed + 4 skip, missing encrypted artifact; ~1s).
- Pages/components: `pnpm test:e2e` (Playwright, 56 specs; includes its own `astro preview` of `dist/`, so run `pnpm build` first).
- Tokens/styles: `pnpm gates:tokens` (10 contracts, 10/10 PASS) and `pnpm gates:surfaces` (P5 ratchet, colors decrease only).
- Pre-commit: `pnpm gates:all` (12 serialized permanent gates; 21 scripts under `scripts/gates/`, others run per change type; see `rules/ci-gates.md`) + `pnpm lint` (`prettier --check .`, read-only) + `pnpm type-check` (`tsc --noEmit`, covers `src/` + `e2e/` + two configs). Never use `pnpm format` (`-w`) as a check.
- Pre-deploy extras: `node scripts/verify-build.mjs` (A1/A11/A13 + pagefind) and `python3 scripts/gates/perf-budget.py dist`.
- Content: `python3 scripts/gates/check-content-contract.py src/content/article` — must run **before** normalize (normalize consumes v1 boolean keys; running after hides violations, D-0179).
- Visual: `pnpm test:visual:pages` / `pnpm test:visual:states`; regenerate baselines only with `pnpm visual:build:pages` / `pnpm visual:build:states` on that platform.
- New theme files: `git add` first, then `gates:all` (Must-follow item 11, D-0144).
- Local-first test flow (pnpm env, sandbox `EPERM`, ports, container visual run, a11y smoke): `rules/ci-gates.md` §7. <!-- D-0298 -->

# Compact instructions

Retain during compression: current card goals and acceptance commands, modified/pending files, executed gates and exit codes, original failure errors, pending issues and next steps; discard duplicate exploration logs and full output of passed gates. Keep code paths, command names, and error text verbatim.
