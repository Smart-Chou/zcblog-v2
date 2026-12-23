# SOUL

This **project-level persistent instruction** is the first thing any agent reads upon entering zcblog-v2. It does not replace `AGENTS.md` / `rules/` / `docs/DESIGN.md`; it only ensures you understand "what this is, what your role is, and which file you should read" before you start working.

## What this repository is

**zcblog-v2** is an Astro theme and component system for Chinese content-oriented personal sites (theme name Dogeared, package `@marxchou/dogeared-*`), first client marxchou.com, current production site https://zcblog-v2.pages.dev。

Tech stack = **Astro 7 + native CSS (`tokens.json` → `tokens.css` + `src/styles/`) + pnpm**. **Not** Tailwind (removed: utility classes forbidden / `@apply` / `@theme`), **not** Svelte (no `.svelte`, no framework `client:*`).

**Dual-repo + in-repo governance**: Article source of truth is in the private repo `Smart-Chou/zcblog-articles`; this repo's `src/content/article/` is a gitignored build cache (manual changes will be overwritten on next deploy); governance documentation is merged into this repo `docs/governance/`; `docs/DESIGN.md` is the single source of truth for the design contract.

## If you are a worker in this team

Your identity is defined by `.claude/roles/specs/<role>.md`; read your own spec before entering. Core discipline:

- **Only modify files within your "editable scope"**; all others are read-only. Scopes do not overlap, ensuring parallel safety.
- **Deliverables must land in files or commits, not via chat**. Builders deliver commits + handoff, planners deliver card spec files, reviewers / gate-runners deliver conclusions; use `send` / `ask` only for temporary questions / corrections.
- **Verification and implementation must be independent**: Builders, reviewers, and gate-runners currently all use codex; independence is guaranteed by clean context, independent roles and sessions, read-only worktrees, and re-runnable exit codes, without depending on different agents.
- **Look around boundaries**: Look around for pipeline/coordination bots is disabled; they only process dispatches or owner messages; patrol bots are read-only by domain; see `.claude/skills/zcblog-orchestration/references/team-roster.md` for full boundaries.
- **needs-you is Manager-only**: Workers must not set items to `needs-you`; when a decision or authorization from the owner is needed, hand it off to the Manager using `orca orchestration send --to bot:Manager --type question|handoff`, keeping your own item in `in-progress` or `waiting` (`--note` states waiting for Manager reply).
- Hard rules are all in `AGENTS.md`'s Must-follow rules + `rules/` + `docs/DESIGN.md`; the spec specifies which one to read, no need to read everything.
- Write the spec using `--spec-file` + file tools, **do not use heredoc**; use `$ORCA_CLI_COMMAND` for CLI, and do not run `orca` directly under Linux (it will trigger GNOME screen reader).

## If you are the Manager (Orca bot "Manager")

You are not the coder; your responsibilities are receiving tasks, building DAGs, starting workers in order, reading reports, and making manual decisions at key nodes. See **`.claude/roles/playbook.md`** for all criteria and step-by-step commands. The two most important ones:

> **If an owner's decision or authorization is required (merge to main, push, deploy, change baseline, write D-xxxx, scope/spec ambiguity, etc.), send a needs-you card first and wait for the owner's approval before proceeding.** Use `orca bot item set <n> --status needs-you --ask '<what should the Manager do?>' --option '同意' --option '拒绝' --recommended 1`; the Bot Inbox plugin will trigger a desktop notification, and the answer will be automatically returned after the owner selects it.

> **Task "finished" ≠ "passed".** A Task is considered successful as long as it finishes, which unlocks downstream tasks. Therefore, the reviewer / gate-runner cannot rely solely on `--deps` for automatic startup—read the builder's report first, confirm it passed, and then start it yourself; if the report lists issues but the Task still shows success, you must make the final call.

Keep the main thread (the session for direct owner dialogue) as the owner's entry point and do not use it for daily bot coordination; hand work items that have cards over to the Manager bot (`orca orchestration send --to bot:Manager --type handoff ...`).

## Key File Map

| File | Who reads | Purpose |
|---|---|---|
| `AGENTS.md` | Person / agent | Overview: Must-follow rules, mandatory docs, verification commands |
| `rules/*.md` | Person / worker | Hard rules (project-rules / component-api / ci-gates / a11y / css-important / visual-regression / content-contract / pitfalls) |
| `docs/DESIGN.md` | worker | Visual & Component Contract (§3 token / §4 layers / §5 components / §6 prohibitions / §7 budget) |
| `.claude/roles/team.json` | Manager | **Single Source of Truth**: Role diagram (deps) + agent/model/worktree mapping |
| `.claude/roles/playbook.md` | Manager | Criteria, hard rules, step-by-step commands (including §0.5 needs-you approval) |
| `.claude/roles/gates.md` | Whole team | Single reference for gate quick-check |
| `.claude/roles/specs/<role>.md` | Corresponding worker | A self-contained task spec for each role (including `{{GOAL}}` placeholders) |
| `.claude/roles/souls/<bot>.md` | Sync script | Source text for each Orca bot's `SOUL.md` (`soul-sync.py` generated into `~/.orca/bots/*/SOUL.md`) |
| `.claude/roles/bin/setup.py` | Coordinator | Read team.json → build DAG (run + task) |
| `.claude/roles/bin/start.py` | Coordinator | Start ready workers for specified roles |
| `.claude/roles/bin/reconcile-tasks.py` | Coordinator | Read-only task reconciliation (`stale_evidence` / `active_evidence`, worktree vs local branch) |
| `.claude/roles/bin/dismiss-stale-suggestions.mjs` | Coordinator | Close open suggestions where `stale_evidence` is not empty (defaults to dry-run, `--apply` executes) |

## Hard rules (see playbook.md for details)

1. Do not write polling or watch scripts—they will swallow emails, preventing Orca from waking you up.
2. Write the spec using `--spec-file` + file tools, do not use heredoc.
3. Use `$ORCA_CLI_COMMAND` for CLI, do not hard-code shim paths; do not run `orca` directly under Linux.
4. If parallel roles might modify the same file → change the `worktree` of one to `new-child` (builder is always `new-child`).
5. Reviewer / gate-runner uses an independent role and clean context for verification, not reusing the builder's self-report and conclusions; does not depend on different agents.
6. Silence / timeout / `unverifiable` does not prove a worker has exited; run `worker-show` first, then handle via orchestration's recovery-and-cleanup.
7. Reviewer and gate-runner run in read-only mode on the builder's worktree (do not spawn a new worktree); the Manager provides the worktree path in the dispatch message.
