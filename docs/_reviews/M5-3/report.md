# M5-3 · npm Trusted Publishing (OIDC) Acceptance (2026-11-06)

## Conclusion

**PASS (config + workflow convergence; no new version released)**. Both release packages registered with GitHub Trusted Publisher,
`release.yml` removed long-term `NPM_TOKEN` injection, switched to GitHub OIDC; contract gates all green.

## npm Trusted Publisher

| Package | trust id | Configuration |
|---|---|---|
| `@marxchou/dogeared-tokens` | `10c93ae3-08a7-4256-b945-8b70c8884f65` | `github` / `Smart-Chou/zcblog-v2` / `release.yml` / `npm-publish` |
| `@marxchou/dogeared-og-image` | `4436e077-22ce-409b-ac24-82fb15302eef` | Same as above |

CLI returned permissions: `publish, stage publish`. `packages/ui` still kept private per D-0120, not registered.

### Key pitfalls

- The `~/.local/bin/npm` in PATH is **10.9.8**, no `trust` subcommand.
- npm **11.12**'s `npm trust` returns `400 Bad Request` due to missing `--allow-publish`.
- Successful command must use **npm >= 11.15.0**:

```bash
npx --yes npm@11.15.0 trust github <pkg> \
  --file release.yml \
  --repo Smart-Chou/zcblog-v2 \
  --env npm-publish \
  --allow-publish --yes
```

## Workflow changes

`.github/workflows/release.yml`：

- publish job no longer references `secrets.NPM_TOKEN`, nor injects `NODE_AUTH_TOKEN`.
- Added OIDC gate:
  - Check that `ACTIONS_ID_TOKEN_REQUEST_URL` and `ACTIONS_ID_TOKEN_REQUEST_TOKEN` both exist;
  - Reject `NODE_AUTH_TOKEN` / `NPM_TOKEN` environment variables;
  - Scan `$HOME/.npmrc`, workspace, runner temp, and `NPM_CONFIG_USERCONFIG`; allow only `${NODE_AUTH_TOKEN}` placeholders, block literal `_authToken`.
- Ensure npm >= **11.15.0** (hard requirement of `--allow-publish`).
- Retain `provenance=true` and explicit fallback path on failure.

## Gate evidence

```text
node scripts/release/verify-workflow.mjs
→ PASS 28 / FAIL 0

node scripts/release/verify-guards.mjs
→ PASS 17 / FAIL 0

corepack pnpm gates:all
→ RESULT PASS  unclassified=0
```

## Boundaries

- No new npm version released; `latest` remains `2.1.1`.
- `NPM_TOKEN` can still be kept as an environment secret for emergency rollback, but current workflow **does not read** it.
- Production site `marxchou.com` not switched.
- Only the next real release will actually use OIDC; at that time `dry_run=false` + `confirm_publish=PUBLISH` + `npm-publish` environment approvals required.
