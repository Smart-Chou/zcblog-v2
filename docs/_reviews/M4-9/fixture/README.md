# M4-9 consumer fixture (minimal Astro project)

Used for the **Astro prerender** path in 'three image-output paths': only a route shell
`src/pages/og/[...og].png.ts`, mount `createOgImageRoute()` and export `getStaticPaths()`.

- All three paths share the same fixture (3 slugs: `hello` / `cjk-long` / `latin`) and same font,
  Only this way can we separate attribution of 'satori version diff' from 'bundling method diff'.
- The other two paths:
  - Bare Node: task workspace `probe/render.mjs` (no Astro consumer, directly `import` package and call route)
  - esbuild bundle: `probe/bundle-render.mjs` (bundle to `.bundle/bundle.mjs`; `sharp` stays external,
    so bundle must land inside consumer dir, otherwise `sharp` cannot resolve)
- Usage (**do not** run `npm install` in this repo dir, would write node_modules into docs dir):

```bash
WS=/tmp/m49-consumer && mkdir -p $WS && cp -R docs/_reviews/M4-9/fixture/. $WS
cd $WS && npm install astro@^7.3.6 && npm install /path/to/marxchou-dogeared-og-image-2.1.0.tgz
npm run build && shasum -a 256 dist/og/*.png
```

Font: defaults to in-package CDN download cached in `.astro/fonts` (~16.8 MB first run).
For byte-for-byte comparison, switch to explicit local font, see `probe/render.mjs`'s `fonts` param.
