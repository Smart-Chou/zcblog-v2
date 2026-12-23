# M4-5 reproduction fixture

This is the **minimal Astro project** used for third-party installation acceptance (`docs/_reviews/M4-5/report.md`), copied verbatim from 
`~/.hermes/profiles/blog-qa/cache/scratch/m4-5/consumer-run1/`. Not part of this repository; not read by the site build.

## Reproduce

```bash
# 1. Pack (at this repo's HEAD)
for p in tokens ui og-image; do ( cd packages/$p && npm pack --pack-destination /tmp/dogeared-pack ); done

# 2. Start a project in an empty directory
mkdir -p /tmp/m45-consumer && cd /tmp/m45-consumer && npm init -y
cp -R <本夹具>/src <本夹具>/astro.config.mjs .

# 3. Install dependencies (replace the file: path in package.json with the actual tgz path from the previous step)
npm install astro@^7.3.6 /tmp/dogeared-pack/*.tgz
# "type" in package.json must be "module"

# 4. Build + bare Node entry probe
npm run build            # dist/index.html + dist/_astro/*.css + dist/og/hello.png
node probe-resolve.mjs
```

`file:../../…/tmp/dogeared-pack/*.tgz` in `package.json` is how the npm tarball install is recorded,
It becomes invalid after changing directories; reinstall per step 3 above.
