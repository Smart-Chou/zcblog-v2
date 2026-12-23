# M5-4 · Real OIDC release acceptance (2026-11-06)

## Conclusion

**PASS**. `release.yml` successfully published `@marxchou/dogeared-tokens@2.1.2` and
`@marxchou/dogeared-og-image@2.1.2`; workflow did not read long-lived `NPM_TOKEN`; registry shows
provenance (SLSA provenance v1); clean directory install passes.

## Fact

| Item | Value |
|---|---|
| Release run | `42240709462`（success） |
| Version commit | `d789581`（`chore(release): 2.1.2 OIDC 发布验收`） |
| Workflow fix | `431a152` (compatible with setup-node's `NODE_AUTH_TOKEN` placeholder) |
| tokens | `2.1.2`，provenance `https://slsa.dev/provenance/v1` |
| og-image | `2.1.2`，provenance `https://slsa.dev/provenance/v1` |
| Clean install | `added 33 packages`; both packages are `2.1.2`; `tokens.css` exists |

## Two real issues encountered during the process

### 1. setup-node injects fake `NODE_AUTH_TOKEN`

First run of `42240111199` failed at `OIDC gate`. In the logs,
the `NODE_AUTH_TOKEN` value is `XXXXX-XXXXX-XXXXX-XXXXX`, not npm token, but
the `actions/setup-node` placeholder when no token is passed (actions/setup-node#1440).

Fix:

- Remove `registry-url` from publish job to avoid setup-node writing placeholder again;
- OIDC gate explicitly allows `XXXXX-XXXXX-XXXXX-XXXXX`; any other non-empty `NODE_AUTH_TOKEN` is still rejected;
- `.npmrc` scan also allows this placeholder.

### 2. Registry propagation delay

For approximately the first 3 minutes after a successful release, the `2.1.2` tarball returns 404, then automatically switches to 200;
This is not a publish failure issue and should not trigger an immediate failure on the first `npm view`. Acceptance should only be concluded once the tarball is downloadable.

## Boundaries

- Do not push `v2.1.2` tag to prevent `push tag` from re-triggering the release workflow.
- The `NPM_TOKEN` in `npm-publish` environment is retained for emergency rollback, but this workflow did not read it.
- `0.0.0-stage` is a legacy staged publishing placeholder, pending M5-5 read-only verification.
- `ui` not released (M5-8 handled separately).
