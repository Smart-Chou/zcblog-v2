# Project Rules

> This document covers: project positioning, tech stack prohibitions, layered skeleton, commits and formatting, quality gate summary, environments, and commands. **Read before adding new code.**
> Division of labor with `rules/component-api.md` (component interfaces), `rules/ci-gates.md` (20 gates), `rules/visual-regression.md` (visual baseline), `rules/content-contract.md` (frontmatter), and `rules/pitfalls.md` (pitfalls): this document only specifies "what it is / what not to do"; mechanism details are in those five documents.
> Governance source of truth is in-repo: `docs/DESIGN.md` (sole source of truth for design contracts), `docs/governance/decision-log.md` (append-only decision log).

---

## 1. Project Positioning

zcblog-v2 = a publishable Astro blog theme "Dogeared", package name `@marxchou/dogeared-*`. `marxchou.com` is the first customer, not the only customer.

- Three forms share one codebase: **source site** (this repo `pnpm build`), **overlay assembly site** (`scripts/create-site.mjs` + `apps/<site>/`), **npm consumer** (only install `@marxchou/dogeared-tokens` / `og-image`. All three must run when theme source changes. <!-- docs/overlay-contract.md · docs/npm-consumer.md -->
- Current production site = `https://zcblog-v2.pages.dev` (CF Pages production). `marxchou.com` code is frozen at `83747e1` and only updated for articles. <!-- D-0174 · D-0175 -->
- The design language is "dogeared paper + semantic tokens," not a component library assembly: colors, sizes, and animations must all be pulled from tokens; components only consume tokens.

## 2. Tech stack: Astro 7 + native CSS + pnpm, nothing else.

| Allowed | Version Anchors |
|---|---|
| Astro | `astro ^7.5.0`（`package.json`） |
| CSS | Native CSS + CSS custom properties, layered in `src/styles/` |
| Package Management | `pnpm`, `packageManager: pnpm@12.10.1`, and `preinstall` are strictly enforced by `only-allow pnpm` against npm/yarn |
| Language | TypeScript（`pnpm type-check` = `tsc --noEmit`） |

**Tailwind Prohibited**: Do not write utility classes, `@apply`, or `@theme`, and do not introduce `tailwindcss` / `@tailwindcss/vite`. Three gates—P8 (DESIGN §5.6.13-C), A3 (component), and C2 (`src/components/**`)—scan for these terms; any match is a failure. <!-- D-0100 · DESIGN §6.1 N1/N3 -->

**Svelte 5 Prohibited** (not supported at this stage). For interactivity → upgrade to organism and write native JS/TS, following `DESIGN §5.7` specifications. <!-- D-0108 · D-0147 -->

**Second Design System Prohibited**: Do not port entire token or utility systems from external projects; mechanisms may be learned, but direct code porting must retain MIT declarations and update `NOTICE`. <!-- D-0147 -->

**Colors follow one path**: Components/pages only allow semantic tokens (`--color-*`); `--palette-*` is only allowed in `tokens.css` (artifacts). Appearance of `--palette-*` / hex / `rgb()` / `hsl()` in `src/components`, `src/pages`, or other stylesheets is a violation. <!-- DESIGN §3.12.3 G-T4 · §6.1 N1/N2 -->

**No literal sizes**: except `0` / `1px` / `2px` / percentages / `auto`, always use `--space-*` `--text-*` `--radius-*` `--shadow-*`; A7 scans 12 core components from DESIGN §5.6 line by line (10 atoms + 2 molecules; §5.6 has 15 specs total, plus 3 structural pieces PageHero / SectionHead / DataState not in A7 scan scope). <!-- DESIGN §5.6 A7 · §6.1 N3 -->

## 3. Layered structure: five layers, one-way; reverse imports strictly prohibited

```
L0 token src/styles/tokens/tokens.css (generated artifact, do not edit manually)
L1 atom src/components/UI/atom/ consumes tokens + Icons/* only
L2 molecule src/components/UI/molecule/ composes 2+ atoms
L3 organism src/components/UI/organism/ has behavior / cross-component coordination
L4 page src/pages/ · src/layouts/ fetches data, decides information architecture
infra src/components/BaseHead/ non-visual (meta/JSON-LD/CSP), must not render visible UI
```

- **Directory names uppercase `UI/`**. Do not create lowercase `ui/`: macOS case-insensitivity collides with existing directories; Linux CI produces two separate ones. <!-- DESIGN §4.1 -->
- Cross-layer references use aliases (`~/`); relative paths `../../` forbidden; layout is not a component, components must not import `layouts/`. <!-- DESIGN §4.2 D2/D3 -->
- L1–L3 must not import `~/config` `~/data` `~/content` `~/content.config` (data injected via props). <!-- DESIGN §4.2 D4 -->
- Each component must declare its layer in its own docs; layer assignment uses `DESIGN §4.4`'s four questions, not gut feel.

## 4. Content and code separation

- Articles and images source of truth in private repo `Smart-Chou/zcblog-articles`; this repo `src/content/article/` is gitignored build cache, **manual edits overwritten on next deploy**.
- Content repo articles carry v1 loose fields, only convertible to `features[]` by `pnpm normalize:content`; manually writing v2 keys bypasses the contract. <!-- D-0167 · D-0174 addendum -->
- Details see `rules/content-contract.md`.

## 5. Commit Conventions

- **Conventional Commits**: `feat|fix|docs|test|chore|style|perf|ci|refactor(scope): summary`, prefix, scope, and summary all in English; scope uses subsystem names (`gates` / `deploy` / `visual` / `components`). <!-- CONTRIBUTING.md -->
- **Clean up unnecessary comments before commit**: keep only explanations of Why, contract references, tool directives, and test anchors; scope per `.claude/skills/zcblog-orchestration/references/comment-cleanup.md`.
- **One commit does one verifiable thing** (CONTRIBUTING's "single purpose"); gate work must be split so "scripts and spec" and "baseline artifacts" can roll back independently. <!-- D-0173 -->
- Don't `git add -A` bring in temporary artifacts; only add files you actually changed; **confirm with a person before commit**.
- Changes to the article repo's `.yml` must also pass prettier—its workflow is constrained by downstream `prettier --check .`. <!-- D-0175 -->

## 6. Formatting and lint

- The only formatter is **prettier** (`prettier-plugin-astro`, `printWidth: 100`, `.prettierrc.mjs`).
- `pnpm format` = `prettier -w .` (**write**); `pnpm lint` = `prettier --check .` (**read-only**). When checking, always use `pnpm lint`; don't use `-w` as verification.
- No pre-commit hook (don't use husky/lint-staged): `.git/hooks` doesn't enter the repo, multi-clone doesn't sync, only creates "local green, CI red". Format debt is cleared by each card's first gate. <!-- D-0113 -->
- `.prettierignore` ignores `*.md` / `*.mdx` / `src/data/*.json` / `pnpm-lock.yaml`, and **`packages/tokens/tokens.css`** (generated artifact; formatting would make G-T1 byte-for-byte diff forever red).
- Do not manually format `tokens.css` / `dist/**`: the former is generated, the latter is an artifact.

## 7. Quality gate summary table

Minimal set before local commit (all must exit 0 to pass):

| Command | What to check | When to run |
|---|---|---|
| `pnpm lint` | prettier --check | Before every commit |
| `pnpm type-check` | `tsc --noEmit` | Change TS / utility functions |
| `pnpm test:unit` | vitest | Change TS / pure functions |
| `pnpm gates:all` | 12 gate scripts serial | Before every commit (see below) |
| `pnpm build` | normalize → fetch → astro build → minify HTML | Change any source code |
| `pnpm test:e2e` | Playwright (includes `astro preview`, **build first**) | Change page or component |
| `pnpm gates:tokens` / `gates:surfaces` | token contract / P5 ratchet | Change token or component styles |
| `node scripts/verify-build.mjs` | A1/A11/A13 + pagefind | Additional before deploy |
| `python3 scripts/gates/perf-budget.py dist` | A6 performance budget | Additional before deploy |

`pnpm gates:all` contains exactly 12 (order = execution order):
`verify-atoms` → `verify-atom-docs` → `verify-component-inventory` → `verify-doc-drift` → `check-tokens` → `verify-surface-tokens` → `verify-entities` → `verify-package-boundary` → `icons:check` → `verify-icon-sprite` → `verify-overlay` → `verify-waline-entry`。<!-- package.json scripts.gates:all -->

- New theme files must **run `git add` first, then `gates:all`**: `verify-overlay`'s O1 only scans `git ls-files`; untracked new files count as neither categorized nor violations; only after run finishes are `unclassified=1` discovered. <!-- D-0144 -->
- New directories (e.g., `rules/`) must also have a T/O/X rule in `site.manifest.json`, otherwise O1 will fail. <!-- site.manifest.json classes · verify-overlay O1 -->
- **skipped ≠ PASS**: When upstream steps fail, GitHub shows "skipped" instead of red, but the gate actually stalls. When adding steps, don't make them depend on a soft step that might fail. <!-- D-0113 · D-0172 -->
- Per-criterion checks, failure meanings, and fixes see `rules/ci-gates.md`.

## 8. Environment and Commands

- Only pnpm as package manager (`corepack enable` gets locked version). `pnpm install --frozen-lockfile` is the only install method in CI.
- `pnpm dev` starts Astro dev; `pnpm build` is full build (normalizes content first, then runs `fetch:all`; two fetches use `(… || true)` tolerance, normalize stays hard-fail). <!-- D-0174 addendum · D-0178 -->
- `pnpm build:ci` = normalize + astro build + minify HTML, **no fetch**; CI and visual baseline builds use this.
- `pnpm preview` reads `dist/`. Visual gate needs `astro preview`, so build first.
- Node: CI `test`/`contract` jobs use Node 24, `gates`/`deploy`/`perf` use Node 22; don't verify locally with older versions, results won't match CI.
- Local test runbook (pnpm env pins, sandbox `EPERM` workaround, ports, container visual run, a11y smoke, local/cloud split) lives in `rules/ci-gates.md` §7. <!-- D-0298 -->
- macOS built-in BSD grep doesn't support `-P`; `\u` treated as literal; for CJK/Unicode matches use Python regex or `rg`. <!-- D-0178 -->

## 9. Change Boundaries (Card Granularity)

- One card = one route or one component family + one e2e spec; source files ≤ 4, net new lines ≤ 300, touches only one subsystem. <!-- D-0149 -->
- Foundation first: `base.css` / `components.css` / tokens / page shells land first, leaf cards then parallelize.
- Visual changes must pass pixel baseline; new features must not exceed JS/CSS budget; when they conflict, cut feature, not budget. <!-- D-0133 · docs/06-performance-budget.md -->

## 10. Where Governance Docs Live

- Design contract source of truth: `docs/DESIGN.md` (sole source); `check-tokens`'s G-S6 validates parseability, G-T3 compares §3.4 key set with `tokens.json`. Edit contract by editing `docs/DESIGN.md` directly; when tokens involved, sync `tokens.json` and run `pnpm gates:tokens`.
- Decision log: `docs/governance/decision-log.md` (`D-xxxx`, append-only). Before changing rules, search for existing decision numbers.
- **Decision log records settled facts only**: `docs/governance/decision-log.md` records decisions and landed outcomes that will not change; transient state (uncommitted / not pushed / local workspace / branch or PR draft status / `Implemented on dev`) goes to Orca items or status files such as `.claude/state/CURRENT.md`, never into the decision log. Because the log is append-only, a transient status stays wrong once the branch merges. <!-- rules/pitfalls.md §10.1 -->
- Repo docs: `docs/overlay-contract.md` (T/O/X categories), `docs/package-boundary.md` (B1–B4), `docs/component-inventory.json` (P9 denominator), `docs/surface-token-baseline.json` (P5 ratchet baseline).
