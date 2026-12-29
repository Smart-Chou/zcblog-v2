# AGENTS.md

For AI coding tools working in this repo. Human contributors start from [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`README.md`](README.md).

## Required reading

- [`rules/project-rules.md`](rules/project-rules.md): tech stack, layering, commit conventions and commands.
- [`docs/DESIGN.md`](docs/DESIGN.md): design contract and token system.
- [`rules/component-api.md`](rules/component-api.md): component props and API.
- [`rules/content-contract.md`](rules/content-contract.md): content model and frontmatter.
- [`docs/overlay-contract.md`](docs/overlay-contract.md): T / O / X boundaries.
- [`docs/package-boundary.md`](docs/package-boundary.md): subpackage boundaries.
- [`rules/ci-gates.md`](rules/ci-gates.md): gate criteria and failure meanings.

## Must Comply

- Tech stack is Astro 7, vanilla CSS, and pnpm; no Tailwind or Svelte.
- Colors use semantic tokens only; sizes use `--space-*`, `--text-*`, `--radius-*`, `--shadow-*`.
- Component layering is one-way: atom must not import molecule, organism, or page; components must not import `layouts/`; L1–L3 must not import `~/config`, `~/data`, `~/content`.
- Atom and molecule keep 0 JS.
- User-visible copy goes into `src/data/i18n/*.json`.
- When modifying design contract or tokens, sync `packages/tokens/tokens.json` and run `pnpm gates:tokens`.
- After adding files, run `git add` first, then run `pnpm gates:all`.
- Before commit, clean up unnecessary comments (keep only code-adjacent Why, tool directives, and test anchors; drop governance/card/decision metadata); commit message in English.
- Before commit run `pnpm lint`, `pnpm type-check`, `pnpm test:unit`, `pnpm gates:all`; after source changes run `pnpm build:ci` and `node scripts/verify-build.mjs`.
- Visual baselines generated per platform; public repo does not distribute `e2e/__screenshots__/`; see `rules/visual-regression.md` for details.
