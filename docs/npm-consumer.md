# Only consumes Dogeared npm packages (tokens / ui / og-image)

This article is the integration and upgrade guide for consumers who **do not fork the theme repo**. Full theme site assembly (pages, content,
config overlay) still follows `docs/upgrade.md`'s `theme-sync` / `create-site` pipeline; here we only cover three
packages published to npm.

> Current version (verified 2026-11-07): `@marxchou/dogeared-tokens@2.1.2`,
> `@marxchou/dogeared-og-image@2.1.2`（registry `latest`）。
> `@marxchou/dogeared-ui@2.1.2` metadata published ready per M5-8 / D-0139 (`private: false`,
> `publishConfig.access=public`), but **availability on the registry is subject to query** — first release requires PO approval
> and new-package onboarding sequence constraints (see `docs/release.md` §13):
>
> **Version per registry**, version numbers here are just writing-time snapshots:
>
> ```bash
> npm view @marxchou/dogeared-tokens version
> npm view @marxchou/dogeared-og-image version
> npm view @marxchou/dogeared-ui version # 404 = ui first release not yet executed
> ```

| Version            | state       | Description                                                                 |
| --------------- | ---------- | -------------------------------------------------------------------- |
| `2.1.2`         | `latest`   | M5-4 publishes via GitHub OIDC with SLSA provenance; current recommended starting point          |
| `2.1.1`         | Available       | README-only patch, runtime same as `2.1.0`                              |
| `2.1.0`         | Available       | First release version                                                             |
| `2.1.3+` / `2.2.x` | Unpublished  | Steps to upgrade to next minor see §5; this round validated same path with local 2.2.0 prerelease package  |

> `2.1.2` is the **first release version** for `ui` (tokens / og-image's `2.1.2` predates it). Three packages same version, but not necessarily
> enter registry simultaneously — judging whether a package version can be installed, always use `npm view <pkg>@<version> version`.

> Early-release `0.0.0-stage` placeholders deleted 2026-11-06 (D-0135); registry now only has
> `2.1.0 / 2.1.1 / 2.1.2` three versions; `versions` list can be directly `npm view <pkg> versions` cross-checked.

## 1. Minimal Astro consumer

Verified (2026-11-06, npm 10.9.4 / 11.16.0, Node 22.22.0 / 24.13.0, macOS and Linux two each): empty dir install + `astro build` success, details §7.

```bash
mkdir dogeared-consumer && cd dogeared-consumer
npm init -y
npm i astro@^7.3.6 @marxchou/dogeared-tokens@2.1.2 @marxchou/dogeared-og-image@2.1.2
```

`og-image` peer dependency is `astro@^7.3.6` (`peerDependenciesMeta.optional = true`), using Astro 5
will error `ERESOLVE` at `npm install` stage; this is not a broken package, it's a peer constraint.

`package.json` recommends at least:

```json
{
    "type": "module",
    "scripts": { "build": "astro build" },
    "dependencies": {
        "astro": "^7.3.6",
        "@marxchou/dogeared-tokens": "2.1.2",
        "@marxchou/dogeared-og-image": "2.1.2"
    }
}
```

`astro.config.mjs` works with minimal config:

```js
import { defineConfig } from "astro/config";
export default defineConfig({});
```

## 2. Consume tokens (CSS)

Import in order in global styles or pages. `variables.css` is the manual primitive layer, `tokens.css` is the generated
semantic layer; order must not be reversed:

```astro
---
import "@marxchou/dogeared-tokens/variables.css";
import "@marxchou/dogeared-tokens/tokens.css";
---
```

Verified built CSS can read `--color-bg`, `--color-accent`, `--color-bg-raised` variables;
`tokens.css` also includes `:root` and `[data-theme="dark"]` blocks.

No JS entry needed; read raw values by path when needed:

```js
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const tokens = JSON.parse(
    await readFile(require.resolve("@marxchou/dogeared-tokens/tokens.json"), "utf8"),
);
```

## 3. Consume og-image (Astro API route)

```ts
// src/pages/og/[...og].png.ts
import { createOgImageRoute } from "@marxchou/dogeared-og-image";

const posts = [
    {
        id: "hello",
        title: "Hello Dogeared",
        tags: ["demo"],
        pubDate: new Date("2026-11-06"),
        description: "A minimal OG image",
    },
];

export const getStaticPaths = () => posts.map((post) => ({ params: { og: post.id } }));

export const GET = createOgImageRoute({
    posts: posts.map((p) => ({
        slug: p.id,
        title: p.title,
        tags: p.tags,
        pubDate: p.pubDate,
        description: p.description,
    })),
    site: {
        title: "My Site",
        author: "Me",
        url: "https://example.com",
        description: "A site using Dogeared",
    },
    theme: {
        background: "#FDF9F2",
        foreground: "#121316",
        accent: "#C84B31",
    },
});
```

Note route param name is `og` (factory reads `context.params.og`), file must be placed in
`/og/[...og].png.ts`; `getStaticPaths()` provided by site itself, slug must align with `options.posts[].slug`.

`fonts` accepts WOFF http(s) URL or local path; if omitted, uses built-in Noto Sans SC CDN font,
offline build please pass local font (package will error explicitly, won't silently render fontless image). Actual PNG generation
requires satori + sharp, first run slightly slower.

## 3.5 Consume ui (Badge / Button)

`@marxchou/dogeared-ui` only ships two zero-dep primitives: `Badge` (status/label pill) and `Button` (link that looks like a
button). First release scope is just these two, no other components.

```bash
npm i @marxchou/dogeared-ui@2.1.2      # When version not on registry, don't install yet (see top npm view self-check)
```

```astro
---
import "@marxchou/dogeared-tokens/variables.css";
import "@marxchou/dogeared-tokens/tokens.css";
import { Badge, Button } from "@marxchou/dogeared-ui";
---

<Badge variant="tip" size="sm">New</Badge>
<Badge variant="danger">Breaking</Badge>
<Button href="/archives/" variant="secondary">Archive</Button>
```

Subpath exports can also be imported individually (not via barrel):

```astro
import Badge from "@marxchou/dogeared-ui/Badge.astro";
import Button from "@marxchou/dogeared-ui/Button.astro";
```

A few constraints you must know:

- **Only usable in Astro/Vite**. Package API is `.astro` components; Astro compiler turns them into render
  functions at build time; bare Node `import` fails due to `.astro` extension (`dist/index.js` is pure ESM but each re-export target
  is `.astro`). Not a bad package, package README Requirements section states this.
- **All visual values from CSS variables**: `--radius-full`, `--text-sm`, `--color-accent`,
  `--color-on-accent`, `--duration-slow`, `--ease-out`, etc. Load `@marxchou/dogeared-tokens` first
  (recommended), or define same-named variables yourself. Package **does not depend on** tokens, so it won't lock versions for you.
- `astro` is an **optional peer** (`^7.3.6`); the component doesn't import the Astro runtime, Astro acts as a compiler only.
  This range aligns with the theme's own `dependencies.astro` (`packages/ui/test/smoke.test.mjs`
  asserting equality).

## 4. Verification

```bash
npm run build
```

Actual output: `dist/index.html`, `dist/_astro/*.css`, and `dist/og/hello.png`
(**1200×630 RGBA PNG**); single-page + one OG image builds in ~0.9s (first run with dependency warm-up is slower by an order of magnitude). Route files must be
`src/pages/og/[...og].png.ts`, with the `params.og` of `getStaticPaths()` matching the post slug.

## 5. Upgrade: 2.1.x → next minor (2.2.x)

### 5.1 Confirm changes in this version

```bash
npm view @marxchou/dogeared-tokens versions --json      # Available versions
npm view @marxchou/dogeared-tokens@2.2.0 dist.integrity # Target version available in registry
```

Semantic commitment: no breaking changes within `minor`, breaking changes released only with `minor` and documented in `CHANGELOG`
`Breaking` section. Three packages **lockstep versioned** (`tokens` / `ui` / `og-image` always same version), upgraded together.

> Running the second command now gives `E404`—`2.2.0` not yet released. This isn't a command error: it's exactly 'target version does not exist,
> Don't change the `package.json` criteria yet.

### 5.2 Upgrade steps (npm)

```bash
# 0) Keep a rollback path: record versions + backup manifest
npm ls @marxchou/dogeared-tokens @marxchou/dogeared-og-image --depth=0
cp package.json package.json.bak-upgrade
cp package-lock.json package-lock.json.bak-upgrade

# 1) Upgrade to target minor (both packages together, explicit version numbers)
npm install @marxchou/dogeared-tokens@2.2.0 @marxchou/dogeared-og-image@2.2.0

# 2) Rebuild
npm run build
```

- pnpm：`pnpm add @marxchou/dogeared-tokens@2.2.0 @marxchou/dogeared-og-image@2.2.0`
- Yarn：`yarn add @marxchou/dogeared-tokens@2.2.0 @marxchou/dogeared-og-image@2.2.0`

**An upgrade you can do today**: `2.2.0` not yet released, so now replace the version number in step 1 above with `2.1.2`
(starting from `2.1.1`), commands and acceptance steps identical—this path has been run for real on 4 cells this round (§7).

**Beware caret ranges**: if `package.json` specifies `"^2.1.2"`, `npm update` will automatically pick up
`2.2.0` (minor within caret range), so upgrade happens without explicit action. To make 'upgrade decided by human'
write exact versions (all examples here are exact); to 'follow latest' write caret, and pin in CI
`package-lock.json`。

### 5.3 Post-upgrade acceptance (all three must pass to succeed)

```bash
test -f dist/index.html && echo "html OK"
grep -rl -- "--color-accent" dist | head -1               # tokens actually made it into the artifact (inline or separate CSS both count)
file dist/og/hello.png                                   # Expected: PNG image data, 1200 x 630
```

`file` output must contain `1200 x 630`. Astro inlines small CSS into HTML by default, so use
`grep -rl` (full `dist/` scan), don't just watch `dist/_astro/*.css`. If your site uses
`@marxchou/dogeared-tokens`'s `tokens.json` for other purposes (design docs, generators), run your own reader script again after upgrade.
your own reader script.

### 5.4 How to read peer warnings and common errors

| Phenomenon                                                                  | Meaning / Handling                                                                 |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `npm warn allow-scripts … fsevents …`                                 | npm 11.16+ new prompt for optional dependency install scripts, unrelated to these two packages; common on macOS, can ignore     |
| `ERESOLVE … peer astro@"^7.3.6"`                                      | Site's astro version not in peer range; first `npm ls astro`, then decide whether to upgrade astro or keep old packages |
| No peer warnings at all                                                    | Normal: `tokens` has no peer deps, `og-image`'s astro peer is optional                |
| `Cannot find module "@marxchou/dogeared-og-image"` appears only during build time      | Incorrect route file path/export name (should be `/og/[...og].png.ts` + `createOgImageRoute`)  |

### 5.5 Validate this path to what extent

| section             | Version source                                   | Results |
| -------------- | ------------------------------------------ | ---- |
| `2.1.1 → 2.1.2` | registry (actual published version, with provenance)      | 4 grids all PASS (macOS/Linux × Node 22/24), data §7 |
| `2.1.2 → 2.2.0` | **Local packaging**: repo source files, change only `version` to `2.2.0`, `npm pack` produces tarball | All 4 checks PASS, using the §5.2 command set |

`2.2.0` not yet published, so version numbers here are "preview" not "live"; after actual release, commands remain unchanged,
only replace tarball with registry version.

## 6. Rollback

Choose from three methods based on scenario, no registry write operations needed (consumers can't unpublish / deprecate).

### 6.1 Pin rollback (fastest, recommended first attempt)

```bash
npm install @marxchou/dogeared-tokens@2.1.2 @marxchou/dogeared-og-image@2.1.2
npm run build
```

Use case: Roll back only these two packages, leave other dependencies unchanged.

### 6.2 Lockfile rollback (most thorough)

```bash
cp package.json.bak-upgrade package.json
cp package-lock.json.bak-upgrade package-lock.json
npm ci
npm run build
```

Applicable: upgrade also changed entire dep tree (`npm install` does dedupe / hoist), need precise return to pre-upgrade graph.
`npm ci` reinstalls per lockfile, more predictable than `npm install`.

### 6.3 git rollback (upgrade committed)

```bash
git revert <upgrade-commit>
npm ci && npm run build
```

### 6.4 Must re-verify after rollback

Rollback isn't "reinstall and done" — run §5.3's three checks again. Rollback only affects your own dep tree; registry
versions, dist-tags, provenance do not change because a consumer rolled back.

## 7. Consumer matrix (tested 2026-11-06)

Each cell follows the same lifecycle: **initial install `2.1.1` → upgrade to `2.1.2` → upgrade to 2.2.0 preview package → pin rollback `2.1.2`
→ lockfile rollback `2.1.2`**, each step followed by one `astro build` and artifact assertions (HTML + `--color-accent`
+ 1200×630 PNG）。

| Cell            | Node    | npm    | OS                    | Fresh-install `2.1.1` (s) | Upgrade `2.1.2` (s) | minor dry-run (s) | pin rollback (s) | lockfile rollback (s) | peer warnings | Other npm warnings | Results |
| --------------- | ------- | ------ | --------------------- | ---------------: | ---------------: | -------------: | -----------: | ----------------: | --------: | ------------: | ---- |
| `node22-darwin` | 22.22.0 | 10.9.4 | darwin 24.6.0         |             14.6 |              2.0 |            1.4 |          1.7 |               6.8 |         0 |             0 | PASS |
| `node24-darwin` | 24.13.0 | 11.16.0 | darwin 24.6.0        |             37.3 |              2.2 |            2.3 |          1.3 |               5.9 |         0 |            16 | PASS |
| `node22-linux`  | 22.23.4 | 10.9.9 | linux 6.12.107+deb13  |             86.4 |             20.2 |            0.8 |          0.7 |               3.8 |         0 |             0 | PASS |
| `node24-linux`  | 24.22.2 | 11.19.1 | linux 6.12.107+deb13 |            131.4 |              1.7 |            0.7 |          0.6 |               3.5 |         0 |             0 | PASS |

Reading notes:

- **Fresh install** is empty dir + full deps (astro, satori, sharp, etc.), includes registry pulls; **upgrade**
  only re-resolves two small pkgs, so it's seconds. Linux two cells run in overseas VPS docker, network vs macOS local
  slower by an order of magnitude (86s / 131s), this is network diff, not pkg issue.
- **peer warnings 0** is real result: `tokens` has no peers, `og-image`'s astro peer is optional and satisfied.
- **Other npm warnings 16** are all npm 11.16's `allow-scripts` hints (`fsevents`, macOS optional dep),
  unrelated to the two pkgs; Node 22's npm 10.9.x doesn't have this feature yet, so 0.
- Versions are **actual node/npm versions** in each cell (linux uses current `node:XX-bookworm-slim` image, so
  patch number higher than local nvm).

### 7.1 self-repro

Two scripts in repo, both read-only registry, publish nothing:

```bash
# Single cell: from 2.1.1 all the way to rollback (--next-* not given = only run registry segment)
node scripts/release/consumer-probe.mjs --cell=node22-darwin \
  --next-tokens=/tmp/fx/marxchou-dogeared-tokens-2.2.0.tgz \
  --next-og=/tmp/fx/marxchou-dogeared-og-image-2.2.0.tgz \
  --out=/tmp/matrix/node22-darwin.json

# Full matrix: local Node 22/24 + optional docker for linux cells, aggregate into table
node scripts/release/prepare-next-minor-fixture.mjs --version=2.2.0 --out=/tmp/fx
node scripts/release/verify-consumer-matrix.mjs --out=/tmp/matrix.json
node scripts/release/verify-consumer-matrix.mjs --docker=true --majors=22,24 --out=/tmp/matrix-linux.json
```

`--docker=true` needs local docker daemon; if absent use remote Linux to run same `consumer-probe.mjs`,
then use `--include=/path/to/cell.json --skip-local=true` to merge.

## 8. Known Limitations

- `npm audit` will report **3 moderate**: satori pins `fflate@0.7.3` (GHSA-px8p-9vwx-vf98).
  Consumers can handle via `packages/og-image/README.md`'s npm / pnpm / Yarn scoped override recipe;
  Upstream issue draft at `docs/_reviews/M4-9/upstream-satori-fflate-issue.md`, not filing now.
- This page only verifies pkg integration, not Dogeared pages/components/content schema; full theme consumption go
  `docs/upgrade.md`, and note whether `@marxchou/dogeared-ui` is on registry per
  `npm view @marxchou/dogeared-ui version` (M5-8 origin data ready, but first release needs PO approval).
- `2.2.x` has no registry version yet: §5 minor upgrade path verified by local dry-run pkgs (§5.5), after release swap §5.1
  's `npm view ...@2.2.0` to real query and rerun once.
- Whether prod site switches is unrelated to npm consumption; `marxchou.com` stays old (D-0125). Demo site
  <https://demo.zcblog-v2.pages.dev> uses pkg content **byte-for-byte identical** to `2.1.2` tarball in repo
  (see `docs/_reviews/M5-6/report.md` hash diff), not a separate codebase.
