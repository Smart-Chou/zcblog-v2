# M5-2 · External consumer acceptance (2026-11-06)

## Conclusion

**PASS**. Clean clone from public repo, using a standalone consumer overlay to assemble, install, build, and deploy successfully;
No blocking issues found. Only product gap: root README still describes old site, fixed in this card.

## Environment

| Item | Value |
|---|---|
| Source | `https://github.com/Smart-Chou/zcblog-v2.git` |
| Clone method | `git clone --depth 1` |
| HEAD | `1db5693` |
| Working Directory | `~/.hermes/cache/scratch/m5-2-clean-*/repo` |
| overlay | Copy `apps/demo` outside repo, change to `M5-2 Consumer` / independent domain |
| Preview | <https://m5-2-consumer.zcblog-v2.pages.dev> (CF Pages branch `m5-2-consumer`) |

## Actual commands and results

```text
node scripts/create-site.mjs --overlay ../consumer-site --out .../out --build --install
→ RESULT PASS  html=118 overlay=../consumer-site build=24.5s
  layers=theme:489/baseline:28/shim:13/overlay:9

node scripts/gates/verify-deploy-artifacts.mjs .../out/dist \
  --target cloudflare --expect-site https://m5-2-consumer.zcblog-v2.pages.dev
→ RESULT PASS target=cloudflare site=... stubs=3/3 fails=0
```

Online spot check:

| URL | HTTP | Results |
|---|---:|---|
| `/` | 200 | `<title>… - M5-2 Consumer</title>` |
| `/en/` | 200 | English title OK |
| `/projects/` | 200 | Overlay project data takes effect |
| `/blog/1/` | 200 | List OK |
| `/article/hello-world/` | 200 | Baseline example article OK |
| `/design/` | 200 | Docs site OK |

- canonical：`https://m5-2-consumer.zcblog-v2.pages.dev/`
- With hash CSS: `cache-control: public, max-age=31536000, immutable`
- Artifact identity string `MIFSH|mcc.im|MarxChou`: **0**
- Deploy: `0450acb4.zcblog-v2.pages.dev` → alias `m5-2-consumer.zcblog-v2.pages.dev`

## Findings

1. **Public repo lacks author article content**: Clean clone of `src/content/article` does not exist, build uses
   `theme-template`'s `hello-world` / `getting-started` examples; did not bring author articles to consumers.
2. **Root README still old site narrative**: Starts with `Marx's Blog`, CSS still writes Tailwind, consumers cannot see
   Dogeared's integration method. This card has placed product entry, `create-site` command, and docs index at top of README.
3. **`create-site --install` works in clean clone**: pnpm resolves normally, no dependency on local uncommitted files.
4. **Overlay identity must be changed manually**: After copying `apps/demo`, still carries `Dogeared Demo` copy; this is example
   Overlay's expected behavior, README explicitly requires consumers to copy and replace config.

## Boundaries

- Production site not switched, both `marxchou.com` and `Smart-Chou/zcblog` unchanged.
- Did not modify `demo` alias; this card uses separate branch `m5-2-consumer`.
- npm not published; this is theme source/assembler consumer acceptance, not registry acceptance.

## Reproduce

```bash
git clone --depth 1 https://github.com/Smart-Chou/zcblog-v2.git /tmp/dogeared-consumer
cd /tmp/dogeared-consumer
pnpm install --frozen-lockfile
cp -R apps/demo ../consumer-site
# Change ../consumer-site/src/config/site.ts's title/url/author
SITE_URL="https://your-preview.example.com" \
  node scripts/create-site.mjs --overlay ../consumer-site --out ../consumer-out --build --install
node scripts/gates/verify-deploy-artifacts.mjs ../consumer-out/dist \
  --target cloudflare --expect-site "https://your-preview.example.com"
```
