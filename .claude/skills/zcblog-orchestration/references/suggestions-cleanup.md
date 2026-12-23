# Clean open suggestions and operational stop-loss

> Applies to operational/management requests like 'cleaning Orca open suggestions', 'reconciliation', and 'dismissing expired suggestions'. Default is read-only; closing suggestions is the only state change.

## Cleaning Open Suggestions (Fixed Template, Order Cannot Be Skipped)

1. **Reconcile First**: Run `.claude/roles/bin/reconcile-tasks.py --json` (or use existing report `--report <path>`) to generate current `open_suggestions` in read-only mode.
2. **Default dry-run**: Run `node .claude/roles/bin/dismiss-stale-suggestions.mjs` to list entries in `open_suggestions` where `stale_evidence` is non-empty (`id`, `bot_id`, `bot`, `title`, evidence).
3. **Close only `stale_evidence` non-empty entries**: When explicitly requested to clean, first dry-run to verify, then run `--apply`; output success/failure for each. Do not close entries without `stale_evidence` (also do not close if `active_evidence` is non-empty).
4. **Assign remaining columns to owner**: List `id`, `bot`, `title`, `active_evidence` / reason for no evidence for unclosed entries for owner decision; do not expand judgment scope just to 'clear the list'.

`--id <suggestion-id>` is used only for exceptions explicitly specified by the owner (repeatable or comma-separated); when unspecified, select only items where `stale_evidence` is non-empty. If `--id` does not exist in `open_suggestions`, exit with an error immediately without dismissing anything.

## `stale_evidence` and `active_evidence`

| Field | Meaning | Source |
|---|---|---|
| `stale_evidence` | Proves suggestion is expired and can be closed | Title matches closed item; `title`/`why`/`ask` explicitly references `item #N` and item is closed; `title`/`why`/`ask` has clear completion/merge/inclusion semantics and 7–40 digit commit SHA is already in `base` (`git merge-base --is-ancestor`); suggestion has clear merge/close/complete PR action and `base` has reliable PR merge evidence; card path/card branch merged; cleanup suggestions in git status collection complete and currently no merged worktree or local branch |
| `active_evidence` | Proves suggestion is still valid | Cleanup suggestion currently has merged worktree or merged local branch pending cleanup (covers all local branches except `main` that are not checked out, no longer just checking `card/*`) |
| `unknown_evidence` | Proves it is currently impossible to confirm if suggestion is expired | `git worktree list` / `for-each-ref` / `git cherry` failed, timed out, or missing git; cleanup suggestion cannot confirm 'no residue remains', simultaneously output `warnings` |

Judgment Criteria:

- Cleanup suggestions require title to contain action words like 'cleanup/delete/remove' AND objects like 'branch/worktree/workspace'; bare 'residue' does not constitute a cleanup suggestion (e.g., 'investigate residue connection leak' handled as general suggestion). Cleanup decided solely by current residue: residue exists → `active_evidence`, no residue and git status collection complete → `stale_evidence`, git status collection incomplete → `unknown_evidence` (`stale_evidence` must be empty); mentioning a merged PR in `why` / `ask` will not reclassify it as expired.
- Referencing only `PR #N`, `refs`, `follow-up`, `revert`, regression, or commit SHA does not constitute expiration evidence; PR evidence excludes semantics like `revert` / `refs` / `follow-up` / regression; commit SHA must have clear completion/merge/inclusion semantics and `base` must indeed include that commit.
- Split JSON count from `reconcile-tasks.py` into `open_suggestions_with_stale_evidence`, `open_suggestions_with_active_evidence`, `open_suggestions_with_unknown_evidence`; report includes `git_state.complete` / `git_state.errors`, table includes `id`, `bot_id`, three-column evidence.
- Only non-empty `stale_evidence` is basis for closure; non-empty `active_evidence` or `unknown_evidence`, empty three columns, or only fuzzy similarity below threshold are not closed.

## Scripts and RuntimeClient

Encapsulated within repo: `.claude/roles/bin/dismiss-stale-suggestions.mjs` (Node ESM).

```bash
# Default dry-run (does not call dismiss; checks client.js existence and probes version)
node .claude/roles/bin/dismiss-stale-suggestions.mjs

# Close entries with non-empty stale_evidence (output success/failure per entry)
node .claude/roles/bin/dismiss-stale-suggestions.mjs --apply

# Manually specify exception items (dry-run verification first, then --apply)
node .claude/roles/bin/dismiss-stale-suggestions.mjs --dry-run --id <suggestion-id>

# Read existing reconciliation JSON or pass through reconcile parameters
node .claude/roles/bin/dismiss-stale-suggestions.mjs --report /path/to/reconcile.json
```

- On startup, probe if `${ORCA_INSTALL_DIR:-/opt/stably-orca}/resources/app.asar.unpacked/out/cli/runtime/client.js` exists and read version from same directory `out/package.json`; if missing, exit 2 and prompt to set `ORCA_INSTALL_DIR`.
- `--apply` calls RuntimeClient `require` and invokes `bots.suggestions.dismiss` per entry (parameter `{ botId, suggestionId }`); uses `new RuntimeClient(undefined, undefined, null, null)` to force local invocation, ignoring runtime socket/token, not relying on `orca bot` subcommand (Orca 1.4.314's `orca bot` lacks suggestions subcommand).
- Exit codes: `0` no failures; `1` at least one dismiss failure; `2` parameter/client probe/reconciliation read failure.
- **Do not modify any files under `/opt/stably-orca`** (root-owned, overwritten by Orca updates); after Orca upgrade, run dry-run first to confirm client path and version match. Do not perform GUI coordinate clicks (desktop screenshots are black under local Wayland, Electron AT-SPI largely unusable).

## Hard Stop Rules for Operational/Management Requests

- **Find Entry Point First**: Repo script (`.claude/roles/bin/`) → This directory `references/` and `.claude/roles/` → Orca CLI → RuntimeClient; do not rely on reading through Orca installation source code to find entry points.
- **Max two candidate routes**; stop if two consecutive rounds of tool calls produce no state changes (command success, file changes, Orca status changes), reporting verified facts, candidate plans, blockers, and items requiring owner decision.
- **Fix Judgment Before Acting**: For single request, fix 'expired' criteria first (e.g., 'only close entries where `stale_evidence` is non-empty in `open_suggestions` of `reconcile-tasks.py --json`'), do not expand scope while investigating.
- **Model and Thinking Tier**: Close `ultracode`, `effort` for operational/management dialogues using `medium` or `low`; reserve `ultracode` / `high` for code development cards. No 'no progress/round limit' switch on Orca side; this constraint combined with above prompt rules is the actual stop-loss point (`~/.claude/settings.json`'s `ultracode` / `modelSettings.*.effortLevel` effective via global config).
