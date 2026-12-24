# Contributing

> This document covers: how to report issues, how to request features, what to run after code changes, and how PRs are reviewed. **Please read this entire section before submitting your first PR.**
> Do not duplicate lower-level docs: hard constraints are in `AGENTS.md` and `rules/`, mechanism details are in `docs/`, and task-based workflows are in `.agents/skills/`.

zcblog-v2 (theme name Dogeared, package `@marxchou/dogeared-*`) is built on Astro 7 + native CSS + pnpm Chinese content blog theme.
`marxchou.com` is the first customer, not the only one — therefore "fitting my site" does not mean "valid for the theme." Changes to public parts must accommodate three forms: source site, overlay-assembled site, and npm consumption.
Code is MIT licensed; see `LICENSE` and `NOTICE`.

## 1. How to participate

| What you want to do | Entry points | Note |
| --- | --- | --- |
| Report a bug | [Create Bug Report](https://github.com/Smart-Chou/zcblog-v2/issues/new?template=bug_report.yml) | One issue per phenomenon; include reproduction steps and error logs. |
| Request a feature | [Create Feature Request](https://github.com/Smart-Chou/zcblog-v2/issues/new?template=feature_request.yml) | Clearly state "what problem is being solved"; do not just write "I want X." |
| Modify code | Fork → Create branch → Submit PR | Read Section 2 and Section 5 first. |
| Modify your own articles / site configuration | See Section 4. | **Do NOT** modify this repo's `src/content/article/`. |

This repository does not have Discussions enabled; all issues go through Issues. For usage and assembly questions, check the README's "Consumer Entry" and `docs/overlay-contract.md` first; if you must report an error, provide your overlay directory structure and actual build command.

## 2. Open an issue for major changes

In short: **new features, design changes, token modifications, layer restructuring, adding dependencies** — open an issue to align direction first, then write code.

1. Search existing issues first, then check the Must-follow rules in `rules/` and `AGENTS.md` to confirm it isn't already a settled rule.
2. Open a feature request, clearly stating: the problem solved, expected behavior, and scope of impact (styles/tokens, components, routes, build gates, etc.).
3. Wait for a maintainer to reply "approved" before proceeding. If you finish coding without a reply, it may be rejected during the PR phase as "misaligned direction."
4. Minor changes do not require opening an issue first: typos, documentation fixes, and bug fixes with clear reproduction steps can be submitted directly via PR.

Why this requirement exists: Changes in this repo carry cascading costs — modifying tokens requires regenerating visual baselines, adding components requires updating documentation and component lists, and new `.github/` files must be registered in `site.manifest.json`; otherwise, O1 in `verify-overlay` will flag red under `unclassified=N`. Clarifying scope upfront is cheaper than rework later.

## 3. Local Development

Node 22 or 24 is required (CI uses 24 for the `test` / `contract` job, and 22 for `gates` / `deploy`; do not verify using older versions, as results will desynchronize from CI). The only supported package manager is **pnpm**: running `npx only-allow pnpm` with `preinstall` from `package.json` works, but installing dependencies with npm / yarn will fail directly.

```bash
git clone https://github.com/Smart-Chou/zcblog-v2.git
cd zcblog-v2
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

**Runs without any environment variables configured.** Variables in `.env.example` only affect external data blocks (Douban, Fanju, Friend Links, Statistics, Blinko, etc.): Steps `fetch:all` and `fetch:verify` in the `build` script are tolerated by `|| true`, and failure does not interrupt the build. The cost is that these blocks remain at old snapshots within the repository, and "recent" blocks on the homepage may not be consistent with the live site - this is not a bug, do not open an issue for it.

Two other common commands: `pnpm build` (full build, artifacts in `dist/`) and `pnpm preview` (start preview reading `dist/`).

## 4. Modifying articles ≠ Modifying code

The source of truth for articles and images is the **private repo** `Smart-Chou/zcblog-articles`. The `src/content/article/` in this repo is a **build cache** from `.gitignore`; CI checks out from the private repo and copies them in before building.

- Manually modifying any file in this repo's `src/content/article/` will be overwritten by the next build/deployment and will not appear in PRs (it is ignored).
- To push article changes online, modify the private repo; if contributors lack permissions, open an issue specifying which article needs modification, and maintainers will sync it.
- The v1 boolean keys in frontmatter are converted to `features[]` solely by `pnpm normalize:content`; manually changing to v2 keys bypasses the contract (see `rules/content-contract.md` for details).
- You can modify **theme code** to view real content; however, for **content** changes, please use the content repo. These are two mutually exclusive paths.

## 5. Mandatory pre-commit checks

### 5.1 Every commit must pass (all exit 0)

| Command | Actual action performed | Pass criteria |
| --- | --- | --- |
| `pnpm lint` | `prettier --check .`, **read-only** | end `All matched files use Prettier code style!` |
| `pnpm type-check` | `tsc --noEmit`（`src/` + `e2e/` + `playwright.config.ts` / `vitest.config.ts`） | pass if no output |
| `pnpm test:unit` | vitest, 21 files (20 run + 1 skip) / 225 cases (221 passed + 4 skip, missing crypto artifact); ~1 sec | `Tests 221 passed \| 4 skipped (225)` |
| `pnpm gates:all` | serial 12 gate scripts, stop on any red | end `RESULT PASS` and `N/N PASS` of each script |

**Do not use `pnpm format` for checks.** It is `prettier -w .` and directly overwrites files (including those you didn't intend to touch). Use `pnpm lint` for checks; only run `pnpm format` when unifying formats, then review `git diff` item by item before committing.

**Note that `pnpm lint` does not cover Markdown.** `.prettierignore` contains `*.md` / `*.mdx` (this is intentional: formatting removes spaces between CJK characters and breaks manual table alignment), so `prettier --check .` is a no-op for md files—it reports "All matched files use Prettier code style!" **which does not mean your md format has been checked**. To determine if a file was actually checked: `pnpm exec prettier --file-info <file>`, returning `{"ignored": true}` means it was not checked.

To check gate results, only look at the exit code and the summary line at the end, not at FAIL messages in the logs—`pnpm gates:all | tail` swallows exit codes, use `; echo exit=$?` instead.

### 5.2 Re-run based on change type

| What you changed | Re-run | Why |
| --- | --- | --- |
| Any source code | `pnpm build` | Build is the ultimate judge; `astro build` exposes template errors beyond types |
| Pages / Components / Layouts | `pnpm test:e2e` | Playwright 56 specs; it reads `dist/`, **so `pnpm build` first** |
| token / styles | `pnpm gates:tokens`、`pnpm gates:surfaces` | 10 token contract items; P5 superficially represents token ratchet (colors only decrease, never increase) |
| Visible appearance changes | `pnpm test:visual:pages` (add `test:visual:states` if necessary) | See Section 6 |
| New or renamed components | `pnpm gates:inventory`、`pnpm gates:docs` | Component list is the sole denominator; documentation must align with spec |
| Content model / frontmatter | `pnpm gates:content-contract` | Must run **before** `normalize:content`, otherwise normalization will consume evidence of violations |
| New theme files | First `git add`, then `pnpm gates:all` | `verify-overlay` only scans `git ls-files`; untracked new files are not classified until after commit when `unclassified=N` runs |

## 6. Appearance changes: baseline must be regenerated by you

The repo has **330 PNG baselines**: 168 on Linux (CI judgment, including 6 from the second paragraph of `/culture/`), 162 on macOS (pages from H-11 onwards, excluding gates). **CI only recognizes the four sets on Linux; the judgment is `maxDiffPixels: 0`**. Therefore, regenerating baselines on macOS will not make CI green. The Linux set must be generated within the same Playwright image (`mcr.microsoft.com/playwright:v1.66.0-noble`) used by CI; the command is in the "Visual Baseline (Screenshot Regression)" section of `README.md`.

Four bottom lines:

- Re-generate baselines only when you **truly change the appearance**. To make a run pass by `--update-snapshots`, defects will be solidified as "correct" - this pitfall has been encountered, the old baseline once encoded an icon defect as the benchmark.
- CI never auto-updates baselines. `--update-snapshots` can only be run manually, and after running, diffs must be reviewed one by one.
- After regenerating, **run twice consecutively**; only if both runs pass is it considered stable. Retries hide flakiness.
- When adding/removing baseline pages, `e2e/pages.visual.spec.ts`'s `PAGES` and baselines for both platforms must be updated together (the continuation of `SEGMENTED_PAGES` only supplements the Linux set).

In PRs, please state: what was changed, which sets were regenerated, how many of each, and whether the Linux set was generated on the same image. Refer to `rules/visual-regression.md` for individual judgment and false red investigation.

## 7. Commit message: Conventional Commits

Format `feat|fix|docs|test|chore|style|perf|ci|refactor(scope): summary`, use subsystem names for scope (`gates` / `components` / `visual` / `deploy` / `i18n` / `rules`). Prefix, scope, and summary must be in English.

```text
fix(gates): classify docs/licenses as T in verify-overlay
feat(components): collapse TagList beyond six tags into "+N"
docs(rules): document P5 ratchet failure meaning and fixes in ci-gates
```

- Clean up unnecessary comments before committing: only keep explanations of Why, contract references, tool commands, and test anchors (scope as per `.claude/skills/zcblog-orchestration/references/comment-cleanup.md`).
- A single commit should do one verifiable thing. For gate-related work, split "scripts and spec" and "baseline artifacts" into two commits for easier individual rollback.
- Do not write untraceable summaries like "Fixed some issues"; nor mix wholesale repo rewrites like `pnpm format` into a single commit.

## 8. PR Requirements

The PR template will ask you item by item; here are the judgment criteria:

- **Single purpose**. A PR should address only one issue. Refactoring + new feature + incidental formatting will be required to be split.
- **Include verification output**. Not "I ran it", but paste the command and the summary line into the PR (e.g., `Tests 221 passed | 4 skipped (225)`, `RESULT PASS`, `All matched files use Prettier code style!`).
- **For appearance changes, include screenshots**: one each for light and dark themes, and state whether baselines were regenerated.
- **For token changes, explain the ratchet impact**: `gates:surfaces`'s baselines are decrease-only; adding a new color usage requires explaining why existing semantic tokens cannot be reused.
- **Do not mix unrelated changes**. Do not commit `git add -A`: the repo contains many local artifacts like `dist-*` / `.scratch-*` / `playwright-report/`; accidental commits make review impossible.
- **For breaking changes, list a "Migration Method" section** (e.g., changing component props, content contracts, token names) and synchronize the corresponding contract file in `docs/`.

## 9. These PRs will be closed directly

- **Introducing Tailwind**: do not write utility classes, do not write `@apply` / `@theme`, do not add `tailwindcss` dependencies. P8 / A3 / C2, the three gates, scan for these three words; hitting any will result in red.
- **Introducing Svelte or any framework components**: the repo has neither `.svelte` nor `client:*`. Atoms/molecules must remain 0 JS; for interactivity, upgrade to organism and establish spec first per `docs/DESIGN.md` §5.7.
- **Introducing a second design system**: do not globally transplant external project token or utility systems. Learning the mechanism is acceptable; direct code transplant requires retaining the MIT license and updating `NOTICE`.
- **Modifying `docs/DESIGN.md` bypassing the contract**: it is the sole source of truth for design contracts; changes must synchronize `tokens.json` (if involving tokens) and pass `pnpm gates:tokens`. Modifying only documentation or JSON will be flagged red by the gate.
- **Modifying the release section of `.github/workflows/deploy.yml`**: `Deploy to Cloudflare Pages (production)` and subsequent steps involve production credentials and IndexNow submissions; only maintainers may modify these.
- **Committing `src/content/article/` or any generated artifacts**: do not manually edit `packages/tokens/tokens.css` (generated by `tokens.json`), `public/icons.svg` (script-generated), or `dist/`.

## 10. Documentation Map (Read before asking)

| What you need to do | Read this |
| --- | --- |
| Understand the repo's positioning and 12 hard constraints | `AGENTS.md` (60-line index) |
| Commit conventions, gate overview, environment commands | `rules/project-rules.md` |
| What each gate check does, and how to fix it if it fails | `rules/ci-gates.md` |
| Modify components / Add components | `rules/component-api.md` + `docs/DESIGN.md` §5 |
| Modify tokens / styles / animations | `docs/DESIGN.md` §3 §6 §7 + `rules/visual-regression.md` |
| Modify content model / frontmatter | `rules/content-contract.md` |
| Determine "Is this a known issue?" | `rules/pitfalls.md` |
| Process flow by task (development / new feature / content operations) | `.agents/skills/` |
| Deployment, release, npm consumption, overlay assembly | `docs/deploy-matrix.md`、`docs/release.md`、`docs/npm-consumer.md`、`docs/overlay-contract.md` |

Governance documentation is within the repository: `docs/DESIGN.md` (the sole source of truth for design contracts), `docs/governance/decision-log.md` (decision log, append-only), and other governance documents under `docs/governance/`.

## 11. License

Code MIT, see `LICENSE`; attribution for third-party assets and ported code is recorded in `NOTICE`. Submitting a PR signifies your agreement to license your contributions under MIT. When modifications include code ported from elsewhere, please state the source and license in the PR description and update `NOTICE`.
