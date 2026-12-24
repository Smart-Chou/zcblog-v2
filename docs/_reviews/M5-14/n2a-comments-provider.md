# N-2a · Comment provider contract (`none` / `waline`)

- **Date**: 2026-11-18
- **Card**: M5-9 candidate N-2 minimum verifiable slice
- **Conclusion**: **PASS** (original card 4 person-days 1/4 delivered; `twikoo` / `giscus` deferred per CSP iron law, see H-12)

## 1. Why split

M5-9 `options.md`'s N-2 original text is **4 person-days**, scope includes three provider adapter components,
CSP `script-src` / `connect-src` generated per provider, empty/error states, no-JS fallback.
Per **D-0149** (one card = one component family + one e2e, source files ≤4, net new lines ≤300),
This must be split.

Split not by "average 4 ways", but by **whether external dependencies exist**:

| Slice | Content | Prerequisites | state |
|---|---|---|---|
| **N-2a** (this card) | provider contract + `none` / `waline` | none | **Done** |
| N-2b | `twikoo` | Only needs `connect-src` plus user's own domain | Can start |
| N-2c | `giscus` | **Requires PO approval to open `frame-src`** + GitHub OAuth prerequisite | **Deferred (H-12)** |
| N-2d | Empty state / error state / no-JS fallback | All three providers present | Not started |

N-2b / N-2c cannot be completed incidentally because `ContentSecurityPolicy.astro:29` states
"New origin must go through separate PO approval, prohibit `*` and broad `https:`". CSP is a security concern,
I cannot self-approve.

## 2. What changed (3 source files + 1 spec)

### `src/config/feature.ts`

Add two types and one constant:

```ts
export type CommentProvider = "none" | "waline";

export interface CommentsConfig {
    provider: CommentProvider;
}

export const comments: CommentsConfig = {
    provider: (import.meta.env.PUBLIC_COMMENTS_PROVIDER as CommentProvider) || "waline",
};

export const waline: WalineConfig = {
    enable: comments.provider === "waline",   // ← derived from provider
    ...
};
```

**Why provider not in `WalineConfig`**: three providers have completely different config shapes
(Waline/Twikoo needs `serverUrl`, Giscus needs `repo` + `category`), putting it in would make
`provider=giscus` makes `serverUrl` an unsolvable required field. provider is **routing**, 
Specific config stays in their own blocks.

**Why `waline.enable` changed to derived**: existing code reads it in 4 places
（`MarkdownLayout:253`、`FriendsContent:378`、`TalksContent:227`、`DonateContent:413`），
Changing to read provider directly adds a dereference at each place. After derivation
Self-contradictory configs like `provider=none` but forgetting to disable `waline.enable` become **structurally impossible**.

**Why accept `PUBLIC_COMMENTS_PROVIDER`**: continue `PUBLIC_DONATE_STATE` /
`PUBLIC_TALKS_STATE` existing convention. Without it cannot produce `provider=none` artifact,
Thus cannot verify `zero requests` — only test the enabled side.

### `src/config/index.ts`
Add `comments` to feature re-export.

### `apps/demo/src/config/feature.ts`

Gate O7 caught:

```
- apps/demo: missing export for src/config/feature.ts (CommentProvider, CommentsConfig, comments)
  (the theme still imports them)
```

`apps/demo` is the overlay copy the theme passes to consumers, intentionally preserving differences
(`donate.enable: false`, `ga: false`). Add same types, but **`provider` hard-coded to `"none"`**, 
Consistent with `demo site all external services off`; not using env because `apps/demo` tsconfig lacks
`vite/client` type (LSP immediately reports `Property 'env' does not exist on type 'ImportMeta'`).

### `e2e/comments-provider.spec.ts` (new, 3 test cases)

- `provider=none`: zero comment requests, zero comment DOM
- `provider=waline`: button present, collapsed state does not load runtime (N-7 lazy load must not break)
- Contract self-consistent: DOM matches provider (both artifacts execute)

## 3. Measured data

### `provider=none` artifact

```bash
$ PUBLIC_COMMENTS_PROVIDER=none SITE_URL=https://zcblog-v2.pages.dev pnpm run build:ci
$ grep -c 'comment-wrapper' dist/article/bitwarden/index.html
0                          # ← No DOM generated at build time, stronger than runtime hiding

$ playwright test e2e/comments-provider.spec.ts
2 passed · 1 skipped (6.2s)
```

### Default (waline) artifact

```bash
$ SITE_URL=https://zcblog-v2.pages.dev pnpm run build:ci
$ grep -c 'comment-wrapper' dist/article/bitwarden/index.html
1

$ playwright test e2e/comments-provider.spec.ts
2 passed · 1 skipped (7.0s)
```

2 passed / 1 skipped each half — **mutually exclusive** (one artifact can only be one provider),
Rule 3 "contract self-consistency" executes under both artifacts.

### Gate / Budget

| Item | Results |
|---|---|
| `tsc --noEmit` | 0 |
| `prettier --check .` | All green |
| `gates:all` | 18/18 · 10/10 · 14/14 · O7 PASS · `unclassified=0` |
| `vitest` | **182 passed / 4 skipped** |
| `perf-budget` | `pages=766 over=0`; article JS p95 **31.1KB** (gate 40, N-7 is 31.0, this card +0.1 = new provider constant) |

`O7` first run was **FAIL** (missing export in `apps/demo`), changed to PASS after fixing. This gate is valuable:
It specifically catches "theme added an export but the demo site overlay did not follow."

## 4. Lessons Learned

### 4.1 Interceptor misidentified "view count" as "comment section loaded"

The first waline test case failed because:

```
Folded state should not load Waline runtime (https://waline.marxchou.com/api/article?lang=en-US)
```

This is not the comment section. `@waline/client/pageview` is calculating **article view count** (the "Read N" at the top),
which is initialized by `src/scripts/pageview.ts` and is independent of the comment toggle. My `isCommentTraffic`
only excluded strings containing `pageview`, missing the actual `/api/article` interface.

`pages-comments.spec.ts:39` already excludes it; just copy it. The real target to watch is `/api/comment`.

**Lesson**: When asserting "zero requests," the exclusion list must use **actual interfaces**, not guessed module names.

### 4.2 The design "assertion fails if the wrong artifact is run" was incorrect

Initially, both test cases asserted "current artifact must be X." Testing proved one would always fail — 
because **a single source tree can only produce one provider per build**. This is equivalent to requiring
`pnpm build` to produce two different HTML files simultaneously.

Changed to `test.skip(provider !== expected)`, resulting in 2 passed / 1 skipped for each half.
The trade-off is "single run only covers half," so Rule 3 "contract self-consistency" must execute for both artifacts,
and acceptance requires **listing the counts for both runs** (this §3 report does exactly this).

### 4.3 I once wrote in the comments "covered by CI" — that was false

After writing, I verified that **only 6 out of 51 e2e specs enter CI**:

```
design-atoms.visual / design-atoms.a11y / design-atom-docs.a11y
pages.visual / pages-states.visual / pages-radio(.visual)
export-audit
```

`pages-comments` / `pages-article` / `lazy-load-n7` / This spec is **not in CI**.
Updated to factual description and registered **H-13**. This debt also implies N-7's `lazy-load-n7.spec.ts`
Currently local execution path only.

## 5. Deferred items

- **`twikoo` / `giscus`**: See H-12. Opening Giscus's `frame-src` from `'self'` is the only
  change that truly weakens isolation; requires PO signature.
- **Empty state / Error state / No JS fallback** (original card requirement): Only meaningful after all three providers are present,
  Return N-2d.
- **CSP untouched**: This card does not touch `ContentSecurityPolicy.astro`.
- **`pages-comments.spec.ts` (503 lines, M7-2a) not run**: It depends on a real waline server,
  requiring external network; this card does not change drawer behavior (`WalineComment.astro` unchanged), zero risk.
