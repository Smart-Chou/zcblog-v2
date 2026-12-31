# Contributing

Dogeared is a personal blog theme using Astro 7, vanilla CSS, and design tokens, with 10 UI locale dictionaries and English as the default build locale. Repo includes theme source, three publishable npm sub-packages, overlay assembler, and minimal demo site.

Repo URL: <https://github.com/smart-chou/dogeared>

## Before you start

- New features, design changes, token changes, layering changes, new dependencies: open an issue first, describing the problem, expected behavior, and impact scope.
- Typos, doc fixes, bug fixes with clear repro steps: PR directly.
- Search existing issues for duplicates before filing. Discussions not enabled in this repo.

## Local Development

Requires Node.js 22+ (CI uses Node.js 24) and pnpm 12. Root `package.json` pins pnpm version via `packageManager`.

```bash
git clone https://github.com/smart-chou/dogeared.git
cd dogeared
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

No env vars required for dev and build. External data fetch failures in `pnpm build` are tolerated; use `pnpm build:ci` for deterministic builds.

## Directory entry

| Path | Purpose |
| --- | --- |
| `src/` | Theme source, config, components, pages, styles, and data adapters |
| `packages/` | Three subpackages: `@marxchou/dogeared-tokens`, `@marxchou/dogeared-ui`, `@marxchou/dogeared-og-image` |
| `theme-template/` | Overlay baseline, includes default `src/` and `public/` |
| `apps/demo/` | Minimal demo overlay |
| `scripts/` | Build, assemble, upgrade, gate, and release scripts |
| `rules/` | Hard rules and gate descriptions |
| `docs/` | Design contract, overlay, upgrade, deploy, and release docs |
| `e2e/` | Playwright tests |

## Local verification

| Command | Purpose |
| --- | --- |
| `pnpm lint` | Prettier read-only check |
| `pnpm type-check` | TypeScript check |
| `pnpm test:unit` | Vitest unit tests |
| `pnpm gates:all` | Run always-on gates serially |
| `pnpm build:ci` | Skip external data fetching and run a deterministic build |
| `node scripts/verify-build.mjs` | Validate article output, pagefind index, and global style chain |
| `node scripts/gates/verify-atom-docs.mjs --dist` | Validate component doc page build artifacts |
| `python3 scripts/gates/perf-budget.py dist` | Check page HTML, JS, and CSS budgets |
| `node scripts/create-site.mjs --overlay apps/demo --out /tmp/dogeared-demo --build` | Assemble and build demo overlay |

Run at minimum before commit:

```bash
pnpm lint && pnpm type-check && pnpm test:unit && pnpm gates:all
```

After modifying source code, continue running `pnpm build:ci`, `node scripts/verify-build.mjs`, and `python3 scripts/gates/perf-budget.py dist`.

After adding new files, run `git add` first, then `pnpm gates:all`; `verify-overlay` reads the file list via `git ls-files`. `pnpm format` writes the formatted results, and use `pnpm lint` for verification.

`pnpm test:e2e` and visual regression tests depend on browser, content fixtures, and platform screenshot baseline. Public source does not include baseline screenshots under `e2e/__screenshots__/`; on first visual test run, generate on current platform per [`rules/visual-regression.md`](rules/visual-regression.md).

Public CI consists of three jobs:

- `check`: `pnpm lint`, `pnpm type-check`, `pnpm test:unit`, `pnpm gates:all`.
- `build`: Content contract check, `pnpm build:ci`, `node scripts/verify-build.mjs`, component documentation artifact check, and performance budget.
- `demo`: Assemble and build `apps/demo`, validate Cloudflare Pages deployment artifacts.

## Code Conventions

- Tech stack is Astro 7, native CSS, and pnpm. Do not introduce Tailwind utility classes, `@apply`, `@theme`, or Svelte.
- Use only semantic tokens for colors; `--palette-*` is only allowed in `tokens.css`. Use `--space-*`, `--text-*`, `--radius-*`, and `--shadow-*` for dimensions, except for `0`, `1px`, `2px`, percentages, and `auto`.
- Component layering is unidirectional: atoms must not import molecules, organisms, or pages; components must not import `layouts/`; L1–L3 must not import `~/config`, `~/data`, or `~/content`.
- Keep atoms and molecules at 0 JS. Components requiring interactive logic should be implemented as organisms per `docs/DESIGN.md` specifications.
- User-facing copy goes into `src/data/i18n/*.json`; do not hard-code user-visible text within components.
- Content frontmatter follows [`rules/content-contract.md`](rules/content-contract.md); overlay paths follow [`docs/overlay-contract.md`](docs/overlay-contract.md).
- Do not manually edit generated files: `packages/tokens/tokens.css`, `src/styles/tokens/tokens.css`, `public/icons.svg`, `src/components/Icons/index.ts`, `src/components/Icons/sprite.ts`, `dist/`.
- See [`rules/css-important.md`](rules/css-important.md) for `!important` usage conditions.

## Commits and PRs

Use Conventional Commits for commit messages; prefix, scope, and summary must be in English:

```text
feat|fix|docs|test|chore|style|perf|ci|refactor(scope): summary
```

- Clean up unnecessary comments before committing: keep only code-adjacent 'Why', tool instructions, and test anchors; remove code repetitions, debugging leftovers, commented-out dead code, and governance/card/decision metadata.
- One PR per issue; do not mix in unrelated refactors or full-repo formatting.
- Include verification commands and a summary line at the end of the PR.
- Attach light/dark theme screenshots for visual changes and specify if visual baselines were regenerated.
- List 'Migration Guide' for breaking changes, detailing steps for migrating component props, content contracts, or token names.
- Retain license declarations when porting code from other sources and update [`NOTICE`](NOTICE).

## Documentation Entry Points

| Goal | Documentation |
| --- | --- |
| Project Overview & Quick Start | [`README.md`](README.md) |
| AI Coding Tool Entry | [`AGENTS.md`](AGENTS.md) |
| Tech Stack Constraints, Layering, Commits, and Commands | [`rules/project-rules.md`](rules/project-rules.md) |
| Design Contract and Token System | [`docs/DESIGN.md`](docs/DESIGN.md) |
| Component Props and APIs | [`rules/component-api.md`](rules/component-api.md) |
| Content Model and Frontmatter | [`rules/content-contract.md`](rules/content-contract.md) |
| Overlay T / O / X Boundaries | [`docs/overlay-contract.md`](docs/overlay-contract.md) |
| Theme Upgrade and Rollback | [`docs/upgrade.md`](docs/upgrade.md) |
| Sub-package Boundaries | [`docs/package-boundary.md`](docs/package-boundary.md) |
| Deployment Target Adaptation | [`docs/deploy-matrix.md`](docs/deploy-matrix.md) |
| npm sub-package publish | [`docs/release.md`](docs/release.md) |
| performance budget | [`docs/06-performance-budget.md`](docs/06-performance-budget.md) |
| Gate Criteria and Failure Meanings | [`rules/ci-gates.md`](rules/ci-gates.md) |
| visual baseline | [`rules/visual-regression.md`](rules/visual-regression.md) |
| Accessibility Requirements | [`rules/a11y.md`](rules/a11y.md) |
| Known Issues | [`rules/pitfalls.md`](rules/pitfalls.md) |

## License

Code is licensed under MIT; see [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE). Submitting a PR constitutes agreement to license your contribution under the MIT License.
