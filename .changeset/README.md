# Changesets

Three packages (`@marxchou/dogeared-tokens` / `-ui` / `-og-image`) use [Changesets](https://changesets.dev)
To manage versions, `fixed` in `config.json` locks them into a group: **if any one package is bumped, all three packages are bumped to the same version together**.
(M4-C Decision: 2.x lockstep; independent versions to be discussed later).

## Daily Workflow

```bash
# 1. After modifying package code, describe the semantic change (major / minor / patch)
pnpm changeset                    # Interactive; for pure lockstep groups, just select one package + one bump type
# Or provide directly in non-interactive environments:
npx changeset --patch @marxchou/dogeared-tokens -m "Describe this change"

# 2. Run pre-release checks (version lockstep / pack list / LICENSE-NOTICE / known blockers)
pnpm preflight:release

# 3. Advance version (write package.json, CHANGELOG.md), tag after commit to trigger release workflow
pnpm version-packages
git add -A && git commit -m "chore(release): v2.1.1"
git tag v2.1.1 && git push origin main --tags
```

`pnpm release:packages` = `changeset publish`, **runs only in the release workflow** (running locally requires npm login state,
and will actually write to the registry). To verify release commands locally, use `pnpm release:packages:dry`, see `docs/release.md`.

## Private and Release Gates

Current `"private": true` of the three packages. `privatePackages.version: true` in `config.json` allows changesets to
**still wrap private packages with versions** (otherwise, once lockstep is unlocked, `.changeset` will error),
`privatePackages.tag: false` ensures `changeset publish` **does not release private packages**.

In other words: `changeset publish` in a private state is a silent no-op. To prevent "silent no-op" from being mistaken for "successful release",
`scripts/release/preflight.mjs --mode=publish` will **fail hard** during `private === true`,
the first step of the release workflow's publish job is this. Flipping `private` is a matter for the release card and is not done automatically in this pipeline.

## Known Blockers

Must be cleared before release, otherwise `--mode=publish` will refuse to proceed (see `docs/release.md` § "Pre-release Blockers"):

- `@marxchou/dogeared-og-image` only publishes TS source (`exports["."] → ./src/index.ts`); bare Node consumers cannot import it.
- `@marxchou/dogeared-tokens`'s `exports` has no `"."`; bare imports will `ERR_PACKAGE_PATH_NOT_EXPORTED`.
