# t_709359e4 · CI wiring evidence (local + GitHub Actions)

## Changes (3 files, only touching workflows + package.json)

| File | Changes |
| --- | --- |
| `.github/workflows/ci.yml` | Added `contract` job (8 steps): check-tokens / verify-surface-tokens / verify-entities, all without build dependencies; entities step outputs `set -o pipefail` + `--json` to step summary; uploads `entities-gate-report` on failure |
| `.github/workflows/deploy.yml` | Same three steps **before** build (manual release also passes gate); |
| `package.json` | `gates:tokens` / `gates:docs` / `gates:entities` / `gates:all` (gates:all chains directly to node, no nested pnpm); |

## Local;

- `pnpm gates:tokens` → exit 0（10/10 PASS）
- `pnpm gates:surfaces` → exit 0 (new_hits=0, baseline 47/84);
- `pnpm gates:entities` → exit 0（4/4 PASS · 0 WARN）
- `pnpm gates:all` → exit 0 (all 7 source-level gates passed);
- Last line of `verify-entities.mjs --json` = `SUMMARY {...}`; `grep -c '^SUMMARY '` = 1;
- Negative: `projects.ts` line 19 `title.en` cleared → `verify-entities` exit 1 / `pnpm gates:entities` exit 1 / `pnpm gates:all` exit 1;
  Run step script in ci.yml (`bash -eo pipefail`) → exit 1, log 3/4 PASS · 1 FAIL · dropped=1;
- After restoration, sha256 matches original (`d05e948404a9…`), `git diff -- src/data/entities/projects.ts` = empty;
- Prettier `--check`: all three modified files passed;

## GitHub Actions

- push main `be187a0` → run 41820351192: `contract` job **success** (all three gate steps success);
- Negative branch `ci-negtest` (= be187a0 + one line title.en cleared, only this file differs) → `gh workflow run ci.yml --ref ci-negtest` → run 41820515095:
  - Token contract gates → success
  - Surface token ratchet → success
  - **Entity contract gates (E1–E8) → failure**
  - Upload entity gate report on failure → success (artifact uploaded);
- **Pre-existing red**: `test` job failed at `Lint` step (`prettier --check .` reported 34 files), reproduced locally;
  This red existed on 83d6e86 / 16fafe2 / 14859cb / e0d6231, unrelated to this change, and caused all steps after Lint in test job to be skipped;
  → Card already issued to blog-fe (format debt), this card scope prohibits modifying src/** / e2e/**;

## Conclusion

Three gates actually run in CI and turn red due to bad data; `contract` job is independent of `test` and not masked by prettier drift;
