# M4 plan: npm release breakdown (v1.0)

- Status: M4-0 completed (2026-11-06); name finalized as **Dogeared / Dog-ear**, package name `@marxchou/dogeared-*`; **release not approved yet**
- Date: 2026-11-06
- Prereq: M3 done (D-0117), `v2.1.0` tagged; production switch see `22-production-switch-plan.md`
- Timebox: 2 weeks (Charter §M4, deferrable; if exit not met, stay on GitHub template distribution)

## 1. Goals and non-goals

### Goal

1. Refactor three existing private workspace packages into publishable public packages;
2. Publish `@marxchou/dogeared-tokens` and `@marxchou/dogeared-og-image` first, `ui` per real consumers;
3. Establish Changesets + release workflow + clean third-party install test;
4. Releases rollbackable, reproducible (provenance / lockstep versions).

### Non-goals

- M4 does not do `apps/blog` site migration;
- Do not move all 12 atlas/primitives into `ui`;
- Do not change M3 three-deployment matrix and production switch;
- No CSS architecture changes for publish, no Tailwind, no Svelte;
- Not releasing `ui` in this phase (unless a second real consumer appears).

## 2. Current package facts (M3 export)

| Package | Name | Version | Current |
| --- | --- | --- | --- |
| tokens | `@marxchou/dogeared-tokens` | 2.1.0 | `private:true`; `tokens.json` source of truth → `tokens.css` generated, zero runtime dependencies |
| og-image | `@marxchou/dogeared-og-image` | 2.1.0 | `private:true`; `createOgImageRoute(options)`, depends on astro/sharp/satori |
| ui | `@marxchou/dogeared-ui` | 2.1.0 | `private:true`; only Badge/Button, peer `astro` |

Naming finalized: theme **Dogeared**, package name unified as `@marxchou/dogeared-*` (PO confirmed 2026-11-06). **Must still confirm npm scope ownership and 2FA/publish permissions before release.**

## 3. Decision point (M4-0 requires PO decision)

| # | Decision | Recommended | Impact |
| --- | --- | --- | --- |
| M4-A | npm scope | **Finalized: `@marxchou/dogeared-*`** (PO confirmed 2026-11-06) | Package name cannot be changed once published; affects import paths |
| M4-B | Initial packages | tokens + og-image; ui deferred | ui has only 2 primitives, insufficient consumers; verify two packages without UI dependencies first |
| M4-C | Versioning strategy | Three packages lockstep 2.x; Changesets independent versioning as follow-up | M3 already lockstep, keep simple for now |
| M4-D | provenance | `npm publish --provenance`（GitHub Actions OIDC） | Requires public repo or config; fallback to regular publish and record on failure |
| M4-E | license/NOTICE | MIT + NOTICE (Shirone attribution notice) | Pre-release legal check; missing any item means no release |
| M4-F | ui release gate | Release only after a second real site references Badge/Button | Avoid releasing for the sake of releasing |

## 4. Card chain (WIP=1, split 6 cards first)

> Granularity follows D-0112: each card ≤2 person-days, ≤10 source files, single subsystem, single acceptance command; 60% commit, 85% handoff.

| Card | Content | Deliverables | Budget | Dependency |
| --- | --- | --- | --- | --- |
| **M4-1** | Package metadata and legal | Three packages `package.json` (name/version/license/repository/exports/files/publishConfig), README, LICENSE/NOTICE, scope decision log | 1.5 person-days | M4-0 |
| **M4-2** | tokens release chain | `npm pack` content audit, `npm publish --dry-run`, clean consumer install + import + CSS byte test | 2 person-days | M4-1 |
| **M4-3** | og-image release chain | peer/deps convergence (astro/sharp/satori), `npm pack` size, clean consumer generates 1200×630 PNG assertion | 2 person-days | M4-1 |
| **M4-4** | Changesets + release workflow | `.changeset/`, `release.yml` (tag + npm publish + provenance), version lockstep script, rollback notes | 2 person-days | M4-2/M4-3 |
| **M4-5** | Third-party install acceptance | Install the released package in an empty Astro project (registry or `npm pack` tarball); build, types, no private path leaks | 1.5 person-days | M4-4 |
| **M4-6** | ui release decision | Count real references; split a release card only when the gate is met, otherwise record "hold release" in the docs | 0.5 person-days | M4-5 |

Total about **9.5 person-days**, leaving 2–3 days of buffer; if over time, cut M4-6 and provenance first, never cut M4-5 install acceptance.

## 5. Per-card acceptance criteria

### M4-1

```bash
node -e "for (const p of ['tokens','ui','og-image']) { const j=require('./packages/'+p+'/package.json'); console.log(j.name,j.version,j.private,j.license,j.files) }"
npm pack --dry-run --workspace @marxchou/dogeared-tokens
```

- `private` may only be changed to `false` in the actual release card;
- `files` must be a whitelist; `node_modules`, tests, and source maps must not slip in;
- `exports` matches the actual entry; `repository.directory` points to `packages/<name>`.

### M4-2 / M4-3

```bash
npm publish --dry-run --workspace <pkg>
# In an empty directory:
npm init -y && npm i <tarball or registry version>
node -e "require('<pkg>')"      # Or corresponding ESM import
```

- tokens: after consumer `@import`, `tokens.css` bytes match published package;
- og-image: generate PNG with fixed input, assert 1200×630 and non-empty;
- Failure blocks; do not substitute with "local workspace works".

### M4-4

```bash
npx changeset status
npx changeset version --snapshot canary   # dry run, no commit
gh workflow view release.yml
```

- release workflow publishes only on tag; regular push does not publish;
- Version lockstep asserted by script that three package versions match;
- Publish failure rerunnable, must not produce half-published state (tokens before og-image order must be recoverable).

### M4-5

- Create empty Astro project, install only from registry/tarball;
- `npm ls` has no `file:` / `workspace:` / private paths;
- Build artifacts contain no `/Users/chowcong`, `zcblog-v2` or other local strings;
- Record install time, package size, peer warnings.

### M4-6

```bash
grep -R "zcblog-ui" -n src apps packages --exclude-dir=node_modules | wc -l
```

- Only demo/docs reference → record "not publishing for now", do not force publish;
- Second real site reference appears → open separate M4-7, do not stuff into this card.

## 6. Publish gate (exit)

- [] npm scope and package name confirmed, no naming conflict;
- [] `npm publish --dry-run` three packages (or first two) pass;
- [] Clean consumer install + build pass;
- [] Changesets release workflow runs on test tag (can `--dry-run` first);
- [] LICENSE/NOTICE/README complete, no personal privacy or local paths;
- [] Publish rollback plan: unpublish window, deprecate, version-forward three paths documented;
- [] Within 24h after publish, registry installable, no 404/permission errors.

## 7. Risks

| Risks | Mitigation |
| --- | --- |
| `@marxchou` scope unavailable | Check M4-1 first, do not publish if undefined; fallback `@zcblog` |
| Package leaks site private config | `files` Whitelist + `npm pack` Content Audit + Privacy Scan |
| og-image sharp/satori failed to compile in consumer environment | peerDependencies + Installation Matrix (macOS/Linux, Node 22/24) |
| provenance unavailable in private repo | Do a normal publish first, record gaps, don't block initial release |
| Version lockstep conflicts with independent semver | M4 start with lockstep; switch to independent after second consumer exists |
| Discovered API unsuitable after publish | Initial release 0.x/2.x try pre-release tag first, then `latest` after stable |

## 8. Relationship with production cutover

- Production preview (`22-production-switch-plan.md`) does not depend on npm release and can be done first;
- npm release does not depend on production switch; the two tracks can run in parallel, but WIP=1 — complete preview acceptance before starting M4-1;
- The production site keeps using workspace references; no waiting on npm.

## 9. Exit record (2026-11-06)

- **PASS (release-day acceptance)**: tokens / og-image `2.1.0` published, ui remains private; see `zcblog-v2/docs/_reviews/M4-exit/report.md` for evidence.
- release run `42175493474`; `gates:all` / `verify-guards 15/15` / `verify-workflow 25/25` / `verify-changeset-loop 8/8` / og tests 10/10 all green.
- Post-release fix `verify-guards` G4a/G4b: no longer assumes the real repo is still private; uses a temporary workspace to simulate registry version state instead.
- Production site does not switch (D-0125); `2.1.1` README-only patch published (run `42189584179`), registry README debt closed; 24h registry recheck and `0.0.0-stage` cleanup remain listed as post-release ops items.
