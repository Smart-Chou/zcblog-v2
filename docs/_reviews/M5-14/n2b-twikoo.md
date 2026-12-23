# N-2b · Twikoo comment provider

**Card**: 3rd implementation of comment provider contract (`none` / `waline` → `+twikoo`)
**Date**: 2026-11-20
**Prerequisite**: N-2a (`5ccc8f61`) has implemented `none` / `waline` and routing skeleton

---

## 1. Key conclusion: Twikoo is not blocked by H-12

The PO decision pending for H-12 is "whether to allow third-party CDN scripts". In the last round, I recorded it as
"Both Twikoo and Giscus require this decision", **which is inaccurate**—Twikoo has two integration methods,
with a cost difference of an order of magnitude:

| Integration method | CSP cost | Adopted? |
|---|---|---|
| Official CDN `<script src="https://cdn.jsdelivr.net/npm/twikoo/...">` | Relaxing `script-src` means allowing arbitrary third-party JS + mandatory SRI | ❌ |
| **npm package + `import("twikoo")`** | Scripts are bundled into `'self'` by Vite, `script-src` remains **unchanged**, only adding cloud function domain to `connect-src` | ✅ |

So H-12 only blocks Giscus (it must release `frame-src 'self'`). Twikoo is completed independently in this card.

---

## 2. Change list (14 files)

### Configuration contract

- `src/config/feature.ts`
  - `CommentProvider` plus `"twikoo"`
  - Add `TwikooConfig` (`enable` / `envId` / `lang`), with comments documenting the CSP differences between the two integration methods
  - Add `twikoo` constant, `enable: comments.provider === "twikoo"` — same derivation discipline as `waline.enable`; structurally, "provider=twikoo with waline left on" cannot occur
- `src/config/index.ts` exports `twikoo`
- `apps/demo/src/config/feature.ts` syncs `CommentProvider` / `TwikooConfig` / `twikoo` (O7 requires the demo site to export all symbols the theme actually imports; N-2a already hit this pitfall)

### Component

- **`src/components/UI/TwikooComment.astro`** (new, ~250 lines)
  SSR shell is isomorphic to `WalineComment.astro`: `#comment-wrapper` → `#twikoo-toggle` → drawer (`.comment-drawer`, reusing `~/scripts/comment-drawer`). Three forms (desktop inline / mobile drawer / unconfigured placeholder) share one DOM.
- **`src/components/UI/Comments.astro`** (new, routing shell)
  Renders the matching implementation based on `comments.provider`. **Why it's needed**: all four call sites originally wrote `waline.enable && <WalineComment>`; converting each to a three-branch conditional risks fixing one and missing three. A routing component centralizes the mapping in one place, so call sites only write `<Comments locale>`.

### Call sites consolidated (4)

`MarkdownLayout.astro` / `FriendsContent.astro` / `TalksContent.astro` / `DonateContent.astro`：
`waline.enable && <WalineComment>` → `<Comments>`

`MarkdownLayout` keeps the `frontmatter.waline` check — that is the **article-level switch** (content-layer intent, `z.boolean().default(true)`), separate from "which provider to use".

### CSP

`ContentSecurityPolicy.astro`: `extraOrigins` adds `twikoo.enable && twikoo.envId ? twikoo.envId : null`.
When `envId` is empty it is filtered out by the existing `.filter(Boolean)`; an undeployed cloud function produces no empty string.
**No changes to `script-src`.**

### Build

- `scripts/copy-vendor-css.mjs` (new): copies `twikoo/dist/twikoo.css` to `public/assets/vendor/` at build time
- `package.json`: `build` / `build:ci` insert this script after `normalize:content`
- `.gitignore` excludes `public/assets/vendor/`

### Testing

`e2e/comments-provider.spec.ts`: `renderedProvider()` expanded from two states to three, new twikoo cases added, contract self-consistency entries cover all three providers.

### Gate denominator

`scripts/gates/verify-component-inventory.mjs`: `FROZEN_COUNTS`'s `ui 24 → 26`, `total 51 → 53`, with I3 hard-coded values synced. Comments state which two components were added and why they are "runtime assembly shells" rather than visual components.
`docs/component-inventory.json` regenerated from `--update`.

---

## 3. Measured

### Size (the most critical item)

`twikoo.min.js` = **359,395 B / gzip 121,324 B**, while article JS gate is only **40 KB**.

| Metrics | Before change | After change |
|---|---|---|
| article JS p95 | 32.6 KB | **32.5 KB** |
| Pages over budget | 0 | **0** |

The 361 KB chunk is completely excluded from first screen — `perf-budget.py`'s `_static_imports()` only counts static imports (original comment: '`import("./x.js")` is lazy-loaded, not counted in first screen'), Twikoo uses dynamic `import()`.

### e2e for three providers (mutually exclusive, each requires separate build)

| Artifacts | Results | Executed test cases |
|---|---|---|
| `twikoo` | 2 passed / 2 skipped | Twikoo lazy-load + contract self-consistency |
| `waline` | 2 passed / 2 skipped | Waline lazy-load + contract self-consistency |
| `none` | 2 passed / 2 skipped | Zero requests zero DOM + contract self-consistency |

All three runs use the same source code, via `PUBLIC_COMMENTS_PROVIDER` build-time folding.

### Artifact verification

```
id="twikoo"     : 1
id="waline": 0 ← Correct path, no mis-render
script-src: Byte-identical to pre-change (not relaxed)
connect-src: envId empty → no extra domains (filter(Boolean) effective)
dist/assets/vendor/twikoo.css: 24,472 B in place
```

### Gate

```
gates:all   RESULT PASS   classified=1777  unclassified=0
            I3 26 UI items 100% registered
            O1/O7 PASS   · apps/demo files=10 configs=4
tsc --noEmit  0
vitest / perf / icons all green
```

---

## 4. Detour (build failure)

First Twikoo artifact build fails directly:

```
[rolldown:vite-resolve] plugin threw an error
"./dist/twikoo.css" is not exported under the conditions [...] from package twikoo
```

Root cause: `twikoo`'s `package.json` only has `"exports": { ".": "./dist/twikoo.min.js" }`,
**No exported CSS subpath**, so `import css from "twikoo/dist/twikoo.css?url"` cannot resolve it.

Three candidate solutions and trade-offs:

1. **Switch to loading CSS from CDN** — requires relaxing `style-src`, violating H-12's 'no relaxation' principle. ❌
2. **Commit 36 KB CSS to repo** — would drift from dependency version (upgrade Twikoo forget re-copy → styles silently become stale). ❌
3. **Copy to `public/assets/vendor/` at build time (adopted)** — same-origin self-hosted, `style-src 'self'` already covered, artifact into `.gitignore` never drifts. ✅

---

## 5. Remaining

- **`envId` is currently empty**: Twikoo cloud function not yet deployed. Component renders 'unconfigured' placeholder text, makes no requests (`doInitTwikoo` returns early at `!twikoo.envId`). After deploying cloud function, just fill `feature.ts → twikoo.envId` and switch `PUBLIC_COMMENTS_PROVIDER=twikoo`.
- **Production still `waline`**: this card only covers implementation and acceptance, default provider not switched. Switch is a separate, user-confirmed release action.
- **`renderedProvider` returns `unknown` when both toggles on**: that signals broken router component, contract self-consistency test will fail.
- **`giscus` still not implemented**: awaiting H-12 decision (requires loosening `frame-src 'self'`, the only change this round that truly weakens isolation boundary).
