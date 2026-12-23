# S6 Preview Environment Runbook (2026-10-30)

## What it is

Push `zcblog-v2` build artifacts to **Cloudflare Pages** to create a preview site that is **completely independent** of production (GitHub Pages + CF proxy):

- Fixed entry: https://zcblog-v2.pages.dev
- Each deployment has a separate immutable URL: `https://<hash>.zcblog-v2.pages.dev`
- One alias per branch: `https://<branch>.zcblog-v2.pages.dev` (the `/` in the branch name becomes `-`)

The production site (marxchou.com) is **not modified** during this step.

## Why not GitHub Pages?

Private repos do not support Pages (free account, `422 Your current plan does not support GitHub Pages for this repository`).
Enabling it requires making the repo public—not worth making code public just for previews.
Cloudflare Pages supports private repos, provides per-branch domains natively, and local wrangler OAuth is already `pages:write`.

## How to deploy a preview

```bash
cd ~/Documents/WebSiteCode/zcblog-v2
npx astro build                       # Or pnpm build
BRANCH=feature-xxx pnpm preview:deploy
```

`preview:deploy` = `wrangler pages deploy dist --project-name=zcblog-v2 --branch=$BRANCH --commit-dirty=true`。

- When `BRANCH` is not passed, the branch name is `local`, resulting in `local.zcblog-v2.pages.dev`
- `--branch=main` overrides fixed entry `zcblog-v2.pages.dev`.
- First use requires `npx wrangler login` (local setup complete, OAuth scope includes `pages:write`).

## Verified (2026-10-30)

| Item | Results |
|---|---|
| Homepage | `200` / 84,108B |
| `/tags/DOCKER/` | `200` / 76,465B |
| `/rss.xml` | `200` / 85,725B (85 items, matches production) |
| Resource references | Both `/assets/BaseLayout.*.css` and `/assets/logo.*.webp` use root paths (no base prefix issues) |
| Local Lighthouse (via proxy) | home LCP 2.88–3.58s / FCP 1.16–1.25s / CLS 0.005 |

FCP 1.25s is significantly better than the local static service's 2.26s — CDN edge + HTTP/2's real network path is closer to the user than `127.0.0.1:8899`.

## Service Worker: Intentionally omitted from the preview site (2026-10-30)

⚠️ 2026-10-30 Correction: The actual cause of missing styles is in **D-0063** — the `:root` block was inserted before `@import`,
causing 8 style files, including `components.css`, pagefind, and search-global, to be entirely excluded from the build (without build errors).
The following Service Worker handling is **based on incorrect attribution**; it preserves hardening measures (the preview site shouldn't have SW anyway),
but it was not the cause of that failure, as the PWA's `sw.js` was never registered (D-0064).

- The site PWA pre-cached **408 HTML pages** + all hashed resources
- After the preview site redeployed with hash all changed, the registered old SW still returned old HTML from cache, whose referenced CSS no longer exists in the new deployment
- Deleting `sw.js` would make it worse: the browser wouldn't fetch the new SW and would remain stuck in the old cache

Current approach: **Do not load the PWA plugin** during `PREVIEW_BUILD=1`, and implement a **470B self-destruct sw.js** (clears all cache on activate → unregisters itself → reloads all windows). The old SW self-heals on the first visit, and the preview site will no longer install SW thereafter.

```bash
PREVIEW_BUILD=1 npx astro build && npx wrangler pages deploy dist --project-name=zcblog-v2 --branch=main
```

**If styles are still missing**: Hard refresh (`Cmd+Shift+R`), or DevTools → Application → Service Workers → Unregister.
The production site has the same issue (R-26); we must decide whether to pre-cache HTML before traffic migration.

## Known Limitations

- **No DNS changes**: `preview.marxchou.com` was not created, and the CF API DNS write path is currently unavailable (MCP write calls failed at the transport layer three times; BW is in a locked state). Using `*.pages.dev` is sufficient.
- **Cover images still use production CDN**: The cover in the article frontmatter is `https://marxchou.com/cdn-cgi/image/...`'s absolute URL; the preview site also undergoes CF image transformation, with a cold fetch taking ~4s (see R-25).
- **Comments/Analytics**: Waline and umami point to production services; preview site visits will count toward production analytics. Ignore the anomalous volume for those days after testing.
- **CI does not auto-deploy previews**: This repo's `deploy.yml` only keeps `workflow_dispatch`; previews must be manually pushed locally to avoid every push producing a new deployment.
