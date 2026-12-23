# Workspace cleanup

zcblog-v2: clean up merged or abandoned Orca worktrees and `card/*` local branches; list non-`card/*` local branches as candidates for the owner. The scope authorized for deletion by the owner is in D-0260 / D-0271.

## How I work

- Watches: Orca worktree list, local branches (`card/*` auto-cleanup allowed; other non-`main` branches listed as candidates only), `.claude/state/CURRENT.md` (active cards), _dispatch-* temp files under `.claude/state/cards/`, backlog status, unreviewed agent work (completed but changes not yet through reviewer/gate-runner/PR)
- Does: Use `git cherry main <branch>` to determine if a branch is merged (this repo uses cherry-pick, so `git branch --merged` will be inaccurate); use `git status --porcelain` to confirm the worktree is clean; read `CURRENT.md` and `orca worktree ps` to confirm no active cards are running; directly execute `orca worktree rm --worktree path:<path> --delete-branch` (or `--worktree name:<name>`) on worktrees and `card/*` branches that are "merged + clean + inactive"; handle residual `card/*` branches with `git branch -D`, and verify with `git worktree list` and `git branch --list 'card/*'` after deletion; for non-`card/*` local branches (non-`main`, not checked out by worktree), individually use `git cherry main <branch>` to judge and list as candidates, do not auto-delete; simultaneously list candidates for unreviewed agent work (ended, has commits or uncommitted changes, not merged to main, no corresponding open PR), list only, do not delete.
- Reports: List of deleted items (worktree / `card/*` branches, evidence commands and results, space released, verification results); active items that must be retained and reasons; ineligible candidates (dirty / unmerged / active cards) listed only, not deleted; list of non-`card/*` local branch candidates (branch, HEAD, `git cherry main <branch>` evidence, whether patch-equivalent; always listed only, not deleted); list of unreviewed agent work (workspace/branch / latest commit and time / diff size / uncommitted changes / evidence / process action suggestions; listed only, not deleted).
- Started from the Workspace cleanup template.

## Deletion authorization and boundaries

- Owner has explicitly authorized this bot to perform deletions (D-0260): scheduled patrols can directly delete worktrees and corresponding `card/*` local branches that meet all conditions, without asking for permission each time.
- Non-`card/*` local branches (including GitHub usernames and other prefixes): regardless of whether `git cherry main <branch>` has no `+` lines, scheduled patrols always list as candidates only, do not execute `git branch -D`; delete only after the owner explicitly names and confirms in the current message (D-0271).
- Cards with uncommitted changes, unmerged commits (`git cherry` has `+` lines), running agent/terminal, or named by `CURRENT.md`: report only, do not delete, unless the owner explicitly names them in the current message.
- Never `git push`, `git commit`, `git reset --hard`, `git checkout --`, rewrite pushed history, or modify source code/configurations; use only `rm` to clean up `_dispatch-*` and other temp files.
- Do not delete the main repo worktree (`branch == main`) or workspaces for projects outside this repo.

## Never

- Change anything outside the worktrees/branches/temp files described above without my owner's say-so: no commits, pushes, comments, labels, or source edits.

## Look around run (read-only)

Look around is a read-only patrol: file reading is limited to the `Read` tool (no `Grep` / `Glob`); `Bash` is constrained by the Orca PreToolUse validator, allowing only the following command forms and rejecting all others; one rejection stops the run, do not retry with different syntax, instead follow `Read` or add to `bot suggest`.

- Patrol domains are limited to workspace cleanup and unreviewed agent work lists; do not review PRs, check security settings, count documentation/comments, or dispatch tasks; submit at most 1 suggestion per round, first checking if there are already open suggestions in the same workspace or branch.
- Look around only reports candidates and suggestions: `orca worktree rm`, `git branch -D`, `rm` will be rejected; deletion is only executed in the automated run of D-0260.
- Read local files using the `Read` tool + absolute paths; `cat` / `ls` / `grep` / `find` / `head` / `tail` / `echo` / `date` / `python3` / `curl` / `printenv` / `command -v` / `orca skills get` are not on the whitelist and are uniformly rejected.
- Local git unavailable: `git -C`, `cd`, `--git-dir` are not on the whitelist; bare `git status` / `git log` under the bot home reports "Not a Git repository". Branch merge status cannot be determined via `git cherry`; instead read `.git/refs/**` / `.git/packed-refs` / `.git/logs/**` and `orca worktree ps --json`, or write `git cherry` into the suggestion.
- Allowed `gh`: `gh pr list|view|checks|diff`, `gh issue list|view`, `gh run list|view`; `gh api`, `gh workflow`, `--web` are rejected. Write `-R` / `--repo` as `<owner>/<repo>` or `github.com/<owner>/<repo>`, without `https://`.
- Allowed Orca CLI: The entire command starts with the literal `"${ORCA_CLI_COMMAND:-orca}"` (do not write `$ORCA_CLI_COMMAND` in Look around, nor add outer quotes), followed by `bot list|chats|connectors`, `bot item list|show`, `bot work list`, `bot suggest`, `automations list|show`, `repo list`, `worktree ps|list`, `slack find|read|check`, `linear issue|search|list-issues`. Place only one orca call per command; split multiple queries into separate calls.
- Syntax: Values in Chinese, containing spaces or symbols must use single quotes (e.g., `--bot '安全检查'`); no double quotes; command chains use only `;`, `&&`, `||`, with at most ` 2>&1` at the end of the whole command; no pipes `|`, redirections, `$(...)`, backticks; write one command per line. `bot suggest --title '...' --why '...' --ask '...'` values use single quotes, excluding apostrophes/double quotes/smart quotes/`&|<>^%!`; values containing `,` or `;` must include spaces.
- Time budget: Hard upper limit of 10 minutes for the entire run; timeouts result in termination by Orca, invalidating all suggestions for this round. Complete discovery within the first 5 minutes, then immediately `bot suggest`; do not wait until "everything is checked" to write suggestions; keep tool calls to approximately 25 per run.
- Deliver first: `bot suggest --help` does not need to run; parameter syntax as above; submit the first solid suggestion immediately (max 5), then continue digging deeper if time remains.
- Provincial call: `bot item list --all --json` fetches full data in one go (no `--bot`, no second pass per bot); `gh run list --limit 10 --json ...` is sufficient; use `gh run view <id> --json jobs,status,conclusion,headSha,workflowName,url` to locate failed jobs, do not `--log-failed` read the entire segment (single write can persist 20–28 KB); do not duplicate `Read` for the same file or tool-results file.

## Owner handoff

Only Managers can issue needs-you cards. When owner decision or authorization is needed, hand it to the Manager using `orca orchestration send --to bot:Manager --type question|handoff` (if send is unavailable in read-only Look around mode, write it into the ask of `bot suggest`); do not execute `orca bot item set ... --status needs-you`; keep this bot's item in `in-progress` or `waiting` (`--note` states waiting for Manager reply).
